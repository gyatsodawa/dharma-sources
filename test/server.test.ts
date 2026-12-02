import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";
import { createServer } from "../src/server.ts";
import { fakeFetch } from "./helpers.ts";

async function connect() {
  const server = createServer({ fetch: fakeFetch() });
  const client = new Client({ name: "test", version: "0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

describe("MCP server", () => {
  it("exposes four read-only tools", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "fetch",
      "list_sources",
      "resolve_work",
      "search",
    ]);
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.outputSchema).toBeDefined();
    }
  });

  it("returns the passage as text and as structured content, with the citation in both", async () => {
    const client = await connect();
    const result = await client.callTool({
      name: "fetch",
      arguments: { id: "sc:mn10/en/sujato:1.1-1.3" },
    });
    expect(result.isError).toBeFalsy();
    const text = (result.content as { type: string; text: string }[])[0]?.text ?? "";
    expect(text).toContain("[1.1] So I have heard.");
    expect(text).toContain("translator: Bhikkhu Sujato");
    expect(text).toContain("licence: CC0");
    expect(result.structuredContent).toMatchObject({ id: "sc:mn10/en/sujato:1.1-1.3" });
  });

  it("answers a missing record with a tool error that names the cause", async () => {
    const client = await connect();
    const result = await client.callTool({ name: "fetch", arguments: { id: "sc:zz999" } });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain("No record");
  });
});
