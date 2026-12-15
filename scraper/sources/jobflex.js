// 금융사 채용 사이트 (마이다스 recruiter.co.kr 기반: 하나은행, SGI서울보증 등)
// 각 회사 채용 사이트가 쓰는 공고 목록 요청(api-recruiter.recruiter.co.kr)을 사용해요.
import { eachKeyword } from '../http.js';
import { USER_AGENT } from '../config.js';

export const meta = { id: 'jobflex', name: '금융사 채용(하나은행·SGI서울보증)', inhouse: true };
// 회사 추가: recruiter.co.kr 를 쓰는 회사의 서브도메인과 이름
export const TENANTS = [
  { sub: 'hanabank', company: '하나은행' },
  { sub: 'sgic', company: 'SGI서울보증' },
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

export function parse(json, t) {
  const list = findList(json) || [];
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
    const r = await fetch(`${API}/position/v1/jobflex`, {
      method: 'POST',
      headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/json', Accept: 'application/json', Origin: `https://${t.sub}.recruiter.co.kr`, Referer: `https://${t.sub}.recruiter.co.kr/career/home` },
      body: JSON.stringify({ pageableRq: { page: 1, size: 100 }, filter: {} }),
      signal: AbortSignal.timeout(20000),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status} ${text.slice(0, 120)}`);
    const json = JSON.parse(text);
    const all = findList(json);
    if (!all) throw new Error(`목록 형식을 알 수 없어요: ${text.slice(0, 150)}`);
    console.log(`  [jobflex] ${name}: 전체 ${all.length}건`);
    return parse(json, t);
  });
}
