// Adult Player JS - Native JavaScript (No jQuery)

// CORS proxy + failover now live in ../js/apiproxy.js (fetchWithProxy)

// Favorite prefix for localStorage
var FAV_PREFIX = 'fav_adult_';

// Global variables
var currentApiUrl = '';
var currentVideoId = '';
var currentVideoName = '';
var currentVideoCover = '';
var currentPlayUrl = '';
var player = null;
var favorites = [];
var playItems = [];
var currentPlayIndex = -1;
// Rule-source video state
var currentVideoRule = null;
var currentVideoRuleId = '';
var videoRuleEpisodes = [];
var ruleHlsBlobs = [];

function ruleProxyPrefix() {
    try {
        var proxies = (typeof ProxyConfig !== 'undefined' && ProxyConfig.getProxies)
            ? ProxyConfig.getProxies() : [];
        for (var i = 0; i < proxies.length; i++) {
            var prefix = typeof proxies[i] === 'string' ? proxies[i] : (proxies[i] && proxies[i].prefix);
            if (prefix && prefix.indexOf('?') !== -1) return prefix;
        }
    } catch (e) { /* fall through to direct URL */ }
    return '';
}

function ruleProxiedUrl(url) {
    var prefix = ruleProxyPrefix();
    return prefix ? prefix + encodeURIComponent(url) : url;
}

function releaseRuleBlobs() {
    ruleHlsBlobs.forEach(function(url) {
        try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ }
    });
    ruleHlsBlobs = [];
}

function rewriteRuleHls(url, depth) {
    if (!fetchWithProxy) return Promise.reject(new Error('fetchWithProxy is unavailable'));
    if ((depth || 0) > 3) return Promise.reject(new Error('Too many HLS variants'));
    return fetchWithProxy(url).then(function(text) {
        var lines = String(text || '').split(/\r?\n/);
        var variantUrl = '';
        var streamInfo = false;
        for (var i = 0; i < lines.length; i++) {
            var trimmed = lines[i].trim();
            if (trimmed.indexOf('#EXT-X-STREAM-INF') === 0) { streamInfo = true; continue; }
            if (trimmed && trimmed.charAt(0) !== '#') {
                if (streamInfo) {
                    variantUrl = new URL(trimmed, url).href;
                    break;
                }
                streamInfo = false;
            }
        }
        if (variantUrl) return rewriteRuleHls(variantUrl, (depth || 0) + 1);

        return lines.map(function(line) {
            var trimmed = line.trim();
            if (!trimmed || trimmed.charAt(0) === '#') {
                return line.replace(/(URI=\")([^\"]+)(\")/g, function(match, left, uri, right) {
                    try {
                        var resolvedUri = new URL(uri, url).href;
                        if (new URL(resolvedUri).origin === new URL(url).origin) return left + resolvedUri + right;
                        return left + ruleProxiedUrl(resolvedUri) + right;
                    }
                    catch (e) { return match; }
                });
            }
            try {
                var resolved = new URL(trimmed, url).href;
                if (new URL(resolved).origin === new URL(url).origin) return resolved;
                return ruleProxiedUrl(resolved);
            }
            catch (e) { return line; }
        }).join('\n');
    });
}

function resolveRuleStream(streamUrl) {
    if (!/\.m3u8(?:[?#]|$)/i.test(String(streamUrl || ''))) {
        return Promise.resolve(streamUrl);
    }
    return fetch(streamUrl, { method: 'GET' }).then(function(response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.text();
    }).then(function(text) {
        if (String(text || '').indexOf('#EXTM3U') !== -1) return streamUrl;
        throw new Error('not an m3u8 playlist');
    }).catch(function() {
        return rewriteRuleHls(streamUrl, 0).then(function(playlist) {
            releaseRuleBlobs();
            var blob = new Blob([playlist], { type: 'application/vnd.apple.mpegurl' });
            var objectUrl = URL.createObjectURL(blob);
            ruleHlsBlobs.push(objectUrl);
            return objectUrl;
        });
    });
}

function isRuleVideoSource() {
    var params = new URLSearchParams(window.location.search);
    return params.get('src') === 'rule' && !!currentVideoRule;
}

// Helper functions
function $(selector) {
    return document.querySelector(selector);
}

function $$(selector) {
    return document.querySelectorAll(selector);
}

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Adult Player JS Loaded ===');
    
    // Initialize Video.js player
    player = videojs(document.querySelector('#video1'));
    console.log('Video.js player initialized');
    
    // Playback speed control (0.5x - 2x): enables the built-in rate button
    // in the control bar. Works as a runtime setter regardless of whether the
    // player was auto-initialized by data-setup or created here.
    try {
        if (typeof player.playbackRates === 'function') {
            player.playbackRates([0.5, 0.75, 1, 1.25, 1.5, 2]);
        }
    } catch (e) {
        // Older video.js builds have no rates setter - the default 1x still works
    }
    
    // Add custom back/forward 10s buttons to the control bar
    player.ready(function() {
        addSeekButtons(player);
    });
    
    // Error handling
    player.on('error', function() {
        player.removeClass('vjs-waiting');
        player.removeClass('vjs-loading');
    });
    
    // Auto-play next episode when current episode ends. The card intentionally
    // carries no title: adult metadata must not become a new floating index.
    player.on('ended', function() {
        console.log('Video ended, checking for next episode...');
        if (currentPlayIndex >= 0 && currentPlayIndex < playItems.length - 1) {
            var nextIndex = currentPlayIndex + 1;
            var nextItem = playItems[nextIndex];
            var activateNext = function () {
                playVideo(nextItem.url, nextItem.name, nextItem.meta);
                $$('.channel-item').forEach(function(el) { el.classList.remove('active'); });
                if ($$('.channel-item')[nextIndex]) $$('.channel-item')[nextIndex].classList.add('active');
            };
            if (window.PlayerImmersive) {
                window.PlayerImmersive.showNextUp({
                    art: currentVideoCover || '',
                    onAction: activateNext
                });
            } else {
                activateNext();
            }
        } else {
            console.log('No more episodes to play');
        }
    });
    
    // Parse URL parameters
    var urlParams = new URLSearchParams(window.location.search);
    var src = urlParams.get('src') || '';
    var ruleId = urlParams.get('id') || '';
    currentApiUrl = urlParams.get('web') || '';
    currentVideoId = urlParams.get('tab') || '';
    
    console.log('URL Parameters:');
    console.log('  - src:', src);
    console.log('  - id:', ruleId);
    console.log('  - web (API URL / rule video id):', currentApiUrl);
    console.log('  - tab (Video ID):', currentVideoId);
    
    // Load favorites
    loadFavorites();
    
    // Load video detail
    if (src === 'rule' && ruleId && currentApiUrl) {
        console.log('Loading rule video detail...');
        loadRuleVideo(ruleId, currentApiUrl);
    } else if (currentApiUrl && currentVideoId) {
        console.log('Loading video detail...');
        loadVideoDetail(currentApiUrl, currentVideoId);
    } else if (currentApiUrl) {
        var initlink = decodeURIComponent(window.location.href).split('web=')[1];
        console.log('Direct play link:', initlink);
        if (initlink && initlink.indexOf('youxijian') > 1) {
            handleDirectPlay(initlink);
        }
    } else {
        console.warn('No API URL or Video ID provided');
        $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i><span>No video specified</span></div>';
    }
    
    // Setup UI interactions
    setupUIInteractions();
});

// Build API URL with proxy
function buildApiUrl(link, action, params) {
    var baseUrl;
    if (link.endsWith('.php')) {
        baseUrl = link;
    } else {
        baseUrl = link.endsWith('/') ? link : link + '/';
    }
    var url = baseUrl + '?ac=' + action;
    
    if (params) {
        for (var key in params) {
            if (params[key]) {
                url += '&' + key + '=' + encodeURIComponent(params[key]);
            }
        }
    }
    
    // Return the raw API URL; proxy + failover handled by fetchWithProxy().
    return url;
}

// Parse API response
function parseApiResponse(data) {
    console.log('Parsing API response...');
    
    if (typeof data === 'object') {
        console.log('Response is already an object');
        return data;
    }
    
    // Try JSON first
    try {
        var jsonData = JSON.parse(data);
        console.log('Response parsed as JSON');
        return jsonData;
    } catch (e) {
        console.log('Not JSON, trying XML...');
    }
    
    // Try XML
    try {
        var parser = new DOMParser();
        var xmlDoc = parser.parseFromString(data, 'text/xml');
        var result = {};
        
        console.log('Response parsed as XML');
        
        // Parse list page
        var listEl = xmlDoc.querySelector('list');
        result.page = parseInt(listEl.getAttribute('page') || '1');
        result.pagecount = parseInt(listEl.getAttribute('pagecount') || '0');
        result.recordcount = parseInt(listEl.getAttribute('recordcount') || '0');
        
        // Parse video list
        result.list = [];
        xmlDoc.querySelectorAll('video').forEach(function(videoEl) {
            var videoData = {
                vod_id: videoEl.querySelector('id') ? videoEl.querySelector('id').textContent : '',
                vod_name: videoEl.querySelector('name') ? videoEl.querySelector('name').textContent : '',
                vod_pic: videoEl.querySelector('pic') ? videoEl.querySelector('pic').textContent : '../images/noimage.jpeg',
                type_id: videoEl.querySelector('tid') ? videoEl.querySelector('tid').textContent : '',
                type_name: videoEl.querySelector('type') ? videoEl.querySelector('type').textContent : '',
                vod_remarks: videoEl.querySelector('note') ? videoEl.querySelector('note').textContent : '',
                vod_content: videoEl.querySelector('des') ? videoEl.querySelector('des').textContent : '',
                vod_play_url: videoEl.querySelector('dl') ? videoEl.querySelector('dl').textContent : '',
                vod_play_from: videoEl.querySelector('from') ? videoEl.querySelector('from').textContent : ''
            };
            
            // Alternative field names
            if (!videoData.vod_play_url) {
                videoData.vod_play_url = videoEl.querySelector('vod_play_url') ? videoEl.querySelector('vod_play_url').textContent : '';
            }
            if (!videoData.vod_play_url) {
                videoData.vod_play_url = videoEl.querySelector('play_url') ? videoEl.querySelector('play_url').textContent : '';
            }
            
            console.log('Parsed video:', videoData.vod_name, 'Play URL:', videoData.vod_play_url ? 'Found' : 'Not found');
            result.list.push(videoData);
        });
        
        return result;
    } catch (e) {
        console.error('Failed to parse response:', e);
        return null;
    }
}

// Rule-source video: detail supplies episodes; content resolves stream lazily.
function loadRuleVideo(ruleId, videoId) {
    if (!videoId || typeof RuleSources === 'undefined' || typeof RuleEngine === 'undefined') {
        $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i><span>Rule source is unavailable</span></div>';
        return;
    }
    var rule = RuleSources.get(ruleId);
    if (!rule || !rule.pages || !rule.pages.detail || !rule.pages.content) {
        $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i><span>Rule source has no detail/content page</span></div>';
        return;
    }

    currentVideoRule = rule;
    currentVideoRuleId = videoId;
    var params = new URLSearchParams(window.location.search);
    currentVideoName = params.get('title') || videoId;

    $('#currentChannel').textContent = currentVideoName;
    $('#videoTitle').textContent = 'Playlist';
    document.title = currentVideoName + ' - Adult Player';
    $('#detailContent').innerHTML = '<h4 style="color: #ff004c; margin-bottom: 10px;">' + escapeHtml(currentVideoName) + '</h4><p>Loaded from a configured rule source.</p>';
    $('#channelList').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>Loading playlist...</span></div>';

    RuleEngine.detail(rule, { idCode: videoId, page: 1 }).then(function(items) {
        if (!items || !items.length) throw new Error('No episodes available from this rule');
        videoRuleEpisodes = items.map(function(item, i) {
            return { cid: String(item.id || (i + 1)), resolved: false };
        });
        var playlist = items.map(function(item, i) {
            var meta = videoRuleEpisodes[i];
            return {
                name: item.title || item.name || ('Episode ' + (i + 1)),
                url: '',
                meta: meta
            };
        });
        $('#channelCount').textContent = playlist.length;
        renderPlaylist(playlist);
        if (playlist[0]) {
            playVideo(playlist[0].url, playlist[0].name, playlist[0].meta);
            $$('.channel-item')[0].classList.add('active');
        }
    }).catch(function(error) {
        console.error('Rule video load failed:', error);
        $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i><span>' + escapeHtml((error && error.message) || 'Failed to load') + '</span></div>';
    });
}

// Load video detail
function loadVideoDetail(apiUrl, videoId) {
    console.log('=== Loading Video Detail ===');
    
    $('#channelList').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>Loading playlist...</span></div>';
    
    var detailUrl = buildApiUrl(apiUrl, 'detail', { ids: videoId });
    console.log('Detail API URL:', detailUrl);
    
    fetchWithProxy(detailUrl)
        .then(function(data) {
            console.log('API Response received, length:', data.length);
            
            var parsedData = parseApiResponse(data);
            
            if (!parsedData) {
                $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i><span>Failed to parse response</span></div>';
                return;
            }
            
            if (!parsedData.list || parsedData.list.length === 0) {
                $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-video-slash"></i><span>No video found</span></div>';
                return;
            }
            
            var video = parsedData.list[0];
            currentVideoName = video.vod_name || video.name || 'Unknown';
            currentVideoCover = video.vod_pic || video.pic || '';
            var videoContent = video.vod_content || video.des || video.content || '暂无简介';
            
            var playUrlRaw = video.vod_play_url || video.vpath || video.play_url || video.url || video.dl || '';
            
            console.log('Video name:', currentVideoName);
            console.log('Play URL raw:', playUrlRaw);
            
            $('#currentChannel').textContent = currentVideoName;
            $('#videoTitle').textContent = 'Playlist';
            document.title = currentVideoName + ' - Adult Player';
            
            $('#detailContent').innerHTML = '<h4 style="color: #ff004c; margin-bottom: 10px;">' + escapeHtml(currentVideoName) + '</h4><p>' + escapeHtml(videoContent) + '</p>';
            
            var items = parsePlayUrls(playUrlRaw, apiUrl);
            console.log('Parsed play items:', items.length);
            
            if (items.length === 0) {
                $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-video-slash"></i><span>No playable sources found</span><small style="margin-top: 10px; font-size: 11px;">Raw data: ' + escapeHtml(playUrlRaw ? playUrlRaw.substring(0, 100) + '...' : 'Empty') + '</small></div>';
                return;
            }
            
            $('#channelCount').textContent = items.length;
            renderPlaylist(items);
            
            if (items[0]) {
                playVideo(items[0].url, items[0].name);
                $$('.channel-item')[0].classList.add('active');
            }
        })
        .catch(function(error) {
            console.error('API Error:', error);
            $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i><span data-pt="play_failed_video">Failed to load</span></div>';
        });
}

// Parse play URLs
function parsePlayUrls(playUrlRaw, apiUrl) {
    var items = [];
    
    if (!playUrlRaw) return items;
    
    // Format 1: name$url#name$url
    if (playUrlRaw.indexOf('$') > -1 && playUrlRaw.indexOf('#') > -1) {
        var parts = playUrlRaw.split('#');
        parts.forEach(function(part, i) {
            if (part.indexOf('$') > -1) {
                var nameUrl = part.split('$');
                var name = nameUrl[0] || 'Episode ' + (i + 1);
                var url = nameUrl[1] || '';
                if (url) items.push({ name: name, url: url });
            }
        });
    }
    // Format 2: url#url#url
    else if (playUrlRaw.indexOf('#') > -1) {
        var parts = playUrlRaw.split('#');
        parts.forEach(function(url, i) {
            url = url.trim();
            if (url && (url.indexOf('http') > -1 || url.indexOf('.m3u8') > -1)) {
                items.push({ name: 'Episode ' + (i + 1), url: url });
            }
        });
    }
    // Format 3: name$url
    else if (playUrlRaw.indexOf('$') > -1) {
        var nameUrl = playUrlRaw.split('$');
        var name = nameUrl[0] || 'Play';
        var url = nameUrl[1] || '';
        if (url) items.push({ name: name, url: url });
    }
    // Format 4: Single URL
    else if (playUrlRaw.indexOf('http') > -1 || playUrlRaw.indexOf('.m3u8') > -1) {
        items.push({ name: 'Play', url: playUrlRaw });
    }
    // Format 5: Regex extraction
    else {
        var urlPattern = /https?:\/\/[^\s#$]+/g;
        var matches = playUrlRaw.match(urlPattern);
        if (matches) {
            matches.forEach(function(url, i) {
                items.push({ name: 'Episode ' + (i + 1), url: url });
            });
        }
    }
    
    return items;
}

// Render playlist
function renderPlaylist(items) {
    playItems = items;
    $('#channelList').innerHTML = '';
    
    items.forEach(function(item, i) {
        var displayName = currentVideoName + ' - ' + item.name;
        var favUrl = item.url || (item.meta ? ('rule:' + currentVideoRuleId + ':' + item.meta.cid) : '');
        var isFav = checkFavorite(favUrl, displayName);
        
        var div = document.createElement('div');
        div.className = 'channel-item';
        div.dataset.url = item.url || '';
        div.dataset.name = item.name;
        div.innerHTML = '<div class="channel-icon"><i class="fas fa-play"></i></div><span class="channel-name">' + escapeHtml(item.name) + '</span><i class="fas fa-heart favorite-btn ' + (isFav ? 'active' : '') + '"></i>';
        
        div.addEventListener('click', function() {
            $$('.channel-item').forEach(function(el) { el.classList.remove('active'); });
            div.classList.add('active');
            playVideo(item.url, item.name, item.meta || null);
        });
        
        var favBtn = div.querySelector('.favorite-btn');
        favBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleFavorite(favUrl, displayName, favBtn);
        });
        
        $('#channelList').appendChild(div);
    });
}

// Play video
function playVideo(url, name, meta) {
    console.log('=== Playing Video ===');
    console.log('URL:', url);
    console.log('Name:', name);

    // Rule sources resolve the real stream URL lazily (detail/content pages).
    if (isRuleVideoSource() && currentVideoRule && meta && !meta.resolved) {
        RuleEngine.content(currentVideoRule, {
            idCode: currentVideoRuleId,
            cidCode: meta.cid,
            page: 1
        }).then(function(items) {
            var stream = (items || []).map(function(item) {
                return item.url || item.href || item.link || '';
            }).find(function(value) { return /(?:\.m3u8|\.mp4)(?:[?#]|$)/i.test(value); });
            if (!stream) throw new Error('No playable stream found');
            var streamType = /\.m3u8(?:[?#]|$)/i.test(stream) ? 'application/x-mpegURL' : 'video/mp4';
            return resolveRuleStream(stream).then(function(playable) {
                meta.stream = playable;
                meta.type = streamType;
                meta.resolved = true;
                // update playItems reference for favorites/current index
                playItems.forEach(function(it) {
                    if (it.meta === meta) { it.url = playable; it.type = streamType; }
                });
                playVideo(playable, name, meta);
            });
        }).catch(function(error) {
            console.error('Failed to resolve rule stream:', error);
            $('#currentChannel').textContent = 'Failed to load episode';
        });
        return;
    }
    
    currentPlayUrl = url;

    if (window.PlayerImmersive) {
        window.PlayerImmersive.hideNextUp();
        window.PlayerImmersive.setArtwork(currentVideoCover || '');
        window.PlayerImmersive.setTitle(currentVideoName || '', '');
    }

    // adult history is kept but hidden while the sensitive-content gate
    // is closed. MediaHistory enforces that gate before writing.
    if (window.MediaHistory) {
        // name is a play-source label ("Play"/"Episode 1"), not the film title.
        // Prefer the video title (or the title carried in the URL) and keep the
        // source label as the subtitle.
        var historyTitle = (currentVideoName && currentVideoName !== 'Unknown') ? currentVideoName : '';
        window.MediaHistory.recordFromHref(window.location.href, historyTitle, name || '');
    }
    
    // Update current play index
    playItems.forEach(function(item, i) {
        if (item.url === url || (meta && item.meta === meta)) currentPlayIndex = i;
    });
    
    $('#currentChannel').textContent = name || currentVideoName;

    var type = (meta && meta.type) || (/\.m3u8(?:[?#]|$)/i.test(String(url || '')) ? 'application/x-mpegURL' : 'video/mp4');
    
    try {
        player.src({ src: url, type: type });
        player.play();
        console.log('Video source set successfully');
    } catch (e) {
        console.error('Error setting video source:', e);
    }
}

// Handle direct play
function handleDirectPlay(initlink) {
    var parts = initlink.split('&');
    var playUrl = parts[0];
    var videoName = parts[1] || pt('play_custom_url');
    
    currentVideoName = videoName;
    var displayName = videoName;
    var isFav = checkFavorite(playUrl, displayName);
    
    $('#currentChannel').textContent = videoName;
    $('#videoTitle').textContent = 'Playlist';
    $('#channelCount').textContent = '1';
    
    var div = document.createElement('div');
    div.className = 'channel-item active';
    div.dataset.url = playUrl;
    div.dataset.name = videoName;
    div.innerHTML = '<div class="channel-icon"><i class="fas fa-play"></i></div><span class="channel-name">' + escapeHtml(videoName) + '</span><i class="fas fa-heart favorite-btn ' + (isFav ? 'active' : '') + '"></i>';
    
    div.addEventListener('click', function() {
        $$('.channel-item').forEach(function(el) { el.classList.remove('active'); });
        div.classList.add('active');
        playVideo(playUrl, videoName);
    });
    
    var favBtn = div.querySelector('.favorite-btn');
    favBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleFavorite(playUrl, displayName, favBtn);
    });
    
    $('#channelList').appendChild(div);
    playVideo(playUrl, videoName);
}

// Toggle favorite
function toggleFavorite(url, name, btn) {
    var favKey = FAV_PREFIX + url;
    var isFavorited = localStorage.getItem(favKey) === name;
    
    if (isFavorited) {
        localStorage.removeItem(favKey);
        btn.classList.remove('active');
    } else {
        localStorage.setItem(favKey, name);
        btn.classList.add('active');
    }
    
    loadFavorites();
}

// Load favorites
function loadFavorites() {
    favorites = [];
    
    Object.keys(localStorage).forEach(function(key) {
        if (key.startsWith(FAV_PREFIX)) {
            favorites.push({
                url: key.replace(FAV_PREFIX, ''),
                name: localStorage.getItem(key)
            });
        }
    });
    
    $('#favCount').textContent = favorites.length;
    
    if (favorites.length === 0) {
        $('#favoriteContent').innerHTML = '<div class="no-channels" style="padding: 20px;"><i class="fas fa-heart-broken" style="font-size: 24px;"></i><span style="font-size: 12px;" data-pt="play_no_favorites">No favorites yet</span></div>';
        return;
    }
    
    $('#favoriteContent').innerHTML = '';
    favorites.forEach(function(fav) {
        var div = document.createElement('div');
        div.className = 'favorite-item';
        div.dataset.url = fav.url;
        div.innerHTML = '<i class="fas fa-play-circle"></i><span>' + escapeHtml(fav.name) + '</span><i class="fas fa-times remove-fav" title="Remove"></i>';
        
        div.addEventListener('click', function(e) {
            if (!e.target.classList.contains('remove-fav')) {
                $('#favoritePanel').classList.remove('show');
                playVideo(fav.url, fav.name);
                $$('.channel-item').forEach(function(el) { el.classList.remove('active'); });
                $('#currentChannel').textContent = fav.name;
            }
        });
        
        var removeBtn = div.querySelector('.remove-fav');
        removeBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            localStorage.removeItem(FAV_PREFIX + fav.url);
            loadFavorites();
        });
        
        $('#favoriteContent').appendChild(div);
    });
}

function checkFavorite(url, name) {
    return localStorage.getItem(FAV_PREFIX + url) === name;
}

// Add custom back/forward 10s buttons to the video.js control bar
// (video.js core has no skip buttons; this avoids an extra plugin dependency)
function addSeekButtons(player) {
    var controlBar = player.controlBar && player.controlBar.el();
    if (!controlBar || controlBar.querySelector('.vjs-seek-btn')) return;
    
    function createSeekButton(secs, iconClass, title) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vjs-control vjs-button vjs-seek-btn ' + (secs > 0 ? 'vjs-seek-forward' : 'vjs-seek-back');
        btn.title = title;
        btn.setAttribute('aria-label', title);
        btn.innerHTML = '<i class="fas ' + iconClass + '" aria-hidden="true"></i><span class="vjs-seek-seconds">' + Math.abs(secs) + '</span>';
        btn.addEventListener('click', function() {
            var seekable = player.seekable();
            var maxTime = (seekable && seekable.length) ? seekable.end(seekable.length - 1) : (player.duration() || 0);
            var target = player.currentTime() + secs;
            if (target < 0) target = 0;
            if (maxTime > 0 && target > maxTime) target = maxTime;
            player.currentTime(target);
        });
        return btn;
    }
    
    var backBtn = createSeekButton(-10, 'fa-rotate-left', 'Back 10 seconds');
    var fwdBtn = createSeekButton(10, 'fa-rotate-right', 'Forward 10 seconds');
    
    // Place them around the progress bar: back | progress | forward
    var progressControl = controlBar.querySelector('.vjs-progress-control');
    if (progressControl) {
        controlBar.insertBefore(backBtn, progressControl);
        if (progressControl.nextSibling) {
            controlBar.insertBefore(fwdBtn, progressControl.nextSibling);
        } else {
            controlBar.appendChild(fwdBtn);
        }
    } else {
        controlBar.insertBefore(backBtn, controlBar.firstChild);
        controlBar.appendChild(fwdBtn);
    }
}

// Setup UI interactions
function setupUIInteractions() {
    // Toggle Sidebar
    $('#toggleSidebar').addEventListener('click', function() {
        var sidebar = $('#sidebar');
        var toolbar = $('#top-toolbar');
        
        if (window.innerWidth <= 768) {
            sidebar.classList.toggle('show-mobile');
        } else {
            sidebar.classList.toggle('collapsed');
        }
        
        var isExpanded = (window.innerWidth <= 768) ? sidebar.classList.contains('show-mobile') : !sidebar.classList.contains('collapsed');
        
        if (isExpanded) {
            toolbar.classList.remove('hidden');
        } else {
            toolbar.classList.add('hidden');
        }
    });
    
    // Link Input
    $('#linkBtn').addEventListener('click', function() {
        $('#linkInputWrapper').classList.toggle('show');
        $('#linkInput').focus();
    });
    
    $('#playLinkBtn').addEventListener('click', function() {
        var url = $('#linkInput').value.trim();
        if (url) {
            playVideo(url, pt('play_custom_url'));
            $('#currentChannel').textContent = pt('play_custom_url');
            $('#linkInputWrapper').classList.remove('show');
            $('#linkInput').value = '';
        }
    });
    
    $('#linkInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            $('#playLinkBtn').click();
        }
    });
    
    // Panels
    $('#favoriteBtn').addEventListener('click', function() {
        $('#favoritePanel').classList.toggle('show');
        $('#detailPanel').classList.remove('show');
    });
    
    $('#detailBtn').addEventListener('click', function() {
        $('#detailPanel').classList.toggle('show');
        $('#favoritePanel').classList.remove('show');
    });
    
    // Shuffle
    $('#shuffleBtn').addEventListener('click', function() {
        var channels = $$('.channel-item');
        if (channels.length > 0) {
            var randomIndex = Math.floor(Math.random() * channels.length);
            channels[randomIndex].click();
        }
    });
    
    // GitHub
    $('#githubBtn').addEventListener('click', function() {
        window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
    });
    
    // Back
    $('#backBtn').addEventListener('click', function() {
        window.location.href = '../routes/adult.html';
    });
    
    // Search
    $('#channelSearch').addEventListener('input', function() {
        var query = this.value.toLowerCase();
        $$('.channel-item').forEach(function(item) {
            var name = item.querySelector('.channel-name').textContent.toLowerCase();
            item.style.display = name.indexOf(query) > -1 ? '' : 'none';
        });
    });
    
    // Close panels on outside click
    document.addEventListener('click', function(e) {
        var favPanel = $('#favoritePanel');
        var favBtn = $('#favoriteBtn');
        if (!favPanel.contains(e.target) && !favBtn.contains(e.target)) {
            favPanel.classList.remove('show');
        }
        
        var detailPanel = $('#detailPanel');
        var detailBtn = $('#detailBtn');
        if (!detailPanel.contains(e.target) && !detailBtn.contains(e.target)) {
            detailPanel.classList.remove('show');
        }
        
        var linkWrapper = $('#linkInputWrapper');
        var linkBtn = $('#linkBtn');
        if (!linkWrapper.contains(e.target) && !linkBtn.contains(e.target)) {
            linkWrapper.classList.remove('show');
        }
    });
    
    // Playback keys (Space/Arrows/M/F/K/I) are handled by the shared
    // player-immersive controller so TV/Radio/VOD pages behave consistently.
    
    // Show toolbar on mouse move near top
    document.addEventListener('mousemove', function(e) {
        if (e.clientY < 100) {
            $('#top-toolbar').classList.remove('hidden');
        }
    });
}
