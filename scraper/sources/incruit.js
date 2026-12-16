import * as cheerio from 'cheerio';
import iconv from 'iconv-lite';
import { get, eachKeyword, eachPage } from '../http.js';

export const meta = { id: 'incruit', name: '인크루트', links: [{ label: '인크루트', url: 'https://search.incruit.com/list/search.asp?col=job&kw=%C1%A4%BA%B8%BA%B8%BE%C8', filtered: true }] };

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

// 인크루트 검색은 EUC-KR 인코딩을 써요.
const eucKr = (s) =>
  [...iconv.encode(s, 'euc-kr')]
    .map((b) => (b === 0x20 ? '+' : /[A-Za-z0-9]/.test(String.fromCharCode(b)) ? String.fromCharCode(b) : '%' + b.toString(16).toUpperCase().padStart(2, '0')))
    .join('');

export function parse(html) {
  const $ = cheerio.load(html);
  const out = [];
  $('ul.c_row').each((_, el) => {
    const $el = $(el);
    const id = $el.attr('jobno');
    const $a = $el.find('.cell_mid .cl_top a').first();
    const title = clean($a.text());
    if (!id || !title) return;
    const md = $el.find('.cell_mid .cl_md span').map((_, s) => clean($(s).text())).get();
    const last = $el.find('.cell_last .cl_btm span').map((_, s) => clean($(s).text())).get();
    out.push({
      source: meta.id,
      sourceId: id,
      title,
      company: clean($el.find('a.cpname').first().text()),
      group: clean($el.find('.cell_first .cl_btm').text()),
      badge: '',
      url: `https://job.incruit.com/jobdb_info/jobpost.asp?job=${id}`,
      location: md[0] || '',
      expText: md.find((t) => /신입|경력|무관/.test(t)) || '',
      sectors: clean($el.find('.cell_mid .cl_btm').text()),
      deadlineText: last.find((t) => !/등록/.test(t)) || '',
      postedText: last.find((t) => /등록/.test(t)) || '',
    });
  });
  return out;
}

export async function collect(keywords, { pages = 1 } = {}) {
  const seen = new Set();
  return eachKeyword(keywords, (kw) =>
    eachPage(async (page) => {
      const url = `https://search.incruit.com/list/search.asp?col=job&kw=${eucKr(kw)}${page > 1 ? `&startno=${(page - 1) * 30}` : ''}`;
      const buf = await get(url, { asBuffer: true });
      return parse(iconv.decode(buf, 'euc-kr'));
    }, { pages, seen })
  );
}
