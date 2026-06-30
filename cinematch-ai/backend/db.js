import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.resolve('data');

// Ensure database directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Define database file paths
const files = {
  users: path.join(DATA_DIR, 'users.json'),
  movies: path.join(DATA_DIR, 'movies.json'),
  genres: path.join(DATA_DIR, 'genres.json'),
  actors: path.join(DATA_DIR, 'actors.json'),
  directors: path.join(DATA_DIR, 'directors.json'),
  ratings: path.join(DATA_DIR, 'ratings.json'),
  reviews: path.join(DATA_DIR, 'reviews.json'),
  watchlist: path.join(DATA_DIR, 'watchlist.json'),
  watchHistory: path.join(DATA_DIR, 'watch_history.json'),
};

// Generic read/write operations
function readTable(tableName) {
  const filePath = files[tableName];
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content || '[]');
  } catch (error) {
    console.error(`Error reading database table ${tableName}:`, error);
    return [];
  }
}

function writeTable(tableName, data) {
  const filePath = files[tableName];
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error(`Error writing database table ${tableName}:`, error);
    return false;
  }
}

// Relational DB Interface
export const db = {
  // Read raw tables
  getRawTable(table) {
    return readTable(table);
  },

  // Users CRUD
  getUsers() {
    return readTable('users');
  },
  getUserById(id) {
    return this.getUsers().find(u => u.id === id);
  },
  getUserByEmail(email) {
    return this.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
  },
  getUserByUsername(username) {
    return this.getUsers().find(u => u.username.toLowerCase() === username.toLowerCase());
  },
  createUser(user) {
    const users = this.getUsers();
    const newUser = {
      id: crypto.randomUUID(),
      role: 'user',
      favoriteGenres: [],
      createdAt: new Date().toISOString(),
      ...user
    };
    users.push(newUser);
    writeTable('users', users);
    return newUser;
  },
  updateUser(id, updates) {
    const users = this.getUsers();
    const index = users.findIndex(u => u.id === id);
    if (index === -1) return null;
    users[index] = { ...users[index], ...updates };
    writeTable('users', users);
    return users[index];
  },
  deleteUser(id) {
    const users = this.getUsers();
    const filtered = users.filter(u => u.id !== id);
    if (users.length === filtered.length) return false;
    writeTable('users', filtered);
    // Cleanup user ratings, reviews, watchlist
    writeTable('ratings', this.getRawTable('ratings').filter(r => r.userId !== id));
    writeTable('reviews', this.getRawTable('reviews').filter(r => r.userId !== id));
    writeTable('watchlist', this.getRawTable('watchlist').filter(w => w.userId !== id));
    writeTable('watchHistory', this.getRawTable('watchHistory').filter(h => h.userId !== id));
    return true;
  },

  // Movies CRUD
  getMovies() {
    return readTable('movies');
  },
  getMovieById(id) {
    const movie = this.getMovies().find(m => m.id === id);
    if (!movie) return null;
    
    // Enrich movie details with genres, actors, directors relationships
    const ratings = this.getRatingsForMovie(id);
    const avgRating = ratings.length > 0 
      ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length 
      : movie.rating || 0;

    return {
      ...movie,
      averageRating: parseFloat(avgRating.toFixed(1)),
      ratingCount: ratings.length
    };
  },
  createMovie(movieData) {
    const movies = this.getMovies();
    const newMovie = {
      id: crypto.randomUUID(),
      title: movieData.title,
      overview: movieData.overview || '',
      releaseDate: movieData.releaseDate || '',
      genres: movieData.genres || [],
      runtime: parseInt(movieData.runtime) || 120,
      director: movieData.director || '',
      cast: movieData.cast || [],
      language: movieData.language || 'English',
      rating: parseFloat(movieData.rating) || 7.0,
      posterPath: movieData.posterPath || 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500',
      backdropPath: movieData.backdropPath || 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1200',
      youtubeId: movieData.youtubeId || '',
      keywords: movieData.keywords || [],
      tmdbId: movieData.tmdbId || null,
      createdAt: new Date().toISOString()
    };
    movies.push(newMovie);
    writeTable('movies', movies);
    
    // Maintain auxiliary tables
    this.addGenres(newMovie.genres);
    this.addDirector(newMovie.director);
    this.addActors(newMovie.cast);

    return newMovie;
  },
  updateMovie(id, updates) {
    const movies = this.getMovies();
    const index = movies.findIndex(m => m.id === id);
    if (index === -1) return null;
    movies[index] = { ...movies[index], ...updates };
    writeTable('movies', movies);

    if (updates.genres) this.addGenres(updates.genres);
    if (updates.director) this.addDirector(updates.director);
    if (updates.cast) this.addActors(updates.cast);

    return movies[index];
  },
  deleteMovie(id) {
    const movies = this.getMovies();
    const filtered = movies.filter(m => m.id !== id);
    if (movies.length === filtered.length) return false;
    writeTable('movies', filtered);
    // Cleanup ratings, reviews, watchlist for the deleted movie
    writeTable('ratings', this.getRawTable('ratings').filter(r => r.movieId !== id));
    writeTable('reviews', this.getRawTable('reviews').filter(r => r.movieId !== id));
    writeTable('watchlist', this.getRawTable('watchlist').filter(w => w.movieId !== id));
    writeTable('watchHistory', this.getRawTable('watchHistory').filter(h => h.movieId !== id));
    return true;
  },

  // Genres CRUD
  getGenres() {
    return readTable('genres');
  },
  addGenres(genreNames) {
    if (!genreNames || !Array.isArray(genreNames)) return;
    const genres = this.getGenres();
    let updated = false;
    genreNames.forEach(name => {
      if (!genres.find(g => g.name.toLowerCase() === name.toLowerCase())) {
        genres.push({ id: crypto.randomUUID(), name });
        updated = true;
      }
    });
    if (updated) writeTable('genres', genres);
  },

  // Actors CRUD
  getActors() {
    return readTable('actors');
  },
  addActors(actorNames) {
    if (!actorNames || !Array.isArray(actorNames)) return;
    const actors = this.getActors();
    let updated = false;
    actorNames.forEach(name => {
      if (!actors.find(a => a.name.toLowerCase() === name.toLowerCase())) {
        actors.push({ id: crypto.randomUUID(), name });
        updated = true;
      }
    });
    if (updated) writeTable('actors', actors);
  },

  // Directors CRUD
  getDirectors() {
    return readTable('directors');
  },
  addDirector(directorName) {
    if (!directorName) return;
    const directors = this.getDirectors();
    if (!directors.find(d => d.name.toLowerCase() === directorName.toLowerCase())) {
      directors.push({ id: crypto.randomUUID(), name: directorName });
      writeTable('directors', directors);
    }
  },

  // Ratings operations
  getRatings() {
    return readTable('ratings');
  },
  getRatingsForMovie(movieId) {
    return this.getRatings().filter(r => r.movieId === movieId);
  },
  getRatingsForUser(userId) {
    return this.getRatings().filter(r => r.userId === userId);
  },
  rateMovie(userId, movieId, score) {
    const ratings = this.getRatings();
    const index = ratings.findIndex(r => r.userId === userId && r.movieId === movieId);
    const numScore = parseFloat(score);
    if (index !== -1) {
      ratings[index].rating = numScore;
      ratings[index].createdAt = new Date().toISOString();
    } else {
      ratings.push({
        id: crypto.randomUUID(),
        userId,
        movieId,
        rating: numScore,
        createdAt: new Date().toISOString()
      });
    }
    writeTable('ratings', ratings);
    return true;
  },

  // Reviews operations
  getReviews() {
    return readTable('reviews');
  },
  getReviewsForMovie(movieId) {
    const reviews = this.getReviews().filter(r => r.movieId === movieId);
    // Join usernames
    const users = this.getUsers();
    return reviews.map(r => {
      const user = users.find(u => u.id === r.userId);
      return {
        ...r,
        username: user ? user.username : 'Deleted User'
      };
    });
  },
  addReview(userId, movieId, reviewText, rating) {
    const reviews = this.getReviews();
    const newReview = {
      id: crypto.randomUUID(),
      userId,
      movieId,
      reviewText,
      rating: parseFloat(rating),
      createdAt: new Date().toISOString()
    };
    reviews.push(newReview);
    writeTable('reviews', reviews);
    
    // Auto-rate as well when posting a review
    this.rateMovie(userId, movieId, rating);
    return newReview;
  },

  // Watchlist operations
  getWatchlist(userId) {
    const watchlist = readTable('watchlist').filter(w => w.userId === userId);
    const movies = this.getMovies();
    return watchlist.map(w => {
      const movie = movies.find(m => m.id === w.movieId);
      return { ...w, movie };
    }).filter(w => w.movie !== undefined);
  },
  addToWatchlist(userId, movieId) {
    const watchlist = readTable('watchlist');
    const exists = watchlist.find(w => w.userId === userId && w.movieId === movieId);
    if (exists) return exists;
    const newItem = {
      id: crypto.randomUUID(),
      userId,
      movieId,
      watched: false,
      createdAt: new Date().toISOString()
    };
    watchlist.push(newItem);
    writeTable('watchlist', watchlist);
    return newItem;
  },
  removeFromWatchlist(userId, movieId) {
    const watchlist = readTable('watchlist');
    const filtered = watchlist.filter(w => !(w.userId === userId && w.movieId === movieId));
    writeTable('watchlist', filtered);
    return true;
  },
  toggleWatched(userId, movieId, watched) {
    const watchlist = readTable('watchlist');
    const index = watchlist.findIndex(w => w.userId === userId && w.movieId === movieId);
    if (index === -1) {
      // If not in watchlist, add it as watched
      const newItem = {
        id: crypto.randomUUID(),
        userId,
        movieId,
        watched: !!watched,
        createdAt: new Date().toISOString()
      };
      watchlist.push(newItem);
      writeTable('watchlist', watchlist);
      return newItem;
    }
    watchlist[index].watched = !!watched;
    writeTable('watchlist', watchlist);
    return watchlist[index];
  },

  // Watch History operations
  getWatchHistory(userId) {
    const history = readTable('watchHistory').filter(h => h.userId === userId);
    const movies = this.getMovies();
    return history.map(h => {
      const movie = movies.find(m => m.id === h.movieId);
      return { ...h, movie };
    })
    .filter(h => h.movie !== undefined)
    .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt));
  },
  addToHistory(userId, movieId) {
    const history = readTable('watchHistory');
    // Remove if already exists to push it to the top (most recent)
    const filtered = history.filter(h => !(h.userId === userId && h.movieId === movieId));
    filtered.push({
      id: crypto.randomUUID(),
      userId,
      movieId,
      viewedAt: new Date().toISOString()
    });
    // Limit history length to 30 items
    if (filtered.length > 30) {
      filtered.shift();
    }
    writeTable('watchHistory', filtered);
    return true;
  }
};

// Helper CSV parsing logic and other utility functions
function parseCSV(text) {
  const result = [];
  let row = [];
  let value = '';
  let inQuotes = false;
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];
    
    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          value += '"';
          i++; // Skip next quote
        } else {
          inQuotes = false;
        }
      } else {
        value += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(value);
        value = '';
      } else if (char === '\r' || char === '\n') {
        row.push(value);
        if (row.length > 1 || row[0] !== '') {
          result.push(row);
        }
        row = [];
        value = '';
        if (char === '\r' && nextChar === '\n') {
          i++; // Skip \n
        }
      } else {
        value += char;
      }
    }
  }
  if (value || row.length > 0) {
    row.push(value);
    result.push(row);
  }
  return result;
}

function parsePythonList(str) {
  if (!str) return [];
  const result = [];
  const regex = /(['"])(.*?)\1/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    result.push(match[2].replace(/\\'/g, "'").replace(/\\"/g, '"'));
  }
  return result;
}

function mapLanguage(code) {
  if (!code) return 'English';
  const mapping = {
    'en': 'English',
    'ja': 'Japanese',
    'ko': 'Korean',
    'es': 'Spanish',
    'fr': 'French',
    'it': 'Italian',
    'de': 'German',
    'zh': 'Chinese',
    'cn': 'Chinese',
    'ru': 'Russian',
    'pt': 'Portuguese',
    'hi': 'Hindi',
    'sv': 'Swedish',
    'da': 'Danish',
    'no': 'Norwegian',
    'fi': 'Finnish',
    'nl': 'Dutch',
    'pl': 'Polish',
    'tr': 'Turkish'
  };
  return mapping[code.toLowerCase()] || 'English';
}

// Database Seeding Logic
export async function seedDatabase() {
  const movies = db.getMovies();
  if (movies.length > 0) {
    console.log('Database already contains movie data. Skipping seeding.');
    return;
  }

  console.log('Seeding fresh database with popular movies, actors, directors, genres, and accounts...');

  // 1. Seed Accounts
  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('admin123', salt);
  const userPassword = await bcrypt.hash('user123', salt);

  const users = [
    {
      id: 'admin-id-1',
      username: 'admin',
      email: 'admin@cinematch.com',
      passwordHash: adminPassword,
      role: 'admin',
      favoriteGenres: ['Sci-Fi', 'Action', 'Drama'],
      createdAt: new Date().toISOString()
    },
    {
      id: 'user-id-1',
      username: 'moviefan',
      email: 'user@cinematch.com',
      passwordHash: userPassword,
      role: 'user',
      favoriteGenres: ['Comedy', 'Sci-Fi', 'Adventure'],
      createdAt: new Date().toISOString()
    }
  ];
  writeTable('users', users);

  // 2. Load and parse movie dataset from save.xls (CSV)
  let csvPath = '';
  const searchPaths = [
    path.resolve('save.xls'),
    path.resolve('../save.xls'),
    path.resolve('../../save.xls')
  ];
  for (const p of searchPaths) {
    if (fs.existsSync(p)) {
      csvPath = p;
      break;
    }
  }

  if (!csvPath) {
    throw new Error('save.xls movie dataset not found in workspace.');
  }

  console.log(`Reading dataset from ${csvPath}...`);
  const csvContent = fs.readFileSync(csvPath, 'utf-8');
  console.log('Parsing CSV content...');
  const rows = parseCSV(csvContent);
  
  if (rows.length < 2) {
    throw new Error('Invalid or empty dataset rows.');
  }

  const dataRows = rows.slice(1);
  console.log(`Processing ${dataRows.length} movies from dataset...`);

  const parsedMovies = dataRows.map(row => {
    const rawId = row[0];
    const title = row[1];
    const rawGenres = row[2];
    const originalLanguage = row[3];
    const overview = row[4];
    const rawPopularity = row[5];
    const releaseDate = row[7];
    const rawRuntime = row[10];
    const rawVoteAverage = row[13];
    const rawCredits = row[15];
    const rawKeywords = row[16];
    const posterPath = row[17];
    const backdropPath = row[18];

    const popularity = parseFloat(rawPopularity) || 0;
    const voteAverage = parseFloat(rawVoteAverage) || 7.0;
    const runtime = parseInt(rawRuntime) || 120;
    
    // Parse list columns
    const genres = parsePythonList(rawGenres);
    const cast = parsePythonList(rawCredits).slice(0, 4); // Take top 4 actors
    const keywords = parsePythonList(rawKeywords);

    // Format poster & backdrop paths using absolute TMDB URLs
    const formattedPoster = posterPath ? `https://image.tmdb.org/t/p/w500${posterPath}` : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500';
    const formattedBackdrop = backdropPath ? `https://image.tmdb.org/t/p/w1280${backdropPath}` : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1200';

    return {
      id: rawId,
      title,
      overview: overview || '',
      releaseDate: releaseDate || '',
      genres,
      runtime,
      director: 'Unknown',
      cast,
      language: mapLanguage(originalLanguage),
      rating: voteAverage,
      posterPath: formattedPoster,
      backdropPath: formattedBackdrop,
      youtubeId: '',
      keywords,
      tmdbId: parseInt(rawId) || null,
      popularity
    };
  });

  const validMovies = parsedMovies.filter(m => m.title && m.id);

  // Sort by popularity desc, take top 1000
  validMovies.sort((a, b) => b.popularity - a.popularity);
  const topMovies = validMovies.slice(0, 1000);

  // Strip popularity key for final output to match schema
  const seededMovies = topMovies.map(({ popularity, ...m }) => ({
    ...m,
    createdAt: new Date().toISOString()
  }));

  // Maintain auxiliary tables
  const genresSet = new Set();
  const actorsSet = new Set();
  const directorsSet = new Set();

  seededMovies.forEach(movie => {
    movie.genres.forEach(g => genresSet.add(g));
    movie.cast.forEach(a => actorsSet.add(a));
    directorsSet.add(movie.director);
  });

  writeTable('movies', seededMovies);

  const seededGenres = Array.from(genresSet).map(name => ({ id: crypto.randomUUID(), name }));
  const seededActors = Array.from(actorsSet).map(name => ({ id: crypto.randomUUID(), name }));
  const seededDirectors = Array.from(directorsSet).map(name => ({ id: crypto.randomUUID(), name }));

  writeTable('genres', seededGenres);
  writeTable('actors', seededActors);
  writeTable('directors', seededDirectors);

  // Seed sample reviews/ratings for user-id-1 (moviefan) to set up recommendations
  const movieInterstellar = seededMovies.find(m => m.title === 'Interstellar');
  const movieInception = seededMovies.find(m => m.title === 'Inception');
  const movieToyStory = seededMovies.find(m => m.title === 'Toy Story');
  const movieDarkKnight = seededMovies.find(m => m.title === 'The Dark Knight');
  const movieSuperbad = seededMovies.find(m => m.title === 'Superbad');

  const testRatings = [];
  if (movieInterstellar) testRatings.push({ id: crypto.randomUUID(), userId: 'user-id-1', movieId: movieInterstellar.id, rating: 5, createdAt: new Date().toISOString() });
  if (movieInception) testRatings.push({ id: crypto.randomUUID(), userId: 'user-id-1', movieId: movieInception.id, rating: 5, createdAt: new Date().toISOString() });
  if (movieToyStory) testRatings.push({ id: crypto.randomUUID(), userId: 'user-id-1', movieId: movieToyStory.id, rating: 4, createdAt: new Date().toISOString() });
  if (movieDarkKnight) testRatings.push({ id: crypto.randomUUID(), userId: 'user-id-1', movieId: movieDarkKnight.id, rating: 5, createdAt: new Date().toISOString() });
  if (movieSuperbad) testRatings.push({ id: crypto.randomUUID(), userId: 'user-id-1', movieId: movieSuperbad.id, rating: 2, createdAt: new Date().toISOString() });
  writeTable('ratings', testRatings);

  const testReviews = [];
  if (movieInterstellar) {
    testReviews.push({
      id: crypto.randomUUID(),
      userId: 'user-id-1',
      movieId: movieInterstellar.id,
      reviewText: 'Absolutely mind-bending! Hans Zimmers score is spectacular, and the visuals of Gargantua black hole are breathtaking. A masterpiece of modern cinema.',
      rating: 5,
      createdAt: new Date().toISOString()
    });
  }
  if (movieDarkKnight) {
    testReviews.push({
      id: crypto.randomUUID(),
      userId: 'user-id-1',
      movieId: movieDarkKnight.id,
      reviewText: 'Heath Ledger sets the gold standard for movie villains. Easily the best comic book movie ever made, and a fantastic crime thriller overall.',
      rating: 5,
      createdAt: new Date().toISOString()
    });
  }
  writeTable('reviews', testReviews);

  console.log(`Database successfully seeded! Created ${seededMovies.length} movies, ${seededGenres.length} genres, ${seededActors.length} actors, ${seededDirectors.length} directors.`);
}
