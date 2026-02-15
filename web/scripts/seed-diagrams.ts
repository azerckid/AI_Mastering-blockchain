/**
 * seed-diagrams.ts
 * diagram-catalog.json → diagrams 테이블 시딩 + chunks.hasDiagram 업데이트
 *
 * 실행: npx tsx scripts/seed-diagrams.ts
 */
import { readFileSync } from "fs";
import { db } from "../src/db/index.js";
import { diagrams, chunks } from "../src/db/schema.js";
import { eq } from "drizzle-orm";

const DOCUMENT_ID = 1;

interface DiagramRef {
  figureId: string;
  caption: string;
  chunkId: number;
  pageNumber: number;
  chapterId: number | null;
}

async function main() {
  console.log("🖼️  다이어그램 시딩 시작...");

  const catalog: DiagramRef[] = JSON.parse(
    readFileSync(".data/diagram-catalog.json", "utf-8")
  );
  console.log(`   ${catalog.length}개 Figure 카탈로그 로드`);

  // 기존 diagrams 삭제 (재실행 시 중복 방지)
  const existing = await db
    .select({ id: diagrams.id })
    .from(diagrams)
    .where(eq(diagrams.documentId, DOCUMENT_ID))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(diagrams).where(eq(diagrams.documentId, DOCUMENT_ID));
    console.log("   기존 diagrams 삭제 완료");
  }

  // diagrams 테이블 삽입
  for (const d of catalog) {
    await db.insert(diagrams).values({
      documentId: DOCUMENT_ID,
      chunkId: d.chunkId,
      imageUrl: `/diagrams/figure-${d.figureId}.png`,
      caption: d.caption,
      pageNumber: d.pageNumber,
    });
  }
  console.log(`   ${catalog.length}개 diagrams 삽입 완료`);

  // chunks.hasDiagram 업데이트
  const chunkIds = new Set(catalog.map((d) => d.chunkId));
  let updated = 0;
  for (const chunkId of chunkIds) {
    await db
      .update(chunks)
      .set({ hasDiagram: true })
      .where(eq(chunks.id, chunkId));
    updated++;
  }
  console.log(`   ${updated}개 chunks hasDiagram=true 업데이트`);

  console.log("✅ 다이어그램 시딩 완료");
  console.log("\n   📋 다음 단계: PDF에서 다이어그램 이미지를 수동 추출하여");
  console.log("   web/public/diagrams/ 디렉토리에 figure-X-Y.png 형식으로 배치하세요.");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ 시딩 실패:", err);
  process.exit(1);
});
