# Mastering Bitcoin RAG

마스터링 비트코인(Mastering Bitcoin) 시리즈 기반 AI 지능형 검색 및 질의응답 시스템(RAG). 비전 및 기능 범위는 [docs/01_Concept_Design/01_VISION.md](docs/01_Concept_Design/01_VISION.md) 참고.

## 프로젝트 구조 (Monorepo)

- **루트**: 문서(docs/), 규칙(AGENTS.md), 루트용 package.json(스크립트 위임)
- **App Directory**: `web/` — Next.js 앱 소스 및 의존성

## 실행 방법

루트에서 실행 (권장):

```bash
npm run dev
```

또는 `web/`에서 직접:

```bash
cd web && npm install --legacy-peer-deps && npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 접속.

## 빌드 및 배포

- **빌드**: 루트에서 `npm run build` 또는 `cd web && npm run build`
- **배포**: 배포 서비스에서 Root Directory를 **`web`**으로 지정하거나, Root를 루트로 두고 Build Command를 `cd web && npm run build`, Output Directory를 `web/.next`로 설정

## 문서

- 컨셉/비전: `docs/01_Concept_Design/`
- UI 스크린: `docs/02_UI_Screens/`
- 기술 명세: `docs/03_Technical_Specs/`
- 백로그/진행: `docs/04_Logic_Progress/`
- QA/검증: `docs/05_QA_Validation/`
