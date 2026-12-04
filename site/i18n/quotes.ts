/**
 * The passages the page quotes, each exactly as this server returns it from
 * its archive, with that archive's citation. Check any of them with `fetch`
 * and the id given here.
 */
export interface Quote {
  /** The id to pass to `fetch`. */
  id: string;
  /** The language of the text, for the lang attribute. */
  lang: string;
  text: string;
  ref: string;
  translator: string;
  licence: string;
  archive: string;
  href: string;
}

/** The Buddha's last instruction to Ānanda, in Bhikkhu Sujato's translation. */
export const dn16: Quote = {
  id: "sc:dn16/en/sujato:6.1.5",
  lang: "en",
  text: "The teaching and training that I have taught and pointed out for you shall be your Teacher after my passing.",
  ref: "DN 16:6.1.5",
  translator: "tr. Bhikkhu Sujato",
  licence: "CC0",
  archive: "SuttaCentral",
  href: "https://suttacentral.net/dn16/en/sujato#6.1.5",
};

/** The same instruction in the Chinese parallel, the Dīrgha Āgama's 遊行經. */
export const da2: Quote = {
  id: "cbeta:T01n0001_p0026a27-p0026a28",
  lang: "zh-Hant",
  text: "我成佛來所說經戒，即是汝護，是汝所持。",
  ref: "T 1, p. 26a27–28",
  translator: "後秦 佛陀耶舍共竺佛念譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/T01n0001_p0026a27",
};

/** The four reliances, from Dharmakṣema's Mahāparinirvāṇa Sūtra. */
export const fourReliances: Quote = {
  id: "cbeta:T12n0374_p0401b28-p0401b29",
  lang: "zh-Hant",
  text: "依法不依人，依義不依語，依智不依識，依了義經不依不了義經。",
  ref: "T 374, p. 401b28–29",
  translator: "北涼 曇無讖譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/T12n0374_p0401b28",
};

/** The flow's example on the English page: the opening of MN 10. */
export const mn10: Quote = {
  id: "sc:mn10/en/sujato:1.1-1.2",
  lang: "en",
  text: "So I have heard. At one time the Buddha was staying in the land of the Kurus, near the Kuru town named Kammāsadamma.",
  ref: "MN 10:1.1–1.2",
  translator: "tr. Bhikkhu Sujato",
  licence: "CC0",
  archive: "SuttaCentral",
  href: "https://suttacentral.net/mn10/en/sujato#1.1",
};

/** The flow's example on the Chinese, Japanese and Korean pages: the opening of the Heart Sutra. */
export const heartSutra: Quote = {
  id: "cbeta:T08n0251_p0848c06-p0848c07",
  lang: "zh-Hant",
  text: "觀自在菩薩行深般若波羅蜜多時，照見五蘊皆空，度一切苦厄。",
  ref: "T 251, p. 848c6–7",
  translator: "唐 玄奘譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/T08n0251_p0848c06",
};

/*
 * The comparison: what a source says, beside what is often said for it from
 * memory. English pages quote the Pali in translation; the Chinese, Japanese
 * and Korean pages quote the Chinese parallel.
 */

/** What the Kālāma Sutta says in place of the "believe nothing" line attributed to it. */
export const an365: Quote = {
  id: "sc:an3.65/en/sujato:4.1",
  lang: "en",
  text: "Please, Kālāmas, don’t go by oral transmission, don’t go by lineage, don’t go by testament, don’t go by canonical authority, don’t rely on logic, don’t rely on inference, don’t go by reasoned train of thought, don’t go by the acceptance of a view after deliberation, don’t go by the appearance of competence, and don’t think ‘The ascetic is our respected teacher.’",
  ref: "AN 3.65:4.1",
  translator: "tr. Bhikkhu Sujato",
  licence: "CC0",
  archive: "SuttaCentral",
  href: "https://suttacentral.net/an3.65/en/sujato#4.1",
};

/** The Kālāma Sutta's Chinese parallel, the Madhyama Āgama's 伽藍經. */
export const ma16: Quote = {
  id: "cbeta:T01n0026_p0438c12-p0438c13",
  lang: "zh-Hant",
  text: "伽藍！汝等莫生疑惑。所以者何？因有疑惑，便生猶豫。",
  ref: "T 26, p. 438c12–13",
  translator: "東晉 瞿曇僧伽提婆譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/T01n0026_p0438c12",
};

/** "Be your own island", the line remembered as "be a lamp unto yourselves". */
export const dn16Island: Quote = {
  id: "sc:dn16/en/sujato:2.26.1",
  lang: "en",
  text: "So Ānanda, live as your own island, your own refuge, with no other refuge. Let the teaching be your island and your refuge, with no other refuge.",
  ref: "DN 16:2.26.1",
  translator: "tr. Bhikkhu Sujato",
  licence: "CC0",
  archive: "SuttaCentral",
  href: "https://suttacentral.net/dn16/en/sujato#2.26.1",
};

/** The same line in the Dīrgha Āgama, summed up later as 自灯明，法灯明. */
export const da2Island: Quote = {
  id: "cbeta:T01n0001_p0015b06-p0015b07",
  lang: "zh-Hant",
  text: "阿難！當自熾燃，熾燃於法，勿他熾燃；當自歸依，歸依於法，勿他歸依。",
  ref: "T 1, p. 15b6–7",
  translator: "後秦 佛陀耶舍共竺佛念譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/T01n0001_p0015b06",
};

/** "Form is empty", in 84000's translation of the Heart Sutra from the Tibetan. */
export const toh21: Quote = {
  id: "84000:toh21:1.6",
  lang: "en",
  text: "Form is empty. Emptiness is form. Emptiness is not other than form, and form is also not other than emptiness. In the same way, feeling, perception, formation, and consciousness are empty.",
  ref: "Toh 21, 1.6",
  translator: "tr. Dharmachakra Translation Committee",
  licence: "CC BY-NC-ND 3.0",
  archive: "84000",
  href: "https://84000.co/translation/toh21",
};

/** 色即是空 in Xuanzang's Heart Sutra, one of its Chinese translations. */
export const heartForm: Quote = {
  id: "cbeta:T08n0251_p0848c07-p0848c08",
  lang: "zh-Hant",
  text: "舍利子！色不異空，空不異色，色即是空，空即是色",
  ref: "T 251, p. 848c7–8",
  translator: "唐 玄奘譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/T08n0251_p0848c07",
};

/** The goldsmith verse, as Tsongkhapa quotes it from a sutra, in Fazun's Chinese. */
export const goldsmith: Quote = {
  id: "cbeta:B10n0048_p0002a19",
  lang: "zh-Hant",
  text: "苾芻或智者，當善觀我語，如煉截磨金，信受非唯敬。",
  ref: "B 48, p. 2a19",
  translator: "宗喀巴造，法尊譯",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/B10n0048_p0002a19",
};

/** The opening verse of Candrakīrti's Introduction to the Middle Way, in Adam Pearcey's English. */
export const madhyamakaEn: Quote = {
  id: "lh:indian-masters/chandrakirti/madhyamakavatara-quotations:4",
  lang: "en",
  text: "Śrāvakas and intermediate buddhas are born from the mighty sages, And the fully awakened buddhas are born from the bodhisattvas; A compassionate mind, understanding of non-duality, And bodhicitta: these are the causes of the victors’ heirs.",
  ref: "Madhyamakāvatāra 1.1",
  translator: "tr. Adam Pearcey",
  licence: "CC BY-NC 4.0",
  archive: "Lotsawa House",
  href: "https://www.lotsawahouse.org/indian-masters/chandrakirti/madhyamakavatara-quotations",
};

/** The same verse in Fazun's Chinese, from his lectures on the text. */
export const madhyamakaZh: Quote = {
  id: "cbeta:B09n0045_p0716b20-p0716b21",
  lang: "zh-Hant",
  text: "聲聞中佛能王生，諸佛復從菩薩生，大悲心與無二慧、菩提心是佛子因。",
  ref: "B 45, p. 716b20–21",
  translator: "月稱造頌，法尊譯講",
  licence: "CC BY-NC-SA 4.0",
  archive: "CBETA",
  href: "https://cbetaonline.dila.edu.tw/zh/B09n0045_p0716b20",
};
