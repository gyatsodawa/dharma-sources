import en, { type Messages } from "./en.ts";
import ja from "./ja.ts";
import ko from "./ko.ts";
import zhHans from "./zh-hans.ts";
import zhHant from "./zh-hant.ts";

/** Every language the page is in, keyed by its path segment ("en" lives at "/"). */
export const locales = {
  en,
  "zh-hans": zhHans,
  "zh-hant": zhHant,
  ja,
  ko,
} satisfies Record<string, Messages>;

export type Locale = keyof typeof locales;

/** The page's address in a language. */
export const pathFor = (locale: Locale): string => (locale === "en" ? "/" : `/${locale}/`);
