/**
 * generate-embeddings.ts
 * OpenAI text-embedding-3-small로 청크 임베딩 생성 + 벡터 인덱스
 *
 * 실행: npm run ingest:embed
 * 요구: OPENAI_API_KEY 환경 변수
 */
import { db } from "../src/db/index.js";
import { chunks } from "../src/db/schema.js";
import { eq, isNull, and, sql } from "drizzle-orm";
import { OpenAIEmbeddings } from "@langchain/openai";

const DOCUMENT_ID = 1;
const BATCH_SIZE = 100;
const MODEL = "text-embedding-3-small"; // 1536 dimensions

async function main() {
  // API 키 확인
  if (!process.env.OPENAI_API_KEY) {
    console.log("⚠️  OPENAI_API_KEY가 설정되지 않았습니다.");
    console.log("   export OPENAI_API_KEY=sk-... 후 다시 실행하세요.");
    process.exit(0);
  }

  console.log("🧮 임베딩 생성 시작...");

  const embeddings = new OpenAIEmbeddings({
    model: MODEL,
    stripNewLines: true,
  });

  // embeddingId가 null인 청크 조회
  const pending = await db
    .select({ id: chunks.id, content: chunks.content })
    .from(chunks)
    .where(
      and(eq(chunks.documentId, DOCUMENT_ID), isNull(chunks.embeddingId))
    )
    .orderBy(chunks.id);

  console.log(`   ${pending.length}개 청크 임베딩 대기 중`);

  if (pending.length === 0) {
    console.log("   모든 청크가 이미 임베딩 완료됨");
    process.exit(0);
  }

  // 배치 처리
  let processed = 0;
  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE);
    const texts = batch.map((c) => c.content);

    const vectors = await embeddings.embedDocuments(texts);

    // 개별 업데이트 (libSQL은 배치 UPDATE가 제한적)
    for (let j = 0; j < batch.length; j++) {
      await db
        .update(chunks)
        .set({
          embedding: vectors[j],
          embeddingId: `emb-${batch[j].id}`,
        })
        .where(eq(chunks.id, batch[j].id));
    }

    processed += batch.length;
    console.log(
      `   ${processed}/${pending.length} 완료 (${Math.round((processed / pending.length) * 100)}%)`
    );
  }

  // 벡터 인덱스 생성
  console.log("   벡터 인덱스 생성 중...");
  try {
    await db.run(
      sql`CREATE INDEX IF NOT EXISTS chunks_embedding_idx ON chunks(libsql_vector_idx(embedding))`
    );
    console.log("   벡터 인덱스 생성 완료");
  } catch (err: any) {
    console.log(`   벡터 인덱스 생성 스킵 (${err.message})`);
  }

  // 검증: 간단한 유사도 검색 테스트
  console.log("\n   🔍 검증: 'bitcoin mining' 유사도 검색 테스트...");
  const testVec = await embeddings.embedQuery("bitcoin mining");
  const testResults = await db.run(
    sql`SELECT id, content FROM chunks WHERE embedding IS NOT NULL ORDER BY vector_distance_cos(embedding, vector(${JSON.stringify(testVec)})) LIMIT 3`
  );

  if (testResults.rows.length > 0) {
    console.log(`   상위 ${testResults.rows.length}개 결과:`);
    for (const row of testResults.rows) {
      const content = String(row.content).substring(0, 80);
      console.log(`     [id=${row.id}] ${content}...`);
    }
  }

  console.log("✅ 임베딩 생성 완료");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ 임베딩 생성 실패:", err);
  process.exit(1);
});
