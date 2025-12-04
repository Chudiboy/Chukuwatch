// Wait for the DOM to be fully loaded before running app logic
document.addEventListener('DOMContentLoaded', () => {

    // === 1. STATE MANAGEMENT & "DATABASE" (localStorage) ===
    
    const omdbApiKey = '5ef9be7';
    const tmdbApiKey = '5e9e692a2721d5ce9a95fdb6d8680557';
    const tmdbImageBaseUrl = 'https://image.tmdb.org/t/p/w500';

    let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;

    // Initialize "database" tables if they don't exist
    if (!localStorage.getItem('users')) {
        localStorage.setItem('users', JSON.stringify([]));
    }
    if (!localStorage.getItem('movies')) {
        localStorage.setItem('movies', JSON.stringify([]));
    }

    // === 2. MODAL / NOTIFICATION HELPERS ===
    const modal = document.getElementById('modal');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const modalClose = document.getElementById('modal-close');
    
    // === OVERVIEW MODAL VARIABLES ===
    const overviewModal = document.getElementById('overview-modal');
    const overviewTitle = document.getElementById('overview-movie-title');
    const overviewPoster = document.getElementById('overview-movie-poster');
    const overviewDescription = document.getElementById('overview-movie-description');
    const overviewCloseBtn = document.getElementById('overview-close-btn');

    // Attach listener to the new close button
    overviewCloseBtn.addEventListener('click', () => {
        overviewModal.classList.add('hidden');
    });

    // === REVIEW MODAL VARIABLES ===
    const reviewModal = document.getElementById('review-modal');
    const reviewForm = document.getElementById('review-form');
    const reviewMovieTitle = document.getElementById('review-movie-title');
    const reviewMovieId = document.getElementById('review-movie-id');
    const reviewRating = document.getElementById('review-rating');
    const reviewText = document.getElementById('review-text');
    const reviewCancel = document.getElementById('review-cancel');

    // GENERAL MODAL FUNCTIONS
    const showModal = (title, message) => {
        modalTitle.textContent = title;
        modalMessage.textContent = message;
        modal.classList.remove('hidden');
    };

    modalClose.addEventListener('click', () => {
        modal.classList.add('hidden');
    });


    // === 3. CORE APPLICATION LOGIC (SPA Navigation) ===

    const navigationLinks = document.querySelectorAll('.nav-link');
    navigationLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault(); 
            const page = e.target.getAttribute('data-page');
            showPage(page);
        });
    });

    const showPage = (pageId) => {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        const targetPage = document.getElementById(`page-${pageId}`);
        if (targetPage) {
            targetPage.classList.add('active');
        }

        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('text-blue-500', 'border-b-4', 'border-blue-500');
            link.classList.add('text-gray-400');
            if (link.getAttribute('data-page') === pageId) {
                link.classList.add('text-blue-500', 'border-b-4', 'border-blue-500');
                link.classList.remove('text-gray-400');
            }
        });

        // Run page-specific logic
        if (pageId === 'search') {
            updateSearchWelcome();
        }
        if (pageId === 'watchlist') {
            renderWatchlist();
        }
        if (pageId === 'watched') {
            renderWatched();
        }
    };

    const updateUI = () => {
        const authLinksContainer = document.getElementById('auth-links');
        if (currentUser) {
            authLinksContainer.innerHTML = `
                <span class="py-4 px-2 text-gray-300">Hello, ${currentUser.username}</span>
                <button id="logout-button" class="py-2 px-4 bg-red-600 text-white rounded-md hover:bg-red-700 transition duration-300">Logout</button>
            `;
            document.getElementById('logout-button').addEventListener('click', handleLogout);
            
        } else {
            authLinksContainer.innerHTML = `
                <a href="#" class="py-2 px-4 bg-gray-700 text-gray-200 rounded-md hover:bg-gray-600 transition duration-300 nav-link" data-page="login">Login</a>
                <a href="#" class="py-2 px-4 bg-green-500 text-white rounded-md hover:bg-green-600 transition duration-300 nav-link" data-page="register">Register</a>
            `;
        }

        // Re-attach event listeners to new auth links
        authLinksContainer.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                showPage(e.target.getAttribute('data-page'));
            });
        });
        
        updateSearchWelcome();
    };

    const updateSearchWelcome = () => {
        const welcomeEl = document.getElementById('search-welcome');
        if (currentUser) {
            welcomeEl.textContent = `Welcome, ${currentUser.username}! Search for movies.`;
        } else {
            welcomeEl.textContent = 'Search for Movies';
        }
    };


    // === 4. VIRTUAL IDENTITY LOGIC ===
    
    const hashPassword = (password) => {
        return "hashed_" + password.split('').reverse().join('');
    };
    
    document.getElementById('register-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('register-username').value;
        const password = document.getElementById('register-password').value;

        if (!username || !password) {
            showModal('Error', 'Username and password cannot be empty.');
            return;
        }

        const users = JSON.parse(localStorage.getItem('users'));
        
        if (users.find(user => user.username === username)) {
            showModal('Error', 'Username already taken. Please choose another.');
            return;
        }

        const passwordHash = hashPassword(password);
        users.push({ id: users.length + 1, username, passwordHash });
        localStorage.setItem('users', JSON.stringify(users));

        showModal('Success!', 'Registration successful. You can now log in.');
        showPage('login');
    });

    document.getElementById('login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        
        const users = JSON.parse(localStorage.getItem('users'));
        const passwordHash = hashPassword(password);

        const user = users.find(user => user.username === username && user.passwordHash === passwordHash);

        if (user) {
            currentUser = { id: user.id, username: user.username };
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            updateUI();
            showPage('search');
            showModal('Login Successful', `Welcome back, ${user.username}!`);
        } else {
            showModal('Error', 'Invalid username or password.');
        }
    });

    const handleLogout = () => {
        currentUser = null;
        localStorage.removeItem('currentUser');
        
        updateUI();
        showPage('search');
        showModal('Logged Out', 'You have been successfully logged out.');
    };


    // === 5. INTEROPERABILITY LOGIC (TMDb API) ===
    
    document.getElementById('search-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const query = document.getElementById('search-input').value;
        
        if (tmdbApiKey === 'PASTE_YOUR_TMDB_API_KEY_HERE') {
            showModal('API Key Error', 'Please paste your TMDb API key into the app.js file.');
            return;
        }

        if (!query) {
            showModal('Error', 'Please enter a search term.');
            return;
        }

        const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${tmdbApiKey}&query=${encodeURIComponent(query)}`;
        const resultsContainer = document.getElementById('search-results');
        resultsContainer.innerHTML = '<p class="text-gray-400">Loading...</p>';

        try {
            const response = await fetch(searchUrl);
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            const data = await response.json();
            
            renderSearchResults(data.results);

        } catch (error) {
            console.error('Failed to fetch movies:', error);
            resultsContainer.innerHTML = '<p class="text-red-400">Failed to fetch movies. Check your API key and network.</p>';
        }
    });

    // NOTE: We must now make this function asynchronous (async)
const renderSearchResults = async (movies) => { 
    const resultsContainer = document.getElementById('search-results');
    resultsContainer.innerHTML = ''; 

    if (movies.length === 0) {
        resultsContainer.innerHTML = '<p class="text-gray-400">No movies found.</p>';
        return;
    }

    const allMyMovies = JSON.parse(localStorage.getItem('movies'));
    const myMovies = currentUser ? allMyMovies.filter(m => m.userId === currentUser.id) : [];

    // We use a Promise.all to fetch all ratings simultaneously, making it faster
    const fetchPromises = movies.map(async (movie) => {
        // 1. Check for basic data
        if (!movie.title || !movie.release_date) {
            return { ...movie, imdbRating: 'N/A' };
        }

        // 2. Call OMDb by Title and Year (OMDb's best method)
        const year = movie.release_date ? movie.release_date.substring(0, 4) : '';
        const omdbUrl = `https://www.omdbapi.com/?apikey=${omdbApiKey}&t=${encodeURIComponent(movie.title)}&y=${year}`;
        
        try {
            const omdbResponse = await fetch(omdbUrl);
            const omdbData = await omdbResponse.json();
            
            // 3. Extract and return the IMDb Rating
            const imdbRating = omdbData.imdbRating || 'N/A';
            return { ...movie, imdbRating }; // Return the original movie data + the new rating
        } catch (error) {
            console.error("OMDb fetch failed:", error);
            return { ...movie, imdbRating: 'Error' };
        }
    });

    // Wait for all OMDb calls to complete
    const moviesWithRatings = await Promise.all(fetchPromises);


    // --- RENDER BLOCK ---
    moviesWithRatings.forEach(movie => {
        const onList = myMovies.find(m => m.id === movie.id);
        let buttonHtml = '';

        if (onList) {
            buttonHtml = `<button class="w-full mt-4 p-2 bg-gray-600 text-gray-400 rounded-md cursor-not-allowed" disabled>Already on ${onList.status}</button>`;
        } else {
            buttonHtml = `<button class="add-to-watchlist-btn w-full mt-4 p-2 bg-blue-600 text-white rounded-md hover:bg-blue-500"
                            data-movie-id="${movie.id}"
                            data-movie-title="${escape(movie.title)}"
                            data-movie-poster="${movie.poster_path || ''}"
                            data-movie-overview="${escape(movie.overview || '')}">
                            Add to Watchlist
                        </button>`;
        }

        const posterUrl = movie.poster_path 
            ? `${tmdbImageBaseUrl}${movie.poster_path}` 
            : 'https://via.placeholder.com/500x750.png?text=No+Image';

        resultsContainer.innerHTML += `
            <div class="movie-card bg-gray-800 rounded-lg shadow-xl overflow-hidden hover:shadow-2xl">
                <img src="${posterUrl}" alt="${movie.title}" class="w-full h-auto object-cover">
                <div class="p-4">
                    <h3 class="text-xl font-bold">${movie.title}</h3>
                    
                    <p class="text-sm text-yellow-500 font-bold mb-2">
                        ⭐ IMDb: ${movie.imdbRating}
                    </p>

                    <p class="text-gray-400 text-sm mt-2 clamp-3">${movie.overview || 'No overview available.'}</p>
                    ${buttonHtml}
                </div>
            </div>
        `;
    });
};

    /**
     * ### THEME 3: INTEROPERABILITY (Trending Load) ###
     * Fetches popular/trending movies from TMDb to populate the search page on load.
     */
    const fetchTrendingMovies = async () => {
        const trendingUrl = `https://api.themoviedb.org/3/trending/movie/week?api_key=${tmdbApiKey}`;
        const resultsContainer = document.getElementById('search-results');
        
        resultsContainer.innerHTML = '<p class="text-gray-400 text-lg">Loading today\'s trending movies...</p>';

        try {
            const response = await fetch(trendingUrl);
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            const data = await response.json();
            
            renderSearchResults(data.results);

        } catch (error) {
            console.error('Failed to fetch trending movies:', error);
            resultsContainer.innerHTML = '<p class="text-red-400 text-lg">Failed to load trending movies. Check your API key.</p>';
        }
    };

    // === NEW MOVIE CARD HANDLER DEFINITION (Movie Overview Modal) ===

    const handleMovieCardClick = (e) => {
        // Find the closest ancestor that is a movie card
        const card = e.target.closest('.movie-card'); 

        // Ignore clicks on interactive buttons/links inside the card
        if (card && e.target.tagName !== 'BUTTON' && !e.target.closest('a')) { 
            // Find the movie data 
            const title = card.querySelector('h3').textContent;
            const descriptionElement = card.querySelector('.clamp-3');
            const description = descriptionElement 
                ? descriptionElement.textContent 
                : 'No detailed overview available.';
            
            const posterSrc = card.querySelector('img').src;

            // Populate and display the modal
            overviewTitle.textContent = title;
            overviewDescription.textContent = description.replace(/"/g, '');
            overviewPoster.src = posterSrc;
            overviewModal.classList.remove('hidden');
        }
    };
    
    // === 6. REVIEW MODAL LOGIC ===

    const openReviewModal = (movieId, title) => {
        reviewMovieId.value = movieId;
        reviewMovieTitle.textContent = title;
        reviewRating.value = "3"; // Default to 3 stars
        reviewText.value = "";    // Clear text
        reviewModal.classList.remove('hidden');
    };

    const closeReviewModal = () => {
        reviewModal.classList.add('hidden');
    };

    // Close modal on cancel
    reviewCancel.addEventListener('click', closeReviewModal);

    // Handle Review Submission
    reviewForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const movieId = reviewMovieId.value;
        const rating = reviewRating.value;
        const review = reviewText.value;

        let allMovies = JSON.parse(localStorage.getItem('movies'));
        let movieIndex = allMovies.findIndex(m => m.id == movieId && m.userId === currentUser.id);

        if (movieIndex !== -1) {
            // Update the movie with status, rating, and review
            allMovies[movieIndex].status = 'watched';
            allMovies[movieIndex].rating = rating;
            allMovies[movieIndex].review = review;

            localStorage.setItem('movies', JSON.stringify(allMovies));
            
            closeReviewModal();
            showModal('Logged!', 'Your film has been rated and reviewed.');
            
            // Refresh pages
            if(document.getElementById('page-watchlist').classList.contains('active')) {
                renderWatchlist();
            } else {
                renderWatched();
            }
        }
    });


    // === 7. MOVIE LIST LOGIC (Event-Driven) ===

    document.getElementById('search-results').addEventListener('click', (e) => {
        if (e.target.classList.contains('add-to-watchlist-btn')) {
            handleAddToWatchlist(e);
        }
    });

    const handleAddToWatchlist = (e) => {
        // This function is only possible because of Virtual Identity
        if (!currentUser) {
            showModal('Error', 'You must be logged in to add movies.');
            showPage('login');
            return;
        }

        const button = e.target;
        const movieId = button.getAttribute('data-movie-id');
        const title = unescape(button.getAttribute('data-movie-title'));
        const poster = button.getAttribute('data-movie-poster');
        const overview = unescape(button.getAttribute('data-movie-overview'));
        
        const movies = JSON.parse(localStorage.getItem('movies'));
        
        const newMovie = {
            id: parseInt(movieId),
            title: title,
            poster: poster,
            overview: overview,
            userId: currentUser.id,
            status: 'watchlist'
        };

        movies.push(newMovie);
        localStorage.setItem('movies', JSON.stringify(movies));

        showModal('Success!', `"${title}" was added to your watchlist.`);
        
        // ===================================================================
        // FIX: Force the rendering of the search page to refresh the button state
        // ===================================================================
        fetchTrendingMovies(); 
        
        // NOTE: We no longer need the following lines because fetchTrendingMovies() handles the update:
        // button.textContent = 'Added to Watchlist';
        // button.disabled = true;
        // button.classList.remove('bg-green-500', 'hover:bg-green-600');
        // button.classList.add('bg-gray-600', 'text-gray-400', 'cursor-not-allowed');
    };

    // --- Logic for "My Watchlist" Page ---

    const renderWatchlist = () => {
        const container = document.getElementById('watchlist-container');
        const prompt = document.getElementById('watchlist-container-prompt');
        container.innerHTML = '';
        
        if (!currentUser) {
            prompt.innerHTML = `
                <p class="text-lg">You must be logged in to see your watchlist.</p>
                <button class="mt-4 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 nav-link" data-page="login">Go to Login</button>
            `;
            return;
        }
        
        const allMovies = JSON.parse(localStorage.getItem('movies'));
        const myWatchlist = allMovies.filter(m => m.userId === currentUser.id && m.status === 'watchlist');

        if (myWatchlist.length === 0) {
            prompt.innerHTML = '<p class="text-lg">Your watchlist is empty.</p>';
            return;
        }

        prompt.innerHTML = ''; // Clear prompt
        myWatchlist.forEach(movie => {
            const posterUrl = movie.poster 
                ? `${tmdbImageBaseUrl}${movie.poster}` 
                : 'https://via.placeholder.com/500x750.png?text=No+Image';
            
            container.innerHTML += `
                <div class="bg-gray-800 rounded-lg shadow-lg overflow-hidden">
                    <img src="${posterUrl}" alt="${movie.title}" class="w-full h-auto object-cover">
                    <div class="p-4">
                        <h3 class="text-xl font-bold">${movie.title}</h3>
                        <button class="move-to-watched-btn w-full mt-4 p-2 bg-blue-500 text-white rounded-md hover:bg-blue-600" data-movie-id="${movie.id}">
                            Move to Watched
                        </button>
                        <button class="remove-movie-btn w-full mt-2 p-2 bg-red-600 text-white rounded-md hover:bg-red-700" data-movie-id="${movie.id}">
                            Remove
                        </button>
                    </div>
                </div>
            `;
        });
    };

    // Event listener for Watchlist actions
    document.getElementById('watchlist-container').addEventListener('click', (e) => {
        // CASE 1: Clicked "Move to Watched" -> Open Review Modal
        if (e.target.classList.contains('move-to-watched-btn')) {
            const movieId = e.target.getAttribute('data-movie-id');
            // Find the movie title to show in the modal
            let allMovies = JSON.parse(localStorage.getItem('movies'));
            let movie = allMovies.find(m => m.id == movieId);
            
            if (movie) {
                openReviewModal(movieId, movie.title);
            }
        }

        // CASE 2: Clicked "Remove"
        if (e.target.classList.contains('remove-movie-btn')) {
            const movieId = e.target.getAttribute('data-movie-id');
            let allMovies = JSON.parse(localStorage.getItem('movies'));
            let movieTitle = allMovies.find(m => m.id == movieId).title;
            
            let updatedMovies = allMovies.filter(m => !(m.id == movieId && m.userId === currentUser.id));
            
            localStorage.setItem('movies', JSON.stringify(updatedMovies));
            showModal('Removed!', `"${movieTitle}" was removed.`);
            renderWatchlist(); 
        }
    });


    // --- Logic for "My Watched" Page ---

    const renderWatched = () => {
        const container = document.getElementById('watched-container');
        const prompt = document.getElementById('watched-container-prompt');
        container.innerHTML = '';
        
        if (!currentUser) {
            prompt.innerHTML = `
                <p class="text-lg">You must be logged in to see community reviews.</p>
                <button class="mt-4 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 nav-link" data-page="login">Go to Login</button>
            `;
            return;
        }
        
        const allMovies = JSON.parse(localStorage.getItem('movies'));
        const allUsers = JSON.parse(localStorage.getItem('users')); 

        // 1. Get a list of the UNIQUE Movie IDs the current user has watched (e.g., [100, 200])
        const myUniqueWatchedIds = [...new Set(allMovies
            .filter(m => m.userId === currentUser.id && m.status === 'watched')
            .map(m => m.id))];

        // 2. Filter ALL movie entries to only include those that are reviews AND whose ID is in the user's watched list.
        const allWatchedReviews = allMovies.filter(reviewEntry => {
            return reviewEntry.status === 'watched' && 
                   myUniqueWatchedIds.includes(reviewEntry.id);
        });

        if (allWatchedReviews.length === 0) {
            prompt.innerHTML = '<p class="text-lg">Log a film to your watched list first to see related community reviews!</p>';
            return;
        }

        prompt.innerHTML = ''; 
        allWatchedReviews.forEach(movie => {
            const reviewer = allUsers.find(u => u.id === movie.userId)?.username || 'Unknown User';

            const posterUrl = movie.poster 
                ? `${tmdbImageBaseUrl}${movie.poster}` 
                : 'https://via.placeholder.com/500x750.png?text=No+Image';
            
            const starCount = movie.rating || 0;
            const stars = `<span class="text-yellow-300">${'★'.repeat(starCount)}</span>${'☆'.repeat(5 - starCount)}`;

            container.innerHTML += `
                <div class="movie-card bg-gray-800 rounded-lg shadow-xl overflow-hidden flex flex-col hover:shadow-2xl">
                    <img src="${posterUrl}" alt="${movie.title}" class="w-full h-auto object-cover">
                    <div class="p-4 flex-grow">
                        <h3 class="text-xl font-bold mb-1">${movie.title}</h3>
                        <div class="text-lg mb-2">${stars}</div>
                        
                        <p class="text-gray-400 text-xs mb-1">Reviewed by: ${reviewer}</p> 
                        
                        <p class="text-gray-300 text-sm italic mb-4">"${movie.review || 'No review written.'}"</p>
                        
                        <div class="mt-auto">
                            <button class="remove-movie-btn w-full p-2 bg-red-600 text-white rounded-md hover:bg-red-500" data-movie-id="${movie.id}">
                                Remove
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
    };

    // Event listener for "Remove" button on Watched page
    document.getElementById('watched-container').addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-movie-btn')) {
            const movieId = e.target.getAttribute('data-movie-id');
            let allMovies = JSON.parse(localStorage.getItem('movies'));
            let movieTitle = allMovies.find(m => m.id == movieId).title;
            
            // FIX: Ensure correct comparison using currentUser.id
            let updatedMovies = allMovies.filter(m => !(m.id == movieId && m.userId === currentUser.id));
            
            localStorage.setItem('movies', JSON.stringify(updatedMovies));
            showModal('Removed!', `"${movieTitle}" was removed.`);
            renderWatched(); // Re-render the page
        }
    });
    
    // FIX: Add listeners for dynamically inserted 'Go to Login' buttons
    const watchlistPrompt = document.getElementById('watchlist-container-prompt');
    const watchedPrompt = document.getElementById('watched-container-prompt');

    // Listener for the Watchlist prompt container
    watchlistPrompt.addEventListener('click', (e) => {
        if (e.target.classList.contains('nav-link')) {
            e.preventDefault();
            showPage(e.target.getAttribute('data-page'));
        }
    });

    // Listener for the Watched prompt container
    watchedPrompt.addEventListener('click', (e) => {
        if (e.target.classList.contains('nav-link')) {
            e.preventDefault();
            showPage(e.target.getAttribute('data-page'));
        }
    });
// Listener for opening movie overviews (on search results)
document.getElementById('search-results').addEventListener('click', handleMovieCardClick);

// Listener for opening movie overviews (on watchlist)
document.getElementById('watchlist-container').addEventListener('click', handleMovieCardClick);

// Listener for opening movie overviews (on watched list)
document.getElementById('watched-container').addEventListener('click', handleMovieCardClick);
    // === 8. INITIALIZE THE APP ===
    updateUI(); 
    showPage('search'); 
    // NEW: Load trending movies on startup to populate the home screen
    fetchTrendingMovies();
});