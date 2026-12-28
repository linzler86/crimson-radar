// 대기업·금융 IT 자회사가 recruiter.co.kr(jobflex) 채용 사이트를 쓰는지 확인해요.
// 각 후보 서브도메인에 공개 목록 요청을 보내고: 상태, 전체 공고 수, 보안 관련 제목만 짧게 찍어요.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const API = 'https://api-recruiter.recruiter.co.kr';
const SEC = /보안|정보\s?보호|security|취약점|모의\s?해킹|침해|개인정보/i;
const CANDS = (process.env.SUBS || [
  'hanati', 'shinhands', 'kbds', 'kbdatasystem', 'kbdata', 'woorifis', 'autoever', 'hyundai-autoever',
  'poscodx', 'cjolivenetworks', 'cjon', 'lotteinnovate', 'shinsegaeinc', 'ssginc', 'ktds', 'kyobodts',
  'dbinc', 'nhis', 'nhits', 'bnksystem', 'imds', 'dgbds', 'hanwhasystems', 'gsitm', 'hyosungitx',
  'samsungsds', 'lgcns', 'skax', 'miraeasset', 'kbfg', 'hanafn', 'shinhan', 'nhbank', 'ibk', 'meritz',
].join(' ')).split(/\s+/).filter(Boolean);

for (const sub of CANDS) {
  const host = `${sub}.recruiter.co.kr`;
  const headers = { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json', Origin: `https://${host}`, Referer: `https://${host}/career/home`, prefix: host };
  try {
    const home = await fetch(`https://${host}/career/home`, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
    const r = await fetch(`${API}/position/v1/jobflex`, { method: 'POST', headers, body: JSON.stringify({ pageableRq: { page: 1, size: 100 }, filter: {} }), signal: AbortSignal.timeout(15000) });
    const t = await r.text();
    let line = `=== ${sub} home=${home.status} api=${r.status}`;
    if (r.ok) {
      const j = JSON.parse(t);
      const list = Array.isArray(j.list) ? j.list : [];
      const sec = list.filter((p) => SEC.test(p.title || '')).map((p) => p.title);
      line += ` total=${list.length} sec=${sec.length}${sec.length ? ' :: ' + sec.slice(0, 5).join(' | ') : ''}`;
    } else line += ` ${t.slice(0, 80).replace(/\s+/g, ' ')}`;
    console.log(line);
  } catch (e) {
    console.log(`=== ${sub} ERR ${e.cause?.code || e.message}`);
  }
}
