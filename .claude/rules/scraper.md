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
- 자동 수집은 매 정시: Vercel 예약(45분) → `clock.yml`이 정각까지 대기 → `api/refresh.js`(시각마다 한 번, 실패 시 15분 뒤 한 번 더). GitHub 예약 실행에 기대지 않는다.
- 수동 수집 중 '중지' 버튼은 `POST /api/refresh?stop=1`: 진행 중인 수동 수집만 취소(인증 없음, 자동 수집은 건드리지 않음).
