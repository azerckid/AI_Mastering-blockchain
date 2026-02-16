"use server";

/**
 * Phase 2: Vector Search + RAG + NLU Server Actions
 * Omni 경로: LangGraph 오케스트레이션 (docs/03_Technical_Specs/03_LANGGRAPH_ORCHESTRATION.md)
 */
import { searchChunks, getDiagramsForChunks } from "@/lib/vector-search";
import { generateRAGAnswer, type RAGResult } from "@/lib/rag";
import { type GenerateQuizResult } from "@/lib/quiz";
import type { ChapterSummaryResult } from "@/lib/summary";
import { omniGraph, type KnowledgeGraphData } from "@/lib/omni-graph";

const DEFAULT_CHUNK_LIMIT = 8;

export type OmniSearchResult =
  | { type: "answer"; data: RAGResult; knowledgeGraph?: KnowledgeGraphData }
  | { type: "quiz"; data: GenerateQuizResult | null; fallbackMessage?: string }
  | { type: "summary"; data: ChapterSummaryResult | null; fallbackMessage?: string };

/** 질문만 처리 (RAG). 퀴즈 라우팅 없음. */
export async function askQuestion(question: string): Promise<RAGResult> {
  const trimmed = question.trim();
  if (!trimmed) {
    return { answer: "질문을 입력해 주세요.", sources: [] };
  }

  const chunks = await searchChunks(trimmed, { limit: DEFAULT_CHUNK_LIMIT });
  const chunkIds = chunks.map((c) => c.id);
  const diagramRefs = await getDiagramsForChunks(chunkIds);

  return generateRAGAnswer(trimmed, chunks, diagramRefs);
}

/** LangGraph 오케스트레이션: classify → (question: search → answer) | (quiz: quiz) */
export async function runOmniSearch(input: string): Promise<OmniSearchResult> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { type: "answer", data: { answer: "질문을 입력해 주세요.", sources: [] } };
  }

  const final = await omniGraph.invoke({ input: trimmed });

  if (final.error) {
    if (final.intent === "quiz") {
      return { type: "quiz", data: null, fallbackMessage: final.error };
    }
    if (final.intent === "summary") {
      return { type: "summary", data: null, fallbackMessage: final.error };
    }
    return {
      type: "answer",
      data: { answer: `오류: ${final.error}`, sources: [] },
    };
  }

  if (final.quizResult != null) {
    return {
      type: "quiz",
      data: final.quizResult,
      fallbackMessage: final.quizResult.message,
    };
  }

  if (final.summaryResult != null) {
    return {
      type: "summary",
      data: final.summaryResult,
      fallbackMessage: final.summaryResult.message,
    };
  }

  if (final.intent === "quiz") {
    return { type: "quiz", data: null, fallbackMessage: "해당 챕터를 찾을 수 없습니다." };
  }

  if (final.intent === "summary") {
    return { type: "summary", data: null, fallbackMessage: "해당 챕터를 찾을 수 없습니다." };
  }

  if (final.answerResult != null) {
    return {
      type: "answer",
      data: final.answerResult,
      knowledgeGraph: final.knowledgeGraph ?? undefined,
    };
  }

  return {
    type: "answer",
    data: { answer: "결과를 생성하지 못했습니다. 다시 시도해 주세요.", sources: [] },
  };
}
