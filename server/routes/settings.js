const express = require('express');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// GET user settings
router.get('/', (req, res) => {
  try {
    let settings = db.prepare('SELECT theme, daily_goal_minutes FROM user_settings WHERE user_id = ?').get(req.user.id);
    if (!settings) {
      settings = { theme: 'dark', daily_goal_minutes: 120 };
    }
    res.json(settings);
  } catch (err) {
    console.error('Get settings error:', err);
    res.status(500).json({ error: 'Failed to fetch user settings.' });
  }
});

// UPDATE user settings
router.put('/', (req, res) => {
  try {
    const { theme, daily_goal_minutes } = req.body;
    const cleanTheme = theme === 'light' ? 'light' : 'dark';
    const goalMins = parseInt(daily_goal_minutes, 10) || 120;

    const existing = db.prepare('SELECT user_id FROM user_settings WHERE user_id = ?').get(req.user.id);

    if (existing) {
      db.prepare(`
        UPDATE user_settings
        SET theme = ?, daily_goal_minutes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(cleanTheme, goalMins, req.user.id);
    } else {
      db.prepare(`
        INSERT INTO user_settings (user_id, theme, daily_goal_minutes)
        VALUES (?, ?, ?)
      `).run(req.user.id, cleanTheme, goalMins);
    }

    res.json({ theme: cleanTheme, daily_goal_minutes: goalMins });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

module.exports = router;
