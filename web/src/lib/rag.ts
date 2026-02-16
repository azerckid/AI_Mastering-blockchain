/**
 * RAG Prompt Engineering (Phase 2)
 * 검색된 청크 + 다이어그램을 컨텍스트로 LLM 답변 생성. 출처(페이지/챕터) 표기.
 */
import { ChatOpenAI } from "@langchain/openai";
import type { SearchChunkResult, DiagramRef } from "./vector-search";

const MODEL = "gpt-4o-mini";

export interface SourceRef {
  chunkId: number;
  pageNumber: number;
  chapterNumber: number | null;
  chapterTitle: string | null;
  excerpt: string;
  diagram?: { imageUrl: string; caption: string | null };
}

export interface RAGResult {
  answer: string;
  sources: SourceRef[];
}

const SYSTEM_PROMPT = `You are an expert assistant for "Mastering Bitcoin" (3rd Edition). Answer only from the provided context, in Korean by default. If the context does not contain enough information, say so in Korean. Cite the source by chapter and page (e.g. "3장 62페이지"). Do not invent facts. When knowledge graph relationships are provided, use them to explain how concepts relate to each other.`;

function buildContextBlock(chunks: SearchChunkResult[], diagramMap: Map<number, DiagramRef[]>): string {
  return chunks
    .map((c) => {
      const diagramsForChunk = diagramMap.get(c.id) ?? [];
      const diagramNote =
        diagramsForChunk.length > 0
          ? ` [Diagram: ${diagramsForChunk.map((d) => d.caption ?? d.imageUrl).join("; ")}]`
          : "";
      return `[Ch${c.chapterNumber ?? "?"} p.${c.pageNumber}${diagramNote}]\n${c.content}`;
    })
    .join("\n\n---\n\n");
}

/**
 * 검색 청크와 다이어그램으로 출처 목록을 만듭니다.
 */
export function buildSourceRefs(
  chunks: SearchChunkResult[],
  diagramMap: Map<number, DiagramRef[]>,
  maxExcerptLen = 200
): SourceRef[] {
  return chunks.map((c) => {
    const diagramsForChunk = diagramMap.get(c.id) ?? [];
    const excerpt = c.content.length > maxExcerptLen ? c.content.slice(0, maxExcerptLen) + "..." : c.content;
    return {
      chunkId: c.id,
      pageNumber: c.pageNumber,
      chapterNumber: c.chapterNumber,
      chapterTitle: c.chapterTitle,
      excerpt,
      diagram:
        diagramsForChunk.length > 0
          ? { imageUrl: diagramsForChunk[0].imageUrl, caption: diagramsForChunk[0].caption }
          : undefined,
    };
  });
}

/**
 * 질문과 검색된 청크로 RAG 답변을 생성합니다.
 */
export async function generateRAGAnswer(
  question: string,
  chunks: SearchChunkResult[],
  diagramRefs: DiagramRef[],
  graphContext?: string
): Promise<RAGResult> {
  const diagramMap = new Map<number, DiagramRef[]>();
  for (const d of diagramRefs) {
    const list = diagramMap.get(d.chunkId) ?? [];
    list.push(d);
    diagramMap.set(d.chunkId, list);
  }

  const context = buildContextBlock(chunks, diagramMap);
  const sources = buildSourceRefs(chunks, diagramMap);

  if (chunks.length === 0) {
    return {
      answer: "검색된 내용이 없습니다. 질문을 바꿔 보시거나, 나중에 다시 시도해 주세요.",
      sources: [],
    };
  }

  const llm = new ChatOpenAI({
    model: MODEL,
    temperature: 0.2,
  });

  const graphSection = graphContext
    ? `\n\nKnowledge Graph Context:\n${graphContext}\n`
    : "";

  const message = await llm.invoke([
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: `Context from the book:\n\n${context}${graphSection}\n\nQuestion: ${question}\n\nAnswer in Korean (cite chapter and page, e.g. 3장 p.62):`,
    },
  ]);

  const answer = typeof message.content === "string" ? message.content : String(message.content);

  return { answer, sources };
}

/**
 * 생성된 답변이 검색된 청크(컨텍스트)와 일치하는지 검증합니다. (Output Guardrail)
 */
export async function verifyAnswerConsistency(
  question: string,
  answer: string,
  chunks: SearchChunkResult[]
): Promise<{ isValid: boolean; reason?: string }> {
  if (chunks.length === 0) return { isValid: false, reason: "No context chunks available." };

  const context = chunks.map((c) => c.content).join("\n\n---\n\n");
  const llm = new ChatOpenAI({
    model: MODEL,
    temperature: 0,
    maxTokens: 100,
  });

  const VERIFY_PROMPT = `You are a fact-checker for a Bitcoin study tool. 
Your job is to determine if the "Answer" is fully supported by the "Context" provided.

Context:
${context}

Question: ${question}
Answer: ${answer}

Rules:
1. If the answer introduces facts NOT present in the context, it is INVALID.
2. If the answer contradicts the context, it is INVALID.
3. If the answer is "I don't know" or similar refusal due to lack of info, it is VALID.
4. Otherwise, if it is supported by the context, it is VALID.

Respond ONLY with a JSON object: {"isValid": boolean, "reason": "short explanation if invalid"}`;

  try {
    const response = await llm.invoke([{ role: "system", content: VERIFY_PROMPT }]);
    const raw = typeof response.content === "string" ? response.content : String(response.content);
    const text = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/g, "").trim();
    const parsed = JSON.parse(text);
    return {
      isValid: !!parsed.isValid,
      reason: parsed.reason,
    };
  } catch (e) {
    // 검증 LLM 호출 실패 시 보수적으로 차단 (솔직한 거절 정책)
    console.error("Verification failed:", e);
    return { isValid: false, reason: "답변 검증 과정에서 오류가 발생하여 신뢰성을 보장할 수 없습니다." };
  }
}
