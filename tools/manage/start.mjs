import path from "node:path";
import { fileURLToPath } from "node:url";
import { createEditor } from "./server.mjs";

process.env.ASTRO_TELEMETRY_DISABLED = "1";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
let preview;
let editor;
try {
  editor = await createEditor({ root });
  let existing = null;
  try {
    const response = await fetch("http://127.0.0.1:4321/", {
      signal: AbortSignal.timeout(1000),
    });
    existing = await response.text();
  } catch (error) {
    if (error.name === "TimeoutError")
      throw new Error(
        "La porta 4321 non risponde. Controlla il terminale dell’anteprima.",
      );
  }
  if (existing !== null) {
    if (!/<title>[^<]*lwb\.one[^<]*<\/title>/.test(existing))
      throw new Error(
        "La porta 4321 è occupata da un altro sito. Chiudilo o avvia l’anteprima del progetto prima di usare il pannello.",
      );
  } else {
    const { dev } = await import("astro");
    preview = await dev({ root, server: { host: "127.0.0.1", port: 4321 } });
    if (preview.address.port !== 4321)
      throw new Error(
        "La porta 4321 è occupata. Riavvia il pannello dopo averla liberata.",
      );
  }
  console.log(
    `\nLWB · Il tuo banco di lavoro\n\n  Pannello:  ${editor.origin}\n  Anteprima: http://127.0.0.1:4321\n\n  Apri il pannello nel browser. Premi Ctrl+C qui quando hai finito.\n`,
  );
} catch (error) {
  if (preview) await preview.stop();
  if (editor) await new Promise((resolve) => editor.server.close(resolve));
  console.error(
    error.code === "EADDRINUSE"
      ? "Il pannello è già aperto sulla porta 4323: visita http://127.0.0.1:4323."
      : error.message,
  );
  process.exitCode = 1;
}
if (!process.exitCode)
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
      await Promise.all([
        new Promise((resolve) => editor.server.close(resolve)),
        preview?.stop(),
      ]);
      process.exit(0);
    });
