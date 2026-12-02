import type { ExecutionContext } from "@cloudflare/workers-types";
import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "../server.ts";

/** Stateless Streamable HTTP endpoint at /mcp. No sessions, no storage, no auth: every tool is a public read. */
const handler = createMcpHandler(() => createServer());

export default {
  fetch(request: Request, env: unknown, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/") {
      return Promise.resolve(
        new Response("dharma-sources MCP server. Connect an MCP client to /mcp.\n", {
          headers: { "content-type": "text/plain; charset=utf-8" },
        }),
      );
    }
    return handler(request, env, ctx);
  },
};
