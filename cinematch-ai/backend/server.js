import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, seedDatabase } from './db.js';
import { getRecommendations, calculateMovieSimilarity } from './recommender.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'cinematch-super-secret-key-12345';

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Seeding the Database on startup
seedDatabase().catch(err => {
  console.error("Database seeding failed:", err);
});

// Helper: Generate JWT Token
const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

// Middleware: Authenticate Request
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token required. Please log in.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Token is invalid or expired.' });
  }
};

// Middleware: Admin Only
const adminMiddleware = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Forbidden. Admin privileges required.' });
  }
};

// --- AUTHENTICATION ROUTES ---

// POST /api/auth/signup
app.post('/api/auth/signup', async (req, res) => {
  const { username, email, password, favoriteGenres } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  try {
    if (db.getUserByEmail(email)) {
      return res.status(400).json({ error: 'User with this email already exists.' });
    }
    if (db.getUserByUsername(username)) {
      return res.status(400).json({ error: 'Username is already taken.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = db.createUser({
      username,
      email,
      passwordHash,
      favoriteGenres: favoriteGenres || [],
      role: 'user' // Default role
    });

    const token = generateToken(newUser);
    const { passwordHash: _, ...userProfile } = newUser;

    res.status(201).json({ token, user: userProfile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to sign up.' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { emailOrUsername, password } = req.body;
  if (!emailOrUsername || !password) {
    return res.status(400).json({ error: 'Email/username and password are required.' });
  }

  try {
    let user = db.getUserByEmail(emailOrUsername);
    if (!user) {
      user = db.getUserByUsername(emailOrUsername);
    }

    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials.' });
    }

    const token = generateToken(user);
    const { passwordHash: _, ...userProfile } = user;

    res.json({ token, user: userProfile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to log in.' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db.getUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  const { passwordHash: _, ...userProfile } = user;
  res.json({ user: userProfile });
});

// PUT /api/auth/profile
app.put('/api/auth/profile', authMiddleware, async (req, res) => {
  const { favoriteGenres, password } = req.body;
  const updates = {};

  try {
    if (favoriteGenres) {
      updates.favoriteGenres = favoriteGenres;
    }
    if (password) {
      const salt = await bcrypt.genSalt(10);
      updates.passwordHash = await bcrypt.hash(password, salt);
    }

    const updatedUser = db.updateUser(req.user.id, updates);
    const { passwordHash: _, ...userProfile } = updatedUser;
    res.json({ user: userProfile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});


// --- MOVIE ROUTES ---

// GET /api/movies
app.get('/api/movies', (req, res) => {
  const {
    query,
    genre,
    language,
    year,
    minRating,
    maxRuntime,
    actor,
    director,
    page = 1,
    limit = 12
  } = req.query;

  let filtered = db.getMovies();

  // Keyword Search
  if (query) {
    const q = query.toLowerCase();
    filtered = filtered.filter(m => 
      m.title.toLowerCase().includes(q) ||
      m.overview.toLowerCase().includes(q) ||
      m.director.toLowerCase().includes(q) ||
      m.cast.some(c => c.toLowerCase().includes(q)) ||
      (m.keywords && m.keywords.some(k => k.toLowerCase().includes(q)))
    );
  }

  // Filters
  if (genre) {
    filtered = filtered.filter(m => m.genres.some(g => g.toLowerCase() === genre.toLowerCase()));
  }
  if (language) {
    filtered = filtered.filter(m => m.language.toLowerCase() === language.toLowerCase());
  }
  if (year) {
    filtered = filtered.filter(m => m.releaseDate.startsWith(year));
  }
  if (minRating) {
    filtered = filtered.filter(m => m.rating >= parseFloat(minRating));
  }
  if (maxRuntime) {
    filtered = filtered.filter(m => m.runtime <= parseInt(maxRuntime));
  }
  if (director) {
    filtered = filtered.filter(m => m.director.toLowerCase().includes(director.toLowerCase()));
  }
  if (actor) {
    filtered = filtered.filter(m => m.cast.some(c => c.toLowerCase().includes(actor.toLowerCase())));
  }

  // Pagination
  const total = filtered.length;
  const startIdx = (page - 1) * limit;
  const endIdx = page * limit;
  const paginated = filtered.slice(startIdx, endIdx);

  res.json({
    movies: paginated,
    page: parseInt(page),
    totalPages: Math.ceil(total / limit),
    totalMovies: total
  });
});

// GET /api/movies/:id
app.get('/api/movies/:id', (req, res) => {
  const movie = db.getMovieById(req.id || req.params.id);
  if (!movie) {
    return res.status(404).json({ error: 'Movie not found.' });
  }

  // Get similar movies
  const movies = db.getMovies();
  const similar = movies
    .filter(m => m.id !== movie.id)
    .map(m => ({
      movie: m,
      score: calculateMovieSimilarity(movie, m)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(item => item.movie);

  // Get reviews
  const reviews = db.getReviewsForMovie(movie.id);

  res.json({
    movie,
    similar,
    reviews
  });
});

// POST /api/movies (Admin Only)
app.post('/api/movies', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const newMovie = db.createMovie(req.body);
    res.status(201).json(newMovie);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create movie.' });
  }
});

// PUT /api/movies/:id (Admin Only)
app.put('/api/movies/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const updated = db.updateMovie(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Movie not found.' });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update movie.' });
  }
});

// DELETE /api/movies/:id (Admin Only)
app.delete('/api/movies/:id', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const deleted = db.deleteMovie(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Movie not found.' });
    res.json({ message: 'Movie deleted successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete movie.' });
  }
});


// --- RECOMMENDATIONS ---

// GET /api/recommendations (Personalized)
app.get('/api/recommendations', authMiddleware, (req, res) => {
  try {
    const personalRecs = getRecommendations(req.user.id);
    res.json(personalRecs);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate recommendations.' });
  }
});

// GET /api/recommendations/lists
app.get('/api/recommendations/lists', async (req, res) => {
  try {
    const movies = db.getMovies();
    const sortedByRating = [...movies].sort((a, b) => b.rating - a.rating);
    const sortedByDate = [...movies].sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));

    // Simple deterministic Trending algorithm (mix of rating + recent date)
    const trending = [...movies]
      .map(m => {
        const ageInDays = (new Date() - new Date(m.releaseDate)) / (1000 * 60 * 60 * 24);
        // Boost score for new releases, combined with rating
        const score = m.rating + (ageInDays < 365 ? 1.5 : 0);
        return { m, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map(x => x.m);

    res.json({
      trending,
      popular: sortedByRating.slice(5, 15), // Offset slightly to vary popular vs top rated
      topRated: sortedByRating.slice(0, 10),
      newReleases: sortedByDate.slice(0, 10)
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load movie lists.' });
  }
});


// --- INTERACTIONS (RATINGS, REVIEWS, WATCHLIST, HISTORY) ---

// POST /api/interactions/rate
app.post('/api/interactions/rate', authMiddleware, (req, res) => {
  const { movieId, rating } = req.body;
  if (!movieId || rating === undefined) {
    return res.status(400).json({ error: 'movieId and rating are required.' });
  }

  try {
    db.rateMovie(req.user.id, movieId, rating);
    res.json({ message: 'Rating saved successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save rating.' });
  }
});

// POST /api/interactions/review
app.post('/api/interactions/review', authMiddleware, (req, res) => {
  const { movieId, reviewText, rating } = req.body;
  if (!movieId || !reviewText || rating === undefined) {
    return res.status(400).json({ error: 'movieId, reviewText, and rating are required.' });
  }

  try {
    const review = db.addReview(req.user.id, movieId, reviewText, rating);
    res.status(201).json(review);
  } catch (error) {
    res.status(500).json({ error: 'Failed to post review.' });
  }
});

// GET /api/interactions/watchlist
app.get('/api/interactions/watchlist', authMiddleware, (req, res) => {
  try {
    const list = db.getWatchlist(req.user.id);
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch watchlist.' });
  }
});

// POST /api/interactions/watchlist
app.post('/api/interactions/watchlist', authMiddleware, (req, res) => {
  const { movieId } = req.body;
  if (!movieId) return res.status(400).json({ error: 'movieId required.' });

  try {
    const item = db.addToWatchlist(req.user.id, movieId);
    res.status(201).json(item);
  } catch (error) {
    res.status(500).json({ error: 'Failed to add to watchlist.' });
  }
});

// DELETE /api/interactions/watchlist/:movieId
app.delete('/api/interactions/watchlist/:movieId', authMiddleware, (req, res) => {
  try {
    db.removeFromWatchlist(req.user.id, req.params.movieId);
    res.json({ message: 'Removed from watchlist.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove from watchlist.' });
  }
});

// PUT /api/interactions/watchlist/:movieId/watched
app.put('/api/interactions/watchlist/:movieId/watched', authMiddleware, (req, res) => {
  const { watched } = req.body;
  try {
    const updated = db.toggleWatched(req.user.id, req.params.movieId, watched);
    
    // If marked as watched, automatically push to history
    if (watched) {
      db.addToHistory(req.user.id, req.params.movieId);
    }
    
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle watch status.' });
  }
});

// GET /api/interactions/history
app.get('/api/interactions/history', authMiddleware, (req, res) => {
  try {
    const history = db.getWatchHistory(req.user.id);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load history.' });
  }
});

// POST /api/interactions/history
app.post('/api/interactions/history', authMiddleware, (req, res) => {
  const { movieId } = req.body;
  if (!movieId) return res.status(400).json({ error: 'movieId required.' });

  try {
    db.addToHistory(req.user.id, movieId);
    res.json({ message: 'Added to history.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to record history.' });
  }
});





// --- ADMIN PANEL ROUTES ---

// GET /api/admin/users
app.get('/api/admin/users', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const users = db.getUsers().map(({ passwordHash, ...u }) => u);
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve users.' });
  }
});

// PUT /api/admin/users/:userId/role
app.put('/api/admin/users/:userId/role', authMiddleware, adminMiddleware, (req, res) => {
  const { role } = req.body;
  if (!role || !['admin', 'user'].includes(role)) {
    return res.status(400).json({ error: 'Valid role (admin/user) is required.' });
  }

  try {
    const updated = db.updateUser(req.params.userId, { role });
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    
    const { passwordHash, ...userProfile } = updated;
    res.json(userProfile);
  } catch (error) {
    res.status(500).json({ error: 'Failed to change user role.' });
  }
});

// DELETE /api/admin/users/:userId
app.delete('/api/admin/users/:userId', authMiddleware, adminMiddleware, (req, res) => {
  if (req.params.userId === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own admin account.' });
  }

  try {
    const deleted = db.deleteUser(req.params.userId);
    if (!deleted) return res.status(404).json({ error: 'User not found.' });
    res.json({ message: 'User deleted successfully.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// GET /api/admin/analytics
app.get('/api/admin/analytics', authMiddleware, adminMiddleware, (req, res) => {
  try {
    const users = db.getUsers();
    const movies = db.getMovies();
    const ratings = db.getRatings();
    const reviews = db.getReviews();

    // 1. Calculate active genres popularity in database
    const genreCounts = {};
    movies.forEach(m => {
      m.genres.forEach(g => {
        genreCounts[g] = (genreCounts[g] || 0) + 1;
      });
    });

    // 2. Average rating distribution (1 to 5 stars)
    const ratingDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    ratings.forEach(r => {
      const rounded = Math.round(r.rating);
      if (ratingDist[rounded] !== undefined) {
        ratingDist[rounded]++;
      }
    });

    // 3. User roles analytics
    const roles = { admin: 0, user: 0 };
    users.forEach(u => {
      roles[u.role] = (roles[u.role] || 0) + 1;
    });

    res.json({
      counts: {
        totalUsers: users.length,
        totalMovies: movies.length,
        totalRatings: ratings.length,
        totalReviews: reviews.length
      },
      genres: Object.entries(genreCounts).map(([name, count]) => ({ name, count })),
      ratingDistribution: Object.entries(ratingDist).map(([stars, count]) => ({ stars: parseInt(stars), count })),
      userRoles: roles
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch analytics.' });
  }
});


// Start server listener
app.listen(PORT, () => {
  console.log(`CineMatch server running on http://localhost:${PORT}`);
});
