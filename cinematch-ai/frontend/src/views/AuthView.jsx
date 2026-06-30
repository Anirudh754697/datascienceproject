import React, { useState } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../utils/api';
import { Play } from 'lucide-react';

const AVAILABLE_GENRES = [
  'Action', 'Sci-Fi', 'Drama', 'Comedy', 'Adventure', 
  'Thriller', 'Animation', 'Fantasy', 'Family', 'Crime', 
  'Music', 'Western', 'Horror', 'Mystery', 'History', 'Biography'
];

export default function AuthView({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  
  // Sign up fields
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [favoriteGenres, setFavoriteGenres] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const handleGenreToggle = (genre) => {
    setFavoriteGenres(prev => 
      prev.includes(genre)
        ? prev.filter(g => g !== genre)
        : [...prev, genre]
    );
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!emailOrUsername || !password) {
      addToast('Please fill in all fields.', 'error');
      return;
    }
    
    setLoading(true);
    try {
      const data = await api.login(emailOrUsername, password);
      localStorage.setItem('cinematch_token', data.token);
      addToast(`Welcome back, ${data.user.username}!`, 'success');
      onAuthSuccess(data.user);
    } catch (err) {
      addToast(err.message || 'Login failed. Please check credentials.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (!username || !email || !password) {
      addToast('Please fill in all fields.', 'error');
      return;
    }

    setLoading(true);
    try {
      const data = await api.signup(username, email, password, favoriteGenres);
      localStorage.setItem('cinematch_token', data.token);
      addToast(`Account created successfully. Welcome, ${data.user.username}!`, 'success');
      onAuthSuccess(data.user);
    } catch (err) {
      addToast(err.message || 'Signup failed. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page" style={{ backgroundImage: `url('https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1600')` }}>
      <div className="auth-overlay" />
      <div className="auth-card animated-fade">
        <div className="auth-logo">
          <Play size={28} style={{ display: 'inline', marginRight: '8px', fill: 'var(--accent-color)', color: 'var(--accent-color)', strokeWidth: 1 }} />
          CINEMATCH
        </div>

        {isLogin ? (
          <form onSubmit={handleLoginSubmit}>
            <h2 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Sign In</h2>
            
            <div className="form-group">
              <label>Email or Username</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. moviefan or user@cinematch.com"
                value={emailOrUsername}
                onChange={e => setEmailOrUsername(e.target.value)}
                required
              />
            </div>
            
            <div className="form-group">
              <label>Password</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </button>

            <p className="auth-toggle-prompt">
              New to CineMatch?{' '}
              <span className="auth-toggle-link" onClick={() => setIsLogin(false)}>
                Sign up now.
              </span>
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '1rem' }}>
              Quick Login: <strong>user@cinematch.com</strong> / <strong>user123</strong> (User) or <strong>admin@cinematch.com</strong> / <strong>admin123</strong> (Admin)
            </p>
          </form>
        ) : (
          <form onSubmit={handleSignupSubmit}>
            <h2 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Create Account</h2>
            
            <div className="form-group">
              <label>Username</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. moviefan"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
              />
            </div>
            
            <div className="form-group">
              <label>Email Address</label>
              <input 
                type="email" 
                className="form-input" 
                placeholder="user@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            
            <div className="form-group">
              <label>Password</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="At least 6 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Favorite Genres (Select multiple)</label>
              <div className="genres-selection-grid" style={{ maxHeight: '120px', overflowY: 'auto', padding: '4px' }}>
                {AVAILABLE_GENRES.map(g => (
                  <div 
                    key={g} 
                    className={`genre-checkbox-label ${favoriteGenres.includes(g) ? 'selected' : ''}`}
                    onClick={() => handleGenreToggle(g)}
                  >
                    {g}
                  </div>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
              {loading ? 'Creating Account...' : 'Sign Up'}
            </button>

            <p className="auth-toggle-prompt">
              Already have an account?{' '}
              <span className="auth-toggle-link" onClick={() => setIsLogin(true)}>
                Sign in.
              </span>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
