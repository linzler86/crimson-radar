// Greenhouse 공개 채용 API(공식 문서화된 공개 API)를 쓰는 기업들
// 보드 이름이 확실하지 않은 곳은 후보를 순서대로 시도하고, 되는 것만 써요.
import { get, eachKeyword } from '../http.js';

export const meta = { id: 'greenhouse', name: '기업 채용(쿠팡·당근)', inhouse: true, links: [{ label: '쿠팡', url: 'https://www.coupang.jobs/kr/jobs/?search=security', filtered: true }, { label: '당근', url: 'https://careers.daangn.com/jobs/?query=%EB%B3%B4%EC%95%88', filtered: true }] };

const BOARDS = [
  { company: '쿠팡', group: '쿠팡', slugs: ['coupang'] },
  { company: '당근마켓', group: '당근', slugs: ['daangn', 'karrot'] },
];
const SEC = /보안|정보\s?보호|security|취약점|모의\s?해킹|침해|privacy|개인정보|red\s?team|penetration|appsec|cloud\s?sec/i;

const unescapeHtml = (s) =>
  (s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
const strip = (html) =>
  unescapeHtml(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d|ul)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

// 국내 근무만 (해외 법인 공고, 물리보안·손실방지 공고 제외)
const KOREA = /seoul|서울|korea|한국|판교|pangyo|songpa|송파|성남|seongnam|incheon|인천|busan|부산|대전|daejeon|remote/i;
const NOT_INFOSEC = /물류\s?보안|손실\s?방지|loss\s?prevention|corporate\s?security|physical|global\s?security\b(?!.*engineer)/i;

export function parse(json, board) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return (data.jobs || [])
    .filter((j) => SEC.test(j.title || '') && !NOT_INFOSEC.test(j.title || ''))
    .filter((j) => !j.location?.name || KOREA.test(j.location.name))
    .map((j) => {
      const body = strip(j.content);
      // 토스는 공고 본문에 "토스뱅크 소속"처럼 계열사가 적혀 있어요
      const aff = body.match(/(토스[가-힣]*)\s?소속/);
      return {
        source: meta.id,
        sourceId: String(j.id),
        title: (j.title || '').trim(),
        company: aff && aff[1] !== '토스' ? `${aff[1]}(토스)` : board.company,
        group: board.group,
        badge: '',
        url: j.absolute_url,
        location: j.location?.name || '',
        expText: '',
        deadlineText: '상시채용',
        postedText: (j.first_published || j.updated_at || '').slice(0, 10),
        sectors: (j.departments || []).map((d) => d.name).join(', '),
        detailText: body,
      };
    });
}

export async function collect() {
  return eachKeyword(BOARDS.map((b) => b.company), async (name) => {
    const board = BOARDS.find((b) => b.company === name);
    let lastErr;
    for (const slug of board.slugs) {
      try {
        const json = await get(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`, { headers: { Accept: 'application/json' } });
        return parse(json, board);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  });
}
