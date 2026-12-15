// 네이버 채용 사이트 (네이버 + 계열사: 네이버클라우드, 네이버파이낸셜, 라인 등)
// recruit.navercorp.com 공고 목록 화면이 쓰는 목록 데이터를 읽어요. 형식이 바뀌면 이 사이트만 실패로 표시돼요.
import { get, eachKeyword } from '../http.js';

export const meta = { id: 'naver', name: '네이버 채용', inhouse: true };
const KEYWORDS = ['보안', 'Security'];
const SEC = /보안|정보\s?보호|security|취약점|모의\s?해킹|침해|privacy|개인정보/i;

const ymd = (s) => {
  const m = String(s || '').match(/(20\d{2})[.\-]?(\d{2})[.\-]?(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
};

export function parse(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  const list = data.list || data.data || [];
  return list
    .filter((j) => SEC.test(j.annoSubject || ''))
    .map((j) => ({
      source: meta.id,
      sourceId: String(j.annoId),
      title: (j.annoSubject || '').trim(),
      company: j.sysCompanyCdNm || '네이버',
      group: '네이버',
      badge: '',
      url: `https://recruit.navercorp.com/rcrt/view.do?annoId=${j.annoId}`,
      location: j.workAreaCdNm || '',
      expText: j.entTypeCdNm || '',
      deadlineText: ymd(j.endYmdTime) || (j.endYmdTime ? '' : '상시채용'),
      postedText: ymd(j.staYmdTime),
      sectors: [j.subJobCdNm, j.jobDetailLink ? '' : ''].filter(Boolean).join(', '),
    }));
}

export async function collect() {
  return eachKeyword(KEYWORDS, async (kw) => {
    const url =
      'https://recruit.navercorp.com/rcrt/loadJobList.do?annoId=&sw=' +
      encodeURIComponent(kw) +
      '&subJobCdArr=&sysCompanyCdArr=&empTypeCdArr=&entTypeCdArr=&workAreaCdArr=&firstIndex=0';
    const text = await get(url, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });
    if (!text.trim().startsWith('{')) throw new Error('목록 형식이 바뀌었어요');
    const json = JSON.parse(text);
    const items = parse(json);
    if (!items.length) {
      const keys = Object.keys(json).join(',');
      const sample = JSON.stringify(json).slice(0, 300);
      console.log(`  [naver] '${kw}' 0건 · keys=${keys} · ${sample}`);
    }
    return items;
  });
}
