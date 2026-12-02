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
  "purl.bdrc.io/resource/P252.json": fixture("bdrc-P252.json"),
  "purl.bdrc.io/resource/WA0RK0529.json": fixture("bdrc-WA0RK0529.json"),
};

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
    const body = routes[key];
    const type = url.host === "www.lotsawahouse.org" ? "text/html" : "application/json";
    return body === undefined
      ? new Response('{"error": "Not Found"}', { status: 404 })
      : new Response(body, { status: 200, headers: { "content-type": type } });
  };
  return Object.assign(impl, { calls });
}

export const failingFetch: FetchLike = async () => new Response("down", { status: 503 });
