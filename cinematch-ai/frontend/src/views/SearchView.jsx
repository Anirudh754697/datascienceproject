import React, { useState, useEffect } from 'react';
import { useToast } from '../components/ToastContext';
import { api } from '../utils/api';
import { Search, SlidersHorizontal, RefreshCw, Star } from 'lucide-react';

const LANGUAGES = ['English', 'Japanese', 'Korean', 'Spanish', 'French'];
const GENRES = [
  'Action', 'Sci-Fi', 'Drama', 'Comedy', 'Adventure', 
  'Thriller', 'Animation', 'Fantasy', 'Family', 'Crime', 
  'Music', 'Western', 'Horror', 'Mystery', 'History', 'Biography'
];

export default function SearchView({ onSelectMovie }) {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [totalMovies, setTotalMovies] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filters State
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('');
  const [language, setLanguage] = useState('');
  const [year, setYear] = useState('');
  const [minRating, setMinRating] = useState('');
  const [maxRuntime, setMaxRuntime] = useState('');
  const [actor, setActor] = useState('');
  const [director, setDirector] = useState('');
  
  const [showFilters, setShowFilters] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    fetchResults();
  }, [page, genre, language, year, minRating, maxRuntime, director, actor]);

  // Debounced/Triggered on keypress or search icon click
  const fetchResults = async () => {
    setLoading(true);
    try {
      const data = await api.getMovies({
        query,
        genre,
        language,
        year,
        minRating,
        maxRuntime,
        actor,
        director,
        page,
        limit: 12
      });
      setMovies(data.movies);
      setTotalPages(data.totalPages);
      setTotalMovies(data.totalMovies);
    } catch (err) {
      addToast('Search failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchResults();
  };

  const resetFilters = () => {
    setQuery('');
    setGenre('');
    setLanguage('');
    setYear('');
    setMinRating('');
    setMaxRuntime('');
    setActor('');
    setDirector('');
    setPage(1);
    addToast('Filters reset.', 'info');
  };

  const renderYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let y = currentYear; y >= 1970; y--) {
      years.push(y.toString());
    }
    return years;
  };

  return (
    <div className="animated-fade">
      <div className="search-header">
        <form onSubmit={handleSearchSubmit} className="search-bar-container">
          <Search className="search-icon-inside" size={20} />
          <input
            type="text"
            className="search-input-field"
            placeholder="Search movies by title, actors, directors, keywords..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
          <button 
            className="btn btn-secondary" 
            onClick={() => setShowFilters(!showFilters)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <SlidersHorizontal size={16} /> {showFilters ? 'Hide Filters' : 'Show Filters'}
          </button>
          
          <button 
            className="btn btn-secondary" 
            onClick={resetFilters}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={16} /> Reset
          </button>
        </div>

        {/* Filter Controls Row */}
        {showFilters && (
          <div className="filter-controls-row animated-fade">
            {/* Genre */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Genre</span>
              <select className="filter-select" value={genre} onChange={(e) => setGenre(e.target.value) || setPage(1)}>
                <option value="">All Genres</option>
                {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>

            {/* Language */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Language</span>
              <select className="filter-select" value={language} onChange={(e) => setLanguage(e.target.value) || setPage(1)}>
                <option value="">All Languages</option>
                {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>

            {/* Year */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Release Year</span>
              <select className="filter-select" value={year} onChange={(e) => setYear(e.target.value) || setPage(1)}>
                <option value="">All Years</option>
                {renderYears().map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>

            {/* Rating */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Min IMDb Rating</span>
              <select className="filter-select" value={minRating} onChange={(e) => setMinRating(e.target.value) || setPage(1)}>
                <option value="">Any Rating</option>
                <option value="9">⭐ 9.0+ Excellent</option>
                <option value="8">⭐ 8.0+ Great</option>
                <option value="7">⭐ 7.0+ Good</option>
                <option value="6">⭐ 6.0+ Average</option>
              </select>
            </div>

            {/* Runtime */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Max Runtime (mins)</span>
              <select className="filter-select" value={maxRuntime} onChange={(e) => setMaxRuntime(e.target.value) || setPage(1)}>
                <option value="">Any Length</option>
                <option value="90">Under 90 min (1.5h)</option>
                <option value="120">Under 120 min (2h)</option>
                <option value="150">Under 150 min (2.5h)</option>
                <option value="180">Under 180 min (3h)</option>
              </select>
            </div>

            {/* Director */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Director</span>
              <input
                type="text"
                className="form-input"
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                placeholder="e.g. Nolan"
                value={director}
                onChange={(e) => setDirector(e.target.value) || setPage(1)}
              />
            </div>

            {/* Actor */}
            <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Actor</span>
              <input
                type="text"
                className="form-input"
                style={{ padding: '0.5rem 0.75rem', fontSize: '0.9rem' }}
                placeholder="e.g. DiCaprio"
                value={actor}
                onChange={(e) => setActor(e.target.value) || setPage(1)}
              />
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '1.5rem 0 1rem 0' }}>
        <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>
          {loading ? 'Searching...' : `Found ${totalMovies} movies`}
        </h3>
      </div>

      {loading ? (
        <div className="movie-grid">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="skeleton" style={{ height: '270px', borderRadius: '8px' }} />
          ))}
        </div>
      ) : movies.length > 0 ? (
        <>
          <div className="movie-grid">
            {movies.map(movie => (
              <div 
                key={movie.id} 
                className="movie-card"
                onClick={() => onSelectMovie(movie.id)}
              >
                <img src={movie.posterPath} alt={movie.title} className="movie-card-img" />
                <div className="movie-card-info">
                  <div className="movie-card-title">{movie.title}</div>
                  <div className="movie-card-meta">
                    <span className="movie-card-rating">
                      <Star size={10} fill="#f1c40f" color="#f1c40f" /> {movie.rating}
                    </span>
                    <span style={{ fontSize: '0.75rem' }}>{movie.releaseDate.substring(0, 4)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', marginTop: '2rem', paddingBottom: '3rem' }}>
              <button 
                className="btn btn-secondary" 
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </button>
              <span style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                Page <strong>{page}</strong> of <strong>{totalPages}</strong>
              </span>
              <button 
                className="btn btn-secondary" 
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        <div style={{ padding: '4rem', textAlign: 'center', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>No movies found matching your filters.</p>
          <button className="btn btn-primary" onClick={resetFilters}>Clear All Filters</button>
        </div>
      )}
    </div>
  );
}
