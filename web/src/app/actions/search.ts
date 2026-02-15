"use server";

/**
 * Phase 2: Vector Search + RAG + NLU Server Actions
 */
import { searchChunks, getDiagramsForChunks } from "@/lib/vector-search";
import { generateRAGAnswer, type RAGResult } from "@/lib/rag";
import { parseUserCommand } from "@/lib/nlu";
import { generateQuizByChapterNumber, type GenerateQuizResult } from "@/lib/quiz";

const DEFAULT_DOCUMENT_ID = 1;
const DEFAULT_CHUNK_LIMIT = 8;

export type OmniSearchResult =
  | { type: "answer"; data: RAGResult }
  | { type: "quiz"; data: GenerateQuizResult | null; fallbackMessage?: string };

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

/** NLU 파싱 후 질문이면 RAG, 퀴즈 명령이면 챕터 퀴즈 생성 시도. */
export async function runOmniSearch(input: string): Promise<OmniSearchResult> {
  const parsed = parseUserCommand(input);

  if (parsed.intent === "quiz") {
    const count = parsed.quizCount ?? 5;
    if (parsed.chapterNumber != null) {
      const result = await generateQuizByChapterNumber(DEFAULT_DOCUMENT_ID, parsed.chapterNumber, count);
      return { type: "quiz", data: result, fallbackMessage: result?.message };
    }
    return {
      type: "quiz",
      data: null,
      fallbackMessage: "챕터 번호를 지정해 주세요. (예: Ch3 퀴즈 5개)",
    };
  }

  const rag = await askQuestion(parsed.query);
  return { type: "answer", data: rag };
}
