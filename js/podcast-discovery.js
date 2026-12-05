// Podcast catalogue discovery (Apple/iTunes Search API).
// Data-only helper: it never translates API strings. The host page owns all UI
// copy through the shared 96-locale dictionary.

(function () {
    'use strict';

    // Apple's endpoint takes a store country, not a language code. Map the UI
    // locale to the closest store and fall back to the US catalogue.
    var COUNTRY_BY_LANG = {
        'zh-CN': 'cn', 'zh-TW': 'tw', 'zh-HK': 'hk',
        'ja': 'jp', 'ko': 'kr', 'en': 'us',
        'fr': 'fr', 'de': 'de', 'es': 'es', 'it': 'it', 'pt': 'pt',
        'ru': 'ru', 'uk': 'ua', 'tr': 'tr', 'nl': 'nl', 'pl': 'pl',
        'sv': 'se', 'no': 'no', 'da': 'dk', 'fi': 'fi',
        'ar': 'ae', 'he': 'il', 'hi': 'in', 'id': 'id',
        'th': 'th', 'vi': 'vn', 'ms': 'my', 'fil': 'ph'
    };

    // Keep in sync with SourceSettings.PODCAST_COUNTRIES. COUNTRY_BY_LANG only
    // covers the auto-mapping fallbacks; several dropdown options (GB, CA, AU,
    // SG) are not language defaults and must still be accepted when saved.
    var COUNTRY_CODES = [
        'us', 'cn', 'tw', 'hk', 'jp', 'kr', 'gb', 'de', 'fr', 'es', 'it', 'pt',
        'ru', 'ca', 'au', 'in', 'id', 'th', 'vn', 'sg', 'my', 'ph'
    ];
    var DEFAULT_LIMIT = 50;
    var MAX_LIMIT = 200;

    function countryForLanguage(lang) {
        var code = String(lang || 'en');
        if (COUNTRY_BY_LANG[code]) return COUNTRY_BY_LANG[code];
        var base = code.split('-')[0].toLowerCase();
        return COUNTRY_BY_LANG[base] || 'us';
    }

    // Source Control persists these keys:
    //   podcast           -> 'apple' when online discovery is enabled, '' when off
    //   podcast-country   -> '' (auto) or an iTunes store country code
    //   podcast-limit     -> 10/25/50/100/200
    function getSettings() {
        var settings = { enabled: true, country: '', limit: DEFAULT_LIMIT };
        try {
            var stored = window.localStorage.getItem('podcast');
            if (stored !== null) settings.enabled = String(stored).split(',').indexOf('apple') !== -1;

            var country = String(window.localStorage.getItem('podcast-country') || '');
            if (COUNTRY_CODES.indexOf(country) !== -1) settings.country = country;

            var limit = parseInt(window.localStorage.getItem('podcast-limit'), 10);
            if (!isNaN(limit) && limit >= 1) settings.limit = Math.min(limit, MAX_LIMIT);
        } catch (e) { /* private mode / disabled storage: keep defaults */ }
        return settings;
    }

    function normalizeResult(item) {
        if (!item || !item.feedUrl) return null;
        return {
            name: item.collectionName || item.trackName || '',
            artist: item.artistName || '',
            category: item.primaryGenreName || '',
            feedUrl: item.feedUrl,
            imageUrl: item.artworkUrl600 || item.artworkUrl100 || '',
            episodes: Number(item.trackCount) || 0
        };
    }

    // Resolves with a plain array of subscription-ready objects. A failed
    // request stays a rejection so the host can show a translated error.
    function search(query, lang) {
        var term = String(query || '').trim();
        if (term.length < 2) return Promise.resolve([]);

        var settings = getSettings();
        if (!settings.enabled) return Promise.resolve([]);

        var country = settings.country || countryForLanguage(lang);
        var url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(term) +
            '&media=podcast&entity=podcast&limit=' + settings.limit +
            '&country=' + encodeURIComponent(country);

        return fetchJSONWithProxy(url).then(function (data) {
            return (data && Array.isArray(data.results) ? data.results : [])
                .map(normalizeResult)
                .filter(Boolean);
        });
    }

    window.PodcastDiscovery = {
        search: search,
        countryForLanguage: countryForLanguage,
        getSettings: getSettings
    };
})();
