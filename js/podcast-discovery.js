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

    function countryForLanguage(lang) {
        var code = String(lang || 'en');
        if (COUNTRY_BY_LANG[code]) return COUNTRY_BY_LANG[code];
        var base = code.split('-')[0].toLowerCase();
        return COUNTRY_BY_LANG[base] || 'us';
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
        var url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(term) +
            '&media=podcast&entity=podcast&limit=50&country=' +
            encodeURIComponent(countryForLanguage(lang));
        return fetchJSONWithProxy(url).then(function (data) {
            return (data && Array.isArray(data.results) ? data.results : [])
                .map(normalizeResult)
                .filter(Boolean);
        });
    }

    window.PodcastDiscovery = {
        search: search,
        countryForLanguage: countryForLanguage
    };
})();
