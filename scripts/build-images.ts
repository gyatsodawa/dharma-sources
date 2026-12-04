/**
 * Renders the site's images into public/: a share card for each language
 * (public/og/<locale>.png, 1200×630, for Open Graph and X) and the mark as
 * square PNG icons (icon-192.png, icon-512.png, apple-touch-icon.png).
 *
 * The cards are set in the page's own type: Newsreader from node_modules, and
 * the system's Chinese, Japanese and Korean serifs, so run this on macOS with
 * Google Chrome installed:
 *
 *   pnpm images
 *
 * The PNGs are committed; run it again when a title, a lede or the mark changes.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { type Locale, locales } from "../site/i18n/index.ts";
import { fourReliances } from "../site/i18n/quotes.ts";

const root = new URL("..", import.meta.url).pathname;
const pub = join(root, "public");
const fonts = join(root, "node_modules/@fontsource-variable/newsreader/files");

const PAPER = "#f6f4ee";
const INK = "#23221d";
const MUTED = "#79756a";
const FAINT = "#a8a397";
const ACCENT = "#8a5a2b";

/** The mark from public/favicon.svg, in its light colours: three leaves, the middle one drawn out. */
const mark = (
  size: number,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
  <rect fill="${INK}" x="5" y="6" width="20" height="5" rx="1.6"/>
  <rect fill="${ACCENT}" x="9" y="13.5" width="21" height="5" rx="1.6"/>
  <rect fill="${INK}" x="2" y="21" width="24" height="5" rx="1.6"/></svg>`;

const serifFor: Record<Locale, string> = {
  en: "Newsreader",
  "zh-hans": '"Songti SC", Newsreader',
  "zh-hant": '"Songti TC", Newsreader',
  ja: '"Hiragino Mincho ProN", Newsreader',
  ko: 'Newsreader, "AppleMyungjo"',
};

const fontFaces = `
@font-face { font-family: Newsreader; font-weight: 200 800; font-style: normal;
  src: url("file://${fonts}/newsreader-latin-opsz-normal.woff2") format("woff2"); }
@font-face { font-family: Newsreader; font-weight: 200 800; font-style: normal;
  src: url("file://${fonts}/newsreader-latin-ext-opsz-normal.woff2") format("woff2");
  unicode-range: U+0100-02BA, U+1E00-1E9F; }`;

/** The share card: the page's title and lede on the left, the four reliances in columns on the right. */
function card(locale: Locale): string {
  const t = locales[locale];
  const columns = fourReliances.text.match(/[^，。]+[，。]/g) ?? [fourReliances.text];
  return `<!doctype html><html lang="${t.lang}"><meta charset="utf-8"><style>
${fontFaces}
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: ${PAPER}; color: ${INK};
  font-family: ${serifFor[locale]}, serif; display: flex; padding: 72px 80px; }
.text { flex: 1; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 14px; font: 30px/1 Newsreader, serif; }
h1 { margin-top: auto; font-weight: 400; font-size: ${locale === "en" ? 72 : 76}px; line-height: 1.1;
  letter-spacing: ${locale === "en" ? "-0.01em" : "0.04em"}; }
.lede { margin-top: 24px; max-width: 640px; color: ${MUTED}; font-size: 27px; line-height: 1.5; }
.url { margin-top: auto; display: flex; align-items: center; gap: 14px;
  font: 22px/1 -apple-system, "PingFang SC", sans-serif; color: ${FAINT}; }
.url::before { content: ""; width: 32px; height: 1px; background: ${ACCENT}; }
.reliances { writing-mode: vertical-rl; height: 100%; margin-left: 56px;
  font: 34px/1 "Songti TC", serif; letter-spacing: 0.14em; }
.reliances span { display: block; margin-left: 22px; }
</style><body>
<div class="text">
  <div class="brand">${mark(30)}<span>Dharma Sources</span></div>
  <h1>${t.hero.title}</h1>
  <p class="lede">${t.hero.lede}</p>
  <div class="url">dharma-sources.gyatsodawa.com</div>
</div>
<div class="reliances" lang="zh-Hant">${columns.map((c) => `<span>${c}</span>`).join("")}</div>
</body></html>`;
}

/** The mark alone, centred on paper with room around it, for icons and directory thumbnails. */
const icon = (size: number) => `<!doctype html><meta charset="utf-8"><style>
* { margin: 0; } body { width: ${size}px; height: ${size}px; background: ${PAPER};
  display: grid; place-items: center; }</style><body>${mark(Math.round(size * 0.62))}</body>`;

const work = join(tmpdir(), `dharma-sources-images-${process.pid}`);
await mkdir(work, { recursive: true });
await mkdir(join(pub, "og"), { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });

async function render(html: string, width: number, height: number, out: string) {
  const file = join(work, "page.html");
  await writeFile(file, html);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.goto(`file://${file}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out });
  await page.close();
  console.log(out.replace(`${root}`, ""), (await readFile(out)).length, "bytes");
}

try {
  for (const locale of Object.keys(locales) as Locale[]) {
    await render(card(locale), 1200, 630, join(pub, "og", `${locale}.png`));
  }
  await render(icon(512), 512, 512, join(pub, "icon-512.png"));
  await render(icon(192), 192, 192, join(pub, "icon-192.png"));
  await render(icon(180), 180, 180, join(pub, "apple-touch-icon.png"));
} finally {
  await browser.close();
  await rm(work, { recursive: true, force: true });
}
