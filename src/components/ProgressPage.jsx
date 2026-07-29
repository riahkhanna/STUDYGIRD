import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Flame, Clock, CheckCircle2, TrendingUp, Sparkles, Award, Play, Calendar } from 'lucide-react';

export const ProgressPage = () => {
  const { token } = useAuth();
  const [analytics, setAnalytics] = useState({
    totalSessions: 0,
    totalMinutes: 0,
    totalHours: '0.0',
    todayMinutes: 0,
    weekMinutes: 0,
    streakDays: 0,
    weeklyActivity: [],
    recentSessions: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) loadAnalytics();
  }, [token]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/focus/analytics', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (err) {
      console.error('Failed to load progress analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  const getMomentumStatus = () => {
    if (analytics.streakDays >= 3 || analytics.weekMinutes >= 180) {
      return { label: 'RISING MOMENTUM', color: 'var(--accent-amber)', icon: Flame };
    }
    if (analytics.totalSessions > 0) {
      return { label: 'STABLE STUDY RHYTHM', color: 'var(--accent-teal)', icon: TrendingUp };
    }
    return { label: 'BUILDING MOMENTUM', color: 'var(--text-muted)', icon: Sparkles };
  };

  const momentum = getMomentumStatus();
  const MomentumIcon = momentum.icon;

  if (loading) {
    return (
      <div className="cinematic-dashboard-container" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <div style={{ color: 'var(--text-secondary)', fontSize: 16 }}>Loading performance observatory...</div>
      </div>
    );
  }

  return (
    <div className="cinematic-dashboard-container" style={{ gap: 28 }}>
      {/* 1. OBSERVATORY HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: 'var(--accent-amber)', marginBottom: 6, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} />
            <span>ACADEMIC PERFORMANCE OBSERVATORY</span>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)' }}>Study Rhythm & Momentum</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
            Track your study velocity, streak consistency, and focus volume over time.
          </p>
        </div>

        {/* Momentum Status Badge */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          backgroundColor: 'var(--bg-surface)',
          border: `1px solid ${momentum.color}`,
          borderRadius: 'var(--radius-full)',
          padding: '8px 18px',
          boxShadow: `0 0 16px ${momentum.color}22`
        }}>
          <MomentumIcon size={16} color={momentum.color} />
          <span style={{ fontSize: 12, fontWeight: 800, color: momentum.color, letterSpacing: '0.08em' }}>
            {momentum.label}
          </span>
        </div>
      </div>

      {analytics.totalSessions > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          
          {/* 2. CENTRAL STREAK ORBIT & METRICS OVERVIEW */}
          <div style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 32,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 28,
            alignItems: 'center'
          }}>
            {/* STREAK ORBIT VISUALIZATION */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              backgroundColor: 'var(--bg-canvas)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              position: 'relative'
            }}>
              <div style={{
                width: 140,
                height: 140,
                borderRadius: '50%',
                border: '4px solid var(--accent-amber)',
                boxShadow: '0 0 30px var(--accent-amber-subtle)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12
              }}>
                <Flame size={32} color="var(--accent-amber)" />
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 800, color: 'var(--accent-amber)', lineHeight: 1, marginTop: 4 }}>
                  {analytics.streakDays}
                </div>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginTop: 2 }}>
                  DAYS STREAK
                </div>
              </div>

              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'center' }}>
                Unbroken consecutive active study days
              </div>
            </div>

            {/* METRICS GRID */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <div style={{ padding: 16, backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>TODAY'S FOCUS</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--accent-amber)', marginTop: 4 }}>
                  {analytics.todayMinutes} mins
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>Completed today</div>
              </div>

              <div style={{ padding: 16, backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>WEEKLY VOLUME</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--accent-teal)', marginTop: 4 }}>
                  {(analytics.weekMinutes / 60).toFixed(1)} hrs
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>Last 7 days</div>
              </div>

              <div style={{ padding: 16, backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>TOTAL FOCUS HOURS</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {analytics.totalHours} hrs
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{analytics.totalMinutes} total minutes</div>
              </div>

              <div style={{ padding: 16, backgroundColor: 'var(--bg-canvas)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>COMPLETED SESSIONS</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color: 'var(--accent-mint)', marginTop: 4 }}>
                  {analytics.totalSessions}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>Logged sessions</div>
              </div>
            </div>
          </div>

          {/* 3. WEEKLY FOCUS RHYTHM HORIZON (ARCHITECTURAL DATA VISUALIZATION) */}
          <div style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 28
          }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
              <TrendingUp size={20} color="var(--accent-amber)" />
              <span>Weekly Focus Rhythm Horizon</span>
            </div>

            {analytics.weeklyActivity.length > 0 ? (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, height: 200, paddingTop: 20 }}>
                {analytics.weeklyActivity.map((day, idx) => {
                  const maxMins = Math.max(...analytics.weeklyActivity.map(d => d.minutes), 60);
                  const heightPercent = Math.max(12, (day.minutes / maxMins) * 100);
                  return (
                    <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, height: '100%', justifyContent: 'flex-end' }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent-amber)' }}>
                        {day.minutes > 0 ? `${day.minutes}m` : ''}
                      </div>
                      <div style={{
                        width: '100%',
                        maxWidth: 44,
                        height: `${heightPercent}%`,
                        backgroundColor: 'var(--accent-amber)',
                        borderRadius: 'var(--radius-sm)',
                        boxShadow: '0 0 16px var(--accent-amber-subtle)',
                        transition: 'height var(--transition-spatial)'
                      }} />
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
                        {day.date.slice(5)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
                No focus activity logged for the past 7 days.
              </div>
            )}
          </div>

          {/* 4. RECENT COMPLETED SESSIONS TIMELINE */}
          {analytics.recentSessions && analytics.recentSessions.length > 0 && (
            <div style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 24
            }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={18} color="var(--accent-mint)" />
                <span>Recent Completed Focus Sessions</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {analytics.recentSessions.map((session) => (
                  <div
                    key={session.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '14px 18px',
                      backgroundColor: 'var(--bg-canvas)',
                      borderLeft: '4px solid var(--accent-mint)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {session.subject}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        Completed on {new Date(session.completed_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>

                    <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent-mint)', backgroundColor: 'var(--break-short-aura)', padding: '4px 10px', borderRadius: 'var(--radius-sm)' }}>
                      +{session.duration_minutes} mins
                    </span>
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
          <div className="empty-title" style={{ fontSize: 24, fontWeight: 800, marginTop: 12 }}>Your academic momentum starts here</div>
          <div className="empty-desc" style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 460, marginTop: 6 }}>
            Engage your first Focus Session in the Focus Sanctuary to start building your study streak and tracking performance metrics.
          </div>
        </div>
      )}
    </div>
  );
};
