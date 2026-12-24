/**
 * Unified source catalogue for Settings > Source Control.
 *
 * Two responsibilities:
 *   1. BUILTIN_SOURCES - the read-only catalogue behind the settings panel's
 *      per-tab lists (name + URL + enable checkbox). The ids match each page's
 *      own source map (movieSources/pornSources in tocomprehensive.js and
 *      toadult.js, NOVEL_SOURCES in tonovel.js, MANGA_SOURCES in tomanga.js,
 *      MUSIC_SOURCES in apiproxy.js) so the saved localStorage keys stay
 *      compatible.
 *   2. Custom sources - Apple CMS "vod" collection APIs added for the movie and
 *      porn tabs, M3U/M3U8 TV playlists for the TV tab, and YouTube channel RSS
 *      feeds for the YouTube tab (also importable from OPML). Stored in
 *      localStorage as { movie: [{id,name,url,enabled}], ... }. Podcast OPML
 *      imports go to the separate `podcast_subscriptions` key used by tomusic.js.
 *
 * Load this script BEFORE js/index.js and any consumer page script. Plain
 * global, no module system, matching the codebase style.
 */
const BUILTIN_SOURCES = {
    movie: [
        { id: 'archive_classic', name: 'Classic Movies (Public Domain)', lang: 'en', url: 'https://archive.org' },
        { id: 'hnzy', name: '红牛资源', lang: 'zh', url: 'https://www.hongniuzy2.com/api.php/provide/vod/at/json/' },
        { id: 'bjy', name: '如意资源', lang: 'zh', url: 'https://cj.rycjapi.com/api.php/provide/vod/at/json/' },
        { id: 'ikun', name: '爱坤资源', lang: 'zh', url: 'https://ikunzyapi.com/api.php/provide/vod/at/json' },
        { id: 'c621', name: '360资源', lang: 'zh', url: 'https://360zy.com/api.php/provide/vod/' }
    ],
    porn: [
        { id: 'slapibf', name: '森林资源站', url: 'https://slapibf.com/api.php/provide/vod/at/json' },
        { id: 'lbapi9', name: '乐播资源站', url: 'https://lbapi9.com/api.php/provide/vod/at/json' },
        { id: '155api', name: '155资源站', url: 'https://155api.com/api.php/provide/vod/at/json' },
        { id: 'apilsbzy2', name: '老色逼', url: 'https://apilsbzy2.com/api.php/provide/vod/at/json' },
        { id: 'nxx', name: '奶昔资源站', url: 'https://naixxzy.com/api.php/provide/vod/at/json' },
        { id: 'sk', name: '艾欧资源站', url: 'https://aosikazy.com/api.php/provide/vod/at/json' },
        { id: 'ck', name: 'CK资源站', url: 'https://ckzy.me/api.php/provide/vod/at/json' },
        { id: 'cj', name: '初见资源站', url: 'http://chujia.cc/api.php/provide/vod/at/json' }
    ],
    novel: [
        { id: 'gutendex', name: 'Gutendex (Gutenberg)', url: 'https://gutendex.com/books' },
        { id: 'openlibrary', name: 'Open Library', url: 'https://openlibrary.org/search.json' },
        { id: 'poetrydb', name: 'PoetryDB', url: 'https://poetrydb.org' },
        { id: 'bible', name: 'Bible API', url: 'https://bible-api.com' }
    ],
    manga: [
        { id: 'xkcd', name: 'xkcd Comics', url: 'https://xkcd.com' }
    ],
    music: [
        { id: 'netease', name: 'NetEase Cloud Music' },
        { id: 'jamendo', name: 'Jamendo (client ID required)', url: 'https://api.jamendo.com/v3.0' },
        { id: 'audius', name: 'Audius', url: 'https://discoveryprovider.audius.co/v1' }
    ],
    podcast: [
        { id: 'apple', name: 'Apple Podcasts Search', lang: 'en', url: 'https://itunes.apple.com/search' }
    ],
    // Built-in YouTube channels: official RSS feeds listed in the YouTube tab
    // of Source Control, shown alongside user-added channel RSS feeds in
    // Theater's YouTube source line-up.
    youtube: [
        { id: 'blender', name: 'Blender', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCSMOQeBJ2RAnuFungnQOxLg' },
        { id: 'blender_studio', name: 'Blender Studio', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCz75RVbH8q2jdBJ4SnwuZZQ' }
    ],
    tv: [
        { id: 'iptv_org', name: 'IPTV-org', url: 'https://iptv-org.github.io/iptv/' }
    ]
};

const SourceConfig = {
    KEY: 'ewtv-custom-sources',
    PODCAST_KEY: 'podcast_subscriptions',
    BUILTIN_ORDER_KEY: 'ewtv-builtin-source-order',
    NETEASE_API_KEY: 'netease-api-base',
    TYPES: ['movie', 'porn', 'youtube', 'tv'],

    // Built-in sources keep their ids but their order follows the user's
    // saved preference, so a Settings drag changes the source dropdown order
    // on the consumer pages (all of which build options from getBuiltins()).
    getBuiltins: function(type) {
        var defaults = BUILTIN_SOURCES[type] || [];
        var saved = this._readBuiltinOrder(type);
        var byId = {};
        defaults.forEach(function(src) { byId[src.id] = src; });
        var ordered = [];
        saved.forEach(function(id) {
            if (byId[id] && ordered.indexOf(byId[id]) === -1) ordered.push(byId[id]);
        });
        defaults.forEach(function(src) {
            if (ordered.indexOf(src) === -1) ordered.push(src);
        });
        return ordered;
    },

    // TV sources shown in the TV page dropdown: enabled built-ins first in
    // their saved order, then enabled custom M3U playlists.
    getActiveTvSources: function() {
        var saved = null;
        try { saved = window.localStorage.getItem('tv'); } catch (e) { /* default below */ }
        var enabled = saved === null ? ['iptv_org'] : String(saved).split(',').filter(Boolean);
        var builtins = this.getBuiltins('tv').filter(function(src) {
            return enabled.indexOf(src.id) !== -1;
        });
        var custom = this.getEnabled('tv').map(function(src) {
            return { id: src.id, name: src.name, url: src.url, custom: true };
        });
        return builtins.concat(custom);
    },

    _readBuiltinOrder: function(type) {
        try {
            var raw = window.localStorage.getItem(this.BUILTIN_ORDER_KEY);
            var data = raw ? JSON.parse(raw) : null;
            if (data && typeof data === 'object' && Array.isArray(data[type])) return data[type];
        } catch (e) { /* corrupted - fall back to default order */ }
        return [];
    },

    // Persist a new built-in order from a sequence of ids for one type.
    reorderBuiltins: function(type, ids) {
        var defaults = BUILTIN_SOURCES[type] || [];
        var valid = {};
        defaults.forEach(function(src) { valid[src.id] = true; });
        var order = [];
        (ids || []).forEach(function(id) {
            if (valid[id] && order.indexOf(id) === -1) order.push(id);
        });
        defaults.forEach(function(src) {
            if (order.indexOf(src.id) === -1) order.push(src.id);
        });
        try {
            var raw = window.localStorage.getItem(this.BUILTIN_ORDER_KEY);
            var data = raw ? JSON.parse(raw) : null;
            if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
            data[type] = order;
            window.localStorage.setItem(this.BUILTIN_ORDER_KEY, JSON.stringify(data));
        } catch (e) { /* storage full or disabled - order is best-effort */ }
    },

    getAll: function() {
        try {
            var raw = window.localStorage.getItem(this.KEY);
            var data = raw ? JSON.parse(raw) : null;
            return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
        } catch (e) {
            return {};
        }
    },

    get: function(type) {
        var all = this.getAll();
        return Array.isArray(all[type]) ? all[type] : [];
    },

    save: function(type, list) {
        var all = this.getAll();
        all[type] = list;
        try {
            window.localStorage.setItem(this.KEY, JSON.stringify(all));
            return true;
        } catch (e) {
            return false;
        }
    },

    add: function(type, name, url) {
        var item = {
            id: 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            name: String(name || '').trim() || 'Custom source',
            url: String(url || '').trim(),
            enabled: true
        };
        var list = this.get(type);
        list.push(item);
        this.save(type, list);
        return item;
    },

    update: function(type, id, patch) {
        var list = this.get(type);
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) {
                if (patch.name !== undefined) list[i].name = String(patch.name).trim() || list[i].name;
                if (patch.url !== undefined) list[i].url = String(patch.url).trim();
                if (patch.enabled !== undefined) list[i].enabled = !!patch.enabled;
                break;
            }
        }
        this.save(type, list);
    },

    remove: function(type, id) {
        this.save(type, this.get(type).filter(function(item) { return item.id !== id; }));
    },

    // Reorder custom sources of a type to match the given id sequence. Same
    // semantics as ProxyConfig.reorder: unknown ids are ignored, omitted ids
    // keep their relative order at the end. Consumers (getEnabled) read get()
    // per page load, so the new order appears after a normal navigation.
    reorder: function(type, ids) {
        var list = this.get(type);
        var order = {};
        (ids || []).forEach(function(id, i) { if (id) order[id] = i; });
        list.sort(function(a, b) {
            var ai = (order[a.id] === undefined) ? 1e9 : order[a.id];
            var bi = (order[b.id] === undefined) ? 1e9 : order[b.id];
            return ai - bi;
        });
        this.save(type, list);
    },

    // Enabled custom sources of a type, for the consumer pages.
    normalizeVodApi: function(url) {
        var raw = String(url === null || url === undefined ? '' : url).trim();
        if (!raw) return '';
        try {
            var u = new URL(raw);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
            // Keep manually added XML endpoints consistent with imported ones.
            u.pathname = u.pathname.replace(/(^|\/)at\/xml(?=\/|$)/i, '$1at/json');
            ['ac', 'wd', 'pg', 't', 'ids', 'page'].forEach(function(key) {
                u.searchParams.delete(key);
            });
            if (!/\.php$/i.test(u.pathname) && !/\/$/.test(u.pathname)) u.pathname += '/';
            return u.toString();
        } catch (e) {
            return '';
        }
    },

    vodApiKey: function(url) {
        var normalized = this.normalizeVodApi(url);
        if (!normalized) return String(url || '').trim();
        return normalized;
    },

    // TV subscriptions carry direct M3U/M3U8 URLs. Unlike VOD APIs they must
    // keep every query parameter (some providers use `t`, `ac` or `pg` too).
    normalizeTvApi: function(url) {
        var raw = String(url === null || url === undefined ? '' : url).trim();
        if (!raw) return '';
        try {
            var u = new URL(raw);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
            return u.toString();
        } catch (e) {
            return '';
        }
    },

    sourceKey: function(type, url) {
        if (type === 'youtube') return this.normalizeYouTubeFeedUrl(url) || String(url || '').trim();
        return type === 'tv'
            ? (this.normalizeTvApi(url) || String(url || '').trim())
            : this.vodApiKey(url);
    },

    // YouTube channel RSS feeds are stored verbatim as videos.xml?channel_id=...
    // URLs; never pass them through normalizeVodApi (which strips query params).
    normalizeYouTubeFeedUrl: function(url) {
        var raw = String(url === null || url === undefined ? '' : url).trim();
        if (!this.isValidYouTubeFeedUrl(raw)) return '';
        var u = new URL(raw);
        return 'https://www.youtube.com/feeds/videos.xml?channel_id=' +
            encodeURIComponent(u.searchParams.get('channel_id'));
    },

    // Podcast subscriptions live outside ewtv-custom-sources so the Music page's
    // existing OPML/RSS flow (tomusic.js) sees them immediately.
    // Dedupe follows tomusic.js normalizeFeedUrl(), but the stored feedUrl keeps
    // the exact xmlUrl so tomusic.js row removal by dataset.feed still works.
    normalizePodcastFeedUrl: function(url) {
        return String(url === null || url === undefined ? '' : url)
            .trim().replace(/\/+$/, '').toLowerCase();
    },
    // Read the exact subscription array shared with routes/music.html
    // (tomusic.js) so Source Control can display and manage OPML/RSS imports
    // made on the Music & Podcast page without duplicating storage keys.
    getPodcastSubscriptions: function() {
        try {
            var raw = window.localStorage.getItem(this.PODCAST_KEY);
            var list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list.filter(function(p) {
                return p && typeof p.feedUrl === 'string' && p.feedUrl.trim();
            }) : [];
        } catch (e) { return []; }
    },

    // Remove one podcast subscription by feed URL (normalized the same way as
    // importPodcasts), keeping tomusic.js's dataset.feed deletion compatible.
    removePodcastSubscription: function(feedUrl) {
        var key = this.normalizePodcastFeedUrl(feedUrl);
        if (!key) return false;
        var list = this.getPodcastSubscriptions();
        var kept = list.filter(function(p) {
            return this.normalizePodcastFeedUrl(p.feedUrl) !== key;
        }, this);
        if (kept.length === list.length) return false;
        try { window.localStorage.setItem(this.PODCAST_KEY, JSON.stringify(kept)); }
        catch (e) { return false; }
        return true;
    },

    // Append podcast subscriptions using the latest stored list so concurrent
    // imports from Source Control or another Music tab are not overwritten.
    // Existing entries are preserved; normalized duplicate URLs are skipped.
    addPodcastSubscriptions: function(candidates) {
        var list = this.getPodcastSubscriptions();
        var self = this;
        var seen = Object.create(null);
        list.forEach(function(p) { seen[self.normalizePodcastFeedUrl(p.feedUrl)] = true; });
        var added = [];
        (candidates || []).forEach(function(candidate) {
            if (!candidate) return;
            var feedUrl = String(candidate.feedUrl || '').trim();
            var key = self.normalizePodcastFeedUrl(feedUrl);
            if (!key || seen[key]) return;
            seen[key] = true;
            var item = {
                name: candidate.name || feedUrl,
                feedUrl: feedUrl,
                category: candidate.category || '',
                imageUrl: candidate.imageUrl || ''
            };
            list.push(item);
            added.push(item);
        });
        if (added.length) {
            try { window.localStorage.setItem(this.PODCAST_KEY, JSON.stringify(list)); }
            catch (e) { return []; }
        }
        return added;
    },

    // Patch name/artwork of one subscription from the latest stored list so a
    // background RSS metadata fetch cannot clobber concurrent tab edits.
    updatePodcastInfo: function(feedUrl, patch) {
        var key = this.normalizePodcastFeedUrl(feedUrl);
        if (!key) return false;
        var list = this.getPodcastSubscriptions();
        var target = null;
        list.forEach(function(p) {
            if (this.normalizePodcastFeedUrl(p.feedUrl) === key) target = p;
        }, this);
        if (!target) return false;
        if (patch && typeof patch === 'object') {
            Object.keys(patch).forEach(function(k) { target[k] = patch[k]; });
        }
        try { window.localStorage.setItem(this.PODCAST_KEY, JSON.stringify(list)); }
        catch (e) { return false; }
        return true;
    },

    importPodcasts: function(candidates) {
        var list = [];
        var self = this;
        try {
            var raw = window.localStorage.getItem(this.PODCAST_KEY);
            var existing = raw ? JSON.parse(raw) : null;
            if (Array.isArray(existing)) list = existing;
        } catch (e) { /* start from an empty subscription list */ }
        var byUrl = Object.create(null);
        list.forEach(function(p) {
            if (p && p.feedUrl) byUrl[self.normalizePodcastFeedUrl(p.feedUrl)] = p;
        });
        var added = 0;
        var updated = 0;
        (candidates || []).forEach(function(candidate) {
            if (!candidate) return;
            var feedUrl = String(candidate.feedUrl || candidate.url || '').trim();
            if (!feedUrl) return;
            var key = self.normalizePodcastFeedUrl(feedUrl);
            var name = String(candidate.name || '').trim() || feedUrl;
            var category = String(candidate.category || '').trim();
            if (byUrl[key]) {
                byUrl[key].name = name;
                if (category) byUrl[key].category = category;
                updated += 1;
            } else {
                var item = { name: name, feedUrl: feedUrl, category: category, imageUrl: '' };
                list.push(item);
                byUrl[key] = item;
                added += 1;
            }
        });
        if (added || updated) {
            try { window.localStorage.setItem(this.PODCAST_KEY, JSON.stringify(list)); }
            catch (e) { return { added: 0, updated: 0, total: list.length }; }
        }
        return { added: added, updated: updated, total: list.length };
    },

    // Import a batch of subscription candidates. VOD sites use the canonical
    // Apple CMS URL so `?ac=videolist&pg=1` is recognised and refreshed instead
    // of duplicated; TV playlists keep their original query string.
    addMany: function(type, candidates) {
        if (this.TYPES.indexOf(type) === -1) return { added: 0, updated: 0, total: 0 };
        var self = this;
        var list = this.get(type);
        var byKey = {};
        list.forEach(function(s) {
            var key = self.sourceKey(type, s.url);
            if (key) byKey[key] = s;
        });
        var added = 0;
        var updated = 0;
        (candidates || []).forEach(function(candidate) {
            var normalize = type === 'tv' ? self.normalizeTvApi
                : (type === 'youtube' ? self.normalizeYouTubeFeedUrl : self.normalizeVodApi);
            var url = normalize.call(self, candidate && candidate.url);
            if (!url) return;
            var key = self.sourceKey(type, url);
            var existing = byKey[key];
            var name = String(candidate.name || '').trim() || new URL(url).hostname;
            if (existing) {
                existing.name = name;
                existing.url = url;
                if (candidate.kind) existing.kind = candidate.kind;
                updated += 1;
            } else {
                var source = {
                    id: 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 1000) + '-' + added,
                    name: name,
                    url: url,
                    enabled: true
                };
                if (candidate.kind) source.kind = candidate.kind;
                list.push(source);
                byKey[key] = source;
                added += 1;
            }
        });
        if (added || updated) this.save(type, list);
        return { added: added, updated: updated, total: list.length };
    },

    getEnabled: function(type) {
        return this.get(type).filter(function(item) {
            return item && item.enabled && item.url;
        });
    },

    // Basic validation for user-entered collection API endpoints.
    isValidUrl: function(url) {
        try {
            var u = new URL(String(url));
            return (u.protocol === 'https:' || u.protocol === 'http:');
        } catch (e) {
            return false;
        }
    },

    // NetEase Cloud Music API base URL. Unlike Jamendo/Audius, NetEase has no
    // stable official CORS API, so the user supplies a self-hosted compatible
    // endpoint in Source Control. Stored separately from the source catalogue
    // so reordering/enable checkboxes never overwrite it.
    normalizeNeteaseApiBase: function(url) {
        var value = String(url === null || url === undefined ? '' : url).trim();
        if (!value) return '';
        try {
            var u = new URL(value);
            if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
        } catch (e) {
            return '';
        }
        return value.replace(/\/+$/, '');
    },

    isValidNeteaseApiBase: function(url) {
        return !!this.normalizeNeteaseApiBase(url);
    },

    getNeteaseApiBase: function() {
        try {
            return this.normalizeNeteaseApiBase(window.localStorage.getItem(this.NETEASE_API_KEY));
        } catch (e) {
            return '';
        }
    },

    saveNeteaseApiBase: function(url) {
        var normalized = this.normalizeNeteaseApiBase(url);
        try {
            if (normalized) window.localStorage.setItem(this.NETEASE_API_KEY, normalized);
            else window.localStorage.removeItem(this.NETEASE_API_KEY);
            return true;
        } catch (e) {
            return false;
        }
    },

    // YouTube channel RSS feeds must be the official videos.xml endpoint with
    // a channel_id query parameter (UC...). Reject arbitrary URLs so a bad
    // entry cannot silently break the Theater sidebar.
    isValidYouTubeFeedUrl: function(url) {
        try {
            var u = new URL(String(url).trim());
            if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
            if (u.hostname !== 'www.youtube.com' && u.hostname !== 'youtube.com') return false;
            if (u.pathname !== '/feeds/videos.xml') return false;
            return /^UC[\w-]+$/.test(u.searchParams.get('channel_id') || '');
        } catch (e) {
            return false;
        }
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = SourceConfig;
