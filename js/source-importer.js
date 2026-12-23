/**
 * TVBox / ZY Player subscription importer (Apple CMS subset) + OPML parser.
 *
 * Pure parsers: they never fetch or execute remote code. The Settings UI feeds
 * them a JSON or OPML string and shows the result before anything is saved. Only
 * API endpoints that look like Apple CMS `vod` collections are returned as usable
 * sites; JS spiders / csp_* adapters are reported as skipped. OPML import yields
 * canonical YouTube channel RSS feeds or podcast RSS outlines.
 */
(function (global) {
    'use strict';

    var MAX_TEXT_BYTES = 2 * 1024 * 1024;
    var MAX_SITES = 2000;
    var CONTROL_PARAMS = ['ac', 'wd', 'pg', 't', 'ids', 'page'];

    function textBytes(text) {
        try { return new TextEncoder().encode(String(text || '')).length; }
        catch (e) { return String(text || '').length; }
    }

    function isAppleCmsPath(pathname) {
        var p = String(pathname || '').toLowerCase();
        return /\/api\.php\/provide\/vod/.test(p) ||
            /\/provide\/vod/.test(p) ||
            /(^|\/)vod\/?$/.test(p);
    }

    function buildProbeUrl(api) {
        try {
            var u = new URL(String(api));
            CONTROL_PARAMS.forEach(function (key) { u.searchParams.delete(key); });
            u.searchParams.set('ac', 'videolist');
            u.searchParams.set('pg', '1');
            return u.toString();
        } catch (e) { return ''; }
    }

    function normalizeApi(value) {
        var raw = String(value === null || value === undefined ? '' : value).trim();
        if (!raw) return { ok: false, reason: 'invalid-url' };
        if (/^csp_/i.test(raw)) return { ok: false, reason: 'unsupported-js-spider' };
        var u;
        try { u = new URL(raw); }
        catch (e) { return { ok: false, reason: 'invalid-url' }; }
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, reason: 'invalid-url' };
        // The catalogues read JSON only. Apple CMS exposes the same collection
        // at /at/xml/ and /at/json/; normalise the common XML form so an imported
        // site does not fail on its first list request.
        u.pathname = u.pathname.replace(/(^|\/)at\/xml(?=\/|$)/i, '$1at/json');
        if (!isAppleCmsPath(u.pathname)) return { ok: false, reason: 'unsupported-api' };
        CONTROL_PARAMS.forEach(function (key) { u.searchParams.delete(key); });
        if (!/\.php$/i.test(u.pathname) && !/\/$/.test(u.pathname)) u.pathname += '/';
        return {
            ok: true,
            url: u.toString(),
            key: u.origin + u.pathname + u.search,
            probeUrl: buildProbeUrl(u.toString()),
            kind: 'applecms'
        };
    }

    function entriesFrom(data) {
        if (Array.isArray(data)) return data;
        if (!data || typeof data !== 'object') return [];
        var keys = ['urls', 'sites', 'sources', 'list'];
        for (var i = 0; i < keys.length; i++) {
            if (Array.isArray(data[keys[i]])) return data[keys[i]];
        }
        // Some subscriptions use a named collection; pick the first array whose
        // items look like source entries, never the JS `rules` array.
        var names = Object.keys(data);
        for (var j = 0; j < names.length; j++) {
            if (names[j] === 'rules' || !Array.isArray(data[names[j]])) continue;
            var arr = data[names[j]];
            var usable = arr.some(function (x) {
                return typeof x === 'string' || (x && typeof x === 'object' &&
                    (x.api || x.url || x.source || x.link));
            });
            if (usable) return arr;
        }
        return [];
    }

    function readEntry(entry) {
        if (typeof entry === 'string') return { name: '', api: entry, spider: false };
        if (!entry || typeof entry !== 'object') return null;
        var api = entry.api || entry.url || entry.source || entry.link || '';
        // `ext` is only a TVBox playback/parse hint (often "proxy" or a config
        // object). It is never executed here, so it must not mark a working
        // Apple CMS API as a JS spider. Only an explicit spider/js field or a
        // csp_* API adapter is genuinely unsupported.
        var spider = !!(entry.spider || entry.js || /^csp_/i.test(String(api)));
        return {
            name: String(entry.name || entry.title || entry.key || '').trim(),
            api: api,
            spider: spider
        };
    }

    function parseSubscription(text) {
        var result = { sites: [], skipped: [], total: 0 };
        if (textBytes(text) > MAX_TEXT_BYTES) {
            result.skipped.push({ name: '', api: '', reason: 'limit-exceeded' });
            return result;
        }
        var data;
        try { data = JSON.parse(String(text || '')); }
        catch (e) {
            result.skipped.push({ name: '', api: '', reason: 'invalid-json' });
            return result;
        }
        var entries = entriesFrom(data);
        if (!entries.length) {
            result.skipped.push({ name: '', api: '', reason: 'empty-subscription' });
            return result;
        }
        result.total = entries.length;
        if (entries.length > MAX_SITES) {
            result.skipped.push({ name: '', api: '', reason: 'limit-exceeded' });
        }
        var seen = {};
        entries.slice(0, MAX_SITES).forEach(function (entry) {
            var item = readEntry(entry);
            if (!item) {
                result.skipped.push({ name: '', api: '', reason: 'unsupported-entry' });
                return;
            }
            if (item.spider) {
                result.skipped.push({ name: item.name, api: String(item.api || ''), reason: 'unsupported-js-spider' });
                return;
            }
            var normalized = normalizeApi(item.api);
            if (!normalized.ok) {
                result.skipped.push({
                    name: item.name,
                    api: String(item.api || ''),
                    reason: normalized.reason
                });
                return;
            }
            if (seen[normalized.key]) {
                result.skipped.push({ name: item.name, api: normalized.url, reason: 'duplicate' });
                return;
            }
            seen[normalized.key] = true;
            result.sites.push({
                name: item.name || new URL(normalized.url).hostname,
                url: normalized.url,
                key: normalized.key,
                probeUrl: normalized.probeUrl,
                kind: normalized.kind
            });
        });
        return result;
    }

    // TV import accepts only direct M3U/M3U8 source URLs from TVBox `urls` /
    // `lives` arrays. VOD `sites`, parse services and scripted adapters are not
    // TV channels and are reported as skipped.
    function normalizeTvUrl(value) {
        var raw = String(value === null || value === undefined ? '' : value).trim();
        if (!raw) return { ok: false, reason: 'invalid-url' };
        var u;
        try { u = new URL(raw); }
        catch (e) { return { ok: false, reason: 'invalid-url' }; }
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, reason: 'invalid-url' };
        if (/\/provide\/vod|\/api\.php/i.test(u.pathname)) return { ok: false, reason: 'unsupported-api' };
        return { ok: true, url: u.toString(), key: u.toString() };
    }

    function tvEntriesFrom(data) {
        if (Array.isArray(data)) return data;
        if (!data || typeof data !== 'object') return [];
        // A config can contain both TVBox `urls` (VOD APIs) and `lives` (TV
        // channels). Read every TV-capable collection instead of taking the
        // first one: VOD entries are still reported as skipped by the caller.
        var entries = [];
        ['lives', 'urls', 'sources'].forEach(function(key) {
            if (Array.isArray(data[key])) entries = entries.concat(data[key]);
        });
        if (entries.length) return entries;
        var names = Object.keys(data);
        for (var j = 0; j < names.length; j++) {
            var key = names[j];
            if (key === 'sites' || key === 'parses' || key === 'rules' || !Array.isArray(data[key])) continue;
            var usable = data[key].some(function (x) {
                return typeof x === 'string' || (x && typeof x === 'object' && (x.url || x.link));
            });
            if (usable) return data[key];
        }
        return [];
    }

    function readTvEntry(entry) {
        if (typeof entry === 'string') return { name: '', url: entry, scripted: false };
        if (!entry || typeof entry !== 'object') return null;
        var url = entry.url || entry.link || entry.api || '';
        return {
            name: String(entry.name || entry.title || entry.key || '').trim(),
            url: url,
            scripted: !!(entry.click || entry.spider || entry.js || /^csp_/i.test(String(url)))
        };
    }

    function parseTvSubscription(text, sourceUrl) {
        var result = { sites: [], skipped: [], total: 0 };
        var raw = String(text || '');
        if (textBytes(text) > MAX_TEXT_BYTES) {
            result.skipped.push({ name: '', api: '', reason: 'limit-exceeded' });
            return result;
        }
        if (/^\s*#EXTM3U/.test(raw)) {
            var direct = normalizeTvUrl(sourceUrl);
            if (!direct.ok) result.skipped.push({ name: '', api: String(sourceUrl || ''), reason: direct.reason });
            else result.sites.push({
                name: new URL(direct.url).hostname,
                url: direct.url,
                key: direct.key,
                probeUrl: direct.url,
                kind: 'm3u'
            });
            return result;
        }
        var data;
        try { data = JSON.parse(raw); }
        catch (e) {
            result.skipped.push({ name: '', api: '', reason: 'invalid-json' });
            return result;
        }
        var entries = tvEntriesFrom(data);
        if (!entries.length) {
            result.skipped.push({ name: '', api: '', reason: 'empty-subscription' });
            return result;
        }
        result.total = entries.length;
        if (entries.length > MAX_SITES) result.skipped.push({ name: '', api: '', reason: 'limit-exceeded' });
        var seen = {};
        entries.slice(0, MAX_SITES).forEach(function (entry) {
            var item = readTvEntry(entry);
            if (!item) {
                result.skipped.push({ name: '', api: '', reason: 'unsupported-entry' });
                return;
            }
            if (item.scripted) {
                result.skipped.push({ name: item.name, api: String(item.url || ''), reason: 'unsupported-js-spider' });
                return;
            }
            var normalized = normalizeTvUrl(item.url);
            if (!normalized.ok) {
                result.skipped.push({ name: item.name, api: String(item.url || ''), reason: normalized.reason });
                return;
            }
            if (seen[normalized.key]) {
                result.skipped.push({ name: item.name, api: normalized.url, reason: 'duplicate' });
                return;
            }
            seen[normalized.key] = true;
            result.sites.push({
                name: item.name || new URL(normalized.url).hostname,
                url: normalized.url,
                key: normalized.key,
                probeUrl: normalized.url,
                kind: 'm3u'
            });
        });
        return result;
    }

    // OPML import for the YouTube (channel RSS feeds) and Podcast (RSS
    // subscriptions) tabs of Source Control. Pure text parsing so it works in
    // Node checks too: no DOMParser, no network, no code execution.
    var XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
    function decodeXml(value) {
        return String(value || '')
            .replace(/&#(x[0-9a-f]+|\d+);/gi, function (_, code) {
                var num = /^x/i.test(code) ? parseInt(code.slice(1), 16) : parseInt(code, 10);
                // Reject out-of-range code points, lone surrogates and XML 1.0
                // illegal control characters: malformed entities must never
                // throw or inject control bytes into names/preview text.
                if (isNaN(num) || num > 0x10ffff || (num >= 0xd800 && num <= 0xdfff) ||
                    (num < 0x20 && num !== 9 && num !== 10 && num !== 13)) return '';
                return String.fromCodePoint(num);
            })
            .replace(/&(amp|lt|gt|quot|apos);/gi, function (_, entity) {
                return XML_ENTITIES[entity.toLowerCase()];
            });
    }

    function parseOutlineAttrs(tagText) {
        var attrs = {};
        var re = /([A-Za-z_:][\w:.-]*)\s*=\s*(["'])([\s\S]*?)\2/g;
        var match;
        while ((match = re.exec(tagText)) !== null) {
            attrs[match[1].toLowerCase()] = decodeXml(match[3]);
        }
        return attrs;
    }

    function httpUrl(value) {
        var raw = String(value === null || value === undefined ? '' : value).trim();
        if (!raw) return '';
        try {
            var u = new URL(raw);
            return (u.protocol === 'http:' || u.protocol === 'https:') ? u.toString() : '';
        } catch (e) { return ''; }
    }

    // Match tomusic.js normalizeFeedUrl() so case/trailing-slash variants of a
    // podcast RSS URL are not imported twice. The original xmlUrl is still kept
    // as the stored feedUrl so tomusic.js row removal stays consistent.
    function podcastKey(value) {
        return String(value === null || value === undefined ? '' : value)
            .trim().replace(/\/+$/, '').toLowerCase();
    }

    // Accept both videos.xml?channel_id=UC... and youtube.com/channel/UC...
    // outlines (including Google Takeout / generic YouTube OPML exports).
    function youtubeChannelId(value) {
        var raw = String(value || '').trim();
        if (!raw) return '';
        try {
            var u = new URL(raw);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
            var host = u.hostname.toLowerCase();
            var isYt = host === 'youtube.com' || host === 'www.youtube.com' ||
                host === 'm.youtube.com' || host === 'youtube-nocookie.com' ||
                host === 'www.youtube-nocookie.com' || host === 'youtu.be';
            if (!isYt) return '';
            var cid = u.searchParams.get('channel_id') || '';
            if (/^UC[\w-]{2,}$/.test(cid)) return cid;
            var pathMatch = u.pathname.match(/\/(?:channel|embed|user)\/(UC[\w-]{2,})/);
            if (pathMatch) return pathMatch[1];
        } catch (e) { /* ignore malformed outline URLs */ }
        return '';
    }

    function canonicalYouTubeUrl(id) {
        return 'https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(id);
    }

    function parseOpml(text, type, options) {
        var result = { sites: [], skipped: [], total: 0 };
        var raw = String(text || '');
        if (textBytes(raw) > MAX_TEXT_BYTES) {
            result.skipped.push({ name: '', api: '', reason: 'limit-exceeded' });
            return result;
        }
        if (type !== 'youtube' && type !== 'podcast') {
            result.skipped.push({ name: '', api: '', reason: 'unsupported-opml' });
            return result;
        }
        // Strip comments and CDATA before scanning: commented-out outlines are
        // not subscriptions, and CDATA is character data rather than markup.
        var clean = raw.replace(/<!--[\s\S]*?-->/g, '')
            .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
        if (!/<opml[\s>]/i.test(clean)) {
            result.skipped.push({ name: '', api: '', reason: 'invalid-opml' });
            return result;
        }
        // Track enclosing grouping outlines so podcast RSS feeds inherit the
        // group title as a category, matching tomusic.js's own OPML importer.
        // The quoted-value branches allow `>` inside attribute values (legal XML).
        var outlineRe = /<(\/?)outline\b((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/gi;
        var entries = [];
        var groupStack = [];
        var match;
        while ((match = outlineRe.exec(clean)) !== null) {
            if (match[1] === '/') { groupStack.pop(); continue; }
            var tagAttrs = parseOutlineAttrs(match[2]);
            var hasUrl = !!(tagAttrs.xmlurl || tagAttrs.htmlurl || tagAttrs.url);
            if (!hasUrl) {
                if (!match[3]) groupStack.push(String(tagAttrs.text || tagAttrs.title || '').trim());
                continue;
            }
            entries.push({ attrs: tagAttrs, group: groupStack[groupStack.length - 1] || '' });
        }
        if (!/<outline\b/i.test(clean)) {
            result.skipped.push({ name: '', api: '', reason: 'invalid-opml' });
            return result;
        }
        var existing = (options && options.existingUrls) ? options.existingUrls : [];
        var existingMap = {};
        var existingPodcastMap = {};
        existing.forEach(function (u) {
            if (!u) return;
            var val = String(u).trim();
            existingMap[val] = true;
            existingPodcastMap[podcastKey(val)] = true;
        });
        result.total = entries.length;
        if (entries.length > MAX_SITES) result.skipped.push({ name: '', api: '', reason: 'limit-exceeded' });
        var seen = {};
        entries.slice(0, MAX_SITES).forEach(function(entry) {
            var attrs = entry.attrs;
            var name = String(attrs.text || attrs.title || '').trim();
            if (type === 'youtube') {
                var candidates = [attrs.xmlurl, attrs.htmlurl, attrs.url];
                var id = '';
                for (var i = 0; i < candidates.length && !id; i++) {
                    id = youtubeChannelId(candidates[i]);
                }
                if (!id) {
                    result.skipped.push({
                        name: name,
                        api: String(attrs.xmlurl || attrs.htmlurl || attrs.url || ''),
                        reason: 'unsupported-feed'
                    });
                    return;
                }
                var canonical = canonicalYouTubeUrl(id);
                if (seen[id] || existingMap[canonical]) {
                    result.skipped.push({ name: name, api: canonical, reason: 'duplicate' });
                    return;
                }
                seen[id] = true;
                result.sites.push({ name: name || id, url: canonical, key: id, category: '' });
            } else {
                // tomusic.js keys podcast subscriptions off the exact xmlUrl string.
                var feedRaw = String(attrs.xmlurl || attrs.url || attrs.htmlurl || '').trim();
                var feed = httpUrl(feedRaw);
                if (!feed) {
                    result.skipped.push({ name: name, api: feedRaw, reason: 'invalid-url' });
                    return;
                }
                var key = podcastKey(feedRaw);
                if (seen[key] || existingPodcastMap[key]) {
                    result.skipped.push({ name: name, api: feedRaw, reason: 'duplicate' });
                    return;
                }
                seen[key] = true;
                result.sites.push({
                    name: name || new URL(feed).hostname,
                    url: feedRaw,
                    feedUrl: feedRaw,
                    category: String(attrs.category || entry.group || '')
                });
            }
        });
        return result;
    }


    var api = {
        MAX_TEXT_BYTES: MAX_TEXT_BYTES,
        MAX_SITES: MAX_SITES,
        parseSubscription: parseSubscription,
        parseTvSubscription: parseTvSubscription,
        parseOpml: parseOpml,
        normalizeTvUrl: normalizeTvUrl,
        normalizeApi: normalizeApi,
        buildProbeUrl: buildProbeUrl,
        isAppleCmsPath: isAppleCmsPath,
        youtubeChannelId: youtubeChannelId,
        canonicalYouTubeUrl: canonicalYouTubeUrl
    };
    if (typeof window !== 'undefined') window.SourceImporter = api;
    if (typeof global !== 'undefined') global.SourceImporter = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
