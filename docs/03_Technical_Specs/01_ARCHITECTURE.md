# 01_ARCHITECTURE: Technical Specs & DB Schema
> Created: 2026-02-14 00:00
> Last Updated: 2026-02-16 18:00
> Status: Finalized

---

## 1. Technology Stack
- **Framework**: Next.js 15+ (App Router)
- **AI / LLM**: OpenAI (GPT-4o for Generation, text-embedding-3 for Vectorization)
- **Database**: Turso (libSQL) - Vector Search 지원
- **Graph Reasoning**: SQLite 기반 Knowledge Graph (entities/relations 테이블, 외부 Graph DB 불필요)
- **ORM**: Drizzle ORM
- **Orchestration**: LangGraph, LangChain
- **Schema Validation**: Zod
- **Time/Date**: Luxon
- **Styling**: Vanilla CSS & Shadcn UI (Radix UI / Tailwind 기반)
- **Theme**: Premium Minimal Light Mode
- **PDF Parsing**: pdf-parse, pdfjs-dist (Text & Image extraction)

## 2. Infrastructure & Layout
- **Frontend**: Responsive Omni-Search Interface (Vercel Deployed)
- **Backend**: **Next.js Server Actions (Core Logic & AI Streaming Support)**
- **Retrieval Strategy**: **Hybrid RAG** (Vector Similarity + Knowledge Graph Traversal + RRF Fusion)
- **Vector Search**: Turso Vector Index (`libsql` vector)
- **Media Storage**: **Local Public Assets (`public/diagrams/`)** - Diagrams 및 이미지 관리
- **Authentication**: **No Login Required** (스터디 그룹 공개 접근형)

## 3. Database Schema (Drizzle/SQLite)

### Table: `documents`
- `id`: integer (Primary Key)
- `title`: text (e.g., "Mastering Bitcoin 3rd Edition")
- `author`: text (e.g., "David A. Harding, Andreas M. Antonopoulos")
- `file_path`: text
- `is_active`: boolean (현재 활성화된 책 여부)
- `created_at`: integer

> 책 단위 컨테이너. 현재는 마스터링 비트코인 3판만 사용하며, 향후 마스터링 이더리움 등 추가 가능.

### Table: `chunks`
- `id`: integer (Primary Key)
- `document_id`: integer (Foreign Key)
- `content`: text (Text snippet)
- `page_number`: integer
- `embedding_id`: text (Link to vector store)
- `has_diagram`: boolean (해당 chunk와 연관된 그림 존재 여부)

### Table: `diagrams`
- `id`: integer (Primary Key)
- `document_id`: integer (Foreign Key)
- `chunk_id`: integer (Foreign Key)
- `image_url`: text (Local public path: `/diagrams/[filename]`)
- `caption`: text (그림 설명)
- `page_number`: integer (원문 페이지)

### Table: `chapters`
- `id`: integer (Primary Key)
- `document_id`: integer (Foreign Key)
- `chapter_number`: integer
- `title`: text
- `start_page`: integer
- `end_page`: integer

### Table: `entities` (Knowledge Graph)
- `id`: integer (Primary Key)
- `name`: text (정규화된 엔티티 이름)
- `type`: text (Concept | Person | Technology | Protocol | Cryptography)
- `description`: text (한 줄 설명)
- `document_id`: integer (Foreign Key → documents)

### Table: `entity_relations` (Knowledge Graph)
- `id`: integer (Primary Key)
- `source_entity_id`: integer (Foreign Key → entities)
- `target_entity_id`: integer (Foreign Key → entities)
- `relation_type`: text (depends_on | enables | part_of | created_by | extends | uses | variant_of | precedes)
- `source_chunk_id`: integer (Foreign Key → chunks, 출처 청크)

### Table: `entity_chunk_links` (Knowledge Graph)
- `id`: integer (Primary Key)
- `entity_id`: integer (Foreign Key → entities)
- `chunk_id`: integer (Foreign Key → chunks)

> 엔티티↔청크 다대다 매핑. 그래프 검색 시 연관 청크를 빠르게 조회.

### Table: `quizzes`
- `id`: integer (Primary Key)
- `chapter_id`: integer (Foreign Key)
- `question`: text
- `answer_choices`: text (JSON for MCQ options)
- `correct_answer`: text
- `explanation`: text (오답 시 참조할 챕터/페이지 정보 포함)
- `difficulty`: text
- `created_at`: integer

### Table: `chat_sessions`
- `id`: text (UUID)
- `title`: text
- `created_at`: integer

### Table: `messages`
- `id`: integer (Primary Key)
- `session_id`: text (Foreign Key)
- `role`: text ('user' | 'assistant')
- `content`: text
- `sources`: text (JSON - 참조 텍스트 청크 및 다이어그램 링크 포함)
- `created_at`: integer

## 4. Related Documents
- **Concept_Design**: [01_VISION.md](../01_Concept_Design/01_VISION.md) - 서비스 핵심 가치 및 범위
- **UI_Screens**: [01_SCREEN_FLOW.md](../02_UI_Screens/01_SCREEN_FLOW.md) - UI 데이터 요구사항 반영
- **Orchestration**: [03_LANGGRAPH_ORCHESTRATION.md](./03_LANGGRAPH_ORCHESTRATION.md) - 검색/판단/답변·퀴즈 멀티스텝 설계
- **Logic_Progress**: [01_BACKLOG.md](../04_Logic_Progress/01_BACKLOG.md) - 스키마 구현 작업 계획


