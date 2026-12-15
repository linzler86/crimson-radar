# CRIMSON RADAR

## 이 폴더는
보안 진단(클라우드 1순위, 인프라·웹 2순위)·보안 담당자 채용 공고를 1시간마다 모아 경력 적합도 순으로 보여주는 개인 사이트.
정적 사이트(`public/`, Vercel) + API 2개(`api/`) + 수집기(`scraper/`, GitHub Actions). 지금 상태는 `docs/STATUS.md`.
세부 규칙은 `.claude/rules/`에 있고, 해당 파일을 다룰 때만 읽힌다.

## 꼭 지킬 것
- 공개 저장소다. 이름·입사일·현 직장·연락처를 코드·문서·커밋에 넣지 않는다. 개인 메모는 `CLAUDE.local.md`(커밋 안 됨).
- 커밋: `git -c user.name=linzler86 -c user.email=linzler86@users.noreply.github.com commit ...`
- 푸시 전 `npm test` 통과, `git pull --rebase -q origin main`(수집 봇이 매시 커밋).
- 작업이 끝나면 `docs/STATUS.md`를 갱신하고, 새로 확인한 사실·결정은 `docs/`에 한 줄로 남긴다.

## 하지 말 것
- `public/data/jobs.json`(약 770KB)을 통째로 읽기 → `npm run peek` 사용.
- `public/app.js` 전체 읽기 → `grep -n "^// ──" public/app.js`로 섹션을 찾아 그 범위만.
- 403·봇 확인·대기열·로그인으로 막힌 사이트를 프록시·브라우저 위장·추측 API로 뚫기.
- 계정·쿠키·토큰을 서버나 저장소에 저장하기. `.env`, `*.key`, `*.pem` 읽기.
- 이미 확인한 내용을 다시 조사하기 → `docs/`부터 본다.

## 자주 하는 일
- 배포까지: `ship` 스킬 (테스트 → 커밋 → 푸시 → Vercel 확인 → STATUS 갱신)
- 수집 실행·결과 확인: `run-collect` 스킬
- 사이트 구조 진단: `probe-site` 스킬
- 수집 사이트 추가: `add-source` 스킬
- 화면 확인(모바일·데스크톱, 다크·라이트 스크린샷): `ui-check` 스킬
- 바뀐 코드 검토(개인정보·토큰 규칙·디자인 토큰): `reviewer` 에이전트
- GitHub Actions 긴 로그 요약: `log-reader` 에이전트

## 명령
`npm test` · `npm run peek [-- job <검색어> | src <id> | one <id>]` · `npm run collect` · `git log --oneline -15 -- . ':!public/data'`
