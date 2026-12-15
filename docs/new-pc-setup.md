# 새 PC(사무실 등)에서 같은 환경 만들기

이 저장소의 웹 디자인 구조와 Claude 작업 구조는 모두 **GitHub 저장소 안에** 들어 있어요.
그래서 어느 PC든 저장소를 받으면 그대로 적용돼요. PC마다 따로 해야 하는 건 프로그램 설치, 로그인, 공통 설정 파일 하나뿐이에요.

| 무엇 | 어디에 있나 | 새 PC에서 |
|---|---|---|
| 웹 디자인 시스템 | `public/style.css` 토큰 + `docs/DESIGN.md` | 저장소 받으면 끝 |
| Claude 작업 구조 5칸 | `CLAUDE.md`, `.claude/rules·skills·agents`, `.claude/settings.json` | 저장소 받으면 끝 |
| 프로젝트 문서 | `docs/` | 저장소 받으면 끝 |
| 모든 프로젝트 공통 규칙 | `~/.claude/CLAUDE.md` (PC마다) | **2단계에서 만들기** |
| 개인 메모 | `CLAUDE.local.md` (커밋 안 됨) | 필요하면 새로 |
| 사이트 프로필(입사일·역량) | 브라우저 저장소 | **4단계 프로필 코드로 옮기기** |

---

## 1단계. 설치와 저장소 받기 (한 번만)

필요한 프로그램: Git, Node.js 20 이상, GitHub CLI(`gh`), Claude Code.

```bash
# 작업 폴더로 이동 (예: 바탕화면이나 홈이 아닌 전용 폴더)
mkdir -p ~/projects && cd ~/projects
git clone https://github.com/linzler86/crimson-radar.git
cd crimson-radar

# 이 저장소에서만 쓰는 커밋 작성자 (실제 이메일이 공개 저장소에 남지 않게)
git config user.name "linzler86"
git config user.email "linzler86@users.noreply.github.com"

npm ci
npx playwright install chromium   # 화면 스크린샷·로컬 수집용 (필요할 때만)

gh auth login                     # 수집 실행·배포 확인 스킬이 씀
claude                            # 이 폴더에서 Claude Code 시작
```

Claude Code를 이 폴더에서 열면 `CLAUDE.md`, 상황별 규칙, 스킬 5개(`ship`, `run-collect`, `probe-site`, `add-source`, `ui-check`), 에이전트 2개(`reviewer`, `log-reader`)가 자동으로 잡혀요.
스킬이 안 보이면 Claude Code를 다시 시작하세요.

> 회사 보안 정책으로 GitHub 로그인이 어렵다면 `gh` 없이도 코드 수정·테스트는 돼요. 수집 실행과 배포 확인 스킬만 못 써요.

## 2단계. PC 공통 설정 `~/.claude/CLAUDE.md` (한 번만)

모든 프로젝트에 적용되는 10~20줄 파일이에요. Windows에서는 `C:\Users\<사용자>\.claude\CLAUDE.md`.
아래를 그대로 저장하세요.

```markdown
# 공통 규칙 (모든 프로젝트)
- 답변과 문서는 한국어, 짧고 쉬운 말로. 결과부터 말한다.
- 새 파일·폴더 이름은 영어 소문자와 하이픈(예: `meeting-notes.md`).
- 작업은 프로젝트 폴더에서만 한다. 홈·바탕화면 전체를 뒤지지 않는다.
- 큰 파일(수백 KB 이상 데이터, lock 파일, 빌드 결과)은 통째로 읽지 않고 검색·요약 명령으로 본다.
- 이미 확인한 사실은 프로젝트 `docs/`에 한 줄로 남기고, 다음에는 거기부터 읽는다.
- `.env`, `*.key`, `*.pem`, 비밀번호·토큰은 읽지도 저장하지도 않는다.
- 공개 저장소에는 이름·연락처·소속 같은 개인정보를 넣지 않는다.
- 기존 파일을 지우거나 덮어쓰거나 이름을 바꾸기 전에 먼저 묻는다.
- 접속을 막는 사이트(403·봇 확인·로그인)는 우회하지 않는다.
```

## 3단계. 확인

Claude Code에서 이렇게 물어보세요.

```
이 프로젝트에서 읽힌 규칙, 쓸 수 있는 스킬과 에이전트 목록을 보여줘. 그리고 npm test 돌려줘.
```

스킬 5개·에이전트 2개가 보이고 테스트 16개가 통과하면 집 PC와 같은 상태예요.

## 4단계. 사이트 프로필 옮기기

사이트의 내 프로필(입사일·현 직장·역량)은 개인정보라 서버에 없고 브라우저에만 저장돼요.
1. 집 PC 브라우저: 사이트 → 내 프로필 → **프로필 코드 복사**
2. 사무실 PC 브라우저: 사이트 → 내 프로필 → **프로필 코드 붙여넣기**

휴대폰도 같은 방법이에요.

## 매일 작업할 때

```bash
cd ~/projects/crimson-radar
git pull --rebase -q origin main   # 다른 PC·수집 봇이 올린 변경 받기 (꼭 먼저)
claude
```
끝낼 때는 Claude에게 "올려줘"라고 하면 `ship` 스킬이 테스트 → 커밋 → 푸시 → 배포 확인 → `docs/STATUS.md` 갱신까지 해요.
다른 PC에서 이어서 할 때는 `docs/STATUS.md`부터 보면 돼요.

---

## 부록. 다른 프로젝트에도 같은 구조 적용하기

사무실에서 새 프로젝트를 시작할 때, 그 프로젝트 폴더에서 Claude Code를 열고 아래 프롬프트를 붙여넣으세요.
이 저장소를 견본으로 써서 같은 5칸 구조와 디자인 토큰 체계를 만들어요.

````text
이 폴더에 "Claude 작업 구조 5칸"과 (웹 화면이 있으면) "디자인 토큰 체계"를 만들어줘.
견본은 https://github.com/linzler86/crimson-radar 저장소야. 필요하면 그 저장소의
CLAUDE.md, .claude/, docs/DESIGN.md, public/style.css 1장(토큰)을 읽어서 형식을 따라해.

진행 규칙:
1. 먼저 이 폴더를 훑어보고(파일 목록, 언어, 큰 파일, 기존 CLAUDE.md·.claude 유무) 보고만 해. 아직 아무것도 만들지 마.
2. 나에게 물어볼 것: 이 프로젝트가 무엇인지 한 줄, 자주 하는 작업 3~5개, 절대 하면 안 되는 것.
3. 답을 받은 뒤 없는 칸만 만든다. 기존 파일은 지우거나 덮어쓰거나 이름을 바꾸지 않는다.
4. .env, *.key, *.pem 같은 비밀 파일은 읽지 않는다.

만들 것:
- CLAUDE.md (40줄 이내): "이 폴더는 / 꼭 지킬 것 / 하지 말 것 / 자주 하는 일(스킬·에이전트 한 줄씩) / 명령"
- .claude/rules/<영역>.md: 맨 위에 `paths: [...]`로 적용 파일을 지정한 상황별 규칙 3~5줄씩
- .claude/skills/<이름>/SKILL.md: name, description(무엇을 하고 어떤 말에 쓰는지) + 번호 매긴 절차. 자주 하는 작업마다 하나
- .claude/agents/reviewer.md: tools: Read, Grep, Glob / model: haiku / 고치지 말고 문제만 보고
- .claude/settings.json: 큰 데이터·lock 파일·비밀 파일을 permissions.deny로 읽기 금지
- docs/STATUS.md(지금 상태·다음 할 일), docs/DECISIONS.md(결정 한 줄씩)
- .gitignore에 CLAUDE.local.md, .claude/settings.local.json 추가

웹 화면이 있으면 추가로:
- CSS 맨 위에 토큰 블록: 글자 7단계(--t-2xs…--t-2xl), 굵기 4단계, 간격 4px 격자(--s-1…--s-8),
  모서리 위계(--r-xs 라벨 < --r-sm 컨트롤 < --r-md 패널 < --r-lg 카드, --r-pill), 높이(--h-label 20, --h-chip 28, --h-ctl 36, --h-icon 40, --h-field 48),
  색은 역할 이름(--bg, --panel, --line, --ink, --primary, 보조색 3개는 한 색 = 한 뜻)으로 다크·라이트 두 벌
- 기존 값들을 토큰으로 바꾸고, 같은 클래스 이름을 다른 뜻으로 쓰는 곳이 있으면 알려줘
- docs/DESIGN.md: 토큰 표, 색의 뜻, 부품별 규격, 새 부품 만들 때 규칙

마지막에 만든 것과 그대로 둔 것을 목록으로 보고해줘.
````

색·서체는 프로젝트마다 바꾸고, **크기·간격·모서리·높이 단계와 "한 색 = 한 뜻" 규칙**만 같게 두면 프로젝트끼리 일관돼 보여요.
