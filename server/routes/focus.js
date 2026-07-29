const express = require('express');
const { randomUUID } = require('crypto');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// Log completed focus session
router.post('/session', (req, res) => {
  try {
    const { duration_minutes, subject } = req.body;

    const mins = parseInt(duration_minutes, 10);
    if (isNaN(mins) || mins <= 0) {
      return res.status(400).json({ error: 'Valid duration in minutes is required.' });
    }

    const sessionId = randomUUID();
    const stmt = db.prepare(`
      INSERT INTO focus_sessions (id, user_id, subject, duration_minutes)
      VALUES (?, ?, ?, ?)
    `);

    stmt.run(sessionId, req.user.id, (subject || 'General Study').trim(), mins);

    const logged = db.prepare('SELECT * FROM focus_sessions WHERE id = ?').get(sessionId);
    res.status(201).json({ message: 'Focus session recorded successfully.', session: logged });
  } catch (err) {
    console.error('Log focus session error:', err);
    res.status(500).json({ error: 'Failed to record focus session.' });
  }
});

// GET analytics for user
router.get('/analytics', (req, res) => {
  try {
    const userId = req.user.id;
    
    // Compute local today's date string (YYYY-MM-DD)
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;

    // Total focus minutes & session count across all time
    const totals = db.prepare(`
      SELECT COUNT(*) as total_sessions, COALESCE(SUM(duration_minutes), 0) as total_minutes
      FROM focus_sessions
      WHERE user_id = ?
    `).get(userId);

    // Today's focus minutes & sessions count (local date matching)
    const todayStats = db.prepare(`
      SELECT COUNT(*) as today_sessions, COALESCE(SUM(duration_minutes), 0) as today_minutes
      FROM focus_sessions
      WHERE user_id = ? AND (DATE(completed_at, 'localtime') = DATE('now', 'localtime') OR DATE(completed_at) = ?)
    `).get(userId, todayStr);

    // Fetch distinct active study dates in local time ordered descending for streak calculation
    const activeRows = db.prepare(`
      SELECT DISTINCT DATE(completed_at, 'localtime') as study_date
      FROM focus_sessions
      WHERE user_id = ?
      ORDER BY study_date DESC
    `).all(userId);

    const activeDates = activeRows.map(r => r.study_date).filter(Boolean);

    // Calculate consecutive study streak based on actual focus sessions
    let streak = 0;
    if (activeDates.length > 0) {
      const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const yYear = yesterday.getFullYear();
      const yMonth = String(yesterday.getMonth() + 1).padStart(2, '0');
      const yDay = String(yesterday.getDate()).padStart(2, '0');
      const yesterdayStr = `${yYear}-${yMonth}-${yDay}`;

      const hasToday = activeDates.includes(todayStr);
      const hasYesterday = activeDates.includes(yesterdayStr);

      if (hasToday || hasYesterday) {
        let checkDate = new Date(hasToday ? now.getFullYear() : yesterday.getFullYear(), hasToday ? now.getMonth() : yesterday.getMonth(), hasToday ? now.getDate() : yesterday.getDate());
        while (true) {
          const cYear = checkDate.getFullYear();
          const cMonth = String(checkDate.getMonth() + 1).padStart(2, '0');
          const cDay = String(checkDate.getDate()).padStart(2, '0');
          const checkStr = `${cYear}-${cMonth}-${cDay}`;

          if (activeDates.includes(checkStr)) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }
    }

    const todayMins = todayStats.today_minutes || 0;
    const todaySessions = todayStats.today_sessions || 0;

    // Readable today hours formatting
    let todayHoursFormatted = '0.0h';
    if (todayMins > 0) {
      if (todayMins < 60) {
        todayHoursFormatted = `${todayMins}m`;
      } else {
        const hrs = Math.floor(todayMins / 60);
        const remMins = todayMins % 60;
        todayHoursFormatted = remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
      }
    }

    // Weekly distribution (last 7 days)
    const weeklyActivity = db.prepare(`
      SELECT DATE(completed_at, 'localtime') as date, COALESCE(SUM(duration_minutes), 0) as minutes
      FROM focus_sessions
      WHERE user_id = ? AND completed_at >= DATE('now', '-6 days', 'localtime')
      GROUP BY DATE(completed_at, 'localtime')
      ORDER BY date ASC
    `).all(userId);

    // Recent 5 completed sessions
    const recentSessions = db.prepare(`
      SELECT id, subject, duration_minutes, completed_at
      FROM focus_sessions
      WHERE user_id = ?
      ORDER BY completed_at DESC
      LIMIT 5
    `).all(userId);

    res.json({
      totalSessions: totals.total_sessions || 0,
      totalMinutes: totals.total_minutes || 0,
      totalHours: (totals.total_minutes / 60).toFixed(1),
      todayMinutes: todayMins,
      todaySessions: todaySessions,
      todayHours: (todayMins / 60).toFixed(1),
      todayHoursFormatted,
      streakDays: streak,
      weeklyActivity,
      recentSessions
    });
  } catch (err) {
    console.error('Get focus analytics error:', err);
    res.status(500).json({ error: 'Failed to load progress analytics.' });
  }
});

module.exports = router;
