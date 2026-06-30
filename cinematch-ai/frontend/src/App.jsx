import React, { useState, useEffect } from 'react';
import { ToastProvider, useToast } from './components/ToastContext';
import { api } from './utils/api';
import AuthView from './views/AuthView';
import DashboardView from './views/DashboardView';
import SearchView from './views/SearchView';
import WatchlistView from './views/WatchlistView';
import AdminPanelView from './views/AdminPanelView';
import ProfileView from './views/ProfileView';
import MovieDetailModal from './components/MovieDetailModal';

import { 
  Play, Home, Search, Bookmark, Shield, User, LogOut, Menu, ChevronLeft, ChevronRight, Sun, Moon
} from 'lucide-react';

function CineMatchApp() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard', 'search', 'watchlist', 'admin', 'profile'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedMovieId, setSelectedMovieId] = useState(null);
  const [watchlistCount, setWatchlistCount] = useState(0);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  
  const { addToast } = useToast();

  useEffect(() => {
    checkSession();
    // Set theme on mount
    document.documentElement.setAttribute('data-theme', theme);
  }, []);

  const checkSession = async () => {
    const token = localStorage.getItem('cinematch_token');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const data = await api.getMe();
      setUser(data.user);
      fetchWatchlistCount(data.user.id);
    } catch (err) {
      localStorage.removeItem('cinematch_token');
      addToast('Session expired. Please log in again.', 'info');
    } finally {
      setLoading(false);
    }
  };

  const fetchWatchlistCount = async () => {
    try {
      const list = await api.getWatchlist();
      setWatchlistCount(list.length);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser);
    fetchWatchlistCount();
    setActiveView('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('cinematch_token');
    setUser(null);
    addToast('Logged out successfully.', 'success');
  };

  const handleThemeChange = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
    addToast(`Theme toggled to ${newTheme} mode.`, 'success');
  };

  const handleViewChange = (view) => {
    setActiveView(view);
    window.scrollTo(0, 0); // Reset scroll position
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', width: '100vw', alignItems: 'center', justifyContent: 'center', backgroundColor: '#141414', color: 'white' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <Play size={40} className="typing-dot" style={{ fill: '#E50914', color: '#E50914', strokeWidth: 1 }} />
          <span style={{ fontSize: '1.2rem', fontWeight: 700, letterSpacing: '1px' }}>CINEMATCH</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthSuccess={handleAuthSuccess} />;
  }

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <DashboardView 
            onSelectMovie={setSelectedMovieId} 
            watchlistCount={watchlistCount}
            user={user}
          />
        );
      case 'search':
        return <SearchView onSelectMovie={setSelectedMovieId} />;
      case 'watchlist':
        return (
          <WatchlistView 
            onSelectMovie={setSelectedMovieId} 
            onWatchlistChanged={fetchWatchlistCount}
          />
        );
      case 'admin':
        return <AdminPanelView onSelectMovie={setSelectedMovieId} />;
      case 'profile':
        return (
          <ProfileView 
            user={user} 
            onProfileUpdated={setUser} 
            currentTheme={theme}
            onThemeChange={handleThemeChange}
          />
        );
      default:
        return <DashboardView onSelectMovie={setSelectedMovieId} user={user} />;
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <Play size={20} style={{ display: 'inline', marginRight: '6px', fill: 'var(--accent-color)', color: 'var(--accent-color)', strokeWidth: 1, verticalAlign: 'middle' }} />
            CineMatch
          </div>
          <button 
            className="sidebar-toggle-btn"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          >
            {sidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>

        <ul className="sidebar-menu">
          <li className="sidebar-item">
            <div 
              className={`sidebar-link ${activeView === 'dashboard' ? 'active' : ''}`}
              onClick={() => handleViewChange('dashboard')}
            >
              <Home size={18} />
              {!sidebarCollapsed && <span>Dashboard</span>}
            </div>
          </li>
          <li className="sidebar-item">
            <div 
              className={`sidebar-link ${activeView === 'search' ? 'active' : ''}`}
              onClick={() => handleViewChange('search')}
            >
              <Search size={18} />
              {!sidebarCollapsed && <span>Search & Filters</span>}
            </div>
          </li>
          <li className="sidebar-item">
            <div 
              className={`sidebar-link ${activeView === 'watchlist' ? 'active' : ''}`}
              onClick={() => handleViewChange('watchlist')}
            >
              <Bookmark size={18} />
              {!sidebarCollapsed && (
                <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  Watchlist
                  {watchlistCount > 0 && (
                    <span style={{ backgroundColor: 'var(--accent-color)', color: 'white', fontSize: '0.7rem', padding: '0.1rem 0.4rem', borderRadius: '10px' }}>
                      {watchlistCount}
                    </span>
                  )}
                </span>
              )}
            </div>
          </li>


          {/* Admin Panel Option - Only for Admin Roles */}
          {user.role === 'admin' && (
            <li className="sidebar-item">
              <div 
                className={`sidebar-link ${activeView === 'admin' ? 'active' : ''}`}
                onClick={() => handleViewChange('admin')}
              >
                <Shield size={18} />
                {!sidebarCollapsed && <span>Admin Panel</span>}
              </div>
            </li>
          )}

          <li className="sidebar-item" style={{ marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
            <div 
              className={`sidebar-link ${activeView === 'profile' ? 'active' : ''}`}
              onClick={() => handleViewChange('profile')}
            >
              <User size={18} />
              {!sidebarCollapsed && <span>My Profile</span>}
            </div>
          </li>
          <li className="sidebar-item">
            <div 
              className="sidebar-link"
              onClick={handleLogout}
              style={{ color: 'var(--color-danger)' }}
            >
              <LogOut size={18} />
              {!sidebarCollapsed && <span>Logout</span>}
            </div>
          </li>
        </ul>

        {/* Sidebar Footer User Card */}
        {!sidebarCollapsed && (
          <div className="sidebar-footer">
            <div className="sidebar-avatar">
              {user.username[0].toUpperCase()}
            </div>
            <div className="sidebar-user-info">
              <span className="sidebar-username">{user.username}</span>
              <span className="sidebar-role">{user.role.toUpperCase()}</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        {renderActiveView()}
      </main>

      {/* Detailed Movie Modal Overlay */}
      {selectedMovieId && (
        <MovieDetailModal 
          movieId={selectedMovieId} 
          onClose={() => setSelectedMovieId(null)}
          onMovieUpdated={fetchWatchlistCount}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <CineMatchApp />
    </ToastProvider>
  );
}
