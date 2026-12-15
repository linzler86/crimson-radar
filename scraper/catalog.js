// 자동 수집하지 못하는 곳과 그 이유 (사이트 '수집 상태'에 그대로 보여줘요)
// 구조를 분석했지만 공개된 방법으로는 수집할 수 없거나, 아직 분석이 끝나지 않은 곳이에요.
export const UNSUPPORTED = [
  { name: '삼성 채용', url: 'https://www.samsungcareers.com/hr/', reason: '공고 목록이 내부 API(/api/Common)로만 내려오고, 공개된 목록 요청 형식을 확인하지 못했어요.', how: '사람인·잡코리아에 올라오는 삼성 계열사 공고로 대신 수집 중' },
  { name: 'LG 채용', url: 'https://careers.lg.com/', reason: '공고 목록 요청(api.careers.lg.com)이 로그인 토큰을 요구해요(401).', how: '사람인·잡코리아의 LG 계열사 공고로 대신 수집 중' },
  { name: '현대자동차 채용', url: 'https://talent.hyundai.com/', reason: '접속 대기열(넷퍼넬)이 자동 접속을 막아요.', how: '잡코리아·사람인의 현대차그룹 공고로 대신 수집 중' },
  { name: '카카오뱅크 채용', url: 'https://recruit.kakaobank.com/jobs', reason: '공고 목록 요청 주소를 아직 확인하지 못했어요.', how: '사람인·잡코리아 공고로 대신 수집 중' },
  { name: '신한은행 채용', url: 'https://shinhan.recruiter.co.kr/', reason: 'GitHub 서버에서 접속하면 연결을 끊어요(ECONNRESET).', how: '사람인·잡코리아의 신한은행 공고로 대신 수집 중' },
  { name: 'KB국민은행·우리은행 채용', url: '', reason: '자체 채용 사이트의 공고 목록 구조를 아직 확인하지 못했어요.', how: '사람인·잡코리아·인크루트 공고로 대신 수집 중' },
  { name: '원티드', url: 'https://www.wanted.co.kr/', reason: 'GitHub 서버(해외 IP)의 접속을 차단해요(403).', how: '내 PC에서 도는 보조 수집기로 가능' },
  { name: '리멤버·잡플래닛', url: '', reason: '로그인해야 공고가 보여요.', how: '내 PC에서 도는 보조 수집기로 가능' },
  { name: '캐치', url: 'https://www.catch.co.kr/', reason: '자동 접속 확인(봇 차단) 페이지가 떠요.', how: '수집하지 않음' },
];
