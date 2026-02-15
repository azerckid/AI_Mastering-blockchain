/**
 * extract-diagram-images.ts
 * PDF에서 페이지별 임베디드 이미지를 추출하여 figure-X-Y.png로 저장
 * DB diagrams (documentId=1) 의 pageNumber + imageUrl 순서로 매핑
 *
 * 사전: parse-pdf + seed-diagrams 실행 완료, PDF 경로 동일
 * 실행: npx tsx scripts/extract-diagram-images.ts
 */
import { config } from "dotenv";
config({ path: ".env" });

import { readFileSync, mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { PDFParse } from "pdf-parse";
import { db } from "../src/db/index.js";
import { diagrams } from "../src/db/schema.js";
import { eq } from "drizzle-orm";

const DOCUMENT_ID = 1;
const PDF_PATH = join(process.cwd(), "..", "data", "Mastering Bitcoin (3rd ed.)_ P - Antonopoulos, Andreas M._6316.pdf");
const OUT_DIR = join(process.cwd(), "public", "diagrams");

function figureIdFromImageUrl(imageUrl: string): string | null {
  const m = imageUrl.match(/\/diagrams\/figure-(.+?)\.png$/);
  return m ? m[1] : null;
}

function extensionFromDataUrl(dataUrl: string): "png" | "jpeg" {
  if (dataUrl.startsWith("data:image/png")) return "png";
  return "jpeg";
}

async function main() {
  const rows = await db
    .select({ imageUrl: diagrams.imageUrl, pageNumber: diagrams.pageNumber })
    .from(diagrams)
    .where(eq(diagrams.documentId, DOCUMENT_ID));

  const byPage = new Map<number, string[]>();
  for (const r of rows) {
    const id = figureIdFromImageUrl(r.imageUrl);
    if (!id) continue;
    const list = byPage.get(r.pageNumber) ?? [];
    list.push(id);
    byPage.set(r.pageNumber, list);
  }
  for (const list of byPage.values()) {
    list.sort((a, b) => {
      const [ac, an] = a.split("-").map(Number);
      const [bc, bn] = b.split("-").map(Number);
      return ac - bc || an - bn;
    });
  }

  const pagesToExtract = Array.from(byPage.keys()).sort((a, b) => a - b);
  if (pagesToExtract.length === 0) {
    console.log("diagrams 테이블에 레코드가 없습니다. seed-diagrams를 먼저 실행하세요.");
    process.exit(1);
  }

  let buffer: Buffer;
  try {
    buffer = readFileSync(PDF_PATH);
  } catch (e) {
    console.error("PDF 파일을 열 수 없습니다:", PDF_PATH, e);
    process.exit(1);
  }

  const parser = new PDFParse({ data: buffer, verbosity: 0 });
  const imageResult = await parser.getImage({
    partial: pagesToExtract,
    imageThreshold: 40,
    imageBuffer: true,
    imageDataUrl: true,
  });
  await parser.destroy();

  mkdirSync(OUT_DIR, { recursive: true });
  let written = 0;
  let skipped = 0;

  for (const page of imageResult.pages) {
    const figureIds = byPage.get(page.pageNumber) ?? [];
    const images = page.images ?? [];
    for (let i = 0; i < Math.min(figureIds.length, images.length); i++) {
      const figureId = figureIds[i];
      const img = images[i];
      const ext = extensionFromDataUrl(img.dataUrl ?? "");
      const filename = `figure-${figureId}.${ext === "jpeg" ? "jpg" : "png"}`;
      const filePath = join(OUT_DIR, filename);
      writeFileSync(filePath, Buffer.from(img.data));
      console.log(`   ${filename} (p.${page.pageNumber})`);
      written++;
    }
    if (figureIds.length > images.length) {
      skipped += figureIds.length - images.length;
    }
  }

  console.log(`\n완료: ${written}개 저장, 페이지당 이미지 부족으로 스킵 ${skipped}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
