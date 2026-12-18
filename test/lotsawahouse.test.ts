import { describe, expect, it } from "vitest";
import { parseLotsawaId } from "../src/adapters/lotsawahouse/adapter.ts";
import { InvalidIdError, NotFoundError } from "../src/core/errors.ts";
import { createRegistry, renderRecord } from "../src/server.ts";
import { fakeFetch } from "./helpers.ts";

const registry = () => createRegistry({ fetch: fakeFetch() });

describe("Lotsawa House ids", () => {
  it("parses texts, paragraphs and open ranges", () => {
    expect(parseLotsawaId("words-of-the-buddha/heart-sutra")).toEqual({
      path: "words-of-the-buddha/heart-sutra",
      from: undefined,
      to: undefined,
    });
    expect(parseLotsawaId("zh/tibetan-masters/mipham/great-cloud-blessings:3-5")).toMatchObject({
      from: 3,
      to: 5,
    });
    expect(parseLotsawaId("words-of-the-buddha/heart-sutra:4")).toMatchObject({ from: 4, to: 4 });
    expect(parseLotsawaId("words-of-the-buddha/heart-sutra:4-")).toMatchObject({
      from: 4,
      to: undefined,
    });
  });

  it("rejects anything outside the text sections", () => {
    for (const bad of [
      "about/terms",
      "search?q=x",
      "../etc/passwd",
      "words-of-the-buddha/x:0",
      "words-of-the-buddha/x:5-2",
    ]) {
      expect(() => parseLotsawaId(bad)).toThrow(InvalidIdError);
    }
  });
});

describe("Lotsawa House texts", () => {
  it("returns a CC BY-NC translation with numbered paragraphs and its credit", async () => {
    const record = await registry().fetch("lh:words-of-the-buddha/heart-sutra");
    expect(record.metadata.kind).toBe("edition");
    expect(record.metadata.textStatus).toBe("included");
    expect(record.metadata.citation).toMatchObject({
      workTitle: "Heart Sūtra",
      translator: "Adam Pearcey",
      license: { id: "CC-BY-NC-4.0" },
      url: "https://www.lotsawahouse.org/words-of-the-buddha/heart-sutra",
      source: "Lotsawa House",
    });
    expect(record.metadata.citation.edition).toContain("1.3");
    expect(record.text).toContain("Thus have I heard.");
    // The credit and bibliography are not part of the text.
    expect(record.text).not.toContain("Translated by");
    expect(record.text).not.toContain("Lopez");
    expect(record.metadata.related).toContainEqual({
      id: "bdrc:W1PD96682",
      label: "BDRC record of the Tibetan edition",
    });
  });

  it("pairs each translated line with the Tibetan it renders and leaves out phonetics", async () => {
    const record = await registry().fetch(
      "lh:tibetan-masters/golok-serta-rinpoche/calling-guru-from-afar",
    );
    const withRoot = record.metadata.segments?.filter((s) => s.root) ?? [];
    expect(withRoot.length).toBeGreaterThan(10);
    expect(withRoot[0]?.root).toMatch(/[ༀ-࿿]/);
    expect(record.metadata.citation.translator).toBe("Laura Swan");
    expect(record.metadata.editions).toContainEqual({
      id: "lh:bo/tibetan-masters/golok-serta-rinpoche/calling-guru-from-afar",
      language: "bo",
      isRoot: true,
      segmented: true,
    });
  });

  it("returns a paragraph range with its own reference", async () => {
    const whole = await registry().fetch("lh:words-of-the-buddha/heart-sutra");
    const second = whole.metadata.segments?.[1];
    const record = await registry().fetch("lh:words-of-the-buddha/heart-sutra:2-3");
    expect(record.id).toBe("lh:words-of-the-buddha/heart-sutra:2-3");
    expect(record.metadata.kind).toBe("passage");
    expect(record.metadata.segments).toHaveLength(2);
    expect(record.text.startsWith(`[2] ${second?.text}`)).toBe(true);
    expect(record.metadata.citation.reference).toBe("Heart Sūtra, ¶2–3");
  });

  it("returns a text reproduced with permission, with its credit line as printed", async () => {
    const record = await registry().fetch("lh:tibetan-masters/mipham/placeholder-prayer");
    expect(record.metadata.textStatus).toBe("included");
    expect(record.text).toBe("[1] Placeholder line one,\n[2] Placeholder line two.");
    expect(record.metadata.segments).toHaveLength(2);
    expect(record.metadata.citation.license).toMatchObject({ id: "CC-BY-NC-4.0" });
    expect(record.metadata.citation.translator).toBe("Another Publisher");
    expect(record.metadata.summary).toBe(
      "Credit: © Another Publisher, 2009. Reproduced with permission.",
    );
    expect(renderRecord(record)).toContain(
      "Credit: © Another Publisher, 2009. Reproduced with permission.",
    );
  });

  it("reports a missing text and a paragraph past the end as not found", async () => {
    await expect(registry().fetch("lh:words-of-the-buddha/no-such-text")).rejects.toThrow(
      NotFoundError,
    );
    await expect(registry().fetch("lh:words-of-the-buddha/heart-sutra:999")).rejects.toThrow(
      NotFoundError,
    );
  });

  it("searches the bundled catalogue by title and author, without touching the network", async () => {
    const fetch = fakeFetch();
    const outcome = await createRegistry({ fetch }).search(
      "heart sutra",
      { language: "en", limit: 5 },
      ["lh"],
    );
    expect(outcome.results[0]).toMatchObject({
      id: "lh:words-of-the-buddha/heart-sutra",
      source: "lh",
      language: "en",
    });
    expect(outcome.results[0]?.snippet).toBeUndefined();
    const byAuthor = await createRegistry({ fetch }).search(
      "khyentse chokyi lodro",
      { language: "en", limit: 25 },
      ["lh"],
    );
    expect(byAuthor.results.length).toBe(25);
    const chinese = await createRegistry({ fetch }).search("祈请文", { language: "zh", limit: 5 }, [
      "lh",
    ]);
    expect(chinese.results.length).toBeGreaterThan(0);
    expect(fetch.calls).toEqual([]);
  });

  it("resolves a Lotsawa House URL", async () => {
    const { matches } = await registry().resolve(
      "https://www.lotsawahouse.org/words-of-the-buddha/heart-sutra",
    );
    expect(matches.map((m) => m.id)).toEqual(["lh:words-of-the-buddha/heart-sutra"]);
  });
});
