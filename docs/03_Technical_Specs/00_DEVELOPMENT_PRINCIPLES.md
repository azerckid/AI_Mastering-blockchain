# 00_DEVELOPMENT_PRINCIPLES: 개발 원칙 및 컨벤션
> Created: 2026-02-15 03:20
> Last Updated: 2026-02-15 03:20
> Status: Confirmed

---

## 1. Architecture & Folder Structure
- **Pattern**: **Feature-based Structure**
  - 기능을 중심으로 관련 컴포넌트, 훅, 서비스를 응집력 있게 관리합니다.
  - 예: `src/features/chat/`, `src/features/quiz/`
- **Path Alias**: `@/`를 기반으로 한 절대 경로 사용 (Next.js 표준).

## 2. Coding Standards
- **Linter/Formatter**: ESLint & Prettier 표준 규칙 준수.
- **TypeScript**: Strict 모드 유지, `any` 사용 지양.
- **State Management**: Next.js Server Actions 및 `useActionState` 중심의 단순화된 상태 관리.
- **Styling**: Vanilla CSS 및 CSS Variables를 활용한 디자인 토큰 시스템 구축.

## 3. Implementation Principles
- **Aesthetics First**: 미니멀 라이트 모드 디자인 가이드라인 준수.
- **Fail-safe**: 모든 외부 API 호출(OpenAI, Turso)에 대해 Zod를 활용한 데이터 검증 및 에러 핸들링 필수.
- **Performance**: 400ms 이내의 체감 응답 속도를 위해 AI 답변 Streaming 필수 적용.

## 4. Git Convention
- **Conventional Commits**: `feat:`, `fix:`, `docs:`, `refactor:` 등 접두어 사용.
- **Language**: 설명은 한글로 상세히 기술.

## 5. Related Documents
- **Technical_Specs**: [01_ARCHITECTURE.md](./01_ARCHITECTURE.md) - 확정된 기술 스택
- **Logic_Progress**: [01_BACKLOG.md](../04_Logic_Progress/01_BACKLOG.md) - 구현 우선순위
