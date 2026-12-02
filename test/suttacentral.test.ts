import { describe, expect, it } from "vitest";
import { parseNativeId, referenceToUid } from "../src/adapters/suttacentral/ids.ts";
import { InvalidIdError, NotFoundError } from "../src/core/errors.ts";
import type { FetchLike } from "../src/core/http.ts";
import { createRegistry } from "../src/server.ts";
import { failingFetch, fakeFetch, ROUTES } from "./helpers.ts";

const registry = (fetch: FetchLike = fakeFetch()) => createRegistry({ fetch });

describe("ids", () => {
  it("parses the three kinds of id", () => {
    expect(parseNativeId("mn10")).toEqual({ kind: "work", uid: "mn10" });
    expect(parseNativeId("an1.296-305/en/sujato")).toMatchObject({
      kind: "edition",
      uid: "an1.296-305",
    });
    expect(parseNativeId("mn10/en/sujato:1.1-1.6")).toMatchObject({ from: "1.1", to: "1.6" });
    expect(parseNativeId("mn10/en/sujato:4.1-")).toMatchObject({ from: "4.1", openEnded: true });
    expect(parseNativeId("dhp1-20/en/sujato:dhp1:1-dhp2:4")).toMatchObject({
      uid: "dhp1-20",
      from: "dhp1:1",
      to: "dhp2:4",
    });
  });

  it("rejects malformed ids", () => {
    for (const bad of [
      "",
      "MN 10",
      "mn10/en",
      "mn10/en/sujato:x",
      "../etc/passwd",
      "mn10/en/sujato/x",
    ]) {
      expect(() => parseNativeId(bad)).toThrow(InvalidIdError);
    }
  });

  it("normalises citations and ignores free text", () => {
    expect(referenceToUid("MN 10")).toBe("mn10");
    expect(referenceToUid("sn 47.18")).toBe("sn47.18");
    expect(referenceToUid("the heart sutra")).toBeUndefined();
  });
});

describe("fetch", () => {
  it("returns a CC0 passage with segment references and a full citation", async () => {
    const record = await registry().fetch("sc:mn10/en/sujato:1.1-1.3");
    expect(record.id).toBe("sc:mn10/en/sujato:1.1-1.3");
    expect(record.metadata.kind).toBe("passage");
    expect(record.metadata.textStatus).toBe("included");
    expect(record.text.split("\n")[0]).toBe("[1.1] So I have heard.");
    expect(record.metadata.segments?.[0]).toMatchObject({ ref: "1.1", root: "Evaṁ me sutaṁ—" });
    expect(record.metadata.citation).toMatchObject({
      reference: "MN 10:1.1–1.3",
      translator: "Bhikkhu Sujato",
      license: { id: "CC0" },
      url: "https://suttacentral.net/mn10/en/sujato#1.1",
    });
  });

  it("withholds text when the source states no licence for the edition", async () => {
    const { "/publication_info/mn10/en/sujato": _removed, ...routes } = ROUTES;
    const record = await registry(fakeFetch(routes)).fetch("sc:mn10/en/sujato:1.1-1.3");
    expect(record.text).toBe("");
    expect(record.metadata.segments).toBeUndefined();
    expect(record.metadata.textStatus).toBe("withheld");
    expect(record.url).toContain("suttacentral.net/mn10/en/sujato");
  });

  it("links to a legacy translation without fetching or reproducing its text", async () => {
    const fetch = fakeFetch();
    const record = await registry(fetch).fetch("sc:mn10/en/horner");
    expect(record.text).toBe("");
    expect(record.metadata.textStatus).toBe("withheld");
    expect(record.metadata.citation.translator).toBe("I.B. Horner");
    expect(fetch.calls.some((u) => u.includes("bilarasuttas"))).toBe(false);
  });

  it("returns a work with its editions and cross-canon parallels", async () => {
    const record = await registry().fetch("sc:mn10");
    expect(record.metadata.kind).toBe("work");
    expect(record.metadata.editions?.map((e) => e.id)).toContain("sc:mn10/en/sujato");
    const parallels = record.metadata.parallels ?? [];
    expect(parallels.map((p) => p.id)).toEqual(expect.arrayContaining(["sc:dn22", "sc:ma98"]));
    expect(new Set(parallels.map((p) => p.id)).size).toBe(parallels.length);
  });

  it("says not found for a record that does not exist", async () => {
    await expect(registry().fetch("sc:zz999")).rejects.toThrow(NotFoundError);
    await expect(registry().fetch("sc:mn10/en/nobody")).rejects.toThrow(NotFoundError);
    await expect(registry().fetch("sc:mn10/en/sujato:99.9")).rejects.toThrow(NotFoundError);
  });

  it("reports an outage as an outage, never as not found", async () => {
    await expect(registry(failingFetch).fetch("sc:mn10")).rejects.toThrow(/could not be reached/);
  });

  it("rejects an id from an unknown source", async () => {
    await expect(registry().fetch("nope:1")).rejects.toThrow(InvalidIdError);
  });
});

describe("search", () => {
  it("keeps the snippet of a CC0 text and drops it for any other licence", async () => {
    const hits = JSON.parse(ROUTES["/search/instant"] ?? "{}");
    hits.hits.push({
      ...hits.hits[0],
      uid: "an5.96",
      author_uid: "thanissaro",
      author: "Thanissaro Bhikkhu",
      is_bilara_text: null,
      url: "/an5.96/en/thanissaro",
      highlight: { content: ["placeholder legacy snippet"] },
    });
    const fetch = fakeFetch({ ...ROUTES, "/search/instant": JSON.stringify(hits) });
    const { results, unavailable } = await registry(fetch).search("mindfulness of breathing", {
      language: "en",
      limit: 10,
    });
    expect(unavailable).toEqual([]);
    const [bilara, legacy] = results;
    expect(bilara?.id).toBe("sc:an1.296-305/en/sujato");
    expect(bilara?.snippet).toContain("Recollection");
    expect(bilara?.snippet).not.toContain("<");
    expect(legacy?.id).toBe("sc:an5.96/en/thanissaro");
    expect(legacy?.snippet).toBeUndefined();
    expect(legacy?.url).toBe("https://suttacentral.net/an5.96/en/thanissaro");
  });

  it("lists an unreachable source instead of returning an empty result silently", async () => {
    const outcome = await registry(failingFetch).search("anything", { language: "en", limit: 5 });
    expect(outcome.results).toEqual([]);
    expect(outcome.unavailable.map((u) => u.source)).toEqual(["sc"]);
  });
});

describe("resolve", () => {
  it("resolves a written citation to the work", async () => {
    const { matches } = await registry().resolve("MN 10");
    expect(matches.map((m) => m.id)).toEqual(["sc:mn10"]);
  });

  it("returns no match for a citation that names nothing", async () => {
    expect((await registry().resolve("ZZ 999")).matches).toEqual([]);
    expect((await registry().resolve("a made-up sutra")).matches).toEqual([]);
  });
});
