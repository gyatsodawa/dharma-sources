/*
 * The page's host for its one Hairline figure (public/hairline/pecha.js), in
 * the shape of the package's own mount: it makes the svg, hands it to the
 * figure with a read-out, and plays the figure's tour until a hand arrives.
 * It also lights the source the figure names, runs the copy buttons, the
 * language menu and the theme switch. The page's words come from its markup,
 * so this file is the same in every language.
 */
(() => {
  const NAMES = {
    sc: "SuttaCentral",
    cbeta: "CBETA",
    84000: "84000",
    lh: "Lotsawa House",
    bdrc: "BDRC",
  };
  const root = document.documentElement;
  const readEl = document.getElementById("read");
  const rows = document.querySelectorAll("[data-source]");

  window.hairline = (figure) => {
    const stage = document.getElementById("stage");
    HL.inject(document);
    stage.setAttribute("data-hairline", figure.name);
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", stage.dataset.means || figure.means);
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    const read = {
      set textContent(id) {
        readEl.textContent = NAMES[id] ?? readEl.dataset.rest;
        for (const row of rows) row.classList.toggle("lit", row.dataset.source === id);
      },
    };
    figure.mount({ stage, svg, read }, figure.range[1]);
    const lap = HL.tour(stage, figure.tour || HL.LAP);

    // Pointing at a source's name pulls out its bundle; the tour then gives way for good.
    for (const row of rows) {
      const pick = (id) => stage.dispatchEvent(new CustomEvent("hairline:pick", { detail: id }));
      row.addEventListener("pointerenter", () => {
        lap.stop();
        pick(row.dataset.source);
      });
      row.addEventListener("pointerleave", () => pick(null));
      row.addEventListener("focusin", () => {
        lap.stop();
        pick(row.dataset.source);
      });
      row.addEventListener("focusout", () => pick(null));
    }
  };

  for (const button of document.querySelectorAll("[data-copy]")) {
    const label = button.textContent;
    button.addEventListener("click", async () => {
      const text = document.getElementById(button.dataset.copy).textContent;
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = button.dataset.done;
      } catch {
        button.textContent = button.dataset.failed;
      }
      setTimeout(() => {
        button.textContent = label;
      }, 1600);
    });
  }

  const store = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };

  // Language: remember the choice, so "/" sends the reader back to it.
  const menu = document.querySelector("details.lang");
  for (const link of document.querySelectorAll("[data-locale]")) {
    link.addEventListener("click", () => store("lang", link.dataset.locale));
  }
  document.addEventListener("click", (event) => {
    if (menu?.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu?.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });

  // Theme: follows the system until the reader picks one.
  const toggle = document.querySelector("[data-theme-toggle]");
  const system = matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : system.matches);
  const show = () => toggle.setAttribute("aria-pressed", String(isDark()));
  toggle.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    store("theme", next);
    show();
  });
  system.addEventListener("change", show);
  show();
})();
