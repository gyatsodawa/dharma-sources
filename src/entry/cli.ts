#!/usr/bin/env node
import { parseArgs } from "node:util";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createRegistry, createServer, renderRecord } from "../server.ts";
import { VERSION } from "../version.ts";

const USAGE = `dharma-sources ${VERSION}

Usage:
  dharma-sources stdio                 Run the MCP server over stdio
  dharma-sources search <query>        Search the sources
  dharma-sources fetch <id>            Fetch one record, e.g. sc:mn10/en/sujato:1.1-1.6
  dharma-sources resolve <reference>   Resolve a citation, e.g. "MN 10"
  dharma-sources sources               List sources and their terms

Options:
  --language <code>   Language for search (default en)
  --limit <n>         Maximum search results (default 10)
  --json              Print JSON instead of text
`;

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      language: { type: "string", default: "en" },
      limit: { type: "string", default: "10" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const [command, ...rest] = positionals;
  const argument = rest.join(" ");
  const print = (value: unknown, text: string) =>
    console.log(values.json ? JSON.stringify(value, null, 2) : text);

  if (values.help || !command) {
    console.log(USAGE);
    return values.help ? 0 : 1;
  }
  if (command === "stdio") {
    serveStdio(() => createServer());
    return -1;
  }

  const registry = createRegistry();
  switch (command) {
    case "search": {
      const outcome = await registry.search(argument, {
        language: values.language,
        limit: Number(values.limit),
      });
      print(outcome, outcome.results.map((r) => `${r.id}\t${r.title}\t${r.url}`).join("\n"));
      return 0;
    }
    case "fetch": {
      const record = await registry.fetch(argument);
      print(record, renderRecord(record));
      return 0;
    }
    case "resolve": {
      const outcome = await registry.resolve(argument);
      print(outcome, outcome.matches.map(renderRecord).join("\n\n") || "No match.");
      return 0;
    }
    case "sources": {
      const sources = registry.manifests();
      print(sources, sources.map((s) => `${s.id}\t${s.name}\t${s.passageAccess}`).join("\n"));
      return 0;
    }
    default:
      console.error(USAGE);
      return 1;
  }
}

main().then(
  (code) => {
    // -1 means the stdio server owns the process and exits when the client disconnects.
    if (code >= 0) process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
