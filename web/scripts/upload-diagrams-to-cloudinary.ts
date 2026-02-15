/**
 * upload-diagrams-to-cloudinary.ts
 * public/diagrams/figure-X-Y.png 파일을 Cloudinary에 업로드하고 DB image_url 갱신
 *
 * 사전: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET 설정
 *       public/diagrams/ 에 figure-4-4.png 등 이미지 파일 배치
 *
 * 실행: npx tsx scripts/upload-diagrams-to-cloudinary.ts
 */
import { config } from "dotenv";
config({ path: ".env" });

import { existsSync } from "fs";
import { join } from "path";
import { v2 as cloudinary } from "cloudinary";
import { db } from "../src/db/index.js";
import { diagrams } from "../src/db/schema.js";
import { eq } from "drizzle-orm";

const DOCUMENT_ID = 1;
const DIAGRAMS_DIR = join(process.cwd(), "public", "diagrams");
const CLOUDINARY_FOLDER = "mastering-bitcoin/diagrams";

function figureIdFromImageUrl(imageUrl: string): string | null {
  const m = imageUrl.match(/\/diagrams\/figure-(.+?)\.png$/);
  return m ? m[1] : null;
}

async function main() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    console.error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET 필요");
    process.exit(1);
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });

  const rows = await db
    .select({ id: diagrams.id, imageUrl: diagrams.imageUrl })
    .from(diagrams)
    .where(eq(diagrams.documentId, DOCUMENT_ID));

  let uploaded = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    const figureId = figureIdFromImageUrl(row.imageUrl);
    if (!figureId) {
      if (row.imageUrl.startsWith("https://res.cloudinary.com/")) {
        skipped++;
        continue;
      }
      console.warn(`   skip (no figureId): ${row.imageUrl}`);
      skipped++;
      continue;
    }

    const pngPath = join(DIAGRAMS_DIR, `figure-${figureId}.png`);
    const jpgPath = join(DIAGRAMS_DIR, `figure-${figureId}.jpg`);
    const filePath = existsSync(pngPath) ? pngPath : existsSync(jpgPath) ? jpgPath : null;
    if (!filePath) {
      console.warn(`   파일 없음: figure-${figureId}.png / .jpg`);
      failed++;
      continue;
    }

    try {
      const result = await cloudinary.uploader.upload(filePath, {
        folder: CLOUDINARY_FOLDER,
        public_id: `figure-${figureId}`,
        overwrite: true,
      });
      await db
        .update(diagrams)
        .set({ imageUrl: result.secure_url })
        .where(eq(diagrams.id, row.id));
      console.log(`   OK figure-${figureId} -> ${result.secure_url}`);
      uploaded++;
    } catch (err) {
      console.error(`   업로드 실패 figure-${figureId}:`, err);
      failed++;
    }
  }

  console.log(`\n완료: 업로드 ${uploaded}, 스킵 ${skipped}, 실패 ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
