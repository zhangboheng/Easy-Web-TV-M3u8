// Music Player JS - Native JavaScript (No jQuery)

var songs = [];
var playlist = [];
var currentSongId = null;
var artistName = '';
var artistId = '';
var providerId = new URLSearchParams(window.location.search).get('provider') || '';
// Empty is intentional: MusicProviders then fails over across enabled sources,
// which is required for older artist links saved without ?provider=.
var FAV_PREFIX = 'fav_music_';
var pageNum = 1;
var isLoading = false;
var hasMore = true;

// CORS proxy + failover now live in ../js/apiproxy.js (fetchMusicJSON)

// Helper functions
function $(selector) {
    return document.querySelector(selector);
}

function $$(selector) {
    return document.querySelectorAll(selector);
}

function musicUnavailableText() {
    var reason = (typeof MusicProviders !== 'undefined' && MusicProviders.unavailableReason)
        ? MusicProviders.unavailableReason()
        : 'no-provider';
    var key = reason === 'jamendo-missing-key'
        ? 'music_source_jamendo_missing_key'
        : (reason === 'netease-missing-url' ? 'music_source_netease_missing_url' : 'music_source_unavailable');
    var fallback = reason === 'jamendo-missing-key'
        ? 'Jamendo is enabled but no client ID is set in Source Control.'
        : (reason === 'netease-missing-url'
            ? 'NetEase is enabled but no API base URL is set in Source Control.'
            : 'No enabled online music source is available.');
    return (typeof ewtvT === 'function') ? ewtvT(key) : fallback;
}

function favoriteKey(id, provider) {
    return FAV_PREFIX + (provider || providerId || 'netease') + '_' + id;
}

function isFavoriteSong(song) {
    if (localStorage.getItem(favoriteKey(song.id, song.provider))) return true;
    return (song.provider === 'netease' || providerId === 'netease') &&
        !!localStorage.getItem(FAV_PREFIX + song.id);
}

function favoriteFromKey(key) {
    var raw = String(key).replace(FAV_PREFIX, '');
    var parts = raw.split('_');
    var known = (window.MusicProviders && MusicProviders.IDS) || ['netease', 'jamendo', 'audius'];
    var isKnown = typeof MusicProviders !== 'undefined' && MusicProviders.isKnownProvider
        ? MusicProviders.isKnownProvider
        : function (id) { return known.indexOf(id) !== -1; };
    var provider = isKnown(parts[0]) ? parts.shift() : 'netease';
    var stored = localStorage.getItem(key) || '';
    var meta = { name: stored };
    try {
        var parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object' && typeof parsed.name === 'string') meta = parsed;
    } catch (e) { /* legacy favorites stored the plain song name */ }
    return {
        key: key,
        id: parts.join('_'),
        provider: provider,
        name: meta.name || '',
        playableUrl: meta.playableUrl || '',
        streamUrls: meta.streamUrls || [],
        license: meta.license || '',
        cover: meta.cover || ''
    };
}

document.addEventListener('DOMContentLoaded', function () {
    var player = videojs(document.querySelector('#video1'));
    window.player = player;
    
    // Error handling - prevent loading spinner and error icon showing simultaneously
    player.on('error', function() {
        player.removeClass('vjs-waiting');
        player.removeClass('vjs-loading');
    });
    
    // Get Current href
    artistId = new URLSearchParams(window.location.search).get('web') || '';
    
    // Toggle sidebar - toggle chapter list and toolbar visibility
    function toggleSidebar() {
        var sidebar = $('#sidebar');
        var toolbar = $('#top-toolbar');
        
        // Toggle sidebar
        if (window.innerWidth <= 768) {
            sidebar.classList.toggle('show-mobile');
        } else {
            sidebar.classList.toggle('collapsed');
        }
        
        // Show toolbar when sidebar is expanded, hide when collapsed
        var isExpanded = (window.innerWidth <= 768) ? sidebar.classList.contains('show-mobile') : !sidebar.classList.contains('collapsed');
        
        if (isExpanded) {
            toolbar.classList.remove('hidden');
        } else {
            toolbar.classList.add('hidden');
        }
    }
    
    // Toggle Sidebar button
    $('#toggleSidebar').addEventListener('click', function () {
        toggleSidebar();
    });
    
    // Back Button
    $('#backBtn').addEventListener('click', function () {
        window.location.href = '../routes/music.html';
    });
    
    // Favorite Panel Toggle
    $('#favoriteBtn').addEventListener('click', function () {
        $('#favoritePanel').classList.toggle('show');
    });
    
    // GitHub Button
    $('#githubBtn').addEventListener('click', function () {
        window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
    });
    
    // Shuffle Play
    $('#shuffleBtn').addEventListener('click', function () {
        if (songs.length > 0) {
            var randomIndex = Math.floor(Math.random() * songs.length);
            playSong(songs[randomIndex].id, songs[randomIndex].name);
        }
    });
    
    // Song Search
    $('#songSearch').addEventListener('input', function () {
        var searchTerm = this.value.toLowerCase();
        $$('#songList .song-item').forEach(function (item) {
            var name = item.querySelector('.song-name').textContent.toLowerCase();
            if (name.indexOf(searchTerm) > -1) {
                item.style.display = '';
            } else {
                item.style.display = 'none';
            }
        });
    });
    
    // Close panels when clicking outside
    document.addEventListener('click', function (e) {
        var favoritePanel = $('#favoritePanel');
        var favoriteBtn = $('#favoriteBtn');
        if (!favoritePanel.contains(e.target) && !favoriteBtn.contains(e.target)) {
            favoritePanel.classList.remove('show');
        }
    });
    
    // Player events
    player.on('play', function () {
        $('#musicVisualizer').classList.remove('paused');
    });
    
    player.on('pause', function () {
        $('#musicVisualizer').classList.add('paused');
    });
    
    // Auto play next song on ended
    player.on('ended', function () {
        if (playlist.length > 0) {
            var randomIndex = Math.floor(Math.random() * playlist.length);
            playSong(playlist[randomIndex].id, playlist[randomIndex].name,
                playlist[randomIndex].provider || providerId);
        }
    });
    
    // Scroll to load more songs in sidebar
    $('#songList').addEventListener('scroll', function () {
        var scrollTop = this.scrollTop;
        var scrollHeight = this.scrollHeight;
        var containerHeight = this.clientHeight;
        
        if (scrollTop + containerHeight >= scrollHeight - 50) {
            if (!isLoading && hasMore) {
                loadMoreSongs();
            }
        }
    });
    
    // Song list click delegation
    $('#songList').addEventListener('click', function (e) {
        var favoriteBtn = e.target.closest('.favorite-btn');
        if (favoriteBtn) {
            e.stopPropagation();
            var songItem = favoriteBtn.closest('.song-item');
            var id = songItem.dataset.id;
            var name = songItem.dataset.name;
            var songProvider = songItem.dataset.provider || providerId;
            var key = favoriteKey(id, songProvider);

            if (favoriteBtn.classList.contains('active')) {
                // Remove from favorites
                localStorage.removeItem(key);
                if (songProvider === 'netease') localStorage.removeItem(FAV_PREFIX + id);
                favoriteBtn.classList.remove('active');
            } else {
                // Add to favorites with the provider-specific playback data so
                // Jamendo tracks remain playable after leaving this artist page.
                var track = songs.filter(function (s) {
                    return String(s.id) === String(id) && (s.provider || providerId) === songProvider;
                })[0] || {};
                localStorage.setItem(key, JSON.stringify({
                    name: name,
                    playableUrl: track.playableUrl || '',
                    streamUrls: track.streamUrls || [],
                    license: track.license || '',
                    cover: track.cover || ''
                }));
                favoriteBtn.classList.add('active');
            }
            
            loadFavorites();
            return;
        }
        
        var songItem = e.target.closest('.song-item');
        if (songItem) {
            var id = songItem.dataset.id;
            var name = songItem.dataset.name;
            playSong(id, name, songItem.dataset.provider || providerId);
        }
    });
    
    // Load songs from API
    loadSongs(artistId);
    
    // Load favorites
    loadFavorites();
});

// Load songs from API
function loadSongs(id) {
    artistId = id;
    isLoading = true;

    $('#songList').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>Loading songs...</span></div>';

    MusicProviders.listTracks({ provider: providerId || undefined, artistId: artistId, page: 1 }).then(function (list) {
        isLoading = false;
        if (list.length > 0) {
            if (!providerId && list[0].provider) providerId = list[0].provider;
            artistName = list[0].artistName || 'Unknown artist';
            $('#artistTitle').textContent = artistName;
            $('#artistName span').textContent = artistName;

            songs = list.slice();
            playlist = songs.slice();
            $('#songCount').textContent = songs.length;

            renderSongList();
            playSong(songs[0].id, songs[0].name, songs[0].provider || providerId);
            if (list.length < 50) hasMore = false;
        } else {
            hasMore = false;
            $('#songList').innerHTML = '<div class="no-songs"><i class="fas fa-music"></i><span>No songs found</span></div>';
        }
    }).catch(function () {
        isLoading = false;
        hasMore = false;
        $('#songList').innerHTML = '<div class="no-songs"><i class="fas fa-exclamation-circle"></i><span>' +
            escapeHtml(musicUnavailableText()) + '</span></div>';
    });
}

// Load more songs
function loadMoreSongs() {
    if (isLoading || !hasMore) return;
    isLoading = true;
    pageNum++;

    var loadingDiv = document.createElement('div');
    loadingDiv.className = 'loading-more';
    loadingDiv.id = 'loadingMore';
    loadingDiv.innerHTML = '<i class="fas fa-spinner" style="animation: spin 1s linear infinite;"></i><span style="color: rgba(255,255,255,0.5); font-size: 12px; margin-left: 10px;">Loading more...</span>';
    $('#songList').appendChild(loadingDiv);

    MusicProviders.listTracks({ provider: providerId || undefined, artistId: artistId, page: pageNum }).then(function (list) {
        isLoading = false;
        $('#loadingMore').remove();
        if (list.length) {
            songs = songs.concat(list);
            playlist = playlist.concat(list);
            $('#songCount').textContent = songs.length;
            appendSongList(list);
            if (list.length < 50) hasMore = false;
        } else {
            hasMore = false;
        }
    }).catch(function () {
        isLoading = false;
        pageNum--;
        $('#loadingMore').remove();
        hasMore = false;
    });
}

// Render song list
function renderSongList() {
    var html = '';
    songs.forEach(function (song, index) {
        html += '<div class="song-item ' + (index === 0 ? 'active' : '') + '" data-id="' + escapeHtml(song.id) +
            '" data-name="' + escapeHtml(song.name) + '" data-provider="' + escapeHtml(song.provider || providerId) + '">';
        html += '    <div class="song-icon"><i class="fas fa-music"></i></div>';
        html += '    <span class="song-name">' + escapeHtml(song.name) + '</span>';
        html += '    <i class="fas fa-heart favorite-btn ' + (isFavoriteSong(song) ? 'active' : '') + '"></i>';
        html += '</div>';
    });
    $('#songList').innerHTML = html;
}

// Append new songs to list
function appendSongList(newSongs) {
    var html = '';
    newSongs.forEach(function (song) {
        html += '<div class="song-item" data-id="' + escapeHtml(song.id) +
            '" data-name="' + escapeHtml(song.name) + '" data-provider="' + escapeHtml(song.provider || providerId) + '">';
        html += '    <div class="song-icon"><i class="fas fa-music"></i></div>';
        html += '    <span class="song-name">' + escapeHtml(song.name) + '</span>';
        html += '    <i class="fas fa-heart favorite-btn ' + (isFavoriteSong(song) ? 'active' : '') + '"></i>';
        html += '</div>';
    });
    $('#songList').insertAdjacentHTML('beforeend', html);
}

// Play song
function playSong(songId, songName, songProvider, fallback) {
    var track = songs.filter(function (s) {
        return String(s.id) === String(songId) &&
            (!songProvider || (s.provider || providerId) === songProvider);
    })[0] || {
        id: songId,
        name: songName,
        provider: songProvider || providerId,
        playableUrl: (fallback && fallback.playableUrl) || '',
        streamUrls: (fallback && fallback.streamUrls) || [],
        license: (fallback && fallback.license) || '',
        cover: (fallback && fallback.cover) || ''
    };
    currentSongId = track.id;
    var historyProvider = track.provider || providerId || 'netease';
    if (window.MediaHistory) {
        window.MediaHistory.record({
            module: 'music',
            id: 'music:' + historyProvider + ':' + track.id,
            title: track.name || songName || '',
            subtitle: artistName || '',
            href: window.location.pathname + window.location.search,
            meta: { provider: historyProvider, trackId: track.id }
        });
    }
    var displayName = track.name || songName || '';
    if (track.license) {
        var licenseLabel = (typeof ewtvT === 'function')
            ? ewtvT('music_license').replace('{n}', track.license)
            : 'License: ' + track.license;
        displayName += ' · ' + licenseLabel;
    }
    
    // Update UI
    $('#currentSong').textContent = displayName;
    $('#songTitle').textContent = displayName;
    $('#artistName span').textContent = artistName;
    var coverUrl = track.cover || '';
    var coverArt = document.getElementById('coverArt');
    if (coverArt) {
        if (coverUrl) {
            coverArt.style.display = '';
            coverArt.onerror = function () { coverArt.style.display = 'none'; };
            if (coverArt.getAttribute('src') !== coverUrl) coverArt.setAttribute('src', coverUrl);
        } else {
            coverArt.style.display = 'none';
            coverArt.removeAttribute('src');
        }
    }
    if (window.PlayerImmersive) {
        window.PlayerImmersive.setArtwork(coverUrl);
        window.PlayerImmersive.setTitle(displayName, artistName || '');
    }
    
    // Update active state
    $$('#songList .song-item').forEach(function(item) {
        item.classList.remove('active');
    });
    var activeItem = $('#songList .song-item[data-id="' + track.id + '"][data-provider="' + (track.provider || providerId) + '"]');
    if (activeItem) {
        activeItem.classList.add('active');
        
        // Scroll to active song in sidebar
        var songList = $('#songList');
        var scrollPosition = activeItem.offsetTop - songList.clientHeight / 2 + activeItem.clientHeight / 2;
        songList.scrollTo({ top: scrollPosition, behavior: 'smooth' });
    }
    
    function isMusicProxyUrl(url) {
        if (typeof ProxyConfig === 'undefined') return false;
        if (typeof ProxyConfig.getProxies === 'function') {
            var pool = ProxyConfig.getProxies({ kind: 'binary' }) || [];
            for (var i = 0; i < pool.length; i++) {
                var prefix = String(pool[i] || '');
                if (prefix && String(url).indexOf(prefix) === 0) return true;
            }
        }
        return false;
    }

    // Get playable URL and play (removed redundant /check/music pre-flight)
    MusicProviders.resolvePlayableUrl(track).then(function (url) {
        if (!url) {
            showMusicError('Sorry, this song is not available...');
            return;
        }
        var player = videojs(document.querySelector('#video1'));
        window.player = player;
        // Proxies can require a browser Origin header. Enable CORS media fetch
        // only for configured proxy URLs; direct streams keep the original
        // no-cors behavior so existing providers still work.
        var videoEl = document.querySelector('#video1');
        if (videoEl) {
            if (isMusicProxyUrl(url)) {
                videoEl.setAttribute('crossorigin', 'anonymous');
            } else {
                videoEl.removeAttribute('crossorigin');
            }
        }
        player.src({
            src: url,
            type: "audio/mp3"
        });
        player.play();
        $('#musicVisualizer').classList.remove('paused');
    }).catch(function () {
        showMusicError('Sorry, no rights to play...');
    });
}

// Surface playback errors with the app's themed toast when available.
function showMusicError(message) {
    if (typeof ErrorToast !== 'undefined' && ErrorToast.show) {
        ErrorToast.show(message, 3000);
        return;
    }
    var toast = document.getElementById('toast');
    var msgEl = document.getElementById('toastMessage');
    if (!toast || !msgEl) return;
    msgEl.textContent = message;
    toast.classList.add('show');
    clearTimeout(showMusicError.timer);
    showMusicError.timer = setTimeout(function() {
        toast.classList.remove('show');
    }, 3000);
}

// Load favorites from localStorage
function loadFavorites() {
    var favorites = [];
    Object.keys(localStorage).forEach(function(key) {
        if (key.startsWith(FAV_PREFIX)) {
            favorites.push(favoriteFromKey(key));
        }
    });
    
    $('#favCount').textContent = favorites.length;
    
    if (favorites.length === 0) {
        $('#favoriteContent').innerHTML = '<div class="no-songs" style="padding: 20px;"><i class="fas fa-heart-broken" style="font-size: 24px;"></i><span style="font-size: 12px;" data-pt="play_no_favorites">No favorites yet</span></div>';
    } else {
        var html = '';
        favorites.forEach(function (fav) {
            html += '<div class="favorite-item" data-id="' + escapeHtml(fav.id) +
                '" data-name="' + escapeHtml(fav.name) + '" data-provider="' + escapeHtml(fav.provider) +
                '" data-key="' + escapeHtml(fav.key) + '">';
            html += '    <i class="fas fa-heart"></i>';
            html += '    <span>' + escapeHtml(fav.name) + '</span>';
            html += '    <i class="fas fa-times delete-btn"></i>';
            html += '</div>';
        });
        $('#favoriteContent').innerHTML = html;
        
        // Add click handlers for favorite items
        $$('#favoriteContent .favorite-item').forEach(function(item) {
            item.addEventListener('click', function(e) {
                if (!e.target.classList.contains('delete-btn')) {
                    var id = this.dataset.id;
                    var name = this.dataset.name;
                    var meta = favoriteFromKey(this.dataset.key);
                    playSong(id, name, this.dataset.provider || providerId, meta);
                    $('#favoritePanel').classList.remove('show');
                }
            });
        });
        
        // Add click handlers for delete buttons
        $$('#favoriteContent .delete-btn').forEach(function(btn) {
            btn.addEventListener('click', function(e) {
                e.stopPropagation();
                var songItem = this.closest('.favorite-item');
                var id = songItem.dataset.id;
                var favProvider = songItem.dataset.provider || providerId;
                localStorage.removeItem(songItem.dataset.key || favoriteKey(id, favProvider));
                if (favProvider === 'netease') localStorage.removeItem(FAV_PREFIX + id);
                loadFavorites();
                
                // Update song list favorite icon
                var favBtn = $('#songList .song-item[data-id="' + id + '"][data-provider="' + favProvider + '"] .favorite-btn');
                if (favBtn) {
                    favBtn.classList.remove('active');
                }
            });
        });
    }
}
