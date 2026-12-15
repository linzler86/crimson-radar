// 토스 채용 (토스·토스뱅크·토스증권·토스페이먼츠·토스플레이스 등)
// toss.im/career/jobs 페이지에 들어 있는 공고 목록 데이터(__NEXT_DATA__)에서 보안 직군만 골라요.
import { get, eachKeyword } from '../http.js';

export const meta = { id: 'toss', name: '토스 채용', inhouse: true, links: [{ label: '토스', url: 'https://toss.im/career/jobs?job_category=security', filtered: true }] };

function findPositions(obj, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    obj.forEach((x) => findPositions(x, out));
    return out;
  }
  if (Array.isArray(obj.positions) && obj.positions.length && obj.positions[0].title && 'category' in obj.positions[0]) {
    out.push(...obj.positions);
    return out;
  }
  Object.values(obj).forEach((v) => findPositions(v, out));
  return out;
}

export function parse(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('공고 데이터(__NEXT_DATA__)를 찾지 못했어요');
  const positions = findPositions(JSON.parse(m[1]));
  if (!positions.length) throw new Error('공고 목록 형식이 바뀌었어요');
  const seen = new Set();
  return positions
    .filter((p) => p.category === 'security' || /보안|security|privacy|개인정보/i.test(p.title || ''))
    .filter((p) => !seen.has(p.id) && seen.add(p.id))
    .map((p) => ({
      source: meta.id,
      sourceId: String(p.id),
      title: p.title,
      company: p.company && p.company !== '토스' ? `${p.company}(토스)` : '비바리퍼블리카(토스)',
      group: '토스',
      badge: '',
      url: `https://toss.im/career/job-detail?job_id=${p.id}`,
      location: '서울',
      expText: /(\d+)\s*년\s*이상/.test(p.detailedPositionName || '') ? `경력 ${p.detailedPositionName}` : '',
      deadlineText: p.hasClosingDate ? '' : '상시채용',
      postedText: '',
      sectors: [p.subcategory, ...(p.keywords || [])].filter(Boolean).join(', '),
    }));
}

export async function collect() {
  return eachKeyword(['security'], async () => parse(await get('https://toss.im/career/jobs?job_category=security')));
}
