import Database from 'better-sqlite3'
import path from 'node:path'
import fs from 'node:fs'

const dataDirectory = path.resolve(process.cwd(), 'server/data')
fs.mkdirSync(dataDirectory, { recursive: true })

export const db = new Database(path.join(dataDirectory, 'ssc-portal.sqlite'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.exec(`
  CREATE TABLE IF NOT EXISTS textbooks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    filename TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    extracted_text TEXT NOT NULL DEFAULT '',
    page_count INTEGER NOT NULL DEFAULT 0,
    processing_status TEXT NOT NULL,
    processing_message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS chapters (
    id TEXT PRIMARY KEY,
    textbook_id TEXT NOT NULL REFERENCES textbooks(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    content_text TEXT NOT NULL DEFAULT '',
    manual_content TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    UNIQUE(textbook_id, name)
  );
  CREATE TABLE IF NOT EXISTS papers (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL,
    textbook_id TEXT NOT NULL REFERENCES textbooks(id),
    chapter_ids TEXT NOT NULL,
    question_type TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    questions_json TEXT NOT NULL,
    answer_key_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    paper_id TEXT NOT NULL REFERENCES papers(id),
    subject TEXT NOT NULL,
    textbook_name TEXT NOT NULL,
    chapters_json TEXT NOT NULL,
    question_type TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    questions_json TEXT NOT NULL,
    answers_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'in_progress',
    started_at TEXT NOT NULL,
    submitted_at TEXT,
    correct_count INTEGER,
    total_questions INTEGER NOT NULL
  );
`)
