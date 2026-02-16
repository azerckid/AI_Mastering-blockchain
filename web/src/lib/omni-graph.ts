/**
 * LangGraph Omni-Search: classify → (question: search → answer) | (quiz: quiz) | (summary: summary)
 * 설계: docs/03_Technical_Specs/03_LANGGRAPH_ORCHESTRATION.md
 */
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { parseUserCommand, type CommandIntent } from "@/lib/nlu";
import { searchChunks, getDiagramsForChunks, type SearchChunkResult, type DiagramRef } from "@/lib/vector-search";
import { generateRAGAnswer, verifyAnswerConsistency, type RAGResult } from "@/lib/rag";
import { generateQuizByChapterNumber, type GenerateQuizResult } from "@/lib/quiz";
import { generateChapterSummary, type ChapterSummaryResult } from "@/lib/summary";
import { searchGraph, type GraphSearchResult, type GraphEntity, type GraphRelation } from "@/lib/graph-search";
import { fuseResults } from "@/lib/hybrid-fusion";

const DEFAULT_DOCUMENT_ID = 1;
const DEFAULT_CHUNK_LIMIT = 8;

export const OmniEntrySchema = z.object({
  input: z.string(),
});

export interface KnowledgeGraphData {
  entities: GraphEntity[];
  relations: GraphRelation[];
}

const OmniStateAnnotation = Annotation.Root({
  input: Annotation<string>(),
  intent: Annotation<CommandIntent>(),
  chapterNumber: Annotation<number | null>(),
  quizCount: Annotation<number>(),
  chunks: Annotation<SearchChunkResult[] | null>(),
  diagramRefs: Annotation<DiagramRef[] | null>(),
  graphContext: Annotation<string | null>(),
  knowledgeGraph: Annotation<KnowledgeGraphData | null>(),
  answerResult: Annotation<RAGResult | null>(),
  quizResult: Annotation<GenerateQuizResult | null>(),
  summaryResult: Annotation<ChapterSummaryResult | null>(),
  error: Annotation<string | null>(),
});

export type OmniState = typeof OmniStateAnnotation.State;

async function classifyNode(state: OmniState): Promise<Partial<OmniState>> {
  try {
    const parsed = await parseUserCommand(state.input);

    // Input Guardrail: Out of scope 처리
    if (parsed.intent === "out_of_scope") {
      return {
        intent: "out_of_scope",
        error: "이 도구는 비트코인 기술 학습(Mastering Bitcoin 3판 기반)에 특화되어 있습니다. 비트코인 기술 관련 질문을 입력해 주세요.",
      };
    }

    return {
      intent: parsed.intent,
      chapterNumber: parsed.chapterNumber ?? null,
      quizCount: parsed.quizCount ?? 5,
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "의도 분류 실패",
    };
  }
}

async function searchNode(state: OmniState): Promise<Partial<OmniState>> {
  if (state.error) return {};
  try {
    const [vectorChunks, graphResult] = await Promise.all([
      searchChunks(state.input, {
        documentId: DEFAULT_DOCUMENT_ID,
        limit: DEFAULT_CHUNK_LIMIT + 4,
      }),
      searchGraph(state.input),
    ]);

    const fusedChunks = fuseResults(vectorChunks, graphResult.chunkIds, DEFAULT_CHUNK_LIMIT);
    const chunkIds = fusedChunks.map((c) => c.id);
    const diagramRefs = await getDiagramsForChunks(chunkIds);

    let graphContext: string | null = null;
    let knowledgeGraph: KnowledgeGraphData | null = null;

    if (graphResult.relations.length > 0) {
      graphContext = formatGraphContext(graphResult);
      knowledgeGraph = {
        entities: graphResult.matchedEntities,
        relations: graphResult.relations,
      };
    }

    return { chunks: fusedChunks, diagramRefs, graphContext, knowledgeGraph };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "검색 실패",
    };
  }
}

function formatGraphContext(result: GraphSearchResult): string {
  const lines: string[] = [];
  if (result.matchedEntities.length > 0) {
    lines.push("Related concepts:");
    for (const e of result.matchedEntities) {
      lines.push(`- ${e.name} (${e.type}): ${e.description ?? "no description"}`);
    }
  }
  if (result.relations.length > 0) {
    lines.push("\nKnowledge relationships:");
    for (const r of result.relations) {
      const label = r.relationType.replace(/_/g, " ");
      lines.push(`- ${r.sourceName} → [${label}] → ${r.targetName}`);
    }
  }
  return lines.join("\n");
}

async function answerNode(state: OmniState): Promise<Partial<OmniState>> {
  if (state.error || !state.chunks) return {};
  try {
    const result = await generateRAGAnswer(
      state.input,
      state.chunks,
      state.diagramRefs ?? [],
      state.graphContext ?? undefined
    );
    return { answerResult: result };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "답변 생성 실패",
    };
  }
}

/**
 * Output Guardrail: 생성된 답변의 일관성을 검증합니다.
 */
async function validateOutputNode(state: OmniState): Promise<Partial<OmniState>> {
  if (state.error || !state.answerResult || !state.chunks) return {};

  try {
    const verification = await verifyAnswerConsistency(
      state.input,
      state.answerResult.answer,
      state.chunks
    );

    if (!verification.isValid) {
      return {
        error: "죄송합니다. 제공된 근거 자료(Mastering Bitcoin) 내에서 해당 질문에 대한 정확한 정보를 찾을 수 없어 답변이 불가능합니다.",
        // answerResult를 유지할 수도 있지만 거절 메시지가 우선되도록 error를 설정
      };
    }
    return {};
  } catch (e) {
    console.error("Validation node error:", e);
    return {
      error: "죄송합니다. 답변 검증 과정에서 오류가 발생하여 신뢰성을 보장할 수 없습니다. 다시 시도해 주세요.",
    };
  }
}

async function quizNode(state: OmniState): Promise<Partial<OmniState>> {
  if (state.error) return {};
  try {
    if (state.chapterNumber == null) {
      return {
        quizResult: null,
        error: "챕터 번호를 지정해 주세요. (예: Ch3 퀴즈 5개)",
      };
    }
    const result = await generateQuizByChapterNumber(
      DEFAULT_DOCUMENT_ID,
      state.chapterNumber,
      state.quizCount ?? 5
    );
    return { quizResult: result };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "퀴즈 생성 실패",
    };
  }
}

async function summaryNode(state: OmniState): Promise<Partial<OmniState>> {
  if (state.error) return {};
  try {
    if (state.chapterNumber == null) {
      return {
        summaryResult: null,
        error: "챕터 번호를 지정해 주세요. (예: 5장 요약, Ch3 요약해줘)",
      };
    }
    const result = await generateChapterSummary(DEFAULT_DOCUMENT_ID, state.chapterNumber);
    return { summaryResult: result };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "요약 생성 실패",
    };
  }
}

function routeAfterClassify(state: OmniState): "search" | "quiz" | "summary" | "__end__" {
  if (state.error || state.intent === "out_of_scope") return "__end__";
  if (state.intent === "quiz") return "quiz";
  if (state.intent === "summary") return "summary";
  return "search";
}

const workflow = new StateGraph(OmniStateAnnotation)
  .addNode("classify", classifyNode)
  .addNode("search", searchNode)
  .addNode("answer", answerNode)
  .addNode("validate_output", validateOutputNode)
  .addNode("quiz", quizNode)
  .addNode("summary", summaryNode)
  .addEdge(START, "classify")
  .addConditionalEdges("classify", routeAfterClassify, {
    search: "search",
    quiz: "quiz",
    summary: "summary",
    __end__: END,
  })
  .addEdge("search", "answer")
  .addEdge("answer", "validate_output")
  .addEdge("validate_output", END)
  .addEdge("quiz", END)
  .addEdge("summary", END);

export const omniGraph = workflow.compile();
