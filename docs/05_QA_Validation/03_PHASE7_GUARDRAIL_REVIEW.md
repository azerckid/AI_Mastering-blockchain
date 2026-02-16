# 03_PHASE7_GUARDRAIL_REVIEW: Guardrails 구현 점검
> Created: 2026-02-16
> Last Updated: 2026-02-16
> Status: 검토 완료

---

## 1. 검토 기준
- 명세: [06_GUARDRAIL_SPECS.md](../03_Technical_Specs/06_GUARDRAIL_SPECS.md)
- 오케스트레이션: [03_LANGGRAPH_ORCHESTRATION.md](../03_Technical_Specs/03_LANGGRAPH_ORCHESTRATION.md)
- BACKLOG Phase 7: 7.1 Input Filter, 7.2 Output Validator, 7.3 Refusal UX

---

## 2. 항목별 확인 결과

| 항목 | 명세 요구 | 구현 위치 | 결과 |
|------|-----------|-----------|------|
| **7.1 Input Filter** | NLU에서 비트코인 기술 범위 외 질문 차단, 거절 메시지 고정 | `omni-graph.ts` classifyNode, `nlu.ts` parseUserCommand | 통과. `intent === "out_of_scope"` 시 `error`에 명세와 동일한 문구 설정 후 `routeAfterClassify` → `__end__` → END. NLU 프롬프트에 out_of_scope 예시(가격, 알트코인, 일상) 반영. |
| **7.2 Output Validator** | answer 후 validate_output 노드, chunks 근거 검증, 실패 시 거절 메시지 | `omni-graph.ts` validateOutputNode, `rag.ts` verifyAnswerConsistency | 통과. answer → validate_output → END. 검증 실패 시 명세 문구로 `error` 설정. 검증 LLM 실패 시 보수적 차단(거절 메시지). |
| **7.3 Refusal UX** | 답변 불가/범위 초과 시 사용자 피드백 | `search.ts` runOmniSearch, `ResultDisplay.tsx` | 통과. `final.error` 존재 시 `type: "answer"`, `data: { answer: final.error, sources: [] }` 반환. 클라이언트는 동일 답변 영역에 메시지 표시, sources 없음으로 출처 블록 비표시. |

---

## 3. 메시지 정합성

| 구분 | 명세 문구 | 구현 문구 | 일치 |
|------|-----------|-----------|:----:|
| Input 거절 | 이 도구는 비트코인 기술 학습(Mastering Bitcoin 3판 기반)에 특화되어 있습니다. 비트코인 기술 관련 질문을 입력해 주세요. | 동일 | 예 |
| Output 거절 | 죄송합니다. 제공된 근거 자료(Mastering Bitcoin) 내에서 해당 질문에 대한 정확한 정보를 찾을 수 없어 답변이 불가능합니다. | 동일 | 예 |
| 검증 예외 | (명세 미기재) | 죄송합니다. 답변 검증 과정에서 오류가 발생하여 신뢰성을 보장할 수 없습니다. 다시 시도해 주세요. | N/A |

---

## 4. 흐름 검증

- **question 경로**: START → classify → (out_of_scope → END) | (search → answer → validate_output → END). Input 가드레일 시 search/answer 미진입. Output 가드레일 실패 시 END 시점에 `error` 설정, runOmniSearch에서 `answer`로 반환.
- **에러 전달**: `omniGraph.invoke` 반환 State의 `error`가 있으면 `runOmniSearch`가 `type: "answer"`, `data: { answer: final.error, sources: [] }`로 매핑. 퀴즈/요약 경로 오류는 `fallbackMessage`로 전달.

---

## 5. 권장 사항 (선택)

- **verifyAnswerConsistency JSON 파싱**: LLM이 마크다운 코드블록(```json ... ```)으로 감싸 응답할 경우 `JSON.parse`가 실패할 수 있음. 응답 텍스트에서 코드블록 제거 후 파싱하거나, 실패 시 한 번 정규식으로 JSON 추출 시도하면 안정성 향상.
- **06_GUARDRAIL_SPECS.md §4**: "LangGraph 워크플로우 확장 (예정)"을 "구현 완료"로 갱신하고, answer → validate_output → END 구조가 반영되었음을 명시하면 문서와 구현 일치.

---

## 6. 결론
Phase 7 Guardrails(7.1 Input Filter, 7.2 Output Validator, 7.3 Refusal UX)는 명세 및 BACKLOG 기준으로 구현되어 있으며, 메시지·흐름·클라이언트 노출이 일치함. 위 권장 사항은 선택 적용 가능.
