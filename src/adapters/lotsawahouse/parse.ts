import type { Segment } from "../../core/model.ts";

/** Language prefixes Lotsawa House puts before a text's path; English has none. */
export const LANGUAGES = ["de", "es", "fr", "it", "nl", "pt", "zh", "bo"] as const;

export interface LanguageVersion {
  language: string;
  path: string;
}

/** What one text page says, before any licence decision. */
export interface ParsedText {
  title: string;
  author: string | undefined;
  /** Translation paragraphs in reading order, numbered from 1, with the Tibetan they translate. */
  segments: Segment[];
  /** The credit line as printed, for example "Translated by Adam Pearcey, 2019." */
  credit: string | undefined;
  translator: string | undefined;
  version: string | undefined;
  /** The credit line names a copyright holder or says the text is reproduced with permission. */
  thirdPartyCopyright: boolean;
  versions: LanguageVersion[];
  /** BDRC ids the page cites (author profile, Tibetan edition). */
  bdrcIds: string[];
}

export function languageOf(path: string): string {
  const first = path.split("/")[0] ?? "";
  return (LANGUAGES as readonly string[]).includes(first) ? first : "en";
}

export function decode(html: string): string {
  return html
    .replace(/<sup[\s\S]*?<\/sup>/g, "")
    .replace(/<br\s*\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const isTibetanClass = (cls: string) => /^(Tibetan|HeadingTib)/.test(cls);
/** Paragraph classes that end the text: credits, sources, bibliography. */
const isBackMatter = (cls: string) => /^(Credit|Source|biblio)/.test(cls);
const SKIPPED = new Set(["gap", "EnglishPhonetics"]);

/** Reads a Lotsawa House text page. Returns undefined when the page is not a text (a 404 page, a listing). */
export function parseTextPage(html: string, path: string): ParsedText | undefined {
  const start = html.indexOf('<div id="maintext">');
  if (start < 0) return undefined;
  const endMarker = html.indexOf("<!-- end index -->", start);
  const main = html.slice(start, endMarker < 0 ? undefined : endMarker);
  const language = languageOf(path);

  const segments: Segment[] = [];
  let pendingRoot: string[] = [];
  let credit: string | undefined;
  let version: string | undefined;
  let ended = false;

  for (const match of main.matchAll(/<(p|h2|h3|h4)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const cls = /class="([^"]*)"/.exec(match[2] ?? "")?.[1] ?? "";
    const text = decode(match[3] ?? "");
    if (!text) continue;
    const versionMatch = /^Version:\s*(\S+)/.exec(text);
    if (versionMatch) {
      version = versionMatch[1];
      ended = true;
      continue;
    }
    const isCredit = cls === "Credit" || text.startsWith("|");
    if (isCredit) {
      credit ??= text.replace(/^\|\s*/, "");
      ended = true;
      continue;
    }
    if (ended || isBackMatter(cls) || /footnote/i.test(cls)) {
      ended = true;
      continue;
    }
    if (SKIPPED.has(cls)) continue;
    if (isTibetanClass(cls) && language !== "bo") {
      pendingRoot.push(text);
      continue;
    }
    const root = pendingRoot.join(" ");
    pendingRoot = [];
    segments.push({ ref: String(segments.length + 1), text, ...(root ? { root } : {}) });
  }

  const title = decode(/<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "");
  return {
    title,
    author: authorOf(html, path),
    segments,
    credit,
    translator: credit ? translatorOf(credit) : undefined,
    version,
    thirdPartyCopyright: credit
      ? /©|reproduced with permission|all rights reserved/i.test(credit)
      : false,
    versions: versionsOf(html),
    bdrcIds: bdrcIdsOf(html),
  };
}

function authorOf(html: string, path: string): string | undefined {
  const parts = path.split("/");
  const offset = languageOf(path) === "en" ? 0 : 1;
  const section = parts[offset];
  const author = parts[offset + 2] ? parts[offset + 1] : undefined;
  if (!section || !author) return undefined;
  const categories = /<div class="categories">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
  for (const [, href, label] of categories.matchAll(/href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    if (href?.endsWith(`/${section}/${author}/`)) return decode(label ?? "");
  }
  return undefined;
}

function translatorOf(credit: string): string | undefined {
  const translated =
    /(?:Translated|Translation|Übersetzt|Traduit|Traducido|Tradotto|Vertaald)[^,]*?\bby\s+(.+?)(?:,\s*(?:\d{4}|with)|\.\s|\.$|$)/i.exec(
      credit,
    );
  if (translated?.[1]) return translated[1].trim();
  const copyright = /©\s*(.+?)(?:,\s*\d{4}|\.\s|\.$|$)/.exec(credit);
  if (copyright?.[1]) return copyright[1].trim();
  return credit.replace(/[.。]\s*$/, "").trim() || undefined;
}

function versionsOf(html: string): LanguageVersion[] {
  const list = /<p id="lang-list">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? "";
  const versions: LanguageVersion[] = [];
  for (const [, href] of list.matchAll(/href="\/([^"#?]+)"/g)) {
    if (href) versions.push({ language: languageOf(href), path: href });
  }
  return versions;
}

function bdrcIdsOf(html: string): string[] {
  const ids = new Set<string>();
  for (const [, id] of html.matchAll(/library\.bdrc\.io\/show\/bdr:([A-Z0-9_]+)/g))
    if (id) ids.add(id);
  for (const [, id] of html.matchAll(/BDRC\s+((?:W|MW|WA|P)[A-Z0-9_]+)/g)) if (id) ids.add(id);
  return [...ids];
}
