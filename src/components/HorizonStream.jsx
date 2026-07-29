import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { Play, Plus, Clock, Award, Flame, ArrowRight, Calendar, Sparkles, CheckSquare, CheckCircle2 } from 'lucide-react';

export const HorizonStream = ({ onOpenAddClass, onOpenAddExam, onNavigate }) => {
  const { user, token } = useAuth();
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [analytics, setAnalytics] = useState({ totalHours: '0.0', streakDays: 0, totalSessions: 0, todayMinutes: 0, weekMinutes: 0 });
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (token) {
      loadDashboardData();
    }
  }, [token]);

  const loadDashboardData = async () => {
    try {
      const [classesRes, examsRes, analyticsRes, tasksRes] = await Promise.all([
        fetch(`${API_BASE}/api/timetable`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/exams`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/focus/analytics`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/tasks`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (classesRes.ok) setClasses(await classesRes.json());
      if (examsRes.ok) setExams(await examsRes.json());
      if (analyticsRes.ok) setAnalytics(await analyticsRes.json());
      if (tasksRes.ok) setTasks(await tasksRes.json());
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    }
  };

  const getGreeting = () => {
    const hour = currentTime.getHours();
    const name = user?.name || 'Student';
    if (hour >= 5 && hour < 12) return `Good morning, ${name}.`;
    if (hour >= 12 && hour < 17) return `Good afternoon, ${name}.`;
    if (hour >= 17 && hour < 21) return `Good evening, ${name}.`;
    return `Good night, ${name}.`;
  };

  const getCurrentTimePosition = () => {
    const hours = currentTime.getHours();
    const minutes = currentTime.getMinutes();
    const totalMinutes = (hours - 6) * 60 + minutes;
    const maxMinutes = 17 * 60; // 06:00 to 23:00
    return Math.max(0, Math.min(100, (totalMinutes / maxMinutes) * 100));
  };

  const dateOptions = { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' };
  const formattedDate = currentTime.toLocaleDateString('en-US', dateOptions);

  const currentDayIndex = currentTime.getDay();
  const todayClasses = classes.filter(c => c.day_of_week === currentDayIndex);

  // Deterministic "What's Next" calculations (Rule-based, NO AI)
  const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
  const todayStr = currentTime.toISOString().split('T')[0];

  const nowClass = todayClasses.find(c => {
    const [sH, sM] = c.start_time.split(':').map(Number);
    const [eH, eM] = c.end_time.split(':').map(Number);
    return (sH * 60 + sM) <= currentMinutes && currentMinutes <= (eH * 60 + eM);
  });

  const inProgressTask = tasks.find(t => t.status === 'In Progress');

  const nextClass = todayClasses.find(c => {
    const [sH, sM] = c.start_time.split(':').map(Number);
    return (sH * 60 + sM) > currentMinutes;
  });

  return (
    <div className="cinematic-dashboard-container">
      {/* 3D Cinematic Hero Card */}
      <div className="cinematic-hero-card">
        <img 
          src="/assets/studygrid_hero.jpg" 
          alt="StudyGrid Academic Universe" 
          className="cinematic-hero-bg"
          onError={(e) => {
            e.target.style.display = 'none';
          }}
        />
        <div className="cinematic-hero-overlay" />

        <div className="cinematic-hero-content">
          <div className="hero-pretitle">
            <Sparkles size={14} color="var(--accent-amber)" />
            <span>WELCOME TO YOUR ACADEMIC UNIVERSE</span>
          </div>

          <h1 className="hero-main-title">
            {getGreeting()}
          </h1>

          <p className="hero-subtitle">
            Your spatial study space. Track your real schedule, engage timestamp-accurate focus sessions, and master your exams in one seamless environment.
          </p>

          <div className="hero-action-row">
            <button className="btn-primary" onClick={() => onNavigate('focus')}>
              <Play size={16} />
              <span>START FOCUS SESSION</span>
              <ArrowRight size={16} />
            </button>

            <button className="btn-secondary" onClick={onOpenAddClass}>
              <Plus size={16} />
              <span>ADD CLASS TO HORIZON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Today's Horizon Schedule Track */}
      <div>
        <div className="cinematic-section-header">
          <div className="cinematic-section-title">
            <Calendar size={20} color="var(--accent-amber)" />
            <span>TODAY'S HORIZON SCHEDULE</span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500, marginLeft: 8 }}>({formattedDate})</span>
          </div>

          <button className="btn-secondary" onClick={onOpenAddClass}>
            <Plus size={14} />
            <span>ADD CLASS</span>
          </button>
        </div>

        <div className="cinematic-horizon-track">
          <div className="horizon-stream-scrollable">
            <div className="horizon-stream-track">
              {/* Time Ruler (06:00 to 23:00) */}
              <div className="horizon-time-ruler">
                {Array.from({ length: 18 }).map((_, i) => {
                  const hour = i + 6;
                  const formattedHour = hour < 10 ? `0${hour}:00` : `${hour}:00`;
                  return (
                    <div key={hour} className="horizon-hour-tick">
                      {formattedHour}
                    </div>
                  );
                })}
              </div>

              {/* Glowing Live Time Indicator Cursor */}
              <div className="horizon-live-cursor" style={{ left: `${getCurrentTimePosition()}%` }}>
                <div className="horizon-live-tag">
                  NOW {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>

              {/* Class Habitats */}
              {todayClasses.length > 0 ? (
                todayClasses.map((item) => {
                  const [startH, startM] = item.start_time.split(':').map(Number);
                  const [endH, endM] = item.end_time.split(':').map(Number);

                  const startMinutes = (startH - 6) * 60 + startM;
                  const durationMinutes = (endH - startH) * 60 + (endM - startM);
                  const maxMinutes = 17 * 60;

                  const leftPercent = Math.max(0, (startMinutes / maxMinutes) * 100);
                  const widthPercent = Math.min(100 - leftPercent, (durationMinutes / maxMinutes) * 100);
                  const isPast = (startH * 60 + startM) < (currentTime.getHours() * 60 + currentTime.getMinutes());

                  return (
                    <div
                      key={item.id}
                      className={`horizon-habitat-block ${isPast ? 'past' : ''}`}
                      style={{ left: `${leftPercent}%`, width: `calc(${widthPercent}% - 8px)` }}
                    >
                      <div>
                        <div className="habitat-subject">{item.subject}</div>
                        <div className="habitat-details">
                          {item.teacher && <div>Prof. {item.teacher}</div>}
                          {item.room && <div>Room {item.room}</div>}
                        </div>
                      </div>

                      <div className="habitat-time">
                        {item.start_time} - {item.end_time}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="horizon-empty-state">
                  <div className="empty-title">Your Academic Horizon is clean for today</div>
                  <div className="empty-desc">
                    No classes scheduled for today. Add your classes to anchor time along your horizon stream.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Integrated Dashboard Command Panels */}
      <div className="cinematic-grid-row">
        {/* Panel 1: TODAY'S PLAN (NOW & NEXT) */}
        <div className="cinematic-panel">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Today's Plan (Now & Next)</span>
              <CheckSquare size={20} color="var(--accent-amber)" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* NOW ITEM */}
              <div style={{ padding: '10px 14px', backgroundColor: 'rgba(245, 158, 11, 0.1)', borderLeft: '4px solid var(--accent-amber)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-amber)', letterSpacing: '0.08em' }}>NOW HAPPENING</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                  {nowClass ? `Class: ${nowClass.subject}` : (inProgressTask ? `Task: ${inProgressTask.title}` : 'No active class or in-progress task')}
                </div>
              </div>

              {/* NEXT ITEM */}
              <div style={{ padding: '10px 14px', backgroundColor: 'var(--bg-canvas)', borderLeft: '4px solid var(--accent-teal)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-teal)', letterSpacing: '0.08em' }}>WHAT'S NEXT</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                  {nextClass ? `Next Class: ${nextClass.subject} at ${nextClass.start_time}` : (tasks.find(t => t.status === 'Pending' && t.due_date === todayStr) ? `Task Due Today: ${tasks.find(t => t.status === 'Pending' && t.due_date === todayStr).title}` : 'No upcoming classes or pending tasks today')}
                </div>
              </div>
            </div>
          </div>

          <button className="btn-secondary" onClick={() => onNavigate('tasks')} style={{ marginTop: 14 }}>
            <span>VIEW PLANNER</span>
          </button>
        </div>

        {/* Panel 2: Integrated Study Analytics & Focus Launcher */}
        <div className="cinematic-panel">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Focus & Study Analytics</span>
              <Clock size={20} color="var(--accent-amber)" />
            </div>

            {/* Compact Integrated Analytics Ribbon */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 16 }}>
              <div style={{ backgroundColor: 'var(--bg-canvas)', padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-amber)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <Flame size={12} /> STREAK
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {analytics.streakDays || 0}d
                </div>
              </div>

              <div style={{ backgroundColor: 'var(--bg-canvas)', padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <Clock size={12} /> HOURS
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {analytics.todayHours !== undefined ? `${analytics.todayHours}h` : `${analytics.totalHours || '0.0'}h`}
                </div>
              </div>

              <div style={{ backgroundColor: 'var(--bg-canvas)', padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--accent-mint)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <CheckCircle2 size={12} /> SESSIONS
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {analytics.todaySessions !== undefined ? analytics.todaySessions : (analytics.totalSessions || 0)}
                </div>
              </div>
            </div>
          </div>

          <button className="btn-primary" onClick={() => onNavigate('focus')}>
            <Play size={16} />
            <span>LAUNCH FOCUS TIMER</span>
          </button>
        </div>

        {/* Panel 3: Upcoming Exam Beacons */}
        <div className="cinematic-panel">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Upcoming Exam Beacons</span>
              <Award size={20} color="var(--accent-teal)" />
            </div>

            {exams.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {exams.slice(0, 3).map((exam) => {
                  const daysLeft = Math.ceil((new Date(exam.exam_date) - new Date()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={exam.id} style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      backgroundColor: 'var(--bg-canvas)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)'
                    }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{exam.subject}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{exam.exam_name}</div>
                      </div>

                      <span style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: daysLeft <= 3 ? '#EF4444' : 'var(--accent-amber)',
                        backgroundColor: daysLeft <= 3 ? 'rgba(239,68,68,0.12)' : 'var(--accent-amber-subtle)',
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-sm)'
                      }}>
                        {daysLeft <= 0 ? 'Exam Today!' : `${daysLeft} Days Left`}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                No exam beacons scheduled. Stay ahead by adding your upcoming test dates.
              </p>
            )}
          </div>

          <button className="btn-secondary" onClick={onOpenAddExam}>
            <Plus size={14} />
            <span>ADD EXAM BEACON</span>
          </button>
        </div>
      </div>
    </div>
  );
};
