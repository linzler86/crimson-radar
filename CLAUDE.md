# CRIMSON RADAR — 작업 지도

보안 진단(클라우드 1순위, 인프라·웹 2순위)·보안 담당자 채용 공고를 1시간마다 모아 경력 적합도 순으로 보여주는 개인 사이트.
정적 사이트(Vercel) + 서버리스 API 2개 + GitHub Actions 수집기.

## 먼저 읽을 것 (필요한 것만)
| 하려는 일 | 읽을 파일 |
|---|---|
| 지금 상태·다음 할 일 | `docs/STATUS.md` (항상 먼저, 짧음) |
| 구조·데이터 흐름·예약 수집 | `docs/ARCHITECTURE.md` |
| 수집 사이트 추가·수정, 수집 불가 사유 | `docs/SOURCES.md` |
| 화면·스타일 | `docs/DESIGN.md` → `public/style.css` 토큰 |
| 왜 이렇게 정했는지 | `docs/DECISIONS.md` |

## 토큰 아끼는 규칙
- `public/data/jobs.json`(약 770KB)은 **절대 통째로 읽지 않는다.** `npm run peek` / `npm run peek -- job <검색어>` / `npm run peek -- src <id>` 로 본다.
- `public/app.js`(900줄)는 전체를 읽지 말고 섹션 머리말로 찾는다: `grep -n "^// ──" public/app.js` → 필요한 범위만 Read.
- 커밋 기록은 데이터 커밋을 빼고 본다: `git log --oneline -15 -- . ':!public/data'`
- 같은 내용을 다시 조사하지 않는다. 확인한 사실·결정은 `docs/`에 한 줄로 남기고, 작업이 끝나면 `docs/STATUS.md`를 갱신한다.
- 사이트 구조 진단은 `scripts/probes/`에 스크립트로 만들어 `probe.yml`로 돌리고, 출력은 필요한 줄만 grep 한다.

## 명령
```bash
npm test                 # 파서·분류기 테스트 (커밋 전 필수)
npm run peek             # 수집 결과 요약 (사이트별 상태·건수)
npm run collect          # 로컬 수집 (Playwright 필요)
gh api repos/linzler86/crimson-radar/actions/workflows/collect.yml/dispatches -f ref=main   # 원격 수집 실행
```

## 반드시 지킬 것
- **개인정보 금지**: 공개 저장소. 이름·입사일·현 직장·연락처를 코드·문서·커밋에 넣지 않는다. 프로필은 브라우저 localStorage에만.
- **커밋 작성자**: `git -c user.name=linzler86 -c user.email=linzler86@users.noreply.github.com commit ...`
- **접속 차단 우회 금지**: 403·봇 확인·대기열·로그인이 막는 사이트는 프록시·브라우저 위장·추측 API로 뚫지 않는다. `scraper/catalog.js`에 사유와 링크만 남긴다.
- **로그인 정보 저장 금지**: 서버·저장소에 계정·쿠키·토큰을 남기지 않는다.
- 스타일 값은 `style.css`의 토큰(`--t-*`, `--s-*`, `--r-*`, `--h-*`, 색 역할)만 쓴다. 새 값이 필요하면 토큰부터 추가하고 `docs/DESIGN.md`에 적는다.
- 푸시 전 `git pull --rebase -q origin main` (수집 봇이 매시 데이터를 커밋함).
