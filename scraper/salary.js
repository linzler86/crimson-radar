// 내 연차 기준 예상 연봉 (만원)
// - 공고에 금액이 적혀 있으면 그 금액을 우선 보여줘요.
// - 없으면 기업 유형별 "보안 진단/담당자 3년차" 참고 범위를 저장해요. (내 연차 보정은 사이트에서)
//   실제 연봉은 직급·협상·성과급에 따라 크게 달라지니 참고용으로만 보세요. 숫자는 아래 표에서 바꿀 수 있어요.

export const SALARY_BANDS_3Y = {
  증권: [6000, 8000],
  금융: [5500, 7500],
  보험: [5500, 7000],
  대기업: [5500, 7000],
  'IT·클라우드': [4800, 6500],
  공공: [4500, 5800],
  보안전문: [4300, 5600],
  일반: [4000, 5300],
};
const ORDER = ['증권', '금융', '보험', '대기업', 'IT·클라우드', '공공', '보안전문', '일반'];


function parsePosted(text) {
  if (!text) return null;
  const t = text.replace(/,/g, '');
  const range = t.match(/(\d{4,5})\s*(?:만\s?원)?\s*[~\-–]\s*(\d{4,5})\s*만\s?원?/);
  if (range) return [+range[1], +range[2]];
  const one = t.match(/(\d{4,5})\s*만\s?원/);
  if (one) return [+one[1], +one[1]];
  return null;
}

export function estimateSalary(job, now = new Date()) {
  const posted = parsePosted(job.detail?.salaryText);
  const type = ORDER.find((t) => job.companyTypes?.includes(t)) || '일반';
  const [lo, hi] = SALARY_BANDS_3Y[type];
  // 3년차 기준 범위만 저장하고, 내 연차 보정은 사이트(브라우저)에서 해요.
  const k = 1;
  const round = (v) => Math.round(v / 100) * 100;
  return {
    postedText: job.detail?.salaryText || '',
    posted,
    estimate: [round(lo * k), round(hi * k)],
    basis: type,
    companyAvg: job.detail?.companyAvgSalary || null,
  };
}
