import React, { useState, useEffect } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../utils/api';
import { BarChart3, Film, Users, Plus, Edit, Trash2, Shield, User, Info, Check, RefreshCw } from 'lucide-react';

export default function AdminPanelView({ onSelectMovie }) {
  const [activeTab, setActiveTab] = useState('analytics'); // 'analytics', 'movies', 'users'
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [movies, setMovies] = useState([]);
  const [users, setUsers] = useState([]);
  
  // Movie Add/Edit form state
  const [isEditing, setIsEditing] = useState(false);
  const [editMovieId, setEditMovieId] = useState(null);
  const [movieForm, setMovieForm] = useState({
    title: '', overview: '', releaseDate: '', genres: '', runtime: '',
    director: '', cast: '', language: 'English', rating: '', posterPath: '',
    backdropPath: '', youtubeId: '', keywords: '', tmdbId: ''
  });
  const [tmdbImportId, setTmdbImportId] = useState('');
  const [importing, setImporting] = useState(false);

  const { addToast } = useToast();

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'analytics') {
        const data = await api.getAnalytics();
        setAnalytics(data);
      } else if (activeTab === 'movies') {
        const data = await api.getMovies({ limit: 100 });
        setMovies(data.movies);
      } else if (activeTab === 'users') {
        const data = await api.getUsers();
        setUsers(data);
      }
    } catch (err) {
      addToast('Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUserRoleToggle = async (user) => {
    try {
      const newRole = user.role === 'admin' ? 'user' : 'admin';
      await api.updateUserRole(user.id, newRole);
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: newRole } : u));
      addToast(`User ${user.username} role updated to ${newRole}.`, 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update user role.', 'error');
    }
  };

  const handleUserDelete = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user? This will remove all their reviews and ratings.')) return;
    try {
      await api.deleteUser(userId);
      setUsers(prev => prev.filter(u => u.id !== userId));
      addToast('User deleted successfully.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to delete user.', 'error');
    }
  };

  const handleMovieDelete = async (movieId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this movie?')) return;
    try {
      await api.deleteMovie(movieId);
      setMovies(prev => prev.filter(m => m.id !== movieId));
      addToast('Movie deleted successfully.', 'success');
    } catch (err) {
      addToast('Failed to delete movie.', 'error');
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setMovieForm(prev => ({ ...prev, [name]: value }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...movieForm,
      genres: movieForm.genres.split(',').map(g => g.trim()).filter(Boolean),
      cast: movieForm.cast.split(',').map(c => c.trim()).filter(Boolean),
      keywords: movieForm.keywords.split(',').map(k => k.trim()).filter(Boolean),
      runtime: parseInt(movieForm.runtime) || 120,
      rating: parseFloat(movieForm.rating) || 7.0,
      tmdbId: movieForm.tmdbId ? parseInt(movieForm.tmdbId) : null
    };

    try {
      if (isEditing) {
        await api.updateMovie(editMovieId, payload);
        addToast('Movie updated successfully!', 'success');
      } else {
        await api.createMovie(payload);
        addToast('Movie created successfully!', 'success');
      }
      
      // Reset form
      setMovieForm({
        title: '', overview: '', releaseDate: '', genres: '', runtime: '',
        director: '', cast: '', language: 'English', rating: '', posterPath: '',
        backdropPath: '', youtubeId: '', keywords: '', tmdbId: ''
      });
      setIsEditing(false);
      setEditMovieId(null);
      fetchData(); // Reload movie lists
    } catch (err) {
      addToast('Failed to save movie data.', 'error');
    }
  };

  const handleEditInitiate = (movie, e) => {
    e.stopPropagation();
    setMovieForm({
      title: movie.title,
      overview: movie.overview,
      releaseDate: movie.releaseDate,
      genres: movie.genres.join(', '),
      runtime: movie.runtime.toString(),
      director: movie.director,
      cast: movie.cast.join(', '),
      language: movie.language,
      rating: movie.rating.toString(),
      posterPath: movie.posterPath,
      backdropPath: movie.backdropPath,
      youtubeId: movie.youtubeId || '',
      keywords: (movie.keywords || []).join(', '),
      tmdbId: movie.tmdbId ? movie.tmdbId.toString() : ''
    });
    setIsEditing(true);
    setEditMovieId(movie.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTmdbImport = async (e) => {
    e.preventDefault();
    if (!tmdbImportId.trim()) return;

    setImporting(true);
    addToast('Fetching movie details from TMDB proxy...', 'info');

    try {
      const apiKey = localStorage.getItem('gemini_key') || '67c7bfa16f9f30b91d9047b4e9f5a7e6'; // Fallback sample key or configuration
      const res = await fetch(`https://api.themoviedb.org/3/movie/${tmdbImportId}?api_key=${apiKey}&append_to_response=credits,videos,keywords`);
      
      if (!res.ok) throw new Error('TMDB Movie not found.');
      const tmdbData = await res.json();

      // Extract details
      const directorName = tmdbData.credits?.crew?.find(c => c.job === 'Director')?.name || '';
      const actorsNames = tmdbData.credits?.cast?.slice(0, 4).map(a => a.name).join(', ') || '';
      const genreNames = tmdbData.genres?.map(g => g.name).join(', ') || '';
      const keywordList = tmdbData.keywords?.keywords?.slice(0, 5).map(k => k.name).join(', ') || '';
      const youtubeKey = tmdbData.videos?.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube')?.key || '';

      setMovieForm({
        title: tmdbData.title || '',
        overview: tmdbData.overview || '',
        releaseDate: tmdbData.release_date || '',
        genres: genreNames,
        runtime: (tmdbData.runtime || 120).toString(),
        director: directorName,
        cast: actorsNames,
        language: tmdbData.original_language === 'en' ? 'English' : tmdbData.original_language || 'English',
        rating: (tmdbData.vote_average || 7.0).toFixed(1),
        posterPath: tmdbData.poster_path ? `https://image.tmdb.org/t/p/w500${tmdbData.poster_path}` : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500',
        backdropPath: tmdbData.backdrop_path ? `https://image.tmdb.org/t/p/original${tmdbData.backdrop_path}` : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1200',
        youtubeId: youtubeKey,
        keywords: keywordList,
        tmdbId: tmdbData.id.toString()
      });

      addToast(`Successfully imported metadata for "${tmdbData.title}"! Review fields and save.`, 'success');
      setTmdbImportId('');
    } catch (err) {
      addToast(err.message || 'Failed to import. Check TMDB ID or connection.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="animated-fade">
      {/* Admin Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', marginBottom: '2rem', gap: '2rem' }}>
        <button 
          style={{ 
            background: 'none', border: 'none', 
            color: activeTab === 'analytics' ? 'var(--text-primary)' : 'var(--text-muted)', 
            fontSize: '1.1rem', fontWeight: 700, padding: '0.75rem 0.5rem', cursor: 'pointer',
            borderBottom: activeTab === 'analytics' ? '3px solid var(--accent-color)' : '3px solid transparent',
            transition: 'all 0.2s'
          }}
          onClick={() => setActiveTab('analytics')}
        >
          <BarChart3 size={18} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
          Analytics
        </button>
        <button 
          style={{ 
            background: 'none', border: 'none', 
            color: activeTab === 'movies' ? 'var(--text-primary)' : 'var(--text-muted)', 
            fontSize: '1.1rem', fontWeight: 700, padding: '0.75rem 0.5rem', cursor: 'pointer',
            borderBottom: activeTab === 'movies' ? '3px solid var(--accent-color)' : '3px solid transparent',
            transition: 'all 0.2s'
          }}
          onClick={() => setActiveTab('movies')}
        >
          <Film size={18} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
          Manage Movies
        </button>
        <button 
          style={{ 
            background: 'none', border: 'none', 
            color: activeTab === 'users' ? 'var(--text-primary)' : 'var(--text-muted)', 
            fontSize: '1.1rem', fontWeight: 700, padding: '0.75rem 0.5rem', cursor: 'pointer',
            borderBottom: activeTab === 'users' ? '3px solid var(--accent-color)' : '3px solid transparent',
            transition: 'all 0.2s'
          }}
          onClick={() => setActiveTab('users')}
        >
          <Users size={18} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
          Manage Users
        </button>
      </div>

      {loading ? (
        <div style={{ padding: '4rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <RefreshCw className="typing-dot" size={32} style={{ animation: 'spin 2s linear infinite' }} />
          <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>Loading panel details...</p>
        </div>
      ) : activeTab === 'analytics' && analytics ? (
        <div className="animated-fade">
          {/* Numeric Stats */}
          <div className="admin-stat-row">
            <div className="stat-card">
              <div className="stat-icon-wrapper"><Users size={22} /></div>
              <div>
                <div className="stat-number">{analytics.counts.totalUsers}</div>
                <div className="stat-label">Total Users</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-wrapper"><Film size={22} /></div>
              <div>
                <div className="stat-number">{analytics.counts.totalMovies}</div>
                <div className="stat-label">Total Movies</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-wrapper" style={{ color: '#f1c40f' }}><Star size={22} /></div>
              <div>
                <div className="stat-number">{analytics.counts.totalRatings}</div>
                <div className="stat-label">Total Ratings</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon-wrapper" style={{ color: '#2ecc71' }}><Edit size={22} /></div>
              <div>
                <div className="stat-number">{analytics.counts.totalReviews}</div>
                <div className="stat-label">Total Reviews</div>
              </div>
            </div>
          </div>

          {/* SVG Charts */}
          <div className="admin-grid">
            <div className="admin-card">
              <h3 className="admin-card-title">Top Movie Genres</h3>
              <div className="chart-container">
                <svg width="100%" height="220" viewBox="0 0 350 220" style={{ overflow: 'visible' }}>
                  {analytics.genres.slice(0, 6).map((g, idx) => {
                    const barWidth = 35;
                    const spacing = 15;
                    const maxVal = Math.max(...analytics.genres.map(x => x.count), 1);
                    const barHeight = (g.count / maxVal) * 140;
                    const x = idx * (barWidth + spacing) + 30;
                    const y = 170 - barHeight;
                    return (
                      <g key={g.name}>
                        <rect x={x} y={y} width={barWidth} height={barHeight} className="svg-chart-bar" rx="3" />
                        <text x={x + barWidth/2} y={y - 8} className="svg-chart-text" style={{ fill: 'white', fontWeight: 600 }}>{g.count}</text>
                        <text x={x + barWidth/2} y="190" className="svg-chart-text" transform={`rotate(15, ${x + barWidth/2}, 190)`}>{g.name}</text>
                      </g>
                    );
                  })}
                  <line x1="15" y1="170" x2="330" y2="170" stroke="var(--border-color)" strokeWidth="1.5" />
                </svg>
              </div>
            </div>

            <div className="admin-card">
              <h3 className="admin-card-title">Rating Distribution (1–5 Stars)</h3>
              <div className="chart-container">
                <svg width="100%" height="220" viewBox="0 0 350 220" style={{ overflow: 'visible' }}>
                  {analytics.ratingDistribution.map((r, idx) => {
                    const barWidth = 40;
                    const spacing = 18;
                    const maxVal = Math.max(...analytics.ratingDistribution.map(x => x.count), 1);
                    const barHeight = (r.count / maxVal) * 140;
                    const x = idx * (barWidth + spacing) + 40;
                    const y = 170 - barHeight;
                    return (
                      <g key={r.stars}>
                        <rect x={x} y={y} width={barWidth} height={barHeight} className="svg-chart-bar" rx="3" style={{ fill: '#f1c40f' }} />
                        <text x={x + barWidth/2} y={y - 8} className="svg-chart-text" style={{ fill: 'white', fontWeight: 600 }}>{r.count}</text>
                        <text x={x + barWidth/2} y="190" className="svg-chart-text" style={{ fontWeight: 600 }}>{r.stars} ⭐</text>
                      </g>
                    );
                  })}
                  <line x1="20" y1="170" x2="320" y2="170" stroke="var(--border-color)" strokeWidth="1.5" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'movies' ? (
        <div className="animated-fade">
          {/* Movie Manager Dashboard */}
          <div className="admin-grid" style={{ gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem', alignItems: 'start' }}>
            {/* Form Column */}
            <div className="admin-card">
              <h3 className="admin-card-title">{isEditing ? 'Edit Movie Details' : 'Add Movie to Catalog'}</h3>
              
              {!isEditing && (
                <form onSubmit={handleTmdbImport} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', backgroundColor: 'var(--bg-tertiary)', padding: '1rem', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Enter TMDB ID (e.g. 157336 for Interstellar)"
                    value={tmdbImportId}
                    onChange={(e) => setTmdbImportId(e.target.value)}
                  />
                  <button type="submit" className="btn btn-secondary" style={{ whiteSpace: 'nowrap' }} disabled={importing}>
                    {importing ? 'Importing...' : 'TMDB Auto-Fill'}
                  </button>
                </form>
              )}

              <form onSubmit={handleFormSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Movie Title</label>
                  <input type="text" className="form-input" name="title" value={movieForm.title} onChange={handleFormChange} required />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Overview</label>
                  <textarea className="form-input" name="overview" style={{ minHeight: '60px' }} value={movieForm.overview} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Release Date</label>
                  <input type="date" className="form-input" name="releaseDate" value={movieForm.releaseDate} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Runtime (minutes)</label>
                  <input type="number" className="form-input" name="runtime" value={movieForm.runtime} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Genres (comma separated)</label>
                  <input type="text" className="form-input" name="genres" placeholder="e.g. Sci-Fi, Adventure" value={movieForm.genres} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Language</label>
                  <input type="text" className="form-input" name="language" value={movieForm.language} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Director</label>
                  <input type="text" className="form-input" name="director" value={movieForm.director} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Cast (comma separated)</label>
                  <input type="text" className="form-input" name="cast" placeholder="e.g. Tom Hanks, Tim Allen" value={movieForm.cast} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Poster Path (URL)</label>
                  <input type="text" className="form-input" name="posterPath" value={movieForm.posterPath} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>Backdrop Path (URL)</label>
                  <input type="text" className="form-input" name="backdropPath" value={movieForm.backdropPath} onChange={handleFormChange} required />
                </div>
                <div className="form-group">
                  <label>YouTube Trailer ID</label>
                  <input type="text" className="form-input" name="youtubeId" placeholder="e.g. zSWdZVtXT7E" value={movieForm.youtubeId} onChange={handleFormChange} />
                </div>
                <div className="form-group">
                  <label>IMDb Initial Rating</label>
                  <input type="number" step="0.1" max="10" className="form-input" name="rating" value={movieForm.rating} onChange={handleFormChange} required />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label>Keywords (comma separated)</label>
                  <input type="text" className="form-input" name="keywords" placeholder="e.g. space, wormhole" value={movieForm.keywords} onChange={handleFormChange} />
                </div>

                <div style={{ gridColumn: 'span 2', display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    {isEditing ? 'Save Changes' : 'Create Movie'}
                  </button>
                  {isEditing && (
                    <button 
                      type="button" 
                      className="btn btn-secondary" 
                      onClick={() => {
                        setIsEditing(false);
                        setEditMovieId(null);
                        setMovieForm({
                          title: '', overview: '', releaseDate: '', genres: '', runtime: '',
                          director: '', cast: '', language: 'English', rating: '', posterPath: '',
                          backdropPath: '', youtubeId: '', keywords: '', tmdbId: ''
                        });
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* List Column */}
            <div className="admin-card" style={{ maxHeight: '680px', overflowY: 'auto' }}>
              <h3 className="admin-card-title">Movie Catalog ({movies.length})</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {movies.map(movie => (
                  <div 
                    key={movie.id} 
                    style={{ display: 'flex', gap: '0.75rem', backgroundColor: 'var(--bg-tertiary)', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', cursor: 'pointer', alignItems: 'center' }}
                    onClick={() => onSelectMovie(movie.id)}
                  >
                    <img src={movie.posterPath} alt={movie.title} style={{ width: '40px', height: '60px', objectFit: 'cover', borderRadius: '4px' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{movie.title}</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{movie.director} | ⭐ {movie.rating}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.25rem' }}>
                      <button className="btn btn-secondary btn-icon" style={{ width: '28px', height: '28px' }} onClick={(e) => handleEditInitiate(movie, e)}>
                        <Edit size={12} />
                      </button>
                      <button className="btn btn-secondary btn-icon" style={{ width: '28px', height: '28px', backgroundColor: 'rgba(231,76,60,0.1)' }} onClick={(e) => handleMovieDelete(movie.id, e)}>
                        <Trash2 size={12} style={{ color: 'var(--color-danger)' }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="admin-card animated-fade">
          <h3 className="admin-card-title">Registered Accounts</h3>
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Joined Date</th>
                  <th>Role</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: 'var(--bg-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 'bold' }}>
                          {u.username[0].toUpperCase()}
                        </div>
                        {u.username}
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                      <span className={`badge badge-${u.role}`}>
                        {u.role.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }} 
                          onClick={() => handleUserRoleToggle(u)}
                        >
                          <Shield size={12} style={{ marginRight: '3px', verticalAlign: 'middle' }} /> Toggle Role
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', backgroundColor: 'rgba(231,76,60,0.1)', borderColor: 'rgba(231,76,60,0.15)' }} 
                          onClick={() => handleUserDelete(u.id)}
                        >
                          <Trash2 size={12} style={{ color: 'var(--color-danger)' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
