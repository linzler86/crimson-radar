// 자동 수집 시간인지 확인: 마지막 수집(자동이든 수동이든) 뒤 INTERVAL_MIN 분이 지났으면 실행해요.
// → 수동으로 수집하면 다음 자동 수집은 그때부터 다시 1시간 뒤가 돼요.
import fs from 'node:fs';

const INTERVAL_MIN = Number(process.env.INTERVAL_MIN || 60);
const SLACK_MIN = 6; // 10분 간격으로 확인하니 몇 분 일찍 와도 실행
const event = process.env.GITHUB_EVENT_NAME || 'manual';

let run = true;
let why = '수동 실행';
if (event === 'schedule') {
  try {
    const d = JSON.parse(fs.readFileSync('public/data/jobs.json', 'utf8'));
    const age = (Date.now() - new Date(d.generatedAt)) / 60000;
    run = age >= INTERVAL_MIN - SLACK_MIN;
    why = `마지막 수집 ${Math.round(age)}분 전 → ${run ? '수집' : '건너뜀'}`;
  } catch {
    why = '이전 데이터 없음 → 수집';
  }
}
console.log(why);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\n`);
