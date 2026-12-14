# CRIMSON RADAR · 보안 진단 채용 레이더

클라우드(1순위)·인프라/웹(2순위) 보안 진단, 보안 담당자 채용 공고를 **1시간마다** 모아
**내 경력 적합도 순**으로 보여주는 개인용 사이트예요.

- 수집: 사람인 · 잡코리아 · 인크루트 (점핏 공고는 사람인에 같이 잡혀요)
  - 원티드는 GitHub 서버에서 접속하면 차단돼서 자동 수집에서 뺐어요. (`scraper/sources/wanted.js` 는 남겨 둠)
- 같은 회사·같은 포지션이 여러 사이트에 올라오면 **하나로 합쳐서** 보여줘요.
- 공고마다 마감일, 직무, 주요 업무, 필요 역량, 우대 사항, 근무지, 내 연차 기준 예상 연봉을 요약해요.
- 적합도(100점)는 직무 35 + 연차 25 + 역량 30 + 우대 5 + 기업 5에서 보완 필요 항목만큼 빼서 계산해요.
  '내 프로필' 탭에서 역량과 자격증을 바꾸면 순위가 바로 다시 계산돼요.

## 구조

```
public/            ← Vercel에 올라가는 사이트 (index.html, app.js, fit.js, style.css)
public/data/jobs.json  ← 수집 결과 (GitHub Actions가 1시간마다 갱신)
api/refresh.js     ← '지금 업데이트' 버튼 → GitHub Actions 수집 실행
api/status.js      ← 수집 실행 상태
scraper/           ← 수집기 (Node 20)
  config.js        ← 검색 키워드, 경력 시작일
  salary.js        ← 기업 유형별 3년차 예상 연봉표 (추정치, 직접 수정 가능)
.github/workflows/collect.yml ← 매시 7분 자동 수집
```

## 처음 설정 (한 번만)

1. 이 폴더를 GitHub 저장소로 올려요.
2. GitHub 저장소 → Settings → Actions → General → Workflow permissions 를 **Read and write** 로 바꿔요.
3. Actions 탭에서 `collect-jobs` 워크플로를 한 번 **Run workflow** 로 실행해요.
4. Vercel에서 이 저장소를 Import 해요. (Framework: Other, 설정은 `vercel.json` 그대로)
5. '지금 업데이트' 버튼을 쓰려면 Vercel → Settings → Environment Variables 에 추가해요.
   - `GH_REPO` : `깃허브아이디/저장소이름`
   - `GH_TOKEN` : GitHub Fine-grained token (이 저장소만, **Actions: Read and write** 권한)

## 로컬에서 실행

```bash
npm install
npx playwright install chromium   # 잡코리아/원티드 상세 페이지 읽기용
npm run collect                   # public/data/jobs.json 생성
npm test                          # 파서/분류기 테스트
npx serve public                  # 사이트 미리보기
```

## 참고

- 개인 용도로, 1시간에 한 번·요청 사이 1.5초 간격으로 천천히 가져와요.
- 사이트 구조가 바뀌면 해당 사이트만 수집이 실패하고, 그 사이트는 이전 결과를 유지해요. (내 프로필 → 수집 상태에서 확인)
- 예상 연봉은 공고에 금액이 없을 때 기업 유형별 참고 범위로 계산한 **추정치**예요.
- 리멤버·잡플래닛은 로그인해야 공고가 보여서 자동 수집하지 않아요.
