const express = require('express');
const { randomUUID } = require('crypto');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// Helper function to validate HH:MM time range
function isValidTimeRange(startTime, endTime) {
  if (!startTime || !endTime) return false;
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);

  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  return endMinutes > startMinutes;
}

// GET all classes for authenticated user
router.get('/', (req, res) => {
  try {
    const classes = db.prepare(`
      SELECT * FROM timetable_classes
      WHERE user_id = ?
      ORDER BY day_of_week ASC, start_time ASC
    `).all(req.user.id);
    res.json(classes);
  } catch (err) {
    console.error('Get timetable error:', err);
    res.status(500).json({ error: 'Failed to load timetable.' });
  }
});

// GET single class by ID (with ownership verification)
router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM timetable_classes WHERE id = ?').get(id);
    
    if (!existing) {
      return res.status(404).json({ error: 'Class not found.' });
    }

    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You do not own this class.' });
    }

    res.json(existing);
  } catch (err) {
    console.error('Get single class error:', err);
    res.status(500).json({ error: 'Failed to load class.' });
  }
});

// POST new class
router.post('/', (req, res) => {
  try {
    const { subject, teacher, room, day_of_week, start_time, end_time, class_date, repeat_type, event_type } = req.body;

    if (!subject || !subject.trim() || !start_time || !end_time) {
      return res.status(400).json({ error: 'Subject, start time, and end time are required.' });
    }

    if (!isValidTimeRange(start_time, end_time)) {
      return res.status(400).json({ error: 'Start time must be before end time.' });
    }

    let calculatedDayOfWeek = day_of_week !== undefined ? parseInt(day_of_week, 10) : 1;
    if (class_date) {
      const parts = class_date.split('-');
      if (parts.length === 3) {
        const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
        calculatedDayOfWeek = dObj.getDay();
      }
    }

    const classId = randomUUID();
    const stmt = db.prepare(`
      INSERT INTO timetable_classes (id, user_id, subject, teacher, room, day_of_week, start_time, end_time, class_date, repeat_type, event_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      classId,
      req.user.id,
      subject.trim(),
      (teacher || '').trim(),
      (room || '').trim(),
      calculatedDayOfWeek,
      start_time.trim(),
      end_time.trim(),
      (class_date || '').trim(),
      repeat_type || 'NONE',
      event_type || 'class'
    );

    const newClass = db.prepare('SELECT * FROM timetable_classes WHERE id = ?').get(classId);
    res.status(201).json(newClass);
  } catch (err) {
    console.error('Add class error:', err);
    res.status(500).json({ error: 'Failed to add class.' });
  }
});

// PUT edit class (with explicit 404 vs 403 separation)
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { subject, teacher, room, day_of_week, start_time, end_time, class_date, repeat_type, event_type } = req.body;

    // Check if class exists globally
    const existing = db.prepare('SELECT user_id FROM timetable_classes WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Class not found.' });
    }

    // Check ownership
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You do not own this class.' });
    }

    if (!subject || !subject.trim() || !start_time || !end_time) {
      return res.status(400).json({ error: 'Subject, start time, and end time are required.' });
    }

    if (!isValidTimeRange(start_time, end_time)) {
      return res.status(400).json({ error: 'Start time must be before end time.' });
    }

    let calculatedDayOfWeek = day_of_week !== undefined ? parseInt(day_of_week, 10) : 1;
    if (class_date) {
      const parts = class_date.split('-');
      if (parts.length === 3) {
        const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
        calculatedDayOfWeek = dObj.getDay();
      }
    }

    const stmt = db.prepare(`
      UPDATE timetable_classes
      SET subject = ?, teacher = ?, room = ?, day_of_week = ?, start_time = ?, end_time = ?, class_date = ?, repeat_type = ?, event_type = ?
      WHERE id = ? AND user_id = ?
    `);

    stmt.run(
      subject.trim(),
      (teacher || '').trim(),
      (room || '').trim(),
      calculatedDayOfWeek,
      start_time.trim(),
      end_time.trim(),
      (class_date || '').trim(),
      repeat_type || 'NONE',
      event_type || 'class',
      id,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM timetable_classes WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    console.error('Update class error:', err);
    res.status(500).json({ error: 'Failed to update class.' });
  }
});

// DELETE class (with explicit 404 vs 403 separation)
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if class exists globally
    const existing = db.prepare('SELECT user_id FROM timetable_classes WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Class not found.' });
    }

    // Check ownership
    if (existing.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You do not own this class.' });
    }

    db.prepare('DELETE FROM timetable_classes WHERE id = ? AND user_id = ?').run(id, req.user.id);
    res.json({ message: 'Class deleted successfully.', id });
  } catch (err) {
    console.error('Delete class error:', err);
    res.status(500).json({ error: 'Failed to delete class.' });
  }
});

module.exports = router;
