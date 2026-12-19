import {
  lstat,
  realpath,
  readFile,
  readdir,
  mkdir,
  writeFile,
  rename,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { parse, stringify } from "yaml";
import { checkoutAction } from "../../src/lib/shop.ts";

export class EditorError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export const revision = (value) =>
  createHash("sha256").update(value).digest("hex");
const folders = {
  blog: "src/content/blog",
  store: "src/content/bottega",
  pages: "src/content/pages",
};
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function validSlug(value) {
  if (
    typeof value !== "string" ||
    value.length > 80 ||
    !slugPattern.test(value)
  )
    throw new EditorError(
      "Usa un indirizzo breve, con lettere minuscole, numeri e trattini.",
    );
  return value;
}
function text(value, label, max = 500, required = true) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim()) ||
    /\0/.test(value)
  )
    throw new EditorError(`Controlla il campo ${label}.`);
  return value.trim();
}
export function validateData(kind, input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new EditorError("Contenuto non valido.");
  if (kind === "pages") return { title: text(input.title, "titolo", 180) };
  const data = {
    titolo: text(input.titolo, "titolo", 180),
    descrizione: text(input.descrizione, "descrizione", 500),
  };
  if (typeof input.bozza !== "boolean")
    throw new EditorError("Scegli bozza o pubblicato.");
  if (kind === "blog") {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(input.pubblicato ?? "") ||
      !Number.isFinite(Date.parse(input.pubblicato)) ||
      new Date(input.pubblicato).toISOString().slice(0, 10) !== input.pubblicato
    )
      throw new EditorError("Inserisci una data valida.");
    if (!["woodworking", "linux", "field-notes"].includes(input.categoria))
      throw new EditorError("Scegli una categoria.");
    Object.assign(data, {
      pubblicato: input.pubblicato,
      categoria: input.categoria,
    });
  } else if (kind === "store") {
    if (
      typeof input.prezzoEur !== "number" ||
      !Number.isFinite(input.prezzoEur) ||
      input.prezzoEur < 0.01 ||
      input.prezzoEur > 1000000
    )
      throw new EditorError(
        "Inserisci un prezzo in euro di almeno un centesimo.",
      );
    if (!["disponibile", "in-lavorazione", "venduto"].includes(input.stato))
      throw new EditorError("Scegli lo stato del prodotto.");
    Object.assign(data, {
      prezzoEur: Math.round(input.prezzoEur * 100) / 100,
      stato: input.stato,
      essenza: text(input.essenza, "legno", 100),
    });
    for (const field of ["misure", "finitura", "foto", "fotoAlt", "btcpayId"]) {
      if (input[field] !== undefined && input[field] !== "")
        data[field] = text(input[field], field, 300, false);
    }
    if (
      data.foto &&
      !/^\.\/(?:images\/)?[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(?:png|jpe?g|webp)$/i.test(
        data.foto,
      )
    )
      throw new EditorError("Carica una foto JPG, PNG o WebP dal pannello.");
  } else throw new EditorError("Sezione non valida.");
  return { ...data, bozza: input.bozza };
}
export function validateSettings(input) {
  const data = {
    btcpayUrl: text(input?.btcpayUrl, "URL BTCPay", 500, false),
    posAppId: text(input?.posAppId, "ID app", 150, false),
    enabled: input?.enabled,
  };
  if (typeof data.enabled !== "boolean")
    throw new EditorError("Impostazione checkout non valida.");
  try {
    if (data.btcpayUrl)
      checkoutAction({
        ...data,
        posAppId: data.posAppId || "validation",
        enabled: true,
      });
  } catch {
    throw new EditorError(
      "Usa l’URL pubblico HTTPS di BTCPay, senza credenziali, parametri o frammenti.",
    );
  }
  if (data.enabled && (!data.btcpayUrl || !data.posAppId))
    throw new EditorError(
      "Per attivare il checkout servono URL BTCPay e ID dell’app.",
    );
  return data;
}
export function imageExtension(bytes) {
  if (bytes.length > 8 * 1024 * 1024 || bytes.length < 12)
    throw new EditorError("Carica una foto valida, massimo 8 MB.");
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return "png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  throw new EditorError("Sono supportate solo foto JPG, PNG e WebP.");
}
export async function createContentStore(directory) {
  const root = await realpath(directory);
  async function safe(relative) {
    const target = path.resolve(root, relative);
    if (target === root || !target.startsWith(root + path.sep))
      throw new EditorError("Percorso non consentito.");
    let current = root;
    for (const part of path.relative(root, target).split(path.sep)) {
      current = path.join(current, part);
      try {
        if ((await lstat(current)).isSymbolicLink())
          throw new EditorError(
            "I collegamenti simbolici non sono modificabili dal pannello.",
          );
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    return target;
  }
  function relative(kind, slug) {
    if (!Object.hasOwn(folders, kind))
      throw new EditorError("Sezione non valida.");
    validSlug(slug);
    if (kind === "pages" && slug !== "philosophy")
      throw new EditorError("Pagina non gestibile.");
    return `${folders[kind]}/${slug}.md`;
  }
  async function optionalRead(filename) {
    try {
      return await readFile(filename, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  async function atomic(relativePath, value, expectedRevision) {
    const filename = await safe(relativePath);
    const previous = await optionalRead(filename);
    if ((previous === null ? null : revision(previous)) !== expectedRevision)
      throw new EditorError(
        "Il file è cambiato dopo l’apertura. Riaprilo prima di salvare: le modifiche esistenti sono state conservate.",
        409,
      );
    await mkdir(path.dirname(filename), { recursive: true });
    await safe(relativePath);
    const temporary = filename + `.editor-${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, value, { flag: "wx", mode: 0o644 });
      const current = await optionalRead(await safe(relativePath));
      if (current !== previous)
        throw new EditorError(
          "Il file è stato modificato nel frattempo. Riaprilo prima di salvare.",
          409,
        );
      await rename(temporary, filename);
    } finally {
      await unlink(temporary).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
    return revision(value);
  }
  async function read(kind, slug) {
    const source = await optionalRead(await safe(relative(kind, slug)));
    if (source === null) throw new EditorError("Contenuto non trovato.", 404);
    const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(
      source,
    );
    if (!match)
      throw new EditorError(
        "Questo file non contiene intestazioni Markdown valide.",
      );
    const data = parse(match[1], { maxAliasCount: 0 });
    return {
      kind,
      slug,
      data,
      body: match[2].replace(/^\r?\n/, ""),
      revision: revision(source),
    };
  }
  async function list(kind) {
    if (!Object.hasOwn(folders, kind))
      throw new EditorError("Sezione non valida.");
    const folder = await safe(folders[kind]);
    const entries = await readdir(folder, { withFileTypes: true });
    const result = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      const slug = entry.name.slice(0, -3);
      if (kind === "pages" && slug !== "philosophy") continue;
      const document = await read(kind, slug);
      result.push({
        slug,
        title: document.data.titolo || document.data.title,
        draft: document.data.bozza,
        state: document.data.stato,
        date: document.data.pubblicato,
      });
    }
    return result.sort(
      (a, b) =>
        String(b.date || "").localeCompare(String(a.date || "")) ||
        a.title.localeCompare(b.title),
    );
  }
  async function save(input) {
    const filename = relative(input.kind, input.slug);
    const data = validateData(input.kind, input.data);
    if (typeof input.body !== "string" || input.body.length > 500000)
      throw new EditorError("Testo troppo lungo o non valido.");
    if (data.foto)
      await readFile(await safe(`${folders.store}/${data.foto.slice(2)}`));
    const value = `---\n${stringify(data, { lineWidth: 0 })}---\n\n${input.body.trim()}\n`;
    return { revision: await atomic(filename, value, input.revision ?? null) };
  }
  async function settings() {
    const source = await readFile(await safe("src/data/shop.json"), "utf8");
    return { data: JSON.parse(source), revision: revision(source) };
  }
  async function saveSettings(input) {
    const data = validateSettings(input.data);
    return {
      revision: await atomic(
        "src/data/shop.json",
        JSON.stringify(data, null, 2) + "\n",
        input.revision ?? null,
      ),
    };
  }
  async function upload(bytes) {
    const extension = imageExtension(bytes);
    const name = `${randomUUID()}.${extension}`;
    const filename = await safe(`${folders.store}/images/${name}`);
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(await safe(`${folders.store}/images/${name}`), bytes, {
      flag: "wx",
      mode: 0o644,
    });
    return { foto: `./images/${name}` };
  }
  return { root, safe, read, list, save, settings, saveSettings, upload };
}
