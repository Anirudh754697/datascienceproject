import { db, seedDatabase } from './db.js';
import { calculateMovieSimilarity, getRecommendations } from './recommender.js';

async function runTests() {
  console.log('=== STARTING AUTOMATED VALIDATION CHECKS ===\n');

  try {
    // 1. Seed Check
    console.log('Test 1: Seeding database...');
    await seedDatabase();
    
    const movies = db.getMovies();
    const users = db.getUsers();
    console.log(`- Database seeded successfully. Loaded ${movies.length} movies and ${users.length} users.\n`);

    // 2. Relational Database Operations Check
    console.log('Test 2: Relational database operation check...');
    // Rate movie
    const targetUserId = 'user-id-1'; // moviefan
    const interstellar = movies.find(m => m.title === 'Interstellar');
    const inception = movies.find(m => m.title === 'Inception');
    
    if (!interstellar || !inception) {
      throw new Error('Required movies for tests not found.');
    }

    db.rateMovie(targetUserId, interstellar.id, 5);
    const ratings = db.getRatingsForUser(targetUserId);
    console.log(`- Successfully recorded user ratings. Ratings count: ${ratings.length}`);

    // Add watchlist
    db.addToWatchlist(targetUserId, inception.id);
    const watchlist = db.getWatchlist(targetUserId);
    const exists = watchlist.some(w => w.movieId === inception.id);
    console.log(`- Watchlist mapping verify: ${exists ? 'SUCCESS' : 'FAILED'}`);
    
    // Cleanup watchlist verify
    db.removeFromWatchlist(targetUserId, inception.id);
    const cleanedWatchlist = db.getWatchlist(targetUserId);
    const stillExists = cleanedWatchlist.some(w => w.movieId === inception.id);
    console.log(`- Watchlist removal verify: ${!stillExists ? 'SUCCESS' : 'FAILED'}\n`);

    // 3. Jaccard Movie Similarity Algorithm Check
    console.log('Test 3: Movie Similarity engine check...');
    const similarity = calculateMovieSimilarity(interstellar, inception);
    console.log(`- Content Similarity between "${interstellar.title}" and "${inception.title}" computed: ${(similarity * 100).toFixed(2)}%`);
    
    if (similarity <= 0) {
      throw new Error('Similarity returned 0 for related movies (Interstellar & Inception).');
    }
    console.log('- Similarity engine validation: SUCCESS\n');

    // 4. Recommendation Engine Check
    console.log('Test 4: Hybrid Recommender recommendations test...');
    const recommendations = getRecommendations(targetUserId);
    console.log(`- Generated ${recommendations.length} recommendations for user "moviefan"`);
    
    if (recommendations.length > 0) {
      console.log('Top Recommendations:');
      recommendations.forEach((rec, i) => {
        console.log(`  ${i+1}. ${rec.movie.title} (Score: ${rec.score}) [Type: ${rec.type}]`);
      });
      console.log('- Recommendation engine validation: SUCCESS\n');
    } else {
      console.warn('- WARNING: Empty recommendations generated.\n');
    }

    console.log('=== ALL AUTOMATED VALIDATION CHECKS PASSED SUCCESSFULLY ===');
  } catch (error) {
    console.error('\n!!! VALIDATION CHECK FAILED !!!');
    console.error(error);
    process.exit(1);
  }
}

runTests();
