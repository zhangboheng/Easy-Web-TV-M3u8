// Comprehensive (Movie/TV) Play Page JS
// Native JavaScript (No jQuery)

// Small UI dictionary for the YouTube RSS playback view. This play page has
// no language selector of its own, so it reads the same stored UI language
// the rest of the app uses (same 8-language pattern as the route pages).
// Playlist/error copy below uses the shared 95-language game dictionary via
// ytT(), so only the original single-video labels stay in CP_I18N.
var CP_I18N = {
    zh: { ytTitle: 'YouTube 频道视频', ytDesc: '通过 YouTube 官方嵌入播放器播放。', ytFrom: '订阅频道' },
    en: { ytTitle: 'YouTube channel video', ytDesc: 'Played via YouTube official embedded player.', ytFrom: 'Channel' },
    ja: { ytTitle: 'YouTube チャンネル動画', ytDesc: 'YouTube 公式埋め込みプレーヤーで再生しています。', ytFrom: 'チャンネル' },
    ko: { ytTitle: 'YouTube 채널 동영상', ytDesc: 'YouTube 공식 임베드 플레이어로 재생합니다.', ytFrom: '채널' },
    fr: { ytTitle: 'Vidéo de chaîne YouTube', ytDesc: 'Lecteur officiel YouTube intégré.', ytFrom: 'Chaîne' },
    de: { ytTitle: 'YouTube-Kanalvideo', ytDesc: 'Wiedergabe über den offiziellen YouTube-Einbettungsplayer.', ytFrom: 'Kanal' },
    es: { ytTitle: 'Vídeo de canal de YouTube', ytDesc: 'Reproducido con el reproductor oficial integrado de YouTube.', ytFrom: 'Canal' },
    ru: { ytTitle: 'Видео канала YouTube', ytDesc: 'Воспроизведение через официальный встроенный плеер YouTube.', ytFrom: 'Канал' }
};
var cpLang = (localStorage.getItem('ewtv-lang') || localStorage.getItem('preferredLanguage') || 'en').split('-')[0];
if (!CP_I18N[cpLang]) cpLang = 'en';
function cpT(key) { return (CP_I18N[cpLang] && CP_I18N[cpLang][key]) || CP_I18N.en[key] || key; }
function ytT(key) {
    if (typeof gameT === 'function') return gameT(key);
    if (typeof ewtvT === 'function') return ewtvT(key);
    return CP_I18N.en[key] || key;
}

var YT_RSS_PREFIX = 'yt-rss:';
var YT_ALL_SOURCE = 'youtube:all';
// True whenever the official iframe is the active player. The episode rows stay
// clickable in this mode so a YouTube playlist can switch videos in place.
var youtubeMode = false;

// CORS proxy + failover now live in ../js/apiproxy.js (fetchJSONWithProxy)

// Store episodes data
var episodes = [];
var links = [];
var videoName = '';
var videoCover = '';
var videoDes = '';
var player = null;
var currentEpisodeIndex = -1;  // Track current playing episode
// Rule-source video state: episode pages are resolved lazily to stream URLs.
var currentVideoRule = null;
var currentVideoRuleId = '';
var videoRuleEpisodes = [];
// Incremented on every episode switch so late resolutions of an earlier click
// cannot overwrite the episode the user selected most recently.
var videoResolveSeq = 0;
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

// Fetch an HLS playlist through the shared proxy pool and rewrite every media
// URI so video.js never requests a cross-origin segment directly.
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
                return line.replace(/(URI=")([^"]+)(")/g, function(match, left, uri, right) {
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

// Object URLs are process-wide resources: release the previous playlist before
// swapping in a new one, and on navigation, so long sessions do not leak one
// blob per episode change.
function releaseRuleBlobs() {
    ruleHlsBlobs.forEach(function(url) {
        try { URL.revokeObjectURL(url); } catch (e) { /* already released */ }
    });
    ruleHlsBlobs = [];
}

function resolveRuleStream(streamUrl) {
    // Non-HLS streams (mp4/webm/...) are playable directly. The HLS rewriter
    // fetches the URL as text and would corrupt binary media files.
    if (!/\.m3u8(?:[?#]|$)/i.test(String(streamUrl || ''))) {
        return Promise.resolve(streamUrl);
    }
    // Prefer direct HLS when the CDN allows browser CORS. This avoids proxy
    // failures and binary-segment corruption for signed cross-origin streams.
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

function ruleStreamType(streamUrl) {
    var value = String(streamUrl || '').toLowerCase();
    if (/\.m3u8(?:[?#]|$)/.test(value)) return 'application/x-mpegURL';
    if (/\.mp3(?:[?#]|$)/.test(value)) return 'audio/mpeg';
    if (/\.webm(?:[?#]|$)/.test(value)) return 'video/webm';
    if (/\.(?:ogv|ogg)(?:[?#]|$)/.test(value)) return 'video/ogg';
    if (/\.mov(?:[?#]|$)/.test(value)) return 'video/quicktime';
    return 'video/mp4';
}

function isRuleVideoSource() {
    try { return new URLSearchParams(window.location.search).get('src') === 'rule'; }
    catch (e) { return false; }
}

if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', releaseRuleBlobs);
}

// Favorite prefix for localStorage - ensures only this app's favorites are shown
var FAV_PREFIX = 'fav_comprehensive_';
var localVideoSession = null;
var localVideoFiles = {};

function hasLocalMediaCore() {
    return !!(window.LocalMediaCore && typeof window.LocalMediaCore.getHandle === 'function');
}

// Source selection is URL-based on purpose: a leftover sessionStorage entry
// must never hijack an online playback page.
function isLocalPlayback() {
    return !!window.LocalMediaCore && window.LocalMediaCore.isLocalSource(window.location.search);
}

var localProgress = (window.LocalMediaCore && window.LocalMediaCore.createProgressThrottler)
    ? window.LocalMediaCore.createProgressThrottler({
        minIntervalMs: 5000,
        save: function (id, value) { window.LocalMediaCore.saveProgress(id, value); }
    })
    : null;

function getLocalVideoSession() {
    if (localVideoSession) return localVideoSession;
    try {
        localVideoSession = JSON.parse(window.sessionStorage.getItem('localMediaVideo') || 'null');
    } catch (error) {
        localVideoSession = null;
    }
    if (!localVideoSession || !Array.isArray(localVideoSession.entries)) localVideoSession = null;
    return localVideoSession;
}

// Resolve every selected video with a single folder scan (shared core helper).
function resolveLocalVideos(metas) {
    if (!hasLocalMediaCore()) {
        return Promise.resolve({ entries: [], error: 'Local media library is not loaded' });
    }
    return window.LocalMediaCore.resolveEntries(metas, { category: 'video', handleKey: 'video' });
}

function loadLocalVideo() {
    var session = getLocalVideoSession();
    if (!session) {
        showError('No local video session found');
        return;
    }
    episodes = session.entries.map(function (entry) { return entry.path || entry.name; });
    links = session.entries.map(function (entry) { return entry.id; });
    videoName = session.rootName || 'Local Videos';
    videoDes = session.truncated
        // The scan stopped at its limit, so the playlist is incomplete.
        ? 'Only part of the folder was read (too many files or too deeply nested). '
            + 'Move the missing files into a smaller folder and choose again.'
        : (session.resumable
            ? 'Local files stay in this browser.'
            : 'Files were picked directly, so reloading this page requires choosing them again.');
    renderEpisodeList();
    var detail = document.getElementById('detailContent');
    if (detail) detail.textContent = videoDes;
    // Resolve the whole playlist with one scan before the first play.
    primeLocalVideos().then(function () {
        if (links.length) playEpisode(0);
    });
}

async function resolveLocalVideo(id) {
    if (localVideoFiles[id]) return localVideoFiles[id];
    var session = getLocalVideoSession();
    var meta = session && session.entries.find(function (entry) { return entry.id === id; });
    if (!meta) throw new Error('Local video not found');
    var resolved = await resolveLocalVideos([meta]);
    if (resolved.error) throw new Error(resolved.error);
    localVideoFiles[id] = resolved.entries[0];
    return resolved.entries[0];
}

// Pre-resolve the whole playlist once so switching episodes does not rescan.
async function primeLocalVideos() {
    var session = getLocalVideoSession();
    if (!session || !session.entries.length) return;
    var resolved = await resolveLocalVideos(session.entries);
    if (resolved.error) return;
    resolved.entries.forEach(function (entry) { localVideoFiles[entry.id] = entry; });
}



// DOM Ready
document.addEventListener('DOMContentLoaded', function() {
    // Initialize player
    player = videojs(document.querySelector('#video1'));
    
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
    
    // Error handling - prevent loading spinner and error icon showing simultaneously
    player.on('error', function() {
        player.removeClass('vjs-waiting');
        player.removeClass('vjs-loading');
    });
    
    // Auto-play next episode when current episode ends
    player.on('timeupdate', function () {
        if (!localProgress || !isLocalPlayback()) return;
        if (currentEpisodeIndex < 0) return;
        var id = links[currentEpisodeIndex];
        if (!id) return;
        localProgress.push(id, { time: player.currentTime(), updatedAt: Date.now() });
    });
    player.on('ended', function() {
        console.log('Video ended, checking for next episode...');
        if (localProgress) localProgress.flush();
        if (currentEpisodeIndex >= 0 && currentEpisodeIndex < links.length - 1) {
            var nextIndex = currentEpisodeIndex + 1;
            if (window.PlayerImmersive) {
                window.PlayerImmersive.showNextUp({
                    title: episodes[nextIndex] || '',
                    subtitle: videoName || '',
                    art: videoCover || '',
                    onAction: function () { playEpisode(nextIndex); }
                });
            } else {
                playEpisode(nextIndex);
            }
        } else {
            console.log('No more episodes to play');
        }
    });
    
    // Get Current href parameters
    var urlParams = new URLSearchParams(window.location.search);
    var initlink = urlParams.get('web') || '';
    var id = urlParams.get('tab') || '';
    var srcParam = urlParams.get('src') || '';
    var ytListMode = urlParams.get('ytlist') || '';
    youtubeMode = false;
    
    // Load video data
    if (srcParam === 'local') {
        loadLocalVideo();
    } else if (initlink === 'https://archive.org') {
        loadArchiveVideo(id);
    } else if (initlink.indexOf(YT_RSS_PREFIX) === 0 || initlink === YT_ALL_SOURCE) {
        // Video cards carry tab=<videoId> and play that video only. The
        // Theater one-click buttons add ytlist=all or ytlist=channel to load a
        // playlist into the sidebar instead.
        var playlistMode = ytListMode || (initlink === YT_ALL_SOURCE ? 'all' : '');
        if (playlistMode === 'all' || playlistMode === 'channel') {
            loadYouTubeVideos(playlistMode, initlink, id, urlParams.get('channel'));
        } else {
            loadYouTubeRssVideo(id, urlParams.get('title'), urlParams.get('channel'));
        }
    } else if (srcParam === 'rule') {
        loadRuleVideo(urlParams.get('id') || '', initlink || id);
    } else {
        loadVideoData(initlink, id);
    }
    
    // Initialize UI interactions
    initUIInteractions();
    
    // Load favorites
    loadFavorites();
});

// All YouTube channels configured in Source Control: built-in feeds plus
// enabled custom feeds. Used by the Theater "All" one-click playlist.
function getYouTubeChannels() {
    // One shared resolver for Theater and the play page so built-in enablement
    // and custom-channel de-duplication cannot drift between the two views.
    return window.YouTubeRss.configuredChannels();
}

// Load a YouTube playlist: 'all' uses every configured channel, 'channel'
// uses only the feed carried in web=. Every row switches the official iframe.
function loadYouTubeVideos(mode, feedLink, selectedId, channelName) {
    var wrapper = document.querySelector('.video-wrapper');
    var frame = document.getElementById('youtubeFrame');
    if (!wrapper || !frame) {
        showError(ytT('game_emulatorjs_load_failed'));
        return;
    }
    var isAll = mode === 'all';
    var isChannel = mode === 'channel';
    if (!isAll && !isChannel) {
        showError(ytT('game_emulatorjs_load_failed'));
        return;
    }
    youtubeMode = true;
    wrapper.classList.add('youtube-mode');
    if (player) { player.pause(); }

    var channels = isAll
        ? getYouTubeChannels()
        : [{ url: window.YouTubeRss.rssUrl(feedLink), name: (channelName || '').trim() }];
    if (!channels.length) {
        showError(ytT('game_shared_search_no_results'));
        return;
    }

    videoName = isAll ? 'YouTube · ' + channels.length : (channels[0].name || cpT('ytTitle'));
    document.getElementById('videoTitle').textContent = videoName;
    document.getElementById('detailContent').innerHTML = '<p>' + escapeHtml(videoName) + '</p>';
    document.getElementById('episodeCount').textContent = '…';
    document.getElementById('episodeList').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>' + escapeHtml(ytT('game_webgame_loading')) + '</span></div>';

    var sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.remove('collapsed');
        if (window.innerWidth <= 768) sidebar.classList.add('show-mobile');
    }
    var toolbar = document.getElementById('top-toolbar');
    if (toolbar) toolbar.classList.remove('hidden');

    var requests = channels.map(function (ch) {
        return window.YouTubeRss.fetch(YT_RSS_PREFIX + ch.url).then(function (data) {
            var name = ch.name || data.name || 'YouTube';
            return data.videos.map(function (v) {
                return { id: v.id, title: v.title, published: v.published, channel: name };
            });
        }).catch(function () { return []; });
    });

    Promise.all(requests).then(function (lists) {
        var videos = [];
        lists.forEach(function (list) { videos = videos.concat(list); });
        videos.sort(function (a, b) { return (b.published || '').localeCompare(a.published || ''); });
        if (!videos.length) {
            showError(ytT('game_shared_search_no_results'));
            return;
        }
        episodes = videos.map(function (v) { return isAll ? (v.channel + ' · ' + v.title) : v.title; });
        links = videos.map(function (v) { return v.id; });
        document.getElementById('episodeCount').textContent = videos.length;
        renderEpisodeList();
        var startIndex = links.indexOf(selectedId);
        playEpisode(startIndex > -1 ? startIndex : 0);
    }).catch(function () {
        showError(ytT('game_emulatorjs_load_failed'));
    });
}

// Load video data from API
// Play a video from a user-added YouTube channel RSS feed. The video id comes
// straight from the URL (already validated by the official feed), so there is
// no local catalogue lookup; playback is the same official nocookie iframe.
function loadYouTubeRssVideo(videoId, videoTitle, channelName) {
    youtubeMode = true;
    if (!/^[\w-]+$/.test(videoId || '')) {
        showError('No valid video id provided');
        return;
    }
    var title = (videoTitle || '').trim() || cpT('ytTitle');
    var desc = (channelName || '').trim()
        ? cpT('ytFrom') + ' ' + channelName + '. ' + cpT('ytDesc')
        : cpT('ytDesc');
    var wrapper = document.querySelector('.video-wrapper');
    var frame = document.getElementById('youtubeFrame');
    if (!wrapper || !frame) {
        showError(ytT('game_emulatorjs_load_failed'));
        return;
    }
    wrapper.classList.add('youtube-mode');
    if (player) { player.pause(); }
    document.getElementById('videoTitle').textContent = title;
    document.getElementById('detailContent').innerHTML = '<p>' + escapeHtml(desc) + '</p>';
    document.getElementById('episodeCount').textContent = '1';
    frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?rel=0';
    document.getElementById('currentEpisode').textContent = title;
    var sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.add('collapsed');
    var toolbar = document.getElementById('top-toolbar');
    if (toolbar) toolbar.classList.add('hidden');
    episodes = [title];
    links = [videoId];
    renderEpisodeList();
    var ep = document.querySelector('.episode-item[data-index="0"]');
    if (ep) ep.classList.add('active');
}

// ============================== archive.org classic movies ==============================
// Load a public-domain movie from archive.org: fetch its metadata, pick the
// first playable mp4/ogv file, and feed it through the normal episode player.
function loadArchiveVideo(videoId) {
    if (!videoId) {
        showError('No video id provided');
        return;
    }
    fetchJSONWithProxy('https://archive.org/metadata/' + encodeURIComponent(videoId))
        .then(function (data) {
            var episodeList = document.getElementById('episodeList');
            episodeList.innerHTML = '';

            var md = data || {};
            var meta = md.metadata || {};
            videoName = meta.title || videoId;
            videoDes = meta.description || 'Public-domain movie from archive.org.';
            try {
                // descriptions may contain raw HTML from archive.org
                var tmp = document.createElement('div');
                tmp.innerHTML = videoDes;
                videoDes = tmp.textContent || videoDes;
            } catch (e) { /* keep raw text */ }

            document.getElementById('videoTitle').textContent = videoName;
            document.getElementById('detailContent').innerHTML = '<p>' + escapeHtml(videoDes) + '</p>';

            // Pick playable files: prefer mp4, then ogv/mkv, keep the order
            var files = (md.files || []).filter(function (f) {
                var n = (f.name || '').toLowerCase();
                return n.endsWith('.mp4') || n.endsWith('.ogv') || n.endsWith('.mkv');
            });
            files.sort(function (a, b) {
                var score = function (f) { return (f.name || '').toLowerCase().endsWith('.mp4') ? 0 : 1; };
                return score(a) - score(b);
            });

            episodes = [];
            links = [];
            for (var i = 0; i < files.length; i++) {
                var f = files[i];
                episodes.push(f.name.replace(/\.(mp4|ogv|mkv)$/i, ''));
                links.push('https://archive.org/download/' + encodeURIComponent(videoId) + '/' + encodeURIComponent(f.name));
            }

            document.getElementById('episodeCount').textContent = episodes.length;

            if (episodes.length === 0) {
                episodeList.innerHTML =
                    '<div class="no-episodes">' +
                        '<i class="fas fa-video-slash"></i>' +
                        '<span data-pt="tc_no_video_files">No playable video files</span>' +
                    '</div>';
                return;
            }

            renderEpisodeList();
            if (links.length > 0) {
                playEpisode(0);
            }
        })
        .catch(function () {
            showError('<span data-pt="play_failed_video_data">Failed to load video data. Please check your internet connection</span>');
        });
}

// Rule-source video: the detail page supplies episodes; each episode page is
// fetched only when selected to resolve its m3u8/mp4 URL.
function loadRuleVideo(ruleId, videoId) {
    if (!videoId || typeof RuleSources === 'undefined' || typeof RuleEngine === 'undefined') {
        showError('Rule source is unavailable');
        return;
    }
    var rule = RuleSources.get(ruleId);
    if (!rule || !rule.pages || !rule.pages.detail || !rule.pages.content) {
        showError('Rule source has no detail/content page');
        return;
    }
    currentVideoRule = rule;
    currentVideoRuleId = videoId;
    videoResolveSeq++;
    var params = new URLSearchParams(window.location.search);
    videoName = params.get('title') || videoId;
    videoDes = 'Loaded from a configured rule source.';
    document.getElementById('videoTitle').textContent = videoName;
    document.getElementById('detailContent').innerHTML = '<p>' + escapeHtml(videoDes) + '</p>';
    document.title = videoName + ' - Video Player';
    showError('');
    RuleEngine.detail(rule, { idCode: videoId, page: 1 }).then(function(items) {
        if (!items.length) throw new Error('No episodes available from this rule');
        episodes = items.map(function(item, i) {
            return item.title || item.name || ('Episode ' + (i + 1));
        });
        videoRuleEpisodes = items.map(function(item, i) {
            return { cid: String(item.id || (i + 1)), resolved: false };
        });
        links = episodes.map(function() { return ''; });
        document.getElementById('episodeCount').textContent = episodes.length;
        renderEpisodeList();
        playEpisode(0);
    }).catch(function(error) {
        showError('Failed to load episodes: ' + (error && error.message ? error.message : 'rule error'));
    });
}

function loadVideoData(linkUrl, videoId) {
    var apiUrl = buildVodUrl(linkUrl, { ac: 'videolist', ids: videoId });
    
    fetchJSONWithProxy(apiUrl)
        .then(function(data) {
            var episodeList = document.getElementById('episodeList');
            episodeList.innerHTML = '';
            
            // Parse JSON response
            var videos = data.list || [];
            if (videos.length === 0) {
                showError("No video data found!");
                return;
            }
            
            var video = videos[0];
            videoName = video.vod_name || 'Unknown';
            videoCover = video.vod_pic || '';
            videoDes = video.vod_content || 'No description available';
            var vodPlayUrl = video.vod_play_url || '';
            
            // Update UI with video info
            document.getElementById('videoTitle').textContent = videoName;
            document.getElementById('detailContent').innerHTML = '<p>' + escapeHtml(videoDes) + '</p>';
            
            // Parse play links
            var sources = vodPlayUrl.split('$$$').filter(function(x) { return x.trim(); });
            var playItems = [];
            
            for (var j = 0; j < sources.length; j++) {
                var items = sources[j].split('#').filter(function(x) { return x.trim(); });
                playItems = playItems.concat(items);
            }
            
            episodes = [];
            links = [];
            
            for (var i = 0; i < playItems.length; i++) {
                var parts = playItems[i].split('$');
                if (parts.length >= 2) {
                    // Only keep m3u8 format links
                    if (parts[1].trim().toLowerCase().endsWith('.m3u8')) {
                        episodes.push(parts[0]);
                        links.push(parts[1]);
                    }
                } else if (parts.length === 1 && parts[0].includes('http')) {
                    // Only keep m3u8 format links
                    if (parts[0].trim().toLowerCase().endsWith('.m3u8')) {
                        episodes.push('第' + (i+1) + '集');
                        links.push(parts[0]);
                    }
                }
            }
            
            // Update episode count
            document.getElementById('episodeCount').textContent = episodes.length;
            
            if (episodes.length === 0) {
                episodeList.innerHTML = 
                    '<div class="no-episodes">' +
                        '<i class="fas fa-video-slash"></i>' +
                        '<span data-pt="play_no_episodes_available">No episodes available</span>' +
                    '</div>';
                return;
            }
            
            // Render episode list
            renderEpisodeList();
            
            // Play first episode
            if (links.length > 0) {
                playEpisode(0);
            }
        })
        .catch(function() {
            showError(pt("play_failed_video_data"));
        });
}

// Render episode list
function renderEpisodeList() {
    var episodeList = document.getElementById('episodeList');
    episodeList.innerHTML = '';
    
    var isYoutubeMode = youtubeMode || (function () {
        var wrapper = document.querySelector('.video-wrapper');
        return !!(wrapper && wrapper.classList.contains('youtube-mode'));
    })();
    for (var i = 0; i < episodes.length; i++) {
        var displayName = isYoutubeMode ? episodes[i] : videoName + ' - ' + episodes[i];
        var favKey = FAV_PREFIX + (links[i] || '');
        var isFavorited = window.localStorage.getItem(favKey) === displayName;
        
        var div = document.createElement('div');
        div.className = 'episode-item';
        div.setAttribute('data-index', i);
        // YouTube items have no direct stream URL to favourite; hiding the
        // heart avoids storing a meaningless empty-key favourite entry.
        var favHtml = isYoutubeMode ? '' :
            '<i class="fas fa-heart favorite-btn ' + (isFavorited ? 'active' : '') + '" data-link="' + escapeHtml(links[i] || '') + '" data-name="' + escapeHtml(displayName) + '"></i>';
        div.innerHTML = 
            '<div class="episode-icon">' +
                '<i class="fas fa-play"></i>' +
            '</div>' +
            '<span class="episode-name">' + escapeHtml(episodes[i]) + '</span>' +
            favHtml;
        
        episodeList.appendChild(div);
    }
    
    // Click handler for episodes
    var items = episodeList.querySelectorAll('.episode-item');
    items.forEach(function(item) {
        item.addEventListener('click', function(e) {
            if (!e.target.classList.contains('favorite-btn')) {
                // YouTube rows now switch the official iframe in place; the
                // player keeps its own controls but the sidebar stays usable.
                var index = parseInt(this.getAttribute('data-index'), 10);
                playEpisode(index);
            }
        });
    });
    
    // Favorite button click handler
    var favBtns = episodeList.querySelectorAll('.favorite-btn');
    favBtns.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var link = this.getAttribute('data-link');
            var name = this.getAttribute('data-name');
            toggleFavorite(link, name, this);
        });
    });
}

function exitYoutubeMode() {
    youtubeMode = false;
    var wrapper = document.querySelector('.video-wrapper');
    if (wrapper) wrapper.classList.remove('youtube-mode');
    var frame = document.getElementById('youtubeFrame');
    if (frame) frame.src = 'about:blank';
    if (player && typeof player.pause === 'function') player.pause();
}

// Resolve one rule episode into a playable link, then re-enter playEpisode().
// Shared by the normal playback path and the YouTube embed branch, because once
// youtubeMode is on every later click goes through the embed branch first.
function resolveRuleEpisode(index) {
    var meta = videoRuleEpisodes[index];
    if (!meta || meta.resolved) return;
    // A loading episode whose generation was invalidated by a later selection
    // can be restarted on re-click; an in-flight request for the current click
    // is not duplicated.
    if (meta.loading && !meta.loadingAbandoned) return;
    meta.loading = true;
    meta.loadingAbandoned = false;
    var seq = videoResolveSeq;
    var stale = function() { return seq !== videoResolveSeq; };
    RuleEngine.content(currentVideoRule, {
        idCode: currentVideoRuleId,
        cidCode: meta.cid,
        page: 1
    }).then(function(items) {
        if (stale()) return;
        meta.loading = false;
        var list = items || [];
        // A content page may return every stream of the title (TMDB videos).
        // Prefer the entry that belongs to this episode id so clicking a row
        // plays that row, not always the first one.
        var own = list.filter(function(item) {
            return String(item.id || item.cid || '') === String(meta.cid);
        });
        var values = (own.length ? own : list).map(function(item) {
            return item.url || item.href || item.link || '';
        });
        // Trailer rules hand back `youtube:<videoId>`: the official YouTube
        // iframe is the only legal player for those videos, so switch the page
        // into the existing YouTube embed mode.
        var youtube = values.find(function(value) {
            return /^youtube:[A-Za-z0-9_-]{6,}$/.test(value);
        });
        if (youtube) {
            links[index] = youtube.slice('youtube:'.length);
            meta.loading = false;
            meta.resolved = true;
            meta.type = 'youtube';
            var wrapper = document.querySelector('.video-wrapper');
            if (wrapper) wrapper.classList.add('youtube-mode');
            if (player) player.pause();
            youtubeMode = true;
            playEpisode(index);
            return;
        }
        var stream = values.find(function(value) {
            return /\.(?:m3u8|mp4|mp3|webm|ogv|ogg|mov)(?:[?#]|$)/i.test(value);
        });
        if (!stream) throw new Error('No playable stream found');
        // Switching from a YouTube trailer row to a normal stream row must
        // leave the iframe embed and hand the URL back to the video player.
        exitYoutubeMode();
        // The rewritten playlist is a blob URL, so suffix sniffing can no
        // longer tell HLS from a plain file. Remember the stream type here and
        // reuse it on the recursive playEpisode().
        var streamType = ruleStreamType(stream);
        return resolveRuleStream(stream).then(function(playable) {
            if (stale()) return;
            links[index] = playable;
            meta.type = streamType;
            meta.resolved = true;
            playEpisode(index);
        });
    }).catch(function(error) {
        if (stale()) return;
        if (meta) meta.loading = false;
        showError('Failed to load episode: ' + (error && error.message ? error.message : 'rule error'));
    });
}

// Play episode by index
function playEpisode(index) {
    if (index < 0 || index >= links.length) return;
    videoResolveSeq++;
    // Any other episode still resolving belongs to an older user selection.
    // Mark it abandoned so returning to it starts a fresh resolution instead of
    // waiting on a result that this generation will discard.
    videoRuleEpisodes.forEach(function(item, i) {
        if (i !== index && item && item.loading) item.loadingAbandoned = true;
    });
    currentEpisodeIndex = index;  // Update current index
    var url = links[index];
    var name = episodes[index];
    // A previously resolved YouTube trailer row must re-enter embed mode even
    // after switching to a normal stream row (which turned youtubeMode off).
    var ruleRow = (isRuleVideoSource() && currentVideoRule) ? videoRuleEpisodes[index] : null;
    if (ruleRow && ruleRow.type === 'youtube' && links[index] && !youtubeMode) {
        var ytWrapper = document.querySelector('.video-wrapper');
        if (ytWrapper) ytWrapper.classList.add('youtube-mode');
        if (player && typeof player.pause === 'function') player.pause();
        youtubeMode = true;
    }

    if (youtubeMode) {
        // An already-resolved stream row must leave the YouTube embed rather
        // than being handed to the iframe as a bogus video id.
        var rowMeta = isRuleVideoSource() ? videoRuleEpisodes[index] : null;
        if ((rowMeta && rowMeta.type && rowMeta.type !== 'youtube') ||
            (links[index] && !/^[A-Za-z0-9_-]{6,}$/.test(links[index]))) {
            exitYoutubeMode();
        } else {
            var frame = document.getElementById('youtubeFrame');
            if (!frame) {
                showError(ytT('game_emulatorjs_load_failed'));
                return;
            }
            // A rule row may not be resolved yet: playEpisode() re-enters here
            // after resolution, so only touch the iframe when a video id exists.
            if (!links[index]) {
                var pending = videoRuleEpisodes[index];
                if (pending && !pending.resolved && isRuleVideoSource() && currentVideoRule) {
                    resolveRuleEpisode(index);
                }
                return;
            }
            frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(links[index]) + '?rel=0';
            document.getElementById('currentEpisode').textContent = name;
            document.querySelectorAll('.episode-item').forEach(function (item) { item.classList.remove('active'); });
            var youtubeActive = document.querySelector('.episode-item[data-index="' + index + '"]');
            if (youtubeActive) youtubeActive.classList.add('active');
            return;
        }
    }

    if (window.PlayerImmersive) {
        window.PlayerImmersive.hideNextUp();
        window.PlayerImmersive.setArtwork(videoCover || '');
        window.PlayerImmersive.setTitle(videoName || '', name || '');
    }

    if (isRuleVideoSource() && currentVideoRule) {
        var meta = videoRuleEpisodes[index];
        if (meta && !meta.resolved) {
            resolveRuleEpisode(index);
            return;
        }
    }

    if (isLocalPlayback()) {
        if (!hasLocalMediaCore()) {
            showError('Local media library is not loaded');
            return;
        }
        resolveLocalVideo(url).then(function (entry) {
            var core = window.LocalMediaCore;
            var localUrl = core.getObjectUrl(entry.id, entry.file);
            return core.getProgress(entry.id).then(function (progress) {
                // Match the MIME type to the real file so webm/ogv/mov play.
                player.src({ src: localUrl, type: core.mimeForVideoFile(entry.name || name) });
                player.one('loadedmetadata', function () {
                    if (progress && progress.time && progress.time < player.duration()) player.currentTime(progress.time);
                });
                player.play();
            });
        }).catch(function (error) {
            showError(error.message || 'Unable to open local video');
        });
        document.getElementById('currentEpisode').textContent = videoName + ' - ' + name;
        document.querySelectorAll('.episode-item').forEach(function (item) { item.classList.remove('active'); });
        var localActive = document.querySelector('.episode-item[data-index="' + index + '"]');
        if (localActive) localActive.classList.add('active');
        return;
    }
    // Online playback only: the local branch above returns before this point.
    if (window.MediaHistory) {
        var historyTitle = (videoName && videoName !== 'Unknown') ? videoName : '';
        window.MediaHistory.recordFromHref(window.location.href, historyTitle || name, name || '');
    }

    // HLS (.m3u8) needs video.js's VHS engine; plain files (mp4/webm/ogv/mov
    // from archive.org classics or Wikimedia Commons) play natively with the
    // matching MIME type. Rule sources may hand back a blob URL, so use the
    // type captured while the stream was resolved instead of the blob suffix.
    var meta = (isRuleVideoSource() && videoRuleEpisodes[index]) || null;
    var type = ruleStreamType(url);
    if (meta && meta.type) type = meta.type;
    player.src({
        src: url,
        type: type
    });
    // Autoplay can be rejected on a deep link without a user gesture. The
    // player still loads the poster/first frame, so ignore that browser policy
    // rejection instead of leaving an unhandled promise error in the console.
    var playPromise = player.play();
    if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function() {});
    }
    
    // Update current episode display
    document.getElementById('currentEpisode').textContent = videoName + ' - ' + name;
    
    // Update active state
    var items = document.querySelectorAll('.episode-item');
    items.forEach(function(item) {
        item.classList.remove('active');
    });
    var activeItem = document.querySelector('.episode-item[data-index="' + index + '"]');
    if (activeItem) activeItem.classList.add('active');
}

// Toggle favorite
function toggleFavorite(link, name, btn) {
    if (!window.localStorage) {
        console.log("Browser does not support localStorage");
        return;
    }
    
    var favKey = FAV_PREFIX + link;
    var isFavorited = window.localStorage.getItem(favKey) === name;
    
    if (isFavorited) {
        window.localStorage.removeItem(favKey);
        btn.classList.remove('active');
    } else {
        window.localStorage.setItem(favKey, name);
        btn.classList.add('active');
    }
    
    // Refresh favorites panel
    loadFavorites();
}

// Load favorites
function loadFavorites() {
    var favorites = [];
    
    Object.keys(localStorage).forEach(function(key) {
        if (key.startsWith(FAV_PREFIX)) {
            favorites.push({
                link: key.replace(FAV_PREFIX, ''),
                name: localStorage.getItem(key)
            });
        }
    });
    
    document.getElementById('favCount').textContent = favorites.length;
    
    var favContent = document.getElementById('favoriteContent');
    
    if (favorites.length === 0) {
        favContent.innerHTML = 
            '<div class="no-episodes" style="padding: 20px;">' +
                '<i class="fas fa-heart-broken" style="font-size: 24px;"></i>' +
                '<span style="font-size: 12px;" data-pt="play_no_favorites">No favorites yet</span>' +
            '</div>';
        return;
    }
    
    favContent.innerHTML = '';
    
    favorites.forEach(function(fav) {
        var div = document.createElement('div');
        div.className = 'favorite-item';
        div.setAttribute('data-link', fav.link);
        div.innerHTML = 
            '<i class="fas fa-play-circle"></i>' +
            '<span>' + escapeHtml(fav.name) + '</span>' +
            '<i class="fas fa-times remove-fav" title="Remove"></i>';
        
        favContent.appendChild(div);
    });
    
    // Click handler for favorite items
    var favItems = favContent.querySelectorAll('.favorite-item');
    favItems.forEach(function(item) {
        item.addEventListener('click', function(e) {
            if (!e.target.classList.contains('remove-fav')) {
                var link = this.getAttribute('data-link');
                var span = this.querySelector('span');
                playCustomLink(link, span.textContent);
            }
        });
    });
    
    // Remove favorite handler
    var removeBtns = favContent.querySelectorAll('.remove-fav');
    removeBtns.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var item = this.closest('.favorite-item');
            var link = item.getAttribute('data-link');
            localStorage.removeItem(FAV_PREFIX + link);
            loadFavorites();
            renderEpisodeList();
        });
    });
}

// Play custom link
function playCustomLink(url, name) {
    player.src({
        src: url,
        type: 'application/x-mpegURL'
    });
    player.play();
    document.getElementById('currentEpisode').textContent = name || pt('play_custom_url');
}

// Show error message
function showError(message) {
    var episodeList = document.getElementById('episodeList');
    episodeList.innerHTML = 
        '<div class="no-episodes">' +
            '<i class="fas fa-exclamation-triangle"></i>' +
            '<span>' + message + '</span>' +
        '</div>';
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

// Initialize UI interactions
function initUIInteractions() {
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
    var toggleSidebarBtn = document.getElementById('toggleSidebar');
    if (toggleSidebarBtn) {
        toggleSidebarBtn.addEventListener('click', function() {
            toggleSidebar();
        });
    }
    
    // Back Button
    var backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../routes/comprehensive.html';
        });
    }
    
    // Link Input Toggle
    var linkBtn = document.getElementById('linkBtn');
    if (linkBtn) {
        linkBtn.addEventListener('click', function() {
            document.getElementById('linkInputWrapper').classList.toggle('show');
        });
    }
    
    // Play Custom Link
    var playLinkBtn = document.getElementById('playLinkBtn');
    if (playLinkBtn) {
        playLinkBtn.addEventListener('click', function() {
            var linkInput = document.getElementById('linkInput');
            var link = linkInput.value.trim();
            if (link) {
                playCustomLink(link, 'Custom URL');
                linkInput.value = '';
            }
        });
    }
    
    // Enter key for link input
    var linkInput = document.getElementById('linkInput');
    if (linkInput) {
        linkInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                var link = this.value.trim();
                if (link) {
                    playCustomLink(link, 'Custom URL');
                    this.value = '';
                }
            }
        });
    }
    
    // Favorite Panel Toggle
    var favoriteBtn = document.getElementById('favoriteBtn');
    if (favoriteBtn) {
        favoriteBtn.addEventListener('click', function() {
            document.getElementById('favoritePanel').classList.toggle('show');
            document.getElementById('detailPanel').classList.remove('show');
        });
    }
    
    // Detail Panel Toggle
    var detailBtn = document.getElementById('detailBtn');
    if (detailBtn) {
        detailBtn.addEventListener('click', function() {
            document.getElementById('detailPanel').classList.toggle('show');
            document.getElementById('favoritePanel').classList.remove('show');
        });
    }
    
    // GitHub Button
    var githubBtn = document.getElementById('githubBtn');
    if (githubBtn) {
        githubBtn.addEventListener('click', function() {
            window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
        });
    }
    
    // Shuffle Play
    var shuffleBtn = document.getElementById('shuffleBtn');
    if (shuffleBtn) {
        shuffleBtn.addEventListener('click', function() {
            if (links.length > 0) {
                var randomIndex = Math.floor(Math.random() * links.length);
                playEpisode(randomIndex);
            }
        });
    }
    
    // Episode Search
    var episodeSearch = document.getElementById('episodeSearch');
    if (episodeSearch) {
        episodeSearch.addEventListener('input', function() {
            var searchTerm = this.value.toLowerCase();
            var items = document.querySelectorAll('.episode-item');
            items.forEach(function(item) {
                var name = item.querySelector('.episode-name').textContent.toLowerCase();
                if (name.indexOf(searchTerm) > -1) {
                    item.style.display = '';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    }
    
    // Close panels when clicking outside
    document.addEventListener('click', function(e) {
        var favoritePanel = document.getElementById('favoritePanel');
        var favoriteBtnEl = document.getElementById('favoriteBtn');
        var detailPanel = document.getElementById('detailPanel');
        var detailBtnEl = document.getElementById('detailBtn');
        var linkInputWrapper = document.getElementById('linkInputWrapper');
        var linkBtnEl = document.getElementById('linkBtn');
        
        if (!favoritePanel.contains(e.target) && !favoriteBtnEl.contains(e.target)) {
            favoritePanel.classList.remove('show');
        }
        if (!detailPanel.contains(e.target) && !detailBtnEl.contains(e.target)) {
            detailPanel.classList.remove('show');
        }
        if (!linkInputWrapper.contains(e.target) && !linkBtnEl.contains(e.target)) {
            linkInputWrapper.classList.remove('show');
        }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        // Escape to close panels
        if (e.key === 'Escape') {
            document.getElementById('favoritePanel').classList.remove('show');
            document.getElementById('detailPanel').classList.remove('show');
            document.getElementById('linkInputWrapper').classList.remove('show');
        }
        // Playback keys (Space/Arrows/M/F/K/I) are handled by the shared
        // player-immersive controller so TV/Radio/VOD pages behave consistently.
    });
}
