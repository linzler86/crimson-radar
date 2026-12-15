// SK Careers (SK 그룹 계열사 통합 채용)
// 채용 목록 화면이 쓰는 목록 요청(/Recruit/GetRecruitList)을 그대로 사용해요. 페이지를 먼저 열어 세션 쿠키를 받아요.
import { eachKeyword, sleep } from '../http.js';
import { USER_AGENT } from '../config.js';

export const meta = { id: 'sk', name: 'SK 채용', inhouse: true, links: [{ label: 'SK 채용', url: 'https://www.skcareers.com/Recruit?SearchText=%EB%B3%B4%EC%95%88', filtered: true }] };
const KEYWORDS = ['보안', '정보보호', 'Security'];
const BASE = 'https://www.skcareers.com';

const ymd = (s) => {
  const m = String(s || '').match(/(20\d{2})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
};

export function parse(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data.success) throw new Error('목록 요청이 거절됐어요');
  return (data.list || []).map((d) => ({
    source: meta.id,
    sourceId: String(d.noticeID),
    title: d.title,
    company: d.corpName || 'SK',
    group: 'SK 그룹',
    badge: '',
    url: `${BASE}/Recruit/Detail/${d.noticeID}`,
    location: d.workingArea || '',
    expText: d.recruitType || '',
    deadlineText: ymd(d.end) || '상시채용',
    postedText: ymd(d.start),
    sectors: d.jobRole || '',
  }));
}

let cookie = null;
async function session() {
  if (cookie !== null) return cookie;
  const r = await fetch(`${BASE}/Recruit`, { headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'ko-KR,ko;q=0.9' }, signal: AbortSignal.timeout(20000) });
  cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
  await r.text();
  return cookie;
}

export async function collect() {
  return eachKeyword(KEYWORDS, async (kw) => {
    const c = await session();
    const body = new URLSearchParams({ sort: '2', searchText: encodeURIComponent(kw), corpCode: '', jobRole: '', recruitType: '', workingType: '', workingRegion: '' });
    const r = await fetch(`${BASE}/Recruit/GetRecruitList`, {
      method: 'POST',
      body,
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Referer: `${BASE}/Recruit`,
        Origin: BASE,
        Cookie: c,
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status} SK 목록`);
    await sleep(300);
    return parse(await r.text());
  });
}
