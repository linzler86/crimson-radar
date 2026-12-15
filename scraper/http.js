import { USER_AGENT, REQUEST_DELAY_MS } from './config.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function get(url, { asBuffer = false, headers = {}, timeoutMs = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.6',
        Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
        ...headers,
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    return asBuffer ? Buffer.from(await res.arrayBuffer()) : await res.text();
  } catch (e) {
    // 'fetch failed' 만으로는 원인을 알 수 없어서 원인 코드(인증서/DNS/연결)를 붙여요
    const c = e.cause;
    if (c && !/HTTP \d/.test(e.message)) e.message = `${e.message} (${c.code || c.name}: ${String(c.message || '').slice(0, 80)})`;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// 진행률 훅: run.js 가 키워드 하나 끝날 때마다 알 수 있게 해요.
export const hooks = { tick: () => {} };

// 키워드별로 순서대로 가져오고, 실패한 키워드는 건너뛰어요.
export async function eachKeyword(keywords, fn) {
  const items = [];
  const errors = [];
  for (const kw of keywords) {
    try {
      const got = await fn(kw);
      got.forEach((it) => (it.keywords = [kw]));
      items.push(...got);
    } catch (e) {
      errors.push(`${kw}: ${e.message}`);
    }
    hooks.tick(kw);
    await sleep(REQUEST_DELAY_MS);
  }
  return { items, errors };
}
