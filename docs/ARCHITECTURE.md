# 구조

```
GitHub Actions (collect.yml)                    Vercel
 └ scraper/run.js ──수집──▶ public/data/jobs.json ──커밋──▶ 재배포 ──▶ public/ (정적 사이트)
      ▲  진행률: 커밋 상태 collect-progress ──────────────▶ api/status.js ◀── 사이트가 4초~60초마다 조회
      └──────── workflow_dispatch ◀── api/refresh.js ◀── Vercel 예약 72개(매시 5·25·45분) / '지금 업데이트' / 75분 넘은 데이터로 방문
```

## 폴더
| 경로 | 역할 |
|---|---|
| `public/index.html` `app.js` `fit.js` `style.css` | 사이트. `app.js`는 화면·필터·라우팅, `fit.js`는 적합도 계산(브라우저에서) |
| `public/data/jobs.json` | 수집 결과. 봇이 매시 갱신. **직접 읽지 말고 `npm run peek`** |
| `api/refresh.js` | 수집 실행 요청. 자동은 마지막 실행 뒤 45분(직전이 실패면 15분 뒤 한 번 재시도), 수동은 10분 간격·24시간 20번. 자동일 때 보안 뉴스 저장소 수집도 깨움 |
| `api/status.js` | 실행 중 여부·진행률 |
| `scraper/run.js` | 수집 순서: 목록(5→55%) → 상세(55→95%) → 저장 |
| `scraper/sources/*.js` | 사이트별 목록 수집. `meta`(id·이름·inhouse·links) + `collect()` |
| `scraper/classify.js` | 관련성·직무·분야·기업 유형·연차·마감 파싱, 중복 합치기 |
| `scraper/detail.js` `fetch-details.js` | 상세 페이지 → 주요업무/자격/우대/급여/근무지 요약 |
| `scraper/catalog.js` | 자동 수집 못 하는 사이트: 사유·대안·링크 |
| `scraper/due.js` | 예약·자동 실행 때 마지막 수집 후 1시간이 지났는지 한 번 더 확인 |
| `scraper/salary.js` | 기업 유형별 3년차 연봉 추정표 |
| `scripts/peek.mjs` | jobs.json 요약 조회 (토큰 절약용) |
| `scripts/ui-shots.mjs` | 화면 스크린샷 (모바일·데스크톱, 다크·라이트) |
| `scripts/probes/` | 사이트 구조 진단 스크립트. `probe.yml`에서 `script` 입력으로 실행 |
| `test/run-tests.js` | 파서·분류기 테스트 |

## 예약 수집
- GitHub 예약 실행은 보장이 없어 실제로 안 돌았음 → Vercel 예약 작업(무료 플랜은 하루 1회짜리만 가능, 프로젝트당 100개)을 72개 등록해 매시 3번 `api/refresh?auto=1`을 부른다.
- 실제 수집은 마지막 수집 시작 후 45분 이상일 때만. 예약 시각이 들쭉날쭉해 실제 간격은 1시간 안팎.

## 적합도 (fit.js)
직무 30 + 연차 20 + 역량 25 + 우대 5 + 기업 20 − 보완 필요. 기업 점수: 현 직장 −30, 보안전문 −8, 대기업·금융 인하우스 +20(SI 계열 14), 공공 14, IT·클라우드 10, 헤드헌팅 6, 일반 4.

## Claude 작업 구조 (5칸)
| 칸 | 위치 | 읽히는 때 |
|---|---|---|
| 안내 | `CLAUDE.md` (약 30줄) | 매 대화 시작 |
| 상황별 규칙 | `.claude/rules/*.md` (`paths`로 범위 지정) | 해당 파일을 다룰 때만 |
| 작업 절차 | `.claude/skills/<이름>/SKILL.md` | 평소엔 이름·설명만, 그 일을 할 때 전체 |
| 보조 에이전트 | `.claude/agents/*.md` | 따로 일하고 요약만 돌려줌 |
| 자동 메모리 | Claude Code 기본값(켜짐) | `/memory`로 확인 |
- 금지 읽기: `.claude/settings.json`의 `permissions.deny` (jobs.json, lock 파일, 비밀 파일).
- 개인 메모: `CLAUDE.local.md` (gitignore).
