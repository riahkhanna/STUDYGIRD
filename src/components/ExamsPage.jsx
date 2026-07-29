import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { 
  Award, Plus, Edit2, Trash2, Calendar, Clock, MapPin, Sparkles, Play, ChevronLeft, ChevronRight
} from 'lucide-react';
import { ExamModal } from './ExamModal';

export const ExamsPage = ({ onNavigateToFocus }) => {
  const { token } = useAuth();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState(null);

  // Month Calendar State
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(null);

  const [now, setNow] = useState(new Date());

  // Update timer every second for accurate countdown (Days : Hours : Minutes : Seconds)
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (token) loadExams();
  }, [token]);

  const loadExams = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/exams`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setExams(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load exams:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (examId, newStatus) => {
    try {
      setExams(prev => prev.map(e => e.id === examId ? { ...e, status: newStatus } : e));

      const res = await fetch(`${API_BASE}/api/exams/${examId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (!res.ok) loadExams();
    } catch (err) {
      console.error('Update status error:', err);
      loadExams();
    }
  };

  const handleDelete = async (id, subjectName) => {
    const confirmDelete = window.confirm(`Permanently remove "${subjectName}" exam date from your horizon?`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(`${API_BASE}/api/exams/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        setExams(prev => prev.filter(e => e.id !== id));
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete exam');
      }
    } catch (err) {
      console.error('Delete exam error:', err);
    }
  };

  const getExamTimeData = (examDateStr, examTimeStr) => {
    if (!examDateStr) return { isPast: false, isToday: false, days: 0, hours: 0, mins: 0, secs: 0 };
    
    const datePart = examDateStr.split('T')[0];
    const timePart = examTimeStr ? examTimeStr.slice(0, 5) : '09:00';
    const examDateObj = new Date(`${datePart}T${timePart}:00`);

    if (isNaN(examDateObj.getTime())) {
      return { isPast: false, isToday: false, days: 0, hours: 0, mins: 0, secs: 0 };
    }

    const diffMs = examDateObj.getTime() - now.getTime();

    if (diffMs <= 0) {
      return { isPast: true, isToday: false, days: 0, hours: 0, mins: 0, secs: 0 };
    }

    const todayStr = now.toISOString().split('T')[0];
    const isToday = datePart === todayStr;

    const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    const hours = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)));
    const mins = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));
    const secs = Math.max(0, Math.floor((diffMs % (1000 * 60)) / 1000));

    return { isPast: false, isToday, days, hours, mins, secs };
  };

  const safeFormatDate = (dateStr) => {
    if (!dateStr) return 'No Date';
    try {
      const parts = dateStr.split('T')[0].split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
        }
      }
      return dateStr;
    } catch (e) {
      return dateStr;
    }
  };

  const formatDateKey = (d) => {
    if (!d || isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Sort Exams Safely
  const sortedExams = [...exams].sort((a, b) => {
    const timeA = a.exam_date ? new Date(`${a.exam_date.split('T')[0]}T${a.exam_time || '09:00'}:00`).getTime() : 0;
    const timeB = b.exam_date ? new Date(`${b.exam_date.split('T')[0]}T${b.exam_time || '09:00'}:00`).getTime() : 0;
    return timeA - timeB;
  });

  // Upcoming vs Past Exams based on exact current timestamp
  const upcomingExams = sortedExams.filter(e => {
    if (!e.exam_date) return false;
    const examTimeObj = new Date(`${e.exam_date.split('T')[0]}T${e.exam_time || '09:00'}:00`);
    return examTimeObj.getTime() >= now.getTime();
  });

  const pastExams = sortedExams.filter(e => {
    if (!e.exam_date) return false;
    const examTimeObj = new Date(`${e.exam_date.split('T')[0]}T${e.exam_time || '09:00'}:00`);
    return examTimeObj.getTime() < now.getTime();
  });

  const nextExam = upcomingExams.length > 0 ? upcomingExams[0] : null;
  const nextExamTimeData = nextExam ? getExamTimeData(nextExam.exam_date, nextExam.exam_time) : null;

  // Mini Month Calendar Generator
  const generateMonthGrid = () => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    let startDay = firstDayOfMonth.getDay() - 1;
    if (startDay < 0) startDay = 6;

    const daysInMonth = lastDayOfMonth.getDate();
    const cells = [];

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({ date: d, isCurrentMonth: false });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, isCurrentMonth: true });
    }

    const totalCells = Math.ceil(cells.length / 7) * 7;
    for (let day = 1; cells.length < totalCells; day++) {
      const d = new Date(year, month + 1, day);
      cells.push({ date: d, isCurrentMonth: false });
    }

    return cells;
  };

  const monthGrid = generateMonthGrid();
  const monthName = calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const getUrgencyColor = (days) => {
    if (days <= 3) return '#EF4444';
    if (days <= 7) return 'var(--accent-amber)';
    return 'var(--accent-teal)';
  };

  const padZero = (n) => (n < 10 ? `0${n}` : `${n}`);

  if (loading) {
    return (
      <div className="cinematic-dashboard-container" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div style={{ color: 'var(--text-secondary)', fontSize: 16 }}>Loading your exam horizon...</div>
      </div>
    );
  }

  return (
    <div className="cinematic-dashboard-container" style={{ gap: 28 }}>
      {/* TOP HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: 'var(--accent-amber)', marginBottom: 6, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            <span>ACADEMIC DEADLINE COMMAND CENTER</span>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)' }}>Your Exam Horizon</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
            {upcomingExams.length > 0 
              ? `${upcomingExams.length} upcoming exam ${upcomingExams.length === 1 ? 'beacon' : 'beacons'} tracked on your horizon.`
              : 'Your horizon is clear. Add your exam dates to track deadlines and countdowns.'}
          </p>
        </div>

        <button className="btn-primary" onClick={() => { setEditingExam(null); setIsModalOpen(true); }}>
          <Plus size={16} />
          <span>Add Exam</span>
        </button>
      </div>

      {/* MAIN WORKSPACE OR INTENTIONAL EMPTY STATE */}
      {exams.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          
          {/* NEXT EXAM HERO BEACON */}
          {nextExam && nextExamTimeData && (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: `1px solid ${getUrgencyColor(nextExamTimeData.days)}`,
              borderRadius: 'var(--radius-lg)',
              padding: 32,
              boxShadow: 'var(--shadow-lg)',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <div style={{
                position: 'absolute',
                top: -30,
                right: -30,
                width: 240,
                height: 240,
                background: `radial-gradient(circle, ${getUrgencyColor(nextExamTimeData.days)}22 0%, transparent 70%)`,
                pointerEvents: 'none',
                opacity: 0.8
              }} />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: getUrgencyColor(nextExamTimeData.days),
                  backgroundColor: `${getUrgencyColor(nextExamTimeData.days)}18`,
                  padding: '3px 10px',
                  borderRadius: 'var(--radius-sm)',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase'
                }}>
                  NEXT EXAM BEACON • {nextExam.exam_type || 'Final'}
                </span>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => { setEditingExam(nextExam); setIsModalOpen(true); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                    <Edit2 size={16} />
                  </button>
                  <button onClick={() => handleDelete(nextExam.id, nextExam.subject)} style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24 }}>
                <div>
                  <h2 style={{ fontSize: 34, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
                    {nextExam.subject}
                  </h2>
                  <div style={{ fontSize: 16, color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {nextExam.exam_name}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 16, flexWrap: 'wrap', fontSize: 14, color: 'var(--text-secondary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Calendar size={16} color="var(--accent-amber)" />
                      <span>{safeFormatDate(nextExam.exam_date)}</span>
                    </div>
                    {nextExam.exam_time && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={16} color="var(--accent-teal)" />
                        <span>{nextExam.exam_time}</span>
                      </div>
                    )}
                    {nextExam.room && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={16} color="var(--accent-mint)" />
                        <span>Room: {nextExam.room}</span>
                      </div>
                    )}
                  </div>

                  {nextExam.notes && (
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 10, fontStyle: 'italic' }}>
                      Notes: {nextExam.notes}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                    {onNavigateToFocus && (
                      <button
                        className="btn-primary"
                        onClick={() => onNavigateToFocus('focus', nextExam.subject)}
                      >
                        <Play size={15} />
                        <span>Start Focus Session</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* LIVE COUNTDOWN BEACON (Days : Hours : Minutes : Seconds) */}
                <div style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: `1px solid ${getUrgencyColor(nextExamTimeData.days)}`,
                  borderRadius: 'var(--radius-md)',
                  padding: '20px 24px',
                  textAlign: 'center',
                  minWidth: 260
                }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: getUrgencyColor(nextExamTimeData.days), letterSpacing: '0.08em', marginBottom: 8 }}>
                    LIVE COUNTDOWN BEACON
                  </div>

                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: getUrgencyColor(nextExamTimeData.days) }}>{padZero(nextExamTimeData.days)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase' }}>DAYS</div>
                    </div>
                    <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: getUrgencyColor(nextExamTimeData.days) }}>{padZero(nextExamTimeData.hours)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase' }}>HRS</div>
                    </div>
                    <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: getUrgencyColor(nextExamTimeData.days) }}>{padZero(nextExamTimeData.mins)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase' }}>MINS</div>
                    </div>
                    <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: getUrgencyColor(nextExamTimeData.days) }}>{padZero(nextExamTimeData.secs)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase' }}>SECS</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MAIN TWO-COLUMN SPLIT: UPCOMING EXAMS LIST + COMPACT MONTH CALENDAR */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr minmax(280px, 320px)', gap: 24, alignItems: 'start' }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 14 }}>
                All Upcoming Exam Milestones ({upcomingExams.length})
              </div>

              {upcomingExams.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {upcomingExams.map((exam) => {
                    const timeData = getExamTimeData(exam.exam_date, exam.exam_time);
                    const color = getUrgencyColor(timeData.days);

                    return (
                      <div
                        key={exam.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '16px 20px',
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-subtle)',
                          borderLeft: `4px solid ${color}`,
                          borderRadius: 'var(--radius-md)'
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{exam.subject}</span>
                            <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', color }}>
                              {exam.exam_type || 'Final'}
                            </span>
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                            {exam.exam_date} {exam.exam_time ? `at ${exam.exam_time}` : ''} {exam.room ? `• Room ${exam.room}` : ''}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color, backgroundColor: `${color}18`, padding: '4px 10px', borderRadius: 'var(--radius-sm)' }}>
                            {timeData.days > 0 ? `${timeData.days}d ${padZero(timeData.hours)}h left` : `${padZero(timeData.hours)}h ${padZero(timeData.mins)}m left`}
                          </span>

                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => { setEditingExam(exam); setIsModalOpen(true); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                              <Edit2 size={15} />
                            </button>
                            <button onClick={() => handleDelete(exam.id, exam.subject)} style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                  No upcoming exams scheduled.
                </div>
              )}
            </div>

            {/* COMPACT EXAM MONTH CALENDAR */}
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 16
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {monthName}
                </span>

                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 2 }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 2 }}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                {monthGrid.map((cell, idx) => {
                  const dateStr = formatDateKey(cell.date);
                  const dateExams = exams.filter(e => e.exam_date === dateStr);
                  const isSelected = selectedCalendarDate && formatDateKey(selectedCalendarDate) === dateStr;

                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedCalendarDate(cell.date)}
                      style={{
                        height: 34,
                        borderRadius: 'var(--radius-sm)',
                        border: isSelected ? '1px solid var(--accent-amber)' : '1px solid transparent',
                        backgroundColor: isSelected ? 'var(--accent-amber-subtle)' : 'transparent',
                        color: cell.isCurrentMonth ? 'var(--text-primary)' : 'var(--text-muted)',
                        fontSize: 11,
                        fontWeight: dateExams.length > 0 ? 800 : 500,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative'
                      }}
                    >
                      <span>{cell.date.getDate()}</span>
                      {dateExams.length > 0 && (
                        <span style={{ fontSize: 9, color: 'var(--accent-teal)', position: 'absolute', bottom: 1 }}>◆</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedCalendarDate && (
                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: 'var(--accent-amber)', marginBottom: 4 }}>
                    Exams on {formatDateKey(selectedCalendarDate)}:
                  </div>
                  {exams.filter(e => e.exam_date === formatDateKey(selectedCalendarDate)).map(e => (
                    <div key={e.id} style={{ color: 'var(--text-primary)', marginTop: 2 }}>
                      • {e.subject} ({e.exam_type || 'Exam'})
                    </div>
                  ))}
                  {exams.filter(e => e.exam_date === formatDateKey(selectedCalendarDate)).length === 0 && (
                    <div style={{ color: 'var(--text-muted)' }}>No exams scheduled for this date.</div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* PAST EXAMS SECTION */}
          {pastExams.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-muted)', marginBottom: 14, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Past Exams — User Controlled Status ({pastExams.length})
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pastExams.map((exam) => (
                  <div
                    key={exam.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '14px 20px',
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-md)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{exam.subject} ({exam.exam_type || 'Final'})</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Conducted on {exam.exam_date} {exam.room ? `• Room ${exam.room}` : ''}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <select
                        className="form-select"
                        value={exam.status || 'Awaiting Result'}
                        onChange={(e) => handleUpdateStatus(exam.id, e.target.value)}
                        style={{ padding: '4px 10px', fontSize: 12, fontWeight: 700, width: 140 }}
                      >
                        <option value="Awaiting Result">Awaiting Result</option>
                        <option value="Passed">Passed</option>
                        <option value="Failed">Failed</option>
                        <option value="Completed">Completed</option>
                      </select>

                      <button onClick={() => { setEditingExam(exam); setIsModalOpen(true); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }} title="Edit Exam">
                        <Edit2 size={14} />
                      </button>

                      <button onClick={() => handleDelete(exam.id, exam.subject)} style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }} title="Delete Exam">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      ) : (
        /* INTENTIONAL EMPTY STATE */
        <div className="horizon-empty-state" style={{ padding: '80px 20px', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)' }}>
          <Award size={48} color="var(--accent-amber)" />
          <div className="empty-title" style={{ fontSize: 24, fontWeight: 800, marginTop: 12 }}>Your exam horizon is clear</div>
          <div className="empty-desc" style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 460, marginTop: 6 }}>
            Add your first exam to start tracking deadlines, countdowns, and preparation.
          </div>
          <button className="btn-primary" onClick={() => { setEditingExam(null); setIsModalOpen(true); }} style={{ marginTop: 16 }}>
            <Plus size={16} />
            <span>+ Add Your First Exam</span>
          </button>
        </div>
      )}

      <ExamModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={loadExams}
        initialExam={editingExam}
      />
    </div>
  );
};
