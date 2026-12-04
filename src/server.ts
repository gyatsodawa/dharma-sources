import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { EightyFourThousandAdapter } from "./adapters/84000/adapter.ts";
import { BdrcAdapter } from "./adapters/bdrc/adapter.ts";
import { CbetaAdapter } from "./adapters/cbeta/adapter.ts";
import { LotsawaHouseAdapter } from "./adapters/lotsawahouse/adapter.ts";
import { SuttaCentralAdapter } from "./adapters/suttacentral/adapter.ts";
import type { SourceAdapter } from "./core/adapter.ts";
import type { FetchLike } from "./core/http.ts";
import {
  SearchHitSchema,
  SearchOptionsSchema,
  SourceManifestSchema,
  type SourceRecord,
  SourceRecordSchema,
} from "./core/model.ts";
import { SourceRegistry } from "./core/registry.ts";
import { VERSION } from "./version.ts";

export const SERVER_NAME = "dharma-sources";
export const USER_AGENT = `${SERVER_NAME}/${VERSION} (+https://github.com/gyatsodawa/dharma-sources)`;

const INSTRUCTIONS = [
  "Use these tools whenever you quote, cite or attribute a Buddhist text.",
  "Quote passage text exactly as returned and give its reference, translator and URL.",
  "Never present a paraphrase, a summary or your own translation as a quotation.",
  'When a record says its text is "withheld", link to its URL instead of reproducing the text from memory.',
  'A source listed under "unavailable" could not be reached; that is not evidence that a passage does not exist.',
].join(" ");

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

const UnavailableSchema = z.array(z.object({ source: z.string(), reason: z.string() }));

export interface CreateServerOptions {
  /** Replace the default adapters, for tests or a self-hosted subset. */
  adapters?: readonly SourceAdapter[];
  fetch?: FetchLike;
  /** Where the 84000 adapter reads its published JSON; defaults to this server's public copy. */
  data84000Url?: string;
}

export function createRegistry(options: CreateServerOptions = {}): SourceRegistry {
  const shared = { userAgent: USER_AGENT, ...(options.fetch ? { fetch: options.fetch } : {}) };
  return new SourceRegistry(
    options.adapters ?? [
      new SuttaCentralAdapter(shared),
      new CbetaAdapter(shared),
      new EightyFourThousandAdapter({
        ...shared,
        ...(options.data84000Url ? { dataUrl: options.data84000Url } : {}),
      }),
      new LotsawaHouseAdapter(shared),
      new BdrcAdapter(shared),
    ],
  );
}

/** Builds the server. Every entry point (stdio, Worker, tests) calls this same factory. */
export function createServer(options: CreateServerOptions = {}): McpServer {
  const registry = createRegistry(options);
  const server = new McpServer(
    { name: SERVER_NAME, version: VERSION, title: "Dharma Sources" },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "search",
    {
      title: "Search Buddhist sources",
      description:
        "Search authoritative Buddhist text archives for works and passages. Returns ids to pass to `fetch`. A snippet is included only where the licence allows verbatim reuse.",
      inputSchema: z.object({
        query: z.string().min(1).describe("Words or a phrase to look for"),
        language: SearchOptionsSchema.shape.language.describe(
          "Language code of the translations to search, for example en, de, pli",
        ),
        limit: SearchOptionsSchema.shape.limit,
        sources: z
          .array(z.string())
          .optional()
          .describe("Restrict to these source ids (see `list_sources`); omit for all"),
      }),
      outputSchema: z.object({ results: z.array(SearchHitSchema), unavailable: UnavailableSchema }),
      annotations: READ_ONLY,
    },
    async ({ query, language, limit, sources }) => {
      const outcome = await registry.search(query, { language, limit }, sources);
      return reply(outcome, renderSearch(outcome.results, outcome.unavailable));
    },
  );

  server.registerTool(
    "fetch",
    {
      title: "Fetch a source record",
      description:
        'Fetch one record by id: a work ("sc:mn10"), an edition ("sc:mn10/en/sujato", "lh:words-of-the-buddha/heart-sutra") or a passage ("sc:mn10/en/sujato:1.1-1.6", "lh:words-of-the-buddha/heart-sutra:3-5", "cbeta:T08n0251_p0848c07-p0848c10", "84000:toh21:1.3-1.7"), or a catalogue record ("bdrc:P252"). Returns the text with segment or paragraph references when the licence allows, and always the citation and canonical URL. Long texts are paged; follow `metadata.nextId`. `metadata.related` lists records to fetch next, such as the author\'s BDRC entry.',
      inputSchema: z.object({
        id: z.string().min(1).describe("Record id from `search` or `resolve_work`"),
      }),
      outputSchema: SourceRecordSchema,
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const record = await registry.fetch(id);
      return reply(record, renderRecord(record));
    },
  );

  server.registerTool(
    "resolve_work",
    {
      title: "Resolve a citation to a work",
      description:
        'Turn a citation as people write it ("MN 10", "SN 47.18", "Dhp 1"), a Taishō number ("T 251"), a Tohoku number ("Toh 21"), a BDRC id ("bdr:P252") or a Lotsawa House or 84000 URL into the record it names, with its editions and its parallels in other canons. Use this to check that a cited text exists before quoting it.',
      inputSchema: z.object({
        reference: z.string().min(1).describe('Citation or catalogue number, for example "MN 10"'),
      }),
      outputSchema: z.object({
        matches: z.array(SourceRecordSchema),
        unavailable: UnavailableSchema,
      }),
      annotations: READ_ONLY,
    },
    async ({ reference }) => {
      const outcome = await registry.resolve(reference);
      const text =
        outcome.matches.length > 0
          ? outcome.matches.map(renderRecord).join("\n\n---\n\n")
          : `No source has a work matching "${reference}".${renderUnavailable(outcome.unavailable)}`;
      return reply(outcome, text);
    },
  );

  server.registerTool(
    "list_sources",
    {
      title: "List sources and their terms",
      description:
        "List the archives this server reads, what each covers, and whether passage text or only metadata and links may be returned.",
      inputSchema: z.object({}),
      outputSchema: z.object({ sources: z.array(SourceManifestSchema) }),
      annotations: { ...READ_ONLY, openWorldHint: false },
    },
    async () => {
      const sources = registry.manifests();
      const text = sources
        .map(
          (s) =>
            `${s.id} — ${s.name} (${s.homepage})\n${s.coverage}\nAccess: ${s.passageAccess}. ${s.termsNote}`,
        )
        .join("\n\n");
      return reply({ sources }, text);
    },
  );

  return server;
}

function reply(structured: object, text: string) {
  const structuredContent: Record<string, unknown> = { ...structured };
  return { content: [{ type: "text" as const, text }], structuredContent };
}

function renderUnavailable(unavailable: z.infer<typeof UnavailableSchema>): string {
  if (unavailable.length === 0) return "";
  return `\n\nUnavailable sources (not evidence of absence): ${unavailable.map((u) => u.source).join(", ")}`;
}

function renderSearch(
  results: z.infer<typeof SearchHitSchema>[],
  unavailable: z.infer<typeof UnavailableSchema>,
): string {
  if (results.length === 0) return `No results.${renderUnavailable(unavailable)}`;
  const lines = results.map((r) => {
    const by = r.translator ? ` — ${r.translator}` : "";
    const snippet = r.snippet ? `\n  “${r.snippet}”` : "";
    return `- ${r.title}${by}\n  id: ${r.id}\n  ${r.url}${snippet}`;
  });
  return lines.join("\n") + renderUnavailable(unavailable);
}

/** Text form of a record for clients that ignore structured content: the citation always travels with the text. */
export function renderRecord(record: SourceRecord): string {
  const { citation, textStatus, textStatusReason, editions, parallels, related, summary, nextId } =
    record.metadata;
  const lines = [record.title, `id: ${record.id}`, `url: ${record.url}`];
  if (citation.translator) lines.push(`translator: ${citation.translator}`);
  if (citation.edition) lines.push(`edition: ${citation.edition}`);
  if (citation.license) lines.push(`licence: ${citation.license.id}`);
  if (summary) lines.push("", summary);
  if (record.text) lines.push("", record.text);
  else if (textStatus === "withheld") lines.push("", `Text withheld: ${textStatusReason}`);
  if (nextId) lines.push("", `Continues at id: ${nextId}`);
  if (editions?.length) {
    lines.push("", "Editions:");
    for (const e of editions) {
      const by = e.translator ? `, ${e.translator}` : "";
      lines.push(`- ${e.id} (${e.language}${by}${e.segmented ? ", segmented" : ""})`);
    }
  }
  if (parallels?.length) {
    lines.push("", "Parallels:");
    for (const p of parallels)
      lines.push(`- ${p.reference} [${p.relation}] ${p.title ?? ""} id: ${p.id}`.trim());
  }
  if (related?.length) {
    lines.push("", "Related:");
    for (const r of related) lines.push(`- ${r.label}: ${r.id}`);
  }
  return lines.join("\n");
}
