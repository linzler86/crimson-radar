# 현재 상태

작업을 마칠 때마다 갱신한다. 새 작업은 여기부터 읽는다.

## 동작 중
- 사이트: https://crimson-radar-mu.vercel.app/ (수집 사이트 9개. 잡코리아·카카오는 가끔 연결 시간 초과 → 이전 결과 유지)
- 매 정시 자동 수집(Vercel 예약 45분 → `clock.yml` 정각 대기, 하루 24번, 6시간마다 깊은 수집) + 수동 수집 + 진행률 표시
- 같은 정시에 보안 뉴스 저장소 수집도 실행
- 수집 중지·재개·취소(내 프로필 → 수집 상태, 뉴스 사이트는 맨 아래). 비밀번호 `CONTROL_PIN`
- 필터 다중 선택, 기업 공식(인하우스) 필터, 수집 불가 사이트 바로가기
- 디자인 토큰 시스템(`docs/DESIGN.md`)
- 작업 구조 5칸: `CLAUDE.md` + `.claude/rules`(4) + `.claude/skills`(ship·run-collect·probe-site·add-source·ui-check) + `.claude/agents`(reviewer·log-reader) + 자동 메모리

## 다음 할 일
- [x] 바로가기 링크 16곳을 보안 공고만 걸러진 주소로 (브라우저로 확인, `docs/SOURCES.md`)
- 참고(12/15): LG유플러스 정보보안센터 공고는 잡코리아로 수집됨. 현대차 '차량 사이버보안 기술'은 플랫폼에 없어 수집 안 됨 → 현대차 채용 홈에서 직접 확인
- [ ] 사람인 목록 요청이 12/18 06:39부터 HTTP 404 (GitHub 서버에서). 원인 확인 필요, 그동안 지난 결과 72시간 유지
- [ ] Vercel Schedules(베타)가 무료 플랜에서 실제로 정각 전에 부르는지 며칠 지켜보기
- [ ] (선택) recruiter.co.kr 쓰는 회사 `jobflex.js` TENANTS에 추가

## 사용자 확인 필요
- (선택) PC의 `~/.claude/CLAUDE.md`에 모든 프로젝트 공통 규칙(말투·이름 규칙) 10~20줄
- Vercel 환경 변수 `CONTROL_PIN`(8자 이상) 직접 입력 → 다음 배포부터 중지·재개 사용 가능
- Vercel 환경 변수 `GH_TOKEN` 만료일, 그리고 이 토큰의 저장소 권한에 보안 뉴스 저장소가 들어 있는지(없으면 뉴스가 자동 수집되지 않음)
