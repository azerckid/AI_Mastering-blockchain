# 01_BACKLOG: Mastering Bitcoin RAG Implementation
> Created: 2026-02-14 00:00
> Last Updated: 2026-02-16 18:00
> Status: Confirmed (Study Group Optimized)

---

## Phase 0: Project Setup (Completed)
- [x] Initial Project Setup (Next.js 15)
- [x] Master Skills Integration (Antigravity Standards)
- [x] Tech Stack Installation (Drizzle, SQLite, Zod, Luxon)
- [x] Vision & Architecture Refinement (Study Group focused)

## Phase 1: Foundation & Data Ingestion (Completed)
- [x] Drizzle SQLite Schema 수정 (Multi-Edition 드롭, 멀티북 구조)
- [x] PDF Parsing Script (3판 단일)
  - [x] 3판 텍스트 추출 및 챕터 구조화
  - [x] 주요 기술 다이어그램(Images) 추출 및 매핑
- [x] Text Chunking & Embedding Logic

## Phase 2: RAG & Omni-Search Engine (Completed)
- [x] NLU Command Parser (질문 vs 퀴즈 생성 명령 구분)
- [x] Vector Search (단일 책 기반)
- [x] RAG Prompt Engineering (다이어그램 연동 답변 생성)
- [x] Quiz Generation Logic (자연어 명령 기반 챕터별 출제)

## Phase 3: Premium Minimal UI Implementation (Completed)
- [x] Essential Design Tokens (Light Mode, Typography)
- [x] Omni-Search Dashboard (Command input support)
- [x] Search Result View (텍스트 + 다이어그램 통합)
- [x] Multi-platform Responsive Layout (Vercel deployment readiness)

## Phase 4: QA & Study Group Validation
- [x] LangGraph 오케스트레이션 적용 (03_LANGGRAPH_ORCHESTRATION 설계 구현 후 runOmniSearch 연동)
- [ ] 3판 기준 정확성 검증 (Taproot, SegWit 등 주요 개념)
- [ ] End-to-End User Journey Test (Search-to-Quiz flow)
- [ ] Vercel Production Deployment & Final Validation

## Phase 5: UX & Answer Presentation (In Progress)
- [ ] 스트리밍 응답을 위해 Vercel AI SDK 적용
- [ ] 답변 본문 스타일링을 Tailwind로 통일 (prose 등)

## Phase 6: Hybrid RAG Expansion (Implemented)
- [x] **6.1 DB Schema**: `entities`, `entity_relations`, `entity_chunk_links` 테이블 추가 (SQLite, 외부 Graph DB 불필요)
- [x] **6.2 Data Pipeline**: GPT-4o-mini 기반 엔티티/관계 추출 스크립트 (`npm run ingest:entities`)
- [x] **6.3 Graph Search**: 쿼리 엔티티 식별 → 1홉 관계 탐색 → 연관 청크 조회
- [x] **6.4 Hybrid Fusion**: RRF (Reciprocal Rank Fusion) 기반 Vector + Graph 결과 병합
- [x] **6.5 LangGraph Extension**: searchNode 하이브리드화, graphContext를 RAG 프롬프트에 포함
- [x] **6.6 Graph Visualization**: `react-force-graph-2d` 기반 인터랙티브 Knowledge Graph UI
- [x] **6.7 Verification**: 엔티티 추출 품질 검증, 관계 질문 답변 품질 검증 (인제스트 후 수행)

## Phase 7: Safety & Reliability (Guardrails) (Completed)
- [x] **7.1 Input Filter**: 비트코인 기술 범위 외 질문 차단 로직 (NLU 보강)
- [x] **7.2 Output Validator**: 답변-근거 정합성 검증 노드 (`validate_output`) 추가
- [x] **7.3 Refusal UX**: 답변 불가 또는 범위 초과 시 사용자 피드백 디자인

## 5. Related Documents
- **Concept_Design**: [01_VISION.md](../01_Concept_Design/01_VISION.md) - 서비스 비전
- **Technical_Specs**: [01_ARCHITECTURE.md](../03_Technical_Specs/01_ARCHITECTURE.md) - 기술 명세

