import { describe, expect, it } from "vitest";
import { citeLines, parseCbetaId, referenceToWork } from "../src/adapters/cbeta/ids.ts";
import { taishoLinehead } from "../src/adapters/suttacentral/ids.ts";
import { InvalidIdError, NotFoundError } from "../src/core/errors.ts";
import { createRegistry } from "../src/server.ts";
import { fakeFetch } from "./helpers.ts";

const registry = (fetch = fakeFetch()) => createRegistry({ fetch });

describe("CBETA ids and citations", () => {
  it("parses works, fascicles, lines and ranges", () => {
    expect(parseCbetaId("T0251")).toEqual({ kind: "work", work: "T0251" });
    expect(parseCbetaId("T0220/37")).toEqual({ kind: "juan", work: "T0220", juan: 37 });
    expect(parseCbetaId("T08n0251_p0848c07")).toEqual({
      kind: "passage",
      file: "T08n0251",
      from: "p0848c07",
      to: "p0848c07",
    });
    expect(parseCbetaId("T08n0251_p0848c07-p0849a02")).toMatchObject({ to: "p0849a02" });
    expect(parseCbetaId("T08n0251_p0848c07-T08n0251_p0848c09")).toMatchObject({ to: "p0848c09" });
    expect(parseCbetaId("T08n0251_p0848c07-")).toMatchObject({ to: undefined });
  });

  it("rejects malformed ids and backwards ranges", () => {
    for (const bad of ["t0251", "T0251/0", "T0251/1/2", "T08n0251_p0848c07-p0848a01", "../x"]) {
      expect(() => parseCbetaId(bad)).toThrow(InvalidIdError);
    }
  });

  it("writes CBETA's citation form", () => {
    expect(citeLines("T08n0251", "p0848c07")).toBe("T08, no. 251, p. 848c7");
    expect(citeLines("T08n0251", "p0848c07", "p0848c10")).toBe("T08, no. 251, p. 848c7-10");
    expect(citeLines("T01n0026", "p0582b07", "p0583a08")).toBe("T01, no. 26, p. 582b7-583a8");
  });

  it("reads Taishō citations and leaves Pali ones alone", () => {
    expect(referenceToWork("T 251")).toBe("T0251");
    expect(referenceToWork("Taishō no. 26")).toBe("T0026");
    expect(referenceToWork("大正藏 251")).toBe("T0251");
    expect(referenceToWork("X 1001")).toBe("X1001");
    for (const other of ["MN 10", "SN 1", "D 1", "the heart sutra"]) {
      expect(referenceToWork(other)).toBeUndefined();
    }
  });

  it("finds where a SuttaCentral Chinese text starts in the Taishō", () => {
    expect(taishoLinehead("ma98", "T i 582b07")).toBe("T01n0026_p0582b07");
    expect(taishoLinehead("ea12.1", "T ii 568a01")).toBe("T02n0125_p0568a01");
    expect(taishoLinehead("t32", "T i 814b08")).toBe("T01n0032_p0814b08");
    expect(taishoLinehead("mn10", "PTS i 55")).toBeUndefined();
  });
});

describe("CBETA records", () => {
  it("returns Taishō lines with the CBETA citation and licence", async () => {
    const record = await registry().fetch("cbeta:T08n0251_p0848c07-p0848c10");
    expect(record.metadata.kind).toBe("passage");
    expect(record.metadata.textStatus).toBe("included");
    expect(record.metadata.segments?.map((s) => s.ref)).toEqual([
      "p0848c07",
      "p0848c08",
      "p0848c09",
      "p0848c10",
    ]);
    expect(record.text).toContain("[p0848c08] 異色，色即是空，空即是色");
    expect(record.metadata.citation).toMatchObject({
      reference: "CBETA, T08, no. 251, p. 848c7-10",
      workTitle: "般若波羅蜜多心經",
      translator: "唐 玄奘譯",
      license: { id: "CC-BY-NC-SA-4.0" },
    });
  });

  it("lists a work's fascicles", async () => {
    const record = await registry().fetch("cbeta:T0251");
    expect(record.metadata.kind).toBe("work");
    expect(record.metadata.editions?.map((e) => e.id)).toEqual(["cbeta:T0251/1"]);
    expect(record.metadata.summary).toContain("般若部類");
  });

  it("pages a fascicle and points to the next page", async () => {
    const record = await registry().fetch("cbeta:T0251/1");
    expect(record.metadata.segments?.length).toBeGreaterThan(10);
    expect(record.metadata.segments?.length).toBeLessThanOrEqual(60);
    expect(record.metadata.nextId).toMatch(/^cbeta:T08n0251_p0848c04-p0848c\d\d$/);
  });

  it("withholds the modern collected works CBETA does not license", async () => {
    const record = await registry().fetch("cbeta:Y01n0001_p0001a01");
    expect(record.text).toBe("");
    expect(record.metadata.textStatus).toBe("withheld");
    expect(record.metadata.textStatusReason).toContain("(Y)");
    expect(record.metadata.citation.license).toBeUndefined();
  });

  it("searches in traditional characters for a simplified query, with line-level ids", async () => {
    const outcome = await registry().search("色即是空", { language: "en", limit: 3 }, ["cbeta"]);
    expect(outcome.unavailable).toEqual([]);
    expect(outcome.results[0]).toMatchObject({
      id: expect.stringMatching(/^cbeta:T\d\dn\d{4}_p\d{4}[abc]\d\d$/),
      kind: "passage",
      language: "lzh",
    });
    expect(outcome.results[0]?.snippet).toContain("色即是空");
  });

  it("stays out of English searches", async () => {
    const fetch = fakeFetch();
    await registry(fetch).search("mindfulness", { language: "en", limit: 3 }, ["cbeta"]);
    expect(fetch.calls).toEqual([]);
  });

  it("resolves a Taishō number and reports a missing one as absent", async () => {
    expect((await registry().resolve("T 251")).matches.map((m) => m.id)).toContain("cbeta:T0251");
    expect((await registry().resolve("T 9999")).matches).toEqual([]);
    await expect(registry().fetch("cbeta:T0251/2")).rejects.toThrow(NotFoundError);
  });

  it("links a SuttaCentral Chinese discourse to its Taishō lines", async () => {
    const record = await registry().fetch("sc:ma98");
    expect(record.metadata.related).toEqual([
      { id: "cbeta:T01n0026_p0582b07-", label: "The Chinese text in CBETA, from T i 582b07" },
    ]);
  });
});
