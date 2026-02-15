/**
 * LangGraph Omni-Search: classify → (question: search → answer) | (quiz: quiz) | (summary: summary)
 * 설계: docs/03_Technical_Specs/03_LANGGRAPH_ORCHESTRATION.md
 */
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { z } from "zod";
import { parseUserCommand } from "@/lib/nlu";
import { searchChunks, getDiagramsForChunks, type SearchChunkResult, type DiagramRef } from "@/lib/vector-search";
import { generateRAGAnswer, type RAGResult } from "@/lib/rag";
import { generateQuizByChapterNumber, type GenerateQuizResult } from "@/lib/quiz";
import { generateChapterSummary, type ChapterSummaryResult } from "@/lib/summary";

const DEFAULT_DOCUMENT_ID = 1;
const DEFAULT_CHUNK_LIMIT = 8;

export const OmniEntrySchema = z.object({
  input: z.string(),
});

const OmniStateAnnotation = Annotation.Root({
  input: Annotation<string>(),
  intent: Annotation<"question" | "quiz" | "summary">(),
  chapterNumber: Annotation<number | null>(),
  quizCount: Annotation<number>(),
  chunks: Annotation<SearchChunkResult[] | null>(),
  diagramRefs: Annotation<DiagramRef[] | null>(),
  answerResult: Annotation<RAGResult | null>(),
  quizResult: Annotation<GenerateQuizResult | null>(),
  summaryResult: Annotation<ChapterSummaryResult | null>(),
  error: Annotation<string | null>(),
});

export type OmniState = typeof OmniStateAnnotation.State;

async function classifyNode(state: OmniState): Promise<Partial<OmniState>> {
  try {
    const parsed = await parseUserCommand(state.input);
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
    const chunks = await searchChunks(state.input, {
      documentId: DEFAULT_DOCUMENT_ID,
      limit: DEFAULT_CHUNK_LIMIT,
    });
    const chunkIds = chunks.map((c) => c.id);
    const diagramRefs = await getDiagramsForChunks(chunkIds);
    return { chunks, diagramRefs };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "검색 실패",
    };
  }
}

async function answerNode(state: OmniState): Promise<Partial<OmniState>> {
  if (state.error || !state.chunks) return {};
  try {
    const result = await generateRAGAnswer(
      state.input,
      state.chunks,
      state.diagramRefs ?? []
    );
    return { answerResult: result };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "답변 생성 실패",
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
  if (state.error) return "__end__";
  if (state.intent === "quiz") return "quiz";
  if (state.intent === "summary") return "summary";
  return "search";
}

const workflow = new StateGraph(OmniStateAnnotation)
  .addNode("classify", classifyNode)
  .addNode("search", searchNode)
  .addNode("answer", answerNode)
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
  .addEdge("answer", END)
  .addEdge("quiz", END)
  .addEdge("summary", END);

export const omniGraph = workflow.compile();
