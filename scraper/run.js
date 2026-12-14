// 실행: node scraper/run.js  →  public/data/jobs.json 생성
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYWORDS } from './config.js';
import { isRelevant, classify, dedupKey, sameJob, companyKey, parseDeadline } from './classify.js';
import * as saramin from './sources/saramin.js';
import * as jobkorea from './sources/jobkorea.js';
import * as incruit from './sources/incruit.js';
import { summarizeDetail } from './detail.js';
import { fetchDetailText, closeBrowser, mapLimit } from './fetch-details.js';
import { estimateSalary } from './salary.js';

const MAX_NEW_DETAILS = Number(process.env.MAX_NEW_DETAILS || 80); // 한 번에 새로 읽을 상세 페이지 수

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'public', 'data', 'jobs.json');
// 원티드는 GitHub 서버에서 접속하면 차단(403)돼서 자동 수집에서 뺐어요.
const SOURCES = [saramin, jobkorea, incruit];
// 상세 본문을 가장 잘 주는 사이트를 대표 링크로 써요
const SOURCE_PRIORITY = ['saramin', 'wanted', 'jobkorea', 'incruit'];

async function readPrev() {
  try {
    return JSON.parse(await fs.readFile(OUT, 'utf8'));
  } catch {
    return { jobs: [] };
  }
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
    if (it.deadline && it.deadline < todayKst) continue; // 마감 지난 공고 제외
    const link = { source: it.source, url: it.url, title: it.title };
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
    // 같은 공고가 여러 사이트에 있으면 하나로 합치기
    cur.links.push(link);
    cur.keywords = [...new Set([...(cur.keywords || []), ...(it.keywords || [])])];
    for (const f of ['deadline', 'deadlineLabel', 'postedAt', 'location', 'group', 'badge', 'sectors']) {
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
    const { sourceId, deadlineText, postedText, ...rest } = j;
    return { id: `${j.source}:${sourceId}`, ...rest, firstSeen: prev?.firstSeen || nowIso };
  });
}

async function main() {
  const prev = await readPrev();
  const started = Date.now();
  const raw = [];
  const sources = [];

  for (const src of SOURCES) {
    const t0 = Date.now();
    let res;
    try {
      res = await src.collect(KEYWORDS);
    } catch (e) {
      res = { items: [], errors: [e.message] };
    }
    const ok = res.items.length > 0;
    sources.push({
      id: src.meta.id,
      name: src.meta.name,
      ok,
      count: res.items.length,
      errors: res.errors.slice(0, 5),
      ms: Date.now() - t0,
    });
    if (ok) {
      raw.push(...res.items);
    } else {
      // 이번에 실패한 사이트는 지난 결과를 유지해서 목록이 갑자기 비지 않게 해요.
      const kept = (prev.jobs || []).filter((j) => j.source === src.meta.id);
      raw.push(...kept.map((j) => ({ ...j, sourceId: j.id.split(':')[1], deadlineText: j.deadline || j.deadlineLabel || '', postedText: j.postedAt || '' })));
    }
    console.log(`[${src.meta.id}] ${res.items.length}건 (${res.errors.length} errors)`);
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
    if (p?.detail && (p.detail.hasDetail || p.detailTries >= 2)) {
      j.detail = p.detail;
      j.detailTries = p.detailTries || 1;
    } else {
      j.detailTries = (p?.detailTries || 0);
      need.push(j);
    }
  }
  need.sort((a, b) => b.score - a.score);
  const todo = need.slice(0, MAX_NEW_DETAILS);
  console.log(`상세 페이지: 새로 ${todo.length}건 읽기 (대기 ${need.length - todo.length}건)`);
  await mapLimit(todo, 3, async (j) => {
    const text = await fetchDetailText(j).catch((e) => {
      console.log('  ! detail', j.id, e.message);
      return '';
    });
    j.detail = summarizeDetail(text);
    j.detailTries += 1;
  });
  await closeBrowser();

  for (const j of jobs) {
    const d = j.detail || {};
    if (!j.deadline && d.deadlineText) Object.assign(j, parseDeadline(d.deadlineText));
    if (d.address) j.address = d.address;
    j.salary = estimateSalary(j);
  }
  jobs.sort((a, b) => b.score - a.score || (b.postedAt || '').localeCompare(a.postedAt || ''));

  const out = {
    generatedAt: new Date().toISOString(),
    tookMs: Date.now() - started,
    keywords: KEYWORDS,
    sources,
    count: jobs.length,
    jobs,
  };
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(out, null, 0));
  console.log(`총 ${jobs.length}건 저장 → ${OUT}`);

  if (!sources.some((s) => s.ok)) {
    console.error('모든 사이트 수집 실패');
    process.exitCode = 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
