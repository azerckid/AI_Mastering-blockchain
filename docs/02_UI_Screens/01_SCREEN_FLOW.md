# 01_SCREEN_FLOW: UI 스크린 및 화면 흐름
> Created: 2026-02-14 00:00
> Last Updated: 2026-02-15 16:55
> Status: Confirmed

---

## 1. 문서 목적
사용자 중심의 'Omni-Search' 인터랙션과 다이어그램 연동 검색 결과 화면 흐름을 정의한다. 비트코인 스터디원들이 고도의 가독성 속에서 지식을 효과적으로 습득하도록 설계한다.

## 2. 주요 화면 구성
### 2.1. Omni-Search Dashboard (Main)
- **중앙 검색 바**: 단순 질문(Q&A)과 실행 명령(Command)을 동시에 수용.
  - *예시*: "Taproot가 뭐야?" (Q&A 플로우 시작)
  - *예시*: "6장 관련 퀴즈 3개 생성해줘" (Quiz 플로우 즉시 시작)
- **미니멀 라이트 테마**: 화이트 배경에 정교한 타이포그래피(Inter/Outfit)와 최소한의 포인트 컬러(Bitcoin Orange) 사용.

### 2.2. Search Result View
- **텍스트 + 다이어그램 통합 표시**: 검색된 개념에 대해 관련 텍스트 청크와 다이어그램을 함께 배치.
- **다이어그램 매칭**: Taproot, SegWit 등 시각적 설명이 중요한 경우, 관련 이미지를 중심에 두고 텍스트 설명을 하단에 배치하여 이해도 극대화.
- **챕터 네비게이션**: 검색 결과에서 해당 챕터로 이동하여 전후 맥락 파악 가능.

### 2.3. Intelligent Quiz Interface
- **Command-triggered Quiz**: 검색창 명령에 의해 호출되며, 현재 스터디 중인 챕터를 타겟팅.
- **정답 피드백**: 오답 시 해당 개념이 설명된 판본과 페이지로 즉시 이동할 수 있는 'Deep-link' 제공.

## 3. 화면 흐름도 (User Journey)
1. **진입**: 메인 검색창에서 질문 또는 퀴즈 명령 입력.
2. **분기**:
   - **질문 시**: Analysis (LLM) -> Search Result View (텍스트 + 다이어그램) 표시.
   - **퀴즈 명령 시**: Context Extraction -> Quiz Screen 진입 -> 문제 풀이 -> 결과 보고 및 원문 참조.
3. **심화 학습**: 결과 화면에서 특정 키워드 클릭 시 재검색 또는 챕터 네비게이션으로 심화 학습.

## 4. 디자인 원칙
- **가독성 최우선**: 행간(Line-height)과 자간(Letter-spacing)을 넉넉히 확보.
- **반응형 최적화**: 모바일에서도 좌우 스와이프를 통해 다른 판본의 정보를 쉽게 비교 가능하도록 설계.

## 5. Related Documents
- **Concept_Design**: [01_VISION.md](../01_Concept_Design/01_VISION.md) - 프로젝트 비전 및 디자인 철학
- **Technical_Specs**: [01_ARCHITECTURE.md](../03_Technical_Specs/01_ARCHITECTURE.md) - 이미지 및 메타데이터 구조

