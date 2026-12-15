// 채용 사이트 구조 진단 (공개 페이지만 GET). 결과는 Actions 로그로 확인.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TARGETS = (process.env.PROBE_URLS || '').split(/\s+/).filter(Boolean);

async function get(url) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9', Accept: 'text/html,application/json,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const buf = Buffer.from(await r.arrayBuffer());
    let text = buf.toString('utf8');
    if (/charset=["']?euc-kr/i.test(text.slice(0, 3000)) || /euc-kr/i.test(r.headers.get('content-type') || '')) {
      text = new TextDecoder('euc-kr').decode(buf);
    }
    return { url, final: r.url, status: r.status, ct: r.headers.get('content-type'), len: text.length, ms: Date.now() - t0, text };
  } catch (e) {
    return { url, status: 'ERR', err: `${e.message} ${e.cause?.code || ''}`, text: '' };
  }
}

const uniq = (a) => [...new Set(a)];
for (const url of TARGETS) {
  const r = await get(url);
  console.log(`\n=== ${url}`);
  console.log(`status=${r.status} final=${r.final || ''} ct=${r.ct || ''} len=${r.len || 0} ${r.err || ''}`);
  if (!r.text) continue;
  const t = r.text;
  const title = (t.match(/<title[^>]*>([^<]*)/i) || [])[1];
  console.log(`title=${(title || '').trim().slice(0, 80)} | next=${t.includes('__NEXT_DATA__')} nuxt=${t.includes('__NUXT')} | 보안 count=${(t.match(/보안/g) || []).length}`);
  if (/json/.test(r.ct || '') || /^\s*[\[{]/.test(t)) {
    console.log('json sample: ' + t.slice(0, 700).replace(/\s+/g, ' '));
    continue;
  }
  const apis = uniq((t.match(/["'`](\/[A-Za-z0-9_\-/.]*(api|Api|API|\.do|\.rpi|\.json|ajax|Ajax|list|List)[A-Za-z0-9_\-/.?=&]*)["'`]/g) || []).map((s) => s.slice(1, -1))).slice(0, 25);
  console.log('html api-like: ' + apis.join(' | '));
  const scripts = uniq((t.match(/<script[^>]+src=["']([^"']+)["']/gi) || []).map((s) => s.match(/src=["']([^"']+)/i)[1]));
  console.log('scripts: ' + scripts.slice(0, 12).join(' | '));
  // 앱 번들에서 API 주소 찾기 (최대 6개 파일)
  const base = new URL(r.final || url);
  const appJs = scripts.filter((s) => !/gtag|googletag|analytics|facebook|kakao\.min|jquery|polyfill|criteo|naver\.com\/wcslog|channel/i.test(s)).slice(0, 6);
  const found = [];
  for (const s of appJs) {
    const js = await get(new URL(s, base).toString());
    const m = js.text.match(/["'`](\/?(?:api|rest|v\d|recruit|job|career|notice|anno|rcrt|hr)[A-Za-z0-9_\-/.]*(?:\.do|\.rpi|\.json|list|List|search|Search|notices|Notices|jobs|Jobs)[A-Za-z0-9_\-/.?=&]*)["'`]/g) || [];
    found.push(...m.map((x) => x.slice(1, -1)));
  }
  console.log('bundle api-like: ' + uniq(found).slice(0, 30).join(' | '));
  const forms = uniq((t.match(/<form[^>]+action=["']([^"']+)["']/gi) || []).map((s) => s.match(/action=["']([^"']+)/i)[1]));
  if (forms.length) console.log('forms: ' + forms.slice(0, 5).join(' | '));
  const links = uniq((t.match(/href=["']([^"']*(?:view|detail|Detail|anno|notice|Notice|job|Job)[^"']*)["']/g) || []).map((s) => s.slice(6, -1))).slice(0, 8);
  console.log('detail-ish links: ' + links.join(' | '));
}
