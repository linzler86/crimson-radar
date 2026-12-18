// /api/control → 자동 수집 중지·재개, 진행 중인 수집 취소. 두 사이트(채용·뉴스)가 같이 써요.
//   GET  ?site=jobs|news                     지금 상태 { paused, running, configured }
//   POST { site, action, pin }               action: pause | resume | cancel
// 비밀번호는 Vercel 환경 변수 CONTROL_PIN (8자 이상). 없으면 바꾸는 기능은 모두 꺼져 있어요.
import { createHash, timingSafeEqual } from 'node:crypto';
import { target, ready, gh, runsOf, isPaused } from './_lib.js';

export const PIN_MIN = 8;
const WRONG_DELAY_MS = 1500; // 틀릴 때마다 늦게 대답해서 마구 넣어 보기 어렵게 해요
const NEWS_ORIGINS = ['https://security-news-briefing-kr.vercel.app', 'https://security-news-crawling.vercel.app'];
const hash = (s) => createHash('sha256').update(String(s)).digest();
const configured = () => (process.env.CONTROL_PIN || '').length >= PIN_MIN;

export async function act(t, action) {
  if (action === 'pause' || action === 'resume') {
    await gh(t.repo, `/actions/workflows/${t.workflow}/${action === 'pause' ? 'disable' : 'enable'}`, { method: 'PUT' });
    return action === 'pause' ? '자동 수집을 중지했어요. 지금 있는 데이터는 그대로 보여요.' : '자동 수집을 다시 켰어요. 다음 정시부터 수집해요.';
  }
  const runs = (await runsOf(t, 5)).filter((r) => r.status !== 'completed');
  for (const r of runs) await gh(t.repo, `/actions/runs/${r.id}/cancel`, { method: 'POST' });
  return runs.length ? '진행 중인 수집을 취소했어요. 지금 있는 데이터는 그대로 보여요.' : '지금 진행 중인 수집이 없어요.';
}

export default async function handler(req, res) {
  const origin = req.headers?.origin;
  if (NEWS_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!ready()) return res.status(500).json({ ok: false, message: '서버에 GH_TOKEN / GH_REPO 설정이 필요해요.' });

  const body = (req.method === 'POST' && req.body) || {};
  const site = req.method === 'POST' ? body.site : req.query?.site;
  if (site !== 'jobs' && site !== 'news') return res.status(400).json({ ok: false, message: '어느 사이트인지 알 수 없어요.' });
  const t = target(site);
  try {
    if (req.method === 'GET') {
      const [paused, runs] = await Promise.all([isPaused(t), runsOf(t, 5)]);
      return res.status(200).json({ ok: true, paused, running: runs.some((r) => r.status !== 'completed'), configured: configured() });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'GET 또는 POST만 돼요.' });
    if (!['pause', 'resume', 'cancel'].includes(body.action)) return res.status(400).json({ ok: false, message: '알 수 없는 동작이에요.' });
    if (!configured()) return res.status(503).json({ ok: false, message: `먼저 Vercel 환경 변수 CONTROL_PIN에 비밀번호(${PIN_MIN}자 이상)를 넣어 주세요.` });
    if (!timingSafeEqual(hash(body.pin ?? ''), hash(process.env.CONTROL_PIN))) {
      await new Promise((r) => setTimeout(r, WRONG_DELAY_MS));
      return res.status(403).json({ ok: false, message: '비밀번호가 맞지 않아요.' });
    }
    const message = await act(t, body.action);
    return res.status(200).json({ ok: true, message, ...(body.action !== 'cancel' && { paused: body.action === 'pause' }) });
  } catch (e) {
    return res.status(502).json({ ok: false, message: e.status ? e.message : 'GitHub에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' });
  }
}
