import { an365, da2, dn16, dn16Island, goldsmith, madhyamakaEn, type Quote } from "./quotes.ts";

/**
 * One pair in "Why it matters": a saying as it is passed on from memory, and
 * what the archive gives back. When the saying is in no text, the archive gives
 * back nothing, and `searched` shows that search instead of a quotation.
 */
export interface Case {
  label: string;
  said: string;
  by: string;
  note: string;
  quote?: Quote;
  searched?: { query: string; result: string; says: string };
}

/** The page's words in English. Every other language has the same shape. */
const en = {
  lang: "en",
  label: "English",
  title: "Dharma Sources — let the teaching be the teacher",
  description:
    "A read-only MCP server. It finds a passage in an authoritative Buddhist archive and returns it word for word, with the reference, translator, licence and link.",
  header: {
    home: "Dharma Sources, home",
    sections: "Sections",
    use: "Use",
    sources: "Sources",
    language: "Language",
    dark: "Dark theme",
  },
  hero: {
    kicker: "The Buddha, to Ānanda, at the end",
    /** The quotation the page opens with, and its parallel in the margin. */
    epigraph: dn16 as Quote,
    parallel: da2 as Quote,
    parallelLabel: "The same words in the Chinese canon",
    title: "Let the teaching be the teacher.",
    lede: "Dharma Sources gives AI assistants the exact words of Buddhist texts, with the reference, translator, licence and link, so anyone can check.",
  },
  check: "Check the source",
  copy: { label: "Copy", done: "Copied", failed: "Select and copy" },
  /** The sentence a reader hands to their assistant; {url} is the llms.txt address. */
  ai: { prompt: "Read {url} and set up Dharma Sources for me.", button: "Copy for your AI" },
  /** What a remembered quotation looks like beside the source; each `said` is a typical answer from memory, not a source. */
  compare: {
    title: "Why it matters",
    intro:
      "When an AI doesn’t know the exact words, it often makes up something that sounds right, and says it just as confidently. This is called hallucination. The Dharma asks for the opposite: every teaching traced to its source, word for word, because one changed word can change the meaning. Dharma Sources has the AI look the text up first, quote it as it stands and say where it comes from. Three common cases: on the left, an answer from memory; on the right, the source.",
    memory: "From memory",
    source: "With Dharma Sources",
    cases: [
      {
        label: "Not in the sutta",
        said: "Believe nothing, no matter where you read it, or who said it, even if I have said it, unless it agrees with your own reason and your own common sense.",
        by: "the Buddha, Kālāma Sutta",
        note: "These words are not in the sutta they are credited to. What it says:",
        quote: an365,
      },
      {
        label: "A paraphrase as a quote",
        said: "Be a lamp unto yourselves.",
        by: "the Buddha",
        note: "An older translation, remembered loosely and given with no source to check it against.",
        quote: dn16Island,
      },
      {
        label: "Known by heart, never sourced",
        said: "Monks, do not accept my words out of respect for me, but test them as a goldsmith tests gold, by burning, cutting and rubbing.",
        by: "the Buddha",
        note: "Quoted everywhere, worded differently each time, and almost never with a source. The archive finds it as a sutra quoted by Tsongkhapa, in Fazun’s Chinese:",
        quote: goldsmith,
      },
    ] as Case[],
  },
  flow: {
    title: "How a quotation travels",
    ask: "Ask",
    fetch: "Fetch",
    cite: "Cite",
    question: "How does Candrakīrti open the Introduction to the Middle Way?",
    unchanged: "From Lotsawa House, unchanged.",
    example: madhyamakaEn as Quote,
  },
  use: {
    title: "Use",
    intro: "No account and no key. Add the address to any client that speaks MCP over HTTP.",
    ai: "Your AI",
    claude: "Settings → Connectors → Add custom connector, then paste the address.",
    others: "Other clients",
    tools: {
      search: "Find works and passages",
      fetch: "Get a work, an edition or a passage by id",
      resolve: "Turn “MN 10”, “T 251” or “Toh 21” into the work and its parallels",
      list: "See each archive and what may be quoted",
    },
  },
  sources: {
    badge: "Actively updated",
    title: "Sources",
    intro:
      "Five archives, each quoted only as far as its licence allows. Point at a bundle, or at a name.",
    more: "More archives are on the way. To add one, {link}.",
    moreLink: "open a pull request on GitHub",
    rest: "Five archives",
    means:
      "Five text bundles stacked on a table, each labelled with its source: the one at the pointer's height slides out.",
    passages: "Passages",
    records: "Records and links",
    what: {
      sc: "Early Buddhist texts in Pāli and Chinese, with translations",
      cbeta: "The Chinese canon, Taishō and others, by line",
      "84000": "The Kangyur and Tengyur in English",
      lh: "Tibetan texts in translation, with the Tibetan",
      bdrc: "The catalogue of Tibetan works, editions and authors",
    },
  },
  notes: {
    title: "Notes",
    items: [
      "Texts belong to their archives and translators. Each passage carries its licence; most allow non-commercial use only.",
      "The server does not translate, summarise or interpret. An assistant can still misread a passage, so follow the link before you rely on it.",
      "This is an independent project. It is not affiliated with or endorsed by the archives above.",
      "Not a teacher. For practice, ask a qualified one.",
    ],
  },
  coda: {
    label: "The four reliances",
    /** This page's own reading of the passage, or null where the original needs none. */
    rendering:
      "Rely on the teaching, not the person. On the meaning, not the words. On wisdom, not on ordinary knowing. On the sūtras of definitive meaning, not those that need interpreting." as
        | string
        | null,
    renderingNote: "Rendered for this page; only the Chinese comes from the archive.",
  },
  foot: {
    source: "Source on GitHub",
    issues: "Report a problem",
    licence: "Code under Apache-2.0",
  },
};

export default en;
export type Messages = typeof en;
