// LG Careers (LG 그룹 계열사 통합 채용)
// 채용 목록 화면이 쓰는 api.careers.lg.com 의 공고 목록 요청을 사용해요. 응답 형식이 바뀌면 실패로 표시돼요.
import { eachKeyword } from '../http.js';
import { USER_AGENT } from '../config.js';

export const meta = { id: 'lg', name: 'LG 채용', inhouse: true, links: [{ label: 'LG 채용', url: 'https://careers.lg.com/apply' }] };
const KEYWORDS = ['보안', '정보보호', 'Security'];
const API = 'https://api.careers.lg.com';

const pick = (o, keys) => {
  for (const k of keys) if (o[k] != null && o[k] !== '') return o[k];
  return '';
};
const ymd = (s) => {
  const m = String(s || '').match(/(20\d{2})[.\-/]?(\d{2})[.\-/]?(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
};

export function parse(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (data.status && data.status !== 'S') throw new Error(`목록 응답 상태 ${data.status}`);
  const list = data.data?.jobNoticeList || data.jobNoticeList || [];
  return list.map((d) => {
    const id = pick(d, ['jobNoticeId', 'jobNoticeNo', 'id']);
    return {
      source: meta.id,
      sourceId: String(id),
      title: pick(d, ['jobNoticeName', 'jobNoticeTitle', 'title', 'noticeName']),
      company: pick(d, ['companyName', 'companyNm', 'corpName']) || 'LG',
      group: 'LG 그룹',
      badge: '',
      url: `https://careers.lg.com/app/job/RetrieveJobNoticesDetail.rpi?jobNoticeId=${id}`,
      location: pick(d, ['workPlaceName', 'desireLocName', 'locationName', 'workArea']),
      expText: pick(d, ['careerName', 'careerTypeName', 'careerNm']),
      deadlineText: ymd(pick(d, ['postEndDate', 'endDate', 'recruitEndDate', 'postEndDt'])) || '상시채용',
      postedText: ymd(pick(d, ['postStartDate', 'startDate', 'recruitStartDate', 'postStartDt'])),
      sectors: pick(d, ['jobGroupName', 'jobName', 'hashTagText']),
    };
  }).filter((x) => x.title && x.sourceId);
}

export async function collect() {
  return eachKeyword(KEYWORDS, async (kw) => {
    const r = await fetch(`${API}/job/retrieveJobNoticesList`, {
      method: 'POST',
      headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/json', Accept: 'application/json', Origin: 'https://careers.lg.com', Referer: 'https://careers.lg.com/' },
      body: JSON.stringify({ lnbSearch: kw, hashTagText: '', recDate: 'POST_START_DATE', order: 'DESC', careerList: [], companyCodeList: [], desireLocList: [], jobGroupList: [] }),
      signal: AbortSignal.timeout(20000),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status} LG 목록`);
    const items = parse(text);
    if (!items.length) console.log(`  [lg] '${kw}' 0건 · ${text.slice(0, 300)}`);
    return items;
  });
}
