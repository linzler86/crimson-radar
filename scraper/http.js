import { USER_AGENT, REQUEST_DELAY_MS } from './config.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getOnce(url, { asBuffer = false, headers = {}, timeoutMs = 20000 } = {}) {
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

// 연결이 안 된 경우(시간 초과·끊김)만 잠시 뒤 한 번 더 시도해요.
// 사이트가 응답으로 거절한 것(HTTP 403 등)은 다시 시도하지 않아요.
export const isConnectError = (e) => /UND_ERR_CONNECT_TIMEOUT|UND_ERR_SOCKET|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN/.test(String(e?.cause?.code || ''));
export async function get(url, opts = {}) {
  try {
    return await getOnce(url, opts);
  } catch (e) {
    if (!isConnectError(e)) throw e;
    await sleep(opts.retryDelayMs ?? 5000);
    return getOnce(url, opts);
  }
}

// 진행률 훅: run.js 가 키워드 하나 끝날 때마다 알 수 있게 해요.
export const hooks = { tick: () => {} };

// 사이트에 연결이 연속으로 안 되면 이번 회차는 그만둬요. (검색어마다 기다리면 수집이 10분 넘게 걸려요)
export const MAX_CONNECT_FAILS = 3;

// 키워드별로 순서대로 가져오고, 실패한 키워드는 건너뛰어요.
export async function eachKeyword(keywords, fn, { delayMs = REQUEST_DELAY_MS } = {}) {
  const items = [];
  const errors = [];
  let down = 0;
  for (let i = 0; i < keywords.length; i++) {
    const kw = keywords[i];
    try {
      const got = await fn(kw);
      got.forEach((it) => (it.keywords = [kw]));
      items.push(...got);
      down = 0;
    } catch (e) {
      errors.push(`${kw}: ${e.message}`);
      down = isConnectError(e) ? down + 1 : 0;
      if (down >= MAX_CONNECT_FAILS && i < keywords.length - 1) {
        errors.push(`연결이 ${down}번 연속 안 돼서 남은 검색어 ${keywords.length - 1 - i}개는 이번에 건너뛰었어요`);
        for (let k = i; k < keywords.length; k++) hooks.tick(keywords[k]);
        break;
      }
    }
    hooks.tick(kw);
    await sleep(delayMs);
  }
  return { items, errors };
}

// 검색 결과를 여러 쪽 넘겨 보기.
// 더 볼 게 없을 때(공고가 없거나, 그 쪽이 전부 이미 본 공고일 때) 멈춰요.
export async function eachPage(fetchPage, { pages = 1, seen, delayMs = REQUEST_DELAY_MS } = {}) {
  const out = [];
  for (let page = 1; page <= pages; page++) {
    if (page > 1) await sleep(delayMs);
    let got;
    try {
      got = await fetchPage(page);
    } catch (e) {
      if (page === 1) throw e;
      break; // 뒤쪽만 실패하면 앞쪽에서 모은 공고는 살려요
    }
    const fresh = got.filter((it) => !seen.has(it.sourceId));
    out.push(...got);
    got.forEach((it) => seen.add(it.sourceId));
    if (!got.length || !fresh.length) break;
  }
  return out;
}
