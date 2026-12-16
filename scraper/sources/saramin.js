import * as cheerio from 'cheerio';
import { get, eachKeyword, eachPage } from '../http.js';

export const meta = { id: 'saramin', name: '사람인', links: [{ label: '사람인', url: 'https://www.saramin.co.kr/zf_user/search/recruit?searchword=%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88', filtered: true }] };

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

export function parse(html) {
  const $ = cheerio.load(html);
  const out = [];
  $('.item_recruit').each((_, el) => {
    const $el = $(el);
    const id = $el.attr('value');
    const $a = $el.find('h2.job_tit a').first();
    const title = clean($a.attr('title') || $a.text());
    if (!id || !title) return;
    const conds = $el.find('.job_condition > span').map((_, s) => clean($(s).text())).get();
    const expText = conds.find((c) => /신입|경력|무관/.test(c)) || '';
    out.push({
      source: meta.id,
      sourceId: id,
      title,
      company: clean($el.find('.corp_name a').first().text()),
      url: `https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx=${id}`,
      location: conds[0] || '',
      expText,
      deadlineText: clean($el.find('.job_date .date').text()),
      postedText: clean($el.find('.job_sector .job_day').text()),
      sectors: clean($el.find('.job_sector').clone().find('.job_day').remove().end().text()),
      badge: '',
      group: '',
    });
  });
  return out;
}

export async function collect(keywords, { pages = 1 } = {}) {
  const seen = new Set();
  return eachKeyword(keywords, (kw) =>
    eachPage(async (page) => {
      const url =
        `https://www.saramin.co.kr/zf_user/search/recruit?searchType=search&recruitPageCount=40&recruitSort=reg_dt&recruitPage=${page}&searchword=` +
        encodeURIComponent(kw);
      return parse(await get(url));
    }, { pages, seen })
  );
}
