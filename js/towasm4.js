// WASM-4 Fantasy Console Page JavaScript
// Runtime: vendored web runtime at vendor/wasm4 (npm wasm4@2.7.1, ISC license,
// (c) Bruno Garcia - see vendor/wasm4/README.md). The runtime boots into the
// <wasm4-app> player element; carts (.wasm files) are handed over via setCart.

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
// Cart loading & player control
//
// The slim runtime has no setCart API. Its official integration point is a
// JSON script tag read during <wasm4-app> init:
//   <script type="application/json" id="wasm4-cart-json">
//     {"WASM4_CART": "<z85-encoded cart>", "WASM4_CART_SIZE": <byte length>}
//   </script>
// (matches lib/bundle.js in the wasm4 npm package: WASM4_CART = z85.encode(cart),
// WASM4_CART_SIZE = cart.length; the decoder stops at SIZE so zero padding
// added for the 4-byte z85 block alignment is dropped again.)
// We inject that tag and mount a fresh wasm4-app element per cart.
// ---------------------------------------------------------------------------

// Port of the official wasm4 CLI z85 encoder (lib/utils/z85.js, ISC).
function z85Encode(bytes) {
    var ENCODER = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#';
    var size = bytes.length;
    var extra = size % 4;
    var paddedSize = extra ? size + 4 - extra : size;
    var str = '';
    var byteNbr = 0;
    var value = 0;
    while (byteNbr < paddedSize) {
        var b = byteNbr < size ? bytes[byteNbr] : 0;
        ++byteNbr;
        value = value * 256 + b;
        if (byteNbr % 4 === 0) {
            var divisor = 85 * 85 * 85 * 85;
            while (divisor >= 1) {
                str += ENCODER.charAt(Math.floor(value / divisor) % 85);
                divisor /= 85;
            }
            value = 0;
        }
    }
    return str;
}

var currentCartName = null;
// Monotonic load id: a newer loadCart() supersedes a pending one, so the older
// chain must not touch the overlay or toast when it finally settles.
var cartLoadSeq = 0;

function setOverlay(visible) {
    var overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.toggle('hidden', !visible);
}

// A cart must be a WebAssembly module. Checking the magic number up front stops
// the runtime from throwing inside its own async init(), which would otherwise
// leave a blank player and no feedback at all.
function isWasmModule(bytes) {
    return !!bytes && bytes.length >= 8 &&
        bytes[0] === 0x00 && bytes[1] === 0x61 && bytes[2] === 0x73 && bytes[3] === 0x6d &&
        bytes[4] === 0x01;
}

// <wasm4-app> boots asynchronously: its init() awaits runtime.init() and
// runtime.load(cart) before the console starts drawing, so hiding the overlay
// right after appendChild() would hide it before anything is ready. Wait until
// the canvas is mounted AND the cart is instantiated, with a hard cap so a
// broken cart can never leave the overlay stuck on screen.
var BOOT_READY_TIMEOUT_MS = 10000;
var BOOT_POLL_INTERVAL_MS = 50;

function isPlayerReady(app) {
    var root = app.shadowRoot;
    var canvas = root && root.querySelector('canvas');
    if (!canvas || !canvas.width) return false;
    var runtime = app.runtime;
    // runtime.wasm is assigned once the cart has been instantiated. Fall back to
    // the canvas check alone if a future runtime drops that field.
    if (runtime && 'wasm' in runtime) return !!runtime.wasm;
    return true;
}

function waitForPlayerReady(app) {
    return new Promise(function(resolve) {
        var startedAt = Date.now();
        var settled = false;
        function finish(ready) {
            if (settled) return;
            settled = true;
            window.removeEventListener('unhandledrejection', onRejection);
            resolve(ready);
        }

        // The vendored runtime boots inside its own async init() and does not
        // catch its errors, so an invalid cart surfaces as an unhandled
        // rejection. Use it to fail fast instead of waiting out the timeout.
        // The console error is intentionally left visible: it is the only
        // diagnostic for why the cart did not run.
        function onRejection(event) {
            var reason = event && event.reason;
            var name = (reason && reason.name) || '';
            var message = String((reason && reason.message) || reason || '');
            if (name === 'CompileError' || name === 'LinkError' || name === 'RuntimeError' ||
                /WebAssembly|Wasm4Error/i.test(message)) {
                finish(false);
            }
        }
        window.addEventListener('unhandledrejection', onRejection);

        (function poll() {
            if (settled) return;
            if (isPlayerReady(app)) { finish(true); return; }
            if (!app.isConnected || (Date.now() - startedAt) >= BOOT_READY_TIMEOUT_MS) {
                finish(false);
                return;
            }
            setTimeout(poll, BOOT_POLL_INTERVAL_MS);
        })();
    });
}

async function loadCart(bytes, name) {
    // Callers hand over different shapes: playFile() passes an ArrayBuffer from
    // file.arrayBuffer(), downloadCart() returns an ArrayBuffer, while callers
    // that already decode may pass a Uint8Array. Normalise once so the checks
    // below (and z85Encode) always see real bytes.
    var cart = (bytes instanceof Uint8Array) ? bytes : new Uint8Array(bytes || 0);
    // Validate before touching the player so a bad file cannot flash a blank
    // screen or leave the overlay stuck.
    if (!isWasmModule(cart)) {
        setOverlay(false);
        showToast(t('game_shared_cart_failed'));
        return false;
    }
    if (cart.byteLength > 65536) {
        // WASM-4 carts are limited to 64 KiB by the runtime (see runtime.load)
        setOverlay(false);
        showToast(t('game_shared_cart_failed'));
        return false;
    }
    setOverlay(true);
    var seq = ++cartLoadSeq;
    try {
        var wrapper = document.getElementById('wasm4Wrapper');

        // Reveal the player first: <wasm4-app> must not initialise inside a
        // display:none section.
        var uploadSection = document.getElementById('uploadSection');
        if (uploadSection) uploadSection.classList.add('hidden');
        var playerSection = document.getElementById('playerSection');
        if (playerSection) playerSection.classList.add('active');

        // Tear down any previous player instance
        var oldApp = wrapper.querySelector('wasm4-app');
        if (oldApp) oldApp.remove();
        var oldJson = document.getElementById('wasm4-cart-json');
        if (oldJson) oldJson.remove();

        // Inject the cart payload in the runtime's official format
        var script = document.createElement('script');
        script.type = 'application/json';
        script.id = 'wasm4-cart-json';
        script.textContent = JSON.stringify({
            WASM4_CART: z85Encode(cart),
            WASM4_CART_SIZE: cart.byteLength
        });
        wrapper.appendChild(script);

        // A fresh element runs its init() which picks up the cart-json tag
        var app = document.createElement('wasm4-app');
        wrapper.appendChild(app);

        currentCartName = name;
        var resetBtn = document.getElementById('resetBtn');
        if (resetBtn) resetBtn.style.display = 'flex';
        window.scrollTo(0, 0);

        // Hold the overlay until the console has actually booted (see
        // waitForPlayerReady - the runtime's init() is asynchronous).
        var booted = await waitForPlayerReady(app);
        // A newer loadCart() took over meanwhile: it owns the overlay and toast.
        if (seq !== cartLoadSeq) return null;
        setOverlay(false);
        if (!booted) {
            // The runtime never finished booting (corrupt or unsupported cart),
            // so do not claim the game is running.
            showToast(t('game_shared_cart_failed'));
            return false;
        }
        showToast(t('game_wasm4_playing') + name);
        return true;
    } catch (err) {
        console.error('WASM-4 cart load failed:', err);
        if (seq !== cartLoadSeq) return null;
        setOverlay(false);
        showToast(t('game_shared_cart_failed'));
        return false;
    }
}

function playFile(file) {
    if (!/\.wasm$/i.test(file.name)) {
        showToast(t('game_shared_invalid_cart'));
        return;
    }
    file.arrayBuffer().then(function(buf) {
        loadCart(buf, file.name);
    }).catch(function(err) {
        console.error('read failed:', err);
        showToast(t('game_shared_cart_failed'));
    });
}

// CORS proxy chain from the unified ProxyConfig (same set as todos.js).
// Read per request so the health cache and Settings changes apply live.
function getProxyPool() {
    return (typeof ProxyConfig !== 'undefined') ? ProxyConfig.getProxies() : [];
}

// Per-attempt timeouts: a hung proxy must not stall the download forever.
// Proxied attempts get longer because free-tier proxies can cold-start slowly.
var DIRECT_TIMEOUT_MS = 20000;
var PROXY_TIMEOUT_MS = 30000;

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
// UTF-8 replacement character (EF BF BD). A .wasm cart is binary, so this is
// the only reliable signal that a body must be discarded — the unified pool
// leads with such a proxy (see proxy-config.js). Without this check the cart
// arrives silently corrupted and the runtime fails to instantiate it.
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

function downloadCart(url, progress) {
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
                console.warn('wasm4 cart download failed via', target, err);
                return tryNext();
            });
    }
    return tryNext();
}
// ---------------------------------------------------------------------------
// Event wiring
// ---------------------------------------------------------------------------
function bindEvents() {
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../routes/game.html?category=fantasy';
    });

    // Reset: reboot the current cart from the beginning (WASM-4 has no reset
    // method in the slim runtime; reload the page for a clean console state)
    document.getElementById('resetBtn').addEventListener('click', function() {
        if (!currentCartName) return;
        window.location.reload();
    });

    // Tabs
    document.querySelectorAll('.upload-tab').forEach(function(tab) {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.upload-tab').forEach(function(el) {
                el.classList.remove('active');
            });
            this.classList.add('active');
            var which = this.dataset.tab;
            document.getElementById('uploadBox').classList.toggle('hidden', which !== 'file');
            document.getElementById('urlBox').classList.toggle('hidden', which !== 'url');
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

    // File upload (click + drag & drop)
    var cartInput = document.getElementById('cartInput');
    document.getElementById('uploadBtn').addEventListener('click', function() {
        cartInput.click();
    });
    cartInput.addEventListener('change', function() {
        var file = cartInput.files && cartInput.files[0];
        if (file) playFile(file);
        cartInput.value = '';
    });
    var uploadBox = document.getElementById('uploadBox');
    ['dragover', 'dragenter'].forEach(function(evt) {
        uploadBox.addEventListener(evt, function(e) {
            e.preventDefault();
            e.stopPropagation();
        });
    });
    uploadBox.addEventListener('drop', function(e) {
        e.preventDefault();
        e.stopPropagation();
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) playFile(file);
    });

    // URL input
    document.getElementById('urlLoadBtn').addEventListener('click', function() {
        var btn = this;
        var input = document.getElementById('cartUrlInput');
        var url = (input.value || '').trim();
        if (!/^https?:\/\//i.test(url)) {
            showToast(t('game_wasm4_url_fetch_failed'));
            return;
        }
        // Blocking overlay + inline progress: the download can take a while on
        // slow free-tier proxies, and loadCart keeps the overlay up until the
        // runtime has booted.
        btn.disabled = true;
        var name = url.split('/').pop().split('?')[0] || 'cart.wasm';
        if (typeof GameDownloadProgress !== 'undefined') {
            GameDownloadProgress.start({ text: t('game_wasm4_loading'), file: name });
        }
        setOverlay(true);
        downloadCart(url, { text: t('game_wasm4_loading') }).then(function(buf) {
            return loadCart(buf, name).then(function(loaded) {
                if (typeof GameDownloadProgress === 'undefined') return;
                if (loaded === false) {
                    GameDownloadProgress.fail(t('game_shared_cart_failed'));
                    return;
                }
                if (loaded === null || loaded === undefined) return;
                GameDownloadProgress.done();
            });
        }).catch(function(err) {
            console.error('wasm4 URL cart failed:', err);
            setOverlay(false);
            if (typeof GameDownloadProgress !== 'undefined') {
                GameDownloadProgress.fail(t('game_wasm4_url_fetch_error'));
            }
            showToast(t('game_wasm4_url_fetch_error'));
        }).then(function() {
            btn.disabled = false;
        });
    });
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== WASM-4 Page Loaded ===');
    applyTranslations();
    bindEvents();
});
