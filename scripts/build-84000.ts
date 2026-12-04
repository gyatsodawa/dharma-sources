// Builds the data the `84000` adapter reads, from 84000's own TEI files
// (github.com/84000/data-tei, CC BY-NC-ND 3.0), pinned to one commit:
//
//   src/adapters/84000/catalog.json      every Kangyur and Tengyur text 84000 lists
//                                        (titles and Tohoku numbers), bundled, committed
//   public/data/84000/<toh>/index.json   one published translation: who, which version,
//                                        and its chapters
//   public/data/84000/<toh>/<n>.json     the passages of one chapter, numbered as
//                                        84000 numbers them (1.1, 1.2, p.1, c.1)
//
// public/ is served by the Worker as static assets and is not committed: CI
// builds it before each deploy. Passages are kept word for word (the licence
// allows no derivatives); only 84000's notes are left out, and folio markers
// are kept inline as 84000 shows them.
//
// Run: pnpm data:84000 [--source <extracted data-tei directory>]
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DOMParser, type Element, type Node } from "@xmldom/xmldom";

/** The data-tei commit these files are built from. Change it to take a newer release. */
export const DATA_TEI_COMMIT = "bdfc81c9aecdfaf93e084ab64a885577de773046";

const ROOT = new URL("..", import.meta.url).pathname;
const PUBLIC = join(ROOT, "public/data/84000");
const CATALOG = join(ROOT, "src/adapters/84000/catalog.json");

const ELEMENT = 1;
const TEXT = 3;

function sourceDirectory(): { dir: string; cleanup: () => void } {
  const at = process.argv.indexOf("--source");
  if (at > 0 && process.argv[at + 1]) return { dir: process.argv[at + 1] ?? "", cleanup: () => {} };
  const tmp = mkdtempSync(join(tmpdir(), "data-tei-"));
  const tarball = join(tmp, "data.tgz");
  console.log(`downloading 84000/data-tei@${DATA_TEI_COMMIT.slice(0, 7)}`);
  execFileSync("curl", [
    "-sSfL",
    "-o",
    tarball,
    `https://codeload.github.com/84000/data-tei/tar.gz/${DATA_TEI_COMMIT}`,
  ]);
  execFileSync("tar", ["xzf", tarball, "-C", tmp]);
  return {
    dir: join(tmp, `data-tei-${DATA_TEI_COMMIT}`),
    cleanup: () => rmSync(tmp, { recursive: true, force: true }),
  };
}

const children = (node: Node): Element[] =>
  Array.from(node.childNodes ?? []).filter((n): n is Element => n.nodeType === ELEMENT);
const named = (node: Node, name: string): Element[] =>
  children(node).filter((e) => e.localName === name);
const descendants = (node: Element, name: string): Element[] =>
  Array.from(node.getElementsByTagNameNS("*", name));
const clean = (s: string) => s.replace(/­/g, "").replace(/\s+/g, " ").trim();

/** Text of an element without its notes. */
function plain(node: Node): string {
  let out = "";
  for (const child of Array.from(node.childNodes ?? [])) {
    if (child.nodeType === TEXT) out += child.nodeValue ?? "";
    else if (child.nodeType === ELEMENT) {
      const e = child as Element;
      if (e.localName === "note") continue;
      if (e.localName === "lb") out += " ";
      else out += plain(e);
    }
  }
  return out;
}

interface Passage {
  n: string;
  lines: string[];
}

/** Elements whose text forms its own line. */
const LINE = new Set(["p", "l", "head", "trailer", "item", "label", "q"]);

/**
 * Splits one top-level part of the translation into passages. A passage starts
 * at each <milestone unit="chunk">, which is where 84000 starts a numbered
 * passage; parts without milestones are numbered block by block.
 */
function passagesOf(part: Element, label: string, mainKey: string): Passage[] {
  const passages: Passage[] = [];
  const chunked = descendants(part, "milestone").some((m) => m.getAttribute("unit") === "chunk");
  let line = "";
  const current = () => {
    if (passages.length === 0) passages.push({ n: `${label}.1`, lines: [] });
    return passages[passages.length - 1] as Passage;
  };
  const flush = () => {
    const text = clean(line);
    line = "";
    if (text) current().lines.push(text);
  };
  /** A sub-heading stands before the milestone of the passage it heads. */
  let heading: string | undefined;
  const start = () => {
    flush();
    passages.push({ n: `${label}.${passages.length + 1}`, lines: heading ? [heading] : [] });
    heading = undefined;
  };
  const walk = (node: Node, top: boolean) => {
    for (const child of Array.from(node.childNodes ?? [])) {
      if (child.nodeType === TEXT) {
        line += child.nodeValue ?? "";
        continue;
      }
      if (child.nodeType !== ELEMENT) continue;
      const e = child as Element;
      const name = e.localName;
      if (name === "note") continue;
      if (name === "milestone") {
        if (e.getAttribute("unit") === "chunk") start();
        continue;
      }
      if (name === "lb") {
        line += " ";
        continue;
      }
      // The part's own heading is its title, not part of a passage.
      if (top && name === "head") continue;
      if (name === "ref") {
        const key = e.getAttribute("key");
        if (e.getAttribute("type") === "folio" && (!key || key === mainKey)) {
          line += ` [${e.getAttribute("cRef")}] `;
        } else {
          line += plain(e);
        }
        continue;
      }
      if (name === "head" && chunked) {
        flush();
        if (heading) current().lines.push(heading);
        heading = clean(plain(e)) || undefined;
        continue;
      }
      if (LINE.has(name) || name === "lg" || name === "list" || name === "div") {
        flush();
        if (!chunked && top && name !== "div") start();
        walk(e, false);
        flush();
        continue;
      }
      walk(e, false);
    }
  };
  walk(part, true);
  flush();
  if (heading) current().lines.push(heading);
  return passages
    .filter((p) => p.lines.length > 0)
    .map((p, i) => ({ ...p, n: chunked ? p.n : `${label}.${i + 1}` }));
}

const PART_LABEL: Record<string, string> = {
  prologue: "p",
  homage: "h",
  prelude: "pl",
  colophon: "c",
};

interface CatalogText {
  /** Tohoku key of the file, also the record id: "toh21". */
  k: string;
  /** Every Tohoku reference the text has: "Toh 21, Toh 531". */
  r: string;
  t: string;
  s?: string;
  w?: string;
  /** Other keys of the same text. */
  o?: string[];
  /** Other English titles, for search: "The Heart Sūtra". */
  a?: string[];
  /** 1 when 84000 has published a translation. */
  x?: 1;
  /** Degé location. */
  d?: string;
}

function header(doc: Element) {
  const titleStmt = descendants(doc, "titleStmt")[0];
  const titles = titleStmt ? named(titleStmt, "title") : [];
  const title = (lang: string) =>
    clean(
      plain(
        titles.find(
          (t) => t.getAttribute("type") === "mainTitle" && t.getAttribute("xml:lang") === lang,
        ) ?? ({ childNodes: [] } as unknown as Node),
      ),
    ).replace(/\/$/, "");
  const otherEn = titles
    .filter((t) => t.getAttribute("type") === "otherTitle" && t.getAttribute("xml:lang") === "en")
    .map((t) => clean(plain(t)))
    .filter(Boolean);
  const bibls = descendants(doc, "bibl").filter((b) => b.getAttribute("key")?.startsWith("toh"));
  const keys = bibls.map((b) => b.getAttribute("key") ?? "");
  const refs = bibls.map((b) => clean(plain(named(b, "ref")[0] ?? b)));
  const scope = bibls[0] ? clean(plain(named(bibls[0], "biblScope")[0] ?? bibls[0])) : "";
  const authors = titleStmt ? named(titleStmt, "author") : [];
  const main = authors.find((a) => a.getAttribute("role") === "translatorMain");
  let translator = "";
  if (main) {
    // "Translated by X<lb/>under the patronage of 84000": the part before the line break.
    for (const n of Array.from(main.childNodes)) {
      if (n.nodeType === ELEMENT && (n as Element).localName === "lb") break;
      translator += n.nodeValue ?? plain(n);
    }
    translator = clean(translator).replace(/^Translated by\s+/i, "");
  }
  if (!translator) {
    translator = authors
      .filter((a) => a.getAttribute("role") === "translatorEng")
      .map((a) => clean(plain(a)))
      .join(", ");
  }
  const edition = descendants(doc, "edition")[0];
  const licence = descendants(doc, "licence")[0];
  return {
    key: keys[0] ?? "",
    keys,
    refs,
    scope,
    en: title("en"),
    sa: title("Sa-Ltn"),
    wylie: title("Bo-Ltn"),
    otherEn,
    translator,
    version: edition ? clean(plain(edition)) : "",
    licence: licence ? clean(plain(licence)) : "",
  };
}

/** "v 1.1.1 2024" against "v 1.0.30 2023": compares the version numbers only. */
function compareVersions(a: string, b: string): number {
  const parts = (v: string) => (/v\s*([\d.]+)/.exec(v)?.[1] ?? "0").split(".").map(Number);
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function build() {
  const { dir, cleanup } = sourceDirectory();
  const parser = new DOMParser({ onError: () => {} });
  const catalog = new Map<string, CatalogText>();
  rmSync(PUBLIC, { recursive: true, force: true });
  let passageCount = 0;
  let files = 0;
  try {
    for (const canon of ["kangyur", "tengyur"]) {
      for (const kind of ["translations", "placeholders"]) {
        const folder = join(dir, "translations", canon, kind);
        let names: string[] = [];
        try {
          names = readdirSync(folder).filter((n) => n.endsWith(".xml"));
        } catch {
          continue;
        }
        // A few texts are in the repository twice, an older and a newer version
        // under different file names: keep the newest.
        const newest = new Map<string, { doc: Element; h: ReturnType<typeof header> }>();
        for (const name of names.sort()) {
          const xml = readFileSync(join(folder, name), "utf8");
          const doc = parser.parseFromString(xml, "text/xml").documentElement;
          if (!doc) continue;
          const h = header(doc);
          if (!h.key || !h.en) continue;
          const seen = newest.get(h.key);
          if (!seen || compareVersions(h.version, seen.h.version) > 0)
            newest.set(h.key, { doc, h });
        }
        for (const { doc, h } of newest.values()) {
          const entry: CatalogText = {
            k: h.key,
            r: h.refs.join(", "),
            t: h.en,
            ...(h.sa ? { s: h.sa } : {}),
            ...(h.wylie ? { w: h.wylie } : {}),
            ...(h.otherEn.length > 0 ? { a: h.otherEn } : {}),
            ...(h.keys.length > 1 ? { o: h.keys.slice(1) } : {}),
            ...(h.scope ? { d: h.scope } : {}),
          };
          if (kind === "placeholders") {
            if (!catalog.has(h.key)) catalog.set(h.key, entry);
            continue;
          }
          const translation = descendants(doc, "div").find(
            (d) => d.getAttribute("type") === "translation",
          );
          if (!translation) continue;
          const sections: {
            label: string;
            title: string;
            from: string;
            count: number;
          }[] = [];
          let chapter = 0;
          const out = join(PUBLIC, h.key);
          mkdirSync(out, { recursive: true });
          for (const part of named(translation, "div")) {
            const type = part.getAttribute("type") ?? "";
            const label = PART_LABEL[type] ?? String(++chapter);
            const passages = passagesOf(part, label, h.key);
            if (passages.length === 0) continue;
            const head = named(part, "head")[0];
            sections.push({
              label,
              title: head ? clean(plain(head)) : "",
              from: passages[0]?.n ?? `${label}.1`,
              count: passages.length,
            });
            writeFileSync(
              join(out, `${label}.json`),
              JSON.stringify({
                passages: passages.map((p) => ({ n: p.n, text: p.lines.join("\n") })),
              }),
            );
            passageCount += passages.length;
            files += 1;
          }
          writeFileSync(
            join(out, "index.json"),
            JSON.stringify({
              key: h.key,
              refs: h.refs,
              location: h.scope,
              title: h.en,
              sanskrit: h.sa,
              wylie: h.wylie,
              translator: h.translator,
              version: h.version,
              licence: h.licence,
              commit: DATA_TEI_COMMIT,
              sections,
            }),
          );
          files += 1;
          catalog.set(h.key, { ...entry, x: 1 });
        }
      }
    }
  } finally {
    cleanup();
  }
  const texts = [...catalog.values()].sort((a, b) =>
    a.k.localeCompare(b.k, "en", { numeric: true }),
  );
  writeFileSync(
    CATALOG,
    `${JSON.stringify({ source: `github.com/84000/data-tei@${DATA_TEI_COMMIT}`, texts })}\n`,
  );
  const published = texts.filter((t) => t.x).length;
  console.log(
    `catalogue: ${texts.length} texts, ${published} translated; ${passageCount} passages in ${files} files`,
  );
}

build();
