/// <reference lib="dom" />
export {};

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  const target = document.getElementById(button.dataset.copy ?? "");
  const status = button.querySelector("span");
  if (!target || !status) continue;
  const label = status.textContent;
  let reset = 0;
  button.addEventListener("click", async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(target.textContent);
      button.classList.add("copied");
      status.textContent = button.dataset.done ?? label;
    } catch {
      button.classList.remove("copied");
      window.getSelection()?.selectAllChildren(target);
      status.textContent = button.dataset.failed ?? label;
    }
    reset = window.setTimeout(() => {
      button.classList.remove("copied");
      status.textContent = label;
    }, 2400);
  });
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

const menu = document.querySelector<HTMLDetailsElement>("details.lang");
for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-locale]")) {
  link.addEventListener("click", () => store("lang", link.dataset.locale ?? "en"));
}
function closeOutside(event: Event) {
  if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
}
document.addEventListener("click", closeOutside);
document.addEventListener("focusin", closeOutside);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu?.open) {
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }
});

const root = document.documentElement;
const toggle = document.querySelector("[data-theme-toggle]");
const system = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : system.matches);
const show = () => toggle?.setAttribute("aria-pressed", String(isDark()));
toggle?.addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  root.dataset.theme = next;
  store("theme", next);
  show();
});
system.addEventListener("change", show);
show();

// Keep the opening independent of the scroll bundle and network timing.
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
function loadStory() {
  if (!motion.matches) return;
  motion.removeEventListener("change", loadStory);
  void import("./story.ts");
}
motion.addEventListener("change", loadStory);
if (document.readyState === "complete") loadStory();
else window.addEventListener("load", loadStory, { once: true });
