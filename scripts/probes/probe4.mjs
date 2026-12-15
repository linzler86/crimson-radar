// 4차 진단: 남은 세부 사항 (공개 요청만)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const req = async (url, opt = {}) => {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9', ...(opt.headers || {}) }, method: opt.method || 'GET', body: opt.body, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    return { status: r.status, ct: r.headers.get('content-type') || '', text: await r.text(), cookies: r.headers.getSetCookie?.() || [] };
  } catch (e) {
    return { status: 'ERR', text: '', err: e.message + ' ' + (e.cause?.code || ''), cookies: [] };
  }
};
const ctx = (text, needle, n = 3, w = 300) => {
  const out = [];
  let i = -1;
  while (out.length < n && (i = text.indexOf(needle, i + 1)) >= 0) out.push(text.slice(Math.max(0, i - w), i + w).replace(/\s+/g, ' '));
  return out;
};
const log = console.log;
const sample = (s, n = 900) => (s || '').slice(0, n).replace(/\s+/g, ' ');

// SK: 페이지 쿠키 + 토큰 포함해서 목록 요청
{
  const page = await req('https://www.skcareers.com/Recruit');
  const cookie = page.cookies.map((c) => c.split(';')[0]).join('; ');
  const token = (page.text.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/) || [])[1];
  log('\n### SK cookies', page.cookies.length, 'token', !!token);
  log('SK ajaxSetup', ctx(page.text, 'ajaxSetup', 1, 300).join(' || '), ctx(page.text, 'RequestVerificationToken', 1, 200).join(' || '));
  const body = new URLSearchParams({ sort: '2', searchText: encodeURIComponent('보안'), corpCode: '', jobRole: '', recruitType: '', workingType: '', workingRegion: '' });
  if (token) body.set('__RequestVerificationToken', token);
  for (const path of ['/Recruit/GetRecruitList', '/recruit/getrecruitlist']) {
    const r = await req('https://www.skcareers.com' + path, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: 'https://www.skcareers.com/Recruit', Origin: 'https://www.skcareers.com', Cookie: cookie, ...(token ? { RequestVerificationToken: token } : {}) } });
    log('SK POST', path, r.status, r.ct, r.text.trim().startsWith('{') ? sample(r.text, 1500) : '(html)');
  }
}

// LG baseURL
{
  const page = await req('https://careers.lg.com/');
  const src = (page.text.match(/\/assets\/index-[^"']+\.js/) || [])[0];
  const js = (await req('https://careers.lg.com' + src)).text;
  log('\n### LG baseURL literals', [...new Set(js.match(/baseURL:\s*["'`][^"'`]+["'`]/g) || [])].join(' | '));
  log('LG ty', ctx(js, 'ty={', 1, 300).join(' || '), ctx(js, 'const ty', 1, 300).join(' || '));
  log('LG VITE env', [...new Set(js.match(/https:\/\/[a-z0-9.-]*lg\.com[^"'`\s]*/g) || [])].slice(0, 10).join(' | '));
}

// 삼성: Common 호출 page 값
{
  const page = await req('https://www.samsungcareers.com/hr/');
  const src = (page.text.match(/\/assets\/public\/modules\/dev\/hr\/hr\.bundle\.js\?v=[^"']+/) || [])[0];
  const js = (await req('https://www.samsungcareers.com' + src)).text;
  log('\n### SAMSUNG Common calls', ctx(js, 'url:"Common"', 6, 220).join(' || '));
  log('SAMSUNG html hints', ctx(page.text, 'data-', 3, 150).join(' || '));
}

// 카카오뱅크: /api 사용처
{
  const page = await req('https://recruit.kakaobank.com/jobs');
  const s = [...page.text.matchAll(/src="([^"]+_next\/static\/chunks\/pages\/jobs[^"]+)"/g)].map((m) => m[1])[0];
  const js = (await req('https://recruit.kakaobank.com' + s)).text;
  log('\n### KAKAOBANK get calls', ctx(js, 'd.get(', 3, 250).join(' || '), ctx(js, '.get("', 3, 200).join(' || '), ctx(js, '"/jobs', 3, 200).join(' || '));
}

// recruiter.co.kr (jobflex) chunks
{
  const base = 'https://hanabank.recruiter.co.kr';
  const home = await req(base + '/career/home');
  const chunks = [...new Set([...home.text.matchAll(/(\/_next\/static\/chunks\/[^"']+\.js)/g)].map((m) => m[1]))];
  const hits = new Set();
  for (const c of chunks) {
    const js = (await req(base + c)).text;
    for (const k of ['recruiter.co.kr', 'jobnotice', 'JobNotice', 'jobNotice', 'recruitment', 'posting', '/v1/', '/v2/']) {
      for (const x of ctx(js, k, 2, 120)) hits.add(k + ' :: ' + x);
    }
  }
  log('\n### JOBFLEX hits');
  log([...hits].slice(0, 25).join('\n'));
}
