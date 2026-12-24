// Novel List Page JS - public-apis sources (Books section)
// Native JavaScript (No jQuery)
//
// Sources from Downloads/public-apis-master/README.md (Books):
//   Gutendex     https://gutendex.com/             - Project Gutenberg full text
//   Open Library https://openlibrary.org/dev...   - book metadata + covers
//   PoetryDB     https://poetrydb.org             - public-domain poems
//   Bible API    https://bible-api.com/           - Bible passages
// Royal Road / 和图书 removed. All requests use apiproxy.js helpers.

var GUTENDEX_API = 'https://gutendex.com/books';
var OPENLIBRARY_API = 'https://openlibrary.org/search.json';
var POETRYDB_API = 'https://poetrydb.org';
var BIBLE_API = 'https://bible-api.com';

// Novel source registry: fixed browse filters per source.
var NOVEL_SOURCES = {
    gutendex: {
        name: 'Gutendex (Gutenberg)',
        categories: [
            { id: 'popular', name: 'Popular Books' },
            { id: 'fiction', name: 'Fiction' },
            { id: 'romance', name: 'Romance' },
            { id: 'adventure', name: 'Adventure' },
            { id: 'children', name: "Children's" },
            { id: 'history', name: 'History' },
            { id: 'poetry', name: 'Poetry Books' },
            { id: 'scifi', name: 'Science Fiction' },
            { id: 'newest', name: 'Newest' }
        ]
    },
    openlibrary: {
        name: 'Open Library',
        categories: [
            { id: 'classic', name: 'Classics' },
            { id: 'fiction', name: 'Fiction' },
            { id: 'fantasy', name: 'Fantasy' },
            { id: 'mystery', name: 'Mystery' },
            { id: 'romance', name: 'Romance' },
            { id: 'scifi', name: 'Science Fiction' },
            { id: 'history', name: 'History' },
            { id: 'new', name: 'Recently Added' }
        ]
    },
    poetrydb: {
        name: 'PoetryDB',
        categories: [
            { id: 'winter', name: 'Winter Poems' },
            { id: 'love', name: 'Love Poems' },
            { id: 'nature', name: 'Nature Poems' },
            { id: 'sonnet', name: 'Sonnets' },
            { id: 'dickinson', name: 'Emily Dickinson' },
            { id: 'shakespeare', name: 'Shakespeare' }
        ]
    },
    bible: {
        name: 'Bible API',
        categories: [
            { id: 'john', name: 'John' },
            { id: 'genesis', name: 'Genesis' },
            { id: 'psalms', name: 'Psalms' },
            { id: 'proverbs', name: 'Proverbs' },
            { id: 'matthew', name: 'Matthew' },
            { id: 'romans', name: 'Romans' }
        ]
    }
};

// Global variables
var pnum = 1;
var currentCategory = 'popular';
var currentSource = 'gutendex';
var currentListUrl = '';
var hasMoreNovels = true;
var lastFirstNovelUrl = '';
var searchKeyword = '';
var isLoading = false;
// Source/category switches can leave an old fetch in flight. Only the newest
// request may render results or clear the loading flag.
var novelRequestSeq = 0;

function clearNovelGrid() {
    var grid = document.getElementById('contentGrid');
    if (grid) {
        grid.innerHTML = '';
        grid.classList.remove('has-results');
    }
}

// Toast notification
function showToast(message, type = 'info') {
    var iconMap = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle',
        warning: 'fa-exclamation-triangle'
    };
    
    // Remove existing toasts
    document.querySelectorAll('.toast-notification').forEach(function(el) {
        el.remove();
    });
    
    var toast = document.createElement('div');
    toast.className = 'toast-notification ' + type;
    toast.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        padding: 15px 20px;
        background: rgba(0,0,0,0.9);
        border: 2px solid ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#a3001b'};
        border-radius: 10px;
        color: #fff;
        z-index: 9999;
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideIn 0.3s ease;
    `;
    
    var icon = document.createElement('i');
    icon.className = 'fas ' + iconMap[type];
    icon.style.color = type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#a3001b';
    
    var span = document.createElement('span');
    span.textContent = message;
    
    toast.appendChild(icon);
    toast.appendChild(span);
    document.body.appendChild(toast);
    
    setTimeout(function() {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(function() {
            toast.remove();
        }, 300);
    }, 3000);
}

// Show/Hide loading. A fresh list needs a visible spinner in the content area;
// the bottom indicator is only useful while appending another page.
function showLoading(show = true) {
    var indicator = document.getElementById('loadMoreIndicator');
    var grid = document.getElementById('contentGrid');
    var showGridLoading = show && grid && grid.children.length === 0;

    if (indicator) {
        indicator.style.display = show && !showGridLoading ? '' : 'none';
    }
    if (showGridLoading) {
        grid.innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>Loading novels...</span></div>';
    }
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

// Render novel cards from normalized [{ title, url, src, image, author }]
function renderNovels(novels, append = false) {
    var grid = document.getElementById('contentGrid');

    if (!append) {
        grid.innerHTML = '';
        grid.classList.add('has-results');
    }

    if (novels.length === 0 && !append) {
        grid.innerHTML = '<div class="empty-state"><i class="fas fa-book"></i><p>No books found</p></div>';
        return;
    }

    novels.forEach(function(novel) {
        var card = document.createElement('a');
        card.href = novel.href || ('../catalogues/novelplay.html?web=' + encodeURIComponent(novel.url) + '&src=' + encodeURIComponent(novel.src));
        card.className = 'card-item';
        card.innerHTML = `
            <img class="card-image" src="${escapeHtml(novel.image || '../images/noimage.jpeg')}" alt="${escapeHtml(novel.title)}" onerror="this.src='../images/noimage.jpeg'">
            <div class="card-overlay"></div>
            <div class="card-play-icon">
                <i class="fas fa-book-open"></i>
            </div>
            <div class="card-info">
                <div class="card-type">Book</div>
                <h3 class="card-title">${escapeHtml(novel.title)}</h3>
                <p class="card-author">${novel.author ? '[' + escapeHtml(novel.author) + ']' : ''}</p>
            </div>
        `;
        grid.appendChild(card);
    });
}

// Render categories
function renderCategories(categories) {
    var list = document.getElementById('categoryList');
    list.innerHTML = '';

    categories.forEach(function(cat, index) {
        var item = document.createElement('div');
        item.className = 'category-item' + (index === 0 ? ' active' : '');
        item.dataset.id = cat.id;
        item.dataset.name = cat.name;
        item.innerHTML = `
            <i class="fas fa-bookmark"></i>
            <span>${escapeHtml(cat.name)}</span>
        `;
        list.appendChild(item);
    });

    // Bind click events
    document.querySelectorAll('.category-item').forEach(function(item) {
        item.addEventListener('click', function() {
            document.querySelectorAll('.category-item').forEach(function(el) {
                el.classList.remove('active');
            });
            this.classList.add('active');

            currentCategory = this.dataset.id;
            novelRequestSeq++;
            isLoading = false;
            clearNovelGrid();
            currentListUrl = '';
            searchKeyword = '';
            pnum = 1;
            hasMoreNovels = true;
            lastFirstNovelUrl = '';
            loadNovels('', false);

            // Hide sidebar on mobile
            if (window.innerWidth <= 768) {
                document.getElementById('sidebar').classList.remove('show-mobile');
            }
        });
    });
}

// Build the API URL for the current source/category/keyword/page
function buildListUrl(page) {
    var cat = currentCategory;
    var q = searchKeyword;

    if (currentSource === 'gutendex') {
        var url = GUTENDEX_API + '?languages=en&mime_type=text%2F&page=' + page;
        if (q) url += '&search=' + encodeURIComponent(q);
        else if (cat === 'newest') url += '&sort=descending';
        else if (cat !== 'popular') {
            var topics = { fiction: 'fiction', romance: 'love stories', adventure: 'adventure', children: 'children', history: 'history', poetry: 'poetry', scifi: 'science fiction' };
            url += '&topic=' + encodeURIComponent(topics[cat] || cat);
        }
        return url;
    }

    if (currentSource === 'openlibrary') {
        var subjects = { classic: 'classics', fiction: 'fiction', fantasy: 'fantasy', mystery: 'mystery', romance: 'romance', scifi: 'science fiction', history: 'history' };
        var query = q || (cat === 'new' ? '*:*' : 'subject:' + (subjects[cat] || cat));
        return OPENLIBRARY_API + '?q=' + encodeURIComponent(query) +
            '&fields=key,title,author_name,cover_i,first_publish_year,subject&limit=24&page=' + page +
            (cat === 'new' && !q ? '&sort=new' : '');
    }

    if (currentSource === 'poetrydb') {
        var terms = { winter: 'Winter', love: 'Love', nature: 'Nature', sonnet: 'Sonnet', dickinson: 'Emily Dickinson', shakespeare: 'William Shakespeare' };
        var term = q || terms[cat] || 'Love';
        var field = (cat === 'dickinson' || cat === 'shakespeare') && !q ? 'author' : 'title';
        return POETRYDB_API + '/' + field + '/' + encodeURIComponent(term);
    }

    // Bible API: passages are fixed per category, search accepts a reference
    var books = { john: 'John', genesis: 'Genesis', psalms: 'Psalms', proverbs: 'Proverbs', matthew: 'Matthew', romans: 'Romans' };
    var ref = q || (books[cat] || 'John') + ' 1';
    return BIBLE_API + '/' + encodeURIComponent(ref) + '?translation=web';
}

// Normalize Gutendex book object
function gutendexToNovel(book) {
    var formats = book.formats || {};
    var textUrl = formats['text/plain; charset=utf-8'] || formats['text/plain; charset=us-ascii'] || formats['text/plain'] || formats['text/html'] || '';
    if (!textUrl) return null;
    var cover = formats['image/jpeg'] || '';
    var authors = (book.authors || []).map(function(a) { return a.name; }).join(', ');
    return { title: book.title || 'Untitled', url: GUTENDEX_API + '/' + book.id, src: 'gutendex', image: cover, author: authors };
}

// Normalize Open Library search doc
function openlibraryToNovel(doc) {
    var key = doc.key || '';
    if (!key) return null;
    var cover = doc.cover_i ? 'https://covers.openlibrary.org/b/id/' + doc.cover_i + '-M.jpg' : '';
    return { title: doc.title || 'Untitled', url: 'https://openlibrary.org' + key + '.json', src: 'openlibrary', image: cover, author: (doc.author_name || []).join(', ') };
}

// Normalize PoetryDB poem (encode its title/author into the reader URL)
function poetrydbToNovel(poem) {
    var title = poem.title || 'Untitled Poem';
    var author = poem.author || '';
    var url = POETRYDB_API + '/title/' + encodeURIComponent(title) + '?author=' + encodeURIComponent(author);
    return { title: title, url: url, src: 'poetrydb', image: '', author: author };
}

// Bible API: one passage per card; chapters are generated in the reader
function bibleToNovel(data, url) {
    return { title: data.reference || 'Bible Passage', url: url, src: 'bible', image: '', author: data.translation_name || 'Bible API' };
}

// Rule sources (Settings → Rule Sources) are exposed as `rule:<id>` options.
// Novel rules normalise `list` items into cards that open this app's reader.
function currentRuleSource() {
    if (currentSource.indexOf('rule:') !== 0 || typeof RuleSources === 'undefined') return null;
    return RuleSources.get(currentSource.slice(5));
}

function safeRuleUrl(value, baseUrl) {
    try {
        var u = new URL(String(value || ''), baseUrl || undefined);
        return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch (e) {
        return '';
    }
}

function ruleItemToNovel(item, rule) {
    var url = safeRuleUrl(item.url || item.href || item.link || '', rule.baseUrl);
    var bookId = String(item.id || url || item.title || '');
    var title = String(item.title || item.name || item.id || 'Untitled');
    var author = String(item.author || rule.name || '');
    var cover = safeRuleUrl(item.cover || item.image || '', rule.baseUrl) || '../images/noimage.jpeg';
    var params = [
        'src=rule',
        'id=' + encodeURIComponent(rule.id),
        'bookId=' + encodeURIComponent(bookId),
        'title=' + encodeURIComponent(title),
        'author=' + encodeURIComponent(author),
        'cover=' + encodeURIComponent(cover)
    ].join('&');
    return {
        title: title,
        url: url,
        src: 'rule:' + rule.id,
        image: cover,
        author: author,
        href: '../catalogues/novelplay.html?' + params
    };
}

function loadRuleList(append) {
    var rule = currentRuleSource();
    if (!rule || typeof RuleEngine === 'undefined') {
        showLoading(false);
        isLoading = false;
        showToast('Rule source unavailable', 'error');
        return;
    }
    var seq = novelRequestSeq;
    var pageRule = rule.pages.list;
    var page = append ? pnum : 1;
    var category = (rule.categories || []).find(function(item) { return item.id === currentCategory; });
    // Search overrides categories; categories override the plain list page.
    // Keyword queries must go through RuleEngine.search so the search page's
    // own decoder and fields are used instead of the list page's.
    var request;
    if (searchKeyword && rule.pages.search) {
        request = RuleEngine.search(rule, {
            page: page,
            keyword: searchKeyword,
            idCode: category ? category.id : '0'
        });
    } else {
        request = RuleEngine.list(rule, {
            page: page,
            sourceUrl: (category && category.url) || pageRule.url,
            keyword: searchKeyword,
            idCode: category ? category.id : '0'
        });
    }
    var seq = novelRequestSeq;
    request.then(function(items) {
        if (seq !== novelRequestSeq) return;
        renderNovels(items.map(function(item) { return ruleItemToNovel(item, rule); }), append);
        hasMoreNovels = items.length >= 20;
        if (hasMoreNovels) pnum = page + 1;
        isLoading = false;
        showLoading(false);
    }).catch(function(error) {
        if (seq !== novelRequestSeq) return;
        console.error('Error loading novel rule source:', error);
        if (!append) renderNovels([], false);
        showToast('Rule source failed: ' + (error && error.message ? error.message : 'network error'), 'error');
        isLoading = false;
        showLoading(false);
    });
}

// Load novels from source
function loadNovels(ignoredUrl, append = false) {
    if (isLoading) return;
    isLoading = true;
    showLoading(true);
    var seq = ++novelRequestSeq;

    if (currentRuleSource()) {
        loadRuleList(append);
        return;
    }

    var page = append ? pnum : 1;
    var url = buildListUrl(page);
    currentListUrl = url;

    fetchJSONWithProxy(url)
        .then(function(data) {
            if (seq !== novelRequestSeq) return;
            var novels = [];
            var hasMore = false;

            if (currentSource === 'gutendex') {
                novels = ((data && data.results) || []).map(gutendexToNovel).filter(Boolean);
                hasMore = !!(data && data.next);
            } else if (currentSource === 'openlibrary') {
                novels = ((data && data.docs) || []).map(openlibraryToNovel).filter(Boolean);
                var numFound = (data && (data.numFound || data.num_found)) || 0;
                hasMore = page * 24 < numFound;
            } else if (currentSource === 'poetrydb') {
                var poems = Array.isArray(data) ? data : [];
                novels = poems.slice(0, 24).map(poetrydbToNovel).filter(Boolean);
                hasMore = false;
            } else if (currentSource === 'bible') {
                novels = (data && data.verses) ? [bibleToNovel(data, url)] : [];
                hasMore = false;
            }

            renderNovels(novels, append);
            hasMoreNovels = hasMore && novels.length > 0;
            if (hasMoreNovels) pnum = page + 1;
            isLoading = false;
            showLoading(false);
        })
        .catch(function(error) {
            if (seq !== novelRequestSeq) return;
            console.error('Failed to load novels (' + currentSource + '):', error);
            if (!append) renderNovels([], false);
            showToast('Failed to load books', 'error');
            isLoading = false;
            showLoading(false);
        });
}

// Load categories from source (all categories are predefined per source, no fetch needed)
function loadCategories() {
    document.getElementById('categoryList').innerHTML = '<div class="loading-state"><i class="fas fa-spinner"></i><span>Loading...</span></div>';
    var rule = currentRuleSource();
    if (rule) {
        var categories = Array.isArray(rule.categories) && rule.categories.length
            ? rule.categories
            : [{ id: 'all', name: (typeof ProxySettings !== 'undefined' && ProxySettings.t)
                ? ProxySettings.t('rule_all_items', 'All items') : 'All items' }];
        currentCategory = categories[0].id;
        clearNovelGrid();
        renderCategories(categories);
        loadNovels('', false);
        return;
    }
    var source = NOVEL_SOURCES[currentSource];
    var categories = source ? source.categories : [];
    renderCategories(categories);

    if (categories.length > 0) {
        currentCategory = categories[0].id;
        currentListUrl = '';
        searchKeyword = '';
        pnum = 1;
        hasMoreNovels = true;
        lastFirstNovelUrl = '';
        loadNovels('', false);
    }
}

// Search novels
function searchNovels(keyword) {
    if (!keyword) return;
    novelRequestSeq++;
    isLoading = false;
    clearNovelGrid();
    searchKeyword = keyword;
    currentListUrl = '';
    pnum = 1;
    hasMoreNovels = true;
    loadNovels('', false);
}

// UI strings live in the shared dictionary; no module-local translations.
function localT(key) { return ewtvT(key); }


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
    console.log('=== Novel List Page Loaded ===');
    applyLocalI18n();
    
    // Load source options, honouring the ids saved in Settings > Source Control
    // (localStorage 'novel'); unknown/absent ids fall back to the full list.
    var sourceSelect = document.getElementById('sourceSelect');
    if (sourceSelect) {
        var savedNovel = null;
        try { savedNovel = window.localStorage.getItem('novel'); } catch (e) {}
        var savedNovelIds = savedNovel ? savedNovel.split(',') : null;
        // Walk ids in the user's configured built-in order (Settings > Source
        // Control drag order), filtering by the saved enable-selection.
        var novelIds = Object.keys(NOVEL_SOURCES);
        if (typeof SourceConfig !== 'undefined' && SourceConfig.getBuiltins) {
            var orderedNovel = SourceConfig.getBuiltins('novel').map(function(s) { return s.id; })
                .filter(function(id) { return !!NOVEL_SOURCES[id]; });
            Object.keys(NOVEL_SOURCES).forEach(function(id) {
                if (orderedNovel.indexOf(id) === -1) orderedNovel.push(id);
            });
            novelIds = orderedNovel;
        }
        if (savedNovelIds) {
            var filteredNovel = novelIds.filter(function(id) { return savedNovelIds.indexOf(id) !== -1; });
            if (filteredNovel.length) novelIds = filteredNovel; // unknown/absent ids -> full list
        }
        novelIds.forEach(function(id) {
            var option = document.createElement('option');
            option.value = id;
            option.textContent = NOVEL_SOURCES[id].name;
            sourceSelect.appendChild(option);
        });
        if (typeof RuleSources !== 'undefined') {
            RuleSources.getEnabled('novel').forEach(function(rule) {
                var option = document.createElement('option');
                option.value = 'rule:' + rule.id;
                option.textContent = rule.name + ' (Rule)';
                sourceSelect.appendChild(option);
            });
        }
        currentSource = sourceSelect.value;
        if (window.ReturnNav && window.ReturnNav.persistSelect) {
            window.ReturnNav.persistSelect(sourceSelect, 'ewtv-novel-source');
            currentSource = sourceSelect.value;
        }
    }

    // Load initial data
    loadCategories();

    // Source change handler
    if (sourceSelect) {
        sourceSelect.addEventListener('change', function() {
            currentSource = this.value;
            novelRequestSeq++;
            pnum = 1;
            isLoading = false;
            clearNovelGrid();
            loadCategories();
        });
    }
    
    // Local / Online tab switching
    document.querySelectorAll('.tab-nav .tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { switchLocalTab(this.getAttribute('data-tab')); });
    });

    var localNovelStatus = document.getElementById('localNovelStatus');
    function setLocalNovelStatus(text) {
        if (localNovelStatus) localNovelStatus.textContent = String(text || '');
    }
    function openLocalNovel(mode) {
        if (!window.LocalMediaAdapters || !window.LocalMediaAdapters.novel) {
            setLocalNovelStatus(localT('notLoaded'));
            return;
        }
        setLocalNovelStatus(localT(mode === 'files' ? 'choosingFiles' : 'choosingFolder'));
        window.LocalMediaAdapters.novel.open({
            mode: mode,
            onProgress: function (text) { setLocalNovelStatus(text); },
            onEmpty: function () { setLocalNovelStatus(localT('noTextFiles')); },
            onStageFailed: function (stage) {
                // Prefer the localized copy; the core only supplies English text.
                setLocalNovelStatus(localT(stageStatusKey(stage)));
            }
        });
    }
    // Re-open the previously granted folder without showing a picker.
    function restoreLocalNovel() {
        if (!window.LocalMediaAdapters || !window.LocalMediaAdapters.novel
            || !window.LocalMediaAdapters.novel.restore) {
            setLocalNovelStatus(localT('notLoaded'));
            return;
        }
        setLocalNovelStatus(localT('restoringFolder'));
        window.LocalMediaAdapters.novel.restore({
            onProgress: function (text) { setLocalNovelStatus(text); },
            onEmpty: function () { setLocalNovelStatus(localT('noSavedFolder')); },
            onDenied: function () { setLocalNovelStatus(localT('permDenied')); }
        });
    }
    var localNovelFolderBtn = document.getElementById('localNovelFolderBtn');
    if (localNovelFolderBtn) {
        localNovelFolderBtn.addEventListener('click', function () { openLocalNovel('directory'); });
    }
    var localNovelFilesBtn = document.getElementById('localNovelFilesBtn');
    if (localNovelFilesBtn) {
        localNovelFilesBtn.addEventListener('click', function () { openLocalNovel('files'); });
    }
    var localRestoreBtn = document.getElementById('localRestoreBtn');
    if (localRestoreBtn) {
        localRestoreBtn.addEventListener('click', restoreLocalNovel);
    }

    // Back button
    var backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }
    
    // Menu toggle
    var menuBtn = document.getElementById('menuBtn');
    if (menuBtn) {
        menuBtn.addEventListener('click', function() {
            toggleSidebar();
        });
    }
    
    var toggleSidebarBtn = document.getElementById('toggleSidebar');
    if (toggleSidebarBtn) {
        toggleSidebarBtn.addEventListener('click', function() {
            toggleSidebar();
        });
    }
    
    // Search handlers
    var searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                var keyword = this.value.trim();
                if (keyword) {
                    searchNovels(keyword);
                }
            }
        });
    }
    
    var sidebarSearch = document.getElementById('sidebarSearch');
    if (sidebarSearch) {
        sidebarSearch.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                var keyword = this.value.trim();
                if (keyword) {
                    searchNovels(keyword);
                }
            }
        });
    }
    
    // Scroll to load more: request the next page of the current API list
    var contentArea = document.getElementById('contentArea');
    if (contentArea) {
        contentArea.addEventListener('scroll', function() {
            var scrollTop = this.scrollTop;
            var scrollHeight = this.scrollHeight;
            var height = this.offsetHeight;

            if (scrollTop + height >= scrollHeight - 100) {
                if (!isLoading && hasMoreNovels) {
                    loadNovels('', true);
                }
            }
        });
    }
});
