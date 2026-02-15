/**
 * Quiz Generation Logic
 * 챕터별 청크를 컨텍스트로 LLM이 매번 새로 출제. DB 조회 없음.
 */
import { z } from "zod";
import { ChatOpenAI } from "@langchain/openai";
import { db } from "@/db";
import { chapters, chunks } from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";

const QUIZ_MODEL = "gpt-4o-mini";
const MAX_CHAPTER_CHUNKS = 25;

export interface QuizItem {
  question: string;
  answerChoices: string[];
  correctAnswer: string;
  explanation: string | null;
  difficulty: string;
}

export interface GenerateQuizResult {
  chapterId: number;
  chapterNumber: number;
  chapterTitle: string;
  items: QuizItem[];
  message?: string;
}

const QuizItemSchema = z.object({
  question: z.string(),
  answerChoices: z.array(z.string()).min(2).max(6),
  correctAnswer: z.string(),
  explanation: z.string().nullable(),
  difficulty: z.string().default("medium"),
});

const QuizResponseSchema = z.object({
  items: z.array(QuizItemSchema),
});

async function getChapterChunks(chapterId: number): Promise<string> {
  const rows = await db
    .select({ content: chunks.content, pageNumber: chunks.pageNumber })
    .from(chunks)
    .where(eq(chunks.chapterId, chapterId))
    .orderBy(asc(chunks.pageNumber), asc(chunks.chunkIndex))
    .limit(MAX_CHAPTER_CHUNKS);

  return rows.map((r) => `[p.${r.pageNumber}]\n${r.content}`).join("\n\n---\n\n");
}

/**
 * 챕터 ID로 LLM이 해당 챕터 내용을 바탕으로 퀴즈를 새로 생성합니다.
 * DB의 quizzes 테이블은 사용하지 않습니다.
 */
export async function generateQuizForChapter(
  chapterId: number,
  count: number
): Promise<GenerateQuizResult> {
  const chapterRows = await db
    .select({ id: chapters.id, chapterNumber: chapters.chapterNumber, title: chapters.title })
    .from(chapters)
    .where(eq(chapters.id, chapterId))
    .limit(1);

  if (chapterRows.length === 0) {
    throw new Error(`Chapter not found: ${chapterId}`);
  }

  const ch = chapterRows[0];
  const context = await getChapterChunks(chapterId);

  if (!context.trim()) {
    return {
      chapterId: ch.id,
      chapterNumber: ch.chapterNumber,
      chapterTitle: ch.title,
      items: [],
      message: "이 챕터에 대한 텍스트가 없어 퀴즈를 생성할 수 없습니다.",
    };
  }

  const systemPrompt = `You are an expert quiz author for "Mastering Bitcoin" (3rd Edition). Generate multiple-choice quiz questions based ONLY on the provided chapter content. All questions, choices, correct answer, and explanation must be in Korean. Output valid JSON only, no markdown.`;

  const userPrompt = `Chapter: ${ch.title} (Ch.${ch.chapterNumber})

Context from the book:
${context.slice(0, 28000)}

Generate exactly ${Math.min(count, 10)} quiz items. Each item must have:
- question: string (Korean)
- answerChoices: array of 4 strings (Korean)
- correctAnswer: one of the answerChoices exactly
- explanation: string in Korean, briefly why the answer is correct (nullable ok)
- difficulty: "easy" | "medium" | "hard"

Respond with JSON: {"items": [ ... ]}`;

  const llm = new ChatOpenAI({
    model: QUIZ_MODEL,
    temperature: 0.4,
    maxTokens: 4000,
  });

  const response = await llm.invoke([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  const raw = typeof response.content === "string" ? response.content : String(response.content);
  const jsonStr = raw.replace(/^```json\s*/i, "").replace(/\s*```\s*$/i, "").trim();

  let parsed: z.infer<typeof QuizResponseSchema>;
  try {
    parsed = QuizResponseSchema.parse(JSON.parse(jsonStr));
  } catch {
    return {
      chapterId: ch.id,
      chapterNumber: ch.chapterNumber,
      chapterTitle: ch.title,
      items: [],
      message: "퀴즈 생성 결과를 파싱하지 못했습니다. 다시 시도해 주세요.",
    };
  }

  const items: QuizItem[] = parsed.items.slice(0, count).map((x) => ({
    question: x.question,
    answerChoices: x.answerChoices,
    correctAnswer: x.correctAnswer,
    explanation: x.explanation ?? null,
    difficulty: x.difficulty ?? "medium",
  }));

  return {
    chapterId: ch.id,
    chapterNumber: ch.chapterNumber,
    chapterTitle: ch.title,
    items,
  };
}

/**
 * 챕터 번호(document 기준)로 해당 챕터 ID를 조회한 뒤 LLM으로 퀴즈 생성.
 */
export async function generateQuizByChapterNumber(
  documentId: number,
  chapterNumber: number,
  count: number
): Promise<GenerateQuizResult | null> {
  const rows = await db
    .select()
    .from(chapters)
    .where(and(eq(chapters.documentId, documentId), eq(chapters.chapterNumber, chapterNumber)))
    .limit(1);

  const chapter = rows[0];
  if (!chapter) return null;

  return generateQuizForChapter(chapter.id, count);
}
