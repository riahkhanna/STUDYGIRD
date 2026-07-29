const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'studygrid.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');

// Initialize Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS timetable_classes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    teacher TEXT,
    room TEXT,
    day_of_week INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS focus_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    exam_name TEXT NOT NULL,
    exam_type TEXT DEFAULT 'Final',
    exam_date TEXT NOT NULL,
    exam_time TEXT,
    room TEXT,
    notes TEXT,
    status TEXT DEFAULT 'Awaiting Result',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    due_date TEXT NOT NULL,
    due_time TEXT,
    priority TEXT DEFAULT 'Medium',
    category TEXT DEFAULT 'Assignment',
    status TEXT DEFAULT 'Pending',
    is_completed INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    user_id TEXT PRIMARY KEY,
    theme TEXT DEFAULT 'dark',
    daily_goal_minutes INTEGER DEFAULT 120,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Migration column guarantees for existing SQLite databases
try {
  db.exec("ALTER TABLE exams ADD COLUMN exam_type TEXT DEFAULT 'Final';");
} catch (e) {
  // Column already exists
}

try {
  db.exec("ALTER TABLE exams ADD COLUMN status TEXT DEFAULT 'Awaiting Result';");
} catch (e) {
  // Column already exists
}

try {
  db.exec("ALTER TABLE tasks ADD COLUMN status TEXT DEFAULT 'Pending';");
} catch (e) {
  // Column already exists
}

try {
  db.exec("ALTER TABLE timetable_classes ADD COLUMN class_date TEXT;");
} catch (e) {
  // Column already exists
}

try {
  db.exec("ALTER TABLE timetable_classes ADD COLUMN repeat_type TEXT DEFAULT 'NONE';");
} catch (e) {
  // Column already exists
}

try {
  db.exec("ALTER TABLE timetable_classes ADD COLUMN event_type TEXT DEFAULT 'class';");
} catch (e) {
  // Column already exists
}

console.log(`Connected to SQLite database at ${dbPath} using native node:sqlite`);

module.exports = db;
