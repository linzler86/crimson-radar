// /api/refresh → GitHub Actions 수집 워크플로를 실행해요.
//   POST /api/refresh   '지금 업데이트' 버튼 (10분에 한 번, 24시간에 20번까지)
//   POST ?stop=1        진행 중인 '수동' 수집을 멈춰요 (자동 수집은 건드리지 않아요)
//   ?auto=1             자동. 두 사이트를 각각 판단해서 '이번 시각(예: 14시대)에 아직 수집하지 않았으면' 실행해요.
//
// 매 정시에 시작하는 방법: 무료 예약은 시각이 최대 15분 어긋나요. 그래서 예약이 45분에 이 주소를 먼저 부르고(45~60분 사이 도착),
// 짧은 대기 작업(clock.yml)이 정시까지 기다렸다가 이 주소를 다시 불러요. 25분 예약은 정시 수집이 빠졌거나 실패했을 때의 예비예요.
import { target, ready, gh, runsOf, dispatch, TOKEN_MSG } from './_lib.js';

const HOUR = 3600e3;
export const CLOCK_FROM_MIN = 44; // 이 분(分)부터는 바로 수집하지 않고 다음 정시를 기다려요
export const RETRY_AFTER_FAIL_MIN = 15; // 이번 시각의 수집이 실패했으면 이만큼 뒤에 한 번만 더 해요
export const MANUAL_COOLDOWN_MIN = 10;
export const MANUAL_DAILY_MAX = 20; // Vercel 무료 배포 한도(하루 100번)를 두 사이트가 나눠 써요

const ageMin = (r, now) => (now - new Date(r.created_at).getTime()) / 60000;
const active = (r) => r.status !== 'completed';
export const isManual = (r) => /수동/.test(r.display_title || '');
export const waitsForHour = (now) => new Date(now).getUTCMinutes() >= CLOCK_FROM_MIN;

// 최근 실행 목록만 보고 판단해요.
export function decide(runs, { auto, now = Date.now() }) {
  if (runs.some(active)) return { run: false, running: true, message: '이미 수집 중이에요. 진행률을 보여 드릴게요.' };
  const mine = [...runs].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (auto) {
    const thisHour = mine.filter((r) => Math.floor(new Date(r.created_at).getTime() / HOUR) === Math.floor(now / HOUR));
    const failedOnce = thisHour.length === 1 && ['failure', 'timed_out'].includes(thisHour[0].conclusion);
    if (!thisHour.length || (failedOnce && ageMin(thisHour[0], now) >= RETRY_AFTER_FAIL_MIN)) return { run: true };
    return { run: false, skipped: true, message: '이번 시각에는 이미 수집했어요.' };
  }
  const age = mine[0] ? ageMin(mine[0], now) : Infinity;
  if (age < MANUAL_COOLDOWN_MIN) return { run: false, message: `방금 수집했어요. ${Math.ceil(MANUAL_COOLDOWN_MIN - age)}분 뒤에 다시 눌러 주세요.` };
  const manual = mine.filter((r) => isManual(r) && ageMin(r, now) < 24 * 60).length;
  if (manual >= MANUAL_DAILY_MAX) return { run: false, message: '오늘은 직접 수집할 수 있는 횟수를 다 썼어요. 자동 수집은 매 정시에 계속돼요.' };
  return { run: true };
}

// 한 사이트를 판단하고 실행해요. 상태를 못 읽으면 실행하지 않아요(모른 채 실행하면 부를 때마다 수집하게 돼요).
async function collect(name, auto, now) {
  const t = target(name);
  const runs = await runsOf(t, auto ? 10 : 60);
  const d = decide(runs, { auto, now });
  if (d.run) await dispatch(t, { auto: String(auto) });
  return d;
}

// 정시 대기 작업 시작. 이미 기다리는 중이면 시작하지 않아요.
async function startClock() {
  const clock = target('clock');
  if ((await runsOf(clock, 5)).some(active)) return 'waiting';
  await dispatch(clock);
  return 'started';
}

const label = (d) => (d.run ? 'started' : d.running ? 'running' : 'skipped');

// 진행 중인 수동 수집 멈추기. 저장 전에 멈추므로 사이트에는 지난 결과가 그대로 남아요.
async function stop() {
  const t = target('jobs');
  const runs = (await runsOf(t, 5)).filter((r) => active(r) && isManual(r));
  for (const r of runs) await gh(t.repo, `/actions/runs/${r.id}/cancel`, { method: 'POST' });
  return runs.length ? '수집을 멈췄어요. 지금 있는 공고는 그대로예요.' : '멈출 수동 수집이 없어요.';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const auto = String(req.query?.auto || '') === '1';
  if (req.method !== 'POST' && !auto) return res.status(405).json({ ok: false, message: 'POST only' });
  if (!ready()) return res.status(500).json({ ok: false, message: '서버에 GH_TOKEN / GH_REPO 설정이 필요해요.' });
  const now = Date.now();
  const wantsStop = String(req.query?.stop || '') === '1';
  let news;
  try {
    if (wantsStop) {
      if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'POST only' });
      return res.status(200).json({ ok: true, message: await stop() });
    }
    if (auto && waitsForHour(now)) return res.status(200).json({ ok: true, queued: false, clock: await startClock() });
    // 뉴스 쪽이 실패해도(403·404면 GH_TOKEN 에 뉴스 저장소 권한이 없는 것) 채용 공고 수집은 계속해요
    if (auto) news = await collect('news', true, now).then(label, (e) => `error-${e.status || 'network'}`);
    const d = await collect('jobs', auto, now);
    return res.status(200).json({ ok: true, queued: d.run, running: !!d.running, message: d.message || '수집을 시작했어요. 진행률을 보여 드릴게요.', ...(news && { news }) });
  } catch (e) {
    const bad = e.status === 401;
    return res.status(bad ? 401 : 502).json({ ok: false, message: bad ? TOKEN_MSG : e.status ? e.message : 'GitHub에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.', ...(news && { news }) });
  }
}
