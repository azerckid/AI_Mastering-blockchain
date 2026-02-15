/**
 * catalog-diagrams.ts
 * chunks에서 "Figure X-Y" 패턴 스캔 → 카탈로그 JSON 생성
 *
 * 실행: npx tsx scripts/catalog-diagrams.ts
 */
import { writeFileSync, mkdirSync } from "fs";
import { db } from "../src/db/index.js";
import { chunks } from "../src/db/schema.js";
import { eq } from "drizzle-orm";

const DOCUMENT_ID = 1;

interface DiagramRef {
  figureId: string; // e.g. "1-1"
  caption: string;
  chunkId: number;
  pageNumber: number;
  chapterId: number | null;
}

async function main() {
  console.log("🔍 다이어그램 카탈로깅 시작...");

  const allChunks = await db
    .select()
    .from(chunks)
    .where(eq(chunks.documentId, DOCUMENT_ID));

  const figureMap = new Map<string, DiagramRef>();

  // Figure X-Y 패턴: "Figure 1-1" 또는 "Figure 1-1." 또는 "Figure 1-1,"
  const figurePattern = /Figure (\d+-\d+)[.,:]?\s*([^\n]*)/g;

  for (const chunk of allChunks) {
    let match: RegExpExecArray | null;
    figurePattern.lastIndex = 0;

    while ((match = figurePattern.exec(chunk.content)) !== null) {
      const figureId = match[1];
      const caption = match[2].trim().replace(/\.$/, "");

      // 가장 긴 캡션이 있는 참조를 유지
      const existing = figureMap.get(figureId);
      if (!existing || caption.length > existing.caption.length) {
        figureMap.set(figureId, {
          figureId,
          caption: caption || `Figure ${figureId}`,
          chunkId: chunk.id,
          pageNumber: chunk.pageNumber,
          chapterId: chunk.chapterId,
        });
      }
    }
  }

  // 정렬: 챕터 번호 → Figure 번호 순
  const catalog = Array.from(figureMap.values()).sort((a, b) => {
    const [aCh, aFig] = a.figureId.split("-").map(Number);
    const [bCh, bFig] = b.figureId.split("-").map(Number);
    return aCh - bCh || aFig - bFig;
  });

  mkdirSync(".data", { recursive: true });
  writeFileSync(".data/diagram-catalog.json", JSON.stringify(catalog, null, 2));

  console.log(`   ${catalog.length}개 Figure 참조 발견`);
  console.log("\n   카탈로그:");
  for (const d of catalog) {
    console.log(
      `     Figure ${d.figureId} (p.${d.pageNumber}): ${d.caption.substring(0, 60)}`
    );
  }

  console.log(`\n   .data/diagram-catalog.json 저장 완료`);
  console.log("✅ 다이어그램 카탈로깅 완료");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ 카탈로깅 실패:", err);
  process.exit(1);
});
