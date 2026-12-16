import * as cheerio from 'cheerio';
import { get, eachKeyword, eachPage } from '../http.js';

export const meta = { id: 'jobkorea', name: '잡코리아', links: [{ label: '잡코리아', url: 'https://www.jobkorea.co.kr/Search/?stext=%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88', filtered: true }] };

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

export function parse(html) {
  const $ = cheerio.load(html);
  const out = [];
  const seen = new Set();
  $('a[href*="/Recruit/GI_Read/"]').each((_, a) => {
    const m = ($(a).attr('href') || '').match(/GI_Read\/(\d+)/);
    if (!m || seen.has(m[1])) return;
    // 공고 하나를 감싸는 카드 찾기
    const $card = $(a).closest('div.flex.w-full.gap-5');
    if (!$card.length) return;
    const id = m[1];
    const title = clean($card.find('span.text-typo-b1-18').first().text());
    if (!title) return;
    seen.add(id);
    const chips = $card.find('span.text-typo-b4-14').map((_, s) => clean($(s).text())).get();
    const smalls = $card.find('span.text-typo-c1-13').map((_, s) => clean($(s).text())).get();
    const expText = smalls.find((t) => /신입|경력|무관/.test(t)) || '';
    out.push({
      source: meta.id,
      sourceId: id,
      title,
      company: clean($card.find('span.text-typo-b2-16').first().text()),
      group: clean($card.find('span.text-typo-c3-11').first().text()),
      badge: clean($card.find('span.text-brand-primary').first().text()),
      url: `https://www.jobkorea.co.kr/Recruit/GI_Read/${id}`,
      location: chips[0] || '',
      sectors: chips.slice(1).join(', '),
      expText,
      deadlineText: smalls.find((t) => /마감|상시|채용시/.test(t)) || '',
      postedText: smalls.find((t) => /등록/.test(t)) || '',
    });
  });
  return out;
}

export async function collect(keywords, { pages = 1 } = {}) {
  const seen = new Set();
  return eachKeyword(keywords, (kw) =>
    eachPage(async (page) => {
      const url = `https://www.jobkorea.co.kr/Search/?tabType=recruit&stext=${encodeURIComponent(kw)}${page > 1 ? `&Page_No=${page}` : ''}`;
      return parse(await get(url));
    }, { pages, seen })
  );
}
