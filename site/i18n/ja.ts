import type { Messages } from "./en.ts";
import { da2, da2Island, dn16, goldsmith, ma16, madhyamakaZh } from "./quotes.ts";

const ja: Messages = {
  lang: "ja",
  label: "日本語",
  title: "Dharma Sources — 法を師とする",
  description:
    "読み取り専用の MCP サーバー。信頼できる仏典アーカイブから段落を探し、出典・訳者・ライセンス・リンクとともに一字一句そのまま返します。",
  header: {
    home: "Dharma Sources ホーム",
    sections: "セクション",
    use: "使い方",
    sources: "典拠",
    language: "言語",
    dark: "ダークテーマ",
  },
  hero: {
    kicker: "ブッダ、最後の言葉",
    epigraph: da2,
    parallel: dn16,
    parallelLabel: "パーリ『長部』の同じ一節、Sujato 英訳",
    title: "法を師とする。",
    lede: "Dharma Sources は AI アシスタントに仏典の原文を、出典・訳者・ライセンス・リンクとともに渡します。どの引用も、誰でも確かめられます。",
  },
  check: "原典を見る",
  copy: { label: "コピー", done: "コピーしました", failed: "選択してコピー" },
  ai: {
    prompt: "{url} を読んで、Dharma Sources を使えるように設定してください。",
    button: "AI 用にコピー",
  },
  compare: {
    title: "なぜ必要か",
    intro:
      "AI は正確な言葉を覚えていないとき、それらしい文を作り出し、本物と同じ自信で語ることがよくあります。これが「ハルシネーション（幻覚）」です。仏法が求めるのはその逆で、教えは一字一句、出典までたどれなければなりません。一字の違いで意味が変わるからです。Dharma Sources は、AI にまず原典を調べさせ、そのまま引用し、出典を添えさせます。よくある三つの例：左が記憶に頼った答え、右が原典です。",
    memory: "記憶から",
    source: "Dharma Sources を使うと",
    cases: [
      {
        label: "経典にない言葉",
        said: "どこで読んだものでも、誰が言ったものでも、たとえ私が言ったことでも、あなた自身の理性と常識に合わないかぎり、何も信じてはならない。",
        by: "ブッダ『カーラーマ経』",
        note: "この言葉は、出典とされる経典にはありません。経典にあるのは：",
        quote: ma16,
      },
      {
        label: "要約を引用として",
        said: "自灯明、法灯明。",
        by: "ブッダの遺言",
        note: "後代の要約が、出典もなく原文のように引かれています。",
        quote: da2Island,
      },
      {
        label: "誰もが知るのに、出典は知られていない",
        said: "比丘たちよ、私への敬意から私の言葉を受け入れるのではなく、金細工師が金を試すように、焼き、切り、磨いて確かめなさい。",
        by: "ブッダ",
        note: "繰り返し引用されますが、言い回しはまちまちで、出典が示されることはほとんどありません。原典で見つかるのは、ツォンカパ『弁了不了義善説蔵論』が引く経文（法尊訳）です：",
        quote: goldsmith,
      },
    ],
  },
  flow: {
    title: "引用がたどる道",
    ask: "尋ねる",
    fetch: "取得する",
    cite: "引用する",
    question: "『入中論』冒頭の偈は？",
    unchanged: "CBETA から、そのまま。",
    example: madhyamakaZh,
  },
  use: {
    title: "使い方",
    intro:
      "アカウントもキーも不要です。MCP over HTTP に対応したクライアントに、このアドレスを追加してください。",
    ai: "AI に任せる",
    claude: "Settings → Connectors → Add custom connector を開き、アドレスを貼り付けます。",
    others: "その他のクライアント",
    tools: {
      search: "経典と段落を探す",
      fetch: "ID で経典・版・段落を取得する",
      resolve: "「MN 10」「T 251」「Toh 21」から、その経典と並行経典を特定する",
      list: "各アーカイブと、引用できる範囲を確かめる",
    },
  },
  sources: {
    badge: "随時更新中",
    title: "典拠",
    intro:
      "五つのアーカイブを、それぞれのライセンスの範囲で引用します。束か名前を指してみてください。",
    more: "ほかのアーカイブも順次追加しています。{link}も歓迎します。",
    moreLink: "GitHub でのプルリクエスト",
    rest: "五つのアーカイブ",
    means:
      "机の上に積まれた五つの経典の束。それぞれに典拠の名があり、ポインターの高さにある束が引き出されます。",
    passages: "本文",
    records: "記録とリンク",
    what: {
      sc: "パーリ語と漢訳の初期仏教経典と、その翻訳",
      cbeta: "大正蔵などの漢訳大蔵経。行単位で引用できます",
      "84000": "カンギュルとテンギュルの英訳",
      lh: "チベット仏教文献の翻訳。チベット語原文つき",
      bdrc: "チベット語の著作・版本・著者の目録",
    },
  },
  notes: {
    title: "注記",
    items: [
      "テキストは各アーカイブと訳者に帰属します。段落ごとにライセンスが付き、多くは非営利の利用に限られます。",
      "このサーバーは翻訳も要約も解釈もしません。それでも AI アシスタントが読み違えることはあるので、頼る前にリンク先を確かめてください。",
      "これは独立したプロジェクトで、上記のアーカイブとの提携や承認はありません。",
      "ここは師ではありません。修行のことは、しかるべき師に尋ねてください。",
    ],
  },
  coda: {
    label: "四依",
    rendering:
      "法に依りて人に依らざれ。義に依りて語に依らざれ。智に依りて識に依らざれ。了義経に依りて不了義経に依らざれ。",
    renderingNote: "書き下しはこのページによるもので、アーカイブにあるのは漢文のみです。",
  },
  foot: {
    source: "GitHub のソースコード",
    issues: "問題を報告",
    licence: "コードは Apache-2.0",
  },
};

export default ja;
