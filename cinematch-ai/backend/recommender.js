import { db } from './db.js';

// Helper to compute Jaccard Similarity between two sets
function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  const intersection = new Set([...setA].filter(x => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return intersection.size / union.size;
}

// Compute metadata similarity between two movies
export function calculateMovieSimilarity(movieA, movieB) {
  // Extract attributes
  const genresA = new Set(movieA.genres.map(g => g.toLowerCase()));
  const genresB = new Set(movieB.genres.map(g => g.toLowerCase()));

  const directorA = (movieA.director && movieA.director !== 'Unknown') ? new Set([movieA.director.toLowerCase()]) : new Set();
  const directorB = (movieB.director && movieB.director !== 'Unknown') ? new Set([movieB.director.toLowerCase()]) : new Set();

  const castA = new Set(movieA.cast.map(c => c.toLowerCase()));
  const castB = new Set(movieB.cast.map(c => c.toLowerCase()));

  const keywordsA = new Set((movieA.keywords || []).map(k => k.toLowerCase()));
  const keywordsB = new Set((movieB.keywords || []).map(k => k.toLowerCase()));

  // Weights
  const wGenre = 4;
  const wDirector = 3;
  const wCast = 2;
  const wKeywords = 2;
  const totalWeight = wGenre + wDirector + wCast + wKeywords;

  // Calculate scores
  const sGenre = jaccardSimilarity(genresA, genresB);
  const sDirector = jaccardSimilarity(directorA, directorB);
  const sCast = jaccardSimilarity(castA, castB);
  const sKeywords = jaccardSimilarity(keywordsA, keywordsB);

  // Weighted average
  return (sGenre * wGenre + sDirector * wDirector + sCast * wCast + sKeywords * wKeywords) / totalWeight;
}

// Content-Based recommendations for a user
function getContentRecommendations(userId, movies, userRatings, favoriteGenres) {
  const userLikes = userRatings.filter(r => r.userId === userId && r.rating >= 4);
  const ratedMovieIds = new Set(userRatings.filter(r => r.userId === userId).map(r => r.movieId));

  const contentScores = {};

  // For each movie in the database, calculate content score
  movies.forEach(movie => {
    // Skip already rated movies
    if (ratedMovieIds.has(movie.id)) {
      contentScores[movie.id] = 0;
      return;
    }

    let scoreSum = 0;
    let count = 0;

    // Compare with movies the user liked
    userLikes.forEach(like => {
      const likedMovie = movies.find(m => m.id === like.movieId);
      if (likedMovie) {
        scoreSum += calculateMovieSimilarity(movie, likedMovie);
        count++;
      }
    });

    // Factor in user favorite genres
    if (favoriteGenres && favoriteGenres.length > 0) {
      const movieGenres = movie.genres.map(g => g.toLowerCase());
      const favGenresLower = favoriteGenres.map(g => g.toLowerCase());
      const commonGenres = movieGenres.filter(g => favGenresLower.includes(g));
      const genreOverlap = commonGenres.length / Math.max(favoriteGenres.length, 1);
      
      scoreSum += genreOverlap * 0.5; // Genre boost
      count += 0.5;
    }

    contentScores[movie.id] = count > 0 ? (scoreSum / count) : 0;
  });

  return contentScores;
}

// Collaborative Filtering predictions for a user
function getCollaborativePredictions(userId, users, movies, allRatings) {
  const predictions = {};

  // Find all ratings grouped by user
  const ratingsByUser = {};
  users.forEach(u => {
    ratingsByUser[u.id] = {};
  });
  
  allRatings.forEach(r => {
    if (ratingsByUser[r.userId]) {
      ratingsByUser[r.userId][r.movieId] = r.rating;
    }
  });

  const targetRatings = ratingsByUser[userId] || {};
  const targetMovieIds = Object.keys(targetRatings);

  // Compute average rating for each user
  const userAverages = {};
  users.forEach(u => {
    const ratings = Object.values(ratingsByUser[u.id]);
    if (ratings.length > 0) {
      userAverages[u.id] = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
    } else {
      userAverages[u.id] = 3.0; // Default average
    }
  });

  // Calculate Pearson correlation similarities between target user and all other users
  const similarities = {};
  users.forEach(u => {
    if (u.id === userId) return;

    const otherRatings = ratingsByUser[u.id];
    const commonMovies = targetMovieIds.filter(mId => otherRatings[mId] !== undefined);

    if (commonMovies.length === 0) {
      similarities[u.id] = 0;
      return;
    }

    const avgTarget = userAverages[userId];
    const avgOther = userAverages[u.id];

    let num = 0;
    let denTarget = 0;
    let denOther = 0;

    commonMovies.forEach(mId => {
      const diffTarget = targetRatings[mId] - avgTarget;
      const diffOther = otherRatings[mId] - avgOther;
      num += diffTarget * diffOther;
      denTarget += diffTarget * diffTarget;
      denOther += diffOther * diffOther;
    });

    if (denTarget === 0 || denOther === 0) {
      similarities[u.id] = 0;
    } else {
      similarities[u.id] = num / (Math.sqrt(denTarget) * Math.sqrt(denOther));
    }
  });

  // Predict ratings for unrated movies
  movies.forEach(movie => {
    if (targetRatings[movie.id] !== undefined) {
      return; // Already rated
    }

    const targetAvg = userAverages[userId];
    let num = 0;
    let den = 0;

    users.forEach(u => {
      if (u.id === userId) return;
      const rating = ratingsByUser[u.id][movie.id];
      const similarity = similarities[u.id];

      if (rating !== undefined && similarity > 0) {
        num += similarity * (rating - userAverages[u.id]);
        den += Math.abs(similarity);
      }
    });

    if (den > 0) {
      // Predicted rating in 1-5 range
      const predictedRating = targetAvg + (num / den);
      // Map to 0-1 scale for combination
      predictions[movie.id] = Math.max(1, Math.min(5, predictedRating)) / 5;
    } else {
      predictions[movie.id] = null; // No collaborative data available
    }
  });

  return predictions;
}

// Generate hybrid recommendations for a user
export function getRecommendations(userId) {
  const users = db.getUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return [];

  const movies = db.getMovies();
  const allRatings = db.getRawTable('ratings');
  const userRatings = allRatings.filter(r => r.userId === userId);
  const watchlist = db.getWatchlist(userId);
  const watchedMovieIds = new Set(watchlist.filter(w => w.watched).map(w => w.movieId));

  // Compute individual recommender components
  const contentScores = getContentRecommendations(userId, movies, userRatings, user.favoriteGenres);
  const collaborativeScores = getCollaborativePredictions(userId, users, movies, allRatings);

  // Hybrid combination parameters
  const alpha = 0.5; // weight for Content-Based (0.5 means equal weight)

  const hybridRecommendations = movies
    .filter(movie => {
      // Exclude already rated/watched movies
      const hasRated = userRatings.some(r => r.movieId === movie.id);
      return !hasRated && !watchedMovieIds.has(movie.id);
    })
    .map(movie => {
      const cScore = contentScores[movie.id] || 0;
      const colScore = collaborativeScores[movie.id];

      let score = 0;
      let type = 'Recommendation';

      if (colScore !== null && colScore !== undefined) {
        // Hybrid Fusion: Weighted average
        score = alpha * cScore + (1 - alpha) * colScore;
        type = 'Recommended for You (Hybrid)';
      } else {
        // Cold start / missing collaborative data: Content + General popularity
        const popularityFactor = (movie.rating || 7.0) / 10; // general IMDb rating mapped to 0-1
        score = cScore * 0.8 + popularityFactor * 0.2;
        type = 'Recommended for You (Content)';
      }

      return {
        movie: {
          ...movie,
          // Calculate dynamic average rating
          averageRating: parseFloat((db.getRatingsForMovie(movie.id).reduce((sum, r) => sum + r.rating, 0) / 
            Math.max(db.getRatingsForMovie(movie.id).length, 1) || movie.rating).toFixed(1))
        },
        score: parseFloat(score.toFixed(3)),
        type
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10); // Return top 10

  return hybridRecommendations;
}
