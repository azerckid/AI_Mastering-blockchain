# 05_HYBRID_RAG_TECH_SPEC: 지식 그래프 및 하이브리드 검색 명세
> Created: 2026-02-16 14:50
> Last Updated: 2026-02-16 18:00
> Status: Implemented

---

## 1. 목적
단순 텍스트 매칭을 넘어 비트코인 기술의 **상호 의존성 및 계보(Lineage)**를 파악하여, 입체적이고 정확한 답변을 제공하기 위한 기술적 명세를 정의한다.

## 2. 핵심 결정 사항

| 항목 | 결정 | 근거 |
|------|------|------|
| Graph 저장소 | **기존 Turso SQLite** (`entities`, `entity_relations`, `entity_chunk_links` 테이블) | 외부 Graph DB 불필요, 인프라 단순화 |
| 엔티티 추출 | **GPT-4o-mini** 기반 구조화 추출 (인제스트 타임, 1회성) | 비용 효율적, Zod 검증으로 구조화 보장 |
| Reranking | **RRF** (Reciprocal Rank Fusion, k=60) | 구현 단순, 별도 모델 불필요 |
| 시각화 | **react-force-graph-2d** (인터랙티브 그래프) | Canvas 기반, SSR 비활성화로 Next.js 호환 |

## 3. 엔티티 추출 (Entity Extraction)

### 3.1. 노드 (Nodes)
- **Concept**: 기술적 개념 (예: UTXO, SegWit, Taproot, Merkle Tree)
- **Person**: 관련 인물 (예: Satoshi Nakamoto, Pieter Wuille)
- **Technology**: 구현 기술 (예: Bitcoin Core, Lightning Network)
- **Protocol**: 프로토콜 (예: BIP-340, BIP-341)
- **Cryptography**: 암호학 원시 (예: Schnorr Signature, ECDSA)

### 3.2. 관계 (Relationships)
- `depends_on`: 기술 의존성 (예: Taproot → depends_on → SegWit)
- `enables`: 활성화/가능케 함 (예: SegWit → enables → Lightning)
- `part_of`: 구성요소 (예: Schnorr → part_of → Taproot)
- `created_by`: 생성자 (예: Bitcoin → created_by → Satoshi Nakamoto)
- `extends`: 확장 (예: SegWit v1 → extends → SegWit v0)
- `uses`: 사용 (예: Taproot → uses → MAST)
- `variant_of`: 변형 (예: P2WSH → variant_of → P2SH)
- `precedes`: 시간적 선행 (예: ECDSA → precedes → Schnorr)

### 3.3. 추출 파이프라인
- **스크립트**: `web/scripts/extract-entities.ts` (`npm run ingest:entities`)
- **처리 순서**: `parse → chunk → embed → entities`
- **배치 크기**: 챕터별 청크 5개씩 GPT-4o-mini에 전달
- **정규화**: 이름 소문자화, 복수형→단수형, 관사 제거로 중복 방지

## 4. 데이터베이스 설계

### SQLite 테이블 (기존 Turso에 추가)

| 테이블 | 역할 |
|--------|------|
| `entities` | 엔티티 저장 (name, type, description, documentId) |
| `entity_relations` | 관계 저장 (source → target, relationType, sourceChunkId) |
| `entity_chunk_links` | 엔티티↔청크 다대다 매핑 |

- **ID 매핑**: `chunks.id`를 `entity_chunk_links.chunk_id`로 연결하여 그래프↔벡터 통합

## 5. 하이브리드 검색 로직 (Fusion)

LangGraph의 `search` 노드에서 실행:

1. **Parallel Search** (`Promise.all`):
   - **Vector Search**: `searchChunks(query)` → 코사인 유사도 Top-K 청크
   - **Graph Search**: `searchGraph(query)` → 쿼리 엔티티 식별 → 1홉 관계 탐색 → 연관 청크 ID
2. **RRF Fusion**: `fuseResults(vectorChunks, graphChunkIds)`
   - 양쪽 결과에 `1/(k+rank+1)` 점수 부여 (k=60)
   - 합산 점수 기준 재정렬 → 상위 8개 선택
3. **Context Construction**:
   - 텍스트 청크 + 그래프 관계 자연어 포맷을 LLM 프롬프트에 결합

## 6. 시각화 (Visualization)
- **컴포넌트**: `web/src/components/result/KnowledgeGraphView.tsx`
- **라이브러리**: `react-force-graph-2d` (Canvas, `dynamic import`로 SSR 비활성화)
- **노드 색상**: 타입별 구분 (Concept=blue, Person=amber, Technology=emerald, Protocol=violet, Cryptography=pink)
- **표시 조건**: `knowledgeGraph.relations`이 1개 이상일 때만 렌더링
- **위치**: ResultDisplay의 "Verified Sources" 섹션 아래

## 7. 구현 파일 목록

| 구분 | 파일 | 역할 |
|------|------|------|
| 신규 | `web/scripts/extract-entities.ts` | 엔티티 추출 스크립트 |
| 신규 | `web/src/lib/graph-search.ts` | 그래프 검색 모듈 |
| 신규 | `web/src/lib/hybrid-fusion.ts` | RRF 결과 병합 |
| 신규 | `web/src/components/result/KnowledgeGraphView.tsx` | 그래프 시각화 |
| 수정 | `web/src/db/schema.ts` | entities, entity_relations, entity_chunk_links 테이블 |
| 수정 | `web/src/lib/omni-graph.ts` | State 확장, searchNode 하이브리드화 |
| 수정 | `web/src/lib/rag.ts` | graphContext 파라미터 추가 |
| 수정 | `web/src/app/actions/search.ts` | OmniSearchResult 타입 확장 |
| 수정 | `web/src/components/result/ResultDisplay.tsx` | KnowledgeGraphView 통합 |

---

## 8. 한글 입력 대응 (그래프 매칭)

엔티티명이 DB에 영어로 저장되어 있어, 한글만으로 질문하면 LIKE 매칭이 되지 않을 수 있다. 아래 방안이 가능하다.

| 방안 | 설명 | 구현 상태 |
|------|------|-----------|
| **한글 조사 제거** | "Taproot와 SegWit의" → 토큰 끝의 와/의/이/가 등 제거 후 "taproot", "segwit"로 n-gram 생성해 영어 엔티티와 매칭 | 적용됨 (`graph-search.ts` normalizeTokenForMatch) |
| **엔티티 한글 별칭** | 인제스트 시 엔티티별 한글명(또는 entity_aliases 테이블) 저장, 검색 시 한글 n-gram도 매칭 | 미적용 (스키마·인제스트 확장 필요) |
| **쿼리 확장(LLM)** | 질문을 LLM으로 "영어 기술 용어만 추출" 또는 번역해 보조 쿼리 생성 후 기존 매칭 사용 | 미적용 (쿼리당 LLM 호출) |

현재는 한영 혼용 질문(예: "Taproot와 SegWit의 관계")에서 그래프가 나오도록 조사 제거만 적용했다. 한글 전용(예: "세그윗이 뭐야")까지 넓히려면 엔티티 한글 별칭 또는 쿼리 확장을 추가해야 한다.

---

## 9. Related Documents
- [01_ARCHITECTURE.md](./01_ARCHITECTURE.md) - 기술 인프라 및 스키마
- [03_LANGGRAPH_ORCHESTRATION.md](./03_LANGGRAPH_ORCHESTRATION.md) - 그래프 워크플로우
- [01_BACKLOG.md](../04_Logic_Progress/01_BACKLOG.md) - Phase 6 진행 현황
