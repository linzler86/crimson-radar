import { DEFAULT_PROFILE, PROFILE_VERSION, SKILLS, GAPS, fitOf, yearsFrom } from './fit.js';

// ── 저장소 (브라우저마다 따로 저장돼요) ─────────────────
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
let profile = (() => {
  const p = store.get('cr.profile', {});
  // 이력서 기반 프로필(v2)로 바뀌었으면 기본값으로 새로 시작
  return p.v === PROFILE_VERSION ? { ...DEFAULT_PROFILE, ...p } : { ...DEFAULT_PROFILE };
})();
let saved = store.get('cr.saved', {}); // id → 스냅샷
let applied = store.get('cr.applied', {}); // id → {status, date, 스냅샷}

const state = {
  data: null,
  tab: 'jobs',
  job: null,
  f: { quick: [], role: [], dom: [], exp: [], corp: [], due: [], src: [], sort: 'fit', q: '', onlyNew: false },
  cal: { ym: null, sel: null, savedOnly: false },
  limit: 40,
};
const $app = document.getElementById('app');

// ── 유틸 ───────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '#');
const nowKst = () => new Date(Date.now() + 9 * 3600e3);
const todayStr = () => nowKst().toISOString().slice(0, 10);
const won = (n) => (n ? n.toLocaleString('ko-KR') : '');
function dday(d) {
  if (!d) return null;
  const diff = Math.round((new Date(d + 'T00:00:00Z') - new Date(todayStr() + 'T00:00:00Z')) / 864e5);
  return diff;
}
function ddayLabel(j) {
  const n = dday(j.deadline);
  if (n === null) return j.deadlineLabel || '상시';
  if (n < 0) return '마감';
  if (n === 0) return '오늘 마감';
  return `D-${n}`;
}
// 마감 임박 단계: urgent(3일 이내) / soon(7일 이내) / normal / none(상시)
function urgency(j) {
  const n = dday(j.deadline);
  if (n === null) return 'none';
  if (n <= 3) return 'urgent';
  if (n <= 7) return 'soon';
  return 'normal';
}
function ddPill(j) {
  const u = urgency(j);
  return `<span class="dd ${u}">${u === 'urgent' ? '⏰ ' : ''}${esc(ddayLabel(j))}</span>`;
}
function ago(iso) {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}
const fmtTime = (iso) => new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' });
const isNew = (j) => j.firstSeen && Date.now() - new Date(j.firstSeen) < 24 * 3600e3;
const ROLE = { diag: '진단', manager: '담당자', other: '기타 보안' };
const DOM = { cloud: '클라우드', infra: '인프라', web: '웹/앱' };
const SRC = { saramin: '사람인', jobkorea: '잡코리아', incruit: '인크루트', kakao: '카카오 채용', naver: '네이버 채용', greenhouse: '기업 채용', toss: '토스 채용', sk: 'SK 채용', jobflex: '금융사 채용' };
const INHOUSE = ['kakao', 'naver', 'greenhouse', 'toss', 'sk', 'jobflex'];
let toastT;
function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// 현 직장 이름 → 공고 회사명과 맞춰 볼 패턴 (예: 'SK○○' → '○○' 도 함께 인식)
function companyPattern(v) {
  const clean = (v || '').replace(/\(주\)|㈜|주식회사|\s/g, '').replace(/[.*+?^${}()|[\]\\]/g, '');
  if (!clean) return '';
  const core = clean.replace(/^(sk|에스케이|lg|엘지|kt|케이티|cj|씨제이|gs|지에스|hd|에이치디)/i, '');
  return [...new Set([clean, core].filter((x) => x.length >= 2))].join('|');
}

// 프로필 코드: 기기 간에 내 설정을 옮길 때 사용 (서버를 거치지 않아요)
const encodeProfile = (p) => btoa(unescape(encodeURIComponent(JSON.stringify({ s: p.start, c: p.current, k: p.skills, t: p.certs }))));
function decodeProfile(code) {
  const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
  return { ...DEFAULT_PROFILE, start: o.s || '', current: o.c || '', currentRe: companyPattern(o.c), skills: Array.isArray(o.k) ? o.k : DEFAULT_PROFILE.skills, certs: Array.isArray(o.t) ? o.t : [] };
}

// ── 데이터 ─────────────────────────────────────────
async function load(bust = false) {
  const r = await fetch('data/jobs.json' + (bust ? `?t=${Date.now()}` : ''), { cache: 'no-store' });
  if (!r.ok) throw new Error('데이터를 불러오지 못했어요');
  const data = await r.json();
  data.jobs.forEach((j) => (j.fit = fitOf(j, profile)));
  state.data = data;
  return data;
}
function refit() {
  state.data?.jobs.forEach((j) => (j.fit = fitOf(j, profile)));
}
const snap = (j) => ({ id: j.id, title: j.title, company: j.company, url: j.url, deadline: j.deadline, deadlineLabel: j.deadlineLabel, fit: j.fit?.score });

// ── 필터 ───────────────────────────────────────────
const EXP_BUCKETS = {
  mine: '내 연차 맞춤',
  any: '신입·무관',
  '1-3': '1~3년',
  '3-5': '3~5년',
  '5-10': '5~10년',
  '10+': '10년↑',
};
const CORPS = ['대기업', '금융', '증권', '보험', '보안전문', 'IT·클라우드', '공공', '헤드헌팅'];

function expMatch(j, b) {
  if (b === 'mine') return j.fit.parts.exp >= 18;
  if (b === 'any') return j.expAny || (j.expMin === 0 && !j.newOnly) || j.newOnly;
  const [lo, hi] = b === '10+' ? [10, 99] : b.split('-').map(Number);
  const mn = j.expMin ?? 0;
  const mx = j.expMax ?? 99;
  return mn <= hi && mx >= lo && !(j.expMin === null);
}
// 다중 선택 필터: 같은 줄 안에서는 '또는', 줄끼리는 '그리고'. 빈 배열 = 전체
const MULTI = ['quick', 'role', 'dom', 'exp', 'corp', 'due', 'src'];
const QUICK = {
  cloud: (j) => j.role === 'diag' && j.domains.includes('cloud'),
  iw: (j) => j.role === 'diag' && !j.domains.includes('cloud'),
  manager: (j) => j.role === 'manager',
};
const isInhouse = (j) => INHOUSE.includes(j.source) || (j.links || []).some((l) => INHOUSE.includes(l.source));
const isPlatform = (j) => !INHOUSE.includes(j.source) || (j.links || []).some((l) => !INHOUSE.includes(l.source));
function dueMatch(j, arr) {
  const n = dday(j.deadline);
  if (arr.includes('none') && n === null) return true;
  const nums = arr.filter((x) => x !== 'none').map(Number);
  return nums.length > 0 && n !== null && n <= Math.max(...nums);
}
const activeCount = () => MULTI.filter((k) => state.f[k].length).length + (state.f.q ? 1 : 0);
function filtered({ ignore } = {}) {
  const f = state.f;
  const q = f.q.trim().toLowerCase();
  const on = (k) => ignore !== k && f[k].length > 0;
  let list = state.data.jobs.filter((j) => {
    if (j.deadline && j.deadline < todayStr()) return false;
    if (on('quick') && !f.quick.some((x) => QUICK[x]?.(j))) return false;
    if (on('role') && !f.role.includes(j.role)) return false;
    if (on('dom') && !f.dom.some((d) => j.domains.includes(d))) return false;
    if (on('exp') && !f.exp.some((b) => expMatch(j, b))) return false;
    if (on('corp') && !f.corp.some((c) => j.companyTypes.includes(c))) return false;
    if (on('due') && !dueMatch(j, f.due)) return false;
    if (on('src') && !f.src.some((x) => (x === 'inhouse' ? isInhouse(j) : isPlatform(j)))) return false;
    if (f.onlyNew && !isNew(j)) return false;
    if (q) {
      const hay = `${j.title} ${j.company} ${j.location} ${(j.detail?.requirements || []).join(' ')} ${(j.detail?.skills || []).join(' ')}`.toLowerCase();
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const by = {
    fit: (a, b) => b.fit.score - a.fit.score || (a.deadline || '9999').localeCompare(b.deadline || '9999'),
    new: (a, b) => (b.firstSeen || '').localeCompare(a.firstSeen || '') || (b.postedAt || '').localeCompare(a.postedAt || ''),
    deadline: (a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || b.fit.score - a.fit.score,
  }[f.sort];
  return list.sort(by);
}

// ── 라우팅 (갤럭시 뒤로가기 지원) ────────────────────
function urlFor(s) {
  const p = new URLSearchParams();
  if (s.tab !== 'jobs') p.set('tab', s.tab);
  if (s.job) p.set('job', s.job);
  const f = state.f;
  if (s.tab === 'jobs') {
    for (const k of MULTI) if (f[k].length) p.set(k, f[k].join(','));
    if (f.sort !== 'fit') p.set('sort', f.sort);
    if (f.q) p.set('q', f.q);
  }
  const qs = p.toString();
  return location.pathname + (qs ? '?' + qs : '');
}
function go(next, { replace = false } = {}) {
  const s = { tab: next.tab ?? state.tab, job: next.job === undefined ? null : next.job };
  const changedView = s.tab !== state.tab || s.job !== state.job;
  state.tab = s.tab;
  state.job = s.job;
  const depth = history.state?.depth || 0;
  if (replace || !changedView) history.replaceState({ ...s, depth }, '', urlFor(s));
  else history.pushState({ ...s, depth: depth + 1 }, '', urlFor(s));
  render();
  if (changedView) window.scrollTo(0, 0);
}
function readUrl() {
  const p = new URLSearchParams(location.search);
  state.tab = Object.hasOwn(VIEWS, p.get('tab')) ? p.get('tab') : 'jobs'; // 모르는 탭 이름이면 첫 화면
  state.job = p.get('job');
  for (const k of MULTI) state.f[k] = (p.get(k) || '').split(',').filter((x) => x && x !== 'all');
  state.f.sort = p.get('sort') || 'fit';
  state.f.q = p.get('q') || '';
}
let listScroll = 0;
window.addEventListener('popstate', () => {
  readUrl();
  render();
  if (!state.job && state.tab === 'jobs') requestAnimationFrame(() => window.scrollTo(0, listScroll));
});
// v='all' → 그 줄 전체 해제, only → 그 값 하나만 선택, 그 외 → 켜고 끄기(다중 선택)
function setFilter(k, v, only = false) {
  if (k === 'sort') state.f.sort = v;
  else if (v === 'all') state.f[k] = [];
  else if (only) state.f[k] = [v];
  else {
    const cur = state.f[k];
    state.f[k] = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    if (k === 'due' && v !== 'none' && state.f[k].includes(v)) state.f.sort = 'deadline';
  }
  if (k === 'due' && only && v !== 'none') state.f.sort = 'deadline';
  state.limit = 40;
  history.replaceState(history.state, '', urlFor(state));
  render();
}

// ── 화면: 목록 ─────────────────────────────────────
// 기업 유형 배지 (카드·상세·마감 임박 카드에 표시)
const CORP_BADGE = {
  증권: ['증권사', 'fin'], 보험: ['보험사', 'fin'], 금융: ['금융권', 'fin'], 대기업: ['대기업', 'big'], 공공: ['공공기관', 'pub'],
  'IT·클라우드': ['IT·클라우드', 'it'], 보안전문: ['보안전문', 'sec'], 헤드헌팅: ['헤드헌팅', 'hh'], 일반: ['일반', 'gen'],
};
function corpBadges(j, max = 2) {
  const cur = new RegExp(profile.currentRe || '^$', 'i');
  if (cur.test(j.company)) return `<span class="cb cur">현 직장</span>`;
  const t = j.companyTypes || ['일반'];
  let order = ['증권', '보험', '금융', '대기업', '공공', 'IT·클라우드', '보안전문', '헤드헌팅', '일반'].filter((x) => t.includes(x));
  if (order.includes('증권') || order.includes('보험')) order = order.filter((x) => x !== '금융');
  if (order.includes('보안전문')) order = order.filter((x) => x !== '대기업' || !t.includes('보안전문'));
  if (order.includes('헤드헌팅')) order = ['헤드헌팅', ...order.filter((x) => x !== '헤드헌팅')];
  return order.slice(0, max).map((x, i) => {
    const [label, cls] = CORP_BADGE[x];
    const hint = x !== '헤드헌팅' && order[0] === '헤드헌팅' && i > 0 ? ' 추정' : '';
    return `<span class="cb ${cls}">${esc(label + hint)}</span>`;
  }).join('');
}
const srcCount = (j) => new Set((j.links || []).map((l) => l.source)).size || 1;
function jobCard(j, i) {
  const isSaved = !!saved[j.id];
  const top = j.fit.reasons.slice(0, 3);
  return `<article class="card job ${urgency(j) === 'urgent' ? 'is-urgent' : ''}" data-open="${esc(j.id)}">
    <div class="meta">
      ${state.f.sort === 'fit' && i < 3 && state.tab === 'jobs' ? `<span class="rank">${i + 1}위</span>` : ''}
      ${isNew(j) ? '<span class="badge-new">NEW</span>' : ''}
      ${ddPill(j)}${j.deadline ? `<span class="ddate">~${esc(j.deadline.slice(5).replace('-', '/'))}</span>` : ''}
      <span>· ${esc(SRC[j.source] || j.source)}${srcCount(j) > 1 ? ` 외 ${srcCount(j) - 1}곳` : ''}</span>
      ${applied[j.id] ? '<span class="tag ok">지원함</span>' : ''}
      ${INHOUSE.includes(j.source) ? '<span class="tag official">기업 공식</span>' : ''}
      <span style="margin-left:auto"><button class="star ${isSaved ? 'on' : ''}" data-save="${esc(j.id)}" aria-label="관심 공고">${isSaved ? '★' : '☆'}</button></span>
    </div>
    <div>
      <h3>${esc(j.title)}</h3>
      <div class="co"><span class="cbs">${corpBadges(j)}</span>${esc(j.company)}${j.location ? ` · ${esc(j.location)}` : ''}</div>
    </div>
    <div class="fit ${j.fit.tier}"><b>${j.fit.score}</b><small>${esc(j.fit.label)}</small></div>
    <div class="tags">
      <span class="tag ${j.role}">${ROLE[j.role]}</span>
      ${j.domains.map((d) => `<span class="tag ${d === 'cloud' ? 'cloud' : ''}">${DOM[d]}</span>`).join('')}
      ${j.expText ? `<span class="tag">${esc(j.expText)}</span>` : ''}
    </div>
    <div class="why">${top.map((r) => `<span class="${r.ok}">${esc(r.text)}</span>`).join('')}</div>
  </article>`;
}

function viewJobs() {
  const d = state.data;
  const all = d.jobs.filter((j) => !j.deadline || j.deadline >= todayStr());
  const list = filtered();
  const count = (fn) => all.filter(fn).length;
  const fresh = count(isNew);
  const soonList = all.filter((j) => { const n = dday(j.deadline); return n !== null && n <= 7; })
    .sort((a, b) => (urgency(a) === 'urgent' ? 0 : 1) - (urgency(b) === 'urgent' ? 0 : 1) || b.fit.score - a.fit.score);
  const urgentN = soonList.filter((j) => dday(j.deadline) <= 3).length;
  const strong = count((j) => j.fit.score >= 80);
  const roleBase = filtered({ ignore: 'role' });
  const roleN = (r) => roleBase.filter((j) => r === 'all' || j.role === r).length;
  const f = state.f;
  const isOn = (k, v) => (v === 'all' ? !f[k].length : f[k].includes(v));
  const chip = (k, v, label, n) => `<button class="chip ${isOn(k, v) ? 'on' : ''}" data-f="${k}" data-v="${esc(v)}" aria-pressed="${isOn(k, v)}">${v !== 'all' && isOn(k, v) ? '✓ ' : ''}${esc(label)}${n != null ? `<span class="n">${n}</span>` : ''}</button>`;
  const nAct = activeCount();
  const inhouseN = count(isInhouse);
  const yrs = yearsFrom(profile.start);

  return `
  <section class="card hero">
    <div class="hero-top"><span><i class="dot"></i>${fmtTime(d.generatedAt)} 수집 · ${ago(d.generatedAt)}</span><span>${esc(autoText())}</span></div>
    <h1>공고 ${all.length}건 중 <em>나에게 잘 맞는 공고 ${strong}건</em>${fresh && fresh < all.length ? `, 새 공고 ${fresh}건` : ''}</h1>
    <div class="stats">
      <button class="stat ${f.quick.includes('cloud') ? 'on' : ''}" data-quick="cloud" aria-pressed="${f.quick.includes('cloud')}"><small>클라우드 진단</small><b class="p">${count(QUICK.cloud)}</b></button>
      <button class="stat ${f.quick.includes('iw') ? 'on' : ''}" data-quick="iw" aria-pressed="${f.quick.includes('iw')}"><small>인프라·웹 진단</small><b>${count(QUICK.iw)}</b></button>
      <button class="stat ${f.quick.includes('manager') ? 'on' : ''}" data-quick="manager" aria-pressed="${f.quick.includes('manager')}"><small>보안 담당자</small><b>${count(QUICK.manager)}</b></button>
      <button class="stat ${f.exp.includes('mine') ? 'on' : ''}" data-quick="mine" aria-pressed="${f.exp.includes('mine')}"><small>내 연차(${Math.floor(yrs)}년차) 맞춤</small><b>${count((j) => j.fit.parts.exp >= 18)}</b></button>
      <button class="stat ${f.src.includes('inhouse') ? 'on' : ''}" data-quick="inhouse" aria-pressed="${f.src.includes('inhouse')}"><small>기업 공식 채용</small><b>${inhouseN}</b></button>
    </div>
    <p class="stats-hint">여러 개를 함께 눌러 겹쳐 볼 수 있어요${nAct ? ` · <button class="link" data-clear>필터 ${nAct}개 모두 해제</button>` : ''}</p>
  </section>

  ${soonList.length ? `<section class="soon">
    <div class="soon-h"><b>⏰ 마감 임박</b><span>3일 이내 <em>${urgentN}</em>건 · 7일 이내 ${soonList.length}건</span>
      <button class="link" data-f="due" data-v="7" data-only>모두 보기 ›</button></div>
    <div class="soon-row">${soonList.slice(0, 12).map((j) => `<button class="soon-c ${urgency(j)}" data-open="${esc(j.id)}">
      <span class="top">${ddPill(j)}<i class="fitmini ${j.fit.tier}">${j.fit.score}</i></span>
      <b>${esc(j.title)}</b><small><span class="cbs">${corpBadges(j, 1)}</span>${esc(j.company)}</small></button>`).join('')}</div>
  </section>` : ''}
  ${(() => {
    const bad = d.sources.filter((s) => !s.ok);
    return bad.length ? `<button class="card warnbar" data-goto="status">⚠ 이번 수집에서 ${bad.length}곳 실패: ${esc(bad.map((s) => s.name).join(', '))} <span>자세히 ›</span></button>` : '';
  })()}
  ${live.paused ? '<button class="card warnbar" data-ctl>⏸ 자동 수집이 중지돼 있어요 <span>다시 켜기 ›</span></button>' : ''}
  ${!profile.start ? `<button class="card setup" data-tab="profile"><b>내 프로필을 설정하면 적합도 순위가 정확해져요</b><span>입사일, 현 직장, 역량을 입력하거나 다른 기기에서 복사한 프로필 코드를 붙여넣으세요 ›</span></button>` : ''}
  <label class="search"><svg width="18" height="18" viewBox="0 0 24 24"><path fill="currentColor" d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/></svg>
    <input id="q" type="search" placeholder="회사, 직무, 기술(AWS, ISMS…) 검색" value="${esc(f.q)}" enterkeyhint="search" /></label>

  <div class="seg">
    ${['all', 'diag', 'manager', 'other'].map((r) => `<button class="${isOn('role', r) ? 'on' : ''}" data-f="role" data-v="${r}" aria-pressed="${isOn('role', r)}">${r === 'all' ? '전체' : ROLE[r]}<span class="n">${roleN(r)}</span></button>`).join('')}
  </div>
  <div class="frow"><label>분야</label><div class="chips">${chip('dom', 'all', '전체')}${chip('dom', 'cloud', '☁ 클라우드')}${chip('dom', 'infra', '인프라')}${chip('dom', 'web', '웹/앱')}</div></div>
  <div class="frow"><label>연차</label><div class="chips">${chip('exp', 'all', '전체')}${Object.entries(EXP_BUCKETS).map(([k, v]) => chip('exp', k, v)).join('')}</div></div>
  <div class="frow"><label>기업</label><div class="chips">${chip('corp', 'all', '전체')}${CORPS.map((c) => chip('corp', c, c)).join('')}</div></div>
  <div class="frow"><label>마감</label><div class="chips">${chip('due', 'all', '전체')}${chip('due', '3', '⏰ 3일 이내')}${chip('due', '7', '7일 이내')}${chip('due', '14', '2주 이내')}${chip('due', 'none', '상시채용')}</div></div>
  <div class="frow"><label>출처</label><div class="chips">${chip('src', 'all', '전체')}${chip('src', 'inhouse', '🏢 기업 공식(인하우스)', inhouseN)}${chip('src', 'platform', '채용 플랫폼', count(isPlatform))}</div></div>

  <div class="listhead">
    <h2>${f.sort === 'fit' ? '내 경력 적합도 순' : f.sort === 'new' ? '최신 순' : '마감 임박 순'}<span>${list.length}건</span>${nAct ? `<button class="link clr" data-clear>필터 해제</button>` : ''}</h2>
    <select class="sort" id="sort" aria-label="정렬">
      <option value="fit" ${f.sort === 'fit' ? 'selected' : ''}>적합도순</option>
      <option value="new" ${f.sort === 'new' ? 'selected' : ''}>최신순</option>
      <option value="deadline" ${f.sort === 'deadline' ? 'selected' : ''}>마감임박순</option>
    </select>
  </div>
  <div class="list">
    ${list.length ? list.slice(0, state.limit).map(jobCard).join('') : '<div class="empty"><b>조건에 맞는 공고가 없어요</b>필터를 줄여 보세요.</div>'}
  </div>
  ${list.length > state.limit ? `<button class="more" id="more">더 보기 (${list.length - state.limit}건)</button>` : ''}`;
}

// ── 화면: 상세 ─────────────────────────────────────
function highlight(text) {
  let t = esc(text);
  for (const s of SKILLS) {
    if (!profile.skills.includes(s.k)) continue;
    t = t.replace(new RegExp(s.re.source, 'gi'), (m) => `<mark>${m}</mark>`);
  }
  return t;
}
function viewDetail(j) {
  const d = j.detail || {};
  const fit = j.fit;
  const n = dday(j.deadline);
  const sal = j.salary || {};
  const yrs = yearsFrom(profile.start);
  const ringColor = { s: 'var(--primary)', a: 'var(--amber)', b: 'var(--blue)', c: 'var(--ink-3)' }[fit.tier];
  const addr = j.address || d.address || j.location;
  const list = (arr) => `<ul>${arr.map((x) => `<li>${highlight(x)}</li>`).join('')}</ul>`;
  const section = (title, arr) => (arr?.length ? `<section class="card dsec"><h2><i></i>${title}</h2>${list(arr)}</section>` : '');
  const parts = [
    ['직무', fit.parts.role, 30],
    ['연차', fit.parts.exp, 20],
    ['역량', fit.parts.skill, 25],
    ['우대', fit.parts.pref, 5],
    ['기업 수준', fit.parts.corp, 20],
  ];
  const isSaved = !!saved[j.id];
  const isApplied = !!applied[j.id];
  let salaryMain = '';
  if (sal.posted) salaryMain = `${won(sal.posted[0])}${sal.posted[1] !== sal.posted[0] ? '~' + won(sal.posted[1]) : ''}만원 (공고)`;
  else if (sal.estimate) {
    const k = Math.pow(1.05, yrs - 3); // 3년차 기준 범위를 내 연차로 보정 (1년당 약 5%)
    const r = (v) => Math.round((v * k) / 100) * 100;
    salaryMain = `약 ${won(r(sal.estimate[0]))}~${won(r(sal.estimate[1]))}만원`;
  }
  return `
  <div class="detail">
    <button class="back" data-back>‹ 목록으로</button>
    <div class="d-grid"><div class="d-left">
    <section class="card d-head">
      <div class="co"><span class="cbs">${corpBadges(j, 3)}</span>${esc(j.company)}${j.group ? ` · ${esc(j.group)}` : ''}${d.companyKind ? ` · ${esc(d.companyKind)}` : ''}${d.companySize ? ` · ${esc(d.companySize)}` : ''}</div>
      <h1>${esc(j.title)}</h1>
      <div class="tags" style="display:flex;flex-wrap:wrap;gap:5px">
        <span class="tag ${j.role}">${ROLE[j.role]}</span>
        ${j.domains.map((x) => `<span class="tag ${x === 'cloud' ? 'cloud' : ''}">${DOM[x]}</span>`).join('')}
        ${isNew(j) ? '<span class="badge-new">NEW</span>' : ''}
      </div>
    </section>

    <section class="card d-fit">
      <div class="ring" style="--v:${fit.score};--ring:${ringColor}"><div><b>${fit.score}</b><small>${esc(fit.label)}</small></div></div>
      <div class="why">${fit.reasons.map((r) => `<span class="${r.ok}">${esc(r.text)}</span>`).join('')}</div>
    </section>

    <div class="facts">
      <div class="fact"><small>지원 마감</small><b>${ddPill(j)}</b><div class="sub">${esc(j.deadline ? `${j.deadline} (${['일','월','화','수','목','금','토'][new Date(j.deadline + 'T00:00:00Z').getUTCDay()]})${n > 0 ? ` · ${n}일 남음` : ''}` : j.deadlineLabel || '확인 필요')}</div>
        ${j.deadline && j.postedAt && n >= 0 ? `<div class="left"><i style="width:${Math.max(4, Math.min(100, 100 - (n / Math.max(1, dday(j.deadline) - dday(j.postedAt))) * 100))}%"></i></div>` : ''}</div>
      <div class="fact"><small>경력 요건</small><b>${esc(j.expText || '원문 확인')}</b><div class="sub">내 경력 ${yrs.toFixed(1)}년</div></div>
      <div class="fact"><small>직무</small><b>${ROLE[j.role]}${j.domains.length ? ' · ' + j.domains.map((x) => DOM[x]).join('/') : ''}</b><div class="sub">${esc((j.detail?.skills || []).slice(0, 3).join(', ') || (j.sectors || '').split(',').slice(0, 3).join(', '))}</div></div>
      <div class="fact"><small>내 연차 예상 연봉</small><b>${esc(salaryMain || '정보 없음')}</b><div class="sub">${sal.posted ? '' : sal.estimate ? `${esc(sal.basis)} 기준 ${Math.floor(yrs)}년차 추정치` : ''}${sal.postedText && !sal.posted ? ` · 공고: ${esc(sal.postedText)}` : ''}${sal.companyAvg ? ` · 회사 평균 ${won(sal.companyAvg)}만원` : ''}</div></div>
      <div class="fact wide"><small>근무지</small><b>${esc(addr || '원문 확인')}</b>${addr ? `<a class="map" href="https://map.naver.com/p/search/${encodeURIComponent(addr)}" target="_blank" rel="noopener">지도 ›</a>` : ''}</div>
    </div>

    </div><div class="d-right">
    ${section('주요 업무', d.duties)}
    ${section('필요 역량 (자격 요건)', d.requirements)}
    ${d.skills?.length ? `<section class="card dsec"><h2><i></i>요구 스킬</h2><div class="wrap">${d.skills.map((s) => `<span class="tag">${esc(s)}</span>`).join('')}</div></section>` : ''}
    ${section('우대 사항', d.preferred)}
    ${!d.hasDetail ? `<section class="card dsec"><div class="note">${d.failed ? '이 공고의 상세 페이지를 불러오지 못해서(사이트 접속 오류) 자동 요약을 못 했어요.' : '이 공고는 본문이 이미지이거나 외부 페이지라 자동 요약을 못 했어요.'} 아래 <b>원문 보고 지원하기</b>에서 자격 요건을 확인해 주세요.</div></section>` : ''}

    <section class="card dsec"><h2><i></i>적합도 계산</h2>
      <div class="bars">${parts.map(([k, v, m]) => `<span>${k}</span><div class="b"><i style="width:${Math.max(0, (v / m) * 100)}%"></i></div><span class="v">${v}/${m}</span>`).join('')}
      ${fit.parts.gap ? `<span>보완</span><div></div><span class="v" style="color:var(--primary)">${fit.parts.gap}</span>` : ''}</div>
    </section>

    <section class="card dsec"><h2><i></i>이 공고가 올라온 곳 ${j.links?.length > 1 ? `<span class="tag">${j.links.length}곳 · 하나로 합침</span>` : ''}</h2>
      <div class="links">${(j.links || [{ source: j.source, url: j.url }]).map((l) => `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(SRC[l.source] || l.source)} ↗</a>`).join('')}</div>
      ${j.links?.length > 1 ? `<p class="note" style="margin:10px 0 0">사람인·잡코리아 등에 같은 회사의 같은 포지션이 따로 올라와 있어서 하나로 정리했어요. 어느 링크로 지원해도 같은 공고예요.</p>` : ''}
    </section>
    </div></div>
  </div>
  <div class="actionbar"><div>
    <button class="btn ${isSaved ? 'on' : ''}" data-save="${esc(j.id)}">${isSaved ? '★ 관심' : '☆ 관심'}</button>
    <button class="btn ${isApplied ? 'done' : ''}" data-apply="${esc(j.id)}">${isApplied ? '✓ 지원함' : '지원 완료'}</button>
    <a class="btn primary" href="${esc(safeUrl(j.url))}" target="_blank" rel="noopener">원문 보고 지원하기 ↗</a>
  </div></div>`;
}

// 사이트 바로가기 링크 (수집 실패·수집 불가 사이트에서 공고를 직접 볼 수 있게)
// filtered: 보안 공고만 걸러진 주소 / 아니면 채용 홈(사이트에서 '보안' 검색 필요)
const siteLinks = (links) => {
  const ls = (links || []).filter((l) => l.url);
  return ls.map((l) => `<a class="golink ${l.filtered ? 'is-sec' : ''}" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc((l.label || '').replace(/\s*채용$/, ''))} ${l.filtered ? '보안 공고' : '채용 홈'} ↗</a>`).join('');
};
function naLine(u) {
  const links = u.links || (u.url ? [{ label: '공고 보기', url: u.url }] : []);
  return `<span class="na">✕ <b>${esc(u.name)}</b> — ${esc(u.reason)}<br><small>→ ${esc(u.how)}</small>${links.length ? `<span class="golinks">${siteLinks(links)}</span>` : ''}</span>`;
}
// 수집 상태 한 줄: 정상 / 실패(이유) / 상세 요약 실패 수
function srcLine(s) {
  const err = (s.errors?.[0] || '').replace(/https?:\/\/\S+/g, '').trim().slice(0, 70);
  if (!s.ok) return `<span class="bad">○ ${esc(s.name)} — 이번 수집 실패${err ? `: ${esc(err)}` : ''}${s.listed ? ` (이전 결과 ${s.listed}건 유지)` : ''}${s.links?.length ? `<span class="golinks">${siteLinks(s.links)}</span>` : ''}</span>`;
  const df = s.detailFailed ? ` · 상세 요약 실패 ${s.detailFailed}건(원문 확인)` : '';
  return `<span class="ok">● ${esc(s.name)} — 공고 ${s.listed ?? s.count}건${df}${s.count === 0 ? ' (지금 보안 공고 없음)' : ''}</span>`;
}

// ── 화면: 마감 달력 ─────────────────────────────────
const WD = ['일', '월', '화', '수', '목', '금', '토'];
function viewCalendar() {
  const today = todayStr();
  const c = state.cal;
  if (!c.ym) c.ym = today.slice(0, 7);
  if (!c.sel) c.sel = today;
  const [y, m] = c.ym.split('-').map(Number);
  let jobs = filtered({ ignore: 'due' }).filter((j) => j.deadline);
  if (c.savedOnly) jobs = jobs.filter((j) => saved[j.id] || applied[j.id]);
  const byDay = new Map();
  for (const j of jobs) {
    if (!byDay.has(j.deadline)) byDay.set(j.deadline, []);
    byDay.get(j.deadline).push(j);
  }
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < first.getUTCDay(); i++) cells.push('<div class="cd blank"></div>');
  for (let d = 1; d <= days; d++) {
    const ds = `${c.ym}-${String(d).padStart(2, '0')}`;
    const list = (byDay.get(ds) || []).sort((a, b) => b.fit.score - a.fit.score);
    const n = dday(ds);
    const cls = ['cd', ds === today ? 'today' : '', ds === c.sel ? 'sel' : '', n !== null && n < 0 ? 'past' : '', list.length ? 'has' : '', n !== null && n >= 0 && n <= 3 && list.length ? 'urgent' : ''].join(' ');
    cells.push(`<button class="${cls}" data-day="${ds}"><span class="dn">${d}</span>${list.length ? `<span class="dots">${list.slice(0, 3).map((j) => `<i class="t-${j.fit.tier}"></i>`).join('')}</span><span class="cn">${list.length}</span>` : ''}</button>`);
  }
  const monthN = jobs.filter((j) => j.deadline.startsWith(c.ym) && j.deadline >= today).length;
  const selList = (byDay.get(c.sel) || []).sort((a, b) => b.fit.score - a.fit.score);
  const noDl = filtered({ ignore: 'due' }).filter((j) => !j.deadline).length;
  const sd = new Date(c.sel + 'T00:00:00Z');
  const nSel = dday(c.sel);
  const activeF = MULTI.filter((k) => k !== 'due' && state.f[k].length).length + (state.f.q ? 1 : 0);
  return `<div class="cal-wrap"><div class="cal-col">
  <section class="card cal">
    <div class="cal-h">
      <button class="icon-sm" data-cal="prev" aria-label="이전 달">‹</button>
      <h2>${y}년 ${m}월</h2>
      <button class="icon-sm" data-cal="next" aria-label="다음 달">›</button>
      <button class="chip" data-cal="today" style="margin-left:auto">오늘</button>
    </div>
    <p class="cal-sub">이번 달 남은 마감 <b>${monthN}</b>건${activeF ? ` · 추천 탭 필터 ${activeF}개 적용 중` : ''}</p>
    <div class="wrap" style="margin-bottom:8px"><button class="chip ${c.savedOnly ? 'on' : ''}" data-cal="saved">★ 관심·지원한 공고만</button></div>
    <div class="cal-g">${WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells.join('')}</div>
    <div class="legend"><span><i class="t-s"></i>매우 적합</span><span><i class="t-a"></i>적합</span><span><i class="t-b"></i>도전</span><span><i class="t-c"></i>낮음</span></div>
  </section>
  ${noDl ? `<p class="cal-sub" style="margin-top:14px">마감일이 없는 상시·채용시 마감 공고 ${noDl}건은 추천 탭의 '마감 → 상시채용'에서 볼 수 있어요.</p>` : ''}
  </div><div class="day-col">
  <div class="listhead"><h2>${sd.getUTCMonth() + 1}월 ${sd.getUTCDate()}일 (${WD[sd.getUTCDay()]}) 마감<span>${selList.length}건${nSel !== null && nSel >= 0 ? ` · ${nSel === 0 ? '오늘' : `D-${nSel}`}` : ''}</span></h2></div>
  <div class="list one">${selList.length ? selList.map(jobCard).join('') : '<div class="empty"><b>이 날 마감되는 공고가 없어요</b>점이 있는 날짜를 눌러 보세요.</div>'}</div>
  </div></div>`;
}

// ── 화면: 관심 / 지원 현황 / 프로필 ──────────────────
function viewSaved() {
  const ids = Object.keys(saved);
  if (!ids.length) return `<div class="empty"><b>관심 공고가 없어요</b>공고 카드의 ☆ 를 눌러 모아 보세요.</div>`;
  const byId = new Map(state.data.jobs.map((j) => [j.id, j]));
  const live = ids.map((id) => byId.get(id)).filter(Boolean).sort((a, b) => b.fit.score - a.fit.score);
  const gone = ids.filter((id) => !byId.has(id)).map((id) => saved[id]);
  return `<div class="listhead"><h2>관심 공고<span>${ids.length}건</span></h2></div>
    <div class="list">${live.map(jobCard).join('')}
    ${gone.map((s) => `<article class="card app-item"><div class="t"><b>${esc(s.title)}</b><small>${esc(s.company)} · 목록에서 내려간 공고(마감)</small></div><a class="chip" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">원문</a><button class="star on" data-unsave="${esc(s.id)}">★</button></article>`).join('')}</div>`;
}
const STATUSES = ['지원 완료', '서류 합격', '과제/코딩테스트', '1차 면접', '2차 면접', '처우 협의', '최종 합격', '불합격'];
function viewApplied() {
  const items = Object.values(applied).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (!items.length) return `<div class="empty"><b>아직 지원 기록이 없어요</b>공고 상세에서 <b>지원 완료</b>를 누르면 여기에서 진행 상황을 관리할 수 있어요.</div>`;
  const byId = new Map(state.data.jobs.map((j) => [j.id, j]));
  return `<div class="listhead"><h2>지원 현황<span>${items.length}건</span></h2></div><div class="list">
    ${items.map((a) => `<article class="card app-item">
      <div class="t" ${byId.has(a.id) ? `data-open="${esc(a.id)}"` : ''}><b>${esc(a.title)}</b><small>${esc(a.company)} · ${esc(a.date)} 지원${a.fit ? ` · 적합도 ${a.fit}` : ''}</small></div>
      <select data-status="${esc(a.id)}">${STATUSES.map((s) => `<option ${a.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    </article>`).join('')}</div>`;
}
function viewProfile() {
  const yrs = yearsFrom(profile.start);
  const allSkills = [...new Set([...SKILLS.map((s) => s.k), ...GAPS.map((g) => g.k)])];
  const d = state.data;
  return `
  <section class="card form">
    <h2>내 정보는 이 기기에만 저장돼요</h2>
    <p>입사일, 현 직장, 역량, 자격증은 이 브라우저에만 저장되고 서버나 GitHub로 보내지 않아요. 다른 기기(휴대폰↔PC)에서도 쓰려면 프로필 코드를 복사해서 그 기기의 이 화면에 붙여넣으세요.</p>
    <div class="addrow"><button id="pCopy">프로필 코드 복사</button><input type="text" id="pCode" placeholder="여기에 프로필 코드 붙여넣기" /><button id="pApply">적용</button></div>
  </section>
  <section class="card form">
    <h2>경력 시작일</h2>
    <p>적합도의 연차 계산에 써요. ${profile.start ? `현재 <b>${yrs.toFixed(1)}년</b> (${Math.floor(yrs)}년차)` : '<b>아직 설정하지 않아서 3년차 기준으로 계산하고 있어요.</b>'}</p>
    <input type="date" id="pStart" value="${esc(profile.start)}" />
  </section>
  <section class="card form">
    <h2>현 직장</h2>
    <p>이 회사 공고는 맨 아래로, 보안 전문 업체 공고는 순위를 낮추고, 대기업·금융권 인하우스 공고는 순위를 높여요.</p>
    <input type="text" id="pCur" value="${esc(profile.current)}" placeholder="예: ○○회사 (비워 두면 적용 안 함)" />
  </section>
  <section class="card form">
    <h2>내 역량</h2>
    <p>내가 가진 역량을 켜 두세요. 켜 둔 역량이 공고 요건과 겹칠수록 적합도가 올라가요. 개발, 관제 같은 항목을 켜면 '보완 필요'에서 빠져요.</p>
    <button class="chip" id="pReset" style="align-self:flex-start">기본값으로 되돌리기</button>
    <div class="wrap">${allSkills.map((k) => `<button class="chip ${profile.skills.includes(k) ? 'on' : ''}" data-skill="${esc(k)}">${esc(k)}</button>`).join('')}</div>
  </section>
  <section class="card form">
    <h2>보유 자격증</h2>
    <p>우대사항에 있는 자격증과 맞으면 표시해 줘요. (예: 정보보안기사, AWS Security, OSCP)</p>
    <div class="wrap">${profile.certs.map((c) => `<button class="chip on" data-cert="${esc(c)}">${esc(c)} ✕</button>`).join('') || '<span class="tag">아직 없음</span>'}</div>
    <div class="addrow"><input type="text" id="certIn" placeholder="자격증 이름" /><button id="certAdd">추가</button></div>
  </section>
  <section class="card form">
    <h2>화면</h2>
    <div class="wrap"><button class="chip ${document.documentElement.dataset.theme === 'dark' ? 'on' : ''}" data-theme-set="dark">다크 모드</button><button class="chip ${document.documentElement.dataset.theme === 'light' ? 'on' : ''}" data-theme-set="light">라이트 모드</button></div>
  </section>
  <section class="card form" id="srcStatus">
    <h2>수집 상태</h2>
    <div class="src-status">
      <span>마지막 수집: ${new Date(d.generatedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} · ${Math.round((d.tookMs || 0) / 60000)}분 걸림</span>
      <span>자동 수집: ${live.paused ? '<b>중지됨</b>' : '매 정시'}</span>
      <button class="chip" data-ctl style="align-self:flex-start">수집 중지·재개</button>
      ${live.tokenError ? `<span class="bad">⚠ ${esc(live.message)}</span>` : ''}
      <b class="st-h">채용 플랫폼</b>
      ${d.sources.filter((s) => !s.inhouse).map(srcLine).join('')}
      <b class="st-h">기업 공식 채용 사이트</b>
      ${d.sources.filter((s) => s.inhouse).map(srcLine).join('')}
      <b class="st-h">자동 수집하지 못하는 곳</b>
      <small class="gohint">링크: <b class="is-sec">보안 공고</b>는 보안 공고만 걸러진 화면, <b>채용 홈</b>은 그 사이트에서 '보안'으로 검색해 주세요</small>
      ${(d.unsupported || []).map(naLine).join('')}
      <span>검색 키워드: ${esc(d.keywords.join(', '))}</span>
    </div>
  </section>`;
}

const VIEWS = { jobs: viewJobs, calendar: viewCalendar, saved: viewSaved, applied: viewApplied, profile: viewProfile };

// ── 렌더 ───────────────────────────────────────────
function render() {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === state.tab && !state.job));
  document.getElementById('cntSaved').textContent = Object.keys(saved).length || '';
  document.getElementById('cntApplied').textContent = Object.keys(applied).length || '';
  // 달력 탭 배지: 3일 안에 마감되는 적합(65점↑) 공고 수
  document.getElementById('cntUrgent').textContent = state.data ? state.data.jobs.filter((j) => urgency(j) === 'urgent' && dday(j.deadline) >= 0 && j.fit.score >= 65).length || '' : '';
  if (!state.data) {
    $app.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    return;
  }
  document.body.dataset.view = state.job ? 'detail' : state.tab;
  if (state.job) {
    const j = state.data.jobs.find((x) => x.id === state.job);
    if (j) {
      $app.innerHTML = viewDetail(j);
      document.title = `${j.company} · ${j.title} | CRIMSON RADAR`;
      return;
    }
    const s = applied[state.job] || saved[state.job];
    $app.innerHTML = `<button class="back" data-back>‹ 뒤로</button><div class="empty"><b>목록에서 내려간 공고예요</b>${s ? `<a class="more" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">원문 열기 ↗</a>` : ''}</div>`;
    return;
  }
  document.title = 'CRIMSON RADAR · 보안 진단 채용 레이더';
  $app.innerHTML = VIEWS[state.tab]();
}

// ── 이벤트 ─────────────────────────────────────────
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, [data-open], a');
  if (!t) return;
  const ds = t.dataset;
  if (ds.save) {
    e.stopPropagation();
    const j = state.data.jobs.find((x) => x.id === ds.save);
    if (saved[ds.save]) delete saved[ds.save];
    else if (j) saved[ds.save] = snap(j);
    store.set('cr.saved', saved);
    toast(saved[ds.save] ? '관심 공고에 담았어요' : '관심 공고에서 뺐어요');
    return render();
  }
  if (ds.unsave) {
    delete saved[ds.unsave];
    store.set('cr.saved', saved);
    return render();
  }
  if (ds.apply) {
    const j = state.data.jobs.find((x) => x.id === ds.apply);
    if (applied[ds.apply]) delete applied[ds.apply];
    else if (j) applied[ds.apply] = { ...snap(j), status: '지원 완료', date: todayStr() };
    store.set('cr.applied', applied);
    toast(applied[ds.apply] ? '지원 현황에 기록했어요' : '지원 기록을 지웠어요');
    return render();
  }
  if (ds.open) {
    if (e.target.closest('a')) return;
    listScroll = window.scrollY;
    return go({ job: ds.open });
  }
  if ('back' in ds) {
    if ((history.state?.depth || 0) > 0) return history.back();
    return go({ job: null }, { replace: true });
  }
  if (ds.tab) return go({ tab: ds.tab, job: null });
  if (ds.nav === 'home') {
    e.preventDefault();
    for (const k of MULTI) state.f[k] = [];
    state.f.q = '';
    return go({ tab: 'jobs', job: null });
  }
  if (ds.f) return setFilter(ds.f, ds.v, 'only' in ds);
  if (ds.quick) {
    // 상단 요약 버튼도 다중 선택: 직무 묶음(클라우드·인프라웹·담당자)은 '또는', 내 연차·기업 공식은 '그리고'
    const q = ds.quick;
    if (q === 'mine') return setFilter('exp', 'mine');
    if (q === 'inhouse') return setFilter('src', 'inhouse');
    return setFilter('quick', q);
  }
  if ('clear' in ds) {
    for (const k of MULTI) state.f[k] = [];
    state.f.q = '';
    const qi = document.getElementById('q');
    if (qi) qi.value = '';
    return setFilter('sort', state.f.sort);
  }
  if (ds.goto === 'status') {
    go({ tab: 'profile', job: null });
    requestAnimationFrame(() => document.getElementById('srcStatus')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    return;
  }
  if (ds.day) {
    state.cal.sel = ds.day;
    render();
    if (window.innerWidth < 1024) document.querySelector('.day-col .listhead')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (ds.cal) {
    const c = state.cal;
    if (ds.cal === 'saved') c.savedOnly = !c.savedOnly;
    else if (ds.cal === 'today') { c.ym = todayStr().slice(0, 7); c.sel = todayStr(); }
    else {
      const [y, m] = c.ym.split('-').map(Number);
      const d = new Date(Date.UTC(y, m - 1 + (ds.cal === 'next' ? 1 : -1), 1));
      c.ym = d.toISOString().slice(0, 7);
    }
    return render();
  }
  if (t.id === 'more') {
    state.limit += 40;
    return render();
  }
  if (ds.skill) {
    const k = ds.skill;
    profile.skills = profile.skills.includes(k) ? profile.skills.filter((x) => x !== k) : [...profile.skills, k];
    store.set('cr.profile', profile);
    refit();
    return render();
  }
  if (ds.cert) {
    profile.certs = profile.certs.filter((c) => c !== ds.cert);
    store.set('cr.profile', profile);
    refit();
    return render();
  }
  if (t.id === 'pCopy') {
    const code = encodeProfile(profile);
    const done = () => toast('프로필 코드를 복사했어요. 다른 기기의 내 프로필에 붙여넣으세요');
    (navigator.clipboard?.writeText(code) || Promise.reject()).then(done).catch(() => {
      const el = document.getElementById('pCode');
      el.value = code;
      el.select();
      toast('코드를 길게 눌러 복사해 주세요');
    });
    return;
  }
  if (t.id === 'pApply') {
    try {
      profile = decodeProfile(document.getElementById('pCode').value);
      store.set('cr.profile', profile);
      refit();
      toast('프로필을 적용했어요');
      return render();
    } catch {
      return toast('프로필 코드가 올바르지 않아요');
    }
  }
  if (t.id === 'pReset') {
    profile = { ...DEFAULT_PROFILE };
    store.set('cr.profile', profile);
    refit();
    toast('기본 프로필로 되돌렸어요');
    return render();
  }
  if (t.id === 'certAdd') {
    const v = document.getElementById('certIn').value.trim();
    if (v && !profile.certs.includes(v)) profile.certs.push(v);
    store.set('cr.profile', profile);
    refit();
    return render();
  }
  if (ds.themeSet) return setTheme(ds.themeSet);
  if ('ctl' in ds) return openControl();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    state.f.q = e.target.value;
    clearTimeout(window.__qT);
    window.__qT = setTimeout(() => {
      history.replaceState(history.state, '', urlFor(state));
      const pos = e.target.selectionStart;
      render();
      const q = document.getElementById('q');
      q.focus();
      q.setSelectionRange(pos, pos);
    }, 250);
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'sort') setFilter('sort', e.target.value);
  if (e.target.dataset.status) {
    applied[e.target.dataset.status].status = e.target.value;
    store.set('cr.applied', applied);
    toast(`상태를 '${e.target.value}'(으)로 바꿨어요`);
  }
  if (e.target.id === 'pCur') {
    const v = e.target.value.trim();
    profile.current = v;
    profile.currentRe = companyPattern(v);
    store.set('cr.profile', profile);
    refit();
    render();
  }
  if (e.target.id === 'pStart' && e.target.value) {
    profile.start = e.target.value;
    store.set('cr.profile', profile);
    refit();
    render();
  }
});

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('cr.theme', t); } catch {}
  render();
}
document.getElementById('btnTheme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));

// ── 수집 상태 · 진행률 · 지금 업데이트 ─────────────────
const $ref = document.getElementById('btnRefresh');
const $pbar = document.getElementById('pbar');
const live = { running: false, paused: false, percent: 0, text: '', tokenError: false, message: '' };
let pollTimer = null;
let wasRunning = false;
let autoKicked = false;

// 첫 화면 오른쪽 위 안내: 수집 중 / 중지됨 / 다음 정시
function autoText() {
  if (live.running) return `수집 중 ${live.percent}%`;
  if (live.paused) return '자동 수집 중지됨';
  return `다음 자동 수집 ${fmtTime(Math.ceil((Date.now() + 1) / 3600e3) * 3600e3)}`;
}
function paintProgress() {
  $ref.classList.toggle('spin', live.running);
  $pbar.hidden = !live.running;
  if (live.running) {
    document.getElementById('pbarPct').textContent = `${live.percent}%`;
    document.getElementById('pbarTxt').textContent = live.text || '수집 중';
    document.getElementById('pbarFill').style.width = `${Math.max(3, live.percent)}%`;
  }
  const hero = document.querySelector('.hero-top span:last-child');
  if (hero) hero.textContent = autoText();
}

// 수집이 끝나면 새 데이터가 사이트에 배포될 때까지 기다렸다가 반영해요 (보통 1~2분)
async function waitForNewData(before) {
  $pbar.hidden = false;
  document.getElementById('pbarPct').textContent = '100%';
  document.getElementById('pbarTxt').textContent = '수집 완료 · 사이트에 반영하는 중';
  document.getElementById('pbarFill').style.width = '100%';
  const until = Date.now() + 4 * 60e3;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, 10000));
    const d = await load(true).catch(() => null);
    if (d && d.generatedAt !== before) {
      $pbar.hidden = true;
      render();
      toast(`업데이트 완료: 공고 ${d.jobs.length}건`);
      return;
    }
  }
  $pbar.hidden = true;
}

async function pollStatus() {
  clearTimeout(pollTimer);
  let next = 60000;
  try {
    const st = await fetch('api/status', { cache: 'no-store' }).then((r) => r.json());
    live.tokenError = !!st.tokenError;
    live.message = st.message || '';
    if (st.ok && live.paused !== st.paused) {
      live.paused = st.paused;
      if (!state.job && state.data) render();
    }
    if (st.running) {
      live.running = true;
      live.percent = st.percent ?? 0;
      live.text = st.text || '';
      wasRunning = true;
      next = 4000;
    } else {
      live.running = false;
      if (wasRunning && st.ok) {
        wasRunning = false;
        if (st.lastConclusion === 'success') waitForNewData(state.data?.generatedAt);
        else toast(st.lastConclusion === 'cancelled' ? '수집을 취소했어요. 지금 있는 공고는 그대로예요' : '이번 수집은 실패했어요. 지금 있는 공고는 그대로예요', 3500);
      } else if (!autoKicked && !live.paused && state.data && Date.now() - new Date(state.data.generatedAt) > 75 * 60e3 && st.configured && !st.tokenError) {
        // 자동 수집이 밀렸으면(75분 이상) 방문한 김에 한 번 수집을 요청해요
        autoKicked = true;
        fetch('api/refresh?auto=1', { method: 'POST' }).then(() => setTimeout(pollStatus, 3000)).catch(() => {});
      }
    }
  } catch {
    live.running = false;
  }
  paintProgress();
  clearTimeout(pollTimer);
  if (document.visibilityState === 'visible') pollTimer = setTimeout(pollStatus, next);
}

async function manualRefresh() {
  if (live.running) return toast(`이미 수집 중이에요 (${live.percent}%)`);
  $ref.classList.add('spin');
  try {
    const r = await fetch('api/refresh', { method: 'POST' });
    const j = await r.json().catch(() => ({}));
    toast(j.message || (r.ok ? '수집을 요청했어요' : '업데이트 요청에 실패했어요'), 3500);
    if (r.ok && (j.queued || j.running)) {
      live.running = true;
      live.percent = 0;
      live.text = '수집 대기 중';
      wasRunning = true;
      paintProgress();
      setTimeout(pollStatus, 3000);
      return;
    }
    await load(true);
    render();
  } catch {
    await load(true).catch(() => null);
    render();
    toast('업데이트 서버에 연결하지 못해 최신 데이터만 다시 불러왔어요', 3500);
  } finally {
    if (!live.running) $ref.classList.remove('spin');
  }
}
$ref.addEventListener('click', manualRefresh);

// ── 수집 중지·재개·취소 (비밀번호는 저장하지 않고 보낼 때만 써요) ──
const $ctl = document.getElementById('ctl');
const $ctlMsg = document.getElementById('ctlMsg');
const $pin = document.getElementById('ctlPin');
async function openControl() {
  $pin.value = '';
  $ctlMsg.textContent = '상태를 확인하는 중이에요';
  $ctl.showModal();
  const st = await fetch('api/control?site=jobs').then((r) => r.json()).catch(() => null);
  if (!st?.ok) { $ctlMsg.textContent = st?.message || '서버에 연결하지 못했어요. 잠시 뒤 다시 열어 주세요.'; return; }
  live.paused = st.paused;
  paintControl(st.configured ? '' : '아직 비밀번호가 없어요. Vercel 환경 변수 CONTROL_PIN에 8자 이상으로 넣으면 다음 배포부터 쓸 수 있어요.', st.running);
}
function paintControl(note, running = live.running) {
  $ctlMsg.textContent = note || `자동 수집: ${live.paused ? '중지됨' : '매 정시에 켜져 있음'}${running ? ' · 지금 수집 중' : ''}`;
  document.getElementById('ctlToggle').textContent = live.paused ? '자동 수집 다시 켜기' : '자동 수집 중지';
  document.getElementById('ctlToggle').dataset.act = live.paused ? 'resume' : 'pause';
}
$ctl.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  if (b.dataset.act === 'close') return $ctl.close();
  if (!$pin.value) { $ctlMsg.textContent = '비밀번호를 입력해 주세요.'; return $pin.focus(); }
  const btns = $ctl.querySelectorAll('[data-act]');
  btns.forEach((x) => (x.disabled = true));
  const j = await fetch('api/control', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site: 'jobs', action: b.dataset.act, pin: $pin.value }) })
    .then((r) => r.json()).catch(() => ({ message: '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' }));
  btns.forEach((x) => (x.disabled = false));
  if (j.ok) {
    if ('paused' in j) live.paused = j.paused;
    paintControl();
    render();
    setTimeout(pollStatus, 3000);
  }
  $ctlMsg.textContent = j.message;
});

// 열어 둔 채로 있으면 10분마다, 다시 화면을 켤 때마다 새 데이터와 수집 상태 확인
setInterval(() => !live.running && load(true).then(() => !state.job && render()).catch(() => {}), 10 * 60e3);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    load(true).then(() => !state.job && render()).catch(() => {});
    pollStatus();
  }
});

// ── 시작 ───────────────────────────────────────────
readUrl();
history.replaceState({ tab: state.tab, job: state.job, depth: history.state?.depth || 0 }, '', urlFor(state));
render();
load()
  .then(() => {
    render();
    pollStatus();
  })
  .catch((e) => {
    $app.innerHTML = `<div class="empty"><b>데이터를 불러오지 못했어요</b>${esc(e.message)}</div>`;
  });
