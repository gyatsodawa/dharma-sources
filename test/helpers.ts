import { readFileSync } from "node:fs";
import type { FetchLike } from "../src/core/http.ts";

const fixture = (name: string): string =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url)).toString("utf8");

/**
 * SuttaCentral path (after /api), or host + path for other archives → fixture body.
 * Anything else answers 404, so no test touches the network.
 */
export const ROUTES: Record<string, string> = {
  "/suttaplex/mn10": fixture("suttaplex-mn10.json"),
  "/suttaplex/zz999": fixture("suttaplex-unknown.json"),
  "/bilarasuttas/mn10/sujato": fixture("bilara-mn10-en-sujato.json"),
  "/publication_info/mn10/en/sujato": fixture("publication-mn10-en-sujato.json"),
  "/parallels/mn10": fixture("parallels-mn10.json"),
  "/search/instant": fixture("search-instant.json"),
  "www.lotsawahouse.org/words-of-the-buddha/heart-sutra": fixture("lh-heart-sutra.html"),
  "www.lotsawahouse.org/tibetan-masters/golok-serta-rinpoche/calling-guru-from-afar":
    fixture("lh-calling-guru.html"),
  "www.lotsawahouse.org/tibetan-masters/mipham/placeholder-prayer": fixture("lh-reproduced.html"),
  "/suttaplex/ma98": fixture("suttaplex-ma98.json"),
  ...cbeta({
    "works?work=T0251": "works-T0251.json",
    "works?work=Y0001": "works-Y0001.json",
    "lines?linehead_start=T08n0251_p0848c07&linehead_end=T08n0251_p0848c10":
      "lines-T0251-c07-c10.json",
    "lines?linehead_start=T08n0251_p0848a01&linehead_end=T08n0251_p0848c03":
      "lines-T0251-a01-c03.json",
    "lines?linehead_start=Y01n0001_p0001a01&linehead_end=Y01n0001_p0001a01": "lines-Y0001-a01.json",
    "juans?work=T0251&juan=1": "juans-T0251-1.json",
    "chinese_tools/sc2tc?q=%E8%89%B2%E5%8D%B3%E6%98%AF%E7%A9%BA": "sc2tc-sekisoku.txt",
    "search/all_in_one?q=%E8%89%B2%E5%8D%B3%E6%98%AF%E7%A9%BA&rows=3&around=12&fields=work%2Cjuan%2Ctitle%2Cbyline%2Ccanon%2Ckwics":
      "search-sekisoku.json",
  }),
  ...data84000(["toh21/index", "toh21/1", "toh21/c", "toh1-3/index", "toh1-3/p", "toh1-3/1"]),
  "purl.bdrc.io/resource/P252.json": fixture("bdrc-P252.json"),
  "purl.bdrc.io/resource/WA0RK0529.json": fixture("bdrc-WA0RK0529.json"),
};

/** CBETA routes include the query string, since one path serves many records. */
function cbeta(routes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(routes).map(([path, file]) => [
      `cbdata.dila.edu.tw/stable/${path}`,
      fixture(`cbeta/${file}`),
    ]),
  );
}

/** This server's own 84000 data, as the Worker publishes it. */
function data84000(files: string[]): Record<string, string> {
  return Object.fromEntries(
    files.map((f) => [
      `dharma-sources.gyatsodawa.com/data/84000/${f}.json`,
      fixture(`84000/${f.replace("/", "-")}.json`),
    ]),
  );
}

export function fakeFetch(
  routes: Record<string, string> = ROUTES,
): FetchLike & { calls: string[] } {
  const calls: string[] = [];
  const impl: FetchLike = async (input) => {
    calls.push(input);
    const url = new URL(input);
    const key =
      url.host === "suttacentral.net"
        ? url.pathname.replace(/^\/api/, "")
        : `${url.host}${url.pathname}`;
    const body = routes[`${key}${url.search}`] ?? routes[key];
    const type = body?.startsWith("{") || body?.startsWith("[") ? "application/json" : "text/html";
    return body === undefined
      ? new Response('{"error": "Not Found"}', { status: 404 })
      : new Response(body, { status: 200, headers: { "content-type": type } });
  };
  return Object.assign(impl, { calls });
}

export const failingFetch: FetchLike = async () => new Response("down", { status: 503 });
