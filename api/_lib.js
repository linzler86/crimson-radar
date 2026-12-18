// api/ 안의 함수들이 같이 쓰는 것. (밑줄로 시작하는 파일은 주소로 열리지 않아요)
// Vercel 환경 변수: GH_TOKEN (두 저장소의 Actions 읽기/쓰기), GH_REPO (예: 아이디/crimson-radar)
//                  NEWS_REPO (선택. 없으면 같은 아이디의 security-news-briefing)

// 이름 → { repo, workflow }. jobs = 이 사이트, news = 보안 뉴스, clock = 정시까지 기다렸다 두 사이트를 깨우는 작업
export function target(name) {
  const repo = process.env.GH_REPO;
  const news = process.env.NEWS_REPO || `${repo.split('/')[0]}/security-news-briefing`;
  return { jobs: { repo, workflow: 'collect.yml' }, news: { repo: news, workflow: 'briefing.yml' }, clock: { repo, workflow: 'clock.yml' } }[name];
}

export const ready = () => !!(process.env.GH_TOKEN && process.env.GH_REPO);
export const TOKEN_MSG = 'GitHub 토큰이 만료됐거나 잘못됐어요. Vercel의 GH_TOKEN을 새로 넣어 주세요.';

// GitHub 호출. 실패하면 status 가 붙은 오류를 던져요.
export async function gh(repo, path, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method,
    body: body && JSON.stringify(body),
    headers: {
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'crimson-radar',
    },
  });
  if (!r.ok) throw Object.assign(new Error(r.status === 401 ? TOKEN_MSG : `GitHub 응답 ${r.status}`), { status: r.status });
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

// 최근 실행 목록
export const runsOf = async ({ repo, workflow }, n = 10) =>
  (await gh(repo, `/actions/workflows/${workflow}/runs?event=workflow_dispatch&per_page=${n}`)).workflow_runs || [];

// 자동 수집을 멈춘 상태인지. 별도 저장소 없이 GitHub 워크플로를 끄고 켜는 것으로 기억해요.
export const isPaused = async ({ repo, workflow }) => (await gh(repo, `/actions/workflows/${workflow}`)).state !== 'active';

export const dispatch = ({ repo, workflow }, inputs) =>
  gh(repo, `/actions/workflows/${workflow}/dispatches`, { method: 'POST', body: { ref: 'main', ...(inputs && { inputs }) } });
