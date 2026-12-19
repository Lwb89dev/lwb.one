import { searchOrbit, type OrbitEntry } from "../lib/orbit";

export function initOrbit() {
  const orbit = document.querySelector<HTMLElement>("#site-orbit");
  if (!orbit) return;
  const input = orbit.querySelector<HTMLInputElement>("#orbit-search");
  const results = orbit.querySelector<HTMLElement>("[data-orbit-results]");
  const count = orbit.querySelector<HTMLElement>("[data-orbit-result-count]");
  const list = orbit.querySelector<HTMLUListElement>(
    "[data-orbit-result-list]",
  );
  let entries: OrbitEntry[] = [];
  try {
    entries = JSON.parse(orbit.dataset.orbitRecords ?? "[]");
  } catch {
    /* Navigation still works. */
  }

  let idleTimer: number | undefined;
  let lastScroll = window.scrollY;
  const reveal = () => {
    orbit.dataset.scrolling = "false";
  };
  const needsFocus = () => {
    const active = document.activeElement;
    return (
      active instanceof HTMLElement &&
      orbit.contains(active) &&
      (active === input || active.matches(":focus-visible"))
    );
  };
  window.addEventListener(
    "scroll",
    () => {
      if (window.scrollY === lastScroll) return;
      lastScroll = window.scrollY;
      window.clearTimeout(idleTimer);
      orbit.dataset.scrolling = needsFocus() ? "false" : "true";
      idleTimer = window.setTimeout(reveal, 300);
    },
    { passive: true },
  );
  orbit.addEventListener("focusin", reveal);
  window.addEventListener("pageshow", reveal);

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
  orbit
    .querySelectorAll<HTMLElement>("[data-orbit-enhanced]")
    .forEach((element) => {
      element.hidden = false;
    });
  reveal();
}
