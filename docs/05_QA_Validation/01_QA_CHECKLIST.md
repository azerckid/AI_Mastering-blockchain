# 01_QA_CHECKLIST: QA 및 검증 체크리스트
> Created: 2026-02-14 00:00
> Created: 2026-02-14 00:00
> Last Updated: 2026-02-16 03:45
> Status: Confirmed

---

## 1. 문서 목적
구현 기능의 검증을 위한 체크리스트. 단순 테스트를 넘어 Phase-Exit 시 시스템 검증 및 DoD(Definition of Done) 확인에 사용한다.

## 2. Global Rubric Scorecard (Phase-Exit)
| Criterion | Status (Pass/Fail) | Specific Evidence / Metrics |
| :--- | :---: | :--- |
| **Functionality** | | MVP 기능 작동 및 콘솔 에러 부재 |
| **Potential Impact** | | 비트코인 기술 변천사 학습 기여도 |
| **Novelty** | | 다이어그램 연동 및 퀴즈 생성 경험 |
| **UX** | | 400ms 이내 응답 및 라이트 모드 가독성 |
| **Open-source** | | 모듈화된 LangGraph 구조 및 스킬 시스템 |
| **Business Plan** | | 스터디 그룹 유지를 위한 지속 가능한 학습 도구 |

## 3. Phase별 DoD 체크
- **Phase 1**: DB 스키마 적용, PDF 파싱 결과 저장, Chunk 검증
- **Phase 2**: 임베딩/벡터 검색 동작, RAG 답변 품질, 출처 표기 정확성
- **Phase 3**: 모든 페이지 진입 가능(No 404/White Screen), Empty State UI, 에러 시 피드백, 콘솔 에러 부재
- **Phase 4**: E2E 사용자 시나리오, 비트코인 기술 정확성 검증, 성능 튜닝 결과
- **Phase 5**: 스트리밍 응답 정상 동작, Tailwind prose 스타일 일관성
- **Phase 6**: 엔티티/관계 추출 정확성, Graph DB 데이터 정합성, 하이브리드 검색 품질(단순 Vector 대비 향상), 관계도 시각화 렌더링

## 4. 공통 검증 항목
- 모든 신규 페이지 및 주요 기능 진입 가능
- 데이터 없음/있음 상태에서 UI 깨짐 없음
- 에러 발생 시 Toast/Alert 등 적절한 피드백
- 콘솔 심각 에러(Red Errors) 부재

## 5. 테스트 시나리오 문서
- 상세 시나리오는 `02_TEST_SCENARIOS.md` (추후 생성) 에서 다룸

## 6. Related Documents
- **Concept_Design**: [01_VISION.md](../01_Concept_Design/01_VISION.md) - 비전 및 타겟 유저
- **Technical_Specs**: [01_ARCHITECTURE.md](../03_Technical_Specs/01_ARCHITECTURE.md) - 기술 명세 및 인프라
- **Logic_Progress**: [01_BACKLOG.md](../04_Logic_Progress/01_BACKLOG.md) - 단계별 마일스톤
