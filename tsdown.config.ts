import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { index: "src/index.ts", cli: "src/entry/cli.ts" },
  format: "esm",
  platform: "node",
  dts: true,
  clean: true,
});
