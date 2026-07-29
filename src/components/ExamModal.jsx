import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { X } from 'lucide-react';

const EXAM_TYPES = ['Midterm', 'Final', 'Internal', 'Practical', 'Viva', 'Assignment', 'Other'];

export const ExamModal = ({ isOpen, onClose, onSaved, initialExam = null }) => {
  const { token } = useAuth();
  const [subject, setSubject] = useState('');
  const [examName, setExamName] = useState('');
  const [examType, setExamType] = useState('Final');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('09:00');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialExam) {
      setSubject(initialExam.subject || '');
      setExamName(initialExam.exam_name || initialExam.subject || '');
      setExamType(initialExam.exam_type || 'Final');
      setExamDate(initialExam.exam_date || '');
      setExamTime(initialExam.exam_time || '09:00');
      setRoom(initialExam.room || '');
      setNotes(initialExam.notes || '');
    } else {
      setSubject('');
      setExamName('');
      setExamType('Final');
      const todayStr = new Date().toISOString().split('T')[0];
      setExamDate(todayStr);
      setExamTime('09:00');
      setRoom('');
      setNotes('');
    }
    setError('');
  }, [initialExam, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!subject.trim() || !examDate) {
      setError('Subject / Exam Name and Exam Date are required.');
      return;
    }

    try {
      setLoading(true);
      const endpoint = initialExam ? `/api/exams/${initialExam.id}` : '/api/exams';
      const method = initialExam ? 'PUT' : 'POST';

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          subject: subject.trim(),
          exam_name: (examName || subject).trim(),
          exam_type: examType,
          exam_date: examDate,
          exam_time: examTime,
          room: room.trim(),
          notes: notes.trim(),
          status: initialExam ? initialExam.status : 'Awaiting Result'
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save exam');

      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>
            {initialExam ? 'Edit Academic Exam Milestone' : 'Anchor New Exam Milestone'}
          </h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div style={{ backgroundColor: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#EF4444', padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: 13, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Subject / Exam Name *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Database Systems, Linear Algebra"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (!initialExam) setExamName(e.target.value);
              }}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Exam Type</label>
              <select
                className="form-select"
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
              >
                {EXAM_TYPES.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Exam Date *</label>
              <input
                type="date"
                className="form-input"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Exam Time (Optional)</label>
              <input
                type="time"
                className="form-input"
                value={examTime}
                onChange={(e) => setExamTime(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Room / Location (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Hall B, Room 204"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 24 }}>
            <label className="form-label">Notes / Topics (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Units 1-4, Non-programmable calculator allowed"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Saving...' : (initialExam ? 'Update Exam' : 'Save Exam Milestone')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
