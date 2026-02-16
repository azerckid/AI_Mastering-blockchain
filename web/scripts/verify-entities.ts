/**
 * 엔티티 인제스트 여부 확인: entities, entity_relations 건수 및 샘플 엔티티명 출력
 * 실행: npx tsx --env-file=.env scripts/verify-entities.ts (web 디렉터리에서)
 */
import { db } from "../src/db/index.js";
import { entities, entityRelations } from "../src/db/schema.js";
import { sql } from "drizzle-orm";

async function main() {
  const entityCount = await db.select({ count: sql<number>`count(*)` }).from(entities);
  const relationCount = await db.select({ count: sql<number>`count(*)` }).from(entityRelations);

  const totalE = Number(entityCount[0]?.count ?? 0);
  const totalR = Number(relationCount[0]?.count ?? 0);

  console.log("=== 엔티티 인제스트 확인 ===\n");
  console.log("entities 테이블:", totalE, "건");
  console.log("entity_relations 테이블:", totalR, "건\n");

  if (totalE === 0) {
    console.log("엔티티가 없습니다. npm run ingest:entities 를 먼저 실행하세요.");
    process.exit(0);
  }

  const sample = await db
    .select({ name: entities.name, type: entities.type })
    .from(entities)
    .limit(30);

  console.log("샘플 엔티티 (최대 30개):");
  sample.forEach((r) => console.log(" -", r.name, `(${r.type})`));
  console.log("\n위 엔티티 이름이 포함된 질문을 하면 그래프가 표시될 수 있습니다.");
  process.exit(0);
}

main().catch((err) => {
  console.error("확인 실패:", err);
  process.exit(1);
});
