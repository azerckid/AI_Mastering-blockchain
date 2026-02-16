import { sql } from "drizzle-orm";
import {
  text,
  integer,
  sqliteTable,
} from "drizzle-orm/sqlite-core";
import { customType } from "drizzle-orm/sqlite-core";

// F32_BLOB custom type for libSQL vector embeddings
const float32Array = customType<{
  data: number[];
  driverData: Buffer;
}>({
  dataType() {
    return "F32_BLOB(1536)";
  },
  fromDriver(value: Buffer): number[] {
    return Array.from(new Float32Array(value.buffer, value.byteOffset, value.byteLength / 4));
  },
  toDriver(value: number[]): Buffer {
    return Buffer.from(new Float32Array(value).buffer);
  },
});

/**
 * Books (Multi-book container)
 * 현재: Mastering Bitcoin 3rd Edition
 * 향후: Mastering Ethereum 등 추가 가능
 */
export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  author: text("author"),
  filePath: text("file_path").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).default(sql`(strftime('%s', 'now'))`),
});

/**
 * Book Chapters for Quiz Targeting
 * (chunks보다 먼저 정의 → FK 참조 해결)
 */
export const chapters = sqliteTable("chapters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id")
    .references(() => documents.id, { onDelete: "cascade" })
    .notNull(),
  chapterNumber: integer("chapter_number").notNull(),
  title: text("title").notNull(),
  startPage: integer("start_page").notNull(),
  endPage: integer("end_page").notNull(),
});

/**
 * Text Chunks for RAG
 */
export const chunks = sqliteTable("chunks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id")
    .references(() => documents.id, { onDelete: "cascade" })
    .notNull(),
  chapterId: integer("chapter_id")
    .references(() => chapters.id, { onDelete: "set null" }),
  content: text("content").notNull(),
  pageNumber: integer("page_number").notNull(),
  chunkIndex: integer("chunk_index").notNull().default(0),
  tokenCount: integer("token_count"),
  embedding: float32Array("embedding"),
  embeddingId: text("embedding_id"),
  hasDiagram: integer("has_diagram", { mode: "boolean" }).default(false),
  metadata: text("metadata", { mode: "json" }),
});

/**
 * Knowledge Graph: Entities
 * GPT-4o-mini로 추출된 개념/인물/기술 엔티티
 */
export const entities = sqliteTable("entities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  type: text("type").notNull(), // Concept | Person | Technology | Chapter | Diagram
  description: text("description"),
  documentId: integer("document_id")
    .references(() => documents.id, { onDelete: "cascade" })
    .notNull(),
});

/**
 * Knowledge Graph: Entity Relations
 * 엔티티 간 관계 (예: Taproot → enables → Schnorr)
 */
export const entityRelations = sqliteTable("entity_relations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sourceEntityId: integer("source_entity_id")
    .references(() => entities.id, { onDelete: "cascade" })
    .notNull(),
  targetEntityId: integer("target_entity_id")
    .references(() => entities.id, { onDelete: "cascade" })
    .notNull(),
  relationType: text("relation_type").notNull(), // depends_on | enables | part_of | created_by | ...
  sourceChunkId: integer("source_chunk_id")
    .references(() => chunks.id, { onDelete: "set null" }),
});

/**
 * Knowledge Graph: Entity ↔ Chunk Links (다대다 매핑)
 */
export const entityChunkLinks = sqliteTable("entity_chunk_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entityId: integer("entity_id")
    .references(() => entities.id, { onDelete: "cascade" })
    .notNull(),
  chunkId: integer("chunk_id")
    .references(() => chunks.id, { onDelete: "cascade" })
    .notNull(),
});

/**
 * Technical Diagrams / Images
 */
export const diagrams = sqliteTable("diagrams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id")
    .references(() => documents.id, { onDelete: "cascade" })
    .notNull(),
  chunkId: integer("chunk_id")
    .references(() => chunks.id, { onDelete: "set null" }),
  imageUrl: text("image_url").notNull(),
  caption: text("caption"),
  pageNumber: integer("page_number").notNull(),
});
