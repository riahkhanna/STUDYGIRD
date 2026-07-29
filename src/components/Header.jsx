import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { 
  LayoutDashboard, Calendar, Clock, Award, CheckSquare, Sun, Moon, LogOut 
} from 'lucide-react';

export const Header = ({ currentView, setCurrentView }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const getInitials = (name) => {
    if (!name) return 'S';
    return name
      .split(' ')
      .map(part => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const navItems = [
    { id: 'horizon', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'focus', label: 'Focus', icon: Clock },
    { id: 'exams', label: 'Exams', icon: Award },
    { id: 'tasks', label: 'Planner', icon: CheckSquare },
  ];

  return (
    <header className="spatial-header">
      {/* Brand Wordmark Emblem */}
      <div className="brand-emblem" onClick={() => setCurrentView('horizon')}>
        <div className="brand-icon">S</div>
        <span className="brand-wordmark">STUDYGRID</span>
      </div>

      {/* Main Navigation Links */}
      <nav className="nav-links">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              className={`nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setCurrentView(item.id)}
            >
              <Icon size={16} className="nav-icon" />
              <span>{item.label}</span>
              {isActive && <div className="active-glow-indicator" />}
            </button>
          );
        })}
      </nav>

      {/* Profile & Controls */}
      <div className="header-actions">
        <button
          className="theme-toggle-btn"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div className="user-profile-pill">
          <div className="user-avatar">{getInitials(user?.name)}</div>
          <span className="user-name">{user?.name}</span>

          <button
            onClick={logout}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              marginLeft: 6,
              display: 'flex',
              alignItems: 'center'
            }}
            title="Log Out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
