import { readFileSync } from "node:fs";
import type { FetchLike } from "../src/core/http.ts";

const fixture = (name: string): string =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url)).toString("utf8");

/** Path prefix (after /api) → fixture body. Anything else answers 404, so no test touches the network. */
export const ROUTES: Record<string, string> = {
  "/suttaplex/mn10": fixture("suttaplex-mn10.json"),
  "/suttaplex/zz999": fixture("suttaplex-unknown.json"),
  "/bilarasuttas/mn10/sujato": fixture("bilara-mn10-en-sujato.json"),
  "/publication_info/mn10/en/sujato": fixture("publication-mn10-en-sujato.json"),
  "/parallels/mn10": fixture("parallels-mn10.json"),
  "/search/instant": fixture("search-instant.json"),
};

export function fakeFetch(
  routes: Record<string, string> = ROUTES,
): FetchLike & { calls: string[] } {
  const calls: string[] = [];
  const impl: FetchLike = async (input) => {
    calls.push(input);
    const path = new URL(input).pathname.replace(/^\/api/, "");
    const body = routes[path];
    return body === undefined
      ? new Response('{"error": "Not Found"}', { status: 404 })
      : new Response(body, { status: 200, headers: { "content-type": "application/json" } });
  };
  return Object.assign(impl, { calls });
}

export const failingFetch: FetchLike = async () => new Response("down", { status: 503 });
