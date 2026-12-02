import * as z from "zod/v4";
import type { AdapterHit, AdapterRecord, SourceAdapter } from "../../core/adapter.ts";
import { InvalidIdError, NotFoundError, UpstreamError } from "../../core/errors.ts";
import { type FetchLike, HttpClient } from "../../core/http.ts";
import type { Related, SourceManifest } from "../../core/model.ts";

const LIBRARY = "https://library.bdrc.io/show/bdr:";
const DATA = "https://purl.bdrc.io/resource/";
const BDO = "http://purl.bdrc.io/ontology/core/";
const BDR = "http://purl.bdrc.io/resource/";
const SKOS = "http://www.w3.org/2004/02/skos/core#";
const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
const OWL_SAME_AS = "http://www.w3.org/2002/07/owl#sameAs";

export const BDRC_MANIFEST: SourceManifest = {
  id: "bdrc",
  name: "Buddhist Digital Resource Center (BDRC)",
  homepage: "https://www.bdrc.io",
  description:
    "The largest catalogue of Tibetan Buddhist literature: works, their printed and manuscript editions, and the people who wrote them.",
  coverage:
    "Catalogue records for Tibetan (and some Sanskrit, Chinese, Mongolian and Pali) works, editions and persons, looked up by BDRC id such as P252 (a person), WA0RK0529 (a work), MW22084 or W22084 (an edition).",
  passageAccess: "metadata-only",
  textLicenseAllowlist: [],
  termsNote:
    "BDRC releases its catalogue metadata under CC0, which this server returns. Scans and e-texts state no licence for reuse, so they are linked, not reproduced. Search is not offered: BDRC asks automated clients not to use its search services.",
};

const EXPECTED = 'a BDRC id such as "bdrc:P252", "bdrc:WA0RK0529" or "bdrc:MW22084"';
const ID = /^(?:bdr:)?((?:P|WA|MW|W|IE)[0-9A-Z][0-9A-Z_]*)$/;

const TermSchema = z.object({ type: z.string(), value: z.string(), lang: z.string().optional() });
const GraphSchema = z.record(z.string(), z.record(z.string(), z.array(TermSchema)));
type Graph = z.infer<typeof GraphSchema>;
type Term = z.infer<typeof TermSchema>;

export function parseBdrcId(nativeId: string): string {
  const id = ID.exec(nativeId)?.[1];
  if (!id) throw new InvalidIdError(`bdrc:${nativeId}`, EXPECTED);
  return id;
}

const local = (uri: string) => uri.slice(uri.lastIndexOf("/") + 1).replace(/^.*#/, "");

/** Label preference: English, then Tibetan in Wylie, then Tibetan script, then anything. */
function bestLabel(terms: readonly Term[] | undefined): string | undefined {
  if (!terms?.length) return undefined;
  for (const lang of ["en", "bo-x-ewts", "bo", "sa-x-iast"]) {
    const found = terms.find((t) => t.lang === lang);
    if (found) return found.value;
  }
  return terms[0]?.value;
}

export interface BdrcOptions {
  fetch?: FetchLike;
  userAgent: string;
  minIntervalMs?: number;
}

export class BdrcAdapter implements SourceAdapter {
  readonly manifest = BDRC_MANIFEST;
  readonly #http: HttpClient;

  constructor(options: BdrcOptions) {
    this.#http = new HttpClient({
      source: this.manifest.id,
      userAgent: options.userAgent,
      ...(options.fetch ? { fetch: options.fetch } : {}),
      minIntervalMs: options.minIntervalMs ?? 1000,
      // purl.bdrc.io often takes 10–20 seconds for a record that is not in its cache.
      timeoutMs: 30_000,
    });
  }

  async search(): Promise<AdapterHit[]> {
    return [];
  }

  /** A citation written as a BDRC id ("bdr:P252", "W22084"). */
  async resolve(reference: string): Promise<AdapterRecord | undefined> {
    const trimmed = reference.trim().replace(/^https?:\/\/library\.bdrc\.io\/show\//, "");
    if (!ID.test(trimmed)) return undefined;
    try {
      return await this.fetch(trimmed);
    } catch (error) {
      if (error instanceof NotFoundError) return undefined;
      throw error;
    }
  }

  async fetch(nativeId: string): Promise<AdapterRecord> {
    const id = parseBdrcId(nativeId);
    const graph = await this.#graph(id);
    const node = graph?.[`${BDR}${id}`];
    if (!graph || !node) throw new NotFoundError(`bdrc:${nativeId}`);

    const types = (node[RDF_TYPE] ?? []).map((t) => local(t.value));
    const kind = types.includes("Person")
      ? "Person"
      : types.includes("Work")
        ? "Work"
        : types.includes("EtextInstance")
          ? "E-text"
          : types.includes("ImageInstance")
            ? "Scanned edition"
            : types.includes("Instance")
              ? "Edition"
              : (types[0] ?? "Record");

    let label = bestLabel(node[`${SKOS}prefLabel`]);
    // A scanned edition has no title of its own; it reproduces an edition that does.
    const reproduces = node[`${BDO}instanceReproductionOf`]?.[0]?.value;
    if (!label && reproduces) {
      const parent = await this.#graph(local(reproduces));
      label = bestLabel(parent?.[reproduces]?.[`${SKOS}prefLabel`]);
    }
    const title = `${kind}: ${label ?? id}`;
    const url = `${LIBRARY}${id}`;

    const facts: string[] = [];
    const labels = (node[`${SKOS}prefLabel`] ?? []).map(
      (t) => `${t.value}${t.lang ? ` (${t.lang})` : ""}`,
    );
    if (labels.length) facts.push(`Names: ${labels.join("; ")}`);
    const years = lifeYears(graph, node);
    if (years) facts.push(`Dates: ${years}`);
    const volumes = node[`${BDO}numberOfVolumes`]?.[0]?.value;
    if (volumes) facts.push(`Volumes: ${volumes}`);
    const sameAs = (node[OWL_SAME_AS] ?? []).map((t) => t.value);
    if (sameAs.length) facts.push(`Same as: ${sameAs.join(", ")}`);

    const related: Related[] = [];
    const link = (predicate: string, labelText: string, max = 10) => {
      for (const term of (node[`${BDO}${predicate}`] ?? []).slice(0, max)) {
        if (term.value.startsWith(BDR))
          related.push({ id: `bdrc:${local(term.value)}`, label: labelText });
      }
    };
    for (const creator of node[`${BDO}creator`] ?? []) {
      const agent = graph[creator.value]?.[`${BDO}agent`]?.[0]?.value;
      if (agent && !related.some((r) => r.id === `bdrc:${local(agent)}`)) {
        related.push({ id: `bdrc:${local(agent)}`, label: "Creator" });
      }
    }
    link("instanceOf", "The work this edition contains");
    link("instanceReproductionOf", "The edition this reproduces");
    link("workHasInstance", "An edition of this work");
    link("instanceHasReproduction", "A scan or e-text of this edition");
    link("workHasParallelsIn", "Parallel work");
    link("personTeacherOf", "Student");
    link("personStudentOf", "Teacher");

    return {
      record: {
        id: `bdrc:${id}`,
        title,
        url,
        text: "",
        metadata: {
          kind: kind === "Work" || kind === "Person" ? "work" : "edition",
          source: this.manifest.id,
          citation: {
            reference: `BDRC ${id}`,
            workTitle: label ?? id,
            url,
            source: this.manifest.name,
          },
          textStatus: "withheld",
          textStatusReason: "",
          ...(facts.length ? { summary: facts.join("\n") } : {}),
          ...(related.length ? { related } : {}),
        },
      },
      rights: {},
    };
  }

  async #graph(id: string): Promise<Graph | undefined> {
    const json = await this.#http.getJson(`${DATA}${encodeURIComponent(id)}.json`);
    if (json === undefined) return undefined;
    const parsed = GraphSchema.safeParse(json);
    if (!parsed.success)
      throw new UpstreamError(this.manifest.id, "response did not have the expected shape");
    return parsed.data;
  }
}

function lifeYears(graph: Graph, node: Graph[string]): string | undefined {
  let born: string | undefined;
  let died: string | undefined;
  for (const event of node[`${BDO}personEvent`] ?? []) {
    const props = graph[event.value];
    const type = local(props?.[RDF_TYPE]?.[0]?.value ?? "");
    const year = props?.[`${BDO}onYear`]?.[0]?.value;
    if (type === "PersonBirth" && year) born = year;
    if (type === "PersonDeath" && year) died = year;
  }
  if (!born && !died) return undefined;
  return `${born ?? "?"}–${died ?? "?"}`;
}
