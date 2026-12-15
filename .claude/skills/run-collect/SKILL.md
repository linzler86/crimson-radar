---
name: run-collect
description: GitHub Actions 수집을 지금 실행하고 끝날 때까지 기다려 사이트별 결과를 요약한다. "수집 돌려줘", "다시 수집", "수집 확인" 할 때 쓴다.
---
1. 실행: `gh api repos/linzler86/crimson-radar/actions/workflows/collect.yml/dispatches -f ref=main`
2. 대기(보통 2~4분): `gh api "repos/linzler86/crimson-radar/actions/workflows/collect.yml/runs?per_page=1" -q '.workflow_runs[0].status+" "+(.workflow_runs[0].conclusion//"")'` 를 20초 간격으로, completed까지.
3. `git pull -q origin main && npm run peek` — 사이트별 정상/실패·건수만 본다. jobs.json을 직접 읽지 않는다.
4. 실패한 사이트가 있으면 `log-reader` 에이전트에 run id를 주고 원인 요약만 받는다.
5. 결과를 한 줄로 보고: 총 건수, 실패 사이트와 이유.
