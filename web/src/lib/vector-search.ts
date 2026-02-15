/**
 * Vector Search (Phase 2)
 * 단일 책 기반: 쿼리 임베딩 후 유사 청크 검색. RAG 및 퀴즈 생성에 사용.
 */
import { OpenAIEmbeddings } from "@langchain/openai";
import { db, client } from "@/db";
import { chunks, diagrams } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";

const EMBEDDING_MODEL = "text-embedding-3-small";
const DEFAULT_DOCUMENT_ID = 1;
const DEFAULT_LIMIT = 10;

export interface SearchChunkResult {
  id: number;
  content: string;
  pageNumber: number;
  chapterId: number | null;
  chapterNumber: number | null;
  chapterTitle: string | null;
  hasDiagram: boolean;
  distance?: number;
}

export interface DiagramRef {
  chunkId: number;
  imageUrl: string;
  caption: string | null;
  pageNumber: number;
}

let embeddings: OpenAIEmbeddings | null = null;

function getEmbeddings(): OpenAIEmbeddings {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set");
  }
  if (!embeddings) {
    embeddings = new OpenAIEmbeddings({
      model: EMBEDDING_MODEL,
      stripNewLines: true,
    });
  }
  return embeddings;
}

/**
 * 쿼리 문자열을 임베딩한 뒤, 코사인 유사도로 유사 청크를 검색합니다.
 * documentId 미지정 시 1 (Mastering Bitcoin 3rd Ed) 사용.
 */
export async function searchChunks(
  query: string,
  options?: { documentId?: number; limit?: number }
): Promise<SearchChunkResult[]> {
  const documentId = options?.documentId ?? DEFAULT_DOCUMENT_ID;
  const limit = options?.limit ?? DEFAULT_LIMIT;

  const emb = getEmbeddings();
  const queryVector = await emb.embedQuery(query);
  const vectorStr = JSON.stringify(queryVector);

  const result = await client.execute({
    sql: `SELECT c.id, c.content, c.page_number, c.chapter_id, c.has_diagram,
                ch.chapter_number, ch.title AS chapter_title,
                vector_distance_cos(c.embedding, vector(?)) AS distance
         FROM chunks c
         LEFT JOIN chapters ch ON c.chapter_id = ch.id
         WHERE c.document_id = ? AND c.embedding IS NOT NULL
         ORDER BY distance ASC
         LIMIT ?`,
    args: [vectorStr, documentId, limit],
  });

  const rawRows = result.rows ?? [];
  return rawRows.map((row: unknown) => {
    const r = row as Record<string, unknown>;
    return {
      id: Number(r.id),
      content: String(r.content ?? ""),
      pageNumber: Number(r.page_number),
      chapterId: r.chapter_id != null ? Number(r.chapter_id) : null,
      chapterNumber: r.chapter_number != null ? Number(r.chapter_number) : null,
      chapterTitle: r.chapter_title != null ? String(r.chapter_title) : null,
      hasDiagram: Boolean(r.has_diagram),
      distance: r.distance != null ? Number(r.distance) : undefined,
    };
  });
}

/**
 * 챕터 ID로 해당 챕터의 모든 다이어그램을 조회합니다.
 * diagrams JOIN chunks ON chunkId WHERE chunks.chapterId = ?
 */
export async function getDiagramsForChapter(chapterId: number): Promise<DiagramRef[]> {
  const rows = await db
    .select({
      chunkId: diagrams.chunkId,
      imageUrl: diagrams.imageUrl,
      caption: diagrams.caption,
      pageNumber: diagrams.pageNumber,
    })
    .from(diagrams)
    .innerJoin(chunks, eq(diagrams.chunkId, chunks.id))
    .where(eq(chunks.chapterId, chapterId));
  return rows
    .filter((r) => r.chunkId != null)
    .map((r) => ({
      chunkId: r.chunkId!,
      imageUrl: r.imageUrl,
      caption: r.caption,
      pageNumber: r.pageNumber,
    }));
}

/**
 * 검색된 청크 ID 목록에 대해 연관 다이어그램을 조회합니다.
 */
export async function getDiagramsForChunks(chunkIds: number[]): Promise<DiagramRef[]> {
  if (chunkIds.length === 0) return [];
  const rows = await db
    .select({
      chunkId: diagrams.chunkId,
      imageUrl: diagrams.imageUrl,
      caption: diagrams.caption,
      pageNumber: diagrams.pageNumber,
    })
    .from(diagrams)
    .where(inArray(diagrams.chunkId, chunkIds));
  return rows
    .filter((r) => r.chunkId != null)
    .map((r) => ({
      chunkId: r.chunkId!,
      imageUrl: r.imageUrl,
      caption: r.caption,
      pageNumber: r.pageNumber,
    }));
}
