# 03_LANGGRAPH_ORCHESTRATION: 검색·판단·답변/퀴즈 멀티스텝 설계
> Created: 2026-02-15 23:00
> Last Updated: 2026-02-16 (Guardrail: Input Filter + Output Validator 추가)
> Status: Implemented

---

## 0. 언어 정책
- **답변(RAG)**, **퀴즈**, **챕터 요약** 관련 사용자 대면 텍스트는 **한국어를 기본**으로 한다. RAG 시스템 프롬프트, 퀴즈·요약 생성 및 안내 메시지는 한국어로 출력한다.

---

## 1. 목적 및 범위

- **목적**: 사용자 입력 한 번에 대해 **검색 → 의도 판단 → 답변 생성 / 퀴즈 생성 / 챕터 요약**을 하나의 그래프로 오케스트레이션하여, 단계별 상태를 명시하고 재사용·테스트·확장을 용이하게 한다.
- **범위**: Omni-Search 진입점(`runOmniSearch`)을 LangGraph 기반 플로우로 대체하는 설계. 기존 `vector-search`, `rag`, `nlu`, `quiz` 모듈과 신규 `summary` 모듈은 노드 내부에서 호출하는 서비스로 유지한다.
- **비범위**: 스트리밍 UI·체크포인트·인터럽트 등 고급 LangGraph 기능은 추후 Phase에서 다룬다.

---

## 2. 현재 흐름과 한계

- **현재 구현** (`web/src/app/actions/search.ts`):
  1. `parseUserCommand(input)` → NLU로 intent(`question` | `quiz` | `summary`) 및 `chapterNumber`, `quizCount` 추출
  2. `intent === "quiz"` 이면 `generateQuizByChapterNumber` 호출 후 반환
  3. `intent === "summary"` 이면 `generateChapterSummary` 호출 (해당 챕터 청크 넉넉히 로드 후 요약) 후 반환
  4. 그 외에는 `askQuestion` → `searchChunks` → `getDiagramsForChunks` → `generateRAGAnswer` 순서로 실행 후 반환

- **한계**:
  - 분기와 단계가 Server Action 한 함수 안에만 있어, 단계별 재사용·단위 테스트·로깅이 불명확하다.
  - “검색 후에도 퀴즈 의도면 검색 결과를 퀴즈 출제 컨텍스트로 쓴다” 같은 확장을 넣으려면 조건이 복잡해진다.
  - 오케스트레이션 스택에 LangGraph가 명시되어 있으나 미사용 상태라, 설계와 구현이 불일치한다.

---

## 3. LangGraph 오케스트레이션 설계

### 3.1. 그래프 상태 (State)

단일 State 타입으로 전체 플로우의 입출력을 담는다. 노드들은 이 State를 읽고 필요한 필드만 갱신한다.

| 필드 | 타입 | 설명 |
|------|------|------|
| `input` | string | 사용자 원문 입력 |
| `intent` | `"question" \| "quiz" \| "summary" \| "out_of_scope"` | NLU 판단 결과 |
| `chapterNumber` | number \| null | 퀴즈/요약 시 챕터 번호 (있을 때) |
| `quizCount` | number | 퀴즈 문항 수 (기본 5) |
| `chunks` | SearchChunkResult[] \| null | 하이브리드 검색 결과 (Vector + Graph → RRF Fusion) |
| `diagramRefs` | DiagramRef[] \| null | 청크별 다이어그램 (질문 경로에서만 채움) |
| `graphContext` | string \| null | 그래프 관계를 자연어로 포맷팅한 컨텍스트 |
| `knowledgeGraph` | KnowledgeGraphData \| null | 시각화용 엔티티·관계 데이터 |
| `answerResult` | RAGResult \| null | RAG 답변·출처 (질문 경로 종료 시) |
| `quizResult` | GenerateQuizResult \| null | 퀴즈 생성 결과 (퀴즈 경로 종료 시) |
| `summaryResult` | ChapterSummaryResult \| null | 챕터 요약 결과 (요약 경로 종료 시) |
| `error` | string \| null | 단계 실패 시 메시지 |

- **진입**: `input`만 설정된 State로 그래프 시작.
- **종료**: `answerResult`, `quizResult`, 또는 `summaryResult`가 설정된 State를 반환 (실패 시 `error` 설정).

### 3.2. 노드 정의

| 노드명 | 역할 | 입출력 |
|--------|------|--------|
| **classify** | 의도 분류 | `input` → `intent`, `chapterNumber`, `quizCount` 설정. 기존 `parseUserCommand` 호출. |
| **search** | 하이브리드 검색 (Vector + Graph + RRF) | `input`으로 `searchChunks` + `searchGraph` 병렬 호출 → `fuseResults`로 RRF 병합 → `chunks`, `diagramRefs`, `graphContext`, `knowledgeGraph` 설정. |
| **answer** | RAG 답변 생성 | `input`, `chunks`, `diagramRefs`, `graphContext`로 `generateRAGAnswer` 호출 → `answerResult` 설정. |
| **quiz** | 퀴즈 생성 | `chapterNumber`, `quizCount`로 `generateQuizByChapterNumber` 호출 → `quizResult` 설정. |
| **summary** | 챕터 요약 생성 | `chapterNumber`로 해당 챕터 청크를 넉넉히 로드 후 `generateChapterSummary` 호출 → `summaryResult` 설정. |
| **validate_output** | 출력 가드레일 (Output Guardrail) | `answerResult`가 `chunks`에 근거하는지 LLM 기반 fact-check. 실패 시 `error`에 거절 메시지 설정. |

- **classify** 이후에는 조건 엣지로 **question**, **quiz**, **summary**, **out_of_scope** 경로를 나눈다.
- **question** 경로: classify → search → answer → validate_output → END.
- **quiz** 경로: classify → quiz → END.
- **summary** 경로: classify → summary → END. (해당 챕터 청크를 퀴즈와 유사하게 상한 50개·약 42k자까지 로드한 뒤 "이 챕터 전체를 요약해줘" 프롬프트로 LLM 호출.)
- **out_of_scope** 경로: classify → END. (거절 메시지를 `error`에 설정하고 즉시 종료.)

### 3.3. 엣지 및 조건 분기

- **START → classify**: 항상.
- **classify → search**: `intent === "question"` 일 때.
- **classify → quiz**: `intent === "quiz"` 일 때.
- **classify → summary**: `intent === "summary"` 일 때.
- **classify → END**: `intent === "out_of_scope"` 또는 `error` 발생 시. (입력 가드레일 거절.)
- **search → answer**: 항상 (search 성공 시).
- **answer → validate_output**: 항상.
- **validate_output → END**: 검증 통과 또는 실패 모두 END로 이동 (실패 시 `error` 설정).
- **quiz → END**, **summary → END**: 각 경로 종료.

에러 시: 노드 내부에서 catch 후 State에 `error` 설정하고 END로 보내, 호출부에서 `error` 존재 여부로 실패 응답을 내도록 한다.

### 3.4. 그래프 구조 요약

```
START
  → classify
       ├─ [intent === "question"]     → search → answer → validate_output → END
       ├─ [intent === "quiz"]         → quiz   → END
       ├─ [intent === "summary"]      → summary → END
       └─ [intent === "out_of_scope"] → END  (입력 가드레일 거절)
```

---

## 4. 기존 모듈과의 연동

- **classify**: `@/lib/nlu`의 `parseUserCommand(state.input)` 결과를 State에 매핑.
- **search**: `@/lib/vector-search`의 `searchChunks(state.input)`, `getDiagramsForChunks(chunkIds)` 호출.
- **answer**: `@/lib/rag`의 `generateRAGAnswer(state.input, state.chunks, state.diagramRefs)` 호출.
- **quiz**: `@/lib/quiz`의 `generateQuizByChapterNumber(documentId, state.chapterNumber, state.quizCount)` 호출.
- **summary**: `@/lib/summary`의 `generateChapterSummary(documentId, state.chapterNumber)` 호출. 해당 챕터 청크를 최대 50개·약 42k자까지 로드한 뒤 “챕터 전체를 요약해줘” 프롬프트로 LLM 호출.

각 모듈의 시그니처와 반환 타입은 유지한다. LangGraph는 “노드 함수” 안에서 위 함수들을 호출하는 래퍼 역할만 한다.

---

## 5. 구현 시 유의사항

- **State 타입**: Zod 스키마로 정의하여 런타임 검증 및 TypeScript 타입 생성에 사용한다 (프로젝트 표준).
- **진입점**: Server Action `runOmniSearch`는 그래프를 한 번 `invoke`하고, 반환된 State의 `answerResult` / `quizResult` / `summaryResult` / `error`에 따라 기존 `OmniSearchResult` 형식(`type: "answer" | "quiz" | "summary"`)으로 변환해 반환한다.
- **호환성**: 기존 `askQuestion(question)` 등 단일 기능 API는 그대로 두고, “Omni 경로”만 LangGraph로 교체하여 기존 클라이언트 동작을 유지한다.
- **테스트**: 노드 단위(각 노드 함수에 State stub 넣어 호출)와 그래프 통합(진입 State → 최종 State) 테스트를 문서화한다 (05_QA_Validation 보강).

---

## 6. 구현 및 관련 문서

## 9. Related Documents
- **Concept_Design**: [01_VISION.md](../01_Concept_Design/01_VISION.md) - 서비스 핵심 가치 및 범위
- **Technical_Specs**: [01_ARCHITECTURE.md](./01_ARCHITECTURE.md) - 인프라 및 기술 스택 명세
- **Logic_Progress**: [01_BACKLOG.md](../04_Logic_Progress/01_BACKLOG.md) - 구현 우선순위 및 일정

---

## 7. LangSmith에서 확인하기

LangGraph 및 LangChain 호출( NLU, RAG, 임베딩 등)이 LangSmith 대시보드에 기록되려면 아래 환경 변수가 필요하다.

1. **`web/.env`에 설정**
   - `LANGCHAIN_TRACING_V2=true` — 트레이싱 활성화 (LangChain/LangGraph 공식 변수)
   - `LANGCHAIN_API_KEY=<your-langsmith-api-key>` — [smith.langchain.com](https://smith.langchain.com)에서 발급한 API 키
   - (선택) `LANGCHAIN_PROJECT=Mastering-Bitcoin-RAG` — LangSmith에서 프로젝트별로 런 모음 보기

2. **프로젝트 이름이 트레이스 목적지**
   - `LANGCHAIN_PROJECT=Mastering-Bitcoin-RAG`처럼 값을 넣으면, 이 앱에서 나간 트레이스는 모두 LangSmith 안에서 **그 이름의 프로젝트**로 전송된다.
   - 해당 이름의 프로젝트가 없으면 LangSmith가 첫 트레이스 수신 시 자동으로 만든다.
   - `LANGCHAIN_PROJECT`를 비우면 보통 **default**라는 이름의 기본 프로젝트로 들어간다.

3. **앱 실행 후 트레이스 생성**
   - `npm run dev`로 앱을 띄운 뒤, 검색창에 질문을 입력하거나 퀴즈 명령을 실행한다.
   - `runOmniSearch` → `omniGraph.invoke`가 호출되면 그래프 전체와 내부 노드(classify, search, answer, quiz, summary) 및 하위 LLM 호출이 한 런으로 기록된다.

4. **LangSmith 대시보드에서 그래프(오케스트레이션) 상태 보기**
   - [smith.langchain.com](https://smith.langchain.com) 로그인.
   - 왼쪽 사이드바에서 **Projects** 클릭 → 사용 중인 프로젝트 이름(예: `default`, `Mastering-Bitcoin-RAG`) 클릭.
   - 해당 프로젝트 안에서 **Runs** 메뉴(또는 **Traces**)로 이동.
   - 목록에서 최근 런 한 개를 **클릭**해 상세 화면을 연다.
   - 상세 화면에서 **트리/그래프 뷰**가 보이며, 루트에 LangGraph 실행이 있고 그 아래에 노드(classify, search, answer, quiz, summary)별 단계가 나열된다. 각 단계를 펼치면 해당 노드의 입력·출력(state)과 하위 LLM 호출을 확인할 수 있다.

참고: 프로젝트에 기존 `LANGSMITH_TRACING`, `LANGSMITH_API_KEY`만 있어도 동작할 수 있으나, LangChain JS 쪽에서는 `LANGCHAIN_TRACING_V2`와 `LANGCHAIN_API_KEY`를 권장한다. 둘 다 설정해 두면 무방하다.

---

## 8. LangSmith Studio에서 노드/엣지 그래프 시각화 (Agent Server)

Tracing에서는 런별 Waterfall 트리만 보인다. **노드와 화살표가 있는 플로우차트**(_start_ → classify → quiz/search/summary → _end_ 형태)를 보려면 LangSmith **Studio**가 **Agent Server**에 연결되어 있어야 한다. Next.js 앱(예: localhost:3000)은 Agent Server가 아니므로, 그래프만 서빙하는 개발 서버를 별도로 띄운 뒤 Studio에서 그쪽으로 연결한다.

1. **Agent Server 띄우기**
   - 터미널에서 **`web` 디렉터리**로 이동한 뒤 아래 명령 실행.
   - `npm run langgraph:dev`
   - 정상 기동 시 **http://localhost:2024** 에서 LangGraph API 서버가 떠 있다고 안내된다. (포트가 다르면 터미널 메시지 확인.)

2. **Studio에서 연결**
   - [LangSmith](https://smith.langchain.com) 로그인 후 왼쪽에서 **Studio** 메뉴로 이동.
   - **Configure Studio connection** (또는 연결 설정)에서 **Base URL**에 `http://localhost:2024` 입력.
   - **Connect** 클릭. 연결이 성공하면 현재 프로젝트의 그래프가 **노드/엣지 다이어그램**으로 표시된다.

3. **설정 파일**
   - `web/langgraph.json`: 그래프 진입점을 `./src/lib/omni-graph.ts:omniGraph` 로 지정. CLI는 이 설정을 읽고 2024 포트로 서버를 띄운다.
   - `web/.env` 의 `OPENAI_API_KEY`, `LANGCHAIN_*` 등은 그대로 사용된다. DB 등 다른 환경 변수도 동일하게 필요하면 `.env`에 두면 된다.

4. **주의**
   - Agent Server는 **Next 앱과 별도 프로세스**다. 실제 검색/퀴즈/요약은 계속 Next 서버(`npm run dev`)에서 `runOmniSearch`로 수행하고, Studio용 시각화만 `langgraph:dev`로 본다.
   - 그래프 파일이 `@/` path alias를 쓰므로, CLI가 해당 alias를 해석하지 못하면 로드 시 에러가 날 수 있다. 그 경우 공식 [LangGraph JS 설정](https://langchain-ai.github.io/langgraphjs/) 또는 `langgraph-cli` 문서에서 TypeScript/경로 설정 방법을 참고한다.
   - **`ERR_MODULE_NOT_FOUND: Cannot find package '@langchain/core'`** 가 나오면: CLI가 프로젝트 `node_modules`를 쓰지 못하는 경우다. `@langchain/langgraph-cli`를 `devDependencies`에 두고 `npm run langgraph:dev`로 실행했는데도 동일하면, [LangGraph Platform 문서](https://docs.langchain.com/langgraph-platform/setup-javascript) 또는 이슈 트래커에서 최신 방법을 확인한다.
