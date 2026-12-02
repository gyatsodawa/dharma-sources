import type { AdapterHit, AdapterRecord, SourceAdapter } from "../../core/adapter.ts";
import { InvalidIdError, NotFoundError } from "../../core/errors.ts";
import { type FetchLike, HttpClient } from "../../core/http.ts";
import type { Citation, License, SearchOptions, SourceManifest } from "../../core/model.ts";
import { renderSegments } from "../../core/rights.ts";
import catalog from "./catalog.json" with { type: "json" };
import { languageOf, type ParsedText, parseTextPage } from "./parse.ts";

const SITE = "https://www.lotsawahouse.org";

/** Paragraphs returned by one fetch of a whole text or an open-ended range. */
export const PAGE_SIZE = 60;

export const LOTSAWA_HOUSE_MANIFEST: SourceManifest = {
  id: "lh",
  name: "Lotsawa House",
  homepage: SITE,
  description:
    "Translations of Tibetan Buddhist texts — prayers, practices, advice and teachings by Indian and Tibetan masters and the words of the Buddha — many with the Tibetan alongside.",
  coverage:
    "Over 6000 short and medium-length texts translated from Tibetan into English, Chinese, German, French, Spanish, Italian, Portuguese and Dutch, with a strong Rimé (Nyingma, Sakya, Kagyü) emphasis. Search covers English and Chinese titles; other languages are reached from a text's editions.",
  passageAccess: "full-text",
  textLicenseAllowlist: ["CC-BY-NC-4.0"],
  termsNote:
    "Lotsawa House publishes its translations under CC BY-NC 4.0: they may be shared for non-commercial purposes with attribution, which this free server keeps with every passage (translator, version and URL). Texts whose credit line names another copyright holder or says they are reproduced with permission are linked, not reproduced. Catalogue metadata is CC0.",
};

const CC_BY_NC: License = {
  id: "CC-BY-NC-4.0",
  name: "Creative Commons Attribution-NonCommercial 4.0 International",
  url: "https://creativecommons.org/licenses/by-nc/4.0/",
};

const PATH =
  /^(?:(?:de|es|fr|it|nl|pt|zh|bo)\/)?(?:tibetan-masters|indian-masters|words-of-the-buddha)\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;
const EXPECTED =
  'a Lotsawa House id such as "lh:words-of-the-buddha/heart-sutra" or "lh:words-of-the-buddha/heart-sutra:3-5"';

interface ParsedId {
  path: string;
  from: number | undefined;
  /** Inclusive; undefined with `from` set means one page from `from`. */
  to: number | undefined;
}

export function parseLotsawaId(nativeId: string): ParsedId {
  const match = /^([^:]+)(?::(\d+)(?:-(\d+)?)?)?$/.exec(nativeId);
  const path = match?.[1];
  if (!match || !path || !PATH.test(path)) throw new InvalidIdError(`lh:${nativeId}`, EXPECTED);
  const from = match[2] ? Number(match[2]) : undefined;
  const to = match[3]
    ? Number(match[3])
    : from !== undefined && !nativeId.endsWith("-")
      ? from
      : undefined;
  if (from !== undefined && (from < 1 || (to !== undefined && to < from))) {
    throw new InvalidIdError(`lh:${nativeId}`, EXPECTED);
  }
  return { path, from, to };
}

interface CatalogEntry {
  p: string;
  t: string;
  a: string;
  l: string;
}

/** Lower case without diacritics, so "Sakyamuni" finds "Śākyamuni". */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const INDEX = (catalog.texts as CatalogEntry[]).map((entry) => ({
  entry,
  title: fold(entry.t),
  /** The last path part reads like a short title: "heart-sutra". */
  slug: fold(entry.p.slice(entry.p.lastIndexOf("/") + 1).replaceAll("-", " ")),
  haystack: fold(`${entry.t} ${entry.a} ${entry.p.replaceAll("-", " ")}`),
}));

export interface LotsawaHouseOptions {
  fetch?: FetchLike;
  userAgent: string;
  minIntervalMs?: number;
}

export class LotsawaHouseAdapter implements SourceAdapter {
  readonly manifest = LOTSAWA_HOUSE_MANIFEST;
  readonly #http: HttpClient;

  constructor(options: LotsawaHouseOptions) {
    this.#http = new HttpClient({
      source: this.manifest.id,
      userAgent: options.userAgent,
      ...(options.fetch ? { fetch: options.fetch } : {}),
      minIntervalMs: options.minIntervalMs ?? 1000,
    });
  }

  /** Searches the bundled catalogue of titles and authors; Lotsawa House asks machines not to use its search page. */
  async search(query: string, options: SearchOptions): Promise<AdapterHit[]> {
    const terms = fold(query)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    if (terms.length === 0) return [];
    const scored: { entry: CatalogEntry; score: number }[] = [];
    const phrase = terms.join(" ");
    for (const { entry, title, slug, haystack } of INDEX) {
      if (entry.l !== options.language) continue;
      // Chinese titles have no spaces between words, so every term is a substring test.
      if (!terms.every((t) => haystack.includes(t))) continue;
      const score =
        (slug === phrase ? 10 : 0) +
        (title.includes(phrase) || slug.includes(phrase) ? 3 : 0) +
        terms.filter((t) => title.includes(t) || slug.includes(t)).length * 2;
      scored.push({ entry, score });
    }
    scored.sort((x, y) => y.score - x.score || x.entry.t.length - y.entry.t.length);
    return scored.slice(0, options.limit).map(({ entry }) => ({
      hit: {
        id: `lh:${entry.p}`,
        title: entry.a ? `${entry.t} — ${entry.a}` : entry.t,
        url: `${SITE}/${entry.p}`,
        kind: "edition",
        source: this.manifest.id,
        language: entry.l,
      },
      // Hits carry titles only, never text.
      rights: {},
    }));
  }

  /** Accepts a Lotsawa House URL, so a link someone cites can be checked. */
  async resolve(reference: string): Promise<AdapterRecord | undefined> {
    const match = /^(?:https?:\/\/)?(?:www\.)?lotsawahouse\.org\/([^?#]+?)\/?$/.exec(
      reference.trim(),
    );
    if (!match?.[1] || !PATH.test(match[1])) return undefined;
    return this.fetch(match[1]);
  }

  async fetch(nativeId: string): Promise<AdapterRecord> {
    const id = parseLotsawaId(nativeId);
    const html = await this.#http.getText(`${SITE}/${id.path}`);
    const page = html ? parseTextPage(html, id.path) : undefined;
    if (!page || page.segments.length === 0) throw new NotFoundError(`lh:${nativeId}`);
    return this.#record(id, page);
  }

  #record(id: ParsedId, page: ParsedText): AdapterRecord {
    const baseUrl = `${SITE}/${id.path}`;
    const language = languageOf(id.path);
    const start = id.from === undefined ? 0 : id.from - 1;
    const end = id.to === undefined ? page.segments.length : Math.min(id.to, page.segments.length);
    if (start >= page.segments.length) throw new NotFoundError(`lh:${id.path}:${id.from}`);
    const stop = Math.min(end, start + PAGE_SIZE);
    const segments = page.segments.slice(start, stop);
    const next = stop < end ? page.segments[stop]?.ref : undefined;

    const isWhole = start === 0 && stop === page.segments.length;
    const first = segments[0]?.ref ?? "1";
    const last = segments.at(-1)?.ref ?? first;
    const range = first === last ? first : `${first}-${last}`;
    const reference = isWhole ? page.title : `${page.title}, ¶${range.replace("-", "–")}`;

    const license = page.thirdPartyCopyright ? undefined : CC_BY_NC;
    const citation: Citation = {
      reference,
      workTitle: page.title,
      language,
      ...(page.translator ? { translator: page.translator } : {}),
      ...(page.version ? { edition: `Lotsawa House version ${page.version}` } : {}),
      ...(license ? { license } : {}),
      url: baseUrl,
      source: this.manifest.name,
    };

    return {
      record: {
        id: isWhole ? `lh:${id.path}` : `lh:${id.path}:${range}`,
        title: [reference, page.author, page.translator ? `tr. ${page.translator}` : undefined]
          .filter(Boolean)
          .join(" — "),
        url: baseUrl,
        text: renderSegments(segments),
        metadata: {
          kind: isWhole ? "edition" : "passage",
          source: this.manifest.id,
          citation,
          textStatus: "included",
          textStatusReason: "",
          segments,
          ...(next ? { nextId: `lh:${id.path}:${next}-` } : {}),
          ...(page.versions.length > 1
            ? {
                editions: page.versions.map((v) => ({
                  id: `lh:${v.path}`,
                  language: v.language,
                  isRoot: v.language === "bo",
                  segmented: true,
                })),
              }
            : {}),
          ...(page.bdrcIds.length > 0
            ? {
                related: page.bdrcIds.map((b) => ({
                  id: `bdrc:${b}`,
                  label: b.startsWith("P")
                    ? "BDRC author record"
                    : "BDRC record of the Tibetan edition",
                })),
              }
            : {}),
          ...(page.credit ? { summary: `Credit: ${page.credit}` } : {}),
        },
      },
      rights: {
        license,
        withheldBecause: page.thirdPartyCopyright
          ? `Lotsawa House's credit for this text reads "${page.credit}", so it is not covered by the site's CC BY-NC licence and is not reproduced here. Read it at the source URL.`
          : undefined,
      },
    };
  }
}
