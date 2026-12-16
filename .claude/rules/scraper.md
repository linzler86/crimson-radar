---
paths: ["scraper/**/*.js", "scripts/probes/**", ".github/workflows/*.yml", "api/**/*.js"]
---
# 수집기 작업 규칙
- 사이트별 현황·수집 불가 사유·바로가기 주소는 `docs/SOURCES.md`가 기준. 먼저 읽고 다시 조사하지 않는다.
- 막힌 사이트(403·봇 확인·대기열·로그인·내부 API)는 우회하지 않고 `scraper/catalog.js`에 `{ name, reason, how, links }`만 남긴다.
- 소스 모듈 형식: `meta = { id, name, inhouse, links: [{ label, url, filtered }] }` + `collect()` → `{ items, errors }`. `filtered: true`는 실제로 열어 확인한 주소만.
- 기업 공식 사이트(`inhouse`)는 오류 없이 0건이면 정상.
- 파서를 바꾸면 `test/run-tests.js`에 케이스를 추가하고 `npm test`.
- 요청 간격 `REQUEST_DELAY_MS`(1.5초)를 줄이지 않는다.
- 예약 수집은 Vercel 예약 72개 + 45분 판단(`scraper/due.js`, `api/refresh.js`). GitHub 예약 실행에 기대지 않는다.
