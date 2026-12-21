// Flash Player Page JavaScript (Ruffle-based)
// Ruffle is selfhosted at vendor/ruffle (MIT OR Apache-2.0).

// Internationalization (same language set as emulatorjs.js)

// Get current language (same mechanism as emulatorjs.js)
// Get translated text
// Apply translations
// Toast
var toastTimer = null;
function showToast(message) {
    var toast = document.getElementById('toast');
    var msgEl = document.getElementById('toastMessage');
    if (!toast || !msgEl) return;
    msgEl.textContent = message;
    toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function() {
        toast.classList.add('hidden');
    }, 3500);
}

// Ruffle player state
var currentPlayer = null;
var currentObjectUrl = null;
var loadingOverlay = null;

function setOverlay(visible) {
    if (loadingOverlay) loadingOverlay.classList.toggle('hidden', !visible);
}

// Start playing a SWF from an object URL (shared by file upload / URL / search paths)
async function startSwf(objectUrl, name) {
    var container = document.getElementById('emulator');
    if (!container) return;

    // Tear down any previous player
    if (currentPlayer) {
        try { currentPlayer.remove(); } catch (e) { /* ignore */ }
        currentPlayer = null;
    }
    if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
        currentObjectUrl = null;
    }

    if (!window.RufflePlayer || typeof window.RufflePlayer.newest !== 'function') {
        showToast(t('game_shared_flash_load_error'));
        return;
    }

    console.log('Loading SWF:', name);

    var api = window.RufflePlayer.newest();
    var player = api.createPlayer();
    player.style.width = '100%';
    player.style.maxWidth = '800px';
    player.style.aspectRatio = '4 / 3';
    container.appendChild(player);
    currentPlayer = player;

    currentObjectUrl = objectUrl;
    setOverlay(true);

    // Switch to the player view like emulatorjs.html does: hide the upload
    // section (it fills a whole viewport) and jump back to the top so the
    // game appears right under the header instead of far down the page.
    var uploadSection = document.getElementById('uploadSection');
    if (uploadSection) uploadSection.classList.add('hidden');
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.style.display = 'flex';
    window.scrollTo(0, 0);

    try {
        await player.ruffle().load({
            url: currentObjectUrl,
            allowScriptAccess: 'never',
            autoplay: 'on',
            letterbox: 'on'
        });
        showToast(t('game_shared_flash_playing') + name);
        console.log('SWF loaded successfully:', name);
    } catch (err) {
        console.error('Ruffle load failed:', err);
        showToast(t('game_shared_flash_load_error'));
    } finally {
        setOverlay(false);
    }
}

// Load a local SWF file (file upload / drag & drop)
async function playSwf(file) {
    if (!/\.swf$/i.test(file.name)) {
        showToast(t('game_shared_flash_invalid'));
        return;
    }
    startSwf(URL.createObjectURL(file), file.name);
}

// ---------------------------------------------------------------------------
// URL input & archive.org search support (ported from emulatorjs.js, with the
// ROM-specific bits swapped for SWF handling via Ruffle)
// ---------------------------------------------------------------------------

// CORS proxy chain from the unified ProxyConfig (Settings > Proxy Settings).
// corsmirror mangles binary bodies; hasBinaryCorruption() skips it automatically.
//
// getProxyPool() is called per request instead of once at load, so a proxy the
// health cache just demoted - or one the user just added in Settings - takes
// effect without a page reload. Each failover chain snapshots the array it
// started with, because the recursion indexes into it.
function getProxyPool() {
    return (typeof ProxyConfig !== 'undefined') ? ProxyConfig.getProxies() : [];
}

// Hosts that serve CORS headers (Access-Control-Allow-Origin: *) - SWFs from
// these hosts can be fetched directly without any proxy
var directFetchHosts = [
    'raw.githubusercontent.com',
    'gist.githubusercontent.com',
    'cdn.jsdelivr.net'
];

function isDirectFetchable(url) {
    try {
        return directFetchHosts.indexOf(new URL(url).hostname) !== -1;
    } catch (e) {
        return false;
    }
}

// Detect proxy/CDN error pages returned with HTTP 200 (e.g. Cloudflare's
// plain-text "error code: 522" body) so garbage is never fed into Ruffle
function isLikelyErrorBody(blob) {
    return new Promise(function(resolve) {
        var reader = new FileReader();
        reader.onload = function() {
            var head = String(reader.result || '').slice(0, 512).toLowerCase();
            resolve(head.indexOf('error code:') === 0 ||
                    head.indexOf('{"error') === 0 ||
                    head.indexOf('<!doctype') === 0 ||
                    head.indexOf('<html') === 0 ||
                    head.indexOf('rate limit') !== -1);
        };
        reader.onerror = function() { resolve(false); };
        reader.readAsText(blob.slice(0, 512));
    });
}

// Detect binary corruption from text-mangling proxies: a broken proxy may
// transcode the response as text, replacing every non-ASCII byte with the
// UTF-8 replacement character (EF BF BD). Count occurrences in the head.
function hasBinaryCorruption(blob, target) {
    return new Promise(function(resolve) {
        var reader = new FileReader();
        reader.onload = function() {
            var bytes = new Uint8Array(reader.result || new ArrayBuffer(0));
            var hits = 0;
            for (var i = 0; i + 2 < bytes.length; i++) {
                if (bytes[i] === 0xEF && bytes[i + 1] === 0xBF && bytes[i + 2] === 0xBD) {
                    hits++;
                    if (hits >= 3) {
                        // Blame the proxy that delivered this exact body: the caller
                        // passes the URL it fetched, so two concurrent downloads can
                        // never accuse each other's proxy (see proxy-config.js).
                        if (typeof ProxyConfig !== 'undefined' && ProxyConfig.reportCorruptionFor) {
                            ProxyConfig.reportCorruptionFor(target);
                        }
                        resolve(true); return;
                    }
                    i += 2;
                }
            }
            resolve(false);
        };
        reader.onerror = function() { resolve(false); };
        reader.readAsArrayBuffer(blob.slice(0, 512));
    });
}

// Cache Storage shared with emulatorjs.js ('ewtv-rom-cache-v2'): avoids
// re-downloading (and re-proxying) the same SWF. archive.org downloads have
// no CORS headers and depend entirely on public proxies, so caching matters.
var SWF_CACHE_NAME = 'ewtv-rom-cache-v2';

function cacheGetSwf(url) {
    if (!window.caches || !window.caches.open) return Promise.resolve(null);
    return window.caches.open(SWF_CACHE_NAME)
        .then(function(cache) { return cache.match(url); })
        .then(function(response) { return response ? response.blob() : null; })
        .catch(function() { return null; });
}

function cachePutSwf(url, blob) {
    if (!window.caches || !window.caches.open) return;
    window.caches.open(SWF_CACHE_NAME)
        .then(function(cache) {
            var headers = { 'Content-Type': blob.type || 'application/octet-stream' };
            return cache.put(url, new Response(blob, { headers: headers }));
        })
        .catch(function() { /* caching is best-effort; ignore failures */ });
}

// Hand a downloaded SWF blob to the player
function processSwfBlob(blob, filename) {
    clearUrlError();
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    if (urlLoadBtn) urlLoadBtn.disabled = false;
    startSwf(URL.createObjectURL(blob), filename);
}

// Fetch a SWF: direct first for CORS-enabled hosts, then through CORS
// proxies, then a final direct attempt as last resort
// `pool` is threaded through the recursion so the proxy list stays stable for
// the whole chain; the top-level caller omits it and gets a fresh snapshot.
function tryFetchWithProxy(originalUrl, proxyIndex, filename, onFinalError, directTried, pool) {
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    var corsProxies = pool || getProxyPool();
    var fetchUrl;
    var viaProxy;

    // Check if URL is local (localhost, 127.0.0.1, or absolute path)
    var isLocalUrl = originalUrl.indexOf('localhost') !== -1 ||
                     originalUrl.indexOf('127.0.0.1') !== -1 ||
                     originalUrl.charAt(0) === '/';

    if (isLocalUrl) {
        fetchUrl = originalUrl;
        viaProxy = false;
        console.log('Local URL detected, fetching directly: ' + originalUrl);
    } else if (!directTried && isDirectFetchable(originalUrl)) {
        fetchUrl = originalUrl;
        viaProxy = false;
        directTried = true;
        proxyIndex = -1; // marker: continue with proxy 0 after this attempt
        console.log('CORS-enabled host detected, fetching directly: ' + originalUrl);
    } else if (proxyIndex < corsProxies.length) {
        fetchUrl = corsProxies[proxyIndex] + encodeURIComponent(originalUrl);
        viaProxy = true;
        console.log('Trying CORS proxy ' + (proxyIndex + 1) + ': ' + corsProxies[proxyIndex]);
    } else {
        fetchUrl = originalUrl;
        viaProxy = false;
        directTried = true;
        console.log('Trying direct fetch (no proxy)');
    }

    // Proxied attempts get a longer timeout: free-tier proxies can take 30s+
    // to wake up from a cold start
    if (typeof GameDownloadProgress !== 'undefined') {
        GameDownloadProgress.attempt({
            text: t('game_flash_url_loading'),
            badge: viaProxy ? '⇄ ' + (proxyIndex + 1) + '/' + corsProxies.length : '→',
            timeoutMs: viaProxy ? 30000 : 20000
        });
    }
    var controller = new AbortController();
    var fetchTimer = setTimeout(function(){ controller.abort(); }, viaProxy ? 30000 : 20000);
    fetch(fetchUrl, { signal: controller.signal })
        .then(function(response) {
            clearTimeout(fetchTimer);
            if (!response.ok) {
                throw new Error('HTTP error ' + response.status);
            }
            var contentType = response.headers.get('content-type') || '';
            if (viaProxy && contentType.indexOf('text/html') !== -1 && filename.indexOf('.html') === -1) {
                console.log('Proxy returned HTML, trying next...');
                throw new Error('Proxy returned HTML');
            }
            return (typeof GameDownloadProgress !== 'undefined')
                ? GameDownloadProgress.readResponseBlob(response, function (loaded, total) {
                    GameDownloadProgress.progress(loaded, total);
                })
                : response.blob();
        })
        .then(function(blob) {
            if (blob.size < 1024) {
                throw new Error('File too small, possibly an error page');
            }
            return isLikelyErrorBody(blob).then(function(isError) {
                if (isError) {
                    throw new Error('Proxy returned an error page');
                }
                return hasBinaryCorruption(blob, fetchUrl).then(function(corrupt) {
                    if (corrupt) {
                        throw new Error('Proxy corrupted the binary data (U+FFFD transcoding)');
                    }
                    return blob;
                });
            });
        })
        .then(function(blob) {
            console.log('SWF downloaded successfully (' + blob.size + ' bytes)');
            cachePutSwf(originalUrl, blob);
            processSwfBlob(blob, filename);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.done();
            }
        })
        .catch(function(error) {
            clearTimeout(fetchTimer);
            console.log('Fetch attempt failed: ' + error.message);
            var nextProxy = proxyIndex < 0 ? 0 : proxyIndex + 1;
            if (nextProxy < corsProxies.length) {
                tryFetchWithProxy(originalUrl, nextProxy, filename, onFinalError, directTried, corsProxies);
            } else if (!directTried) {
                tryFetchWithProxy(originalUrl, nextProxy, filename, onFinalError, directTried, corsProxies);
            } else {
                if (urlLoadBtn) urlLoadBtn.disabled = false;
                if (typeof GameDownloadProgress !== 'undefined') {
                    GameDownloadProgress.fail(t('game_flash_url_fetch_failed'));
                }
                console.error('All fetch methods failed for: ' + originalUrl);
                if (typeof onFinalError === 'function') {
                    onFinalError(originalUrl, filename);
                } else {
                    showToast(t('game_flash_url_fetch_error'));
                }
            }
        });
}

// Handle SWF from a user-provided URL
function handleSwfFromUrl(url) {
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
        showToast(t('game_shared_url_invalid'));
        return;
    }

    // Extract filename from URL before starting the visible progress UI
    var filename = url.split('/').pop().split('?')[0] || 'game.swf';
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    urlLoadBtn.disabled = true;
    clearUrlError();
    showToast(t('game_flash_url_loading'));
    if (typeof GameDownloadProgress !== 'undefined') {
        GameDownloadProgress.start({ text: t('game_flash_url_loading'), file: filename });
    }

    // Serve previously downloaded SWFs from Cache Storage (no network needed)
    cacheGetSwf(url).then(function(cachedBlob) {
        if (cachedBlob && cachedBlob.size > 0) {
            console.log('SWF served from cache (' + cachedBlob.size + ' bytes)');
            processSwfBlob(cachedBlob, filename);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.done();
            }
            return;
        }
        tryFetchWithProxy(url, 0, filename, function(finalUrl, finalFilename) {
            showUrlManualDownload(finalUrl, finalFilename);
            showToast(t('game_flash_url_fetch_error'));
        });
    });
}

// Escape a string for safe interpolation into innerHTML
function escapeHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Show inline error + a manual-download button on the URL tab
function showUrlManualDownload(url, filename) {
    var el = document.getElementById('urlLoadError');
    if (!el) return;
    el.innerHTML = "<div class='search-error'>" + t('game_flash_url_fetch_failed') + "</div>" +
        "<div class='search-manual'>" +
        "<a href='" + escapeHtml(url) + "' download target='_blank' rel='noopener' class='search-manual-link'>" +
        "<i class='fas fa-download'></i> " + t('game_shared_search_manual_download') + ": " + escapeHtml(filename) + "</a>" +
        "<p class='search-manual-tip'>" + t('game_flash_search_manual_tip') + "</p>" +
        "</div>";
    el.classList.remove('hidden');
}

function clearUrlError() {
    var el = document.getElementById('urlLoadError');
    if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
}

// Search archive.org for .swf Flash games
function searchSwf(query) {
    if (!query || query.trim().length < 2) {
        showToast(t('game_shared_search_no_results'));
        return;
    }

    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="search-loading">' + t('game_dos_search_loading') + '</div>';

    var searchBtn = document.getElementById('romSearchBtn');
    searchBtn.disabled = true;

    searchArchiveOrg(query)
        .then(function(data) {
            searchBtn.disabled = false;
            renderSearchResults(data);
        })
        .catch(function(err) {
            searchBtn.disabled = false;
            console.error('Archive.org search failed:', err);
            resultsDiv.innerHTML = '<div class="search-error">' + t('game_dos_search_failed') + '</div>';
        });
}

// Search on archive.org (same advancedsearch shape as emulatorjs.js)
function searchArchiveOrg(query) {
    var q = encodeURIComponent(query + ' mediatype:software');
    var url = 'https://archive.org/advancedsearch.php?q=' + q + '&fl=identifier,title,creator,year,downloads&rows=20&output=json';
    return tryFetchJson(url, 0);
}

// JSON API hosts that serve CORS headers - fetched directly without a proxy
function isJsonDirectFetchable(url) {
    try {
        var hostname = new URL(url).hostname;
        return hostname === 'archive.org' || hostname === 'api.github.com' ||
               directFetchHosts.indexOf(hostname) !== -1;
    } catch (e) {
        return false;
    }
}

// Fetch JSON through CORS proxies (archive.org metadata/advancedsearch are
// fetched directly first - they serve CORS headers)
function tryFetchJson(originalUrl, proxyIndex, pool) {
    var corsProxies = pool || getProxyPool();
    var fetchUrl;
    var viaProxy;

    if (proxyIndex === 0 && isJsonDirectFetchable(originalUrl)) {
        fetchUrl = originalUrl;
        viaProxy = false;
        proxyIndex = -1; // marker: continue with proxy 0 after this attempt
        console.log('Fetching JSON directly (CORS-enabled API)');
    } else if (proxyIndex >= 0 && proxyIndex < corsProxies.length) {
        fetchUrl = corsProxies[proxyIndex] + encodeURIComponent(originalUrl);
        viaProxy = true;
    } else {
        fetchUrl = originalUrl;
        viaProxy = false;
    }

    var controller = new AbortController();
    var fetchTimer = setTimeout(function(){ controller.abort(); }, viaProxy ? 30000 : 20000);
    return fetch(fetchUrl, { signal: controller.signal })
        .then(function(response) {
            clearTimeout(fetchTimer);
            if (!response.ok) {
                throw new Error('HTTP error ' + response.status);
            }
            return response.json();
        })
        .catch(function(error) {
            clearTimeout(fetchTimer);
            var nextProxy = proxyIndex < 0 ? 0 : proxyIndex + 1;
            if (nextProxy < corsProxies.length) {
                return tryFetchJson(originalUrl, nextProxy, corsProxies);
            }
            throw error;
        });
}

// Render search results
function renderSearchResults(data) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '';

    var docs = data.response && data.response.docs ? data.response.docs : [];
    if (docs.length === 0) {
        resultsDiv.innerHTML = '<div class="search-empty">' + t('game_shared_search_no_results') + '</div>';
        return;
    }

    docs.forEach(function(doc) {
        var item = document.createElement('div');
        item.className = 'search-result-item';

        var title = doc.title || doc.identifier || 'Unknown';
        var creator = doc.creator ? doc.creator[0] : '';
        var year = doc.year || '';
        var downloads = doc.downloads || 0;

        var metaHtml = '';
        if (creator) metaHtml += '<span>' + escapeHtml(creator) + '</span>';
        if (year) metaHtml += '<span>' + escapeHtml(String(year)) + '</span>';
        metaHtml += '<span>⬇ ' + downloads + '</span>';

        item.innerHTML = '<div class="search-result-title">' + escapeHtml(title) + '</div>' +
            '<div class="search-result-meta">' + metaHtml + '</div>';

        item.addEventListener('click', function() {
            selectSearchResult(doc.identifier, title);
        });

        resultsDiv.appendChild(item);
    });
}

// Select a search result and get its .swf files
function selectSearchResult(identifier, title) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="search-loading">' + t('game_dos_search_downloading') + ' ' + escapeHtml(title) + '</div>';

    var metaUrl = 'https://archive.org/metadata/' + encodeURIComponent(identifier);

    tryFetchJson(metaUrl, 0)
        .then(function(meta) {
            var swfFile = findSwfFile(meta);
            if (!swfFile) {
                resultsDiv.innerHTML = '<div class="search-error">' + t('game_shared_search_no_results') + '</div>';
                return;
            }
            var downloadUrl = 'https://archive.org/download/' + encodeURIComponent(identifier) + '/' + encodeURIComponent(swfFile.name);
            downloadAndLoadSwf(downloadUrl, swfFile.name);
        })
        .catch(function(err) {
            console.error('Metadata fetch failed:', err);
            resultsDiv.innerHTML = '<div class="search-error">' + t('game_dos_search_download_failed') + '</div>';
        });
}

// Find the best .swf file from archive.org metadata
function findSwfFile(meta) {
    if (!meta.files || meta.files.length === 0) return null;

    var candidates = meta.files.filter(function(f) {
        var name = f.name || '';
        return name.toLowerCase().endsWith('.swf');
    });

    if (candidates.length === 0) return null;

    // Prefer largest file (most likely to be the complete game)
    candidates.sort(function(a, b) {
        return (b.size || 0) - (a.size || 0);
    });

    return candidates[0];
}

// Download SWF and load it
function downloadAndLoadSwf(url, filename) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="search-loading">' + t('game_dos_search_downloading') + ' ' + escapeHtml(filename) + '</div>';

    cacheGetSwf(url).then(function(cachedBlob) {
        if (cachedBlob && cachedBlob.size > 0) {
            console.log('SWF served from cache (' + cachedBlob.size + ' bytes)');
            processSwfBlob(cachedBlob, filename);
            return;
        }
        tryFetchWithProxy(url, 0, filename, function(finalUrl, finalFilename) {
            showManualDownload(finalUrl, finalFilename);
        });
    });
}

// Show manual download link in the search results when auto-download fails
function showManualDownload(url, filename) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = "<div class='search-error'>" + t("game_dos_search_download_failed") + "</div>" +
        "<div class='search-manual'>" +
            "<a href='" + escapeHtml(url) + "' download target='_blank' rel='noopener' class='search-manual-link'>" + t("game_shared_search_manual_download") + ": " + escapeHtml(filename) + "</a>" +
            "<p class='search-manual-tip'>" + t("game_flash_search_manual_tip") + "</p>" +
        "</div>";
}

// Init
document.addEventListener('DOMContentLoaded', function() {
    applyTranslations();
    loadingOverlay = document.getElementById('loadingOverlay');

    // Back button
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../routes/game.html?category=emulator';
    });

    // Reset button - back to the SWF selection screen with a fresh player
    // (full reload, same behavior as the emulator page)
    document.getElementById('resetBtn').addEventListener('click', function() {
        window.location.reload();
    });

    // File selection
    var swfInput = document.getElementById('swfInput');
    var uploadBtn = document.getElementById('uploadBtn');
    uploadBtn.addEventListener('click', function() {
        swfInput.click();
    });
    swfInput.addEventListener('change', function() {
        var f = this.files && this.files[0];
        if (f) playSwf(f);
    });

    // Drag and drop
    var uploadBox = document.getElementById('uploadBox');
    ['dragenter', 'dragover'].forEach(function(evt) {
        uploadBox.addEventListener(evt, function(e) {
            e.preventDefault();
            e.stopPropagation();
            uploadBox.style.borderColor = '#4a9eff';
        });
    });
    ['dragleave', 'drop'].forEach(function(evt) {
        uploadBox.addEventListener(evt, function(e) {
            e.preventDefault();
            e.stopPropagation();
            uploadBox.style.borderColor = '';
        });
    });
    uploadBox.addEventListener('drop', function(e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) playSwf(f);
    });

    // Tab switching
    document.getElementById('tabFile').addEventListener('click', function() {
        this.classList.add('active');
        document.getElementById('tabUrl').classList.remove('active');
        document.getElementById('tabSearch').classList.remove('active');
        document.getElementById('uploadBox').classList.remove('hidden');
        document.getElementById('urlBox').classList.add('hidden');
        document.getElementById('searchBox').classList.add('hidden');
    });

    document.getElementById('tabUrl').addEventListener('click', function() {
        this.classList.add('active');
        document.getElementById('tabFile').classList.remove('active');
        document.getElementById('tabSearch').classList.remove('active');
        document.getElementById('urlBox').classList.remove('hidden');
        document.getElementById('uploadBox').classList.add('hidden');
        document.getElementById('searchBox').classList.add('hidden');
    });

    document.getElementById('tabSearch').addEventListener('click', function() {
        this.classList.add('active');
        document.getElementById('tabFile').classList.remove('active');
        document.getElementById('tabUrl').classList.remove('active');
        document.getElementById('searchBox').classList.remove('hidden');
        document.getElementById('uploadBox').classList.add('hidden');
        document.getElementById('urlBox').classList.add('hidden');
    });

    // URL load button
    document.getElementById('urlLoadBtn').addEventListener('click', function() {
        var url = document.getElementById('romUrlInput').value.trim();
        handleSwfFromUrl(url);
    });

    // Preset SWF select
    document.getElementById('romPresetSelect').addEventListener('change', function() {
        var url = this.value.trim();
        if (url) {
            document.getElementById('romUrlInput').value = url;
            handleSwfFromUrl(url);
        }
    });

    // URL input Enter key
    document.getElementById('romUrlInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            var url = this.value.trim();
            handleSwfFromUrl(url);
        }
    });

    // Search button + Enter key
    document.getElementById('romSearchBtn').addEventListener('click', function() {
        var query = document.getElementById('romSearchInput').value.trim();
        searchSwf(query);
    });
    document.getElementById('romSearchInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            var query = this.value.trim();
            searchSwf(query);
        }
    });

    // Preset Flash games from data/roms/flash.json (group hidden when empty/missing)
    var presetCache = null;
    (function loadPresetOptions() {
        var select = document.getElementById('romPresetSelect');
        if (!select) return;
        var presetGroup = select.closest ? select.closest('.url-preset-group') : null;
        fetch('../data/roms/flash.json')
            .then(function(response) {
                if (!response.ok) {
                    throw new Error('HTTP ' + response.status);
                }
                return response.json();
            })
            .then(function(data) {
                presetCache = data;
                if (!data || !data.games || data.games.length === 0) {
                    if (presetGroup) presetGroup.classList.add('hidden');
                    return;
                }
                select.innerHTML = '<option value="">-- Select a game --</option>';
                data.games.forEach(function(game) {
                    var option = document.createElement('option');
                    option.value = game.url;
                    option.textContent = game.name;
                    select.appendChild(option);
                });
            })
            .catch(function() {
                // No preset data file - hide the group entirely
                if (presetGroup) presetGroup.classList.add('hidden');
            });
    })();

    // Instructions collapse
    var instructionsHeader = document.getElementById('instructionsHeader');
    var instructionsContent = document.getElementById('instructionsContent');
    if (instructionsHeader && instructionsContent) {
        instructionsHeader.addEventListener('click', function() {
            instructionsContent.style.display =
                instructionsContent.style.display === 'none' ? '' : 'none';
        });
    }
});

