// Active connectivity probes for Settings > Proxy Settings / Source Control.
// Standalone: index.html does not load apiproxy.js, so this uses fetch directly
// with a short timeout and the live ProxyConfig pool for failover. No data is
// stored; results are returned to the UI for badges only.
var SettingsProbe = (function () {
    var TIMEOUT_MS = 7000;
    // Tiny, CORS-friendly endpoint relayed through each proxy. Probes only
    // whether the proxy forwards a response, not binary integrity.
    var PROBE_TARGET = 'https://archive.org/robots.txt';

    function fetchWithTimeout(url, ms) {
        var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
        var opts = { method: 'GET', cache: 'no-store' };
        if (ctrl) opts.signal = ctrl.signal;
        return fetch(url, opts).then(function (r) {
            if (timer) clearTimeout(timer);
            return r;
        }).catch(function (e) {
            if (timer) clearTimeout(timer);
            throw e;
        });
    }

    function proxyUrl(prefix, target) {
        return prefix.indexOf('{url}') !== -1
            ? prefix.replace('{url}', encodeURIComponent(target))
            : prefix + encodeURIComponent(target);
    }

    // Test ONE custom proxy: the url passed in from the ⚡ button. Do not use
    // the shared pool here — probing a different (e.g. built-in) proxy would
    // show a false ✓ on this row and pollute this proxy's health-cache entry.
    function testProxy(url) {
        var started = Date.now();
        return fetchWithTimeout(proxyUrl(url, PROBE_TARGET), TIMEOUT_MS)
            .then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.text();
            })
            .then(function (text) {
                if (!text || !text.length) throw new Error('empty response');
                if (typeof ProxyConfig !== 'undefined') ProxyConfig.reportSuccess(url);
                return { ok: true, ms: Date.now() - started, via: url };
            })
            .catch(function () {
                if (typeof ProxyConfig !== 'undefined') ProxyConfig.reportFailure(url);
                return { ok: false, ms: Date.now() - started, error: 'proxy did not answer' };
            });
    }

    // Source endpoints are Apple CMS vod APIs or YouTube RSS. Try direct first
    // (many allow CORS), then fall back through the proxy pool. A valid result
    // has either a JSON `list` array or an Atom <feed> root.
    function testSource(type, url, mode) {
        var isYt = type === 'youtube';
        var isTv = type === 'tv';
        var isGeneric = mode === 'generic';
        var isNetease = mode === 'netease';
        var isAppleCms = mode === 'applecms';
        var target = isAppleCms
            ? ((typeof SourceImporter !== 'undefined' && SourceImporter.buildProbeUrl(url)) ||
                (url + (url.indexOf('?') === -1 ? '?' : '&') + 'ac=videolist&pg=1'))
            : (isNetease ? url : ((isYt || isTv || isGeneric) ? url : (url + (url.indexOf('?') === -1 ? '?' : '&') + 'ac=videolist&pg=1')));
        var started = Date.now();
        function valid(text) {
            // Built-in catalogue URLs use many shapes (JSON APIs, RSS, HTML
            // directory pages, M3U). For those, prove reachability and a
            // non-empty response instead of assuming an Apple CMS payload.
            if (isGeneric) return !!text && text.trim().length > 0;
            if (isAppleCms) {
                try { var j = JSON.parse(text); return !!j && Array.isArray(j.list); }
                catch (e) { return false; }
            }
            if (isNetease) {
                try {
                    var j = JSON.parse(text);
                    if (!j || typeof j !== 'object' || !Object.keys(j).length) return false;
                    if (j.code !== undefined && j.code !== 200) return false;
                    return !!(j.result || j.data || j.songs || j.artists);
                } catch (e) {
                    return false;
                }
            }
            if (isYt) return /<feed[\s>]/.test(text) && /<entry[\s>]/.test(text);
            if (isTv) return /#EXTM3U/.test(text) && /#EXTINF/.test(text) &&
                /^https?:\/\/\S+/m.test(text);
            try { var j = JSON.parse(text); return !!j && Array.isArray(j.list); }
            catch (e) { return false; }
        }
        return fetchWithTimeout(target, TIMEOUT_MS)
            .then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.text();
            })
            .then(function (t) {
                if (valid(t)) return { ok: true, ms: Date.now() - started };
                throw new Error('invalid payload');
            })
            .catch(function () {
                var pool = (typeof ProxyConfig !== 'undefined')
                    ? ProxyConfig.getProxies({ kind: isAppleCms ? 'json' : undefined }) : [];
                function attempt(i) {
                    if (i >= pool.length) return Promise.resolve({ ok: false, ms: Date.now() - started });
                    return fetchWithTimeout(proxyUrl(pool[i], target), TIMEOUT_MS)
                        .then(function (r) {
                            if (!r.ok) throw new Error('HTTP ' + r.status);
                            return r.text();
                        })
                        .then(function (t) {
                            if (!valid(t)) throw new Error('invalid payload');
                            if (typeof ProxyConfig !== 'undefined') ProxyConfig.reportSuccess(pool[i]);
                            return { ok: true, ms: Date.now() - started };
                        })
                        .catch(function () {
                            if (typeof ProxyConfig !== 'undefined') ProxyConfig.reportFailure(pool[i]);
                            return attempt(i + 1);
                        });
                }
                return attempt(0);
            });
    }

    // Fetch a TVBox/ZY subscription URL as text. Direct fetch first, then
    // JSON proxies, then text proxies. Jina-style wrappers are unwrapped before
    // the UI parses the JSON or M3U, so text proxies can serve both subscription types.
    function extractJson(text) {
        var raw = String(text || '');
        var starts = [raw.indexOf('{'), raw.indexOf('[')].filter(function (i) { return i >= 0; });
        if (!starts.length) return raw;
        var start = Math.min.apply(null, starts);
        var end = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'));
        if (end <= start) return raw;
        var candidate = raw.slice(start, end + 1);
        try { JSON.parse(candidate); return candidate; }
        catch (e) { return raw; }
    }

    function extractSubscription(text) {
        var raw = String(text || '');
        // OPML XML is already raw text (used by the YouTube/Podcast import tabs).
        if (/<opml[\s>]/i.test(raw)) return raw;
        var m3u = raw.indexOf('#EXTM3U');
        if (m3u !== -1) return raw.slice(m3u);
        return extractJson(raw);
    }

    function isSubscriptionPayload(text) {
        if (/<opml[\s>]/i.test(text)) return /<outline\b/i.test(text);
        if (/^\s*#EXTM3U/.test(text)) {
            return /#EXTINF/.test(text) && /^https?:\/\/\S+/m.test(text);
        }
        try {
            var data = JSON.parse(text);
            return !!data && typeof data === 'object';
        } catch (e) { return false; }
    }

    function readSubscription(r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text().then(function (text) {
            if (!text || text.length > 2 * 1024 * 1024) throw new Error('bad subscription');
            return extractSubscription(text);
        });
    }

    function subscriptionPool() {
        if (typeof ProxyConfig === 'undefined') return [];
        var json = ProxyConfig.getProxies({ kind: 'json' }) || [];
        var text = ProxyConfig.getProxies({ kind: 'text' }) || [];
        var seen = {};
        return json.concat(text).filter(function (url) {
            if (seen[url]) return false;
            seen[url] = true;
            return !!url;
        });
    }

    function fetchSubscription(url) {
        return fetchWithTimeout(url, TIMEOUT_MS)
            .then(readSubscription)
            .then(function (text) {
                if (!isSubscriptionPayload(text)) throw new Error('invalid subscription');
                return text;
            })
            .catch(function () {
                var pool = subscriptionPool();
                function attempt(i) {
                    if (i >= pool.length) throw new Error('subscription fetch failed');
                    var prefix = pool[i];
                    return fetchWithTimeout(proxyUrl(prefix, url), TIMEOUT_MS)
                        .then(readSubscription)
                        .then(function (text) {
                            if (!isSubscriptionPayload(text)) throw new Error('invalid subscription');
                            if (typeof ProxyConfig !== 'undefined') ProxyConfig.reportSuccess(prefix);
                            return text;
                        })
                        .catch(function () {
                            if (typeof ProxyConfig !== 'undefined') ProxyConfig.reportFailure(prefix);
                            return attempt(i + 1);
                        });
                }
                return attempt(0);
            });
    }

    return {
        testProxy: testProxy,
        testSource: testSource,
        fetchSubscription: fetchSubscription,
        PROBE_TARGET: PROBE_TARGET
    };
})();
