// 2차 진단: 사이트별로 실제 공고 목록 요청 방식을 찾아요 (공개 페이지 GET만)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9' };
const get = async (url, opt = {}) => {
  try {
    const r = await fetch(url, { headers: { ...H, ...(opt.headers || {}) }, method: opt.method || 'GET', body: opt.body, signal: AbortSignal.timeout(20000) });
    return { status: r.status, ct: r.headers.get('content-type') || '', text: await r.text(), url: r.url };
  } catch (e) {
    return { status: 'ERR', text: '', err: e.message + ' ' + (e.cause?.code || '') };
  }
};
const ctx = (text, needle, n = 3, w = 350) => {
  const out = [];
  let i = -1;
  while (out.length < n && (i = text.indexOf(needle, i + 1)) >= 0) out.push(text.slice(Math.max(0, i - w), i + w).replace(/\s+/g, ' '));
  return out;
};
const log = (...a) => console.log(...a);
const nextData = (html) => {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  return m ? JSON.parse(m[1]) : null;
};

// 1) 토스: __NEXT_DATA__
{
  const r = await get('https://toss.im/career/jobs?job_category=security');
  const nd = nextData(r.text);
  log('\n### TOSS', r.status, nd ? 'nextData keys=' + Object.keys(nd.props?.pageProps || {}).join(',') : 'no nextData');
  if (nd) {
    const s = JSON.stringify(nd.props.pageProps);
    log('pageProps len', s.length);
    log(ctx(s, '보안', 2, 400).join('\n---\n'));
    const dq = nd.props.pageProps.dehydratedState;
    if (dq) log('queries:', (dq.queries || []).map((q) => JSON.stringify(q.queryKey)).join(' | '));
  }
  // 번들에서 API 호스트
  const scripts = [...r.text.matchAll(/src="([^"]+_next\/static\/chunks\/pages\/[^"]+)"/g)].map((m) => m[1]);
  for (const s of scripts.slice(0, 4)) {
    const js = await get(s);
    const apis = [...new Set(js.text.match(/https:\/\/[a-z0-9.-]*toss\.im\/api[^"'`\s]*/g) || [])];
    if (apis.length) log('toss api in', s.split('/').pop(), apis.slice(0, 8).join(' | '));
  }
}

// 2) SK: GetRecruitList 호출부
{
  const r = await get('https://www.skcareers.com/Recruit');
  log('\n### SK', r.status);
  log(ctx(r.text, 'GetRecruitList', 2, 900).join('\n---\n'));
}

// 3) 삼성: hr.bundle.js 에서 ajax 주소
{
  const r = await get('https://www.samsungcareers.com/hr/');
  const src = (r.text.match(/\/assets\/public\/modules\/dev\/hr\/hr\.bundle\.js\?v=[^"']+/) || [])[0];
  log('\n### SAMSUNG bundle', src);
  if (src) {
    const js = await get('https://www.samsungcareers.com' + src);
    const urls = [...new Set(js.text.match(/["'`](\/[a-zA-Z][A-Za-z0-9_\-/]+(?:\.do|\.json)?)["'`]/g) || [])].map((s) => s.slice(1, -1)).filter((u) => u.split('/').length > 2 && !/\.(png|jpg|svg|css|js)$/.test(u));
    log('paths:', urls.slice(0, 60).join(' | '));
    for (const k of ['url:', 'ajax', 'post(']) log(k, ctx(js.text, k, 2, 200).join('\n---\n'));
  }
}

// 4) LG: 번들에서 baseURL / retrieveJobNoticesList
{
  const r = await get('https://careers.lg.com/');
  const src = (r.text.match(/\/assets\/index-[^"']+\.js/) || [])[0];
  log('\n### LG bundle', src);
  if (src) {
    const js = await get('https://careers.lg.com' + src);
    log(ctx(js.text, 'retrieveJobNoticesList', 2, 600).join('\n---\n'));
    log('baseURL:', ctx(js.text, 'baseURL', 3, 150).join('\n---\n'));
  }
}

// 5) recruiter.co.kr (jobflex): 하나은행
{
  const base = 'https://hanabank.recruiter.co.kr';
  const r = await get(base + '/career/home');
  log('\n### JOBFLEX', r.status);
  const chunks = [...new Set([...r.text.matchAll(/(\/_next\/static\/chunks\/[^"']+\.js)/g)].map((m) => m[1]))];
  log('chunks', chunks.length);
  const found = new Set();
  for (const c of chunks) {
    const js = await get(base + c);
    for (const m of js.text.match(/["'`](\/(?:api|career|v\d)[A-Za-z0-9_\-/]*)["'`]/g) || []) found.add(m.slice(1, -1));
    for (const m of js.text.match(/https:\/\/[a-z0-9.-]+\/[A-Za-z0-9_\-/]*(?:api|recruit)[A-Za-z0-9_\-/]*/g) || []) found.add(m);
  }
  log('paths:', [...found].slice(0, 80).join(' | '));
  for (const p of ['/career/jobs', '/career/recruitment', '/career/job']) {
    const x = await get(base + p);
    log(p, x.status, (x.text.match(/<title>([^<]*)/) || [])[1], 'len', x.text.length, '보안', (x.text.match(/보안/g) || []).length);
  }
}

// 6) 카카오뱅크
{
  const r = await get('https://recruit.kakaobank.com/jobs');
  const nd = nextData(r.text);
  log('\n### KAKAOBANK', r.status, nd ? Object.keys(nd.props?.pageProps || {}).join(',') : 'no nextData');
  if (nd) log(JSON.stringify(nd.props.pageProps).slice(0, 800));
  const scripts = [...r.text.matchAll(/src="([^"]+_next\/static\/chunks\/pages\/[^"]+)"/g)].map((m) => m[1]);
  for (const s of scripts.slice(0, 3)) {
    const js = await get('https://recruit.kakaobank.com' + s);
    const apis = [...new Set(js.text.match(/["'`]((?:https:\/\/[a-z0-9.-]+)?\/[A-Za-z0-9_\-/]*(?:api|job|recruit)[A-Za-z0-9_\-/]*)["'`]/g) || [])].map((x) => x.slice(1, -1));
    if (apis.length) log('kb api in', s.split('/').pop(), apis.slice(0, 15).join(' | '));
  }
}
