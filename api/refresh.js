// /api/refresh → GitHub Actions 수집 워크플로를 실행해요.
//   POST /api/refresh         '지금 업데이트' 버튼 (10분에 한 번, 24시간에 20번까지)
//   GET·POST ?auto=1          Vercel 예약·밀린 데이터로 방문했을 때. 마지막 실행 뒤 45분이 지났을 때만 실행
// 같은 예약으로 보안 뉴스 저장소의 수집도 깨워요(auto 일 때만, 똑같은 기준).
// Vercel 환경 변수: GH_TOKEN (두 저장소의 Actions 읽기/쓰기), GH_REPO (예: 아이디/crimson-radar)
//                  NEWS_REPO (선택. 없으면 같은 아이디의 security-news-briefing)
const WORKFLOW = 'collect.yml';
const NEWS_WORKFLOW = 'briefing.yml';
// 예약은 시각이 들쭉날쭉해서, 45분으로 둬야 실제 간격이 1시간 안팎이 돼요 (하루 많아야 32번)
export const AUTO_GAP_MIN = 45;
// 직전 실행이 실패로 끝났으면 이만큼만 기다리고 한 번 더 해 봐요 (두 번 연속 실패하면 다시 45분)
export const RETRY_AFTER_FAIL_MIN = 15;
export const MANUAL_COOLDOWN_MIN = 10;
export const MANUAL_DAILY_MAX = 20; // Vercel 무료 배포 한도(하루 100번)를 두 사이트가 나눠 써요

const minutesSince = (iso, now) => (now - new Date(iso).getTime()) / 60000;

// 최근 실행 목록만 보고 판단해요. GitHub 예약 실행은 '확인만 하고 끝나는' 경우가 많아 세지 않아요.
export function decide(runs, { auto, now = Date.now() }) {
  const mine = runs.filter((r) => r.event === 'workflow_dispatch').sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (mine.some((r) => r.status !== 'completed')) return { run: false, running: true, message: '이미 수집 중이에요. 진행률을 보여 드릴게요.' };
  const age = mine[0] ? minutesSince(mine[0].created_at, now) : Infinity;
  if (auto) {
    const failed = (r) => ['failure', 'timed_out'].includes(r?.conclusion);
    const gap = failed(mine[0]) && !failed(mine[1]) ? RETRY_AFTER_FAIL_MIN : AUTO_GAP_MIN;
    return age < gap ? { run: false, skipped: true, message: `마지막 수집 ${Math.round(age)}분 전이라 건너뛰어요` } : { run: true };
  }
  if (age < MANUAL_COOLDOWN_MIN) return { run: false, message: `방금 수집했어요. ${Math.ceil(MANUAL_COOLDOWN_MIN - age)}분 뒤에 다시 눌러 주세요.` };
  const manual = mine.filter((r) => /수동/.test(r.display_title || '') && minutesSince(r.created_at, now) < 24 * 60).length;
  if (manual >= MANUAL_DAILY_MAX) return { run: false, message: '오늘은 직접 수집할 수 있는 횟수를 다 썼어요. 자동 수집은 매시간 계속돼요.' };
  return { run: true };
}

function client(token, repo) {
  return (path, init = {}) =>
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
}

const dispatch = (gh, workflow, auto) =>
  gh(`/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: process.env.GH_REF || 'main', inputs: { auto: String(auto) } }),
  });

// 보안 뉴스 수집 깨우기. 실패해도 채용 공고 수집에는 영향을 주지 않고, 이유만 짧게 돌려줘요.
async function wakeNews(token, repo) {
  try {
    const gh = client(token, repo);
    const r = await gh(`/actions/workflows/${NEWS_WORKFLOW}/runs?event=workflow_dispatch&per_page=10`);
    if (!r.ok) return `error-${r.status}`; // 403·404면 GH_TOKEN 에 뉴스 저장소 권한이 없는 것
    const d = decide((await r.json()).workflow_runs || [], { auto: true });
    if (!d.run) return d.running ? 'running' : 'skipped';
    const p = await dispatch(gh, NEWS_WORKFLOW, true);
    return p.ok ? 'started' : `error-${p.status}`;
  } catch {
    return 'error';
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const auto = String(req.query?.auto || '') === '1';
  if (req.method !== 'POST' && !auto) return res.status(405).json({ ok: false, message: 'POST only' });

  const token = process.env.GH_TOKEN;
  const repo = process.env.GH_REPO;
  if (!token || !repo) return res.status(500).json({ ok: false, message: '서버에 GH_TOKEN / GH_REPO 설정이 필요해요.' });
  const gh = client(token, repo);
  const newsRepo = process.env.NEWS_REPO || `${repo.split('/')[0]}/security-news-briefing`;
  const extra = auto ? { news: await wakeNews(token, newsRepo) } : {};
  const badToken = () => res.status(401).json({ ok: false, message: 'GitHub 토큰이 만료됐거나 잘못됐어요. Vercel의 GH_TOKEN을 새로 넣어 주세요.', ...extra });

  try {
    const runsRes = await gh(`/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=60`);
    if (runsRes.status === 401) return badToken();
    // 마지막 실행 시각을 모르면 실행하지 않아요. (모른 채 실행하면 예약이 올 때마다 수집하게 돼요)
    if (!runsRes.ok) return res.status(502).json({ ok: false, message: `GitHub 응답 ${runsRes.status}`, ...extra });
    const d = decide((await runsRes.json()).workflow_runs || [], { auto });
    if (!d.run) return res.status(200).json({ ok: true, queued: false, running: !!d.running, skipped: !!d.skipped, message: d.message, ...extra });

    const r = await dispatch(gh, WORKFLOW, auto);
    if (r.ok) return res.status(200).json({ ok: true, queued: true, message: '수집을 시작했어요. 진행률을 보여 드릴게요.', ...extra });
    if (r.status === 401) return badToken();
    return res.status(502).json({ ok: false, message: `GitHub 응답 ${r.status}`, ...extra });
  } catch {
    return res.status(502).json({ ok: false, message: 'GitHub에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.', ...extra });
  }
}
