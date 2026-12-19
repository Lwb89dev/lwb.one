import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { EditorError, revision } from "./content.mjs";

const roots = [
  "src/",
  "public/",
  "tests/",
  "tools/",
  "docs/",
  ".github/workflows/",
];
const exact = [
  ".gitignore",
  "README.md",
  "package.json",
  "package-lock.json",
  "astro.config.mjs",
  "tsconfig.json",
];
export function managedPath(filename) {
  if (
    typeof filename !== "string" ||
    filename.includes("\\") ||
    filename
      .split("/")
      .some(
        (part) =>
          part === ".." ||
          (part.startsWith(".") &&
            part !== ".github" &&
            filename !== ".gitignore"),
      )
  )
    return false;
  if (exact.includes(filename)) return true;
  return (
    roots.some((root) => filename.startsWith(root)) &&
    /\.(?:astro|html|[cm]?js|ts|css|json|md|svg|txt|xml|ya?ml|png|jpe?g|webp)$/i.test(
      filename,
    ) &&
    !/(?:^|\/)(?:credentials|secrets?)(?:\.|\/|$)/i.test(filename)
  );
}
function run(root, command, args, accepted = [0]) {
  return new Promise((resolve, reject) => {
    const environment = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
    for (const key of [
      "GIT_AUTHOR_NAME",
      "GIT_AUTHOR_EMAIL",
      "GIT_COMMITTER_NAME",
      "GIT_COMMITTER_EMAIL",
    ])
      delete environment[key];
    const child = spawn(command, args, {
      cwd: root,
      shell: false,
      env: environment,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let size = 0;
    child.stdout.on("data", (chunk) => {
      size += chunk.length;
      if (size < 2 * 1024 * 1024) output += chunk;
    });
    child.stderr.on("data", () => {});
    const timer = setTimeout(() => child.kill("SIGTERM"), 180000);
    child.on("error", () => {
      clearTimeout(timer);
      reject(
        new EditorError(
          "Comando non disponibile. Controlla Git e Node nel terminale.",
        ),
      );
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (accepted.includes(code)) resolve({ output: output.trimEnd(), code });
      else
        reject(
          new EditorError(
            `Il comando ${command} ${args[0]} non è riuscito. Controllalo nel terminale; nessuna operazione distruttiva è stata eseguita.`,
          ),
        );
    });
  });
}
export function createPublisher(store) {
  let busy = false;
  let checked = null;
  let reviewed = null;
  let task = {
    state: "idle",
    message: "Controlla il sito prima di creare il commit.",
  };
  const git = (args, accepted) => run(store.root, "git", args, accepted);
  async function snapshot() {
    const { output: top } = await git(["rev-parse", "--show-toplevel"]);
    if (top !== store.root)
      throw new EditorError(
        "Il progetto deve avere un repository Git proprio.",
      );
    const { output } = await git([
      "status",
      "--porcelain=v1",
      "-z",
      "--untracked-files=all",
    ]);
    const records = output.split("\0").filter(Boolean);
    const files = [];
    let unmanaged = 0;
    for (let index = 0; index < records.length; index++) {
      const record = records[index];
      const state = record.slice(0, 2);
      const filename = record.slice(3);
      if (state.includes("R") || state.includes("C")) {
        index++;
        throw new EditorError(
          "Ci sono rinomine Git da gestire manualmente prima di pubblicare.",
        );
      }
      if (/U|AA|DD/.test(state))
        throw new EditorError("Risolvi i conflitti Git prima di pubblicare.");
      if (managedPath(filename)) files.push({ path: filename, state });
      else unmanaged++;
    }
    const { output: staged } = await git([
      "diff",
      "--cached",
      "--name-only",
      "-z",
    ]);
    const { output: branch } = await git(["branch", "--show-current"]);
    const { output: remotes } = await git(["remote"]);
    const hasRemote = remotes.split("\n").includes("origin");
    const { output: remoteUrl } = hasRemote
      ? await git(["remote", "get-url", "origin"])
      : { output: "" };
    const destinationValid =
      /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)Lwb89dev\/lwb\.one(?:\.git)?$/.test(
        remoteUrl,
      );
    const { output: name } = await git(["config", "user.name"], [0, 1]);
    const { output: email } = await git(["config", "user.email"], [0, 1]);
    const hashes = [];
    for (const file of files) {
      const safe = await store.safe(file.path);
      try {
        hashes.push(revision(await readFile(safe)));
      } catch (error) {
        if (error.code === "ENOENT") hashes.push("deleted");
        else throw error;
      }
    }
    const { output: head } = await git(
      ["rev-parse", "--verify", "HEAD"],
      [0, 128],
    );
    const fingerprint = revision(
      JSON.stringify({ files, hashes, head, branch, staged, remoteUrl }),
    );
    return {
      files,
      unmanaged,
      branch,
      hasRemote,
      destinationValid,
      hasIdentity: Boolean(name && email),
      hasStaged: Boolean(staged),
      fingerprint,
      head: head || null,
    };
  }
  async function status() {
    const state = await snapshot();
    reviewed = state.fingerprint;
    return { ...state, checked: checked === state.fingerprint, busy, task };
  }
  async function verify(fingerprint) {
    const state = await snapshot();
    if (state.fingerprint !== fingerprint || reviewed !== fingerprint)
      throw new EditorError(
        "I file sono cambiati. Aggiorna la revisione prima di continuare.",
        409,
      );
    return state;
  }
  async function start(action, input) {
    if (busy) throw new EditorError("Un’operazione è già in corso.", 409);
    const state = await verify(input.fingerprint);
    if (busy) throw new EditorError("Un’operazione è già in corso.", 409);
    if (!["check", "commit", "push"].includes(action))
      throw new EditorError("Operazione non valida.");
    if (state.hasStaged && action !== "push")
      throw new EditorError(
        "Ci sono file già in staging. Gestiscili nel terminale prima di usare la pubblicazione guidata.",
      );
    if (action === "commit") {
      if (checked !== state.fingerprint)
        throw new EditorError(
          "Esegui prima il controllo del sito su queste modifiche.",
        );
      if (!state.hasIdentity)
        throw new EditorError(
          "Configura la tua identità Git nel terminale. Il pannello non cambia l’autore dei commit.",
        );
      if (!state.files.length)
        throw new EditorError("Nessuna modifica da registrare.");
      if (
        typeof input.message !== "string" ||
        !input.message.trim() ||
        input.message.length > 200 ||
        /[\r\n\0]/.test(input.message)
      )
        throw new EditorError(
          "Scrivi una breve descrizione delle modifiche, su una sola riga.",
        );
    }
    if (action === "push") {
      if (!state.hasRemote)
        throw new EditorError(
          "Il repository remoto origin non è ancora configurato. Segui la guida locale.",
        );
      if (!state.destinationValid)
        throw new EditorError(
          "La destinazione origin non corrisponde a Lwb89dev/lwb.one. Controllala nel terminale prima del push.",
        );
      if (state.files.length || state.hasStaged)
        throw new EditorError("Crea prima il commit delle modifiche.");
      if (state.unmanaged)
        throw new EditorError(
          "Ci sono modifiche fuori dai file gestiti. Controllale nel terminale prima del push.",
        );
      if (!state.branch || !state.head)
        throw new EditorError("Serve un commit su un branch prima del push.");
    }
    busy = true;
    task = {
      state: "running",
      message:
        action === "check"
          ? "Controllo test e build in corso…"
          : action === "commit"
            ? "Creazione del commit locale…"
            : "Invio dei commit a origin…",
    };
    void (async () => {
      try {
        if (action === "check") {
          await run(store.root, "npm", ["test"]);
          await run(store.root, "npm", ["run", "build"]);
          await verify(state.fingerprint);
          checked = state.fingerprint;
          task = {
            state: "success",
            message: "Test e build superati. Ora puoi creare il commit.",
          };
        } else if (action === "commit") {
          await verify(state.fingerprint);
          await git(["add", "--", ...state.files.map((file) => file.path)]);
          const { output: stagedFiles } = await git([
            "diff",
            "--cached",
            "--name-only",
            "-z",
          ]);
          const expected = state.files.map((file) => file.path).sort();
          const actual = stagedFiles.split("\0").filter(Boolean).sort();
          if (JSON.stringify(expected) !== JSON.stringify(actual))
            throw new EditorError(
              "L’elenco dei file in staging è cambiato. Controllalo nel terminale prima di continuare.",
            );
          await git(["diff", "--cached", "--check"]);
          // Only explicitly reviewed files were staged. Keep the configured user as sole author.
          await git(["commit", "-m", input.message.trim()]);
          checked = null;
          task = {
            state: "success",
            message:
              "Commit creato in locale. Il sito online non è ancora cambiato.",
          };
        } else {
          await verify(state.fingerprint);
          await git(["push", "--set-upstream", "origin", state.branch]);
          task = {
            state: "success",
            message:
              "Push completato su origin. La messa online dipende dall’hosting configurato.",
          };
        }
      } catch (error) {
        checked = null;
        task = { state: "error", message: error.message };
      } finally {
        busy = false;
      }
    })();
    return { accepted: true };
  }
  return {
    status,
    start,
    get busy() {
      return busy;
    },
  };
}
