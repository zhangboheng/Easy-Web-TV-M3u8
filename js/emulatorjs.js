// EmulatorJS Page JavaScript

// Internationalization

// Get current language
// Get translated text
// Apply translations
// CORS proxy chain from the unified ProxyConfig (Settings > Proxy Settings).
// Built-ins are capability-filtered; a custom proxy can still mangle binary
// bodies, so the hasBinaryCorruption() check below skips it during downloads.
//
// getProxyPool() is called per request instead of once at load, so a proxy the
// health cache just demoted - or one the user just added in Settings - takes
// effect without a page reload. Each failover chain snapshots the array it
// started with, because the recursion indexes into it.
function getProxyPool() {
    return (typeof ProxyConfig !== 'undefined') ? ProxyConfig.getProxies() : [];
}

// Hosts that serve CORS headers (Access-Control-Allow-Origin: *) - ROMs from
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
// plain-text "error code: 522" body) so garbage is not fed into the emulator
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
// UTF-8 replacement character (EF BF BD). Count occurrences in the head of
// the file - a handful of them in a row means the data is garbage.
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

// Cache Storage for downloaded ROMs: avoids re-downloading (and re-proxying)
// the same game. Especially valuable for archive.org sources, which have no
// CORS headers and depend entirely on public proxies.
// v2: discard v1 caches that may hold ROMs corrupted by earlier text-transcoding
// proxies (U+FFFD bug)
var ROM_CACHE_NAME = 'ewtv-rom-cache-v2';

function cacheGetRom(url) {
    if (!window.caches || !window.caches.open) return Promise.resolve(null);
    return window.caches.open(ROM_CACHE_NAME)
        .then(function(cache) { return cache.match(url); })
        .then(function(response) { return response ? response.blob() : null; })
        .catch(function() { return null; });
}

function cachePutRom(url, blob) {
    if (!window.caches || !window.caches.open) return;
    window.caches.open(ROM_CACHE_NAME)
        .then(function(cache) {
            var headers = { 'Content-Type': blob.type || 'application/octet-stream' };
            return cache.put(url, new Response(blob, { headers: headers }));
        })
        .catch(function() { /* caching is best-effort; ignore failures */ });
}

// Process ROM blob - shared by both URL and file upload paths
function processRomBlob(blob, filename) {
    clearUrlError();
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    if (urlLoadBtn) urlLoadBtn.disabled = false;
    
    // Use a blob: URL instead of a base64 data: URL. EmulatorJS resolves the ROM
    // file name via getBaseFileName(): when EJS_gameUrl does NOT start with
    // "blob:", it returns gameUrl.split("/").pop() - for a data: URL that is a
    // garbage base64 fragment (base64 contains "/"), and EJS_gameName is ignored.
    // Arcade cores (FBNeo) then receive this garbage name, cannot match a romset,
    // and show "Romset is unknown". A blob: URL makes getBaseFileName() fall back
    // to EJS_gameName (the romset name, e.g. "defender"). EmulatorJS fetches and
    // revokes the blob URL itself.
    var romData = URL.createObjectURL(blob);
    
    // Set current game info
    currentGame.name = filename.replace(/\.[^/.]+$/, "");
    // Keep the original file name (with extension) - arcade cores need it, see loadEmulatorJS()
    currentGame.fileName = filename;
    currentGame.core = userSelectedCore || detectCore(filename) || 'fceumm';
    currentGame.romData = romData;
    
    // Update core select
            
    // Configure EmulatorJS
    EJS_core = currentGame.core;
    EJS_gameUrl = romData;
    
    // Show emulator section
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('emulatorSection').classList.add('active');
    
    // Show loading overlay
    document.getElementById('loadingOverlay').classList.remove('hidden');
    
    // Show reset button (guard against a missing element during cache transitions)
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.style.display = 'flex';
    
    // Update title
    document.getElementById('pageTitle').textContent = currentGame.name;
    
    // Load EmulatorJS
    loadEmulatorJS();
}

// Fetch a ROM: direct first for CORS-enabled hosts (e.g. raw.githubusercontent.com),
// then through CORS proxies, then a final direct attempt as last resort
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
        // Local URL - fetch directly without CORS proxy
        fetchUrl = originalUrl;
        viaProxy = false;
        console.log('Local URL detected, fetching directly: ' + originalUrl);
    } else if (!directTried && isDirectFetchable(originalUrl)) {
        // Host serves CORS headers - fetch directly first: faster and more
        // reliable than routing through public proxies
        fetchUrl = originalUrl;
        viaProxy = false;
        directTried = true;
        proxyIndex = -1; // marker: continue with proxy 0 after this attempt
        console.log('CORS-enabled host detected, fetching directly: ' + originalUrl);
    } else if (proxyIndex < corsProxies.length) {
        // Use CORS proxy for remote URLs
        fetchUrl = corsProxies[proxyIndex] + encodeURIComponent(originalUrl);
        viaProxy = true;
        console.log('Trying CORS proxy ' + (proxyIndex + 1) + ': ' + corsProxies[proxyIndex]);
    } else {
        // All proxies failed, try direct fetch (works for CORS-enabled servers)
        fetchUrl = originalUrl;
        viaProxy = false;
        directTried = true;
        console.log('Trying direct fetch (no proxy)');
    }
    
    // Proxied attempts get a longer timeout: free-tier proxies (e.g. Render)
    // can take 30s+ to wake up from a cold start
    if (typeof GameDownloadProgress !== 'undefined') {
        GameDownloadProgress.attempt({
            text: t('game_emulatorjs_url_loading'),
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
            // Verify we got binary data, not an HTML error page from proxy
            var contentType = response.headers.get('content-type') || '';
            if (viaProxy && contentType.indexOf('text/html') !== -1 && filename.indexOf('.html') === -1) {
                // Proxy returned HTML instead of the ROM file - try next proxy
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
            // Verify blob size is reasonable (ROM files should be > 1KB)
            if (blob.size < 1024 && filename.indexOf('.zip') === -1) {
                throw new Error('File too small, possibly an error page');
            }
            // Some proxies fail upstream but still answer HTTP 200 with an
            // error page body (e.g. plain-text "error code: 522") - reject
            // those too so the emulator never receives garbage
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
            console.log('ROM downloaded successfully (' + blob.size + ' bytes)');
            cachePutRom(originalUrl, blob);
            processRomBlob(blob, filename);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.done();
            }
        })
        .catch(function(error) {
            clearTimeout(fetchTimer);
            console.log('Fetch attempt failed: ' + error.message);
            var nextProxy = proxyIndex < 0 ? 0 : proxyIndex + 1;
            if (nextProxy < corsProxies.length) {
                // Try next proxy
                tryFetchWithProxy(originalUrl, nextProxy, filename, onFinalError, directTried, corsProxies);
            } else if (!directTried) {
                // All proxies failed, try direct as a last resort
                tryFetchWithProxy(originalUrl, nextProxy, filename, onFinalError, directTried, corsProxies);
            } else {
                // All methods failed
                if (urlLoadBtn) urlLoadBtn.disabled = false;
                if (typeof GameDownloadProgress !== 'undefined') {
                    GameDownloadProgress.fail(t('game_emulatorjs_url_fetch_failed'));
                }
                console.error('All fetch methods failed for: ' + originalUrl);
                if (typeof onFinalError === 'function') {
                    onFinalError(originalUrl, filename);
                } else {
                    showToast(t('game_emulatorjs_url_fetch_error'));
                }
            }
        });
}

// Handle ROM from URL
function handleRomFromUrl(url) {
    // Validate URL
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
        showToast(t('game_shared_url_invalid'));
        return;
    }
    
    // Extract filename from URL before starting the visible progress UI
    var filename = url.split('/').pop().split('?')[0] || 'game.nes';
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    urlLoadBtn.disabled = true;
    clearUrlError();
    showToast(t('game_emulatorjs_url_loading'));
    if (typeof GameDownloadProgress !== 'undefined') {
        GameDownloadProgress.start({ text: t('game_emulatorjs_url_loading'), file: filename });
    }
    
    // Serve previously downloaded ROMs from Cache Storage (no network needed)
    cacheGetRom(url).then(function(cachedBlob) {
        if (cachedBlob && cachedBlob.size > 0) {
            console.log('ROM served from cache (' + cachedBlob.size + ' bytes)');
            processRomBlob(cachedBlob, filename);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.done();
            }
            return;
        }
        // Fetch: direct first for CORS-enabled hosts, then CORS proxies
        tryFetchWithProxy(url, 0, filename, function(finalUrl, finalFilename) {
            showUrlManualDownload(finalUrl, finalFilename);
            showToast(t('game_emulatorjs_url_fetch_error'));
        });
    });
}

// Escape a string for safe interpolation into innerHTML (text nodes and double-quoted attributes)
function escapeHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Show manual download link when auto-download fails
function showManualDownload(url, filename) {
    var resultsDiv = document.getElementById("searchResults");
    resultsDiv.innerHTML = "<div class='search-error'>" + t("game_emulatorjs_search_download_failed") + "</div>" +
        "<div class='search-manual'>" +
            "<a href='" + escapeHtml(url) + "' download target='_blank' rel='noopener' class='search-manual-link'>" + t("game_shared_search_manual_download") + ": " + escapeHtml(filename) + "</a>" +
            "<p class='search-manual-tip'>" + t("game_emulatorjs_search_manual_tip") + "</p>" +
        "</div>";
}

// Show inline error + a manual-download button on the URL tab when a URL/preset ROM fails to load.
// Reuses the Search ROM manual-download classes so the look is consistent. Rendered into the visible
// URL tab (#urlLoadError), unlike showManualDownload() which writes into the hidden #searchResults.
function showUrlManualDownload(url, filename) {
    var el = document.getElementById('urlLoadError');
    if (!el) return;
    el.innerHTML = "<div class='search-error'>" + t('game_emulatorjs_url_fetch_failed') + "</div>" +
        "<div class='search-manual'>" +
        "<a href='" + escapeHtml(url) + "' download target='_blank' rel='noopener' class='search-manual-link'>" +
        "<i class='fas fa-download'></i> " + t('game_shared_search_manual_download') + ": " + escapeHtml(filename) + "</a>" +
        "<p class='search-manual-tip'>" + t('game_emulatorjs_search_manual_tip') + "</p>" +
        "</div>";
    el.classList.remove('hidden');
}
function clearUrlError() {
    var el = document.getElementById('urlLoadError');
    if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
}

// Current search source
var currentSearchSource = "archive.org";
// ROM searches from a switched-away source must not render over a newer search.
var romSearchSeq = 0;

// Search ROMs
function searchRom(query) {
    if (!query || query.trim().length < 2) {
        showToast(t('game_shared_search_no_results'));
        return;
    }
    
    var seq = ++romSearchSeq;
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class=\"search-loading\">' + t('game_emulatorjs_search_loading') + '</div>';
    
    var searchBtn = document.getElementById('romSearchBtn');
    searchBtn.disabled = true;
    
    var source = currentSearchSource;
    if (source === 'github') {
        searchGitHub(query)
            .then(function(data) {
                if (seq !== romSearchSeq) return;
                searchBtn.disabled = false;
                renderSearchResults(data, 'github');
            })
            .catch(function(err) {
                if (seq !== romSearchSeq) return;
                searchBtn.disabled = false;
                console.error('GitHub search failed:', err);
                resultsDiv.innerHTML = '<div class=\"search-error\">' + t('game_emulatorjs_search_failed') + '</div>';
            });
    } else {
        searchArchiveOrg(query)
            .then(function(data) {
                if (seq !== romSearchSeq) return;
                searchBtn.disabled = false;
                renderSearchResults(data, 'archive.org');
            })
            .catch(function(err) {
                if (seq !== romSearchSeq) return;
                searchBtn.disabled = false;
                console.error('Archive.org search failed:', err);
                resultsDiv.innerHTML = '<div class=\"search-error\">' + t('game_emulatorjs_search_failed') + '</div>';
            });
    }
}

// Search on archive.org
function searchArchiveOrg(query) {
    var q = encodeURIComponent(query + ' mediatype:software');
    var url = 'https://archive.org/advancedsearch.php?q=' + q + '&fl=identifier,title,creator,year,downloads&rows=20&output=json';
    return tryFetchJson(url, 0);
}

// Search on GitHub
function searchGitHub(query) {
    var extFilter = 'extension:nes+extension:gba+extension:gbc+extension:gb+extension:sfc+extension:smc+extension:z64+extension:v64+extension:n64+extension:md+extension:smd+extension:gen+extension:zip';
    var q = encodeURIComponent(query + ' ' + extFilter);
    var url = 'https://api.github.com/search/code?q=' + q + '&per_page=20';
    
    return tryFetchJson(url, 0, {
        headers: {
            'Accept': 'application/vnd.github.v3+json'
        }
    }).then(function(data) {
        var docs = (data.items || []).map(function(item) {
            var parts = item.repository.full_name.split('/');
            var owner = parts[0] || '';
            var repo = parts[1] || '';
            var branch = item.repository.default_branch || 'main';
            var path = item.path || '';
            var filename = path.split('/').pop() || 'game.zip';
            
            return {
                identifier: owner + '/' + repo + '/' + branch + '/' + path,
                title: filename,
                creator: [item.repository.full_name],
                year: '',
                downloads: 0,
                githubRaw: 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + branch + '/' + path
            };
        });
        return { response: { docs: docs } };
    });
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

// Fetch JSON through CORS proxies (similar to tryFetchWithProxy but for JSON).
// CORS-enabled JSON APIs (archive.org metadata/advancedsearch, api.github.com)
// are fetched directly first.
function tryFetchJson(originalUrl, proxyIndex, options, pool) {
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
    
    // Build fresh options per attempt (signal must not be reused; keep headers)
    var fetchOptions = {};
    if (options) {
        for (var key in options) {
            if (key !== 'signal' && Object.prototype.hasOwnProperty.call(options, key)) {
                fetchOptions[key] = options[key];
            }
        }
    }
    var controller = new AbortController();
    var fetchTimer = setTimeout(function(){ controller.abort(); }, viaProxy ? 30000 : 20000);
    fetchOptions.signal = controller.signal;
        return fetch(fetchUrl, fetchOptions)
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
                return tryFetchJson(originalUrl, nextProxy, options, corsProxies);
            }
            throw error;
        });
}

// Render search results
function renderSearchResults(data, source) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '';
    
    var docs = data.response && data.response.docs ? data.response.docs : [];
    if (docs.length === 0) {
        resultsDiv.innerHTML = '<div class=\"search-empty\">' + t('game_shared_search_no_results') + '</div>';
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
        if (creator) metaHtml += '<span>' + creator + '</span>';
        if (year) metaHtml += '<span>' + year + '</span>';
        metaHtml += '<span>⬇ ' + downloads + '</span>';
        
        item.innerHTML = '<div class=\"search-result-title\">' + title + '</div>' +
            '<div class=\"search-result-meta\">' + metaHtml + '</div>';
        
        item.addEventListener('click', function() {
            selectSearchResult(doc.identifier, title, source);
        });
        
        resultsDiv.appendChild(item);
    });
}

// Select a search result and get its ROM files
function selectSearchResult(identifier, title, source) {
    source = source || 'archive.org';
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class=\"search-loading\">' + t('game_emulatorjs_search_downloading') + ' ' + title + '</div>';
    
    if (source === 'github') {
        var parts = identifier.split('/');
        var downloadUrl = 'https://raw.githubusercontent.com/' + parts[0] + '/' + parts[1] + '/' + parts[2] + '/' + parts.slice(3).join('/');
        var filename = title || 'game.zip';
        downloadAndLoadRom(downloadUrl, filename);
    } else {
        var metaUrl = 'https://archive.org/metadata/' + identifier;
        
        tryFetchJson(metaUrl, 0)
            .then(function(meta) {
                var romFile = findRomFile(meta);
                if (!romFile) {
                    resultsDiv.innerHTML = '<div class=\"search-error\">' + t('game_shared_search_no_results') + '</div>';
                    return;
                }
                var downloadUrl = 'https://archive.org/download/' + identifier + '/' + romFile.name;
                downloadAndLoadRom(downloadUrl, romFile.name);
            })
            .catch(function(err) {
                console.error('Metadata fetch failed:', err);
                resultsDiv.innerHTML = '<div class=\"search-error\">' + t('game_emulatorjs_search_download_failed') + '</div>';
            });
    }
}

// Find the best ROM file from metadata
function findRomFile(meta) {
    if (!meta.files || meta.files.length === 0) return null;
    
    var romExts = ['.nes', '.gba', '.gbc', '.gb', '.sfc', '.smc', '.z64', '.v64', '.n64',
        '.iso', '.bin', '.cso', '.pbp', '.md', '.smd', '.gen', '.sms', '.gg', '.sg',
        '.cue', '.chd', '.nds', '.3ds', '.cia', '.a26', '.a78', '.zip'];
    
    var candidates = meta.files.filter(function(f) {
        var name = f.name || '';
        return romExts.some(function(ext) { return name.toLowerCase().endsWith(ext); });
    });
    
    if (candidates.length === 0) return null;
    
    // Prefer largest file (most likely to be complete ROM)
    candidates.sort(function(a, b) {
        return (b.size || 0) - (a.size || 0);
    });
    
    return candidates[0];
}

// Download ROM and load it
function downloadAndLoadRom(url, filename) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class=\"search-loading\">' + t('game_emulatorjs_search_downloading') + ' ' + filename + '</div>';
    
    // Serve previously downloaded ROMs from Cache Storage (no network needed)
    cacheGetRom(url).then(function(cachedBlob) {
        if (cachedBlob && cachedBlob.size > 0) {
            console.log('ROM served from cache (' + cachedBlob.size + ' bytes)');
            processRomBlob(cachedBlob, filename);
            return;
        }
        tryFetchWithProxy(url, 0, filename, function(finalUrl, finalFilename) {
            showManualDownload(finalUrl, finalFilename);
        });
    });
}

// Show manual download link when auto-download fails
function showManualDownload(url, filename) {
    var resultsDiv = document.getElementById("searchResults");
    resultsDiv.innerHTML = "<div class='search-error'>" + t("game_emulatorjs_search_download_failed") + "</div>" +
        "<div class='search-manual'>" +
            "<a href='" + url + "' download target='_blank' class='search-manual-link'>" + t("game_shared_search_manual_download") + ": " + filename + "</a>" +
            "<p class='search-manual-tip'>" + t("game_emulatorjs_search_manual_tip") + "</p>" +
        "</div>";
}

// Configuration - Use CDN for EmulatorJS
var EJS_player = '#emulator';
var EJS_core = 'fceumm';
var EJS_gameUrl = '';
var EJS_color = '#A3001B';
var EJS_startOnLoaded = true;
// Disable cheats to prevent memory errors on some cores (especially N64)
var EJS_cheats = false;
// Enable gamepad support
var EJS_gamepadSupport = true;
// Use CDN path instead of local
var EJS_pathtodata = 'https://cdn.emulatorjs.org/4.2.3/data/';

// NeoGeo BIOS configuration. FBNeo/MAME arcade cores must find a complete
// "neogeo.zip" ARCHIVE in their FS search paths - loose extracted files are NOT
// recognized ("None of those archives was found in your paths"). With
// EJS_dontExtractBIOS=true EmulatorJS writes EJS_biosUrl as-is via FS.writeFile,
// so the URL must be exactly "neogeo.zip" (resolved next to this page: routes/).
// The single local copy is routes/neogeo.zip; the byte-identical bios/ subfolder
// copy was removed as dead weight, so keep this one file in sync with the URL
// below - check-game-regressions.js guards both.
var EJS_biosUrl = 'neogeo.zip';
var EJS_dontExtractBIOS = true;
// Enable soft load for FBNeo core
var EJS_softLoad = true;
// Remote NeoGeo BIOS fallback source (auto-fetched when routes/neogeo.zip is missing)
var REMOTE_BIOS_URLS = [
    'https://archive.org/download/neogeo-bios/neogeo/mame_0251b/roms/neogeo.zip',
    'https://archive.org/download/neogeo-bios/neogeo/mame_0111/roms/neogeo.zip'
];
// Required for FBNeo (arcade) and similar cores: the game's romset name (otherwise the core shows "Romset is unknown")
var EJS_gameName = '';

// EmulatorJS control scheme (controlScheme): decides which gamepad layout the
// "Control Settings" menu and the on-screen virtual gamepad use to list remappable buttons.
// Background: stable and 4.2.3 createControlSettingMenu() (the control-settings menu) lack a
// "segaMD" branch, so Genesis (getControlScheme() falls back to "segaMD") hits the else default
// branch and shows only a few buttons. "segaCD" shares the same 6-button layout as Genesis
// (A/B/C/X/Y/Z/START/MODE + d-pad) and has branches in both the menu and the virtual gamepad,
// so Genesis is explicitly set to "segaCD" (UI only; does not change the actual core).
var EJS_controlScheme = '';

// Core -> controlScheme mapping. Covers every core in this project's corePlatformMap that has a
// matching branch in 4.2.3's control-settings menu. Cores not listed (pcsx_rearmed/a5200/vice_*/puae,
// which have no dedicated 4.2.3 branch) return '' and fall back to EmulatorJS's generic default
// gamepad (still includes A/B/X/Y/L/R/Start/Select/sticks, so usable).
var controlSchemeMapping = {
    // Nintendo
    'fceumm': 'nes',
    'snes9x': 'snes',
    'gambatte': 'gb',              // GB / GBC
    'mgba': 'gba',
    'mupen64plus_next': 'n64',
    'melonds': 'nds',
    // Sega
    'genesis_plus_gx': 'segaCD',   // Genesis / Mega Drive: segaCD 6-button layout exposes C/X/Y/Z/START/MODE
    'picodrive': 'segaCD',         // Sega CD / 32X: same 6-button layout (segaCD branch covers sega32x)
    'smsplus': 'segaMS',           // Master System / Game Gear
    'yabause': 'segaSaturn',       // Saturn
    // Atari
    'stella2014': 'atari2600',
    'prosystem': 'atari7800',
    'virtualjaguar': 'jaguar',
    'handy': 'lynx',
    // Other
    'opera': '3do',
    'beetle_vb': 'vb',
    'gearcoleco': 'coleco',
    'fbneo': 'arcade',
    'mame2003': 'mame'
};

function getControlSchemeForCore(core) {
    return controlSchemeMapping[core] || '';
}

// Custom default controls (identical to EmulatorJS built-in defaults; kept for explicit prefills).
// Structure: player layer (0=P1) -> button index -> { value: keyboard event.key, value2: gamepad code }.
// Note: the meaning of each normalized button id depends on controlScheme; which buttons appear in
// "Control Settings" is decided by EJS_controlScheme (see the mapping above).
var EJS_defaultControls = {
    0: {
        0:  { value: 'x',          value2: 'BUTTON_2' },              // B
        1:  { value: 's',          value2: 'BUTTON_4' },              // Y
        2:  { value: 'v',          value2: 'SELECT' },                // SELECT
        3:  { value: 'enter',      value2: 'START' },                 // START
        4:  { value: 'up arrow',   value2: 'DPAD_UP' },
        5:  { value: 'down arrow', value2: 'DPAD_DOWN' },
        6:  { value: 'left arrow', value2: 'DPAD_LEFT' },
        7:  { value: 'right arrow',value2: 'DPAD_RIGHT' },
        8:  { value: 'z',          value2: 'BUTTON_1' },              // A
        9:  { value: 'a',          value2: 'BUTTON_3' },              // X
        10: { value: 'q',          value2: 'LEFT_TOP_SHOULDER' },     // L
        11: { value: 'e',          value2: 'RIGHT_TOP_SHOULDER' },    // R
        12: { value: 'tab',        value2: 'LEFT_BOTTOM_SHOULDER' },  // L2
        13: { value: 'r',          value2: 'RIGHT_BOTTOM_SHOULDER' }, // R2
        14: { value: '',           value2: 'LEFT_STICK' },            // L3
        15: { value: '',           value2: 'RIGHT_STICK' },           // R3
        16: { value: 'h',          value2: 'LEFT_STICK_X:+1' },
        17: { value: 'f',          value2: 'LEFT_STICK_X:-1' },
        18: { value: 'g',          value2: 'LEFT_STICK_Y:+1' },
        19: { value: 't',          value2: 'LEFT_STICK_Y:-1' },
        20: { value: 'l',          value2: 'RIGHT_STICK_X:+1' },
        21: { value: 'j',          value2: 'RIGHT_STICK_X:-1' },
        22: { value: 'k',          value2: 'RIGHT_STICK_Y:+1' },
        23: { value: 'i',          value2: 'RIGHT_STICK_Y:-1' },
        24: { value: '1' },        // QUICK SAVE STATE
        25: { value: '2' },        // QUICK LOAD STATE
        26: { value: '3' },        // CHANGE STATE SLOT
        27: { value: 'add' },      // FAST FORWARD
        28: { value: 'space' },    // REWIND
        29: { value: 'subtract' }  // SLOW MOTION
    },
    1: {},
    2: {},
    3: {}
};

// ROM file extensions mapping
var coreMapping = {
    'nes': 'fceumm',
    'gba': 'mgba',
    'gbc': 'gambatte',
    'gb': 'gambatte',
    'sfc': 'snes9x',
    'smc': 'snes9x',
    'z64': 'mupen64plus_next',
    'v64': 'mupen64plus_next',
    'n64': 'mupen64plus_next',
    'iso': 'pcsx_rearmed',
    'cue': 'same_cdi',
    'chd': 'same_cdi',
    'bin': 'pcsx_rearmed',
    'md': 'genesis_plus_gx',
    'smd': 'genesis_plus_gx',
    'gen': 'genesis_plus_gx',
    'sms': 'smsplus',
    'gg': 'smsplus',
    'nds': 'melonds',
    'a26': 'stella2014',
    'a78': 'prosystem',
    'a52': 'a5200',
    'col': 'gearcoleco',
    'j64': 'virtualjaguar',
    'jag': 'virtualjaguar',
    'lyx': 'handy',
    'lnx': 'handy',
    'vb': 'beetle_vb',
    'prg': 'vice_x64',
    'p': '81',
    'tzx': '81',
    't81': '81',
    'd64': 'vice_x64',
    'tap': 'vice_x64',
    'dsk': 'crocods',
    'kcr': 'crocods',
    't64': 'vice_x64',
    'crt': 'vice_x64',
    'g64': 'vice_x64',
    'adf': 'puae',
    'adz': 'puae',
    'pce': 'mednafen_pce',
    'sgx': 'mednafen_pce',
    'ws': 'mednafen_wswan',
    'wsc': 'mednafen_wswan',
    'ngp': 'mednafen_ngp',
    'ngc': 'mednafen_ngp',
    'cdt': 'cap32',
    'sna': 'cap32',
    'wad': 'prboom',
    '32x': 'picodrive'
};

// Core explicitly chosen by the user via URL param or dropdown; takes priority over extension-based auto-detection
var userSelectedCore = '';

// Current game info
var currentGame = {
    name: '',
    core: '',
    romData: null
};

// Show toast
function showToast(message) {
    var toast = document.getElementById('toast');
    var msg = document.getElementById('toastMessage');
    msg.textContent = message;
    toast.classList.remove('hidden');
    
    setTimeout(function() {
        toast.classList.add('hidden');
    }, 3000);
}

// Auto-detect core from file extension
function detectCore(filename) {
    var ext = filename.split('.').pop().toLowerCase();
    return coreMapping[ext] || '';
}

// Handle ROM upload
function handleRomUpload(file) {
    // Use a blob: URL instead of a base64 data: URL - same reason as in
    // processRomBlob(): EJS_gameUrl must start with "blob:" so EmulatorJS
    // resolves the ROM name from EJS_gameName (romset name for FBNeo) instead
    // of a garbage base64 fragment, otherwise arcade cores show "Romset is unknown".
    var romData = URL.createObjectURL(file);
    var filename = file.name;
    
    // Set current game info
    currentGame.name = filename.replace(/\.[^/.]+$/, "");
    // Keep the original file name (with extension) - arcade cores need it, see loadEmulatorJS()
    currentGame.fileName = filename;
    currentGame.core = userSelectedCore || detectCore(filename) || 'fceumm';
    currentGame.romData = romData;
    
    // Update core select
            
    // Configure EmulatorJS
    EJS_core = currentGame.core;
    EJS_gameUrl = romData;
    
    // Show emulator section
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('emulatorSection').classList.add('active');
    
    // Show loading overlay
    document.getElementById('loadingOverlay').classList.remove('hidden');
    
    // Show reset button (guard against a missing element during cache transitions)
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.style.display = 'flex';
    
    // Update title
    document.getElementById('pageTitle').textContent = currentGame.name;
    
    // Load EmulatorJS
    loadEmulatorJS();
}

// Fetch a binary file as blob through CORS proxies, then direct fetch
// `pool` is threaded through the recursion so the proxy list stays stable.
function fetchBlobWithProxy(originalUrl, proxyIndex, onSuccess, onError, pool) {
    var corsProxies = pool || getProxyPool();
    var fetchUrl;
    var isLocalUrl = originalUrl.indexOf('localhost') !== -1 ||
                     originalUrl.indexOf('127.0.0.1') !== -1 ||
                     originalUrl.charAt(0) === '/';
    if (isLocalUrl) {
        fetchUrl = originalUrl;
    } else if (proxyIndex < corsProxies.length) {
        fetchUrl = corsProxies[proxyIndex] + encodeURIComponent(originalUrl);
        console.log('Trying CORS proxy ' + (proxyIndex + 1) + ' for BIOS');
    } else {
        fetchUrl = originalUrl;
        console.log('Trying direct fetch for BIOS');
    }

    var controller = new AbortController();
    var fetchTimer = setTimeout(function(){ controller.abort(); }, 20000);
    fetch(fetchUrl, { signal: controller.signal })
        .then(function(response) {
            clearTimeout(fetchTimer);
            if (!response.ok) {
                throw new Error('HTTP error ' + response.status);
            }
            var contentType = response.headers.get('content-type') || '';
            if (proxyIndex < corsProxies.length && contentType.indexOf('text/html') !== -1) {
                throw new Error('Proxy returned HTML');
            }
            return response.blob();
        })
        .then(function(blob) {
            if (blob.size < 1024) {
                throw new Error('File too small, possibly an error page');
            }
            return hasBinaryCorruption(blob, fetchUrl).then(function(corrupt) {
                if (corrupt) {
                    throw new Error('Proxy corrupted the binary data (U+FFFD transcoding)');
                }
                console.log('BIOS downloaded (' + blob.size + ' bytes)');
                onSuccess(blob);
            });
        })
        .catch(function(error) {
            clearTimeout(fetchTimer);
            console.log('BIOS fetch attempt failed: ' + error.message);
            if (proxyIndex < corsProxies.length) {
                fetchBlobWithProxy(originalUrl, proxyIndex + 1, onSuccess, onError, corsProxies);
            } else if (typeof onError === 'function') {
                onError();
            }
        });
}

// When the local BIOS is missing, try downloading from a remote source and convert it to a data URL for EmulatorJS
function fetchRemoteBios(callback) {
    function tryNext(index) {
        if (index >= REMOTE_BIOS_URLS.length) {
            console.error('All remote BIOS sources failed');
            callback(false);
            return;
        }
        fetchBlobWithProxy(REMOTE_BIOS_URLS[index], 0, function(blob) {
            // Hand the remote BIOS to EmulatorJS as a File named "neogeo.zip".
            // With EJS_dontExtractBIOS=true EmulatorJS writes the BIOS via
            // FS.writeFile(EJS_biosUrl), so the name must be exactly "neogeo.zip"
            // (a data URL would become a garbage file name the core cannot find).
            EJS_biosUrl = new File([blob], 'neogeo.zip', { type: 'application/zip' });
            showToast(t('game_shared_bios_downloaded'));
            callback(true);
        }, function() {
            tryNext(index + 1);
        });
    }
    tryNext(0);
}

// Ensure the arcade core's BIOS is available (local first, remote fallback) to avoid "Romset is unknown"
// Only the FBNeo core needs the NeoGeo BIOS (data/roms/arcade.json contains NeoGeo games);
// the MAME cores do not, so they skip the check entirely.
function ensureArcadeBios(callback) {
    if (EJS_core !== 'fbneo') {
        // A user-provided BIOS File (Sega CD / PC-FX) must survive this check
        if (EJS_biosUrl && typeof EJS_biosUrl === 'object') {
            callback(true);
            return;
        }
        EJS_biosUrl = ''; // Other cores must not download the unused NeoGeo BIOS
        callback(true);
        return;
    }
    if (!EJS_biosUrl || typeof EJS_biosUrl !== 'string') {
        // Also covers a File object (remote BIOS already fetched) - no check needed
        callback(true);
        return;
    }
    // 1. Check whether the local BIOS is accessible
    fetch(EJS_biosUrl, { method: 'HEAD' })
        .then(function(res) {
            if (res.ok) {
                console.log('Local BIOS OK:', EJS_biosUrl);
                callback(true);
            } else {
                console.warn('Local BIOS not found (' + res.status + '), trying remote...');
                fetchRemoteBios(callback);
            }
        })
        .catch(function() {
            console.warn('Local BIOS check failed, trying remote...');
            fetchRemoteBios(callback);
        });
}

// Core-to-platform mapping for preset filtering
var corePlatformMap = {
    'fceumm': 'nes',
    'snes9x': 'snes',
    'mgba': 'gba',
    'gambatte': 'gb',
    'mupen64plus_next': 'n64',
    'melonds': 'nds',
    'pcsx_rearmed': 'psx',
    'genesis_plus_gx': 'genesis',
    'smsplus': 'sms',
    'picodrive': 'sega32x',
    'yabause': 'saturn',
    'stella2014': 'atari2600',
    'prosystem': 'atari7800',
    'a5200': 'atari5200',
    'virtualjaguar': 'atarijaguar',
    'handy': 'atarilynx',
    'opera': '3do',
    'fbneo': 'arcade',
    'mame2003': 'mame',
    'mame2003_plus': 'mame',
    'gearcoleco': 'coleco',
    'vice_x64': 'c64',
    'vice_x128': 'c128',
    'vice_xvic': 'vic20',
    'vice_xpet': 'pet',
    'vice_xplus4': 'plus4',
    'puae': 'amiga',
    'mednafen_pce': 'pce',
    'mednafen_wswan': 'wonderswan',
    'mednafen_ngp': 'ngp',
    'cap32': 'cpc',
    'fuse': 'zx',
    '81': 'zx81',
    'crocods': 'thomson',
    'same_cdi': 'cdi',
    'ppsspp': 'psp',
    'mednafen_pcfx': 'pcfx',
    'prboom': 'doom',
    'beetle_vb': 'vb'
};

// Platforms whose games cannot run without a user-supplied BIOS (uploaded on the page).
// picodrive only needs one when running Sega CD discs (platform=segacd), not for
// Genesis/32X cartridges; mednafen_pcfx always needs pcfx.rom.
var BIOS_REQUIREMENTS = {
'segacd': { file: 'bios_CD_U.bin / bios_CD_J.bin / bios_CD_E.bin (any one region)' },
'3do': { file: 'panafz1.bin / panafz10.bin / goldstar.bin / sanyotry.bin (any one)' },
'pcfx': { file: 'pcfx.rom' },
// Gearcoleco requires the ColecoVision OS-7 BIOS; it accepts these three names.
'coleco': { file: 'colecovision.rom / coleco.rom / os7.u2 (any one, 8KB)' }
};

// Resolve the preset/platform key for a core. A ?platform= URL parameter wins over
// the static map so one core can serve several platforms (picodrive: 32X vs Sega CD).
function getPlatformForCore(core) {
var p = new URLSearchParams(window.location.search).get('platform');
return p || corePlatformMap[core] || '';
}

// BIOS upload UI (Sega CD / PC-FX): show the requirement box and remember the
// user's BIOS file; loadEmulatorJS() passes it to EmulatorJS as EJS_biosUrl.
var pendingBiosFile = null;
function initBiosUI() {
var biosBox = document.getElementById('biosBox');
if (!biosBox) return;
var req = BIOS_REQUIREMENTS[getPlatformForCore(EJS_core)];
if (!req) return; // platform needs no BIOS - keep the box hidden
var fileNameEl = document.getElementById('biosFileName');
var biosInput = document.getElementById('biosInput');
var biosBtn = document.getElementById('biosBtn');
var biosStatus = document.getElementById('biosStatus');
if (!fileNameEl || !biosInput || !biosBtn || !biosStatus) return;
fileNameEl.textContent = t('game_shared_bios_file_label') + ' ' + req.file;
biosBtn.addEventListener('click', function() {
    biosInput.click();
});
biosInput.addEventListener('change', function() {
    var f = this.files && this.files[0];
    if (!f) return;
    pendingBiosFile = f;
    biosStatus.textContent = t('game_shared_bios_selected') + f.name;
    biosStatus.classList.remove('hidden');
    console.log('BIOS file selected:', f.name, Math.round(f.size / 1024) + 'KB');
});
biosBox.classList.remove('hidden');
}



// Load EmulatorJS script
function loadEmulatorJS() {
    // Platforms that need a user-supplied BIOS (Sega CD / PC-FX) cannot start without it
    var biosReq = BIOS_REQUIREMENTS[getPlatformForCore(EJS_core)];
    if (biosReq) {
        if (!pendingBiosFile) {
            console.error('BIOS file is required for platform:', getPlatformForCore(EJS_core));
            var biosOverlay = document.getElementById('loadingOverlay');
            if (biosOverlay) {
                biosOverlay.classList.add('hidden');
            }
            showToast(t('game_shared_bios_required'));
            return;
        }
        EJS_biosUrl = pendingBiosFile; // File object - EmulatorJS writes it into the FS by its name
    }
    // Set controlScheme from the current core so "Control Settings" / virtual gamepad use the
    // correct gamepad layout (stable/4.2.3 menu lacks segaMD; Genesis needs segaCD, see controlSchemeMapping)
    EJS_controlScheme = getControlSchemeForCore(EJS_core);
    // For arcade/fbneo and similar cores, the game's romset name must be set, otherwise the core shows "Romset is unknown"
    if (EJS_core === 'fbneo' || EJS_core === 'mame2003' || EJS_core === 'mame2003_plus') {
        // EmulatorJS writes the arcade ROM into its virtual FS using EJS_gameName as
        // the file name, and FBNeo/MAME2003 only recognize archives by their ".zip"
        // extension - without it every game fails with "None of those archives was
        // found in your paths". So the name MUST keep the extension, e.g. "defender.zip".
        EJS_gameName = currentGame.fileName || ((currentGame.name || 'game') + '.zip');
        console.log('EJS_gameName:', EJS_gameName);
    }
    // Ensure the BIOS is available before loading the emulator
    ensureArcadeBios(function(biosReady) {
        if (!biosReady) {
            console.error('NeoGeo BIOS is not available.');
            var overlay = document.getElementById('loadingOverlay');
            if (overlay) {
                overlay.classList.add('hidden');
            }
            showToast(t('game_shared_bios_missing'));
            return;
        }
        doLoadEmulatorJS();
    });
}

// Actually load the EmulatorJS loader script
function doLoadEmulatorJS() {
    var script = document.createElement('script');
    script.src = EJS_pathtodata + 'loader.js';
    script.onload = function() {
        console.log('EmulatorJS loaded successfully');
        console.log('Core:', EJS_core);
        console.log('Game URL:', EJS_gameUrl);
        
        // Wait for EmulatorJS to initialize
        var checkInterval = setInterval(function() {
            if (window.EJS_emulator) {
                clearInterval(checkInterval);
                console.log('Emulator instance created');
                
                // Listen for errors
                window.EJS_emulator.on('error', function(error) {
                    var msg = (error && error.message) ? error.message : 'Unknown error';
                    console.error('EmulatorJS error:', error);
                    // Show a clear message when BIOS/ROM loading fails, instead of silently showing "Romset is unknown"
                    if (/content-length|romset|bios|404|load.*fail/i.test(msg)) {
                        showToast(t('game_shared_bios_missing'));
                    } else {
                        showToast('Emulator error: ' + msg);
                    }
                });
            }
        }, 500);
        
        // Hide loading overlay after a short delay
        setTimeout(function() {
            var overlay = document.getElementById('loadingOverlay');
            if (overlay) {
                overlay.classList.add('hidden');
            }
        }, 3000);
    };
    script.onerror = function() {
        console.error('Failed to load EmulatorJS from:', EJS_pathtodata);
        var overlay = document.getElementById('loadingOverlay');
            if (overlay) {
                overlay.classList.add('hidden');
            }
        showToast('Failed to load emulator. Please check console for details.');
    };
    document.body.appendChild(script);
}

// Reset back to the ROM selection screen so a different game can be loaded.
// EmulatorJS 4.2.3 CANNOT be initialized twice in the same document: re-injecting
// loader.js re-runs the core script, which redeclares page-level globals such as
// "EJS_STORAGE" (SyntaxError: Identifier has already been declared) and the new
// emulator never starts. So after cleanly stopping the running instance we reload
// the document - the URL keeps its ?core= parameter, so the page returns to the
// same platform's ROM selection screen, ready to load another game.
function resetEmulatorToSelection() {
    // 1) Gracefully stop the running EmulatorJS instance (EmulatorJS 4.2.3 public API).
    var e = window.EJS_emulator;
    if (e && typeof e.callEvent === 'function') {
        try { e.callEvent('exit'); } catch (err) { console.warn('EmulatorJS exit failed:', err); }
    }

    // 2) Reload the document in a fresh context so the next ROM load re-initializes
    //    EmulatorJS cleanly (see comment above).
    setTimeout(function() {
        window.location.reload();
    }, 50);
}

// Gamepad detection variables
var gamepads = {};
var gamepadPollInterval = null;

// Update gamepad status UI
function updateGamepadStatus() {
    var gamepadList = document.getElementById('gamepadList');
    var gamepadIndicator = document.getElementById('gamepadIndicator');
    var gamepadStatusText = document.getElementById('gamepadStatusText');
    var gamepadNoDevices = document.getElementById('gamepadNoDevices');
    
    var gamepadArray = Object.values(gamepads);
    
    if (gamepadArray.length > 0) {
        gamepadIndicator.className = 'gamepad-indicator connected';
        gamepadStatusText.textContent = t('game_shared_gamepad_detected').replace('{n}', gamepadArray.length);
        gamepadNoDevices.style.display = 'none';
        
        // Build gamepad list
        var listHtml = '';
        gamepadArray.forEach(function(gp) {
            listHtml += '<div class="gamepad-item">' +
                '<div class="gamepad-item-info">' +
                    '<i class="fas fa-gamepad"></i>' +
                    '<div>' +
                        '<div class="gamepad-item-name">' + gp.id + '</div>' +
                        '<div class="gamepad-item-index">' + t('game_shared_gamepad_index') + ': ' + gp.index + '</div>' +
                    '</div>' +
                '</div>' +
                '<button class="gamepad-test-btn" onclick="testGamepad(' + gp.index + ')">' +
                    '<i class="fas fa-vial"></i> ' + t('game_shared_test') +
                '</button>' +
            '</div>';
        });
        gamepadList.innerHTML = listHtml;
    } else {
        gamepadIndicator.className = 'gamepad-indicator disconnected';
        gamepadStatusText.textContent = t('game_shared_no_gamepad_detected');
        gamepadList.innerHTML = '<div class="gamepad-no-devices" id="gamepadNoDevices">' +
            '<i class="fas fa-unlink"></i>' +
            '<span data-i18n="game_shared_no_gamepad_detected">' + t('game_shared_no_gamepad_detected') + '</span>' +
        '</div>';
    }
}

// Test gamepad
function testGamepad(index) {
    var modal = document.getElementById('gamepadTestModal');
    if (!modal) {
        // Create test modal
        var testModalHtml = '<div class="gamepad-test-modal" id="gamepadTestModal">' +
            '<div class="gamepad-test-content">' +
                '<div class="gamepad-test-header">' +
                    '<h3 class="gamepad-test-title">' +
                        '<i class="fas fa-gamepad"></i>' +
                        '<span>' + t('game_shared_gamepad_test') + '</span>' +
                    '</h3>' +
                    '<button class="modal-close" onclick="closeGamepadTest()">' +
                        '<i class="fas fa-times"></i>' +
                    '</button>' +
                '</div>' +
                '<div class="gamepad-visual">' +
                    '<div class="gamepad-buttons" id="gamepadButtons">' +
                        '<div class="gamepad-btn" data-btn="0">A</div>' +
                        '<div class="gamepad-btn" data-btn="1">B</div>' +
                        '<div class="gamepad-btn" data-btn="2">X</div>' +
                        '<div class="gamepad-btn" data-btn="3">Y</div>' +
                        '<div class="gamepad-btn" data-btn="4">LB</div>' +
                        '<div class="gamepad-btn" data-btn="5">RB</div>' +
                        '<div class="gamepad-btn" data-btn="6">LT</div>' +
                        '<div class="gamepad-btn" data-btn="7">RT</div>' +
                    '</div>' +
                    '<div class="gamepad-axes">' +
                        '<div class="gamepad-axis"><div class="gamepad-axis-dot" id="axis0"></div></div>' +
                        '<div class="gamepad-axis"><div class="gamepad-axis-dot" id="axis1"></div></div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</div>';
        document.body.insertAdjacentHTML('beforeend', testModalHtml);
        modal = document.getElementById('gamepadTestModal');
    }
    modal.dataset.gamepadIndex = index;
    modal.classList.add('active');
    startGamepadPolling(index);
}

// Close gamepad test
function closeGamepadTest() {
    var modal = document.getElementById('gamepadTestModal');
    if (modal) {
        modal.classList.remove('active');
    }
    if (gamepadPollInterval) {
        clearInterval(gamepadPollInterval);
        gamepadPollInterval = null;
    }
}

// Start gamepad polling for test
function startGamepadPolling(index) {
    if (gamepadPollInterval) {
        clearInterval(gamepadPollInterval);
    }
    
    gamepadPollInterval = setInterval(function() {
        var gp = navigator.getGamepads()[index];
        if (!gp) return;
        
        // Update buttons
        var buttons = document.querySelectorAll('.gamepad-btn');
        buttons.forEach(function(btn, i) {
            if (gp.buttons[i]) {
                if (gp.buttons[i].pressed) {
                    btn.classList.add('pressed');
                } else {
                    btn.classList.remove('pressed');
                }
            }
        });
        
        // Update axes
        var axis0 = document.getElementById('axis0');
        var axis1 = document.getElementById('axis1');
        if (axis0 && gp.axes.length >= 2) {
            var x = gp.axes[0] * 30;
            var y = gp.axes[1] * 30;
            axis0.style.transform = 'translate(calc(-50% + ' + x + 'px), calc(-50% + ' + y + 'px))';
        }
        if (axis1 && gp.axes.length >= 4) {
            var x2 = gp.axes[2] * 30;
            var y2 = gp.axes[3] * 30;
            axis1.style.transform = 'translate(calc(-50% + ' + x2 + 'px), calc(-50% + ' + y2 + 'px))';
        }
    }, 16);
}

// Scan for gamepads
function scanGamepads() {
    var gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < gps.length; i++) {
        if (gps[i]) {
            if (!gamepads[gps[i].index]) {
                gamepads[gps[i].index] = gps[i];
            }
        }
    }
    updateGamepadStatus();
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    // Apply translations
    applyTranslations();
    
    // Back button
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../routes/game.html?category=emulator';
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
    
    // Upload button
    document.getElementById('uploadBtn').addEventListener('click', function() {
        document.getElementById('romInput').click();
    });
    
    // URL load button
    document.getElementById('urlLoadBtn').addEventListener('click', function() {
        var url = document.getElementById('romUrlInput').value.trim();
        handleRomFromUrl(url);
    });
    
    // Preset ROM select
    document.getElementById('romPresetSelect').addEventListener('change', function() {
        var url = this.value.trim();
        if (url) {
            document.getElementById('romUrlInput').value = url;
            handleRomFromUrl(url);
        }
    });
    
    // URL input Enter key
    document.getElementById('romUrlInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            var url = this.value.trim();
            handleRomFromUrl(url);
        }
    });
    
    // Search button
    document.getElementById('romSearchBtn').addEventListener('click', function() {
        var query = document.getElementById('romSearchInput').value.trim();
        searchRom(query);
    });
    
    // Source selector
    document.getElementById('searchSource').addEventListener('change', function() {
        currentSearchSource = this.value;
        romSearchSeq++;
        // A stale search will skip its own cleanup; reset the UI here.
        var results = document.getElementById('searchResults');
        if (results) results.innerHTML = '';
        document.getElementById('romSearchBtn').disabled = false;
    });
    
    // Search input Enter key
    document.getElementById('romSearchInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            var query = this.value.trim();
            searchRom(query);
        }
    });
    
    // File input change
    document.getElementById('romInput').addEventListener('change', function(e) {
        if (e.target.files.length > 0) {
            handleRomUpload(e.target.files[0]);
        }
    });
    
    // Drag and drop
    var uploadBox = document.getElementById('uploadBox');
    
    uploadBox.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadBox.classList.add('dragover');
    });
    
    uploadBox.addEventListener('dragleave', function(e) {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
    });
    
    uploadBox.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleRomUpload(e.dataTransfer.files[0]);
        }
    });
    
    // Preset ROM cache
    var presetCache = {};

    // Load preset ROM options from JSON file based on core
    function loadPresetOptions(core) {
        var platform = getPlatformForCore(core);
        var select = document.getElementById('romPresetSelect');
        if (!select) return;
        
        // Hide the whole preset group when this core has no preset data
        // (e.g. psx/saturn/3do have no data files, arcade.json is empty)
        var presetGroup = select.closest ? select.closest('.url-preset-group') : null;
        function showPresetGroup(show) {
            if (presetGroup) presetGroup.classList.toggle('hidden', !show);
        }
        
        // Reset select to default option
        select.innerHTML = '<option value="">-- Select a ROM --</option>';
        
        if (!platform) {
            showPresetGroup(false);
            return;
        }
        showPresetGroup(true);
        
        // Check cache first
        if (presetCache[platform]) {
            populatePresetSelect(select, presetCache[platform]);
            return;
        }
        
        // Show loading state
        select.innerHTML = '<option value="">Loading...</option>';
        
        // Fetch JSON file
        var jsonUrl = '../data/roms/' + platform + '.json';
        fetch(jsonUrl)
            .then(function(response) {
                if (!response.ok) {
                    throw new Error('HTTP ' + response.status);
                }
                return response.json();
            })
            .then(function(data) {
                presetCache[platform] = data;
                if (!data || !data.games || data.games.length === 0) {
                    // Platform data file exists but holds no games
                    showPresetGroup(false);
                    return;
                }
                populatePresetSelect(select, data);
            })
            .catch(function(error) {
                console.error('Failed to load preset ROMs:', error);
                if (/HTTP 404/.test(String(error && error.message))) {
                    // Platform data file does not exist - no presets for this core
                    showPresetGroup(false);
                } else {
                    select.innerHTML = '<option value="">Failed to load ROMs</option>';
                }
            });
    }
    
    // Populate select with games from JSON data
    function populatePresetSelect(select, data) {
        select.innerHTML = '<option value="">-- Select a ROM --</option>';
        
        if (!data || !data.games || !Array.isArray(data.games)) {
            return;
        }
        
        data.games.forEach(function(game) {
            var option = document.createElement('option');
            option.value = game.url;
            option.setAttribute('data-platform', data.platform || '');
            option.setAttribute('data-game-name', game.name);
            option.textContent = game.name;
            select.appendChild(option);
        });
    }

    // Get core from URL parameter
    var urlParams = new URLSearchParams(window.location.search);
    var coreParam = urlParams.get('core');
    if (coreParam) {
        EJS_core = coreParam;
        userSelectedCore = coreParam;
    }
    
    // Initialize preset options based on current core
    loadPresetOptions(EJS_core);
    
    // BIOS upload UI (only for platforms that require a BIOS: Sega CD / PC-FX)
    initBiosUI();
    
    // Reset button - return to the ROM selection screen (initial state, no page reload),
    // stopping the running emulator so a different game can be loaded.
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', function() {
            resetEmulatorToSelection();
        });
    }
    
    // Instructions toggle
    document.getElementById('instructionsHeader').addEventListener('click', function() {
        var content = document.getElementById('instructionsContent');
        var toggle = document.getElementById('instructionsToggle');
        content.classList.toggle('hidden');
        toggle.classList.toggle('collapsed');
    });    // Gamepad connection events
    window.addEventListener('gamepadconnected', function(e) {
        console.log('Gamepad connected:', e.gamepad.id);
        gamepads[e.gamepad.index] = e.gamepad;
        updateGamepadStatus();
        showToast(t('game_shared_gamepad_connected') + e.gamepad.id);
    });
    
    window.addEventListener('gamepaddisconnected', function(e) {
        console.log('Gamepad disconnected:', e.gamepad.id);
        delete gamepads[e.gamepad.index];
        updateGamepadStatus();
        showToast(t('game_shared_gamepad_disconnected'));
    });
    
    // Scan on load
    setTimeout(scanGamepads, 500);
    // Periodic scan
    setInterval(scanGamepads, 1000);
});
