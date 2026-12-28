// 대기업·금융 IT 자회사 채용 사이트 (recruiter.co.kr 예전 시스템: 하나금융티아이, 신한DS)
// 각 회사 채용 사이트의 공고 목록 화면이 쓰는 공개 목록 요청(/app/jobnotice/list.json)을 그대로 써요.
import { eachKeyword } from '../http.js';
import { USER_AGENT } from '../config.js';

export const meta = {
  id: 'recruiter',
  name: 'IT 자회사 채용(하나금융티아이·신한DS)',
  inhouse: true,
  links: [
    { label: '하나금융티아이', url: 'https://hanati.recruiter.co.kr/app/jobnotice/list' },
    { label: '신한DS', url: 'https://shinhands.recruiter.co.kr/app/jobnotice/list' },
  ],
};
// 회사 추가: 같은 예전 시스템을 쓰는 회사의 서브도메인과 이름 (새 시스템이면 jobflex.js)
export const TENANTS = [
  { sub: 'hanati', company: '하나금융티아이', group: '하나금융그룹' },
  { sub: 'shinhands', company: '신한DS', group: '신한금융그룹' },
];
const SEC = /보안|정보\s?보호|security|취약점|모의\s?해킹|침해|개인정보|레드팀|관제/i;

const ymd = (d) => {
  if (!d) return '';
  const t = typeof d === 'object' ? d.time : Date.parse(d);
  if (!t) return '';
  return new Date(t + 9 * 3600e3).toISOString().slice(0, 10); // 한국 시간 날짜
};

export function parse(json, t) {
  const list = Array.isArray(json?.list) ? json.list : [];
  return list
    .filter((p) => p.receiptState !== '접수마감' && SEC.test(`${p.jobnoticeName || ''} ${p.recruitClassName || ''}`))
    .map((p) => ({
      source: meta.id,
      sourceId: `${t.sub}-${p.jobnoticeSn}`,
      title: p.jobnoticeName,
      company: t.company,
      group: t.group,
      badge: '',
      url: `https://${t.sub}.recruiter.co.kr/app/jobnotice/view?systemKindCode=${p.systemKindCode || 'MRS2'}&jobnoticeSn=${p.jobnoticeSn}`,
      location: '',
      expText: p.recruitClassName && /신입/.test(p.recruitClassName) ? '신입' : /경력/.test(p.jobnoticeName || '') ? '경력' : '',
      // 제목이 '~채용 시 마감'이어도 사이트의 접수 마감일이 실제 마감이에요
      deadlineText: ymd(p.applyEndDate) || '상시채용',
      postedText: ymd(p.applyStartDate),
      sectors: p.recruitClassName || '',
    }));
}

const htmlText = (html) =>
  html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

export async function collect() {
  return eachKeyword(TENANTS.map((t) => t.company), async (name) => {
    const t = TENANTS.find((x) => x.company === name);
    const base = `https://${t.sub}.recruiter.co.kr`;
    const r = await fetch(`${base}/app/jobnotice/list.json`, {
      method: 'POST',
      headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: `${base}/app/jobnotice/list` },
      body: 'pageSize=50&currentPage=1',
      signal: AbortSignal.timeout(20000),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status} ${text.slice(0, 120)}`);
    const json = JSON.parse(text);
    if (!Array.isArray(json.list)) throw new Error(`목록 형식을 알 수 없어요: ${text.slice(0, 150)}`);
    const items = parse(json, t);
    console.log(`  [recruiter] ${name}: 전체 ${json.list.length}건 · 보안 ${items.length}건`);
    // 상세 화면: 신한DS 등은 본문이 이미지라 글이 거의 없어요. 그때는 같은 공고의 플랫폼 원문과 합쳐져 요약돼요.
    // 상세 화면이 안 열릴 때만 공고 목록 화면으로 연결해요.
    for (const it of items) {
      try {
        const v = await fetch(it.url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
        const body = v.ok ? htmlText(await v.text()) : '';
        if (body.length > 600) it.detailText = body.slice(0, 20000);
        if (!v.ok) it.url = `${base}/app/jobnotice/list`;
        console.log(`    상세 ${it.sourceId}: ${v.status} · ${body.length}자`);
      } catch {
        it.url = `${base}/app/jobnotice/list`;
      }
    }
    return items;
  });
}
