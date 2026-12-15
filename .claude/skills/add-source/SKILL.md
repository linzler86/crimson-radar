---
name: add-source
description: 새 채용 사이트(기업 공식 사이트 포함)를 수집 대상에 추가한다. "○○ 채용도 모아줘", "수집 사이트 추가" 할 때 쓴다.
---
1. `probe-site` 스킬로 공개 목록 요청을 확인한다. 막혀 있으면 `scraper/catalog.js`에 사유·대안·링크만 추가하고 끝.
2. `scraper/sources/<id>.js` 작성: `meta = { id, name, inhouse, links: [{ label, url, filtered }] }`, `collect()` → `{ items, errors }`. 보안 직군만 남기는 필터 포함. 비슷한 기존 모듈(`toss.js`, `sk.js`, `jobflex.js`)을 본뜬다.
3. 등록: `scraper/run.js`의 `SOURCES`·`SOURCE_PRIORITY`, `public/app.js`의 `SRC`(이름)·`INHOUSE`(기업 공식이면). 상세가 필요하면 `scraper/fetch-details.js`.
4. `test/run-tests.js`에 파서 테스트 → `npm test`.
5. `docs/SOURCES.md` 표에 한 줄 추가.
6. `ship` → `run-collect`로 실제 건수 확인.
