// 자동 수집하지 못하는 곳과 그 이유 (사이트 '수집 상태'에 그대로 보여줘요)
// 구조를 분석했지만 공개된 방법으로는 수집할 수 없거나, 아직 분석이 끝나지 않은 곳이에요.
// links: 사이트에서 '공고 보기' 버튼으로 바로 열 수 있게 해요
export const UNSUPPORTED = [
  { name: '삼성 채용', links: [{ label: '삼성 채용', url: 'https://www.samsungcareers.com/hr/?strTxt=%EB%B3%B4%EC%95%88', filtered: true }], reason: '공고 목록이 내부 API(/api/Common)로만 내려오고, 공개된 목록 요청 형식을 확인하지 못했어요.', how: '사람인·잡코리아에 올라오는 삼성 계열사 공고로 대신 수집 중' },
  { name: 'LG 채용', links: [{ label: 'LG 채용', url: 'https://careers.lg.com/apply' }], reason: '공고 목록 요청(api.careers.lg.com)이 로그인 토큰을 요구해요(401).', how: '사람인·잡코리아의 LG 계열사 공고로 대신 수집 중' },
  { name: '현대자동차 채용', links: [{ label: '현대자동차 채용', url: 'https://talent.hyundai.com/apply/applyList.hc' }], reason: '접속 대기열(넷퍼넬)이 자동 접속을 막아요.', how: '잡코리아·사람인의 현대차그룹 공고로 대신 수집 중' },
  { name: '카카오뱅크 채용', links: [{ label: '카카오뱅크 채용', url: 'https://recruit.kakaobank.com/jobs?recruitClassNames=Security', filtered: true }], reason: '공고 목록 요청 주소를 아직 확인하지 못했어요.', how: '사람인·잡코리아 공고로 대신 수집 중' },
  { name: '신한은행 채용', links: [{ label: '신한은행 채용', url: 'https://shinhan.recruiter.co.kr/' }], reason: 'GitHub 서버에서 접속하면 연결을 끊어요(ECONNRESET).', how: '사람인·잡코리아의 신한은행 공고로 대신 수집 중' },
  { name: 'KB국민은행·우리은행 채용', links: [{ label: 'KB국민은행', url: 'https://kbstar.careerlink.kr/jobs' }, { label: '우리은행', url: 'https://wooribank.careerlink.kr/jobs' }], reason: '두 은행 모두 careerlink.kr 채용 시스템을 써요. 공고 목록이 접속 대기열(대기 티켓)을 거치는 내부 API로만 내려와서 자동 수집하지 않아요.', how: '사람인·잡코리아·인크루트 공고로 대신 수집 중' },
  { name: '원티드', links: [{ label: '원티드', url: 'https://www.wanted.co.kr/search?query=%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88&tab=position', filtered: true }], reason: 'GitHub 서버(해외 IP)의 접속을 차단해요(403).', how: '내 PC에서 도는 보조 수집기로 가능' },
  { name: '리멤버·잡플래닛', links: [{ label: '리멤버', url: 'https://career.rememberapp.co.kr/job/postings?search=%7B%22includeAppliedJobPosting%22%3Afalse%2C%22leaderPosition%22%3Afalse%2C%22organizationType%22%3A%22all%22%2C%22applicationType%22%3A%22all%22%2C%22keywords%22%3A%5B%22%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88%22%5D%7D', filtered: true }, { label: '잡플래닛', url: 'https://www.jobplanet.co.kr/search/job?query=%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88', filtered: true }], reason: '로그인해야 공고가 보여요.', how: '내 PC에서 도는 보조 수집기로 가능' },
  { name: '캐치', links: [{ label: '캐치', url: 'https://www.catch.co.kr/Search/SearchList?Keyword=%EC%A0%95%EB%B3%B4%EB%B3%B4%EC%95%88', filtered: true }], reason: '자동 접속 확인(봇 차단) 페이지가 떠요.', how: '수집하지 않음' },
];
