import { searchOrbit, type OrbitEntry } from "../lib/orbit";

export function initOrbit() {
  const aside = document.querySelector<HTMLElement>("#site-orbit");
  const panel = document.querySelector<HTMLElement>("#orbit-panel");
  const dialog = document.querySelector<HTMLDialogElement>("#orbit-dialog");
  if (!aside || !panel || !dialog) return;
  const media = window.matchMedia("(min-width: 1200px)");
  const closeButton =
    panel.querySelector<HTMLButtonElement>("[data-orbit-close]");
  const triggers = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-orbit-open]"),
  ];
  const reopen = document.querySelector<HTMLButtonElement>(".orbit-reopen");
  const input = panel.querySelector<HTMLInputElement>("#orbit-search");
  const results = panel.querySelector<HTMLElement>("[data-orbit-results]");
  const count = panel.querySelector<HTMLElement>("[data-orbit-result-count]");
  const list = panel.querySelector<HTMLUListElement>(
    "[data-orbit-result-list]",
  );
  const key = "lwb-orbit-visibility";
  let preference = "open";
  let opener: HTMLButtonElement | null = null;
  try {
    if (localStorage.getItem(key) === "closed") preference = "closed";
  } catch {
    /* Storage is optional. */
  }
  let entries: OrbitEntry[] = [];
  try {
    entries = JSON.parse(aside.dataset.orbitRecords ?? "[]");
  } catch {
    /* Navigation still works. */
  }

  function updateTriggers() {
    document.documentElement.classList.toggle("orbit-modal-open", dialog!.open);
    const expanded = media.matches ? preference === "open" : dialog!.open;
    for (const trigger of triggers) {
      trigger.setAttribute("aria-expanded", String(expanded));
      trigger.setAttribute(
        "aria-controls",
        media.matches ? "orbit-panel" : "orbit-dialog",
      );
      if (media.matches) trigger.removeAttribute("aria-haspopup");
      else trigger.setAttribute("aria-haspopup", "dialog");
    }
    if (reopen) reopen.hidden = !media.matches || preference !== "closed";
    closeButton?.setAttribute(
      "aria-label",
      media.matches ? "Hide Orbit" : "Close Orbit",
    );
  }
  function sync() {
    if (media.matches && dialog!.open) dialog!.close();
    if (!dialog!.open) aside!.append(panel!);
    document.body.dataset.orbit = media.matches ? preference : "compact";
    updateTriggers();
  }
  function close() {
    if (dialog!.open) dialog!.close();
    else if (media.matches) {
      preference = "closed";
      try {
        localStorage.setItem(key, preference);
      } catch {
        /* Keep the current session usable. */
      }
      sync();
      reopen?.focus({ preventScroll: true });
    }
  }
  function open(event: Event) {
    if (media.matches) {
      preference = "open";
      try {
        localStorage.setItem(key, preference);
      } catch {
        /* Keep the current session usable. */
      }
      sync();
    } else if (!dialog!.open) {
      opener =
        event.currentTarget instanceof HTMLButtonElement
          ? event.currentTarget
          : null;
      dialog!.append(panel!);
      dialog!.showModal();
      updateTriggers();
    }
  }
  for (const trigger of triggers) trigger.addEventListener("click", open);
  closeButton?.addEventListener("click", close);
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    aside.append(panel);
    updateTriggers();
    const target = opener?.getClientRects().length
      ? opener
      : triggers.find((trigger) => trigger.classList.contains("orbit-trigger"));
    target?.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      dialog.close();
  });
  panel.addEventListener("click", (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("a") &&
      dialog.open
    )
      dialog.close();
  });
  media.addEventListener("change", sync);
  input?.addEventListener("input", () => {
    if (!results || !list || !count) return;
    const query = input.value.trim();
    results.hidden = !query;
    list.replaceChildren();
    if (!query) {
      count.textContent = "";
      return;
    }
    const found = searchOrbit(entries, query);
    count.textContent = found.length
      ? `${found.length} ${found.length === 1 ? "result" : "results"}`
      : "No matching notes or pieces.";
    for (const entry of found) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = entry.href;
      const title = document.createElement("span");
      title.textContent = entry.title;
      const meta = document.createElement("small");
      meta.textContent = `${entry.kind}${entry.draft ? " · Draft" : ""}`;
      link.append(title, meta);
      item.append(link);
      list.append(item);
    }
  });
  document.body.dataset.orbitReady = "true";
  document
    .querySelectorAll<HTMLElement>("[data-orbit-enhanced]")
    .forEach((element) => {
      element.hidden = false;
    });
  sync();
}
