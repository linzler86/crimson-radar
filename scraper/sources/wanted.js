import { get, eachKeyword } from '../http.js';

export const meta = { id: 'wanted', name: '원티드', links: [{ label: '원티드', url: 'https://www.wanted.co.kr/search?query=%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88', filtered: true }] };

export function parse(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  return (data.data || []).map((p) => {
    const from = Number.isFinite(p.annual_from) ? p.annual_from : null;
    const to = Number.isFinite(p.annual_to) ? p.annual_to : null;
    let expText = '';
    if (from === 0 && (to === null || to >= 50)) expText = '경력무관';
    else if (from !== null && to !== null && to < 50) expText = `경력 ${from}~${to}년`;
    else if (from !== null) expText = `경력 ${from}년↑`;
    return {
      source: meta.id,
      sourceId: String(p.id),
      title: (p.position || '').trim(),
      company: (p.company?.name || '').trim(),
      url: `https://www.wanted.co.kr/wd/${p.id}`,
      location: p.address?.location || '',
      expText,
      expMin: from,
      expMax: to !== null && to < 50 ? to : null,
      deadlineText: p.due_time || '',
      postedText: '',
      sectors: '',
      badge: '',
      group: '',
    };
  });
}

export async function collect(keywords) {
  return eachKeyword(keywords, async (kw) => {
    const url =
      'https://www.wanted.co.kr/api/chaos/search/v1/position?country=all&years=-1&sort=job.latest_order&limit=20&offset=0&query=' +
      encodeURIComponent(kw);
    return parse(await get(url, { headers: { Accept: 'application/json' } }));
  });
}
