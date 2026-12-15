// 수집 진행률을 GitHub 커밋 상태(commit status)로 알려요.
// 사이트의 /api/status 가 이 값을 읽어서 "수집 중 42%"처럼 보여줘요.
// GitHub Actions 밖(내 PC 등)에서 실행하면 콘솔에만 찍혀요.
const TOKEN = process.env.GITHUB_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY;
const SHA = process.env.GITHUB_SHA;
export const PROGRESS_CONTEXT = 'collect-progress';

let lastSent = 0;
let lastPct = -1;
let pending = null;

async function send(pct, text, state) {
  if (!TOKEN || !REPO || !SHA) return;
  try {
    await fetch(`https://api.github.com/repos/${REPO}/statuses/${SHA}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'crimson-radar',
      },
      body: JSON.stringify({ state, context: PROGRESS_CONTEXT, description: `${pct}% · ${text}`.slice(0, 140) }),
    });
  } catch {}
}

// pct: 0~100, text: 지금 하는 일. 너무 자주 보내지 않도록 4초에 한 번만 보내요.
export async function report(pct, text, { force = false, state = 'pending' } = {}) {
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  const now = Date.now();
  if (!force && (pct === lastPct || now - lastSent < 4000)) {
    pending = { pct, text, state };
    return;
  }
  pending = null;
  lastSent = now;
  lastPct = pct;
  console.log(`[progress] ${pct}% ${text}`);
  await send(pct, text, state);
}

export async function flush() {
  if (pending) await report(pending.pct, pending.text, { force: true, state: pending.state });
}
