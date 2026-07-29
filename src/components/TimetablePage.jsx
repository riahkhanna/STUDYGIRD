import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Plus, Edit2, Trash2, Download, Calendar as CalendarIcon, Clock, 
  ChevronLeft, ChevronRight, LayoutGrid, ListFilter, Grid, Award, Play, Sparkles, MapPin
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

const formatDateKey = (d) => {
  if (!d) return '';
  const dateObj = new Date(d);
  if (isNaN(dateObj.getTime())) return '';
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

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
        fetch(`${API_BASE}/api/timetable`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/exams`, { headers: { Authorization: `Bearer ${token}` } })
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
    const confirmDelete = window.confirm(`Permanently remove "${subjectName}" from your schedule?`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(`${API_BASE}/api/timetable/${id}`, {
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

  // Helper to check if an event occurs on a specific date (Respecting non-recurring vs recurring)
  const isClassOnDate = (c, dateObj) => {
    const dateStr = formatDateKey(dateObj);
    const dayOfWeek = dateObj.getDay();

    if (c.repeat_type === 'WEEKLY') {
      return c.day_of_week === dayOfWeek;
    }

    if (c.class_date) {
      return c.class_date === dateStr;
    }

    return c.day_of_week === dayOfWeek && (!c.class_date || c.class_date === dateStr);
  };

  // Check if a date has classes or exams for side calendar dots & day list
  const getDayEvents = (dateObj) => {
    const dateStr = formatDateKey(dateObj);
    const dayClasses = classes.filter(c => isClassOnDate(c, dateObj));
    const dayExams = exams.filter(e => e.exam_date === dateStr);

    return { classes: dayClasses, exams: dayExams };
  };

  // 7-Column Mini Month Calendar Generator
  const generateMonthGrid = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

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

  // Calculate Week Column Dates for Week View
  const getWeekDates = (currentDate) => {
    const d = new Date(currentDate);
    const day = d.getDay();
    const diffToMon = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.getFullYear(), d.getMonth(), diffToMon);

    return Array.from({ length: 7 }).map((_, i) => {
      const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        dateObj: dayDate,
        dateStr: formatDateKey(dayDate),
        dayName: DAYS[(i + 1) % 7].label,
        shortName: DAYS[(i + 1) % 7].short,
        dayOfWeek: dayDate.getDay()
      };
    });
  };

  const weekDates = getWeekDates(selectedDate);

  // Selected Day Classes
  const selectedDateStr = formatDateKey(selectedDate);
  const selectedDayClasses = classes
    .filter(c => isClassOnDate(c, selectedDate))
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
      c.class_date || DAYS.find(d => d.value === c.day_of_week)?.label || 'Monday',
      `${c.start_time} - ${c.end_time}`,
      c.subject,
      c.room || '—',
      c.repeat_type === 'WEEKLY' ? 'Weekly' : 'One-time'
    ]);

    autoTable(doc, {
      startY: 44,
      head: [['Date / Day', 'Time Slot', 'Subject', 'Room / Location', 'Schedule Type']],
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
            setPrefilledData({ class_date: selectedDateStr, start_time: '09:00', end_time: '10:30' });
            setIsModalOpen(true);
          }}>
            <Plus size={16} />
            <span>Add Event</span>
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
        
        {/* LEFT PANEL: COMPACT MINI MONTH CALENDAR WITH EXACT DOT COLORS */}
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

                  {/* Class & Exam Dot Indicators (🟡 Yellow for Class, 🟢 Green for Exam) */}
                  <div style={{ display: 'flex', gap: 3, position: 'absolute', bottom: 3 }}>
                    {events.classes.length > 0 && (
                      <span style={{ width: 5, height: 5, borderRadius: '50%', backgroundColor: '#F59E0B' }} title="Class Event" />
                    )}
                    {events.exams.length > 0 && (
                      <span style={{ width: 5, height: 5, borderRadius: '50%', backgroundColor: '#10B981' }} title="Exam Event" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', borderTop: '1px solid var(--border-subtle)', paddingTop: 12, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#F59E0B' }} />
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Class</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#10B981' }} />
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Exam</span>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: MAIN SCHEDULE WORKSPACE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          
          {/* WEEK VIEW (7-DAY CALENDAR GRID WITH TIME SLOTS) */}
          {viewMode === 'week' && (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 20,
              overflowX: 'auto'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent-amber)' }}>
                  Weekly Schedule Grid ({weekDates[0].dateStr} to {weekDates[6].dateStr})
                </span>
              </div>

              {/* Grid Header */}
              <div style={{ minWidth: 700 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '60px repeat(7, 1fr)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>TIME</div>
                  {weekDates.map(w => {
                    const isToday = w.dateStr === formatDateKey(now);
                    return (
                      <div key={w.dateStr} style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: isToday ? 'var(--accent-amber)' : 'var(--text-primary)' }}>
                          {w.shortName}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {w.dateObj.getDate()}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Grid Body */}
                <div style={{ position: 'relative', height: 900 }}>
                  {/* Time Row Lines */}
                  {HOURS.map((hour, i) => (
                    <div
                      key={hour}
                      style={{
                        position: 'absolute',
                        top: `${i * 60}px`,
                        left: 0,
                        right: 0,
                        height: 60,
                        borderBottom: '1px solid var(--border-subtle)',
                        display: 'grid',
                        gridTemplateColumns: '60px repeat(7, 1fr)',
                        alignItems: 'start'
                      }}
                    >
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', transform: 'translateY(-6px)' }}>
                        {hour < 10 ? `0${hour}:00` : `${hour}:00`}
                      </span>
                      {Array.from({ length: 7 }).map((_, colIdx) => (
                        <div key={colIdx} style={{ borderLeft: '1px solid var(--border-subtle)', height: '100%' }} />
                      ))}
                    </div>
                  ))}

                  {/* Class Event Cards Filtered by Exact Date */}
                  <div style={{ position: 'absolute', top: 0, left: 60, right: 0, bottom: 0, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                    {weekDates.map((w, colIdx) => {
                      const dayClassList = classes.filter(c => isClassOnDate(c, w.dateObj));
                      const dayExamList = exams.filter(e => e.exam_date === w.dateStr);

                      return (
                        <div key={w.dateStr} style={{ position: 'relative', height: '100%', borderLeft: '1px solid transparent' }}>
                          {/* Class Events */}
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
                                  borderLeft: '4px solid #F59E0B',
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
                                  <div style={{ fontSize: 12, fontWeight: 800, color: '#F59E0B' }}>
                                    CLASS {item.repeat_type === 'WEEKLY' ? '(Weekly)' : ''}
                                  </div>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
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

                          {/* Exam Events in Week Grid */}
                          {dayExamList.map(item => {
                            const [eH, eM] = (item.exam_time || '09:00').split(':').map(Number);
                            const top = Math.max(0, (eH - 8) * 60 + eM);
                            return (
                              <div
                                key={item.id}
                                style={{
                                  position: 'absolute',
                                  left: 3,
                                  right: 3,
                                  top: `${top}px`,
                                  height: '50px',
                                  backgroundColor: 'rgba(16, 185, 129, 0.12)',
                                  border: '1px solid #10B981',
                                  borderLeft: '4px solid #10B981',
                                  borderRadius: 'var(--radius-sm)',
                                  padding: 6,
                                  zIndex: 12,
                                  overflow: 'hidden'
                                }}
                              >
                                <div style={{ fontSize: 11, fontWeight: 800, color: '#10B981' }}>EXAM: {item.subject}</div>
                                <div style={{ fontSize: 10, color: 'var(--text-primary)' }}>{item.exam_time || '09:00'} {item.room ? `• Room ${item.room}` : ''}</div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* DAY VIEW (DETAILED SCHEDULE TIMELINE) */}
          {viewMode === 'day' && (
            <div style={{ maxWidth: 750, margin: '0 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)' }}>
                  Schedule for {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {selectedDayClasses.length} {selectedDayClasses.length === 1 ? 'Class' : 'Classes'} Scheduled
                </div>
              </div>

              {selectedDayExams.length > 0 && (
                <div style={{ marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedDayExams.map(ex => (
                    <div key={ex.id} style={{ padding: '12px 18px', backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid #10B981', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Award size={20} color="#10B981" />
                        <div>
                          <strong style={{ color: '#10B981', fontSize: 15 }}>{ex.subject}: {ex.exam_name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Time: {ex.exam_time} • Room {ex.room || 'TBA'}</div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#10B981', textTransform: 'uppercase' }}>🟢 EXAM MILESTONE</span>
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
                        borderLeft: '4px solid #F59E0B',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-medium)',
                        boxShadow: 'var(--shadow-sm)'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: '#F59E0B', marginBottom: 2 }}>
                          🟡 CLASS {item.repeat_type === 'WEEKLY' ? '(Weekly Recurring)' : '(One-time Event)'}
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{item.subject}</div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                          {item.room && `Room ${item.room}`}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 800, color: 'var(--accent-teal)' }}>
                          {item.start_time} - {item.end_time}
                        </span>

                        <div style={{ display: 'flex', gap: 8 }}>
                          {onNavigateToFocus && (
                            <button
                              onClick={() => onNavigateToFocus('focus', item.subject)}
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
                          )}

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
                <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)' }}>
                  No classes scheduled for {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.
                </div>
              )}
            </div>
          )}

          {/* MONTH VIEW (CALENDAR CELL WORKLOAD SUMMARY) */}
          {viewMode === 'month' && (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 24
            }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 20 }}>
                Monthly Academic Calendar — {monthName}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                {DAYS.map(d => (
                  <div key={d.value} style={{ textAlign: 'center', fontSize: 12, fontWeight: 800, color: 'var(--accent-amber)', paddingBottom: 8 }}>
                    {d.short}
                  </div>
                ))}

                {monthGrid.map((cell, idx) => {
                  const events = getDayEvents(cell.date);
                  const isToday = formatDateKey(cell.date) === formatDateKey(now);

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        setSelectedDate(cell.date);
                        setViewMode('day');
                      }}
                      style={{
                        backgroundColor: isToday ? 'rgba(245, 158, 11, 0.08)' : (cell.isCurrentMonth ? 'var(--bg-canvas)' : 'rgba(0, 0, 0, 0.2)'),
                        border: isToday ? '2px solid var(--accent-amber)' : '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        padding: 8,
                        minHeight: 90,
                        opacity: cell.isCurrentMonth ? 1 : 0.4,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 800, color: isToday ? 'var(--accent-amber)' : 'var(--text-primary)' }}>
                        {cell.date.getDate()}
                      </div>

                      {events.classes.map(c => (
                        <div key={c.id} style={{ fontSize: 10, fontWeight: 700, padding: '2px 4px', backgroundColor: '#F59E0B', color: '#000', borderRadius: 2, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                          🟡 {c.subject}
                        </div>
                      ))}

                      {events.exams.map(e => (
                        <div key={e.id} style={{ fontSize: 10, fontWeight: 700, padding: '2px 4px', backgroundColor: '#10B981', color: '#000', borderRadius: 2, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                          🟢 {e.subject}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </div>

      <TimetableModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={async () => {
          await loadData();
          if (onTimetableUpdated) onTimetableUpdated();
        }}
        initialClass={editingClass}
      />
    </div>
  );
};
