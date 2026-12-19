// TV Player JS - Native JavaScript (No jQuery)

var channels = [];
var player;
var currentChannelIndex = -1;  // Track current playing channel index
var currentTvFilter = {};      // Optional group/channel filter for configured M3U sources

var TV_LAYOUTS = ['1', '2', '3', '4', '6', '9'];

function readTvLayout() {
    var saved = '';
    try { saved = String(window.localStorage.getItem('ewtv-tv-layout') || ''); } catch (e) { /* storage disabled */ }
    return TV_LAYOUTS.indexOf(saved) !== -1 ? saved : '1';
}
var tvLayout = readTvLayout();

function updateLayoutButtonTitle() {
    var btn = document.getElementById('tvLayoutBtn');
    if (!btn) return;
    // applyTranslation() resets data-i18n-title on every language switch;
    // restore the high-load warning after it so the 9-tile hint survives.
    btn.title = mvT(tvLayout === '9' ? 'mv_layout_high_load' : 'mv_layout');
}

function setTvLayout(value) {
    var next = String(value);
    if (TV_LAYOUTS.indexOf(next) === -1) return;
    tvLayout = next;
    applyMultiViewLayout();
    try { window.localStorage.setItem('ewtv-tv-layout', tvLayout); } catch (e) { /* best effort */ }
    var btn = document.getElementById('tvLayoutBtn');
    if (btn) {
        var badge = btn.querySelector('.tv-layout-badge');
        if (badge) badge.textContent = tvLayout;
        updateLayoutButtonTitle();
    }
}

function setSinglePlayerAutoplay(enabled) {
    if (!player || typeof player.autoplay !== 'function') return;
    try { player.autoplay(!!enabled); } catch (e) { /* player may not support it */ }
}

function pauseSinglePlayer() {
    if (!player) return;
    // Disable autoplay before pausing: player.src() can otherwise restart the
    // hidden stream asynchronously and mix its audio with the multi-view grid.
    setSinglePlayerAutoplay(false);
    if (typeof player.pause !== 'function') return;
    try { player.pause(); } catch (e) { /* player may already be disposed */ }
}

function resumeSinglePlayer() {
    if (!player || typeof player.play !== 'function') return;
    setSinglePlayerAutoplay(true);
    var hasSource = typeof player.currentSrc === 'function' && !!player.currentSrc();
    if (!hasSource) {
        if (channels.length) playChannel(channels[0].url, channels[0].name);
        return;
    }
    try {
        var attempt = player.play();
        if (attempt && typeof attempt.catch === 'function') {
            attempt.catch(function () { /* autoplay may still need a user tap */ });
        }
    } catch (e) { /* autoplay blocked; controls remain available */ }
}

function applyMultiViewLayout() {
    var wrapper = document.querySelector('.video-wrapper');
    if (!wrapper) return;
    if (tvLayout === '1') {
        if (window.TvMultiview && typeof TvMultiview.dispose === 'function') TvMultiview.dispose();
        wrapper.style.display = '';
        resumeSinglePlayer();
        return;
    }
    // Keep the single-channel player silent while the grid owns the audio.
    pauseSinglePlayer();
    wrapper.style.display = 'none';
    if (!window.TvMultiview || typeof TvMultiview.setLayout !== 'function') return;
    var labelEl = document.getElementById('categoryTitle');
    TvMultiview.setLayout(tvLayout, channels, labelEl ? labelEl.textContent : 'TV');
}

function mvT(key) {
    return (typeof pt === 'function') ? pt(key) : key;
}

function showTilePicker(channelIndex) {
    var count = parseInt(tvLayout, 10) || 1;
    var modal = document.getElementById('mvTilePicker');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'mvTilePicker';
        modal.className = 'mv-tile-picker';
        modal.innerHTML = '<div class="mv-picker-card">' +
            '<div class="mv-picker-head">' +
              '<span class="mv-picker-icon" aria-hidden="true"></span>' +
              '<h3 class="mv-picker-title"></h3>' +
              '<button type="button" class="mv-picker-close" aria-label=""></button>' +
            '</div>' +
            '<div class="mv-picker-tiles"></div>' +
            '<button type="button" class="mv-picker-cancel"></button>' +
            '</div>';
        document.body.appendChild(modal);
        modal.addEventListener('click', function(e) {
            if (e.target === modal) modal.classList.remove('show');
        });
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && modal.classList.contains('show')) modal.classList.remove('show');
        });
        var cancel = modal.querySelector('.mv-picker-cancel');
        if (cancel) cancel.addEventListener('click', function() { modal.classList.remove('show'); });
        var close = modal.querySelector('.mv-picker-close');
        if (close) close.addEventListener('click', function() { modal.classList.remove('show'); });
    }
    modal.dataset.channelIndex = String(channelIndex);
    renderPickerLabels(modal, count);
    modal.classList.add('show');
}

function renderPickerLabels(modal, count) {
    var title = modal.querySelector('.mv-picker-title');
    if (title) title.textContent = mvT('mv_picker_title');
    var cancel = modal.querySelector('.mv-picker-cancel');
    if (cancel) cancel.textContent = mvT('dialog_cancel');
    var close = modal.querySelector('.mv-picker-close');
    if (close) close.setAttribute('aria-label', mvT('dialog_cancel'));
    var holder = modal.querySelector('.mv-picker-tiles');
    if (!holder) return;
    holder.innerHTML = '';
    var ci = parseInt(modal.dataset.channelIndex, 10) || 0;
    var active = -1;
    if (window.TvMultiview && typeof TvMultiview.activeTile === 'function') {
        var activeInfo = TvMultiview.activeTile();
        active = activeInfo ? activeInfo.tileIndex : -1;
    }
    for (var i = 0; i < count; i++) {
        (function(tileIndex) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = mvT('mv_picker_screen').replace('{n}', tileIndex + 1);
            if (tileIndex === active) btn.classList.add('current');
            btn.addEventListener('click', function() {
                TvMultiview.replaceTileChannel(tileIndex, ci);
                TvMultiview.selectTile(tileIndex, true);
                modal.classList.remove('show');
            });
            holder.appendChild(btn);
        })(i);
    }
}

window.addEventListener('ewtv-languagechange', function() {
    updateLayoutButtonTitle();
    var modal = document.getElementById('mvTilePicker');
    if (modal && modal.classList.contains('show')) {
        renderPickerLabels(modal, parseInt(tvLayout, 10) || 1);
    }
});

function playOrPickChannel(url, name) {
    if (tvLayout !== '1' && window.TvMultiview &&
        typeof TvMultiview.replaceTileChannel === 'function') {
        var ci = channelIndexByUrl(url);
        if (ci < 0) {
            channels.push({ url: url, name: name });
            ci = channels.length - 1;
        }
        showTilePicker(ci);
        return;
    }
    playChannel(url, name);
}

// Favorite prefix for localStorage - ensures only this app's favorites are shown
var FAV_PREFIX = 'fav_tvplay_';

// Cache TTL for parsed playlists and the currently loaded playlist URL.
var TV_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
var currentApiUrl = '';

function configuredTvSourceUrl(id) {
    if (!id || typeof SourceConfig === 'undefined') return '';
    var custom = (typeof SourceConfig.get === 'function' ? SourceConfig.get('tv') : []).filter(function(src) {
        return src && src.enabled && src.url && String(src.id) === String(id);
    })[0];
    if (custom) return String(custom.url);
    return '';
}

function tvCacheGet(key) {
    try {
        var raw = window.localStorage.getItem(key);
        if (!raw) return null;
        var obj = JSON.parse(raw);
        if (!obj || !Array.isArray(obj.data)) return null;
        return { data: obj.data, at: obj.at || 0 };
    } catch (e) { return null; }
}
function tvCacheSet(key, data) {
    try { window.localStorage.setItem(key, JSON.stringify({ data: data, at: Date.now() })); }
    catch (e) { /* storage full - caching is best-effort */ }
}

// M3U parsing lives in the shared tv-playlist.js module so the TV catalogue
// and the TV player see identical channel names, groups and URLs.
function parseM3U(text) {
    return (typeof TvPlaylist !== 'undefined' && TvPlaylist.parseM3U)
        ? TvPlaylist.parseM3U(text)
        : [];
}

// ============================== Stream diagnostics ==============================
// Explain why a channel may fail on this device. The #1 real-world cause is
// mixed content: the site runs on HTTPS (GitHub Pages) while the channel is a
// plain http:// stream - desktop Chrome/Edge/Firefox block that, while some
// mobile/TV webviews allow it. That matches "works on my other devices".
function currentChannelUrl() {
    if (currentChannelIndex >= 0 && channels[currentChannelIndex]) return channels[currentChannelIndex].url;
    var el = document.querySelector('.channel-item.active');
    return el ? el.dataset.url : '';
}

function isMixedContent(url) {
    return window.location.protocol === 'https:' && url && url.indexOf('http://') === 0;
}

function showStreamNotice(url) {
    var wrapper = document.querySelector('.video-wrapper');
    if (!wrapper) return;
    var old = document.getElementById('streamNotice');
    if (old) old.remove();

    var msg = null, msgKey = null, kind = 'warn';
    if (url && isMixedContent(url)) {
        msgKey = 'play_stream_mixed_content';
        kind = 'warn';
    } else if (player && player.error()) {
        msgKey = 'play_stream_failed';
        kind = 'err';
    }
    if (!msgKey) return;
    msg = typeof pt === 'function'
        ? pt(msgKey)
        : (msgKey === 'play_stream_failed'
            ? 'Stream failed to load - source offline, geo-blocked, or a codec this browser cannot play (e.g. HEVC/H.265).'
            : 'Insecure HTTP stream; desktop browsers block it on HTTPS pages. Try VLC or another player.');

    var box = document.createElement('div');
    box.id = 'streamNotice';
    box.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:20;max-width:92%;' +
        'background:rgba(10,10,18,0.92);color:#fff;padding:10px 14px;border-radius:10px;font-size:13px;line-height:1.5;' +
        'box-shadow:0 4px 18px rgba(0,0,0,0.5);border:1px solid ' + (kind === 'err' ? '#ff5566' : '#ffb84d') + ';display:flex;gap:10px;align-items:flex-start;';
    var icon = document.createElement('i');
    icon.className = 'fas ' + (kind === 'err' ? 'fa-exclamation-circle' : 'fa-unlock-alt');
    icon.style.cssText = 'margin-top:2px;color:' + (kind === 'err' ? '#ff5566' : '#ffb84d') + ';';
    var txt = document.createElement('span');
    txt.textContent = msg;
    txt.setAttribute('data-pt', msgKey);
    var close = document.createElement('i');
    close.className = 'fas fa-times';
    close.style.cssText = 'cursor:pointer;color:rgba(255,255,255,0.6);margin-top:2px;';
    close.addEventListener('click', function () { box.remove(); });
    box.appendChild(icon); box.appendChild(txt); box.appendChild(close);
    wrapper.style.position = wrapper.style.position || 'relative';
    wrapper.appendChild(box);
}



// Helper functions
function $(selector) {
    return document.querySelector(selector);
}

function $$(selector) {
    return document.querySelectorAll(selector);
}

document.addEventListener('DOMContentLoaded', function() {
    var layoutBtn = document.getElementById('tvLayoutBtn');
    if (layoutBtn) {
        setTvLayout(tvLayout);
        layoutBtn.addEventListener('click', function() {
            var idx = TV_LAYOUTS.indexOf(tvLayout);
            setTvLayout(TV_LAYOUTS[(idx + 1) % TV_LAYOUTS.length]);
        });
    }

    // Initialize video player
    player = videojs(document.querySelector('#video1'));
    
    // Error handling - explain the failure and auto-fail over to the next
    // playable channel after a short delay (skips dead sources).
    player.on('error', function() {
        player.removeClass('vjs-waiting');
        player.removeClass('vjs-loading');
        showStreamNotice(currentChannelUrl());
        var failedIdx = currentChannelIndex;
        markChannelFailed(failedIdx);
        // wait briefly so transient errors don't thrash; then fail over - but
        // only if the user hasn't manually switched away from the failed
        // channel in the meantime (otherwise we'd interrupt their new pick).
        setTimeout(function () {
            if (currentChannelIndex === failedIdx) {
                tryNextChannel();
            }
        }, 600);
    });

    // Auto-play next playable channel when current channel ends
    player.on('ended', function() {
        console.log('Video ended, checking for next channel...');
        if (!tryNextChannel()) {
            console.log('No more channels to play');
        }
    });
    
    // Get Current href parameters
    // URL format: tvplay.html?type=categories&key=xxx&title=xxx
    var urlParams = new URLSearchParams(window.location.search);
    var type = urlParams.get('type') || 'categories';
    var key = urlParams.get('key') || '';
    var title = urlParams.get('title') || 'TV';

    // Set Page Title
    document.title = title + ' - TV Player';
    $('#categoryTitle').textContent = title;

    // Build API URL based on type. `source` means a configured M3U source;
    // the original iptv-org type/key paths stay unchanged.
    var sourceId = urlParams.get('key') || '';
    var tvFilter = {
        group: urlParams.get('group') || '',
        channel: urlParams.get('channel') || ''
    };
    var apiUrl = '';
    if (type === 'source') {
        apiUrl = configuredTvSourceUrl(sourceId);
        if (!apiUrl) {
            $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i>' +
                '<p>Unknown or disabled TV source</p></div>';
        }
    } else {
        apiUrl = 'https://iptv-org.github.io/iptv/' + type + '/' + key + '.m3u';
    }

    // Get the M3U playlist and show contents
    if (apiUrl) loadChannels(apiUrl, tvFilter);
    
    // Load favorites
    loadFavorites();
    
    // ========== UI Event Handlers ==========
    
    // Toggle sidebar - toggle channel list and toolbar visibility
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
    var toggleSidebarBtn = $('#toggleSidebar');
    if (toggleSidebarBtn) {
        toggleSidebarBtn.addEventListener('click', function() {
            toggleSidebar();
        });
    }
    
    // Menu Button - hides toolbar for immersive mode
    var menuBtn = $('#menuBtn');
    if (menuBtn) {
        menuBtn.addEventListener('click', function() {
            var sidebar = $('#sidebar');
            var toolbar = $('#top-toolbar');
            
            // Hide toolbar for immersive mode
            toolbar.classList.add('hidden');
            
            // Collapse sidebar
            if (window.innerWidth <= 768) {
                sidebar.classList.remove('show-mobile');
            } else {
                sidebar.classList.add('collapsed');
            }
        });
    }
    
    // Back Button
    var backBtn = $('#backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../routes/tv.html';
        });
    }
    
    // Link Input Toggle
    var linkBtn = $('#linkBtn');
    if (linkBtn) {
        linkBtn.addEventListener('click', function() {
            $('#linkInputWrapper').classList.toggle('show');
        });
    }
    
    // Play Custom Link
    var playLinkBtn = $('#playLinkBtn');
    if (playLinkBtn) {
        playLinkBtn.addEventListener('click', function() {
            var link = $('#linkInput').value;
            if (link) {
                playChannel(link, pt('play_custom_url'));
            }
        });
    }
    
    // Favorite Panel Toggle
    var favoriteBtn = $('#favoriteBtn');
    if (favoriteBtn) {
        favoriteBtn.addEventListener('click', function() {
            $('#favoritePanel').classList.toggle('show');
        });
    }
    
    // GitHub Button
    var githubBtn = $('#githubBtn');
    if (githubBtn) {
        githubBtn.addEventListener('click', function() {
            window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
        });
    }
    
    // Shuffle Play
    var shuffleBtn = $('#shuffleBtn');
    if (shuffleBtn) {
        shuffleBtn.addEventListener('click', function() {
            var channelItems = $$('#channelList .channel-item');
            if (channelItems.length > 0) {
                var randomIndex = Math.floor(Math.random() * channelItems.length);
                channelItems[randomIndex].click();
            }
        });
    }
    
    // Channel Search
    var channelSearch = $('#channelSearch');
    if (channelSearch) {
        channelSearch.addEventListener('input', function() {
            var searchTerm = this.value.toLowerCase();
            $$('#channelList .channel-item').forEach(function(item) {
                var name = item.querySelector('.channel-name').textContent.toLowerCase();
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
        var favoritePanel = $('#favoritePanel');
        var favoriteBtnEl = $('#favoriteBtn');
        if (favoritePanel && favoriteBtnEl && !favoritePanel.contains(e.target) && !favoriteBtnEl.contains(e.target)) {
            favoritePanel.classList.remove('show');
        }
        var linkInputWrapper = $('#linkInputWrapper');
        var linkBtnEl = $('#linkBtn');
        if (linkInputWrapper && linkBtnEl && !linkInputWrapper.contains(e.target) && !linkBtnEl.contains(e.target)) {
            linkInputWrapper.classList.remove('show');
        }
    });
    
    // Channel list click delegation
    var channelListEl = $('#channelList');
    if (channelListEl) {
        channelListEl.addEventListener('click', function(e) {
            var favoriteBtnClick = e.target.closest('.favorite-btn');
            if (favoriteBtnClick) {
                e.stopPropagation();
                var channelItem = favoriteBtnClick.closest('.channel-item');
                var url = channelItem.dataset.url;
                var name = channelItem.dataset.name;
                
                if (favoriteBtnClick.classList.contains('active')) {
                    // Remove from favorites
                    localStorage.removeItem(FAV_PREFIX + url);
                    favoriteBtnClick.classList.remove('active');
                } else {
                    // Add to favorites
                    localStorage.setItem(FAV_PREFIX + url, name);
                    favoriteBtnClick.classList.add('active');
                }
                
                loadFavorites();
                return;
            }
            
            var channelItem = e.target.closest('.channel-item');
            if (channelItem) {
                var url = channelItem.dataset.url;
                var name = channelItem.dataset.name;
                var ci = channelIndexByUrl(url);
                if (ci >= 0) channels[ci].failed = false;

                $$('.channel-item').forEach(function(el) { el.classList.remove('active'); });
                channelItem.classList.add('active');

                playOrPickChannel(url, name);
            }
        });
    }
});

// Load channels from API
function loadChannels(apiUrl, filter) {
    currentApiUrl = apiUrl;
    currentTvFilter = filter || {};
    var cacheKey = 'tvplay_cache_' + apiUrl;
    // fetchWithProxy (from apiproxy.js) routes through the unified proxy pool
    // with its health cache + per-attempt timeout; fall back to raw fetch.
    var fetchText = (typeof fetchWithProxy === 'function')
        ? function (u) { return fetchWithProxy(u); }
        : function (u) { return fetch(u).then(function (r) { return r.text(); }); };

    function visible(parsed) {
        var group = String(currentTvFilter.group || '');
        var channelUrl = String(currentTvFilter.channel || '');
        if (group) parsed = parsed.filter(function(c) { return String(c.group || '') === group; });
        if (channelUrl) parsed = parsed.filter(function(c) { return String(c.url || '') === channelUrl; });
        return parsed;
    }
    function render(parsed) {
        var list = visible(parsed);
        channels = list;
        renderChannelList(list);
        applyMultiViewLayout();
    }
    function renderAndCache(parsed) {
        tvCacheSet(cacheKey, parsed);
        render(parsed);
    }
    function onError() {
        var cached = tvCacheGet(cacheKey);
        if (cached) render(cached.data);
        else renderLoadError();
    }

    var cached = tvCacheGet(cacheKey);
    if (cached && (Date.now() - cached.at) < TV_CACHE_TTL_MS) {
        render(cached.data);
        // refresh in the background; only update the cache and any live grid
        // labels so the user's current channel isn't interrupted by a re-render.
        fetchText(apiUrl).then(function (message) {
            var fresh = parseM3U(message);
            tvCacheSet(cacheKey, fresh);
            // Keep the array identity: the channel list, the picker and the
            // grid all resolve indices against this same pool. Replacing it
            // would make a picked channel land on a different tile stream.
            channels.length = 0;
            Array.prototype.push.apply(channels, visible(fresh));
            if (tvLayout !== '1' && window.TvMultiview &&
                typeof TvMultiview.updateChannels === 'function') {
                TvMultiview.updateChannels(channels);
            }
        }).catch(function () { /* keep cached */ });
        return;
    }
    return fetchText(apiUrl)
        .then(function (message) { renderAndCache(parseM3U(message)); })
        .catch(onError);
}

function renderLoadError() {
    $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-exclamation-triangle"></i>' +
        '<p data-pt="play_failed_channels">Failed to load channels</p>' +
        '<p style="font-size:12px;margin-top:10px;" data-pt="play_check_connection">Please check your internet connection</p>' +
        '<button type="button" id="tvRetryBtn" class="play-link-btn" data-pt="play_retry">Retry</button></div>';
    var btn = document.getElementById('tvRetryBtn');
    if (btn) btn.addEventListener('click', function () { loadChannels(currentApiUrl, currentTvFilter); });
}

// Render channel list
function renderChannelList(parsed) {
    var channelList = parsed.map(function (c) {
        return {
            name: c.name,
            url: c.url,
            group: c.group,
            logo: c.logo,
            isFavorite: window.localStorage.getItem(FAV_PREFIX + c.url) === c.name
        };
    });
    $('#channelList').innerHTML = '';
    $('#channelCount').textContent = channelList.length;

    if (channelList.length === 0) {
        $('#channelList').innerHTML = '<div class="no-channels"><i class="fas fa-tv"></i><p data-pt="play_no_channels">No channels found</p></div>';
        return;
    }

    var html = '';
    channelList.forEach(function (channel, index) {
        var isFav = channel.isFavorite ? 'active' : '';
        html += '<div class="channel-item ' + (index === 0 ? 'active' : '') + '" data-url="' + escapeHtml(channel.url) + '" data-name="' + escapeHtml(channel.name) + '">';
        var logoHtml = channel.logo
            ? '<img src="' + escapeHtml(channel.logo) + '" alt="" onerror="this.style.display=\'none\'" />'
            : '<i class="fas fa-tv"></i>';
        html += '    <div class="channel-icon">' + logoHtml + '</div>';
        html += '    <span class="channel-name">' + escapeHtml(channel.name) + '</span>';
        html += '    <i class="fas fa-heart favorite-btn ' + isFav + '" title="Add to favorites" data-pt-title="play_add_favorite"></i>';
        html += '</div>';
    });

    $('#channelList').innerHTML = html;

    // Play first channel automatically
    if (channelList.length > 0) {
        playChannel(channelList[0].url, channelList[0].name);
    }
}

// Play channel
function playChannel(url, name) {
    if (!player) {
        player = videojs('video1');
    }

    // The <video> element no longer carries the autoplay attribute: every
    // playback decision is explicit. Re-assert it here in case an older cached
    // page still has the attribute, and stop the old stream before src() loads
    // a new one in multi-view mode.
    setSinglePlayerAutoplay(tvLayout === '1');
    if (tvLayout !== '1') pauseSinglePlayer();

    // Warn early when an insecure HTTP stream is played on an HTTPS page:
    // desktop browsers block it as mixed content (a very common reason why a
    // channel works on some devices but not on a PC).
    showStreamNotice(url);

    // online channels only. Reuse the href-based id from catalogue clicks so a
    // channel stays recognisable across playlist refreshes and is not recorded
    // twice (once on click, once on play).
    if (window.MediaHistory) {
        var historyParams = new URLSearchParams(window.location.search);
        window.MediaHistory.recordFromHref(
            window.location.href, name || 'TV channel',
            historyParams.get('title') || '', 'tv');
    }

    // Update current channel index. Reset first: a URL that is not in the
    // channel list (custom link input, a favorite not in the current list)
    // must clear the index to -1. Otherwise a stale index points at an
    // unrelated channel, and the error handler would mark that wrong channel
    // as failed and trigger failover on it.
    currentChannelIndex = -1;
    for (var i = 0; i < channels.length; i++) {
        if (channels[i] && channels[i].url === url) {
            currentChannelIndex = i;
            break;
        }
    }
    
    player.src({
        src: url,
        type: 'application/x-mpegURL'
    });

    if (window.PlayerImmersive) {
        var activeChannel = channels[currentChannelIndex];
        var sourceLabel = new URLSearchParams(window.location.search).get('key') || '';
        window.PlayerImmersive.showSwitching();
        window.PlayerImmersive.showNowPlaying({
            title: name || 'TV channel',
            subtitle: sourceLabel,
            art: (activeChannel && activeChannel.logo) || ''
        });
        player.one('playing', function () { window.PlayerImmersive.hideSwitching(); });
    }

    // When the page opens directly in multi-view mode, loading the first
    // channel must not start a second (audible) single-player stream.
    if (tvLayout === '1') {
        player.play();
    } else {
        pauseSinglePlayer();
    }
    $('#currentChannel').textContent = name;
}

function channelIndexByUrl(url) {
    for (var i = 0; i < channels.length; i++) {
        if (channels[i] && channels[i].url === url) return i;
    }
    return -1;
}

function markChannelFailed(idx) {
    if (idx >= 0 && idx < channels.length && channels[idx]) channels[idx].failed = true;
}

// Advance to the next playable channel, skipping failed and mixed-content
// (http on an https page, which browsers block) entries. Returns true when it
// started another channel, false when nothing usable remains. The loop runs
// i < channels.length (not <=): it never revisits the start channel, so an
// 'ended' event can't loop by re-playing the same channel that just finished.
function tryNextChannel() {
    var start = currentChannelIndex;
    if (start < 0 || !channels.length) return false;
    for (var i = 1; i < channels.length; i++) {
        var idx = (start + i) % channels.length;
        var ch = channels[idx];
        if (!ch || ch.failed) continue;
        if (isMixedContent(ch.url)) { ch.failed = true; continue; }
        playChannel(ch.url, ch.name);
        $$('.channel-item').forEach(function (el) { el.classList.remove('active'); });
        var item = $$('.channel-item')[idx];
        if (item) item.classList.add('active');
        return true;
    }
    return false;
}

// Load favorites list
function loadFavorites() {
    var favorites = [];
    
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
    
    var html = '';
    favorites.forEach(function(fav) {
        html += '<div class="favorite-item" data-url="' + escapeHtml(fav.url) + '" data-name="' + escapeHtml(fav.name) + '">';
        html += '    <i class="fas fa-tv"></i>';
        html += '    <span>' + escapeHtml(fav.name) + '</span>';
        html += '</div>';
    });
    
    $('#favoriteContent').innerHTML = html;
    
    // Click to play favorite
    $$('.favorite-item').forEach(function(item) {
        item.addEventListener('click', function() {
            var url = this.dataset.url;
            var name = this.dataset.name;
            
            playOrPickChannel(url, name);
            $('#favoritePanel').classList.remove('show');
            
            // Update active state in channel list
            $$('.channel-item').forEach(function(el) { el.classList.remove('active'); });
            var channelItem = $('.channel-item[data-url="' + url + '"]');
            if (channelItem) {
                channelItem.classList.add('active');
            }
        });
    });
}
