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
    const todayStr = new Date().toISOString().split('T')[0];

    // Total focus minutes & session count
    const totals = db.prepare(`
      SELECT COUNT(*) as total_sessions, COALESCE(SUM(duration_minutes), 0) as total_minutes
      FROM focus_sessions
      WHERE user_id = ?
    `).get(userId);

    // Today's focus minutes
    const todayStats = db.prepare(`
      SELECT COALESCE(SUM(duration_minutes), 0) as today_minutes
      FROM focus_sessions
      WHERE user_id = ? AND DATE(completed_at) = ?
    `).get(userId, todayStr);

    // This week's focus minutes (last 7 days)
    const weekStats = db.prepare(`
      SELECT COALESCE(SUM(duration_minutes), 0) as week_minutes
      FROM focus_sessions
      WHERE user_id = ? AND completed_at >= DATE('now', '-6 days')
    `).get(userId);

    // Fetch distinct active study dates ordered descending for streak calculation
    const activeDates = db.prepare(`
      SELECT DISTINCT DATE(completed_at) as study_date
      FROM focus_sessions
      WHERE user_id = ?
      ORDER BY study_date DESC
    `).all(userId);

    // Calculate streak
    let streak = 0;
    if (activeDates.length > 0) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      let hasToday = activeDates.some(d => d.study_date === todayStr);
      let hasYesterday = activeDates.some(d => d.study_date === yesterdayStr);

      if (hasToday || hasYesterday) {
        let checkDate = new Date(hasToday ? todayStr : yesterdayStr);
        while (true) {
          const checkStr = checkDate.toISOString().split('T')[0];
          const exists = activeDates.some(d => d.study_date === checkStr);
          if (exists) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }
    }

    // Weekly distribution (last 7 days)
    const weeklyActivity = db.prepare(`
      SELECT DATE(completed_at) as date, COALESCE(SUM(duration_minutes), 0) as minutes
      FROM focus_sessions
      WHERE user_id = ? AND completed_at >= DATE('now', '-6 days')
      GROUP BY DATE(completed_at)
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
      todayMinutes: todayStats.today_minutes || 0,
      weekMinutes: weekStats.week_minutes || 0,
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
