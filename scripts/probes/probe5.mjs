// 5차 진단: recruiter.co.kr API 요청에 붙는 헤더 확인 (공개 페이지/번들만 읽음)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const get = async (u) => (await fetch(u, { headers: { 'User-Agent': UA } })).text();
const ctx = (t, k, n = 4, w = 260) => { const o = []; let i = -1; while (o.length < n && (i = t.indexOf(k, i + 1)) >= 0) o.push(t.slice(Math.max(0, i - w), i + w).replace(/\s+/g, ' ')); return o; };
const base = 'https://hanabank.recruiter.co.kr';
const home = await get(base + '/career/home');
const chunks = [...new Set([...home.matchAll(/(\/_next\/static\/chunks\/[^"']+\.js)/g)].map((m) => m[1]))];
const seen = new Set();
for (const c of chunks) {
  const js = await get(base + c);
  for (const k of ['api-recruiter', 'headers:{', 'interceptors.request', 'X-Domain', 'x-domain', 'domain:', 'prefix']) {
    for (const x of ctx(js, k, 2, 220)) { const key = k + '|' + x.slice(200, 260); if (!seen.has(key)) { seen.add(key); console.log('## ' + k + ' @ ' + c.split('/').pop() + '\n' + x); } }
  }
}
console.log('## html cookies/meta', ctx(home, 'companySn', 2, 150).join(' || '), ctx(home, 'tenant', 2, 150).join(' || '));
