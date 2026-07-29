const express = require('express');
const { randomUUID } = require('crypto');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// GET all tasks for authenticated user
router.get('/', (req, res) => {
  try {
    const tasks = db.prepare(`
      SELECT * FROM tasks
      WHERE user_id = ?
      ORDER BY due_date ASC, due_time ASC, created_at DESC
    `).all(req.user.id);
    res.json(tasks);
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ error: 'Failed to load tasks.' });
  }
});

// POST create new task
router.post('/', (req, res) => {
  try {
    const { title, description, due_date, due_time, priority, category, status } = req.body;

    if (!title || !title.trim() || !due_date) {
      return res.status(400).json({ error: 'Task title and due date are required.' });
    }

    const taskId = randomUUID();
    const taskStatus = status || 'Pending';
    const isCompleted = taskStatus === 'Completed' ? 1 : 0;

    const stmt = db.prepare(`
      INSERT INTO tasks (id, user_id, title, description, due_date, due_time, priority, category, status, is_completed)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      taskId,
      req.user.id,
      title.trim(),
      (description || '').trim(),
      due_date.trim(),
      (due_time || '').trim(),
      priority || 'Medium',
      category || 'Assignment',
      taskStatus,
      isCompleted
    );

    const newTask = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    res.status(201).json(newTask);
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

// PUT edit task
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, due_date, due_time, priority, category, status } = req.body;

    const existing = db.prepare('SELECT id FROM tasks WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found or access denied.' });
    }

    if (!title || !title.trim() || !due_date) {
      return res.status(400).json({ error: 'Task title and due date are required.' });
    }

    const taskStatus = status || 'Pending';
    const isCompleted = taskStatus === 'Completed' ? 1 : 0;

    const stmt = db.prepare(`
      UPDATE tasks
      SET title = ?, description = ?, due_date = ?, due_time = ?, priority = ?, category = ?, status = ?, is_completed = ?
      WHERE id = ? AND user_id = ?
    `);

    stmt.run(
      title.trim(),
      (description || '').trim(),
      due_date.trim(),
      (due_time || '').trim(),
      priority || 'Medium',
      category || 'Assignment',
      taskStatus,
      isCompleted,
      id,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

// PATCH update task status ('Pending', 'In Progress', 'Completed')
router.patch('/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found or access denied.' });
    }

    const isCompleted = status === 'Completed' ? 1 : 0;
    db.prepare('UPDATE tasks SET status = ?, is_completed = ? WHERE id = ? AND user_id = ?').run(status, isCompleted, id, req.user.id);

    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    console.error('Update task status error:', err);
    res.status(500).json({ error: 'Failed to update task status.' });
  }
});

// DELETE task
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const result = db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Task not found or access denied.' });
    }

    res.json({ message: 'Task deleted successfully.', id });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

module.exports = router;
