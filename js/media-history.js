// Shared viewing / listening history (online content only).
//
// Design constraints:
//  - local media (file picker, object URLs, src=local) never enters history;
//  - adult entries are recorded and displayed only while the existing
//    sensitive-content gate is open and the country is not blocked;
//  - no third-party playable stream URLs or token-bearing query parameters are
//    persisted: an entry stores a stable canonical id plus a safe in-app href;
//  - storage is best-effort. A full or blocked localStorage must never break
//    playback, so every read/write is guarded.
(function (global) {
    'use strict';
    if (!global || !global.window) return;

    var KEY = 'ewtv_media_history';
    var MAX_ITEMS = 240;
    var MAX_TEXT = 200;
    var MAX_HREF = 600;
    var MODULES = {
        movie: 1, tv: 1, music: 1, podcast: 1,
        radio: 1, novel: 1, manga: 1, game: 1, adult: 1
    };
    var META_KEYS = [
        'provider', 'sourceId', 'videoId', 'trackId', 'stationId',
        'feedId', 'gameId', 'group', 'country', 'channel', 'season', 'episode'
    ];
    // `key` is deliberately NOT here: TV category links use key=<country/code>
    // as a normal in-app route parameter. Credential names are more specific.
    var DROP_QUERY_KEYS = /^(token|access_token|auth|signature|sig|apikey|api_key|secret|expires)$/i;

    function adultVisible() {
        try {
            if (global.localStorage.getItem('bannedcountries') === 'true') return false;
            return global.localStorage.getItem('adult') === 'open';
        } catch (e) {
            return false;
        }
    }

    function text(value, max) {
        if (value === null || value === undefined) return '';
        return String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || MAX_TEXT);
    }

    // One-way short id for external URLs. History must be able to recognise a
    // title again without persisting the signed source URL itself.
    function hash(value) {
        var str = String(value === null || value === undefined ? '' : value);
        var h = 0x811c9dc5;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = (h * 0x01000193) >>> 0;
        }
        return h.toString(36);
    }

    function safeHref(value) {
        var href = absoluteHref(value);
        if (!href) return '';
        if (/^(javascript|data|blob|file):/i.test(href)) return '';
        // Only http(s) survives resolution above; reject any other scheme that
        // a DOM adapter might pass through (e.g. foo:// in a custom harness).
        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(href) && !/^https?:\/\//i.test(href)) return '';
        // Relative in-app routes and plain http(s) links are both safe to reopen.
        // External stream URLs are never passed here; query values carrying a
        // full external URL (web=...) are kept so the in-app player can reopen
        // the item, while obvious credential parameters are removed below.
        if (!/\.html(?:\?|$)/.test(href) && !/^https?:\/\//i.test(href)) return '';
        return stripSecrets(href);
    }

    function decodeSafe(value) {
        try { return decodeURIComponent(value); } catch (e) { return String(value); }
    }

    function appRootHref() {
        try {
            var location = global.location;
            if (!location || !location.href) return '';
            var path = String(location.pathname || '');
            // List/player pages live one level below the app root; index.html
            // lives at the root itself.
            if (/\/catalogues\/|\/routes\//.test(path)) return new URL('../', location.href).href;
            return new URL('./', location.href).href;
        } catch (e) {
            return '';
        }
    }

    // Catalogue cards use relative hrefs such as ../catalogues/mangaplay.html.
    // Keeping them verbatim breaks History > Open from index.html: ../catalogues
    // then resolves outside the app's deployment subpath. Resolve against the
    // catalogue directory of the app root, not against whichever page happens
    // to be showing the history panel.
    function absoluteHref(value) {
        var href = text(value, MAX_HREF);
        if (!href) return '';
        if (/^(javascript|data|blob|file):/i.test(href)) return '';
        try {
            if (global.document && global.document.createElement) {
                var anchor = global.document.createElement('a');
                var root = appRootHref();
                var relative = !/^[a-z][a-z0-9+.-]*:/i.test(href) && !/^\/\//.test(href);
                var resolved = relative && root
                    ? new URL(href, new URL('catalogues/', root).href).href
                    : href;
                anchor.href = resolved;
                if (anchor.href) return anchor.href;
            }
        } catch (e) { /* fall through for DOM-less callers */ }
        return /^https?:\/\//i.test(href) ? href : '';
    }

    function stripSecrets(href) {
        var q = href.indexOf('?');
        if (q === -1) return href;
        var base = href.slice(0, q);
        var kept = [];
        href.slice(q + 1).split('&').forEach(function (pair) {
            if (!pair) return;
            var eq = pair.indexOf('=');
            var key = eq === -1 ? pair : pair.slice(0, eq);
            var value = eq === -1 ? '' : pair.slice(eq + 1);
            if (DROP_QUERY_KEYS.test(decodeSafe(key))) return;
            if (/^(blob|data|file|local):/i.test(decodeSafe(value))) return;
            kept.push(pair);
        });
        return base + (kept.length ? '?' + kept.join('&') : '');
    }

    function safeMeta(meta) {
        var out = {};
        if (!meta || typeof meta !== 'object') return out;
        META_KEYS.forEach(function (key) {
            var value = meta[key];
            if (value === null || value === undefined) return;
            if (typeof value === 'object') return;
            out[key] = text(value, 120);
        });
        return out;
    }

    function isLocalId(id) {
        return /^(local|blob|file|data):/i.test(String(id || ''));
    }

    function validEntry(item) {
        return item && typeof item === 'object' &&
            MODULES[item.module] && typeof item.id === 'string' && item.id;
    }

    function readAll() {
        var raw;
        try { raw = global.localStorage.getItem(KEY); } catch (e) { return []; }
        if (!raw) return [];
        var parsed;
        try { parsed = JSON.parse(raw); } catch (e) { return []; }
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(validEntry).map(function (item) {
            var ts = Number(item.ts);
            return {
                module: item.module,
                id: item.id,
                title: text(item.title),
                subtitle: text(item.subtitle),
                href: safeHref(item.href),
                meta: safeMeta(item.meta),
                ts: isFinite(ts) && ts > 0 ? ts : 0
            };
        });
    }

    function writeAll(items) {
        try {
            global.localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
            return true;
        } catch (e) {
            return false;
        }
    }

    // Playlist labels such as "Play" or "Episode 1" must never replace a real
    // title that an earlier list-page click already captured.
    function genericTitle(value) {
        var v = text(value);
        return !v || /^(play|playing|episode\s*\d+|unknown|untitled|n\/a|-+)$/i.test(v);
    }

    function record(entry) {
        if (!entry || !MODULES[entry.module]) return false;
        if (entry.local === true || entry.skipLocal === true) return false;
        if (entry.module === 'adult' && !adultVisible()) return false;

        var id = text(entry.id, 240);
        if (!id || isLocalId(id)) return false;

        var nextTitle = text(entry.title || entry.name);
        var nextSubtitle = text(entry.subtitle || entry.artist || entry.channel);
        var items = readAll();
        for (var i = items.length - 1; i >= 0; i--) {
            if (items[i].module === entry.module && items[i].id === id) {
                if (genericTitle(nextTitle) && !genericTitle(items[i].title)) {
                    // Keep the useful episode/source label as context.
                    if (nextTitle && !nextSubtitle) nextSubtitle = nextTitle;
                    nextTitle = items[i].title;
                }
                if (!nextSubtitle) nextSubtitle = items[i].subtitle;
                items.splice(i, 1);
                break;
            }
        }

        var clean = {
            module: entry.module,
            id: id,
            title: nextTitle || id,
            subtitle: nextSubtitle,
            href: safeHref(entry.href),
            meta: safeMeta(entry.meta),
            ts: Date.now()
        };
        items.unshift(clean);
        return writeAll(items);
    }

    function list(options) {
        var opts = options || {};
        var items = readAll();
        if (opts.module && MODULES[opts.module]) {
            items = items.filter(function (item) { return item.module === opts.module; });
        }
        if (!adultVisible()) {
            items = items.filter(function (item) { return item.module !== 'adult'; });
        }
        items.sort(function (a, b) { return b.ts - a.ts; });
        if (opts.limit > 0) items = items.slice(0, opts.limit);
        return items;
    }

    function remove(module, id) {
        var items = readAll().filter(function (item) {
            return !(item.module === module && item.id === id);
        });
        return writeAll(items);
    }

    function clear() {
        try {
            global.localStorage.removeItem(KEY);
            return true;
        } catch (e) {
            return false;
        }
    }


    function parseHref(href) {
        var result = { path: '', params: new URLSearchParams() };
        if (!href) return result;
        try {
            var anchor = global.document.createElement('a');
            anchor.href = String(href);
            result.path = anchor.pathname.replace(/^.*\//, '');
            result.params = new URLSearchParams(anchor.search);
        } catch (e) {
            /* malformed href: fall back to an empty record */
        }
        return result;
    }

    // Record an in-app catalogue link. Returns false for local media and for
    // pages where the click only opens a category list (TV/radio).
    function recordFromHref(href, title, subtitle, moduleOverride) {
        var parsed = parseHref(href);
        var path = parsed.path;
        var p = parsed.params;
        var module = moduleOverride || '';
        if (!module) {
            if (path === 'complay.html') module = 'movie';
            else if (path === 'adultplay.html') module = 'adult';
            else if (path === 'novelplay.html') module = 'novel';
            else if (path === 'mangaplay.html') module = 'manga';
            else return false;
        }
        if (!MODULES[module]) return false;

        var web = p.get('web') || '';
        var src = p.get('src') || '';
        var tab = p.get('tab') || p.get('id') || p.get('game') || '';
        if (src === 'local' || isLocalId(web) || isLocalId(tab)) return false;

        var id;
        var meta = {};
        switch (module) {
            case 'movie':
                id = 'movie:' + hash(web) + ':' + (tab || hash(href));
                meta = { provider: web && web.indexOf('yt-rss:') === 0 ? 'youtube' : 'cms', sourceId: hash(web), videoId: tab };
                break;
            case 'adult':
                id = 'adult:' + hash(web) + ':' + (tab || hash(href));
                meta = { provider: 'adult', sourceId: hash(web), videoId: tab };
                break;
            case 'novel':
                id = 'novel:' + (src || hash(web)) + ':' + hash(web || href);
                meta = { provider: src, sourceId: hash(web) };
                break;
            case 'manga':
                // Rule-source cards use `id` for the rule itself and `mangaId`
                // for the actual comic. Prefer mangaId so two comics from one
                // rule do not collapse into a single history entry.
                var mangaId = p.get('mangaId') || tab;
                id = 'manga:' + (src || 'source') + ':' + (mangaId || hash(href));
                meta = { provider: src, sourceId: mangaId };
                break;
            case 'podcast':
                id = 'podcast:' + hash(web);
                meta = { provider: 'rss', feedId: hash(web) };
                break;
            case 'tv':
                id = 'tv:' + hash(web) + ':' + hash(p.get('key') || href);
                meta = { provider: 'iptv-org', group: p.get('title') || '' };
                break;
            case 'radio':
                id = 'radio:' + hash(web || tab || href);
                meta = { provider: 'radio-browser' };
                break;
            default:
                return false;
        }
        return record({
            module: module,
            id: id,
            title: text(title) || p.get('title') || id,
            subtitle: subtitle || '',
            href: href,
            meta: meta
        });
    }

    // Card clicks on list pages carry the display title. Delegation keeps the
    // list scripts untouched and also covers infinite-scroll cards.
    function bindDelegatedRecorder() {
        global.document.addEventListener('click', function (event) {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            var anchor = event.target.closest ? event.target.closest('a[href]') : null;
            if (!anchor) return;
            var titleEl = anchor.querySelector('.card-title, .game-name, .channel-name, .station-name');
            var title = titleEl ? titleEl.textContent : anchor.textContent;
            recordFromHref(anchor.getAttribute('href'), title);
        }, false);
    }

    if (global.document) bindDelegatedRecorder();

    global.MediaHistory = {
        KEY: KEY,
        MAX_ITEMS: MAX_ITEMS,
        MODULES: MODULES,
        record: record,
        list: list,
        remove: remove,
        clear: clear,
        hash: hash,
        recordFromHref: recordFromHref,
        absoluteHref: absoluteHref,
        adultVisible: adultVisible
    };
})(window);

