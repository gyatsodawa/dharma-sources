import type { ExecutionContext, Fetcher, RateLimit } from "@cloudflare/workers-types";
import { createMcpHandler } from "agents/mcp/server";
import { DEFAULT_DATA_URL } from "../adapters/84000/adapter.ts";
import type { FetchLike } from "../core/http.ts";
import { createServer } from "../server.ts";

interface Env {
  /** Per-client request limit, configured in wrangler.jsonc. */
  LIMITER: RateLimit;
  /** public/: the 84000 data built by scripts/build-84000.ts. */
  ASSETS: Fetcher;
}

/** Set on the first request; static assets are the same for every request. */
let assets: Fetcher | undefined;

/**
 * Archive responses are cached at the edge, so a popular passage reaches the
 * archive once a day rather than once per question. Not-found answers are kept
 * for an hour; failures are not kept.
 */
const cachedFetch: FetchLike = (input, init) => {
  // This server's own data is read from its assets, not over the network.
  if (assets && input.startsWith(`${DEFAULT_DATA_URL}/`)) {
    return assets.fetch(input) as unknown as Promise<Response>;
  }
  return fetch(input, {
    ...init,
    cf: {
      cacheEverything: true,
      cacheTtlByStatus: { "200-299": 86_400, "404": 3_600, "500-599": 0 },
    },
  } as RequestInit);
};

/** Stateless Streamable HTTP endpoint at /mcp. No sessions, no storage, no auth: every tool is a public read. */
const handler = createMcpHandler(() => createServer({ fetch: cachedFetch }));

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    assets ??= env.ASSETS;
    const { pathname } = new URL(request.url);
    if (pathname === "/") {
      return new Response(
        "dharma-sources: an MCP server for citing Buddhist texts verifiably.\nConnect an MCP client to /mcp. Source: https://github.com/gyatsodawa/dharma-sources\n",
        { headers: { "content-type": "text/plain; charset=utf-8" } },
      );
    }
    const client = request.headers.get("cf-connecting-ip") ?? "unknown";
    const { success } = await env.LIMITER.limit({ key: client });
    if (!success) {
      return Response.json(
        {
          jsonrpc: "2.0",
          error: {
            code: -32000,
            message: "Too many requests. Please wait a minute and try again.",
          },
          id: null,
        },
        { status: 429, headers: { "retry-after": "60" } },
      );
    }
    return handler(request, env, ctx);
  },
};
