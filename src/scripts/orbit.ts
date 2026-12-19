import { searchOrbit, type OrbitEntry } from "../lib/orbit";

export function initOrbit() {
  const orbit = document.querySelector<HTMLElement>("#site-orbit");
  if (!orbit) return;
  const menu = orbit.querySelector<HTMLButtonElement>(".menu")!;
  const search = orbit.querySelector<HTMLButtonElement>("[data-search]")!;
  const dialog = orbit.querySelector("dialog")!;
  const input = dialog.querySelector("input")!;
  const results = dialog.querySelector<HTMLElement>("[data-orbit-results]")!;
  const count = dialog.querySelector<HTMLElement>("[data-orbit-result-count]")!;
  const list = dialog.querySelector("ul")!;
  const entries: OrbitEntry[] = JSON.parse(dialog.dataset.orbitRecords ?? "[]");

  const setMenu = (open: boolean) => {
    menu.setAttribute("aria-expanded", String(open));
    orbit.toggleAttribute("data-open", open);
  };
  const mobile = window.matchMedia("(max-width: 50rem)");
  mobile.addEventListener("change", () => setMenu(false));
  menu.hidden = search.hidden = false;
  orbit.dataset.enhanced = "";
  menu.addEventListener("click", () => {
    const open = !orbit.hasAttribute("data-open");
    setMenu(open);
    if (open)
      orbit.querySelector<HTMLElement>("nav a")?.focus({ preventScroll: true });
  });
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && !menu.contains(event.target))
      setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && orbit.hasAttribute("data-open")) {
      setMenu(false);
      menu.focus();
    }
  });
  orbit.addEventListener("focusout", (event) => {
    if (
      event.relatedTarget instanceof Node &&
      !orbit.contains(event.relatedTarget)
    )
      setMenu(false);
  });
  search.addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  let idleTimer: number | undefined;
  const reveal = () => {
    orbit.dataset.scrolling = "false";
    orbit.toggleAttribute("data-scrolled", window.scrollY > 10);
  };
  window.addEventListener(
    "scroll",
    () => {
      orbit.dataset.scrolling = String(
        window.scrollY > 10 &&
          !dialog.open &&
          !orbit.matches("[data-open], :has(:focus-visible)"),
      );
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(reveal, 300);
    },
    { passive: true },
  );
  orbit.addEventListener("focusin", reveal);
  window.addEventListener("pageshow", reveal);
  reveal();

  input.addEventListener("input", () => {
    const query = input.value.trim();
    results.hidden = !query;
    list.replaceChildren();
    if (!query) return;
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
}
