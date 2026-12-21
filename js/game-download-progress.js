// Shared URL-download feedback for game player routes.
// Shows a status row, a per-attempt countdown and a byte/percentage bar while
// ROMs, packages, SWFs, disk images or carts are fetched through proxy chains.
// Status copy is supplied by the caller (reusing the page's existing i18n key),
// and attempt badges use language-neutral arrows/counts, so this helper adds no
// new translation strings. Byte units (B/KB/MB) are universal symbols.
(function () {
    'use strict';

    var rootScope = typeof window !== 'undefined' ? window :
        (typeof globalThis !== 'undefined' ? globalThis : this);
    var state = null;

    function node(tag, className, text) {
        var el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined && text !== null) el.textContent = text;
        return el;
    }

    function formatBytes(bytes) {
        var n = Number(bytes) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
        return (n / 1024 / 1024).toFixed(1) + ' MB';
    }

    function ensure() {
        if (state && state.root) return state;
        var root = document.getElementById('urlLoadProgress');
        if (!root) {
            root = node('div', 'url-load-progress hidden');
            root.id = 'urlLoadProgress';
            root.innerHTML =
                '<div class="udp-head">' +
                    '<i class="fas fa-download udp-icon"></i>' +
                    '<span class="udp-text"></span>' +
                    '<span class="udp-badge"></span>' +
                    '<span class="udp-time"></span>' +
                '</div>' +
                '<div class="udp-track"><div class="udp-bar"></div></div>' +
                '<div class="udp-detail"></div>';
            var anchor = document.getElementById('urlLoadError');
            if (anchor && anchor.parentNode) {
                anchor.parentNode.insertBefore(root, anchor.nextSibling);
            } else {
                document.body.appendChild(root);
            }
        }
        state = {
            root: root,
            textEl: root.querySelector('.udp-text'),
            badgeEl: root.querySelector('.udp-badge'),
            timeEl: root.querySelector('.udp-time'),
            detailEl: root.querySelector('.udp-detail'),
            trackEl: root.querySelector('.udp-track'),
            barEl: root.querySelector('.udp-bar'),
            timer: null,
            hideTimer: null,
            deadline: 0,
            baseText: '',
            file: ''
        };
        return state;
    }

    function clearTimer(s) {
        if (s.timer) { clearInterval(s.timer); s.timer = null; }
    }

    function clearHideTimer(s) {
        if (s.hideTimer) { clearTimeout(s.hideTimer); s.hideTimer = null; }
    }

    function tick() {
        var s = state;
        if (!s || !s.timeEl) return;
        var left = Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000));
        s.timeEl.textContent = left + 's';
        if (left <= 0) clearTimer(s);
    }

    function start(options) {
        var s = ensure();
        var opts = options || {};
        clearTimer(s);
        clearHideTimer(s);
        s.deadline = 0;
        s.baseText = opts.text || '';
        s.file = opts.file || '';
        s.root.classList.remove('hidden', 'udp-done', 'udp-failed');
        s.textEl.textContent = s.baseText;
        s.badgeEl.textContent = opts.badge || '';
        s.timeEl.textContent = '';
        s.detailEl.textContent = s.file;
        s.trackEl.classList.add('indeterminate');
        s.barEl.style.width = '0%';
        return rootScope.GameDownloadProgress;
    }

    function attempt(options) {
        var s = ensure();
        var opts = options || {};
        clearTimer(s);
        clearHideTimer(s);
        s.root.classList.remove('hidden');
        s.deadline = Date.now() + (Number(opts.timeoutMs) || 0);
        s.textEl.textContent = opts.text || s.baseText;
        s.badgeEl.textContent = opts.badge || '';
        s.trackEl.classList.add('indeterminate');
        s.barEl.style.width = '0%';
        tick();
        if (s.deadline && !s.timer) s.timer = setInterval(tick, 250);
    }

    function progress(loaded, total) {
        var s = ensure();
        var got = Number(loaded) || 0;
        var size = Number(total) || 0;
        if (size > 0) {
            var pct = Math.min(100, Math.round(got / size * 100));
            s.trackEl.classList.remove('indeterminate');
            s.barEl.style.width = pct + '%';
            s.detailEl.textContent = formatBytes(got) + ' / ' + formatBytes(size) + ' · ' + pct + '%';
        } else {
            s.trackEl.classList.add('indeterminate');
            s.detailEl.textContent = formatBytes(got) + (s.file ? ' · ' + s.file : '');
        }
    }

    function done() {
        var s = ensure();
        clearTimer(s);
        clearHideTimer(s);
        s.timeEl.textContent = '';
        s.badgeEl.textContent = '✓';
        s.trackEl.classList.remove('indeterminate');
        s.barEl.style.width = '100%';
        s.root.classList.add('udp-done');
        s.hideTimer = setTimeout(function () {
            if (state === s) s.root.classList.add('hidden');
        }, 1200);
    }

    function fail(text) {
        var s = ensure();
        clearTimer(s);
        clearHideTimer(s);
        s.root.classList.remove('hidden', 'udp-done');
        s.timeEl.textContent = '';
        s.badgeEl.textContent = '!';
        s.textEl.textContent = text || s.baseText;
        s.trackEl.classList.remove('indeterminate');
        s.barEl.style.width = '0%';
        s.root.classList.add('udp-failed');
    }

    function hide() {
        var s = ensure();
        clearTimer(s);
        clearHideTimer(s);
        s.root.classList.add('hidden');
    }

    // Read a fetch response as a Blob while exposing stream progress. When the
    // server/proxy omits Content-Length (common with public CORS proxies) the
    // caller gets total=0 and the UI keeps its indeterminate animation.
    function readResponseBlob(response, onProgress) {
        if (!response || !response.body || typeof response.body.getReader !== 'function') {
            return response.blob();
        }
        var headers = response.headers || {};
        var total = Number(headers.get && headers.get('content-length')) || 0;
        var type = (headers.get && headers.get('content-type')) || '';
        var reader = response.body.getReader();
        var chunks = [];
        var received = 0;

        function pump() {
            return reader.read().then(function (result) {
                if (result.done) {
                    if (typeof onProgress === 'function') onProgress(received, total || received, true);
                    return new Blob(chunks, { type: type });
                }
                if (result.value && result.value.length) {
                    chunks.push(result.value);
                    received += result.value.length;
                    if (typeof onProgress === 'function') onProgress(received, total, false);
                }
                return pump();
            });
        }
        return pump().catch(function (err) {
            try { reader.cancel(); } catch (e) { /* ignore */ }
            throw err;
        });
    }

    rootScope.GameDownloadProgress = {
        start: start,
        attempt: attempt,
        progress: progress,
        done: done,
        fail: fail,
        hide: hide,
        readResponseBlob: readResponseBlob,
        formatBytes: formatBytes
    };
})();
