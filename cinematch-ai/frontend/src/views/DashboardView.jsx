import React, { useState, useEffect } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../utils/api';
import { Play, Plus, Check, Info, Star } from 'lucide-react';

export default function DashboardView({ onSelectMovie, watchlistCount, user }) {
  const [loading, setLoading] = useState(true);
  const [feeds, setFeeds] = useState({ trending: [], popular: [], topRated: [], newReleases: [] });
  const [recommendations, setRecommendations] = useState([]);
  const [history, setHistory] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const { addToast } = useToast();

  useEffect(() => {
    fetchData();
  }, [watchlistCount]); // Refresh when watchlist changes

  const fetchData = async () => {
    setLoading(true);
    try {
      // Parallel fetches
      const [feedData, recData, histData, wlData] = await Promise.all([
        api.getMovieFeeds(),
        api.getPersonalRecommendations(),
        api.getHistory(),
        api.getWatchlist()
      ]);

      setFeeds(feedData);
      setRecommendations(recData);
      setHistory(histData.slice(0, 10)); // Top 10 history items
      setWatchlist(wlData);
    } catch (err) {
      addToast('Failed to load dashboard content.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleWatchlistToggle = async (movie, e) => {
    e.stopPropagation();
    const isInWl = watchlist.some(w => w.movieId === movie.id);
    try {
      if (isInWl) {
        await api.removeFromWatchlist(movie.id);
        setWatchlist(prev => prev.filter(w => w.movieId !== movie.id));
        addToast('Removed from watchlist.', 'success');
      } else {
        await api.addToWatchlist(movie.id);
        setWatchlist(prev => [...prev, { movieId: movie.id, movie }]);
        addToast('Added to watchlist.', 'success');
      }
    } catch (err) {
      addToast('Failed to update watchlist.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="animated-fade">
        {/* Banner Skeleton */}
        <div className="skeleton" style={{ height: '350px', width: '100%', borderRadius: '12px', marginBottom: '2rem' }} />
        {/* Row Skeletons */}
        {Array.from({ length: 3 }).map((_, rIdx) => (
          <div key={rIdx} style={{ marginBottom: '2rem' }}>
            <div className="skeleton" style={{ height: '24px', width: '150px', marginBottom: '1rem' }} />
            <div style={{ display: 'flex', gap: '1rem', overflow: 'hidden' }}>
              {Array.from({ length: 6 }).map((_, cIdx) => (
                <div key={cIdx} className="skeleton" style={{ height: '220px', width: '150px', borderRadius: '8px', flexShrink: 0 }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Hero movie is the first trending movie, fallback to any popular movie
  const heroMovie = feeds.trending[0] || feeds.popular[0];
  const isHeroInWatchlist = heroMovie ? watchlist.some(w => w.movieId === heroMovie.id) : false;

  const renderMovieRow = (title, movieList) => {
    if (!movieList || movieList.length === 0) return null;
    return (
      <div className="movie-row">
        <h2 className="row-title">{title}</h2>
        <div className="card-carousel">
          {movieList.map(movie => {
            const inWl = watchlist.some(w => w.movieId === movie.id);
            return (
              <div 
                key={movie.id} 
                className="movie-card" 
                style={{ flex: '0 0 160px' }}
                onClick={() => onSelectMovie(movie.id)}
              >
                <img src={movie.posterPath} alt={movie.title} className="movie-card-img" loading="lazy" />
                <div className="movie-card-info">
                  <div className="movie-card-title">{movie.title}</div>
                  <div className="movie-card-meta">
                    <span className="movie-card-rating">
                      <Star size={10} fill="#f1c40f" color="#f1c40f" /> {movie.rating}
                    </span>
                    <button 
                      onClick={(e) => handleWatchlistToggle(movie, e)}
                      style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}
                    >
                      {inWl ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Plus size={14} />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="animated-fade">
      {/* Hero Banner */}
      {heroMovie && (
        <div 
          className="hero-banner" 
          style={{ backgroundImage: `url(${heroMovie.backdropPath})` }}
        >
          <div className="hero-overlay" />
          <div className="hero-content">
            <h1 className="hero-title">{heroMovie.title}</h1>
            <p className="hero-description">{heroMovie.overview.substring(0, 160)}...</p>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => onSelectMovie(heroMovie.id)}
              >
                <Play size={16} fill="white" /> Play Trailer
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={(e) => handleWatchlistToggle(heroMovie, e)}
              >
                {isHeroInWatchlist ? <Check size={16} style={{ color: 'var(--color-success)' }} /> : <Plus size={16} />}
                My Watchlist
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recommended for You Feed (Dynamic Hybrid) */}
      {recommendations && recommendations.length > 0 ? (
        <div className="movie-row">
          <h2 className="row-title">
            Recommended for You
            <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--accent-color)', backgroundColor: 'rgba(229,9,20,0.1)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
              Personalized
            </span>
          </h2>
          <div className="card-carousel">
            {recommendations.map(rec => {
              const inWl = watchlist.some(w => w.movieId === rec.movie.id);
              return (
                <div 
                  key={rec.movie.id} 
                  className="movie-card" 
                  style={{ flex: '0 0 160px' }}
                  onClick={() => onSelectMovie(rec.movie.id)}
                >
                  <img src={rec.movie.posterPath} alt={rec.movie.title} className="movie-card-img" />
                  <div className="movie-card-info">
                    <div className="movie-card-title">{rec.movie.title}</div>
                    <div className="movie-card-meta">
                      <span className="movie-card-rating">
                        <Star size={10} fill="#f1c40f" color="#f1c40f" /> {rec.movie.averageRating || rec.movie.rating}
                      </span>
                      <button 
                        onClick={(e) => handleWatchlistToggle(rec.movie, e)}
                        style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}
                      >
                        {inWl ? <Check size={14} style={{ color: 'var(--color-success)' }} /> : <Plus size={14} />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="movie-row" style={{ backgroundColor: 'var(--bg-secondary)', padding: '2rem', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
          <h3 style={{ marginBottom: '0.5rem' }}>Personalize Your Recommendations</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
            Rate movies to help CineMatch understand your preferences and generate custom feeds!
          </p>
        </div>
      )}

      {/* Continue Watching (Watch History) */}
      {history && history.length > 0 && (
        <div className="movie-row">
          <h2 className="row-title">Recently Viewed</h2>
          <div className="card-carousel">
            {history.map(item => (
              <div 
                key={item.id} 
                className="movie-card" 
                style={{ flex: '0 0 160px' }}
                onClick={() => onSelectMovie(item.movie.id)}
              >
                <img src={item.movie.posterPath} alt={item.movie.title} className="movie-card-img" />
                <div className="movie-card-info">
                  <div className="movie-card-title">{item.movie.title}</div>
                  <div className="movie-card-meta">
                    <span className="movie-card-rating">
                      <Star size={10} fill="#f1c40f" color="#f1c40f" /> {item.movie.rating}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      Viewed
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* General Movie Rows */}
      {renderMovieRow('Trending Today', feeds.trending)}
      {renderMovieRow('Popular on CineMatch', feeds.popular)}
      {renderMovieRow('Top Rated Classics', feeds.topRated)}
      {renderMovieRow('New Releases', feeds.newReleases)}
    </div>
  );
}
