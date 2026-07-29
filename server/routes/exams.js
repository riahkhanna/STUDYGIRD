const express = require('express');
const { randomUUID } = require('crypto');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// GET all exams for authenticated user
router.get('/', (req, res) => {
  try {
    const exams = db.prepare(`
      SELECT * FROM exams
      WHERE user_id = ?
      ORDER BY exam_date ASC, exam_time ASC
    `).all(req.user.id);
    res.json(exams);
  } catch (err) {
    console.error('Get exams error:', err);
    res.status(500).json({ error: 'Failed to load exams.' });
  }
});

// POST create new exam milestone
router.post('/', (req, res) => {
  try {
    const { subject, exam_name, exam_type, exam_date, exam_time, room, notes } = req.body;

    if (!subject || !subject.trim() || !exam_date) {
      return res.status(400).json({ error: 'Subject / Exam Name and Exam Date are required.' });
    }

    const examId = randomUUID();
    const stmt = db.prepare(`
      INSERT INTO exams (id, user_id, subject, exam_name, exam_type, exam_date, exam_time, room, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Awaiting Result')
    `);

    stmt.run(
      examId,
      req.user.id,
      subject.trim(),
      (exam_name || subject).trim(),
      exam_type || 'Final',
      exam_date.trim(),
      (exam_time || '09:00').trim(),
      (room || '').trim(),
      (notes || '').trim()
    );

    const newExam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    res.status(201).json(newExam);
  } catch (err) {
    console.error('Create exam error:', err);
    res.status(500).json({ error: 'Failed to create exam.' });
  }
});

// PUT edit exam
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { subject, exam_name, exam_type, exam_date, exam_time, room, notes, status } = req.body;

    const existing = db.prepare('SELECT id FROM exams WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Exam not found or access denied.' });
    }

    if (!subject || !subject.trim() || !exam_date) {
      return res.status(400).json({ error: 'Subject / Exam Name and Exam Date are required.' });
    }

    const stmt = db.prepare(`
      UPDATE exams
      SET subject = ?, exam_name = ?, exam_type = ?, exam_date = ?, exam_time = ?, room = ?, notes = ?, status = ?
      WHERE id = ? AND user_id = ?
    `);

    stmt.run(
      subject.trim(),
      (exam_name || subject).trim(),
      exam_type || 'Final',
      exam_date.trim(),
      (exam_time || '09:00').trim(),
      (room || '').trim(),
      (notes || '').trim(),
      status || 'Awaiting Result',
      id,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM exams WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    console.error('Update exam error:', err);
    res.status(500).json({ error: 'Failed to update exam.' });
  }
});

// PATCH update user-controlled exam result status ('Awaiting Result', 'Passed', 'Failed', 'Completed')
router.patch('/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const existing = db.prepare('SELECT id FROM exams WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Exam not found or access denied.' });
    }

    db.prepare('UPDATE exams SET status = ? WHERE id = ? AND user_id = ?').run(status || 'Awaiting Result', id, req.user.id);

    const updated = db.prepare('SELECT * FROM exams WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    console.error('Update exam status error:', err);
    res.status(500).json({ error: 'Failed to update exam status.' });
  }
});

// DELETE exam
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare('DELETE FROM exams WHERE id = ? AND user_id = ?').run(id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Exam not found or access denied.' });
    }

    res.json({ message: 'Exam deleted successfully.', id });
  } catch (err) {
    console.error('Delete exam error:', err);
    res.status(500).json({ error: 'Failed to delete exam.' });
  }
});

module.exports = router;
