import { sql } from "drizzle-orm";
import { text, integer, sqliteTable } from "drizzle-orm/sqlite-core";

/**
 * Documents: 'Mastering Bitcoin' book metadata
 */
export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(), // e.g., "Mastering Bitcoin (3rd Edition)"
  version: text("version").notNull(), // "1st", "2nd", "3rd"
  filePath: text("file_path").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Chapters: Chapter structure for each document
 */
export const chapters = sqliteTable("chapters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  chapterNumber: integer("chapter_number"),
  title: text("title").notNull(),
  startPage: integer("start_page"),
  endPage: integer("end_page"),
});

/**
 * Chunks: Text snippets with vector embeddings for RAG
 */
export const chunks = sqliteTable("chunks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  chapterId: integer("chapter_id").references(() => chapters.id),
  content: text("content").notNull(),
  pageNumber: integer("page_number"),
  // Note: Using a float array pattern or similar depending on Turso's vector extension support
  // For now, we store metadata and link tokens/embeddings
  embeddingId: text("embedding_id"), 
});

/**
 * Quizzes: AI-generated understanding check questions
 */
export const quizzes = sqliteTable("quizzes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chapterId: integer("chapter_id")
    .notNull()
    .references(() => chapters.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  answerChoices: text("answer_choices").notNull(), // JSON string: string[]
  correctAnswer: text("correct_answer").notNull(),
  explanation: text("explanation"),
  difficulty: text("difficulty"), // 'basic', 'intermediate', 'advanced'
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * User Quiz Results
 */
export const userQuizResults = sqliteTable("user_quiz_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  quizId: integer("quiz_id")
    .notNull()
    .references(() => quizzes.id, { onDelete: "cascade" }),
  userAnswer: text("user_answer").notNull(),
  isCorrect: integer("is_correct", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Chat Sessions
 */
export const chatSessions = sqliteTable("chat_sessions", {
  id: text("id").primaryKey(), // UUID generated on client/server
  title: text("title").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Messages
 */
export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id")
    .notNull()
    .references(() => chatSessions.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  sources: text("sources"), // JSON string of source references
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});
