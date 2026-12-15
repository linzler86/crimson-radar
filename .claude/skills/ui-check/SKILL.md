---
name: ui-check
description: 사이트 화면을 모바일·데스크톱, 다크·라이트로 찍어 확인한다. 스타일이나 화면 코드를 바꾼 뒤, "화면 확인", "어떻게 보여?" 할 때 쓴다.
---
1. 로컬 서버: `(cd public && python3 -m http.server 8765 >/dev/null 2>&1 &)`
2. `node scripts/ui-shots.mjs` (Chromium 경로가 다르면 `CHROME=<경로>`). `/tmp/shots/`에 home·list·detail·calendar·status(모바일)와 home·list(데스크톱), 라이트 1장이 생긴다.
3. 바꾼 부분이 나온 사진만 골라 본다(전부 열지 않는다).
4. 확인할 것: 토큰 밖 크기·색, 겹치는 클래스로 커진 부품, 412px에서 넘치는 줄, 다크·라이트 대비.
