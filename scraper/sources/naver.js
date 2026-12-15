// 네이버 채용 사이트 (네이버 + 계열사: 네이버클라우드, 네이버파이낸셜, 라인 등)
// recruit.navercorp.com 공고 목록 화면이 쓰는 목록 데이터를 읽어요. 형식이 바뀌면 이 사이트만 실패로 표시돼요.
import { get, eachKeyword } from '../http.js';

export const meta = { id: 'naver', name: '네이버 채용', inhouse: true, links: [{ label: '네이버 채용', url: 'https://recruit.navercorp.com/rcrt/list.do?sw=%EB%B3%B4%EC%95%88', filtered: true }] };
// 검색어를 넣으면 빈 결과가 와서, 전체 목록을 받은 뒤 보안 공고만 골라요
const KEYWORDS = [''];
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
    const all = [];
    for (let first = 0; first < 300; first += 10) {
    const url =
      'https://recruit.navercorp.com/rcrt/loadJobList.do?annoId=&sw=' +
      encodeURIComponent(kw) +
      '&subJobCdArr=&sysCompanyCdArr=&empTypeCdArr=&entTypeCdArr=&workAreaCdArr=&firstIndex=' + first;
    const text = await get(url, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });
    if (!text.trim().startsWith('{')) throw new Error('목록 형식이 바뀌었어요');
    const json = JSON.parse(text);
    const items = parse(json);
    if (first === 0) console.log(`  [naver] 전체 ${json.totalSize ?? '?'}건 중 보안 공고 ${items.length}건 (result=${json.result})`);
    all.push(...items);
    if (!(json.list || []).length || first + 10 >= (json.totalSize || 0)) break;
    }
    return all;
  });
}
