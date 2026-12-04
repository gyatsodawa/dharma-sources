import type { Messages } from "./en.ts";
import { da2, da2Island, dn16, goldsmith, madhyamakaZh } from "./quotes.ts";

const zhHant: Messages = {
  lang: "zh-Hant",
  label: "繁體中文",
  title: "Dharma Sources — 以法為師",
  description:
    "一個唯讀的 MCP 伺服器：從權威佛典文獻庫中找到段落，逐字傳回，並附上出處、譯者、授權與連結。",
  header: {
    home: "Dharma Sources 首頁",
    sections: "頁面導覽",
    use: "使用",
    sources: "來源",
    language: "語言",
    dark: "深色主題",
  },
  hero: {
    kicker: "佛陀最後的囑咐",
    epigraph: da2,
    parallel: dn16,
    parallelLabel: "巴利《長部》中的同一段話，Sujato 英譯",
    title: "以法為師。",
    lede: "Dharma Sources 為 AI 助理提供佛典的原文，附上出處、譯者、授權與連結，讓每一句引文都可以查證。",
  },
  check: "查看原文",
  copy: { label: "複製", done: "已複製", failed: "請選取後複製" },
  ai: { prompt: "請閱讀 {url}，幫我接入 Dharma Sources。", button: "複製給你的 AI" },
  compare: {
    title: "為什麼需要",
    intro:
      "AI 記不清原文時，常會憑印象拼出一句像模像樣的話，說得和真的一樣篤定，這就是所謂的「幻覺」。佛法講究的恰恰相反：言必有據，字字可查，因為一字之差，意思就可能變了。Dharma Sources 讓 AI 先去查原典，原樣引用，並註明出處。下面是三個常見例子：左邊是憑記憶的回答，右邊是查過原典的結果。",
    memory: "憑記憶",
    source: "接入 Dharma Sources 後",
    cases: [
      {
        label: "人傳人的「佛說」",
        said: "前世五百次的回眸，才換得今生的一次擦肩而過。",
        by: "佛說",
        note: "網上流傳極廣，開頭常冠以「佛說」，AI 也會照樣複述。可是哪部經裡都沒有這句話。",
        searched: {
          query: "五百次回眸",
          result: "CBETA 漢文大藏經：0 筆結果",
          says: "查無此句。接入後，AI 會如實告訴你找不到出處，而不是把它當成佛說。",
        },
      },
      {
        label: "轉述當原話",
        said: "自燈明，法燈明。",
        by: "佛陀臨終遺言",
        note: "後來的概括，加上引號當成原話，也沒有出處可查。",
        quote: da2Island,
      },
      {
        label: "人人會背，無人註出處",
        said: "比丘們，不要因為尊敬我就接受我的話，要像金匠試金那樣，用火燒、切割、磨擦來檢驗。",
        by: "佛陀",
        note: "這偈被反覆引用，字句各說各的，卻幾乎沒人註明出處。原典裡查得到的，是宗喀巴大師《辨了不了義善說藏論》所引經文，法尊法師譯：",
        quote: goldsmith,
      },
    ],
  },
  flow: {
    title: "一段引文的來路",
    ask: "提問",
    fetch: "取回",
    cite: "引用",
    question: "《入中論》開篇第一偈是什麼？",
    unchanged: "取自 CBETA，一字不改。",
    example: madhyamakaZh,
  },
  use: {
    title: "使用",
    intro: "不需要帳號，也不需要金鑰。把這個網址加到任何支援 MCP（HTTP）的用戶端即可。",
    ai: "交給 AI",
    claude: "開啟 Settings → Connectors → Add custom connector，貼上這個網址。",
    others: "其他用戶端",
    tools: {
      search: "查找經典與段落",
      fetch: "依 id 取回經典、版本或段落",
      resolve: "把「MN 10」「T 251」「Toh 21」解析為對應的經典及其平行本",
      list: "查看每個文獻庫，以及哪些內容可以引用",
    },
  },
  sources: {
    badge: "積極更新中",
    title: "來源",
    intro: "五個文獻庫，各依其授權引用。指向一函經書，或一個名字。",
    more: "更多文獻庫正在陸續接入，歡迎{link}。",
    moreLink: "在 GitHub 提交 PR 新增來源",
    rest: "五個文獻庫",
    means: "五函經書疊放在矮几上，每函標著一個來源：游標所在高度的那一函會抽出來。",
    passages: "原文段落",
    records: "記錄與連結",
    what: {
      sc: "巴利文與漢文的早期佛教經典，附譯文",
      cbeta: "漢文大藏經，含大正藏等，可逐行引用",
      "84000": "甘珠爾與丹珠爾的英譯",
      lh: "藏傳佛教文獻的譯文，附藏文原文",
      bdrc: "藏文典籍、版本與作者的目錄",
    },
  },
  notes: {
    title: "說明",
    items: [
      "文本屬於各文獻庫與譯者。每段引文都附有授權，大多只允許非商業使用。",
      "本伺服器不翻譯、不摘要、不詮釋。AI 助理仍可能誤讀，引用之前請打開原連結核對。",
      "這是一個獨立專案，與上述文獻庫沒有隸屬關係，也未經其認可。",
      "這裡不是老師。修行上的問題，請向具格的老師請益。",
    ],
  },
  coda: {
    label: "四依",
    rendering: null,
    renderingNote: "",
  },
  foot: {
    source: "GitHub 上的原始碼",
    issues: "回報問題",
    licence: "程式碼採用 Apache-2.0 授權",
  },
};

export default zhHant;
