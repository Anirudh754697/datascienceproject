const BASE_URL = 'http://localhost:5000/api';

async function request(endpoint, method = 'GET', body = null) {
  const token = localStorage.getItem('cinematch_token');
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    method,
    headers,
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, config);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong.');
    }

    return data;
  } catch (error) {
    console.error(`API Error on ${endpoint}:`, error);
    throw error;
  }
}

export const api = {
  // Auth
  login: (emailOrUsername, password) => 
    request('/auth/login', 'POST', { emailOrUsername, password }),
  
  signup: (username, email, password, favoriteGenres) => 
    request('/auth/signup', 'POST', { username, email, password, favoriteGenres }),
  
  getMe: () => 
    request('/auth/me', 'GET'),
  
  updateProfile: (profileData) => 
    request('/auth/profile', 'PUT', profileData),

  // Movies
  getMovies: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    const queryString = query.toString();
    return request(`/movies${queryString ? `?${queryString}` : ''}`);
  },

  getMovieDetails: (id) => 
    request(`/movies/${id}`),

  createMovie: (movieData) => 
    request('/movies', 'POST', movieData),

  updateMovie: (id, movieData) => 
    request(`/movies/${id}`, 'PUT', movieData),

  deleteMovie: (id) => 
    request(`/movies/${id}`, 'DELETE'),

  // Recommendations
  getPersonalRecommendations: () => 
    request('/recommendations'),

  getMovieFeeds: () => 
    request('/recommendations/lists'),

  // Interactions
  rateMovie: (movieId, rating) => 
    request('/interactions/rate', 'POST', { movieId, rating }),

  submitReview: (movieId, reviewText, rating) => 
    request('/interactions/review', 'POST', { movieId, reviewText, rating }),

  getWatchlist: () => 
    request('/interactions/watchlist'),

  addToWatchlist: (movieId) => 
    request('/interactions/watchlist', 'POST', { movieId }),

  removeFromWatchlist: (movieId) => 
    request(`/interactions/watchlist/${movieId}`, 'DELETE'),

  toggleWatchedStatus: (movieId, watched) => 
    request(`/interactions/watchlist/${movieId}/watched`, 'PUT', { watched }),

  getHistory: () => 
    request('/interactions/history'),

  addToHistory: (movieId) => 
    request('/interactions/history', 'POST', { movieId }),

  // Chatbot
  sendChatQuery: (query, customApiKey = null) => 
    request('/chat', 'POST', { query, customApiKey }),

  // Admin
  getUsers: () => 
    request('/admin/users'),

  updateUserRole: (userId, role) => 
    request(`/admin/users/${userId}/role`, 'PUT', { role }),

  deleteUser: (userId) => 
    request(`/admin/users/${userId}`, 'DELETE'),

  getAnalytics: () => 
    request('/admin/analytics')
};
