// recruiter.co.kr 예전 채용 사이트(appsite) 구조 확인: 공고 목록 페이지가 어떤 주소·요청으로 목록을 그리는지.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SUBS = (process.env.SUBS || 'hanati shinhands kbds').split(/\s+/);
const PATHS = ['/appsite/company/index', '/app/jobnotice/list', '/appsite/jobnotice/list'];

for (const sub of SUBS) {
  const base = `https://${sub}.recruiter.co.kr`;
  for (const p of PATHS) {
    try {
      const r = await fetch(base + p, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
      const t = await r.text();
      const urls = [...new Set((t.match(/["'](\/app[a-z]*\/[A-Za-z0-9_\-/.]+)["']/g) || []).map((s) => s.slice(1, -1)))].filter((u) => /notice|recruit|list|json|job/i.test(u)).slice(0, 15);
      const titles = [...t.matchAll(/class="[^"]*(?:title|subject|tit)[^"]*"[^>]*>\s*([^<]{4,80})</g)].map((m) => m[1].trim()).slice(0, 8);
      console.log(`=== ${sub}${p} status=${r.status} len=${t.length} final=${r.url.replace(base, '')}`);
      if (urls.length) console.log(`  urls: ${urls.join(' | ')}`);
      if (titles.length) console.log(`  titles: ${titles.join(' | ')}`);
      const ajax = t.match(/\$\.(?:ajax|post|get)\([\s\S]{0,300}/g) || [];
      ajax.slice(0, 3).forEach((a) => console.log(`  ajax: ${a.replace(/\s+/g, ' ').slice(0, 220)}`));
    } catch (e) {
      console.log(`=== ${sub}${p} ERR ${e.cause?.code || e.message}`);
    }
  }
  // 예전 시스템의 목록 JSON 요청 후보
  for (const p of ['/app/jobnotice/list.json', '/appsite/jobnotice/list.json']) {
    try {
      const r = await fetch(base + p, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: base + '/app/jobnotice/list' }, body: 'pageSize=50&currentPage=1', signal: AbortSignal.timeout(15000) });
      const t = await r.text();
      console.log(`=== ${sub}${p} POST status=${r.status} ${t.slice(0, 300).replace(/\s+/g, ' ')}`);
    } catch (e) {
      console.log(`=== ${sub}${p} POST ERR ${e.cause?.code || e.message}`);
    }
  }
}
