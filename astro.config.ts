import { defineConfig } from "astro/config";

/**
 * The landing page at https://dharma-sources.gyatsodawa.com, one static page
 * per language. The build copies public/ (the Hairline figure, and the 84000
 * data when it has been built) into dist-site/, which wrangler serves as the
 * Worker's static assets.
 */
export default defineConfig({
  site: "https://dharma-sources.gyatsodawa.com",
  srcDir: "./site",
  publicDir: "./public",
  outDir: "./dist-site",
  i18n: {
    defaultLocale: "en",
    locales: ["en", "zh-hans", "zh-hant", "ja", "ko"],
    routing: { prefixDefaultLocale: false },
  },
});
