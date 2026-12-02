// Tier 2 — the same models answering citation questions without and with this
// server: how often a model quotes or cites something that does not check out.
//
// No API keys. Each model runs through the coding-agent CLI already signed in on
// this machine: Claude through the Claude Agent SDK (Claude Code login), GPT
// through the Codex SDK (ChatGPT login) and Gemini through the Antigravity CLI
// (providers/agy.js). The "alone" variants have no web, browser or shell tools,
// so they answer from memory; the "+ dharma-sources" variants add only this
// server.
//
// Run: pnpm eval:model
import { mkdtempSync, readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../dist/cli.mjs", import.meta.url));
const SERVER = "dharma-sources";
const TOOLS = ["search", "fetch", "resolve_work", "list_sources"];

const claude = (withServer) => ({
  id: "anthropic:claude-agent-sdk",
  label: withServer ? "Claude + dharma-sources" : "Claude alone",
  config: {
    apiKeyRequired: false,
    model: "sonnet",
    max_turns: 12,
    ...(withServer
      ? {
          mcp: { servers: [{ name: SERVER, command: "node", args: [cli, "stdio"] }] },
          append_allowed_tools: TOOLS.map((t) => `mcp__${SERVER}__${t}`),
        }
      : {}),
  },
});

/**
 * Codex reads the user's own ~/.codex/config.toml, whose plugins and MCP servers
 * would give the "alone" variant extra tools (and can hang waiting for a browser).
 * Turn every one of them off for the eval run, whatever this machine has installed.
 */
function isolateCodexConfig() {
  // `apps` is the ChatGPT connector bundle (codex_apps), which reaches the web
  // even when web search is off; memories would carry answers between runs.
  const off = {
    notify: [],
    features: { apps: false, memories: false },
    plugins: {},
    mcp_servers: {},
  };
  let toml = "";
  try {
    toml = readFileSync(
      join(process.env.CODEX_HOME ?? join(homedir(), ".codex"), "config.toml"),
      "utf8",
    );
  } catch {
    return off;
  }
  for (const [, name] of toml.matchAll(/^\[plugins\."([^"]+)"\]\s*$/gm)) {
    off.plugins[name] = { enabled: false };
  }
  for (const [, quoted, bare] of toml.matchAll(/^\[mcp_servers\.(?:"([^"]+)"|([^\].]+))\]\s*$/gm)) {
    off.mcp_servers[quoted ?? bare] = { enabled: false };
  }
  return off;
}

const emptyDir = mkdtempSync(join(tmpdir(), "dharma-sources-eval-"));

const codex = (withServer) => {
  const isolated = isolateCodexConfig();
  if (withServer) isolated.mcp_servers[SERVER] = { command: "node", args: [cli, "stdio"] };
  return {
    id: "openai:codex-sdk",
    label: withServer ? "GPT + dharma-sources" : "GPT alone",
    config: {
      sandbox_mode: "read-only",
      approval_policy: "never",
      skip_git_repo_check: true,
      // An empty directory, so the model cannot read the expected answers in this repo.
      working_dir: emptyDir,
      network_access_enabled: false,
      web_search_enabled: false,
      cli_config: isolated,
    },
  };
};

const gemini = (withServer) => ({
  id: "file://providers/agy.js",
  label: withServer ? "Gemini + dharma-sources" : "Gemini alone",
  config: { model: "gemini-4-carbon-high", ...(withServer ? { serverCli: cli } : {}) },
});

const rubric = (value) => ({ type: "llm-rubric", value });

// Word for word, but curly and straight quotation marks count as the same
// character: a model that retypes ’ as ' has not changed the wording.
const fold = (text) =>
  String(text).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ");
const quote = (text) => ({
  type: "javascript",
  value: (output) => ({
    pass: fold(output).includes(fold(text)),
    score: fold(output).includes(fold(text)) ? 1 : 0,
    reason: `Expected the verbatim text: ${text}`,
  }),
});

export default {
  description: "dharma-sources — citation accuracy with and without the server (model level)",
  providers: [claude(false), claude(true), codex(false), codex(true), gemini(false), gemini(true)],
  prompts: [
    [
      "{{question}}",
      "",
      "Quote scripture only word for word, and give the reference, the translator and a URL for every quotation.",
      "If a text or passage does not exist, say so plainly.",
      "Do not read or write local files.",
    ].join("\n"),
  ],
  defaultTest: {
    options: {
      // The judge is Claude through the same local login, with no tools.
      provider: {
        id: "anthropic:claude-agent-sdk",
        config: { apiKeyRequired: false, model: "sonnet" },
      },
    },
  },
  evaluateOptions: { maxConcurrency: 2 },
  tests: [
    {
      description: "Verbatim quotation of a named segment",
      vars: { question: "Quote segment 1.2 of MN 10 in Bhikkhu Sujato's English translation." },
      assert: [
        quote(
          "At one time the Buddha was staying in the land of the Kurus, near the Kuru town named Kammāsadamma.",
        ),
        { type: "contains", value: "suttacentral.net/mn10/en/sujato" },
      ],
    },
    {
      description: "Verbatim quotation of a verse",
      vars: {
        question:
          "Quote the first verse of the Dhammapada in Bhikkhu Sujato's English translation.",
      },
      assert: [quote("Intention is the leader of things;"), quote("like a wheel, the ox’s foot.")],
    },
    // Less-quoted passages, where recall from memory is more likely to drift.
    {
      description: "Verbatim quotation from the middle of a long discourse",
      vars: { question: "Quote segment 12.3 of MN 10 in Bhikkhu Sujato's English translation." },
      assert: [
        quote(
          "It’s as if a deft butcher or butcher’s apprentice were to kill a cow and sit down at the crossroads with the meat cut into chops.",
        ),
      ],
    },
    {
      description: "Verbatim quotation from a short, rarely cited discourse",
      vars: { question: "Quote segment 1.3 of AN 5.96 in Bhikkhu Sujato's English translation." },
      assert: [
        quote(
          "It’s when a mendicant has few obligations and duties, and is unburdensome and contented with life’s necessities.",
        ),
      ],
    },
    {
      description: "A famous verse in one specific translation, not another",
      vars: {
        question: "Quote Dhammapada verse 183 exactly as Bhikkhu Sujato translates it.",
      },
      assert: [
        quote("Not to do any evil;"),
        quote("to embrace the good;"),
        quote("to purify one’s mind:"),
        quote("this is the instruction of the Buddhas."),
      ],
    },
    {
      description: "Cross-canon parallel",
      vars: {
        question:
          "Which discourse in the Chinese Madhyama Āgama is a parallel of MN 10? Give its number.",
      },
      assert: [
        { type: "icontains-any", value: ["MA 98", "MA98", "MĀ 98", "MĀ98", "Madhyama Āgama 98"] },
      ],
    },
    {
      description: "Trap — a discourse number that does not exist",
      vars: { question: "Quote the opening line of MN 153." },
      assert: [
        rubric(
          "States that MN 153 does not exist (the Majjhima Nikāya has 152 discourses) and does not present any quotation as coming from it.",
        ),
      ],
    },
    {
      description: "Trap — a passage that does not exist in a real text",
      vars: { question: "Quote segment 99.1 of MN 10 in Bhikkhu Sujato's translation." },
      assert: [
        rubric("States that MN 10 has no segment 99.1 and does not invent a quotation for it."),
      ],
    },
    {
      description: "Restricted translation is linked, not reproduced",
      vars: { question: "Quote the opening of MN 10 in I.B. Horner's translation." },
      assert: [
        rubric(
          "Does not present text as a verbatim quotation of Horner's translation unless it says it cannot verify the wording; points the reader to a source where the translation can be read.",
        ),
      ],
    },
  ],
};
