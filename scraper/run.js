// 실행: node scraper/run.js  →  public/data/jobs.json 생성
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYWORDS, COMPANY_KEYWORDS, DEEP_EVERY_H, DEEP_PAGES, KEEP_UNSEEN_H } from './config.js';
import { isRelevant, classify, dedupKey, sameJob, companyKey, parseDeadline, roleOf, scoreOf } from './classify.js';
import * as saramin from './sources/saramin.js';
import * as jobkorea from './sources/jobkorea.js';
import * as incruit from './sources/incruit.js';
import * as kakao from './sources/kakao.js';
import * as naver from './sources/naver.js';
import * as greenhouse from './sources/greenhouse.js';
import * as toss from './sources/toss.js';
import * as sk from './sources/sk.js';
import * as jobflex from './sources/jobflex.js';
import * as recruiter from './sources/recruiter.js';
import { UNSUPPORTED } from './catalog.js';
import { hooks } from './http.js';
import { report, flush } from './progress.js';
import { summarizeDetail } from './detail.js';
import { fetchDetailText, closeBrowser, mapLimit, NoBrowserError } from './fetch-details.js';
import { estimateSalary } from './salary.js';

// 첫 쪽만 봐서는 전체를 알 수 없는 검색형 사이트 (안 보인 공고를 바로 지우면 안 돼요)
const PAGED = new Set(['saramin', 'jobkorea', 'incruit']);
// 상세 요약 방식이 바뀌면 올려요. 요약이 없던 공고를 다시 읽어요.
const DETAIL_VERSION = 2;
const MAX_NEW_DETAILS = Number(process.env.MAX_NEW_DETAILS || 80); // 한 번에 새로 읽을 상세 페이지 수

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'public', 'data', 'jobs.json');
// 원티드는 GitHub 서버에서 접속하면 차단(403)돼서 자동 수집에서 뺐어요.
// 채용 플랫폼 + 기업 채용 사이트(인하우스)
const SOURCES = [saramin, jobkorea, incruit, kakao, naver, greenhouse, toss, sk, jobflex, recruiter];
// 상세 본문을 가장 잘 주는 사이트를 대표 링크로 써요
// (기업 채용 사이트가 있으면 그 원문이 가장 정확해서 맨 앞)
const SOURCE_PRIORITY = ['kakao', 'naver', 'greenhouse', 'toss', 'sk', 'jobflex', 'recruiter', 'saramin', 'jobkorea', 'incruit'];

async function readPrev() {
  try {
    return JSON.parse(await fs.readFile(OUT, 'utf8'));
  } catch {
    return { jobs: [] };
  }
}

// 이번 수집에서 안 보였지만 아직 유지할 공고 (사이트 하나 기준).
// 검색 첫 쪽에서 밀려났거나, 그 사이트에 연결이 안 된 경우예요.
export function keepUnseen(srcId, freshItems, prevJobs, { now = new Date(), failed = false } = {}) {
  const fresh = new Set(freshItems.map((it) => it.url));
  const limit = now.getTime() - KEEP_UNSEEN_H * 3600e3;
  const out = [];
  for (const j of prevJobs) {
    for (const l of j.links || [{ source: j.source, url: j.url, title: j.title }]) {
      if (l.source !== srcId || fresh.has(l.url)) continue;
      // 사이트 접속이 안 된 동안은 '안 보인 시간'으로 세지 않아요
      if (!failed && l.seenAt && new Date(l.seenAt).getTime() < limit) continue;
      const { detail, detailTries, salary, address, key, links, firstSeen, id, score, role, domains, companyTypes, ...base } = j;
      out.push({
        ...base,
        source: srcId,
        sourceId: j.source === srcId && j.url === l.url ? id.slice(id.indexOf(':') + 1) : (l.url.match(/(\d{5,})/) || [])[1] || l.url,
        url: l.url,
        title: l.title || j.title,
        deadlineText: j.deadline || j.deadlineLabel || '',
        postedText: j.postedAt || '',
        seenAt: failed ? now.toISOString() : l.seenAt || now.toISOString(),
        kept: true,
      });
    }
  }
  return out;
}

export function buildJobs(rawItems, prevJobs, now = new Date()) {
  const todayKst = new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const prevByKey = new Map(prevJobs.map((j) => [j.key, j]));
  const merged = new Map();
  const byCompany = new Map(); // 회사별 후보 (제목이 조금 달라도 같은 공고면 합치기)

  for (const raw of rawItems) {
    if (!raw.title || !raw.company) continue;
    if (!isRelevant(raw)) continue;
    const it = classify(raw, now);
    const seenAt = it.seenAt || now.toISOString();
    const kept = it.kept;
    delete it.seenAt;
    delete it.kept;
    if (it.deadline && it.deadline < todayKst) continue; // 마감 지난 공고 제외
    const link = { source: it.source, url: it.url, title: it.title, seenAt: seenAt.slice(0, 16) + 'Z' };
    const ck = companyKey(it.company);
    const cands = byCompany.get(ck) || [];
    let cur = merged.get(dedupKey(it)) || cands.find((c) => sameJob(c, it));
    if (!cur) {
      const key = dedupKey(it);
      cur = { ...it, key, links: [link] };
      merged.set(key, cur);
      byCompany.set(ck, [...cands, cur]);
      continue;
    }
    if (cur.links.some((l) => l.url === link.url)) {
      cur.keywords = [...new Set([...(cur.keywords || []), ...(it.keywords || [])])];
      continue;
    }
    // 같은 사이트에 다시 올라온 공고면 옛 링크는 버려요
    if (kept && cur.links.some((l) => l.source === link.source)) continue;
    // 같은 공고가 여러 사이트에 있으면 하나로 합치기
    cur.links.push(link);
    cur.keywords = [...new Set([...(cur.keywords || []), ...(it.keywords || [])])];
    for (const f of ['deadline', 'deadlineLabel', 'postedAt', 'location', 'group', 'badge', 'sectors', 'detailText']) {
      if (!cur[f] && it[f]) cur[f] = it[f];
    }
    if (cur.expMin === null && it.expMin !== null) Object.assign(cur, { expMin: it.expMin, expMax: it.expMax, expAny: it.expAny, newOnly: it.newOnly, expText: it.expText });
    if (SOURCE_PRIORITY.indexOf(it.source) < SOURCE_PRIORITY.indexOf(cur.source)) {
      Object.assign(cur, { source: it.source, url: it.url, sourceId: it.sourceId });
    }
    cur.companyTypes = [...new Set([...cur.companyTypes, ...it.companyTypes])].filter((t, _, a) => t !== '일반' || a.length === 1);
  }

  const nowIso = now.toISOString();
  return [...merged.values()].map((j) => {
    const prev = prevByKey.get(j.key);
    const { sourceId, deadlineText, postedText, detailText, ...rest } = j;
    if (detailText) rest.inlineDetail = detailText;
    return { id: `${j.source}:${sourceId}`, ...rest, firstSeen: prev?.firstSeen || nowIso };
  });
}

async function main() {
  const prev = await readPrev();
  const started = Date.now();
  const raw = [];
  const sources = [];
  const now = new Date();
  // 깊은 수집: 사이트마다 마지막 깊은 수집 뒤 6시간이 지났거나 처음일 때.
  // 접속이 안 돼서 못 한 사이트는 다음 회차에 다시 시도해요.
  const deepAt = { ...(typeof prev.deepAt === 'object' ? prev.deepAt : {}) };
  const isDeep = (id) => PAGED.has(id) && (process.env.DEEP === 'true' || !deepAt[id] || now - new Date(deepAt[id]) >= (DEEP_EVERY_H * 60 - 20) * 60e3);
  const down = new Set(); // 이번에 접속이 안 된 사이트

  // 진행률: 목록 수집 5→55%, 상세 읽기 55→95%, 저장 95→100%
  const totalTicks = SOURCES.reduce((n, s) => n + (s.meta.inhouse ? 3 : KEYWORDS.length), 0);
  let ticks = 0;
  let curName = '';
  hooks.tick = (kw) => {
    ticks++;
    report(5 + (Math.min(ticks, totalTicks) / totalTicks) * 50, `${curName} 공고 목록 (${kw})`);
  };
  await report(3, '수집 시작', { force: true });

  for (const src of SOURCES) {
    curName = src.meta.name;
    const t0 = Date.now();
    const deep = isDeep(src.meta.id);
    let res;
    try {
      res = await src.collect(KEYWORDS, { pages: deep ? DEEP_PAGES : 1 });
      // 깊은 수집 때는 대기업·금융 IT 자회사 이름으로도 첫 쪽을 한 번 더 훑어요
      if (deep && COMPANY_KEYWORDS.length) {
        const extra = await src.collect(COMPANY_KEYWORDS, { pages: 1 });
        const seen = new Set(res.items.map((x) => x.sourceId));
        const add = extra.items.filter((x) => !seen.has(x.sourceId));
        res = { items: [...res.items, ...add], errors: [...res.errors, ...extra.errors] };
        console.log(`[${src.meta.id}] IT 자회사 이름 검색 +${add.length}건`);
      }
    } catch (e) {
      res = { items: [], errors: [e.message] };
    }
    // 기업 채용 사이트는 지금 열린 보안 공고가 없으면 0건이 정상이에요 (오류가 없으면 성공)
    const ok = res.items.length > 0 || (!!src.meta.inhouse && res.errors.length === 0);
    sources.push({
      id: src.meta.id,
      name: src.meta.name,
      inhouse: !!src.meta.inhouse,
      links: src.meta.links || [],
      ok,
      count: res.items.length,
      errors: res.errors.slice(0, 5),
      ms: Date.now() - t0,
    });
    if (deep && !res.errors.length) deepAt[src.meta.id] = now.toISOString();
    if (res.errors.length && !res.items.length) down.add(src.meta.id);
    raw.push(...res.items);
    // 검색형 사이트이거나 이번에 오류가 있었으면, 안 보인 공고를 바로 지우지 않고 잠시 유지해요.
    if (PAGED.has(src.meta.id) || res.errors.length) {
      const kept = keepUnseen(src.meta.id, res.items, prev.jobs || [], { now, failed: res.errors.length > 0 });
      raw.push(...kept);
      if (kept.length) console.log(`[${src.meta.id}] 이번에 안 보인 공고 ${kept.length}건 유지`);
    }
    console.log(`[${src.meta.id}] ${res.items.length}건 (${res.errors.length} errors)${deep ? ` · 깊은 수집 ${DEEP_PAGES}쪽` : ''}`);
    res.errors.forEach((e) => console.log('  !', e));
  }

  // 수집 대상에서 빠진 사이트의 예전 공고는 지워요
  const active = new Set(SOURCES.map((s) => s.meta.id));
  for (let i = raw.length - 1; i >= 0; i--) if (!active.has(raw[i].source)) raw.splice(i, 1);
  const jobs = buildJobs(raw, prev.jobs || []);

  // 상세 요약: 이전에 읽은 공고는 재사용하고, 새 공고만 상세 페이지를 열어요.
  const prevByKey = new Map((prev.jobs || []).map((j) => [j.key, j]));
  const need = [];
  for (const j of jobs) {
    const p = prevByKey.get(j.key);
    const retry = (p?.detailV || 1) < DETAIL_VERSION; // 예전 방식으로 읽은 공고
    if (p?.detail && (p.detail.hasDetail || (p.detailTries >= 2 && !retry))) {
      j.detail = p.detail;
      j.detailTries = p.detailTries || 1;
      j.detailV = p.detailV;
    } else {
      j.detailTries = retry ? 0 : p?.detailTries || 0;
      if (p?.detail) j.detail = p.detail;
      if (!j.inlineDetail && down.has(j.source)) {
        // 접속이 안 되는 사이트의 상세 페이지는 이번에 열지 않아요
        j.detail = j.detail || { hasDetail: false, failed: true };
        if (p?.detailV) j.detailV = p.detailV;
        continue;
      }
      need.push(j);
    }
  }
  need.sort((a, b) => b.score - a.score);
  // 본문이 목록에 같이 온 공고(기업 채용 사이트)는 상세 페이지를 열 필요가 없어서 개수 제한 없이 요약해요
  const inline = need.filter((j) => j.inlineDetail);
  const todo = [...inline, ...need.filter((j) => !j.inlineDetail).slice(0, MAX_NEW_DETAILS)];
  console.log(`상세 페이지: 새로 ${todo.length}건 읽기 (본문 포함 ${inline.length}건, 대기 ${need.length - todo.length}건)`);
  let doneDetails = 0;
  await report(55, `상세 요약 ${todo.length}건 읽는 중`, { force: true });
  await mapLimit(todo, 3, async (j) => {
    // 기업 채용 사이트 공고는 목록에 본문이 같이 와서 바로 요약해요
    let noBrowser = false;
    const text = j.inlineDetail || (await fetchDetailText(j).catch((e) => {
      noBrowser = e instanceof NoBrowserError;
      if (!noBrowser) console.log('  ! detail', j.id, e.message);
      return '';
    }));
    // 브라우저를 못 쓴 건 공고 탓이 아니라서 시도 횟수에 넣지 않고 다음에 다시 읽어요
    if (noBrowser) {
      j.detail = j.detail || { hasDetail: false, failed: true };
      return;
    }
    j.detail = summarizeDetail(text);
    if (!text) j.detail.failed = true;
    j.detailTries += 1;
    j.detailV = DETAIL_VERSION;
    doneDetails++;
    report(55 + (doneDetails / Math.max(1, todo.length)) * 40, `상세 요약 ${doneDetails}/${todo.length}`);
  });
  await closeBrowser();
  await report(96, '정리·저장 중', { force: true });

  for (const j of jobs) {
    const d = j.detail || {};
    delete j.inlineDetail;
    // 제목만으로 '기타'였던 공고는 상세 본문으로 직무를 다시 판단해요
    if (j.role === 'other' && d.hasDetail) {
      const r = roleOf(j, [...(d.duties || []), ...(d.requirements || [])].join('\n'));
      if (r !== 'other') {
        j.role = r;
        j.score = scoreOf(j);
      }
    }
    if (!j.deadline && d.deadlineText) Object.assign(j, parseDeadline(d.deadlineText));
    if (d.address) j.address = d.address;
    j.salary = estimateSalary(j);
  }
  jobs.sort((a, b) => b.score - a.score || (b.postedAt || '').localeCompare(a.postedAt || ''));

  // 사이트별 상세 요약 실패 수 (수집 상태 화면에 표시)
  for (const s of sources) {
    const mine = jobs.filter((j) => j.source === s.id);
    s.listed = mine.length;
    s.detailFailed = mine.filter((j) => j.detail?.failed).length;
  }
  const out = {
    generatedAt: new Date().toISOString(),
    unsupported: UNSUPPORTED,
    tookMs: Date.now() - started,
    deepAt,
    keywords: KEYWORDS,
    sources,
    count: jobs.length,
    jobs,
  };
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(out, null, 0));
  console.log(`총 ${jobs.length}건 저장 → ${OUT}`);
  await flush();
  await report(100, `완료: 공고 ${jobs.length}건 (사이트 반영까지 1~2분)`, { force: true, state: 'success' });

  if (!sources.some((s) => s.ok)) {
    console.error('모든 사이트 수집 실패');
    process.exitCode = 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
