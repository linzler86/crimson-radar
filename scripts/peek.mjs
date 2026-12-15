// jobs.json(약 770KB)을 통째로 읽지 않고 필요한 것만 보는 도구.
//   npm run peek                 → 수집 시각, 사이트별 상태·건수, 실패 사유
//   npm run peek -- job <검색어>  → 제목·회사에 검색어가 있는 공고 (최대 15건, 한 줄씩)
//   npm run peek -- src <id>     → 한 사이트의 상태 전체와 공고 5건
//   npm run peek -- one <id>     → 공고 1건의 전체 내용
import { readFileSync } from 'node:fs';

const d = JSON.parse(readFileSync(new URL('../public/data/jobs.json', import.meta.url), 'utf8'));
const [cmd, ...rest] = process.argv.slice(2);
const arg = rest.join(' ').toLowerCase();
const line = (j) => `${j.id}  [${j.role}/${(j.domains || []).join(',') || '-'}] ${j.title} · ${j.company} · ${j.deadline || '상시'} · ${j.source}`;

if (!cmd) {
  console.log(`수집: ${d.generatedAt} (${Math.round((d.tookMs || 0) / 1000)}초) · 공고 ${d.count}건`);
  for (const s of d.sources) {
    const st = s.ok ? '정상' : '실패';
    console.log(`  ${st}  ${s.id.padEnd(11)} ${String(s.count ?? s.listed ?? 0).padStart(4)}건${s.detailFailed ? ` · 상세실패 ${s.detailFailed}` : ''}${s.errors?.length ? ` · ${s.errors[0].slice(0, 80)}` : ''}`);
  }
  console.log(`  수집 불가 ${d.unsupported?.length || 0}곳: ${(d.unsupported || []).map((u) => u.name).join(', ')}`);
} else if (cmd === 'job') {
  const hit = d.jobs.filter((j) => `${j.title} ${j.company}`.toLowerCase().includes(arg));
  console.log(`${hit.length}건`);
  hit.slice(0, 15).forEach((j) => console.log(line(j)));
} else if (cmd === 'src') {
  console.log(JSON.stringify(d.sources.find((s) => s.id === arg), null, 1));
  d.jobs.filter((j) => j.source === arg || (j.links || []).some((l) => l.source === arg)).slice(0, 5).forEach((j) => console.log(line(j)));
} else if (cmd === 'one') {
  console.log(JSON.stringify(d.jobs.find((j) => String(j.id) === arg), null, 1));
} else {
  console.log('사용법: npm run peek [-- job <검색어> | src <id> | one <id>]');
}
