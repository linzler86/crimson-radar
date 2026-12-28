// 파서/분류기 간단 테스트: node test/run-tests.js
import assert from 'node:assert/strict';
import * as saramin from '../scraper/sources/saramin.js';
import * as jobkorea from '../scraper/sources/jobkorea.js';
import * as incruit from '../scraper/sources/incruit.js';
import { classify, isRelevant, parseExperience, parseDeadline, companyTypesOf } from '../scraper/classify.js';
import { buildJobs, keepUnseen } from '../scraper/run.js';
import * as recruiterSrc from '../scraper/sources/recruiter.js';
import { get as httpGet, eachKeyword, eachPage } from '../scraper/http.js';
import { extractProse, summarizeDetail as summarize } from '../scraper/detail.js';
import refresh, { decide, waitsForHour, MANUAL_DAILY_MAX } from '../api/refresh.js';
import status from '../api/status.js';

const NOW = new Date('2026-12-14T19:00:00Z'); // KST 2026-12-15 04:00
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('✓', name); };

const SARAMIN = `<div class="item_recruit" value="55718108"><div class="area_job"><h2 class="job_tit"><a title="클라우드 보안 진단 컨설턴트 (경력 3~7년)" href="/zf_user/jobs/relay/view?rec_idx=55718108"><span>클라우드 보안 진단 컨설턴트 (경력 3~7년)</span></a></h2>
<div class="job_date"><span class="date">~12/21(월)</span></div>
<div class="job_condition"><span><a>서울</a> <a>영등포구</a></span> <span>경력 3~7년</span> <span>대졸↑</span> <span>정규직</span></div>
<div class="job_sector"><b><a>보안컨설팅</a></b>, <a>취약점진단</a> 외 <span class="job_day">등록일 26/12/10</span></div></div>
<div class="area_corp"><strong class="corp_name"><a> 삼성화재해상보험(주) </a></strong></div></div>`;

const JOBKOREA = `<div class="flex w-full gap-5 p-7"><div class="isolate w-full"><div><span class="font-semibold text-typo-c1-13 text-brand-primary">믿고보는 대기업</span></div>
<a href="https://www.jobkorea.co.kr/Recruit/GI_Read/50473122?Oem_Code=C1"><span class="truncate font-semibold text-typo-b1-18 text-gray900">퍼블릭클라우드 보안 Technical Architect</span></a>
<span><a href="https://www.jobkorea.co.kr/Recruit/GI_Read/50473122?x"><span class="truncate text-gray700 text-typo-b2-16">현대오토에버㈜</span><span class="flex-shrink-0 text-gray500 text-typo-c3-11">현대자동차그룹</span></a></span>
<span class="truncate text-gray900 text-typo-b4-14">서울 강남구</span><span class="truncate text-gray900 text-typo-b4-14">솔루션·SI·CRM·ERP, 보안엔지니어</span>
<span class="flex-shrink-0 text-gray700 text-typo-c1-13">경력3년↑</span><span class="text-gray700 text-typo-c1-13">12/02(수) 등록</span><span class="text-gray700 text-typo-c1-13">•</span><span class="text-typo-c1-13 text-gray700">12/28(월) 마감</span></div></div>`;

const INCRUIT = `<ul class="c_row" jobno="2611100003381"><li class="c_col"><div class="cell_first"><div class="cl_top"><a class="cpname">카카오페이증권(주)</a></div><div class="cl_btm"><a><span> 카카오그룹 </span></a></div></div>
<div class="cell_mid"><div class="cl_top"><a href="https://job.incruit.com/jobdb_info/jobpost.asp?job=2611100003381"><span class="highlight">클라우드</span> <span class="highlight">보안</span> 담당자(시니어)</a></div>
<div class="cl_md"><span>경기 성남시 분당구</span><span>경력 7년↑</span><span>학력무관</span><span>정규직</span></div><div class="cl_btm"><span>네트워크·보안엔지니어,</span> <span>응용개발자</span></div></div>
<div class="cell_last"><div class="cl_btm"><span>채용시</span><span>(2026.11.10 등록)</span></div></div></li></ul>`;


t('saramin parse', () => {
  const [it] = saramin.parse(SARAMIN);
  assert.equal(it.sourceId, '55718108');
  assert.equal(it.company, '삼성화재해상보험(주)');
  assert.equal(it.expText, '경력 3~7년');
  assert.equal(it.location, '서울 영등포구');
  const c = classify(it, NOW);
  assert.equal(c.role, 'diag');
  assert.deepEqual(c.domains, ['cloud']);
  assert.ok(c.companyTypes.includes('보험') && c.companyTypes.includes('대기업') && c.companyTypes.includes('금융'));
  assert.equal(c.deadline, '2026-12-21');
  assert.equal(c.postedAt, '2026-12-10');
  assert.equal(c.expMin, 3); assert.equal(c.expMax, 7);
});

t('jobkorea parse', () => {
  const [it] = jobkorea.parse(JOBKOREA);
  assert.equal(it.sourceId, '50473122');
  assert.equal(it.title, '퍼블릭클라우드 보안 Technical Architect');
  assert.equal(it.company, '현대오토에버㈜');
  assert.equal(it.group, '현대자동차그룹');
  assert.equal(it.expText, '경력3년↑');
  const c = classify(it, NOW);
  assert.equal(c.role, 'manager');
  assert.equal(c.deadline, '2026-12-28');
  assert.equal(c.postedAt, '2026-12-02');
  assert.ok(c.companyTypes.includes('대기업'));
});

t('incruit parse', () => {
  const [it] = incruit.parse(INCRUIT);
  assert.equal(it.title, '클라우드 보안 담당자(시니어)');
  assert.equal(it.expText, '경력 7년↑');
  const c = classify(it, NOW);
  assert.equal(c.role, 'manager');
  assert.ok(c.companyTypes.includes('증권'));
  assert.equal(c.deadlineLabel, '상시채용');
  assert.equal(c.postedAt, '2026-11-10');
});


t('relevance filter', () => {
  const ok = (title) => isRelevant({ title, sectors: '' });
  assert.ok(ok('클라우드 보안 진단 컨설턴트'));
  assert.ok(ok('인프라 취약점 진단 경력직'));
  assert.ok(ok('정보보호 담당자 채용'));
  assert.ok(!ok('보안요원 채용(주간)'));
  assert.ok(!ok('진단검사의학과 임상병리사'));
  assert.ok(!ok('클라우드 보안 솔루션 영업 담당'));
  assert.ok(!ok('2027년 코닝정밀소재 대졸 정규직 신입 채용'));
});

t('experience parsing', () => {
  assert.deepEqual(parseExperience('신입·경력1년↑'), { expMin: 0, expMax: null, expAny: false, newOnly: false });
  assert.equal(parseExperience('경력무관').expAny, true);
  assert.equal(parseExperience('신입').newOnly, true);
  assert.equal(parseExperience('경력', 'Security Engineer (3년 이상)').expMin, 3);
});

t('deadline parsing', () => {
  assert.equal(parseDeadline('~01/05(화)', NOW).deadline, '2027-01-05');
  assert.equal(parseDeadline('오늘마감', NOW).deadline, '2026-12-15');
  assert.equal(parseDeadline('상시채용', NOW).deadlineLabel, '상시채용');
});

t('company types', () => {
  assert.deepEqual(companyTypesOf({ company: 'KB국민은행' }).sort(), ['금융', '대기업'].sort());
  assert.ok(companyTypesOf({ company: '이글루코퍼레이션' }).includes('보안전문'));
  assert.ok(companyTypesOf({ company: '금융보안원' }).includes('공공'));
  assert.deepEqual(companyTypesOf({ company: '오늘의집' }), ['일반']);
});

t('merge duplicates across sources', () => {
  const a = saramin.parse(SARAMIN)[0];
  const b = { ...a, source: 'jobkorea', sourceId: '1', url: 'https://jk/1', title: '클라우드 보안 진단 컨설턴트(경력 3~7년)', company: '삼성화재해상보험㈜' };
  const jobs = buildJobs([a, b], [], NOW);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].links.length, 2);
  assert.equal(jobs[0].source, 'saramin');
});


import { sameJob, companyKey } from '../scraper/classify.js';
t('fuzzy same-job matching', () => {
  const j = (company, title, expMin = 5) => ({ company, title, expMin });
  assert.ok(sameJob(j('엔에이치엔클라우드(주)', '[NHN Cloud] 모의해킹 및 Red Team 운영'), j('엔에이치엔클라우드㈜', '모의해킹 및 Red Team 운영 (경력)')));
  assert.ok(sameJob(j('에스케이쉴더스(주)', 'Cloud 보안 컨설팅 경력직 채용', 3), j('에스케이쉴더스㈜', 'Cloud 보안 컨설팅 경력 채용', 3)));
  assert.ok(!sameJob(j('에스케이쉴더스㈜', 'Cloud 보안 컨설팅 경력직 채용', 3), j('에스케이쉴더스㈜', 'Cloud 보안 컨설팅 PM 경력직 채용', 7)));
  assert.ok(!sameJob(j('(주)신한은행', '[신한은행] 취약점 진단/모의해킹 경력직 채용'), j('(주)신한은행', '[신한은행] 보안 인프라 아키텍트 경력직 채용')));
});
t('do not merge different positions', () => {
  const j = (company, title) => ({ company, title, expMin: 3 });
  assert.ok(!sameJob(j('신세계I&C', '정보보안 분야 인재모집(보안진단)'), j('신세계I&C', '정보보안 분야 인재모집')));
  assert.ok(!sameJob(j('(주)에이치알비즈코리아', '게임 및 웹 모의해킹/게임보안 분석 및 대응 담당/세계적 게임사'), j('(주)에이치알비즈코리아', '[악성코드 분석] 게임보안 분석 및 대응 담당/세계적 게임사')));
  assert.ok(sameJob(j('㈜페이타랩', '[패스오더] `정보보호 담당자(전자금융 규제 대응)` 채용'), j('페이타랩(패스오더)', '정보보호 담당자(전자금융 규제 대응)')));
});

import * as kakao from '../scraper/sources/kakao.js';
import * as greenhouse from '../scraper/sources/greenhouse.js';
import { summarizeDetail } from '../scraper/detail.js';
t('kakao careers parse + inline detail', () => {
  const items = kakao.parse({ jobList: [
    { realId: 'S-4771', closeFlag: false, jobOfferTitle: '[공동체] 카카오모빌리티 정보보호 관리체계 및 컴플라이언스 담당자', companyName: '카카오모빌리티', locationName: '판교', endDate: '2026-12-31 23:59:59', regDate: '2026-12-01', workContentDesc: '<ul><li>ISMS-P 인증 운영</li><li>클라우드(AWS) 보안 점검</li></ul>', qualification: '<p>정보보호 경력 3년 이상</p>' },
    { realId: 'S-1', closeFlag: false, jobOfferTitle: '백엔드 개발자', companyName: '카카오' },
  ] });
  assert.equal(items.length, 1);
  assert.equal(items[0].url, 'https://careers.kakao.com/jobs/S-4771');
  const c = classify(items[0], NOW);
  assert.equal(c.deadline, '2026-12-31');
  assert.equal(c.role, 'manager');
  const d = summarizeDetail(items[0].detailText);
  assert.ok(d.duties.some((x) => x.includes('ISMS-P')));
  assert.ok(d.requirements[0].includes('3년'));
});
t('greenhouse parse', () => {
  const items = greenhouse.parse({ jobs: [
    { id: 6960856003, title: '보안 엔지니어 (클라우드 보안) (Security Engineer)', absolute_url: 'https://www.coupang.jobs/6960856003', location: { name: 'Seoul' }, content: '&lt;h3&gt;합류하면 함께할 업무예요&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;AWS 보안 설계&lt;/li&gt;&lt;/ul&gt;' },
    { id: 2, title: 'Product Owner', content: '' },
  ] }, { company: '쿠팡', group: '쿠팡' });
  assert.equal(items.length, 1);
  const c = classify(items[0], NOW);
  assert.ok(c.domains.includes('cloud'));
  assert.ok(c.companyTypes.includes('대기업'));
  assert.match(c.detailText, /AWS 보안 설계/);
});
t('big-corp combined posting relevance', () => {
  assert.ok(isRelevant({ title: '2026년 IT부문 경력사원 수시채용', company: '(주)신한은행', sectors: '정보보안, 클라우드' }));
  assert.ok(!isRelevant({ title: '2026년 IT부문 경력사원 수시채용', company: '(주)오늘의집', sectors: '정보보안' }));
});

import * as sk from '../scraper/sources/sk.js';
import * as toss from '../scraper/sources/toss.js';
t('SK careers parse', () => {
  const items = sk.parse({ success: true, totalCount: 1, list: [{ noticeID: 'R262485', title: '보안 진단 엔지니어', jobRole: '정보보안', recruitType: '경력', workingArea: '경기/인천', corpName: 'SK주식회사(AX)', start: '2026년 11월 04일(수)', end: '2026년 12월 21일(월)' }] });
  assert.equal(items[0].url, 'https://www.skcareers.com/Recruit/Detail/R262485');
  const c = classify(items[0], NOW);
  assert.equal(c.deadline, '2026-12-21');
  assert.equal(c.role, 'diag');
  assert.ok(c.companyTypes.includes('대기업'));
});
t('Toss next-data parse', () => {
  const nd = { props: { pageProps: { dehydratedState: { queries: [{ state: { data: [{ id: 1, positions: [
    { id: 7711619003, title: 'Information Security Manager (보안정책)', company: '토스', category: 'security', subcategory: '정보 보안', detailedPositionName: '3년 이상', keywords: ['보안'], hasClosingDate: false },
    { id: 2, title: 'Product Designer', company: '토스', category: 'design' },
    { id: 3, title: 'Security Engineer (클라우드 보안)', company: '토스뱅크', category: 'security', hasClosingDate: false },
  ] }] } }] } } } };
  const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nd)}</script></html>`;
  const items = toss.parse(html);
  assert.equal(items.length, 2);
  assert.equal(items[1].company, '토스뱅크(토스)');
  const c = classify(items[1], NOW);
  assert.ok(c.companyTypes.includes('금융') && c.domains.includes('cloud'));
});

// ── 수집 실행 판단 (api/refresh.js)
const T0 = Date.parse('2026-12-16T03:30:00Z'); // 한국 시간 12:30
const run = (min, o = {}) => ({ event: 'workflow_dispatch', status: 'completed', conclusion: 'success', display_title: '자동 수집', created_at: new Date(T0 - min * 60e3).toISOString(), ...o });
const auto = (runs, now = T0) => decide(runs, { auto: true, now });
t('자동 실행: 시각이 바뀌면 실행, 같은 시각에는 한 번만', () => {
  assert.equal(auto([]).run, true);
  assert.equal(auto([run(29)]).run, false); // 12:01 에 이미 수집
  assert.equal(auto([run(31)]).run, true); // 마지막이 11:59
  assert.equal(auto([run(25, { conclusion: 'cancelled' })]).run, false); // 취소한 건 그 시각에 다시 하지 않음
  assert.equal(auto([run(40, { status: 'in_progress', conclusion: null })]).running, true);
});
t('실패한 자동 실행은 15분 뒤 한 번만 더', () => {
  const bad = { conclusion: 'failure' };
  assert.equal(auto([run(10, bad)]).run, false);
  assert.equal(auto([run(16, bad), run(80)]).run, true);
  assert.equal(auto([run(16, bad), run(29, bad)]).run, false);
});
t('45분부터는 정시를 기다림', () => {
  assert.equal(waitsForHour(Date.parse('2026-12-16T03:45:10Z')), true);
  assert.equal(waitsForHour(Date.parse('2026-12-16T04:00:01Z')), false);
});
t('5분마다 불러도 하루 24번만, 모두 정각에 시작', () => {
  const runs = [];
  for (let m = 0; m < 24 * 60; m += 5) {
    const now = Date.parse('2026-12-16T00:00:01Z') + m * 60e3;
    if (!waitsForHour(now) && auto(runs, now).run) runs.push(run(0, { created_at: new Date(now).toISOString() }));
  }
  assert.equal(runs.length, 24);
  assert.ok(runs.every((r) => new Date(r.created_at).getUTCMinutes() === 0));
});
t('수동 실행: 10분 쿨다운과 하루 한도', () => {
  const manual = (runs) => decide(runs, { auto: false, now: T0 }).run;
  assert.equal(manual([run(4)]), false);
  assert.equal(manual([run(12)]), true);
  const many = Array.from({ length: MANUAL_DAILY_MAX }, (_, i) => run(15 + i * 12, { display_title: '수동 수집' }));
  assert.equal(manual(many), false);
  assert.equal(auto(many, T0 + 60 * 60e3).run, true);
});
{
  // 가짜 GitHub 로 API 전체를 확인해요. runs: 워크플로별 실행 목록
  const keep = { fetch: globalThis.fetch, now: Date.now, env: { ...process.env } };
  Object.assign(process.env, { GH_TOKEN: 'x', GH_REPO: 'a/crimson-radar' });
  const call = async (handler, req, { at = T0, runs = {}, fail } = {}) => {
    const sent = [];
    Date.now = () => at;
    globalThis.fetch = async (u, i = {}) => {
      const wf = (u.match(/(\w+)\.yml/) || [])[1];
      const J = (o, status = 200) => new Response(status === 204 ? null : JSON.stringify(o), { status });
      if (fail?.(u)) return J({}, fail(u));
      if (i.method && i.method !== 'GET') { sent.push(`${i.method} ${u.split('/actions/')[1]}${i.body ? ' ' + i.body : ''}`); return J(null, 204); }
      if (/\/runs\?/.test(u)) return J({ workflow_runs: runs[wf] || [] });
      return J({ jobs: [] });
    };
    let out;
    const res = { setHeader() {}, status: (code) => ({ json: (j) => (out = { code, ...j }), end: () => (out = { code }) }) };
    await handler({ query: {}, headers: {}, ...req }, res);
    return { out, sent };
  };
  const GET = { method: 'GET', query: { auto: '1' } };
  const pre = T0 + 20 * 60e3; // 12:50
  const r = {
    fail: await call(refresh, GET, { fail: () => 500 }),
    noNews: await call(refresh, GET, { fail: (u) => u.includes('briefing.yml') && 404 }),
    both: await call(refresh, GET),
    manual: await call(refresh, { method: 'POST' }),
    get: await call(refresh, { method: 'GET' }),
    clock: await call(refresh, GET, { at: pre }),
    clockOn: await call(refresh, GET, { at: pre, runs: { clock: [run(1, { status: 'in_progress' })] } }),
    status: await call(status, { method: 'GET' }, { runs: { collect: [run(3, { conclusion: 'cancelled' })] } }),
    statusRun: await call(status, { method: 'GET' }, { runs: { collect: [run(1, { status: 'queued', conclusion: null, display_title: '수동 수집' })] } }),
    stop: await call(refresh, { method: 'POST', query: { stop: '1' } }, { runs: { collect: [run(1, { id: 9, status: 'in_progress', display_title: '수동 수집' }), run(2, { id: 8, status: 'in_progress' })] } }),
    stopGet: await call(refresh, { method: 'GET', query: { stop: '1' } }),
  };
  globalThis.fetch = keep.fetch;
  Date.now = keep.now;
  process.env = keep.env;
  t('GitHub 조회 실패 시 자동 실행 안 함', () => { assert.equal(r.fail.sent.length, 0); assert.equal(r.fail.out.code, 502); });
  t('뉴스 저장소 권한이 없어도 채용 수집은 실행', () => { assert.equal(r.noNews.out.news, 'error-404'); assert.equal(r.noNews.out.queued, true); assert.equal(r.noNews.sent.length, 1); });
  t('한 번 부르면 두 저장소를 깨움', () => { assert.equal(r.both.sent.length, 2); assert.ok(r.both.sent.every((x) => x.includes('"auto":"true"'))); });
  t('버튼은 채용 수집만, GET 단독은 거절', () => { assert.equal(r.manual.sent.length, 1); assert.ok(r.manual.sent[0].includes('"auto":"false"')); assert.equal(r.get.out.code, 405); });
  t('정시 전에는 대기 작업만 한 번 시작', () => {
    assert.equal(r.clock.out.clock, 'started');
    assert.match(r.clock.sent.join(), /^POST workflows\/clock\.yml/);
    assert.equal(r.clockOn.out.clock, 'waiting');
    assert.equal(r.clockOn.sent.length, 0);
  });
  t('상태: 마지막 결과와 수동 수집 여부', () => {
    assert.equal(r.status.out.running, false); assert.equal(r.status.out.lastConclusion, 'cancelled');
    assert.deepEqual([r.statusRun.out.running, r.statusRun.out.manual, r.statusRun.out.text], [true, true, '수집 대기 중']);
  });
  t('중지 버튼: 진행 중인 수동 수집만 멈춤', () => {
    assert.deepEqual(r.stop.sent, ['POST runs/9/cancel']);
    assert.equal(r.stopGet.out.code, 405); assert.equal(r.stopGet.sent.length, 0);
  });

}
{
  const keep = globalThis.fetch;
  const tryGet = async (fail, times) => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; if (calls <= times) return fail(); return new Response('ok'); };
    const r = await httpGet('https://example.test/', { retryDelayMs: 1 }).catch((e) => e.message);
    return [r, calls];
  };
  const timeout = () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT', message: 'Connect Timeout' } }); };
  const once = await tryGet(timeout, 1);
  const always = await tryGet(timeout, 9);
  const denied = await tryGet(() => new Response('', { status: 403 }), 9);
  globalThis.fetch = keep;
  t('연결 시간 초과는 한 번 더 시도, 403은 다시 시도하지 않음', () => {
    assert.deepEqual(once, ['ok', 2]);
    assert.equal(always[1], 2);
    assert.equal(denied[1], 1);
  });
}

{
  const down = Object.assign(new Error('fetch failed'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } });
  let tried = 0;
  const r1 = await eachKeyword(['a', 'b', 'c', 'd', 'e'], async () => { tried++; throw down; }, { delayMs: 0 });
  let n403 = 0;
  const r2 = await eachKeyword(['a', 'b', 'c', 'd', 'e'], async () => { n403++; throw new Error('HTTP 500'); }, { delayMs: 0 });
  t('연결이 3번 연속 안 되면 남은 검색어는 건너뜀 (HTTP 오류는 계속)', () => {
    assert.equal(tried, 3);
    assert.match(r1.errors.at(-1), /2개는 이번에 건너뛰/);
    assert.equal(n403, 5);
    assert.equal(r2.errors.length, 5);
  });
  const mk = (...ids) => ids.map((x) => ({ sourceId: x }));
  const pagesOf = async (list, opt) => { let c = 0; const out = await eachPage(async (p) => { c++; const v = list[p - 1]; if (v instanceof Error) throw v; return v; }, { delayMs: 0, seen: new Set(), ...opt }); return [out.length, c]; };
  const a = await pagesOf([mk('1', '2'), mk('3'), mk('4'), mk('5')], { pages: 4 });
  const b = await pagesOf([mk('1', '2'), mk('1', '2'), mk('9')], { pages: 4 });
  const c = await pagesOf([mk('1'), new Error('x')], { pages: 4 });
  const d = await pagesOf([mk('1'), mk('2')], { pages: 1 });
  t('쪽 넘기기: 새 공고가 없으면 멈추고, 뒤쪽 실패는 앞쪽을 살림', () => { assert.deepEqual([a, b, c, d], [[5, 4], [4, 2], [1, 2], [1, 1]]); });
}
t('이번에 안 보인 공고는 72시간 유지, 접속 실패 중에는 계속 유지', () => {
  const now = new Date('2026-12-16T03:00:00Z');
  const raw = (o) => ({ source: 'saramin', sourceId: '11111111', title: '클라우드 보안 엔지니어', company: '가나', url: 'https://s/?rec_idx=11111111', expText: '경력 3년↑', deadlineText: '~ 01/10', postedText: '', keywords: ['클라우드 보안'], ...o });
  const jk = raw({ source: 'jobkorea', sourceId: '22222222', url: 'https://j/22222222' });
  const first = buildJobs([raw({}), jk], [], now);
  assert.equal(first.length, 1);
  assert.equal(first[0].links.length, 2);
  // 1시간 뒤: 사람인 첫 쪽에서 밀려남, 잡코리아는 보임
  const later = new Date(now.getTime() + 3600e3);
  const kept = keepUnseen('saramin', [], first, { now: later });
  const second = buildJobs([...kept, jk], first, later);
  assert.equal(second.length, 1);
  assert.equal(second[0].links.length, 2);
  assert.equal(second[0].id, first[0].id);
  assert.equal(second[0].firstSeen, first[0].firstSeen);
  assert.equal(second[0].deadline, '2027-01-10');
  assert.equal(second[0].expMin, 3);
  assert.ok(!('kept' in second[0]) && !('seenAt' in second[0]));
  // 73시간 동안 안 보이면 내려간 것으로, 접속 실패면 유지
  const far = new Date(now.getTime() + 73 * 3600e3);
  assert.equal(keepUnseen('saramin', [], second, { now: far }).length, 0);
  assert.equal(keepUnseen('saramin', [], second, { now: far, failed: true }).length, 1);
  // 다시 보이면 유지 목록에 넣지 않음
  assert.equal(keepUnseen('saramin', [raw({})], second, { now: later }).length, 0);
  // 대표 사이트에서만 내려가면 남은 사이트가 대표가 됨
  const only = buildJobs(keepUnseen('jobkorea', [], second, { now: later }), second, later);
  assert.equal(only[0].id, 'jobkorea:22222222');
});
t("'23시 마감'은 오늘 마감", () => { assert.equal(parseDeadline('23시 마감', new Date('2026-12-16T03:00:00Z')).deadline, '2026-12-16'); });
t('기사처럼 쓴 본문에서 업무·자격·우대 뽑기', () => {
  const body = '가나다 주식회사가 클라우드 보안 담당자 채용을 진행한다. 주요 업무는 방화벽과 권한 관리, 클라우드 보안 정책 운영, 신규 서비스 보안성 검토 등이다. 지원 자격은 정보보안 관련 경력 5년 이상이며 AWS 환경 운영 경험이 필요하다. 정보보안기사 등 관련 자격증을 가진 지원자는 우대한다. 지원서 접수는 12월 31일까지 홈페이지에서 진행된다.';
  const s = extractProse(body);
  assert.equal(s.duties.length, 1);
  assert.equal(s.requirements.length, 1);
  assert.equal(s.preferred.length, 1);
  assert.equal(summarize(body).hasDetail, true);
  assert.deepEqual(summarize('주요업무\n• 취약점 진단\n자격요건\n• 경력 3년 이상이며 관련 업무 경험이 있는 분').duties, ['취약점 진단']);
});
t('건물 경비·안내 공고는 빼고 정보보안 공고는 남김', () => {
  const r = (title) => isRelevant({ title, company: '가나', sectors: '' });
  assert.equal(r('판교 사옥 보안대원 모집'), false);
  assert.equal(r('[DMC역] YTN 보안 데스크 직원 채용'), false);
  assert.equal(r('정보보안 담당자 채용'), true);
  assert.equal(r('정보보안 직원 모집'), true);
  assert.equal(r('클라우드 보안 엔지니어'), true);
});

t('IT 자회사 예전 채용 사이트(신한DS) 목록: 접수 중인 보안 공고만, 사이트 마감일 사용', () => {
  const json = { list: [
    { jobnoticeName: '정보보안LAB(레드팀) 경력직 수시채용 (~채용 시 마감)', jobnoticeSn: 270508, recruitClassName: '정보보안', receiptState: '접수중', systemKindCode: 'MRS2', applyEndDate: { time: 1801407599000 }, applyStartDate: { time: 1797000000000 } },
    { jobnoticeName: 'DBA 경력직 수시채용 (~채용 시 마감)', jobnoticeSn: 274587, recruitClassName: '금융IT인프라', receiptState: '접수중', systemKindCode: 'MRS2' },
    { jobnoticeName: '[하나금융TI] 신입공채 (금융 보안 전문가 모집)', jobnoticeSn: 273746, recruitClassName: '신입채용', receiptState: '접수마감', systemKindCode: 'MRS2' },
  ] };
  const items = recruiterSrc.parse(json, { sub: 'shinhands', company: '신한DS', group: '신한금융그룹' });
  assert.equal(items.length, 1);
  assert.equal(items[0].sourceId, 'shinhands-270508');
  assert.equal(items[0].deadlineText, '2027-01-31');
  assert.match(items[0].url, /shinhands\.recruiter\.co\.kr\/app\/jobnotice\/view\?systemKindCode=MRS2&jobnoticeSn=270508/);
  assert.equal(items[0].sectors, '정보보안');
});

t('그룹 IT 자회사 분류: 금융 IT 자회사는 금융권, KT 오탐 제거, 보안 분야 직무', () => {
  const ty = (company) => companyTypesOf({ company, title: '' });
  for (const c of ['(주)신한디에스', '신한DS', '㈜하나금융티아이', '(주) KB데이타시스템', '우리에프아이에스(주)']) {
    assert.ok(ty(c).includes('IT자회사') && ty(c).includes('금융') && ty(c).includes('대기업'), c);
  }
  for (const c of ['삼성에스디에스(주)', 'LG CNS', '현대오토에버㈜', '㈜CJ올리브네트웍스', '(주)신세계아이앤씨', 'KT DS']) {
    assert.ok(ty(c).includes('IT자회사') && ty(c).includes('대기업') && !ty(c).includes('금융'), c);
  }
  assert.ok(!ty('(주)케이티아이').includes('대기업'));
  assert.ok(ty('(주)케이티디에스').includes('대기업'));
  const lg = classify({ title: '보안 분야 전 영역 전문가 모집(경력)', company: 'LG CNS', expText: '경력', deadlineText: '', postedText: '' }, NOW);
  assert.notEqual(lg.role, 'other');
});

t('IT 자회사 같은 공고 합치기: 신한DS=신한디에스, 제목의 (~채용 시 마감) 무시', () => {
  const a = { company: '신한DS', title: '정보보안LAB(레드팀) 경력직 수시채용 (~채용 시 마감)', expMin: null };
  const b = { company: '(주)신한디에스', title: '정보보안LAB(레드팀) 경력직 수시채용', expMin: null };
  assert.ok(sameJob(a, b));
  assert.equal(companyKey('엘지씨엔에스(주)'), companyKey('LG CNS'));
  assert.equal(companyKey('(주)신세계아이앤씨'), companyKey('신세계I&C'));
  assert.equal(companyKey('교보디티에스'), companyKey('교보DTS'));
  assert.ok(!sameJob({ company: '신한DS', title: '보안운영 경력직 수시채용' }, { company: '신한DS', title: '보안운영(상황근무) 경력직 수시채용' }));
});

t('대기업 직무분류 보강 규칙: 제목이 보안 아닌 특정 직무면 제외, 일반 경력 채용은 유지', () => {
  assert.equal(isRelevant({ title: '[신세계아이앤씨] 퍼블릭클라우드 솔루션아키텍처(SA) 직무 인재모집(채용시 마감)', company: '(주)신세계아이앤씨', sectors: '응용개발자, IT기술지원, 네트워크·보안엔지니어' }), false);
  assert.equal(isRelevant({ title: '2026년 하반기 경력사원 채용', company: '(주)신한디에스', sectors: '정보보안, 보안엔지니어' }), true);
});

console.log(`\n${n}개 테스트 통과`);
