/**
 * Shared helpers for hot-linked player pages (v8.6.2).
 *
 * ensureIsolated centralises the service-worker cross-origin-isolation dance.
 * createPlayer centralises the iframe lifecycle and the slow/stalled upstream
 * UX so every hot-linked page behaves the same way. Plain global script, no
 * modules, matching the rest of the codebase.
 */
window.HotlinkPlayer = (function () {
    'use strict';

    // All UX copy lives in the shared game dictionary. Read it through the
    // game-i18n adapter at use time so an async locale load or an in-page
    // language switch updates the fallback without a page reload.
    function currentCopy() {
        return {
            loadingSlow: gameT('hotlink_loading_slow'),
            upstreamUnavailable: gameT('hotlink_upstream_unavailable'),
            retry: gameT('hotlink_retry'),
            upstreamHint: gameT('hotlink_upstream_hint')
        };
    }

    // Register the SW and reload once so the top-level page becomes
    // cross-origin isolated (COOP/COEP injected by sw.js). The sessionStorage
    // key is per page so multiple players never block each other.
    function ensureIsolated(namespace, consoleTag, swPath) {
        if (!('serviceWorker' in navigator)) return;
        navigator.serviceWorker.register(swPath).catch(function (e) {
            if (console && console.log) {
                console.log(consoleTag + ' SW registration unavailable:', e && e.message);
            }
        });
        if (window.crossOriginIsolated) {
            try { sessionStorage.removeItem(namespace); } catch (e) { /* storage blocked */ }
            return;
        }
        var storageAvailable = true;
        try {
            if (sessionStorage.getItem(namespace)) return; // already retried once
        } catch (e) {
            // Storage-blocked/private contexts cannot remember the retry. Do not
            // reload blindly, or the page would loop forever.
            storageAvailable = false;
        }
        if (!storageAvailable) return;
        navigator.serviceWorker.ready.then(function () {
            try { sessionStorage.setItem(namespace, '1'); } catch (e) {
                storageAvailable = false;
            }
            if (storageAvailable) location.reload();
        }).catch(function () { /* SW unavailable - stay non-isolated */ });
    }

    function resolve(value) {
        return typeof value === 'function' ? value() : value;
    }

    function noop() {}

    function createPlayer(options) {
        options = options || {};
        var frame = document.getElementById(options.frameId);
        if (!frame) return { start: noop, stop: noop, retry: noop };

        // The player reveals the iframe from display:none on demand. A lazy
        // loading attribute can make Chrome skip the later src assignment, so
        // drop it here as well as in the page markup.
        frame.removeAttribute('loading');

        var overlay = document.getElementById(options.overlayId || 'loadingOverlay');
        var toastEl = document.getElementById(options.toastId || 'toast');
        var toastMsg = document.getElementById(options.toastMessageId || 'toastMessage');
        var slowMs = options.slowMs || 15000;
        var stalledMs = options.stalledMs || 30000;
        var hideDelay = options.hideDelay || 0;
        var generation = 0;
        var active = false;
        var pendingLoad = false;
        var slowTimer = null;
        var stalledTimer = null;
        var hideTimer = null;
        var lastUrl = null;

        function clearTimers() {
            [slowTimer, stalledTimer, hideTimer].forEach(function (timer) {
                if (timer) clearTimeout(timer);
            });
            slowTimer = null;
            stalledTimer = null;
            hideTimer = null;
        }

        function showToast(message) {
            if (!toastEl || !toastMsg) return;
            toastMsg.textContent = message;
            toastEl.classList.remove('hidden');
            if (showToast._timer) clearTimeout(showToast._timer);
            showToast._timer = setTimeout(function () {
                toastEl.classList.add('hidden');
            }, 3000);
        }


        function removeFallback() {
            var row = document.getElementById('hotlinkFallback');
            if (row && row.parentNode) row.parentNode.removeChild(row);
        }

        function showFallback() {
            if (!overlay) return;
            removeFallback();
            var words = currentCopy();
            var row = document.createElement('div');
            row.id = 'hotlinkFallback';
            row.className = 'hotlink-fallback';
            var message = document.createElement('p');
            message.className = 'hotlink-fallback-message';
            message.textContent = words.upstreamUnavailable + ' ' + words.upstreamHint;
            var button = document.createElement('button');
            button.id = 'hotlinkRetry';
            button.type = 'button';
            button.className = 'hotlink-retry';
            button.textContent = words.retry;
            button.addEventListener('click', function () { start(); });
            row.appendChild(message);
            row.appendChild(button);
            overlay.appendChild(row);
            overlay.classList.remove('hidden');
        }

        function showOverlay(show) {
            if (!overlay) return;
            overlay.classList[show ? 'remove' : 'add']('hidden');
        }


        function finish() {
            generation += 1;
            active = false;
            pendingLoad = false;
            clearTimers();
            removeFallback();
            if (options.onLoad) options.onLoad();
            hideTimer = setTimeout(function () { showOverlay(false); }, hideDelay);
        }

        frame.addEventListener('load', function () {
            if (!active || !pendingLoad) return;
            pendingLoad = false;
            finish();
        });

        function start() {
            generation += 1;
            var mine = generation;
            active = true;
            pendingLoad = false;
            clearTimers();
            removeFallback();
            lastUrl = resolve(options.url);
            if (options.onStart) options.onStart();
            showOverlay(true);
            frame.src = 'about:blank';
            setTimeout(function () {
                if (!active || mine !== generation) return;
                pendingLoad = true;
                frame.src = lastUrl;
            }, 0);
            slowTimer = setTimeout(function () {
                if (!active || mine !== generation) return;
                showToast(currentCopy().loadingSlow);
            }, slowMs);
            stalledTimer = setTimeout(function () {
                if (!active || mine !== generation) return;
                showToast(currentCopy().upstreamUnavailable);
                showFallback();
            }, stalledMs);
        }

        function stop() {
            generation += 1;
            active = false;
            pendingLoad = false;
            clearTimers();
            removeFallback();
            frame.src = 'about:blank';
            showOverlay(false);
            if (options.onStop) options.onStop();
        }

        function retry() { start(); }

        // A visible fallback was built with the copy that was current when the
        // upstream stalled. Rebuild it so a language switch translates it too.
        window.addEventListener('ewtv-languagechange', function () {
            var currentOverlay = document.getElementById(options.overlayId || 'loadingOverlay');
            if (!currentOverlay || !document.getElementById('hotlinkFallback')) return;
            showFallback();
        });

        return { start: start, stop: stop, retry: retry };
    }

    return {
        ensureIsolated: ensureIsolated,
        createPlayer: createPlayer
    };
})();
