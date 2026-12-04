import type { Messages } from "./en.ts";
import { da2, da2Island, dn16, goldsmith, ma16, madhyamakaZh } from "./quotes.ts";

const ko: Messages = {
  lang: "ko",
  label: "한국어",
  title: "Dharma Sources — 법을 스승으로",
  description:
    "읽기 전용 MCP 서버입니다. 권위 있는 불교 경전 아카이브에서 단락을 찾아 출처, 번역자, 라이선스, 링크와 함께 글자 그대로 돌려줍니다.",
  header: {
    home: "Dharma Sources 홈",
    sections: "섹션",
    use: "사용법",
    sources: "출처",
    language: "언어",
    dark: "어두운 테마",
  },
  hero: {
    kicker: "붓다의 마지막 당부",
    epigraph: da2,
    parallel: dn16,
    parallelLabel: "빨리 『디가 니까야』의 같은 구절, Sujato 영역",
    title: "법을 스승으로 삼으라.",
    lede: "Dharma Sources는 AI 어시스턴트에게 불교 경전의 원문을 출처, 번역자, 라이선스, 링크와 함께 건넵니다. 어떤 인용이든 누구나 확인할 수 있습니다.",
  },
  check: "원문 보기",
  copy: { label: "복사", done: "복사됨", failed: "선택해서 복사하세요" },
  ai: { prompt: "{url} 문서를 읽고 Dharma Sources를 설정해 주세요.", button: "AI용으로 복사" },
  compare: {
    title: "왜 필요한가",
    intro:
      "AI는 정확한 문장을 기억하지 못할 때 그럴듯한 말을 지어내고, 진짜처럼 확신에 차서 말하곤 합니다. 이것을 ‘환각(할루시네이션)’이라고 합니다. 불법이 요구하는 것은 그 반대입니다. 가르침은 한 글자까지 출처를 밝힐 수 있어야 합니다. 한 글자 차이로 뜻이 달라지기 때문입니다. Dharma Sources는 AI가 먼저 원전을 찾아보고, 그대로 인용하고, 출처를 밝히게 합니다. 흔한 세 가지 예: 왼쪽은 기억에 기댄 답, 오른쪽은 원전입니다.",
    memory: "기억에서",
    source: "Dharma Sources와 함께",
    cases: [
      {
        label: "경전에 없는 말",
        said: "어디서 읽었든, 누가 말했든, 설령 내가 말했더라도, 그대 자신의 이성과 상식에 맞지 않으면 아무것도 믿지 말라.",
        by: "붓다, 「깔라마경」",
        note: "이 말은 출처로 알려진 경전에 없습니다. 경전에 있는 것은:",
        quote: ma16,
      },
      {
        label: "요약을 인용처럼",
        said: "자등명 법등명.",
        by: "붓다의 유언",
        note: "후대의 요약이 출처 없이 원문처럼 인용되었습니다.",
        quote: da2Island,
      },
      {
        label: "모두 외우지만 출처는 모르는",
        said: "비구들이여, 나를 존경해서 내 말을 받아들이지 말고, 금 세공사가 금을 시험하듯 불에 태우고, 자르고, 문질러 검증하라.",
        by: "붓다",
        note: "자주 인용되지만 표현은 제각각이고, 출처를 밝히는 경우는 거의 없습니다. 원전에서 찾을 수 있는 것은 쫑카빠의 『변료불료의선설장론』이 인용한 경문(법존 역)입니다:",
        quote: goldsmith,
      },
    ],
  },
  flow: {
    title: "인용이 거쳐 가는 길",
    ask: "묻기",
    fetch: "가져오기",
    cite: "인용하기",
    question: "『입중론』의 첫 게송은?",
    unchanged: "CBETA에서 그대로.",
    example: madhyamakaZh,
  },
  use: {
    title: "사용법",
    intro: "계정도 키도 필요 없습니다. HTTP로 MCP를 지원하는 클라이언트에 이 주소를 추가하세요.",
    ai: "AI에게 맡기기",
    claude: "Settings → Connectors → Add custom connector를 열고 주소를 붙여 넣으세요.",
    others: "기타 클라이언트",
    tools: {
      search: "경전과 단락 찾기",
      fetch: "ID로 경전, 판본, 단락 가져오기",
      resolve: "“MN 10”, “T 251”, “Toh 21”로 해당 경전과 그 대응 경전 찾기",
      list: "아카이브별로 인용할 수 있는 범위 보기",
    },
  },
  sources: {
    badge: "계속 업데이트 중",
    title: "출처",
    intro:
      "다섯 아카이브를 각각의 라이선스가 허용하는 만큼만 인용합니다. 묶음이나 이름을 가리켜 보세요.",
    more: "더 많은 아카이브를 추가하고 있습니다. {link}로 함께해 주세요.",
    moreLink: "GitHub 풀 리퀘스트",
    rest: "다섯 아카이브",
    means:
      "탁자 위에 쌓인 다섯 묶음의 경전. 묶음마다 출처 이름이 있고, 포인터 높이에 있는 묶음이 빠져나옵니다.",
    passages: "본문 단락",
    records: "기록과 링크",
    what: {
      sc: "빨리어와 한문으로 된 초기 불교 경전과 그 번역",
      cbeta: "대정신수대장경 등 한문 대장경, 행 단위로 인용",
      "84000": "깐귤과 땐귤의 영어 번역",
      lh: "티베트 불교 문헌의 번역, 티베트어 원문과 함께",
      bdrc: "티베트 저작, 판본, 저자의 목록",
    },
  },
  notes: {
    title: "참고 사항",
    items: [
      "텍스트의 권리는 각 아카이브와 번역자에게 있습니다. 단락마다 라이선스가 붙어 있으며, 대부분 비상업적 이용만 허용합니다.",
      "이 서버는 번역, 요약, 해석을 하지 않습니다. 그래도 AI 어시스턴트가 잘못 읽을 수 있으니, 믿기 전에 링크에서 원문을 확인하세요.",
      "독립 프로젝트이며, 위 아카이브들과 제휴하거나 승인을 받지 않았습니다.",
      "이곳은 스승이 아닙니다. 수행에 관해서는 자격 있는 스승께 여쭈세요.",
    ],
  },
  coda: {
    label: "사의(四依)",
    rendering:
      "법에 의지하고 사람에 의지하지 말라. 뜻에 의지하고 말에 의지하지 말라. 지혜에 의지하고 알음알이에 의지하지 말라. 요의경에 의지하고 불요의경에 의지하지 말라.",
    renderingNote: "이 풀이는 이 페이지의 것이며, 아카이브에서 온 것은 한문 원문뿐입니다.",
  },
  foot: {
    source: "GitHub 소스 코드",
    issues: "문제 신고",
    licence: "코드 라이선스 Apache-2.0",
  },
};

export default ko;
