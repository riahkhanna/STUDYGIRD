import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config/api';
import { playAlarmChime, requestNotificationPermission, sendDesktopNotification } from '../utils/audio';
import { Play, Pause, RotateCcw, Coffee, Sparkles, Clock } from 'lucide-react';

const FOCUS_PRESETS = [
  { label: '25 min', value: 25 },
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
  { label: '90 min', value: 90 },
  { label: '2 hours', value: 120 },
];

const MODES = {
  FOCUS: 'FOCUS',
  SHORT_BREAK: 'SHORT_BREAK',
  LONG_BREAK: 'LONG_BREAK',
};

const STATUSES = {
  IDLE: 'IDLE',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
};

export const FocusSanctuary = ({ onFocusCompleted, userSubjects = [], initialSubject = '', onNavigate }) => {
  const { token } = useAuth();

  const [mode, setMode] = useState(MODES.FOCUS);
  const [status, setStatus] = useState(STATUSES.IDLE);

  const [selectedDurationMins, setSelectedDurationMins] = useState(25);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customMinsInput, setCustomMinsInput] = useState('');
  const [subject, setSubject] = useState(initialSubject || (userSubjects.length > 0 ? userSubjects[0] : ''));

  // Saved Focus State for resuming exact remaining time after breaks
  const [savedFocusState, setSavedFocusState] = useState(null);

  // Pending Tasks Selector
  const [userTasks, setUserTasks] = useState([]);
  const [selectedTaskTitle, setSelectedTaskTitle] = useState('');

  // Timestamp-based Timer Engine
  const [remainingMs, setRemainingMs] = useState(25 * 60 * 1000);
  const [targetEndTimestamp, setTargetEndTimestamp] = useState(null);

  const hasHandledCompletion = useRef(false);

  // Load active timer state from localStorage to survive navigation across routes
  useEffect(() => {
    try {
      const saved = localStorage.getItem('studygrid_focus_active_state');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.targetEndTimestamp && parsed.targetEndTimestamp > Date.now()) {
          setMode(parsed.mode);
          setStatus(STATUSES.RUNNING);
          setSelectedDurationMins(parsed.selectedDurationMins);
          setSubject(parsed.subject || '');
          setSavedFocusState(parsed.savedFocusState || null);
          setTargetEndTimestamp(parsed.targetEndTimestamp);
          setRemainingMs(parsed.targetEndTimestamp - Date.now());
        }
      }
    } catch (e) {
      console.error('Failed to load focus active state:', e);
    }
  }, []);

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    if (token) {
      fetch(`${API_BASE}/api/tasks`, { headers: { Authorization: `Bearer ${token}` } })
        .then(res => res.ok ? res.json() : [])
        .then(data => {
          const pending = data.filter(t => !t.is_completed);
          setUserTasks(pending);
        })
        .catch(err => console.error('Failed to load tasks for focus:', err));
    }
  }, [token]);

  useEffect(() => {
    if (initialSubject) {
      setSubject(initialSubject);
    } else if (userSubjects.length > 0 && !subject) {
      setSubject(userSubjects[0]);
    }
  }, [userSubjects, initialSubject]);

  // Save active timer state to localStorage
  useEffect(() => {
    if (status === STATUSES.RUNNING && targetEndTimestamp) {
      localStorage.setItem('studygrid_focus_active_state', JSON.stringify({
        mode,
        selectedDurationMins,
        subject,
        savedFocusState,
        targetEndTimestamp
      }));
    } else if (status === STATUSES.IDLE || status === STATUSES.COMPLETED) {
      localStorage.removeItem('studygrid_focus_active_state');
    }
  }, [status, targetEndTimestamp, mode, selectedDurationMins, subject, savedFocusState]);

  // SINGLE UNIFIED TICK LOOP DRIVEN BY TARGET TIMESTAMP
  useEffect(() => {
    if (status !== STATUSES.RUNNING || !targetEndTimestamp) {
      return;
    }

    hasHandledCompletion.current = false;

    const interval = setInterval(() => {
      const now = Date.now();
      const diff = targetEndTimestamp - now;

      if (diff <= 0) {
        clearInterval(interval);
        setRemainingMs(0);
        setTargetEndTimestamp(null);

        if (!hasHandledCompletion.current) {
          hasHandledCompletion.current = true;
          handleCompletion();
        }
      } else {
        setRemainingMs(diff);
      }
    }, 200);

    return () => clearInterval(interval);
  }, [targetEndTimestamp, status]);

  const handleCompletion = async () => {
    playAlarmChime();

    if (mode === MODES.FOCUS) {
      setStatus(STATUSES.COMPLETED);
      sendDesktopNotification('Focus Session Complete! 🎉', `Focus session complete. Time for a break!`);

      if (token) {
        try {
          await fetch(`${API_BASE}/api/focus/session`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              duration_minutes: selectedDurationMins,
              subject: subject || 'General Study'
            })
          });
          if (onFocusCompleted) onFocusCompleted();
        } catch (err) {
          console.error('Failed to log focus session:', err);
        }
      }
    } else {
      setStatus(STATUSES.COMPLETED);
      sendDesktopNotification('Break Complete! ☕', 'Break is over. Ready to focus again?');
    }
  };

  // CONTROLS
  const handleStartFocus = () => {
    let durationMins = selectedDurationMins;
    if (isCustomMode) {
      const parsed = parseInt(customMinsInput, 10);
      if (isNaN(parsed) || parsed <= 0) return;
      durationMins = parsed;
      setSelectedDurationMins(parsed);
    }

    const durationMs = durationMins * 60 * 1000;
    const targetEnd = Date.now() + durationMs;

    setMode(MODES.FOCUS);
    setRemainingMs(durationMs);
    setTargetEndTimestamp(targetEnd);
    setStatus(STATUSES.RUNNING);
  };

  const handlePause = () => {
    setTargetEndTimestamp(null);
    setStatus(STATUSES.PAUSED);
  };

  const handleResume = () => {
    const targetEnd = Date.now() + remainingMs;
    setTargetEndTimestamp(targetEnd);
    setStatus(STATUSES.RUNNING);
  };

  const handleReset = async () => {
    // If resetting an active or paused Focus session with >= 1 min of study done, log partial time
    if (mode === MODES.FOCUS && (status === STATUSES.RUNNING || status === STATUSES.PAUSED) && token) {
      const initialMs = selectedDurationMins * 60 * 1000;
      const elapsedMs = initialMs - remainingMs;
      const elapsedMins = Math.round(elapsedMs / 60000);

      if (elapsedMins >= 1) {
        try {
          await fetch(`${API_BASE}/api/focus/session`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              duration_minutes: elapsedMins,
              subject: subject || 'General Study'
            })
          });
          if (onFocusCompleted) onFocusCompleted();
        } catch (err) {
          console.error('Failed to log partial focus session:', err);
        }
      }
    }

    setTargetEndTimestamp(null);
    setStatus(STATUSES.IDLE);
    setSavedFocusState(null);
    localStorage.removeItem('studygrid_focus_active_state');

    if (mode === MODES.FOCUS) {
      setRemainingMs(selectedDurationMins * 60 * 1000);
    } else if (mode === MODES.SHORT_BREAK) {
      setRemainingMs(5 * 60 * 1000);
    } else if (mode === MODES.LONG_BREAK) {
      setRemainingMs(15 * 60 * 1000);
    }
  };

  const handleTakeBreak = (breakMode = MODES.SHORT_BREAK, mins = 5) => {
    // Preserve current Focus Session's remaining time if paused/running
    if (mode === MODES.FOCUS && status !== STATUSES.IDLE) {
      setSavedFocusState({
        remainingMs,
        selectedDurationMins,
        subject
      });
    }

    const durationMs = mins * 60 * 1000;
    const targetEnd = Date.now() + durationMs;

    setMode(breakMode);
    setRemainingMs(durationMs);
    setTargetEndTimestamp(targetEnd);
    setStatus(STATUSES.RUNNING);
  };

  const handleResumeSavedFocus = () => {
    if (savedFocusState) {
      const targetEnd = Date.now() + savedFocusState.remainingMs;
      setMode(MODES.FOCUS);
      setSelectedDurationMins(savedFocusState.selectedDurationMins);
      setSubject(savedFocusState.subject);
      setRemainingMs(savedFocusState.remainingMs);
      setTargetEndTimestamp(targetEnd);
      setStatus(STATUSES.RUNNING);
      setSavedFocusState(null);
    } else {
      handleStartFocus();
    }
  };

  const formatTime = (ms) => {
    const totalSecs = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
    if (hours > 0) return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
    return `${pad(mins)}:${pad(secs)}`;
  };

  const isBreakMode = mode === MODES.SHORT_BREAK || mode === MODES.LONG_BREAK;

  const getContainerAuraStyle = () => {
    if (isBreakMode) {
      return {
        backgroundColor: 'var(--break-short-bg)',
        borderColor: 'var(--accent-mint)',
        boxShadow: '0 0 40px var(--break-short-aura)',
      };
    }
    return {
      backgroundColor: 'var(--focus-bg)',
      borderColor: 'var(--accent-amber)',
      boxShadow: '0 0 40px var(--focus-aura)',
    };
  };

  return (
    <div className="horizon-container" style={{ maxWidth: 900 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Clock size={24} color={isBreakMode ? 'var(--accent-mint)' : 'var(--accent-amber)'} />
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700 }}>
              {isBreakMode ? (mode === MODES.SHORT_BREAK ? 'Short Break Sanctuary' : 'Long Break Sanctuary') : 'Focus Sanctuary'}
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              {isBreakMode
                ? 'Rest your eyes and stretch before returning to focus.'
                : 'Distraction-free focus timer powered by timestamp accuracy.'}
            </p>
          </div>
        </div>

        {savedFocusState && (
          <button className="btn-secondary" onClick={handleResumeSavedFocus} style={{ border: '1px solid var(--accent-amber)', color: 'var(--accent-amber)' }}>
            <span>Resume Focus ({formatTime(savedFocusState.remainingMs)} remaining)</span>
          </button>
        )}
      </div>

      <div 
        className="horizon-canvas-wrapper" 
        style={{ 
          padding: '40px 32px', 
          textAlign: 'center', 
          transition: 'all var(--transition-spatial)',
          ...getContainerAuraStyle()
        }}
      >
        {/* Mode Switcher Pills (Focus, Short Break, Long Break, Custom) */}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 28 }}>
          <button
            className={`nav-link ${mode === MODES.FOCUS && !isCustomMode ? 'active' : ''}`}
            onClick={() => {
              setIsCustomMode(false);
              setMode(MODES.FOCUS);
              setStatus(STATUSES.IDLE);
              setSelectedDurationMins(25);
              setRemainingMs(25 * 60 * 1000);
            }}
            style={{ padding: '8px 16px', fontSize: 13 }}
          >
            Focus (25m)
          </button>

          <button
            className={`nav-link ${mode === MODES.SHORT_BREAK ? 'active' : ''}`}
            onClick={() => {
              setIsCustomMode(false);
              handleTakeBreak(MODES.SHORT_BREAK, 5);
            }}
            style={{ padding: '8px 16px', fontSize: 13 }}
          >
            <Coffee size={14} />
            <span>Short Break (5m)</span>
          </button>

          <button
            className={`nav-link ${mode === MODES.LONG_BREAK ? 'active' : ''}`}
            onClick={() => {
              setIsCustomMode(false);
              handleTakeBreak(MODES.LONG_BREAK, 15);
            }}
            style={{ padding: '8px 16px', fontSize: 13 }}
          >
            <Coffee size={14} color="var(--accent-azure)" />
            <span>Long Break (15m)</span>
          </button>
        </div>

        {/* Subject & Preset Options (IDLE State) */}
        {status === STATUSES.IDLE && mode === MODES.FOCUS && (
          <div style={{ maxWidth: 640, margin: '0 auto 32px auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              {/* Subject Dropdown */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="form-label" style={{ marginBottom: 0 }}>Subject:</span>
                {userSubjects.length > 0 ? (
                  <select 
                    className="form-select"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    style={{ width: 180, fontWeight: 600 }}
                  >
                    {userSubjects.map((s, idx) => (
                      <option key={idx} value={s}>{s}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Subject (e.g. General Study)"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    style={{ width: 180 }}
                  />
                )}
              </div>

              {/* Task Selector Dropdown */}
              {userTasks.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="form-label" style={{ marginBottom: 0 }}>Focus Task:</span>
                  <select
                    className="form-select"
                    value={selectedTaskTitle}
                    onChange={(e) => {
                      setSelectedTaskTitle(e.target.value);
                      if (e.target.value) setSubject(e.target.value);
                    }}
                    style={{ width: 220, fontWeight: 600 }}
                  >
                    <option value="">(Optional Focus Task)</option>
                    {userTasks.map(t => (
                      <option key={t.id} value={t.title}>{t.title}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Duration Presets Pills */}
            <div>
              <div className="form-label" style={{ marginBottom: 10 }}>Select Focus Duration:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                {FOCUS_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={`nav-link ${!isCustomMode && selectedDurationMins === preset.value ? 'active' : ''}`}
                    onClick={() => {
                      setIsCustomMode(false);
                      setSelectedDurationMins(preset.value);
                      setRemainingMs(preset.value * 60 * 1000);
                    }}
                    style={{ padding: '10px 18px' }}
                  >
                    {preset.label}
                  </button>
                ))}

                <button
                  type="button"
                  className={`nav-link ${isCustomMode ? 'active' : ''}`}
                  onClick={() => setIsCustomMode(true)}
                  style={{ padding: '10px 18px' }}
                >
                  Custom
                </button>
              </div>

              {isCustomMode && (
                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="Enter minutes (e.g. 35)"
                    value={customMinsInput}
                    onChange={(e) => setCustomMinsInput(e.target.value)}
                    style={{ width: 180, textAlign: 'center' }}
                    min="1"
                    max="480"
                  />
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>mins</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* OVERSIZED COUNTDOWN DISPLAY */}
        <div style={{ margin: '24px 0' }}>
          <div style={{ 
            fontFamily: 'var(--font-display)', 
            fontSize: '5.5rem', 
            fontWeight: 700, 
            lineHeight: 1, 
            letterSpacing: '-0.04em',
            color: isBreakMode ? 'var(--accent-mint)' : 'var(--text-primary)'
          }}>
            {formatTime(remainingMs)}
          </div>

          <div style={{ 
            marginTop: 12, 
            fontSize: 14, 
            fontWeight: 600, 
            color: 'var(--text-secondary)', 
            textTransform: 'uppercase', 
            letterSpacing: '0.08em' 
          }}>
            {isBreakMode 
              ? `${mode === MODES.SHORT_BREAK ? 'Short' : 'Long'} Break Mode` 
              : `${subject || 'Focus Mode'}`}
          </div>
        </div>

        {/* TIMER CONTROLS */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
          {status === STATUSES.IDLE && mode === MODES.FOCUS && (
            <button className="btn-primary" onClick={handleStartFocus} style={{ padding: '14px 36px', fontSize: 16 }}>
              <Play size={18} />
              <span>Begin Focus Session</span>
            </button>
          )}

          {status === STATUSES.RUNNING && (
            <>
              <button className="btn-primary" onClick={handlePause} style={{ padding: '12px 28px' }}>
                <Pause size={18} />
                <span>Pause</span>
              </button>

              {mode === MODES.FOCUS && (
                <button className="btn-secondary" onClick={() => handleTakeBreak(MODES.SHORT_BREAK, 5)}>
                  <Coffee size={16} color="var(--accent-mint)" />
                  <span>Take Short Break (5m)</span>
                </button>
              )}

              <button className="btn-secondary" onClick={handleReset}>
                <RotateCcw size={16} />
                <span>Reset</span>
              </button>
            </>
          )}

          {status === STATUSES.PAUSED && (
            <>
              <button className="btn-primary" onClick={handleResume} style={{ padding: '12px 28px' }}>
                <Play size={18} />
                <span>Resume Timer</span>
              </button>

              {mode === MODES.FOCUS && (
                <button className="btn-secondary" onClick={() => handleTakeBreak(MODES.SHORT_BREAK, 5)}>
                  <Coffee size={16} color="var(--accent-mint)" />
                  <span>Take Short Break (5m)</span>
                </button>
              )}

              <button className="btn-secondary" onClick={handleReset}>
                <RotateCcw size={16} />
                <span>Reset</span>
              </button>
            </>
          )}
        </div>

        {/* FOCUS COMPLETION MODAL */}
        {status === STATUSES.COMPLETED && mode === MODES.FOCUS && (
          <div style={{
            marginTop: 28,
            padding: 24,
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--accent-amber)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-md)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--accent-amber)', marginBottom: 8 }}>
              <Sparkles size={24} />
              <h2 style={{ fontSize: 22, fontWeight: 700 }}>Focus Session Complete!</h2>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
              Focus session complete. Time for a break!
            </p>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={() => handleTakeBreak(MODES.SHORT_BREAK, 5)}>
                <Coffee size={16} />
                <span>Start Short Break (5m)</span>
              </button>

              <button className="btn-secondary" onClick={() => handleTakeBreak(MODES.LONG_BREAK, 15)}>
                <Coffee size={16} color="var(--accent-azure)" />
                <span>Start Long Break (15m)</span>
              </button>

              <button className="btn-secondary" onClick={handleReset}>
                <span>Skip Break / Done</span>
              </button>
            </div>
          </div>
        )}

        {/* BREAK COMPLETION MODAL */}
        {status === STATUSES.COMPLETED && isBreakMode && (
          <div style={{
            marginTop: 28,
            padding: 24,
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--accent-mint)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-md)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'var(--accent-mint)', marginBottom: 8 }}>
              <Coffee size={24} />
              <h2 style={{ fontSize: 22, fontWeight: 700 }}>Break Complete!</h2>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
              Break is over. Ready to focus again?
            </p>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={handleResumeSavedFocus}>
                <Play size={16} />
                <span>Resume Focus {savedFocusState ? `(${formatTime(savedFocusState.remainingMs)})` : ''}</span>
              </button>

              <button className="btn-secondary" onClick={() => handleTakeBreak(MODES.SHORT_BREAK, 5)}>
                <Coffee size={16} />
                <span>Start Another Break (5m)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
