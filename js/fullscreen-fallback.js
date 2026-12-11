// iOS fullscreen compatibility shim for game/emulator pages.
//
// Chrome for iOS is WebKit and does not allow Fullscreen API on ordinary
// elements (iframe/div), only on <video>. The game modules already call
// element.requestFullscreen()/document.exitFullscreen(), so on iPhone we patch
// those entry points to an in-page immersive mode instead of editing all 26
// modules. Video.js pages do not load this shim and keep native video fullscreen.
(function () {
    'use strict';

    var ua = navigator.userAgent || '';
    var platform = navigator.platform || '';
    var isIPhone = /iPhone|iPod/i.test(platform) || /iPhone|iPod/i.test(ua);
    if (!isIPhone) return;

    var activeTarget = null;
    var chain = [];
    var hiddenSiblings = [];
    var exitButton = null;

    function ensureStyle() {
        if (document.getElementById('ewtv-fs-fallback-style')) return;
        var style = document.createElement('style');
        style.id = 'ewtv-fs-fallback-style';
        style.textContent = [
            'body.ewtv-fs-body { overflow: hidden !important; }',
            '.ewtv-fs-hidden { display: none !important; }',
            '.ewtv-fs-hide-siblings > :not(.ewtv-fs-focus) { display: none !important; }',
            '.ewtv-fs-focus {',
            '  position: static !important;',
            '  width: 100% !important; height: 100% !important;',
            '  max-width: none !important; max-height: none !important;',
            '  margin: 0 !important; padding: 0 !important;',
            '  border: 0 !important; border-radius: 0 !important;',
            '  background: #000 !important; overflow: visible !important;',
            '}',
            '.ewtv-fs-target {',
            '  position: fixed !important; inset: 0 !important;',
            '  width: 100vw !important; height: 100vh !important;',
            '  height: 100dvh !important;',
            '  z-index: 2147483000 !important;',
            '  display: block !important;',
            '}',
            '.ewtv-fs-target iframe, .ewtv-fs-target video, .ewtv-fs-target canvas {',
            '  width: 100% !important; height: 100% !important;',
            '  border: 0 !important; border-radius: 0 !important;',
            '}',
            '.ewtv-fs-exit {',
            '  position: fixed !important; top: 12px !important; right: 12px !important;',
            '  z-index: 2147483647 !important;',
            '  width: 42px !important; height: 42px !important;',
            '  border: 2px solid rgba(163,0,27,0.7) !important;',
            '  border-radius: 50% !important;',
            '  background: rgba(0,0,0,0.8) !important; color: #fff !important;',
            '  font-size: 18px !important; line-height: 38px !important;',
            '  text-align: center !important; cursor: pointer !important;',
            '}'
        ].join('\n');
        document.head.appendChild(style);
    }

    function notify() {
        ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (name) {
            var event;
            try { event = new Event(name); }
            catch (e) { event = document.createEvent('Event'); event.initEvent(name, true, true); }
            document.dispatchEvent(event);
        });
    }
    function makeExitButton() {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ewtv-fs-exit';
        btn.setAttribute('aria-label', 'Exit fullscreen');
        btn.title = typeof pt === 'function' ? pt('play_fullscreen') : 'Exit fullscreen';
        btn.textContent = '\u00d7';
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            exitFallback();
        });
        return btn;
    }

    function enterFallback(target) {
        if (!target || target === document.body) return Promise.resolve(false);
        if (activeTarget === target) return Promise.resolve(true);
        if (activeTarget) exitFallback();

        ensureStyle();
        activeTarget = target;
        chain = [];
        var node = target;
        while (node && node !== document.body) {
            chain.push(node);
            node = node.parentElement;
        }
        if (node !== document.body || !chain.length) {
            activeTarget = null;
            chain = [];
            return Promise.resolve(false);
        }

        hiddenSiblings = [];
        Array.prototype.forEach.call(document.body.children, function (child) {
            if (chain.indexOf(child) === -1) {
                child.classList.add('ewtv-fs-hidden');
                hiddenSiblings.push(child);
            }
        });
        chain.forEach(function (el, index) {
            el.classList.add('ewtv-fs-focus');
            if (index < chain.length - 1) el.classList.add('ewtv-fs-hide-siblings');
        });
        target.classList.add('ewtv-fs-target');

        document.body.classList.add('ewtv-fs-body');
        exitButton = makeExitButton();
        document.body.appendChild(exitButton);
        notify();
        return Promise.resolve(true);
    }

    function exitFallback() {
        if (!activeTarget) return Promise.resolve(false);
        chain.forEach(function (el) {
            el.classList.remove('ewtv-fs-focus', 'ewtv-fs-hide-siblings');
        });
        hiddenSiblings.forEach(function (el) { el.classList.remove('ewtv-fs-hidden'); });
        activeTarget.classList.remove('ewtv-fs-target');
        if (exitButton && exitButton.parentNode) exitButton.parentNode.removeChild(exitButton);
        document.body.classList.remove('ewtv-fs-body');
        activeTarget = null;
        chain = [];
        hiddenSiblings = [];
        exitButton = null;
        notify();
        return Promise.resolve(true);
    }

    // Existing modules call requestFullscreen() on an iframe/wrapper. On iPhone
    // route all non-video elements to the immersive fallback. A real <video>
    // keeps its native WebKit path if one ever reaches this shim.
    ['requestFullscreen', 'webkitRequestFullscreen', 'msRequestFullscreen'].forEach(function (name) {
        var original = Element.prototype[name];
        Element.prototype[name] = function () {
            if (typeof HTMLVideoElement !== 'undefined' && this instanceof HTMLVideoElement && original) {
                return original.apply(this, arguments);
            }
            return enterFallback(this);
        };
    });

    ['exitFullscreen', 'webkitExitFullscreen', 'msExitFullscreen'].forEach(function (name) {
        document[name] = function () { return exitFallback(); };
    });

    // Modules decide enter vs exit by reading document.fullscreenElement.
    // Make that reflect the immersive target so their existing toggle works.
    ['fullscreenElement', 'webkitFullscreenElement', 'msFullscreenElement'].forEach(function (name) {
        var descriptor = Object.getOwnPropertyDescriptor(Document.prototype, name) ||
            Object.getOwnPropertyDescriptor(document, name);
        var nativeGetter = descriptor && descriptor.get;
        Object.defineProperty(document, name, {
            configurable: true,
            get: function () {
                if (activeTarget) return activeTarget;
                return nativeGetter ? nativeGetter.call(document) : null;
            }
        });
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && activeTarget) {
            e.preventDefault();
            exitFallback();
        }
    }, true);
})();
