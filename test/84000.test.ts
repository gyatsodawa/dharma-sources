import { describe, expect, it } from "vitest";
import { PAGE_SIZE, parse84000Id } from "../src/adapters/84000/adapter.ts";
import { InvalidIdError, NotFoundError } from "../src/core/errors.ts";
import { createRegistry } from "../src/server.ts";
import { fakeFetch } from "./helpers.ts";

const registry = () => createRegistry({ fetch: fakeFetch() });

describe("84000 ids", () => {
  it("parses texts, chapters, passages and ranges", () => {
    expect(parse84000Id("toh21")).toEqual({ key: "toh21" });
    expect(parse84000Id("toh1-3:2")).toEqual({ key: "toh1-3", chapter: "2" });
    expect(parse84000Id("toh21:1.3")).toMatchObject({
      from: { label: "1", n: 3 },
      to: { label: "1", n: 3 },
    });
    expect(parse84000Id("toh21:1.3-7")).toMatchObject({ to: { label: "1", n: 7 } });
    expect(parse84000Id("toh21:1.19-c.1")).toMatchObject({ to: { label: "c", n: 1 } });
    expect(parse84000Id("toh1-3:p.2-")).toMatchObject({ from: { label: "p", n: 2 }, open: true });
  });

  it("rejects anything else", () => {
    for (const bad of [
      "heart-sutra",
      "toh21:",
      "toh21:1.0",
      "toh21:1.5-1.2",
      "toh21:x.1",
      "../etc",
    ]) {
      expect(() => parse84000Id(bad), bad).toThrow(InvalidIdError);
    }
  });
});

describe("84000 translations", () => {
  it("returns passages as 84000 numbers them, with the full citation", async () => {
    const record = await registry().fetch("84000:toh21:1.3-1.5");
    expect(record.id).toBe("84000:toh21:1.3-1.5");
    expect(record.metadata.kind).toBe("passage");
    expect(record.metadata.textStatus).toBe("included");
    expect(record.metadata.segments?.map((s) => s.ref)).toEqual(["1.3", "1.4", "1.5"]);
    expect(record.text).toMatch(/^\[1\.3\] At the same time, the bodhisattva great being/);
    expect(record.metadata.citation).toMatchObject({
      reference: "Toh 21, 1.3–1.5",
      workTitle: "The Heart of the Perfection of Wisdom, the Blessed Mother",
      originalTitle: "Bhagavatīprajñāpāramitāhṛdaya",
      translator: "the Dharmachakra Translation Committee",
      edition: "84000 v 1.0.14 2024",
      license: { id: "CC-BY-NC-ND-3.0" },
      url: "https://84000.co/translation/toh21",
    });
  });

  it("keeps the Degé folio markers and leaves out the notes", async () => {
    const record = await registry().fetch("84000:toh21:1.1");
    expect(record.text).toContain("[F.144.b] Homage to the Perfection of Wisdom");
    expect(record.text).not.toContain("Stok");
  });

  it("runs a range across chapters, into the colophon", async () => {
    const record = await registry().fetch("84000:toh21:1.19-c.1");
    expect(record.metadata.segments?.map((s) => s.ref)).toEqual(["1.19", "c.1"]);
    expect(record.metadata.citation.reference).toBe("Toh 21, 1.19–c.1");
  });

  it("returns a whole text with its chapters, and a chapter by its label", async () => {
    const whole = await registry().fetch("84000:toh21");
    expect(whole.metadata.kind).toBe("edition");
    expect(whole.metadata.segments).toHaveLength(20);
    expect(whole.metadata.citation.reference).toBe("Toh 21");
    expect(whole.metadata.summary).toContain("c. Colophon — c.1 to c.1");
    const prologue = await registry().fetch("84000:toh1-3:p");
    expect(prologue.metadata.segments?.map((s) => s.ref)).toEqual(["p.1", "p.2"]);
  });

  it("pages a long chapter and gives the id that continues it", async () => {
    const record = await registry().fetch("84000:toh1-3:1");
    expect(record.metadata.segments).toHaveLength(PAGE_SIZE);
    expect(record.metadata.nextId).toBe(`84000:toh1-3:1.${PAGE_SIZE + 1}-`);
    // A sub-heading opens the passage it heads.
    expect(record.metadata.segments?.[2]?.text.startsWith("Consent to Lift Restrictions\n")).toBe(
      true,
    );
  });

  it("reports passages past the end and unknown texts as not found", async () => {
    await expect(registry().fetch("84000:toh21:1.99")).rejects.toThrow(NotFoundError);
    await expect(registry().fetch("84000:toh999999")).rejects.toThrow(NotFoundError);
  });

  it("describes a text 84000 has not yet translated, without fetching anything", async () => {
    const fetch = fakeFetch();
    const record = await createRegistry({ fetch }).fetch("84000:toh1-5");
    expect(record.metadata.kind).toBe("work");
    expect(record.metadata.textStatus).toBe("withheld");
    expect(record.metadata.textStatusReason).toContain("not yet published");
    expect(record.title).toBe("Chapter 5: On Leather (Toh 1-5)");
    expect(fetch.calls).toEqual([]);
  });

  it("searches titles in English, Sanskrit and Wylie, translated texts first", async () => {
    const fetch = fakeFetch();
    const reg = createRegistry({ fetch });
    const heart = await reg.search("heart sutra", { language: "en", limit: 3 }, ["84000"]);
    expect(heart.results[0]).toMatchObject({ id: "84000:toh21", kind: "edition", language: "en" });
    const sanskrit = await reg.search("gandavyuha", { language: "en", limit: 3 }, ["84000"]);
    expect(sanskrit.results[0]?.id).toBe("84000:toh44-45");
    const wylie = await reg.search("sdong pos brgyan pa", { language: "bo", limit: 3 }, ["84000"]);
    expect(wylie.results[0]?.id).toBe("84000:toh44-45");
    expect(fetch.calls).toEqual([]);
  });

  it("resolves Tohoku numbers, second numbers of the same text, collections and URLs", async () => {
    const reg = registry();
    const ids = async (ref: string) => (await reg.resolve(ref)).matches.map((m) => m.id);
    expect(await ids("Toh 21")).toContain("84000:toh21");
    expect(await ids("Toh 531")).toContain("84000:toh21");
    expect(await ids("https://84000.co/translation/toh21")).toContain("84000:toh21");
    expect(await ids("https://read.84000.co/translation/toh21.html")).toContain("84000:toh21");
    const collection = (await reg.resolve("Toh 1")).matches.find((m) => m.id === "84000:toh1");
    expect(collection?.metadata.related?.some((r) => r.id === "84000:toh1-3")).toBe(true);
  });
});
