/**
 * Shared player-page i18n adapter.
 *
 * Every catalogue play page owns only site UI (titles, toolbar labels, empty
 * states). API/playlist/metadata values stay exactly as the upstream returned
 * them. This file uses the shared 96-locale dictionary loaded before it and:
 *  - applies data-i18n / -placeholder / -title / -aria-label attributes;
 *  - exposes pt() for copy rendered by the player scripts;
 *  - re-applies translations after translator.js initialises or a language
 *    switch happens.
 */
(function () {
    'use strict';
    function t(key) {
        if (typeof ewtvT === 'function') return ewtvT(key);
        return key;
    }

    function applyPlayerI18n(lang) {
        var code = lang || (typeof window.getCurrentLanguage === 'function'
            ? window.getCurrentLanguage() : 'en');
        if (typeof applyTranslation === 'function') applyTranslation(code);
        reapplyPt();
    }

    function applyPtAttributes(attr, prop, root) {
        (root || document).querySelectorAll('[' + attr + ']').forEach(function (el) {
            var value = t(el.getAttribute(attr));
            if (value && el[prop] !== value) el[prop] = value;
        });
    }

    function reapplyPt() {
        applyPtAttributes('data-pt', 'textContent');
        applyPtAttributes('data-pt-title', 'title');
        applyPtAttributes('data-pt-placeholder', 'placeholder');
    }

    window.pt = t;
    window.applyPlayerI18n = applyPlayerI18n;

    // translator.js waits for the lazy locale file before its first apply. Wrap
    // its callbacks so dynamically generated player copy lands in the same
    // language as the static attributes.
    var desiredLanguage = null;
    var originalSetLanguage = window.setLanguage;
    window.setLanguage = function (lang) {
        desiredLanguage = lang;
        if (typeof originalSetLanguage === 'function') originalSetLanguage(lang);
    };
    var originalGetLanguage = window.getCurrentLanguage;
    window.getCurrentLanguage = function () {
        if (desiredLanguage) return desiredLanguage;
        return typeof originalGetLanguage === 'function' ? originalGetLanguage() : 'en';
    };

    // Player scripts inject empty/error states after load. Those nodes appear
    // after the initial apply, so watch the DOM and translate them as they land
    // instead of leaving the English template text on screen.
    if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        new MutationObserver(function () { reapplyPt(); })
            .observe(document.documentElement, { childList: true, subtree: true });
    }

    function reapply() {
        if (desiredLanguage) {
            if (typeof originalSetLanguage === 'function') originalSetLanguage(desiredLanguage);
            else applyPlayerI18n();
        } else {
            applyPlayerI18n();
        }
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { setTimeout(reapply, 0); });
    } else {
        setTimeout(reapply, 0);
    }
})();
