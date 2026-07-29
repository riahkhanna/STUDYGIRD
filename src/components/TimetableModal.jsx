import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { X } from 'lucide-react';

const DAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
];

export const TimetableModal = ({ isOpen, onClose, onSaved, initialClass = null }) => {
  const { token } = useAuth();
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialClass) {
      setSubject(initialClass.subject || '');
      setTeacher(initialClass.teacher || '');
      setRoom(initialClass.room || '');
      setDayOfWeek(initialClass.day_of_week !== undefined ? initialClass.day_of_week : 1);
      setStartTime(initialClass.start_time || '09:00');
      setEndTime(initialClass.end_time || '10:30');
    } else {
      setSubject('');
      setTeacher('');
      setRoom('');
      setDayOfWeek(1);
      setStartTime('09:00');
      setEndTime('10:30');
    }
    setError('');
  }, [initialClass, isOpen]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialClass && initialClass.id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!subject.trim()) {
      setError('Subject name cannot be empty.');
      return;
    }

    if (!startTime || !endTime) {
      setError('Start time and end time are required.');
      return;
    }

    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    if (endMins <= startMins) {
      setError('Start time must be before end time.');
      return;
    }

    try {
      setLoading(true);
      const url = isEditing ? `/api/timetable/${initialClass.id}` : '/api/timetable';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          subject: subject.trim(),
          teacher: teacher.trim(),
          room: room.trim(),
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save class');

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
            {isEditing ? 'Edit Class' : 'Anchor New Class'}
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
            <label className="form-label">Subject Name *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Mathematics, Physics II"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Instructor / Teacher (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Dr. Miller"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Room / Location (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Hall B, R-204"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Day of Week</label>
            <select
              className="form-select"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(parseInt(e.target.value, 10))}
            >
              {DAYS.map(d => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 24 }}>
            <div className="form-group">
              <label className="form-label">Start Time</label>
              <input
                type="time"
                className="form-input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">End Time</label>
              <input
                type="time"
                className="form-input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Saving...' : (isEditing ? 'Update Class' : 'Save to Timetable')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
