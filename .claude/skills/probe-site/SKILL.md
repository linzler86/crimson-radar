---
name: probe-site
description: 채용 사이트의 공고 목록 구조를 GitHub 서버에서 진단한다. "이 사이트 수집 가능해?", "구조 분석", "왜 실패해?" 할 때 쓴다.
---
1. `docs/SOURCES.md`에 이미 결론이 있는지 먼저 본다. 있으면 그걸 답한다.
2. 단순 확인은 기존 `scripts/probes/probe.mjs`(주소 목록의 상태·크기·스크립트 주소)로: `gh api repos/linzler86/crimson-radar/actions/workflows/probe.yml/dispatches -f ref=main -f "inputs[script]=probe.mjs" -f "inputs[urls]=<주소들>"`
3. 새 진단이 필요하면 `scripts/probes/<사이트>-<무엇>.mjs`를 만들어 커밋·푸시 후 같은 방식으로 실행. 출력은 필요한 것만 짧게 찍도록 작성.
4. 로그는 `log-reader` 에이전트로 요약받거나 `gh api .../jobs/<id>/logs | grep -E "^(=== |필요한 접두어)"` 로 필요한 줄만.
5. 403·봇 확인·대기열·로그인·관리자 API가 나오면 우회를 시도하지 않고 결론을 낸다.
6. 결론을 `docs/SOURCES.md`에 한 줄로 남긴다.
