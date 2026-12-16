// Shared API proxy helper — direct fetch for CORS-enabled APIs, with generic
// CORS-proxy failover for every other cross-origin request.
// Used by: music (fetchMusicJSON), adult/porn, and the manga/novel readers.
//
// Provides an ordered proxy pool and a sequential failover fetch: if one proxy
// is down / blocked / rate-limited, the next is tried automatically until one
// returns a usable response.

// Ordered CORS-proxy pool: now sourced from the unified ProxyConfig
// (Settings > Proxy Settings). The built-in defaults are de-duplicated and
// read-only; user-added proxies are tried first.
// Entry forms:
//   'https://host/path?url='                -> append encodeURIComponent(url)
//   { prefix: 'https://host/', raw: true }  -> append the URL verbatim (raw)
//
// getProxyPool() is called per request (not once at script load) so a proxy the
// health cache just demoted - or one the user just added in Settings - takes
// effect immediately, without a page reload.
function getProxyPool(kind) {
    // Kind filters keep Jina's text wrapper out of JSON, binary and POST paths.
    return (typeof ProxyConfig !== 'undefined')
        ? ProxyConfig.getProxies(kind ? { kind: kind } : undefined) : [];
}

// Build a canonical Apple CMS URL while preserving auth params (token, sign,
// ...) and stripping caller-controlled query params. Used by the catalogues and
// the subscription importer so URLs stay shareable.
function buildVodUrl(base, params) {
    var raw = String(base === null || base === undefined ? '' : base).trim();
    if (!raw) return '';
    try {
        var u = new URL(raw);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
        ['ac', 'wd', 'pg', 't', 'ids', 'page'].forEach(function(key) {
            u.searchParams.delete(key);
        });
        if (!/\.php$/i.test(u.pathname) && !/\/$/.test(u.pathname)) u.pathname += '/';
        Object.keys(params || {}).forEach(function(key) {
            var value = params[key];
            if (value !== null && value !== undefined && (value !== '' || key === 'ac')) {
                u.searchParams.set(key, String(value));
            }
        });
        return u.toString();
    } catch (e) {
        var url = raw.replace(/\/$/, '');
        var parts = [];
        Object.keys(params || {}).forEach(function(key) {
            if (params[key]) parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(params[key]));
        });
        return url + (url.indexOf('?') === -1 ? '?' : '&') + parts.join('&');
    }
}


// Hosts documented as CORS=Yes in Downloads/public-apis-master/README.md.
// These are requested directly first; if that ever fails, the proxy pool below
// still acts as a fallback (tryProxies always appends proxy attempts).
//   Bible-api + PoetryDB (Books): CORS = Yes
// Sources documented as CORS=No (xkcd, Open Library) or Unknown (Gutendex,
// Project Gutenberg) are intentionally NOT listed here: they go straight to
// the CORS-proxy pool, because an API being public/keyless does not imply the
// browser is allowed to read its response cross-origin.
var directHosts = [
    'poetrydb.org',
    'bible-api.com',
    'api.github.com',
    'archive.org',
    // Apple Podcasts search/lookup: CORS=* verified, used by podcast discovery.
    'itunes.apple.com',
    // Jamendo and Audius both send Access-Control-Allow-Origin: *; direct
    // fetch avoids the generic proxy timeout on every music request.
    'api.jamendo.com',
    'discoveryprovider.audius.co'
];

// Hosts that also accept credentialed requests (Access-Control-Allow-Credentials
// + Origin echo). None of the public reading APIs need cookies today.
var credentialHosts = [];

function isDirectFetchable(url) {
    try {
        return directHosts.indexOf(new URL(url).hostname) !== -1;
    } catch (e) {
        return false;
    }
}

function wantsCredentials(url) {
    try {
        return credentialHosts.indexOf(new URL(url).hostname) !== -1;
    } catch (e) {
        return false;
    }
}

// NetEase Cloud Music API (music-only convenience, see fetchMusicJSON).
// The base URL is configured by the user in Settings > Source Control > Music.
// There is intentionally no built-in fallback: public NetEase API mirrors are
// unreliable and a dead hard-coded host previously disabled the provider.
function getMusicApiBase() {
    try {
        if (typeof SourceConfig !== 'undefined' && SourceConfig.getNeteaseApiBase) {
            return SourceConfig.getNeteaseApiBase();
        }
    } catch (e) { /* fall through */ }
    try {
        if (typeof SourceConfig !== 'undefined' && SourceConfig.normalizeNeteaseApiBase) {
            return SourceConfig.normalizeNeteaseApiBase(
                window.localStorage.getItem('netease-api-base'));
        }
    } catch (e) { /* fall through */ }
    return '';
}

// Core: try a direct fetch first for CORS-enabled hosts, then each proxy in
// order (even for direct hosts, the proxies are kept as a fallback).
// `consume(response)` extracts the payload (e.g. r => r.text() or
// r => r.json()). Resolves with the first success, rejects only after every
// attempt has failed. Each attempt is aborted after its timeout so a hung
// proxy cannot freeze the page forever (proxies get a longer timeout than
// direct attempts: free-tier proxies can take 30s+ to wake from cold start).
var REQUEST_TIMEOUT_MS = 15000;
var PROXY_TIMEOUT_MS = 30000;

function tryProxies(url, consume, options) {
    return new Promise(function (resolve, reject) {
        // Snapshot the pool for this request: the sequential attempts index into
        // the list, so it must not change while the failover chain is running.
        var proxyList = getProxyPool(options && options.kind);
        var attempts = proxyList.map(function (entry) {
            var prefix = (typeof entry === 'string') ? entry : entry.prefix;
            var target = (entry && entry.raw) ? url : encodeURIComponent(url);
            return { fetchUrl: prefix + target, isDirect: false };
        });
        // A rule can still prefer a specific POST-capable proxy prefix; keep it
        // first, then fall back to the rest of the (capability-filtered) pool.
        if (options && options.proxy) {
            var preferred = attempts.filter(function (a) {
                return !a.isDirect && a.fetchUrl.indexOf(options.proxy) === 0;
            });
            attempts = preferred.concat(attempts.filter(function (a) {
                return preferred.indexOf(a) === -1;
            }));
        }
        if (isDirectFetchable(url) || (options && options.direct)) {
            attempts.unshift({ fetchUrl: url, isDirect: true });
        }
        var i = 0;
        function attempt() {
            if (i >= attempts.length) {
                reject(new Error('all proxies failed for ' + url));
                return;
            }
            var current = attempts[i++];
            var fetchUrl = current.fetchUrl;
            if (options && options.cacheBust && !current.isDirect) {
                // Prefix-style readers such as r.jina.ai keep the target URL in
                // the path, so add the cache key to the outer URL either way.
                fetchUrl += (fetchUrl.indexOf('?') === -1 ? '?_nc=' : '&_nc=') +
                    encodeURIComponent(String(options.cacheBust));
            }
            var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            var timeout = current.isDirect ? REQUEST_TIMEOUT_MS : PROXY_TIMEOUT_MS;
            var timer = controller ? setTimeout(function() { controller.abort(); }, timeout) : null;
            var fetchOptions = controller ? { signal: controller.signal } : {};
            if (options && options.headers) fetchOptions.headers = options.headers;
            if (options && options.method) fetchOptions.method = options.method;
            if (options && options.body !== undefined && options.body !== null) fetchOptions.body = options.body;
            // Jina Reader returns a text/markdown summary by default. The HTML
            // mode header is required for rule generation (CSS selectors need
            // the original class names); it is preflight-approved by Jina.
            if (current.fetchUrl.indexOf('https://r.jina.ai/') === 0) {
                var merged = {};
                if (fetchOptions.headers && typeof fetchOptions.headers.forEach === 'function') {
                    fetchOptions.headers.forEach(function(v, k) { merged[k] = v; });
                } else if (fetchOptions.headers) {
                    Object.keys(fetchOptions.headers).forEach(function(k) {
                        merged[k] = fetchOptions.headers[k];
                    });
                }
                // Rules can opt into Jina's raw text mode. Only default to HTML
                // when the caller has not chosen a response format itself.
                var hasRespondWith = Object.keys(merged).some(function(k) {
                    return k.toLowerCase() === 'x-respond-with';
                });
                if (!hasRespondWith) merged['x-respond-with'] = 'html';
                fetchOptions.headers = merged;
            }
            if (current.isDirect && wantsCredentials(url)) {
                fetchOptions.credentials = 'include';
            }
            fetch(fetchUrl, fetchOptions)
                .then(function (response) {
                    if (!response.ok) throw new Error('HTTP ' + response.status);
                    return consume(response);
                })
                .then(function (result) {
                    if (timer) clearTimeout(timer);
                    resolve(result);
                })
                .catch(function () {
                    if (timer) clearTimeout(timer);
                    attempt();
                });
        }
        attempt();
    });
}

// Generic: fetch any URL through the proxy pool and resolve with its TEXT.
// (Works for JSON or XML APIs; the caller parses as needed.)
//   fetchWithProxy(url).then(function(text){ ... }).catch(function(){ ... });
function fetchWithProxy(url, options, validator) {
    return tryProxies(url, function (response) {
        return response.text().then(function (text) {
            // A proxy can answer 200 with an error page or a stale payload.
            // Rule pages may declare a cheap JSON check so failover continues.
            if (typeof validator === 'function' && !validator(text)) {
                throw new Error('unusable proxy response');
            }
            return text;
        });
    }, options);
}

// Generic: fetch any URL through the proxy pool and resolve with parsed JSON.
function fetchJSONWithProxy(url) {
    return tryProxies(url, function (response) { return response.json(); }, { kind: 'json' });
}

// Escape HTML special characters (& < > " ') so untrusted strings (video
// titles, category names, descriptions...) can be safely interpolated into
// innerHTML templates. Pages may define their own escapeHtml afterwards;
// the local definition then takes precedence in that page.
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Music convenience: fetch a NetEase API path and hand back parsed JSON.
//   fetchMusicJSON('/song/url?id=123', function(json){...}, function(){...});
// Returns the promise as well, because js/music-providers.js consumes it with
// .then(); the optional callbacks are kept for older callers.
function fetchMusicJSON(path, onDone, onFail) {
    var base = getMusicApiBase();
    var promise = base
        ? tryProxies(base + path, function (response) {
            return response.json().then(function (data) {
                // A 200 with {} means the proxy did not reach NetEase. Reject here
                // so tryProxies moves on to the next proxy instead of handing an
                // empty object to the adapter and showing no cards.
                if (!data || typeof data !== 'object' || !Object.keys(data).length) {
                    throw new Error('empty music API payload');
                }
                return data;
            });
        }, { direct: true, kind: 'json' })
        : Promise.reject(new Error('NetEase API base URL is not configured in Source Control'));
    if (typeof onDone === 'function' || typeof onFail === 'function') {
        promise.then(function (data) { if (typeof onDone === 'function') onDone(data); },
                     function (err) { if (typeof onFail === 'function') onFail(err); });
        // Legacy callers ignore the return value, so keep rejection handled here.
        return promise.catch(function () { return null; });
    }
    return promise;
}

// RadioBrowser API mirrors — all send Access-Control-Allow-Origin: *, tried in order.
var radioMirrors = [
    'https://de1.api.radio-browser.info/',
    'https://de2.api.radio-browser.info/',
    'https://fr1.api.radio-browser.info/',
    'https://nl1.api.radio-browser.info/',
    'https://fi1.api.radio-browser.info/'
];

// Fetch JSON from RadioBrowser, failing over across mirrors on network / HTTP / parse error.
// `path` is appended to each mirror (caller pre-encodes any query params).
// Each attempt is aborted after REQUEST_TIMEOUT_MS so a hung mirror cannot block forever.
function fetchRadio(path) {
    var attempt = function(i) {
        if (i >= radioMirrors.length) {
            return Promise.reject(new Error('All RadioBrowser mirrors failed'));
        }
        var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var timer = controller ? setTimeout(function() { controller.abort(); }, REQUEST_TIMEOUT_MS) : null;
        return fetch(radioMirrors[i] + path, controller ? { signal: controller.signal } : undefined)
            .then(function(response) {
                if (!response.ok) throw new Error('HTTP ' + response.status);
                return response.json();
            })
            .then(function(result) {
                if (timer) clearTimeout(timer);
                return result;
            })
            .catch(function() {
                if (timer) clearTimeout(timer);
                return attempt(i + 1);
            });
    };
    return attempt(0);
}
