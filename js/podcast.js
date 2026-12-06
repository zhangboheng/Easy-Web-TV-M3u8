// Podcast Player JS
// Native JavaScript (No jQuery)

// CORS proxies from the unified ProxyConfig (Settings > Proxy Settings).
// Tried in order; failed attempts fall through to the next proxy.
//
// The pool is read on every request (getProxyPool) instead of once at load:
// a proxy the health cache just demoted, or one the user just added in
// Settings, must take effect without a page reload.
var PROXY_TIMEOUT_MS = 30000;

function getProxyPool() {
    return (typeof ProxyConfig !== 'undefined') ? ProxyConfig.getProxies() : [];
}

var feedUrl = '';
var podcastInfo = {};
var episodes = [];
var filteredEpisodes = [];
var currentEpisodeIndex = -1;
var audioEl = null;
var isPlaying = false;
var playbackSpeeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
var currentSpeedIndex = 2;
var FAV_PREFIX = 'fav_podcast_';

// Virtual scrolling state. A podcast feed can hold thousands of episodes, so
// only the rows around the scroll position exist in the DOM. The data stays in
// memory; the spacer reserves the full height so the scrollbar stays honest.
var EPISODE_ROW_HEIGHT = 56;
var VIRTUAL_BUFFER = 8;
var visibleEpisodes = [];
var renderedStart = -1;
var renderedEnd = -1;

// Favourites are read once into a map instead of one localStorage read per row.
var favoriteSet = Object.create(null);
var activeEpisodeEl = null;
var activeEpisodeIndex = -1;
var episodeSearchTimer = null;

document.addEventListener('DOMContentLoaded', function () {
    audioEl = document.getElementById('podcastAudio');
    var params = new URLSearchParams(window.location.search);
    feedUrl = params.get('feed') || '';

    // Back button
    document.getElementById('backBtn').addEventListener('click', function () { window.location.href = '../routes/music.html'; });

    // Toggle sidebar - toggle episode list and toolbar visibility
    function toggleSidebar() {
        var sidebar = document.getElementById('sidebar');
        var toolbar = document.getElementById('top-toolbar');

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
    document.getElementById('toggleSidebar').addEventListener('click', function () {
        toggleSidebar();
    });

    // A missing feed only disables episode loading: the page chrome above is
    // already wired, so the drawer still opens and the error stays readable.
    if (!feedUrl) { showError('No podcast feed URL provided.'); return; }

    // Episode search. Filtering is cheap; re-rendering the full list on every
    // keystroke is not, so the "clear" path is debounced like the Enter path.
    document.getElementById('episodeSearch').addEventListener('keypress', function (e) {
        if (e.key === 'Enter') { searchEpisodes(); }
    });
    document.getElementById('episodeSearch').addEventListener('input', function () {
        var searchEl = this;
        clearTimeout(episodeSearchTimer);
        if (!searchEl.value.trim()) {
            episodeSearchTimer = setTimeout(function () {
                if (!searchEl.value.trim()) searchEpisodes();
            }, 150);
        }
    });

    // One delegated handler for every row instead of two listeners per episode.
    document.getElementById('episodeList').addEventListener('click', onEpisodeListClick);
    document.getElementById('episodeList').addEventListener('scroll', function () {
        renderVirtualWindow();
    });
    document.getElementById('favoriteContent').addEventListener('click', onFavoritePanelClick);

    // Cover play button
    document.getElementById('coverPlayBtn').addEventListener('click', function () {
        if (currentEpisodeIndex === -1 && episodes.length > 0) {
            playEpisode(0);
        } else if (currentEpisodeIndex !== -1) {
            if (isPlaying) { audioEl.pause(); } else { audioEl.play().catch(function(e){ console.error(e); }); }
        }
    });

    // Shuffle button
    document.getElementById('shuffleBtn').addEventListener('click', function () {
        if (episodes.length > 0) {
            var randomIndex = Math.floor(Math.random() * episodes.length);
            playEpisode(randomIndex);
        }
    });

    // Favorite Panel Toggle
    document.getElementById('favoriteBtn').addEventListener('click', function () {
        document.getElementById('favoritePanel').classList.toggle('show');
    });

    // Close panels when clicking outside
    document.addEventListener('click', function (e) {
        if (!e.target.closest('#favoritePanel') && !e.target.closest('#favoriteBtn')) {
            document.getElementById('favoritePanel').classList.remove('show');
        }
    });

    // GitHub button
    document.getElementById('githubBtn').addEventListener('click', function () {
        window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
    });

    initPlayerControls();
    loadPodcastFeed();
    loadFavorites();
});

function loadPodcastFeed() {
    var overlay = document.getElementById('loadingOverlay');
    overlay.classList.remove('hidden');
    // Snapshot the pool once per request: the failover chain indexes into this
    // array, so re-reading it between attempts would shift the indices if the
    // health cache reordered the pool mid-chain.
    var proxyList = getProxyPool();
    var i = 0;
    function attempt() {
        if (i >= proxyList.length) {
            overlay.classList.add('hidden');
            showError('<span data-pt="play_failed_feed">Failed to load podcast feed.</span>');
            return;
        }
        var prefix = proxyList[i++];
        // Each attempt gets its own timeout so a hung proxy cannot leave the
        // loading overlay spinning forever.
        var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = controller ? setTimeout(function() { controller.abort(); }, PROXY_TIMEOUT_MS) : null;
        fetch(prefix + encodeURIComponent(feedUrl), controller ? { signal: controller.signal } : {})
            .then(function(response) {
                if (timer) clearTimeout(timer);
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.text();
            })
            .then(function(text) {
                var parser = new DOMParser();
                var xmlData = parser.parseFromString(text, 'text/xml');
                // Treat a parse error as a failed attempt (some proxies return
                // HTML). Keep the overlay up: the next proxy is still loading.
                if (xmlData.getElementsByTagName('parsererror').length) {
                    attempt();
                    return;
                }
                overlay.classList.add('hidden');
                parsePodcastFeed(xmlData, text);
            })
            .catch(function() {
                if (timer) clearTimeout(timer);
                attempt();
            });
    }
    attempt();
}

function extractPodcastImage(channel, xmlText) {
    var imageUrl = '';

    var imageEl = channel.querySelector('image');
    if (imageEl) {
        var urlEl = imageEl.querySelector('url');
        if (urlEl) imageUrl = urlEl.textContent;
    }
    if (!imageUrl) {
        var imgEl = channel.querySelector('img');
        if (imgEl) imageUrl = imgEl.getAttribute('src') || '';
    }

    if (!imageUrl) {
        var itunesImage = channel.querySelector('itunes\\:image, image[href]');
        if (itunesImage) imageUrl = itunesImage.getAttribute('href') || '';
    }

    // Check all children for itunes:image
    if (!imageUrl) {
        var children = channel.children;
        for (var i = 0; i < children.length; i++) {
            var tagName = children[i].tagName ? children[i].tagName.toLowerCase() : '';
            if (tagName === 'itunes:image') {
                imageUrl = children[i].getAttribute('href') || '';
                if (imageUrl) break;
            }
        }
    }

    if (!imageUrl && xmlText) {
        var urlMatch = xmlText.match(/<image[^>]*>[\s\S]*?<url>\s*(.*?)\s*<\/url>/i);
        if (urlMatch && urlMatch[1]) imageUrl = urlMatch[1];
        if (!imageUrl) {
            var itunesMatch = xmlText.match(/<itunes:image\s+href=["']([^"']+)["']/i);
            if (itunesMatch && itunesMatch[1]) imageUrl = itunesMatch[1];
        }
    }

    return imageUrl;
}

function parsePodcastFeed(xmlData, xmlText) {
    try {
        var channel = xmlData.querySelector('channel');
        var imageUrl = extractPodcastImage(channel, xmlText) || '../images/noimage.jpeg';

        podcastInfo = {
            title: channel.querySelector('title') ? channel.querySelector('title').textContent : 'Unknown Podcast',
            description: channel.querySelector('description') ? channel.querySelector('description').textContent : '',
            imageUrl: imageUrl,
            link: channel.querySelector('link') ? channel.querySelector('link').textContent : ''
        };

        // Update header
        document.getElementById('headerTitle').textContent = podcastInfo.title;
        document.getElementById('sidebarTitle').textContent = podcastInfo.title;

        // Update cover
        var coverSrc = podcastInfo.imageUrl && podcastInfo.imageUrl !== '../images/noimage.jpeg'
            ? podcastInfo.imageUrl
            : '../images/noimage.jpeg';
        var coverImg = document.getElementById('podcastCover');
        coverImg.src = coverSrc;
        coverImg.onerror = function () { this.src = '../images/noimage.jpeg'; };

        // Update info text
        document.getElementById('podcastName').textContent = podcastInfo.title;
        document.getElementById('podcastDesc').textContent = podcastInfo.description;

        // Parse episodes
        episodes = [];
        var items = channel.querySelectorAll('item');
        items.forEach(function(item) {
            var enclosure = item.querySelector('enclosure');
            var audioUrl = enclosure ? enclosure.getAttribute('url') : '';
            if (audioUrl) {
                var itunesDuration = item.querySelector('itunes\\:duration, duration');
                var itunesImage = item.querySelector('itunes\\:image');

                episodes.push({
                    // Stable index used by the favourite keys and by the row
                    // data-index attribute; no indexOf scan is needed later.
                    index: episodes.length,
                    title: item.querySelector('title') ? item.querySelector('title').textContent : 'Untitled Episode',
                    audioUrl: audioUrl,
                    pubDate: formatDate(item.querySelector('pubDate') ? item.querySelector('pubDate').textContent : ''),
                    duration: formatDuration(itunesDuration ? itunesDuration.textContent : ''),
                    description: item.querySelector('description') ? item.querySelector('description').textContent : '',
                    imageUrl: itunesImage ? itunesImage.getAttribute('href') : podcastInfo.imageUrl
                });
            }
        });

        if (episodes.length === 0) { showError('<span data-pt="play_no_episodes_feed">No episodes found in this podcast feed.</span>'); return; }

        // Update episode count
        document.getElementById('episodeCount').textContent = episodes.length;

        filteredEpisodes = episodes.slice();
        renderEpisodes(filteredEpisodes);
    } catch (e) { console.error('Failed to parse podcast feed:', e); showError('Failed to parse podcast feed.'); }
}

function renderEpisodes(epList) {
    visibleEpisodes = epList || [];
    renderedStart = -1;
    renderedEnd = -1;
    activeEpisodeEl = null;
    activeEpisodeIndex = -1;
    var listEl = document.getElementById('episodeList');
    var loading = document.getElementById('episodeLoading');
    if (loading) loading.style.display = 'none';
    var errorEl = document.getElementById('episodeError');
    if (errorEl) { errorEl.innerHTML = ''; errorEl.style.display = 'none'; }
    listEl.scrollTop = 0;
    renderVirtualWindow();
}

// Rebuild only the rows around the scroll position. The spacer keeps the
// scrollbar sized for the whole feed; the window is translated to the first
// visible row so the browser never has to lay out thousands of nodes.
function renderVirtualWindow() {
    var listEl = document.getElementById('episodeList');
    var spacer = document.getElementById('episodeSpacer');
    var windowEl = document.getElementById('episodeWindow');
    if (!listEl || !spacer || !windowEl) return;

    var total = visibleEpisodes.length;
    spacer.style.height = (total * EPISODE_ROW_HEIGHT) + 'px';
    if (!total) {
        windowEl.innerHTML = '';
        windowEl.style.transform = 'translateY(0px)';
        renderedStart = -1;
        renderedEnd = -1;
        return;
    }

    var viewport = listEl.clientHeight || (EPISODE_ROW_HEIGHT * 8);
    var scrollTop = listEl.scrollTop || 0;
    var start = Math.max(0, Math.floor(scrollTop / EPISODE_ROW_HEIGHT) - VIRTUAL_BUFFER);
    var end = Math.min(total,
        Math.ceil((scrollTop + viewport) / EPISODE_ROW_HEIGHT) + VIRTUAL_BUFFER);
    if (start === renderedStart && end === renderedEnd) return;

    renderedStart = start;
    renderedEnd = end;
    var html = '';
    for (var i = start; i < end; i++) html += buildEpisodeHtml(visibleEpisodes[i]);
    windowEl.innerHTML = html;
    windowEl.style.transform = 'translateY(' + (start * EPISODE_ROW_HEIGHT) + 'px)';
    // innerHTML replaced every row, including the highlighted one. Restore
    // the highlight only if playback is still active and the row is visible.
    var highlight = activeEpisodeIndex;
    activeEpisodeEl = null;
    activeEpisodeIndex = -1;
    if (highlight >= 0) setActiveEpisode(highlight);
}

// Bring a just-played episode into the window before highlighting it. After a
// search the rendered rows are a subset, so use the row's position there rather
// than the episode's index in the full feed.
function scrollEpisodeIntoView(index) {
    var listEl = document.getElementById('episodeList');
    if (!listEl) return;
    var row = -1;
    for (var i = 0; i < visibleEpisodes.length; i++) {
        if (visibleEpisodes[i].index === index) { row = i; break; }
    }
    if (row < 0) return; // played from favourites while a filter hides this row
    var top = row * EPISODE_ROW_HEIGHT;
    var bottom = top + EPISODE_ROW_HEIGHT;
    var scrollTop = listEl.scrollTop || 0;
    var viewport = listEl.clientHeight || (EPISODE_ROW_HEIGHT * 8);
    if (top < scrollTop) listEl.scrollTop = top;
    else if (bottom > scrollTop + viewport) listEl.scrollTop = bottom - viewport;
    renderVirtualWindow();
}

function buildEpisodeHtml(ep) {
    var index = ep.index;
    var html = '<div class="episode-item" data-index="' + index + '">';
    html += '  <div class="ep-icon"><i class="fas fa-play"></i></div>';
    html += '  <div class="ep-info">';
    html += '    <div class="ep-title">' + escapeHtml(ep.title) + '</div>';
    html += '    <div class="ep-meta">';
    if (ep.pubDate) html += '<span><i class="fas fa-calendar"></i>' + escapeHtml(ep.pubDate) + '</span>';
    if (ep.duration) html += '<span><i class="fas fa-clock"></i>' + escapeHtml(ep.duration) + '</span>';
    html += '    </div>';
    html += '  </div>';
    html += '  <i class="fas fa-heart favorite-btn' +
        (favoriteSet[index] ? ' active' : '') + '"></i>';
    html += '</div>';
    return html;
}

function onEpisodeListClick(e) {
    var favBtn = e.target.closest ? e.target.closest('.favorite-btn') : null;
    if (favBtn) {
        e.stopPropagation();
        var epItem = favBtn.closest('.episode-item');
        if (!epItem) return;
        var favIndex = epItem.dataset.index;
        if (favoriteSet[favIndex]) {
            delete favoriteSet[favIndex];
            localStorage.removeItem(FAV_PREFIX + favIndex);
            favBtn.classList.remove('active');
        } else {
            favoriteSet[favIndex] = true;
            localStorage.setItem(FAV_PREFIX + favIndex, episodes[favIndex].title);
            favBtn.classList.add('active');
        }
        loadFavorites();
        return;
    }
    var item = e.target.closest ? e.target.closest('.episode-item') : null;
    if (item) playEpisode(parseInt(item.dataset.index, 10));
}

function onFavoritePanelClick(e) {
    var deleteBtn = e.target.closest ? e.target.closest('.delete-btn') : null;
    if (deleteBtn) {
        e.stopPropagation();
        var favItem = deleteBtn.closest('.favorite-item');
        if (!favItem) return;
        var index = favItem.dataset.index;
        delete favoriteSet[index];
        localStorage.removeItem(FAV_PREFIX + index);
        loadFavorites();
        var epBtn = document.querySelector(
            '.episode-item[data-index="' + index + '"] .favorite-btn'
        );
        if (epBtn) epBtn.classList.remove('active');
        return;
    }
    var item = e.target.closest ? e.target.closest('.favorite-item') : null;
    if (item) {
        var favIndex = parseInt(item.dataset.index, 10);
        if (favIndex >= 0 && favIndex < episodes.length) {
            playEpisode(favIndex);
            document.getElementById('favoritePanel').classList.remove('show');
        }
    }
}

function searchEpisodes() {
    var query = document.getElementById('episodeSearch').value.trim().toLowerCase();
    if (!query) {
        filteredEpisodes = episodes.slice();
        renderEpisodes(filteredEpisodes);
        return;
    }
    filteredEpisodes = episodes.filter(function (ep) {
        return ep.title.toLowerCase().indexOf(query) !== -1;
    });
    renderEpisodes(filteredEpisodes);
}

function clearActiveEpisode() {
    if (activeEpisodeEl) {
        activeEpisodeEl.classList.remove('active');
        var icon = activeEpisodeEl.querySelector('.ep-icon i');
        if (icon) {
            icon.classList.remove('fa-pause');
            icon.classList.add('fa-play');
        }
    }
    activeEpisodeEl = null;
    activeEpisodeIndex = -1;
}

function setActiveEpisode(index) {
    clearActiveEpisode();
    // Keep the logical target even when the row is outside the virtual window;
    // scrolling back must be able to restore the highlight.
    activeEpisodeIndex = index;
    var activeItem = document.querySelector('.episode-item[data-index="' + index + '"]');
    if (!activeItem) return;
    activeItem.classList.add('active');
    activeEpisodeEl = activeItem;
    var activeIcon = activeItem.querySelector('.ep-icon i');
    if (activeIcon) {
        activeIcon.classList.remove('fa-play');
        activeIcon.classList.add('fa-pause');
    }
}

function playEpisode(index) {
    if (index < 0 || index >= episodes.length) return;
    currentEpisodeIndex = index;
    var ep = episodes[index];

    // podcasts are RSS-backed, so the episode is identified by the
    // feed plus its stable index/audio URL. No signed enclosure URL is stored.
    if (window.MediaHistory) {
        var episodeKey = String(ep.index !== undefined ? ep.index : index);
        var showTitle = podcastInfo.title || '';
        var episodeTitle = ep.title || '';
        // Show name is the stable thing the user recognises; the episode label
        // belongs in the subtitle, the same way Theater shows film + episode.
        var historyTitle = (showTitle && showTitle !== 'Unknown Podcast') ? showTitle : episodeTitle;
        var historySubtitle = (historyTitle === showTitle) ? episodeTitle : '';
        window.MediaHistory.record({
            module: 'podcast',
            id: 'podcast:' + window.MediaHistory.hash(feedUrl) + ':' + episodeKey + ':' + window.MediaHistory.hash(ep.audioUrl),
            title: historyTitle || 'Podcast',
            subtitle: historySubtitle,
            href: window.location.pathname + window.location.search,
            meta: { provider: 'rss', feedId: window.MediaHistory.hash(feedUrl), episode: episodeKey }
        });
    }

    scrollEpisodeIntoView(index);
    setActiveEpisode(index);

    // Update main display
    document.getElementById('podcastInfoText').style.display = 'none';
    document.getElementById('currentEpInfo').style.display = '';
    document.getElementById('epTitleDisplay').textContent = ep.title;
    document.getElementById('epPodcastDisplay').textContent = podcastInfo.title;

    // Update cover with episode image if available
    var epCover = ep.imageUrl || podcastInfo.imageUrl;
    if (epCover && epCover !== '../images/noimage.jpeg' && !epCover.startsWith('data:')) {
        var coverImg = document.getElementById('podcastCover');
        coverImg.src = epCover;
        coverImg.onerror = function () { this.src = '../images/noimage.jpeg'; };
    }

    // Show player controls and progress
    document.getElementById('playerControlsBar').style.display = '';
    document.getElementById('progressContainer').style.display = '';

    // Update visualizer
    document.getElementById('soundWave').classList.remove('paused');

    // Play audio
    audioEl.src = ep.audioUrl;
    audioEl.play().catch(function (e) { console.error('Failed to play audio:', e); });
}

function initPlayerControls() {
    // Play/Pause
    document.getElementById('pPlayPause').addEventListener('click', function () {
        if (currentEpisodeIndex === -1) return;
        if (isPlaying) { audioEl.pause(); } else { audioEl.play().catch(function(e){ console.error(e); }); }
    });

    // Rewind 15s
    document.getElementById('pBackward').addEventListener('click', function () {
        if (currentEpisodeIndex !== -1) audioEl.currentTime = Math.max(0, audioEl.currentTime - 15);
    });

    // Forward 15s
    document.getElementById('pForward').addEventListener('click', function () {
        if (currentEpisodeIndex !== -1) audioEl.currentTime = Math.min(audioEl.duration || 0, audioEl.currentTime + 15);
    });

    // Speed control
    document.getElementById('pSpeed').addEventListener('click', function () {
        currentSpeedIndex = (currentSpeedIndex + 1) % playbackSpeeds.length;
        var speed = playbackSpeeds[currentSpeedIndex];
        audioEl.playbackRate = speed;
        this.textContent = speed + 'x';
    });

    // Progress bar click
    document.getElementById('pProgressBar').addEventListener('click', function (e) {
        if (currentEpisodeIndex === -1) return;
        var rect = this.getBoundingClientRect();
        var pct = (e.clientX - rect.left) / rect.width;
        audioEl.currentTime = audioEl.duration * pct;
    });

    // Audio events
    audioEl.addEventListener('timeupdate', function () {
        var ct = audioEl.currentTime, dur = audioEl.duration;
        if (dur) {
            document.getElementById('pProgressFill').style.width = (ct / dur) * 100 + '%';
            document.getElementById('pCurrentTime').textContent = formatTime(ct);
            document.getElementById('pTotalTime').textContent = formatTime(dur);
        }
    });

    audioEl.addEventListener('play', function () {
        isPlaying = true;
        // A finished episode clears the highlight; restarting it via the
        // player button must restore the row (or its logical target).
        if (activeEpisodeIndex < 0 && currentEpisodeIndex >= 0) {
            setActiveEpisode(currentEpisodeIndex);
        }
        var playIcon = document.getElementById('pPlayIcon');
        playIcon.classList.remove('fa-play');
        playIcon.classList.add('fa-pause');
        document.getElementById('soundWave').classList.remove('paused');
    });

    audioEl.addEventListener('pause', function () {
        isPlaying = false;
        var playIcon = document.getElementById('pPlayIcon');
        playIcon.classList.remove('fa-pause');
        playIcon.classList.add('fa-play');
        document.getElementById('soundWave').classList.add('paused');
    });

    audioEl.addEventListener('ended', function () {
        if (currentEpisodeIndex < episodes.length - 1) {
            playEpisode(currentEpisodeIndex + 1);
        } else {
            isPlaying = false;
            var playIcon = document.getElementById('pPlayIcon');
            playIcon.classList.remove('fa-pause');
            playIcon.classList.add('fa-play');
            document.getElementById('soundWave').classList.add('paused');
            clearActiveEpisode();
        }
    });
}

function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    var hrs = Math.floor(seconds / 3600), mins = Math.floor((seconds % 3600) / 60), secs = Math.floor(seconds % 60);
    if (hrs > 0) return hrs + ':' + (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
    return mins + ':' + (secs < 10 ? '0' : '') + secs;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    try { return new Date(dateStr).toLocaleDateString(); } catch (e) { return dateStr; }
}

function formatDuration(d) {
    if (!d) return '';
    if (/^\d+$/.test(d)) return formatTime(parseInt(d));
    return d;
}

function escapeHtml(text) {
    if (!text) return '';
    // Pure string substitution: the old version created a DOM node per row.
    var entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(text).replace(/[&<>"']/g, function (c) { return entities[c]; });
}

function showError(msg) {
    visibleEpisodes = [];
    renderedStart = -1;
    renderedEnd = -1;
    activeEpisodeEl = null;
    activeEpisodeIndex = -1;
    var loading = document.getElementById('episodeLoading');
    if (loading) loading.style.display = 'none';
    // Keep #episodeSpacer / #episodeWindow intact: replacing the whole list
    // markup would break rendering if another feed is loaded afterwards.
    var spacer = document.getElementById('episodeSpacer');
    var windowEl = document.getElementById('episodeWindow');
    if (spacer) spacer.style.height = '0px';
    if (windowEl) {
        windowEl.innerHTML = '';
        windowEl.style.transform = 'translateY(0px)';
    }
    var errorEl = document.getElementById('episodeError');
    if (errorEl) {
        errorEl.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i>' +
            '<h3 data-pt="play_error">Error</h3><p>' + msg + '</p></div>';
        errorEl.style.display = '';
    }
}

// Load favorites from localStorage once per change. The map is the source of
// truth for row rendering; the panel is rebuilt but never re-binds listeners
// (onFavoritePanelClick is installed once in DOMContentLoaded).
function loadFavorites() {
    var favorites = [];
    favoriteSet = Object.create(null);
    for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key.startsWith(FAV_PREFIX)) {
            var epIndex = key.replace(FAV_PREFIX, '');
            var epTitle = localStorage.getItem(key);
            favoriteSet[epIndex] = true;
            favorites.push({ index: epIndex, title: epTitle });
        }
    }

    document.getElementById('favCount').textContent = favorites.length;

    if (favorites.length === 0) {
        document.getElementById('favoriteContent').innerHTML =
            '<div class="empty-state" style="padding: 20px;">' +
            '<i class="fas fa-heart-broken" style="font-size: 24px;"></i>' +
            '<span style="font-size: 12px;" data-pt="play_no_favorites">No favorites yet</span>' +
            '</div>';
        return;
    }

    var html = '';
    favorites.forEach(function (fav) {
        html += '<div class="favorite-item" data-index="' + fav.index + '" data-title="' + escapeHtml(fav.title) + '">';
        html += '  <i class="fas fa-heart"></i>';
        html += '  <span>' + escapeHtml(fav.title) + '</span>';
        html += '  <i class="fas fa-times delete-btn"></i>';
        html += '</div>';
    });
    document.getElementById('favoriteContent').innerHTML = html;
}
