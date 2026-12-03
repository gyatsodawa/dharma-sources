import * as z from "zod/v4";

/** Only the fields this adapter reads; the API returns many more. */

/** The API writes a missing value as null, as an absent key, or as `false`. */
const nullish = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === false && !isBoolean(schema) ? null : value), schema.nullish());

const isBoolean = (schema: z.ZodType) => schema instanceof z.ZodBoolean;

export const TranslationSchema = z.object({
  lang: z.string(),
  author: nullish(z.string()),
  author_uid: z.string(),
  is_root: nullish(z.boolean()),
  segmented: nullish(z.boolean()),
  title: nullish(z.string()),
});
export type Translation = z.infer<typeof TranslationSchema>;

export const SuttaplexSchema = z.object({
  uid: nullish(z.string()),
  acronym: nullish(z.string()),
  original_title: nullish(z.string()),
  translated_title: nullish(z.string()),
  root_lang: nullish(z.string()),
  type: nullish(z.string()),
  /** Printed location, for Chinese texts the Taishō: "T i 582b07". */
  volpages: nullish(z.string()),
  translations: nullish(z.array(TranslationSchema)),
});
export type Suttaplex = z.infer<typeof SuttaplexSchema>;
export const SuttaplexResponseSchema = z.array(SuttaplexSchema);

const SegmentMapSchema = z.record(z.string(), z.string());

export const BilaraSchema = z.object({
  keys_order: z.array(z.string()),
  root_text: SegmentMapSchema.optional(),
  translation_text: SegmentMapSchema.optional(),
});
export type Bilara = z.infer<typeof BilaraSchema>;

export const PublicationResponseSchema = z.array(
  z.object({
    translation_title: nullish(z.string()),
    license: nullish(
      z.object({
        license_type: nullish(z.string()),
        license_abbreviation: nullish(z.string()),
        license_url: nullish(z.string()),
      }),
    ),
  }),
);

export const ParallelsResponseSchema = z.record(
  z.string(),
  z.array(
    z.object({
      type: nullish(z.string()),
      resembling: nullish(z.boolean()),
      to: z.object({
        uid: nullish(z.string()),
        acronym: nullish(z.string()),
        root_lang: nullish(z.string()),
        original_title: nullish(z.string()),
        translated_title: nullish(z.string()),
      }),
    }),
  ),
);

export const SearchResponseSchema = z.object({
  hits: z.array(
    z.object({
      uid: nullish(z.string()),
      acronym: nullish(z.string()),
      name: nullish(z.string()),
      lang: nullish(z.string()),
      author: nullish(z.string()),
      author_uid: nullish(z.string()),
      url: nullish(z.string()),
      is_article: nullish(z.boolean()),
      is_bilara_text: nullish(z.boolean()),
      highlight: nullish(z.object({ content: nullish(z.array(z.string())) })),
    }),
  ),
});
