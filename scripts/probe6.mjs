// careerlink.kr (KB국민은행·우리은행 공통 채용 시스템) 구조 진단: __NEXT_DATA__ 안의 공고 배열을 찾아요.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HOSTS = ['kbstar', 'wooribank'];

function walk(o, path, out) {
  if (Array.isArray(o)) {
    if (o.length && typeof o[0] === 'object' && o[0]) out.push({ path, n: o.length, keys: Object.keys(o[0]).slice(0, 40), sample: JSON.stringify(o[0]).slice(0, 900) });
    o.slice(0, 3).forEach((v, i) => walk(v, `${path}[${i}]`, out));
  } else if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`, out);
  }
}

for (const h of HOSTS) {
  for (const p of ['/jobs', '/']) {
    const url = `https://${h}.careerlink.kr${p}`;
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR' } });
    const t = await r.text();
    const m = t.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    console.log(`\n=== ${url} status=${r.status} next=${!!m}`);
    if (!m) continue;
    const data = JSON.parse(m[1]);
    console.log('page=' + data.page + ' buildId=' + data.buildId + ' query=' + JSON.stringify(data.query));
    console.log('pageProps keys: ' + Object.keys(data.props?.pageProps || {}).join(', '));
    const out = [];
    walk(data.props, 'props', out);
    for (const a of out.slice(0, 15)) console.log(`- ${a.path} (${a.n}) keys=${a.keys.join(',')}\n  sample=${a.sample}`);
    const api = [...new Set((t.match(/https?:\/\/[a-z0-9.-]*careerlink[a-z0-9.-]*\/[A-Za-z0-9_\-/]*/g) || []))].slice(0, 15);
    console.log('careerlink urls: ' + api.join(' | '));
  }
}
