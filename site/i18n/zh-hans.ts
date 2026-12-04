import type { Messages } from "./en.ts";
import { da2, da2Island, dn16, goldsmith, madhyamakaZh } from "./quotes.ts";

const zhHans: Messages = {
  lang: "zh-Hans",
  label: "简体中文",
  title: "Dharma Sources — 以法为师",
  description:
    "一个只读的 MCP 服务器：从权威佛典文献库中找到段落，逐字返回，并附上出处、译者、许可和链接。",
  header: {
    home: "Dharma Sources 首页",
    sections: "页面导航",
    use: "使用",
    sources: "来源",
    language: "语言",
    dark: "深色主题",
  },
  hero: {
    kicker: "佛陀最后的嘱咐",
    epigraph: da2,
    parallel: dn16,
    parallelLabel: "巴利《长部》中的同一段话，Sujato 英译",
    title: "以法为师。",
    lede: "Dharma Sources 为 AI 助手提供佛典的原文，附上出处、译者、许可和链接，让每一句引文都可以查证。",
  },
  check: "查看原文",
  copy: { label: "复制", done: "已复制", failed: "请选中后复制" },
  ai: { prompt: "请阅读 {url}，帮我接入 Dharma Sources。", button: "复制给你的 AI" },
  compare: {
    title: "为什么需要",
    intro:
      "AI 记不清原文时，常会凭印象拼出一句像模像样的话，说得和真的一样笃定，这就是所谓的“幻觉”。佛法讲究的恰恰相反：言必有据，字字可查，因为一字之差，意思就可能变了。Dharma Sources 让 AI 先去查原典，原样引用，并注明出处。下面是三个常见例子：左边是凭记忆的回答，右边是查过原典的结果。",
    memory: "凭记忆",
    source: "接入 Dharma Sources 后",
    cases: [
      {
        label: "人传人的“佛说”",
        said: "前世五百次的回眸，才换得今生的一次擦肩而过。",
        by: "佛说",
        note: "网上流传极广，开头常冠以“佛说”，AI 也会照样复述。可是哪部经里都没有这句话。",
        searched: {
          query: "五百次回眸",
          result: "CBETA 汉文大藏经：0 条结果",
          says: "查无此句。接入后，AI 会如实告诉你找不到出处，而不是把它当成佛说。",
        },
      },
      {
        label: "转述当原话",
        said: "自灯明，法灯明。",
        by: "佛陀临终遗言",
        note: "后来的概括，加上引号当成原话，也没有出处可查。",
        quote: da2Island,
      },
      {
        label: "人人会背，无人注出处",
        said: "比丘们，不要因为尊敬我就接受我的话，要像金匠试金那样，用火烧、切割、磨擦来检验。",
        by: "佛陀",
        note: "这偈被反复引用，字句各说各的，却几乎没人注明出处。原典里查得到的，是宗喀巴大师《辨了不了义善说藏论》所引经文，法尊法师译：",
        quote: goldsmith,
      },
    ],
  },
  flow: {
    title: "一段引文的来路",
    ask: "提问",
    fetch: "取回",
    cite: "引用",
    question: "《入中论》开篇第一偈是什么？",
    unchanged: "取自 CBETA，一字不改。",
    example: madhyamakaZh,
  },
  use: {
    title: "使用",
    intro: "无需账号，也无需密钥。把这个地址加到任何支持 MCP（HTTP）的客户端即可。",
    ai: "交给 AI",
    claude: "打开 Settings → Connectors → Add custom connector，粘贴这个地址。",
    others: "其他客户端",
    tools: {
      search: "查找经典和段落",
      fetch: "按 id 取回经典、版本或段落",
      resolve: "把“MN 10”“T 251”“Toh 21”解析为对应的经典及其平行本",
      list: "查看每个文献库，以及哪些内容可以引用",
    },
  },
  sources: {
    badge: "积极更新中",
    title: "来源",
    intro: "五个文献库，各按其许可引用。指向一函经书，或一个名字。",
    more: "更多文献库正在陆续接入，欢迎{link}。",
    moreLink: "在 GitHub 提交 PR 添加新来源",
    rest: "五个文献库",
    means: "五函经书叠放在矮几上，每函标着一个来源：指针所在高度的那一函会抽出来。",
    passages: "原文段落",
    records: "记录和链接",
    what: {
      sc: "巴利文与汉文的早期佛教经典，附译文",
      cbeta: "汉文大藏经，含大正藏等，可逐行引用",
      "84000": "甘珠尔与丹珠尔的英译",
      lh: "藏传佛教文献的译文，附藏文原文",
      bdrc: "藏文典籍、版本与作者的目录",
    },
  },
  notes: {
    title: "说明",
    items: [
      "文本归各文献库和译者所有。每段引文都附有许可，大多只允许非商业使用。",
      "本服务器不翻译、不摘要、不解释。AI 助手仍可能误读，引用之前请打开原链接核对。",
      "这是一个独立项目，与上述文献库没有隶属关系，也未经其认可。",
      "这里不是老师。修行上的问题，请向具格的老师请教。",
    ],
  },
  coda: {
    label: "四依",
    rendering: null,
    renderingNote: "",
  },
  foot: {
    source: "GitHub 上的源代码",
    issues: "报告问题",
    licence: "代码采用 Apache-2.0 许可",
  },
};

export default zhHans;
