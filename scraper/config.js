// 수집 설정 — 키워드를 바꾸고 싶으면 여기만 고치면 돼요.

// 검색 키워드: 1순위 클라우드, 2순위 인프라/웹 진단, 그 다음 보안 담당자
export const KEYWORDS = [
  '클라우드 보안',
  'CSPM',
  '클라우드 취약점',
  'AWS 보안',
  '취약점 진단',
  '모의해킹',
  '보안 컨설팅',
  '인프라 진단',
  '정보보안 담당자',
  '정보보호 담당자',
  '보안 엔지니어',
  // 금융권·대기업 인하우스 공고 보강
  '은행 정보보호',
  '증권 정보보안',
  '보험 정보보호',
  '카드 정보보안',
];

// 채용 플랫폼(사람인·잡코리아·인크루트)을 훑는 깊이.
// 평소에는 첫 쪽만 보고, DEEP_EVERY_H 시간마다 여러 쪽을 넘겨 첫 쪽에서 밀려난 공고까지 찾아요.
export const DEEP_EVERY_H = 6;
export const DEEP_PAGES = 4;
// 이번에 안 보인 공고를 얼마나 유지할지. 이 시간 안에 다시 안 보이면 내려간 공고로 봐요.
export const KEEP_UNSEEN_H = 72;

// 요청 사이 대기 시간(ms) — 사이트에 부담을 주지 않도록 천천히 가져와요.
export const REQUEST_DELAY_MS = 1500;

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
