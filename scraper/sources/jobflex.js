// 기업 채용 사이트 (recruiter.co.kr 새 시스템: 하나은행, 신한은행, SGI서울보증, KT DS, 신세계아이앤씨 등)
// 각 회사 채용 사이트가 쓰는 공고 목록 요청(api-recruiter.recruiter.co.kr)을 사용해요.
import { eachKeyword } from '../http.js';
import { USER_AGENT } from '../config.js';

export const meta = { id: 'jobflex', name: '금융·IT 자회사 채용(하나·신한은행·SGI·KT DS·신세계I&C)', inhouse: true, links: [{ label: '하나은행', url: 'https://hanabank.recruiter.co.kr/career/home' }, { label: '신한은행', url: 'https://shinhan.recruiter.co.kr/career/home' }, { label: 'SGI서울보증', url: 'https://sgic.recruiter.co.kr/career/home' }, { label: 'KT DS', url: 'https://ktds.recruiter.co.kr/career/home' }, { label: '신세계아이앤씨', url: 'https://shinsegaeinc.recruiter.co.kr/career/home' }] };
// 회사 추가: recruiter.co.kr 를 쓰는 회사의 서브도메인과 이름
export const TENANTS = [
  { sub: 'hanabank', company: '하나은행' },
  { sub: 'sgic', company: 'SGI서울보증' },
  { sub: 'shinhan', company: '신한은행' },
  { sub: 'ktds', company: 'KT DS' },
  { sub: 'shinsegaeinc', company: '신세계아이앤씨' },
];
const API = 'https://api-recruiter.recruiter.co.kr';
const SEC = /보안|정보\s?보호|security|취약점|모의\s?해킹|침해|개인정보|IT\s?(부문|직군|분야)|디지털|전산/i;

function findList(o) {
  if (!o || typeof o !== 'object') return null;
  if (Array.isArray(o) && o.length && typeof o[0] === 'object' && ('positionSn' in o[0] || 'title' in o[0])) return o;
  for (const v of Object.values(o)) {
    const r = findList(v);
    if (r) return r;
  }
  return null;
}
const ymd = (s) => {
  const m = String(s || '').match(/(20\d{2})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
};

// 상세 JSON 안의 글(HTML 포함)을 모아서 텍스트로 만들어요
function jsonText(o, out = []) {
  if (typeof o === 'string') {
    if (o.length > 20) out.push(o.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '));
  } else if (o && typeof o === 'object') Object.values(o).forEach((v) => jsonText(v, out));
  return out.join('\n');
}

export function parse(json, t) {
  const list = (Array.isArray(json.list) ? json.list : findList(json)) || [];
  return list
    .filter((p) => SEC.test(p.title || ''))
    .map((p) => ({
      source: meta.id,
      sourceId: `${t.sub}-${p.positionSn}`,
      title: p.title,
      company: t.company,
      group: '',
      badge: '',
      url: `https://${t.sub}.recruiter.co.kr/career/jobs/${p.positionSn}`,
      location: '',
      expText: p.recruitmentType || '',
      deadlineText: ymd(p.endDateTime) || '상시채용',
      postedText: ymd(p.startDateTime),
      sectors: '',
    }));
}

export async function collect() {
  return eachKeyword(TENANTS.map((t) => t.company), async (name) => {
    const t = TENANTS.find((x) => x.company === name);
    // 채용 사이트는 요청마다 자기 도메인을 'prefix' 헤더로 보내서 어느 회사인지 알려요
    const host = `${t.sub}.recruiter.co.kr`;
    const headers = { 'User-Agent': USER_AGENT, 'Content-Type': 'application/json', Accept: 'application/json', Origin: `https://${host}`, Referer: `https://${host}/career/home`, prefix: host };
    const r = await fetch(`${API}/position/v1/jobflex`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ pageableRq: { page: 1, size: 100 }, filter: {} }),
      signal: AbortSignal.timeout(20000),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status} ${text.slice(0, 120)}`);
    const json = JSON.parse(text);
    const all = Array.isArray(json.list) ? json.list : findList(json);
    if (!all) throw new Error(`목록 형식을 알 수 없어요: ${text.slice(0, 150)}`);
    console.log(`  [jobflex] ${name}: 전체 ${all.length}건 · 첫 항목 ${JSON.stringify(all[0] || {}).slice(0, 200)}`);
    const items = parse(json, t);
    // 공고 상세(업무·자격요건)는 같은 API의 상세 요청으로 받아요
    for (const it of items) {
      try {
        const sn = it.sourceId.split('-').pop();
        const d = await fetch(`${API}/position/v2/jobflex/${sn}`, { headers, signal: AbortSignal.timeout(20000) });
        if (d.ok) it.detailText = jsonText(await d.json());
        const page = await fetch(it.url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
        if (page.status === 404) it.url = `https://${host}/career/home`;
      } catch {}
    }
    return items;
  });
}
