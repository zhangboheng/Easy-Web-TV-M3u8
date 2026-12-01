/**
 * Shared adapter for game detail pages.
 *
 * Game controllers used to carry private `i18n` tables and their own `t()` /
 * `applyI18n()` helpers. Those live in js/game-translations.js now; this file
 * exposes the small global surface the controllers call, and keeps dynamically
 * generated copy (document title, status text, fallback rows) in sync with
 * ewtv-languagechange.
 */
(function () {
    'use strict';

    function currentLanguage() {
        if (typeof window.getCurrentLanguage === 'function') {
            return window.getCurrentLanguage();
        }
        try {
            return localStorage.getItem('preferredLanguage') ||
                localStorage.getItem('languages') || 'en';
        } catch (e) {
            return 'en';
        }
    }

    function gameT(key) {
        if (typeof ewtvT === 'function') return ewtvT(key);
        return key;
    }

    function applyDynamicNode(el) {
        if (!el || el.nodeType !== 1) return;
        var key = el.getAttribute('data-dyn-i18n');
        if (key !== null) {
            var suffixKey = el.getAttribute('data-dyn-i18n-suffix-key');
            var suffix = suffixKey !== null
                ? gameT(suffixKey)
                : (el.getAttribute('data-dyn-i18n-suffix') || '');
            el.textContent = gameT(key) + suffix;
        }
    }

    function refreshDynamic(root) {
        var scope = root && root.nodeType === 1 ? root : document;
        if (!scope || !scope.querySelectorAll) return;
        var nodes = scope.querySelectorAll('[data-dyn-i18n]');
        for (var i = 0; i < nodes.length; i++) applyDynamicNode(nodes[i]);
        var titleKey = document.documentElement.getAttribute('data-dyn-i18n-title');
        if (titleKey !== null) {
            document.title = gameT(titleKey) +
                (document.documentElement.getAttribute('data-dyn-i18n-title-suffix') || '');
        }
    }

    function applyI18n() {
        // translator.js owns static [data-i18n*] painting and waits for both
        // dictionaries. Painting here would run from the controller before the
        // async locale arrives, producing an English flash, so only refresh
        // dynamic copy registered through gameI18nSetText/Title.
        refreshDynamic(document);
    }

    function gameI18nSetText(el, key, suffix, suffixKey) {
        if (!el || !key) return;
        el.setAttribute('data-dyn-i18n', key);
        if (suffixKey) {
            // The suffix is UI copy too (for example a game title shown after
            // "Now running:"), so register its key instead of freezing the
            // language that happened to be active when the player started.
            el.setAttribute('data-dyn-i18n-suffix-key', suffixKey);
            el.removeAttribute('data-dyn-i18n-suffix');
        } else {
            el.removeAttribute('data-dyn-i18n-suffix-key');
            if (suffix === undefined || suffix === null) {
                el.removeAttribute('data-dyn-i18n-suffix');
            } else {
                el.setAttribute('data-dyn-i18n-suffix', String(suffix));
            }
        }
        var suffixText = suffixKey
            ? gameT(suffixKey)
            : (suffix == null ? '' : String(suffix));
        el.textContent = gameT(key) + suffixText;
    }

    function gameI18nSetTitle(key, suffix) {
        if (!key) return;
        document.documentElement.setAttribute('data-dyn-i18n-title', key);
        if (suffix === undefined || suffix === null) {
            document.documentElement.removeAttribute('data-dyn-i18n-title-suffix');
        } else {
            document.documentElement.setAttribute('data-dyn-i18n-title-suffix', String(suffix));
        }
        document.title = gameT(key) + (suffix == null ? '' : String(suffix));
    }

    function gameI18nRefresh() {
        refreshDynamic(document);
    }

    // Initial-state toasts (for example an unknown ?game= key) run before the
    // async locale arrives. Queue them until the first language paint so the
    // toast is never shown in the wrong language, and keep the message
    // registered so an in-page language switch updates it while visible.
    function showToastNow(key) {
        var toast = document.getElementById('toast');
        var message = document.getElementById('toastMessage');
        if (!toast || !message) return;
        gameI18nSetText(message, key);
        toast.classList.remove('hidden');
        clearTimeout(showToastNow._timer);
        showToastNow._timer = setTimeout(function () {
            toast.classList.add('hidden');
        }, 3000);
    }

    function gameI18nToast(key) {
        if (!key) return;
        if (window.ewtvI18nReady) {
            showToastNow(key);
            return;
        }
        window.addEventListener('ewtv-languagechange', function () {
            showToastNow(key);
        }, { once: true });
    }

    window.gameT = gameT;
    // Controllers call the bare `t()` name; no private declaration may shadow it.
    window.t = gameT;
    window.applyI18n = applyI18n;
    // Engine pages historically called applyTranslations(); keep one adapter.
    window.applyTranslations = applyI18n;
    window.gameI18nSetText = gameI18nSetText;
    window.gameI18nSetTitle = gameI18nSetTitle;
    window.gameI18nRefresh = gameI18nRefresh;
    window.gameI18nToast = gameI18nToast;

    window.addEventListener('ewtv-languagechange', function () {
        refreshDynamic(document);
    });

    if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        var observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (mutation) {
                if (mutation.type === 'attributes') {
                    applyDynamicNode(mutation.target);
                    return;
                }
                for (var i = 0; i < mutation.addedNodes.length; i++) {
                    var node = mutation.addedNodes[i];
                    if (!node || node.nodeType !== 1) continue;
                    applyDynamicNode(node);
                    var nested = node.querySelectorAll ? node.querySelectorAll('[data-dyn-i18n]') : [];
                    for (var j = 0; j < nested.length; j++) applyDynamicNode(nested[j]);
                }
            });
        });
        observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['data-dyn-i18n', 'data-dyn-i18n-suffix',
                'data-dyn-i18n-suffix-key', 'data-dyn-i18n-title',
                'data-dyn-i18n-title-suffix']
        });
    }
})();
