/**
 * Manga Reader - public-apis source (xkcd), local files and rule sources
 * Native JavaScript (No jQuery)
 *
 * xkcd provides actual comic images, one issue per chapter. Local manga and
 * rule sources work through the same reader. MangaDex / MangaPill were removed.
 */

const XKCD_API = 'https://xkcd.com';
const MANGA_FAV_PREFIX = 'fav_manga_';

// State
let currentManga = null;
let currentChapter = null;
let chapters = [];
let currentPageIndex = 0;
let currentPages = [];
let mangaInfo = null;
// Scroll mode shows every page vertically like before; opening one switches to
// single-page mode at that index until the user returns to all pages.
let isScrollMode = true;
let localMangaSession = null;
let localMangaFiles = {};
// Rule-source reader state: `currentRule` is the config behind src=rule, and
// `currentRuleMangaId` is the list-page id used for {idCode} placeholders.
let currentRule = null;
let currentRuleMangaId = '';
// Object URLs created for rendered PDF pages. They are not part of the core
// objectUrls registry, so they must be revoked here when a chapter is replaced.
let pdfObjectUrls = [];
// Message shown under the reader when a PDF was cut off at PDF_LIMITS.MAX_PAGES.
let pendingPdfNotice = '';
// Message shown when the folder scan stopped at its entry/depth limit.
const TRUNCATED_NOTICE = 'Only part of the folder was read (too many files or too deeply '
    + 'nested). Move the missing chapters into a smaller folder and choose again.';
let localTruncatedNotice = '';

function getLocalMangaSession() {
    if (localMangaSession) return localMangaSession;
    try {
        localMangaSession = JSON.parse(window.sessionStorage.getItem('localMediaManga') || 'null');
    } catch (error) {
        localMangaSession = null;
    }
    if (!localMangaSession || !Array.isArray(localMangaSession.groups)) localMangaSession = null;
    return localMangaSession;
}

function saveLocalMangaProgress() {
    if (!currentChapter) return;
    window.LocalMediaCore.saveProgress(currentChapter, {
        pageIndex: currentPageIndex,
        updatedAt: Date.now()
    });
}

function loadLocalManga() {
    const session = getLocalMangaSession();
    if (!session) {
        showError('No local manga session found');
        return;
    }
    chapters = session.groups.map(function (group) {
        var isPdf = group.entries.length === 1 && /\.pdf$/i.test(group.entries[0].name || '');
        return {
            id: group.id,
            name: group.name,
            attributes: {
                chapter: group.name,
                title: isPdf ? 'PDF' : group.entries.length + ' image(s)'
            },
            pageUrl: '',
            localEntries: group.entries
        };
    });
    document.getElementById('mangaTitle').textContent = session.rootName || 'Local manga';
    var mangaHint = session.resumable
        ? 'Local images stay in this browser.'
        : 'Files were picked directly, so reloading this page requires choosing them again.';
    if (session.truncated) {
        // The folder scan hit its entry/depth limit, so some files are missing.
        // Keep the notice so loadChapter() can restore it instead of overwriting
        // it with the chapter name.
        mangaHint = TRUNCATED_NOTICE;
    }
    localTruncatedNotice = session.truncated ? TRUNCATED_NOTICE : '';
    document.getElementById('currentChapter').textContent = mangaHint;
    displayChapters();
    if (chapters.length) loadChapter(chapters[0].id);
}

async function resolveLocalMangaEntryList(entries) {
    // One folder scan (or one staged-file read) for the whole chapter; entries
    // already resolved are reused.
    var pending = entries.filter(function (entry) { return !localMangaFiles[entry.id]; });
    if (!pending.length) {
        return entries.map(function (entry) { return localMangaFiles[entry.id]; });
    }
    var resolved = await window.LocalMediaCore.resolveEntries(
        pending, { category: 'manga', handleKey: 'manga' });
    if (resolved.error) throw new Error(resolved.error);
    resolved.entries.forEach(function (entry) { localMangaFiles[entry.id] = entry; });
    var missing = pending.filter(function (entry) { return !localMangaFiles[entry.id]; });
    if (missing.length) throw new Error('Some local files could not be found; choose them again');
    return entries.map(function (entry) { return localMangaFiles[entry.id]; });
}

// ---- PDF support: each PDF file is rendered to per-page images with pdf.js ----

var PDFJS_SOURCES = [
    // Prefer the vendored copy (offline); fall back to a public CDN.
    '../vendor/pdfjs/pdf.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    'https://unpkg.com/pdfjs-dist@3.11.174/legacy/build/pdf.min.js'
];
var PDFJS_WORKER = [
    '../vendor/pdfjs/pdf.worker.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    'https://unpkg.com/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js'
];
var pdfjsLibPromise = null;

function isPdfEntry(entry) {
    return entry && entry.file && /\.pdf$/i.test(entry.name || entry.path || '');
}

function loadScript(src) {
    return new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = function () { reject(new Error('Failed to load ' + src)); };
        document.head.appendChild(script);
    });
}

async function ensurePdfJs() {
    if (window.pdfjsLib) return window.pdfjsLib;
    if (!pdfjsLibPromise) {
        pdfjsLibPromise = (async function () {
            var lastError = null;
            for (var i = 0; i < PDFJS_SOURCES.length; i++) {
                try {
                    await loadScript(PDFJS_SOURCES[i]);
                    if (window.pdfjsLib) {
                        // Worker source mirrors the library source so versions always match.
                        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER[i];
                        return window.pdfjsLib;
                    }
                } catch (error) {
                    lastError = error;
                }
            }
            throw new Error('PDF renderer (pdf.js) could not be loaded' +
                (lastError ? ': ' + lastError.message : ''));
        })();
        pdfjsLibPromise.catch(function () { pdfjsLibPromise = null; });
    }
    return pdfjsLibPromise;
}

// ---- PDF rendering -------------------------------------------------------
// PDFs can hold thousands of pages. Cap how many we rasterise per open so a
// single huge book cannot freeze the tab or exhaust memory on a phone; the
// reader is told when a file was cut short. Every produced URL is tracked in
// pdfObjectUrls so switching chapters can release it.
var PDF_LIMITS = {
    MAX_PAGES: 400,   // pages rasterised per PDF per open
    BATCH: 4          // pages rendered between yields to the browser
};

// Progress callback: ({done, total, truncated}) => void.
var pdfProgressReporter = null;

// Cancellation token of the running render; bumping it stops older work.
var pdfRenderToken = null;

function pdfYield() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
}

// Render one PDF into page images, yielding between small batches so the reader
// stays responsive and can show progress on long documents.
async function renderPdfEntry(entry, onProgress) {
    const file = entry.file;
    if (!file) throw new Error('PDF file not available; choose the folder again');
    const pdfjsLib = await ensurePdfJs();
    const buffer = await file.arrayBuffer();
    const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
    const token = {};
    pdfRenderToken = token;
    const urls = [];
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const total = Math.min(doc.numPages, PDF_LIMITS.MAX_PAGES);
    const report = onProgress || pdfProgressReporter;

    async function renderPage(num) {
        const page = await doc.getPage(num);
        // Render at ~1600px on the long edge: crisp on desktop, memory-safe on phones.
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(3, Math.max(1, 1600 / Math.max(base.width, base.height)));
        const viewport = page.getViewport({ scale: scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await page.render({ canvasContext: context, viewport: viewport }).promise;
        const blob = await new Promise(function (resolve) {
            canvas.toBlob(resolve, 'image/jpeg', 0.85);
        });
        page.cleanup();
        return blob;
    }

    try {
        for (let num = 1; num <= total; num++) {
            // A new chapter must stop this render instead of piling on memory.
            if (token.cancelled) break;
            const blob = await renderPage(num);
            if (blob) {
                const url = URL.createObjectURL(blob);
                pdfObjectUrls.push(url);
                urls.push(url);
            }
            if (report && (num % PDF_LIMITS.BATCH === 0 || num === total)) {
                report({ done: num, total: total, truncated: doc.numPages > total });
            }
            // Hand the main thread back so the UI can paint progress.
            if (num % PDF_LIMITS.BATCH === 0) await pdfYield();
        }
    } finally {
        canvas.width = canvas.height = 0; // release canvas memory
        // Free the parsed document + its worker buffers as soon as we are done.
        if (doc && typeof doc.destroy === 'function') {
            try { await doc.destroy(); } catch (e) { /* nothing left to free */ }
        }
        if (pdfRenderToken === token) pdfRenderToken = null;
    }
    if (!urls.length) throw new Error('PDF has no readable pages');
    return { urls: urls, total: total, truncated: doc.numPages > total, cancelled: !!token.cancelled };
}

// Stop the PDF render that is currently running (if any).
function cancelPdfRender() {
    if (pdfRenderToken) pdfRenderToken.cancelled = true;
}

// Release every page image produced by previous PDF renders.
function releasePdfObjectUrls() {
    while (pdfObjectUrls.length) {
        const url = pdfObjectUrls.pop();
        try { URL.revokeObjectURL(url); } catch (e) { /* already gone */ }
    }
}

// Revoke the remaining PDF page images when the page goes away.
window.addEventListener('pagehide', releasePdfObjectUrls);


// Get all reader params from URL
function getReaderParams() {
    const params = new URLSearchParams(window.location.search);
    return {
        src: params.get('src') || '',
        id: params.get('id') || params.get('mangaId'),
        mangaId: params.get('mangaId') || params.get('id'),
        chapterId: params.get('chapter'),
        title: params.get('title') || '',
        cover: params.get('cover') || ''
    };
}

// DOM Ready
document.addEventListener('DOMContentLoaded', function() {
    const p = getReaderParams();

    if (p.src === 'local') {
        loadLocalManga();
    } else if (p.src === 'rule' && p.id && p.mangaId) {
        loadRuleManga(p.id, p.mangaId, p.chapterId);
    } else if (p.src === 'xkcd' && p.id) {
        loadXkcd(p.id, p.chapterId);
    } else if (p.id) {
        showError('Source unavailable');
    } else {
        showError('No manga specified');
    }

    setupEventListeners();
});

// Toggle sidebar - toggle chapter list and toolbar visibility
function toggleSidebar() {
    var sidebar = document.getElementById('sidebar');
    var toolbar = document.querySelector('.top-toolbar');
    var readerArea = document.getElementById('readerWrapper');
    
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
        readerArea.classList.remove('expanded');
    } else {
        toolbar.classList.add('hidden');
        readerArea.classList.add('expanded');
    }
}

// ---- Fullscreen / immersive reader ---------------------------------------
let immersiveFallbackActive = false;

function nativeFullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement ||
        document.msFullscreenElement);
}

function setReaderImmersive(active) {
    const container = document.querySelector('.reader-container');
    if (container) container.classList.toggle('reader-focus', !!active);
    syncReaderFullscreenIcon();
}

function readerFullscreenActive() {
    return nativeFullscreenActive() ||
        !!document.querySelector('.reader-container.reader-focus');
}

function syncReaderFullscreenIcon() {
    const btn = document.getElementById('fullscreenBtn');
    if (!btn) return;
    const icon = btn.querySelector('i');
    const active = readerFullscreenActive();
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
    // Chrome for iOS is WebKit under the hood and has no element fullscreen.
    // Safari on iPhone has the same restriction; only <video> can go native.
    const ua = navigator.userAgent || '';
    const platform = navigator.platform || '';
    if (/iPhone|iPod/i.test(platform) || (/iPhone|iPod/i.test(ua) && !/iPad/i.test(ua))) return true;
    const el = document.documentElement;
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
    const el = document.documentElement;
    const request = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!request) {
        enterImmersiveReader();
        return;
    }
    try {
        const result = request.call(el);
        // A rejected promise means the browser refused fullscreen (policy,
        // inline frame, iOS WebKit exposing a prefix but rejecting it).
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
    const btn = document.getElementById('fullscreenBtn');
    if (!btn) return;

    btn.addEventListener('click', function() {
        // A real native fullscreen must be exited through the Fullscreen API;
        // reader-focus is only the in-page fallback (or the immersive UI state).
        if (nativeFullscreenActive()) {
            const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
            if (exit) {
                const result = exit.call(document);
                if (result && typeof result.catch === 'function') result.catch(function () {});
            }
            return;
        }
        const container = document.querySelector('.reader-container');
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

// Setup Event Listeners
function setupEventListeners() {
    // Toggle sidebar button
    document.getElementById('toggleSidebar').addEventListener('click', function() {
        toggleSidebar();
    });

    // Favorites panel
    const favoriteBtn = document.getElementById('favoriteBtn');
    if (favoriteBtn) {
        favoriteBtn.addEventListener('click', function() {
            const panel = document.getElementById('favoritePanel');
            panel.classList.toggle('show');
            document.getElementById('mangaInfoPanel').classList.remove('show');
            loadMangaFavorites();
        });
    }
    
    // Back button
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../routes/manga.html';
    });
    
    // Chapter search
    document.getElementById('chapterSearch').addEventListener('input', function() {
        const query = this.value.toLowerCase();
        document.querySelectorAll('.chapter-item').forEach(function(item) {
            const name = item.querySelector('.chapter-name').textContent.toLowerCase();
            item.style.display = name.includes(query) ? '' : 'none';
        });
    });
    
    // Navigation buttons
    document.getElementById('prevPageBtn').addEventListener('click', function() {
        if (currentPageIndex > 0) {
            currentPageIndex--;
            displayCurrentPage();
        }
    });
    
    document.getElementById('nextPageBtn').addEventListener('click', function() {
        if (currentPageIndex < currentPages.length - 1) {
            currentPageIndex++;
            displayCurrentPage();
        }
    });
    
    document.getElementById('prevChapterBtn').addEventListener('click', function() {
        const currentIndex = chapters.findIndex(c => c.id === currentChapter);
        if (currentIndex < chapters.length - 1) {
            loadChapter(chapters[currentIndex + 1].id);
        }
    });
    
    document.getElementById('nextChapterBtn').addEventListener('click', function() {
        const currentIndex = chapters.findIndex(c => c.id === currentChapter);
        if (currentIndex > 0) {
            loadChapter(chapters[currentIndex - 1].id);
        }
    });
    
    // Random chapter button
    document.getElementById('scrollModeBtn').addEventListener('click', function() {
        if (chapters.length > 0) {
            const randomIndex = Math.floor(Math.random() * chapters.length);
            loadChapter(chapters[randomIndex].id);
        }
    });

    // All-pages image -> single page at the clicked index; keyboard equivalent.
    const readerWrapper = document.getElementById('readerWrapper');
    function openClickedPage(e) {
        const thumb = e.target && e.target.closest
            ? e.target.closest('.manga-page[data-page-index]')
            : null;
        if (!thumb) return;
        // Space would otherwise scroll the chapter while opening a page.
        if (e.type === 'keydown') e.preventDefault();
        openPage(thumb.getAttribute('data-page-index'));
    }
    if (readerWrapper) {
        readerWrapper.addEventListener('click', openClickedPage);
        readerWrapper.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                openClickedPage(e);
            }
        });
    }

    const allPagesBtn = document.getElementById('allPagesBtn');
    if (allPagesBtn) allPagesBtn.addEventListener('click', showAllPages);

    const pageInput = document.getElementById('pageInput');
    function jumpToEnteredPage() {
        if (isScrollMode || !currentPages.length || !pageInput) return;
        const page = Number(pageInput.value);
        if (!Number.isFinite(page) || page < 1) {
            pageInput.value = currentPageIndex + 1;
            return;
        }
        openPage(page - 1);
    }
    if (pageInput) {
        pageInput.addEventListener('change', jumpToEnteredPage);
        pageInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                // blur() fires change, so the single change handler does the jump.
                pageInput.blur();
            }
        });
    }

    const stepUp = document.getElementById('pageStepUp');
    const stepDown = document.getElementById('pageStepDown');
    if (stepUp) stepUp.addEventListener('click', function() {
        if (isScrollMode || !currentPages.length) return;
        openPage(currentPageIndex + 1);
    });
    if (stepDown) stepDown.addEventListener('click', function() {
        if (isScrollMode || !currentPages.length) return;
        openPage(currentPageIndex - 1);
    });
    
    // Info panel
    document.getElementById('infoBtn').addEventListener('click', function() {
        document.getElementById('mangaInfoPanel').classList.toggle('show');
        document.getElementById('favoritePanel').classList.remove('show');
    });
    
    // Fullscreen. iPhone browsers (including Chrome for iOS/WebKit) do not
    // support Fullscreen API for non-video elements, so use an in-page
    // immersive reader there; other browsers use the real Fullscreen API.
    setupFullscreenButton();
    
    // GitHub
    document.getElementById('githubBtn').addEventListener('click', function() {
        window.open('https://github.com/zhangboheng/Easy-Web-TV-M3u8', '_blank');
    });
    
    // Close favorites when clicking outside the panel/button
    document.addEventListener('click', function(e) {
        const panel = document.getElementById('favoritePanel');
        const btn = document.getElementById('favoriteBtn');
        if (panel && btn && !panel.contains(e.target) && !btn.contains(e.target)) {
            panel.classList.remove('show');
        }
    });

    // Keyboard navigation
    document.addEventListener('keydown', function(e) {
        const inField = e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
        if (inField) {
            if (e.key === 'Escape') e.target.blur();
            return;
        }
        if (e.key === 'Escape') {
            document.getElementById('favoritePanel').classList.remove('show');
            const container = document.querySelector('.reader-container');
            if (container && container.classList.contains('reader-focus')) {
                exitImmersiveReader();
            }
            return;
        }
        if ((e.key === 'g' || e.key === 'G') && !e.ctrlKey && !e.metaKey && !e.altKey && !isScrollMode) {
            const jumpInput = document.getElementById('pageInput');
            if (jumpInput) { jumpInput.focus(); jumpInput.select(); }
            return;
        }
        if (e.key === 'ArrowLeft') {
            document.getElementById('prevPageBtn').click();
        } else if (e.key === 'ArrowRight') {
            document.getElementById('nextPageBtn').click();
        } else if (e.key === 'ArrowUp') {
            document.getElementById('prevChapterBtn').click();
        } else if (e.key === 'ArrowDown') {
            document.getElementById('nextChapterBtn').click();
        }
    });
    
    // Click on reader area to navigate (single-page mode only). Gallery
    // thumbnails have their own click handler and must not also step pages.
    document.getElementById('readerWrapper').addEventListener('click', function(e) {
        if (isScrollMode) return;
        if (e.target && e.target.closest && e.target.closest('.manga-page[data-page-index]')) return;
        const width = this.offsetWidth;
        const rect = this.getBoundingClientRect();
        const clickX = e.pageX - rect.left;
        
        if (clickX < width / 3) {
            document.getElementById('prevPageBtn').click();
        } else if (clickX > width * 2 / 3) {
            document.getElementById('nextPageBtn').click();
        }
    });
}

// Load xkcd: one issue, plus previous/next issues as "chapters".
async function loadXkcd(comicId, chapterId) {
    try {
        showLoading('Loading comic...');
        const num = parseInt(comicId, 10);
        if (!num || num < 1) throw new Error('Invalid comic number');

        const comic = await fetchJSONWithProxy(`${XKCD_API}/${num}/info.0.json`);
        if (!comic || !comic.img) throw new Error('Comic not found');

        currentManga = comic;
        mangaInfo = comic;
        document.getElementById('mangaTitle').textContent = '#' + comic.num + ' ' + (comic.safe_title || comic.title);
        document.getElementById('mangaInfoTitle').textContent = comic.safe_title || comic.title;
        document.getElementById('mangaCover').src = comic.img;
        document.getElementById('mangaTags').innerHTML = '<span class="tag">xkcd</span><span class="tag">' + escapeHtml(comic.year + '-' + comic.month + '-' + comic.day) + '</span>';
        document.getElementById('mangaInfoContent').innerHTML = '<p>' + escapeHtml(comic.alt || '') + '</p><p>' + escapeHtml(comic.transcript || '') + '</p>';
        document.title = (comic.title || 'xkcd') + ' - Manga Reader';

        chapters = [];
        const latest = await fetchJSONWithProxy(`${XKCD_API}/info.0.json`).catch(() => ({ num: num }));
        const max = latest && latest.num ? latest.num : num;
        for (var n = Math.min(max, num + 3); n >= Math.max(1, num - 3); n--) {
            chapters.push({ id: String(n), attributes: { chapter: n, title: 'Issue ' + n } });
        }

        displayChapters();
        await loadChapter(chapterId || String(num));
    } catch (error) {
        console.error('Error loading manga (xkcd):', error);
        showError('Failed to load comic: ' + error.message);
    }
}

function ruleAbsoluteUrl(value, base) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    try {
        var u = new URL(raw, base || undefined);
        return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch (error) {
        return '';
    }
}

function normalizeRuleChapters(items, mangaId) {
    return (items || []).map(function(item, index) {
        var rawTitle = String(item.title || item.name || '').trim();
        var numMatch = rawTitle.match(/^\s*(\d+)/);
        var chapterNum = numMatch ? numMatch[1] : String(item.id || (index + 1));
        var title = rawTitle.replace(/^\s*\d+\s*/, '').trim() || rawTitle || ('Chapter ' + chapterNum);
        var chapterId = String(item.id || item.url || ('chapter-' + index));
        return {
            id: chapterId,
            pageUrl: '',
            attributes: { chapter: chapterNum, title: title },
            rule: { idCode: mangaId, cidCode: String(item.id || (index + 1)) }
        };
    });
}

// Baozimh (包子漫画) ships a JSON chapter API keyed by the numeric manga id
// embedded in the manga page (data-mid), which the rule's detail page extracts.
function baozimhApiJson(path) {
    if (typeof fetchJSONWithProxy === 'function') return fetchJSONWithProxy(path);
    if (typeof fetch !== 'function') return Promise.reject(new Error('fetch is unavailable'));
    return fetch(path).then(function(response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
    });
}

function decodeBaozimhChapters(items, mangaId) {
    var mid = String((items && items[0] && items[0].mid) || '').trim();
    if (!/^[0-9]+$/.test(mid)) {
        throw new Error('Baozi manga id missing');
    }
    return baozimhApiJson('https://v2.apikk.top/api/manga/get?mid=' + mid + '&mode=all')
        .then(function(data) {
            var list = data && data.data && Array.isArray(data.data.chapters) ? data.data.chapters : [];
            return list.map(function(chapter) {
                var attrs = chapter.attributes || {};
                var slug = String(attrs.slug || chapter.id || '').trim();
                return {
                    id: slug || String(chapter.id || ''),
                    pageUrl: '',
                    attributes: {
                        chapter: attrs.order != null ? String(attrs.order) : '',
                        title: String(attrs.title || '')
                    },
                    rule: { idCode: mangaId, cidCode: slug }
                };
            }).filter(function(chapter) { return chapter.id; });
        });
}

// Baozimh obfuscates each chapter's image list. Decoding matches the site's own
// chapter-decoder runtime: strip the J7r/nQ markers, reassemble the segments
// around the fixed kD/W4s markers, reverse alternating 7-char chunks, remap the
// custom base64 alphabet and base64-decode into a JSON image list.
var BAOZIMH_IMAGE_HOSTS = {
    c: { 2: 'https://c-nd2-1.6wm.top', default: 'https://c-nd3-1.6wm.top' },
    t: { 2: 'https://t-nd2-1.6wm.top', default: 'https://t-nd3-1.6wm.top' }
};

function decodeBaozimhImages(payload) {
    var data;
    try { data = typeof payload === 'string' ? JSON.parse(payload) : payload; }
    catch (error) { return []; }
    var images = data && data.data && data.data.info && data.data.info.images;
    var encoded = images && typeof images.images === 'string' ? images.images : '';
    if (encoded.indexOf('J7r') === -1 || encoded.slice(-2) !== 'nQ') return [];
    var body = encoded.slice(3, encoded.length - 2);
    var length = body.length - 2 - 3;
    if (length <= 0) return [];
    var n7 = Math.floor(length / 3);
    var a04 = Math.floor((length - n7) / 2);
    var rest = (length - n7) - a04;
    if (body.slice(a04, a04 + 2) !== 'kD') return [];
    if (body.slice(a04 + 2 + rest, a04 + 2 + rest + 3) !== 'W4s') return [];
    var reassembled = body.slice(a04 + 2 + rest + 3) +
        body.slice(0, a04) +
        body.slice(a04 + 2, a04 + 2 + rest);
    var rotated = '';
    for (var k = 0, i = 0; i < reassembled.length; k++, i += 7) {
        var chunk = reassembled.slice(i, i + 7);
        rotated += k % 2 === 1 ? chunk.split('').reverse().join('') : chunk;
    }
    var inAlphabet = '_-9876543210abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var outAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    var mapped = '';
    for (var j = 0; j < rotated.length; j++) {
        var index = inAlphabet.indexOf(rotated.charAt(j));
        if (index === -1) return [];
        mapped += outAlphabet.charAt(index);
    }
    var b64 = mapped.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    var list;
    try {
        var binary = atob(b64);
        var bytes = new Uint8Array(binary.length);
        for (var b = 0; b < binary.length; b++) bytes[b] = binary.charCodeAt(b);
        list = JSON.parse(new TextDecoder().decode(bytes));
    } catch (error) { return []; }
    if (!Array.isArray(list)) return [];
    var line = Number(images.line) || 1;
    var routeHosts = BAOZIMH_IMAGE_HOSTS.c;
    var host = line === 2 ? routeHosts[2] : routeHosts.default;
    return list.map(function(img) {
        var path = String((img && img.url) || '');
        return /^https?:\/\//.test(path) ? path : host + path;
    }).filter(function(url) { return /^https?:\/\//.test(url); });
}

function updateRuleMangaInfo(title, cover, ruleName) {
    document.getElementById('mangaTitle').textContent = title;
    document.getElementById('mangaInfoTitle').textContent = title;
    if (cover) document.getElementById('mangaCover').src = cover;
    document.getElementById('mangaTags').innerHTML =
        '<span class="tag">' + escapeHtml(ruleName || 'Rule source') + '</span>';
    document.getElementById('mangaInfoContent').innerHTML =
        '<p>' + escapeHtml(title) + '</p><p>Loaded from a configured rule source.</p>';
    document.title = title + ' - Manga Reader';
}

async function loadRuleManga(ruleId, mangaId, chapterId) {
    try {
        if (typeof RuleSources === 'undefined' || typeof RuleEngine === 'undefined') {
            throw new Error('Rule source engine is unavailable');
        }
        var rule = RuleSources.get(ruleId);
        if (!rule) throw new Error('Rule source not found');
        if (!rule.pages || !rule.pages.detail) {
            throw new Error('Rule source has no detail page');
        }
        currentRule = rule;
        currentRuleMangaId = mangaId;
        showLoading('Loading manga...');
        var p = getReaderParams();
        var items = await RuleEngine.detail(rule, {
            idCode: mangaId,
            page: 1,
            keyword: p.title || ''
        });
        var detailDecode = (rule.pages.detail || {}).decode;
        chapters = detailDecode === 'baozimh-chapters'
            ? await decodeBaozimhChapters(items, mangaId)
            : normalizeRuleChapters(items, mangaId);
        if (!chapters.length) throw new Error('No chapters available from this rule');
        updateRuleMangaInfo(p.title || mangaId, p.cover || '', rule.name);
        currentManga = { title: p.title || mangaId, cover: p.cover || '' };
        mangaInfo = currentManga;
        displayChapters();
        await loadChapter(chapterId || chapters[0].id);
    } catch (error) {
        console.error('Error loading manga (rule):', error);
        showError('Failed to load manga: ' + error.message);
    }
}

// ---- Chapter favorites ---------------------------------------------------
// Local manga cannot be restored after a reload (file handles live in
// sessionStorage), so only online/rule chapters get a favorite heart.
function canFavoriteMangaChapter() {
    const src = getReaderParams().src;
    return !!src && src !== 'local';
}

function mangaFavoriteUrl(chapterId) {
    const p = getReaderParams();
    if (!p.src || p.src === 'local' || !chapterId) return '';
    const query = new URLSearchParams();
    query.set('src', p.src);
    if (p.src === 'rule') {
        if (p.id) query.set('id', p.id);
        if (p.mangaId) query.set('mangaId', p.mangaId);
        if (p.title) query.set('title', p.title);
        if (p.cover) query.set('cover', p.cover);
    } else if (p.id) {
        query.set('id', p.id);
    }
    query.set('chapter', chapterId);
    return 'mangaplay.html?' + query.toString();
}

function mangaFavoriteName(chapter) {
    const p = getReaderParams();
    const title = (mangaInfo && (mangaInfo.safe_title || mangaInfo.title)) ||
        (currentManga && (currentManga.safe_title || currentManga.title)) ||
        p.title || document.getElementById('mangaTitle').textContent || 'Manga';
    const chapterTitle = chapter.attributes.title || ('Chapter ' + chapter.attributes.chapter);
    return title + ' - Ch. ' + chapter.attributes.chapter + ': ' + chapterTitle;
}

function toggleMangaFavorite(url, name, btn) {
    if (!url || !window.localStorage) return;
    const key = MANGA_FAV_PREFIX + url;
    const wasFavorite = window.localStorage.getItem(key) === name;
    if (wasFavorite) {
        window.localStorage.removeItem(key);
    } else {
        window.localStorage.setItem(key, name);
    }
    if (btn) btn.classList.toggle('active', !wasFavorite);
    loadMangaFavorites();
}

function refreshMangaFavoriteButtons() {
    document.querySelectorAll('.chapter-item .favorite-btn').forEach(function(btn) {
        const key = MANGA_FAV_PREFIX + btn.getAttribute('data-url');
        btn.classList.toggle('active', window.localStorage.getItem(key) === btn.getAttribute('data-name'));
    });
}

function loadMangaFavorites() {
    const content = document.getElementById('favoriteContent');
    const count = document.getElementById('favCount');
    if (!content || !window.localStorage) return;

    const favorites = [];
    try {
        Object.keys(window.localStorage).forEach(function(key) {
            if (key.indexOf(MANGA_FAV_PREFIX) === 0) {
                favorites.push({ url: key.slice(MANGA_FAV_PREFIX.length), name: window.localStorage.getItem(key) || '' });
            }
        });
    } catch (error) {
        favorites.length = 0;
    }
    if (count) count.textContent = favorites.length;

    if (!favorites.length) {
        content.innerHTML =
            '<div class="no-chapters" style="padding: 20px; height: auto;">' +
                '<i class="fas fa-heart-broken" style="font-size: 24px; margin-bottom: 10px;"></i>' +
                '<span data-pt="play_no_favorites">' +
                    (typeof pt === 'function' ? pt('play_no_favorites') : 'No favorites yet') +
                '</span>' +
            '</div>';
        return;
    }

    content.innerHTML = '';
    favorites.forEach(function(fav) {
        const item = document.createElement('div');
        item.className = 'favorite-item';
        item.setAttribute('data-url', fav.url);
        item.innerHTML =
            '<i class="fas fa-book-open"></i>' +
            '<span>' + escapeHtml(fav.name) + '</span>' +
            '<i class="fas fa-times remove-fav" title="Remove"></i>';
        content.appendChild(item);
    });

    content.querySelectorAll('.favorite-item').forEach(function(item) {
        item.addEventListener('click', function(e) {
            if (e.target.classList.contains('remove-fav')) return;
            window.location.href = this.getAttribute('data-url');
        });
    });
    content.querySelectorAll('.remove-fav').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const item = this.closest('.favorite-item');
            if (!item) return;
            window.localStorage.removeItem(MANGA_FAV_PREFIX + item.getAttribute('data-url'));
            loadMangaFavorites();
            refreshMangaFavoriteButtons();
        });
    });
}

// Display Chapters
function displayChapters() {
    if (chapters.length === 0) {
        document.getElementById('chapterList').innerHTML = `
            <div class="no-chapters">
                <i class="fas fa-book"></i>
                <span>No chapters available</span>
            </div>
        `;
        return;
    }
    
    document.getElementById('chapterCount').textContent = chapters.length;
    
    let html = '';
    const favTitle = typeof pt === 'function' ? pt('play_add_favorite') : 'Add to favorites';
    chapters.forEach((chapter, index) => {
        const chapterNum = chapter.attributes.chapter || '?';
        const title = chapter.attributes.title || `Chapter ${chapterNum}`;
        const isCurrent = chapter.id === currentChapter;
        const favUrl = canFavoriteMangaChapter() ? mangaFavoriteUrl(chapter.id) : '';
        const favName = favUrl ? mangaFavoriteName(chapter) : '';
        const isFav = favUrl && window.localStorage &&
            window.localStorage.getItem(MANGA_FAV_PREFIX + favUrl) === favName;
        const favHtml = favUrl
            ? `<i class="fas fa-heart favorite-btn ${isFav ? 'active' : ''}" data-url="${escapeHtml(favUrl)}" data-name="${escapeHtml(favName)}" title="${escapeHtml(favTitle)}" data-pt-title="play_add_favorite"></i>`
            : '';
        
        html += `
            <div class="chapter-item ${isCurrent ? 'active' : ''}" data-id="${escapeHtml(chapter.id)}">
                <div class="chapter-icon">
                    <i class="fas fa-book-open"></i>
                </div>
                <span class="chapter-name">Ch. ${escapeHtml(String(chapterNum))}: ${escapeHtml(title)}</span>
                ${favHtml}
            </div>
        `;
    });
    
    document.getElementById('chapterList').innerHTML = html;
    
    // Click handler
    document.querySelectorAll('.chapter-item').forEach(function(item) {
        item.addEventListener('click', function(e) {
            const favBtn = e.target.closest ? e.target.closest('.favorite-btn') : null;
            if (favBtn) {
                e.stopPropagation();
                toggleMangaFavorite(favBtn.getAttribute('data-url'), favBtn.getAttribute('data-name'), favBtn);
                return;
            }
            const id = this.dataset.id;
            loadChapter(id);
        });
    });
}

// Load Chapter (one xkcd issue, or a chapter from a rule/local source)
async function loadChapter(chapterId) {
    try {
        currentChapter = chapterId;

        document.querySelectorAll('.chapter-item').forEach(function(item) {
            item.classList.remove('active');
        });
        // Never interpolate an id into a CSS selector: a file name containing a
        // quote or backslash would throw a SyntaxError (or silently not match).
        let activeItem = null;
        document.querySelectorAll('.chapter-item').forEach(function(item) {
            if (item.dataset.id === chapterId) activeItem = item;
        });
        if (activeItem) activeItem.classList.add('active');

        showLoading('Loading chapter pages...');
        const src = getReaderParams().src;

        // Drop page images rendered for the previous chapter before building new
        // ones, otherwise every PDF chapter switch leaks its JPEG blobs.
        // Also stop any in-flight PDF render so two books never render at once.
        cancelPdfRender();
        releasePdfObjectUrls();
        pendingPdfNotice = '';

        if (getReaderParams().src === 'local') {
            const chapter = chapters.find(c => c.id === chapterId);
            if (!chapter) throw new Error('Chapter not found');
            const files = await resolveLocalMangaEntryList(chapter.localEntries);
            const imageUrls = [];
            let pdfTruncated = false;
            let pdfTotal = 0;
            for (const entry of files) {
                if (isPdfEntry(entry)) {
                    // One PDF file contributes one or more rendered pages. Long
                    // documents report progress and stop at PDF_LIMITS.MAX_PAGES.
                    const rendered = await renderPdfEntry(entry, function (state) {
                        if (state.total > 1) {
                            showLoading('Rendering PDF ' + state.done + ' / ' + state.total + ' pages...');
                        }
                    });
                    imageUrls.push(...rendered.urls);
                    if (rendered.truncated) {
                        pdfTruncated = true;
                        pdfTotal = rendered.total;
                    }
                } else {
                    imageUrls.push(window.LocalMediaCore.getObjectUrl(entry.id, entry.file));
                }
            }
            currentPages = imageUrls;
            currentPageIndex = 0;
            document.getElementById('currentChapter').textContent = localTruncatedNotice
                ? localTruncatedNotice
                : 'Local: ' + (chapter.name || chapterId);
            pendingPdfNotice = pdfTruncated
                ? 'Showing the first ' + pdfTotal + ' pages of a longer PDF.'
                : '';
            const progress = await window.LocalMediaCore.getProgress(chapterId);
            if (progress && !isNaN(progress.pageIndex) && progress.pageIndex >= 0 && progress.pageIndex < currentPages.length) {
                currentPageIndex = parseInt(progress.pageIndex, 10);
            }
        } else if (src === 'xkcd') {
            const num = parseInt(chapterId, 10);
            const comic = await fetchJSONWithProxy(`${XKCD_API}/${num}/info.0.json`);
            if (!comic || !comic.img) throw new Error('Comic not found');
            currentPages = [comic.img];
            currentPageIndex = 0;
            document.getElementById('currentChapter').textContent = '#' + comic.num + ' ' + (comic.safe_title || comic.title);
        } else if (src === 'rule') {
            if (!currentRule || typeof RuleEngine === 'undefined') {
                throw new Error('Rule source is unavailable');
            }
            const chapter = chapters.find(c => c.id === chapterId);
            if (!chapter) throw new Error('Chapter not found');
            const contentDecode = (currentRule.pages.content || {}).decode;
            if (contentDecode === 'baozimh-images') {
                const items = await RuleEngine.content(currentRule, {
                    idCode: chapter.rule.idCode || currentRuleMangaId,
                    cidCode: chapter.rule.cidCode,
                    page: 1
                });
                const first = items[0] || {};
                const mid = String(first.mid || '').trim();
                const cs = String(first.cs || '').trim();
                if (!/^[0-9]+$/.test(mid) || !/^[0-9]+$/.test(cs)) {
                    throw new Error('Baozi chapter id missing');
                }
                const payload = await baozimhApiJson(
                    'https://v2.apikk.top/api/v2/chapter/getinfo?m=' + mid + '&c=' + cs);
                currentPages = decodeBaozimhImages(payload);
            } else {
                // Content templates with {page:1} paginate the chapter: keep
                // reading pages until a fetch fails or nothing new shows up
                // (sites repeat the last page past the end). A failed first
                // page still fails the load; later failures keep what we have.
                let contentPage = 1;
                const seen = {};
                const collected = [];
                const template = ((currentRule.pages.content || {}).url) || '';
                const paginated = template.indexOf('{page:1}') !== -1;
                while (true) {
                    let urls = [];
                    try {
                        const items = await RuleEngine.content(currentRule, {
                            idCode: chapter.rule.idCode || currentRuleMangaId,
                            cidCode: chapter.rule.cidCode,
                            page: contentPage
                        });
                        urls = items.map(function(item) {
                            return ruleAbsoluteUrl(item.url || item.image || item.src || item.href || item.cover, currentRule.baseUrl);
                        }).filter(Boolean);
                    } catch (err) {
                        if (contentPage === 1) throw err;
                        break;
                    }
                    let fresh = 0;
                    urls.forEach(function(u) {
                        if (!seen[u]) { seen[u] = true; collected.push(u); fresh++; }
                    });
                    if (!paginated || fresh === 0 || contentPage >= 60) break;
                    contentPage++;
                }
                currentPages = collected;
            }
            currentPageIndex = 0;
            document.getElementById('currentChapter').textContent =
                'Ch. ' + chapter.attributes.chapter + ': ' + chapter.attributes.title;
        } else {
            throw new Error('Unsupported manga source');
        }

        if (currentPages.length === 0) throw new Error('No pages available');
        if (src === 'rule' && currentRule && currentRule.pages && currentRule.pages.content &&
            currentRule.pages.content.unscramble === 'gigaviewer-tile-4x4') {
            currentPages = await unscrambleGigaviewerPages(currentPages);
        }
        isScrollMode = true;
        displayPages();
        updateNavigation();
    } catch (error) {
        console.error('Error loading chapter:', error);
        showError('Failed to load chapter: ' + error.message);
    }
}

// Rebuild GigaViewer pages whose 4x4 tiles were drawn out of order. Each page
// is redrawn onto a canvas and exported as a blob URL; any page that cannot be
// decoded (CORS, non-822x1200 size) falls back to its original URL.
function loadImageForUnscramble(url) {
    return new Promise(function(resolve, reject) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() { resolve(img); };
        img.onerror = function() { reject(new Error('image load failed')); };
        img.src = url;
    });
}

function canvasToBlobUrl(canvas) {
    return new Promise(function(resolve, reject) {
        canvas.toBlob(function(blob) {
            if (!blob) { reject(new Error('toBlob failed')); return; }
            const url = URL.createObjectURL(blob);
            pdfObjectUrls.push(url);
            resolve(url);
        }, 'image/jpeg', 0.92);
    });
}

async function unscrambleGigaviewerPages(urls) {
    const out = [];
    for (const url of urls) {
        try {
            const img = await loadImageForUnscramble(url);
            const plan = RuleEngine.gigaviewerTilePlan(img.naturalWidth, img.naturalHeight);
            if (!plan) { out.push(url); continue; }
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            // Copy the raw page first so the strips outside the tile grid survive.
            ctx.drawImage(img, 0, 0);
            const raw = document.createElement('canvas');
            raw.width = canvas.width;
            raw.height = canvas.height;
            raw.getContext('2d').drawImage(img, 0, 0);
            for (const t of plan) {
                ctx.drawImage(raw, t.sx, t.sy, t.sw, t.sh, t.dx, t.dy, t.dw, t.dh);
            }
            out.push(await canvasToBlobUrl(canvas));
        } catch (err) {
            console.warn('Unscramble failed, showing original page:', err);
            out.push(url);
        }
    }
    return out;
}

// Display Pages
function displayPages() {
    if (currentPages.length === 0) {
        document.getElementById('readerWrapper').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-image"></i>
                <p>No pages available</p>
            </div>
        `;
        return;
    }
    
    document.getElementById('navButtons').style.display = '';
    
    const wrapper = document.getElementById('readerWrapper');

    if (isScrollMode) {
        // Scroll mode - show all pages vertically, exactly as before.
        const pageJump = document.querySelector('.page-jump');
        if (pageJump) pageJump.style.display = 'none';
        let html = '';
        currentPages.forEach((page, index) => {
            html += `<img src="${page}" class="manga-page" data-page-index="${index}" alt="Page ${index + 1}" loading="lazy" tabindex="0" role="button" referrerpolicy="no-referrer" onerror="this.outerHTML='<div style=&quot;padding:40px 20px;text-align:center;color:rgba(255,255,255,0.5);border:1px dashed rgba(255,255,255,0.15);border-radius:8px;margin:8px 0;font-size:14px;&quot;>⚠ Page ${index + 1}: image blocked by CDN hotlink protection</div>'">`;
        });
        wrapper.innerHTML = html;
        document.getElementById('pageText').textContent = pendingPdfNotice
            ? pendingPdfNotice
            : `Total: ${currentPages.length} pages`;
    } else {
        // Single page mode
        displayCurrentPage();
    }
}

// Display Current Page (for single page mode)
function displayCurrentPage() {
    if (currentPages.length === 0) return;
    
    const pageUrl = currentPages[currentPageIndex];
    const idx = currentPageIndex;
    const wrapper = document.getElementById('readerWrapper');
    wrapper.innerHTML = `
        <img src="${pageUrl}" class="manga-page" alt="Page ${idx + 1}" referrerpolicy="no-referrer" onerror="this.outerHTML='<div style=&quot;padding:40px 20px;text-align:center;color:rgba(255,255,255,0.5);border:1px dashed rgba(255,255,255,0.15);border-radius:8px;margin:8px 0;font-size:14px;&quot;>⚠ Page ${idx + 1}: image blocked by CDN hotlink protection</div>'">
    `;
    
    const pageJump = document.querySelector('.page-jump');
    if (pageJump) pageJump.style.display = '';

    const pageInput = document.getElementById('pageInput');
    if (pageInput) {
        pageInput.max = currentPages.length;
        pageInput.value = idx + 1;
    }
    document.getElementById('pageText').textContent = pendingPdfNotice
        ? pendingPdfNotice + ' (' + (idx + 1) + ' / ' + currentPages.length + ')'
        : '/ ' + currentPages.length;
    updateNavigation();
}

// Open a specific page from the all-pages scroll view in single-page mode.
function openPage(index) {
    if (!currentPages.length) return;
    const page = Number(index);
    if (!Number.isFinite(page)) return;
    currentPageIndex = Math.max(0, Math.min(currentPages.length - 1, Math.floor(page)));
    isScrollMode = false;
    displayCurrentPage();
    const wrapper = document.getElementById('readerWrapper');
    if (wrapper) wrapper.scrollTop = 0;
}

// Return from a single page to the full all-pages scroll view.
function showAllPages() {
    isScrollMode = true;
    displayPages();
    const wrapper = document.getElementById('readerWrapper');
    if (wrapper) wrapper.scrollTop = 0;
}


// Update Navigation
function updateNavigation() {
    // Page navigation
    document.getElementById('prevPageBtn').disabled = currentPageIndex === 0;
    document.getElementById('nextPageBtn').disabled = currentPageIndex >= currentPages.length - 1;
    const stepUp = document.getElementById('pageStepUp');
    const stepDown = document.getElementById('pageStepDown');
    if (stepUp) stepUp.disabled = currentPageIndex >= currentPages.length - 1;
    if (stepDown) stepDown.disabled = currentPageIndex === 0;
    if (getReaderParams().src === 'local') saveLocalMangaProgress();
    
    // Chapter navigation
    const currentIndex = chapters.findIndex(c => c.id === currentChapter);
    document.getElementById('prevChapterBtn').disabled = currentIndex >= chapters.length - 1;
    document.getElementById('nextChapterBtn').disabled = currentIndex <= 0;
}

// Show Loading
function showLoading(message) {
    document.getElementById('readerWrapper').innerHTML = `
        <div class="loading-state">
            <i class="fas fa-spinner"></i>
            <span>${message}</span>
        </div>
    `;
    document.getElementById('navButtons').style.display = 'none';
}

// Show Error
function showError(message) {
    document.getElementById('readerWrapper').innerHTML = `
        <div class="empty-state">
            <i class="fas fa-exclamation-circle"></i>
            <p>${message}</p>
            <p style="font-size: 12px; margin-top: 10px;">Please try another manga or check back later.</p>
        </div>
    `;
    document.getElementById('navButtons').style.display = 'none';
}
