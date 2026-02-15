/**
 * Quiz Generation Logic (Phase 2 - stub)
 * 자연어 명령 기반 챕터별 퀴즈 생성. 실제 LLM 출제는 추후 연동.
 */
import { db } from "@/db";
import { quizzes, chapters } from "@/db/schema";
import { eq, and } from "drizzle-orm";

const DEFAULT_DOCUMENT_ID = 1;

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

/**
 * 챕터 ID로 퀴즈를 생성합니다.
 * 현재는 DB에 이미 저장된 퀴즈가 있으면 반환하고, 없으면 빈 배열 + 안내 메시지 반환.
 * Phase 2 후반에 LLM 기반 출제 로직 연동 예정.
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
  const existing = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.chapterId, chapterId))
    .limit(count);

  const items: QuizItem[] = existing.map((q) => {
    let choices: string[] = [];
    try {
      choices = typeof q.answerChoices === "string" ? JSON.parse(q.answerChoices) : (q.answerChoices as string[]) ?? [];
    } catch {
      choices = [];
    }
    return {
      question: q.question,
      answerChoices: choices,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      difficulty: q.difficulty ?? "medium",
    };
  });

  return {
    chapterId: ch.id,
    chapterNumber: ch.chapterNumber,
    chapterTitle: ch.title,
    items,
    message:
      items.length === 0
        ? "이 챕터에 대한 퀴즈가 아직 생성되지 않았습니다. 퀴즈 생성 로직 연동 후 이용 가능합니다."
        : undefined,
  };
}

/**
 * 챕터 번호(document 기준)로 해당 챕터 ID를 조회한 뒤 퀴즈 생성.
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
