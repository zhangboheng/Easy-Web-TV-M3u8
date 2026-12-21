// DOS Games Page JavaScript (js-dos v8 based)
// js-dos is selfhosted at vendor/js-dos (GPL-2.0, (c) Dmitry 'caiiiycuk' Svetlov - see vendor/js-dos/README.md).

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

// js-dos player state
var currentMount = null;
var currentObjectUrl = null;
var loadingOverlay = null;
var overlayTimer = null;

function setOverlay(visible) {
    if (loadingOverlay) loadingOverlay.classList.toggle('hidden', !visible);
}

// Start playing a DOS package from an object URL (shared by file upload /
// URL / search paths). The URL may point at a raw zip or a client-built
// js-dos bundle (js-dos auto-detects the .jsdos/ layout either way).
function startDos(objectUrl, name) {
    var container = document.getElementById('emulator');
    if (!container) return;

    // Tear down any previous player (full mount swap; restart via the Reset button)
    if (currentMount && currentMount.parentNode) {
        currentMount.parentNode.removeChild(currentMount);
        currentMount = null;
    }
    if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl);
        currentObjectUrl = null;
    }

    if (!window.Dos || typeof window.Dos !== 'function') {
        showToast(t('game_shared_dos_load_error'));
        console.error('js-dos (window.Dos) is not available');
        return;
    }

    console.log('Loading DOS package:', name);

    // js-dos renders its own player UI (canvas + toolbar) into this mount.
    // pathPrefix points at the selfhosted emulators build (wdosbox.wasm etc).
    var mount = document.createElement('div');
    mount.style.cssText = 'width:100%;max-width:800px;margin:0 auto;aspect-ratio:4/3;position:relative;background:#000;';
    container.appendChild(mount);
    currentMount = mount;
    currentObjectUrl = objectUrl;

    // Switch to the player view like flash.html does: hide the upload
    // section (it fills a whole viewport) and jump back to the top so the
    // game appears right under the header instead of far down the page.
    var uploadSection = document.getElementById('uploadSection');
    if (uploadSection) uploadSection.classList.add('hidden');
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.style.display = 'flex';
    window.scrollTo(0, 0);

    setOverlay(true);
    try {
        window.Dos(mount, {
            url: currentObjectUrl,
            pathPrefix: '../vendor/js-dos/emulators/',
            autoStart: true,
            imageRendering: 'pixelated'
        });
        // js-dos shows its own bundle download progress UI; our overlay is
        // just a short "environment is starting" hint.
        if (overlayTimer) clearTimeout(overlayTimer);
        overlayTimer = setTimeout(function() { setOverlay(false); }, 3000);
        showToast(t('game_shared_dos_playing') + name);
    } catch (err) {
        console.error('js-dos start failed:', err);
        setOverlay(false);
        showToast(t('game_shared_dos_load_error'));
    }
}

// Load a local DOS package (file upload / drag & drop)
function playDos(file) {
    if (!/\.(zip|jsdos)$/i.test(file.name)) {
        showToast(t('game_shared_dos_invalid'));
        return;
    }
    processDosBlob(file, file.name);
}

// ---------------------------------------------------------------------------
// URL input & archive.org search support (ported from emulatorjs.js/toflash.js,
// with the ROM-specific bits swapped for .zip package handling via js-dos)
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

// Hosts that serve CORS headers (Access-Control-Allow-Origin: *) - packages
// from these hosts can be fetched directly without any proxy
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
// plain-text "error code: 522" body) so garbage is never fed into js-dos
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
// re-downloading (and re-proxying) the same package. archive.org downloads
// have no CORS headers and depend entirely on public proxies.
var ROM_CACHE_NAME = 'ewtv-rom-cache-v2';

// Parse a zip's central directory to list entry names (no inflation needed).
// Returns [{name, size}] or null when the data is not a readable zip.
function parseZipEntries(arrayBuffer) {
    try {
        var bytes = new Uint8Array(arrayBuffer);
        // Locate the End Of Central Directory record (PK\x05\x06), scanning
        // backwards to tolerate a trailing zip comment (max 65535 bytes)
        var i = bytes.length - 22;
        var eocd = -1;
        var minOfs = bytes.length - 22 - 65535;
        for (; i >= 0 && i >= minOfs; i--) {
            if (bytes[i] === 0x50 && bytes[i + 1] === 0x4B && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
                eocd = i;
                break;
            }
        }
        if (eocd < 0) return null;
        var totalEntries = bytes[eocd + 10] | (bytes[eocd + 11] << 8);
        var cdSize = (bytes[eocd + 12] | (bytes[eocd + 13] << 8) | (bytes[eocd + 14] << 16) | (bytes[eocd + 15] << 24)) >>> 0;
        var cdOfs = (bytes[eocd + 16] | (bytes[eocd + 17] << 8) | (bytes[eocd + 18] << 16) | (bytes[eocd + 19] << 24)) >>> 0;
        var cdEnd = Math.min(cdOfs + cdSize, bytes.length);
        var names = [];
        var p = cdOfs;
        for (var n = 0; n < totalEntries && p + 46 <= cdEnd; n++) {
            if (bytes[p] !== 0x50 || bytes[p + 1] !== 0x4B || bytes[p + 2] !== 0x01 || bytes[p + 3] !== 0x02) break;
            var uSize = (bytes[p + 24] | (bytes[p + 25] << 8) | (bytes[p + 26] << 16) | (bytes[p + 27] << 24)) >>> 0;
            var nameLen = bytes[p + 28] | (bytes[p + 29] << 8);
            var extraLen = bytes[p + 30] | (bytes[p + 31] << 8);
            var comLen = bytes[p + 32] | (bytes[p + 33] << 8);
            var name = '';
            for (var c = 0; c < nameLen; c++) name += String.fromCharCode(bytes[p + 46 + c]);
            if (name.charAt(name.length - 1) !== '/') {
                names.push({ name: name, size: uSize });
            }
            p += 46 + nameLen + extraLen + comLen;
        }
        return names;
    } catch (e) {
        return null;
    }
}

// Parse a zip's central directory to list entry names (no inflation needed).
// Returns [{name, size}] or null when the data is not a readable zip.
function parseZipEntries(arrayBuffer) {
    try {
        var bytes = new Uint8Array(arrayBuffer);
        // Locate the End Of Central Directory record (PK\x05\x06), scanning
        // backwards to tolerate a trailing zip comment (max 65535 bytes)
        var i = bytes.length - 22;
        var eocd = -1;
        var minOfs = bytes.length - 22 - 65535;
        for (; i >= 0 && i >= minOfs; i--) {
            if (bytes[i] === 0x50 && bytes[i + 1] === 0x4B && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
                eocd = i;
                break;
            }
        }
        if (eocd < 0) return null;
        var totalEntries = bytes[eocd + 10] | (bytes[eocd + 11] << 8);
        var cdSize = (bytes[eocd + 12] | (bytes[eocd + 13] << 8) | (bytes[eocd + 14] << 16) | (bytes[eocd + 15] << 24)) >>> 0;
        var cdOfs = (bytes[eocd + 16] | (bytes[eocd + 17] << 8) | (bytes[eocd + 18] << 16) | (bytes[eocd + 19] << 24)) >>> 0;
        var cdEnd = Math.min(cdOfs + cdSize, bytes.length);
        var names = [];
        var p = cdOfs;
        for (var n = 0; n < totalEntries && p + 46 <= cdEnd; n++) {
            if (bytes[p] !== 0x50 || bytes[p + 1] !== 0x4B || bytes[p + 2] !== 0x01 || bytes[p + 3] !== 0x02) break;
            var uSize = (bytes[p + 24] | (bytes[p + 25] << 8) | (bytes[p + 26] << 16) | (bytes[p + 27] << 24)) >>> 0;
            var nameLen = bytes[p + 28] | (bytes[p + 29] << 8);
            var extraLen = bytes[p + 30] | (bytes[p + 31] << 8);
            var comLen = bytes[p + 32] | (bytes[p + 33] << 8);
            var name = '';
            for (var c = 0; c < nameLen; c++) name += String.fromCharCode(bytes[p + 46 + c]);
            if (name.charAt(name.length - 1) !== '/') {
                names.push({ name: name, size: uSize });
            }
            p += 46 + nameLen + extraLen + comLen;
        }
        return names;
    } catch (e) {
        return null;
    }
}

// Append stored entries to an existing zip without recompressing it: keep the
// original local section, add new local entries before the central directory,
// then rebuild the central directory and EOCD around them.
function zipAppendEntries(origU8, adds) {
    var bytes = origU8;
    // Locate EOCD as in parseZipEntries
    var i = bytes.length - 22;
    var eocd = -1;
    var minOfs = bytes.length - 22 - 65535;
    for (; i >= 0 && i >= minOfs; i--) {
        if (bytes[i] === 0x50 && bytes[i + 1] === 0x4B && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
            eocd = i;
            break;
        }
    }
    if (eocd < 0) return null;
    var totalEntries = (bytes[eocd + 10] | (bytes[eocd + 11] << 8)) >>> 0;
    var cdSize = (bytes[eocd + 12] | (bytes[eocd + 13] << 8) | (bytes[eocd + 14] << 16) | (bytes[eocd + 15] << 24)) >>> 0;
    var cdOfs = (bytes[eocd + 16] | (bytes[eocd + 17] << 8) | (bytes[eocd + 18] << 16) | (bytes[eocd + 19] << 24)) >>> 0;
    if (cdOfs + cdSize > bytes.length) return null;

    var encoder = new TextEncoder();
    var newLocals = [];
    var newCentrals = [];
    var newLocalTotal = 0;
    var offset = cdOfs; // new local entries start where the old CD began
    adds.forEach(function(f) {
        var nameBytes = encoder.encode(f.name);
        var crc = crc32(f.data);
        var local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0, true);
        local.setUint16(8, 0, true); // stored
        local.setUint16(10, 0, true);
        local.setUint16(12, 0x21, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, f.data.length, true);
        local.setUint32(22, f.data.length, true);
        local.setUint16(26, nameBytes.length, true);
        local.setUint16(28, 0, true);
        newLocals.push(concatBytes(new Uint8Array(local.buffer), nameBytes, f.data));
        var central = new DataView(new ArrayBuffer(46));
        central.setUint32(0, 0x02014b50, true);
        central.setUint16(4, 20, true);
        central.setUint16(6, 20, true);
        central.setUint16(8, 0, true);
        central.setUint16(10, 0, true);
        central.setUint16(12, 0, true);
        central.setUint16(14, 0x21, true);
        central.setUint32(16, crc, true);
        central.setUint32(20, f.data.length, true);
        central.setUint32(24, f.data.length, true);
        central.setUint16(28, nameBytes.length, true);
        central.setUint16(30, 0, true);
        central.setUint16(32, 0, true);
        central.setUint16(34, 0, true);
        central.setUint16(36, 0, true);
        central.setUint32(38, 0, true);
        central.setUint32(42, offset, true);
        newCentrals.push(concatBytes(new Uint8Array(central.buffer), nameBytes));
        offset += 30 + nameBytes.length + f.data.length;
        newLocalTotal += 30 + nameBytes.length + f.data.length;
    });
    var newCentralTotal = 0;
    newCentrals.forEach(function(c) { newCentralTotal += c.length; });
    var eocdBuf = new DataView(new ArrayBuffer(22));
    eocdBuf.setUint32(0, 0x06054b50, true);
    eocdBuf.setUint16(4, 0, true);
    eocdBuf.setUint16(6, 0, true);
    eocdBuf.setUint16(8, (totalEntries + adds.length) & 0xFFFF, true);
    eocdBuf.setUint16(10, (totalEntries + adds.length) & 0xFFFF, true);
    eocdBuf.setUint32(12, cdSize + newCentralTotal, true);
    // The original central directory moved behind the newly inserted local
    // entries, so its offset must be adjusted accordingly
    eocdBuf.setUint32(16, cdOfs + newLocalTotal, true);
    eocdBuf.setUint16(20, 0, true);
    return concatBytes(
        bytes.slice(0, cdOfs),
        concatBytes.apply(null, newLocals),
        bytes.slice(cdOfs, cdOfs + cdSize),
        concatBytes.apply(null, newCentrals),
        new Uint8Array(eocdBuf.buffer)
    );
}

// Pick the most likely game launcher from a zip listing: prefer the shallowest
// path, then real executables (.exe/.com) over batch files (.bat), then size
function pickDosExecutable(entries) {
    if (!entries || !entries.length) return null;
    var exeRe = /\.(exe|com|bat)$/i;
    var cands = entries.filter(function(e) { return exeRe.test(e.name); });
    if (!cands.length) return null;
    cands.sort(function(a, b) {
        var dA = a.name.split('/').length;
        var dB = b.name.split('/').length;
        if (dA !== dB) return dA - dB;
        var bA = /\.bat$/i.test(a.name) ? 1 : 0;
        var bB = /\.bat$/i.test(b.name) ? 1 : 0;
        if (bA !== bB) return bA - bB;
        return (b.size || 0) - (a.size || 0);
    });
    return cands[0].name;
}

// Build a DOSBox [autoexec] section that mounts the package and launches the
// game. js-dos' default conf for raw zips only prints a readme, so without
// this the player would boot to an empty C:\> prompt.
function buildDosboxConf(exePath) {
    var norm = exePath.replace(/\//g, '\\');
    var dir = '';
    var file = norm;
    var idx = norm.lastIndexOf('\\');
    if (idx !== -1) {
        dir = norm.slice(0, idx);
        file = norm.slice(idx + 1);
    }
    var lines = ['[autoexec]', 'echo off', 'mount c .', 'c:'];
    if (dir) lines.push('cd ' + dir);
    lines.push(file);
    lines.push('echo on');
    return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Minimal stored-mode zip writer (no compression) used to wrap a raw game zip
// into a js-dos bundle: { bundle.zip, .jsdos/dosbox.conf, .jsdos/jsdos.json }.
// js-dos only auto-runs games from bundles; raw zips boot to a C:\> prompt.
// ---------------------------------------------------------------------------

var CRC32_TABLE = (function() {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c;
    }
    return table;
})();

function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
        c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
}

function concatBytes() {
    var total = 0;
    for (var i = 0; i < arguments.length; i++) total += arguments[i].length;
    var out = new Uint8Array(total);
    var pos = 0;
    for (var j = 0; j < arguments.length; j++) {
        out.set(arguments[j], pos);
        pos += arguments[j].length;
    }
    return out;
}

function buildJsDosBundle(gameZipU8, confText, version) {
    var encoder = new TextEncoder();
    var confBytes = encoder.encode(confText);
    var jsonBytes = encoder.encode(JSON.stringify({ version: version }));
    // js-dos re-wraps whatever bytes it receives into { bundle.zip, .jsdos/* }
    // (emulators.bundleUpdateConfig) and the dosbox worker unpacks that inner
    // bundle.zip entry as drive C. So the bytes we hand over must be a plain
    // zip of the game files plus the .jsdos/ metadata - exactly one layer.
    return zipAppendEntries(gameZipU8, [
        { name: '.jsdos/jsdos.json', data: jsonBytes },
        { name: '.jsdos/dosbox.conf', data: confBytes }
    ]);
}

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

// Hand a downloaded package blob to the player
function processDosBlob(blob, filename) {
    clearUrlError();
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    if (urlLoadBtn) urlLoadBtn.disabled = false;

    // .jsdos bundles already carry their own config - pass them straight through.
    if (/\.jsdos$/i.test(filename)) {
        startDos(URL.createObjectURL(blob), filename);
        return;
    }

    // For plain zips, wrap the package into a js-dos bundle client-side with an
    // [autoexec] that runs the detected game (js-dos' default conf for raw zips
    // only prints a readme, leaving the player at an empty C:\> prompt). The
    // bundle is served through a blob URL; js-dos detects the .jsdos/ layout
    // and boots it like any other bundle. Very large packages are skipped to
    // avoid doubling memory usage.
    if (/\.zip$/i.test(filename) && typeof blob.arrayBuffer === 'function' && blob.size <= 100 * 1024 * 1024) {
        blob.arrayBuffer().then(function(buf) {
            var entries = parseZipEntries(buf);
            var exe = pickDosExecutable(entries);
            if (!exe) {
                console.log('No DOS executable found in zip, using default conf');
                startDos(URL.createObjectURL(blob), filename);
                return;
            }
            console.log('DOS autoexec ->', exe);
            var confText = buildDosboxConf(exe);
            var bundleBytes = buildJsDosBundle(new Uint8Array(buf), confText, '8.5.4');
            var bundleBlob = new Blob([bundleBytes], { type: 'application/zip' });
            startDos(URL.createObjectURL(bundleBlob), filename);
        }).catch(function(err) {
            console.log('Bundle build failed, falling back to raw zip URL:', err);
            startDos(URL.createObjectURL(blob), filename);
        });
        return;
    }

    startDos(URL.createObjectURL(blob), filename);
}

// Fetch a package: direct first for CORS-enabled hosts, then through CORS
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
            text: t('game_dos_url_loading'),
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
            console.log('Package downloaded successfully (' + blob.size + ' bytes)');
            cachePutRom(originalUrl, blob);
            processDosBlob(blob, filename);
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
                    GameDownloadProgress.fail(t('game_dos_url_fetch_failed'));
                }
                console.error('All fetch methods failed for: ' + originalUrl);
                if (typeof onFinalError === 'function') {
                    onFinalError(originalUrl, filename);
                } else {
                    showToast(t('game_dos_url_fetch_error'));
                }
            }
        });
}

// Handle a package from a user-provided URL
function handleDosFromUrl(url) {
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
        showToast(t('game_shared_url_invalid'));
        return;
    }

    // Extract filename from URL before starting the visible progress UI
    var filename = url.split('/').pop().split('?')[0] || 'game.zip';
    var urlLoadBtn = document.getElementById('urlLoadBtn');
    urlLoadBtn.disabled = true;
    clearUrlError();
    showToast(t('game_dos_url_loading'));
    if (typeof GameDownloadProgress !== 'undefined') {
        GameDownloadProgress.start({ text: t('game_dos_url_loading'), file: filename });
    }

    // Serve previously downloaded packages from Cache Storage (no network needed)
    cacheGetRom(url).then(function(cachedBlob) {
        if (cachedBlob && cachedBlob.size > 0) {
            console.log('Package served from cache (' + cachedBlob.size + ' bytes)');
            processDosBlob(cachedBlob, filename);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.done();
            }
            return;
        }
        tryFetchWithProxy(url, 0, filename, function(finalUrl, finalFilename) {
            showUrlManualDownload(finalUrl, finalFilename);
            showToast(t('game_dos_url_fetch_error'));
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
    el.innerHTML = "<div class='search-error'>" + t('game_dos_url_fetch_failed') + "</div>" +
        "<div class='search-manual'>" +
        "<a href='" + escapeHtml(url) + "' download target='_blank' rel='noopener' class='search-manual-link'>" +
        "<i class='fas fa-download'></i> " + t('game_shared_search_manual_download') + ": " + escapeHtml(filename) + "</a>" +
        "<p class='search-manual-tip'>" + t('game_dos_search_manual_tip') + "</p>" +
        "</div>";
    el.classList.remove('hidden');
}

function clearUrlError() {
    var el = document.getElementById('urlLoadError');
    if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
}

// Search archive.org for MS-DOS games (collection-scoped)
function searchDos(query) {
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

// Search on archive.org, limited to the official softwarelibrary_msdos_games
// collection so results are directly playable zip packages
function searchArchiveOrg(query) {
    var q = encodeURIComponent(query + ' collection:softwarelibrary_msdos_games');
    var url = 'https://archive.org/advancedsearch.php?q=' + q + '&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&fl%5B%5D=year&fl%5B%5D=downloads&fl%5B%5D=is_dark&rows=20&output=json';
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
    // Darkened items are withheld on archive.org (downloads return 403)
    docs = docs.filter(function(doc) { return !doc.is_dark; });

    if (docs.length === 0) {
        resultsDiv.innerHTML = '<div class="search-empty">' + t('game_shared_search_no_results') + '</div>';
        return;
    }

    docs.forEach(function(doc) {
        var item = document.createElement('div');
        item.className = 'search-result-item';

        var title = doc.title || doc.identifier || 'Unknown';
        var creator = Array.isArray(doc.creator) ? doc.creator[0] : (doc.creator || '');
        var year = doc.year || '';
        var downloads = doc.downloads || 0;

        var metaHtml = '';
        if (creator) metaHtml += '<span>' + escapeHtml(String(creator)) + '</span>';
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

// Select a search result and get its .zip files
function selectSearchResult(identifier, title) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="search-loading">' + t('game_dos_search_downloading') + ' ' + escapeHtml(title) + '</div>';

    var metaUrl = 'https://archive.org/metadata/' + encodeURIComponent(identifier);

    tryFetchJson(metaUrl, 0)
        .then(function(meta) {
            var zipFile = findDosFile(meta);
            if (!zipFile) {
                resultsDiv.innerHTML = '<div class="search-error">' + t('game_shared_search_no_results') + '</div>';
                return;
            }
            var downloadUrl = 'https://archive.org/download/' + encodeURIComponent(identifier) + '/' + encodeURIComponent(zipFile.name);
            downloadAndLoadDos(downloadUrl, zipFile.name);
        })
        .catch(function(err) {
            console.error('Metadata fetch failed:', err);
            resultsDiv.innerHTML = '<div class="search-error">' + t('game_dos_search_download_failed') + '</div>';
        });
}

// Find the best .zip file from archive.org metadata
function findDosFile(meta) {
    if (!meta.files || meta.files.length === 0) return null;

    var candidates = meta.files.filter(function(f) {
        var name = f.name || '';
        return name.toLowerCase().endsWith('.zip');
    });

    if (candidates.length === 0) return null;

    // Prefer largest file (most likely to be the complete game)
    candidates.sort(function(a, b) {
        return (b.size || 0) - (a.size || 0);
    });

    return candidates[0];
}

// Download package and load it
function downloadAndLoadDos(url, filename) {
    var resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="search-loading">' + t('game_dos_search_downloading') + ' ' + escapeHtml(filename) + '</div>';

    cacheGetRom(url).then(function(cachedBlob) {
        if (cachedBlob && cachedBlob.size > 0) {
            console.log('Package served from cache (' + cachedBlob.size + ' bytes)');
            processDosBlob(cachedBlob, filename);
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
            "<p class='search-manual-tip'>" + t("game_dos_search_manual_tip") + "</p>" +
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

    // Reset button - back to the game selection screen with a fresh player
    // (full reload, same behavior as the emulator/flash pages)
    document.getElementById('resetBtn').addEventListener('click', function() {
        window.location.reload();
    });

    // File selection
    var zipInput = document.getElementById('swfInput');
    var uploadBtn = document.getElementById('uploadBtn');
    uploadBtn.addEventListener('click', function() {
        zipInput.click();
    });
    zipInput.addEventListener('change', function() {
        var f = this.files && this.files[0];
        if (f) playDos(f);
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
        if (f) playDos(f);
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
        handleDosFromUrl(url);
    });

    // Preset package select
    document.getElementById('romPresetSelect').addEventListener('change', function() {
        var url = this.value.trim();
        if (url) {
            document.getElementById('romUrlInput').value = url;
            handleDosFromUrl(url);
        }
    });

    // URL input Enter key
    document.getElementById('romUrlInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            var url = this.value.trim();
            handleDosFromUrl(url);
        }
    });

    // Search button + Enter key
    document.getElementById('romSearchBtn').addEventListener('click', function() {
        var query = document.getElementById('romSearchInput').value.trim();
        searchDos(query);
    });
    document.getElementById('romSearchInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            var query = document.getElementById('romSearchInput').value.trim();
            searchDos(query);
        }
    });

    // Preset DOS games from data/roms/dos.json (group hidden when empty/missing)
    (function loadPresetOptions() {
        var select = document.getElementById('romPresetSelect');
        if (!select) return;
        var presetGroup = select.closest ? select.closest('.url-preset-group') : null;
        fetch('../data/roms/dos.json')
            .then(function(response) {
                if (!response.ok) {
                    throw new Error('HTTP ' + response.status);
                }
                return response.json();
            })
            .then(function(data) {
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
