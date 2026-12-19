import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { createContentStore, EditorError } from "./content.mjs";
import { createPublisher } from "./git.mjs";

const uiDirectory = path.dirname(fileURLToPath(import.meta.url));
export async function createEditor({ root, port = 4323 }) {
  const store = await createContentStore(root);
  const publisher = createPublisher(store);
  const session = randomBytes(32).toString("hex");
  let origin;
  let writing = false;
  const server = http.createServer(async (req, res) => {
    let ownsWrite = false;
    const headers = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    };
    const json = (status, data) => {
      res.writeHead(status, {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (
        req.headers.host !== new URL(origin).host ||
        (req.headers.origin && req.headers.origin !== origin) ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        throw new EditorError("Richiesta da un’origine non consentita.", 403);
      const url = new URL(req.url, origin);
      if (
        req.method === "GET" &&
        ["/", "/ui.js", "/ui.css"].includes(url.pathname)
      ) {
        const name = url.pathname === "/" ? "ui.html" : url.pathname.slice(1);
        const mime = name.endsWith(".html")
          ? "text/html"
          : name.endsWith(".js")
            ? "text/javascript"
            : "text/css";
        const cookie =
          url.pathname === "/"
            ? {
                "Set-Cookie": `lwb_editor=${session}; HttpOnly; SameSite=Strict; Path=/`,
              }
            : {};
        res.writeHead(200, {
          ...headers,
          ...cookie,
          "Content-Type": mime + "; charset=utf-8",
        });
        res.end(await readFile(path.join(uiDirectory, name)));
        return;
      }
      if (!url.pathname.startsWith("/api/"))
        throw new EditorError("Pagina non trovata.", 404);
      if (
        !(req.headers.cookie ?? "")
          .split(";")
          .some((value) => value.trim() === `lwb_editor=${session}`)
      )
        throw new EditorError(
          "Apri il pannello locale per iniziare la sessione.",
          403,
        );
      if (
        req.method === "POST" &&
        (req.headers.origin !== origin || req.headers["x-local-editor"] !== "1")
      )
        throw new EditorError("Richiesta non consentita.", 403);
      if (req.method === "GET" && url.pathname === "/api/list")
        return json(200, await store.list(url.searchParams.get("kind")));
      if (req.method === "GET" && url.pathname === "/api/document")
        return json(
          200,
          await store.read(
            url.searchParams.get("kind"),
            url.searchParams.get("slug"),
          ),
        );
      if (req.method === "GET" && url.pathname === "/api/settings")
        return json(200, await store.settings());
      if (req.method === "GET" && url.pathname === "/api/git")
        return json(200, await publisher.status());
      if (req.method === "POST") {
        if (publisher.busy || writing)
          throw new EditorError(
            "Attendi il completamento dell’operazione in corso prima di salvare.",
            409,
          );
        writing = true;
        ownsWrite = true;
        const upload = url.pathname === "/api/upload";
        if (
          !upload &&
          !req.headers["content-type"]?.startsWith("application/json")
        )
          throw new EditorError("Formato richiesta non supportato.", 415);
        const limit = upload ? 8 * 1024 * 1024 : 1024 * 1024;
        if (Number(req.headers["content-length"] || 0) > limit)
          throw new EditorError("Il file è troppo grande.", 413);
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit)
            throw new EditorError("Il file è troppo grande.", 413);
          chunks.push(chunk);
        }
        const body = Buffer.concat(chunks);
        if (upload) return json(200, await store.upload(body));
        let input;
        try {
          input = JSON.parse(body.toString("utf8"));
        } catch {
          throw new EditorError("Dati non validi.");
        }
        if (!input || typeof input !== "object" || Array.isArray(input))
          throw new EditorError("Dati non validi.");
        if (url.pathname === "/api/document")
          return json(200, await store.save(input));
        if (url.pathname === "/api/settings")
          return json(200, await store.saveSettings(input));
        if (url.pathname === "/api/git")
          return json(202, await publisher.start(input.action, input));
      }
      throw new EditorError("Operazione non disponibile.", 404);
    } catch (error) {
      json(error.status || 500, {
        error:
          error instanceof EditorError
            ? error.message
            : "Operazione non riuscita. Controlla i dati e riprova.",
      });
    } finally {
      if (ownsWrite) writing = false;
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      origin = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
  return { server, origin };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = path.resolve(uiDirectory, "../..");
  const editor = await createEditor({ root });
  console.log(
    `\nLWB · Pannello locale\n\n  Gestione:  ${editor.origin}\n  Anteprima: http://127.0.0.1:4321 (avvia npm run dev in un secondo terminale)\n\n  Premi Ctrl+C per chiudere il pannello.\n`,
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => editor.server.close(() => process.exit(0)));
}
