import { describe, expect, it } from "vitest";
import { parseBdrcId } from "../src/adapters/bdrc/adapter.ts";
import { InvalidIdError, NotFoundError } from "../src/core/errors.ts";
import { createRegistry } from "../src/server.ts";
import { fakeFetch } from "./helpers.ts";

const registry = (fetch = fakeFetch()) => createRegistry({ fetch });

describe("BDRC", () => {
  it("accepts BDRC ids with or without the bdr: prefix", () => {
    expect(parseBdrcId("P252")).toBe("P252");
    expect(parseBdrcId("bdr:MW22084")).toBe("MW22084");
    for (const bad of ["p252", "MN10", "P252/../x", "X123"]) {
      expect(() => parseBdrcId(bad)).toThrow(InvalidIdError);
    }
  });

  it("returns a person's catalogue record as metadata only, with links to related records", async () => {
    const record = await registry().fetch("bdrc:P252");
    expect(record.title).toBe("Person: 'ju mi pham 'jam dbyangs rnam rgyal rgya mtsho/");
    expect(record.url).toBe("https://library.bdrc.io/show/bdr:P252");
    expect(record.text).toBe("");
    expect(record.metadata.textStatus).toBe("withheld");
    expect(record.metadata.textStatusReason).toContain("metadata and links only");
    expect(record.metadata.summary).toContain("Dates: 1846–1912");
    expect(record.metadata.summary).toContain("wikidata.org/entity/Q613140");
    expect(record.metadata.related).toContainEqual({ id: "bdrc:P264", label: "Teacher" });
  });

  it("lists a work's creators and editions", async () => {
    const record = await registry().fetch("bdrc:WA0RK0529");
    expect(record.title).toMatch(/^Work: .*shes rab kyi pha rol tu phyin pa'i snying po/);
    expect(record.metadata.related).toContainEqual({ id: "bdrc:P4260", label: "Creator" });
    expect(record.metadata.related?.some((r) => r.label === "An edition of this work")).toBe(true);
  });

  it("resolves a bdr: citation and ignores ordinary references", async () => {
    const fetch = fakeFetch();
    const found = await registry(fetch).resolve("bdr:P252");
    expect(found.matches.map((m) => m.id)).toEqual(["bdrc:P252"]);
    fetch.calls.length = 0;
    await registry(fetch).resolve("the heart sutra");
    expect(fetch.calls.some((c) => c.includes("bdrc.io"))).toBe(false);
  });

  it("never searches BDRC", async () => {
    const fetch = fakeFetch();
    await registry(fetch).search("mipham", { language: "en", limit: 5 }, ["bdrc"]);
    expect(fetch.calls).toEqual([]);
  });

  it("reports an unknown id as not found", async () => {
    await expect(registry().fetch("bdrc:P999999")).rejects.toThrow(NotFoundError);
  });
});
