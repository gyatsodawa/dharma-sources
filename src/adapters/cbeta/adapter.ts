import type { ZodType } from "zod/v4";
import * as z from "zod/v4";
import type { AdapterHit, AdapterRecord, SourceAdapter } from "../../core/adapter.ts";
import { NotFoundError, UpstreamError } from "../../core/errors.ts";
import { type FetchLike, HttpClient } from "../../core/http.ts";
import type {
  Citation,
  License,
  SearchOptions,
  Segment,
  SourceManifest,
} from "../../core/model.ts";
import { renderSegments } from "../../core/rights.ts";
import { type CbetaId, citeLines, parseCbetaId, referenceToWork, workOfFile } from "./ids.ts";

const API = "https://cbdata.dila.edu.tw/stable";
const READER = "https://cbetaonline.dila.edu.tw/zh";

/** Lines returned by one fetch of a fascicle or an open-ended range. */
export const PAGE_SIZE = 60;
/** Editions listed on a work record; the Mahāprajñāpāramitā alone has 600 fascicles. */
const MAX_LISTED_JUANS = 50;

export const CBETA_MANIFEST: SourceManifest = {
  id: "cbeta",
  name: "CBETA",
  homepage: "https://www.cbeta.org",
  description:
    "The Chinese Buddhist canon in digital form: the Taishō, the Xuzangjing and other canons, cited by volume, page, column and line.",
  coverage:
    "Classical Chinese Buddhist texts: Taishō vols. 1–85, Xuzangjing, Jiaxing, Fangshan, Zhaocheng, Yongle Beizang, Korean and Qianlong canons and modern collections. Search accepts traditional or simplified characters.",
  passageAccess: "full-text",
  textLicenseAllowlist: ["CC-BY-NC-SA-4.0"],
  termsNote:
    "CBETA releases the canons it hosts under CC BY-NC-SA 4.0 for non-commercial use; excerpts must keep the text unchanged and name CBETA and the edition, which every passage here does. The modern collected works of Yinshun, Taixu, Lü Cheng and Yanpei keep their own copyright and are linked, not reproduced.",
};

const CC_BY_NC_SA: License = {
  id: "CC-BY-NC-SA-4.0",
  name: "Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International",
  url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
};

/** Canons CBETA lists under its Creative Commons terms (www.cbeta.org/copyright, category A). */
const OPEN_CANONS = new Set("A B C D F G GA GB I J K L M N P S T U X ZS ZW".split(" "));

const WorkSchema = z.object({
  work: z.string(),
  canon: z.string(),
  title: z.string(),
  vol: z.string().nullish(),
  file: z.string().nullish(),
  category: z.string().nullish(),
  byline: z.string().nullish(),
  juan: z.number().nullish(),
  juan_list: z.string().nullish(),
  time_dynasty: z.string().nullish(),
  time_from: z.number().nullish(),
  time_to: z.number().nullish(),
});
type Work = z.infer<typeof WorkSchema>;
const WorksSchema = z.object({ results: z.array(WorkSchema) });
const LinesSchema = z.object({
  results: z.array(z.object({ linehead: z.string(), html: z.string() })),
});
const JuanSchema = z.object({ results: z.array(z.string()) });
const SearchSchema = z.object({
  results: z.array(
    z.object({
      work: z.string(),
      canon: z.string(),
      juan: z.number().nullish(),
      title: z.string().nullish(),
      byline: z.string().nullish(),
      kwics: z
        .object({
          results: z.array(z.object({ linehead: z.string(), kwic: z.string() })),
        })
        .nullish(),
    }),
  ),
});

const CJK = /[㐀-鿿豈-﫿]/;
const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

export interface CbetaOptions {
  fetch?: FetchLike;
  userAgent: string;
  minIntervalMs?: number;
}

export class CbetaAdapter implements SourceAdapter {
  readonly manifest = CBETA_MANIFEST;
  readonly #http: HttpClient;

  constructor(options: CbetaOptions) {
    this.#http = new HttpClient({
      source: this.manifest.id,
      userAgent: options.userAgent,
      ...(options.fetch ? { fetch: options.fetch } : {}),
      ...(options.minIntervalMs !== undefined ? { minIntervalMs: options.minIntervalMs } : {}),
      // CBETA asks callers to identify themselves with a Referer.
      headers: { referer: "https://github.com/gyatsodawa/dharma-sources" },
    });
  }

  /** Full-text search of the canon. Runs for Chinese queries or when Chinese is asked for. */
  async search(query: string, options: SearchOptions): Promise<AdapterHit[]> {
    const chinese = /^(lzh|zh)/.test(options.language);
    if (!chinese && !CJK.test(query)) return [];
    // The canon is in traditional characters; convert a simplified query first.
    const converted = CJK.test(query)
      ? await this.#text(`${API}/chinese_tools/sc2tc?${new URLSearchParams({ q: query })}`)
      : undefined;
    const params = new URLSearchParams({
      q: converted?.trim() || query,
      rows: String(options.limit),
      around: "12",
      fields: "work,juan,title,byline,canon,kwics",
    });
    const data = await this.#get(`${API}/search/all_in_one?${params}`, SearchSchema);
    const hits: AdapterHit[] = [];
    for (const row of data?.results ?? []) {
      const first = row.kwics?.results[0];
      const juan = row.juan ? ` 卷${row.juan}` : "";
      const title = `${row.work} ${row.title ?? ""}${juan}`.trim();
      hits.push({
        hit: {
          id: first ? `cbeta:${first.linehead}` : `cbeta:${row.work}`,
          title: row.byline ? `${title} — ${row.byline}` : title,
          url: first ? lineUrl(first.linehead) : `${READER}/${row.work}`,
          kind: first ? "passage" : "work",
          source: this.manifest.id,
          language: "lzh",
          ...(first ? { snippet: plain(first.kwic) } : {}),
        },
        rights: { license: OPEN_CANONS.has(row.canon) ? CC_BY_NC_SA : undefined },
      });
    }
    return hits.slice(0, options.limit);
  }

  /** "T 251", "Taishō 251", "大正藏 251", or a line head such as "T08n0251_p0848c07". */
  async resolve(reference: string): Promise<AdapterRecord | undefined> {
    const trimmed = reference.trim();
    const work = referenceToWork(trimmed);
    const id =
      work ??
      (/^[A-Z]{1,2}\d{2,3}n\d{3,4}[A-Za-z]?_p\d{4}[a-z]\d{2}$/.test(trimmed) ? trimmed : undefined);
    if (!id) return undefined;
    try {
      return await this.fetch(id);
    } catch (error) {
      if (error instanceof NotFoundError) return undefined;
      throw error;
    }
  }

  async fetch(nativeId: string): Promise<AdapterRecord> {
    const id = parseCbetaId(nativeId);
    if (id.kind === "work") return this.#workRecord(await this.#work(id.work, nativeId));
    if (id.kind === "juan") return this.#juanRecord(id, nativeId);
    return this.#passageRecord(id, nativeId);
  }

  #workRecord(work: Work): AdapterRecord {
    const url = `${READER}/${work.work}`;
    const juans = (work.juan_list ?? "").split(",").filter(Boolean);
    const facts = [
      work.byline ? `Byline: ${work.byline}` : undefined,
      work.category ? `Category: ${work.category}` : undefined,
      work.time_dynasty && work.time_dynasty !== "unknown"
        ? `Date: ${work.time_dynasty}${work.time_from ? ` (${work.time_from}${work.time_to && work.time_to !== work.time_from ? `–${work.time_to}` : ""})` : ""}`
        : undefined,
      juans.length > MAX_LISTED_JUANS
        ? `Fascicles: ${juans.length}; fetch cbeta:${work.work}/<n> for any of them.`
        : undefined,
    ].filter(Boolean);
    return {
      record: {
        id: `cbeta:${work.work}`,
        title: `${work.work} ${work.title}${work.byline ? ` — ${work.byline}` : ""}`,
        url,
        text: "",
        metadata: {
          kind: "work",
          source: this.manifest.id,
          citation: this.#citation(work, work.work, url),
          textStatus: "withheld",
          textStatusReason:
            "A work record lists its fascicles; fetch one (for example cbeta:" +
            `${work.work}/1) for the text.`,
          editions: juans.slice(0, MAX_LISTED_JUANS).map((j) => ({
            id: `cbeta:${work.work}/${j}`,
            language: "lzh",
            ...(work.byline ? { translator: work.byline } : {}),
            isRoot: true,
            segmented: true,
          })),
          ...(facts.length ? { summary: facts.join("\n") } : {}),
        },
      },
      rights: {},
    };
  }

  async #juanRecord(
    id: Extract<CbetaId, { kind: "juan" }>,
    nativeId: string,
  ): Promise<AdapterRecord> {
    const work = await this.#work(id.work, nativeId);
    const html = await this.#get(
      `${API}/juans?${new URLSearchParams({ work: id.work, juan: String(id.juan) })}`,
      JuanSchema,
    );
    const body = html?.results[0];
    if (!body) throw new NotFoundError(`cbeta:${nativeId}`);
    const heads = [
      ...new Set([...body.matchAll(/class="lb" id="([^"]+)"/g)].map((m) => m[1] ?? "")),
    ].filter(Boolean);
    const first = heads[0];
    if (!first) throw new NotFoundError(`cbeta:${nativeId}`);
    const page = heads.slice(0, PAGE_SIZE);
    const segments = await this.#lines(page[0] ?? first, page.at(-1) ?? first);
    const next = heads[PAGE_SIZE];
    const [file] = first.split("_");
    const lastHead = heads.at(-1) ?? first;
    const url = `${READER}/${id.work}_${String(id.juan).padStart(3, "0")}`;
    const whole = !next;
    const reference = `${citeLines(file ?? "", partOf(first), partOf(whole ? lastHead : (page.at(-1) ?? first)))}`;
    return this.#withText(work, {
      id: whole
        ? `cbeta:${id.work}/${id.juan}`
        : `cbeta:${page[0]}-${partOf(page.at(-1) ?? first)}`,
      kind: whole ? "edition" : "passage",
      title: `${work.title} 卷${id.juan}`,
      reference,
      url,
      segments,
      nextId: next ? `cbeta:${next}-${partOf(lastHead)}` : undefined,
    });
  }

  async #passageRecord(
    id: Extract<CbetaId, { kind: "passage" }>,
    nativeId: string,
  ): Promise<AdapterRecord> {
    const work = await this.#work(workOfFile(id.file), nativeId);
    const start = `${id.file}_${id.from}`;
    const params = new URLSearchParams(
      id.to === undefined
        ? { linehead: start, after: String(PAGE_SIZE) }
        : { linehead_start: start, linehead_end: `${id.file}_${id.to}` },
    );
    const data = await this.#get(`${API}/lines?${params}`, LinesSchema);
    const all = (data?.results ?? []).filter((r) => r.linehead.startsWith(`${id.file}_`));
    if (all.length === 0 || all[0]?.linehead !== start)
      throw new NotFoundError(`cbeta:${nativeId}`);
    const page = all
      .slice(0, PAGE_SIZE)
      .map(toSegment)
      .filter((seg) => seg.text !== "");
    const following = all[PAGE_SIZE]?.linehead;
    const last = page.at(-1)?.ref ?? id.from;
    const end = id.to ?? partOf(all.at(-1)?.linehead ?? start);
    return this.#withText(work, {
      id: `cbeta:${start}${last === id.from ? "" : `-${last}`}`,
      kind: "passage",
      title: work.title,
      reference: citeLines(id.file, id.from, last),
      url: lineUrl(start),
      segments: page,
      nextId: following ? `cbeta:${following}-${id.to === undefined ? "" : end}` : undefined,
    });
  }

  #withText(
    work: Work,
    page: {
      id: string;
      kind: "edition" | "passage";
      title: string;
      reference: string;
      url: string;
      segments: Segment[];
      nextId: string | undefined;
    },
  ): AdapterRecord {
    const license = OPEN_CANONS.has(work.canon) ? CC_BY_NC_SA : undefined;
    const citation: Citation = {
      ...this.#citation(work, page.reference, page.url),
      ...(license ? { license } : {}),
    };
    return {
      record: {
        id: page.id,
        title: `CBETA, ${page.reference}: ${page.title}${work.byline ? ` — ${work.byline}` : ""}`,
        url: page.url,
        text: renderSegments(page.segments),
        metadata: {
          kind: page.kind,
          source: this.manifest.id,
          citation,
          textStatus: "included",
          textStatusReason: "",
          segments: page.segments,
          ...(page.nextId ? { nextId: page.nextId } : {}),
          related: [{ id: `cbeta:${work.work}`, label: "The whole work and its fascicles" }],
        },
      },
      rights: {
        license,
        withheldBecause: license
          ? undefined
          : `This collection (${work.canon}) is not among those CBETA releases under Creative Commons; its copyright holder has not licensed reuse, so the text is not reproduced. Read it at the source URL.`,
      },
    };
  }

  #citation(work: Work, reference: string, url: string): Citation {
    return {
      reference: `CBETA, ${reference}`,
      workTitle: work.title,
      language: "lzh",
      ...(work.byline ? { translator: work.byline } : {}),
      edition: "CBETA",
      url,
      source: this.manifest.name,
    };
  }

  async #lines(from: string, to: string): Promise<Segment[]> {
    const params = new URLSearchParams({ linehead_start: from, linehead_end: to });
    const data = await this.#get(`${API}/lines?${params}`, LinesSchema);
    return (data?.results ?? []).map(toSegment).filter((seg) => seg.text !== "");
  }

  async #work(work: string, nativeId: string): Promise<Work> {
    const data = await this.#get(`${API}/works?${new URLSearchParams({ work })}`, WorksSchema);
    const found = data?.results.find((w) => w.work === work);
    if (!found) throw new NotFoundError(`cbeta:${nativeId}`);
    return found;
  }

  async #text(url: string): Promise<string | undefined> {
    return this.#http.getText(url);
  }

  async #get<T>(url: string, schema: ZodType<T>): Promise<T | undefined> {
    const json = await this.#http.getJson(url);
    if (json === undefined) return undefined;
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new UpstreamError(this.manifest.id, "response did not have the expected shape");
    }
    return parsed.data;
  }
}

/** "T08n0251_p0848c07" → "p0848c07". */
const partOf = (linehead: string) => linehead.slice(linehead.indexOf("_") + 1);

const toSegment = (line: { linehead: string; html: string }): Segment => ({
  ref: partOf(line.linehead),
  text: plain(line.html),
});

function lineUrl(linehead: string): string {
  return `https://cbetaonline.dila.edu.tw/zh/${linehead}`;
}
