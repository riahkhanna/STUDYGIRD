const db = require('./server/db');

console.log('--- TESTING FOCUS SESSIONS DB QUERY ---');

const testUserId = 'test-user-123';
const sessionId = 'test-session-' + Date.now();

db.prepare(`
  INSERT OR IGNORE INTO users (id, email, name, password_hash)
  VALUES (?, ?, ?, ?)
`).run(testUserId, 'test@user.com', 'Test User', 'hash');

db.prepare(`
  INSERT INTO focus_sessions (id, user_id, subject, duration_minutes)
  VALUES (?, ?, ?, ?)
`).run(sessionId, testUserId, 'Maths Test', 25);

console.log('Inserted test session:', sessionId);

const allSessions = db.prepare(`
  SELECT *, DATE(completed_at) as utc_date, DATE(completed_at, 'localtime') as local_date
  FROM focus_sessions
  WHERE user_id = ?
`).all(testUserId);

console.log('All Sessions Query Result:');
console.dir(allSessions, { depth: null });

const now = new Date();
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, '0');
const day = String(now.getDate()).padStart(2, '0');
const todayStr = `${year}-${month}-${day}`;

console.log('todayStr constructed:', todayStr);

const todayStats = db.prepare(`
  SELECT COUNT(*) as today_sessions, COALESCE(SUM(duration_minutes), 0) as today_minutes
  FROM focus_sessions
  WHERE user_id = ? AND (DATE(completed_at) = ? OR DATE(completed_at, 'localtime') = ?)
`).get(testUserId, todayStr, todayStr);

console.log('todayStats Result:');
console.dir(todayStats, { depth: null });

// Clean up test data
db.prepare('DELETE FROM focus_sessions WHERE user_id = ?').run(testUserId);
db.prepare('DELETE FROM users WHERE id = ?').run(testUserId);
console.log('Cleaned up test data.');
