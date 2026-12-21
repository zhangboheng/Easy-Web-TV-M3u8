(function (global) {
    'use strict';

    var PREFIX = 'yt-rss:';

    function rssUrl(link) {
        var value = String(link === null || link === undefined ? '' : link).trim();
        return value.indexOf(PREFIX) === 0 ? value.slice(PREFIX.length) : value;
    }

    function parse(xmlText) {
        var doc = new DOMParser().parseFromString(xmlText, 'text/xml');
        if (doc.querySelector('parsererror')) throw new Error('Invalid RSS XML');
        var feedTitle = doc.querySelector('feed > title');
        var channelName = feedTitle ? feedTitle.textContent.trim() : 'YouTube';
        var videos = [];
        var entries = doc.querySelectorAll('feed > entry');
        for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            var idEl = entry.getElementsByTagName('yt:videoId')[0];
            var titleEl = entry.getElementsByTagName('title')[0];
            var thumbEl = entry.getElementsByTagName('media:thumbnail')[0];
            var publishedEl = entry.getElementsByTagName('published')[0];
            var videoId = idEl ? idEl.textContent.trim() : '';
            if (!videoId) continue;
            videos.push({
                id: videoId,
                title: titleEl ? titleEl.textContent.trim() : videoId,
                image: thumbEl ? thumbEl.getAttribute('url') : ('https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/hqdefault.jpg'),
                published: publishedEl ? publishedEl.textContent.trim() : ''
            });
        }
        videos.sort(function (a, b) { return b.published.localeCompare(a.published); });
        return { name: channelName, videos: videos };
    }

    function fetchRss(link, fetcher) {
        var fetchFn = fetcher || (typeof global.fetchWithProxy === 'function' ? global.fetchWithProxy : null);
        if (!fetchFn) return Promise.reject(new Error('fetchWithProxy is unavailable'));
        return fetchFn(rssUrl(link)).then(parse);
    }

    // Built-in channel enablement is stored by Source Control as a comma list
    // in localStorage[type] (same key the movie/TV pages already honour). A
    // missing key means "all built-ins enabled"; custom channels come from
    // SourceConfig.getEnabled().
    function configuredChannels() {
        var channels = [];
        var seen = {};
        function add(src) {
            if (!src || !src.url || seen[src.url]) return;
            seen[src.url] = true;
            channels.push({ url: src.url, name: src.name || 'YouTube' });
        }
        var config = (typeof SourceConfig !== 'undefined') ? SourceConfig :
            (global.SourceConfig || null);
        if (!config || typeof config.getBuiltins !== 'function') return channels;
        var enabledIds = null;
        try {
            var raw = global.localStorage && global.localStorage.getItem('youtube');
            if (raw !== null && raw !== undefined) enabledIds = String(raw).split(',').filter(Boolean);
        } catch (e) { /* storage disabled - default to all built-ins */ }
        config.getBuiltins('youtube').forEach(function (src) {
            if (enabledIds && enabledIds.indexOf(src.id) === -1) return;
            add(src);
        });
        if (typeof config.getEnabled === 'function') {
            config.getEnabled('youtube').forEach(add);
        }
        return channels;
    }

    global.YouTubeRss = {
        PREFIX: PREFIX,
        rssUrl: rssUrl,
        parse: parse,
        fetch: fetchRss,
        configuredChannels: configuredChannels
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = global.YouTubeRss;
})(typeof window !== 'undefined' ? window : globalThis);
