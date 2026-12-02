// Builds src/adapters/lotsawahouse/catalog.json: the title, author and path of
// every text Lotsawa House lists. Lotsawa House has no API, and its robots.txt
// asks that /search is not used by machines, so the adapter searches this
// catalog instead. Lotsawa House licenses its metadata CC0.
//
// The crawl reads only listing pages (one request every two seconds) and never
// the texts themselves. Run: pnpm catalog:lotsawa
import { writeFileSync } from "node:fs";

const SITE = "https://www.lotsawahouse.org";
const USER_AGENT = "dharma-sources catalog builder (+https://github.com/gyatsodawa/dharma-sources)";
const GAP_MS = 2000;
const SECTIONS = ["tibetan-masters", "indian-masters", "words-of-the-buddha"] as const;
/** Other languages are listed on one landing page each; the paths are what the site links to. */
const LANDINGS: Record<string, string> = { zh: "/zh/translations-in-chinese" };

interface Entry {
  /** Site path without the leading slash; also the native record id. */
  p: string;
  t: string;
  a: string;
  l: string;
}

let last = 0;
async function get(path: string): Promise<string | undefined> {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const response = await fetch(`${SITE}${path}`, { headers: { "user-agent": USER_AGENT } });
  if (!response.ok) {
    console.warn(`${response.status} ${path}`);
    return undefined;
  }
  return response.text();
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Links inside the page body (not the menus), path → first non-empty link text. */
function links(html: string): Map<string, string> {
  const start = html.indexOf('id="content"');
  const end = html.indexOf("footer-container");
  const body = html.slice(start < 0 ? 0 : start, end < 0 ? undefined : end);
  const found = new Map<string, string>();
  for (const [, href, text] of body.matchAll(/href="(\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const label = decode(text ?? "");
    const path = href ?? "";
    if (!found.get(path)) found.set(path, label);
  }
  return found;
}

/** Author pages are headed "<name> Series". */
const heading = (html: string) =>
  decode(/<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "").replace(/ Series$/, "");

const entries = new Map<string, Entry>();
const authorNames = new Map<string, string>();

for (const section of SECTIONS) {
  const index = await get(`/${section}/`);
  if (!index) continue;
  const textPattern = new RegExp(`^/${section}/([a-z0-9-]+)(?:/([a-z0-9-]+))?$`);
  const authorPattern = new RegExp(`^/${section}/([a-z0-9-]+)/$`);
  const authors: string[] = [];
  for (const [path, label] of links(index)) {
    if (authorPattern.test(path)) authors.push(path);
    const text = textPattern.exec(path);
    // Texts listed directly under the section (the Buddha's words) have no author page.
    if (text && !text[2] && label) {
      entries.set(path.slice(1), { p: path.slice(1), t: label, a: "Buddha Śākyamuni", l: "en" });
    }
  }
  for (const authorPath of authors) {
    const page = await get(authorPath);
    if (!page) continue;
    const author = heading(page);
    const slug = authorPath.split("/")[2] ?? "";
    authorNames.set(slug, author);
    for (const [path, label] of links(page)) {
      const text = textPattern.exec(path);
      if (!text?.[2] || text[1] !== slug || !label) continue;
      entries.set(path.slice(1), { p: path.slice(1), t: label, a: author, l: "en" });
    }
  }
  console.log(`${section}: ${entries.size} texts so far`);
}

for (const [lang, landing] of Object.entries(LANDINGS)) {
  const page = await get(landing);
  if (!page) continue;
  const pattern = new RegExp(`^/${lang}/(${SECTIONS.join("|")})/([a-z0-9-]+)(?:/([a-z0-9-]+))?$`);
  for (const [path, label] of links(page)) {
    const match = pattern.exec(path);
    if (!match || !label) continue;
    const author = match[3] ? (authorNames.get(match[2] ?? "") ?? "") : "Buddha Śākyamuni";
    entries.set(path.slice(1), { p: path.slice(1), t: label, a: author, l: lang });
  }
  console.log(`${lang}: ${entries.size} texts so far`);
}

const sorted = [...entries.values()].sort((x, y) => x.p.localeCompare(y.p));
const out = new URL("../src/adapters/lotsawahouse/catalog.json", import.meta.url);
writeFileSync(
  out,
  `${JSON.stringify({ built: new Date().toISOString().slice(0, 10), license: "CC0", texts: sorted })}\n`,
);
console.log(`wrote ${sorted.length} texts to ${out.pathname}`);
