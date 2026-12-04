<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-zh-dark.png">
  <img alt="四依，竖排四列：依法不依人，依義不依語，依智不依識，依了義經不依不了義經。下方是 CBETA 出处：T 374, p. 401b28–29，北涼 曇無讖譯。" src="docs/images/hero-zh-light.png">
</picture>

[English](README.md) · **简体中文**

# Dharma Sources

**以法为师。** 一个免费、开源的 [MCP](https://modelcontextprotocol.io) 服务器，让 AI 助手按权威文献库发布的原样引用佛典，每段引文都附上出处、译者、许可和可以核对的链接。

[![CI](https://github.com/gyatsodawa/dharma-sources/actions/workflows/ci.yml/badge.svg)](https://github.com/gyatsodawa/dharma-sources/actions/workflows/ci.yml)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![Glama](https://glama.ai/mcp/servers/gyatsodawa/dharma-sources/badges/score.svg)](https://glama.ai/mcp/servers/gyatsodawa/dharma-sources)

```text
https://dharma-sources.gyatsodawa.com/mcp
```

无需账号，也无需密钥。网站：[dharma-sources.gyatsodawa.com/zh-hans](https://dharma-sources.gyatsodawa.com/zh-hans/)，有简体中文、繁體中文、English、日本語和 한국어五种语言。

## 为什么需要

AI 记不清原文时，常会凭印象拼出一句像模像样的话，说得和真的一样笃定，这就是所谓的“幻觉”。佛法讲究的恰恰相反：言必有据，字字可查，因为一字之差，意思就可能变了。

**人传人的“佛说”。** 问 AI 佛经里怎么讲缘分，它可能会告诉你：

> 佛说：前世五百次的回眸，才换得今生的一次擦肩而过。

这句话网上流传极广，可是哪部经里都没有。接入 Dharma Sources 后，AI 会先去 CBETA 汉文大藏经里查“五百次回眸”，结果是 0 条，于是如实告诉你找不到出处，而不是把它当成佛说。

**转述当原话。** “自灯明，法灯明”常被加上引号当作佛陀的遗言，却没有出处可查。原典里的经文是：

> 阿難！當自熾燃，熾燃於法，勿他熾燃；當自歸依，歸依於法，勿他歸依。
>
> ——《长阿含经》，T 1, p. 15b6–7 · 後秦 佛陀耶舍共竺佛念譯 · CC BY-NC-SA 4.0 ·
> [CBETA](https://cbetaonline.dila.edu.tw/zh/T01n0001_p0015b06)

## 做什么，不做什么

它只做三件事：找到经典，按文献库发布的原样取回段落，附上出处、译者、许可和原始链接。

它不翻译、不摘要、不解释，也不代表任何老师或传承。这里提供的是经文，不是老师：修行上的问题，请向具格的老师请教。

## 接入

**最简单的方法。** 把下面这句话发给你的 AI，它会自己完成接入，或者告诉你只需要做哪一步：

```text
请阅读 https://dharma-sources.gyatsodawa.com/llms.txt，帮我接入 Dharma Sources。
```

**手动接入。**

| 客户端                     | 方法                                                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Claude Code                | `claude mcp add --transport http dharma-sources https://dharma-sources.gyatsodawa.com/mcp`                                  |
| Claude（网页、桌面、手机） | Settings → Connectors → Add custom connector，粘贴上面的地址                                                                |
| Cursor                     | 在 `~/.cursor/mcp.json` 的 `"mcpServers"` 下加入 `"dharma-sources": { "url": "https://dharma-sources.gyatsodawa.com/mcp" }` |
| VS Code                    | `code --add-mcp '{"name":"dharma-sources","type":"http","url":"https://dharma-sources.gyatsodawa.com/mcp"}'`                |
| 其他 MCP 客户端            | 把地址添加为 Streamable HTTP 服务器                                                                                         |

```json
{
  "mcpServers": {
    "dharma-sources": { "url": "https://dharma-sources.gyatsodawa.com/mcp" }
  }
}
```

接好之后，让 AI 调用一次 `list_sources` 就能确认连接是否正常。公共服务对每个客户端限制为每分钟 60 次请求。

本服务器已收录在[官方 MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.gyatsodawa/dharma-sources)（名称 `io.github.gyatsodawa/dharma-sources`）和 [Glama](https://glama.ai/mcp/servers/gyatsodawa/dharma-sources)，在 Glama 上可以浏览这些工具，并直接在浏览器里试用。

## 工具

| 工具           | 作用                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `search`       | 按词语或短语，在指定语言中查找经典和段落，返回可以交给 `fetch` 的 id。                                                         |
| `fetch`        | 按 id 取回段落或经典；许可允许时附原文，并附出处、译者、许可和链接。                                                           |
| `resolve_work` | 把常见的引用写法（“MN 10”“T 251”“Toh 21”、BDRC id、Lotsawa House 或 84000 的网址）解析为对应的经典，并列出其他藏经中的平行本。 |
| `list_sources` | 列出各文献库、各自收录的范围，以及返回原文还是只返回目录和链接。                                                               |

四个工具都是只读的。取回的段落是这样的：

```text
CBETA, T01, no. 1, p. 15b6-7: 長阿含經 — 後秦 佛陀耶舍共竺佛念譯
id: cbeta:T01n0001_p0015b06-p0015b07
url: https://cbetaonline.dila.edu.tw/zh/T01n0001_p0015b06
translator: 後秦 佛陀耶舍共竺佛念譯
edition: CBETA
licence: CC-BY-NC-SA-4.0

[p0015b06] 阿難！當自熾燃，熾燃於法，勿他熾燃；當
[p0015b07] 自歸依，歸依於法，勿他歸依。云何自熾燃，
```

服务器还会告诉 AI 如何引用：按返回的原文引用；不能把转述、摘要或自己的翻译当成引文；原文不能提供时，给出链接，而不是凭记忆背出来；某个文献库暂时连不上，并不代表那段经文不存在。

## 来源

| 来源                                          | 提供的内容                                                  | 许可，以及由此决定的做法                                         |
| --------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- |
| [SuttaCentral](https://suttacentral.net)      | 巴利三藏及其平行本；分段译本提供原文，较早的译本提供链接    | 分段译本为 CC0，原典标为公有领域；其他译本保留各自的许可         |
| [CBETA](https://www.cbeta.org)                | 汉文大藏经（大正藏等），可按卷或按行引用，附 CBETA 引用格式 | CC BY-NC-SA 4.0；四部现代全集仍有版权，只提供链接                |
| [84000](https://84000.co)                     | 甘珠尔与丹珠尔的英译，按 84000 的编号逐段提供               | CC BY-NC-ND 3.0，因此逐字引用并完整署名；不收录 84000 的注释     |
| [Lotsawa House](https://www.lotsawahouse.org) | 藏传佛教文献的译文，逐段附藏文原文                          | CC BY-NC 4.0；注明“经授权转载”的文本只提供链接，不转载           |
| [BDRC](https://www.bdrc.io)                   | 藏文典籍、版本与作者的目录                                  | 目录为 CC0；扫描件和电子文本未声明可再利用的许可，因此只提供链接 |

大多数文本只允许非商业使用，每段引文都附有许可。

每个来源都有一个适配器，报告文献库为该版本声明的许可。然后由 [`src/core/rights.ts`](src/core/rights.ts) 中的一条规则决定原文能否返回：许可未知或不在名单内的，一律不返回原文，而是把读者引向文献库。各来源有哪些内容被保留、需要什么授权才能开放，见 [docs/permissions.md](docs/permissions.md)。

更多文献库正在陆续接入。想推荐一个，欢迎提交 Issue 或 PR。

这是一个独立项目，与上述文献库没有隶属关系，也未经其认可。

## 自己运行

需要 Node.js 22 或更高版本，以及 pnpm。

```bash
pnpm install
pnpm build
node dist/cli.mjs fetch "cbeta:T01n0001_p0015b06-p0015b07"   # 在命令行取回一段经文
node dist/cli.mjs resolve "T 251"                             # 解析一个引用
node dist/cli.mjs stdio                                       # 以 stdio 运行本地 MCP 服务器
pnpm dev                                                      # 在 http://localhost:8787/mcp 运行 HTTP 端点
```

要在客户端里使用本地服务器，把命令设为 `node /path/to/dharma-sources/dist/cli.mjs stdio`。

## 开发

```bash
pnpm check        # 代码检查（Biome）、类型（TypeScript）、测试（Vitest）
pnpm eval         # 针对线上文献库的引用准确性评测（Promptfoo）
pnpm eval:model   # 同样的问题交给 Claude、GPT 和 Gemini，对比接入与不接入本服务器的回答
pnpm site:dev     # 网站（Astro）
```

`src/core` 和 `src/adapters` 不依赖任何运行环境。`src/entry` 包含 stdio、命令行和 Cloudflare Workers 三个入口，都由 [`src/server.ts`](src/server.ts) 中的同一个工厂函数构建服务器。网站在 `site/` 目录，由同一个 Worker 在 `/mcp` 之外提供。

要添加新来源，在 `src/adapters/<name>/` 写一个适配器，实现 [`src/core/adapter.ts`](src/core/adapter.ts) 中的 `SourceAdapter`，报告文献库声明的许可，并在 `test/` 中用录制好的样本数据写测试。

## 许可

代码采用 [Apache-2.0](LICENSE) 许可。文本归各文献库和译者所有，许可随每条记录一并给出。
