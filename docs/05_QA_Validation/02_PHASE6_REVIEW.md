# 02_PHASE6_REVIEW: Hybrid RAG Expansion 구현 검토
> Created: 2026-02-16
> Last Updated: 2026-02-16
> Status: 검토 완료

---

## 1. 검토 범위
Phase 6 (Hybrid RAG Expansion) 구현이 05_HYBRID_RAG_TECH_SPEC 및 01_BACKLOG 6.1~6.6 기준으로 충족되는지 확인.

---

## 2. 항목별 확인 결과

| 항목 | 명세 | 구현 위치 | 결과 |
|------|------|-----------|------|
| **6.1 DB Schema** | entities, entity_relations, entity_chunk_links (SQLite) | `web/src/db/schema.ts` | 통과. FK·documentId·sourceChunkId 반영. entities.type 주석은 Concept\|Person\|Technology\|Chapter\|Diagram (추출 스크립트는 Concept\|Person\|Technology\|Protocol\|Cryptography 사용, 스키마는 확장 가능). |
| **6.2 Data Pipeline** | GPT-4o-mini 엔티티/관계 추출, `npm run ingest:entities` | `web/scripts/extract-entities.ts`, `package.json` | 통과. 챕터별 청크 배치(BATCH_SIZE 5), Zod 검증, 이름/타입 정규화, entity_chunk_links·entity_relations 저장. |
| **6.3 Graph Search** | 쿼리 엔티티 식별 → 1홉 관계 → 연관 청크 | `web/src/lib/graph-search.ts` | 통과. extractQueryEntities(n-gram + LIKE), traverseRelations(entityIds, 1), getChunkIdsForEntities. |
| **6.4 Hybrid Fusion** | RRF(k=60) Vector + Graph 병합 | `web/src/lib/hybrid-fusion.ts` | 통과. fuseResults(vectorChunks, graphChunkIds, limit 8), RRF 점수 합산 후 vector 풀 내 재정렬. |
| **6.5 LangGraph Extension** | searchNode 하이브리드, graphContext in RAG | `omni-graph.ts`, `rag.ts` | 통과. Promise.all(vector+graph), fuseResults 호출, graphContext·knowledgeGraph State, generateRAGAnswer(..., graphContext), 프롬프트에 Knowledge Graph Context 삽입. |
| **6.6 Graph Visualization** | react-force-graph-2d, 타입별 색상 | `KnowledgeGraphView.tsx`, ResultDisplay | 통과. dynamic import ssr:false, TYPE_COLORS·RELATION_LABELS, relations.length > 0 시에만 표시, Verified Sources 아래 배치. |

---

## 3. 발견 사항 및 권장 사항

### 3.1 설계·동작
- **Graph-only 청크**: RRF 후 최종 리스트는 vector 검색 결과 풀 안에서만 재정렬. 그래프만 보고 벡터에는 없는 청크는 현재 포함되지 않음(명세상 “vector 풀에서만 선택”과 일치).
- **traverseRelations SQL**: libsql `client.execute`에 `?` 플레이스홀더 2*N개, args `[...currentIds, ...currentIds]` 사용. 동작 정합성 유지. 향후 currentIds가 매우 클 경우 IN 절 길이 제한 정책 검토 권장.

### 3.2 타입·스키마
- **entities.type**: 스키마 주석은 Chapter/Diagram 포함, 추출 스크립트는 Protocol/Cryptography 사용. KnowledgeGraphView에 Chapter·Diagram 색상 정의되어 있어 확장에 대비된 상태. 불일치 아님.

### 3.3 코드 품질
- **KnowledgeGraphView**: `graphRef`, `node` 등에 `any` 사용. 추후 타입 구체화 시 `react-force-graph-2d` 타입 또는 내부 인터페이스로 대체 권장.
- **extract-entities**: 상대 경로 `../src/db/index.js` 등 사용. tsx 실행 시 해상도 확인됐다면 유지 가능.

---

## 4. 6.7 Verification (완료)
BACKLOG 6.7: “엔티티 추출 품질 검증, 관계 질문 답변 품질 검증 (인제스트 후 수행)” — 담당자 수동 검증 완료. 01_BACKLOG 6.7 체크됨.

권장 절차:
1. **인제스트 실행**: `cd web && npm run ingest:entities` 로 엔티티/관계 적재.
2. **엔티티 품질**: DB에서 entities·entity_relations 샘플 조회, 대표 챕터(예: SegWit/Taproot) 기준으로 개념·관계 타입 적절성 확인.
3. **답변 품질**: 관계 중심 질문으로 검색 → 답변에 그래프 맥락 반영·출처 일치 여부 확인. 그래프를 보려면 아래처럼 용어를 영어로 쓰세요. 예시 질문:
   - Taproot and SegWit relationship
   - What is SegWit
   - Bitcoin mining and proof-of-work
   - Satoshi Nakamoto and Bitcoin
   - Private key and Bitcoin wallet
   - Bitcoin Core and full node

4. **시각화**: 동일 질문으로 Knowledge Graph 영역에 노드/엣지가 기대대로 표시되는지 확인.

위 검증 수행 후 01_BACKLOG 6.7 체크 및 본 문서 “6.7 검증 완료” 기록 권장.

---

## 5. 결론
Phase 6 항목 6.1~6.7 모두 완료. 6.7 검증은 담당자 수동 확인 완료. Phase 6 종료.
