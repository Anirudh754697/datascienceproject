import React, { useState, useEffect } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../utils/api';
import { Trash2, CheckCircle2, Circle, Eye, Star, Calendar } from 'lucide-react';

export default function WatchlistView({ onSelectMovie, onWatchlistChanged }) {
  const [activeTab, setActiveTab] = useState('watchlist'); // 'watchlist' or 'history'
  const [watchlist, setWatchlist] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'watchlist') {
        const data = await api.getWatchlist();
        setWatchlist(data);
      } else {
        const data = await api.getHistory();
        setHistory(data);
      }
    } catch (err) {
      addToast('Failed to load listing details.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (movieId, e) => {
    e.stopPropagation();
    try {
      await api.removeFromWatchlist(movieId);
      setWatchlist(prev => prev.filter(w => w.movieId !== movieId));
      addToast('Removed from watchlist.', 'success');
      onWatchlistChanged();
    } catch (err) {
      addToast('Failed to remove item.', 'error');
    }
  };

  const handleToggleWatched = async (movieId, currentStatus, e) => {
    e.stopPropagation();
    try {
      const newStatus = !currentStatus;
      await api.toggleWatchedStatus(movieId, newStatus);
      setWatchlist(prev => 
        prev.map(w => w.movieId === movieId ? { ...w, watched: newStatus } : w)
      );
      addToast(newStatus ? 'Marked as Watched.' : 'Marked as Unwatched.', 'success');
      onWatchlistChanged();
    } catch (err) {
      addToast('Failed to update watch status.', 'error');
    }
  };

  return (
    <div className="animated-fade">
      {/* Tabs Row */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', marginBottom: '2rem', gap: '2rem' }}>
        <button 
          style={{ 
            background: 'none', 
            border: 'none', 
            color: activeTab === 'watchlist' ? 'var(--text-primary)' : 'var(--text-muted)', 
            fontSize: '1.1rem', 
            fontWeight: 700, 
            padding: '0.75rem 0.5rem', 
            cursor: 'pointer',
            borderBottom: activeTab === 'watchlist' ? '3px solid var(--accent-color)' : '3px solid transparent',
            transition: 'all 0.2s'
          }}
          onClick={() => setActiveTab('watchlist')}
        >
          My Watchlist
        </button>
        <button 
          style={{ 
            background: 'none', 
            border: 'none', 
            color: activeTab === 'history' ? 'var(--text-primary)' : 'var(--text-muted)', 
            fontSize: '1.1rem', 
            fontWeight: 700, 
            padding: '0.75rem 0.5rem', 
            cursor: 'pointer',
            borderBottom: activeTab === 'history' ? '3px solid var(--accent-color)' : '3px solid transparent',
            transition: 'all 0.2s'
          }}
          onClick={() => setActiveTab('history')}
        >
          Watch History
        </button>
      </div>

      {loading ? (
        <div className="movie-grid">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="skeleton" style={{ height: '260px', borderRadius: '8px' }} />
          ))}
        </div>
      ) : activeTab === 'watchlist' ? (
        watchlist.length > 0 ? (
          <div className="movie-grid">
            {watchlist.map(item => {
              const { movie, watched } = item;
              return (
                <div 
                  key={item.id} 
                  className="movie-card"
                  onClick={() => onSelectMovie(movie.id)}
                >
                  <img src={movie.posterPath} alt={movie.title} className="movie-card-img" />
                  
                  {/* Status Overlay */}
                  {watched && (
                    <div style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', backgroundColor: 'rgba(46, 204, 113, 0.9)', color: 'white', padding: '0.2rem 0.4rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <CheckCircle2 size={12} /> Watched
                    </div>
                  )}

                  <div className="movie-card-info" style={{ transform: 'translateY(0)', background: 'linear-gradient(to top, rgba(0,0,0,0.95) 40%, rgba(0,0,0,0.5) 80%, transparent 100%)' }}>
                    <div className="movie-card-title">{movie.title}</div>
                    
                    <div className="movie-card-meta" style={{ marginTop: '0.5rem' }}>
                      <button 
                        className="btn btn-secondary btn-icon" 
                        style={{ width: '30px', height: '30px', backgroundColor: 'rgba(255,255,255,0.1)' }}
                        onClick={(e) => handleToggleWatched(movie.id, watched, e)}
                        title={watched ? 'Mark as Unwatched' : 'Mark as Watched'}
                      >
                        {watched ? <CheckCircle2 size={14} style={{ color: 'var(--color-success)' }} /> : <Circle size={14} />}
                      </button>

                      <button 
                        className="btn btn-secondary btn-icon" 
                        style={{ width: '30px', height: '30px', backgroundColor: 'rgba(231,76,60,0.15)', borderColor: 'rgba(231,76,60,0.2)' }}
                        onClick={(e) => handleRemove(movie.id, e)}
                        title="Remove from Watchlist"
                      >
                        <Trash2 size={14} style={{ color: 'var(--color-danger)' }} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '4rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>Your watchlist is empty.</p>
            <p style={{ fontStyle: 'italic', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Browse movies on the dashboard or search screen and add them to your watchlist.</p>
          </div>
        )
      ) : (
        history.length > 0 ? (
          <div className="movie-grid">
            {history.map(item => {
              const { movie, viewedAt } = item;
              return (
                <div 
                  key={item.id} 
                  className="movie-card"
                  onClick={() => onSelectMovie(movie.id)}
                >
                  <img src={movie.posterPath} alt={movie.title} className="movie-card-img" />
                  
                  <div className="movie-card-info" style={{ transform: 'translateY(0)' }}>
                    <div className="movie-card-title">{movie.title}</div>
                    <div className="movie-card-meta">
                      <span className="movie-card-rating">
                        <Star size={10} fill="#f1c40f" color="#f1c40f" /> {movie.rating}
                      </span>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Eye size={10} /> {new Date(viewedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '4rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <p style={{ color: 'var(--text-secondary)' }}>You haven't watched any movies yet.</p>
          </div>
        )
      )}
    </div>
  );
}
