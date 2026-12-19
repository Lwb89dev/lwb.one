const workspace = document.querySelector("#workspace");
const notice = document.querySelector("#notice");
let currentView = "blog";
let dirty = false;
let poll;
let settingsRevision;
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on"))
      node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "class") node.className = value;
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(
    ...children.flat().filter((value) => value !== null && value !== undefined),
  );
  return node;
}
function show(message, error = false) {
  notice.textContent = message;
  notice.classList.toggle("error", error);
  notice.hidden = false;
}
async function api(url, body, raw = false) {
  const response = await fetch(
    url,
    body === undefined
      ? { credentials: "same-origin" }
      : {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": raw
              ? "application/octet-stream"
              : "application/json",
            "X-Local-Editor": "1",
          },
          body: raw ? body : JSON.stringify(body),
        },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Operazione non riuscita.");
  return result;
}
function attempt(action) {
  return async (event) => {
    try {
      await action(event);
    } catch (error) {
      show(error.message, true);
    }
  };
}
function external(label, href) {
  return el("a", { href, target: "_blank", rel: "noopener noreferrer" }, label);
}
function intro(kicker, title, description) {
  return [
    el("p", { class: "eyebrow" }, kicker),
    el("h1", {}, title),
    el("p", { class: "intro" }, description),
  ];
}
async function confirmAction(title, text, label = "Continua") {
  const dialog = document.querySelector("#confirmation");
  document.querySelector("#confirm-title").textContent = title;
  document.querySelector("#confirm-text").textContent = text;
  document.querySelector("#confirm-action").textContent = label;
  dialog.showModal();
  return new Promise((resolve) =>
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "confirm"),
      { once: true },
    ),
  );
}
async function leave() {
  return (
    !dirty ||
    (await confirmAction(
      "Hai modifiche non salvate.",
      "Se continui, il testo che non hai salvato andrà perso.",
      "Continua senza salvare",
    ))
  );
}
function field(label, name, value = "", options = {}) {
  const input = el(options.tag || "input", { name, value, ...options });
  const wrapper = el(
    "label",
    { class: `field ${options.wide ? "wide" : ""}` },
    label,
    input,
  );
  if (options.help) wrapper.append(el("span", { class: "help" }, options.help));
  return { wrapper, input };
}
function selectField(label, name, value, items) {
  const select = el(
    "select",
    { name },
    items.map(([id, text]) =>
      el("option", { value: id, selected: id === value }, text),
    ),
  );
  return {
    wrapper: el("label", { class: "field" }, label, select),
    input: select,
  };
}
function previewPath(kind, slug) {
  return kind === "pages"
    ? "/philosophy/"
    : `/${kind === "store" ? "store" : "blog"}/${encodeURIComponent(slug)}/`;
}
async function list(kind) {
  const rows = await api("/api/list?kind=" + kind);
  const title = kind === "blog" ? "Le tue note." : "I tuoi pezzi.";
  const create = el(
    "button",
    { onclick: attempt(async () => edit(kind)) },
    kind === "blog" ? "+ Nuovo articolo" : "+ Nuovo prodotto",
  );
  const heading = el(
    "div",
    { class: "heading-row" },
    el(
      "div",
      {},
      el(
        "p",
        { class: "eyebrow" },
        kind === "blog" ? "01 / Blog" : "03 / Store",
      ),
      el("h1", {}, title),
      el(
        "p",
        {},
        "Modifica qui. Il sito online cambia solo dopo la pubblicazione.",
      ),
    ),
    create,
  );
  const container = el("div", { class: "content-list" });
  for (const row of rows) {
    container.append(
      el(
        "article",
        { class: "content-row" },
        el(
          "div",
          {},
          el("h3", {}, row.title),
          el(
            "p",
            { class: "meta" },
            row.slug + (row.date ? " · " + row.date : ""),
          ),
        ),
        el(
          "span",
          { class: "badge" + (row.draft ? " draft" : "") },
          row.draft ? "Bozza" : "Pubblicato",
        ),
        el(
          "button",
          {
            class: "secondary",
            onclick: attempt(async () => edit(kind, row.slug)),
          },
          "Modifica",
        ),
      ),
    );
  }
  if (!rows.length)
    container.append(
      el(
        "p",
        { class: "empty" },
        "Parti dal primo contenuto. Puoi tenerlo in bozza finché non è pronto.",
      ),
    );
  workspace.replaceChildren(heading, container);
}
async function edit(kind, slug) {
  const fresh = !slug;
  const document = fresh
    ? {
        kind,
        slug: "",
        revision: null,
        data:
          kind === "blog"
            ? {
                categoria: "field-notes",
                pubblicato: new Date().toISOString().slice(0, 10),
                bozza: true,
              }
            : { stato: "in-lavorazione", bozza: true },
        body: "",
      }
    : await api(`/api/document?kind=${kind}&slug=${encodeURIComponent(slug)}`);
  const data = document.data;
  const form = el("form");
  const grid = el("div", { class: "form-grid" });
  const controls = {};
  const add = (item) => {
    grid.append(item.wrapper);
    controls[item.input.name] = item.input;
    return item.input;
  };
  const page = kind === "pages";
  const title = add(
    field(
      page ? "Titolo della pagina" : "Titolo (in inglese)",
      page ? "title" : "titolo",
      data.titolo || data.title || "",
      { required: true, maxLength: 180, wide: true },
    ),
  );
  if (!page) {
    const slugInput = add(
      field("Indirizzo", "slug", document.slug, {
        required: true,
        readOnly: !fresh,
        pattern: "[a-z0-9]+(-[a-z0-9]+)*",
        maxLength: 80,
        help: "Lettere minuscole e trattini. Una volta creato, resta invariato per conservare i link.",
      }),
    );
    if (fresh)
      title.addEventListener("input", () => {
        if (!slugInput.dataset.custom)
          slugInput.value = title.value
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 80);
      });
    slugInput.addEventListener("input", () => (slugInput.dataset.custom = "1"));
    add(
      field("Descrizione breve", "descrizione", data.descrizione || "", {
        required: true,
        maxLength: 500,
        wide: true,
      }),
    );
  }
  if (kind === "blog") {
    add(
      field("Data", "pubblicato", data.pubblicato || "", {
        type: "date",
        required: true,
      }),
    );
    add(
      selectField("Categoria", "categoria", data.categoria, [
        ["woodworking", "Woodworking"],
        ["linux", "Linux"],
        ["field-notes", "Field notes"],
      ]),
    );
  }
  if (kind === "store") {
    add(
      field("Prezzo in euro", "prezzoEur", data.prezzoEur ?? "", {
        type: "number",
        min: ".01",
        max: "1000000",
        step: ".01",
        required: true,
      }),
    );
    add(
      selectField("Stato del pezzo", "stato", data.stato, [
        ["in-lavorazione", "In lavorazione"],
        ["disponibile", "Disponibile"],
        ["venduto", "Venduto"],
      ]),
    );
    for (const [name, label] of [
      ["essenza", "Legno"],
      ["misure", "Dimensioni"],
      ["finitura", "Finitura"],
      ["btcpayId", "ID prodotto in BTCPay"],
    ])
      add(
        field(label, name, data[name] || "", {
          required: name === "essenza",
          maxLength: 300,
        }),
      );
    const photo = add(
      field("Foto del prodotto", "foto", data.foto || "", {
        readOnly: true,
        wide: true,
        help: "JPG, PNG o WebP, massimo 8 MB. Rimuovi i dati GPS prima di caricare.",
      }),
    );
    const upload = el("input", {
      type: "file",
      accept: "image/jpeg,image/png,image/webp",
      "aria-label": "Carica foto prodotto",
      onchange: attempt(async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        if (file.size > 8 * 1024 * 1024)
          throw new Error("Foto troppo grande: massimo 8 MB.");
        const result = await api("/api/upload", await file.arrayBuffer(), true);
        photo.value = result.foto;
        dirty = true;
        show("Foto aggiunta in locale. Salva il prodotto per associarla.");
      }),
    });
    grid.append(el("div", { class: "wide photo-input" }, upload));
    add(
      field("Descrizione della foto", "fotoAlt", data.fotoAlt || "", {
        wide: true,
        maxLength: 300,
      }),
    );
  }
  const body = el("textarea", {
    name: "body",
    value: document.body,
    spellcheck: true,
    "aria-label": "Testo del contenuto",
  });
  const toolbar = el("div", { class: "toolbar" });
  for (const [label, prefix, suffix] of [
    ["Titolo", "## ", ""],
    ["Grassetto", "**", "**"],
    ["Corsivo", "*", "*"],
    ["Link", "[", "](https://example.com)"],
    ["Elenco", "- ", ""],
    ["Codice", "`", "`"],
  ])
    toolbar.append(
      el(
        "button",
        {
          type: "button",
          onclick: () => {
            const start = body.selectionStart,
              end = body.selectionEnd;
            body.setRangeText(
              prefix + body.value.slice(start, end) + suffix,
              start,
              end,
              "end",
            );
            body.focus();
            dirty = true;
          },
        },
        label,
      ),
    );
  grid.append(
    el(
      "div",
      { class: "wide" },
      el("label", { class: "field" }, "Testo (in inglese)", toolbar, body),
      el(
        "p",
        { class: "help" },
        "Usa una riga vuota per separare i paragrafi. L’anteprima mostra il risultato reale dopo il salvataggio.",
      ),
    ),
  );
  if (!page) {
    const checkbox = el("input", {
      type: "checkbox",
      name: "bozza",
      checked: data.bozza,
    });
    controls.bozza = checkbox;
    grid.append(
      el(
        "label",
        { class: "check-field wide" },
        checkbox,
        el(
          "span",
          {},
          "Mantieni in bozza",
          el(
            "small",
            { class: "help" },
            " — visibile nell’anteprima locale, escluso dal sito pubblico.",
          ),
        ),
      ),
    );
  }
  const save = el("button", { type: "submit" }, "Salva in locale");
  const back = el(
    "button",
    {
      type: "button",
      class: "secondary",
      onclick: attempt(async () => {
        if (await leave()) {
          dirty = false;
          await render(currentView);
        }
      }),
    },
    "Torna all’elenco",
  );
  const actions = el("div", { class: "actions" }, save);
  if (!page) actions.append(back);
  if (!fresh)
    actions.append(
      external(
        "Anteprima di questa pagina ↗",
        "http://127.0.0.1:4321" + previewPath(kind, slug),
      ),
    );
  form.append(grid, actions);
  form.addEventListener("input", () => (dirty = true));
  form.addEventListener(
    "submit",
    attempt(async (event) => {
      event.preventDefault();
      save.disabled = true;
      try {
        const fields = Object.fromEntries(
          Object.entries(controls)
            .filter(([key]) => key !== "slug")
            .map(([key, input]) => [
              key,
              key === "bozza"
                ? input.checked
                : key === "prezzoEur"
                  ? Number(input.value)
                  : input.value,
            ]),
        );
        const result = await api("/api/document", {
          kind,
          slug: page ? "philosophy" : controls.slug.value,
          data: fields,
          body: body.value,
          revision: document.revision,
        });
        document.revision = result.revision;
        dirty = false;
        show("Salvato sul tuo computer. Apri l’anteprima per controllare.");
        if (fresh) await edit(kind, controls.slug.value);
      } finally {
        save.disabled = false;
      }
    }),
  );
  workspace.replaceChildren(
    ...intro(
      page ? "02 / Filosofia" : kind === "blog" ? "01 / Blog" : "03 / Store",
      page
        ? "Le tue parole."
        : fresh
          ? "Qualcosa di nuovo."
          : "Di nuovo al banco.",
      page
        ? "Questo spazio è tuo: scrivi la tua filosofia con calma."
        : "Compila i campi e salva. Nessun cambiamento va online automaticamente.",
    ),
    form,
  );
}
async function settings() {
  const result = await api("/api/settings");
  settingsRevision = result.revision;
  const data = result.data;
  const url = field("URL pubblico BTCPay", "btcpayUrl", data.btcpayUrl, {
    type: "url",
    placeholder: "https://pay.example.com",
    help: "Solo URL pubblico: nessuna password, API key o seed.",
  });
  const id = field("ID app Point of Sale", "posAppId", data.posAppId, {
    maxLength: 150,
  });
  const enabled = el("input", { type: "checkbox", checked: data.enabled });
  const form = el(
    "form",
    {},
    el(
      "div",
      { class: "form-grid" },
      url.wrapper,
      id.wrapper,
      el(
        "label",
        { class: "check-field wide" },
        enabled,
        "Abilita il checkout: ho verificato sia Lightning sia on-chain, prezzi, inventario e spedizioni.",
      ),
    ),
    el(
      "div",
      { class: "actions" },
      el("button", { type: "submit" }, "Salva impostazioni"),
    ),
  );
  form.addEventListener("input", () => (dirty = true));
  form.addEventListener(
    "submit",
    attempt(async (event) => {
      event.preventDefault();
      const saved = await api("/api/settings", {
        revision: settingsRevision,
        data: {
          btcpayUrl: url.input.value,
          posAppId: id.input.value,
          enabled: enabled.checked,
        },
      });
      settingsRevision = saved.revision;
      dirty = false;
      show(
        "Impostazioni salvate in locale. Controlla il sito prima di pubblicarle.",
      );
    }),
  );
  const steps = el(
    "ol",
    { class: "steps" },
    el(
      "li",
      {},
      "Crea uno store su un’istanza BTCPay. Collega un wallet Bitcoin on-chain e configura il metodo Lightning in BTCPay.",
    ),
    el(
      "li",
      {},
      "Crea un’app Point of Sale. Aggiungi i prodotti con prezzo fisso e inventario; usa lo stesso ID nelle schede del sito.",
    ),
    el(
      "li",
      {},
      "Configura il modulo indirizzo e le spese di spedizione. Definisci le conferme on-chain richieste per la liquidazione.",
    ),
    el(
      "li",
      {},
      "Inserisci qui URL e ID app. Verifica entrambi i metodi con piccoli acquisti di prova e poi abilita il checkout.",
    ),
  );
  workspace.replaceChildren(
    ...intro(
      "₿ / Pagamenti",
      "Bitcoin, come preferisci.",
      "Il cliente sceglie Lightning oppure Bitcoin on-chain nel checkout BTCPay. Gli ordini e i pagamenti si gestiscono lì; il sito espone la vetrina.",
    ),
    el(
      "div",
      { class: "box" },
      el("h2", {}, "Prima attiva BTCPay"),
      steps,
      external(
        "Guida ufficiale BTCPay ↗",
        "https://docs.btcpayserver.org/Guide/",
      ),
    ),
    form,
    el(
      "p",
      { class: "help" },
      "I prezzi del sito e quelli in BTCPay vanno aggiornati entrambi. Dopo una vendita, segna il pezzo come venduto nel pannello e pubblica il cambiamento.",
    ),
  );
}
async function publish() {
  const data = await api("/api/git");
  const info = el(
    "div",
    { class: "git-status" },
    `Branch: ${data.branch || "non disponibile"}`,
    `GitHub: ${data.hasRemote ? (data.destinationValid ? "Lwb89dev/lwb.one" : "controlla origin") : "da collegare"}`,
    `Identità Git: ${data.hasIdentity ? "configurata" : "da configurare"}`,
  );
  const files = el(
    "ul",
    { class: "file-list" },
    data.files.map((file) =>
      el("li", {}, `${file.state.trim()}  ${file.path}`),
    ),
  );
  const check = el(
    "button",
    {
      disabled: data.busy,
      onclick: attempt(async () => {
        await api("/api/git", {
          action: "check",
          fingerprint: data.fingerprint,
        });
        await publish();
      }),
    },
    "1. Controlla sito e test",
  );
  const message = el("input", {
    id: "commit-message",
    placeholder: "Es. Add a new walnut cutting board",
    maxLength: 200,
    "aria-label": "Descrizione del commit",
    disabled: data.busy,
  });
  const commit = el(
    "button",
    {
      disabled:
        data.busy ||
        !data.checked ||
        !data.files.length ||
        !data.hasIdentity ||
        data.hasStaged,
      onclick: attempt(async () => {
        if (!message.value.trim())
          throw new Error("Scrivi una breve descrizione del commit.");
        if (
          !(await confirmAction(
            "Crea il commit locale",
            `Verranno registrati ${data.files.length} file elencati qui, usando la tua identità Git già configurata. Il sito online non cambia ancora.`,
            "Crea commit",
          ))
        )
          return;
        await api("/api/git", {
          action: "commit",
          fingerprint: data.fingerprint,
          message: message.value,
        });
        await publish();
      }),
    },
    "2. Crea commit locale",
  );
  const push = el(
    "button",
    {
      disabled:
        data.busy ||
        !data.hasRemote ||
        !data.destinationValid ||
        data.files.length > 0 ||
        data.hasStaged ||
        !data.head,
      onclick: attempt(async () => {
        if (
          !(await confirmAction(
            "Invia i commit a origin",
            `Il push invia i commit locali del branch ${data.branch} al repository origin che hai configurato. Se l’hosting pubblica a ogni push, il sito verrà aggiornato.`,
            "Invia a GitHub",
          ))
        )
          return;
        await api("/api/git", {
          action: "push",
          fingerprint: data.fingerprint,
        });
        await publish();
      }),
    },
    "3. Push a GitHub",
  );
  const box = el(
    "div",
    { class: "box" },
    el("h2", {}, "Una modifica alla volta."),
    info,
    el(
      "p",
      { class: "task-status" + (data.task.state === "error" ? " error" : "") },
      data.task.message,
    ),
  );
  if (data.hasStaged)
    box.append(
      el(
        "p",
        {},
        "Sono presenti file già in staging: gestiscili dal terminale prima di continuare.",
      ),
    );
  if (data.unmanaged)
    box.append(
      el(
        "p",
        { class: "help" },
        `${data.unmanaged} file fuori dall’elenco gestito restano esclusi. Controllali nel terminale.`,
      ),
    );
  box.append(
    data.files.length
      ? files
      : el("p", {}, "Nessuna modifica ai file gestiti da registrare."),
    el("div", { class: "actions" }, check),
    el("div", { class: "actions" }, message, commit),
    el(
      "div",
      { class: "actions" },
      push,
      el(
        "button",
        { class: "secondary", disabled: data.busy, onclick: attempt(publish) },
        "Aggiorna elenco",
      ),
    ),
  );
  workspace.replaceChildren(
    ...intro(
      "↗ / GitHub",
      "Dalla bozza al repository.",
      "Salvare, fare commit e fare push sono tre cose diverse. Qui procedi un passo alla volta, senza perdere le modifiche locali.",
    ),
    box,
  );
  if (!data.hasRemote)
    workspace.append(
      el(
        "div",
        { class: "box" },
        el("h2", {}, "Collega il tuo primo repository"),
        el(
          "p",
          {},
          "Crea su GitHub un repository vuoto, senza README o licenza iniziale. Poi, dal terminale aperto nella cartella del sito, esegui il comando qui sotto con il tuo URL.",
        ),
        el(
          "code",
          { class: "code" },
          "git remote add origin https://github.com/Lwb89dev/NOME-REPOSITORY.git",
        ),
        el(
          "p",
          {},
          "Torna qui e premi “Aggiorna elenco”. Git userà l’autenticazione già configurata sul tuo computer.",
        ),
        external("Crea un repository su GitHub ↗", "https://github.com/new"),
      ),
    );
  workspace.append(
    el(
      "p",
      { class: "help" },
      "Il push aggiorna GitHub. Per mettere il sito online serve anche collegare il repository a un hosting statico. Consulta la guida nella cartella docs.",
    ),
  );
  if (data.busy)
    poll = setTimeout(() => {
      if (currentView === "publish")
        publish().catch((error) => show(error.message, true));
    }, 1500);
}
function help() {
  workspace.replaceChildren(
    ...intro(
      "? / Da dove cominciare",
      "Il tuo piccolo manuale.",
      "Il pannello gestisce i contenuti. Il sito resta composto da file sul tuo computer, con una copia versionata su GitHub quando fai push.",
    ),
    el(
      "div",
      { class: "box" },
      el("h2", {}, "Il lavoro quotidiano"),
      el(
        "ol",
        { class: "steps" },
        el(
          "li",
          {},
          el("strong", {}, "Apri il terminale nella cartella del sito."),
          " Esegui npm run manage: avvia sia il pannello sia l’anteprima. Lascia il terminale aperto mentre lavori.",
        ),
        el(
          "li",
          {},
          el("strong", {}, "Scrivi o modifica."),
          " Usa Blog, Filosofia e Store. Salva in locale; le bozze non vengono incluse nel sito pubblico.",
        ),
        el(
          "li",
          {},
          el("strong", {}, "Controlla l’anteprima."),
          " Il link apre il sito su questo computer. Dopo il salvataggio i contenuti si aggiornano.",
        ),
        el(
          "li",
          {},
          el("strong", {}, "Registra e invia."),
          " Nella sezione GitHub controlla i file, esegui i test, crea il commit e infine fai push. Nessuno di questi passaggi è automatico.",
        ),
      ),
    ),
    el(
      "div",
      { class: "box" },
      el("h2", {}, "Bozza, pubblicato, venduto"),
      el(
        "p",
        {},
        "“Bozza” tiene un contenuto fuori dalla versione pubblica. Togli la spunta quando è pronto. Per ritirare un contenuto senza cancellarlo, rimettilo in bozza e pubblica il cambiamento.",
      ),
      el(
        "p",
        {},
        "Per i prodotti, lo stato “venduto” impedisce l’acquisto dal sito. L’inventario autorevole è quello in BTCPay. Un pagamento è concluso solo quando BTCPay lo indica come settled.",
      ),
    ),
    el(
      "div",
      { class: "box" },
      el("h2", {}, "Vuoi cambiare il design?"),
      el(
        "p",
        {},
        "Questo pannello modifica testi, prodotti, immagini e impostazioni dei pagamenti. Per layout, colori e nuove sezioni usa l’editor di codice: la guida docs/GESTIONE-LOCALE.md indica i file principali.",
      ),
    ),
  );
}
async function render(view) {
  clearTimeout(poll);
  workspace.setAttribute("aria-busy", "true");
  try {
    if (view === "blog" || view === "store") await list(view);
    else if (view === "pages") await edit("pages", "philosophy");
    else if (view === "settings") await settings();
    else if (view === "publish") await publish();
    else help();
  } finally {
    workspace.setAttribute("aria-busy", "false");
  }
}
for (const button of document.querySelectorAll("[data-view]"))
  button.addEventListener(
    "click",
    attempt(async () => {
      if (!(await leave())) return;
      dirty = false;
      currentView = button.dataset.view;
      notice.hidden = true;
      for (const item of document.querySelectorAll("[data-view]"))
        item.classList.toggle("active", item === button);
      await render(currentView);
    }),
  );
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});
render("blog").catch((error) => show(error.message, true));
