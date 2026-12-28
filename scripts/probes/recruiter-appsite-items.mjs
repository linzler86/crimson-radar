// recruiter.co.kr 예전 시스템 목록 JSON 항목 형식 확인 (필드 이름, 제목, 상세 주소)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
for (const sub of (process.env.SUBS || 'hanati shinhands miraeasset meritz').split(/\s+/)) {
  const base = `https://${sub}.recruiter.co.kr`;
  try {
    const r = await fetch(base + '/app/jobnotice/list.json', { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Referer: base + '/app/jobnotice/list' }, body: 'pageSize=50&currentPage=1', signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    const list = j.list || [];
    console.log(`=== ${sub} status=${r.status} count=${list.length}`);
    if (list[0]) console.log(`  keys: ${Object.keys(list[0]).join(',')}`);
    for (const it of list.slice(0, 8)) {
      const short = Object.fromEntries(Object.entries(it).filter(([k, v]) => typeof v !== 'object' || v === null).map(([k, v]) => [k, String(v).slice(0, 40)]));
      console.log(`  item: ${JSON.stringify(short).slice(0, 380)}`);
    }
    const page = await (await fetch(base + '/app/jobnotice/list', { headers: { 'User-Agent': UA } })).text();
    const v = page.match(/jobnotice\/view[^"' ]*/g) || page.match(/location\.href\s*=\s*['"][^'"]+/g) || [];
    console.log(`  view: ${[...new Set(v)].slice(0, 3).join(' | ')}`);
    const fn = page.match(/function\s+\w*[Vv]iew\w*\s*\([^)]*\)\s*\{[\s\S]{0,250}/);
    if (fn) console.log(`  viewfn: ${fn[0].replace(/\s+/g, ' ')}`);
  } catch (e) { console.log(`=== ${sub} ERR ${e.cause?.code || e.message}`); }
}
