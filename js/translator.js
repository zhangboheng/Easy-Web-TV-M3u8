/**
 * Multi-language translator
 * Responsible for detecting browser language and applying corresponding translations
 */

(function() {
    'use strict';

    /**
     * Get browser preferred language
     * @returns {string} Language code
     */
    function getBrowserLanguage() {
        const lang = navigator.language || navigator.userLanguage || 'en';
        return lang;
    }

    /**
     * Get stored language or browser language
     * @returns {string} Language code
     */
    function safeGetItem(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function safeSetItem(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            // Storage can be blocked in private/file:// contexts; language
            // switching must still work for the current page.
        }
    }

    // `?lang=xx` is an initial hint, not a permanent override. Consume it once:
    // otherwise every ewtvT()/getCurrentLanguage() call after a UI language
    // switch re-reads the URL and repaints dynamic copy in the old language.
    let urlLangConsumed = false;
    function getStoredLanguage() {
        if (!urlLangConsumed) {
            const urlParams = new URLSearchParams(window.location.search);
            const urlLang = urlParams.get('lang');
            if (urlLang) {
                urlLangConsumed = true;
                safeSetItem('preferredLanguage', urlLang);
                safeSetItem('languages', urlLang);
                try {
                    const currentUrl = new URL(window.location.href);
                    currentUrl.searchParams.delete('lang');
                    window.history.replaceState(window.history.state, '', currentUrl.toString());
                } catch (e) {
                    // file:// or a sandboxed history: the in-memory flag still
                    // prevents the URL from overriding later switches.
                }
                return urlLang;
            }
        }
        
        // Check localStorage - try both keys for compatibility
        const preferredLang = safeGetItem('preferredLanguage');
        const languagesLang = safeGetItem('languages');
        
        // Use preferredLanguage if set, otherwise use languages, otherwise browser language
        if (preferredLang) {
            return preferredLang;
        }
        if (languagesLang) {
            // Sync preferredLanguage with languages for consistency
            safeSetItem('preferredLanguage', languagesLang);
            return languagesLang;
        }
        
        // Use browser language
        const browserLang = getBrowserLanguage();
        // Save to both keys for consistency
        safeSetItem('preferredLanguage', browserLang);
        safeSetItem('languages', browserLang);
        return browserLang;
    }

    /**
     * Initialize language selector
     */
    function initLanguageSelector() {
        // Initialize both language selectors (main page and settings modal)
        const mainSelector = document.getElementById('languages');
        const settingsSelector = document.getElementById('settings-languages');
        
        // Set current selected item
        const currentLang = getStoredLanguage();
        const normalizedLang = typeof getNormalizedLanguage === 'function' 
            ? getNormalizedLanguage(currentLang) 
            : currentLang;
        
        // Sync both selectors with the same value
        if (mainSelector) {
            mainSelector.value = normalizedLang;
            
            // Bind change event for main selector
            mainSelector.addEventListener('change', function() {
                const selectedLang = this.value;
                window.setLanguage(selectedLang);
                // Sync settings selector
                if (settingsSelector) {
                    settingsSelector.value = selectedLang;
                }
            });
        }
        
        if (settingsSelector) {
            settingsSelector.value = normalizedLang;
            
            // Bind change event for settings selector
            settingsSelector.addEventListener('change', function() {
                const selectedLang = this.value;
                window.setLanguage(selectedLang);
                // Sync main selector
                if (mainSelector) {
                    mainSelector.value = selectedLang;
                }
            });
        }
    }

    // Text built by JS with ProxySettings.t() instead of [data-i18n]: the proxy
    // and source lists plus the health summary. applyTranslation() only walks
    // the static attributes, so these have to be rebuilt whenever the
    // dictionaries change - including the first load, where they were rendered
    // before the locale file arrived and would otherwise stay English.
    function renderDynamicText() {
        if (typeof ProxySettings !== 'undefined' && ProxySettings.render) {
            ProxySettings.render();
        }
        if (typeof ProxySettings !== 'undefined' && ProxySettings.renderHealthSummary) {
            ProxySettings.renderHealthSummary();
        }
        if (typeof SourceSettings !== 'undefined' && SourceSettings.render) {
            SourceSettings.render();
            // render() rebuilds the checkbox DOM with all boxes checked. Restore
            // the user's saved source selection so a language switch never
            // silently changes which sources are enabled.
            if (typeof SettingsModal !== 'undefined' && SettingsModal.loadSavedSources) {
                SettingsModal.loadSavedSources();
            }
        }
        // The AI status line is built by setAIMessage(), so applyTranslation()
        // cannot reach it through data-i18n; rebuild it in the new language.
        if (typeof SettingsModal !== 'undefined' && SettingsModal.retranslateAIMessage) {
            SettingsModal.retranslateAIMessage();
        }
        // The adult card is appended dynamically when sensitive content is enabled.
        if (typeof window.updateAdultContentItem === 'function') {
            window.updateAdultContentItem();
        }
    }

    // Everything that has to follow the UI language, shared by the initial load
    // and by an explicit language switch.
    function applyLanguage(lang) {
        if (typeof applyTranslation === 'function') {
            applyTranslation(lang);
        }
        renderDynamicText();
        if (typeof applyPlayerI18n === 'function') {
            applyPlayerI18n(lang);
        }
        // A deferred initial-state toast waits for this flag/event, so it is
        // shown in the selected language rather than the English baseline.
        window.ewtvI18nReady = true;
        window.dispatchEvent(new CustomEvent('ewtv-languagechange', { detail: { lang: lang } }));

        // Update both selectors display. A stored legacy value can be an alias
        // ("zh"), which has no <option> of its own, so show the locale it
        // resolves to instead of leaving the select blank.
        const shownLang = typeof getNormalizedLanguage === 'function'
            ? getNormalizedLanguage(lang)
            : lang;
        const mainSelector = document.getElementById('languages');
        const settingsSelector = document.getElementById('settings-languages');
        if (mainSelector) {
            mainSelector.value = shownLang;
        }
        if (settingsSelector) {
            settingsSelector.value = shownLang;
        }
    }

    /**
     * Wait for both dictionaries before any translation is applied. A cached
     * locale resolves in the same tick; a first visit resolves only after the
     * game dictionary has registered, so static and dynamic copy are painted
     * once, in the selected language, with no English-to-X swap.
     */
    function ensureDictionaries(lang) {
        var main = (typeof ensureLocale === 'function') ? ensureLocale(lang) : Promise.resolve('en');
        var game = (typeof ensureGameLocale === 'function') ? ensureGameLocale(lang) : Promise.resolve('en');
        return Promise.all([main, game]).then(function (codes) {
            // The main dictionary decides the page language. A missing game
            // extension must only fall back for game_* keys; it must not turn
            // the whole page English when the main locale did load.
            var code = codes[0] || 'en';
            if (typeof mergeGameLocale === 'function') mergeGameLocale(code);
            return code;
        });
    }

    /**
     * Initialize translation
     *
     * Locale dictionaries are lazy: only `en` is in the initial bundle, every
     * other language is one ~5KB file fetched on demand. Applying before it
     * arrives would paint English and then swap, so wait for the dictionary
     * first (a cached one resolves in the same tick).
     */
    function initTranslation() {
        const lang = getStoredLanguage();
        ensureDictionaries(lang).then(function (code) {
            applyLanguage(code);
            // Initialize language selector
            initLanguageSelector();
        });
    }

    // Initialize after DOM is loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTranslation);
    } else {
        initTranslation();
    }

    // The newest requested language wins: a slow fetch for the previous one must
    // not repaint the page after the user already picked something else.
    let pendingLang = null;

    // Expose global methods for external calls
    window.setLanguage = function(lang) {
        // Save to both keys for consistency across the application
        safeSetItem('preferredLanguage', lang);
        safeSetItem('languages', lang);
        pendingLang = lang;

        ensureDictionaries(lang).then(function (code) {
            if (pendingLang !== lang) return;
            applyLanguage(code);
        });
    };

    window.getCurrentLanguage = function() {
        return getStoredLanguage();
    };

})();
