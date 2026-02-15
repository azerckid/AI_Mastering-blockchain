/**
 * Chapter Summary Logic
 * 챕터 번호로 해당 챕터 청크를 넉넉히 로드한 뒤, LLM으로 "챕터 전체 요약" 생성.
 */
import { ChatOpenAI } from "@langchain/openai";
import { db } from "@/db";
import { chapters, chunks } from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";

const DEFAULT_DOCUMENT_ID = 1;
const SUMMARY_MODEL = "gpt-4o-mini";
const MAX_CHAPTER_CHUNKS = 50;
const MAX_CONTEXT_CHARS = 42000;

export interface ChapterSummaryResult {
  chapterId: number;
  chapterNumber: number;
  chapterTitle: string;
  summary: string;
  message?: string;
}

async function getChapterChunksForSummary(chapterId: number): Promise<string> {
  const rows = await db
    .select({ content: chunks.content, pageNumber: chunks.pageNumber })
    .from(chunks)
    .where(eq(chunks.chapterId, chapterId))
    .orderBy(asc(chunks.pageNumber), asc(chunks.chunkIndex))
    .limit(MAX_CHAPTER_CHUNKS);

  const full = rows.map((r) => `[p.${r.pageNumber}]\n${r.content}`).join("\n\n---\n\n");
  return full.length > MAX_CONTEXT_CHARS ? full.slice(0, MAX_CONTEXT_CHARS) + "\n\n[...]" : full;
}

/**
 * documentId + chapterNumber로 챕터를 찾고, 해당 챕터 청크 전체를 컨텍스트로
 * "이 챕터 전체를 요약해줘" 프롬프트로 LLM 요약을 생성합니다.
 */
export async function generateChapterSummary(
  documentId: number,
  chapterNumber: number
): Promise<ChapterSummaryResult | null> {
  const chapterRows = await db
    .select({ id: chapters.id, chapterNumber: chapters.chapterNumber, title: chapters.title })
    .from(chapters)
    .where(and(eq(chapters.documentId, documentId), eq(chapters.chapterNumber, chapterNumber)))
    .limit(1);

  const ch = chapterRows[0];
  if (!ch) return null;

  const context = await getChapterChunksForSummary(ch.id);
  if (!context.trim()) {
    return {
      chapterId: ch.id,
      chapterNumber: ch.chapterNumber,
      chapterTitle: ch.title,
      summary: "",
      message: "이 챕터에 대한 텍스트가 없어 요약을 생성할 수 없습니다.",
    };
  }

  const systemPrompt = `You are an expert assistant for "Mastering Bitcoin" (3rd Edition). Your task is to summarize the given chapter content in Korean. Write a substantial, well-structured summary that covers the main concepts, key terms, and important details of the chapter. Use clear paragraphs. Do not invent information that is not in the provided text.`;

  const userPrompt = `Chapter: ${ch.title} (Ch.${ch.chapterNumber})

Below is the chapter content from the book. Summarize this entire chapter in Korean.

Context from the book:
${context}

Provide a comprehensive chapter summary in Korean:`;

  const llm = new ChatOpenAI({
    model: SUMMARY_MODEL,
    temperature: 0.2,
    maxTokens: 4000,
  });

  const response = await llm.invoke([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  const summary =
    typeof response.content === "string" ? response.content : String(response.content);

  return {
    chapterId: ch.id,
    chapterNumber: ch.chapterNumber,
    chapterTitle: ch.title,
    summary: summary.trim(),
  };
}
