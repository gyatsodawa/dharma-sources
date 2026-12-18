// Builds src/adapters/lotsawahouse/catalog.json: the title, author and path of
// every English and Chinese text Lotsawa House publishes. Lotsawa House has no
// API, and its robots.txt asks that /search is not used by machines, so the
// adapter searches this catalog instead. Lotsawa House licenses its metadata CC0.
//
// The set of texts comes from the site's sitemap (https://www.lotsawahouse.org/sitemap.xml),
// which lists URLs only. Titles and author names come from the listing pages
// those texts sit on: one page per author, the Buddha's words index and the
// Chinese landing page. A text its listing page does not link to is read from
// its own page. One request every two seconds, never /search.
//
// Run: pnpm catalog:lotsawa
// Try it on a few texts: pnpm catalog:lotsawa --limit 20 [--out sample.json]
// With --limit the committed catalog is left alone unless --out points at it.
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { parseTextPage } from "../src/adapters/lotsawahouse/parse.ts";

const SITE = "https://www.lotsawahouse.org";
const USER_AGENT = "dharma-sources catalog builder (+https://github.com/gyatsodawa/dharma-sources)";
const GAP_MS = 2000;
const SECTIONS = ["tibetan-masters", "indian-masters", "words-of-the-buddha"] as const;
/**
 * Search covers English and Chinese titles; other languages are reached from a
 * text's editions. Each non-English language is listed on one landing page.
 */
const LANDINGS: Record<string, string> = { zh: "/zh/translations-in-chinese" };

const { values: args } = parseArgs({
  options: { limit: { type: "string" }, out: { type: "string" } },
});
const limit = args.limit ? Number(args.limit) : undefined;
if (limit !== undefined && !(limit > 0)) throw new Error("--limit takes a positive number");
const out =
  args.out ??
  (limit
    ? join(tmpdir(), "lotsawa-catalog-sample.json")
    : new URL("../src/adapters/lotsawahouse/catalog.json", import.meta.url).pathname);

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

interface Listing {
  links: Map<string, string>;
  heading: string;
}

/** Each listing page is fetched at most once. */
const listings = new Map<string, Promise<Listing | undefined>>();
function listing(path: string): Promise<Listing | undefined> {
  let page = listings.get(path);
  if (!page) {
    page = get(path).then((html) =>
      html ? { links: links(html), heading: heading(html) } : undefined,
    );
    listings.set(path, page);
  }
  return page;
}

interface Text {
  path: string;
  language: string;
  section: string;
  /** Author slug; the Buddha's words have none. */
  author: string | undefined;
}

const sitemap = await get("/sitemap.xml");
if (!sitemap) throw new Error("could not read the sitemap");
const textPattern = new RegExp(
  `^/(?:(${Object.keys(LANDINGS).join("|")})/)?(${SECTIONS.join("|")})/([a-z0-9-]+)(?:/([a-z0-9-]+))?$`,
);
let texts: Text[] = [];
for (const [, loc] of sitemap.matchAll(
  /<loc>\s*https:\/\/www\.lotsawahouse\.org(\/[^<\s]*)\s*<\/loc>/g,
)) {
  const match = textPattern.exec(loc ?? "");
  if (!match?.[2] || !match[3]) continue;
  const [, language = "en", section, first, second] = match;
  // Under the masters a one-part path is an author; the Buddha's words sit directly under their section.
  if (!second && section !== "words-of-the-buddha") continue;
  texts.push({ path: match[0].slice(1), language, section, author: second ? first : undefined });
}
console.log(`sitemap: ${texts.length} English and Chinese texts`);
if (limit && limit < texts.length) {
  // An evenly spread sample, so it reaches several sections, authors and languages.
  const all = texts;
  texts = Array.from(
    { length: limit },
    (_, i) => all[Math.floor((i * all.length) / limit)] as Text,
  );
}

const entries: Entry[] = [];
for (const [i, text] of texts.entries()) {
  const authorPage = text.author ? await listing(`/${text.section}/${text.author}/`) : undefined;
  const own =
    text.language !== "en"
      ? await listing(LANDINGS[text.language] ?? "")
      : text.author
        ? authorPage
        : await listing(`/${text.section}/`);
  let title = own?.links.get(`/${text.path}`);
  let author = text.author ? (authorPage?.heading ?? "") : "Buddha Śākyamuni";
  if (!title) {
    // Not linked from its listing page: read the text page itself.
    const html = await get(`/${text.path}`);
    const page = html ? parseTextPage(html, text.path) : undefined;
    if (!page?.title) {
      console.warn(`no title for ${text.path}`);
      continue;
    }
    title = page.title;
    author ||= page.author ?? "";
  }
  entries.push({ p: text.path, t: title, a: author, l: text.language });
  if ((i + 1) % 100 === 0) console.log(`${i + 1}/${texts.length} texts`);
}

entries.sort((x, y) => x.p.localeCompare(y.p));
writeFileSync(
  out,
  `${JSON.stringify({ built: new Date().toISOString().slice(0, 10), license: "CC0", texts: entries }, null, 2)}\n`,
);
console.log(`wrote ${entries.length} texts to ${out}`);
