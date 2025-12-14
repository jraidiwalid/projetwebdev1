// Global State
let currentPage = 1;
let currentSearch = "";
let currentGenre = "";
let currentSort = "popularity.desc";
let favorites = JSON.parse(localStorage.getItem('movieFavorites')) || [];

// DOM Elements
const movieGrid = document.getElementById('movie-grid');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const pageIndicator = document.getElementById('page-indicator');
const genreFilter = document.getElementById('genre-filter');
const sortFilter = document.getElementById('sort-filter');
const currentViewLabel = document.getElementById('current-view-label');
const homeBtn = document.getElementById('home-btn');
const favoritesBtn = document.getElementById('favorites-btn');

// Modals
const movieModal = new bootstrap.Modal(document.getElementById('movieModal'));
const trailerModal = new bootstrap.Modal(document.getElementById('trailerModal'));

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    fetchGenres();
    loadMovies();
    updateFavoritesIcon();
});


// --- Data Fetching ---

async function fetchMovies(page = 1) {
    let url = `${CONFIG.API_BASE_URL}/discover/movie?api_key=${CONFIG.API_KEY}&include_adult=false&page=${page}&sort_by=${currentSort}`;

    // If searching
    if (currentSearch) {
        url = `${CONFIG.API_BASE_URL}/search/movie?api_key=${CONFIG.API_KEY}&include_adult=false&query=${encodeURIComponent(currentSearch)}&page=${page}`;
    }
    // If filtering by genre (and not searching)
    else if (currentGenre) {
        url += `&with_genres=${currentGenre}`;
    }

    try {
        const res = await fetch(url);
        const data = await res.json();
        renderMovies(data.results);
        updatePagination(data.page, data.total_pages);
    } catch (error) {
        console.error("Error fetching movies:", error);
        movieGrid.innerHTML = `<h3 class="text-center text-danger">Failed to load movies. Check API Key.</h3>`;
    }
}

async function fetchGenres() {
    try {
        const res = await fetch(`${CONFIG.API_BASE_URL}/genre/movie/list?api_key=${CONFIG.API_KEY}`);
        const data = await res.json();
        data.genres.forEach(genre => {
            const option = document.createElement('option');
            option.value = genre.id;
            option.textContent = genre.name;
            genreFilter.appendChild(option);
        });
    } catch (error) {
        console.error("Error fetching genres:", error);
    }
}

async function fetchMovieDetails(id) {
    const url = `${CONFIG.API_BASE_URL}/movie/${id}?api_key=${CONFIG.API_KEY}&append_to_response=videos`;
    const res = await fetch(url);
    const data = await res.json();
    return data;
}

// --- Rendering ---

function renderMovies(movies) {
    movieGrid.innerHTML = '';

    if (!movies || movies.length === 0) {
        movieGrid.innerHTML = `<div class="col-12 text-center text-muted">No movies found.</div>`;
        return;
    }

    movies.forEach(movie => {
        const isFav = favorites.includes(movie.id.toString());
        const posterPath = movie.poster_path ? `${CONFIG.IMAGE_BASE_URL}${movie.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Image';

        const cardCol = document.createElement('div');
        cardCol.className = 'col';
        cardCol.innerHTML = `
            <div class="movie-card h-100 position-relative">
                <button class="fav-btn-card ${isFav ? 'active' : ''}" onclick="toggleFavorite(event, '${movie.id}')" title="Add to Favorites">
                    <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
                </button>
                <div class="card-rating">
                    <i class="fas fa-star me-1"></i>${movie.vote_average.toFixed(1)}
                </div>
                <img src="${posterPath}" class="card-img-top" alt="${movie.title}" onclick="openDetails('${movie.id}')" style="cursor: pointer;">
                <div class="card-body">
                    <h5 class="card-title text-truncate" title="${movie.title}">${movie.title}</h5>
                    <p class="card-text text-muted small">${movie.release_date ? movie.release_date.split('-')[0] : 'N/A'}</p>
                    <button class="btn btn-sm btn-outline-light w-100" onclick="openDetails('${movie.id}')">View Details</button>
                </div>
            </div>
        `;
        movieGrid.appendChild(cardCol);
    });
}

// --- Interaction & Logic ---

function loadMovies() {
    if (currentSearch) {
        currentViewLabel.textContent = `Search: "${currentSearch}"`;
    } else if (currentGenre) {
        const genreName = genreFilter.options[genreFilter.selectedIndex].text;
        currentViewLabel.textContent = `Genre: ${genreName}`;
    } else {
        currentViewLabel.textContent = "Popular Movies";
    }
    fetchMovies(currentPage);
}

// Search
searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (query) {
        currentSearch = query;
        currentGenre = ""; // Reset genre
        genreFilter.value = "";
        currentPage = 1;
        loadMovies();
    }
});

// Filters
genreFilter.addEventListener('change', () => {
    currentGenre = genreFilter.value;
    currentSearch = ""; // Reset search
    searchInput.value = "";
    currentPage = 1;
    loadMovies();
});

sortFilter.addEventListener('change', () => {
    currentSort = sortFilter.value;
    if (!currentSearch) { // Only sort if not searching (search results sort by relevance usually)
        currentPage = 1;
        loadMovies();
    }
});

// Pagination
function updatePagination(current, total) {
    pageIndicator.textContent = `Page ${current} of ${total}`;
    prevBtn.parentElement.classList.toggle('disabled', current <= 1);
    nextBtn.parentElement.classList.toggle('disabled', current >= total);
}

prevBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (currentPage > 1) {
        currentPage--;
        if (isFavoritesView) {
            renderFavorites();
        } else {
            loadMovies();
        }
        window.scrollTo(0, 0);
    }
});

nextBtn.addEventListener('click', (e) => {
    e.preventDefault();
    // For real pagination check max pages, but for now simple increment
    currentPage++;
    if (isFavoritesView) {
        renderFavorites();
    } else {
        loadMovies();
    }
    window.scrollTo(0, 0);
});

// Details Modal
async function openDetails(id) {
    const movie = await fetchMovieDetails(id);

    document.getElementById('modal-title').textContent = movie.title;
    document.getElementById('modal-original-title').textContent = movie.original_title;
    document.getElementById('modal-overview').textContent = movie.overview;
    document.getElementById('modal-rating').textContent = movie.vote_average.toFixed(1);
    document.getElementById('modal-release-date').textContent = movie.release_date;
    document.getElementById('modal-genres').textContent = movie.genres.map(g => g.name).join(', ');

    const poster = movie.poster_path ? `${CONFIG.IMAGE_BASE_URL}${movie.poster_path}` : 'https://via.placeholder.com/500x750';
    document.getElementById('modal-poster').src = poster;

    // Handle Favorites Button in Modal
    const favBtn = document.getElementById('modal-fav-btn');
    updateModalFavButton(movie.id);
    favBtn.onclick = () => {
        toggleFavorite(null, movie.id, true); // true = confirm update modal btn
        updateModalFavButton(movie.id);
    };

    // Handle Trailer
    const trailer = movie.videos.results.find(v => v.type === 'Trailer' && v.site === 'YouTube');
    const trailerBtn = document.getElementById('modal-trailer-btn');

    if (trailer) {
        trailerBtn.style.display = 'inline-block';
        trailerBtn.onclick = () => openTrailer(trailer.key);
    } else {
        trailerBtn.style.display = 'none';
    }

    movieModal.show();
}

function updateModalFavButton(id) {
    const favBtn = document.getElementById('modal-fav-btn');
    const isFav = favorites.includes(id.toString());
    favBtn.innerHTML = isFav
        ? '<i class="fas fa-heart me-2"></i>Remove from Favorites'
        : '<i class="far fa-heart me-2"></i>Add to Favorites';

    if (isFav) {
        favBtn.classList.remove('btn-outline-light');
        favBtn.classList.add('btn-danger');
    } else {
        favBtn.classList.remove('btn-danger');
        favBtn.classList.add('btn-outline-light');
    }
}

function openTrailer(key) {
    const iframe = document.getElementById('trailer-iframe');
    iframe.src = `https://www.youtube.com/embed/${key}?autoplay=1`;
    movieModal.hide();
    trailerModal.show();
}

// Clear iframe on close to stop sound
document.getElementById('trailerModal').addEventListener('hidden.bs.modal', () => {
    document.getElementById('trailer-iframe').src = "";
    movieModal.show(); // Re-open details
});


// --- Favorites System ---

function toggleFavorite(e, id, updateModal = false) {
    if (e) e.stopPropagation();

    const index = favorites.indexOf(id.toString());
    if (index === -1) {
        favorites.push(id.toString());
    } else {
        favorites.splice(index, 1);
    }

    localStorage.setItem('movieFavorites', JSON.stringify(favorites));

    // Refresh UI
    if (isFavoritesView) {
        renderFavorites();
    } else {
        // Just update icon if on grid
        if (!updateModal) {
            // Re-render specific card logic or just reload all for simplicity
            const btn = document.querySelector(`button[onclick="toggleFavorite(event, '${id}')"]`);
            if (btn) {
                btn.classList.toggle('active');
                const icon = btn.querySelector('i');
                icon.classList.toggle('far');
                icon.classList.toggle('fas');
            }
        }
    }
}

// Favorites & About Navigation Logic
let isFavoritesView = false;
const aboutContainer = document.getElementById('about-container');
const filtersContainer = document.getElementById('filters-container');
const aboutBtn = document.getElementById('about-btn');

function switchView(view) {
    // Hide all main containers
    movieGrid.parentElement.classList.add('d-none'); // Hides grid + pagination
    filtersContainer.classList.add('d-none');
    aboutContainer.classList.add('d-none');

    // Reset Nav Active States
    homeBtn.classList.remove('active');
    favoritesBtn.classList.remove('active');
    aboutBtn.classList.remove('active');

    if (view === 'home') {
        movieGrid.parentElement.classList.remove('d-none');
        filtersContainer.classList.remove('d-none');
        homeBtn.classList.add('active');
        isFavoritesView = false;
        loadMovies();
    } else if (view === 'favorites') {
        movieGrid.parentElement.classList.remove('d-none');
        favoritesBtn.classList.add('active');
        isFavoritesView = true;
        currentViewLabel.textContent = "My Favorites";
        renderFavorites();
    } else if (view === 'about') {
        aboutContainer.classList.remove('d-none');
        aboutBtn.classList.add('active');
    }
}

// Event Listeners for Nav
homeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    switchView('home');
});

favoritesBtn.addEventListener('click', (e) => {
    e.preventDefault();
    switchView('favorites');
});

aboutBtn.addEventListener('click', (e) => {
    e.preventDefault();
    switchView('about');
});


async function renderFavorites() {
    movieGrid.innerHTML = '';

    if (favorites.length === 0) {
        movieGrid.innerHTML = `<div class="col-12 text-center text-muted"><h4>No favorites yet. Go add some!</h4></div>`;
        return;
    }

    // Fetch details for all favorites (in a real app, you'd batch this or store metadata)
    // For this demo, we'll fetch them one by one.

    movieGrid.innerHTML = '<div class="text-center w-100"><div class="spinner-border text-danger" role="status"></div></div>';

    const favMovies = [];
    for (const id of favorites) {
        try {
            const movie = await fetchMovieDetails(id);
            favMovies.push(movie);
        } catch (e) { console.log("Error loading fav", id); }
    }

    renderMovies(favMovies);
}

function updateFavoritesIcon() {
    // Helper to update specific icons if needed, mostly handled by renderMovies
}
