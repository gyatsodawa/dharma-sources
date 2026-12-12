import sitemap from "@astrojs/sitemap";
import type { AstroUserConfig } from "astro";
import { defineConfig, fontProviders } from "astro/config";

const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
// latin-ext carries the diacritics of Pāli and Sanskrit (ā, ṃ, ś …)
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
const file = (subset: string, style: string) =>
  `./node_modules/@fontsource-variable/newsreader/files/newsreader-${subset}-opsz-${style}.woff2`;

/**
 * The landing page at https://dharma-sources.gyatsodawa.com, one static page
 * per language. The build copies public/ (landing artwork and the 84000
 * data when it has been built) into dist-site/, which wrangler serves as the
 * Worker's static assets.
 */
// spelled out so the declaration build can name it
const config: AstroUserConfig<never, never, ReturnType<typeof fontProviders.local>[]> =
  defineConfig({
    site: "https://dharma-sources.gyatsodawa.com",
    srcDir: "./site",
    publicDir: "./public",
    outDir: "./dist-site",
    i18n: {
      defaultLocale: "en",
      locales: ["en", "zh-hans", "zh-hant", "ja", "ko"],
      routing: { prefixDefaultLocale: false },
    },
    // sitemap-index.xml, with each page's other languages as hreflang links
    integrations: [
      sitemap({
        i18n: {
          defaultLocale: "en",
          locales: { en: "en", "zh-hans": "zh-Hans", "zh-hant": "zh-Hant", ja: "ja", ko: "ko" },
        },
      }),
    ],
    // Newsreader, served from the site with a fallback whose metrics are adjusted
    // to match it, so nothing moves when the font arrives; the Latin faces are
    // preloaded (see Home.astro).
    fonts: [
      {
        provider: fontProviders.local(),
        display: "optional",
        name: "Newsreader",
        cssVariable: "--font-newsreader",
        fallbacks: ["Georgia", "serif"],
        options: {
          variants: (["normal", "italic"] as const).flatMap((style) => [
            { src: [file("latin", style)], weight: "200 800", style, unicodeRange: [LATIN] },
            {
              src: [file("latin-ext", style)],
              weight: "200 800",
              style,
              unicodeRange: [LATIN_EXT],
            },
          ]) as never,
        },
      },
      {
        // Google Fonts CSS2 text subset of the displayed zh-Hant passages
        // and translator credits. Licence in public/noto-serif-tc-OFL.txt.
        provider: fontProviders.local(),
        display: "optional",
        name: "Noto Serif TC Quotes",
        cssVariable: "--font-quotes",
        fallbacks: [
          "Songti TC",
          "Noto Serif TC",
          "Source Han Serif TC",
          "PMingLiU",
          "Songti SC",
          "serif",
        ],
        options: {
          variants: [
            { src: ["./site/fonts/noto-serif-tc-quotes.woff2"], weight: 400, style: "normal" },
          ],
        },
      },
    ],
  });

export default config;
