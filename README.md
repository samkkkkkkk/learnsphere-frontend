<div align="center">

<img src="public/favicon.svg" width="72" alt="LearnSphere 로고" />

# LearnSphere Frontend

**공식 문서를 근거로 답하는 AI 튜터와 함께 React를 배우는 학습 플랫폼의 프론트엔드**

<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
<img src="https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 7" />
<img src="https://img.shields.io/badge/Node.js-%3E%3D20.19.3-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20.19.3 이상" />

<p><img src="screenshots/tutor.png" width="900" alt="조건부 렌더링 레슨 옆에서 AI 튜터가 출처와 함께 답변하는 화면" /></p>

</div>

이 문서는 프론트엔드의 실행 방법과 구조를 다룹니다. [주요 기능](https://github.com/samkkkkkkk/learnsphere-api#주요-기능), [동작 방식](https://github.com/samkkkkkkk/learnsphere-api#동작-방식), [측정 결과](https://github.com/samkkkkkkk/learnsphere-api#측정-결과), [설계 결정](https://github.com/samkkkkkkk/learnsphere-api#설계-결정)은 [learnsphere-api](https://github.com/samkkkkkkk/learnsphere-api#readme)에 있습니다.

## 빠른 시작

**준비물**: Node.js 20.19.3 이상, 실행 중인 [백엔드](https://github.com/samkkkkkkk/learnsphere-api#빠른-시작)(`http://127.0.0.1:8000`)

```bash
git clone https://github.com/samkkkkkkk/learnsphere-frontend.git
cd learnsphere-frontend
npm install
npm run dev       # http://localhost:5173
```

`/api` 요청은 Vite 프록시가 로컬 백엔드로 전달하므로 별도 설정이 필요 없습니다. 백엔드 없이도 로드맵(`/roadmap`)은 볼 수 있습니다.

## 라우트

| 경로 | 설명 | 인증 |
| --- | --- | --- |
| `/`, `/roadmap` | 메인, 학습 로드맵 | 없음 |
| `/react-learn` | 레벨별 레슨, 퀴즈, 레슨 튜터 | 튜터만 로그인 |
| `/learning-manager` | 목표, 일정, AI 피드백, 진도 현황 | 로그인 |
| `/login` | 로그인, 회원가입 | 없음 |
| `/admin` | 레슨 생성과 버전 관리 | 관리자 키 |

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| UI | React 19, React Router 7, 일반 CSS + CSS Modules |
| 상태 | Context API (인증, 챗 창, 토스트, 집중 모드) |
| 통신 | Axios, 네이티브 `fetch` (SSE 스트리밍) |
| 콘텐츠 | react-markdown, remark-gfm, react-syntax-highlighter (지연 로드) |
| 언어 · 품질 | TypeScript 5.8, Vite 7, ESLint 9 |


<details>
<summary>환경 변수, 명령어, Docker</summary>

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | 빈 값 | 백엔드 주소. 프록시는 개발 서버에서만 동작하므로, 빌드 결과물을 배포할 때는 이 값을 지정하거나 웹 서버에서 `/api`를 백엔드로 연결하세요. |

```bash
npm run lint      # ESLint
npm run build     # 타입 체크 + 프로덕션 빌드 (dist/)
npm run preview   # 빌드 결과물 미리보기

# Docker로 개발 서버 실행. 컨테이너에서는 프록시가 호스트의 백엔드에 닿지 않아 주소를 지정합니다.
docker build -t learnsphere-frontend .
docker run -p 127.0.0.1:5173:5173 -e VITE_API_BASE_URL=http://localhost:8000 learnsphere-frontend
```

</details>
