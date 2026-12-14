// GET /api/status → 가장 최근 수집 실행 상태
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const token = process.env.GH_TOKEN;
  const repo = process.env.GH_REPO;
  if (!token || !repo) return res.status(200).json({ ok: false, configured: false });
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/collect.yml/runs?per_page=1`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'crimson-radar' },
    });
    const run = (await r.json()).workflow_runs?.[0];
    return res.status(200).json({
      ok: true,
      configured: true,
      status: run?.status || null,
      conclusion: run?.conclusion || null,
      event: run?.event || null,
      createdAt: run?.created_at || null,
      updatedAt: run?.updated_at || null,
    });
  } catch (e) {
    return res.status(200).json({ ok: false, configured: true, message: e.message });
  }
}
