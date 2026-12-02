import * as z from "zod/v4";

/** A licence as stated by the source, never inferred. */
export const LicenseSchema = z.object({
  id: z.string().describe("Short identifier as the source states it, for example CC0"),
  name: z.string().optional(),
  url: z.string().optional(),
});
export type License = z.infer<typeof LicenseSchema>;

/**
 * What a source lets this server hand out.
 * - full-text: passages may be returned when the edition's own licence is on the allowlist
 * - metadata-only: titles, identifiers and links only, never passage text
 */
export const PassageAccessSchema = z.enum(["full-text", "metadata-only"]);

export const SourceManifestSchema = z.object({
  id: z.string().describe("Prefix used in record ids, for example sc"),
  name: z.string(),
  homepage: z.string(),
  description: z.string(),
  coverage: z.string().describe("Which canons and languages this source covers"),
  passageAccess: PassageAccessSchema,
  textLicenseAllowlist: z
    .array(z.string())
    .describe("Licence ids under which passage text may be returned"),
  termsNote: z.string().describe("How this server is allowed to use the source"),
});
export type SourceManifest = z.infer<typeof SourceManifestSchema>;

export const RecordKindSchema = z.enum(["work", "edition", "passage"]);
export type RecordKind = z.infer<typeof RecordKindSchema>;

/** One row of a search result. `id`, `title` and `url` follow the common search/fetch connector shape. */
export const SearchHitSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  kind: RecordKindSchema,
  source: z.string(),
  language: z.string().optional(),
  translator: z.string().optional(),
  snippet: z.string().optional().describe("Verbatim excerpt, present only when the licence allows"),
});
export type SearchHit = z.infer<typeof SearchHitSchema>;

export const CitationSchema = z.object({
  reference: z.string().describe("Human-readable reference, for example MN 10:1.1–1.3"),
  workTitle: z.string(),
  originalTitle: z.string().optional(),
  language: z.string().optional(),
  translator: z.string().optional(),
  edition: z.string().optional(),
  license: LicenseSchema.optional(),
  url: z.string().describe("Canonical reader URL at the source"),
  source: z.string(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const SegmentSchema = z.object({
  ref: z.string().describe("Segment reference inside the work, for example 1.1"),
  text: z.string(),
  root: z.string().optional().describe("Original-language text of the same segment"),
});
export type Segment = z.infer<typeof SegmentSchema>;

export const EditionRefSchema = z.object({
  id: z.string(),
  language: z.string(),
  translator: z.string().optional(),
  isRoot: z.boolean(),
  segmented: z.boolean().describe("True when passages can be cited segment by segment"),
});

export const ParallelSchema = z.object({
  id: z.string(),
  reference: z.string(),
  title: z.string().optional(),
  language: z.string().optional(),
  relation: z.enum(["full", "partial", "resembling"]),
});
export type Parallel = z.infer<typeof ParallelSchema>;

/** A record in this or another source about the same thing, for example the author's catalogue entry. */
export const RelatedSchema = z.object({
  id: z.string().describe("Record id to pass to `fetch`"),
  label: z.string(),
});
export type Related = z.infer<typeof RelatedSchema>;

export const TextStatusSchema = z.enum(["included", "withheld"]);

/** The full record behind an id. `text` is empty when the rights decision withholds it. */
export const SourceRecordSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  text: z.string(),
  metadata: z.object({
    kind: RecordKindSchema,
    source: z.string(),
    citation: CitationSchema,
    textStatus: TextStatusSchema,
    textStatusReason: z.string(),
    segments: z.array(SegmentSchema).optional(),
    nextId: z.string().optional().describe("Fetch this id for the following segments"),
    editions: z.array(EditionRefSchema).optional(),
    parallels: z.array(ParallelSchema).optional(),
    related: z.array(RelatedSchema).optional(),
    summary: z.string().optional(),
  }),
});
export type SourceRecord = z.infer<typeof SourceRecordSchema>;

export const SearchOptionsSchema = z.object({
  limit: z.number().int().min(1).max(25).default(10),
  language: z.string().default("en"),
});
export type SearchOptions = z.infer<typeof SearchOptionsSchema>;
