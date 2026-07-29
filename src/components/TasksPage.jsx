import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { 
  CheckSquare, Plus, Edit2, Trash2, CheckCircle2, Circle, AlertCircle, 
  Clock, Calendar as CalendarIcon, Sparkles, Filter, Play, Award, LayoutGrid, ListFilter, Grid, ChevronLeft, ChevronRight
} from 'lucide-react';
import { TaskModal } from './TaskModal';

const DAYS_OF_WEEK = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];

// Strict Date Normalizer (converts any valid date format to YYYY-MM-DD in local time)
const normalizeDateStr = (rawDate) => {
  if (!rawDate) return null;
  const str = String(rawDate).trim();
  if (!str) return null;

  // Handle YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // Handle DD/MM/YYYY or MM/DD/YYYY
  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3 && parts[2].length === 4) {
      const p1 = parts[0].padStart(2, '0');
      const p2 = parts[1].padStart(2, '0');
      const p3 = parts[2];
      return Number(p1) > 12 ? `${p3}-${p2}-${p1}` : `${p3}-${p2}-${p1}`;
    }
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  return null;
};

// Helper to format Date object into YYYY-MM-DD in local time
const getLocalDateStr = (dObj) => {
  if (!dObj) return '';
  const d = new Date(dObj);
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const TasksPage = ({ onTasksUpdated, onNavigateToFocus }) => {
  const { token } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Planner View Perspective: 'day' | 'week' | 'month'
  const [viewPerspective, setViewPerspective] = useState('week');
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Task Filters
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Pending' | 'In Progress' | 'Completed'
  const [priorityFilter, setPriorityFilter] = useState('All');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  // Quick Add State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDueDate, setQuickDueDate] = useState(() => getLocalDateStr(new Date()));
  const [quickLoading, setQuickLoading] = useState(false);

  useEffect(() => {
    if (token) loadPlannerData();
  }, [token]);

  const loadPlannerData = async () => {
    try {
      setLoading(true);
      const [tasksRes, classesRes, examsRes] = await Promise.all([
        fetch(`${API_BASE}/api/tasks`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/timetable`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/exams`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (tasksRes.ok) setTasks(await tasksRes.json());
      if (classesRes.ok) setClasses(await classesRes.json());
      if (examsRes.ok) setExams(await examsRes.json());
    } catch (err) {
      console.error('Failed to load planner data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    if (!quickTitle.trim() || !quickDueDate) return;

    try {
      setQuickLoading(true);
      const res = await fetch(`${API_BASE}/api/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: quickTitle.trim(),
          due_date: quickDueDate,
          priority: 'Medium',
          category: 'Assignment',
          status: 'Pending'
        })
      });

      if (res.ok) {
        setQuickTitle('');
        await loadPlannerData();
        if (onTasksUpdated) onTasksUpdated();
      }
    } catch (err) {
      console.error('Quick add task error:', err);
    } finally {
      setQuickLoading(false);
    }
  };

  const handleStatusCycle = async (task) => {
    let nextStatus = 'In Progress';
    const current = task.status || (task.is_completed ? 'Completed' : 'Pending');

    if (current === 'Pending') nextStatus = 'In Progress';
    else if (current === 'In Progress') nextStatus = 'Completed';
    else if (current === 'Completed') nextStatus = 'Pending';

    try {
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: nextStatus, is_completed: nextStatus === 'Completed' ? 1 : 0 } : t));

      const res = await fetch(`${API_BASE}/api/tasks/${task.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: nextStatus })
      });

      if (res.ok) {
        if (onTasksUpdated) onTasksUpdated();
      } else {
        loadPlannerData();
      }
    } catch (err) {
      console.error('Update task status error:', err);
      loadPlannerData();
    }
  };

  const handleDelete = async (taskId, title) => {
    const confirmDelete = window.confirm(`Permanently delete "${title}"?`);
    if (!confirmDelete) return;

    try {
      const res = await fetch(`${API_BASE}/api/tasks/${taskId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        setTasks(prev => prev.filter(t => t.id !== taskId));
        if (onTasksUpdated) onTasksUpdated();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete task');
      }
    } catch (err) {
      console.error('Delete task error:', err);
    }
  };

  const todayStr = getLocalDateStr(new Date());

  // Filter Tasks based on dropdown controls
  const filteredTasks = tasks.filter(t => {
    const taskStatus = t.status || (t.is_completed ? 'Completed' : 'Pending');
    if (statusFilter !== 'All' && taskStatus !== statusFilter) return false;
    if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
    return true;
  });

  // Calculate Metrics for Today
  const todayTasks = tasks.filter(t => {
    const tDate = normalizeDateStr(t.due_date);
    return tDate && tDate === todayStr;
  });
  const todayCompletedCount = todayTasks.filter(t => t.status === 'Completed' || t.is_completed).length;
  const todayInProgressCount = todayTasks.filter(t => t.status === 'In Progress').length;
  const todayTotalCount = todayTasks.length;
  const todayRemainingCount = todayTotalCount - todayCompletedCount;
  const todayProgressPercent = todayTotalCount > 0 ? Math.round((todayCompletedCount / todayTotalCount) * 100) : 0;

  // Day Chronological Merged Stream for Selected Date
  const selectedDateStr = getLocalDateStr(selectedDate);
  const selectedDayOfWeek = selectedDate.getDay();

  const selectedClasses = classes.filter(c => c.day_of_week === selectedDayOfWeek);
  const selectedDayTasks = filteredTasks.filter(t => {
    const tDate = normalizeDateStr(t.due_date);
    const selDate = normalizeDateStr(selectedDateStr);
    return tDate && selDate && tDate === selDate;
  });
  const selectedExams = exams.filter(e => {
    const eDate = normalizeDateStr(e.exam_date);
    const selDate = normalizeDateStr(selectedDateStr);
    return eDate && selDate && eDate === selDate;
  });

  const mergedDayItems = [
    ...selectedClasses.map(c => ({ type: 'class', time: c.start_time, endTime: c.end_time, title: c.subject, data: c })),
    ...selectedDayTasks.map(t => ({ type: 'task', time: t.due_time || '23:59', title: t.title, data: t })),
    ...selectedExams.map(e => ({ type: 'exam', time: e.exam_time || '09:00', title: e.subject + ': ' + e.exam_name, data: e }))
  ].sort((a, b) => a.time.localeCompare(b.time));

  // Date Navigation Helpers
  const changeDateByDays = (days) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + days);
    setSelectedDate(next);
  };

  const changeDateByWeeks = (weeks) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + (weeks * 7));
    setSelectedDate(next);
  };

  const changeDateByMonths = (months) => {
    const next = new Date(selectedDate);
    next.setMonth(next.getMonth() + months);
    setSelectedDate(next);
  };

  // Week Grid Dates Calculation (Monday to Sunday)
  const getWeekDates = (currentDate) => {
    const d = new Date(currentDate);
    const day = d.getDay(); // 0 is Sunday
    const diffToMon = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.getFullYear(), d.getMonth(), diffToMon);

    return Array.from({ length: 7 }).map((_, i) => {
      const dayDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        dateObj: dayDate,
        dateStr: getLocalDateStr(dayDate),
        dayName: DAYS_OF_WEEK[(i + 1) % 7].label,
        shortName: DAYS_OF_WEEK[(i + 1) % 7].short,
        dayOfWeek: dayDate.getDay()
      };
    });
  };

  const weekDates = getWeekDates(selectedDate);

  // Month Grid Calculation
  const getMonthGridDates = (currentDate) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 is Sunday
    const totalDaysInMonth = lastDayOfMonth.getDate();

    const grid = [];
    
    // Fill previous month trailing days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      grid.push({ dateObj: d, dateStr: getLocalDateStr(d), isCurrentMonth: false });
    }

    // Fill current month days
    for (let i = 1; i <= totalDaysInMonth; i++) {
      const d = new Date(year, month, i);
      grid.push({ dateObj: d, dateStr: getLocalDateStr(d), isCurrentMonth: true });
    }

    // Fill next month leading days to complete grid
    const remainingCells = (grid.length > 35 ? 42 : 35) - grid.length;
    for (let i = 1; i <= remainingCells; i++) {
      const d = new Date(year, month + 1, i);
      grid.push({ dateObj: d, dateStr: getLocalDateStr(d), isCurrentMonth: false });
    }

    return grid;
  };

  const monthGrid = getMonthGridDates(selectedDate);

  const renderTaskCard = (task) => {
    const taskStatus = task.status || (task.is_completed ? 'Completed' : 'Pending');
    const isOverdue = task.due_date < todayStr && taskStatus !== 'Completed';

    return (
      <div
        key={task.id}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 18px',
          backgroundColor: taskStatus === 'In Progress' ? 'rgba(245, 158, 11, 0.06)' : 'var(--bg-surface)',
          border: '1px solid var(--border-medium)',
          borderLeft: `4px solid ${
            taskStatus === 'In Progress' ? 'var(--accent-amber)' : (task.priority === 'High' ? '#EF4444' : 'var(--accent-teal)')
          }`,
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-sm)',
          opacity: taskStatus === 'Completed' ? 0.6 : 1,
          transition: 'all var(--transition-fast)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1 }}>
          <button
            onClick={() => handleStatusCycle(task)}
            style={{
              padding: '4px 10px',
              borderRadius: 'var(--radius-sm)',
              fontSize: 11,
              fontWeight: 800,
              cursor: 'pointer',
              border: '1px solid var(--border-medium)',
              backgroundColor: taskStatus === 'Completed' ? 'var(--accent-mint)' : (taskStatus === 'In Progress' ? 'var(--accent-amber)' : 'var(--bg-canvas)'),
              color: taskStatus === 'Pending' ? 'var(--text-secondary)' : '#000000',
              whiteSpace: 'nowrap'
            }}
            title="Click to cycle status: Pending -> In Progress -> Completed"
          >
            {taskStatus.toUpperCase()}
          </button>

          <div>
            <div style={{
              fontSize: 15,
              fontWeight: 700,
              color: 'var(--text-primary)',
              textDecoration: taskStatus === 'Completed' ? 'line-through' : 'none'
            }}>
              {task.title}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
              <span style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)'
              }}>
                {task.category || 'Assignment'}
              </span>

              <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: isOverdue ? '#EF4444' : 'var(--text-secondary)' }}>
                <CalendarIcon size={12} />
                <span>{task.due_date} {task.due_time ? `at ${task.due_time}` : ''}</span>
              </span>

              {isOverdue && (
                <span style={{ fontSize: 11, fontWeight: 800, color: '#EF4444' }}>OVERDUE</span>
              )}
            </div>

            {task.description && (
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                {task.description}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {taskStatus !== 'Completed' && onNavigateToFocus && (
            <button
              onClick={() => onNavigateToFocus('focus', task.title)}
              style={{
                backgroundColor: 'var(--accent-amber-subtle)',
                color: 'var(--accent-amber)',
                border: '1px solid var(--accent-amber)',
                padding: '4px 10px',
                borderRadius: 'var(--radius-sm)',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer'
              }}
              title="Launch Focus Session for this task"
            >
              FOCUS
            </button>
          )}

          <button
            onClick={() => { setEditingTask(task); setIsModalOpen(true); }}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            title="Edit Task"
          >
            <Edit2 size={15} />
          </button>

          <button
            onClick={() => handleDelete(task.id, task.title)}
            style={{ background: 'transparent', border: 'none', color: '#EF4444', cursor: 'pointer' }}
            title="Delete Task"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="cinematic-dashboard-container" style={{ gap: 24 }}>
      {/* 1. TOP HEADER & PERSPECTIVE SWITCHER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: 'var(--accent-amber)', marginBottom: 6, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            <span>INTEGRATED ACADEMIC PLANNER</span>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)' }}>Planner</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
            Unify your classes, tasks, and exam milestones into one predictable academic schedule.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* View Perspective Switcher */}
          <div style={{
            display: 'flex',
            backgroundColor: 'var(--bg-surface)',
            padding: 4,
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-subtle)'
          }}>
            <button
              className={`nav-link ${viewPerspective === 'day' ? 'active' : ''}`}
              onClick={() => setViewPerspective('day')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <ListFilter size={14} />
              <span>Day View</span>
            </button>
            <button
              className={`nav-link ${viewPerspective === 'week' ? 'active' : ''}`}
              onClick={() => setViewPerspective('week')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <LayoutGrid size={14} />
              <span>Week View</span>
            </button>
            <button
              className={`nav-link ${viewPerspective === 'month' ? 'active' : ''}`}
              onClick={() => setViewPerspective('month')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <Grid size={14} />
              <span>Month View</span>
            </button>
          </div>

          <button className="btn-primary" onClick={() => { setEditingTask(null); setIsModalOpen(true); }}>
            <Plus size={16} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* 2. DATE NAVIGATION & FILTER CONTROLS */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '14px 20px'
      }}>
        {/* Date Navigator Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => {
              if (viewPerspective === 'day') changeDateByDays(-1);
              else if (viewPerspective === 'week') changeDateByWeeks(-1);
              else changeDateByMonths(-1);
            }}
            className="btn-secondary"
            style={{ padding: '6px 10px' }}
            title="Previous"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            onClick={() => setSelectedDate(new Date())}
            className="btn-secondary"
            style={{ padding: '6px 14px', fontSize: 13, fontWeight: 700 }}
          >
            Today
          </button>

          <button
            onClick={() => {
              if (viewPerspective === 'day') changeDateByDays(1);
              else if (viewPerspective === 'week') changeDateByWeeks(1);
              else changeDateByMonths(1);
            }}
            className="btn-secondary"
            style={{ padding: '6px 10px' }}
            title="Next"
          >
            <ChevronRight size={16} />
          </button>

          <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginLeft: 8 }}>
            {viewPerspective === 'day' && selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
            {viewPerspective === 'week' && `Week of ${weekDates[0].dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekDates[6].dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
            {viewPerspective === 'month' && selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
        </div>

        {/* Status & Priority Filter Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
            <Filter size={14} />
            <span>Filter:</span>
          </div>

          <select
            className="form-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '6px 12px', fontSize: 13, width: 130 }}
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            className="form-input"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            style={{ padding: '6px 12px', fontSize: 13, width: 130 }}
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* 3. FRICTIONLESS QUICK ADD BAR */}
      <form onSubmit={handleQuickAdd} style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-medium)',
        borderRadius: 'var(--radius-lg)',
        padding: '10px 16px',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <input
          type="text"
          className="form-input"
          placeholder="Quick add task title (e.g. Complete DBMS Assignment 3)..."
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          style={{ flex: 1, border: 'none', background: 'transparent' }}
          required
        />
        <input
          type="date"
          className="form-input"
          value={quickDueDate}
          onChange={(e) => setQuickDueDate(e.target.value)}
          style={{ width: 160, border: 'none', background: 'var(--bg-canvas)' }}
          required
        />
        <button type="submit" className="btn-primary" disabled={quickLoading} style={{ padding: '8px 18px', fontSize: 13 }}>
          <Plus size={14} />
          <span>Quick Add</span>
        </button>
      </form>

      {/* 4. PERSPECTIVE VIEW RENDERER */}
      
      {/* DAY PLANNER PERSPECTIVE */}
      {viewPerspective === 'day' && (
        <div style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24
        }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 20 }}>
            Chronological Day Planner — {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </div>

          {mergedDayItems.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {mergedDayItems.map((item, idx) => (
                <div key={idx} style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  backgroundColor: 'var(--bg-canvas)',
                  borderLeft: `4px solid ${
                    item.type === 'class' ? 'var(--accent-amber)' : (item.type === 'exam' ? 'var(--accent-teal)' : 'var(--accent-mint)')
                  }`,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-subtle)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 800, color: 'var(--accent-amber)', width: 80 }}>
                      {item.time}
                    </span>

                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{item.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        {item.type.toUpperCase()} {item.type === 'class' ? `(${item.data.teacher || 'Class'})` : ''}
                      </div>
                    </div>
                  </div>

                  {item.type === 'task' && (
                    <button
                      onClick={() => handleStatusCycle(item.data)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: 11,
                        fontWeight: 800,
                        border: '1px solid var(--border-medium)',
                        backgroundColor: item.data.status === 'Completed' ? 'var(--accent-mint)' : (item.data.status === 'In Progress' ? 'var(--accent-amber)' : 'var(--bg-surface)'),
                        color: item.data.status === 'Pending' ? 'var(--text-secondary)' : '#000000',
                        cursor: 'pointer'
                      }}
                    >
                      {(item.data.status || 'Pending').toUpperCase()}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
              No classes, tasks, or exams scheduled for {selectedDateStr}.
            </div>
          )}
        </div>
      )}

      {/* WEEK PLANNER PERSPECTIVE */}
      {viewPerspective === 'week' && (
        <div style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24,
          overflowX: 'auto'
        }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 20 }}>
            Weekly Planner Grid
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 12, minWidth: 900 }}>
            {weekDates.map(w => {
              const dayClassesList = classes.filter(c => c.day_of_week === w.dayOfWeek);
              const dayTasksList = filteredTasks.filter(t => {
                const tDate = normalizeDateStr(t.due_date);
                const colDate = normalizeDateStr(w.dateStr);
                return Boolean(tDate && colDate && tDate === colDate);
              });
              const dayExamsList = exams.filter(e => {
                const eDate = normalizeDateStr(e.exam_date);
                const colDate = normalizeDateStr(w.dateStr);
                return Boolean(eDate && colDate && eDate === colDate);
              });
              const isToday = w.dateStr === todayStr;

              return (
                <div key={w.dateStr} style={{
                  backgroundColor: isToday ? 'rgba(245, 158, 11, 0.04)' : 'var(--bg-canvas)',
                  border: isToday ? '2px solid var(--accent-amber)' : '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: 12,
                  minHeight: 340,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}>
                  <div style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: isToday ? 'var(--accent-amber)' : 'var(--text-primary)',
                    borderBottom: '1px solid var(--border-subtle)',
                    paddingBottom: 6,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <span>{w.shortName}</span>
                    <span style={{ fontSize: 11, opacity: 0.8 }}>{w.dateObj.getDate()}</span>
                  </div>

                  {/* Classes */}
                  {dayClassesList.map(c => (
                    <div key={c.id} style={{ fontSize: 11, fontWeight: 700, padding: '6px 8px', backgroundColor: 'var(--accent-amber-subtle)', color: 'var(--accent-amber)', borderRadius: 4, borderLeft: '3px solid var(--accent-amber)' }}>
                      CLASS: {c.subject} ({c.start_time})
                    </div>
                  ))}

                  {/* Exams */}
                  {dayExamsList.map(e => (
                    <div key={e.id} style={{ fontSize: 11, fontWeight: 700, padding: '6px 8px', backgroundColor: 'rgba(20, 184, 166, 0.12)', color: 'var(--accent-teal)', borderRadius: 4, borderLeft: '3px solid var(--accent-teal)' }}>
                      EXAM: {e.subject}
                    </div>
                  ))}

                  {/* Tasks (STRICT SINGLE DATE ISOLATION) */}
                  {dayTasksList.map(t => {
                    const taskStatus = t.status || (t.is_completed ? 'Completed' : 'Pending');
                    return (
                      <div
                        key={t.id}
                        onClick={() => handleStatusCycle(t)}
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '6px 8px',
                          backgroundColor: taskStatus === 'Completed' ? 'rgba(16, 185, 129, 0.12)' : (taskStatus === 'In Progress' ? 'rgba(245, 158, 11, 0.12)' : 'var(--bg-surface)'),
                          color: taskStatus === 'Completed' ? 'var(--accent-mint)' : (taskStatus === 'In Progress' ? 'var(--accent-amber)' : 'var(--text-primary)'),
                          borderRadius: 4,
                          border: '1px solid var(--border-subtle)',
                          borderLeft: `3px solid ${taskStatus === 'Completed' ? 'var(--accent-mint)' : (taskStatus === 'In Progress' ? 'var(--accent-amber)' : 'var(--border-medium)')}`,
                          cursor: 'pointer',
                          textDecoration: taskStatus === 'Completed' ? 'line-through' : 'none'
                        }}
                        title="Click to cycle status"
                      >
                        TASK: {t.title} {t.due_time ? `(${t.due_time})` : ''}
                      </div>
                    );
                  })}

                  {dayClassesList.length === 0 && dayTasksList.length === 0 && dayExamsList.length === 0 && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', marginTop: 20 }}>
                      No items
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MONTH PLANNER PERSPECTIVE (FULL CALENDAR GRID) */}
      {viewPerspective === 'month' && (
        <div style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24
        }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 20 }}>
            Monthly Workload & Task Calendar — {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </div>

          {/* Month Calendar Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} style={{ textAlign: 'center', fontSize: 12, fontWeight: 800, color: 'var(--accent-amber)', paddingBottom: 8 }}>
                {d}
              </div>
            ))}

            {monthGrid.map((cell, idx) => {
              const dayTasksList = filteredTasks.filter(t => {
                const tDate = normalizeDateStr(t.due_date);
                const cellDate = normalizeDateStr(cell.dateStr);
                return Boolean(tDate && cellDate && tDate === cellDate);
              });
              const dayExamsList = exams.filter(e => {
                const eDate = normalizeDateStr(e.exam_date);
                const cellDate = normalizeDateStr(cell.dateStr);
                return Boolean(eDate && cellDate && eDate === cellDate);
              });
              const isToday = cell.dateStr === todayStr;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedDate(cell.dateObj);
                    setViewPerspective('day');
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
                    {cell.dateObj.getDate()}
                  </div>

                  {dayExamsList.map(e => (
                    <div key={e.id} style={{ fontSize: 10, fontWeight: 700, padding: '2px 4px', backgroundColor: 'var(--accent-teal)', color: '#000', borderRadius: 2, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                      {e.subject}
                    </div>
                  ))}

                  {dayTasksList.map(t => {
                    const taskStatus = t.status || (t.is_completed ? 'Completed' : 'Pending');
                    return (
                      <div key={t.id} style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 4px',
                        backgroundColor: taskStatus === 'Completed' ? 'var(--accent-mint)' : (taskStatus === 'In Progress' ? 'var(--accent-amber)' : 'var(--bg-surface)'),
                        color: taskStatus === 'Pending' ? 'var(--text-primary)' : '#000000',
                        borderRadius: 2,
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis',
                        textDecoration: taskStatus === 'Completed' ? 'line-through' : 'none'
                      }}>
                        {t.title} {t.due_time ? `(${t.due_time})` : ''}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* List of Tasks for Selected Month below Grid */}
          <div style={{ marginTop: 24 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 14 }}>
              All Tasks for {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} ({filteredTasks.length})
            </div>

            {filteredTasks.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {filteredTasks.map(renderTaskCard)}
              </div>
            ) : (
              <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>No tasks found for this month.</div>
            )}
          </div>
        </div>
      )}

      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={async () => {
          await loadPlannerData();
          if (onTasksUpdated) onTasksUpdated();
        }}
        initialTask={editingTask}
      />
    </div>
  );
};
