// Comprehensive (Theater) Page JS - Modern UI Version
// Native JavaScript (No jQuery)

// Source ID to URL mapping for Movie sources
// lang: content language badge shown in the source picker dialog
// archive: uses the archive.org data loader instead of the Chinese CMS API
var movieSources = {
    'archive_classic': { url: 'https://archive.org', name: 'Classic Movies (Public Domain)', lang: 'en', archive: true },
    'hnzy': { url: 'https://www.hongniuzy2.com/api.php/provide/vod/at/json/', name: '红牛资源', lang: 'zh' },
    'bjy': { url: 'https://cj.rycjapi.com/api.php/provide/vod/at/json/', name: '如意资源', lang: 'zh' },
    'ikun': { url: 'https://ikunzyapi.com/api.php/provide/vod/at/json', name: '爱坤资源', lang: 'zh' },
    'c621': { url: 'https://360zy.com/api.php/provide/vod/', name: '360资源', lang: 'zh' }
};

// UI strings live in js/translations.js + js/locales/*.js. The Theater page
// only asks the shared dictionary for keys; no module-local translations.
function tcLang() {
    try {
        var lang = String((typeof window !== 'undefined' && window.getCurrentLanguage)
            ? window.getCurrentLanguage()
            : (localStorage.getItem('preferredLanguage') || localStorage.getItem('languages') || navigator.language || 'en'));
        return lang.indexOf('zh') === 0 ? 'zh' : 'en';
    } catch (e) { return 'en'; }
}
function tcT(key) { return ewtvT(key); }
function localT(key) { return ewtvT(key); }


// Category names come from the CMS API, so they are shown exactly as the API
// returned them in every UI language. (They used to be mapped to English labels
// through a Chinese→English table, which rewrote data the API owns and hid the
// real category name from the user.) Only the injected ad fragment is stripped.
function tcCategory(name) {
    return filterTypeName(name);
}


// CORS proxy + failover now live in ../js/apiproxy.js (fetchJSONWithProxy)

// Global variables
var currentLink = '';
var currentCategory = '';
var videoRequestSeq = 0; // generation token: stale responses of switched-away requests are dropped
var pageNum = 1;
var isLoading = false;
var noMoreData = false;

// Toast notification
function showToast(message, type) {
    type = type || 'info';
    var iconMap = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle',
        warning: 'fa-exclamation-triangle'
    };
    
    var existingToast = document.querySelector('.toast-notification');
    if (existingToast) existingToast.remove();
    
    var borderColor = type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#a3001b';
    var iconColor = borderColor;
    
    var toast = document.createElement('div');
    toast.className = 'toast-notification ' + type;
    toast.style.cssText = 'position: fixed; top: 80px; right: 20px; padding: 15px 20px; background: rgba(0,0,0,0.9); border: 2px solid ' + borderColor + '; border-radius: 10px; color: #fff; z-index: 9999; display: flex; align-items: center; gap: 10px;';
    toast.innerHTML = '<i class="fas ' + iconMap[type] + '" style="color: ' + iconColor + '"></i><span>' + message + '</span>';
    
    document.body.appendChild(toast);
    
    setTimeout(function() {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(function() {
            toast.remove();
        }, 300);
    }, 3000);
}

// Filter ad text from category names
function filterTypeName(name) {
    if (!name) return name;
    return name.replace(/\\?">\* src=https?:\/\/[^\s<]+<\/script>/gi, '').trim();
}

// Toggle sidebar
function toggleSidebar() {
    var sidebar = document.getElementById('sidebar');
    
    if (window.innerWidth <= 768) {
        sidebar.classList.toggle('show-mobile');
    } else {
        sidebar.classList.toggle('collapsed');
    }
}

// Show/Hide loading
function showLoading(show, isSearch) {
    show = show !== false;
    isSearch = isSearch || false;
    
    if (show) {
        if (isSearch) {
            var contentArea = document.getElementById('contentArea');
            var existingSearchLoading = contentArea.querySelector('.search-loading');
            if (existingSearchLoading) existingSearchLoading.remove();
            document.getElementById('contentGrid').style.display = 'none';
            var loadingDiv = document.createElement('div');
            loadingDiv.className = 'loading-state search-loading';
            loadingDiv.innerHTML = '<i class="fas fa-spinner"></i><span>' + tcT('searching') + '</span>';
            contentArea.insertBefore(loadingDiv, contentArea.firstChild);
        } else if (pageNum > 1) {
            document.getElementById('loadMoreIndicator').style.display = '';
        } else {
            document.getElementById('contentGrid').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>' + tcT('loadingVids') + '</span></div>';
        }
    } else {
        document.getElementById('loadMoreIndicator').style.display = 'none';
        var searchLoading = document.querySelector('.search-loading');
        if (searchLoading) searchLoading.remove();
        document.getElementById('contentGrid').style.display = '';
    }
}

// Rule source helpers: `rule:<id>` entries are config-driven HTML sources.
function currentRuleSource() {
    if (!currentLink || currentLink.indexOf('rule:') !== 0 || typeof RuleSources === 'undefined') return null;
    return RuleSources.get(currentLink.slice(5));
}

function ruleSourceUrl(rule, category) {
    var found = (rule.categories || []).find(function(item) { return item.id === category; });
    return (found && found.url) || rule.pages.list.url;
}

function appendRuleVideoCard(rule, item) {
    var videoId = String(item.id || item.url || item.title || '');
    var title = String(item.title || item.name || item.id || 'Untitled');
    var cover = String(item.cover || item.image || '../images/noimage.jpeg');
    var params = [
        'src=rule',
        'id=' + encodeURIComponent(rule.id),
        'web=' + encodeURIComponent(videoId),
        'title=' + encodeURIComponent(title),
        'cover=' + encodeURIComponent(cover)
    ].join('&');
    document.getElementById('contentGrid').insertAdjacentHTML('beforeend',
        '<a href="../catalogues/complay.html?' + params + '" class="card-item">' +
        '<img class="card-image" src="' + escapeHtml(cover) + '" alt="' + escapeHtml(title) + '" onerror="this.src=\'../images/noimage.jpeg\'">' +
        '<div class="card-overlay"></div><div class="card-play-icon"><i class="fas fa-play"></i></div>' +
        '<div class="card-info"><span class="card-type">' + escapeHtml(rule.name) + '</span>' +
        '<h4 class="card-title">' + escapeHtml(title) + '</h4></div></a>');
}

function loadRuleVideos(rule, category, page, seq) {
    if (typeof RuleEngine === 'undefined') {
        showLoading(false);
        isLoading = false;
        showToast('Rule source unavailable', 'error');
        return;
    }
    if ((page || 1) === 1) {
        document.getElementById('contentGrid').innerHTML = '';
        noMoreData = false;
    }
    // Search overrides categories; categories override the plain list page.
    var keyword = document.getElementById('searchInput').value || '';
    var request;
    if (keyword && rule.pages.search) {
        // Use the search page rule itself instead of overriding the list URL;
        // otherwise its fields/headers are silently ignored.
        request = RuleEngine.search(rule, {
            page: page || 1,
            keyword: keyword,
            idCode: category || ''
        });
    } else {
        // With decode: 'applecms-vod' the engine returns {id,title,cover}
        // items from the JSON API; ctx.sourceUrl switches category URLs.
        request = RuleEngine.list(rule, {
            page: page || 1,
            sourceUrl: ruleSourceUrl(rule, category)
        });
    }
    request.then(function(items) {
        if (seq !== videoRequestSeq) return;
        if (!items.length) {
            // Only show the empty state on page 1; an exhausted pagination
            // must keep already-rendered cards.
            if ((page || 1) === 1) {
                document.getElementById('contentGrid').innerHTML =
                    '<div class="empty-state"><i class="fas fa-video-slash"></i><p>' + tcT('noVideos') + '</p></div>';
            }
            noMoreData = true;
        } else {
            document.getElementById('contentGrid').classList.add('has-results');
            items.forEach(function(item) { appendRuleVideoCard(rule, item); });
            // Keep paginating until an empty page, like the other sources.
            noMoreData = false;
        }
        showLoading(false);
        isLoading = false;
        checkAutoLoad();
    }).catch(function(error) {
        if (seq !== videoRequestSeq) return;
        if ((page || 1) === 1) {
            document.getElementById('contentGrid').innerHTML =
                '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failVids') + '</p></div>';
        }
        showLoading(false);
        isLoading = false;
        showToast('Rule source failed: ' + (error && error.message ? error.message : 'network error'), 'error');
    });
}

function renderRuleCategories(rule) {
    var cats = Array.isArray(rule.categories) && rule.categories.length
        ? rule.categories
        : [{ id: '', name: tcT('rule_all_items') || 'All items' }];
    var categoryList = document.getElementById('categoryList');
    categoryList.innerHTML = '';
    currentCategory = cats[0].id || '';
    cats.forEach(function(cat, idx) {
        var item = document.createElement('div');
        item.className = 'category-item' + (idx === 0 ? ' active' : '');
        item.dataset.id = cat.id || '';
        item.innerHTML = '<i class="fas fa-folder"></i><span>' + escapeHtml(cat.name) + '</span>';
        item.addEventListener('click', function() {
            document.querySelectorAll('.category-item').forEach(function(el) { el.classList.remove('active'); });
            this.classList.add('active');
            currentCategory = this.dataset.id;
            pageNum = 1;
            document.getElementById('searchInput').value = '';
            loadVideos(currentLink, currentCategory, 1, true);
        });
        categoryList.appendChild(item);
    });
}

// Load categories
function loadCategories(link) {
    var rule = currentRuleSource();
    if (rule) {
        renderRuleCategories(rule);
        return;
    }
    // archive.org source has fixed "All movies" pseudo-category
    if (link === 'https://archive.org') {
        renderArchiveCategories();
        return;
    }
    // Unified YouTube source: sidebar lists All + every configured channel.
    if (isYouTubeAllSource(link)) {
        var categoryList = document.getElementById('categoryList');
        categoryList.innerHTML = '';
        var zh = tcLang() === 'zh';
        var cats = [{ id: '', icon: 'fa-fire', name: zh ? '全部' : 'All' }];
        getYouTubeChannels().forEach(function (ch) {
            cats.push({ id: ch.url, icon: 'fa-youtube', name: ch.name });
        });
        cats.forEach(function (cat, idx) {
            var item = document.createElement('div');
            item.className = 'category-item' + (idx === 0 ? ' active' : '');
            item.dataset.id = cat.id;
            item.innerHTML = '<i class="fas ' + cat.icon + '"></i><span>' + escapeHtml(cat.name) + '</span>';
            item.addEventListener('click', function () {
                document.querySelectorAll('.category-item').forEach(function (el) { el.classList.remove('active'); });
                this.classList.add('active');
                currentCategory = this.dataset.id;
                pageNum = 1;
                document.getElementById('searchInput').value = '';
                loadVideos(currentLink, currentCategory, 1, true);
                if (window.innerWidth <= 768) {
                    document.getElementById('sidebar').classList.remove('show-mobile');
                }
            });
            categoryList.appendChild(item);
        });
        return;
    }
    // single YouTube channel RSS (legacy direct feed link): channel + All entry
    if (isYouTubeRssSource(link)) {
        fetchYouTubeRss(link).then(function (data) {
            var categoryList = document.getElementById('categoryList');
            categoryList.innerHTML = '';
            var zh = tcLang() === 'zh';
            var cats = [{ id: '', icon: 'fa-fire', name: zh ? '全部' : 'All' }];
            if (data.name) cats.push({ id: data.name, icon: 'fa-youtube', name: data.name });
            cats.forEach(function (cat, idx) {
                var item = document.createElement('div');
                item.className = 'category-item' + (idx === 0 ? ' active' : '');
                item.dataset.id = cat.id;
                item.innerHTML = '<i class="fas ' + cat.icon + '"></i><span>' + escapeHtml(cat.name) + '</span>';
                item.addEventListener('click', function () {
                    document.querySelectorAll('.category-item').forEach(function (el) { el.classList.remove('active'); });
                    this.classList.add('active');
                    currentCategory = this.dataset.id;
                    pageNum = 1;
                    document.getElementById('searchInput').value = '';
                    loadVideos(currentLink, currentCategory, 1, true);
                    if (window.innerWidth <= 768) {
                        document.getElementById('sidebar').classList.remove('show-mobile');
                    }
                });
                categoryList.appendChild(item);
            });
        }).catch(function () {
            document.getElementById('categoryList').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failCats') + '</p></div>';
        });
        return;
    }
    var baseUrl = link.endsWith('/') ? link : link + '/';
    var apiUrl = baseUrl + '?ac=&pg=1';
    
    document.getElementById('categoryList').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>' + tcT('loadingCats') + '</span></div>';
    
    fetchJSONWithProxy(apiUrl)
        .then(function(data) {
            var categoryList = document.getElementById('categoryList');
            categoryList.innerHTML = '';
            
            var categories = data.class || [];
            
            // Add "Latest Update" category
            var latestCat = document.createElement('div');
            latestCat.className = 'category-item active';
            latestCat.dataset.id = '';
            latestCat.innerHTML = '<i class="fas fa-clock"></i><span>' + tcT('latest') + '</span>';
            categoryList.appendChild(latestCat);
            
            // Add other categories
            for (var i = 0; i < categories.length; i++) {
                var cat = categories[i];
                var catId = cat.type_id;
                var catName = tcCategory(cat.type_name);
                
                var catItem = document.createElement('div');
                catItem.className = 'category-item';
                catItem.dataset.id = catId;
                catItem.innerHTML = '<i class="fas fa-folder"></i><span>' + escapeHtml(catName) + '</span>';
                categoryList.appendChild(catItem);
            }
            
            // Bind click handler
            document.querySelectorAll('.category-item').forEach(function(item) {
                item.addEventListener('click', function() {
                    document.querySelectorAll('.category-item').forEach(function(el) {
                        el.classList.remove('active');
                    });
                    this.classList.add('active');
                    currentCategory = this.dataset.id;
                    pageNum = 1;
                    document.getElementById('searchInput').value = '';
                    loadVideos(currentLink, currentCategory, 1);
                    
                    // Hide sidebar on mobile
                    if (window.innerWidth <= 768) {
                        document.getElementById('sidebar').classList.remove('show-mobile');
                    }
                });
            });
        })
        .catch(function() {
            document.getElementById('categoryList').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failCats') + '</p></div>';
            showToast(tcT('failCats'), 'error');
        });
}

// Load videos
function loadVideos(link, category, page, force) {
    // force=true (source switch): override an in-flight request via the
    // generation token; regular calls (infinite scroll) still debounce
    if (isLoading && !force) return;
    var seq = ++videoRequestSeq;
    isLoading = true;
    if ((page || 1) === 1) noMoreData = false;
    
    if (page === 1) {
        showLoading(true, false);
    } else {
        showLoading(true, false);
    }
    
    // rule-driven HTML source
    var rule = currentRuleSource();
    if (rule) {
        loadRuleVideos(rule, category, page, seq);
        return;
    }

    // archive.org source: classic movies via the advancedsearch API
    if (link === 'https://archive.org') {
        loadArchiveVideos(category, page, seq);
        return;
    }
    // unified YouTube source: sidebar category selects the channel(s)
    if (isYouTubeAllSource(link)) {
        loadYouTubeAllVideos(category, seq);
        return;
    }
    // user-added YouTube channel RSS
    if (isYouTubeRssSource(link)) {
        loadYouTubeRssVideos(link, category, seq);
        return;
    }
    
    var baseUrl = link.endsWith('/') ? link : link + '/';
    var apiUrl = category
        ? baseUrl + '?ac=videolist&t=' + category + '&pg=' + page
        : baseUrl + '?ac=videolist&pg=' + page;
    fetchJSONWithProxy(apiUrl)
        .then(function(data) {
            if (seq !== videoRequestSeq) return; // stale: a newer request took over
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '';
            }
            
            var videos = data.list || [];
            
            if (videos.length === 0) {
                noMoreData = true;
            }
            
            if (videos.length === 0 && page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-video-slash"></i><p>' + tcT('noVideos') + '</p></div>';
            } else if (videos.length > 0) {
                document.getElementById('contentGrid').classList.add('has-results');
                
                for (var i = 0; i < videos.length; i++) {
                    var video = videos[i];
                    var videoId = video.vod_id;
                    var videoName = video.vod_name;
                    var videoPic = video.vod_pic || '../images/noimage.jpeg';
                    var videoType = tcCategory(video.type_name) || tcT('unknown');

                    appendVideoCard(link, videoId, videoName, videoPic, videoType);
                }
            }
            
            showLoading(false);
            isLoading = false;
            checkAutoLoad();
        })
        .catch(function() {
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failVids') + '</p></div>';
            }
            showLoading(false);
            isLoading = false;
            showToast(tcT('failVids'), 'error');
        });
}

// Shared card builder so the archive loader renders identical cards
function appendVideoCard(link, videoId, videoName, videoPic, videoType) {
    var cardHtml = '<a href="../catalogues/complay.html?web=' + encodeURIComponent(link) + '&tab=' + encodeURIComponent(videoId) + '" class="card-item">' +
        '<img class="card-image" src="' + escapeHtml(videoPic) + '" alt="' + escapeHtml(videoName) + '" onerror="this.src=\'../images/noimage.jpeg\'">' +
        '<div class="card-overlay"></div>' +
        '<div class="card-play-icon"><i class="fas fa-play"></i></div>' +
        '<div class="card-info">' +
        '<span class="card-type">' + escapeHtml(videoType) + '</span>' +
        '<h4 class="card-title">' + escapeHtml(videoName) + '</h4>' +
        '</div></a>';
    document.getElementById('contentGrid').insertAdjacentHTML('beforeend', cardHtml);
}

// ============================== YouTube channel RSS feeds ==============================
// Built-in and user-added channels from Source Control 'youtube' tab; each
// stores a videos.xml?channel_id=... URL. The feed is fetched through the
// shared CORS-proxy pool, parsed with DOMParser, and played via the official
// nocookie embed. No fixed catalogue is involved.
var YT_RSS_PREFIX = 'yt-rss:';
// Unified YouTube source: the dropdown has one "YouTube" entry; its channels
// are listed in the sidebar (like categories of a CMS source).
var YT_ALL_SOURCE = 'youtube:all';

function isYouTubeRssSource(link) {
    return typeof link === 'string' && link.indexOf(YT_RSS_PREFIX) === 0;
}

function isYouTubeAllSource(link) {
    return link === YT_ALL_SOURCE;
}

// All YouTube channels configured in Source Control: built-in feeds plus
// enabled custom feeds. Each entry carries the feed URL and display name.
function getYouTubeChannels() {
    var channels = [];
    var seen = {};
    function add(src) {
        if (!src.url || seen[src.url]) return; // de-dupe built-in/custom duplicates
        seen[src.url] = true;
        channels.push({ url: src.url, name: src.name });
    }
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getBuiltins) {
        SourceConfig.getBuiltins('youtube').forEach(add);
    }
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getEnabled) {
        SourceConfig.getEnabled('youtube').forEach(function (src) {
            add({ url: src.url, name: src.name || 'YouTube channel' });
        });
    }
    return channels;
}

function youtubeRssUrl(link) {
    return link.slice(YT_RSS_PREFIX.length);
}

function parseYouTubeRss(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('Invalid RSS XML');
    var feedTitle = doc.querySelector('feed > title');
    var channelName = feedTitle ? feedTitle.textContent.trim() : 'YouTube channel';
    var videos = [];
    var entries = doc.querySelectorAll('feed > entry');
    for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var idEl = entry.getElementsByTagName('yt:videoId')[0];
        var titleEl = entry.getElementsByTagName('title')[0];
        var thumbEl = entry.getElementsByTagName('media:thumbnail')[0];
        var publishedEl = entry.getElementsByTagName('published')[0];
        var videoId = idEl ? idEl.textContent.trim() : '';
        if (!videoId) continue;
        videos.push({
            id: videoId,
            title: titleEl ? titleEl.textContent.trim() : videoId,
            image: thumbEl ? thumbEl.getAttribute('url') : ('https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/hqdefault.jpg'),
            published: publishedEl ? publishedEl.textContent.trim() : ''
        });
    }
    videos.sort(function (a, b) { return b.published.localeCompare(a.published); });
    return { name: channelName, videos: videos };
}

function fetchYouTubeRss(link) {
    return fetchWithProxy(youtubeRssUrl(link)).then(function (text) {
        return parseYouTubeRss(text);
    });
}

function renderYouTubeRssCards(videos, link, channelName) {
    var contentGrid = document.getElementById('contentGrid');
    contentGrid.innerHTML = '';
    contentGrid.classList.remove('has-results');
    if (!videos.length) {
        contentGrid.innerHTML = '<div class="empty-state"><i class="fas fa-video-slash"></i><p>' + tcT('noVideos') + '</p></div>';
        return;
    }
    contentGrid.classList.add('has-results');
    videos.forEach(function (v) {
        // Keep the real feed URL in web= so the player knows this is the
        // RSS-backed YouTube source; carry title/channel for the player view.
        // v.feedUrl/v.channel are set for the mixed "All" view; otherwise the
        // single-channel arguments are used.
        var feedLink = v.feedUrl ? (YT_RSS_PREFIX + v.feedUrl) : link;
        var cardChannel = v.channel || channelName || '';
        var cardHtml = '<a href="../catalogues/complay.html?web=' + encodeURIComponent(feedLink) +
            '&tab=' + encodeURIComponent(v.id) +
            '&title=' + encodeURIComponent(v.title || '') +
            '&channel=' + encodeURIComponent(cardChannel) + '" class="card-item">' +
            '<img class="card-image" src="' + escapeHtml(v.image) + '" alt="' + escapeHtml(v.title) + '" onerror="this.src=\'../images/noimage.jpeg\'">' +
            '<div class="card-overlay"></div>' +
            '<div class="card-play-icon"><i class="fas fa-play"></i></div>' +
            '<div class="card-info">' +
            '<span class="card-type">' + escapeHtml(tcT('latest')) + '</span>' +
            '<h4 class="card-title">' + escapeHtml(v.title) + '</h4>' +
            '</div></a>';
        contentGrid.insertAdjacentHTML('beforeend', cardHtml);
    });
}

function loadYouTubeRssVideos(link, category, seq, term) {
    fetchYouTubeRss(link).then(function (data) {
        if (seq !== videoRequestSeq) return;
        var videos = data.videos;
        if (category) {
            // category is the channel name; a single feed normally has one channel,
            // but keep the filter so a future multi-channel feed stays correct.
            videos = videos.filter(function (v) { return (data.name || '') === category; });
        }
        if (term) {
            var clean = term.toLowerCase().trim();
            videos = videos.filter(function (v) { return v.title.toLowerCase().indexOf(clean) > -1; });
        }
        renderYouTubeRssCards(videos, link, data.name);
        noMoreData = true; // YouTube RSS exposes only the latest ~15 videos
        showLoading(false);
        isLoading = false;
    }).catch(function () {
        if (seq !== videoRequestSeq) return;
        document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failVids') + '</p></div>';
        showLoading(false);
        isLoading = false;
        showToast(tcT('failVids'), 'error');
    });
}

// Unified YouTube source: category is a channel feed URL (or '' for All).
// Fetch the selected channel(s), tag each video with its feed/channel so the
// card link opens the correct embed source, then render newest-first.
function loadYouTubeAllVideos(category, seq, term) {
    var channels = getYouTubeChannels();
    if (category) {
        channels = channels.filter(function (ch) { return ch.url === category; });
    }
    if (!channels.length) {
        document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-video-slash"></i><p>' + tcT('noVideos') + '</p></div>';
        noMoreData = true;
        showLoading(false);
        isLoading = false;
        return;
    }
    var requests = channels.map(function (ch) {
        // A single dead feed (e.g. a stale custom channel) must not blank out
        // the whole All view: degrade that channel to an empty list.
        return fetchYouTubeRss(YT_RSS_PREFIX + ch.url).then(function (data) {
            var name = ch.name || data.name || 'YouTube channel';
            return data.videos.map(function (v) {
                return {
                    id: v.id, title: v.title, image: v.image, published: v.published,
                    feedUrl: ch.url, channel: name
                };
            });
        }).catch(function () { return []; });
    });
    Promise.all(requests).then(function (lists) {
        if (seq !== videoRequestSeq) return;
        var videos = [];
        lists.forEach(function (list) { videos = videos.concat(list); });
        videos.sort(function (a, b) { return (b.published || '').localeCompare(a.published || ''); });
        if (term) {
            var clean = term.toLowerCase().trim();
            videos = videos.filter(function (v) { return (v.title || '').toLowerCase().indexOf(clean) > -1; });
        }
        renderYouTubeRssCards(videos, '', '');
        noMoreData = true; // feeds expose only the latest ~15 videos each
        showLoading(false);
        isLoading = false;
    }).catch(function () {
        if (seq !== videoRequestSeq) return;
        document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failVids') + '</p></div>';
        showLoading(false);
        isLoading = false;
        showToast(tcT('failVids'), 'error');
    });
}

// ============================== archive.org classic movies ==============================
function renderArchiveCategories() {
    var categoryList = document.getElementById('categoryList');
    categoryList.innerHTML = '';
    var zh = tcLang() === 'zh';
    var cats = [
        { id: '', icon: 'fa-fire', name: zh ? '最受欢迎' : 'Most Popular' },
        { id: '1930s', icon: 'fa-film', name: '1930s' },
        { id: '1940s', icon: 'fa-film', name: '1940s' },
        { id: '1950s', icon: 'fa-film', name: '1950s' },
        { id: 'sci-fi', icon: 'fa-rocket', name: zh ? '科幻' : 'Sci-Fi' },
        { id: 'noir', icon: 'fa-hat-cowboy', name: zh ? '黑色电影' : 'Film Noir' },
        { id: 'western', icon: 'fa-horse', name: zh ? '西部片' : 'Western' }
    ];
    cats.forEach(function (cat, idx) {
        var item = document.createElement('div');
        item.className = 'category-item' + (idx === 0 ? ' active' : '');
        item.dataset.id = cat.id;
        item.innerHTML = '<i class="fas ' + cat.icon + '"></i><span>' + escapeHtml(cat.name) + '</span>';
        item.addEventListener('click', function () {
            document.querySelectorAll('.category-item').forEach(function (el) {
                el.classList.remove('active');
            });
            this.classList.add('active');
            currentCategory = cat.id;
            pageNum = 1;
            document.getElementById('searchInput').value = '';
            loadVideos(currentLink, currentCategory, 1);
            if (window.innerWidth <= 768) {
                document.getElementById('sidebar').classList.remove('show-mobile');
            }
        });
        categoryList.appendChild(item);
    });
}

// Title search on the archive.org classic-movies source
function loadArchiveSearch(term, page, seq) {
    // strip Solr-special characters, keep word characters and spaces
    var clean = (term || '').replace(/[+\-!(){}\[\]^"~*?:\\/]+|&&|\|\|/g, ' ').trim();
    if (!clean) {
        loadArchiveVideos('', 1, seq);
        return;
    }
    var q = 'collection:feature_films AND mediatype:movies AND title:(' + clean + ')';
    var apiUrl = 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(q) +
        '&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=year&fl%5B%5D=is_dark&rows=40&page=' + (page || 1) +
        '&sort%5B%5D=-downloads&output=json';

    fetchJSONWithProxy(apiUrl)
        .then(function (data) {
            if (seq !== videoRequestSeq) return; // stale: a newer request took over
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '';
            }
            var allDocs = (data.response && data.response.docs) || [];
            var docs = allDocs.filter(function (d) { return d.is_dark !== true; });
            if (docs.length === 0) noMoreData = true;

            if (docs.length === 0 && page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-search"></i><p>' + tcT('noResults') + ' "' + escapeHtml(term) + '"</p></div>';
            } else {
                document.getElementById('contentGrid').classList.add('has-results');
                var zh = tcLang() === 'zh';
                for (var i = 0; i < docs.length; i++) {
                    var d = docs[i];
                    appendVideoCard('https://archive.org', d.identifier,
                        d.title || d.identifier,
                        'https://archive.org/services/img/' + d.identifier,
                        d.year ? String(d.year) : (zh ? '经典' : 'Classic'));
                }
            }
            showLoading(false);
            isLoading = false;
            checkAutoLoad();
        })
        .catch(function () {
            if (seq !== videoRequestSeq) return;
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('searchFail') + '</p></div>';
            }
            showLoading(false);
            isLoading = false;
            showToast(tcT('searchFail'), 'error');
        });
}

function loadArchiveVideos(category, page, seq) {    var q = 'collection:feature_films AND mediatype:movies';
    if (category === '1930s') q += ' AND year:[1930 TO 1939]';
    else if (category === '1940s') q += ' AND year:[1940 TO 1949]';
    else if (category === '1950s') q += ' AND year:[1950 TO 1959]';
    else if (category === 'sci-fi') q += ' AND (subject:sci-fi OR subject:"science fiction")';
    else if (category === 'noir') q += ' AND subject:noir';
    else if (category === 'western') q += ' AND subject:western';

    var sort = '-downloads';
    if (category === '1930s' || category === '1940s' || category === '1950s') sort = '-year';

    var apiUrl = 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(q) +
        '&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=year&fl%5B%5D=is_dark&rows=40&page=' + (page || 1) +
        '&sort%5B%5D=' + encodeURIComponent(sort) + '&output=json';

    fetchJSONWithProxy(apiUrl)
        .then(function (data) {
            if (seq !== videoRequestSeq) return; // stale: a newer request took over
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '';
            }
            var allDocs = (data.response && data.response.docs) || [];
            // skip dark (disabled) items: their downloads return 403
            var docs = allDocs.filter(function (d) { return d.is_dark !== true; });
            if (docs.length === 0) noMoreData = true;

            if (docs.length === 0 && page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-video-slash"></i><p>' + tcT('noVideos') + '</p></div>';
            } else {
                document.getElementById('contentGrid').classList.add('has-results');
                var zh = tcLang() === 'zh';
                for (var i = 0; i < docs.length; i++) {
                    var d = docs[i];
                    appendVideoCard('https://archive.org', d.identifier,
                        d.title || d.identifier,
                        'https://archive.org/services/img/' + d.identifier,
                        d.year ? String(d.year) : (zh ? '经典' : 'Classic'));
                }
            }
            showLoading(false);
            isLoading = false;
            checkAutoLoad();
        })
        .catch(function () {
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('failVids') + '</p></div>';
            }
            showLoading(false);
            isLoading = false;
            showToast(tcT('failVids'), 'error');
        });
}

// Search videos
function searchVideos(link, term, page, force) {
    if (isLoading && !force) return;
    var seq = ++videoRequestSeq;
    isLoading = true;
    if ((page || 1) === 1) noMoreData = false;
    
    showLoading(true, page === 1);

    // Rule-driven sources: search via the rule's own search page, not by
    // appending an Apple CMS query to the `rule:<id>` pseudo-link.
    if (String(link).indexOf('rule:') === 0 && typeof RuleSources !== 'undefined') {
        var searchRule = RuleSources.get(String(link).slice(5));
        if (searchRule) {
            loadRuleVideos(searchRule, currentCategory, page || 1, seq);
            return;
        }
    }

    // archive.org source: title search via the advancedsearch API
    if (link === 'https://archive.org') {
        loadArchiveSearch(term, page, seq);
        return;
    }
    // unified YouTube source: search within the selected channel (or all)
    if (isYouTubeAllSource(link)) {
        loadYouTubeAllVideos(currentCategory, seq, term);
        return;
    }
    // user-added YouTube channel RSS: client-side title filter
    if (isYouTubeRssSource(link)) {
        loadYouTubeRssVideos(link, '', seq, term);
        return;
    }
    
    var baseUrl = link.endsWith('/') ? link : link + '/';
    var apiUrl = baseUrl + '?ac=videolist&wd=' + encodeURIComponent(term) + '&pg=' + (page || 1);
    
    fetchJSONWithProxy(apiUrl)
        .then(function(data) {
            if (seq !== videoRequestSeq) return; // stale: a newer request took over
            if (page === 1) {
                var contentGrid = document.getElementById('contentGrid');
                contentGrid.classList.remove('has-results');
                contentGrid.innerHTML = '';
            }
            
            showLoading(false);
            
            var videos = data.list || data.vod_list || data.data || [];
            
            if (videos.length === 0) {
                noMoreData = true;
            }
            
            if (videos.length === 0 && page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-search"></i><p>' + tcT('noResults') + '</p></div>';
            } else if (videos.length > 0) {
                document.getElementById('contentGrid').classList.add('has-results');
                
                for (var i = 0; i < videos.length; i++) {
                    var video = videos[i];
                    var videoId = video.vod_id;
                    var videoName = video.vod_name;
                    var videoPic = video.vod_pic || '../images/noimage.jpeg';
                    var videoType = tcCategory(video.type_name) || tcT('unknown');

                    appendVideoCard(link, videoId, videoName, videoPic, videoType);
                }
            }
            
            isLoading = false;
            checkAutoLoad();
        })
        .catch(function() {
            showLoading(false);
            
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>' + tcT('searchFail') + '</p></div>';
            }
            
            isLoading = false;
            showToast(tcT('searchFail'), 'error');
        });
}

// Initialize source select from localStorage
// Auto load more when content does not fill the visible area
// (e.g. very wide screens where the first page fits entirely without scrolling,
// so the scroll event never fires and infinite scroll would never trigger)
function checkAutoLoad() {
    if (noMoreData || isLoading) return;
    
    var contentArea = document.getElementById('contentArea');
    var contentGrid = document.getElementById('contentGrid');
    
    // Skip while a search loading state is showing (grid is hidden)
    if (contentGrid.style.display === 'none') return;
    
    if (contentArea.scrollHeight <= contentArea.clientHeight + 100) {
        pageNum++;
        var searchTerm = document.getElementById('searchInput').value.trim();
        if (searchTerm) {
            searchVideos(currentLink, searchTerm, pageNum);
        } else {
            loadVideos(currentLink, currentCategory, pageNum);
        }
    }
}

// ============================== Source picker dialog ==============================
// Shown on first visit so users consciously pick their sources (and see which
// are Chinese-language) instead of landing directly on Chinese content.
function initSourceDialog() {
    var overlay = document.getElementById('sourceDialogOverlay');
    if (!overlay) return;

    var list = document.getElementById('sourceDialogList');
    list.innerHTML = '';
    Object.keys(movieSources).forEach(function (id) {
        var src = movieSources[id];
        var item = document.createElement('div');
        item.className = 'source-dialog-item checked';
        item.dataset.id = id;
        item.innerHTML = '<input type="checkbox" checked>' +
            '<span class="src-name">' + escapeHtml(src.name) + '</span>' +
            '<span class="lang-badge ' + src.lang + '">' + (src.lang === 'zh' ? tcT('langZh') : tcT('langEn')) + '</span>';
        item.addEventListener('click', function (e) {
            if (e.target.tagName === 'INPUT') {
                item.classList.toggle('checked', e.target.checked);
                return;
            }
            var cb = item.querySelector('input');
            cb.checked = !cb.checked;
            item.classList.toggle('checked', cb.checked);
        });
        list.appendChild(item);
    });

    // Apply translations for the static dialog texts
    overlay.querySelectorAll('[data-tc]').forEach(function (el) {
        el.textContent = tcT(el.dataset.tc);
    });

    document.getElementById('sourceDialogConfirm').addEventListener('click', function () {
        var picked = [];
        list.querySelectorAll('.source-dialog-item.checked').forEach(function (item) {
            picked.push(item.dataset.id);
        });
        if (picked.length === 0) {
            showToast(tcT('needSource'), 'error');
            return;
        }
        localStorage.setItem('movie', picked.join(','));
        localStorage.setItem('movieDialogSeen', '1');
        overlay.classList.add('hidden');
        initSourceSelect();
        currentLink = document.getElementById('sourceSelect').value;
        currentCategory = '';
        pageNum = 1;
        document.getElementById('searchInput').value = '';
        loadCategories(currentLink);
        loadVideos(currentLink, '', 1, true);
    });

    document.getElementById('sourceDialogSkip').addEventListener('click', function () {
        localStorage.setItem('movieDialogSeen', '1');
        overlay.classList.add('hidden');
        // keep whatever initSourceSelect already loaded
    });

    overlay.classList.remove('hidden');
}

function initSourceSelect() {
    var savedSources = localStorage.getItem('movie');
    var sourceSelect = document.getElementById('sourceSelect');
    
    // Clear existing options
    sourceSelect.innerHTML = '';

    // Built-in order follows the user's drag order in Settings > Source Control.
    // movieSources is the page's own catalogue (id -> url/name/lang); just walk
    // its ids in the configured order instead of its hard-coded key order.
    var orderedIds = Object.keys(movieSources);
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getBuiltins) {
        var savedOrder = SourceConfig.getBuiltins('movie').map(function(s) { return s.id; });
        var aligned = savedOrder.filter(function(id) { return !!movieSources[id]; });
        Object.keys(movieSources).forEach(function(id) {
            if (aligned.indexOf(id) === -1) aligned.push(id);
        });
        if (aligned.length) orderedIds = aligned;
    }
    
    if (savedSources) {
        // Parse saved sources
        var sourceIds = savedSources.split(',');
        var hasValidSource = false;
        
        // Add only saved sources, in the configured built-in order
        orderedIds.forEach(function(id) {
            if (sourceIds.indexOf(id) !== -1 && movieSources[id]) {
                var option = document.createElement('option');
                option.value = movieSources[id].url;
                option.textContent = movieSources[id].name;
                sourceSelect.appendChild(option);
                hasValidSource = true;
            }
        });
        
        // If no valid sources found, add all sources
        if (!hasValidSource) {
            orderedIds.forEach(function(id) {
                var option = document.createElement('option');
                option.value = movieSources[id].url;
                option.textContent = movieSources[id].name;
                sourceSelect.appendChild(option);
            });
        }
    } else {
        // No saved settings, add all sources
        orderedIds.forEach(function(id) {
            var option = document.createElement('option');
            option.value = movieSources[id].url;
            option.textContent = movieSources[id].name;
            sourceSelect.appendChild(option);
        });
    }
    
    // Custom sources added in Settings > Source Control (Apple CMS vod APIs).
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getEnabled) {
        SourceConfig.getEnabled('movie').forEach(function(src) {
            var option = document.createElement('option');
            option.value = src.url;
            option.textContent = src.name || 'Custom source';
            sourceSelect.appendChild(option);
        });
        if (typeof RuleSources !== 'undefined') {
            RuleSources.getEnabled('video').forEach(function(rule) {
                var option = document.createElement('option');
                option.value = 'rule:' + rule.id;
                option.textContent = rule.name + ' (Rule)';
                sourceSelect.appendChild(option);
            });
        }
        // Unified YouTube source: one entry in the dropdown; Source Control's
        // YouTube channels (built-in + custom) become sidebar categories.
        var youtubeOpt = document.createElement('option');
        youtubeOpt.value = YT_ALL_SOURCE;
        youtubeOpt.textContent = 'YouTube';
        sourceSelect.appendChild(youtubeOpt);
    }
    
    // Entry point to reopen the source picker dialog
    var editOpt = document.createElement('option');
    editOpt.value = '__edit__';
    editOpt.textContent = tcT('editSources');
    sourceSelect.appendChild(editOpt);
}


// Map a stage failure reason to its localized message key.
function stageStatusKey(stage) {
    var reason = stage && stage.reason;
    if (reason === 'noStorage') return 'stageNoStorage';
    if (reason === 'writeFailed') return 'stageWriteFailed';
    return 'stageFailed';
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

// Local / Online tab switching (header tab-nav)
function switchLocalTab(tab) {
    var onlineBtn = document.querySelector('.tab-nav .tab-btn[data-tab="online"]');
    var localBtn = document.querySelector('.tab-nav .tab-btn[data-tab="local"]');
    if (onlineBtn) onlineBtn.classList.toggle('active', tab === 'online');
    if (localBtn) localBtn.classList.toggle('active', tab === 'local');
    var mainContent = document.querySelector('.main-content:not(#localPanel)');
    var localPanel = document.getElementById('localPanel');
    var sidebar = document.getElementById('sidebar');
    var headerRight = document.querySelector('.header-right');
    if (mainContent) mainContent.style.display = tab === 'local' ? 'none' : '';
    if (localPanel) localPanel.style.display = tab === 'local' ? '' : 'none';
    if (sidebar) sidebar.style.display = tab === 'local' ? 'none' : '';
    if (headerRight) headerRight.style.visibility = tab === 'local' ? 'hidden' : '';
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Theater (Comprehensive) Page Loaded ===');
    applyLocalI18n();
    
    // Localize static texts that don't go through the dialog
    document.getElementById('searchInput').placeholder = tcT('searchPh');
    
    // Initialize source select from localStorage
    initSourceSelect();
    
    // Local / Online tab switching
    document.querySelectorAll('.tab-nav .tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { switchLocalTab(this.getAttribute('data-tab')); });
    });

    var localVideoStatus = document.getElementById('localVideoStatus');
    function setLocalVideoStatus(text) {
        if (localVideoStatus) localVideoStatus.textContent = String(text || '');
    }
    function openLocalVideo(mode) {
        if (!window.LocalMediaAdapters || !window.LocalMediaAdapters.video) {
            setLocalVideoStatus(localT('notLoaded'));
            return;
        }
        setLocalVideoStatus(localT(mode === 'files' ? 'choosingFiles' : 'choosingFolder'));
        window.LocalMediaAdapters.video.open({
            mode: mode,
            onProgress: function (text) { setLocalVideoStatus(text); },
            onEmpty: function () { setLocalVideoStatus(localT('noVideoFiles')); },
            onStageFailed: function (stage) {
                // Prefer the localized copy; the core only supplies English text.
                setLocalVideoStatus(localT(stageStatusKey(stage)));
            }
        });
    }
    // Re-open the previously granted folder without showing a picker.
    function restoreLocalVideo() {
        if (!window.LocalMediaAdapters || !window.LocalMediaAdapters.video
            || !window.LocalMediaAdapters.video.restore) {
            setLocalVideoStatus(localT('notLoaded'));
            return;
        }
        setLocalVideoStatus(localT('restoringFolder'));
        window.LocalMediaAdapters.video.restore({
            onProgress: function (text) { setLocalVideoStatus(text); },
            onEmpty: function () { setLocalVideoStatus(localT('noSavedFolder')); },
            onDenied: function () { setLocalVideoStatus(localT('permDenied')); }
        });
    }
    var localVideoFolderBtn = document.getElementById('localVideoFolderBtn');
    if (localVideoFolderBtn) {
        localVideoFolderBtn.addEventListener('click', function () { openLocalVideo('directory'); });
    }
    var localVideoFilesBtn = document.getElementById('localVideoFilesBtn');
    if (localVideoFilesBtn) {
        localVideoFilesBtn.addEventListener('click', function () { openLocalVideo('files'); });
    }
    var localRestoreBtn = document.getElementById('localRestoreBtn');
    if (localRestoreBtn) {
        localRestoreBtn.addEventListener('click', restoreLocalVideo);
    }

    // Set initial source
    currentLink = document.getElementById('sourceSelect').value;
    
    // Show the source picker on first visit (after the grid has something to show)
    if (!localStorage.getItem('movieDialogSeen')) {
        initSourceDialog();
    }
    
    // Load initial data
    loadCategories(currentLink);
    loadVideos(currentLink, '', 1);
    
    // Back button
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../index.html';
    });
    
    // Menu toggle
    document.getElementById('menuBtn').addEventListener('click', function() {
        toggleSidebar();
    });
    
    document.getElementById('toggleSidebar').addEventListener('click', function() {
        toggleSidebar();
    });
    
    // Source select change
    document.getElementById('sourceSelect').addEventListener('change', function() {
        // "Edit sources..." reopens the picker dialog instead of switching content
        if (this.value === '__edit__') {
            var sel = this;
            initSourceDialog();
            // restore the previous selection so the grid isn't affected
            var opts = [...sel.options].filter(function(o) { return o.value !== '__edit__'; });
            if (opts.length > 0) sel.value = opts[0].value;
            return;
        }
        currentLink = this.value;
        currentCategory = '';
        pageNum = 1;
        document.getElementById('searchInput').value = '';
        loadCategories(currentLink);
        loadVideos(currentLink, '', 1, true);
    });
    
    // Search handler
    document.getElementById('searchInput').addEventListener('keyup', function(e) {
        if (e.key === 'Enter') {
            var searchTerm = this.value.trim();
            if (searchTerm) {
                currentCategory = '';
                pageNum = 1;
                document.querySelectorAll('.category-item').forEach(function(el) {
                    el.classList.remove('active');
                });
                searchVideos(currentLink, searchTerm, 1);
            } else {
                loadVideos(currentLink, currentCategory, 1);
            }
        }
    });
    
    // Infinite scroll
    document.getElementById('contentArea').addEventListener('scroll', function() {
        var scrollTop = this.scrollTop;
        var scrollHeight = this.scrollHeight;
        var clientHeight = this.clientHeight;
        
        if (scrollTop + clientHeight >= scrollHeight - 100 && !isLoading && !noMoreData) {
            pageNum++;
            var searchTerm = document.getElementById('searchInput').value.trim();
            if (searchTerm) {
                searchVideos(currentLink, searchTerm, pageNum);
            } else {
                loadVideos(currentLink, currentCategory, pageNum);
            }
        }
    });
    
    // When the window is resized (e.g. wider screen), content that previously
    // filled the viewport may now fit entirely, so re-check auto load
    var resizeTimer = null;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(checkAutoLoad, 200);
    });
});
