# 06_GUARDRAIL_SPECS: 답변 신뢰성 및 안전성 정책
> Created: 2026-02-16 20:50
> Last Updated: 2026-02-16
> Status: Implemented

---

## 1. 목적
사용자 질문이 프로젝트의 범위(비트코인 기술 학습)를 벗어나지 않도록 하고, LLM이 생성한 답변이 실제 검색된 근거 자료와 일치하는지 검증하여 **할루시네이션(Hallucination)**을 최소화한다.

---

## 2. 입력 가드레일 (Input Guardrail)

### 2.1. 토픽 필터링 (Topic Adherence)
- **정책**: 엄격히 차단 (Strict Block).
- **판단 기준**: NLU 노드(`classify`)에서 질문의 의도가 비트코인 기술 프로토콜, 암호학, 구현체와 관련이 없는 경우 차단.
- **거절 메시지**: "이 도구는 비트코인 기술 학습(Mastering Bitcoin 3판 기반)에 특화되어 있습니다. 비트코인 기술 관련 질문을 입력해 주세요."

### 2.2. 차단 대상 예시
- 가격/시세 전망 (예: "비트코인 언제 올라?")
- 타 코인/알트코인 질문 (예: "이더리움 스테이킹이 뭐야?")
- 일상 대화 및 무관한 정보 (예: "오늘 날씨 어때?")

---

## 3. 출력 가드레일 (Output Guardrail - 최우선 순위)

### 3.1. 답변 검증 (Self-Correction / Verification)
- **노드 위치**: `answer` 노드와 `END` 사이.
- **검증 대상**: 생성된 `answerResult`가 `chunks`에 명시된 사실에만 근거하는가?
- **체크리스트**:
  1. **Grounding**: 답변의 모든 핵심 주장이 검색된 청크에 존재하는가?
  2. **Consistency**: 청크의 내용과 모순되는 주장이 있는가?
  3. **No Hallucination**: 답변에 소스에 없는 외부 지식이 섞였는가?

### 3.2. 검증 실패 시 처리 (Failure Policy)
- **정책**: 솔직한 거절 (Straightforward Refusal).
- **처리 방식**: 검증 결과가 '부적합'으로 판명될 경우, 재시도하지 않고 사용자에게 근거 부족을 알림.
- **결과 메시지**: "죄송합니다. 제공된 근거 자료(Mastering Bitcoin) 내에서 해당 질문에 대한 정확한 정보를 찾을 수 없어 답변이 불가능합니다."

---

## 4. LangGraph 워크플로우 확장 (구현 완료)
구현: `web/src/lib/omni-graph.ts`. question 경로는 classify → search → answer → validate_output → END. 검증 실패 시 `validate_output` 노드에서 `error` 설정 후 END로 이동하며, 호출부에서 거절 메시지를 답변으로 반환.

```mermaid
graph TD
    START((START)) --> classify[classify]
    classify -- "question" --> search[search]
    search --> answer[answer]
    answer --> validate_output[validate_output]
    validate_output --> END((END))
```

---

## 5. Related Documents
- [03_LANGGRAPH_ORCHESTRATION.md](./03_LANGGRAPH_ORCHESTRATION.md) - 오케스트레이션 설계
- [05_HYBRID_RAG_TECH_SPEC.md](./05_HYBRID_RAG_TECH_SPEC.md) - 하이브리드 검색 명세
