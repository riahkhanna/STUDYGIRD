import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Plus, Edit2, Trash2, Download, Calendar as CalendarIcon, Clock, 
  ChevronLeft, ChevronRight, LayoutGrid, ListFilter, Grid, Award, Play, Sparkles, BookOpen
} from 'lucide-react';
import { TimetableModal } from './TimetableModal';

const DAYS = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];

const HOURS = Array.from({ length: 15 }, (_, i) => i + 8); // 08:00 to 22:00

export const TimetablePage = ({ onTimetableUpdated, onNavigateToFocus }) => {
  const { user, token } = useAuth();
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('week'); // 'day' | 'week' | 'month'
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [prefilledData, setPrefilledData] = useState(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [classesRes, examsRes] = await Promise.all([
        fetch('/api/timetable', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/exams', { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (classesRes.ok) setClasses(await classesRes.json());
      if (examsRes.ok) setExams(await examsRes.json());
    } catch (err) {
      console.error('Failed to load academic schedule data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, subjectName) => {
    const confirmDelete = window.confirm(`Permanently remove "${subjectName}" from your timetable?`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/timetable/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        setClasses(prev => prev.filter(c => c.id !== id));
        if (onTimetableUpdated) onTimetableUpdated();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete class');
      }
    } catch (err) {
      console.error('Delete class failed:', err);
      alert('Network error while attempting to delete class.');
    }
  };

  const formatDateKey = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Check if a date has classes or exams
  const getDayEvents = (dateObj) => {
    const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon ...
    const dateStr = formatDateKey(dateObj);

    const dayClasses = classes.filter(c => c.day_of_week === dayOfWeek);
    const dayExams = exams.filter(e => e.exam_date === dateStr);

    return { classes: dayClasses, exams: dayExams };
  };

  // Mini Month Calendar Generator (Mon -> Sun 7 columns)
  const generateMonthGrid = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Convert JS Sunday = 0 to Monday = 0 format
    let startDay = firstDayOfMonth.getDay() - 1;
    if (startDay < 0) startDay = 6;

    const daysInMonth = lastDayOfMonth.getDate();
    const cells = [];

    // Previous month padding days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({ date: d, isCurrentMonth: false });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, isCurrentMonth: true });
    }

    // Next month padding days to fill 7 columns
    const totalCells = Math.ceil(cells.length / 7) * 7;
    for (let day = 1; cells.length < totalCells; day++) {
      const d = new Date(year, month + 1, day);
      cells.push({ date: d, isCurrentMonth: false });
    }

    return cells;
  };

  // Today at a glance metrics
  const selectedDayIndex = selectedDate.getDay();
  const selectedDateStr = formatDateKey(selectedDate);
  const selectedDayClasses = classes
    .filter(c => c.day_of_week === selectedDayIndex)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const selectedDayExams = exams.filter(e => e.exam_date === selectedDateStr);

  const calculateTotalHoursToday = () => {
    let totalMins = 0;
    selectedDayClasses.forEach(c => {
      const [startH, startM] = c.start_time.split(':').map(Number);
      const [endH, endM] = c.end_time.split(':').map(Number);
      totalMins += (endH - startH) * 60 + (endM - startM);
    });
    return (totalMins / 60).toFixed(1);
  };

  const getNextUpcomingClass = () => {
    if (selectedDate.toDateString() !== now.toDateString()) return null;
    const nowMins = now.getHours() * 60 + now.getMinutes();

    return selectedDayClasses.find(c => {
      const [startH, startM] = c.start_time.split(':').map(Number);
      return (startH * 60 + startM) > nowMins;
    });
  };

  const nextClass = getNextUpcomingClass();

  // PDF Export Engine
  const exportPDF = (type = 'weekly') => {
    const doc = new jsPDF();
    const userName = user?.name || 'Student';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text(`STUDYGRID — ${type.toUpperCase()} ACADEMIC SCHEDULE`, 14, 22);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Student Profile: ${userName}`, 14, 30);
    doc.text(`Generated: ${new Date().toLocaleDateString('en-US')}`, 14, 36);

    const tableRows = classes.map(c => [
      DAYS.find(d => d.value === c.day_of_week)?.label || 'Monday',
      `${c.start_time} - ${c.end_time}`,
      c.subject,
      c.teacher || '—',
      c.room || '—',
    ]);

    autoTable(doc, {
      startY: 44,
      head: [['Day of Week', 'Time Slot', 'Subject', 'Instructor', 'Room / Location']],
      body: tableRows,
      theme: 'grid',
      headStyles: { fillColor: [217, 119, 6], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 4 },
    });

    doc.save(`StudyGrid_${type.toUpperCase()}_Schedule_${userName.replace(/\s+/g, '_')}.pdf`);
  };

  const getBlockStyle = (startTimeStr, endTimeStr) => {
    const [startH, startM] = startTimeStr.split(':').map(Number);
    const [endH, endM] = endTimeStr.split(':').map(Number);

    const startMinutes = (startH - 8) * 60 + startM;
    const durationMinutes = (endH - startH) * 60 + (endM - startM);

    const top = Math.max(0, startMinutes);
    const height = Math.max(42, durationMinutes);

    return { top: `${top}px`, height: `${height}px` };
  };

  const monthGrid = generateMonthGrid();
  const monthName = currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="cinematic-dashboard-container" style={{ gap: 28 }}>
      {/* 1. TOP HEADER & GLOBAL ACTIONS */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: 'var(--accent-amber)', marginBottom: 6, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            <span>ACADEMIC PLANNING WORKSPACE</span>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)' }}>My Academic Schedule</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
            Organize classes, track exam milestones, and structure your complete study journey.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* View Mode Switcher */}
          <div style={{
            display: 'flex',
            backgroundColor: 'var(--bg-surface)',
            padding: 4,
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-subtle)'
          }}>
            <button
              className={`nav-link ${viewMode === 'day' ? 'active' : ''}`}
              onClick={() => setViewMode('day')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <ListFilter size={14} />
              <span>Day</span>
            </button>
            <button
              className={`nav-link ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <LayoutGrid size={14} />
              <span>Week</span>
            </button>
            <button
              className={`nav-link ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => setViewMode('month')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <Grid size={14} />
              <span>Month</span>
            </button>
          </div>

          {classes.length > 0 && (
            <button className="btn-secondary" onClick={() => exportPDF(viewMode)}>
              <Download size={15} />
              <span>Export PDF</span>
            </button>
          )}

          <button className="btn-primary" onClick={() => {
            setEditingClass(null);
            setPrefilledData({ day_of_week: selectedDayIndex, start_time: '09:00', end_time: '10:30' });
            setIsModalOpen(true);
          }}>
            <Plus size={16} />
            <span>Add Class</span>
          </button>
        </div>
      </div>

      {/* 2. TODAY AT A GLANCE CONTEXTUAL STRIP */}
      <div style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <CalendarIcon size={22} color="var(--accent-amber)" />
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
              {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {selectedDayClasses.length} {selectedDayClasses.length === 1 ? 'class' : 'classes'} scheduled • {calculateTotalHoursToday()} total academic hours
            </div>
          </div>
        </div>

        {nextClass ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, backgroundColor: 'var(--bg-canvas)', padding: '8px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
            <Clock size={16} color="var(--accent-teal)" />
            <div style={{ fontSize: 13 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Next Class: </span>
              <strong style={{ color: 'var(--text-primary)' }}>{nextClass.subject}</strong> at {nextClass.start_time}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {selectedDayClasses.length === 0 ? 'No classes scheduled for this day.' : 'All classes for today completed.'}
          </div>
        )}
      </div>

      {/* 3. MAIN WORKSPACE SPLIT (MINI MONTH CALENDAR ON LEFT + MAIN SCHEDULE ON RIGHT) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 320px) 1fr', gap: 24, alignItems: 'start' }}>
        
        {/* LEFT PANEL: COMPACT MINI MONTH CALENDAR */}
        <div style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}>
          {/* Month Header & Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
              {monthName}
            </span>

            <div style={{ display: 'flex', gap: 4 }}>
              <button
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}
                title="Previous Month"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                onClick={() => {
                  const today = new Date();
                  setCurrentMonth(today);
                  setSelectedDate(today);
                }}
                style={{ background: 'transparent', border: 'none', color: 'var(--accent-amber)', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: '0 6px' }}
              >
                Today
              </button>

              <button
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}
                title="Next Month"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* Weekday Column Labels */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
            {DAYS.map(d => (
              <div key={d.value}>{d.short}</div>
            ))}
          </div>

          {/* 7-Column Mini Month Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
            {monthGrid.map((cell, idx) => {
              const events = getDayEvents(cell.date);
              const isSelected = formatDateKey(cell.date) === formatDateKey(selectedDate);
              const isToday = formatDateKey(cell.date) === formatDateKey(now);

              return (
                <button
                  key={idx}
                  onClick={() => {
                    setSelectedDate(cell.date);
                  }}
                  style={{
                    height: 36,
                    borderRadius: 'var(--radius-sm)',
                    border: isSelected ? '1px solid var(--accent-amber)' : '1px solid transparent',
                    backgroundColor: isSelected
                      ? 'var(--accent-amber-subtle)'
                      : (isToday ? 'rgba(20, 184, 166, 0.12)' : 'transparent'),
                    color: cell.isCurrentMonth
                      ? (isSelected ? 'var(--accent-amber)' : (isToday ? 'var(--accent-teal)' : 'var(--text-primary)'))
                      : 'var(--text-muted)',
                    fontFamily: 'var(--font-display)',
                    fontSize: 12,
                    fontWeight: isSelected || isToday ? 800 : 500,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative'
                  }}
                >
                  <span>{cell.date.getDate()}</span>

                  {/* Class & Exam Dot Indicators */}
                  <div style={{ display: 'flex', gap: 3, position: 'absolute', bottom: 3 }}>
                    {events.classes.length > 0 && (
                      <span style={{ width: 4, height: 4, borderRadius: '50%', backgroundColor: 'var(--accent-amber)' }} />
                    )}
                    {events.exams.length > 0 && (
                      <span style={{ width: 4, height: 4, borderRadius: '50%', backgroundColor: 'var(--accent-teal)' }} />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', borderTop: '1px solid var(--border-subtle)', paddingTop: 12, fontSize: 11, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'var(--accent-amber)' }} />
              <span>Classes</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'var(--accent-teal)' }} />
              <span>Exams</span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: MAIN SCHEDULE WORKSPACE */}
        <div style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24,
          boxShadow: 'var(--shadow-md)'
        }}>

          {/* WEEK VIEW (7-COLUMN PLANNER) */}
          {viewMode === 'week' && (
            <div style={{ overflowX: 'auto' }}>
              <div style={{ minWidth: 850, position: 'relative' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '60px repeat(7, 1fr)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>TIME</div>
                  {DAYS.map(d => (
                    <div key={d.value} style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: d.value === selectedDayIndex ? 'var(--accent-amber)' : 'var(--text-primary)',
                      textAlign: 'center'
                    }}>
                      {d.label}
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '60px repeat(7, 1fr)', position: 'relative', height: 900 }}>
                  <div style={{ position: 'relative', height: 900 }}>
                    {HOURS.map(hour => (
                      <div key={hour} style={{ height: 60, fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: 4 }}>
                        {hour < 10 ? `0${hour}:00` : `${hour}:00`}
                      </div>
                    ))}
                  </div>

                  {DAYS.map(day => {
                    const dayClassList = classes.filter(c => c.day_of_week === day.value);
                    const isSelected = day.value === selectedDayIndex;

                    return (
                      <div key={day.value} style={{
                        position: 'relative',
                        height: 900,
                        borderLeft: '1px solid var(--border-subtle)',
                        backgroundColor: isSelected ? 'rgba(245, 158, 11, 0.02)' : 'transparent'
                      }}>
                        {HOURS.map(hour => (
                          <div key={hour} style={{ height: 60, borderTop: '1px solid var(--border-subtle)' }} />
                        ))}

                        {dayClassList.map(item => {
                          const blockStyle = getBlockStyle(item.start_time, item.end_time);
                          return (
                            <div
                              key={item.id}
                              style={{
                                position: 'absolute',
                                left: 3,
                                right: 3,
                                ...blockStyle,
                                backgroundColor: 'var(--bg-canvas)',
                                border: '1px solid var(--border-medium)',
                                borderLeft: '4px solid var(--accent-amber)',
                                borderRadius: 'var(--radius-sm)',
                                padding: 8,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                boxShadow: 'var(--shadow-sm)',
                                zIndex: 10,
                                overflow: 'hidden'
                              }}
                            >
                              <div>
                                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {item.subject}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                                  {item.room && `Room ${item.room}`}
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                                <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-teal)' }}>
                                  {item.start_time}-{item.end_time}
                                </span>

                                <div style={{ display: 'flex', gap: 4 }}>
                                  <button onClick={() => { setEditingClass(item); setPrefilledData(null); setIsModalOpen(true); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                                    <Edit2 size={12} />
                                  </button>
                                  <button onClick={() => handleDelete(item.id, item.subject)} style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* DAY VIEW (VERTICAL SINGLE DAY TIMELINE) */}
          {viewMode === 'day' && (
            <div style={{ maxWidth: 750, margin: '0 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)' }}>
                  {DAYS.find(d => d.value === selectedDayIndex)?.label}'s Detailed Schedule
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {selectedDayClasses.length} {selectedDayClasses.length === 1 ? 'Class' : 'Classes'} Scheduled
                </div>
              </div>

              {selectedDayExams.length > 0 && (
                <div style={{ marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedDayExams.map(ex => (
                    <div key={ex.id} style={{ padding: '10px 16px', backgroundColor: 'var(--accent-teal-subtle)', border: '1px solid var(--accent-teal)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Award size={18} color="var(--accent-teal)" />
                        <div>
                          <strong style={{ color: 'var(--accent-teal)', fontSize: 14 }}>{ex.subject}: {ex.exam_name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Time: {ex.exam_time} • Room {ex.room || 'TBA'}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-teal)', textTransform: 'uppercase' }}>Exam Milestone</span>
                    </div>
                  ))}
                </div>
              )}

              {selectedDayClasses.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {selectedDayClasses.map(item => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '18px 24px',
                        backgroundColor: 'var(--bg-canvas)',
                        borderLeft: '4px solid var(--accent-amber)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-medium)',
                        boxShadow: 'var(--shadow-sm)'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{item.subject}</div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                          {item.teacher && `Prof. ${item.teacher}`} {item.room && ` • Room ${item.room}`}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 800, color: 'var(--accent-teal)' }}>
                          {item.start_time} - {item.end_time}
                        </span>

                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            onClick={() => {
                              if (onNavigateToFocus) onNavigateToFocus('focus', item.subject);
                            }}
                            style={{
                              backgroundColor: 'var(--accent-amber-subtle)',
                              color: 'var(--accent-amber)',
                              border: '1px solid var(--accent-amber)',
                              padding: '6px 12px',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            <Play size={12} />
                            <span>FOCUS</span>
                          </button>

                          <button onClick={() => { setEditingClass(item); setPrefilledData(null); setIsModalOpen(true); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                            <Edit2 size={16} />
                          </button>

                          <button onClick={() => handleDelete(item.id, item.subject)} style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
                  No classes scheduled for {DAYS.find(d => d.value === selectedDayIndex)?.label}.
                </div>
              )}
            </div>
          )}

          {/* MONTH VIEW (FULL 7-COLUMN MONTH GRID) */}
          {viewMode === 'month' && (
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 16 }}>
                Full Monthly Calendar Overview — {monthName}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                {DAYS.map(d => (
                  <div key={d.value} style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', paddingBottom: 6 }}>
                    {d.label}
                  </div>
                ))}

                {monthGrid.map((cell, idx) => {
                  const events = getDayEvents(cell.date);
                  const isSelected = formatDateKey(cell.date) === formatDateKey(selectedDate);
                  const isToday = formatDateKey(cell.date) === formatDateKey(now);

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        setSelectedDate(cell.date);
                        setViewMode('day');
                      }}
                      style={{
                        minHeight: 80,
                        backgroundColor: 'var(--bg-canvas)',
                        border: isSelected ? '2px solid var(--accent-amber)' : '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        padding: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        opacity: cell.isCurrentMonth ? 1 : 0.4
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 12, fontWeight: isToday || isSelected ? 800 : 600, color: isToday ? 'var(--accent-teal)' : 'var(--text-primary)' }}>
                          {cell.date.getDate()}
                        </span>
                        {isToday && <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--accent-teal)', textTransform: 'uppercase' }}>TODAY</span>}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                        {events.classes.slice(0, 2).map((c, i) => (
                          <div key={i} style={{ fontSize: 10, fontWeight: 700, backgroundColor: 'var(--accent-amber-subtle)', color: 'var(--accent-amber)', padding: '2px 5px', borderRadius: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {c.subject}
                          </div>
                        ))}
                        {events.classes.length > 2 && (
                          <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>+{events.classes.length - 2} more</span>
                        )}
                        {events.exams.map((ex, i) => (
                          <div key={i} style={{ fontSize: 10, fontWeight: 700, backgroundColor: 'var(--accent-teal-subtle)', color: 'var(--accent-teal)', padding: '2px 5px', borderRadius: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            EXAM: {ex.subject}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {classes.length === 0 && (
            <div className="horizon-empty-state" style={{ padding: '60px 20px', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)' }}>
              <BookOpen size={44} color="var(--accent-amber)" />
              <div className="empty-title">Your academic calendar is yours to build</div>
              <div className="empty-desc">
                No classes scheduled yet. Start by anchoring your first class.
              </div>
              <button className="btn-primary" onClick={() => { setEditingClass(null); setPrefilledData(null); setIsModalOpen(true); }} style={{ marginTop: 12 }}>
                <Plus size={16} />
                <span>+ Anchor First Class</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <TimetableModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setPrefilledData(null); }}
        onSaved={() => {
          loadData();
          if (onTimetableUpdated) onTimetableUpdated();
        }}
        initialClass={editingClass || prefilledData}
      />
    </div>
  );
};
