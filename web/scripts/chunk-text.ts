/**
 * chunk-text.ts
 * parsed-pages.json → RecursiveCharacterTextSplitter → chunks 테이블
 *
 * 실행: npm run ingest:chunk
 */
import { readFileSync } from "fs";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { db } from "../src/db/index.js";
import { chunks, chapters } from "../src/db/schema.js";
import { eq } from "drizzle-orm";
import type { ParsedBook, ChapterInfo } from "./types.js";

const CHUNK_SIZE = 2000;
const CHUNK_OVERLAP = 300;
const DOCUMENT_ID = 1; // Mastering Bitcoin 3rd Edition

function findChapter(
  pageNumber: number,
  chapterList: ChapterInfo[]
): ChapterInfo | undefined {
  return chapterList.find(
    (ch) => pageNumber >= ch.startPage && pageNumber <= ch.endPage
  );
}

// 대략적인 토큰 수 추정 (영어 기준 ~4자 = 1토큰)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

async function main() {
  console.log("🔪 텍스트 청킹 시작...");

  // 1) parsed-pages.json 읽기
  const parsed: ParsedBook = JSON.parse(
    readFileSync(".data/parsed-pages.json", "utf-8")
  );
  console.log(`   ${parsed.pages.length}개 페이지 로드`);

  // 2) DB에서 챕터 정보 가져오기 (실제 chapter ID 사용)
  const dbChapters = await db
    .select()
    .from(chapters)
    .where(eq(chapters.documentId, DOCUMENT_ID))
    .orderBy(chapters.chapterNumber);

  const chapterLookup = dbChapters.map((ch) => ({
    id: ch.id,
    chapterNumber: ch.chapterNumber,
    title: ch.title,
    startPage: ch.startPage,
    endPage: ch.endPage,
  }));

  // 3) 기존 chunks 삭제 (재실행 시 중복 방지)
  const existingChunks = await db
    .select({ id: chunks.id })
    .from(chunks)
    .where(eq(chunks.documentId, DOCUMENT_ID))
    .limit(1);

  if (existingChunks.length > 0) {
    await db.delete(chunks).where(eq(chunks.documentId, DOCUMENT_ID));
    console.log("   기존 chunks 삭제 완료");
  }

  // 4) 텍스트 분할기 생성
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
    separators: ["\n\n", "\n", ". ", " ", ""],
  });

  // 5) 챕터 범위 내 페이지만 처리 (서문, 인덱스 제외)
  const contentPages = parsed.pages.filter((p) => {
    return chapterLookup.some(
      (ch) => p.pageNumber >= ch.startPage && p.pageNumber <= ch.endPage
    );
  });
  console.log(`   ${contentPages.length}개 본문 페이지 (서문/부록/인덱스 제외)`);

  // 6) 페이지별 청킹 + DB 삽입
  let totalChunks = 0;
  const batchSize = 50;
  let batch: {
    documentId: number;
    chapterId: number | null;
    content: string;
    pageNumber: number;
    chunkIndex: number;
    tokenCount: number;
    metadata: unknown;
  }[] = [];

  for (const page of contentPages) {
    if (!page.text.trim()) continue;

    const docs = await splitter.createDocuments([page.text]);

    for (let i = 0; i < docs.length; i++) {
      const text = docs[i].pageContent.trim();
      if (!text || text.length < 20) continue;

      const chapter = chapterLookup.find(
        (ch) => page.pageNumber >= ch.startPage && page.pageNumber <= ch.endPage
      );

      batch.push({
        documentId: DOCUMENT_ID,
        chapterId: chapter?.id ?? null,
        content: text,
        pageNumber: page.pageNumber,
        chunkIndex: i,
        tokenCount: estimateTokens(text),
        metadata: {
          chapterNumber: chapter?.chapterNumber ?? null,
          chapterTitle: chapter?.title ?? null,
        },
      });

      if (batch.length >= batchSize) {
        await db.insert(chunks).values(batch);
        totalChunks += batch.length;
        batch = [];
        process.stdout.write(`\r   ${totalChunks}개 청크 삽입 중...`);
      }
    }
  }

  // 남은 배치 삽입
  if (batch.length > 0) {
    await db.insert(chunks).values(batch);
    totalChunks += batch.length;
  }

  console.log(`\n   총 ${totalChunks}개 청크 삽입 완료`);

  // 7) 통계 출력
  const chapterStats = new Map<number, number>();
  const allChunks = await db
    .select({ chapterId: chunks.chapterId })
    .from(chunks)
    .where(eq(chunks.documentId, DOCUMENT_ID));

  for (const c of allChunks) {
    const chId = c.chapterId ?? 0;
    chapterStats.set(chId, (chapterStats.get(chId) ?? 0) + 1);
  }

  console.log("\n   챕터별 청크 수:");
  for (const ch of chapterLookup) {
    const count = chapterStats.get(ch.id) ?? 0;
    console.log(`     Ch ${ch.chapterNumber}: ${count}개 (${ch.title})`);
  }

  console.log("✅ 텍스트 청킹 완료");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ 청킹 실패:", err);
  process.exit(1);
});
