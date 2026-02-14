# 01_QA_CHECKLIST: QA 및 검증 체크리스트

- **Created**: 2026-02-14 00:00
- **Last Updated**: 2026-02-14 00:00
- **Status**: Draft (목차/초안)

---

## 1. 문서 목적
구현 기능의 검증을 위한 체크리스트. 단순 테스트를 넘어 Phase-Exit 시 시스템 검증 및 DoD(Definition of Done) 확인에 사용한다.

## 2. Phase별 DoD 체크 (추후 상세화)
- **Phase 1**: DB 스키마 적용, PDF 파싱 결과 저장, Chunk 검증
- **Phase 2**: 임베딩/벡터 검색 동작, RAG 답변 품질, 출처 표기 정확성
- **Phase 3**: 모든 페이지 진입 가능(No 404/White Screen), Empty State UI, 에러 시 피드백, 콘솔 에러 부재
- **Phase 4**: E2E 사용자 시나리오, 비트코인 기술 정확성 검증, 성능 튜닝 결과

## 3. 공통 검증 항목 (추후 작성)
- 모든 신규 페이지 및 주요 기능 진입 가능
- 데이터 없음/있음 상태에서 UI 깨짐 없음
- 에러 발생 시 Toast/Alert 등 적절한 피드백
- 콘솔 심각 에러(Red Errors) 부재

## 4. 테스트 시나리오 문서
- 상세 시나리오는 `02_TEST_SCENARIOS.md` (추후 생성) 에서 다룸
