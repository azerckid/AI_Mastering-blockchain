/**
 * extract-entities.ts
 * GPT-4o-mini로 청크에서 엔티티 & 관계 추출 → entities, entity_relations, entity_chunk_links 저장
 *
 * 실행: npm run ingest:entities (tsx --env-file=.env 로 환경변수 로드)
 * 전제: parse → chunk → embed 완료 후 실행
 */
import { db } from "../src/db/index.js";
import {
  chunks,
  chapters,
  entities,
  entityRelations,
  entityChunkLinks,
} from "../src/db/schema.js";
import { eq, and } from "drizzle-orm";
import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

const DOCUMENT_ID = 1;
const BATCH_SIZE = 5; // 청크 4~6개씩 배치
const MODEL = "gpt-4o-mini";

// ── Zod 스키마: LLM 응답 검증 (유연하게 string으로 받고 후처리) ──

const EntitySchema = z.object({
  name: z.string(),
  type: z.string(),
  description: z.string(),
});

const RelationSchema = z.object({
  source: z.string(),
  target: z.string(),
  relationType: z.string(),
});

const ExtractionResultSchema = z.object({
  entities: z.array(EntitySchema),
  relations: z.array(RelationSchema),
});

// 엔티티 타입 정규화
const VALID_ENTITY_TYPES = new Set(["Concept", "Person", "Technology", "Protocol", "Cryptography"]);
function normalizeEntityType(raw: string): string {
  // 정확히 매칭되면 반환
  for (const t of VALID_ENTITY_TYPES) {
    if (raw.toLowerCase() === t.toLowerCase()) return t;
  }
  // 부분 매칭
  const lower = raw.toLowerCase();
  if (lower.includes("person") || lower.includes("author") || lower.includes("inventor")) return "Person";
  if (lower.includes("protocol") || lower.includes("bip")) return "Protocol";
  if (lower.includes("crypto") || lower.includes("hash") || lower.includes("signature")) return "Cryptography";
  if (lower.includes("tech") || lower.includes("software") || lower.includes("tool")) return "Technology";
  return "Concept"; // 기본값
}

// 관계 타입 정규화
const VALID_RELATION_TYPES = new Set([
  "depends_on", "enables", "part_of", "created_by", "extends", "uses", "variant_of", "precedes",
]);
function normalizeRelationType(raw: string): string {
  const snake = raw.toLowerCase().replace(/[\s-]+/g, "_");
  if (VALID_RELATION_TYPES.has(snake)) return snake;
  // 유사 매핑
  if (snake.includes("depend") || snake.includes("require") || snake.includes("based_on") || snake.includes("built_on")) return "depends_on";
  if (snake.includes("enable") || snake.includes("allow") || snake.includes("support") || snake.includes("facilitate")) return "enables";
  if (snake.includes("part") || snake.includes("component") || snake.includes("include") || snake.includes("contain")) return "part_of";
  if (snake.includes("creat") || snake.includes("invent") || snake.includes("design") || snake.includes("propos") || snake.includes("author")) return "created_by";
  if (snake.includes("extend") || snake.includes("enhance") || snake.includes("improve") || snake.includes("upgrade")) return "extends";
  if (snake.includes("use") || snake.includes("implement") || snake.includes("employ") || snake.includes("utilize") || snake.includes("leverage")) return "uses";
  if (snake.includes("variant") || snake.includes("version") || snake.includes("type_of") || snake.includes("kind_of") || snake.includes("form_of")) return "variant_of";
  if (snake.includes("preced") || snake.includes("before") || snake.includes("prior") || snake.includes("succeed") || snake.includes("replace")) return "precedes";
  if (snake.includes("relat") || snake.includes("refer") || snake.includes("connect") || snake.includes("link")) return "uses";
  return "uses"; // 기본값
}

// ── 이름 정규화 ──

function normalizeName(name: string): string {
  return name
    .trim()
    .replace(/s$/i, "") // 복수형 → 단수형 (UTXOs → UTXO)
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/^(the|a|an)\s+/i, ""); // 관사 제거
}

// ── 메인 ──

async function main() {
  if (!process.env.OPENAI_API_KEY) {
    console.log("⚠️  OPENAI_API_KEY가 설정되지 않았습니다.");
    process.exit(0);
  }

  console.log("🔍 엔티티 추출 시작...");

  const llm = new ChatOpenAI({ model: MODEL, temperature: 0 });

  // 챕터별 청크 조회
  const allChapters = await db
    .select({ id: chapters.id, chapterNumber: chapters.chapterNumber, title: chapters.title })
    .from(chapters)
    .where(eq(chapters.documentId, DOCUMENT_ID))
    .orderBy(chapters.chapterNumber);

  console.log(`   ${allChapters.length}개 챕터 발견`);

  // 글로벌 엔티티 맵 (이름 정규화 → entityId)
  const entityMap = new Map<string, number>();
  let totalEntities = 0;
  let totalRelations = 0;

  for (const chapter of allChapters) {
    const chapterChunks = await db
      .select({ id: chunks.id, content: chunks.content })
      .from(chunks)
      .where(
        and(eq(chunks.documentId, DOCUMENT_ID), eq(chunks.chapterId, chapter.id))
      )
      .orderBy(chunks.chunkIndex);

    if (chapterChunks.length === 0) continue;

    console.log(
      `\n📖 Ch${chapter.chapterNumber} "${chapter.title}" (${chapterChunks.length}개 청크)`
    );

    // 배치 처리
    for (let i = 0; i < chapterChunks.length; i += BATCH_SIZE) {
      const batch = chapterChunks.slice(i, i + BATCH_SIZE);
      const combinedText = batch.map((c) => c.content).join("\n\n---\n\n");

      const prompt = `You are a knowledge graph extractor for "Mastering Bitcoin" (3rd Edition).

From the following text chunks, extract:
1. **Entities**: Important concepts, technologies, protocols, cryptographic primitives, and people.
   - Use singular, normalized English names (e.g., "UTXO" not "UTXOs", "transaction" not "transactions")
   - Only include entities that are significant to Bitcoin/blockchain knowledge
2. **Relations**: How entities relate to each other.
   - Only create relations between entities you extracted
   - Use the exact entity names from your entities list

Return JSON with this exact structure:
{
  "entities": [{ "name": "...", "type": "Concept|Person|Technology|Protocol|Cryptography", "description": "..." }],
  "relations": [{ "source": "...", "target": "...", "relationType": "depends_on|enables|part_of|created_by|extends|uses|variant_of|precedes" }]
}

Text:
${combinedText}`;

      try {
        const response = await llm.invoke([
          { role: "system", content: "Extract entities and relations as JSON. Return only valid JSON." },
          { role: "user", content: prompt },
        ]);

        const text = typeof response.content === "string" ? response.content : String(response.content);

        // JSON 파싱 (```json ... ``` 래핑 처리)
        const jsonStr = text.replace(/^```json?\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();
        const parsed = JSON.parse(jsonStr);
        const validated = ExtractionResultSchema.parse(parsed);

        // 엔티티 저장
        for (const ent of validated.entities) {
          const normalized = normalizeName(ent.name);
          if (entityMap.has(normalized)) {
            // 이미 존재하면 chunk 링크만 추가
            const existingId = entityMap.get(normalized)!;
            for (const chunk of batch) {
              await db.insert(entityChunkLinks).values({
                entityId: existingId,
                chunkId: chunk.id,
              });
            }
            continue;
          }

          const [inserted] = await db
            .insert(entities)
            .values({
              name: ent.name,
              type: normalizeEntityType(ent.type),
              description: ent.description,
              documentId: DOCUMENT_ID,
            })
            .returning({ id: entities.id });

          entityMap.set(normalized, inserted.id);
          totalEntities++;

          // 엔티티 ↔ 청크 링크
          for (const chunk of batch) {
            await db.insert(entityChunkLinks).values({
              entityId: inserted.id,
              chunkId: chunk.id,
            });
          }
        }

        // 관계 저장
        for (const rel of validated.relations) {
          const srcId = entityMap.get(normalizeName(rel.source));
          const tgtId = entityMap.get(normalizeName(rel.target));
          if (!srcId || !tgtId || srcId === tgtId) continue;

          await db.insert(entityRelations).values({
            sourceEntityId: srcId,
            targetEntityId: tgtId,
            relationType: normalizeRelationType(rel.relationType),
            sourceChunkId: batch[0].id, // 배치 첫 청크를 출처로
          });
          totalRelations++;
        }

        console.log(
          `   배치 ${Math.floor(i / BATCH_SIZE) + 1}: ${validated.entities.length}개 엔티티, ${validated.relations.length}개 관계`
        );
      } catch (err) {
        console.warn(
          `   ⚠️  배치 ${Math.floor(i / BATCH_SIZE) + 1} 처리 실패:`,
          err instanceof Error ? err.message : err
        );
      }
    }
  }

  console.log(`\n✅ 엔티티 추출 완료: ${totalEntities}개 엔티티, ${totalRelations}개 관계`);
  console.log(`   (정규화된 고유 엔티티: ${entityMap.size}개)`);
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ 엔티티 추출 실패:", err);
  process.exit(1);
});
