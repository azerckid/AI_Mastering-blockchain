/**
 * Knowledge Graph Search (Phase 6)
 * 쿼리에서 엔티티를 식별하고, 그래프 관계를 탐색하여 연관 청크를 반환.
 */
import { db, client } from "@/db";
import {
  entities,
  entityRelations,
  entityChunkLinks,
} from "@/db/schema";
import { eq, inArray, or, sql } from "drizzle-orm";

export interface GraphEntity {
  id: number;
  name: string;
  type: string;
  description: string | null;
}

export interface GraphRelation {
  sourceId: number;
  sourceName: string;
  targetId: number;
  targetName: string;
  relationType: string;
}

export interface GraphSearchResult {
  /** 그래프 탐색으로 발견된 청크 ID들 */
  chunkIds: number[];
  /** 질문과 관련된 엔티티 목록 */
  matchedEntities: GraphEntity[];
  /** 탐색된 관계 목록 (시각화용) */
  relations: GraphRelation[];
}

/** 한글 조사/어미: 토큰 끝에서 제거하여 영어 엔티티명 매칭을 돕는다 (예: taproot와 → taproot) */
const KOREAN_PARTICLES_SUFFIX =
  /(와|과|의|이|가|을|를|은|는|에|에서|로|으로|니|냐|랑|도|만|부터|까지|처럼)$/;

function normalizeTokenForMatch(token: string): string {
  const lower = token.toLowerCase().trim();
  if (lower.length <= 1) return lower;
  // 영어/숫자로 끝나는 부분 뒤에 붙은 조사만 제거 (taproot와 → taproot)
  const withoutParticle = lower.replace(
    new RegExp(`^([a-z0-9]+)${KOREAN_PARTICLES_SUFFIX.source}`, "i"),
    "$1"
  );
  return withoutParticle;
}

/**
 * 쿼리 텍스트에서 DB 엔티티명과 매칭 (SQL LIKE 기반)
 * 쿼리 단어를 2-gram, 3-gram 조합으로 엔티티 이름과 비교.
 * 한글 조사를 제거해 "Taproot와 SegWit의" 같은 한영 혼용 질문에서도 영어 엔티티가 매칭되도록 함.
 */
export async function extractQueryEntities(query: string): Promise<GraphEntity[]> {
  const rawWords = query
    .replace(/[?!.,;:'"()]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0);

  const words = rawWords
    .map(normalizeTokenForMatch)
    .filter((w) => w.length > 1);

  if (words.length === 0) return [];

  // 1-gram, 2-gram, 3-gram 생성
  const ngrams: string[] = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    ngrams.push(`${words[i]} ${words[i + 1]}`);
  }
  for (let i = 0; i < words.length - 2; i++) {
    ngrams.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  }

  // SQL LIKE 매칭
  const conditions = ngrams.map(
    (ng) => sql`LOWER(${entities.name}) LIKE ${"%" + ng + "%"}`
  );

  const rows = await db
    .select({
      id: entities.id,
      name: entities.name,
      type: entities.type,
      description: entities.description,
    })
    .from(entities)
    .where(or(...conditions))
    .limit(20);

  return rows;
}

/**
 * 엔티티 ID 목록에서 1~2홉 관계 탐색
 */
export async function traverseRelations(
  entityIds: number[],
  hops: number = 1
): Promise<{ relations: GraphRelation[]; expandedEntityIds: number[] }> {
  if (entityIds.length === 0) return { relations: [], expandedEntityIds: [] };

  const allRelations: GraphRelation[] = [];
  let currentIds = [...entityIds];
  const visited = new Set(entityIds);

  for (let hop = 0; hop < hops; hop++) {
    if (currentIds.length === 0) break;

    // source 또는 target이 currentIds에 포함된 관계 조회
    const rows = await client.execute({
      sql: `SELECT
              er.source_entity_id, e1.name AS source_name,
              er.target_entity_id, e2.name AS target_name,
              er.relation_type
            FROM entity_relations er
            JOIN entities e1 ON er.source_entity_id = e1.id
            JOIN entities e2 ON er.target_entity_id = e2.id
            WHERE er.source_entity_id IN (${currentIds.map(() => "?").join(",")})
               OR er.target_entity_id IN (${currentIds.map(() => "?").join(",")})`,
      args: [...currentIds, ...currentIds],
    });

    const nextIds: number[] = [];
    for (const row of rows.rows ?? []) {
      const r = row as Record<string, unknown>;
      const rel: GraphRelation = {
        sourceId: Number(r.source_entity_id),
        sourceName: String(r.source_name),
        targetId: Number(r.target_entity_id),
        targetName: String(r.target_name),
        relationType: String(r.relation_type),
      };
      allRelations.push(rel);

      if (!visited.has(rel.sourceId)) {
        visited.add(rel.sourceId);
        nextIds.push(rel.sourceId);
      }
      if (!visited.has(rel.targetId)) {
        visited.add(rel.targetId);
        nextIds.push(rel.targetId);
      }
    }
    currentIds = nextIds;
  }

  // 중복 제거
  const uniqueRelations = allRelations.filter(
    (r, i, arr) =>
      arr.findIndex(
        (x) =>
          x.sourceId === r.sourceId &&
          x.targetId === r.targetId &&
          x.relationType === r.relationType
      ) === i
  );

  return {
    relations: uniqueRelations,
    expandedEntityIds: [...visited],
  };
}

/**
 * 엔티티 ID 목록에 연결된 청크 ID 조회
 */
export async function getChunkIdsForEntities(entityIds: number[]): Promise<number[]> {
  if (entityIds.length === 0) return [];

  const rows = await db
    .select({ chunkId: entityChunkLinks.chunkId })
    .from(entityChunkLinks)
    .where(inArray(entityChunkLinks.entityId, entityIds));

  // 중복 제거
  return [...new Set(rows.map((r) => r.chunkId))];
}

/**
 * 통합 그래프 검색 엔트리포인트
 */
export async function searchGraph(query: string): Promise<GraphSearchResult> {
  // 1. 쿼리에서 엔티티 식별
  const matchedEntities = await extractQueryEntities(query);

  if (matchedEntities.length === 0) {
    return { chunkIds: [], matchedEntities: [], relations: [] };
  }

  const entityIds = matchedEntities.map((e) => e.id);

  // 2. 1홉 관계 탐색
  const { relations, expandedEntityIds } = await traverseRelations(entityIds, 1);

  // 3. 관련 청크 ID 조회
  const chunkIds = await getChunkIdsForEntities(expandedEntityIds);

  return { chunkIds, matchedEntities, relations };
}
