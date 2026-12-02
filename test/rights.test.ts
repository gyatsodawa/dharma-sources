import { describe, expect, it } from "vitest";
import type { SourceManifest, SourceRecord } from "../src/core/model.ts";
import { decideRights, enforceRights } from "../src/core/rights.ts";

const manifest: SourceManifest = {
  id: "x",
  name: "Example",
  homepage: "https://example.org",
  description: "",
  coverage: "",
  passageAccess: "full-text",
  textLicenseAllowlist: ["CC0"],
  termsNote: "",
};

const record: SourceRecord = {
  id: "x:1",
  title: "T",
  url: "https://example.org/1",
  text: "[1.1] words",
  metadata: {
    kind: "passage",
    source: "x",
    citation: { reference: "X 1", workTitle: "T", url: "https://example.org/1", source: "Example" },
    textStatus: "included",
    textStatusReason: "",
    segments: [{ ref: "1.1", text: "words" }],
    nextId: "x:1:1.2-",
  },
};

describe("decideRights", () => {
  it("releases text only for an allowlisted licence", () => {
    expect(decideRights(manifest, { license: { id: "CC0" } }).textAllowed).toBe(true);
    expect(decideRights(manifest, { license: { id: "CC BY-NC-ND 4.0" } }).textAllowed).toBe(false);
  });

  it("withholds when the licence is unknown", () => {
    expect(decideRights(manifest, {}).textAllowed).toBe(false);
  });

  it("withholds everything from a metadata-only source, whatever the licence", () => {
    const metadataOnly = { ...manifest, passageAccess: "metadata-only" as const };
    expect(decideRights(metadataOnly, { license: { id: "CC0" } }).textAllowed).toBe(false);
  });
});

describe("enforceRights", () => {
  it("strips text, segments and paging when text is withheld", () => {
    const out = enforceRights(record, { textAllowed: false, reason: "no" });
    expect(out.text).toBe("");
    expect(out.metadata.segments).toBeUndefined();
    expect(out.metadata.nextId).toBeUndefined();
    expect(out.metadata.textStatus).toBe("withheld");
    expect(out.metadata.citation.url).toBe("https://example.org/1");
  });

  it("keeps text when allowed", () => {
    const out = enforceRights(record, { textAllowed: true, reason: "ok" });
    expect(out.text).toBe("[1.1] words");
    expect(out.metadata.textStatus).toBe("included");
  });
});
