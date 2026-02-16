/**
 * Hybrid Fusion: RRF (Reciprocal Rank Fusion)
 * Vector 검색 결과와 Graph 검색 결과를 병합하여 최종 랭킹 생성.
 */
import type { SearchChunkResult } from "./vector-search";

const RRF_K = 60; // RRF 상수 (일반적으로 60 사용)

interface RankedChunk {
  chunkId: number;
  score: number;
}

/**
 * RRF 알고리즘으로 두 검색 결과를 병합합니다.
 *
 * @param vectorChunks - 벡터 검색 결과 (이미 유사도 순 정렬)
 * @param graphChunkIds - 그래프 검색으로 발견된 청크 ID 목록
 * @param limit - 최종 반환 개수
 * @returns 병합된 청크 목록 (기존 vectorChunks 중 상위 결과)
 */
export function fuseResults(
  vectorChunks: SearchChunkResult[],
  graphChunkIds: number[],
  limit: number = 8
): SearchChunkResult[] {
  const scoreMap = new Map<number, number>();

  // Vector 결과에 RRF 점수 부여 (rank 기반)
  vectorChunks.forEach((chunk, rank) => {
    const score = 1 / (RRF_K + rank + 1);
    scoreMap.set(chunk.id, (scoreMap.get(chunk.id) ?? 0) + score);
  });

  // Graph 결과에 RRF 점수 부여 (동일 rank = 0 취급, 발견 자체가 보너스)
  graphChunkIds.forEach((id, rank) => {
    const score = 1 / (RRF_K + rank + 1);
    scoreMap.set(id, (scoreMap.get(id) ?? 0) + score);
  });

  // Vector 청크를 RRF 점수 기준으로 재정렬
  // (Graph-only 청크는 전체 데이터가 없으므로 vector 풀에서만 선택)
  const reranked = [...vectorChunks].sort((a, b) => {
    const scoreA = scoreMap.get(a.id) ?? 0;
    const scoreB = scoreMap.get(b.id) ?? 0;
    return scoreB - scoreA;
  });

  return reranked.slice(0, limit);
}
