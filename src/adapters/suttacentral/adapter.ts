import type { ZodType } from "zod/v4";
import type { AdapterHit, AdapterRecord, SourceAdapter } from "../../core/adapter.ts";
import { NotFoundError, UpstreamError } from "../../core/errors.ts";
import { type FetchLike, HttpClient } from "../../core/http.ts";
import type {
  Citation,
  License,
  Parallel,
  SearchOptions,
  Segment,
  SourceManifest,
} from "../../core/model.ts";
import { renderSegments } from "../../core/rights.ts";
import {
  editionId,
  type ParsedId,
  parseNativeId,
  passageId,
  referenceToUid,
  taishoLinehead,
  workId,
} from "./ids.ts";
import {
  type Bilara,
  BilaraSchema,
  ParallelsResponseSchema,
  PublicationResponseSchema,
  SearchResponseSchema,
  type Suttaplex,
  SuttaplexResponseSchema,
  type Translation,
} from "./schemas.ts";

const SITE = "https://suttacentral.net";
const API = `${SITE}/api`;

/** Segments returned by one fetch of a whole edition or an open-ended range. */
export const PAGE_SIZE = 60;

export const SUTTACENTRAL_MANIFEST: SourceManifest = {
  id: "sc",
  name: "SuttaCentral",
  homepage: SITE,
  description:
    "Early Buddhist texts in Pali, Chinese, Sanskrit and Tibetan with translations, aligned segment by segment.",
  coverage:
    "Pali Canon (Sutta, Vinaya, Abhidhamma) and its parallels in the Chinese Āgamas and other collections; segmented translations in many languages.",
  passageAccess: "full-text",
  textLicenseAllowlist: ["CC0", "Public Domain"],
  termsNote:
    "Segmented (Bilara) translations are dedicated to the public domain under CC0 and root texts carry a Public Domain mark; legacy translations keep their own licences and are linked, not reproduced.",
};

/** SuttaCentral states that every published Bilara text is CC0. */
const BILARA_LICENSE: License = {
  id: "CC0",
  name: "Creative Commons Zero",
  url: "https://creativecommons.org/publicdomain/zero/1.0/",
};

export interface SuttaCentralOptions {
  fetch?: FetchLike;
  userAgent: string;
  minIntervalMs?: number;
}

export class SuttaCentralAdapter implements SourceAdapter {
  readonly manifest = SUTTACENTRAL_MANIFEST;
  readonly #http: HttpClient;

  constructor(options: SuttaCentralOptions) {
    this.#http = new HttpClient({
      source: this.manifest.id,
      userAgent: options.userAgent,
      ...(options.fetch ? { fetch: options.fetch } : {}),
      ...(options.minIntervalMs !== undefined ? { minIntervalMs: options.minIntervalMs } : {}),
    });
  }

  async search(query: string, options: SearchOptions): Promise<AdapterHit[]> {
    const params = new URLSearchParams({
      query,
      language: options.language,
      limit: String(options.limit),
      restrict: "all",
    });
    const data = await this.#get(`${API}/search/instant?${params}`, SearchResponseSchema);
    const hits: AdapterHit[] = [];
    for (const hit of data?.hits ?? []) {
      if (hit.is_article || !hit.uid || !hit.lang || !hit.author_uid) continue;
      const snippet = stripHtml(hit.highlight?.content?.[0] ?? "");
      hits.push({
        hit: {
          id: editionId(hit.uid, hit.lang, hit.author_uid),
          title: [hit.acronym, hit.name].filter(Boolean).join(" — ") || hit.uid,
          url: hit.url ? `${SITE}${hit.url}` : `${SITE}/${hit.uid}/${hit.lang}/${hit.author_uid}`,
          kind: "edition",
          source: this.manifest.id,
          language: hit.lang,
          ...(hit.author ? { translator: hit.author } : {}),
          ...(snippet ? { snippet } : {}),
        },
        rights: { license: hit.is_bilara_text === true ? BILARA_LICENSE : undefined },
      });
    }
    return hits.slice(0, options.limit);
  }

  async resolve(reference: string): Promise<AdapterRecord | undefined> {
    const uid = referenceToUid(reference);
    if (!uid) return undefined;
    const plex = await this.#suttaplex(uid);
    return plex ? this.#workRecord(plex) : undefined;
  }

  async fetch(nativeId: string): Promise<AdapterRecord> {
    const id = parseNativeId(nativeId);
    const plex = await this.#suttaplex(id.uid);
    if (!plex) throw new NotFoundError(`sc:${nativeId}`);
    if (id.kind === "work") return this.#workRecord(plex);

    const translation = plex.translations?.find(
      (t) => t.lang === id.lang && t.author_uid === id.author,
    );
    if (!translation) throw new NotFoundError(`sc:${nativeId}`);
    return this.#editionRecord(plex, translation, id);
  }

  async #workRecord(plex: Suttaplex & { uid: string }): Promise<AdapterRecord> {
    const parallels = await this.#parallels(plex.uid);
    const title = workTitle(plex);
    const url = `${SITE}/${plex.uid}`;
    const linehead =
      plex.root_lang === "lzh" && plex.volpages
        ? taishoLinehead(plex.uid, plex.volpages)
        : undefined;
    return {
      record: {
        id: workId(plex.uid),
        title,
        url,
        text: "",
        metadata: {
          kind: "work",
          source: this.manifest.id,
          citation: {
            reference: plex.acronym ?? plex.uid,
            workTitle: plex.translated_title?.trim() || plex.original_title || plex.uid,
            ...(plex.original_title ? { originalTitle: plex.original_title } : {}),
            ...(plex.root_lang ? { language: plex.root_lang } : {}),
            url,
            source: this.manifest.name,
          },
          textStatus: "withheld",
          textStatusReason: "A work record lists editions; fetch an edition id for the text.",
          editions: (plex.translations ?? []).map((t) => ({
            id: editionId(plex.uid, t.lang, t.author_uid),
            language: t.lang,
            translator: t.author ?? t.author_uid,
            isRoot: t.is_root === true,
            segmented: t.segmented === true,
          })),
          parallels,
          ...(linehead
            ? {
                related: [
                  {
                    id: `cbeta:${linehead}-`,
                    label: `The Chinese text in CBETA, from ${plex.volpages}`,
                  },
                ],
              }
            : {}),
        },
      },
      // A work record never carries passage text, so no licence is asserted.
      rights: {},
    };
  }

  async #editionRecord(
    plex: Suttaplex & { uid: string },
    translation: Translation,
    id: Exclude<ParsedId, { kind: "work" }>,
  ): Promise<AdapterRecord> {
    const { uid } = plex;
    const translator = translation.author ?? translation.author_uid;
    const baseUrl = `${SITE}/${uid}/${id.lang}/${id.author}`;
    const baseCitation: Citation = {
      reference: plex.acronym ?? uid,
      workTitle: translation.title?.trim() || plex.translated_title?.trim() || uid,
      ...(plex.original_title ? { originalTitle: plex.original_title } : {}),
      language: id.lang,
      translator,
      url: baseUrl,
      source: this.manifest.name,
    };

    const segmented = translation.segmented === true;
    if (!segmented) {
      if (id.kind === "passage") throw new NotFoundError(`sc:${uid}/${id.lang}/${id.author}`);
      return {
        record: {
          id: editionId(uid, id.lang, id.author),
          title: `${baseCitation.reference}: ${baseCitation.workTitle} (${translator})`,
          url: baseUrl,
          text: "",
          metadata: {
            kind: "edition",
            source: this.manifest.id,
            citation: baseCitation,
            textStatus: "withheld",
            textStatusReason:
              "This is a legacy translation with its own licence; SuttaCentral links to it and this server does not reproduce it. Read it at the source URL.",
          },
        },
        rights: {},
      };
    }

    const [bilara, publication] = await Promise.all([
      this.#get(`${API}/bilarasuttas/${uid}/${id.author}?lang=${id.lang}`, BilaraSchema),
      this.#get(
        `${API}/publication_info/${uid}/${id.lang}/${id.author}`,
        PublicationResponseSchema,
      ),
    ]);
    if (!bilara) throw new NotFoundError(`sc:${uid}/${id.lang}/${id.author}`);

    const stated = publication?.[0]?.license;
    // Root texts carry a Public Domain mark with no abbreviation; use the stated type as the id.
    const licenseId = stated?.license_abbreviation ?? stated?.license_type;
    const license: License | undefined = licenseId
      ? {
          id: licenseId,
          ...(stated?.license_type ? { name: stated.license_type } : {}),
          ...(stated?.license_url ? { url: stated.license_url } : {}),
        }
      : undefined;
    const edition = publication?.[0]?.translation_title ?? undefined;

    const all = collectSegments(bilara, uid, translation.is_root === true);
    const page = selectSegments(all, id);
    if (page.segments.length === 0) {
      const range = id.kind === "passage" ? `:${id.from}` : "";
      throw new NotFoundError(`sc:${uid}/${id.lang}/${id.author}${range}`);
    }

    const first = page.segments[0]?.ref ?? "";
    const last = page.segments.at(-1)?.ref ?? first;
    const isWhole = id.kind === "edition" && !page.next;
    const range = first === last ? first : `${first}-${last}`;
    const reference = isWhole
      ? baseCitation.reference
      : `${baseCitation.reference}:${range.replace("-", "–")}`;
    const url = isWhole ? baseUrl : `${baseUrl}#${first}`;

    return {
      record: {
        id: isWhole
          ? editionId(uid, id.lang, id.author)
          : passageId(uid, id.lang, id.author, range),
        title: `${reference}: ${baseCitation.workTitle} (${translator})`,
        url,
        text: renderSegments(page.segments),
        metadata: {
          kind: isWhole ? "edition" : "passage",
          source: this.manifest.id,
          citation: {
            ...baseCitation,
            reference,
            url,
            ...(edition ? { edition } : {}),
            ...(license ? { license } : {}),
          },
          textStatus: "included",
          textStatusReason: "",
          segments: page.segments,
          ...(page.next ? { nextId: passageId(uid, id.lang, id.author, `${page.next}-`) } : {}),
        },
      },
      rights: { license },
    };
  }

  async #suttaplex(uid: string): Promise<(Suttaplex & { uid: string }) | undefined> {
    const data = await this.#get(
      `${API}/suttaplex/${encodeURIComponent(uid)}`,
      SuttaplexResponseSchema,
    );
    const plex = data?.[0];
    // The API answers an unknown uid with a row of nulls rather than a 404.
    return plex?.uid ? { ...plex, uid: plex.uid } : undefined;
  }

  async #parallels(uid: string): Promise<Parallel[]> {
    const data = await this.#get(
      `${API}/parallels/${encodeURIComponent(uid)}`,
      ParallelsResponseSchema,
    );
    const seen = new Map<string, Parallel>();
    for (const [key, entries] of Object.entries(data ?? {})) {
      const wholeWork = key === uid;
      for (const entry of entries) {
        const target = entry.to.uid;
        if (!target || seen.has(target)) continue;
        const title = entry.to.translated_title?.trim() || entry.to.original_title?.trim();
        seen.set(target, {
          id: workId(target),
          reference: entry.to.acronym ?? target,
          ...(title ? { title } : {}),
          ...(entry.to.root_lang ? { language: entry.to.root_lang } : {}),
          relation: entry.resembling
            ? "resembling"
            : wholeWork && entry.type === "full"
              ? "full"
              : "partial",
        });
      }
    }
    return [...seen.values()];
  }

  async #get<T>(url: string, schema: ZodType<T>): Promise<T | undefined> {
    const json = await this.#http.getJson(url);
    if (json === undefined) return undefined;
    // SuttaCentral reports some misses as `{"error": "Not Found"}` with status 200.
    if (isErrorBody(json)) return undefined;
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new UpstreamError(this.manifest.id, "response did not have the expected shape");
    }
    return parsed.data;
  }
}

function isErrorBody(json: unknown): boolean {
  return typeof json === "object" && json !== null && !Array.isArray(json) && "error" in json;
}

function workTitle(plex: Suttaplex & { uid: string }): string {
  const reference = plex.acronym ?? plex.uid;
  const translated = plex.translated_title?.trim();
  const original = plex.original_title?.trim();
  if (translated && original) return `${reference}: ${translated} (${original})`;
  return `${reference}: ${translated || original || plex.uid}`;
}

function collectSegments(bilara: Bilara, uid: string, isRoot: boolean): Segment[] {
  const segments: Segment[] = [];
  for (const key of bilara.keys_order) {
    const root = bilara.root_text?.[key]?.trim();
    const text = (isRoot ? root : bilara.translation_text?.[key]?.trim()) ?? "";
    if (!text) continue;
    const ref = key.startsWith(`${uid}:`) ? key.slice(uid.length + 1) : key;
    segments.push({ ref, text, ...(!isRoot && root ? { root } : {}) });
  }
  return segments;
}

function selectSegments(
  all: Segment[],
  id: Exclude<ParsedId, { kind: "work" }>,
): { segments: Segment[]; next: string | undefined } {
  let start = 0;
  let end = all.length;
  if (id.kind === "passage") {
    start = all.findIndex((s) => s.ref === id.from);
    if (start < 0) return { segments: [], next: undefined };
    if (id.to !== undefined) {
      const last = all.findIndex((s) => s.ref === id.to);
      if (last < start) return { segments: [], next: undefined };
      end = last + 1;
    }
  }
  // Every answer is capped at one page; a longer request continues at `next`.
  const stop = Math.min(end, start + PAGE_SIZE);
  return { segments: all.slice(start, stop), next: stop < end ? all[stop]?.ref : undefined };
}

function stripHtml(html: string): string {
  return html
    .replace(/<span class="reference">[^<]*<\/span>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
