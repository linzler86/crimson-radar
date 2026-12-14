// POST /api/refresh → GitHub Actions 수집 워크플로를 바로 실행해요.
// Vercel 환경 변수: GH_TOKEN (Actions 읽기/쓰기 권한 토큰), GH_REPO (예: 깃허브아이디/crimson-radar)
const WORKFLOW = 'collect.yml';
const COOLDOWN_MS = 3 * 60 * 1000; // 너무 자주 누르면 3분 동안은 새로 실행하지 않아요

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'POST only' });

  const token = process.env.GH_TOKEN;
  const repo = process.env.GH_REPO;
  if (!token || !repo) {
    return res.status(500).json({ ok: false, message: '서버에 GH_TOKEN / GH_REPO 설정이 필요해요.' });
  }
  const gh = (path, init = {}) =>
    fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'crimson-radar',
        ...(init.headers || {}),
      },
    });

  try {
    // 이미 돌고 있거나 방금 실행된 수집이 있으면 새로 만들지 않아요.
    const runsRes = await gh(`/actions/workflows/${WORKFLOW}/runs?per_page=1`);
    if (runsRes.ok) {
      const latest = (await runsRes.json()).workflow_runs?.[0];
      if (latest) {
        const running = latest.status !== 'completed';
        const recent = Date.now() - new Date(latest.created_at).getTime() < COOLDOWN_MS;
        if (running || recent) {
          return res.status(200).json({ ok: true, queued: false, status: latest.status, startedAt: latest.created_at, message: running ? '이미 수집 중이에요.' : '방금 수집했어요. 잠시 후 다시 눌러 주세요.' });
        }
      }
    }
    const r = await gh(`/actions/workflows/${WORKFLOW}/dispatches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: process.env.GH_REF || 'main' }),
    });
    if (r.status === 204) return res.status(200).json({ ok: true, queued: true, message: '수집을 시작했어요. 1~3분 뒤 자동으로 반영돼요.' });
    const text = await r.text();
    return res.status(502).json({ ok: false, message: `GitHub 응답 ${r.status}`, detail: text.slice(0, 300) });
  } catch (e) {
    return res.status(502).json({ ok: false, message: e.message });
  }
}
