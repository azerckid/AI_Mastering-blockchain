# 04_CLEANING_REVIEW: 코드 정리(cleaning) 점검
> Created: 2026-02-16
> Last Updated: 2026-02-16
> Status: 검토 완료

---

## 1. 검토 범위
cleaning으로 수정된 파일의 변경 내용과 사이드 이펙트 여부 확인.

---

## 2. 변경 요약

| 파일 | 변경 내용 |
|------|-----------|
| **.gitignore** | LangGraph 개발 서버 디렉터리 제외: `.langgraph_api/`, `**/.langgraph_api/`` 추가 |
| **web/src/lib/graph-search.ts** | `extractQueryEntities`, `traverseRelations`, `getChunkIdsForEntities`를 `export` 제거(내부 전용화) |
| **web/src/lib/quiz.ts** | `generateQuizForChapter`의 `export` 제거(내부 전용화) |
| **web/src/lib/rag.ts** | `buildSourceRefs`의 `export` 제거(내부 전용화) |

---

## 3. 영향 범위 확인

- **graph-search.ts**: `extractQueryEntities`, `traverseRelations`, `getChunkIdsForEntities`는 동일 파일 내 `searchGraph`에서만 사용. 외부 import 없음. 공개 API는 `searchGraph` 및 타입(`GraphEntity`, `GraphRelation`, `GraphSearchResult`)만 유지.
- **quiz.ts**: `generateQuizForChapter`는 동일 파일 내 `generateQuizByChapterNumber`에서만 호출. 외부 import 없음.
- **rag.ts**: `buildSourceRefs`는 동일 파일 내 `generateRAGAnswer`에서만 호출. 외부 import 없음.

---

## 4. 결론
- 불필요한 export 제거로 공개 API가 축소되어 유지보수에 유리함.
- 외부 참조가 없어 동작 변경 및 사이드 이펙트 없음.
- .gitignore 추가로 LangGraph 개발 산출물이 저장소에 포함되지 않도록 정리됨.
- `web/tsconfig.tsbuildinfo`는 빌드 산출물이므로 커밋 대상에서 제외하는 것이 적절함.
