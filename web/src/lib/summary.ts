/**
 * Chapter Summary Logic
 * 챕터 번호로 해당 챕터 청크를 넉넉히 로드한 뒤, LLM으로 구조화된 챕터 요약 생성.
 */
import { z } from "zod";
import { ChatOpenAI } from "@langchain/openai";
import { db } from "@/db";
import { chapters, chunks } from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { getDiagramsForChapter, type DiagramRef } from "@/lib/vector-search";

const SUMMARY_MODEL = "gpt-4o-mini";
const MAX_CHAPTER_CHUNKS = 50;
const MAX_CONTEXT_CHARS = 42000;

/* ── 구조화 요약 타입 ── */

export interface KeyConcept {
  term: string;
  definition: string;
}

export interface SectionSummary {
  heading: string;
  content: string;
}

export interface StructuredSummary {
  overview: string;
  keyConcepts: KeyConcept[];
  sections: SectionSummary[];
  studyPoints: string[];
}

const StructuredSummarySchema = z.object({
  overview: z.string(),
  keyConcepts: z.array(z.object({ term: z.string(), definition: z.string() })).min(1),
  sections: z.array(z.object({ heading: z.string(), content: z.string() })).min(1),
  studyPoints: z.array(z.string()).min(1),
});

export interface ChapterSummaryResult {
  chapterId: number;
  chapterNumber: number;
  chapterTitle: string;
  structured: StructuredSummary | null;
  diagrams: DiagramRef[];
  summary: string;
  message?: string;
}

/* ── 헬퍼 ── */

function flattenStructuredSummary(s: StructuredSummary): string {
  const lines: string[] = [];
  lines.push("## 개요", s.overview, "");
  lines.push("## 핵심 개념");
  for (const c of s.keyConcepts) {
    lines.push(`- **${c.term}**: ${c.definition}`);
  }
  lines.push("");
  for (const sec of s.sections) {
    lines.push(`## ${sec.heading}`, sec.content, "");
  }
  lines.push("## 학습 포인트");
  for (const [i, pt] of s.studyPoints.entries()) {
    lines.push(`${i + 1}. ${pt}`);
  }
  return lines.join("\n");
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
 * 구조화된 JSON 요약을 생성합니다.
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

  const [context, chapterDiagrams] = await Promise.all([
    getChapterChunksForSummary(ch.id),
    getDiagramsForChapter(ch.id),
  ]);

  if (!context.trim()) {
    return {
      chapterId: ch.id,
      chapterNumber: ch.chapterNumber,
      chapterTitle: ch.title,
      structured: null,
      diagrams: chapterDiagrams,
      summary: "",
      message: "이 챕터에 대한 텍스트가 없어 요약을 생성할 수 없습니다.",
    };
  }

  const systemPrompt = `You are an expert assistant for "Mastering Bitcoin" (3rd Edition).
Summarize the given chapter content in Korean as a structured JSON object.

Output ONLY valid JSON (no markdown fences) with this exact shape:
{
  "overview": "챕터 전체 개요 (2-3문장)",
  "keyConcepts": [{ "term": "용어", "definition": "설명" }, ...],
  "sections": [{ "heading": "섹션 제목", "content": "섹션 요약" }, ...],
  "studyPoints": ["학습 포인트 1", "학습 포인트 2", ...]
}

Rules:
- All text must be in Korean.
- keyConcepts: 5-10 key terms from the chapter.
- sections: follow the chapter's natural section structure.
- studyPoints: 3-7 actionable takeaways for the reader.
- Do not invent information not in the provided text.`;

  const userPrompt = `Chapter: ${ch.title} (Ch.${ch.chapterNumber})

Context from the book:
${context}

Respond with JSON only:`;

  const llm = new ChatOpenAI({
    model: SUMMARY_MODEL,
    temperature: 0.2,
    maxTokens: 6000,
  });

  const response = await llm.invoke([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);

  const raw = typeof response.content === "string" ? response.content : String(response.content);
  const jsonStr = raw.replace(/^```json\s*/i, "").replace(/\s*```\s*$/i, "").trim();

  let structured: StructuredSummary | null = null;
  let summary: string;

  try {
    structured = StructuredSummarySchema.parse(JSON.parse(jsonStr));
    summary = flattenStructuredSummary(structured);
  } catch {
    // Fallback: Zod 실패 시 raw 텍스트를 그대로 사용
    structured = null;
    summary = raw.trim();
  }

  return {
    chapterId: ch.id,
    chapterNumber: ch.chapterNumber,
    chapterTitle: ch.title,
    structured,
    diagrams: chapterDiagrams,
    summary,
  };
}
