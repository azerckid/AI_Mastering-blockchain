/**
 * parse-pdf.ts
 * Mastering Bitcoin 3rd Edition PDF → DB 시딩 + parsed-pages.json 저장
 *
 * 실행: npm run ingest:parse
 */
import { readFileSync, mkdirSync, writeFileSync } from "fs";
import { PDFParse } from "pdf-parse";
import { db } from "../src/db/index.js";
import { documents, chapters } from "../src/db/schema.js";
import { eq } from "drizzle-orm";
import type { ChapterInfo, ParsedPage, ParsedBook } from "./types.js";

// ──── 3rd Edition TOC (하드코딩) ────
const BOOK_TITLE = "Mastering Bitcoin 3rd Edition";
const BOOK_AUTHOR = "Andreas M. Antonopoulos, David A. Harding";
const PDF_PATH = "../data/Mastering Bitcoin (3rd ed.)_ P - Antonopoulos, Andreas M._6316.pdf";

const CHAPTER_MAP: { num: number; title: string; start: number }[] = [
  { num: 1, title: "Introduction", start: 27 },
  { num: 2, title: "How Bitcoin Works", start: 44 },
  { num: 3, title: "Bitcoin Core: The Reference Implementation", start: 62 },
  { num: 4, title: "Keys and Addresses", start: 89 },
  { num: 5, title: "Wallet Recovery", start: 133 },
  { num: 6, title: "Transactions", start: 171 },
  { num: 7, title: "Authorization and Authentication", start: 200 },
  { num: 8, title: "Digital Signatures", start: 250 },
  { num: 9, title: "Transaction Fees", start: 274 },
  { num: 10, title: "The Bitcoin Network", start: 290 },
  { num: 11, title: "The Blockchain", start: 326 },
  { num: 12, title: "Mining and Consensus", start: 347 },
  { num: 13, title: "Bitcoin Security", start: 397 },
  { num: 14, title: "Second-Layer Applications", start: 405 },
];

// Appendix 범위 (Index 시작 전까지)
const CONTENT_END_PAGE = 467; // Index starts at 468

function buildChapters(): ChapterInfo[] {
  return CHAPTER_MAP.map((ch, i) => ({
    chapterNumber: ch.num,
    title: ch.title,
    startPage: ch.start,
    endPage: i < CHAPTER_MAP.length - 1 ? CHAPTER_MAP[i + 1].start - 1 : CONTENT_END_PAGE,
  }));
}

async function main() {
  console.log("📖 PDF 파싱 시작...");

  // 1) PDF 읽기
  const buffer = readFileSync(PDF_PATH);
  const parser = new PDFParse({ data: buffer, verbosity: 0 });
  const result = await parser.getText();
  console.log(`   총 ${result.total} 페이지`);

  // 2) 페이지 배열 구성
  const pages: ParsedPage[] = result.pages.map((p: { text: string; num: number }) => ({
    pageNumber: p.num,
    text: p.text,
  }));
  console.log(`   ${pages.length}개 페이지 추출 완료`);

  // 3) DB 시딩 - documents
  const existing = await db.select().from(documents).where(eq(documents.title, BOOK_TITLE));
  let docId: number;

  if (existing.length > 0) {
    docId = existing[0].id;
    console.log(`   기존 document 사용 (id=${docId})`);
  } else {
    const [inserted] = await db
      .insert(documents)
      .values({
        title: BOOK_TITLE,
        author: BOOK_AUTHOR,
        filePath: PDF_PATH,
      })
      .returning();
    docId = inserted.id;
    console.log(`   document 삽입 완료 (id=${docId})`);
  }

  // 4) DB 시딩 - chapters
  const chapterInfos = buildChapters();
  const existingChapters = await db
    .select()
    .from(chapters)
    .where(eq(chapters.documentId, docId));

  if (existingChapters.length > 0) {
    console.log(`   기존 ${existingChapters.length}개 chapters 유지`);
  } else {
    await db.insert(chapters).values(
      chapterInfos.map((ch) => ({
        documentId: docId,
        chapterNumber: ch.chapterNumber,
        title: ch.title,
        startPage: ch.startPage,
        endPage: ch.endPage,
      }))
    );
    console.log(`   ${chapterInfos.length}개 chapters 삽입 완료`);
  }

  // 5) 중간 결과 저장
  mkdirSync(".data", { recursive: true });

  const parsedBook: ParsedBook = {
    title: BOOK_TITLE,
    author: BOOK_AUTHOR,
    filePath: PDF_PATH,
    totalPages: result.total,
    chapters: chapterInfos,
    pages,
  };

  writeFileSync(".data/parsed-pages.json", JSON.stringify(parsedBook, null, 2));
  console.log(`   .data/parsed-pages.json 저장 완료 (${pages.length} pages)`);

  await parser.destroy();
  console.log("✅ PDF 파싱 완료");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ 파싱 실패:", err);
  process.exit(1);
});
