// 3차 진단: 목록 응답 형식 확인 (공개 목록 요청만)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const req = async (url, opt = {}) => {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9', ...(opt.headers || {}) }, method: opt.method || 'GET', body: opt.body, signal: AbortSignal.timeout(20000) });
    return { status: r.status, ct: r.headers.get('content-type') || '', text: await r.text() };
  } catch (e) {
    return { status: 'ERR', text: '', err: e.message + ' ' + (e.cause?.code || '') };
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

// SK
{
  const body = new URLSearchParams({ sort: '', searchText: encodeURIComponent('보안'), corpCode: '', jobRole: '', recruitType: '', workingType: '', workingRegion: '' });
  const r = await req('https://www.skcareers.com/Recruit/GetRecruitList', { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: 'https://www.skcareers.com/Recruit' } });
  log('\n### SK list', r.status, r.ct, r.err || '');
  try {
    const j = JSON.parse(r.text);
    log('keys', Object.keys(j).join(','), 'total', j.totalCount, 'listLen', (j.list || []).length);
    log('item0', JSON.stringify((j.list || [])[0]).slice(0, 1200));
  } catch {
    log(sample(r.text));
  }
  const page = await req('https://www.skcareers.com/Recruit');
  log('detail link pattern:', ctx(page.text, 'Recruit/Detail', 2, 200).join(' || '));
  log('item template:', ctx(page.text, 'list-item', 1, 700).join(' || '));
}

// LG
{
  const page = await req('https://careers.lg.com/');
  const src = (page.text.match(/\/assets\/index-[^"']+\.js/) || [])[0];
  const js = (await req('https://careers.lg.com' + src)).text;
  log('\n### LG create', ctx(js, 'Ie=', 2, 200).join(' || '));
  log('LG callers', ctx(js, '.retrieveJobNoticesList(', 3, 400).join(' || '));
  for (const base of ['https://careers.lg.com', 'https://careers.lg.com/app']) {
    const r = await req(base + '/job/retrieveJobNoticesList', { method: 'POST', body: JSON.stringify({}), headers: { 'Content-Type': 'application/json' } });
    log('LG POST', base, r.status, r.ct, sample(r.text, 500));
  }
}

// 삼성
{
  const page = await req('https://www.samsungcareers.com/hr/');
  const src = (page.text.match(/\/assets\/public\/modules\/dev\/hr\/hr\.bundle\.js\?v=[^"']+/) || [])[0];
  const js = (await req('https://www.samsungcareers.com' + src)).text;
  const pages = [...new Set((js.match(/page:"[^"]+"/g) || []))];
  log('\n### SAMSUNG pages', pages.join(' | '));
  log('SAMSUNG list ctx', ctx(js, 'Common', 4, 250).join(' || '));
}

// 카카오뱅크
{
  const page = await req('https://recruit.kakaobank.com/jobs');
  const s = [...page.text.matchAll(/src="([^"]+_next\/static\/chunks\/pages\/jobs[^"]+)"/g)].map((m) => m[1])[0];
  const js = (await req('https://recruit.kakaobank.com' + s)).text;
  log('\n### KAKAOBANK ctx', ctx(js, '"/api', 3, 300).join(' || '));
  for (const u of ['https://recruit.kakaobank.com/api/jobs?pageNumber=1&pageSize=20', 'https://recruit.kakaobank.com/api/jobs']) {
    const r = await req(u, { headers: { Accept: 'application/json' } });
    log('KB GET', u, r.status, r.ct, sample(r.text, 600));
  }
}

// recruiter.co.kr (jobflex)
{
  const base = 'https://hanabank.recruiter.co.kr';
  const home = await req(base + '/career/home');
  const hrefs = [...new Set([...home.text.matchAll(/href="(\/[^"]+)"/g)].map((m) => m[1]))];
  log('\n### JOBFLEX hrefs', hrefs.slice(0, 40).join(' | '));
  log('JOBFLEX api ctx', ctx(home.text, 'api', 4, 200).join(' || '));
  log('JOBFLEX recruit ctx', ctx(home.text, 'ecruit', 3, 200).join(' || '));
}
