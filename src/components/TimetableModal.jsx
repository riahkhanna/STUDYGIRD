import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { X, Calendar as CalendarIcon, Award, Clock } from 'lucide-react';

const getLocalDateStr = (dObj) => {
  const d = new Date(dObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const TimetableModal = ({ isOpen, onClose, onSaved, initialClass = null }) => {
  const { token } = useAuth();
  
  // Event Type Selector: 'class' | 'exam'
  const [eventType, setEventType] = useState('class');

  // Shared / Class Fields
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [classDate, setClassDate] = useState(() => getLocalDateStr(new Date()));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [repeatType, setRepeatType] = useState('NONE'); // 'NONE' (default, does not repeat) | 'WEEKLY'

  // Exam Fields
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState(() => getLocalDateStr(new Date()));
  const [examTime, setExamTime] = useState('10:00');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialClass) {
      if (initialClass.event_type === 'exam' || initialClass.exam_date) {
        setEventType('exam');
        setSubject(initialClass.subject || '');
        setExamName(initialClass.exam_name || initialClass.subject || '');
        setExamDate(initialClass.exam_date || getLocalDateStr(new Date()));
        setExamTime(initialClass.exam_time || '10:00');
        setRoom(initialClass.room || '');
        setNotes(initialClass.notes || '');
      } else {
        setEventType('class');
        setSubject(initialClass.subject || '');
        setRoom(initialClass.room || '');
        setClassDate(initialClass.class_date || getLocalDateStr(new Date()));
        setStartTime(initialClass.start_time || '09:00');
        setEndTime(initialClass.end_time || '10:30');
        setRepeatType(initialClass.repeat_type || 'NONE');
      }
    } else {
      setEventType('class');
      setSubject('');
      setRoom('');
      const todayStr = getLocalDateStr(new Date());
      setClassDate(todayStr);
      setStartTime('09:00');
      setEndTime('10:30');
      setRepeatType('NONE');
      setExamName('');
      setExamDate(todayStr);
      setExamTime('10:00');
      setNotes('');
    }
    setError('');
  }, [initialClass, isOpen]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialClass && initialClass.id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!subject.trim()) {
      setError('Subject name is required.');
      return;
    }

    try {
      setLoading(true);

      if (eventType === 'class') {
        if (!startTime || !endTime || !classDate) {
          setError('Class date, start time, and end time are required.');
          setLoading(false);
          return;
        }

        const [startH, startM] = startTime.split(':').map(Number);
        const [endH, endM] = endTime.split(':').map(Number);
        if ((endH * 60 + endM) <= (startH * 60 + startM)) {
          setError('Start time must be before end time.');
          setLoading(false);
          return;
        }

        const parts = classDate.split('-');
        const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
        const dayOfWeek = dObj.getDay();

        const endpoint = isEditing ? `/api/timetable/${initialClass.id}` : '/api/timetable';
        const method = isEditing ? 'PUT' : 'POST';

        const res = await fetch(`${API_BASE}${endpoint}`, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            subject: subject.trim(),
            room: room.trim(),
            day_of_week: dayOfWeek,
            start_time: startTime,
            end_time: endTime,
            class_date: classDate,
            repeat_type: repeatType,
            event_type: 'class'
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save class');

      } else {
        // EXAM EVENT
        if (!examDate || !examTime) {
          setError('Exam date and exam time are required.');
          setLoading(false);
          return;
        }

        const endpoint = isEditing ? `/api/exams/${initialClass.id}` : '/api/exams';
        const method = isEditing ? 'PUT' : 'POST';

        const res = await fetch(`${API_BASE}${endpoint}`, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            subject: subject.trim(),
            exam_name: (examName || subject).trim(),
            exam_type: 'Final',
            exam_date: examDate,
            exam_time: examTime,
            room: room.trim(),
            notes: notes.trim(),
            status: 'Awaiting Result'
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save exam');
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ backdropFilter: 'blur(12px)', backgroundColor: 'rgba(11, 15, 23, 0.8)' }}>
      <div className="modal-content" style={{ maxWidth: 480 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
            {isEditing ? 'Edit Academic Event' : 'Add Academic Event'}
          </h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {/* 1. What are you adding? (Class vs Exam Selector) */}
        {!isEditing && (
          <div style={{ marginBottom: 20 }}>
            <label className="form-label" style={{ fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 8 }}>
              What are you adding?
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                className={`nav-link ${eventType === 'class' ? 'active' : ''}`}
                onClick={() => setEventType('class')}
                style={{ flex: 1, justifyContent: 'center', padding: '10px 14px', borderRadius: 'var(--radius-md)', border: eventType === 'class' ? '2px solid var(--accent-amber)' : '1px solid var(--border-subtle)' }}
              >
                <span style={{ color: '#F59E0B' }}>🟡</span>
                <span style={{ fontWeight: 700 }}>Class</span>
              </button>

              <button
                type="button"
                className={`nav-link ${eventType === 'exam' ? 'active' : ''}`}
                onClick={() => setEventType('exam')}
                style={{ flex: 1, justifyContent: 'center', padding: '10px 14px', borderRadius: 'var(--radius-md)', border: eventType === 'exam' ? '2px solid var(--accent-teal)' : '1px solid var(--border-subtle)' }}
              >
                <span style={{ color: '#10B981' }}>🟢</span>
                <span style={{ fontWeight: 700 }}>Exam</span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#EF4444', padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: 13, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* CLASS FORM */}
          {eventType === 'class' && (
            <>
              <div className="form-group">
                <label className="form-label">Subject / Class Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Mathematics 101"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Class Date *</label>
                <input
                  type="date"
                  className="form-input"
                  value={classDate}
                  onChange={(e) => setClassDate(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label">Start Time *</label>
                  <input
                    type="time"
                    className="form-input"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">End Time *</label>
                  <input
                    type="time"
                    className="form-input"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Room / Location (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Science Hall 302"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 24 }}>
                <label className="form-label">Repeat Schedule</label>
                <select
                  className="form-select"
                  value={repeatType}
                  onChange={(e) => setRepeatType(e.target.value)}
                >
                  <option value="NONE">Does not repeat (One-time event on exact date)</option>
                  <option value="WEEKLY">Every week (Weekly recurring class)</option>
                </select>
              </div>
            </>
          )}

          {/* EXAM FORM */}
          {eventType === 'exam' && (
            <>
              <div className="form-group">
                <label className="form-label">Subject / Exam Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Physics Midterm"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setExamName(e.target.value);
                  }}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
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

                <div className="form-group">
                  <label className="form-label">Exam Time *</label>
                  <input
                    type="time"
                    className="form-input"
                    value={examTime}
                    onChange={(e) => setExamTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Room (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Hall B"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 24 }}>
                <label className="form-label">Notes / Instructions (Optional)</label>
                <textarea
                  className="form-input"
                  placeholder="e.g. Bring calculator and student ID..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Saving...' : (isEditing ? 'Update Event' : `Add ${eventType === 'class' ? 'Class' : 'Exam'}`)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
