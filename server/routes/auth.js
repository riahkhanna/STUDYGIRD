const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('crypto'); // Built-in crypto.randomUUID()
const db = require('../db');
const { authenticateToken, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !name.trim() || !email || !email.trim() || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Check if user already exists
    let existingUser;
    if (typeof db.prepare === 'function') {
      const stmt = db.prepare('SELECT id FROM users WHERE email = ?');
      existingUser = stmt.get(cleanEmail);
    }

    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    const userId = require('crypto').randomUUID();

    // Insert user
    if (typeof db.prepare === 'function') {
      const insertStmt = db.prepare(`
        INSERT INTO users (id, email, name, password_hash)
        VALUES (?, ?, ?, ?)
      `);
      insertStmt.run(userId, cleanEmail, cleanName, passwordHash);

      // Initialize user settings
      const settingsStmt = db.prepare(`
        INSERT INTO user_settings (user_id, theme, daily_goal_minutes)
        VALUES (?, 'dark', 120)
      `);
      settingsStmt.run(userId);
    }

    const token = jwt.sign(
      { id: userId, email: cleanEmail, name: cleanName },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: { id: userId, email: cleanEmail, name: cleanName, theme: 'dark' },
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Failed to create account. Please try again.' });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    let user;
    if (typeof db.prepare === 'function') {
      const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
      user = stmt.get(cleanEmail);
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Fetch user settings
    let settings = { theme: 'dark' };
    if (typeof db.prepare === 'function') {
      const settingsStmt = db.prepare('SELECT theme FROM user_settings WHERE user_id = ?');
      const userSettings = settingsStmt.get(user.id);
      if (userSettings) settings = userSettings;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, theme: settings.theme || 'dark' },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// Get authenticated user info
router.get('/me', authenticateToken, (req, res) => {
  try {
    let settings = { theme: 'dark' };
    if (typeof db.prepare === 'function') {
      const settingsStmt = db.prepare('SELECT theme, daily_goal_minutes FROM user_settings WHERE user_id = ?');
      const userSettings = settingsStmt.get(req.user.id);
      if (userSettings) settings = userSettings;
    }

    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name,
        theme: settings.theme || 'dark',
        dailyGoalMinutes: settings.daily_goal_minutes || 120,
      },
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Failed to retrieve profile.' });
  }
});

module.exports = router;
