import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { BackgroundCanvas } from './components/BackgroundCanvas';
import { Header } from './components/Header';
import { QuoteCarousel } from './components/QuoteCarousel';
import { HorizonStream } from './components/HorizonStream';
import { TimetablePage } from './components/TimetablePage';
import { FocusSanctuary } from './components/FocusSanctuary';
import { ExamsPage } from './components/ExamsPage';
import { TasksPage } from './components/TasksPage';
import { AuthModal } from './components/AuthModal';
import { API_BASE } from './config/api';

const MainApp = () => {
  const { user, token, loading } = useAuth();
  const [currentView, setCurrentView] = useState('horizon');
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);
  const [userSubjects, setUserSubjects] = useState([]);
  const [selectedFocusSubject, setSelectedFocusSubject] = useState('');

  const loadUserSubjects = () => {
    if (token) {
      fetch(`${API_BASE}/api/timetable`, { headers: { Authorization: `Bearer ${token}` } })
        .then(res => res.ok ? res.json() : [])
        .then(data => {
          const uniqueSubjects = Array.from(new Set(data.map(c => c.subject.trim()).filter(Boolean)));
          setUserSubjects(uniqueSubjects);
        })
        .catch(err => console.error('Failed to load user subjects:', err));
    }
  };

  useEffect(() => {
    loadUserSubjects();
  }, [token, dashboardRefreshKey]);

  const handleFocusCompleted = () => {
    setDashboardRefreshKey(prev => prev + 1);
  };

  const handleNavigateToFocus = (view, targetSubject) => {
    if (targetSubject) {
      setSelectedFocusSubject(targetSubject);
    }
    setCurrentView(view);
  };

  if (loading) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        gap: 16,
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)'
      }}>
        <div className="brand-icon" style={{ width: 48, height: 48, fontSize: 24 }}>S</div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 18, letterSpacing: '0.04em' }}>
          INITIALIZING ACADEMIC UNIVERSE...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthModal />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <BackgroundCanvas isFocusActive={currentView === 'focus'} />

      <Header currentView={currentView} setCurrentView={setCurrentView} />
      <QuoteCarousel />

      <main style={{ flex: 1, position: 'relative', zIndex: 2 }}>
        {currentView === 'horizon' && (
          <HorizonStream 
            key={dashboardRefreshKey}
            onOpenAddClass={() => setCurrentView('timetable')}
            onOpenAddExam={() => setCurrentView('exams')}
            onNavigate={(view) => setCurrentView(view)}
          />
        )}

        {currentView === 'timetable' && (
          <TimetablePage 
            onTimetableUpdated={() => {
              loadUserSubjects();
              setDashboardRefreshKey(prev => prev + 1);
            }} 
            onNavigateToFocus={handleNavigateToFocus}
          />
        )}

        {currentView === 'focus' && (
          <FocusSanctuary 
            onFocusCompleted={handleFocusCompleted} 
            userSubjects={userSubjects}
            initialSubject={selectedFocusSubject}
            onNavigate={(view) => setCurrentView(view)}
          />
        )}

        {currentView === 'exams' && (
          <ExamsPage onNavigateToFocus={handleNavigateToFocus} />
        )}

        {currentView === 'tasks' && (
          <TasksPage 
            onTasksUpdated={() => setDashboardRefreshKey(prev => prev + 1)}
            onNavigateToFocus={handleNavigateToFocus}
          />
        )}
      </main>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <MainApp />
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
