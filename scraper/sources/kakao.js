// 카카오 채용 사이트 (카카오 + 공동체: 카카오페이, 카카오모빌리티, 카카오엔터프라이즈 등)
// careers.kakao.com 이 화면에 쓰는 공개 공고 목록 데이터를 읽어요. 업무·자격요건이 함께 들어 있어요.
import { get, eachKeyword, sleep } from '../http.js';

export const meta = { id: 'kakao', name: '카카오 채용', inhouse: true, links: [{ label: '카카오 채용', url: 'https://careers.kakao.com/jobs?company=ALL&keyword=%EB%B3%B4%EC%95%88&page=1', filtered: true }] };
const KEYWORDS = ['보안', '정보보호', 'Security'];
const SEC = /보안|정보\s?보호|security|취약점|모의\s?해킹|침해|privacy|개인정보/i;

const strip = (html) =>
  (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

export function parse(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return (data.jobList || [])
    .filter((j) => !j.closeFlag && SEC.test(j.jobOfferTitle || ''))
    .map((j) => {
      const company = (j.companyName || '카카오').replace(/^\s*\(주\)|㈜/g, '').trim();
      const title = (j.jobOfferTitle || '').trim();
      const body = [
        '주요 업무', strip(j.workContentDesc),
        '자격 요건', strip(j.qualification),
        '근무지 : ' + (j.locationName || ''),
      ].join('\n');
      return {
        source: meta.id,
        sourceId: String(j.realId),
        title,
        company: company.startsWith('카카오') ? company : `카카오 ${company}`,
        group: '카카오 공동체',
        badge: '',
        url: `https://careers.kakao.com/jobs/${j.realId}`,
        location: j.locationName || '',
        expText: /신입/.test(j.employeeTypeName || '') ? '신입' : '',
        deadlineText: j.endDate ? String(j.endDate).slice(0, 10) : '상시채용',
        postedText: j.regDate ? String(j.regDate).slice(0, 10) : '',
        sectors: [j.jobPartName, j.jobTypeName].filter(Boolean).join(', '),
        detailText: body,
      };
    });
}

export async function collect() {
  return eachKeyword(KEYWORDS, async (kw) => {
    const out = [];
    for (let page = 1; page <= 3; page++) {
      const url = `https://careers.kakao.com/public/api/job-list?part=TECHNOLOGY&company=ALL&keyword=${encodeURIComponent(kw)}&page=${page}`;
      const json = JSON.parse(await get(url, { headers: { Accept: 'application/json' } }));
      out.push(...parse(json));
      if (!json.totalPage || page >= json.totalPage) break;
      await sleep(800);
    }
    return out;
  });
}
