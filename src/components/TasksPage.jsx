import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  CheckSquare, Plus, Edit2, Trash2, CheckCircle2, Circle, AlertCircle, 
  Clock, Calendar as CalendarIcon, Sparkles, Filter, Play, Award, LayoutGrid, ListFilter, Grid
} from 'lucide-react';
import { TaskModal } from './TaskModal';

const DAYS = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];

export const TasksPage = ({ onTasksUpdated, onNavigateToFocus }) => {
  const { token } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Planner View Perspective: 'day' | 'week' | 'month'
  const [viewPerspective, setViewPerspective] = useState('day');
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Task Filters
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Today' | 'In Progress' | 'Upcoming' | 'Overdue' | 'Completed'
  const [priorityFilter, setPriorityFilter] = useState('All');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  // Quick Add
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDueDate, setQuickDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [quickLoading, setQuickLoading] = useState(false);

  useEffect(() => {
    if (token) loadPlannerData();
  }, [token]);

  const loadPlannerData = async () => {
    try {
      setLoading(true);
      const [tasksRes, classesRes, examsRes] = await Promise.all([
        fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/timetable', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/exams', { headers: { Authorization: `Bearer ${token}` } })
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
      const res = await fetch('/api/tasks', {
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
        loadPlannerData();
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
      // Optimistic update
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: nextStatus, is_completed: nextStatus === 'Completed' ? 1 : 0 } : t));

      const res = await fetch(`/api/tasks/${task.id}/status`, {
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
      const res = await fetch(`/api/tasks/${taskId}`, {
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

  const todayStr = new Date().toISOString().split('T')[0];

  const getTaskGroup = (t) => {
    const taskStatus = t.status || (t.is_completed ? 'Completed' : 'Pending');
    if (taskStatus === 'Completed') return 'Completed';
    if (taskStatus === 'In Progress') return 'In Progress';
    if (t.due_date === todayStr) return 'Today';
    if (t.due_date < todayStr) return 'Overdue';
    return 'Upcoming';
  };

  // Filter Tasks
  const filteredTasks = tasks.filter(t => {
    const group = getTaskGroup(t);
    if (statusFilter !== 'All' && group !== statusFilter) return false;
    if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
    return true;
  });

  // Calculate Metrics for Today
  const todayTasks = tasks.filter(t => t.due_date === todayStr);
  const todayCompletedCount = todayTasks.filter(t => t.status === 'Completed' || t.is_completed).length;
  const todayInProgressCount = todayTasks.filter(t => t.status === 'In Progress').length;
  const todayTotalCount = todayTasks.length;
  const todayRemainingCount = todayTotalCount - todayCompletedCount;
  const todayProgressPercent = todayTotalCount > 0 ? Math.round((todayCompletedCount / todayTotalCount) * 100) : 0;

  // Day Chronological Merged Stream for Selected Date
  const selectedDateStr = selectedDate.toISOString().split('T')[0];
  const selectedDayOfWeek = selectedDate.getDay();

  const selectedClasses = classes.filter(c => c.day_of_week === selectedDayOfWeek);
  const selectedTasks = tasks.filter(t => t.due_date === selectedDateStr);
  const selectedExams = exams.filter(e => e.exam_date === selectedDateStr);

  // Merge items into chronological timeline
  const mergedDayItems = [
    ...selectedClasses.map(c => ({ type: 'class', time: c.start_time, endTime: c.end_time, title: c.subject, data: c })),
    ...selectedTasks.map(t => ({ type: 'task', time: t.due_time || '23:59', title: t.title, data: t })),
    ...selectedExams.map(e => ({ type: 'exam', time: e.exam_time || '09:00', title: e.subject + ': ' + e.exam_name, data: e }))
  ].sort((a, b) => a.time.localeCompare(b.time));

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
          padding: '16px 20px',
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
              fontSize: 16,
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
                {task.category}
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
    <div className="cinematic-dashboard-container" style={{ gap: 28 }}>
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
          {/* Day / Week / Month Perspective Switcher */}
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
              <span>Day Planner</span>
            </button>
            <button
              className={`nav-link ${viewPerspective === 'week' ? 'active' : ''}`}
              onClick={() => setViewPerspective('week')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <LayoutGrid size={14} />
              <span>Week Planner</span>
            </button>
            <button
              className={`nav-link ${viewPerspective === 'month' ? 'active' : ''}`}
              onClick={() => setViewPerspective('month')}
              style={{ padding: '6px 14px', fontSize: 13 }}
            >
              <Grid size={14} />
              <span>Month Planner</span>
            </button>
          </div>

          <button className="btn-primary" onClick={() => { setEditingTask(null); setIsModalOpen(true); }}>
            <Plus size={16} />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* 2. PLANNER SUMMARY STRIP */}
      <div style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '18px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 20
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>TODAY's WORKLOAD</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--text-primary)' }}>
              {todayTotalCount} Tasks • {selectedClasses.length} Classes
            </div>
          </div>

          <div style={{ borderLeft: '1px solid var(--border-subtle)', paddingLeft: 24, display: 'flex', gap: 16 }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--accent-amber)', fontWeight: 800 }}>{todayInProgressCount} IN PROGRESS</div>
              <div style={{ fontSize: 11, color: 'var(--accent-mint)', fontWeight: 800 }}>{todayCompletedCount} COMPLETED</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 700 }}>{todayRemainingCount} REMAINING</div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, maxWidth: 320 }}>
          <div style={{ flex: 1, height: 8, backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-full)', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
            <div style={{ height: '100%', width: `${todayProgressPercent}%`, backgroundColor: 'var(--accent-amber)', borderRadius: 'var(--radius-full)' }} />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 800, color: 'var(--accent-amber)' }}>
            {todayProgressPercent}%
          </span>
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
      
      {/* DAY PLANNER PERSPECTIVE (CHRONOLOGICAL MERGED STREAM) */}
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
              No classes, tasks, or exams scheduled for this date.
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
            Weekly Planner Perspective (Classes, Tasks & Exam Deadlines)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 12, minWidth: 900 }}>
            {DAYS.map(day => {
              const dayClassesList = classes.filter(c => c.day_of_week === day.value);
              const dayTasksList = tasks.filter(t => {
                const tDate = new Date(t.due_date);
                return tDate.getDay() === day.value;
              });

              return (
                <div key={day.value} style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: 12,
                  minHeight: 320,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--accent-amber)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                    {day.label}
                  </div>

                  {/* Classes */}
                  {dayClassesList.map(c => (
                    <div key={c.id} style={{ fontSize: 11, fontWeight: 700, padding: '4px 8px', backgroundColor: 'var(--accent-amber-subtle)', color: 'var(--accent-amber)', borderRadius: 4, borderLeft: '3px solid var(--accent-amber)' }}>
                      CLASS: {c.subject} ({c.start_time})
                    </div>
                  ))}

                  {/* Tasks */}
                  {dayTasksList.map(t => (
                    <div key={t.id} style={{ fontSize: 11, fontWeight: 700, padding: '4px 8px', backgroundColor: 'rgba(16, 185, 129, 0.12)', color: 'var(--accent-mint)', borderRadius: 4, borderLeft: '3px solid var(--accent-mint)', textDecoration: t.is_completed ? 'line-through' : 'none' }}>
                      TASK: {t.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MONTH PLANNER PERSPECTIVE */}
      {viewPerspective === 'month' && (
        <div style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 24
        }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-amber)', marginBottom: 20 }}>
            Monthly Workload & Deadline Grid
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {filteredTasks.length > 0 ? (
              filteredTasks.map(renderTaskCard)
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
                No tasks match your selected filter criteria.
              </div>
            )}
          </div>
        </div>
      )}

      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => {
          loadPlannerData();
          if (onTasksUpdated) onTasksUpdated();
        }}
        initialTask={editingTask}
      />
    </div>
  );
};
