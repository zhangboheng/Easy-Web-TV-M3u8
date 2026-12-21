// Retro PC (x86) Page JavaScript - based on v86 (vendored at vendor/v86, BSD-2-Clause).
// v86 emulates a complete x86 PC: floppy / hard disk / CD-ROM images and Linux
// kernels (bzImage) boot directly in the browser.

// Internationalization (same language set as todos.js)

// Get current language (same mechanism as todos.js)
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
// ---------------------------------------------------------------------------
// Presets in two flavours:
//  - "instant": open-source bootsector images fetched live from GitHub
//    (raw.githubusercontent.com sends CORS headers, so they boot directly
//    with one click - files verified present in each repository).
//  - "download": larger OS images hosted on the official v86 demo CDN
//    (https://c.copy.sh/, verified against copy.sh's starter config). The CDN
//    sends no CORS headers and its Cloudflare blocks public proxies
//    (codetabs 522 / luckydesigner 429), so these trigger a native browser
//    download; the user then boots the file via the Disk Image tab.
// ---------------------------------------------------------------------------
var IMAGE_BASE = 'https://c.copy.sh/';
var PRESETS = [
    {
        name: 'BootRogue', mode: 'instant', mount: 'fda', mem: 32,
        url: 'https://raw.githubusercontent.com/nanochess/bootRogue/master/rogue.img',
        desc: 'Roguelike game in a 512-byte bootsector (BSD-2, nanochess/bootRogue)'
    },
    {
        name: 'BootBASIC', mode: 'instant', mount: 'fda', mem: 32,
        url: 'https://raw.githubusercontent.com/nanochess/bootBASIC/master/basic.img',
        desc: 'BASIC interpreter in a 512-byte bootsector (BSD-2, nanochess/bootBASIC)'
    },
    {
        name: 'bootOS', mode: 'instant', mount: 'fda', mem: 32,
        url: 'https://raw.githubusercontent.com/nanochess/bootOS/master/osall.img',
        desc: 'Monolithic 512-byte OS with chess, minesweeper and more (BSD-2, nanochess/bootOS)'
    },
    {
        name: 'Buildroot Linux', mode: 'download', mount: 'bzimage', mem: 64,
        url: IMAGE_BASE + 'buildroot-bzimage.bin',
        desc: 'Minimal Linux with Lua, ping, curl, telnet'
    },
    {
        name: 'Tiny Core Linux', mode: 'download', mount: 'cdrom', mem: 256,
        url: IMAGE_BASE + 'TinyCore-11.0.iso',
        desc: 'Tiny Linux desktop'
    },
    {
        name: 'Windows 3.0', mode: 'download', mount: 'cdrom', mem: 64,
        url: IMAGE_BASE + 'Win30.iso',
        desc: 'Windows 3.0 setup CD - after boot, type WIN/3 at the C:> prompt to start Windows'
    }
];

// CORS proxy chain from the unified ProxyConfig (same set as todos.js).
// Read per request so the health cache and Settings changes apply live.
function getProxyPool() {
    return (typeof ProxyConfig !== 'undefined') ? ProxyConfig.getProxies() : [];
}

// Per-attempt timeouts: a hung proxy must not stall the boot forever. Proxied
// attempts get longer because free-tier proxies can cold-start slowly.
var DIRECT_TIMEOUT_MS = 20000;
var PROXY_TIMEOUT_MS = 30000;

// Hosts that serve CORS headers - images from these hosts fetch directly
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

// Detect proxy/CDN error pages returned with HTTP 200 (same heuristic as todos.js)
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
// UTF-8 replacement character (EF BF BD). A v86 disk image or ISO is binary,
// so this is the only reliable signal that a body must be discarded — the
// unified pool leads with such a proxy (see proxy-config.js).
// `target` is the URL that was actually fetched (proxy-prefixed when a proxy
// was used), so the corruption is attributed to that exact proxy - never to one
// used by a concurrent download - and a direct URL blames nobody.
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
        reader.readAsArrayBuffer(blob.slice(0, 1024));
    });
}

// Download an image through the proxy chain; returns an ArrayBuffer
function downloadImage(url, progress) {
    // Snapshot the pool for this request so the retry order cannot shift
    // underneath us while the chain is running.
    var attempts = [];
    if (isDirectFetchable(url)) {
        attempts.push({ target: url, viaProxy: false });
    }
    getProxyPool().forEach(function(p) {
        attempts.push({ target: p + encodeURIComponent(url), viaProxy: true });
    });

    var idx = 0;
    function tryNext() {
        if (idx >= attempts.length) {
            return Promise.reject(new Error('all proxies failed'));
        }
        var current = attempts[idx++];
        var target = current.target;
        if (progress && typeof GameDownloadProgress !== 'undefined' && attempts.length) {
            GameDownloadProgress.attempt({
                text: progress.text || '',
                badge: current.viaProxy ? '⇄ ' + idx + '/' + attempts.length : '→',
                timeoutMs: current.viaProxy ? PROXY_TIMEOUT_MS : DIRECT_TIMEOUT_MS
            });
        }
        var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = controller ? setTimeout(function() {
            controller.abort();
        }, current.viaProxy ? PROXY_TIMEOUT_MS : DIRECT_TIMEOUT_MS) : null;
        return fetch(target, controller ? { signal: controller.signal } : {})
            .then(function(res) {
                if (timer) clearTimeout(timer);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                if (progress && typeof GameDownloadProgress !== 'undefined') {
                    return GameDownloadProgress.readResponseBlob(res, function (loaded, total) {
                        GameDownloadProgress.progress(loaded, total);
                    });
                }
                return res.blob();
            })
            .then(function(blob) {
                if (blob.size === 0) throw new Error('empty body');
                return isLikelyErrorBody(blob).then(function(bad) {
                    if (bad) throw new Error('error page body');
                    return hasBinaryCorruption(blob, current.target).then(function(corrupt) {
                        if (corrupt) throw new Error('corrupted binary body');
                        return blob.arrayBuffer();
                    });
                });
            })
            .catch(function(err) {
                if (timer) clearTimeout(timer);
                console.warn('v86 image download failed via', target, err);
                return tryNext();
            });
    }
    return tryNext();
}

// Auto-detect the mount type from filename + size
function detectMount(filename, size) {
    var lower = filename.toLowerCase();
    if (/\.iso$/.test(lower)) return 'cdrom';
    if (/\.bzimage$/.test(lower) || /bzimage/i.test(filename)) return 'bzimage';
    // Floppy-capable extensions at classic floppy sizes (360K/720K/1.2M/1.44M/2.88M)
    if (/\.(img|ima|dsk|vfd)$/.test(lower) && size <= 3 * 1024 * 1024) return 'fda';
    return 'hda';
}
// ---------------------------------------------------------------------------
// Player control
// ---------------------------------------------------------------------------
var emulator = null;          // V86 instance
var bootConfig = null;        // { buffer, mount, mem, name } for restart
var isPaused = false;
var bootSeq = 0;              // increments per boot; invalidates stale auto-Enter timers

function setOverlay(visible) {
    var overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.toggle('hidden', !visible);
}

function showPlayer(name) {
    var uploadSection = document.getElementById('uploadSection');
    if (uploadSection) uploadSection.classList.add('hidden');
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.style.display = 'flex';
    var playerSection = document.getElementById('playerSection');
    if (playerSection) playerSection.classList.add('active');
    window.scrollTo(0, 0);
    showToast(t('game_android_playing') + name);
}

function destroyEmulator() {
    if (emulator) {
        try { emulator.destroy(); } catch (e) { /* already gone */ }
        emulator = null;
    }
    isPaused = false;
    updatePauseLabel();
    // Clear the previous guest screen so switching presets doesn't show stale output
    var sc = document.getElementById('screen_container');
    if (sc) {
        var textDiv = sc.querySelector('div');
        if (textDiv) textDiv.textContent = '';
        var canvas = sc.querySelector('canvas');
        if (canvas && canvas.getContext) {
            var ctx = canvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }
}

function bootImage(buffer, mount, memMB, name) {
    if (buffer.byteLength < 512) {
        showToast(t('game_v86_invalid_file'));
        setOverlay(false);
        return false;
    }
    if (typeof V86 !== 'function') {
        showToast(t('game_v86_no_emulator'));
        setOverlay(false);
        return false;
    }
    destroyEmulator();
    bootConfig = { buffer: buffer, mount: mount, mem: memMB, name: name };

    var opts = {
        wasm_path: '../vendor/v86/v86.wasm',
        memory_size: memMB * 1024 * 1024,
        vga_memory_size: 8 * 1024 * 1024,
        screen_container: document.getElementById('screen_container'),
        bios: { url: '../vendor/v86/seabios.bin' },
        vga_bios: { url: '../vendor/v86/vgabios.bin' },
        autostart: true
    };
    var img = { buffer: buffer };
    if (mount === 'fda') opts.fda = img;
    else if (mount === 'hda') opts.hda = img;
    else if (mount === 'cdrom') opts.cdrom = img;
    else if (mount === 'bzimage') opts.bzimage = img;
    else opts.hda = img;

    setOverlay(true);
    try {
        emulator = new V86(opts);
        // Hide the loader once the machine is actually ready to run, with a
        // fallback so a failed wasm/BIOS fetch can never leave it stuck.
        emulator.add_listener('emulator-ready', function() { setOverlay(false); });
        setTimeout(function() { setOverlay(false); }, 15000);
        showPlayer(name);
        // OS images (CD/bzImage) usually pause at a "Press any key" prompt or
        // a DOS/AUTOEXEC banner. Nudge them along with a few automatic Enter
        // keystrokes (floppy games are left untouched). bootSeq guards against
        // timers from a previous boot after a restart.
        if (mount === 'cdrom' || mount === 'bzimage') {
            var seq = ++bootSeq;
            [8000, 16000, 24000].forEach(function(delay) {
                setTimeout(function() {
                    if (emulator && bootSeq === seq && !isPaused) {
                        try { emulator.keyboard_adapter.simulate_press(13); } catch (e) { /* gone */ }
                    }
                }, delay);
            });
        }
    } catch (err) {
        console.error('v86 boot failed:', err);
        setOverlay(false);
        showToast(t('game_v86_load_failed'));
        backToUpload();
        return false;
    }
    return true;
}

function backToUpload() {
    destroyEmulator();
    bootConfig = null;
    var uploadSection = document.getElementById('uploadSection');
    if (uploadSection) uploadSection.classList.remove('hidden');
    var resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.style.display = 'none';
    var playerSection = document.getElementById('playerSection');
    if (playerSection) playerSection.classList.remove('active');
    setOverlay(false);
}

function updatePauseLabel() {
    var btn = document.getElementById('pauseBtn');
    if (!btn) return;
    var label = btn.querySelector('span[data-i18n]');
    if (label) label.textContent = isPaused ? t('game_v86_resume') : t('game_v86_pause');
    var icon = btn.querySelector('i');
    if (icon) icon.className = isPaused ? 'fas fa-play' : 'fas fa-pause';
}
// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------
function bindEvents() {
    // Back / reset
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../routes/game.html?category=retropc';
    });
    document.getElementById('resetBtn').addEventListener('click', function() {
        backToUpload();
    });

    // Tabs (same behavior as dos.html)
    document.querySelectorAll('.upload-tab').forEach(function(tab) {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.upload-tab').forEach(function(el) {
                el.classList.remove('active');
            });
            this.classList.add('active');
            var which = this.dataset.tab;
            document.getElementById('uploadBox').classList.toggle('hidden', which !== 'file');
            document.getElementById('urlBox').classList.toggle('hidden', which !== 'url');
            document.getElementById('presetBox').classList.toggle('hidden', which !== 'preset');
        });
    });

    // Instructions toggle
    var instrHeader = document.getElementById('instructionsHeader');
    var instrToggle = document.getElementById('instructionsToggle');
    var instrContent = document.getElementById('instructionsContent');
    if (instrHeader && instrToggle && instrContent) {
        instrHeader.addEventListener('click', function() {
            var collapsed = instrContent.style.display === 'none';
            instrContent.style.display = collapsed ? '' : 'none';
            instrToggle.classList.toggle('collapsed', !collapsed);
        });
    }

    // File upload
    var diskInput = document.getElementById('diskInput');
    document.getElementById('uploadBtn').addEventListener('click', function() {
        diskInput.click();
    });
    diskInput.addEventListener('change', function() {
        var file = diskInput.files && diskInput.files[0];
        if (!file) return;
        var mount = document.getElementById('mountSelect').value;
        if (mount === 'auto') mount = detectMount(file.name, file.size);
        file.arrayBuffer().then(function(buf) {
            bootImage(buf, mount, mount === 'bzimage' ? 64 : 128, file.name);
        }).catch(function(err) {
            console.error('read failed:', err);
            showToast(t('game_v86_load_failed'));
        });
        diskInput.value = '';
    });

    // URL input
    document.getElementById('urlLoadBtn').addEventListener('click', function() {
        var btn = this;
        var input = document.getElementById('diskUrlInput');
        var url = (input.value || '').trim();
        if (!/^https?:\/\//i.test(url)) {
            showToast(t('game_v86_url_fetch_failed'));
            return;
        }
        var name = url.split('/').pop().split('?')[0] || 'image.img';
        setOverlay(true);
        btn.disabled = true;
        if (typeof GameDownloadProgress !== 'undefined') {
            GameDownloadProgress.start({ text: t('game_v86_loading'), file: name });
        }
        downloadImage(url, { text: t('game_v86_loading') }).then(function(buf) {
            var mount = detectMount(name, buf.byteLength);
            var booted = bootImage(buf, mount, mount === 'bzimage' ? 64 : 128, name);
            if (typeof GameDownloadProgress !== 'undefined') {
                if (booted === false) {
                    GameDownloadProgress.fail(t('game_v86_load_failed'));
                    return;
                }
                GameDownloadProgress.done();
            }
        }).catch(function(err) {
            console.error('v86 URL image failed:', err);
            setOverlay(false);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.fail(t('game_v86_url_fetch_error'));
            }
            showToast(t('game_v86_url_fetch_error'));
        }).then(function() {
            btn.disabled = false;
        });
    });

    // v86 needs fetch() for libv86.js/v86.wasm, which is impossible on file://
    if (location.protocol === 'file:') {
        console.warn('[v86] page opened via file:// - wasm fetch will fail; serve over HTTP');
        showToast(t('game_v86_file_protocol_hint'));
    }

    // Preset list. "instant" presets fetch an open-source image from GitHub
    // (CORS-enabled) and boot it right away; "download" presets trigger a
    // native browser download (navigation downloads are not subject to CORS,
    // so this always works even though the CDN sends no CORS headers) and the
    // user boots the file via the Disk Image tab.
    var presetList = document.getElementById('presetList');
    PRESETS.forEach(function(p) {
        var item = document.createElement('div');
        item.className = 'preset-item';
        var icon = p.mode === 'instant' ? 'fas fa-play' : 'fas fa-download';
        var badge = p.mode === 'instant' ? p.mount.toUpperCase() : 'DL';
        item.innerHTML =
            '<i class="' + icon + ' pi-icon"></i>' +
            '<div><div class="pi-name">' + p.name + '</div>' +
            '<div class="pi-desc">' + p.desc + '</div></div>' +
            '<span class="pi-size">' + badge + '</span>';
        item.addEventListener('click', function() {
            if (p.mode === 'instant') {
                setOverlay(true);
                downloadImage(p.url).then(function(buf) {
                    if (buf.byteLength < 512) {
                        setOverlay(false);
                        showToast(t('game_v86_invalid_file'));
                        return;
                    }
                    bootImage(buf, p.mount, p.mem, p.name);
                }).catch(function(err) {
                    console.error('v86 preset fetch failed:', err);
                    setOverlay(false);
                    showToast(t('game_v86_url_fetch_error'));
                });
            } else {
                var a = document.createElement('a');
                a.href = p.url;
                a.download = p.url.split('/').pop();
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                showToast(t('game_shared_preset_downloaded'));
            }
        });
        presetList.appendChild(item);
    });

    // Toolbar: pause / restart / fullscreen
    document.getElementById('pauseBtn').addEventListener('click', function() {
        if (!emulator) return;
        isPaused = !isPaused;
        try {
            if (isPaused) emulator.stop(); else emulator.run();
        } catch (e) { /* ignore */ }
        updatePauseLabel();
    });
    document.getElementById('restartBtn').addEventListener('click', function() {
        if (!bootConfig) return;
        bootImage(bootConfig.buffer, bootConfig.mount, bootConfig.mem, bootConfig.name);
    });
    document.getElementById('fullscreenBtn').addEventListener('click', function() {
        var wrapper = document.getElementById('screenWrapper');
        if (!wrapper) return;
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else if (wrapper.requestFullscreen) {
            wrapper.requestFullscreen();
        }
    });
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Retro PC (v86) Page Loaded ===');
    applyTranslations();
    bindEvents();
});
