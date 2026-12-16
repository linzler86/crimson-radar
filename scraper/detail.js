// 공고 상세 텍스트 → 요약(주요업무 / 자격요건 / 우대사항 / 스킬 / 급여 / 근무지 / 마감 / 기업정보)

const HEADS = {
  duties: /^(?:[^\w가-힣]*)(주요\s?업무|담당\s?업무|업무\s?내용|수행\s?업무|직무\s?내용|하는\s?일|이런\s?업무|이\s?포지션은|합류하면|합류하시면|responsibilities|what\s+you('|’)?ll\s+do|key\s+responsibilities|role)/i,
  requirements: /^(?:[^\w가-힣]*)(자격\s?요건|지원\s?자격|자격\s?사항|필수\s?(요건|사항|역량|조건)|필요\s?역량|요구\s?(역량|사항)|이런\s?분을\s?찾|이런\s?분들을\s?찾|requirements|qualifications|must\s?have|minimum)/i,
  preferred: /^(?:[^\w가-힣]*)(우대\s?사항|우대\s?조건|우대\s?요건|우대|이런\s?분이면\s?더|이런\s?분이라면\s?더|더\s?좋아요|preferred|nice\s?to\s?have|bonus|plus)/i,
};
// 다른 섹션이 시작되는 줄 (여기서 현재 섹션을 끊어요)
const STOP = /^(?:[^\w가-힣]*)(근무\s?조건|근무\s?환경|근무\s?형태|근무\s?지|근무\s?시간|고용\s?형태|급여|연봉|복지|혜택|복리\s?후생|채용\s?절차|전형\s?절차|채용\s?단계|전형|합류\s?여정|지원서|제출\s?서류|접수|유의\s?사항|꼭\s?확인|기타\s?사항|참고\s?사항|회사\s?소개|기업\s?정보|기업\s?소개|about\s?us|모집\s?(분야|부문|인원)|benefits|process|hiring|지원\s?방법|인원|학력|직급|직책|마감일|시작일|접수\s?기간|인사\s?담당|스킬|기본\s?우대|대표\s?이미지|근무지\s?주소|노출지역|업종|직종|키워드)/i;

const BULLET = /^[\s•·∙●○◦▪▫■□◆◇▶▷►✔✓☑✅➤➢→\-–—*※#>]+|^\d{1,2}[.)]\s+|^[가-하][.)]\s+/;
const clean = (s) => s.replace(BULLET, '').replace(/\s+/g, ' ').trim();

function normalizeText(t) {
  return (t || '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    // 한 줄로 붙은 글머리표를 줄바꿈으로 나눠요
    .replace(/\s*([•●▪■◆▶►✔✓☑➤])\s*/g, '\n$1 ')
    .replace(/(📋|🏠|🎁|🚀|🛎️|✅|📌|💡|🔥|👉|📍|💼|🙌|✨)/g, '\n$1')
    .replace(/\n{2,}/g, '\n');
}

function headingOf(line) {
  if (line.length > 60) return null;
  for (const [k, re] of Object.entries(HEADS)) if (re.test(line)) return k;
  // "이런 분들을 찾고 있어요 (자격 요건)" 같은 괄호 표기
  const p = line.match(/\(([^)]+)\)\s*$/);
  if (p) for (const [k, re] of Object.entries(HEADS)) if (re.test(p[1])) return k;
  return null;
}

// 헤더 줄에 내용이 같이 붙어 있으면 (예: "자격요건• 경력 5년 이상") 뒷부분을 첫 항목으로
function headTail(line) {
  const m = line.match(/^(?:[^\w가-힣]*)(?:주요\s?업무|담당\s?업무|자격\s?요건|지원\s?자격|우대\s?사항|우대\s?조건)\s*[:：]?\s*(.+)$/);
  return m && m[1].length > 3 ? m[1] : null;
}

export function extractSections(text) {
  const lines = normalizeText(text).split('\n').map((l) => l.trim()).filter(Boolean);
  const out = { duties: [], requirements: [], preferred: [] };
  let cur = null;
  for (const line of lines) {
    const h = headingOf(line);
    if (h) {
      cur = h;
      const tail = headTail(line);
      if (tail) out[cur].push(clean(tail));
      continue;
    }
    if (cur && STOP.test(line) && line.length < 40) {
      cur = null;
      continue;
    }
    if (!cur) continue;
    const c = clean(line);
    if (c.length < 2 || c.length > 220) continue;
    if (/^(우대합니다|입니다|있습니다)$/.test(c)) continue;
    if (out[cur].length < 12) out[cur].push(c.length > 160 ? c.slice(0, 157) + '…' : c);
  }
  // 우대사항의 기본 문구(보훈/장애인)는 빼요
  out.preferred = out.preferred.filter((p) => !/^(장애인|보훈|국가유공|취업보호)/.test(p));
  return out;
}

// 잡코리아 상세 화면처럼 "키\n값" 형태의 요약 블록
function kv(lines, key) {
  const i = lines.findIndex((l) => l.replace(/\s/g, '') === key.replace(/\s/g, ''));
  return i >= 0 && lines[i + 1] ? lines[i + 1] : '';
}
function block(lines, startKey, stopRe) {
  const i = lines.findIndex((l) => l.replace(/\s/g, '') === startKey);
  if (i < 0) return [];
  const out = [];
  for (let j = i + 1; j < lines.length && out.length < 15; j++) {
    if (stopRe.test(lines[j])) break;
    out.push(lines[j]);
  }
  return out;
}

export function extractFacts(text) {
  const raw = normalizeText(text);
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  const facts = {};

  // 급여
  let sal = kv(lines, '급여') || (raw.match(/(?:급여|연봉)\s*(?:조건)?\s*[:：]\s*([^\n•]{2,50})/) || [])[1] || '';
  sal = sal.replace(/\s+/g, ' ').trim();
  if (sal && !/^(정보|협상|콘텐츠)$/.test(sal)) facts.salaryText = sal.slice(0, 50);

  // 근무지 주소
  let addr =
    kv(lines, '근무지주소') ||
    kv(lines, '근무지역') ||
    kv(lines, '근무지') ||
    (raw.match(/근무지\s?주소\s*[:：]?\s*(?:\(\d{5}\)\s*)?([^\n]{4,80})/) || [])[1] ||
    (raw.match(/근무\s?(?:지|장소|위치)\s*[:：]\s*([^\n•]{4,80})/) || [])[1] ||
    (raw.match(/근무지(?:는|역은)?\s+([^\n]{4,60}?)(?:입니다|이에요|예요)/) || [])[1] ||
    '';
  addr = addr.replace(/지도보기.*/, '').replace(/^\(\d{5}\)\s*/, '').trim();
  if (addr) facts.address = addr.slice(0, 80);

  // 마감일
  const dl = kv(lines, '마감일') || (raw.match(/마감일\s*[:：]?\s*(20\d{2}[.\-/]\d{1,2}[.\-/]\d{1,2})/) || [])[1] || '';
  if (dl) facts.deadlineText = dl;

  // 잡코리아 스킬 / 우대조건
  const skills = block(lines, '스킬', /^(우대조건|근무\s?조건|기본우대)$/);
  if (skills.length) facts.skills = skills.filter((s) => s.length < 30);
  const pref = block(lines, '우대조건', /^(근무\s?조건|근무시간|근무지주소|접수기간)/).filter((s) => !/^(기본우대|장애인|보훈)/.test(s));
  if (pref.length) facts.preferredShort = pref.flatMap((p) => p.split(/,\s*/)).filter((p) => p && !/^(장애인|보훈대상자|관련 학과 전공자|유관업무 경력자)$/.test(p)).slice(0, 10);

  // 기업 정보
  const kind = kv(lines, '기업구분');
  if (kind) facts.companyKind = kind;
  const size = kv(lines, '사원수');
  if (size) facts.companySize = size;
  const avg = raw.match(/평균\s?연봉\s*[:：]?\s*([\d,]{3,6})\s*만\s?원/);
  if (avg) facts.companyAvgSalary = +avg[1].replace(/,/g, '');
  return facts;
}

// 제목 없이 기사처럼 풀어 쓴 본문(인크루트)에서 문장 단위로 뽑기
const PROSE = {
  preferred: /우대|있으면\s?(?:좋|유리)|가점/,
  requirements: /자격|지원\s?(?:가능|대상)|경력\s?\d+\s?년|\d+\s?년\s?이상|필수|요구(?!\s?사항)|갖춘|보유한|경험이\s?있/,
  duties: /주요\s?업무|담당\s?업무|업무를|업무는|담당(?:하게|한다|할)|수행(?:하게|한다|할)|맡게|맡는|역할/,
};
export function extractProse(text) {
  const out = { duties: [], requirements: [], preferred: [] };
  const sentences = (text || '').replace(/\s+/g, ' ').split(/(?<=[다요]\.)\s+/).map((x) => x.trim());
  for (const line of sentences) {
    if (line.length < 20 || line.length > 400 || !/[다요]\.$/.test(line)) continue;
    if (/채용을 진행한다|접수|전형|제출|복지|복리|휴가|마감|홈페이지/.test(line)) continue;
    // '업무를 맡게 되며 … 요구사항 설계' 같은 문장은 자격이 아니라 업무예요
    const k = !PROSE.preferred.test(line) && /업무(?:를|도|까지)?\s?(?:함께\s?)?(?:맡|수행|담당)/.test(line) ? 'duties' : Object.keys(PROSE).find((x) => PROSE[x].test(line));
    if (k && out[k].length < 5) out[k].push(line.length > 200 ? line.slice(0, 197) + '…' : line);
  }
  return out;
}

export function summarizeDetail(text) {
  if (!text || text.length < 30) return { hasDetail: false };
  let sec = extractSections(text);
  if (!sec.duties.length && !sec.requirements.length) {
    const prose = extractProse(text);
    if (prose.duties.length || prose.requirements.length) sec = { ...prose, preferred: sec.preferred.length ? sec.preferred : prose.preferred };
  }
  const facts = extractFacts(text);
  if (!sec.preferred.length && facts.preferredShort) sec.preferred = facts.preferredShort;
  delete facts.preferredShort;
  const hasDetail = !!(sec.duties.length || sec.requirements.length || sec.preferred.length || facts.skills?.length);
  return { hasDetail, ...sec, ...facts };
}
