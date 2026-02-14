# 01_ARCHITECTURE: Technical Specs & DB Schema

- **Created**: 2026-02-14 00:00
- **Last Updated**: 2026-02-14 00:00
- **Status**: Planning

---

## 1. Technology Stack
- **Framework**: Next.js 15+ (App Router)
- **Database**: Turso (libSQL) - Support for Vector Search
- **ORM**: Drizzle ORM
- **Orchestration**: LangGraph, LangChain
- **Schema Validation**: Zod
- **Time/Date**: Luxon
- **Styling**: Tailwind CSS v4 & shadcn/ui
- **PDF Parsing**: pdf-parse, pdfjs-dist

## 2. Infrastructure & Layout
- **Frontend**: Responsive Chat Interface with Source Preview
- **Backend**: Next.js Route Handlers & Server Actions
- **Vector Search**: Turso Vector search capability (`libsql` vector)
- **Monitoring**: LangSmith (Optional for Debugging)

## 3. Database Schema (Drizzle/SQLite)

### Table: `documents`
- `id`: integer (Primary Key)
- `title`: text (e.g., "Mastering Bitcoin 3rd Ed")
- `version`: text
- `file_path`: text
- `created_at`: integer (Unix timestamp via Luxon)

### Table: `chunks`
- `id`: integer (Primary Key)
- `document_id`: integer (Foreign Key)
- `content`: text (Text snippet)
- `page_number`: integer
- `embedding_id`: text (Link to vector store)

### Table: `chapters`
- `id`: integer (Primary Key)
- `document_id`: integer (Foreign Key)
- `chapter_number`: integer
- `title`: text
- `start_page`: integer
- `end_page`: integer

### Table: `quizzes`
- `id`: integer (Primary Key)
- `chapter_id`: integer (Foreign Key)
- `question`: text
- `answer_choices`: text (JSON for MCQ options)
- `correct_answer`: text
- `explanation`: text
- `difficulty`: text
- `created_at`: integer

### Table: `user_quiz_results`
- `id`: integer (Primary Key)
- `quiz_id`: integer (Foreign Key)
- `user_answer`: text
- `is_correct`: boolean
- `created_at`: integer

### Table: `chat_sessions`
- `id`: text (UUID)
- `title`: text
- `created_at`: integer

### Table: `messages`
- `id`: integer (Primary Key)
- `session_id`: text (Foreign Key)
- `role`: text ('user' | 'assistant')
- `content`: text
- `sources`: text (JSON array of source references)
- `created_at`: integer
