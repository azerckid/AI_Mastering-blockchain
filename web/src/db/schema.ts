import { sql } from "drizzle-orm";
import { text, integer, sqliteTable } from "drizzle-orm/sqlite-core";

/**
 * Books (Multi-book container)
 * 현재: Mastering Bitcoin 3rd Edition
 * 향후: Mastering Ethereum 등 추가 가능
 */
export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(), // e.g., "Mastering Bitcoin 3rd Edition"
  author: text("author"), // e.g., "David A. Harding, Andreas M. Antonopoulos"
  filePath: text("file_path").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).default(sql`(strftime('%s', 'now'))`),
});

/**
 * Text Chunks for RAG
 */
export const chunks = sqliteTable("chunks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id")
    .references(() => documents.id, { onDelete: "cascade" })
    .notNull(),
  content: text("content").notNull(),
  pageNumber: integer("page_number").notNull(),
  embeddingId: text("embedding_id"), // Reference to vector index
  hasDiagram: integer("has_diagram", { mode: "boolean" }).default(false),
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
  imageUrl: text("image_url").notNull(), // Local public path like "/diagrams/..."
  caption: text("caption"),
  pageNumber: integer("page_number").notNull(),
});

/**
 * Book Chapters for Quiz Targeting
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
 * AI Generated Quizzes
 */
export const quizzes = sqliteTable("quizzes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chapterId: integer("chapter_id")
    .references(() => chapters.id, { onDelete: "cascade" })
    .notNull(),
  question: text("question").notNull(),
  answerChoices: text("answer_choices").notNull(), // JSON string for MCQ options
  correctAnswer: text("correct_answer").notNull(),
  explanation: text("explanation"),
  difficulty: text("difficulty").default("medium"),
  createdAt: integer("created_at", { mode: "timestamp" }).default(sql`(strftime('%s', 'now'))`),
});

/**
 * Chat Sessions
 */
export const chatSessions = sqliteTable("chat_sessions", {
  id: text("id").primaryKey(), // UUID
  title: text("title").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).default(sql`(strftime('%s', 'now'))`),
});

/**
 * Chat Messages with Sources
 */
export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id")
    .references(() => chatSessions.id, { onDelete: "cascade" })
    .notNull(),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  sources: text("sources"), // JSON string for referenced chunks & diagrams
  createdAt: integer("created_at", { mode: "timestamp" }).default(sql`(strftime('%s', 'now'))`),
});
