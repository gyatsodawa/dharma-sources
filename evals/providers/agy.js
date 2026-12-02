// Promptfoo provider for the Antigravity CLI (`agy`), so Gemini models can be
// evaluated through the login already on this machine, with no API key.
//
// Each call runs in a throwaway workspace. agy only loads MCP servers globally
// or from plugins, so the server is attached through a workspace plugin and the
// user's global agy configuration is never touched. A PreToolUse hook denies
// web, browser and shell tools in both variants: "alone" answers from memory,
// "+ dharma-sources" from memory plus this server.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const SERVER = "dharma-sources";
const TOOLS = ["search", "fetch", "resolve_work", "list_sources"];
// Everything except MCP calls: web, browser, shell and local files.
const BLOCKED =
  "search_web|read_url_content|view_content_chunk|run_command|send_command_input|.*browser.*|view_file.*|list_dir|grep_search|find_by_name|codebase_search|write_to_file|replace_file_content|multi_replace_file_content";

export default class AgyProvider {
  constructor(options = {}) {
    this.config = options.config ?? {};
    this.label = options.label;
    this.providerId = options.id ?? "agy";
  }

  id() {
    return this.providerId;
  }

  async callApi(prompt) {
    const { model = "gemini-4-carbon-high", serverCli, timeoutSeconds = 300 } = this.config;
    const workspace = await mkdtemp(join(tmpdir(), "dharma-sources-agy-"));
    try {
      const agents = join(workspace, ".agents");
      await mkdir(agents, { recursive: true });
      await writeFile(
        join(agents, "hooks.json"),
        JSON.stringify({
          "eval-no-web": {
            PreToolUse: [
              {
                matcher: BLOCKED,
                hooks: [
                  {
                    command: `echo '{"decision":"deny","reason":"Web, browser and shell tools are disabled in this evaluation."}'`,
                  },
                ],
              },
            ],
          },
        }),
      );
      const allow = [];
      if (serverCli) {
        const plugin = join(agents, "plugins", SERVER);
        await mkdir(plugin, { recursive: true });
        await writeFile(join(plugin, "plugin.json"), JSON.stringify({ name: SERVER }));
        await writeFile(
          join(plugin, "mcp_config.json"),
          JSON.stringify({
            mcpServers: { [SERVER]: { command: "node", args: [serverCli, "stdio"] } },
          }),
        );
        // A plugin's server is named <plugin>_<server>.
        for (const tool of TOOLS) allow.push(`mcp(${SERVER}_${SERVER}/${tool})`);
      }
      const { stdout } = await run(
        "agy",
        [
          "-p",
          prompt,
          "--model",
          model,
          "--output-format",
          "stream-json",
          "--print-timeout",
          `${timeoutSeconds}s`,
          "--settings",
          JSON.stringify({ permissions: { allow } }),
        ],
        { cwd: workspace, maxBuffer: 32 * 1024 * 1024, timeout: (timeoutSeconds + 30) * 1000 },
      );
      return parseStream(stdout);
    } catch (error) {
      const partial = error?.stdout ? parseStream(error.stdout) : undefined;
      if (partial?.output) return partial;
      return { error: `agy failed: ${error instanceof Error ? error.message : String(error)}` };
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  }
}

function parseStream(stdout) {
  const toolCalls = [];
  let output = "";
  let usage;
  for (const line of stdout.split("\n")) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    const step = event.step_update;
    if (step?.step_type === "tool" && (step.state === "DONE" || step.state === "ERROR")) {
      const info = step.tool_info ?? {};
      const mcp = step.tool_name === "call_mcp_tool" ? info.parameters : undefined;
      toolCalls.push({
        name: mcp ? `mcp__${SERVER}__${mcp.ToolName}` : step.tool_name,
        input: mcp ? mcp.Arguments : info.parameters,
        is_error: step.state === "ERROR",
      });
    }
    if (event.event === "result") {
      output = event.result?.response ?? "";
      usage = event.result?.usage;
    }
  }
  return {
    output,
    metadata: { toolCalls },
    ...(usage
      ? {
          tokenUsage: {
            prompt: usage.input_tokens,
            completion: usage.output_tokens,
            total: usage.total_tokens,
          },
        }
      : {}),
  };
}
