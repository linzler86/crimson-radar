// GET /api/status → 지금 수집이 돌고 있는지, 몇 % 진행됐는지
// 진행률은 수집기가 GitHub 커밋 상태(collect-progress)로 보내 준 값을 읽어요.
const WORKFLOW = 'collect.yml';
// 수집 단계 전(설치 등)의 대략적인 진행률
const SETUP_PCT = { 'Set up job': 1, 'Run actions/checkout@v4': 1, '수집 시간 확인': 2, 'Run actions/setup-node@v4': 2, '패키지 설치': 2, 'Playwright 브라우저 캐시': 3, 'Chromium 설치 (상세 페이지 읽기용)': 3 };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const token = process.env.GH_TOKEN;
  const repo = process.env.GH_REPO;
  if (!token || !repo) return res.status(200).json({ ok: false, configured: false });
  const gh = async (path) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'crimson-radar' },
    });
    if (r.status === 401) throw Object.assign(new Error('GitHub 토큰이 만료됐거나 잘못됐어요 (Vercel의 GH_TOKEN 확인)'), { code: 401 });
    if (!r.ok) throw new Error(`GitHub 응답 ${r.status}`);
    return r.json();
  };
  try {
    const { workflow_runs: runs = [] } = await gh(`/actions/workflows/${WORKFLOW}/runs?per_page=5`);
    const active = runs.find((r) => r.status !== 'completed');
    const lastDone = runs.find((r) => r.status === 'completed');
    const base = { ok: true, configured: true, lastRunAt: lastDone?.updated_at || null, lastConclusion: lastDone?.conclusion || null };
    if (!active) return res.status(200).json({ ...base, running: false });
    if (active.status === 'queued' || active.status === 'waiting' || active.status === 'pending') {
      return res.status(200).json({ ...base, running: true, percent: 0, text: '수집 대기 중', startedAt: active.created_at, event: active.event });
    }
    // 실제 수집인지(10분마다 도는 확인만 하는 실행인지) 단계로 구분
    const { jobs = [] } = await gh(`/actions/runs/${active.id}/jobs`);
    const steps = jobs[0]?.steps || [];
    const due = steps.find((s) => s.name === '수집 시간 확인');
    const install = steps.find((s) => s.name === '패키지 설치');
    if (!due || due.status !== 'completed' || (install && install.conclusion === 'skipped')) {
      return res.status(200).json({ ...base, running: false, checking: true });
    }
    let percent = 1;
    let text = '수집 준비 중';
    for (const s of steps) if (s.status !== 'queued' && SETUP_PCT[s.name] != null) percent = Math.max(percent, SETUP_PCT[s.name]);
    const current = steps.find((s) => s.status === 'in_progress');
    if (current && SETUP_PCT[current.name] != null) text = current.name.includes('Chromium') ? '브라우저 준비 중' : '수집 준비 중';
    // 수집기가 보낸 진행률
    try {
      const st = await gh(`/commits/${active.head_sha}/statuses?per_page=10`);
      const p = st.find((x) => x.context === 'collect-progress' && new Date(x.created_at) >= new Date(active.run_started_at || active.created_at));
      if (p) {
        const m = (p.description || '').match(/^(\d+)%\s*·\s*(.*)$/);
        if (m) {
          percent = Math.max(percent, +m[1]);
          text = m[2];
        }
      }
    } catch {}
    if (current?.name === '결과 저장') {
      percent = Math.max(percent, 98);
      text = '결과 저장 중';
    }
    return res.status(200).json({ ...base, running: true, percent: Math.min(99, percent), text, startedAt: active.run_started_at || active.created_at, event: active.event });
  } catch (e) {
    return res.status(200).json({ ok: false, configured: true, tokenError: e.code === 401, message: e.message });
  }
}
