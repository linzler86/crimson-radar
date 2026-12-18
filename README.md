# CRIMSON RADAR · 보안 진단 채용 레이더

클라우드(1순위)·인프라/웹(2순위) 보안 진단, 보안 담당자 채용 공고를 **매 정시에** 모아
**내 경력 적합도 순**으로 보여주는 개인용 사이트예요. → https://crimson-radar-mu.vercel.app/

- 사람인·잡코리아·인크루트와 카카오·네이버·쿠팡·당근·토스·SK·하나은행·SGI서울보증 공식 채용 사이트에서 수집
- 같은 공고는 하나로 합치고, 마감일·직무·주요 업무·필요 역량·우대 사항·근무지·내 연차 예상 연봉을 요약
- 프로필(입사일·역량)은 브라우저에만 저장돼요. 저장소에는 개인정보가 없어요.

## 문서
| 문서 | 내용 |
|---|---|
| [CLAUDE.md](CLAUDE.md) | 작업 지도 (AI 작업 규칙·명령) |
| [docs/STATUS.md](docs/STATUS.md) | 현재 상태·다음 할 일 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 구조·데이터 흐름·예약 수집 |
| [docs/SOURCES.md](docs/SOURCES.md) | 수집 사이트·수집 불가 사유·사이트 추가 방법 |
| [docs/DESIGN.md](docs/DESIGN.md) | 디자인 시스템 |
| [docs/DECISIONS.md](docs/DECISIONS.md) | 결정 기록 |
| [docs/new-pc-setup.md](docs/new-pc-setup.md) | 새 PC(사무실 등)에서 같은 환경 만들기, 다른 프로젝트에 같은 구조 적용 |

## 처음 설정 (한 번만)
1. GitHub 저장소 → Settings → Actions → General → Workflow permissions 를 **Read and write** 로.
2. Vercel에서 이 저장소를 Import (Framework: Other, 설정은 `vercel.json` 그대로).
3. Vercel → Settings → Environment Variables: `GH_REPO`(`아이디/저장소`), `GH_TOKEN`(이 저장소와 보안 뉴스 저장소, **Actions: Read and write**), `CONTROL_PIN`(수집 중지·재개 비밀번호, 8자 이상).

## 로컬
```bash
npm install
npx playwright install chromium   # 상세 페이지 읽기용
npm run collect                   # public/data/jobs.json 생성
npm test                          # 파서·분류기 테스트
npm run peek                      # 수집 결과 요약
npx serve public                  # 미리보기
```

개인 용도로, 1시간에 한 번·요청 사이 1.5초 간격으로 천천히 가져와요. 예상 연봉은 공고에 금액이 없을 때 기업 유형별 참고 범위로 계산한 추정치예요.
