// 화면 확인용 스크린샷: 로컬 서버(8765)를 모바일·데스크톱, 다크·라이트로 찍어 /tmp/shots 에 저장.
//   (cd public && python3 -m http.server 8765 &) ; node scripts/ui-shots.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const OUT = process.env.OUT || '/tmp/shots';
const URL = process.env.URL || 'http://localhost:8765/';
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errs = [];
const shot = (p, n, full = false) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });
for (const [tag, vp] of [['m', { width: 412, height: 915 }], ['d', { width: 1440, height: 900 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: tag === 'm' ? 2 : 1 });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('.job');
  await shot(p, `${tag}-home`);
  await p.evaluate(() => document.querySelector('.listhead').scrollIntoView()); await shot(p, `${tag}-list`);
  if (tag === 'm') {
    await p.click('.job h3'); await p.waitForTimeout(400); await shot(p, 'm-detail');
    await p.click('[data-tab="calendar"]'); await p.waitForTimeout(300); await shot(p, 'm-calendar');
    await p.click('[data-tab="profile"]'); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('srcStatus')?.scrollIntoView()); await shot(p, 'm-status');
    await p.click('.bar-act .icon-btn:last-child'); await p.click('[data-tab="jobs"]'); await p.waitForTimeout(300); await shot(p, 'm-light');
  }
  await p.close();
}
await b.close();
console.log(`saved to ${OUT}`, errs.length ? `errors: ${errs.join(' | ')}` : 'no page errors');
