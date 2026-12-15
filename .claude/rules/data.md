---
paths: ["public/data/**"]
---
# 수집 데이터 규칙
- `public/data/jobs.json`은 봇이 만드는 파일이다. 손으로 고치지 않는다.
- 통째로 읽지 않는다: `npm run peek`(사이트별 상태), `npm run peek -- job <검색어>`, `npm run peek -- src <id>`, `npm run peek -- one <id>`.
- 화면 확인용으로 바꿔야 하면 복사본을 쓰고 커밋 전에 되돌린다.
