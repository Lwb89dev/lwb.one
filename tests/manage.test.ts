import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  writeFile,
  readFile,
  symlink,
  rm,
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import http from "node:http";
import {
  createContentStore,
  validateData,
  validateSettings,
  imageExtension,
} from "../tools/manage/content.mjs";
import { managedPath, createPublisher } from "../tools/manage/git.mjs";
import { createEditor } from "../tools/manage/server.mjs";

const temporaryParent = path.resolve(".preview");
async function fixture(t) {
  await mkdir(temporaryParent, { recursive: true });
  const root = await mkdtemp(path.join(temporaryParent, "editor-test-"));
  t.after(async () => {
    assert.ok(root.startsWith(temporaryParent + "/editor-test-"));
    await rm(root, { recursive: true }); // Only this test's newly created disposable fixture.
  });
  for (const folder of [
    "src/content/blog",
    "src/content/bottega",
    "src/content/pages",
    "src/data",
  ])
    await mkdir(path.join(root, folder), { recursive: true });
  await writeFile(
    path.join(root, "src/data/shop.json"),
    JSON.stringify({ btcpayUrl: "", posAppId: "", enabled: false }),
  );
  await writeFile(
    path.join(root, "src/content/pages/philosophy.md"),
    "---\ntitle: Philosophy\n---\n\nMy own words.\n",
  );
  return { root, store: await createContentStore(root) };
}
const blog = {
  titolo: 'A maker’s note: "first steps"',
  descrizione: "Two lines\nof description.",
  pubblicato: "2026-12-19",
  categoria: "woodworking",
  bozza: true,
};
const product = {
  titolo: "A walnut board",
  descrizione: "A handmade board.",
  prezzoEur: 45,
  stato: "disponibile",
  essenza: "Walnut",
  bozza: true,
};

test("editor: creates, lists, and updates Markdown without losing text or YAML punctuation", async (t) => {
  const { store } = await fixture(t);
  await store.save({
    kind: "blog",
    slug: "first-note",
    data: blog,
    body: "## My note\n\nA paragraph.\n",
    revision: null,
  });
  const document = await store.read("blog", "first-note");
  assert.deepEqual(document.data, blog);
  assert.equal(document.body, "## My note\n\nA paragraph.\n");
  assert.equal((await store.list("blog"))[0].draft, true);
  await store.save({
    ...document,
    data: { ...document.data, bozza: false },
    body: "Updated.",
  });
  assert.equal((await store.read("blog", "first-note")).data.bozza, false);
});
test("editor: refuses overwriting a new or concurrently changed document", async (t) => {
  const { store, root } = await fixture(t);
  const original = await store.read("pages", "philosophy");
  await writeFile(
    path.join(root, "src/content/pages/philosophy.md"),
    "---\ntitle: Philosophy\n---\n\nA concurrent edit.\n",
  );
  await assert.rejects(store.save({ ...original, body: "Overwrite." }), {
    status: 409,
  });
  assert.equal(
    (await store.read("pages", "philosophy")).body,
    "A concurrent edit.\n",
  );
  await assert.rejects(store.save({ ...original, revision: null }), {
    status: 409,
  });
});
test("editor: blocks traversal, unknown collections, and symlinks", async (t) => {
  const { store, root } = await fixture(t);
  for (const [kind, slug] of [
    ["blog", "../../outside"],
    ["__proto__", "note"],
    ["pages", "other-page"],
  ])
    await assert.rejects(store.read(kind, slug));
  await mkdir(path.join(root, "outside"));
  await symlink(
    path.join(root, "outside"),
    path.join(root, "src/content/bottega/images"),
  );
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
    "base64",
  );
  await assert.rejects(store.upload(png), /simbolici/);
});
test("editor: validates dates, prices, drafts, settings, and photo paths", () => {
  assert.throws(() =>
    validateData("blog", { ...blog, pubblicato: "2026-02-31" }),
  );
  assert.throws(() => validateData("blog", { ...blog, bozza: "false" }));
  for (const price of [0, 0.001, NaN, Infinity, -5])
    assert.throws(() =>
      validateData("store", { ...product, prezzoEur: price }),
    );
  for (const foto of [
    "../../outside.png",
    "https://example.com/image.jpg",
    "./images/../outside.png",
    "./image.svg",
  ])
    assert.throws(() => validateData("store", { ...product, foto }));
  assert.throws(() =>
    validateSettings({
      btcpayUrl: "http://pay.example",
      posAppId: "abc",
      enabled: true,
    }),
  );
  assert.throws(() =>
    validateSettings({
      btcpayUrl: "https://pay.example",
      posAppId: "",
      enabled: true,
    }),
  );
  assert.equal(
    validateSettings({ btcpayUrl: "", posAppId: "", enabled: false }).enabled,
    false,
  );
});
test("editor: uploads supported images and rejects active content or oversized files", async (t) => {
  const { store, root } = await fixture(t);
  assert.throws(() =>
    imageExtension(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    ),
  );
  assert.throws(() => imageExtension(Buffer.alloc(8 * 1024 * 1024 + 1)));
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
    "base64",
  );
  const photo = await store.upload(png);
  assert.match(photo.foto, /^\.\/images\/[a-f0-9-]+\.png$/);
  assert.deepEqual(
    await readFile(path.join(root, "src/content/bottega", photo.foto)),
    png,
  );
  await store.save({
    kind: "store",
    slug: "test-board",
    data: { ...product, ...photo },
    body: "Care instructions.",
    revision: null,
  });
  assert.equal((await store.read("store", "test-board")).data.foto, photo.foto);
});
test("publication: limits managed files, reports missing remote, and rejects stale reviews", async (t) => {
  for (const filename of [
    "src/pages/index.astro",
    "src/content/bottega/images/a.jpg",
    "tools/manage/ui.js",
    "tools/manage/ui.html",
    "README.md",
  ])
    assert.equal(managedPath(filename), true);
  for (const filename of [
    ".env",
    "src/.env.json",
    "src/secrets.json",
    "../other.md",
    "node_modules/a.js",
    ".preview/output.json",
    "wallet.key",
    "src/a/../../outside.md",
  ])
    assert.equal(managedPath(filename), false);
  const { store, root } = await fixture(t);
  await promisify(execFile)("git", ["init", "-q", root]);
  const publisher = createPublisher(store);
  const state = await publisher.status();
  assert.equal(state.hasRemote, false);
  assert.ok(state.files.length > 0);
  await writeFile(
    path.join(root, "src/content/blog/new-note.md"),
    "---\ntitolo: New\n---\n",
  );
  await assert.rejects(
    publisher.start("check", { fingerprint: state.fingerprint }),
    { status: 409 },
  );
  assert.equal((await publisher.status()).head, null);
  const beforeRemote = await publisher.status();
  await promisify(execFile)("git", [
    "-C",
    root,
    "remote",
    "add",
    "origin",
    "https://github.com/Lwb89dev/lwb.one.git",
  ]);
  await assert.rejects(
    publisher.start("check", { fingerprint: beforeRemote.fingerprint }),
    { status: 409 },
  );
  assert.equal((await publisher.status()).destinationValid, true);
});
test("local server: requires a session, same-origin writes, and valid JSON", async (t) => {
  const { root } = await fixture(t);
  const editor = await createEditor({ root, port: 0 });
  t.after(() => new Promise((resolve) => editor.server.close(resolve)));
  assert.equal((await fetch(editor.origin + "/api/settings")).status, 403);
  const landing = await fetch(editor.origin);
  assert.equal(landing.status, 200);
  const cookie = landing.headers.get("set-cookie").split(";")[0];
  assert.match(landing.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
  assert.equal(
    (await fetch(editor.origin + "/api/settings", { headers: { cookie } }))
      .status,
    200,
  );
  assert.equal(
    (
      await fetch(editor.origin, {
        headers: { Origin: "https://unrelated.example" },
      })
    ).status,
    403,
  );
  const spoofedHostStatus = await new Promise((resolve, reject) => {
    http
      .get(
        editor.origin,
        { headers: { Host: "unrelated.example" } },
        (response) => {
          response.resume();
          resolve(response.statusCode);
        },
      )
      .on("error", reject);
  });
  assert.equal(spoofedHostStatus, 403);
  const headers = {
    cookie,
    Origin: editor.origin,
    "Content-Type": "application/json",
  };
  assert.equal(
    (
      await fetch(editor.origin + "/api/settings", {
        method: "POST",
        headers,
        body: "{}",
      })
    ).status,
    403,
  );
  headers["X-Local-Editor"] = "1";
  assert.equal(
    (
      await fetch(editor.origin + "/api/settings", {
        method: "POST",
        headers,
        body: "null",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fetch(editor.origin + "/api/settings", {
        method: "POST",
        headers,
        body: "not-json",
      })
    ).status,
    400,
  );
  const current = await (
    await fetch(editor.origin + "/api/settings", { headers: { cookie } })
  ).json();
  const body = JSON.stringify({
    ...current,
    data: {
      btcpayUrl: "https://pay.example",
      posAppId: "test-app",
      enabled: false,
    },
  });
  assert.equal(
    (
      await fetch(editor.origin + "/api/settings", {
        method: "POST",
        headers,
        body,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await fetch(editor.origin + "/api/settings", {
        method: "POST",
        headers,
        body,
      })
    ).status,
    409,
  );
});
