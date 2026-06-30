import React, { useState, useEffect } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../utils/api';
import { User, Mail, Shield, Check, Lock, Sun, Moon, Sparkles, BookOpen } from 'lucide-react';

const AVAILABLE_GENRES = [
  'Action', 'Sci-Fi', 'Drama', 'Comedy', 'Adventure', 
  'Thriller', 'Animation', 'Fantasy', 'Family', 'Crime', 
  'Music', 'Western', 'Horror', 'Mystery', 'History', 'Biography'
];

export default function ProfileView({ user, onProfileUpdated, currentTheme, onThemeChange }) {
  const [favoriteGenres, setFavoriteGenres] = useState(user.favoriteGenres || []);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // User stats
  const [stats, setStats] = useState({ watchedCount: 0, reviewsCount: 0 });
  const { addToast } = useToast();

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const history = await api.getHistory();
      const watchlist = await api.getWatchlist();
      
      // Filter out reviews count by fetching movies and reviews list
      const me = await api.getMe();
      
      setStats({
        watchedCount: history.length,
        watchlistCount: watchlist.length
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenreToggle = (genre) => {
    setFavoriteGenres(prev => 
      prev.includes(genre)
        ? prev.filter(g => g !== genre)
        : [...prev, genre]
    );
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = { favoriteGenres };

    if (password) {
      if (password !== confirmPassword) {
        addToast('Passwords do not match.', 'error');
        setSubmitting(false);
        return;
      }
      if (password.length < 6) {
        addToast('Password must be at least 6 characters.', 'error');
        setSubmitting(false);
        return;
      }
      payload.password = password;
    }

    try {
      const data = await api.updateProfile(payload);
      addToast('Profile updated successfully!', 'success');
      setPassword('');
      setConfirmPassword('');
      onProfileUpdated(data.user);
    } catch (err) {
      addToast('Failed to update profile.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animated-fade">
      <div className="profile-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '2.5rem' }}>
          <div className="sidebar-avatar" style={{ width: '60px', height: '60px', fontSize: '1.75rem' }}>
            {user.username[0].toUpperCase()}
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{user.username}</h2>
            <div style={{ display: 'flex', gap: '1rem', color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.25rem', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}><Mail size={14} /> {user.email}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}><Shield size={14} /> Role: {user.role}</span>
            </div>
          </div>
        </div>

        {/* Info/Stats Card Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2.5rem' }}>
          <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '1.25rem', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <BookOpen size={24} style={{ color: 'var(--accent-color)' }} />
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.watchedCount}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Movies Watched</div>
            </div>
          </div>
          <div style={{ backgroundColor: 'var(--bg-tertiary)', padding: '1.25rem', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Sparkles size={24} style={{ color: '#f1c40f' }} />
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>{stats.watchlistCount || 0}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Watchlist Size</div>
            </div>
          </div>
        </div>

        {/* Preferences / Theme Toggle */}
        <div style={{ marginBottom: '2.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.5rem' }}>
          <h3 style={{ marginBottom: '1rem', fontWeight: 700 }}>App Preferences</h3>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-tertiary)', padding: '1rem 1.25rem', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.95rem' }}>
              {currentTheme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
              Visual Theme Mode
            </span>
            <button 
              className="btn btn-secondary" 
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0.4rem 1rem' }}
              onClick={() => onThemeChange(currentTheme === 'dark' ? 'light' : 'dark')}
            >
              {currentTheme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </button>
          </div>
        </div>

        {/* Update Profile Form */}
        <form onSubmit={handleSaveProfile}>
          <h3 style={{ marginBottom: '1rem', fontWeight: 700 }}>Personal Recommendations Settings</h3>
          
          <div className="form-group" style={{ marginBottom: '2rem' }}>
            <label>My Favorite Genres (Select multiple to customize algorithm output)</label>
            <div className="genres-selection-grid">
              {AVAILABLE_GENRES.map(g => (
                <div 
                  key={g} 
                  className={`genre-checkbox-label ${favoriteGenres.includes(g) ? 'selected' : ''}`}
                  onClick={() => handleGenreToggle(g)}
                >
                  {favoriteGenres.includes(g) && <Check size={12} style={{ color: 'var(--accent-color)' }} />}
                  {g}
                </div>
              ))}
            </div>
          </div>

          <h3 style={{ marginBottom: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Lock size={18} /> Security Settings
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
            <div className="form-group">
              <label>New Password (leave blank to keep current)</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="At least 6 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Confirm Password</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="At least 6 characters"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '200px' }} disabled={submitting}>
            {submitting ? 'Saving Changes...' : 'Save Settings'}
          </button>
        </form>
      </div>
    </div>
  );
}
