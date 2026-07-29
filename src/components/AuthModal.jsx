import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogIn, UserPlus } from 'lucide-react';

export const AuthModal = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (!email.trim() || !password) {
      setLocalError('Please fill in all required fields.');
      return;
    }

    if (!isLogin) {
      if (!name.trim()) {
        setLocalError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match. Please verify your password.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Password must be at least 6 characters long.');
        return;
      }
    }

    try {
      setLoading(true);
      if (isLogin) {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      const msg = (err.message || '').toLowerCase();
      if (msg.includes('invalid') || msg.includes('incorrect') || msg.includes('401') || msg.includes('credentials')) {
        setLocalError('Email or password is incorrect.');
      } else if (msg.includes('already') || msg.includes('exists')) {
        setLocalError('An account with this email address already exists.');
      } else {
        setLocalError('Unable to sign you in right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ backdropFilter: 'blur(16px)', backgroundColor: 'rgba(11, 15, 23, 0.85)' }}>
      <div className="modal-content" style={{ maxWidth: 440 }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div className="brand-icon" style={{ width: 48, height: 48, fontSize: 24, margin: '0 auto 12px auto' }}>S</div>
          <h2 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>STUDYGRID</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
            {isLogin ? 'Log in to access your spatial academic horizon' : 'Create your personal account to begin your academic horizon'}
          </p>
        </div>

        {/* Login / Register Tab Switcher */}
        <div style={{
          display: 'flex',
          backgroundColor: 'var(--bg-canvas)',
          padding: 4,
          borderRadius: 'var(--radius-full)',
          marginBottom: 20,
          border: '1px solid var(--border-subtle)'
        }}>
          <button
            type="button"
            className={`nav-link ${isLogin ? 'active' : ''}`}
            onClick={() => { setIsLogin(true); setLocalError(''); }}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            <LogIn size={14} />
            <span>Login</span>
          </button>
          <button
            type="button"
            className={`nav-link ${!isLogin ? 'active' : ''}`}
            onClick={() => { setIsLogin(false); setLocalError(''); }}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            <UserPlus size={14} />
            <span>Register</span>
          </button>
        </div>

        {localError && (
          <div style={{
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#EF4444',
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            fontSize: 13,
            marginBottom: 16,
          }}>
            {localError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required={!isLogin}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-input"
              placeholder="student@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: !isLogin ? 14 : 24 }}>
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {!isLogin && (
            <div className="form-group" style={{ marginBottom: 24 }}>
              <label className="form-label">Confirm Password</label>
              <input
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required={!isLogin}
              />
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ width: '100%', justifyContent: 'center', padding: '12px 24px' }}
          >
            {loading ? 'Processing...' : (isLogin ? 'Log In to StudyGrid' : 'Create Account')}
          </button>
        </form>
      </div>
    </div>
  );
};
