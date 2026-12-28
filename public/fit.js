// 내 경력 적합도 계산 (브라우저에서 계산해서, 프로필을 바꾸면 순위도 바로 바뀌어요)

export const PROFILE_VERSION = 3;
// 기본 프로필은 일반값이에요. 내 정보(입사일, 현 직장, 역량, 자격증)는
// 사이트의 '내 프로필'에서 입력하면 그 기기 브라우저에만 저장돼요. (코드/서버에는 올라가지 않아요)
export const DEFAULT_PROFILE = {
  v: PROFILE_VERSION,
  start: '', // 경력 시작일 (비어 있으면 3년차 기준으로 계산)
  current: '', // 현 직장: 이 회사 공고는 맨 아래로 보내요
  currentRe: '',
  skills: ['클라우드', 'CSPM', 'AWS', 'Azure', '취약점 진단', '인프라 진단', '웹/앱 진단', '주요정보통신기반시설', '컴플라이언스(ISMS-P·KISA)', '보고서 작성'],
  certs: [],
};

export const SKILLS = [
  { k: '클라우드', re: /클라우드|cloud/i, w: 3 },
  { k: 'CSPM', re: /cspm|클라우드\s?보안\s?(형상|설정|점검|진단)|misconfig/i, w: 3 },
  { k: 'CNAPP/Wiz', re: /cnapp|cwpp|\bwiz\b|prisma\s?cloud|orca|defender\s?for\s?cloud|lacework/i, w: 3 },
  { k: 'AWS', re: /\baws\b|amazon\s?web/i, w: 3 },
  { k: 'Azure', re: /azure/i, w: 2 },
  { k: 'GCP', re: /\bgcp\b|google\s?cloud/i, w: 2 },
  { k: 'IAM', re: /\biam\b|권한\s?(관리|설계)|접근\s?통제/i, w: 1 },
  { k: 'ASM(공격 표면 관리)', re: /\basm\b|공격\s?표면|attack\s?surface|외부\s?노출\s?자산|attack\s?path/i, w: 2 },
  { k: 'Kubernetes/컨테이너', re: /kubernetes|쿠버네티스|\bk8s\b|컨테이너|container|docker/i, w: 1 },
  { k: '취약점 진단', re: /취약점\s?(진단|점검|분석|관리)|보안\s?(진단|점검)|기술적\s?(진단|점검|취약점)/i, w: 3 },
  { k: '인프라 진단', re: /인프라|서버|unix|linux|리눅스|윈도우|windows|dbms|\bdb\b|네트워크\s?장비|보안\s?장비|\bwas\b|웹\s?서버|미들웨어/i, w: 2 },
  { k: '웹/앱 진단', re: /웹|web|모바일|어플리케이션|애플리케이션|application|owasp/i, w: 2 },
  { k: '모의해킹', re: /모의\s?해킹|침투\s?(테스트|시험)|penetration|pentest/i, w: 2 },
  { k: '주요정보통신기반시설', re: /주요\s?정보\s?통신\s?기반\s?시설|기반\s?시설/i, w: 3 },
  { k: '전자금융기반시설', re: /전자\s?금융/i, w: 2 },
  { k: '컴플라이언스(ISMS-P·KISA)', re: /isms|kisa|컴플라이언스|compliance|인증\s?(심사|대응|취득)|iso\s?2700\d/i, w: 2 },
  { k: 'CVE·패치 관리', re: /\bcve\b|패치|취약\s?버전|\beol\b|위협\s?(분석|인텔리전스)|threat/i, w: 2 },
  { k: '보안성 검토·예외 심사', re: /보안성\s?검토|보안\s?(검토|리뷰|설계\s?검토)|아키텍처\s?검토|예외\s?(심사|관리)|설계\s?리뷰/i, w: 2 },
  { k: '로그 분석(Splunk·Athena)', re: /splunk|athena|로그\s?(분석|점검)|elk|opensearch|cloudtrail/i, w: 1 },
  { k: '보안 기준·가이드 수립', re: /가이드|기준\s?(수립|정립|개정|마련)|정책\s?(수립|개정)|보안\s?표준/i, w: 1 },
  { k: 'Python/API 자동화', re: /python|파이썬|스크립트|script|자동화|automation/i, w: 2 },
  { k: '보안 컨설팅', re: /컨설팅|컨설턴트|consult/i, w: 1 },
  { k: '보고서 작성', re: /보고서|리포트|report/i, w: 1 },
  { k: 'Burp Suite', re: /burp/i, w: 1 },
  { k: 'DevSecOps', re: /devsecops|ci\/cd|파이프라인|pipeline|iac|terraform/i, w: 1 },
];

// 요구사항에 있으면 '보완 필요'로 표시할 항목 (프로필 스킬에 추가하면 사라져요)
export const GAPS = [
  { k: '개발 역량', re: /java\b|c\+\+|golang|\bc#|개발\s?(경력|경험|역량)|코딩\s?테스트|소프트웨어\s?개발/i },
  { k: '침해사고 대응/포렌식', re: /침해\s?사고|포렌식|forensic|incident\s?response|\bdfir\b/i },
  { k: '보안관제/SIEM', re: /관제|siem|soar|\bsoc\b/i },
  { k: '리버싱/악성코드', re: /리버싱|reversing|리버스\s?엔지니어링|악성\s?코드|malware/i },
  { k: '레드팀/AD 공격', re: /레드\s?팀|red\s?team|active\s?directory|\bad\s?환경/i },
  { k: '영어 커뮤니케이션', re: /영어|english|영문/i },
  { k: '팀 리딩 경험', re: /팀장|리딩\s?경험|매니징|people\s?manag|조직\s?관리/i },
  { k: '보안 솔루션 운영', re: /솔루션\s?(운영|구축)|방화벽|ips\b|dlp|nac\b|edr/i },
];

const CERT_RE = /(oscp|osep|oswe|oscp\+|crto|cissp|cisa|cism|ccsp|ceh|정보\s?보안\s?기사|정보\s?처리\s?기사|aws[^,\n]{0,20}(certified|자격|security|specialty)|azure[^,\n]{0,10}(az-\d+|자격)|\bcka\b|ckad|cks\b|isms-?p\s?인증\s?심사원|pmp)/gi;

export function yearsFrom(start, now = new Date()) {
  if (!start) return 3; // 프로필 미설정: 3년차 기준
  return Math.max(0, (now - new Date(start + 'T00:00:00+09:00')) / (365.25 * 864e5));
}

const has = (arr, k) => arr.some((x) => x.toLowerCase() === k.toLowerCase());

export function fitOf(job, profile, now = new Date()) {
  const Y = yearsFrom(profile.start, now);
  const d = job.detail || {};
  const reasons = [];
  const say = (ok, text) => reasons.push({ ok, text });

  // 1) 직무 (35)
  const cloud = job.domains?.includes('cloud');
  let role = 8;
  if (job.role === 'diag') role = cloud ? 35 : 30;
  else if (job.role === 'manager') role = cloud ? 28 : 22;
  else role = cloud ? 14 : 8;
  if (job.role === 'diag') say('yes', cloud ? '1순위: 클라우드 진단 직무' : '2순위: 인프라/웹 진단 직무');
  else if (job.role === 'manager') say(cloud ? 'yes' : 'mid', cloud ? '클라우드 보안 담당자 직무' : '보안 담당자 직무');
  else say('no', '진단/담당자 외 보안 직무');

  // 2) 연차 (25)
  let exp = 12;
  const min = job.expMin ?? null;
  const max = job.expMax ?? null;
  const yTxt = `${Math.floor(Y)}년차`;
  if (job.newOnly) {
    exp = 3;
    say('no', '신입 대상 공고');
  } else if (job.expAny || min === 0 && max === null) {
    exp = 22;
    say('yes', `경력 무관/신입·경력 (${yTxt} 지원 가능)`);
  } else if (/^경력$/.test((job.expText || '').trim()) && !/\d\s*년/.test(job.title)) {
    exp = 18;
    say('mid', '경력직 (요구 연차는 원문 확인)');
  } else if (min === null) {
    exp = 14;
    say('mid', '경력 요건 원문 확인 필요');
  } else if (min <= Y + 0.2 && (max === null || Y <= max + 0.5)) {
    exp = 25;
    say('yes', `경력 ${min}${max ? '~' + max : ''}년 요건 충족 (${yTxt})`);
  } else if (max !== null && Y > max + 0.5) {
    exp = 14;
    say('mid', `경력 ${min}~${max}년 대상 (연차가 더 높음)`);
  } else if (min <= Y + 1.2) {
    exp = 18;
    say('mid', `경력 ${min}년↑ 요건, 약간 부족 (${yTxt})`);
  } else if (min <= Y + 2.2) {
    exp = 9;
    say('no', `경력 ${min}년↑ 요건 (${Math.ceil(min - Y)}년 부족)`);
  } else {
    exp = 2;
    say('no', `경력 ${min}년↑ 요건 (차이 큼)`);
  }

  // 3) 역량 매칭 (30)
  const body = [job.title, ...(d.duties || []), ...(d.requirements || []), ...(d.skills || []), job.sectors || ''].join('\n');
  const reqBody = [...(d.requirements || []), ...(d.skills || [])].join('\n');
  const matched = [];
  let pts = 0;
  for (const s of SKILLS) {
    if (!has(profile.skills, s.k)) continue;
    if (s.re.test(body)) {
      matched.push(s.k);
      pts += s.w;
    }
  }
  const detailKnown = !!d.hasDetail;
  let skill = Math.min(30, pts * (detailKnown ? 3 : 2.2));
  if (!detailKnown) skill = Math.min(skill, 18);
  if (matched.length) say(matched.length >= 3 ? 'yes' : 'mid', `내 역량 일치: ${matched.slice(0, 5).join(', ')}`);
  if (!detailKnown) say('mid', '상세 요건은 원문에서 확인 필요');

  // 보완 필요 (요구사항 기준)
  const gaps = [];
  for (const g of GAPS) {
    if (has(profile.skills, g.k)) continue;
    if (g.re.test(reqBody || job.title)) gaps.push(g.k);
  }
  const gapPenalty = Math.min(10, gaps.length * 3);
  if (gaps.length) say('no', `요구사항 보완 필요: ${gaps.join(', ')}`);

  // 4) 우대사항 (5)
  const prefBody = (d.preferred || []).join('\n');
  const prefHit = SKILLS.filter((s) => has(profile.skills, s.k) && s.re.test(prefBody)).map((s) => s.k);
  const pref = Math.min(5, prefHit.length * 2);
  if (prefHit.length) say('yes', `우대사항 일치: ${prefHit.slice(0, 4).join(', ')}`);
  const certs = [...new Set((prefBody + '\n' + reqBody).match(CERT_RE) || [])].map((c) => c.trim());
  const certHave = certs.filter((c) => profile.certs.some((p) => c.toLowerCase().includes(p.toLowerCase())));
  const certMiss = certs.filter((c) => !certHave.includes(c));
  if (certHave.length) say('yes', `보유 자격증 우대: ${certHave.join(', ')}`);
  if (certMiss.length) say('mid', `자격증 언급: ${certMiss.slice(0, 4).join(', ')}`);

  // 5) 기업 수준 (20) — 현 직장보다 나은 곳으로의 이직이 목표
  const t = job.companyTypes || [];
  const curRe = profile.currentRe ? new RegExp(profile.currentRe, 'i') : /^\b$/;
  let corp = 6;
  let corpNote = '';
  const inhouseBig = t.some((x) => ['금융', '증권', '보험'].includes(x)) || (t.includes('대기업') && !t.includes('보안전문'));
  if (curRe.test(job.company)) {
    corp = -30;
    corpNote = ['no', `현 직장(${profile.current}) 공고`];
  } else if (t.includes('보안전문') && !t.some((x) => ['금융', '증권', '보험'].includes(x))) {
    corp = -8;
    corpNote = ['no', '보안 전문 업체 (인하우스 대비 순위 낮춤)'];
  } else if (inhouseBig) {
    const grp = t.includes('IT자회사');
    const si = !grp && t.includes('IT·클라우드');
    corp = grp ? 18 : si ? 14 : 20;
    corpNote = ['yes', grp ? (t.includes('금융') ? '금융 그룹 IT 자회사 (그룹 보안 담당)' : '대기업 그룹 IT 자회사 (그룹 보안 담당)') : si ? '대기업 IT 계열사 (인하우스)' : t.some((x) => ['금융', '증권', '보험'].includes(x)) ? '금융권 인하우스 보안' : '대기업 인하우스 보안'];
  } else if (t.includes('공공')) {
    corp = 14;
    corpNote = ['yes', '공공·금융 공공기관'];
  } else if (t.includes('IT·클라우드')) {
    corp = 10;
    corpNote = ['mid', 'IT·클라우드 기업'];
  } else if (t.includes('헤드헌팅')) {
    corp = 6;
    corpNote = ['mid', '헤드헌팅 공고 (고객사 원문 확인)'];
  } else {
    corp = 4;
    corpNote = ['mid', '일반 기업 (규모 확인 필요)'];
  }
  if (corpNote) say(corpNote[0], corpNote[1]);

  // 직무 30 + 연차 20 + 역량 25 + 우대 5 + 기업 20 = 100
  const roleW = role * (30 / 35);
  const expW = exp * (20 / 25);
  const skillW = skill * (25 / 30);
  const score = Math.max(0, Math.min(100, Math.round(roleW + expW + skillW + pref + corp - gapPenalty)));
  const label = score >= 80 ? '매우 적합' : score >= 65 ? '적합' : score >= 50 ? '도전' : '낮음';
  const tier = score >= 80 ? 's' : score >= 65 ? 'a' : score >= 50 ? 'b' : 'c';
  return { score, label, tier, reasons, matched, gaps, parts: { role: Math.round(roleW), exp: Math.round(expW), skill: Math.round(skillW), pref, corp, gap: -gapPenalty } };
}
