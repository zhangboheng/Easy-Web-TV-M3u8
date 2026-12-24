// Novel Reader JS - public-apis sources (Books section)
// Native JavaScript (No jQuery)
//
// Reader dispatch uses ?src= gutendex | openlibrary | poetrydb | bible.
// Royal Road / 和图书 parsers removed. All requests use apiproxy.js helpers.

var GUTENDEX_API = 'https://gutendex.com/books';
var OPENLIBRARY_API = 'https://openlibrary.org';
var POETRYDB_API = 'https://poetrydb.org';
var BIBLE_API = 'https://bible-api.com';

// Favorite prefix for localStorage
var FAV_PREFIX = 'fav_novel_';
// Scroll position prefix for every novel source (local files use LocalMediaCore too).
var PROGRESS_PREFIX = 'novelProgress_';

// Global variables
var chapters = [];
var currentChapterIndex = -1;
var currentNovelTitle = '';
var novelInfo = '';
var originUrl = '';
var prevChapterUrl = '';
var nextChapterUrl = '';
var readerSource = '';
var readerInitLink = '';
// Chapter fetches can finish out of order when the reader is switched quickly.
// Only the latest requested chapter may update the DOM or hide the loader.
var chapterRequestSeq = 0;
// Rule-source novel state: content text is cached under one key and split into
// virtual chapters, the same way Gutendex full texts are handled.
var currentRule = null;
var currentRuleBookId = '';

// Helper: escape untrusted plain text before inserting into readerContent
function escapeText(text) {
    return String(text === null || text === undefined ? '' : text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Helper: render plain text as safe HTML paragraphs/lines
function textToHtml(text) {
    var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    var html = '';
    var buffer = [];
    function flush() {
        if (buffer.length) {
            html += '<p>' + escapeText(buffer.join('\n')) + '</p>';
            buffer = [];
        }
    }
    lines.forEach(function(line) {
        if (!line.trim()) flush();
        else buffer.push(line);
    });
    flush();
    return html || '<p>No content available.</p>';
}

// Rule content fields are often innerHTML (`<p>...</p><p>...</p>`). Taking
// textContent directly collapses those block boundaries into one long line, so
// the reader renders a single paragraph. Convert block tags and <br> into
// newlines before the shared paragraph splitter sees the text.
function htmlPayloadToText(payload) {
    var raw = String(payload || '');
    if (!/<[a-z][\s\S]*>/i.test(raw)) return raw;
    if (typeof DOMParser === 'undefined') {
        return raw
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<br\s*\/?\s*>/gi, '\n')
            .replace(/<\/(p|div|section|article|li|h[1-6]|blockquote|tr)>/gi, '\n\n')
            .replace(/<[^>]+>/g, '')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }
    var doc = new DOMParser().parseFromString(raw, 'text/html');
    var skipped = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1 };
    var blocks = /^(P|DIV|SECTION|ARTICLE|LI|H[1-6]|BLOCKQUOTE|TR)$/;
    function walk(node) {
        if (node.nodeType === 3) return node.nodeValue;
        if (node.nodeType !== 1 || skipped[node.tagName]) return '';
        if (node.tagName === 'BR') return '\n';
        var inner = Array.prototype.map.call(node.childNodes, walk).join('');
        return blocks.test(node.tagName) ? '\n' + inner + '\n' : inner;
    }
    return walk(doc.body)
        .replace(/[ \t]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

// Decode the AES-CBC payload used by xbiquge-style chapter pages. The payload
// format is html(x("<base64>", "<utf8 key>", "<base64 iv>")).
function decodeXbiqugePayload(payload) {
    if (!window.CryptoJS) throw new Error('CryptoJS is unavailable');
    var re = /html\(x\(("(?:\\.|[^"\\])*"),\s*("(?:\\.|[^"\\])*"),\s*("(?:\\.|[^"\\])*")\)/g;
    var best = '';
    var bestScore = -1;
    var m;
    while ((m = re.exec(String(payload || ''))) !== null) {
        var args;
        try { args = m.slice(1).map(function(s) { return JSON.parse(s); }); }
        catch (e) { continue; }
        try {
            var decrypted = window.CryptoJS.AES.decrypt(
                { ciphertext: window.CryptoJS.enc.Base64.parse(args[0]) },
                window.CryptoJS.enc.Utf8.parse(args[1]),
                {
                    iv: window.CryptoJS.enc.Base64.parse(args[2]),
                    mode: window.CryptoJS.mode.CBC,
                    padding: window.CryptoJS.pad.ZeroPadding
                }
            );
            var text = decrypted.toString(window.CryptoJS.enc.Utf8).replace(/\0+$/, '');
            var score = (text.match(/<p[^>]*>/gi) || []).length * 100 +
                (text.match(/[\u4e00-\u9fa5]/g) || []).length;
            if (score > bestScore) { best = text; bestScore = score; }
        } catch (e) { /* skip unrelated encrypted blocks */ }
    }
    if (bestScore < 0) throw new Error('Encrypted chapter payload not found');
    return best;
}

// Toast notification system
function showToast(message, type) {
    type = type || 'info';
    var iconMap = {
        success: 'fa-check-circle',
        error: 'fa-exclamation-circle',
        info: 'fa-info-circle',
        warning: 'fa-exclamation-triangle'
    };
    
    var toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.innerHTML = 
        '<i class="fas ' + iconMap[type] + '"></i>' +
        '<span class="toast-message">' + message + '</span>' +
        '<button class="toast-close"><i class="fas fa-times"></i></button>';
    
    document.getElementById('toastContainer').appendChild(toast);
    
    toast.querySelector('.toast-close').addEventListener('click', function() {
        toast.remove();
    });
    
    // Auto remove after 3 seconds
    setTimeout(function() {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(function() { toast.remove(); }, 300);
    }, 3000);
}

// Modal dialog system
function showModal(title, message, onConfirm, type) {
    type = type || 'warning';
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').textContent = message;
    
    var iconClass = type === 'error' ? 'error' : 'warning';
    var modalIcon = document.querySelector('#modalOverlay .modal-icon');
    modalIcon.className = 'modal-icon ' + iconClass;
    var iconI = modalIcon.querySelector('i');
    iconI.className = type === 'error' ? 'fas fa-exclamation-circle' : 'fas fa-exclamation-triangle';
    
    document.getElementById('modalOverlay').classList.remove('hidden');
    
    var confirmBtn = document.getElementById('modalConfirm');
    var cancelBtn = document.getElementById('modalCancel');
    
    // Clone and replace to remove old listeners
    var newConfirmBtn = confirmBtn.cloneNode(true);
    var newCancelBtn = cancelBtn.cloneNode(true);
    confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    
    newConfirmBtn.addEventListener('click', function() {
        document.getElementById('modalOverlay').classList.add('hidden');
        if (onConfirm) onConfirm();
    });
    
    newCancelBtn.addEventListener('click', function() {
        document.getElementById('modalOverlay').classList.add('hidden');
    });
}

// Loading control
function showLoading(show) {
    if (show) {
        document.getElementById('loadingOverlay').classList.remove('hidden');
    } else {
        document.getElementById('loadingOverlay').classList.add('hidden');
    }
}

// Toggle sidebar - toggle chapter list and toolbar visibility
function toggleSidebar() {
    var sidebar = document.getElementById('sidebar');
    var toolbar = document.querySelector('.top-toolbar');
    var readerArea = document.getElementById('readerArea');

    if (window.innerWidth <= 768) {
        sidebar.classList.toggle('show-mobile');
        toolbar.classList.remove('hidden');
        readerArea.classList.remove('expanded');
        return;
    }

    sidebar.classList.toggle('collapsed');

    var isExpanded = !sidebar.classList.contains('collapsed');
    if (isExpanded) {
        toolbar.classList.remove('hidden');
        readerArea.classList.remove('expanded');
    } else {
        toolbar.classList.add('hidden');
        readerArea.classList.add('expanded');
    }

    syncReaderNavHeight();
}

function syncReaderNavHeight() {
    var nav = document.getElementById('readerNav');
    var container = document.querySelector('.reader-container');
    if (!nav || !container) return;
    var visible = window.getComputedStyle(nav).display !== 'none';
    container.style.setProperty(
        '--reader-nav-h',
        visible ? Math.ceil(nav.getBoundingClientRect().height) + 'px' : '0px'
    );
}

function setReaderNavVisible(visible) {
    var nav = document.getElementById('readerNav');
    if (!nav) return;
    nav.style.display = visible ? 'flex' : 'none';
    syncReaderNavHeight();
    syncReadingProgress();
}

function closeMobileDrawer() {
    if (window.innerWidth > 768) return;
    var sidebar = document.getElementById('sidebar');
    if (!sidebar || !sidebar.classList.contains('show-mobile')) return;
    var btn = document.getElementById('toggleSidebar');
    if (btn) btn.click();
    else sidebar.classList.remove('show-mobile');
}

var immersiveFallbackActive = false;

function nativeFullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement ||
        document.msFullscreenElement);
}

function setReaderImmersive(active) {
    var container = document.querySelector('.reader-container');
    if (container) container.classList.toggle('reader-focus', !!active);
    syncReaderFullscreenIcon();
}

function readerFullscreenActive() {
    return nativeFullscreenActive() ||
        !!document.querySelector('.reader-container.reader-focus');
}

function syncReaderFullscreenIcon() {
    var btn = document.getElementById('fullscreenBtn');
    if (!btn) return;
    var icon = btn.querySelector('i');
    var active = readerFullscreenActive();
    if (icon) {
        icon.classList.toggle('fa-compress', active);
        icon.classList.toggle('fa-expand', !active);
    }
}

function syncReaderFullscreenState() {
    if (nativeFullscreenActive()) {
        immersiveFallbackActive = false;
        setReaderImmersive(true);
        return;
    }
    if (!immersiveFallbackActive) setReaderImmersive(false);
    else syncReaderFullscreenIcon();
}

function needsImmersiveReaderFallback() {
    var ua = navigator.userAgent || '';
    var platform = navigator.platform || '';
    if (/iPhone|iPod/i.test(platform) || (/iPhone|iPod/i.test(ua) && !/iPad/i.test(ua))) return true;
    var el = document.documentElement;
    return !(el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen);
}

function enterImmersiveReader() {
    immersiveFallbackActive = true;
    setReaderImmersive(true);
}

function exitImmersiveReader() {
    immersiveFallbackActive = false;
    setReaderImmersive(false);
}

function enterReaderFullscreen() {
    if (needsImmersiveReaderFallback()) {
        enterImmersiveReader();
        return;
    }
    var el = document.documentElement;
    var request = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!request) {
        enterImmersiveReader();
        return;
    }
    try {
        var result = request.call(el);
        if (result && typeof result.then === 'function') {
            result.then(function () {
                if (nativeFullscreenActive()) {
                    immersiveFallbackActive = false;
                    setReaderImmersive(true);
                }
            }, function () { enterImmersiveReader(); });
        } else {
            immersiveFallbackActive = false;
            setReaderImmersive(true);
        }
    } catch (error) {
        enterImmersiveReader();
    }
}

function setupFullscreenButton() {
    var btn = document.getElementById('fullscreenBtn');
    if (!btn) return;

    btn.addEventListener('click', function() {
        // Native fullscreen must exit through the Fullscreen API first.
        // reader-focus is the in-page fallback (and the immersive UI state).
        if (nativeFullscreenActive()) {
            var exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
            if (exit) {
                var result = exit.call(document);
                if (result && typeof result.catch === 'function') result.catch(function () {});
            }
            return;
        }
        var container = document.querySelector('.reader-container');
        if (container && container.classList.contains('reader-focus')) {
            exitImmersiveReader();
            return;
        }
        enterReaderFullscreen();
    });

    ['fullscreenchange', 'webkitfullscreenchange', 'msfullscreenchange'].forEach(function(eventName) {
        document.addEventListener(eventName, syncReaderFullscreenState);
    });
}

// Load favorites
function loadFavorites() {
    var favList = document.getElementById('favList');
    favList.innerHTML = '';
    
    var hasFavorites = false;
    
    Object.keys(localStorage).forEach(function(key) {
        if (key.startsWith(FAV_PREFIX)) {
            hasFavorites = true;
            var url = key.replace(FAV_PREFIX, '');
            var name = localStorage.getItem(key);
            
            var item = document.createElement('div');
            item.className = 'fav-item';
            item.setAttribute('data-url', url);
            item.innerHTML = 
                '<div class="fav-item-info">' +
                    '<div class="fav-item-name">' + escapeHtml(name) + '</div>' +
                '</div>' +
                '<button class="fav-item-remove" title="Remove">' +
                    '<i class="fas fa-times"></i>' +
                '</button>';
            
            favList.appendChild(item);
        }
    });
    
    if (!hasFavorites) {
        favList.innerHTML = 
            '<div class="no-favorites">' +
                '<i class="fas fa-heart-broken"></i>' +
                '<p>No favorites yet</p>' +
            '</div>';
    }
    
    // Bind click events
    var favItems = favList.querySelectorAll('.fav-item');
    favItems.forEach(function(item) {
        item.addEventListener('click', function(e) {
            if (!e.target.closest('.fav-item-remove')) {
                var url = this.getAttribute('data-url');
                var name = this.querySelector('.fav-item-name').textContent;
                document.getElementById('favPanel').classList.remove('show');
                loadChapter(url, name);
            }
        });
    });
    
    var removeBtns = favList.querySelectorAll('.fav-item-remove');
    removeBtns.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var item = this.closest('.fav-item');
            var url = item.getAttribute('data-url');
            
            showModal('Remove Favorite', 'Are you sure you want to remove this from favorites?', function() {
                localStorage.removeItem(FAV_PREFIX + url);
                loadFavorites();
                updateChapterFavorites();
                showToast('Removed from favorites', 'success');
            });
        });
    });
}

// Toggle favorite
function toggleFavorite(url, name) {
    var favKey = FAV_PREFIX + url;
    var isFavorited = localStorage.getItem(favKey) === name;
    
    if (isFavorited) {
        localStorage.removeItem(favKey);
        showToast('Removed from favorites', 'success');
    } else {
        localStorage.setItem(favKey, name);
        showToast('Added to favorites', 'success');
    }
    
    loadFavorites();
    updateChapterFavorites();
}

// Update chapter list favorite icons
function updateChapterFavorites() {
    var items = document.querySelectorAll('.chapter-item');
    items.forEach(function(item) {
        var url = item.getAttribute('data-url');
        var name = item.getAttribute('data-name');
        var favKey = FAV_PREFIX + url;
        var isFav = localStorage.getItem(favKey) === name;
        
        var favBtn = item.querySelector('.fav-btn');
        if (isFav) {
            favBtn.classList.add('active');
        } else {
            favBtn.classList.remove('active');
        }
    });
}

// Render chapter list
function renderChapters(chapterData) {
    var list = document.getElementById('chapterList');
    list.innerHTML = '';
    
    chapters = chapterData;
    
    for (var i = 0; i < chapterData.length; i++) {
        var chapter = chapterData[i];
        var favKey = FAV_PREFIX + chapter.url;
        var isFav = localStorage.getItem(favKey) === chapter.name;
        
        var item = document.createElement('div');
        item.className = 'chapter-item';
        item.setAttribute('data-url', chapter.url);
        item.setAttribute('data-name', chapter.name);
        item.setAttribute('data-index', i);
        item.innerHTML = 
            '<span class="chapter-name">' + escapeHtml(chapter.name) + '</span>' +
            '<button class="fav-btn ' + (isFav ? 'active' : '') + '" title="Add to favorites">' +
                '<i class="fas fa-heart"></i>' +
            '</button>';
        
        list.appendChild(item);
    }
    
    // Bind click events
    var items = list.querySelectorAll('.chapter-item');
    items.forEach(function(item) {
        item.addEventListener('click', function(e) {
            if (!e.target.closest('.fav-btn')) {
                var url = this.getAttribute('data-url');
                var name = this.getAttribute('data-name');
                var index = parseInt(this.getAttribute('data-index'));
                
                document.querySelectorAll('.chapter-item').forEach(function(i) {
                    i.classList.remove('active');
                });
                this.classList.add('active');
                
                currentChapterIndex = index;
                loadChapter(url, name);
            }
        });
    });
    
    var favBtns = list.querySelectorAll('.fav-btn');
    favBtns.forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var item = this.closest('.chapter-item');
            var url = item.getAttribute('data-url');
            var name = item.getAttribute('data-name');
            toggleFavorite(url, name);
        });
    });
}

// Local source helpers: scan metadata is in sessionStorage; File bodies stay in memory-backed object URLs.
var localNovelSession = null;
var localNovelFiles = {};

function decodeLocalText(buffer) {
    if (typeof TextDecoder === 'function') {
        return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    }
    // String.fromCharCode.apply() overflows the stack on large files, so decode
    // in chunks and join instead.
    var bytes = new Uint8Array(buffer);
    var CHUNK = 0x8000;
    var parts = [];
    for (var i = 0; i < bytes.length; i += CHUNK) {
        parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
    }
    return parts.join('');
}

function getLocalNovelSession() {
    if (localNovelSession) return localNovelSession;
    try {
        localNovelSession = JSON.parse(window.sessionStorage.getItem('localMediaNovel') || 'null');
    } catch (error) {
        localNovelSession = null;
    }
    if (!localNovelSession || !Array.isArray(localNovelSession.entries)) localNovelSession = null;
    return localNovelSession;
}

function loadLocalNovel(session) {
    var core = window.LocalMediaCore;
    session = session || getLocalNovelSession();
    if (!session || !core) {
        showToast('No local novel session found.', 'error');
        showLoading(false);
        return;
    }
    chapters = session.entries.map(function (entry) {
        return { url: entry.id, name: entry.path || entry.name, file: null, size: entry.size, lastModified: entry.lastModified };
    });
    currentNovelTitle = session.rootName || 'Local Novels';
    setNovelHeader(currentNovelTitle, session.truncated
        // The scan stopped at its limit, so the book list is incomplete.
        ? 'Only part of the folder was read (too many files or too deeply nested). '
            + 'Move the missing files into a smaller folder and choose again.'
        : (session.resumable
            ? 'Local files are read only in this browser.'
            : 'Files were picked directly, so reloading this page requires choosing them again.'));
    renderChapters(chapters);
    document.getElementById('chapterCount').textContent = chapters.length;
    // Resolve every chapter with one folder scan, then open the book.
    primeLocalNovel().then(function () {
        restoreLocalNovelPosition();
    });
}

// Open the chapter the reader last visited (once), then let normal navigation run.
function restoreLocalNovelPosition() {
    if (!chapters.length) return;
    if (!window.LocalMediaCore) {
        turnPage(chapters[0].url);
        return;
    }
    window.LocalMediaCore.getProgress('localNovel:last').then(function (progress) {
        var index = progress ? parseInt(progress.chapterIndex, 10) : NaN;
        if (!isNaN(index) && index >= 0 && index < chapters.length
            && chapters[index].url === progress.chapterUrl) {
            // One-time migration: the shared progress key is synchronous, so
            // chapter loading need not wait on IndexedDB again.
            try {
                var key = getNovelProgressKey(chapters[index].url);
                if (!localStorage.getItem(key) && typeof progress.scrollTop === 'number') {
                    localStorage.setItem(key, JSON.stringify({
                        chapterIndex: index,
                        chapterUrl: chapters[index].url,
                        scrollTop: progress.scrollTop || 0,
                        ratio: typeof progress.ratio === 'number' ? progress.ratio : 0,
                        updatedAt: progress.updatedAt || Date.now()
                    }));
                }
            } catch (error) { /* storage may be unavailable; keep reading usable */ }
            turnPage(chapters[index].url);
            return;
        }
        turnPage(chapters[0].url);
    });
}

function getNovelBookKey() {
    if (readerSource === 'rule') {
        var ruleId = (currentRule && (currentRule.id || currentRule.idCode)) || '';
        return 'rule:' + ruleId + ':' + (currentRuleBookId || '');
    }
    if (readerSource === 'local') {
        return 'local:' + (currentNovelTitle || '');
    }
    return (readerSource || 'unknown') + ':' + (readerInitLink || currentNovelTitle || '');
}

function getNovelProgressKey(url) {
    return PROGRESS_PREFIX + getNovelBookKey() + ':' + String(url || '');
}

function readNovelProgress(url) {
    if (!url) return null;
    try {
        var raw = localStorage.getItem(getNovelProgressKey(url));
        return raw ? JSON.parse(raw) : null;
    } catch (error) {
        return null;
    }
}

function getReadingRatio() {
    var area = document.getElementById('readerArea');
    if (!area || currentChapterIndex < 0) return 0;
    var max = area.scrollHeight - area.clientHeight;
    if (max <= 0) return 1;
    return Math.min(1, Math.max(0, area.scrollTop / max));
}

function syncReadingProgress() {
    var fill = document.getElementById('readingProgressFill');
    var text = document.getElementById('readingProgressText');
    var bar = document.getElementById('readingProgress');
    var ratio = getReadingRatio();
    if (fill) fill.style.width = (ratio * 100).toFixed(1) + '%';
    if (text) text.textContent = Math.round(ratio * 100) + '%';
    if (bar && chapters.length) {
        var label = typeof pt === 'function' ? pt('play_reading_progress') : 'Reading progress';
        bar.title = label + ' · ' + (currentChapterIndex + 1) + '/' + chapters.length;
    }
}

// Last scroll position in this book, for every source (not just local files).
function saveNovelProgress() {
    if (currentChapterIndex < 0) return;
    var entry = chapters[currentChapterIndex];
    if (!entry) return;
    var readerArea = document.getElementById('readerArea');
    var progress = {
        chapterIndex: currentChapterIndex,
        chapterUrl: entry.url,
        scrollTop: readerArea ? readerArea.scrollTop : 0,
        ratio: getReadingRatio(),
        updatedAt: Date.now()
    };
    try {
        localStorage.setItem(getNovelProgressKey(entry.url), JSON.stringify(progress));
    } catch (error) {
        // Storage may be unavailable in private/file contexts; keep reading usable.
    }
    if (readerSource === 'local' && window.LocalMediaCore) {
        window.LocalMediaCore.saveProgress('localNovel:last', progress);
        window.LocalMediaCore.saveProgress(entry.url, {
            chapterIndex: currentChapterIndex,
            scrollTop: progress.scrollTop,
            updatedAt: progress.updatedAt
        });
    }
}

function restoreChapterScroll(url) {
    var readerArea = document.getElementById('readerArea');
    if (!readerArea) return;
    var saved = readNovelProgress(url);
    readerArea.scrollTop = saved && typeof saved.scrollTop === 'number' ? saved.scrollTop : 0;
}

function findLocalNovelFile(id) {
    var session = getLocalNovelSession();
    if (!session) return Promise.reject(new Error('Local session expired'));
    var meta = session.entries.find(function (entry) { return entry.id === id; });
    if (!meta) return Promise.reject(new Error('Local file not found'));

    return Promise.resolve(localNovelFiles[id] || readLocalEntry(meta)).then(function (entry) {
        if (!entry) throw new Error('Please re-authorize the local folder');
        localNovelFiles[id] = entry;
        return readLocalText(entry, id);
    });
}

// Read one entry from the saved folder through the shared bulk resolver.
function readLocalEntry(meta) {
    if (!window.LocalMediaCore) return Promise.resolve(null);
    return window.LocalMediaCore.resolveEntries([meta], { category: 'novel', handleKey: 'novel' })
        .then(function (resolved) {
            if (resolved.error) throw new Error(resolved.error);
            return resolved.entries[0] || null;
        });
}

// Cache every selected entry with a single folder scan.
function primeLocalNovel() {
    var session = getLocalNovelSession();
    if (!session || !session.entries.length || !window.LocalMediaCore) return Promise.resolve();
    return window.LocalMediaCore.resolveEntries(session.entries, { category: 'novel', handleKey: 'novel' })
        .then(function (resolved) {
            if (resolved.error) return;
            resolved.entries.forEach(function (entry) { localNovelFiles[entry.id] = entry; });
        });
}

function readLocalText(entry, id) {
    return entry.file.arrayBuffer().then(function (buffer) {
        var text;
        try {
            text = decodeLocalText(buffer);
        } catch (error) {
            // Not valid UTF-8: try GB18030 (common for Chinese ebooks). Both
            // decoders must run with fatal:true, otherwise binary junk becomes
            // mojibake instead of an error the reader can act on.
            try {
                text = new TextDecoder('gb18030', { fatal: true }).decode(buffer);
            } catch (fallbackError) {
                throw new Error('This file is not valid UTF-8 or GB18030 text');
            }
        }
        return { html: textToHtml(text), title: entry.name, id: id };
    });
}


function scrollActiveChapterIntoView() {
    var list = document.getElementById('chapterList');
    var active = list ? list.querySelector('.chapter-item.active') : null;
    if (!list || !active) return;
    var listRect = list.getBoundingClientRect();
    var itemRect = active.getBoundingClientRect();
    if (itemRect.top < listRect.top || itemRect.bottom > listRect.bottom) {
        list.scrollTop += itemRect.top - listRect.top - (list.clientHeight - itemRect.height) / 2;
    }
}

function setupSwipeNavigation() {
    var area = document.getElementById('readerArea');
    if (!area) return;
    var startX = 0;
    var startY = 0;
    var tracking = false;

    area.addEventListener('touchstart', function (e) {
        if (window.innerWidth > 768 || e.touches.length !== 1) {
            tracking = false;
            return;
        }
        tracking = true;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
    }, { passive: true });

    area.addEventListener('touchend', function (e) {
        if (!tracking) return;
        tracking = false;
        if (!e.changedTouches || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - startX;
        var dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        var target = dx < 0 ? document.getElementById('nextChapter') : document.getElementById('prevChapter');
        if (target && !target.disabled) target.click();
    }, { passive: true });
}

// In-memory cache for large Gutenberg texts. Chapter URLs are virtual keys;
// loadChapter reads the cached chunk instead of refetching the whole book.
var chapterCache = { data: {} };
function chapterCacheKey(source, textUrl, index) {
    return source + '::' + textUrl + '::' + index;
}

// Load chapter content from the public API source
function loadChapter(url, chapterName) {
    if (window.NovelTTS) window.NovelTTS.stop('chapter-change');
    // Consume the auto-next handoff before any async work so a failed or later
    // manual chapter load can never inherit a stale read-aloud request.
    var autoRead = window.NovelTTS ? window.NovelTTS.shouldAutoStart() : false;
    showLoading(true);
    var seq = ++chapterRequestSeq;
    var source = readerSource;
    var request;

    if (source === 'local') {
        request = findLocalNovelFile(url);
    } else if (source === 'gutendex') {
        var m = String(url).match(/^gutendex::(.+)::(\d+)$/);
        if (!m) {
            request = Promise.reject(new Error('Invalid chapter key'));
        } else {
            var textUrl = m[1];
            var index = parseInt(m[2], 10);
            var cached = chapterCache.data[textUrl];
            var getChunk = cached
                ? Promise.resolve(cached[index])
                : fetchWithProxy(textUrl).then(function(text) {
                    var chunks = splitGutenbergText(text).slice(0, 80);
                    chapterCache.data[textUrl] = chunks;
                    return chunks[index];
                });
            request = getChunk.then(function(chunk) {
                return { html: textToHtml(chunk || 'Chapter not available.'), title: chapterName };
            });
        }
    } else if (source === 'openlibrary') {
        request = fetchJSONWithProxy(url).then(function(work) {
            var desc = work.description;
            if (desc && typeof desc === 'object') desc = desc.value;
            var subjects = (work.subjects || []).slice(0, 12).join(', ');
            var html = '<h2>' + escapeText(work.title || 'Untitled') + '</h2>' + textToHtml(desc || 'No description available.');
            if (subjects) html += '<p><strong>Subjects:</strong> ' + escapeText(subjects) + '</p>';
            if (work.key) html += '<p><a target="_blank" rel="noopener" href="' + escapeText(OPENLIBRARY_API + work.key) + '">View on Open Library</a></p>';
            return { html: html, title: chapterName || work.title };
        });
    } else if (source === 'poetrydb') {
        request = fetchJSONWithProxy(url).then(function(poems) {
            var list = Array.isArray(poems) ? poems : [];
            var poem = list[0] || {};
            var lines = (poem.lines || []).join('\n');
            var html = '<h2>' + escapeText(poem.title || chapterName) + '</h2>';
            if (poem.author) html += '<p><em>' + escapeText(poem.author) + '</em></p>';
            html += textToHtml(lines || 'Poem text not available.');
            return { html: html, title: poem.title || chapterName };
        });
    } else if (source === 'bible') {
        request = fetchJSONWithProxy(url).then(function(data) {
            var verses = data.verses || [];
            var html = '<h2>' + escapeText(data.reference || 'Bible Passage') + '</h2>';
            verses.forEach(function(v) {
                html += '<p><strong>' + escapeText(v.chapter + ':' + v.verse) + '</strong> ' + escapeText(v.text) + '</p>';
            });
            if (!verses.length && data.text) html += textToHtml(data.text);
            return { html: html, title: data.reference || chapterName };
        });
    } else if (source === 'rule') {
        if (!currentRule || typeof RuleEngine === 'undefined') {
            request = Promise.reject(new Error('Rule source is unavailable'));
        } else {
            var chapter = chapters.find(function(c) { return c.id === url; });
            if (!chapter || !chapter.rule) {
                var m = String(url).match(/^rule::(.+)::(\d+)$/);
                if (!m) {
                    request = Promise.reject(new Error('Invalid rule chapter key'));
                } else {
                    var cachedChunks = chapterCache.data[m[1]];
                    var chunk = cachedChunks ? cachedChunks[parseInt(m[2], 10)] : '';
                    request = Promise.resolve({
                        html: textToHtml(chunk || 'Chapter not available.'),
                        title: chapterName
                    });
                }
            } else {
                var detailKey = 'rule:' + currentRule.id + ':' + chapter.rule.idCode + ':' + chapter.rule.cidCode;
                var cachedText = chapterCache.data[detailKey];
                if (typeof cachedText === 'string') {
                    request = Promise.resolve({ html: textToHtml(cachedText), title: chapterName });
                } else {
                    request = fetchRuleContentPages(currentRule, {
                        idCode: chapter.rule.idCode,
                        cidCode: chapter.rule.cidCode,
                        page: 1,
                        sourceUrl: chapter.sourceUrl || ''
                    }).then(function(payload) {
                        var decode = (currentRule.pages.content || {}).decode;
                        var ready = decode === 'aes-xbiquge'
                            ? Promise.resolve().then(function() { return decodeXbiqugePayload(payload); })
                            : Promise.resolve(payload);
                        return ready.then(function(raw) {
                            var text = htmlPayloadToText(raw)
                                .replace(/更多内容加载中[^\n]*/g, '')
                                .replace(/\n{3,}/g, '\n\n')
                                .trim();
                            chapterCache.data[detailKey] = text;
                            return { html: textToHtml(text || 'Chapter not available.'), title: chapterName };
                        });
                    });
                }
            }
        }
    } else {
        request = Promise.reject(new Error('Unsupported novel source'));
    }

    request.then(function(result) {
        if (seq !== chapterRequestSeq) return;
        var displayTitle = result.title || chapterName || 'Chapter';
        var chapterTitleEl = document.getElementById('chapterTitle');
        chapterTitleEl.textContent = displayTitle;
        chapterTitleEl.title = displayTitle;
        var titleDisplay = document.getElementById('chapterTitleDisplay');
        if (titleDisplay) titleDisplay.textContent = displayTitle;
        document.getElementById('readerContent').innerHTML = result.html || '<p>Unable to load content.</p>';

        document.getElementById('prevChapter').disabled = currentChapterIndex <= 0;
        document.getElementById('nextChapter').disabled = currentChapterIndex >= chapters.length - 1;
        prevChapterUrl = currentChapterIndex > 0 ? chapters[currentChapterIndex - 1].url : '';
        nextChapterUrl = currentChapterIndex < chapters.length - 1 ? chapters[currentChapterIndex + 1].url : '';
        setReaderNavVisible(true);
        restoreChapterScroll(url);
        syncReadingProgress();
        saveNovelProgress();
        scrollActiveChapterIntoView();
        if (autoRead && window.NovelTTS) {
            window.NovelTTS.startFrom(document.getElementById('readerContent'), true);
        }
        if (window.innerWidth <= 768) {
            document.getElementById('sidebar').classList.remove('show-mobile');
        }
        document.getElementById('chapterCount').textContent = chapters.length;
    })
    .catch(function(error) {
        if (seq !== chapterRequestSeq) return;
        console.error('Failed to load chapter:', error);
        setReaderNavVisible(false);
        // Surface the actionable reason (e.g. "not valid UTF-8 or GB18030")
        // instead of a generic message that hides it.
        var reason = (error && error.message) ? error.message : '';
        showToast(reason || 'Failed to load chapter content. Please try again.', 'error');
        document.getElementById('readerContent').innerHTML = '<p style="text-align:center;color:rgba(255,255,255,0.5);">' +
            escapeText(reason || 'Unable to load chapter content. Please try another chapter.') + '</p>';
    })
    .finally(function() {
        if (seq !== chapterRequestSeq) return;
        showLoading(false);
    });
}

// Content templates with {page:1} paginate the text: keep reading pages until
// a fetch fails or a repeated page shows up (sites repeat the last page past
// the end). A failed first page still fails the load; later failures keep what
// was collected. Pages with a decoder (e.g. aes-xbiquge) are not paginated so
// the payload stays intact for the decoder.
function fetchRuleContentPages(rule, ctx) {
    var pageRule = (rule.pages && rule.pages.content) || {};
    var paginated = String(pageRule.url || '').indexOf('{page:1}') !== -1 && !pageRule.decode;
    var seen = {};
    var collected = [];
    var load = function(page) {
        return RuleEngine.content(rule, Object.assign({}, ctx, { page: page })).then(function(items) {
            var payload = (items || []).map(function(item) {
                return item.payload || item.text || item.content || item.html || '';
            }).join('\n');
            var isNew = payload && seen[payload] === undefined;
            if (isNew) { seen[payload] = true; collected.push(payload); }
            if (!paginated || !isNew || page >= 60) return collected.join('\n');
            return load(page + 1);
        }, function(err) {
            if (page === 1) throw err;
            return collected.join('\n');
        });
    };
    return load(1);
}

// Rule source: fetch the configured content page once, then split its text
// into readable parts with the same Gutenberg chunker.
function loadRuleNovel(ruleId, bookId) {
    if (typeof RuleSources === 'undefined' || typeof RuleEngine === 'undefined') {
        showToast('Rule source engine is unavailable', 'error');
        showLoading(false);
        return;
    }
    var rule = RuleSources.get(ruleId);
    if (!rule) {
        showToast('Rule source not found', 'error');
        showLoading(false);
        return;
    }
    currentRule = rule;
    currentRuleBookId = bookId;
    showLoading(true);
    var params = new URLSearchParams(window.location.search);
    var title = params.get('title') || bookId;
    var author = params.get('author') || '';
    setNovelHeader(title, (author ? 'Author: ' + author + '\n\n' : '') +
        'Loaded from a configured rule source.');
    var cover = params.get('cover');
    if (cover) {
        var coverEl = document.getElementById('novelCover');
        if (coverEl) coverEl.src = cover;
    }

    // Detail-style rules describe a book page whose chapters are fetched on demand.
    if (rule.pages && rule.pages.detail) {
        // Composite ids like "26/Slug" give the reader a real book URL for
        // JSON APIs that build chapter links from the detail page address.
        var detailCtx = { idCode: bookId, page: 1, keyword: title };
        if (String(bookId).indexOf('/') !== -1 && rule.baseUrl) {
            try { detailCtx.sourceUrl = new URL('books/' + bookId + '/', rule.baseUrl).href; }
            catch (e) { /* fall back to the rule's own baseUrl */ }
        }
        RuleEngine.detail(rule, detailCtx).then(function(items) {
            chapters = (items || []).map(function(item, i) {
                var virtualId = 'rulechapter-' + i;
                return {
                    id: virtualId,
                    url: virtualId,
                    name: item.title || item.name || ('Chapter ' + (i + 1)),
                    rule: { idCode: bookId, cidCode: String(item.id || (i + 1)) },
                    sourceUrl: item.url || ''
                };
            });
            if (!chapters.length) throw new Error('No chapters available from this rule');
            renderChapters(chapters);
            currentChapterIndex = 0;
            var first = document.querySelector('.chapter-item');
            if (first) first.classList.add('active');
            loadChapter(chapters[0].id, chapters[0].name);
        }).catch(function(error) {
            console.error('Error loading rule novel chapters:', error);
            showToast('Failed to load chapters: ' + (error && error.message ? error.message : 'rule error'), 'error');
            showLoading(false);
        });
        return;
    }

    // Content-only rules fetch one full text and split it into readable parts.
    if (!rule.pages || !rule.pages.content) {
        showToast('Rule source has no content page', 'error');
        showLoading(false);
        return;
    }
    fetchRuleContentPages(rule, { idCode: bookId, page: 1 }).then(function(raw) {
        var text = htmlPayloadToText(raw)
            .replace(/更多内容加载中[^\n]*/g, '')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        var chunks = splitGutenbergText(text).slice(0, 80);
        if (!chunks.length) throw new Error('No text available from this rule');
        var cacheKey = ruleId + ':' + bookId;
        chapterCache.data[cacheKey] = chunks;
        chapters = chunks.map(function(chunk, i) {
            return { name: 'Part ' + (i + 1), url: chapterCacheKey('rule', cacheKey, i) };
        });
        renderChapters(chapters);
        currentChapterIndex = 0;
        var first = document.querySelector('.chapter-item');
        if (first) first.classList.add('active');
        loadChapter(chapters[0].url, chapters[0].name);
    }).catch(function(error) {
        console.error('Error loading rule novel:', error);
        showToast('Failed to load book: ' + (error && error.message ? error.message : 'rule error'), 'error');
        showLoading(false);
    });
}

// Set the novel info panel and title from parsed metadata
function setNovelHeader(title, info) {
    currentNovelTitle = title || 'Unknown Title';
    novelInfo = info || 'No description available.';
    document.getElementById('novelTitle').textContent = currentNovelTitle;
    document.getElementById('infoTitle').textContent = currentNovelTitle;
    document.getElementById('infoContent').textContent = novelInfo;
    document.title = currentNovelTitle + ' - Novel Reader';
}

// Split Gutenberg plain text into roughly equal readable chapters
function splitGutenbergText(text) {
    var clean = String(text || '').replace(/\r\n/g, '\n');
    var startMarker = clean.indexOf('*** START OF');
    var endMarker = clean.indexOf('*** END OF');
    if (startMarker > -1) clean = clean.slice(startMarker);
    if (endMarker > startMarker && endMarker > -1) clean = clean.slice(0, endMarker);

    var lines = clean.split('\n');
    var maxChars = 14000;
    var result = [];
    var current = [];
    var size = 0;
    lines.forEach(function(line) {
        current.push(line);
        size += line.length + 1;
        if (size >= maxChars) {
            result.push(current.join('\n'));
            current = [];
            size = 0;
        }
    });
    if (current.join('\n').trim()) result.push(current.join('\n'));
    return result.length ? result : [clean];
}

// Gutendex: fetch metadata + full plain text, split into chapters
function parseGutendex(metaUrl) {
    var bookId = String(metaUrl).match(/\/books\/(\d+)/);
    var apiUrl = bookId ? GUTENDEX_API + '/' + bookId[1] + '/' : metaUrl;
    fetchJSONWithProxy(apiUrl)
        .then(function(book) {
            var formats = book.formats || {};
            var textUrl = formats['text/plain; charset=utf-8'] || formats['text/plain; charset=us-ascii'] || formats['text/plain'] || formats['text/html'];
            if (!textUrl) throw new Error('No readable text format');
            var authors = (book.authors || []).map(function(a) { return a.name; }).join(', ');
            var summary = (book.summaries || [])[0] || (book.subjects || []).slice(0, 8).join(', ');
            setNovelHeader(book.title, (authors ? 'Author: ' + authors + '\n\n' : '') + (summary || 'No description available.'));
            return fetchWithProxy(textUrl).then(function(text) {
                var chunks = splitGutenbergText(text).slice(0, 80);
                chapterCache.data[textUrl] = chunks;
                chapters = chunks.map(function(chunk, i) {
                    return { name: 'Part ' + (i + 1), url: chapterCacheKey('gutendex', textUrl, i) };
                });
                renderChapters(chapters);
                currentChapterIndex = 0;
                var first = document.querySelector('.chapter-item');
                if (first) first.classList.add('active');
                loadChapter(chapters[0].url, chapters[0].name);
            });
        })
        .catch(function(error) {
            console.error('Failed to load Gutendex book:', error);
            showToast('Failed to load book. Please try again.', 'error');
            showLoading(false);
        });
}

// Open Library: metadata only (full text is not exposed by this API)
function parseOpenLibrary(workUrl) {
    fetchJSONWithProxy(workUrl)
        .then(function(work) {
            var desc = work.description;
            if (desc && typeof desc === 'object') desc = desc.value;
            var subjects = (work.subjects || []).slice(0, 10).join(', ');
            setNovelHeader(work.title, (desc || 'No description available.') + (subjects ? '\n\nSubjects: ' + subjects : ''));
            chapters = [{ name: 'Book Details', url: workUrl }];
            renderChapters(chapters);
            currentChapterIndex = 0;
            var first = document.querySelector('.chapter-item');
            if (first) first.classList.add('active');
            loadChapter(workUrl, 'Book Details');
        })
        .catch(function(error) {
            console.error('Failed to load Open Library work:', error);
            showToast('Failed to load book. Please try again.', 'error');
            showLoading(false);
        });
}

// PoetryDB: the list URL points at one poem; nearby poems become chapters
function parsePoetryDB(poemUrl) {
    fetchJSONWithProxy(poemUrl)
        .then(function(poems) {
            var list = Array.isArray(poems) ? poems : [];
            var poem = list[0] || {};
            setNovelHeader(poem.title || 'Poem', (poem.author ? 'Author: ' + poem.author + '\n\n' : '') + (poem.linecount ? poem.linecount + ' lines' : 'PoetryDB public-domain poem'));
            chapters = list.slice(0, 24).map(function(item, i) {
                return { name: item.title || ('Poem ' + (i + 1)), url: POETRYDB_API + '/title/' + encodeURIComponent(item.title || '') + '?author=' + encodeURIComponent(item.author || '') };
            });
            if (!chapters.length) chapters = [{ name: poem.title || 'Poem', url: poemUrl }];
            renderChapters(chapters);
            currentChapterIndex = 0;
            var first = document.querySelector('.chapter-item');
            if (first) first.classList.add('active');
            loadChapter(chapters[0].url, chapters[0].name);
        })
        .catch(function(error) {
            console.error('Failed to load PoetryDB poem:', error);
            showToast('Failed to load poem. Please try again.', 'error');
            showLoading(false);
        });
}

// Bible API: passage + adjacent chapters of the same book
function parseBible(passageUrl) {
    fetchJSONWithProxy(passageUrl)
        .then(function(data) {
            var firstVerse = (data.verses || [])[0] || {};
            var book = firstVerse.book_name || (data.reference || '').replace(/\s*\d.*$/, '') || 'John';
            var chapter = firstVerse.chapter || parseInt((data.reference || '').match(/(\d+)/) || [0, 1], 10) || 1;
            setNovelHeader(data.reference || 'Bible Passage', (data.translation_name || 'Bible API') + '\n\n' + (data.translation_note || ''));
            chapters = [];
            for (var c = Math.max(1, chapter - 2); c <= chapter + 2; c++) {
                chapters.push({ name: book + ' ' + c, url: BIBLE_API + '/' + encodeURIComponent(book + ' ' + c) + '?translation=web' });
            }
            renderChapters(chapters);
            currentChapterIndex = 0;
            var first = document.querySelector('.chapter-item');
            if (first) first.classList.add('active');
            loadChapter(passageUrl, data.reference || 'Bible Passage');
        })
        .catch(function(error) {
            console.error('Failed to load Bible passage:', error);
            showToast('Failed to load passage. Please try again.', 'error');
            showLoading(false);
        });
}

// Turn page (prev/next)
function turnPage(url) {
    if (!url) return;
    
    // Find chapter index
    for (var i = 0; i < chapters.length; i++) {
        if (chapters[i].url === url) {
            currentChapterIndex = i;
            break;
        }
    }
    
    loadChapter(url, '');
    
    // Update active state
    document.querySelectorAll('.chapter-item').forEach(function(item) {
        item.classList.remove('active');
    });
    var activeItem = document.querySelector('.chapter-item[data-url="' + url + '"]');
    if (activeItem) activeItem.classList.add('active');
    scrollActiveChapterIntoView();
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Novel Reader JS Loaded ===');
    
    // Load favorites
    loadFavorites();
    
    setupFullscreenButton();
    setupSwipeNavigation();
    window.addEventListener('resize', function () {
        syncReaderNavHeight();
        syncReadingProgress();
    });

    // Parse URL parameters
    var params = new URLSearchParams(window.location.search);
    var initlink = params.get('web') || '';
    var srcParam = params.get('src') || '';
    var bookIdParam = params.get('bookId') || '';
    readerSource = srcParam;
    readerInitLink = initlink;

    console.log('Init link:', initlink, 'source:', srcParam);

    if ((initlink && srcParam) || (srcParam === 'rule' && bookIdParam)) {
        showLoading(true);
        if (srcParam === 'local') {
            loadLocalNovel();
        } else if (srcParam === 'gutendex') {
            parseGutendex(initlink);
        } else if (srcParam === 'openlibrary') {
            parseOpenLibrary(initlink);
        } else if (srcParam === 'poetrydb') {
            parsePoetryDB(initlink);
        } else if (srcParam === 'bible') {
            parseBible(initlink);
        } else if (srcParam === 'rule') {
            var ruleId = params.get('id') || '';
            var bookId = params.get('bookId') || initlink;
            loadRuleNovel(ruleId, bookId);
        } else {
            showToast('Unsupported novel source.', 'error');
            showLoading(false);
        }
    } else if (srcParam === 'local') {
        showLoading(true);
        loadLocalNovel();
    } else {
        showToast('No novel URL provided', 'warning');
        showLoading(false);
    }
    
    var scrollSaveTimer = null;
    var localReaderArea = document.getElementById('readerArea');
    if (localReaderArea) {
        localReaderArea.addEventListener('scroll', function () {
            syncReadingProgress();
            if (scrollSaveTimer) clearTimeout(scrollSaveTimer);
            scrollSaveTimer = setTimeout(saveNovelProgress, 250);
        });
    }


    // UI Event handlers
    // Toggle Sidebar button
    var toggleSidebarBtn = document.getElementById('toggleSidebar');
    if (toggleSidebarBtn) {
        toggleSidebarBtn.addEventListener('click', function() {
            toggleSidebar();
        });
    }
    
    var backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../routes/novel.html';
        });
    }
    
    var favBtn = document.getElementById('favBtn');
    if (favBtn) {
        favBtn.addEventListener('click', function() {
            document.getElementById('favPanel').classList.toggle('show');
        });
    }
    
    var closeFavPanel = document.getElementById('closeFavPanel');
    if (closeFavPanel) {
        closeFavPanel.addEventListener('click', function() {
            document.getElementById('favPanel').classList.remove('show');
        });
    }
    
    var infoBtn = document.getElementById('infoBtn');
    if (infoBtn) {
        infoBtn.addEventListener('click', function() {
            var novelInfo = document.getElementById('novelInfo');
            if (novelInfo.style.display === 'none' || !novelInfo.style.display) {
                novelInfo.style.display = 'block';
            } else {
                novelInfo.style.display = 'none';
            }
        });
    }
    
    var prevChapter = document.getElementById('prevChapter');
    if (prevChapter) {
        prevChapter.addEventListener('click', function() {
            if (prevChapterUrl) {
                turnPage(prevChapterUrl);
            }
        });
    }
    
    var nextChapter = document.getElementById('nextChapter');
    if (nextChapter) {
        nextChapter.addEventListener('click', function() {
            if (nextChapterUrl) {
                turnPage(nextChapterUrl);
            }
        });
    }
    
    // Close panels when clicking outside
    document.addEventListener('click', function(e) {
        var favPanel = document.getElementById('favPanel');
        var favBtnEl = document.getElementById('favBtn');
        if (!favPanel.contains(e.target) && !favBtnEl.contains(e.target)) {
            favPanel.classList.remove('show');
        }
    });
    
    // Keyboard navigation
    document.addEventListener('keydown', function(e) {
        var tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' ||
            (e.target && e.target.isContentEditable)) return;
        if (e.key === 'ArrowLeft' && prevChapterUrl) {
            turnPage(prevChapterUrl);
        } else if (e.key === 'ArrowRight' && nextChapterUrl) {
            turnPage(nextChapterUrl);
        }
    });
    
    // Chapter search functionality
    var chapterSearch = document.getElementById('chapterSearch');
    if (chapterSearch) {
        chapterSearch.addEventListener('input', function() {
            var keyword = this.value.toLowerCase();
            document.querySelectorAll('.chapter-item').forEach(function(item) {
                var name = item.querySelector('.chapter-name').textContent.toLowerCase();
                if (name.indexOf(keyword) > -1) {
                    item.style.display = '';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    }
    
    // GitHub button
    var githubBtn = document.getElementById('githubBtn');
    if (githubBtn) {
        githubBtn.addEventListener('click', function() {
            window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
        });
    }
    
    // Font settings functionality
    var currentFontSize = 18;
    var currentFontFamily = "Georgia, 'Times New Roman', serif";
    var currentTheme = 'dark';
    var currentLineHeight = '1.9';
    var currentParagraphSpacing = '1.5em';
    
    // Toggle font panel
    var fontBtn = document.getElementById('fontBtn');
    if (fontBtn) {
        fontBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            closeMobileDrawer();
            var fontPanel = document.getElementById('fontPanel');
            fontPanel.classList.toggle('show');
        });
    }
    
    // Close font panel when clicking outside
    document.addEventListener('click', function(e) {
        var fontPanel = document.getElementById('fontPanel');
        var fontBtnEl = document.getElementById('fontBtn');
        if (fontPanel && fontBtnEl && !fontPanel.contains(e.target) && !fontBtnEl.contains(e.target)) {
            fontPanel.classList.remove('show');
        }
    });
    
    // Increase font size
    var fontIncrease = document.getElementById('fontIncrease');
    if (fontIncrease) {
        fontIncrease.addEventListener('click', function() {
            if (currentFontSize < 32) {
                currentFontSize += 2;
                updateFontSize();
            }
        });
    }
    
    // Decrease font size
    var fontDecrease = document.getElementById('fontDecrease');
    if (fontDecrease) {
        fontDecrease.addEventListener('click', function() {
            if (currentFontSize > 12) {
                currentFontSize -= 2;
                updateFontSize();
            }
        });
    }
    
    // Font family change
    var fontFamily = document.getElementById('fontFamily');
    if (fontFamily) {
        fontFamily.addEventListener('change', function() {
            currentFontFamily = this.value;
            updateFontFamily();
        });
    }
    
    var readerTheme = document.getElementById('readerTheme');
    if (readerTheme) {
        readerTheme.addEventListener('change', function() {
            currentTheme = this.value;
            updateReaderStyle();
        });
    }

    var lineSpacing = document.getElementById('lineSpacing');
    if (lineSpacing) {
        lineSpacing.addEventListener('change', function() {
            currentLineHeight = this.value;
            updateReaderStyle();
        });
    }

    var paragraphSpacing = document.getElementById('paragraphSpacing');
    if (paragraphSpacing) {
        paragraphSpacing.addEventListener('change', function() {
            currentParagraphSpacing = this.value;
            updateReaderStyle();
        });
    }

    function updateFontSize() {
        document.getElementById('currentFontSize').textContent = currentFontSize + 'px';
        document.getElementById('readerContent').style.fontSize = currentFontSize + 'px';
        // Save to localStorage
        localStorage.setItem('novelFontSize', currentFontSize);
    }
    
    function updateFontFamily() {
        document.getElementById('readerContent').style.fontFamily = currentFontFamily;
        // Save to localStorage
        localStorage.setItem('novelFontFamily', currentFontFamily);
    }
    
    function updateReaderStyle() {
        var container = document.querySelector('.reader-container');
        var content = document.getElementById('readerContent');
        if (container) container.setAttribute('data-reader-theme', currentTheme);
        if (container) container.style.setProperty('--novel-paragraph-spacing', currentParagraphSpacing);
        if (content) content.style.lineHeight = currentLineHeight;
        localStorage.setItem('novelTheme', currentTheme);
        localStorage.setItem('novelLineHeight', currentLineHeight);
        localStorage.setItem('novelParagraphSpacing', currentParagraphSpacing);
    }

    function loadReaderStyleSettings() {
        var savedTheme = localStorage.getItem('novelTheme');
        var savedLineHeight = localStorage.getItem('novelLineHeight');
        var savedParagraphSpacing = localStorage.getItem('novelParagraphSpacing');
        if (savedTheme && ['dark', 'sepia', 'light'].indexOf(savedTheme) >= 0) currentTheme = savedTheme;
        if (savedLineHeight) currentLineHeight = savedLineHeight;
        if (savedParagraphSpacing) currentParagraphSpacing = savedParagraphSpacing;
        var themeSelect = document.getElementById('readerTheme');
        var lineSelect = document.getElementById('lineSpacing');
        var paragraphSelect = document.getElementById('paragraphSpacing');
        if (themeSelect) themeSelect.value = currentTheme;
        if (lineSelect) lineSelect.value = currentLineHeight;
        if (paragraphSelect) paragraphSelect.value = currentParagraphSpacing;
        updateReaderStyle();
    }

    // Load saved font settings
    function loadFontSettings() {
        var savedFontSize = localStorage.getItem('novelFontSize');
        var savedFontFamily = localStorage.getItem('novelFontFamily');
        
        if (savedFontSize) {
            currentFontSize = parseInt(savedFontSize);
            document.getElementById('currentFontSize').textContent = currentFontSize + 'px';
            document.getElementById('readerContent').style.fontSize = currentFontSize + 'px';
        }
        
        if (savedFontFamily) {
            currentFontFamily = savedFontFamily;
            var fontFamilySelect = document.getElementById('fontFamily');
            if (fontFamilySelect) fontFamilySelect.value = savedFontFamily;
            document.getElementById('readerContent').style.fontFamily = savedFontFamily;
        }
    }
    
    // Initialize font settings on page load
    loadFontSettings();
    loadReaderStyleSettings();
    syncReadingProgress();
});
