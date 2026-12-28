# 수집 사이트

## 수집 중
| id | 사이트 | 방식 |
|---|---|---|
| saramin | 사람인 | 키워드 검색 HTML |
| jobkorea | 잡코리아 | 키워드 검색 HTML, 상세는 Playwright |
| incruit | 인크루트 | 키워드 검색 HTML(EUC-KR), 상세 실패 시 m.incruit.com |
| kakao | 카카오 공동체 | 공개 job-list API |
| naver | 네이버 | `loadJobList.do` 전체 목록 → 로컬 필터 |
| greenhouse | 쿠팡·당근 | Greenhouse 공개 보드 |
| toss | 토스 계열 | `/career/jobs?job_category=security`의 `__NEXT_DATA__` |
| sk | SK 계열 | `/Recruit` 세션 쿠키 → POST `/Recruit/GetRecruitList` |
| jobflex | 하나은행·신한은행·SGI서울보증·KT DS·신세계아이앤씨 | recruiter.co.kr 새 시스템 공개 API(`prefix` 헤더). 같은 시스템 회사는 `TENANTS`에 추가 |
| recruiter | 하나금융티아이·신한DS | recruiter.co.kr 예전 시스템 `POST /app/jobnotice/list.json`(공개). 접수마감 제외, 제목·직무 그룹(`recruitClassName`)으로 보안 판별. 마감은 `applyEndDate`(제목의 '채용 시 마감'보다 우선). 신한DS 본문은 이미지라 요약은 플랫폼 원문과 합쳐서 |

기업 공식 사이트(`inhouse: true`)는 열린 보안 공고가 0건이어도 오류가 없으면 정상.

## 대기업·금융 IT 자회사
- 분류: `classify.js`의 `IT_SUB`(회사 이름 목록) → 유형 `IT자회사`(+대기업, 금융 그룹이면 +금융). 화면 배지 "그룹 IT", 적합도 기업 점수 18.
- 플랫폼 보강: `config.js`의 `COMPANY_KEYWORDS`(16개 회사 이름)를 깊은 수집(6시간마다) 때 첫 쪽만 검색.
- 자체 사이트 확인 결과(12/29): 하나금융티아이·신한DS → recruiter 예전 시스템(수집 중). KT DS·신세계아이앤씨 → jobflex(수집 중). KB데이타시스템(kbds) 사이트는 오류 페이지, 우리FIS는 인크루트 신입 전용 → 플랫폼 수집. 삼성SDS·LG CNS는 그룹 채용 사이트(수집 불가 목록). 현대오토에버·포스코DX·CJ올리브네트웍스·SK AX·한화시스템은 recruiter.co.kr 미사용 → 플랫폼 수집.

## 수집 안 함 (`scraper/catalog.js`에 사유·링크)
| 사이트 | 이유 |
|---|---|
| 삼성 | 목록 요청 형식 미확인 |
| LG | 목록 API 로그인 토큰 필요(401) |
| 현대차 | 접속 대기열(넷퍼넬) |
| 카카오뱅크 | 목록 주소 미확인 |
| KB국민·우리은행 | careerlink.kr: 대기 티켓을 거치는 내부 API |
| 원티드 | 해외 IP 403 |
| 리멤버·잡플래닛 | 로그인 필요 |
| 캐치 | 봇 확인 |

## 사이트 추가 순서
1. `scripts/probes/`에 진단 스크립트 → `probe.yml` 실행 → 공개 목록 요청 확인. 막혀 있으면 우회하지 말고 catalog에 추가.
2. `scraper/sources/<id>.js`: `meta = { id, name, inhouse, links: [{ label, url, filtered }] }` + `collect()` → `{ items, errors }`.
3. `run.js`의 `SOURCES`·`SOURCE_PRIORITY`, `app.js`의 `SRC`·`INHOUSE`에 등록.
4. `test/run-tests.js`에 파서 테스트 추가 → `npm test`.

## 바로가기 링크
`links[].filtered: true`는 보안 공고만 걸러진 주소(사이트에서 "보안 공고" 버튼), 아니면 "채용 홈". 실제 브라우저로 검색해 확인한 주소만 true.

| 사이트 | 걸러진 주소 형식 |
|---|---|
| 카카오 | `/jobs?company=ALL&keyword=보안` (company 없으면 본사만) |
| 네이버 | `/rcrt/list.do?sw=보안` |
| 쿠팡 | `/kr/jobs/?search=security` |
| 당근 | `/jobs/?query=보안` |
| 토스 | `/career/jobs?job_category=security` |
| SK | `/Recruit?SearchText=보안` |
| 삼성 | `/hr/?strTxt=보안` |
| 카카오뱅크 | `/jobs?recruitClassNames=Security` (보안 직군) |
| 사람인·잡코리아·인크루트 | 키워드 검색 |
| 리멤버 | `/job/postings?search={"keywords":["정보보안"],...}` (JSON) |
| 잡플래닛 | `/search/job?query=정보보안` |
| 캐치 | `/Search/SearchList?Keyword=정보보안` |

채용 홈으로 남은 곳: LG·현대차(검색이 주소에 안 남음, 목록 페이지로 연결), 하나은행·SGI서울보증·신한은행·KB국민·우리은행(검색창 없음, 공고 수가 적음).
