// Music Page JS - Modern UI Version
// Native JavaScript (No jQuery)

// CORS proxy + failover now live in ../js/apiproxy.js (fetchWithProxy / fetchMusicJSON)

var artists = [];
var pageNum = 1;
var currentFilter = { type: 'all', value: '-1' };
// Empty means "follow Source Control order"; the dropdown pins one provider.
var currentProvider = '';
var MUSIC_SOURCE_KEY = 'ewtv-music-source';
var searchQuery = '';
var isLoading = false;
var hasMore = true;
// Artist-list requests are async; dropping stale responses keeps the grid in
// sync with the selected music source/filter.
var artistRequestSeq = 0;

function clearArtistGrid() {
    var grid = $('#artistGrid');
    if (grid) grid.innerHTML = '';
}
var isSearchMode = false;

function musicUnavailableText() {
    var reason = (typeof MusicProviders !== 'undefined' && MusicProviders.unavailableReason)
        ? MusicProviders.unavailableReason()
        : 'no-provider';
    if (reason === 'jamendo-missing-key') return ewtvT('music_source_jamendo_missing_key');
    if (reason === 'netease-missing-url') return ewtvT('music_source_netease_missing_url');
    return ewtvT('music_source_unavailable');
}

// Player state
var currentPlaylist = [];
var currentSongIndex = -1;
var audioPlayer = null;
// Throttled progress writer: timeupdate fires many times per second, so writes
// are collapsed to one every few seconds instead of one per event.
var audioProgress = (window.LocalMediaCore && window.LocalMediaCore.createProgressThrottler)
    ? window.LocalMediaCore.createProgressThrottler({
        minIntervalMs: 5000,
        save: function (id, value) { window.LocalMediaCore.saveProgress(id, value); }
    })
    : null;
var isPlaying = false;

// Podcast state
var podcastSubscriptions = [];
var PODCAST_STORAGE_KEY = 'podcast_subscriptions';
// In-memory discovery state: results are API data and are never persisted.
var discoverySeq = 0;
var discoveryCache = {};
var discoveryResults = [];
var discoveryStatusKey = '';
var discoveryStatusCount = null;
// The header search box serves both local subscription filtering and online
// discovery; this scope decides which one handles the current query.
var podcastSearchScope = 'local';
var discoveryDebounce = null;
var podcastImportOpen = true;

// Helper functions
function $(selector) {
    return document.querySelector(selector);
}

function $$(selector) {
    return document.querySelectorAll(selector);
}


// UI strings live in the shared dictionary; no module-local translations.
function localT(key) { return ewtvT(key); }

function musicProviderLabel(id) {
    if (typeof MusicProviders !== 'undefined' && MusicProviders.isRuleProvider(id) &&
        typeof RuleSources !== 'undefined') {
        var rule = RuleSources.get(String(id).slice(5));
        if (rule) return rule.name + ' (Rule)';
    }
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getBuiltins) {
        var builtins = SourceConfig.getBuiltins('music');
        for (var i = 0; i < builtins.length; i++) {
            if (builtins[i].id === id) return builtins[i].name || id;
        }
    }
    return id;
}

// Theater-style source dropdown, always visible. It reflects the enabled
// music providers in Source Control order; the sidebar follows the selection.
function initMusicSourceSelect() {
    var select = $('#musicSourceSelect');
    if (!select || typeof MusicProviders === 'undefined') return;

    var ids = MusicProviders.activeIds();
    try { currentProvider = window.localStorage.getItem(MUSIC_SOURCE_KEY) || ''; } catch (e) {}
    if (ids.indexOf(currentProvider) === -1) currentProvider = ids[0] || '';

    select.innerHTML = '';
    ids.forEach(function (id) {
        var option = document.createElement('option');
        option.value = id;
        option.textContent = musicProviderLabel(id);
        select.appendChild(option);
    });
    select.value = currentProvider;
    if (window.ReturnNav && window.ReturnNav.persistSelect) {
        window.ReturnNav.persistSelect(select, MUSIC_SOURCE_KEY);
    }
}

function activeMusicTabId() {
    var active = $('.tab-btn.active');
    return active && active.dataset.tab ? active.dataset.tab : 'podcast';
}

// The dropdown lives in the shared header, so it must follow the active tab.
function syncMusicSourceVisibility(tabId) {
    var select = $('#musicSourceSelect');
    if (select) select.style.display = tabId === 'music' ? 'block' : 'none';
}

function categoryItemHtml(type, value, label, icon, active) {
    return '<div class="category-item' + (active ? ' active' : '') + '" data-type="' +
        escapeHtml(type) + '" data-value="' + escapeHtml(value) + '">' +
        '<i class="fas ' + escapeHtml(icon) + '"></i><span>' + escapeHtml(label) + '</span></div>';
}

function currentMusicRule() {
    if (typeof MusicProviders === 'undefined' ||
        !MusicProviders.isRuleProvider(currentProvider) ||
        typeof RuleSources === 'undefined') return null;
    return RuleSources.get(String(currentProvider).slice(5));
}

// NetEase area/type filters are provider-specific. Jamendo and Audius only
// support an "All Artists" view. Music rules may define their own category
// URLs, which are passed to RuleEngine via sourceUrl.
function renderCategoryList() {
    var list = $('#categoryList');
    if (!list) return;

    var ids = typeof MusicProviders !== 'undefined' ? MusicProviders.activeIds() : [];
    if (ids.indexOf(currentProvider) === -1) currentProvider = ids[0] || '';

    var html = categoryItemHtml('all', '-1', 'All Artists', 'fa-globe',
        currentFilter.type === 'all');

    var rule = currentMusicRule();
    if (rule && Array.isArray(rule.categories) && rule.categories.length) {
        rule.categories.forEach(function (cat) {
            html += categoryItemHtml('rule', cat.id, cat.name, 'fa-list',
                currentFilter.type === 'rule' && currentFilter.value === cat.id);
        });
        list.innerHTML = html;
        return;
    }

    if (currentProvider === 'netease') {
        html += categoryItemHtml('area', '7', 'Chinese', 'fa-flag',
            currentFilter.type === 'area' && currentFilter.value === '7');
        html += categoryItemHtml('area', '96', 'Western', 'fa-globe-americas',
            currentFilter.type === 'area' && currentFilter.value === '96');
        html += categoryItemHtml('area', '8', 'Japanese', 'fa-flag',
            currentFilter.type === 'area' && currentFilter.value === '8');
        html += categoryItemHtml('area', '16', 'Korean', 'fa-flag',
            currentFilter.type === 'area' && currentFilter.value === '16');
        html += categoryItemHtml('type', '1', 'Male Artists', 'fa-male',
            currentFilter.type === 'type' && currentFilter.value === '1');
        html += categoryItemHtml('type', '2', 'Female Artists', 'fa-female',
            currentFilter.type === 'type' && currentFilter.value === '2');
        html += categoryItemHtml('type', '3', 'Bands', 'fa-users',
            currentFilter.type === 'type' && currentFilter.value === '3');
    }

    list.innerHTML = html;
}

function refreshMusicSources() {
    initMusicSourceSelect();
    renderCategoryList();
    syncMusicSourceVisibility(activeMusicTabId());
}

// Placeholder subscriptions use a stable internal name. The visible label is
// translated at render time, so switching language never leaves an old-language
// placeholder in the grid.
function isLoadingPodcast(podcast) {
    return !!podcast && (podcast.name === 'Loading...' || podcast.name === '加载中...' || podcast.name === '載入中...');
}


function applyLocalI18n() {
    document.querySelectorAll('[data-i18n-tab]').forEach(function (el) {
        el.textContent = localT(el.getAttribute('data-i18n-tab'));
        // Keep an accessible name on the tab when the text label is hidden on mobile.
        if (el.parentElement) {
            el.parentElement.setAttribute('aria-label', el.textContent);
            el.parentElement.setAttribute('title', el.textContent);
        }
    });
    document.querySelectorAll('[data-i18n-text]').forEach(function (el) {
        el.textContent = localT(el.getAttribute('data-i18n-text'));
    });
}

function updateContentMargin() {
    var header = $('.top-header');
    var wrapper = $('.tab-content-wrapper');
    if (header && wrapper) wrapper.style.marginTop = header.offsetHeight + 'px';
}

function syncPodcastImportToggleLabel() {
    var btn = $('#podcastImportToggle');
    if (!btn) return;
    var label = localT('music_import_toggle');
    btn.setAttribute('title', label);
    btn.setAttribute('aria-label', label);
}

function syncPodcastImportToggleVisibility(tabId) {
    var btn = $('#podcastImportToggle');
    if (btn) btn.style.display = tabId === 'podcast' ? '' : 'none';
}

function setPodcastImportOpen(open) {
    podcastImportOpen = Boolean(open);
    var area = $('#podcastImportArea');
    var btn = $('#podcastImportToggle');
    if (area) area.classList.toggle('is-collapsed', !podcastImportOpen);
    if (btn) {
        btn.setAttribute('aria-expanded', podcastImportOpen ? 'true' : 'false');
        btn.classList.toggle('expanded', podcastImportOpen);
        syncPodcastImportToggleLabel();
    }
    updateContentMargin();
}

document.addEventListener('DOMContentLoaded', function () {
    // Initialize audio player
    audioPlayer = document.getElementById('audioPlayer');
    applyLocalI18n();
    syncPodcastDiscoveryAvailability();
    syncPodcastImportToggleLabel();
    refreshMusicSources();
    window.addEventListener('ewtv-languagechange', function () {
        applyLocalI18n();
        syncPodcastImportToggleLabel();
        refreshMusicSources();
        syncPodcastSearchScopeUI();
        syncPodcastDiscoveryAvailability();
        renderPodcastList();
        var discoveryGrid = $('#podcastDiscoveryResults');
        if (discoveryGrid && discoveryGrid.style.display !== 'none') {
            renderDiscoveryResults(discoveryResults);
            refreshDiscoveryStatus();
        }
    });
    
    // Back button
    $('#backBtn').addEventListener('click', function () {
        window.location.href = '../index.html';
    });
    
    // Tab switching
    $$('.tab-btn').forEach(function(btn) {
        btn.addEventListener('click', function () {
            var tabId = this.dataset.tab;
            
            // Update tab buttons
            $$('.tab-btn').forEach(function(el) { el.classList.remove('active'); });
            this.classList.add('active');
            
            // Update tab content
            $$('.tab-content').forEach(function(el) { el.classList.remove('active'); });
            $('#' + tabId).classList.add('active');
            
            // Show/hide search box based on tab
            if (tabId === 'podcast') {
                $('#musicSearchBox').style.display = 'none';
                $('#podcastSearchBox').style.display = '';
            } else if (tabId === 'local') {
                $('#musicSearchBox').style.display = 'none';
                $('#podcastSearchBox').style.display = 'none';
            } else {
                $('#musicSearchBox').style.display = '';
                $('#podcastSearchBox').style.display = 'none';
            }
            
            if (tabId === 'podcast') {
                syncPodcastSearchScopeUI();
            } else {
                clearTimeout(discoveryDebounce);
                discoverySeq++;
            }

            // Refresh from Source Control in case settings changed on the home page.
            syncMusicSourceVisibility(tabId);
            if (tabId === 'music') refreshMusicSources();

            // Load music data on first switch if needed
            if (tabId === 'music' && artists.length === 0 && !isLoading) {
                loadArtists();
            }
            
            // Update content margin after tab switch
            syncPodcastImportToggleVisibility(tabId);
            setTimeout(updateContentMargin, 50);
        });
    });
    
    // Local music picker bindings (shared panel pattern)
    var localMusicStatus = document.getElementById('localMusicStatus');
    function setLocalMusicStatus(text) {
        if (localMusicStatus) localMusicStatus.textContent = String(text || '');
    }
    function openLocalMusic(mode) {
        if (!window.LocalMediaAdapters || !window.LocalMediaAdapters.music) {
            setLocalMusicStatus(localT('notLoaded'));
            return;
        }
        setLocalMusicStatus(localT(mode === 'files' ? 'choosingFiles' : 'choosingFolder'));
        window.LocalMediaAdapters.music.open({
            mode: mode,
            onProgress: function (text) { setLocalMusicStatus(text); },
            onEmpty: function () { setLocalMusicStatus(localT('noAudioFiles')); },
            onReady: function (count) { setLocalMusicStatus(localT('songsReady').replace('{n}', String(count))); }
        });
    }
    // Re-open the previously granted folder without showing a picker.
    function restoreLocalMusic() {
        if (!window.LocalMediaAdapters || !window.LocalMediaAdapters.music
            || !window.LocalMediaAdapters.music.restore) {
            setLocalMusicStatus(localT('notLoaded'));
            return;
        }
        setLocalMusicStatus(localT('restoringFolder'));
        window.LocalMediaAdapters.music.restore({
            onProgress: function (text) { setLocalMusicStatus(text); },
            onEmpty: function () { setLocalMusicStatus(localT('noSavedFolder')); },
            onDenied: function () { setLocalMusicStatus(localT('permDenied')); },
            onReady: function (count) { setLocalMusicStatus(localT('songsReady').replace('{n}', String(count))); }
        });
    }
    var localMusicFolderBtn = document.getElementById('localMusicFolderBtn');
    if (localMusicFolderBtn) {
        localMusicFolderBtn.addEventListener('click', function () { openLocalMusic('directory'); });
    }
    var localMusicFilesBtn = document.getElementById('localMusicFilesBtn');
    if (localMusicFilesBtn) {
        localMusicFilesBtn.addEventListener('click', function () { openLocalMusic('files'); });
    }
    var localRestoreBtn = document.getElementById('localRestoreBtn');
    if (localRestoreBtn) {
        localRestoreBtn.addEventListener('click', restoreLocalMusic);
    }

    // ============ PODCAST EVENT HANDLERS ============

    // Toolbar dropdown for the OPML/RSS import panel. Kept inline (not an
    // absolutely positioned popup) so narrow screens never clip its controls.
    var podcastImportToggle = $('#podcastImportToggle');
    if (podcastImportToggle) {
        podcastImportToggle.addEventListener('click', function () {
            setPodcastImportOpen(!podcastImportOpen);
        });
        podcastImportToggle.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            setPodcastImportOpen(!podcastImportOpen);
        });
    }
    
    // OPML import button (file picker - works on desktop/mobile)
    $('#importOpmlBtn').addEventListener('click', function () {
        $('#opmlFileInput').click();
    });
    
    // Paste OPML button - opens modal with paste tab
    $('#pasteOpmlBtn').addEventListener('click', function () {
        showOpmlImportModal('paste');
    });
    
    // OPML Import Modal - tab switching
    $$('.opml-import-tab').forEach(function(tab) {
        tab.addEventListener('click', function () {
            var tabId = this.dataset.opmlTab;
            $$('.opml-import-tab').forEach(function(el) { el.classList.remove('active'); });
            this.classList.add('active');
            $$('.opml-import-panel').forEach(function(el) { el.classList.remove('active'); });
            if (tabId === 'paste') {
                $('#opmlPanelPaste').classList.add('active');
            } else {
                $('#opmlPanelUrl').classList.add('active');
            }
        });
    });
    
    // OPML Import Modal - close
    $('#opmlImportClose').addEventListener('click', function () {
        hideOpmlImportModal();
    });
    
    // OPML Import Modal - click outside to close
    $('#opmlImportOverlay').addEventListener('click', function (e) {
        if (e.target === this) {
            hideOpmlImportModal();
        }
    });
    
    // OPML Paste submit
    $('#opmlPasteSubmit').addEventListener('click', function () {
        var content = $('#opmlTextarea').value.trim();
        if (!content) {
            showToast(localT('music_opml_paste_empty'), 'warning');
            return;
        }
        parseOpml(content);
        hideOpmlImportModal();
        $('#opmlTextarea').value = '';
    });
    
    // OPML URL submit
    $('#opmlUrlSubmit').addEventListener('click', function () {
        var url = $('#opmlUrlInput').value.trim();
        if (!url) {
            showToast(localT('music_opml_url_empty'), 'warning');
            return;
        }
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = 'https://' + url;
        }
        fetchOpmlFromUrl(url);
    });
    
    // OPML URL input enter key
    $('#opmlUrlInput').addEventListener('keypress', function (e) {
        if (e.key === 'Enter' || e.which === 13) {
            $('#opmlUrlSubmit').click();
        }
    });
    
    // OPML file selected
    $('#opmlFileInput').addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        
        var reader = new FileReader();
        reader.onload = function (event) {
            var content = event.target.result;
            parseOpml(content);
            // Reset file input
            $('#opmlFileInput').value = '';
        };
        reader.readAsText(file);
    });
    
    // Add RSS feed
    $('#addRssBtn').addEventListener('click', function () {
        addRssFeed();
    });
    
    $('#rssUrlInput').addEventListener('keypress', function (e) {
        if (e.key === 'Enter' || e.which === 13) {
            addRssFeed();
        }
    });
    
    // Export OPML
    $('#exportOpmlBtn').addEventListener('click', function () {
        exportOpml();
    });
    
    // Clear all podcasts
    $('#clearPodcastsBtn').addEventListener('click', function () {
        showConfirm(localT('music_clear_confirm'), function () {
            podcastSubscriptions = [];
            savePodcastSubscriptions();
            renderPodcastList();
            showToast(localT('music_cleared'), 'success');
        }, true);
    });
    
    // Confirm modal buttons
    $('#confirmOk').addEventListener('click', function () {
        if (confirmCallback) {
            confirmCallback();
        }
        hideConfirm();
    });
    
    $('#confirmCancel').addEventListener('click', function () {
        hideConfirm();
    });
    
    // Remove individual podcast (delegated for both touch/click and keyboard)
    function removePodcastByFeed(feedUrl) {
        if (!feedUrl) return;
        // Prefer the shared helper so a removal reads the latest stored list
        // (another tab may have imported feeds since this page loaded) instead
        // of overwriting it with a stale in-memory copy.
        if (typeof SourceConfig !== 'undefined' &&
            typeof SourceConfig.removePodcastSubscription === 'function') {
            SourceConfig.removePodcastSubscription(feedUrl);
            loadPodcastSubscriptions();
        } else {
            var key = normalizeFeedUrl(feedUrl);
            podcastSubscriptions = podcastSubscriptions.filter(function (p) {
                return normalizeFeedUrl(p.feedUrl) !== key;
            });
            savePodcastSubscriptions();
        }
        renderPodcastList();
    }
    $('#podcastGrid').addEventListener('click', function (e) {
        var removeBtn = e.target.closest('.podcast-remove');
        if (!removeBtn) return;
        e.stopPropagation();
        e.preventDefault();
        removePodcastByFeed(removeBtn.dataset.feed);
    });
    $('#podcastGrid').addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var removeBtn = e.target.closest('.podcast-remove');
        if (!removeBtn) return;
        e.stopPropagation();
        e.preventDefault();
        removePodcastByFeed(removeBtn.dataset.feed);
    });
    
    // ============ MUSIC EVENT HANDLERS ============
    
    // Menu button - toggle sidebar (if exists)
    var menuBtn = $('#menuBtn');
    if (menuBtn) {
        menuBtn.addEventListener('click', function () {
            toggleSidebar();
        });
    }
    
    // Toggle sidebar button
    $('#toggleSidebar').addEventListener('click', function () {
        toggleSidebar();
    });

    // Source dropdown (Theater-style): always visible, even for one source
    var sourceSelect = $('#musicSourceSelect');
    if (sourceSelect) {
        sourceSelect.addEventListener('change', function () {
            currentProvider = this.value;
            currentFilter = { type: 'all', value: '-1' };
            pageNum = 1;
            hasMore = true;
            artists = [];
            isLoading = false;
            artistRequestSeq++;
            clearArtistGrid();
            renderCategoryList();
            loadArtists();
        });
    }

    function toggleSidebar() {
        if (window.innerWidth <= 768) {
            $('#sidebar').classList.toggle('show-mobile');
        } else {
            $('#sidebar').classList.toggle('collapsed');
            $('#mainContent').classList.toggle('expanded');
        }
    }
    
    // Category selection
    $('#categoryList').addEventListener('click', function (e) {
        var item = e.target.closest('.category-item');
        if (!item || isLoading) return;
        
        $$('.category-item').forEach(function(el) { el.classList.remove('active'); });
        item.classList.add('active');
        
        currentFilter = {
            type: item.dataset.type,
            value: item.dataset.value
        };
        // Reset pagination
        pageNum = 1;
        hasMore = true;
        artists = [];
        artistRequestSeq++;
        clearArtistGrid();
        
        // Load artists with new filter
        loadArtists();
    });
    
    // Search functionality
    $('#searchInput').addEventListener('keypress', function (e) {
        if (e.key === 'Enter' || e.which === 13) {
            performSearch();
        }
    });
    
    $('#searchBtn').addEventListener('click', function () {
        performSearch();
    });
    
    // Infinite scroll - listen on main content area scroll
    $('#mainContent').addEventListener('scroll', function () {
        var scrollTop = this.scrollTop;
        var scrollHeight = this.scrollHeight;
        var clientHeight = this.clientHeight;
        
        // Trigger when user scrolls near bottom (100px before end)
        if (scrollTop + clientHeight >= scrollHeight - 100) {
            if (!isLoading && hasMore && !isSearchMode) {
                loadMoreArtists();
            }
        }
    });
    
    // Player controls
    initPlayerControls();
    
    // Unified podcast search: local subscriptions or online discovery.
    $$('.podcast-mode-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var scope = this.getAttribute('data-podcast-scope');
            if (scope === 'online' && !podcastDiscoveryEnabled()) {
                setDiscoveryStatus('music_discover_disabled');
                return;
            }
            setPodcastSearchScope(scope);
        });
    });

    $('#podcastSearchInput').addEventListener('keypress', function (e) {
        if (e.key === 'Enter' || e.which === 13) {
            e.preventDefault();
            clearTimeout(discoveryDebounce);
            if (podcastSearchScope === 'online') runPodcastDiscovery();
            else performPodcastSearch();
        }
    });
    
    $('#podcastSearchBtn').addEventListener('click', function () {
        clearTimeout(discoveryDebounce);
        if (podcastSearchScope === 'online') runPodcastDiscovery();
        else performPodcastSearch();
    });

    $('#podcastSearchInput').addEventListener('input', function () {
        if (podcastSearchScope !== 'online') return;
        clearTimeout(discoveryDebounce);
        discoveryDebounce = setTimeout(runPodcastDiscovery, 500);
    });

    $('#podcastDiscoveryResults').addEventListener('click', function (e) {
        var btn = e.target.closest('.discovery-add-btn');
        if (btn) addDiscoveredPodcast(btn);
    });
    
    // ============ INITIAL LOAD ============
    
    // Load podcast subscriptions from localStorage
    loadPodcastSubscriptions();
    renderPodcastList();

    // Keep the podcast page in sync when Source Control imports or removes
    // feeds in another tab (both share the podcast_subscriptions key).
    window.addEventListener('storage', function (e) {
        if (e.key !== PODCAST_STORAGE_KEY) return;
        loadPodcastSubscriptions();
        renderPodcastList();
    });
    
    // Show podcast search box, hide music search box (default tab is podcast)
    $('#podcastSearchBox').style.display = '';
    $('#musicSearchBox').style.display = 'none';
    syncPodcastSearchScopeUI();

    // Desktop keeps the import panel open; mobile starts collapsed so the
    // subscription grid gets the limited vertical space. Crossing the breakpoint
    // reapplies that default, while ordinary resize events do not override the
    // user's manual choice.
    var podcastImportMq = window.matchMedia('(max-width: 768px)');
    setPodcastImportOpen(!podcastImportMq.matches);
    syncPodcastImportToggleVisibility('podcast');
    function handlePodcastImportBreakpoint(e) {
        setPodcastImportOpen(!e.matches);
    }
    if (podcastImportMq.addEventListener) {
        podcastImportMq.addEventListener('change', handlePodcastImportBreakpoint);
    } else if (podcastImportMq.addListener) {
        podcastImportMq.addListener(handlePodcastImportBreakpoint);
    }

    // Dynamic margin-top for tab-content-wrapper based on header height
    updateContentMargin();
    window.addEventListener('resize', updateContentMargin);

    // Column count changes with width, so re-measure the masonry spans once
    // resizing settles.
    var masonryResizeTimer;
    window.addEventListener('resize', function () {
        clearTimeout(masonryResizeTimer);
        masonryResizeTimer = setTimeout(function () {
            var grid = $('#podcastDiscoveryResults');
            if (!grid || grid.style.display === 'none') return;
            if (grid.querySelectorAll('.discovery-card').length) layoutDiscoveryMasonry();
        }, 150);
    });
});

// ============ TOAST & CONFIRM FUNCTIONS ============

var toastIcons = {
    success: 'fa-check-circle',
    error: 'fa-times-circle',
    warning: 'fa-exclamation-circle',
    info: 'fa-info-circle'
};

var toastTitles = {
    success: 'Success',
    error: 'Error',
    warning: 'Warning',
    info: 'Info'
};

function showToast(message, type, duration) {
    type = type || 'info';
    duration = duration || 3000;
    
    var iconClass = toastIcons[type] || toastIcons.info;
    var titleText = toastTitles[type] || toastTitles.info;
    
    var toastHtml = '<div class="toast ' + type + '">';
    toastHtml += '  <div class="toast-icon"><i class="fas ' + iconClass + '"></i></div>';
    toastHtml += '  <div class="toast-body">';
    toastHtml += '    <div class="toast-title">' + titleText + '</div>';
    toastHtml += '    <div class="toast-text">' + escapeHtml(message) + '</div>';
    toastHtml += '  </div>';
    toastHtml += '  <button class="toast-close" onclick="dismissToast(this)"><i class="fas fa-times"></i></button>';
    toastHtml += '</div>';
    
    var toastEl = document.createElement('div');
    toastEl.innerHTML = toastHtml;
    var toast = toastEl.firstElementChild;
    $('#toastContainer').appendChild(toast);
    
    // Auto dismiss
    setTimeout(function () {
        dismissToast(toast.querySelector('.toast-close'));
    }, duration);
}

function dismissToast(closeBtn) {
    var toast = closeBtn.closest('.toast');
    if (toast.classList.contains('toast-exit')) return;
    toast.classList.add('toast-exit');
    setTimeout(function () {
        toast.remove();
    }, 300);
}

var confirmCallback = null;

function showConfirm(message, onConfirm, isDanger) {
    isDanger = isDanger || false;
    confirmCallback = onConfirm;
    
    $('#confirmMessage').textContent = message;
    
    if (isDanger) {
        $('#confirmIcon').classList.add('danger');
        $('#confirmOk').classList.add('danger');
        $('#confirmIcon i').classList.remove('fa-exclamation-triangle');
        $('#confirmIcon i').classList.add('fa-trash-alt');
    } else {
        $('#confirmIcon').classList.remove('danger');
        $('#confirmOk').classList.remove('danger');
        $('#confirmIcon i').classList.remove('fa-trash-alt');
        $('#confirmIcon i').classList.add('fa-exclamation-triangle');
    }
    
    $('#confirmOverlay').classList.add('show');
}

function hideConfirm() {
    $('#confirmOverlay').classList.remove('show');
    confirmCallback = null;
}

// ============ PODCAST FUNCTIONS ============

function loadPodcastSubscriptions() {
    try {
        var stored = localStorage.getItem(PODCAST_STORAGE_KEY);
        var parsed = stored ? JSON.parse(stored) : [];
        podcastSubscriptions = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        podcastSubscriptions = [];
    }
}

function savePodcastSubscriptions() {
    try {
        localStorage.setItem(PODCAST_STORAGE_KEY, JSON.stringify(podcastSubscriptions));
    } catch (e) {
        console.error('Failed to save podcast subscriptions:', e);
    }
}

// Commit new subscriptions against the latest stored list so concurrent edits
// in Source Control or another Music tab are preserved.
function commitPodcastAdditions(newPodcasts) {
    if (!newPodcasts || !newPodcasts.length) return [];
    if (typeof SourceConfig !== 'undefined' &&
        typeof SourceConfig.addPodcastSubscriptions === 'function') {
        var added = SourceConfig.addPodcastSubscriptions(newPodcasts);
        loadPodcastSubscriptions();
        return added;
    }
    podcastSubscriptions = podcastSubscriptions.concat(newPodcasts);
    savePodcastSubscriptions();
    return newPodcasts;
}

// Patch metadata of one subscription from the latest stored list so a slow RSS
// metadata fetch cannot overwrite feeds imported by another tab meanwhile.
function applyPodcastInfo(feedUrl, patch) {
    if (typeof SourceConfig !== 'undefined' &&
        typeof SourceConfig.updatePodcastInfo === 'function') {
        if (SourceConfig.updatePodcastInfo(feedUrl, patch)) {
            loadPodcastSubscriptions();
            renderPodcastList();
        }
        return;
    }
    var idx = podcastSubscriptions.findIndex(function (p) { return p.feedUrl === feedUrl; });
    if (idx !== -1) {
        Object.keys(patch).forEach(function (k) { podcastSubscriptions[idx][k] = patch[k]; });
        savePodcastSubscriptions();
        renderPodcastList();
    }
}

function parseOpml(xmlContent) {
    try {
        var parser = new DOMParser();
        var doc = parser.parseFromString(xmlContent, 'text/xml');
        // OPML `type` is optional and XML attribute names are case-sensitive;
        // accept any outline carrying a feed URL, matching Source Control's
        // importer so untyped or lowercase variants are not silently dropped.
        var outlines = [].filter.call(doc.querySelectorAll('outline'), function(outline) {
            return outline.hasAttribute('xmlUrl') || outline.hasAttribute('xmlurl') ||
                outline.hasAttribute('url') || outline.hasAttribute('htmlUrl') ||
                outline.getAttribute('type') === 'rss' || outline.getAttribute('type') === 'link';
        });
        
        var newPodcasts = [];
        // Dedupe with the same normalized key used by Source Control / discovery
        // so case or trailing-slash variants cannot create duplicate rows, and
        // repeated outlines inside one OPML file are collapsed too.
        var seen = {};
        podcastSubscriptions.forEach(function (p) {
            seen[normalizeFeedUrl(p.feedUrl)] = true;
        });
        outlines.forEach(function (outline) {
            var text = outline.getAttribute('text') || outline.getAttribute('title') || '';
            var xmlUrl = (outline.getAttribute('xmlUrl') || outline.getAttribute('xmlurl') ||
                outline.getAttribute('url') || outline.getAttribute('htmlUrl') || '').trim();
            var category = outline.parentElement && outline.parentElement.getAttribute('text') 
                ? outline.parentElement.getAttribute('text') : '';
            
            if (xmlUrl) {
                var key = normalizeFeedUrl(xmlUrl);
                if (!seen[key]) {
                    seen[key] = true;
                    newPodcasts.push({
                        name: text,
                        feedUrl: xmlUrl,
                        category: category,
                        imageUrl: ''
                    });
                }
            }
        });
        
        var added = commitPodcastAdditions(newPodcasts);
        if (added.length > 0) {
            renderPodcastList();
            // Fetch podcast details (cover images) in background
            added.forEach(function (podcast) {
                fetchPodcastInfo(podcast);
            });
        }
        
        if (added.length === 0 && outlines.length > 0) {
            showToast(localT('music_opml_all_exists'), 'warning');
        } else if (outlines.length === 0) {
            showToast(localT('music_opml_no_feeds'), 'warning');
        } else {
            showToast(localT('music_opml_imported').replace('{n}', String(added.length)), 'success');
        }
    } catch (e) {
        console.error('Failed to parse OPML:', e);
        showToast(localT('music_opml_parse_failed'), 'error');
    }
}

function addRssFeed() {
    var url = $('#rssUrlInput').value.trim();
    if (!url) {
        showToast(localT('music_rss_required'), 'warning');
        return;
    }
    
    // Auto-prepend https:// if missing
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }
    
    // Validate URL format using URL constructor
    try {
        var urlObj = new URL(url);
        // Must have a valid hostname with at least one dot (not just a single word)
        if (!urlObj.hostname || urlObj.hostname.indexOf('.') === -1) {
            showToast(localT('music_url_invalid_example'), 'error');
            return;
        }
        // Must use http or https protocol
        if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
            showToast(localT('music_url_scheme_invalid'), 'error');
            return;
        }
    } catch (e) {
        showToast(localT('music_url_invalid'), 'error');
        return;
    }
    
    // Check if already subscribed (normalized, matching OPML and Source Control)
    var exists = podcastSubscriptions.some(function (p) {
        return normalizeFeedUrl(p.feedUrl) === normalizeFeedUrl(url);
    });
    if (exists) {
        showToast(localT('music_podcast_exists'), 'warning');
        return;
    }
    
    var podcast = {
        name: 'Loading...', // Internal sentinel; rendered via localT('music_loading')
        feedUrl: url,
        category: '',
        imageUrl: ''
    };
    
    var added = commitPodcastAdditions([podcast]);
    if (!added.length) {
        showToast(localT('music_podcast_exists'), 'warning');
        return;
    }
    renderPodcastList();
    $('#rssUrlInput').value = '';
    
    showToast(localT('music_podcast_adding'), 'info');
    
    // Fetch podcast details
    fetchPodcastInfo(added[0]);
}

function extractPodcastImage(channel, xmlText) {
    var imageUrl = '';
    
    // Method 1: Find <image> child element and extract <url> text
    var imageEl = channel.querySelector('image');
    if (imageEl) {
        var urlEl = imageEl.querySelector('url');
        if (urlEl) {
            imageUrl = urlEl.textContent;
        }
    }
    
    // Method 2: itunes:image href attribute
    if (!imageUrl) {
        // Escape the namespace colon so this is a valid CSS selector (same as podcast.js).
        var itunesImage = channel.querySelector('itunes\\:image');
        if (itunesImage) {
            imageUrl = itunesImage.getAttribute('href') || '';
        }
    }
    
    // Method 3: Check all children for itunes:image (namespaced)
    if (!imageUrl) {
        Array.prototype.forEach.call(channel.children, function (child) {
            if (child.tagName && child.tagName.toLowerCase().indexOf('itunes:image') !== -1) {
                imageUrl = child.getAttribute('href') || '';
            }
        });
    }
    
    // Method 4: Regex fallback - extract from raw XML text
    if (!imageUrl && xmlText) {
        // Try <url>...</url> inside <image> block
        var urlMatch = xmlText.match(/<image[^>]*>[\s\S]*?<url>\s*(.*?)\s*<\/url>/i);
        if (urlMatch && urlMatch[1]) {
            imageUrl = urlMatch[1];
        }
        // Try itunes:image href
        if (!imageUrl) {
            var itunesMatch = xmlText.match(/<itunes:image\s+href=["']([^"']+)["']/i);
            if (itunesMatch && itunesMatch[1]) {
                imageUrl = itunesMatch[1];
            }
        }
    }
    
    return imageUrl;
}

function fetchPodcastInfo(podcast) {
    var apiUrl = podcast.feedUrl;
    
    fetchWithProxy(apiUrl)
        .then(function(xmlText) {
            try {
                var parser = new DOMParser();
                var doc = parser.parseFromString(xmlText, 'text/xml');
                var channel = doc.querySelector('channel');
                var title = channel.querySelector('title').textContent || podcast.name;
                var image = extractPodcastImage(channel, xmlText);

                // Update the podcast info from the latest stored list
                applyPodcastInfo(podcast.feedUrl, { name: title, imageUrl: image });
            } catch (e) {
                console.error('Failed to parse podcast info:', e);
            }
        })
        .catch(function() {
            // Failed to fetch - update name to show it's unavailable
            var idx = podcastSubscriptions.findIndex(function (p) {
                return normalizeFeedUrl(p.feedUrl) === normalizeFeedUrl(podcast.feedUrl);
            });
            if (idx !== -1 && isLoadingPodcast(podcastSubscriptions[idx])) {
                // Extract domain name as fallback display
                var fallbackName;
                try {
                    fallbackName = new URL(podcast.feedUrl).hostname;
                } catch (e) {
                    fallbackName = localT('play_unknown_podcast');
                }
                applyPodcastInfo(podcast.feedUrl, { name: fallbackName });
                showToast(localT('music_podcast_details_failed').replace('{n}', fallbackName), 'error', 5000);
            }
            console.error('Failed to fetch podcast info for:', podcast.feedUrl);
        });
}

function normalizeFeedUrl(url) {
    return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

function isPodcastSubscribed(feedUrl) {
    var key = normalizeFeedUrl(feedUrl);
    return !!key && podcastSubscriptions.some(function (p) {
        return normalizeFeedUrl(p.feedUrl) === key;
    });
}

function setDiscoveryStatus(key, count) {
    discoveryStatusKey = key;
    discoveryStatusCount = (count === undefined || count === null) ? null : count;
    var text = localT(key);
    if (discoveryStatusCount !== null) text = text.replace('{n}', String(discoveryStatusCount));
    var el = $('#podcastDiscoveryStatus');
    if (el) el.textContent = text;
}

function refreshDiscoveryStatus() {
    if (discoveryStatusKey) setDiscoveryStatus(discoveryStatusKey, discoveryStatusCount);
}

function setDiscoveryOpen(open) {
    var tab = $('#podcast');
    if (tab) tab.classList.toggle('discovery-open', !!open);
}

function updatePodcastSearchPlaceholder() {
    var input = $('#podcastSearchInput');
    if (!input) return;
    var key = podcastSearchScope === 'online' ? 'music_discover_placeholder' : 'music_search_podcasts';
    // Keep the translation attribute in sync so the global translator cannot
    // restore the local-scope placeholder after a language switch.
    input.setAttribute('data-i18n-placeholder', key);
    input.setAttribute('placeholder', localT(key));
}

function podcastDiscoveryEnabled() {
    return !window.PodcastDiscovery ||
        !window.PodcastDiscovery.getSettings ||
        window.PodcastDiscovery.getSettings().enabled;
}

function syncPodcastDiscoveryAvailability() {
    var onlineBtn = document.querySelector('.podcast-mode-btn[data-podcast-scope="online"]');
    var enabled = podcastDiscoveryEnabled();
    if (onlineBtn) onlineBtn.disabled = !enabled;
    if (!enabled && podcastSearchScope === 'online') {
        setPodcastSearchScope('local');
        setDiscoveryStatus('music_discover_disabled');
    }
}

function syncPodcastSearchScopeUI() {
    var tab = $('#podcast');
    if (tab) {
        tab.classList.toggle('scope-local', podcastSearchScope === 'local');
        tab.classList.toggle('scope-online', podcastSearchScope === 'online');
    }
    $$('.podcast-mode-btn').forEach(function (btn) {
        var active = btn.getAttribute('data-podcast-scope') === podcastSearchScope;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    updatePodcastSearchPlaceholder();
}

function setPodcastSearchScope(scope) {
    podcastSearchScope = scope === 'online' ? 'online' : 'local';
    clearTimeout(discoveryDebounce);
    discoverySeq++;
    discoveryResults = [];
    discoveryStatusKey = '';
    discoveryStatusCount = null;

    var grid = $('#podcastDiscoveryResults');
    if (grid) {
        grid.innerHTML = '';
        grid.style.display = 'none';
    }
    var input = $('#podcastSearchInput');
    if (input) input.value = '';

    setDiscoveryOpen(false);
    setDiscoveryStatus('music_discover_hint');
    syncPodcastSearchScopeUI();
    if (podcastSearchScope === 'local') renderPodcastList();
}

function renderDiscoveryResults(results) {
    if (podcastSearchScope !== 'online') return;
    discoveryResults = Array.isArray(results) ? results : [];
    var grid = $('#podcastDiscoveryResults');
    if (!grid) return;
    setDiscoveryOpen(true);

    if (discoveryResults.length === 0) {
        grid.innerHTML = '<div class="podcast-empty"><i class="fas fa-search"></i><h3>' +
            localT('music_discover_empty') + '</h3></div>';
        grid.style.display = '';
        return;
    }

    var html = '';
    discoveryResults.forEach(function (result) {
        var art = /^https?:\/\//i.test(result.imageUrl || '')
            ? result.imageUrl : '../images/noimage.jpeg';
        var subscribed = isPodcastSubscribed(result.feedUrl);
        html += '<div class="card-item discovery-card">';
        html += '  <img class="card-image" src="' + escapeHtml(art) + '" alt="' + escapeHtml(result.name) +
            '" onerror="this.src=\'../images/noimage.jpeg\'">';
        html += '  <div class="card-info">';
        var subtitle = escapeHtml(result.artist) +
            (result.episodes ? ' · ' + localT('music_discover_episodes').replace('{n}', String(result.episodes)) : '');
        if (result.category) {
            html += '    <div class="card-type" title="' + escapeHtml(result.category) + '">' + escapeHtml(result.category) + '</div>';
        }
        html += '    <div class="card-title" title="' + escapeHtml(result.name) + '">' + escapeHtml(result.name) + '</div>';
        html += '    <div class="card-subtitle" title="' + subtitle + '">' + subtitle + '</div>';
        html += '    <button type="button" class="discovery-add-btn" data-feed="' + escapeHtml(result.feedUrl) +
            '" data-name="' + escapeHtml(result.name) + '" data-art="' + escapeHtml(art) +
            '" data-category="' + escapeHtml(result.category) + '"' + (subscribed ? ' disabled' : '') + '>' +
            localT(subscribed ? 'music_discover_added' : 'music_discover_add') + '</button>';
        html += '  </div>';
        html += '</div>';
    });
    grid.innerHTML = html;
    grid.style.display = '';
    layoutDiscoveryMasonry();
}

// Discovery cards use a CSS Grid masonry layout: each row is a small fixed unit
// and each card spans enough rows for its content. A short measurement pass
// restores auto rows so long text cannot hide the Add button behind a clipped
// card; the measured height is then converted to a row span.
function layoutDiscoveryMasonry() {
    var grid = $('#podcastDiscoveryResults');
    if (!grid || !grid.querySelectorAll || !window.getComputedStyle) return;
    var cards = grid.querySelectorAll('.discovery-card');
    if (!cards.length) return;

    grid.classList.add('masonry-measure');
    var heights = [];
    for (var i = 0; i < cards.length; i++) {
        heights.push(cards[i].getBoundingClientRect().height);
    }
    grid.classList.remove('masonry-measure');

    var style = window.getComputedStyle(grid);
    var row = parseFloat(style.gridAutoRows) || 8;
    var gap = parseFloat(style.rowGap) || 24;
    for (var j = 0; j < cards.length; j++) {
        cards[j].style.gridRowEnd = 'span ' + Math.max(1, Math.ceil((heights[j] + gap) / (row + gap)));
    }
}

function runPodcastDiscovery() {
    if (podcastSearchScope !== 'online') return;
    var input = $('#podcastSearchInput');
    var grid = $('#podcastDiscoveryResults');
    if (!input || !grid) return;

    if (!podcastDiscoveryEnabled()) {
        discoverySeq++;
        discoveryResults = [];
        grid.style.display = 'none';
        setDiscoveryOpen(false);
        setDiscoveryStatus('music_discover_disabled');
        return;
    }

    var query = input.value.trim();
    if (query.length < 2) {
        discoverySeq++;
        discoveryResults = [];
        grid.style.display = 'none';
        setDiscoveryOpen(false);
        setDiscoveryStatus('music_discover_short');
        return;
    }

    var seq = ++discoverySeq;
    var lang = (typeof window.getCurrentLanguage === 'function') ? window.getCurrentLanguage() : 'en';
    var pdSettings = (window.PodcastDiscovery && window.PodcastDiscovery.getSettings)
        ? window.PodcastDiscovery.getSettings()
        : { country: '', limit: 50 };
    var cacheKey = 'apple|' + (pdSettings.country || 'auto') + '|' + pdSettings.limit + '|' + lang + '|' + query.toLowerCase();
    if (discoveryCache[cacheKey]) {
        renderDiscoveryResults(discoveryCache[cacheKey]);
        setDiscoveryStatus('music_discover_found', discoveryResults.length);
        return;
    }

    setDiscoveryStatus('music_discover_searching');
    grid.style.display = 'none';
    setDiscoveryOpen(false);
    if (typeof window.PodcastDiscovery === 'undefined') {
        setDiscoveryOpen(false);
        setDiscoveryStatus('music_discover_failed');
        return;
    }

    window.PodcastDiscovery.search(query, lang).then(function (results) {
        if (seq !== discoverySeq) return;
        discoveryCache[cacheKey] = results;
        renderDiscoveryResults(results);
        setDiscoveryStatus('music_discover_found', results.length);
    }).catch(function () {
        if (seq !== discoverySeq) return;
        discoveryResults = [];
        grid.style.display = 'none';
        setDiscoveryOpen(false);
        setDiscoveryStatus('music_discover_failed');
    });
}

function addDiscoveredPodcast(btn) {
    var feedUrl = btn.getAttribute('data-feed');
    if (!feedUrl) return;
    if (isPodcastSubscribed(feedUrl)) {
        showToast(localT('music_podcast_exists'), 'warning');
        btn.disabled = true;
        btn.textContent = localT('music_discover_added');
        return;
    }

    var podcast = {
        name: btn.getAttribute('data-name') || localT('play_unknown_podcast'),
        feedUrl: feedUrl,
        category: btn.getAttribute('data-category') || '',
        imageUrl: btn.getAttribute('data-art') || ''
    };
    var added = commitPodcastAdditions([podcast]);
    if (!added.length) {
        showToast(localT('music_podcast_exists'), 'warning');
        btn.disabled = true;
        btn.textContent = localT('music_discover_added');
        return;
    }
    renderPodcastList();
    showToast(localT('music_discover_added_toast'), 'success');
    btn.disabled = true;
    btn.textContent = localT('music_discover_added');
    // Refresh title/artwork from the real RSS feed when it is reachable.
    fetchPodcastInfo(added[0]);
}

function renderPodcastList() {
    if (podcastSubscriptions.length === 0) {
        $('#podcastGrid').innerHTML = '';
        $('#podcastEmpty').style.display = '';
        $('#podcastGrid').style.display = 'none';
        $('#podcastActions').style.display = 'none';
        return;
    }
    
    $('#podcastEmpty').style.display = 'none';
    $('#podcastGrid').style.display = '';
    $('#podcastActions').style.display = '';
    
    var html = '';
    podcastSubscriptions.forEach(function (podcast) {
        var imgSrc = podcast.imageUrl || '../images/noimage.jpeg';
        var isLoading = isLoadingPodcast(podcast);
        var displayName = isLoading ? localT('music_loading') : podcast.name;
        html += '<a href="../catalogues/podcastplay.html?feed=' + encodeURIComponent(podcast.feedUrl) + '" class="card-item' + (isLoading ? ' loading' : '') + '">';
        html += '  <img class="card-image" src="' + imgSrc + '" alt="' + escapeHtml(displayName) + '" onerror="this.src=\'../images/noimage.jpeg\'">';
        html += '  <div class="card-overlay"></div>';
        html += '  <div class="card-play-icon"><i class="fas fa-play"></i></div>';
        html += '  <div class="card-info">';
        if (podcast.category) {
            html += '    <div class="card-type">' + escapeHtml(podcast.category) + '</div>';
        }
        html += '    <div class="card-title">' + (isLoading ? '<i class="fas fa-spinner fa-spin" style="margin-right:6px;color:#a3001b;"></i>' : '') + escapeHtml(displayName) + '</div>';
        html += '  </div>';
        html += '  <div class="podcast-remove" role="button" tabindex="0" aria-label="' + escapeHtml(localT('settings_proxy_delete')) + '" data-feed="' + escapeHtml(podcast.feedUrl) + '"><i class="fas fa-times"></i></div>';
        html += '</a>';
    });
    
    $('#podcastGrid').innerHTML = html;
}

function performPodcastSearch() {
    var query = $('#podcastSearchInput').value.trim().toLowerCase();
    
    if (!query) {
        // If search is empty, show all podcasts
        renderPodcastList();
        return;
    }
    
    // Filter podcasts by name
    var filtered = podcastSubscriptions.filter(function (p) {
        return p.name.toLowerCase().indexOf(query) !== -1;
    });
    
    if (filtered.length === 0) {
        $('#podcastGrid').innerHTML = '<div class="podcast-empty"><i class="fas fa-search"></i><h3>' + localT('music_no_results') + '</h3><p>' + localT('music_search_no_podcasts').replace('{n}', escapeHtml(query)) + '</p></div>';
        $('#podcastGrid').style.display = '';
        $('#podcastEmpty').style.display = 'none';
        return;
    }
    
    // Render filtered list
    var html = '';
    filtered.forEach(function (podcast) {
        var imgSrc = podcast.imageUrl || '../images/noimage.jpeg';
        var isLoading = isLoadingPodcast(podcast);
        var displayName = isLoading ? localT('music_loading') : podcast.name;
        html += '<a href="../catalogues/podcastplay.html?feed=' + encodeURIComponent(podcast.feedUrl) + '" class="card-item' + (isLoading ? ' loading' : '') + '">';
        html += '  <img class="card-image" src="' + imgSrc + '" alt="' + escapeHtml(displayName) + '" onerror="this.src=\'../images/noimage.jpeg\'">';
        html += '  <div class="card-overlay"></div>';
        html += '  <div class="card-play-icon"><i class="fas fa-play"></i></div>';
        html += '  <div class="card-info">';
        if (podcast.category) {
            html += '    <div class="card-type">' + escapeHtml(podcast.category) + '</div>';
        }
        html += '    <div class="card-title">' + (isLoading ? '<i class="fas fa-spinner fa-spin" style="margin-right:6px;color:#a3001b;"></i>' : '') + escapeHtml(displayName) + '</div>';
        html += '  </div>';
        html += '  <div class="podcast-remove" role="button" tabindex="0" aria-label="' + escapeHtml(localT('settings_proxy_delete')) + '" data-feed="' + escapeHtml(podcast.feedUrl) + '"><i class="fas fa-times"></i></div>';
        html += '</a>';
    });
    
    $('#podcastGrid').innerHTML = html;
}

function exportOpml() {
    if (podcastSubscriptions.length === 0) {
        showToast(localT('music_export_empty'), 'warning');
        return;
    }
    
    var xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<opml version="1.0">\n';
    xml += '  <head>\n';
    xml += '    <title>Podcast Subscriptions</title>\n';
    xml += '  </head>\n';
    xml += '  <body>\n';
    
    // Group by category
    var categories = {};
    podcastSubscriptions.forEach(function (podcast) {
        var cat = podcast.category || 'Uncategorized';
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push(podcast);
    });
    
    Object.keys(categories).forEach(function (cat) {
        xml += '    <outline text="' + escapeXml(cat) + '">\n';
        categories[cat].forEach(function (podcast) {
            xml += '      <outline type="rss" text="' + escapeXml(podcast.name) + '" xmlUrl="' + escapeXml(podcast.feedUrl) + '" />\n';
        });
        xml += '    </outline>\n';
    });
    
    xml += '  </body>\n';
    xml += '</opml>';
    
    var blob = new Blob([xml], { type: 'text/xml' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'podcast-subscriptions.opml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function escapeHtml(text) {
    if (!text) return '';
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(text));
    return div.innerHTML;
}

function escapeXml(text) {
    if (!text) return '';
    var result = text.replace(/&/g, '\x26amp;');
    result = result.replace(/</g, '\x26lt;');
    result = result.replace(/>/g, '\x26gt;');
    result = result.replace(/"/g, '\x26quot;');
    result = result.replace(/'/g, '\x26apos;');
    return result;
}

// ============ OPML IMPORT MODAL FUNCTIONS ============

function showOpmlImportModal(tab) {
    tab = tab || 'paste';
    
    // Reset state
    $('#opmlTextarea').value = '';
    $('#opmlUrlInput').value = '';
    
    // Set active tab
    $$('.opml-import-tab').forEach(function(el) { el.classList.remove('active'); });
    $$('.opml-import-panel').forEach(function(el) { el.classList.remove('active'); });
    
    if (tab === 'url') {
        $('#opmlTabUrl').classList.add('active');
        $('#opmlPanelUrl').classList.add('active');
    } else {
        $('#opmlTabPaste').classList.add('active');
        $('#opmlPanelPaste').classList.add('active');
    }
    
    // Show modal
    $('#opmlImportOverlay').classList.add('show');
}

function hideOpmlImportModal() {
    $('#opmlImportOverlay').classList.remove('show');
}

function fetchOpmlFromUrl(url) {
    var btn = $('#opmlUrlSubmit');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + localT('music_fetching');
    
    fetchWithProxy(url)
        .then(function(data) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-download"></i> ' + localT('music_opml_url_import');

            if (data && data.trim()) {
                parseOpml(data);
                hideOpmlImportModal();
                $('#opmlUrlInput').value = '';
            } else {
                showToast(localT('music_opml_fetch_empty'), 'warning');
            }
        })
        .catch(function() {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-download"></i> ' + localT('music_opml_url_import');
            showToast(localT('music_opml_fetch_failed'), 'error');
        });
}

// ============ MUSIC FUNCTIONS ============

function initPlayerControls() {
    // Play/Pause button
    $('#playPauseBtn').addEventListener('click', function () {
        if (isPlaying) {
            audioPlayer.pause();
            isPlaying = false;
            $('#playIcon').classList.remove('fa-pause');
            $('#playIcon').classList.add('fa-play');
        } else {
            audioPlayer.play();
            isPlaying = true;
            $('#playIcon').classList.remove('fa-play');
            $('#playIcon').classList.add('fa-pause');
        }
    });
    
    // Previous button
    $('#prevBtn').addEventListener('click', function () {
        if (currentSongIndex > 0) {
            playSong(currentSongIndex - 1);
        }
    });
    
    // Next button
    $('#nextBtn').addEventListener('click', function () {
        if (currentSongIndex < currentPlaylist.length - 1) {
            playSong(currentSongIndex + 1);
        }
    });
    
    // Close player button
    $('#closePlayerBtn').addEventListener('click', function () {
        audioPlayer.pause();
        isPlaying = false;
        $('#bottomPlayer').classList.remove('show');
        $('#mainContent').classList.remove('with-player');
        $('#playIcon').classList.remove('fa-pause');
        $('#playIcon').classList.add('fa-play');
    });
    
    // Progress bar click
    $('#progressBar').addEventListener('click', function (e) {
        var width = this.offsetWidth;
        var clickX = e.offsetX;
        var percentage = clickX / width;
        audioPlayer.currentTime = audioPlayer.duration * percentage;
    });
    
    // Volume slider click
    $('#volumeSlider').addEventListener('click', function (e) {
        var width = this.offsetWidth;
        var clickX = e.offsetX;
        var percentage = clickX / width;
        audioPlayer.volume = percentage;
        $('#volumeBar').style.width = percentage * 100 + '%';
        updateVolumeIcon(percentage);
    });
    
    // Volume icon click (mute/unmute)
    $('#volumeIcon').addEventListener('click', function () {
        if (audioPlayer.volume > 0) {
            audioPlayer.volume = 0;
            $('#volumeBar').style.width = '0%';
            updateVolumeIcon(0);
        } else {
            audioPlayer.volume = 0.7;
            $('#volumeBar').style.width = '70%';
            updateVolumeIcon(0.7);
        }
    });
    
    // Audio player events
    audioPlayer.addEventListener('timeupdate', function () {
        var currentTime = audioPlayer.currentTime;
        var duration = audioPlayer.duration;
        
        if (duration) {
            var percentage = (currentTime / duration) * 100;
            $('#progressFill').style.width = percentage + '%';
            $('#currentTime').textContent = formatTime(currentTime);
            $('#totalTime').textContent = formatTime(duration);
        }
    });
    
    audioPlayer.addEventListener('ended', function () {
        if (window.LocalMusic && window.LocalMusic.selectedIndex >= 0 && currentSongIndex < window.LocalMusic.playlist.length - 1) {
            playSong(currentSongIndex + 1);
        } else if (currentSongIndex < currentPlaylist.length - 1) {
            playSong(currentSongIndex + 1);
        } else {
            isPlaying = false;
            $('#playIcon').classList.remove('fa-pause');
            $('#playIcon').classList.add('fa-play');
        }
    });
    
    audioPlayer.addEventListener('timeupdate', function () {
        var song = currentPlaylist[currentSongIndex];
        if (song && song.file && window.LocalMediaCore && audioProgress) {
            audioProgress.push(song.id, { time: audioPlayer.currentTime, updatedAt: Date.now() });
        }
    });
    audioPlayer.addEventListener('play', function () {
        isPlaying = true;
        $('#playIcon').classList.remove('fa-play');
        $('#playIcon').classList.add('fa-pause');
    });
    
    audioPlayer.addEventListener('pause', function () {
        isPlaying = false;
        $('#playIcon').classList.remove('fa-pause');
        $('#playIcon').classList.add('fa-play');
    });
}

function updateVolumeIcon(volume) {
    var icon = $('#volumeIcon');
    icon.classList.remove('fa-volume-up', 'fa-volume-down', 'fa-volume-mute');
    
    if (volume === 0) {
        icon.classList.add('fa-volume-mute');
    } else if (volume < 0.5) {
        icon.classList.add('fa-volume-down');
    } else {
        icon.classList.add('fa-volume-up');
    }
}

function formatTime(seconds) {
    var mins = Math.floor(seconds / 60);
    var secs = Math.floor(seconds % 60);
    return mins + ':' + (secs < 10 ? '0' : '') + secs;
}

function playSong(index) {
    var list = window.LocalMusic && window.LocalMusic.selectedIndex >= 0 ? window.LocalMusic.playlist : currentPlaylist;
    if (index < 0 || index >= list.length) return;
    
    currentPlaylist = list;
    currentSongIndex = index;
    var song = list[index];
    if (window.LocalMusic && list === window.LocalMusic.playlist) window.LocalMusic.selectedIndex = index;
    else if (window.LocalMusic) window.LocalMusic.selectedIndex = -1;
    
    // Update player UI
    $('#playerSongName').textContent = song.name || 'Unknown';
    $('#playerArtistName').textContent = song.artistName || 'Unknown';
    var coverImg = $('#playerCover');
    coverImg.src = song.cover || '../images/noimage.jpeg';
    coverImg.onerror = function () { this.src = '../images/noimage.jpeg'; };
    
    // Show player
    $('#bottomPlayer').classList.add('show');
    $('#mainContent').classList.add('with-player');
    
    if (song.file || song.localUrl) {
        var localUrl = song.localUrl || window.LocalMediaCore.getObjectUrl(song.id, song.file);
        audioPlayer.src = localUrl;
        if (window.LocalMediaCore) {
            window.LocalMediaCore.getProgress(song.id).then(function (progress) {
                if (progress && progress.time && audioPlayer.src === localUrl) audioPlayer.currentTime = progress.time;
            });
        }
        audioPlayer.play();
        return;
    }

    // Local files returned above; this branch is online content only.
    if (window.MediaHistory && !song.file && !song.localUrl) {
        var historyProvider = song.provider || 'netease';
        window.MediaHistory.record({
            module: 'music',
            id: 'music:' + historyProvider + ':' + song.id,
            title: song.name || 'Unknown',
            subtitle: song.artistName || '',
            href: window.location.pathname + window.location.search,
            meta: { provider: historyProvider, trackId: song.id }
        });
    }

    // Get song URL and play
    getSongUrl(song, function (url) {
        if (url) {
            audioPlayer.src = url;
            audioPlayer.play();
        } else {
            showError('Unable to get song URL');
        }
    });
}

function getSongUrl(song, callback) {
    MusicProviders.resolvePlayableUrl(song).then(function (url) {
        callback(url || null);
    }).catch(function () {
        callback(null);
    });
}

function loadArtists() {
    if (isLoading) return;
    isLoading = true;
    var seq = ++artistRequestSeq;

    showLoading();

    MusicProviders.listArtists({
        provider: currentProvider || undefined,
        filter: currentFilter,
        page: pageNum
    }).then(function (list) {
        if (seq !== artistRequestSeq) return;
        hideLoading();
        isLoading = false;
        if (list.length > 0) {
            artists = list;
            renderArtists(artists);
        } else {
            showNoResults();
        }
    }).catch(function () {
        if (seq !== artistRequestSeq) return;
        hideLoading();
        isLoading = false;
        showError(musicUnavailableText());
    });
}

function loadMoreArtists() {
    if (isLoading || !hasMore) return;
    isLoading = true;
    var seq = artistRequestSeq;

    $('#loadMore').style.display = '';
    pageNum++;

    MusicProviders.listArtists({
        provider: currentProvider || undefined,
        filter: currentFilter,
        page: pageNum
    }).then(function (list) {
        if (seq !== artistRequestSeq) return;
        $('#loadMore').style.display = 'none';
        isLoading = false;
        var existingIds = artists.map(function (a) { return a.provider + ':' + a.id; });
        var fresh = list.filter(function (a) {
            return existingIds.indexOf(a.provider + ':' + a.id) === -1;
        });
        if (fresh.length) {
            artists = artists.concat(fresh);
            appendArtists(fresh);
        }
        if (list.length < 50) hasMore = false;
    }).catch(function () {
        if (seq !== artistRequestSeq) return;
        $('#loadMore').style.display = 'none';
        isLoading = false;
        pageNum--;
    });
}

function renderArtists(artistList) {
    var html = '';

    artistList.forEach(function (artist) {
        var href = '../catalogues/musicplay.html?web=' + encodeURIComponent(artist.id) +
            '&provider=' + encodeURIComponent(artist.provider || '');
        html += '<a href="' + href + '" class="artist-card">';
        html += '  <img class="artist-image" src="' + escapeHtml(artist.image || '../images/noimage.jpeg') + '" alt="' + escapeHtml(artist.name) + '" onerror="this.src=\'../images/noimage.jpeg\'">';
        html += '  <div class="artist-info">';
        html += '    <div class="artist-name">' + escapeHtml(artist.name || '') + '</div>';
        html += '    <div class="artist-alias">' + escapeHtml(artist.provider || '') + '</div>';
        html += '  </div>';
        html += '</a>';
    });

    $('#artistGrid').innerHTML = html;
}

function appendArtists(artistList) {
    var html = '';

    artistList.forEach(function (artist) {
        var href = '../catalogues/musicplay.html?web=' + encodeURIComponent(artist.id) +
            '&provider=' + encodeURIComponent(artist.provider || '');
        html += '<a href="' + href + '" class="artist-card">';
        html += '  <img class="artist-image" src="' + escapeHtml(artist.image || '../images/noimage.jpeg') + '" alt="' + escapeHtml(artist.name) + '" onerror="this.src=\'../images/noimage.jpeg\'">';
        html += '  <div class="artist-info">';
        html += '    <div class="artist-name">' + escapeHtml(artist.name || '') + '</div>';
        html += '    <div class="artist-alias">' + escapeHtml(artist.provider || '') + '</div>';
        html += '  </div>';
        html += '</a>';
    });

    $('#artistGrid').insertAdjacentHTML('beforeend', html);
}

function performSearch() {
    var query = $('#searchInput').value.trim();
    
    if (!query) {
        // If search is empty, reload with current filter
        isSearchMode = false;
        pageNum = 1;
        hasMore = true;
        artists = [];
        isLoading = false;
        artistRequestSeq++;
        clearArtistGrid();
        loadArtists();
        return;
    }
    
    searchQuery = query;
    isSearchMode = true;
    clearArtistGrid();
    searchSongs(query);
}

function searchSongs(query) {
    showLoading();
    isLoading = true;
    var seq = ++artistRequestSeq;

    hasMore = false;

    MusicProviders.searchTracks({ query: query, provider: currentProvider || undefined }).then(function (list) {
        if (seq !== artistRequestSeq) return;
        hideLoading();
        isLoading = false;
        if (!list.length) {
            showNoResults();
            return;
        }
        currentPlaylist = list;
        renderSearchResults(list);
        if (list.length === 50) {
            $('#artistGrid').insertAdjacentHTML('beforeend',
                '<div class="search-info" style="grid-column: 1 / -1; text-align: center; padding: 20px; color: rgba(255,255,255,0.5); font-size: 12px;"><i class="fas fa-info-circle"></i> Showing top 50 results.</div>');
        }
    }).catch(function () {
        if (seq !== artistRequestSeq) return;
        hideLoading();
        isLoading = false;
        showError(musicUnavailableText());
    });
}

function renderSearchResults(songs) {
    var html = '';

    songs.forEach(function (song, index) {
        html += '<div class="artist-card song-card" data-index="' + index + '">';
        html += '  <img class="artist-image" src="' + escapeHtml(song.cover || '../images/noimage.jpeg') + '" alt="' + escapeHtml(song.name) + '" onerror="this.src=\'../images/noimage.jpeg\'">';
        html += '  <div class="play-overlay"><i class="fas fa-play-circle"></i></div>';
        html += '  <div class="artist-info">';
        html += '    <div class="artist-name">' + escapeHtml(song.name || '') + '</div>';
        html += '    <div class="artist-alias">' + escapeHtml(song.artistName || song.provider || '') + '</div>';
        html += '  </div>';
        html += '</div>';
    });

    $('#artistGrid').innerHTML = html;

    $$('.song-card').forEach(function (card) {
        card.addEventListener('click', function () {
            playSong(parseInt(this.dataset.index, 10));
        });
    });
}

function showLoading() {
    $('#loadingOverlay').classList.remove('hidden');
}

function hideLoading() {
    $('#loadingOverlay').classList.add('hidden');
}

function showNoResults() {
    $('#artistGrid').innerHTML = '<div class="no-results" style="grid-column: 1 / -1;"><i class="fas fa-music"></i><p>No artists found</p></div>';
}

function showError(message) {
    $('#artistGrid').innerHTML = '<div class="no-results" style="grid-column: 1 / -1;"><i class="fas fa-exclamation-circle"></i><p>' + message + '</p></div>';
}
