---
name: ship
description: 바뀐 코드를 테스트하고 커밋·푸시해서 Vercel 배포까지 확인한다. "올려줘", "배포해줘", "반영해줘", "푸시" 할 때 쓴다.
---
1. `npm test` — 실패하면 멈추고 원인을 고친다.
2. 개인정보 검사: `git diff --cached` 대신 `git diff -- . ':!public/data' | grep -nE "입사|연락처|@gmail|010-"` 로 의심 줄만 본다. 필요하면 `reviewer` 에이전트.
3. `git add -A && git -c user.name=linzler86 -c user.email=linzler86@users.noreply.github.com commit -qm "<무엇을 왜, 한 줄>"`
4. `git pull --rebase -q origin main && git push -q origin main`
5. 약 60초 뒤 배포 상태: `gh api repos/linzler86/crimson-radar/commits/$(git rev-parse HEAD)/statuses -q '[.[]|select(.context|test("Vercel"))][0].state'` → success 확인.
6. `docs/STATUS.md` 갱신(끝난 일 지우기, 새 할 일 추가) 후 같은 방식으로 커밋.
