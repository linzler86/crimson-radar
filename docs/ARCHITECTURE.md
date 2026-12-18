# 구조

```
GitHub Actions (collect.yml)                    Vercel
 └ scraper/run.js ──수집──▶ public/data/jobs.json ──커밋──▶ 재배포 ──▶ public/ (정적 사이트)
      ▲  진행률: 커밋 상태 collect-progress ──────────────▶ api/status.js ◀── 사이트가 4초~60초마다 조회
      └──────── workflow_dispatch ◀── api/refresh.js ◀── clock.yml(정각까지 대기) ◀── Vercel 예약(매시 45분, 예비 25분)
                                                    ◀── '지금 업데이트' / 75분 넘은 데이터로 방문
  api/control.js: 자동 수집 중지·재개(워크플로 끄고 켜기)·진행 중 취소. 두 사이트 공통, 비밀번호 CONTROL_PIN
```

## 폴더
| 경로 | 역할 |
|---|---|
| `public/index.html` `app.js` `fit.js` `style.css` | 사이트. `app.js`는 화면·필터·라우팅, `fit.js`는 적합도 계산(브라우저에서) |
| `public/data/jobs.json` | 수집 결과. 봇이 매시 갱신. **직접 읽지 말고 `npm run peek`** |
| `api/refresh.js` | 수집 실행 요청. 자동은 시각마다 한 번(실패면 15분 뒤 한 번 더), 44분 이후에 불리면 `clock.yml`을 시작. 수동은 10분 간격·24시간 20번. 자동일 때 보안 뉴스 저장소도 같은 기준 |
| `api/control.js` | 수집 중지·재개·취소 (두 사이트, 비밀번호 `CONTROL_PIN`, 뉴스 사이트 주소만 CORS 허용) |
| `api/_lib.js` | 두 API가 같이 쓰는 GitHub 호출 |
| `.github/workflows/clock.yml` | 정각까지 기다렸다가 `api/refresh?auto=1` 호출 (공개 저장소라 무료) |
| `api/status.js` | 실행 중 여부·진행률·중지 여부 |
| `scraper/run.js` | 수집 순서: 목록(5→55%) → 상세(55→95%) → 저장 |
| `scraper/sources/*.js` | 사이트별 목록 수집. `meta`(id·이름·inhouse·links) + `collect()` |
| `scraper/classify.js` | 관련성·직무·분야·기업 유형·연차·마감 파싱, 중복 합치기 |
| `scraper/detail.js` `fetch-details.js` | 상세 페이지 → 주요업무/자격/우대/급여/근무지 요약 |
| `scraper/catalog.js` | 자동 수집 못 하는 사이트: 사유·대안·링크 |
| `scraper/salary.js` | 기업 유형별 3년차 연봉 추정표 |
| `scripts/peek.mjs` | jobs.json 요약 조회 (토큰 절약용) |
| `scripts/ui-shots.mjs` | 화면 스크린샷 (모바일·데스크톱, 다크·라이트) |
| `scripts/probes/` | 사이트 구조 진단 스크립트. `probe.yml`에서 `script` 입력으로 실행 |
| `test/run-tests.js` | 파서·분류기 테스트 |

## 예약 수집
- 무료 Vercel 예약은 시각이 최대 15분 어긋난다 → 45분에 불러 `clock.yml`이 정각까지 자다가(최대 16분) 두 사이트 수집을 시작. 25분 예약은 정각 수집이 빠졌을 때의 예비.
- 예전 하루 1회짜리 예약 72개(`crons`)도 예비로 남겨 둠. 시각마다 한 번만 수집하므로 몇 번 불려도 하루 24번을 넘지 않는다.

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
