import type { AdapterHit, AdapterRecord, SourceAdapter } from "../../core/adapter.ts";
import { InvalidIdError, NotFoundError } from "../../core/errors.ts";
import { type FetchLike, HttpClient } from "../../core/http.ts";
import type {
  Citation,
  License,
  SearchOptions,
  Segment,
  SourceManifest,
} from "../../core/model.ts";
import { renderSegments } from "../../core/rights.ts";
import catalog from "./catalog.json" with { type: "json" };

const SITE = "https://84000.co";

/**
 * Where this server publishes 84000's translations as JSON, one file per
 * chapter, built from 84000's TEI files by scripts/build-84000.ts. The Worker
 * serves these as static assets; other entry points read them over HTTP.
 */
export const DEFAULT_DATA_URL = "https://dharma-sources.gyatsodawa.com/data/84000";

/** Passages returned by one fetch of a whole text, a chapter or an open range. */
export const PAGE_SIZE = 40;

export const EIGHTY_FOUR_THOUSAND_MANIFEST: SourceManifest = {
  id: "84000",
  name: "84000: Translating the Words of the Buddha",
  homepage: SITE,
  description:
    "English translations of the Tibetan Buddhist canon, the Kangyur (the Buddha's words) and the Tengyur (Indian commentaries), passage by passage as 84000 numbers them, with Degé folio references.",
  coverage:
    "Every text 84000 has published (about 400 sūtras, tantras, Vinaya chapters and treatises), searchable by English, Sanskrit or Tibetan (Wylie) title and Tohoku number. The catalogue also names the 4000 texts not yet translated, by title and Degé location.",
  passageAccess: "full-text",
  textLicenseAllowlist: ["CC-BY-NC-ND-3.0"],
  termsNote:
    "84000 publishes its translations under CC BY-NC-ND 3.0: they may be copied for non-commercial use with full attribution and without changes. This free server quotes passages word for word, with translator, version, Tohoku number and URL; 84000's notes are not included.",
};

const CC_BY_NC_ND: License = {
  id: "CC-BY-NC-ND-3.0",
  name: "Creative Commons Attribution-NonCommercial-NoDerivs 3.0",
  url: "https://creativecommons.org/licenses/by-nc-nd/3.0/",
};

const KEY = /^toh\d+[a-z]?(?:-\d+[a-z]?)*$/;
const LABEL = /^(?:\d+|p|h|pl|c)$/;
const PASSAGE = /^((?:\d+|p|h|pl|c))\.(\d+)$/;
const EXPECTED =
  'an 84000 id such as "84000:toh21", "84000:toh21:1.3", "84000:toh21:1.3-1.7" or "84000:toh1-3:2" (a chapter)';

interface Position {
  label: string;
  n: number;
}

export interface Parsed84000Id {
  key: string;
  /** A chapter label alone: the whole chapter. */
  chapter?: string;
  from?: Position;
  /** Inclusive. Undefined with `from` set and `open` true: one page from `from`. */
  to?: Position;
  open?: boolean;
}

const position = (s: string): Position | undefined => {
  const m = PASSAGE.exec(s);
  return m?.[1] && m[2] && Number(m[2]) > 0 ? { label: m[1], n: Number(m[2]) } : undefined;
};

export function parse84000Id(nativeId: string): Parsed84000Id {
  const fail = () => new InvalidIdError(`84000:${nativeId}`, EXPECTED);
  const at = nativeId.indexOf(":");
  const key = at < 0 ? nativeId : nativeId.slice(0, at);
  if (!KEY.test(key)) throw fail();
  if (at < 0) return { key };
  const spec = nativeId.slice(at + 1);
  if (LABEL.test(spec)) return { key, chapter: spec };
  const dash = spec.indexOf("-");
  const from = position(dash < 0 ? spec : spec.slice(0, dash));
  if (!from) throw fail();
  if (dash < 0) return { key, from, to: from };
  const rest = spec.slice(dash + 1);
  if (rest === "") return { key, from, open: true };
  // "1.3-7" is short for "1.3-1.7".
  const to = /^\d+$/.test(rest) ? { label: from.label, n: Number(rest) } : position(rest);
  if (!to || (to.label === from.label && to.n < from.n)) throw fail();
  return { key, from, to };
}

interface CatalogText {
  k: string;
  r: string;
  t: string;
  s?: string;
  w?: string;
  a?: string[];
  o?: string[];
  x?: 1;
  d?: string;
}

interface TextIndex {
  key: string;
  refs: string[];
  location: string;
  title: string;
  sanskrit: string;
  wylie: string;
  translator: string;
  version: string;
  licence: string;
  sections: { label: string; title: string; from: string; count: number }[];
}

interface ChapterFile {
  passages: { n: string; text: string }[];
}

const TEXTS = catalog.texts as CatalogText[];
const BY_KEY = new Map<string, CatalogText>();
for (const t of TEXTS) {
  BY_KEY.set(t.k, t);
  for (const other of t.o ?? []) if (!BY_KEY.has(other)) BY_KEY.set(other, t);
}

/** Lower case without diacritics or Tibetan apostrophes, so "Gandavyuha" finds "Gaṇḍavyūha". */
const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, "").toLowerCase();

const INDEX = TEXTS.map((entry) => ({
  entry,
  title: fold(entry.t),
  /** Titles in English only, where a match ranks higher. */
  titles: fold(`${entry.t} ${(entry.a ?? []).join(" ")}`),
  haystack: fold(
    `${entry.t} ${(entry.a ?? []).join(" ")} ${entry.s ?? ""} ${entry.w ?? ""} ${entry.r} ${entry.k}`,
  ),
}));

export interface EightyFourThousandOptions {
  fetch?: FetchLike;
  userAgent: string;
  /** Base URL of the published JSON; see DEFAULT_DATA_URL. */
  dataUrl?: string;
}

export class EightyFourThousandAdapter implements SourceAdapter {
  readonly manifest = EIGHTY_FOUR_THOUSAND_MANIFEST;
  readonly #http: HttpClient;
  readonly #dataUrl: string;

  constructor(options: EightyFourThousandOptions) {
    this.#dataUrl = (options.dataUrl ?? DEFAULT_DATA_URL).replace(/\/$/, "");
    this.#http = new HttpClient({
      source: this.manifest.id,
      userAgent: options.userAgent,
      ...(options.fetch ? { fetch: options.fetch } : {}),
      // These are this server's own files, not 84000's servers.
      minIntervalMs: 0,
    });
  }

  /** Searches the bundled catalogue by English, Sanskrit or Wylie title and Tohoku number. */
  async search(query: string, options: SearchOptions): Promise<AdapterHit[]> {
    if (!["en", "sa", "bo"].includes(options.language)) return [];
    const terms = fold(query)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    if (terms.length === 0) return [];
    const phrase = terms.join(" ");
    const scored: { entry: CatalogText; score: number }[] = [];
    for (const { entry, title, titles, haystack } of INDEX) {
      if (!terms.every((t) => haystack.includes(t))) continue;
      const score =
        (entry.x ? 5 : 0) +
        (title === phrase ? 6 : 0) +
        (titles.includes(phrase) ? 3 : 0) +
        terms.filter((t) => titles.includes(t)).length * 2;
      scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score || a.entry.t.length - b.entry.t.length);
    return scored.slice(0, options.limit).map(({ entry }) => ({
      hit: {
        id: `84000:${entry.k}`,
        title: `${entry.t} (${entry.r})${entry.x ? "" : " — not yet translated"}`,
        url: `${SITE}/translation/${entry.k}`,
        kind: entry.x ? "edition" : "work",
        source: this.manifest.id,
        ...(entry.x ? { language: "en" } : {}),
      },
      rights: {},
    }));
  }

  /** "Toh 21", "Tohoku 44-45", or an 84000 reader URL. */
  async resolve(reference: string): Promise<AdapterRecord | undefined> {
    const text = reference.trim();
    const url =
      /^(?:https?:\/\/)?(?:read\.)?84000\.co\/translation\/(toh[\d\w-]+?)(?:\.html)?\/?(?:[?#].*)?$/i.exec(
        text,
      );
    const toh = /^T[oō]h(?:oku)?\.?\s*(?:no\.?\s*)?(\d+[a-z]?(?:-\d+[a-z]?)*)$/i.exec(text);
    const key = url?.[1]
      ? url[1].toLowerCase()
      : toh?.[1]
        ? `toh${toh[1].toLowerCase()}`
        : undefined;
    if (!key) return undefined;
    if (BY_KEY.has(key)) return this.fetch(key);
    const parts = TEXTS.filter((t) => t.k.startsWith(`${key}-`));
    return parts.length > 0 ? this.#collection(key, parts) : undefined;
  }

  async fetch(nativeId: string): Promise<AdapterRecord> {
    const id = parse84000Id(nativeId);
    const entry = BY_KEY.get(id.key);
    if (!entry) {
      const parts = TEXTS.filter((t) => t.k.startsWith(`${id.key}-`));
      if (parts.length > 0 && nativeId === id.key) return this.#collection(id.key, parts);
      throw new NotFoundError(`84000:${nativeId}`);
    }
    if (!entry.x) {
      if (nativeId !== id.key) throw new NotFoundError(`84000:${nativeId}`);
      return this.#untranslated(entry);
    }
    const index = (await this.#http.getJson(`${this.#dataUrl}/${entry.k}/index.json`)) as
      | TextIndex
      | undefined;
    if (!index) throw new NotFoundError(`84000:${nativeId}`);
    return this.#passages(index, id, nativeId);
  }

  async #chapter(key: string, label: string): Promise<ChapterFile> {
    const file = (await this.#http.getJson(`${this.#dataUrl}/${key}/${label}.json`)) as
      | ChapterFile
      | undefined;
    if (!file) throw new NotFoundError(`84000:${key}:${label}`);
    return file;
  }

  async #passages(index: TextIndex, id: Parsed84000Id, nativeId: string): Promise<AdapterRecord> {
    const sections = index.sections;
    const sectionAt = (label: string) => sections.findIndex((s) => s.label === label);
    let first: number;
    let start: number;
    let endSection: number;
    let endN: number;
    if (id.chapter !== undefined) {
      first = sectionAt(id.chapter);
      if (first < 0) throw new NotFoundError(`84000:${nativeId}`);
      start = 1;
      endSection = first;
      endN = sections[first]?.count ?? 0;
    } else if (id.from) {
      first = sectionAt(id.from.label);
      const section = sections[first];
      if (!section || id.from.n > section.count) throw new NotFoundError(`84000:${nativeId}`);
      start = id.from.n;
      if (id.to) {
        endSection = sectionAt(id.to.label);
        const last = sections[endSection];
        if (!last || endSection < first) throw new NotFoundError(`84000:${nativeId}`);
        endN = Math.min(id.to.n, last.count);
      } else {
        endSection = sections.length - 1;
        endN = sections[endSection]?.count ?? 0;
      }
    } else {
      first = 0;
      start = 1;
      endSection = sections.length - 1;
      endN = sections[endSection]?.count ?? 0;
    }

    const segments: Segment[] = [];
    let next: string | undefined;
    for (let s = first; s <= endSection; s++) {
      const section = sections[s];
      if (!section) break;
      const file = await this.#chapter(index.key, section.label);
      const from = s === first ? start : 1;
      const to = s === endSection ? endN : section.count;
      for (let n = from; n <= to; n++) {
        const passage = file.passages[n - 1];
        if (!passage) continue;
        if (segments.length === PAGE_SIZE) {
          next = passage.n;
          break;
        }
        segments.push({ ref: passage.n, text: passage.text });
      }
      if (next) break;
    }
    if (segments.length === 0) throw new NotFoundError(`84000:${nativeId}`);

    const whole = id.chapter === undefined && !id.from;
    const firstRef = segments[0]?.ref ?? "";
    const lastRef = segments.at(-1)?.ref ?? firstRef;
    const range = firstRef === lastRef ? firstRef : `${firstRef}–${lastRef}`;
    const toh = index.refs[0] ?? index.key;
    const reference = whole && !next ? toh : `${toh}, ${range}`;
    const recordId = whole
      ? `84000:${index.key}`
      : id.chapter !== undefined && !next
        ? `84000:${index.key}:${id.chapter}`
        : `84000:${index.key}:${firstRef === lastRef ? firstRef : `${firstRef}-${lastRef}`}`;
    const url = `${SITE}/translation/${index.key}`;
    const licensed = /CC BY-NC-ND/i.test(index.licence);
    const citation: Citation = {
      reference,
      workTitle: index.title,
      ...(index.sanskrit ? { originalTitle: index.sanskrit } : {}),
      language: "en",
      ...(index.translator ? { translator: index.translator } : {}),
      edition: `84000 ${index.version}`.trim(),
      ...(licensed ? { license: CC_BY_NC_ND } : {}),
      url,
      source: this.manifest.name,
    };
    const chapters = sections
      .map((s) => `${s.label}. ${s.title || "(untitled)"} — ${s.from} to ${s.label}.${s.count}`)
      .join("\n");
    return {
      record: {
        id: recordId,
        title: [
          `${index.title} (${index.refs.join(", ")})`,
          whole ? undefined : range,
          index.translator ? `tr. ${index.translator}` : undefined,
        ]
          .filter(Boolean)
          .join(" — "),
        url,
        text: renderSegments(segments),
        metadata: {
          kind: whole ? "edition" : "passage",
          source: this.manifest.id,
          citation,
          textStatus: "included",
          textStatusReason: "",
          segments,
          ...(next ? { nextId: `84000:${index.key}:${next}-` } : {}),
          summary: [
            index.location,
            [
              index.sanskrit && `Sanskrit: ${index.sanskrit}`,
              index.wylie && `Tibetan: ${index.wylie}`,
            ]
              .filter(Boolean)
              .join(" · "),
            // The chapter list goes with the whole text only; passages stay short.
            whole
              ? `Chapters (fetch "84000:${index.key}:<chapter>" for one):\n${chapters}`
              : undefined,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      },
      rights: {
        license: licensed ? CC_BY_NC_ND : undefined,
        withheldBecause: licensed
          ? undefined
          : "84000 states no Creative Commons licence for this text, so it is not reproduced here. Read it at the source URL.",
      },
    };
  }

  #untranslated(entry: CatalogText): AdapterRecord {
    return {
      record: {
        id: `84000:${entry.k}`,
        title: `${entry.t} (${entry.r})`,
        url: `${SITE}/translation/${entry.k}`,
        text: "",
        metadata: {
          kind: "work",
          source: this.manifest.id,
          citation: {
            reference: entry.r,
            workTitle: entry.t,
            ...(entry.s ? { originalTitle: entry.s } : {}),
            url: `${SITE}/translation/${entry.k}`,
            source: this.manifest.name,
          },
          textStatus: "withheld",
          textStatusReason:
            "84000 has not yet published a translation of this text; the record gives its titles and Degé location only.",
          summary: [entry.d, entry.w && `Tibetan: ${entry.w}`].filter(Boolean).join("\n"),
        },
      },
      rights: {},
    };
  }

  /** "Toh 1" is a collection whose parts have their own numbers (Toh 1-1, Toh 1-2, …). */
  #collection(key: string, parts: CatalogText[]): AdapterRecord {
    const reference = `Toh ${key.slice(3)}`;
    return {
      record: {
        id: `84000:${key}`,
        title: `${reference}: ${parts.length} parts in the 84000 catalogue`,
        url: `${SITE}/translation/${parts[0]?.k ?? key}`,
        text: "",
        metadata: {
          kind: "work",
          source: this.manifest.id,
          citation: {
            reference,
            workTitle: reference,
            url: `${SITE}/translation/${parts[0]?.k ?? key}`,
            source: this.manifest.name,
          },
          textStatus: "withheld",
          textStatusReason: "This number covers several texts; fetch one of the parts listed.",
          related: parts.map((p) => ({
            id: `84000:${p.k}`,
            label: `${p.r}: ${p.t}${p.x ? "" : " (not yet translated)"}`,
          })),
        },
      },
      rights: {},
    };
  }
}
