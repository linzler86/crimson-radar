// 공고 분류: 관련성 / 직무(진단·담당자) / 분야(클라우드·인프라·웹) / 기업 유형 / 경력 / 날짜

// ── 관련성 ─────────────────────────────────────────────
const SEC = /보안|정보보호|시큐리티|security|취약점|모의\s?해킹|해킹|침해|침투|cert\b|csirt|isms|cspm|cnapp|cwpp|devsecops|secops|레드팀|red\s?team|펜테스트|pentest|penetration|화이트햇/i;
const DIAG_PLAIN = /(인프라|웹|앱|모바일|클라우드|서버|시스템|네트워크|기술적|it|정보|보안)\s?(취약점\s?)?진단/i;

const EXCLUDE = new RegExp(
  [
    '경비', '물류\\s?보안', '손실\\s?방지', 'loss\\s?prevention', '(?<!정보)보안\\s?(?:요원|대원|직원|데스크|안내)', '안내\\s?데스크', '로비', '출입\\s?(?:통제|관리)\\s?(?:요원|직원)', '설문', '보안\\s?검색', '시설\\s?보안', '물리\\s?보안', '청원경찰', '경호', '주차', '미화',
    '(cctv|영상)\\s?관제', '보안\\s?영업', '영업', '세일즈', '\\bsales\\b', 'pre-?sales', '마케팅',
    '퇴직\\s?직원', '재채용', '교육생', '국비', '부트캠프', '아카데미', '훈련생', '수강생', '인턴', '아르바이트', '알바', '강사', '교수', '튜터', '프리랜서', '인력\\s?풀', 'db\\s?등록',
    '준공', '건설', '시공', '건축', '전기\\)', '설비',
    '의학', '임상', '병원', '간호', '자동차\\s?진단', '고장\\s?진단', '설비\\s?진단', '안전\\s?진단', '에너지\\s?진단',
  ].join('|'),
  'i'
);

export function isRelevant(it) {
  const t = it.title;
  if (EXCLUDE.test(t)) return false;
  if (SEC.test(t) || DIAG_PLAIN.test(t)) return true;
  // 제목은 애매하지만 직무 분류가 확실히 보안 진단인 경우
  const s = it.sectors || '';
  if (/취약점\s?진단|모의해킹|보안컨설팅/.test(s) && /엔지니어|컨설턴트|담당|engineer|전문가|분석가/i.test(t)) return true;
  // 대기업·금융권의 "부문별 경력 채용"처럼 제목에 보안이 없지만 직무에 정보보안이 들어간 공고
  // 단, 제목이 보안이 아닌 특정 직무(아키텍처·개발·SA·DBA·영업 등)를 말하면 직무 분류만으로는 넣지 않아요
  if (/아키텍처|아키텍트|architect|솔루션\s?아키|\bsa\b|\bse\b|개발|developer|dba|데이터베이스|영업|세일즈|마케팅|기획|회계|재무|인사|노무|디자인|퍼블리셔|\bpm\b|\bqa\b/i.test(t)) return false;
  const types = companyTypesOf(it);
  return types.some((x) => ['대기업', '금융', '증권', '보험', '공공'].includes(x)) && !types.includes('헤드헌팅') &&
    /정보\s?보안|정보\s?보호|보안\s?엔지니어|보안컨설팅|취약점/.test(s) && /경력|채용|모집|부문|수시/.test(t);
}

// ── 직무 ──────────────────────────────────────────────
const DIAG = /진단|모의\s?해킹|침투|펜테스트|pentest|penetration|취약점|레드팀|red\s?team|화이트햇|오펜시브|offensive|버그\s?바운티|bug\s?bounty|컨설턴트|컨설팅|consult|점검|cspm|cnapp|보안\s?감사|해킹/i;
const MANAGER = /담당|정보\s?보호|정보\s?보안|보안\s?(분야|부문|솔루션|운영|관리|기획|정책|엔지니어|아키텍트|팀|전문가|책임|업무|인증)|security\s?(engineer|architect|manager|specialist|operations)|ciso|cpo|secops|devsecops|클라우드\s?보안|cloud\s?security|isms|개인정보/i;

export function roleOf(it, extra = '') {
  // 제목으로 모르면 상세 본문(업무·자격요건)으로 다시 판단해요
  if (extra && !DIAG.test(it.title) && !MANAGER.test(it.title)) {
    const r = roleOf({ title: extra.slice(0, 1500) });
    if (r !== 'other') return r;
  }
  const t = it.title;
  if (/개발자|developer|개발\s?(경력|직|엔지니어)|플랫폼\s?개발|솔루션\s?개발/i.test(t)) return 'other';
  if (/관제|soc\b|침해\s?대응|탐지|포렌식|개발|연구원|콘텐츠|교육/i.test(t) && !DIAG.test(t)) return 'other';
  if (DIAG.test(t)) return 'diag';
  if (MANAGER.test(t)) return 'manager';
  return 'other';
}

// ── 분야 ──────────────────────────────────────────────
const CLOUD = /클라우드|cloud|aws|azure|gcp|cspm|cnapp|cwpp|쿠버네티스|kubernetes|k8s|컨테이너|container|saas|iaas|paas|멀티\s?클라우드|퍼블릭/i;
const WEB = /웹|web|앱|app\b|모바일|mobile|어플리케이션|애플리케이션|application|소스\s?코드|시큐어\s?코딩|api/i;
const INFRA = /인프라|infra|서버|server|네트워크|network|시스템|system|dbms|유닉스|unix|리눅스|linux|윈도우|windows|보안\s?장비|망\s?분리|os\b/i;

export function domainsOf(it) {
  const d = [];
  if (CLOUD.test(it.title)) d.push('cloud');
  if (INFRA.test(it.title)) d.push('infra');
  if (WEB.test(it.title)) d.push('web');
  return d;
}

// ── 기업 유형 ─────────────────────────────────────────
const norm = (s) => (s || '').replace(/\(주\)|㈜|주식회사|\(유\)|\(재\)|\s/g, '');

// 대기업·금융 그룹 IT 자회사 이름 (norm 후: 공백·(주) 제거)
export const IT_SUB = /삼성(sds|에스디에스)|엘지씨엔에스|lgcns|에스케이에이엑스|skax|에스케이씨앤씨|skc&c|sk주식회사c&c|현대오토에버|오토에버|포스코(dx|디엑스)|롯데이노베이트|롯데정보통신|올리브네트웍스|신세계(아이앤씨|i&c)|케이티디에스|ktds|한화시스템|지에스아이티엠|gsitm|효성(아이티엑스|itx)|디비아이엔씨|dbinc|db아이엔씨|교보(디티에스|dts)|하나금융티아이|하나티아이|하나금융ti|신한(디에스|ds)|(kb|케이비)데이타시스템|우리(에프아이에스|fis)|농협정보시스템|nh농협정보|(bnk|비엔케이)시스템|(im|아이엠)데이터시스템|dgb데이터시스템|현대(it&e|아이티앤이)|아시아나idt|한진정보통신|코오롱베니트|농심(nds|엔디에스)|이랜드이노플/i;
// 금융 그룹 IT 자회사는 금융권으로도 묶어요
const FIN_IT_SUB = /하나금융티아이|하나티아이|하나금융ti|신한(디에스|ds)|(kb|케이비)데이타시스템|우리(에프아이에스|fis)|농협정보시스템|nh농협정보|(bnk|비엔케이)시스템|(im|아이엠)데이터시스템|dgb데이터시스템|교보(디티에스|dts)|디비아이엔씨|dbinc|db아이엔씨/i;

const TYPE_RULES = [
  ['증권', /증권|자산운용|투자운용|선물|한국거래소|코스콤|예탁결제원|트레이딩|인베스트먼트/],
  ['보험', /보험|생명(?!공학|과학)|화재|손해|손보|라이프|재보험/],
  ['금융', /은행|뱅크|bank|카드|금융|캐피탈|저축|신용|(?<!스)페이(?!지|스)|파이낸셜|핀테크|토스|비바리퍼블리카|결제|머니|크레딧|농협|수협|신협|새마을금고|우체국/i],
  ['대기업', /삼성|^sk|에스케이|^lg|엘지|현대|기아|롯데|한화|^gs|^cj|씨제이|포스코|posco|두산|신세계|이마트|^kt(?!i)|^케이티(?!아이)|네이버|naver|카카오|kakao|쿠팡|coupang|^hd|^ls|효성|한진|대한항공|아시아나|아모레|코웨이|하나(은행|금융|카드|증권|생명|손해|캐피탈|저축|에프앤아이|티아이)|^kb|케이비|신한|우리(은행|금융|카드|투자|에프아이에스|fis)|^nh|농협|한국투자|미래에셋|^db|교보|흥국|태광|^ok|넥슨|엔씨소프트|크래프톤|넷마블|우아한형제들|당근|야놀자|무신사|컬리|라인플러스|^line/i],
  ['보안전문', /쉴더스|인포섹|이글루|안랩|ahnlab|시큐아이|지니언스|파수|라온|스틸리언|티오리|엔키|화이트햇|에스투더블유|s2w|시큐레이어|윈스|펜타시큐리티|소만사|에이쓰리|a3|싸이버원|시큐|security|secu|nshc|수산아이앤티|이스트시큐리티|모니터랩|아이티노매즈|플렉스|에스이웍스|sk쉴더스|드림시큐리티|한국정보인증|케이사인|이니텍|위즈베라|닉스테크|마크애니|소프트캠프|씨큐비트|노르마|스패로우|sparrow|체크멀/i],
  ['공공', /공단|공사|진흥원|연구원|재단|위원회|정부|청$|부$|공무원|국립|시청|구청|도청|협회|정보원|인터넷진흥|한국전력|한전|한국수자원|국민건강|국민연금|근로복지|금융보안원|금융결제원|예금보험/],
  // 대기업·금융 그룹의 IT 자회사(그룹 전체 보안을 맡는 인하우스 성격)
  ['IT자회사', IT_SUB],
  ['IT·클라우드', /메가존|베스핀|클루커스|스마일샤크|아마존|amazon|aws|마이크로소프트|microsoft|구글|google|nhn|네이버클라우드|kt\s?cloud|케이티클라우드|에스디에스|sds|씨엔에스|cns|c&c|씨앤씨|오토에버|이노베이트|클라우드|cloud|오라클|oracle|세일즈포스|데이터독|datadog|wiz|팔로알토|paloalto|crowdstrike|크라우드스트라이크/i],
];

export function companyTypesOf(it) {
  const name = norm(it.company);
  const group = `${it.group || ''} ${it.badge || ''}`;
  const types = [];
  for (const [type, re] of TYPE_RULES) {
    if (re.test(name)) types.push(type);
  }
  if (/대기업|그룹/.test(group) && !types.includes('대기업')) types.push('대기업');
  // 헤드헌팅 공고: 제목의 [주요 대기업], [금융사] 같은 힌트로 유형을 추정해요
  if (/스카우트|헤드헌|서치펌|search|피플|커리어|리크루트|recruit|hr파트너|인재/i.test(name) || /헤드헌/.test(it.title || '')) {
    types.push('헤드헌팅');
    const hint = (it.title || '').match(/\[[^\]]*\]|\([^)]*\)/g)?.join(' ') || '';
    if (/대기업|그룹|top|탑/i.test(hint)) types.push('대기업');
    if (/증권|자산운용/.test(hint)) types.push('증권');
    if (/보험|생명|손보/.test(hint)) types.push('보험');
    if (/금융|은행|카드|증권|보험|핀테크/.test(hint)) types.push('금융');
  }
  // IT 자회사는 대기업 계열로, 금융 그룹 IT 자회사는 금융권으로도 묶어요
  if (types.includes('IT자회사') && !types.includes('대기업')) types.push('대기업');
  if (FIN_IT_SUB.test(name) && !types.includes('금융')) types.push('금융');
  // 금융보안원·금융결제원 등은 공공+금융
  if (/금융보안원|금융결제원|예금보험/.test(name) && !types.includes('금융')) types.push('금융');
  // 증권/보험사는 금융권으로도 묶어요
  if ((types.includes('증권') || types.includes('보험')) && !types.includes('금융')) types.push('금융');
  const uniq = [...new Set(types)];
  return uniq.length ? uniq : ['일반'];
}

// ── 경력 ──────────────────────────────────────────────
export function parseExperience(expText, title = '') {
  const t = `${expText || ''}`;
  const r = { expMin: null, expMax: null, expAny: false, newOnly: false };
  const range = (s) => s.match(/(\d{1,2})\s*[~\-–]\s*(\d{1,2})\s*년/);
  const up = (s) => s.match(/(\d{1,2})\s*년\s*(↑|이상|\+)/) || s.match(/경력\s*(\d{1,2})\s*년/);
  if (/무관/.test(t)) {
    r.expAny = true;
    r.expMin = 0;
  } else if (range(t)) {
    const m = range(t);
    r.expMin = +m[1];
    r.expMax = +m[2];
  } else if (/신입/.test(t) && /경력/.test(t)) {
    r.expMin = 0; // 신입·경력 모두 지원 가능
  } else if (up(t)) {
    r.expMin = +up(t)[1];
  } else if (/신입/.test(t)) {
    r.newOnly = true;
    r.expMin = 0;
    r.expMax = 0;
  }
  // 경력 정보가 애매하면 제목에서 다시 찾아요 (예: "(5~10년)", "3년 이상")
  if (r.expMin === null || (/^경력$/.test(t.trim()))) {
    const m = range(title) || null;
    if (m) {
      r.expMin = +m[1];
      r.expMax = +m[2];
    } else {
      const u = title.match(/(\d{1,2})\s*년\s*(↑|이상|\+)/);
      if (u) r.expMin = +u[1];
      else if (/경력/.test(t) || /경력/.test(title)) r.expMin = r.expMin ?? 1;
    }
  }
  return r;
}

// ── 날짜 ──────────────────────────────────────────────
const KST = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3);
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function parseDeadline(text, now = new Date()) {
  const t = text || '';
  const k = KST(now);
  const y = k.getUTCFullYear();
  const mo = k.getUTCMonth() + 1;
  const today = iso(y, mo, k.getUTCDate());
  if (!t) return { deadline: null, deadlineLabel: '' };
  if (/상시|채용시|수시/.test(t)) return { deadline: null, deadlineLabel: '상시채용' };
  if (/오늘\s?마감|^\s*\d{1,2}시\s?마감/.test(t)) return { deadline: today, deadlineLabel: '오늘마감' };
  if (/내일\s?마감/.test(t)) {
    const n = KST(new Date(now.getTime() + 864e5));
    return { deadline: iso(n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate()), deadlineLabel: '내일마감' };
  }
  const full = t.match(/(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (full) return { deadline: iso(+full[1], +full[2], +full[3]), deadlineLabel: '' };
  const md = t.match(/(\d{1,2})[./](\d{1,2})/);
  if (md) {
    const m = +md[1];
    const d = +md[2];
    const yr = m < mo - 2 ? y + 1 : y; // 12월에 보는 1월 마감은 내년
    return { deadline: iso(yr, m, d), deadlineLabel: '' };
  }
  return { deadline: null, deadlineLabel: t.slice(0, 12) };
}

export function parsePosted(text, now = new Date()) {
  const t = text || '';
  const k = KST(now);
  const y = k.getUTCFullYear();
  const mo = k.getUTCMonth() + 1;
  let m = t.match(/(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = t.match(/(\d{2})\/(\d{1,2})\/(\d{1,2})/); // 26/12/01
  if (m) return iso(2000 + +m[1], +m[2], +m[3]);
  m = t.match(/(\d{1,2})\/(\d{1,2})/);
  if (m) {
    const yr = +m[1] > mo ? y - 1 : y;
    return iso(yr, +m[1], +m[2]);
  }
  return null;
}

// ── 점수 (추천순 정렬용) ──────────────────────────────
export function scoreOf(it) {
  let s = 0;
  const cloud = it.domains.includes('cloud');
  if (it.role === 'diag') s += cloud ? 100 : 75;
  else if (it.role === 'manager') s += cloud ? 85 : 60;
  else s += cloud ? 45 : 25;
  if (it.companyTypes.some((t) => ['대기업', '금융', '증권', '보험'].includes(t))) s += 6;
  if (it.newOnly) s -= 30;
  return s;
}

export function classify(raw, now = new Date()) {
  const exp =
    raw.expMin !== undefined && raw.expMin !== null
      ? { expMin: raw.expMin, expMax: raw.expMax ?? null, expAny: raw.expMin === 0 && raw.expMax == null && /무관/.test(raw.expText), newOnly: false }
      : parseExperience(raw.expText, raw.title);
  const it = {
    ...raw,
    ...exp,
    ...parseDeadline(raw.deadlineText, now),
    postedAt: parsePosted(raw.postedText, now),
  };
  it.role = roleOf(it);
  it.domains = domainsOf(it);
  it.companyTypes = companyTypesOf(it);
  it.score = scoreOf(it);
  return it;
}

// ── 같은 공고 판별 ────────────────────────────────────
const CORP_ALIAS = [
  [/^에스케이/, 'sk'], [/^엘지/, 'lg'], [/^케이티/, 'kt'], [/^씨제이/, 'cj'], [/^엔에이치엔/, 'nhn'], [/^엔씨소프트|^nc$/, 'nc'],
  [/^지에스/, 'gs'], [/^에이치디/, 'hd'], [/^케이비/, 'kb'], [/^엔에이치/, 'nh'], [/^디비/, 'db'], [/^비엔케이/, 'bnk'],
  // IT 자회사 이름의 한글·영문 표기 맞추기 (신한디에스=신한DS, 엘지씨엔에스=LG CNS, 신세계아이앤씨=신세계I&C …)
  [/에스디에스$/, 'sds'], [/씨엔에스$/, 'cns'], [/에이엑스$/, 'ax'], [/아이앤씨$/, 'i&c'], [/디티에스$/, 'dts'], [/아이엔씨$/, 'inc'], [/디에스$/, 'ds'],
  [/^하나티아이$|^하나금융ti$/, '하나금융티아이'], [/^우리에프아이에스$/, '우리fis'],
];
export function companyKey(name) {
  let c = norm(name).toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^0-9a-z가-힣&]/g, '');
  for (const [re, to] of CORP_ALIAS) c = c.replace(re, to);
  return c;
}
const TITLE_NOISE = /채용|모집|공고|수시|마감|경력직|경력사원|경력|신입|정규직|계약직|인재|사원|담당자를|찾습니다|찾고\s?있어요|합니다|에서|및|\d{4}년|상시|급구|우대|대리급|과장급|차장급|이상/g;
export function titleTokens(title, company = '') {
  const co = companyKey(company);
  return (title || '')
    .toLowerCase()
    .replace(/\[[^\]]*\]|【[^】]*】/g, ' ')
    .replace(/\(([^)]*)\)/g, ' $1 ')
    .replace(TITLE_NOISE, ' ')
    .split(/[^0-9a-z가-힣+#]+/)
    .filter((w) => w.length >= 2 && w !== co && !co.includes(w))
    .filter((w, i, a) => a.indexOf(w) === i);
}
export function sameJob(a, b) {
  if (companyKey(a.company) !== companyKey(b.company)) return false;
  const ta = titleTokens(a.title, a.company);
  const tb = titleTokens(b.title, b.company);
  if (!ta.length || !tb.length) return ta.join() === tb.join();
  const A = new Set(ta);
  const inter = tb.filter((w) => A.has(w)).length;
  const jac = inter / (new Set([...ta, ...tb]).size);
  const contain = inter / Math.min(ta.length, tb.length);
  // 경력 범위가 서로 다르면 다른 포지션으로 봐요 (예: 3~5년 / 7년 이상)
  if (a.expMin != null && b.expMin != null && Math.abs(a.expMin - b.expMin) >= 3) return false;
  // 거의 같은 제목만 합쳐요 (괄호 속 '보안진단' 같은 구분어가 다르면 다른 포지션)
  return jac >= 0.8 || (contain === 1 && Math.abs(ta.length - tb.length) === 0);
}
export function dedupKey(it) {
  return `${companyKey(it.company)}|${titleTokens(it.title, it.company).join('-')}`;
}
