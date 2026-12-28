// 새 공고의 상세 페이지를 열어 본문 텍스트를 가져와요.
// 사람인/인크루트는 HTML을 바로 받고, 잡코리아는 화면을 그려야 내용이 보여서 헤드리스 브라우저를 써요.
import * as cheerio from 'cheerio';
import iconv from 'iconv-lite';
import { get, sleep } from './http.js';
import { USER_AGENT } from './config.js';

function htmlToText(html) {
  const $ = cheerio.load(html);
  $('script,style,noscript').remove();
  $('br,p,div,li,tr,h1,h2,h3,h4,h5,dt,dd,section,article').each((_, el) => $(el).append('\n'));
  return $('body').text().replace(/[ \t ]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

async function saraminText(job) {
  const id = job.id.split(':')[1];
  const html = await get(`https://www.saramin.co.kr/zf_user/jobs/relay/view-detail?rec_idx=${id}`);
  return htmlToText(html).slice(0, 8000);
}

// 브라우저가 설치되지 않아 화면을 그릴 수 없을 때 (공고 문제가 아님)
export class NoBrowserError extends Error {}

const decodeKr = (buf) => {
  const head = buf.subarray(0, 2000).toString('latin1');
  return /charset=["']?euc-kr/i.test(head) ? iconv.decode(buf, 'euc-kr') : buf.toString('utf8');
};

async function incruitText(job) {
  const no = job.id.split(':')[1];
  // 본문은 공고 페이지 안의 별도 프레임(jobpostcont.asp)에 있어요
  const body = await get(`https://job.incruit.com/s_common/jobpost/jobpostcont.asp?job=${no}`, { asBuffer: true })
    .then((b) => htmlToText(decodeKr(b)))
    .catch(() => '');
  let buf;
  try {
    buf = await get(job.url, { asBuffer: true });
  } catch {
    // job.incruit.com 이 오류(520)를 내면 인크루트 모바일 공고 페이지로 다시 시도해요
    buf = await get(`https://m.incruit.com/jobdb_info/jobpost.asp?job=${no}`, { asBuffer: true });
  }
  return `${body.slice(0, 6000)}\n${htmlToText(decodeKr(buf)).slice(0, 8000)}`.trim();
}

let browserPromise = null;
async function browser() {
  if (!browserPromise) {
    browserPromise = import('playwright')
      .then(({ chromium }) => chromium.launch({ headless: true }))
      .catch((e) => {
        console.log('  ! playwright 사용 불가:', e.message.split('\n')[0]);
        return null;
      });
  }
  return browserPromise;
}

async function renderedText(url, { trimStart, trimEnd } = {}) {
  const b = await browser();
  if (!b) throw new NoBrowserError('브라우저 없음');
  const ctx = await b.newContext({ userAgent: USER_AGENT, locale: 'ko-KR', viewport: { width: 1280, height: 1600 } });
  const page = await ctx.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2500);
    await page.mouse.wheel(0, 4000); // 아래쪽 상세요강이 늦게 뜨는 경우
    await page.waitForTimeout(1500);
    let text = '';
    for (const f of page.frames()) {
      try {
        text += '\n' + (await f.evaluate(() => document.body?.innerText || ''));
      } catch {}
    }
    if (trimStart) {
      const i = text.indexOf(trimStart);
      if (i >= 0) text = text.slice(i);
    }
    if (trimEnd) {
      const i = text.indexOf(trimEnd);
      if (i >= 0) text = text.slice(0, i);
    }
    return text.replace(/\n{2,}/g, '\n').slice(0, 9000);
  } finally {
    await ctx.close();
  }
}

// 대표 링크에서 글을 못 얻으면(예: 본문이 이미지인 기업 사이트) 합쳐진 다른 사이트 링크에서 읽어요
export async function fetchDetailText(job) {
  const text = await detailFrom(job).catch(() => '');
  if (text) return text;
  for (const l of job.links || []) {
    if (l.source === job.source || l.url === job.url) continue;
    const t = await detailFrom({ ...job, source: l.source, url: l.url }).catch(() => '');
    if (t) return t;
  }
  return '';
}

async function detailFrom(job) {
  switch (job.source) {
    case 'saramin':
      return saraminText(job);
    case 'incruit':
      return incruitText(job);
    case 'toss':
    case 'sk':
      return htmlToText(await get(job.url)).slice(0, 8000);
    case 'jobflex':
      return renderedText(job.url);
    case 'jobkorea':
      return renderedText(job.url, { trimStart: '총 1개의 포지션', trimEnd: '로그인하고 비슷한' });
    default:
      return '';
  }
}

export async function closeBrowser() {
  if (browserPromise) {
    const b = await browserPromise;
    if (b) await b.close();
  }
}

// 동시 실행 개수 제한
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const worker = async () => {
    while (i < items.length) {
      const idx = i++;
      try {
        out[idx] = await fn(items[idx], idx);
      } catch (e) {
        out[idx] = { error: e.message };
      }
      await sleep(700);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
