// careerlink.kr 공고 목록 요청 찾기: /jobs 페이지가 불러오는 스크립트에서 API 주소와 경로를 찾아요.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const base = 'https://kbstar.careerlink.kr';
const html = await (await fetch(base + '/jobs', { headers: { 'User-Agent': UA } })).text();
const scripts = [...new Set((html.match(/\/_next\/static\/[^"']+\.js/g) || []))];
console.log('scripts', scripts.length);
const hosts = new Set();
const paths = new Set();
for (const s of scripts) {
  const js = await (await fetch(base + s, { headers: { 'User-Agent': UA } })).text();
  for (const m of js.matchAll(/https?:\/\/[a-z0-9.-]+\.(?:co\.kr|kr|com|net)(?:\/[A-Za-z0-9_\-/.]*)?/g)) if (!/google|naver|facebook|youtube|instagram|kakao\.com|sentry|w3\.org|reactjs|nextjs/.test(m[0])) hosts.add(m[0]);
  for (const m of js.matchAll(/["'`](\/(?:api|v\d|rcrt|recruit|jobs?|anno|notice|public|career)[A-Za-z0-9_\-/.${}]*)["'`]/g)) paths.add(m[1]);
  const i = js.search(/NEXT_PUBLIC_[A-Z_]*API|baseURL|apiUrl|API_URL/);
  if (i >= 0) console.log(`ctx ${s.split('/').pop()}: ${js.slice(Math.max(0, i - 150), i + 250).replace(/\s+/g, ' ')}`);
}
console.log('hosts: ' + [...hosts].slice(0, 40).join(' | '));
console.log('list-ish paths: ' + [...paths].filter((x) => /rcrt|anno|notice|recruit|job|pblanc|posting/i.test(x) && !/apply/.test(x)).slice(0, 60).join(' | '));
// 헤더 이름 정의와 목록 요청 주변 코드
for (const s of scripts) {
  const js = await (await fetch(base + s, { headers: { 'User-Agent': UA } })).text();
  for (const re of [/HEADERS\s*:\s*\{[^}]{0,300}\}/, /TICKET\s*:\s*"[^"]+"/, /\/v1\/[a-z/]*(?:rcrt|anno|recruit)[a-z/]*list[a-z/]*/i]) {
    const m = js.match(re);
    if (m) { const i = m.index; console.log(`def ${s.split('/').pop()}: ${js.slice(Math.max(0, i - 200), i + 400).replace(/\s+/g, ' ')}`); }
  }
}
