// GET /api/status → 지금 수집이 돌고 있는지, 몇 % 진행됐는지, 자동 수집이 중지 상태인지
// 진행률은 수집기가 GitHub 커밋 상태(collect-progress)로 보내 준 값을 읽어요.
import { target, ready, gh, runsOf, isPaused } from './_lib.js';

// 수집 전 준비 단계의 대략적인 진행률 (collect.yml 의 단계 이름)
const SETUP_PCT = { '저장소 받기': 1, 'Node 준비': 2, '패키지 설치': 2, 'Playwright 브라우저 캐시': 3, 'Chromium 설치 (상세 페이지 읽기용)': 3 };

async function progressOf(repo, run) {
  if (run.status !== 'in_progress') return { percent: 0, text: '수집 대기 중' };
  const since = new Date(run.run_started_at || run.created_at);
  const [{ jobs = [] }, statuses] = await Promise.all([
    gh(repo, `/actions/runs/${run.id}/jobs`),
    gh(repo, `/commits/${run.head_sha}/statuses?per_page=10`).catch(() => []),
  ]);
  const now = jobs[0]?.steps?.find((s) => s.status === 'in_progress')?.name || '';
  if (now === '결과 저장') return { percent: 98, text: '결과 저장 중' };
  const sent = statuses.find((x) => x.context === 'collect-progress' && new Date(x.created_at) >= since);
  const m = (sent?.description || '').match(/^(\d+)%\s*·\s*(.*)$/);
  if (m) return { percent: Math.min(99, +m[1]), text: m[2] };
  return { percent: SETUP_PCT[now] || 1, text: now.includes('Chromium') ? '브라우저 준비 중' : '수집 준비 중' };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!ready()) return res.status(200).json({ ok: false, configured: false });
  const jobs = target('jobs');
  try {
    const [runs, paused] = await Promise.all([runsOf(jobs, 5), isPaused(jobs)]);
    const active = runs.find((r) => r.status !== 'completed');
    const base = { ok: true, configured: true, paused, lastConclusion: runs.find((r) => r.status === 'completed')?.conclusion || null };
    if (!active) return res.status(200).json({ ...base, running: false });
    return res.status(200).json({ ...base, running: true, ...(await progressOf(jobs.repo, active)) });
  } catch (e) {
    return res.status(200).json({ ok: false, configured: true, tokenError: e.status === 401, message: e.message });
  }
}
