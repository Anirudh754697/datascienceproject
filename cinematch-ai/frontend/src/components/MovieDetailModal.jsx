import React, { useState, useEffect } from 'react';
import { useToast } from './ToastContext';
import { api } from '../utils/api';
import { X, Star, Calendar, Clock, Plus, Check, Play, MessageSquare, Send } from 'lucide-react';

export default function MovieDetailModal({ movieId, onClose, onMovieUpdated }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [isWatched, setIsWatched] = useState(false);
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [submittingReview, setSubmittingReview] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    fetchMovieDetails(movieId);
    checkWatchlistStatus();
    checkUserRating();
  }, [movieId]);

  const fetchMovieDetails = async (id) => {
    setLoading(true);
    try {
      const res = await api.getMovieDetails(id);
      setData(res);
      // Log to watch history
      api.addToHistory(id).catch(console.error);
    } catch (err) {
      addToast('Failed to load movie details.', 'error');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const checkWatchlistStatus = async () => {
    try {
      const watchlist = await api.getWatchlist();
      const item = watchlist.find(w => w.movieId === movieId);
      setIsInWatchlist(!!item);
      setIsWatched(item ? item.watched : false);
    } catch (err) {
      console.error(err);
    }
  };

  const checkUserRating = async () => {
    try {
      const me = await api.getMe();
      const ratings = await api.getMovies(); // fetch rating lists if available, or fetch ratings endpoint
      // We can query user profile stats or just use ratings from server
    } catch (err) {
      console.error(err);
    }
  };

  const handleWatchlistToggle = async () => {
    try {
      if (isInWatchlist) {
        await api.removeFromWatchlist(movieId);
        setIsInWatchlist(false);
        setIsWatched(false);
        addToast('Removed from watchlist.', 'success');
      } else {
        await api.addToWatchlist(movieId);
        setIsInWatchlist(true);
        addToast('Added to watchlist.', 'success');
      }
      if (onMovieUpdated) onMovieUpdated();
    } catch (err) {
      addToast('Failed to update watchlist.', 'error');
    }
  };

  const handleToggleWatched = async () => {
    try {
      const newStatus = !isWatched;
      await api.toggleWatchedStatus(movieId, newStatus);
      setIsWatched(newStatus);
      addToast(newStatus ? 'Marked as Watched.' : 'Marked as Unwatched.', 'success');
      if (onMovieUpdated) onMovieUpdated();
    } catch (err) {
      addToast('Failed to update watch status.', 'error');
    }
  };

  const handleRate = async (rating) => {
    try {
      await api.rateMovie(movieId, rating);
      setUserRating(rating);
      addToast(`You rated this movie ${rating} stars! Personal recommendations updated.`, 'success');
      
      // Reload details to update averages
      const res = await api.getMovieDetails(movieId);
      setData(prev => ({ ...prev, movie: res.movie }));
      
      if (onMovieUpdated) onMovieUpdated();
    } catch (err) {
      addToast('Failed to save rating.', 'error');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewText.trim()) return;

    setSubmittingReview(true);
    try {
      const newReview = await api.submitReview(movieId, reviewText, reviewRating);
      addToast('Review submitted successfully!', 'success');
      setReviewText('');
      
      // Update reviews listing locally
      setData(prev => ({
        ...prev,
        reviews: [newReview, ...prev.reviews]
      }));

      // Reload details to update averages
      const res = await api.getMovieDetails(movieId);
      setData(prev => ({ ...prev, movie: res.movie }));

      if (onMovieUpdated) onMovieUpdated();
    } catch (err) {
      addToast('Failed to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const shareMovie = () => {
    const shareUrl = `${window.location.origin}?movie=${movieId}`;
    navigator.clipboard.writeText(shareUrl)
      .then(() => addToast('Movie link copied to clipboard!', 'success'))
      .catch(() => addToast('Failed to copy link.', 'error'));
  };

  if (loading || !data) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content" onClick={e => e.stopPropagation()} style={{ padding: '3rem', minHeight: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="skeleton" style={{ width: '60px', height: '60px', borderRadius: '50%' }} />
        </div>
      </div>
    );
  }

  const { movie, similar, reviews } = data;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content animated-fade" onClick={e => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        {/* Backdrop Banner */}
        <div className="modal-backdrop" style={{ backgroundImage: `url(${movie.backdropPath})` }}>
          <div className="modal-backdrop-overlay" />
          <div className="modal-header-info">
            <h1 className="modal-title">{movie.title}</h1>
            <div className="modal-meta-row">
              <span className="modal-rating-badge">⭐ {movie.averageRating || movie.rating}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Calendar size={16} /> {movie.releaseDate.substring(0, 4)}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock size={16} /> {movie.runtime} min</span>
              <span style={{ color: 'var(--text-muted)' }}>{movie.language}</span>
            </div>
            
            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={handleWatchlistToggle}>
                {isInWatchlist ? <Check size={18} /> : <Plus size={18} />}
                {isInWatchlist ? 'Watchlisted' : 'Add to Watchlist'}
              </button>
              
              {isInWatchlist && (
                <button className="btn btn-secondary" onClick={handleToggleWatched}>
                  {isWatched ? 'Mark Unwatched' : 'Mark Watched'}
                </button>
              )}

              <button className="btn btn-secondary" onClick={shareMovie}>
                Share Movie
              </button>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="modal-body">
          <div className="modal-columns">
            {/* Left Column: Overview and Trailer */}
            <div>
              <h3 style={{ marginBottom: '0.75rem', fontWeight: 600 }}>Overview</h3>
              <p className="modal-overview">{movie.overview}</p>

              {/* YouTube Trailer */}
              {movie.youtubeId ? (
                <div>
                  <h3 style={{ marginBottom: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Play size={18} style={{ color: 'var(--accent-color)' }} /> Official Trailer
                  </h3>
                  <div className="modal-trailer-wrapper">
                    <iframe
                      src={`https://www.youtube.com/embed/${movie.youtubeId}?autoplay=0&mute=0`}
                      title={`${movie.title} Trailer`}
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : (
                <div style={{ padding: '2rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: '8px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Trailer not available offline
                </div>
              )}
            </div>

            {/* Right Column: Cast & Meta */}
            <div>
              <div className="modal-metadata-list">
                {/* Rate this Movie */}
                <div className="modal-meta-item" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1.25rem', marginBottom: '1.25rem' }}>
                  <span className="modal-meta-label" style={{ marginBottom: '0.5rem' }}>Rate this movie:</span>
                  <div className="stars-rating-container">
                    {[1, 2, 3, 4, 5].map(stars => (
                      <Star
                        key={stars}
                        size={22}
                        className="star-icon"
                        fill={(hoverRating || userRating) >= stars ? '#f1c40f' : 'none'}
                        color={(hoverRating || userRating) >= stars ? '#f1c40f' : 'var(--text-muted)'}
                        onMouseEnter={() => setHoverRating(stars)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => handleRate(stars)}
                      />
                    ))}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {userRating ? `Your rating: ${userRating} stars` : 'Rate to update recommendations'}
                  </span>
                </div>

                <div className="modal-meta-item">
                  <span className="modal-meta-label">Director</span>
                  <span className="modal-meta-value">{movie.director}</span>
                </div>
                <div className="modal-meta-item">
                  <span className="modal-meta-label">Cast</span>
                  <span className="modal-meta-value">{movie.cast.join(', ')}</span>
                </div>
                <div className="modal-meta-item">
                  <span className="modal-meta-label">Genres</span>
                  <span className="modal-meta-value">{movie.genres.join(', ')}</span>
                </div>
                {movie.keywords && movie.keywords.length > 0 && (
                  <div className="modal-meta-item">
                    <span className="modal-meta-label">Keywords</span>
                    <span className="modal-meta-value" style={{ textTransform: 'capitalize' }}>
                      {movie.keywords.slice(0, 5).join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '2.5rem 0' }} />

          {/* Similar Movies */}
          {similar && similar.length > 0 && (
            <div style={{ marginBottom: '2.5rem' }}>
              <h3 style={{ marginBottom: '1.25rem', fontWeight: 700 }}>Similar Movies</h3>
              <div className="card-carousel" style={{ paddingBottom: '0.5rem' }}>
                {similar.map(sim => (
                  <div
                    key={sim.id}
                    onClick={() => setData(null) || fetchMovieDetails(sim.id)}
                    style={{ flex: '0 0 140px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                  >
                    <img
                      src={sim.posterPath}
                      alt={sim.title}
                      style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border-color)', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}
                    />
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sim.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '2.5rem 0' }} />

          {/* Reviews and User Review Form */}
          <div>
            <h3 style={{ marginBottom: '1.5rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={20} /> User Reviews ({reviews.length})
            </h3>

            {/* Write a Review Form */}
            <form onSubmit={handleReviewSubmit} style={{ backgroundColor: 'var(--bg-tertiary)', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '2rem' }}>
              <h4 style={{ marginBottom: '1rem' }}>Write a Review</h4>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Review Rating:</span>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  {[1, 2, 3, 4, 5].map(stars => (
                    <Star
                      key={stars}
                      size={18}
                      style={{ cursor: 'pointer' }}
                      fill={reviewRating >= stars ? '#f1c40f' : 'none'}
                      color={reviewRating >= stars ? '#f1c40f' : 'var(--text-muted)'}
                      onClick={() => setReviewRating(stars)}
                    />
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <textarea
                  className="form-input"
                  style={{ minHeight: '80px', resize: 'vertical' }}
                  placeholder="Share your thoughts on this movie..."
                  value={reviewText}
                  onChange={e => setReviewText(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                <Send size={16} /> {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>

            {/* Reviews list */}
            {reviews.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {reviews.map(rev => (
                  <div key={rev.id} style={{ padding: '1.25rem', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{rev.username}</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(rev.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.25rem', color: '#f1c40f', marginBottom: '0.5rem' }}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={14} fill={rev.rating >= i + 1 ? '#f1c40f' : 'none'} color="#f1c40f" />
                      ))}
                    </div>
                    <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{rev.reviewText}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No reviews yet. Be the first to write one!
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
