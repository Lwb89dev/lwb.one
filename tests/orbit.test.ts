import { test } from "node:test";
import assert from "node:assert/strict";
import type { CollectionEntry } from "astro:content";
import { buildOrbit, searchOrbit } from "../src/lib/orbit.ts";

const categories = {
  woodworking: "Woodworking",
  linux: "Linux",
  "field-notes": "Field notes",
};
function post(
  id: string,
  category: "woodworking" | "linux" | "field-notes" = "woodworking",
): CollectionEntry<"blog"> {
  return {
    id,
    collection: "blog",
    data: {
      titolo: id,
      descrizione: `Notes about ${id}`,
      pubblicato: new Date("2026-12-19"),
      categoria: category,
      bozza: false,
    },
  };
}
function piece(id: string): CollectionEntry<"bottega"> {
  return {
    id,
    collection: "bottega",
    data: {
      titolo: id,
      descrizione: "A wooden piece",
      prezzoEur: 45,
      stato: "disponibile",
      essenza: "Walnut",
      bozza: false,
    },
  };
}

test("Orbit uses actual topic counts and does not invent activity for empty categories", () => {
  const orbit = buildOrbit({
    pathname: "/",
    posts: [post("a"), post("b"), post("c", "linux")],
    pieces: [],
    categories,
  });
  assert.deepEqual(
    orbit.topics.map(({ id, count }) => [id, count]),
    [
      ["woodworking", 2],
      ["linux", 1],
    ],
  );
  assert.deepEqual(
    buildOrbit({ pathname: "/", posts: [], pieces: [], categories }).topics,
    [],
  );
});

test("an article gets related notes from its own topic, excluding the current article", () => {
  const posts = [
    post("reading"),
    post("other-system", "linux"),
    post("joinery"),
    post("finish"),
  ];
  const orbit = buildOrbit({
    pathname: "/blog/reading/",
    posts,
    pieces: [],
    categories,
  });
  assert.equal(orbit.currentPost?.id, "reading");
  assert.deepEqual(
    orbit.recent.map((note) => note.id),
    ["joinery", "finish"],
  );
  const single = buildOrbit({
    pathname: "/blog/reading/",
    posts: [post("reading"), post("linux-note", "linux")],
    pieces: [],
    categories,
  });
  assert.deepEqual(
    single.recent.map((note) => note.id),
    ["linux-note"],
  );
});

test("a product gets its own state and excludes itself from other pieces", () => {
  const orbit = buildOrbit({
    pathname: "/store/walnut-board",
    posts: [],
    pieces: [piece("walnut-board"), piece("box")],
    categories,
  });
  assert.equal(orbit.currentPiece?.data.prezzoEur, 45);
  assert.deepEqual(
    orbit.relatedPieces.map((item) => item.id),
    ["box"],
  );
});

test("search is local, accent-insensitive, matches every term, and is bounded", () => {
  const posts = [
    post("café-tools"),
    post("linux-tools", "linux"),
    post("other"),
  ];
  const orbit = buildOrbit({
    pathname: "/",
    posts,
    pieces: [piece("walnut-board")],
    categories,
  });
  assert.deepEqual(
    searchOrbit(orbit.entries, "cafe woodworking").map((item) => item.title),
    ["café-tools"],
  );
  assert.deepEqual(
    searchOrbit(orbit.entries, "linux tools").map((item) => item.title),
    ["linux-tools"],
  );
  assert.equal(searchOrbit(orbit.entries, "walnut")[0].kind, "Woodwork");
  assert.equal(searchOrbit(orbit.entries, "notes", 1).length, 1);
  assert.deepEqual(searchOrbit(orbit.entries, "   "), []);
  assert.deepEqual(searchOrbit(orbit.entries, "does-not-exist"), []);
});

test("search URLs preserve nested slugs and safely encode characters with URL meaning", () => {
  const orbit = buildOrbit({
    pathname: "/",
    posts: [post("notes/a#b")],
    pieces: [],
    categories,
  });
  assert.equal(searchOrbit(orbit.entries, "a#b")[0].href, "/blog/notes/a%23b/");
  assert.equal(
    orbit.entries.find((item) => item.kind === "Page")?.href,
    "/philosophy/",
  );
});
