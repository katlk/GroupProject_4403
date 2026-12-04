/* Group 14 - Movie Library */
const API = 'https://api.themoviedb.org/3';
const IMAGE = 'https://image.tmdb.org/t/p/w342';
let api_key = window.TMDB_API_KEY || sessionStorage.getItem('tmdbKey') || '';
let currentPage = 1, totalPages = 0, currentQuery = '', currentGenre = '', mode = 'search';
let searchCount = 0, detailCount = 0;
let favorites = [];
try { favorites = JSON.parse(localStorage.getItem('group14Favorites') || '[]'); if (!Array.isArray(favorites)) favorites = []; } catch (_) { favorites = []; }

function request(endpoint, data = {}) {
    return $.ajax({url: API + endpoint, method: 'GET', dataType: 'json', data: {...data, api_key, language: 'en-US'}, timeout: 15000});
}
function errorMessage(xhr) {
    return xhr.status === 401 ? 'Invalid API key. Enter a valid TMDB v3 API key.' : 'Could not load movies. Please try again.';
}
function showHome() { $('#homeView').prop('hidden', false); $('#favoritesPanel, #detailsPanel').prop('hidden', true); detailCount++; }
function build_movie_card(movie) {
    const title = movie.title || 'Untitled movie';
    const card = $('<article>').addClass('card');
    if (movie.poster_path) $('<img>').addClass('card-img').attr({src: IMAGE + movie.poster_path, alt: 'Poster for ' + title, loading: 'lazy'}).appendTo(card);
    else $('<div>').addClass('no-poster').text('No poster available').appendTo(card);
    const body = $('<div>').addClass('card-body').appendTo(card);
    $('<h3>').text(title).appendTo(body);
    $('<p>').text('Release: ' + (movie.release_date || 'Unknown')).appendTo(body);
    $('<p>').text('Rating: ' + (movie.vote_average == null ? 'Not rated' : Number(movie.vote_average).toFixed(1) + '/10')).appendTo(body);
    $('<button type="button">').text('Details').attr('aria-label', 'Details for ' + title).on('click', () => loadDescription(movie.id)).appendTo(body);
    const saved = favorites.some(item => item.id === movie.id);
    $('<button type="button">').addClass('favorite-button').attr({'data-id': movie.id, 'aria-label': 'Favorite: ' + title, 'aria-pressed': String(saved)}).text(saved ? 'Remove favorite' : 'Add favorite').on('click', () => toggleFavorite(movie)).appendTo(body);
    return card;
}
function renderMovies(movies, target) {
    const container = $(target).empty();
    movies.forEach(movie => container.append(build_movie_card(movie)));
}
function searchMovies(query, page = 1) {
    mode = 'search'; currentQuery = query;
    loadResults('/search/movie', {query, include_adult: false}, page);
}
function search_by_genre(genre, page = 1) {
    mode = 'genre'; currentGenre = genre;
    loadResults('/discover/movie', {with_genres: genre, include_adult: false, sort_by: 'popularity.desc'}, page);
}
function filter_genre() { const genre = $('#genreTerm').val(); if (genre) search_by_genre(genre); }
function loadResults(endpoint, params, page) {
    if (!api_key) { $('#setup').prop('hidden', false); $('#resultStatus').text('Enter your API key first.'); return; }
    const id = ++searchCount;
    $('#resultStatus').text('Loading movies...'); $('.movie_box').empty(); $('.page-controls').prop('hidden', true);
    request(endpoint, {...params, page}).done(data => {
        if (id !== searchCount) return;
        currentPage = data.page; totalPages = Math.min(data.total_pages || 0, 500);
        renderMovies(data.results || [], '.movie_box');
        $('#resultStatus').text(data.total_results ? `${data.total_results} movies found. Page ${currentPage} of ${totalPages}.` : 'No movies found. Try another search.');
        renderPagination();
    }).fail(xhr => { if (id === searchCount) $('#resultStatus').text(errorMessage(xhr)); if (xhr.status === 401) $('#setup').prop('hidden', false); });
}
function buildPagination() { renderPagination(); }
function renderPagination() {
    const nav = $('#pagination').empty(), select = $('#pageSelect').empty();
    $('.page-controls').prop('hidden', totalPages < 1);
    if (!totalPages) return;
    for (let i = 1; i <= totalPages; i++) $('<option>').val(i).text(i).appendTo(select);
    select.val(currentPage);
    function add(label, page, disabled = false, active = false) {
        const button = $('<button type="button">').text(label).attr('data-page', page).prop('disabled', disabled).appendTo(nav);
        if (active) button.attr('aria-current', 'page').addClass('active');
    }
    add('Previous', currentPage - 1, currentPage === 1);
    for (let i = Math.max(1, currentPage - 2); i <= Math.min(totalPages, currentPage + 2); i++) add(i, i, false, i === currentPage);
    add('Next', currentPage + 1, currentPage === totalPages);
}
function goToPage(page) {
    if (!Number.isInteger(page) || page < 1 || page > totalPages) return;
    if (mode === 'genre') search_by_genre(currentGenre, page); else searchMovies(currentQuery, page);
    $('#resultsHeading').trigger('focus');
}
function loadDescription(id) {
    const sequence = ++detailCount;
    $('#detailsPanel').prop('hidden', false); $('#movie_details').empty(); $('#detailsStatus').text('Loading movie details...'); $('#detailsHeading').trigger('focus');
    request('/movie/' + id).done(movie => {
        if (sequence !== detailCount) return;
        const body = $('#movie_details').empty();
        body.append(build_movie_card(movie));
        $('<p>').text(movie.overview || 'No description available.').appendTo(body);
        $('<p>').text('Genres: ' + (movie.genres || []).map(g => g.name).join(', ')).appendTo(body);
        $('<p>').text('Runtime: ' + (movie.runtime ? movie.runtime + ' minutes' : 'Unknown')).appendTo(body);
        $('#detailsStatus').text('Movie details loaded.');
    }).fail(xhr => { if (sequence === detailCount) $('#detailsStatus').text(errorMessage(xhr)); });
}
function popular_movies() {
    $('#popularStatus').text('Loading popular movies...');
    request('/movie/popular', {page: 1}).done(data => { renderMovies(data.results || [], '#popular_movies'); $('#popularStatus').text(''); }).fail(xhr => { $('#popularStatus').text(errorMessage(xhr)); if (xhr.status === 401) $('#setup').prop('hidden', false); });
}
function loadGenres() {
    request('/genre/movie/list').done(data => { const select = $('#genreTerm').empty().append($('<option>').val('').text('Choose a genre')); data.genres.forEach(g => $('<option>').val(g.id).text(g.name).appendTo(select)); }).fail(xhr => $('#announcement').text(errorMessage(xhr)));
}
function toggleFavorite(movie) {
    const saved = favorites.some(item => item.id === movie.id);
    favorites = saved ? favorites.filter(item => item.id !== movie.id) : [...favorites, movie];
    try { localStorage.setItem('group14Favorites', JSON.stringify(favorites)); } catch (_) { $('#announcement').text('Favorites could not be saved permanently.'); }
    $('.favorite-button').filter(function(){ return Number($(this).attr('data-id')) === movie.id; }).attr('aria-pressed', String(!saved)).text(saved ? 'Add favorite' : 'Remove favorite');
    if (!$('#favoritesPanel').prop('hidden')) { renderFavorites(); $('#show').trigger('focus'); }
    $('#announcement').text(movie.title + (saved ? ' removed from favorites.' : ' added to favorites.'));
}
function renderFavorites() { renderMovies(favorites, '#favorites'); $('#favoriteStatus').text(favorites.length ? `${favorites.length} saved movies.` : 'No favorite movies yet.'); }
function showFavorites() { $('#homeView, #detailsPanel').prop('hidden', true); detailCount++; $('#favoritesPanel').prop('hidden', false); renderFavorites(); $('#favoritesHeading').trigger('focus'); }
function connect() { if (!api_key) { $('#setup').prop('hidden', false); return; } $('#setup').prop('hidden', true); loadGenres(); popular_movies(); }
$(document).ready(function () {
    $('#keyForm').on('submit', function(e) { e.preventDefault(); api_key = $('#apiKey').val().trim(); if (!api_key) return; sessionStorage.setItem('tmdbKey', api_key); $('#apiKey').val(''); connect(); });
    $('#search-form').on('submit', function(e) { e.preventDefault(); const query = $('#search-input').val().trim(); if (query) searchMovies(query); });
    $('#genreForm').on('submit', function(e) { e.preventDefault(); filter_genre(); });
    $('#pagination').on('click', 'button', function() { goToPage(Number($(this).attr('data-page'))); });
    $('#pageSelect').on('change', function() { goToPage(Number($(this).val())); });
    $('#gridButton, #listButton').on('click', function() { const list = this.id === 'listButton'; $('.movie_box').toggleClass('movie-list', list); $('#gridButton').attr('aria-pressed', String(!list)); $('#listButton').attr('aria-pressed', String(list)); });
    $('#homeNav').on('click', showHome); $('#favoritesNav').on('click', showFavorites); $('#show').on('click', renderFavorites);
    connect();
});
