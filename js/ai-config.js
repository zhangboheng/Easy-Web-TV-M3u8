/**
 * AI API configuration - the single source of truth for the assistant that
 * helps generate rule sources.
 *
 * Plain global, matching proxy-config.js / rule-sources.js; no module system in
 * the browser. Node-friendly export so scripts/checks/check-ai-config.js can
 * exercise the real behaviour.
 *
 * The API key is stored in localStorage on this device only, and
 * sanitizeForBackup() blanks it before a backup file is written. Direct calls go
 * straight to the configured endpoint; when CORS blocks them, the same request
 * (including its auth headers) is retried through the user-ordered ProxyConfig
 * pool, so keys can reach those proxies. Three wire formats are supported:
 * OpenAI compatible chat, OpenAI Responses and Anthropic Messages.
 */
const AIConfig = {
    KEY: 'ewtv-ai-config',
    PROVIDERS: ['openai-compatible', 'openai-responses', 'anthropic'],

    DEFAULTS: {
        enabled: false,
        provider: 'openai-compatible',
        baseUrl: '',
        apiKey: '',
        model: ''
    },

    // Always return the full shape: a partially saved or corrupted record must
    // not make the settings UI read `undefined` from a missing field.
    get: function() {
        var out = {};
        var defaults = this.DEFAULTS;
        Object.keys(defaults).forEach(function(k) { out[k] = defaults[k]; });
        try {
            var raw = window.localStorage.getItem(this.KEY);
            if (!raw) return out;
            var saved = JSON.parse(raw);
            if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return out;
            Object.keys(defaults).forEach(function(k) {
                if (saved[k] === undefined) return;
                if (k === 'enabled') out.enabled = !!saved.enabled;
                else if (k === 'provider') {
                    var p = String(saved.provider || '').trim().toLowerCase();
                    out.provider = AIConfig.PROVIDERS.indexOf(p) !== -1 ? p : 'openai-compatible';
                } else out[k] = String(saved[k] || '').trim();
            });
        } catch (e) { /* corrupted storage - fall back to defaults */ }
        return out;
    },

    // Merge a patch into the saved config. Invalid input is rejected without
    // touching storage, so a typo in Base URL cannot silently erase a good key.
    save: function(patch) {
        var next = this.get();
        var p = patch || {};
        if (p.enabled !== undefined) next.enabled = !!p.enabled;
        if (p.provider !== undefined) {
            var prov = String(p.provider || '').trim().toLowerCase();
            next.provider = this.PROVIDERS.indexOf(prov) !== -1 ? prov : 'openai-compatible';
        }
        ['baseUrl', 'apiKey', 'model'].forEach(function(k) {
            if (p[k] !== undefined) next[k] = String(p[k] || '').trim();
        });
        var errors = [];
        if (next.baseUrl && !this.isValidUrl(next.baseUrl)) {
            errors.push('baseUrl must be an absolute http(s) URL');
        }
        if (errors.length) return { ok: false, errors: errors, config: next };
        try {
            window.localStorage.setItem(this.KEY, JSON.stringify(next));
        } catch (e) {
            return { ok: false, errors: ['could not save AI settings'], config: next };
        }
        return { ok: true, errors: [], config: next };
    },

    clear: function() {
        try { window.localStorage.removeItem(this.KEY); } catch (e) {}
    },

    // Credentials are complete when all three endpoint fields are filled.
    // `enabled` is deliberately separate: the settings UI starts disabled and
    // the user opts in with the switch.
    isConfigured: function() {
        var c = this.get();
        return !!(c.baseUrl && c.apiKey && c.model);
    },

    isValidUrl: function(url) {
        var s = String(url || '').trim();
        if (!/^https?:\/\//i.test(s)) return false;
        try {
            if (typeof URL !== 'undefined') {
                var u = new URL(s);
                return (u.protocol === 'https:' || u.protocol === 'http:') && !!u.hostname;
            }
        } catch (e) { return false; }
        return true;
    },

    // Shown next to the password field so users can confirm which key is saved
    // without ever printing the secret back into the DOM.
    maskKey: function(key) {
        var s = String(key || '');
        if (!s) return '';
        if (s.length <= 8) return '****';
        return s.slice(0, 3) + '****' + s.slice(-4);
    },

    // Build the health-check request for the selected wire format. Every
    // format gets its own endpoint, auth header and body shape; the secret is
    // only ever placed in the outgoing request, never logged.
    buildRequest: function(provider, baseUrl, apiKey, model) {
        var root = String(baseUrl || '').replace(/\/+$/, '');
        var key = String(apiKey || '');
        var name = String(model || '');
        var p = this.PROVIDERS.indexOf(provider) !== -1 ? provider : 'openai-compatible';

        if (p === 'anthropic') {
            var anthropicRoot = /\/v1$/i.test(root) ? root : root + '/v1';
            return {
                url: anthropicRoot + '/messages',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': key,
                    'anthropic-version': '2023-06-01'
                },
                body: {
                    model: name,
                    max_tokens: 8,
                    messages: [{ role: 'user', content: 'Reply with OK.' }]
                }
            };
        }
        if (p === 'openai-responses') {
            return {
                url: root + '/responses',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + key
                },
                body: {
                    model: name,
                    input: 'Reply with OK.',
                    max_output_tokens: 8
                }
            };
        }
        return {
            url: root + '/chat/completions',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + key
            },

            body: {
                model: name,
                max_tokens: 8,
                messages: [{ role: 'user', content: 'Reply with OK.' }]
            }
        };
    },

    // Model discovery uses the same three formats but a GET /models endpoint.
    // Gateways without it simply leave the Model field editable by hand.
    buildModelsRequest: function(provider, baseUrl, apiKey) {
        var root = String(baseUrl || '').replace(/\/+$/, '');
        var key = String(apiKey || '');
        var p = this.PROVIDERS.indexOf(provider) !== -1 ? provider : 'openai-compatible';
        if (p === 'anthropic') {
            var ar = /\/v1$/i.test(root) ? root : root + '/v1';
            var ah = { 'anthropic-version': '2023-06-01' };
            if (key) ah['x-api-key'] = key;
            return { url: ar + '/models', method: 'GET', headers: ah };
        }
        var oh = {};
        if (key) oh.Authorization = 'Bearer ' + key;
        return { url: root + '/models', method: 'GET', headers: oh };
    },

    // Send directly first, then fall back through the ordered ProxyConfig pool.
    // `consume` turns a Response into whatever the caller needs (JSON/text).
    fetch: function(req, consume) {
        var attempts = [{ url: req.url, direct: true }];
        if (typeof ProxyConfig !== 'undefined' && ProxyConfig.getProxies) {
            ProxyConfig.getProxies().forEach(function(entry) {
                var prefix = (typeof entry === 'string') ? entry : entry.prefix;
                if (!prefix) return;
                var target = (entry && entry.raw) ? req.url : encodeURIComponent(req.url);
                attempts.push({ url: prefix + target, direct: false });
            });
        }
        return new Promise(function(resolve, reject) {
            var i = 0;
            var lastError = null;
            function next() {
                if (i >= attempts.length) {
                    // Preserve the real failure (CORS TypeError, HTTP 401, ...)
                    // so callers can react and explain it instead of showing a
                    // generic "all attempts failed" message.
                    reject(lastError || new Error('all AI request attempts failed'));
                    return;
                }
                var cur = attempts[i++];
                var controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
                var timer = controller ? setTimeout(function() { controller.abort(); },
                    cur.direct ? 15000 : 30000) : null;
                var opts = { method: req.method || 'GET', headers: req.headers || {} };
                if (req.body !== undefined) {
                    opts.body = (typeof req.body === 'string') ? req.body : JSON.stringify(req.body);
                }
                if (controller) opts.signal = controller.signal;
                fetch(cur.url, opts).then(function(resp) {
                    if (!resp.ok) throw new Error('HTTP ' + resp.status);
                    return consume ? consume(resp) : resp.json();
                }).then(function(result) {
                    if (timer) clearTimeout(timer);
                    resolve(result);
                }).catch(function(err) {
                    if (timer) clearTimeout(timer);
                    lastError = err;
                    next();
                });
            }
            next();
        });
    },

    // Strip the secret from a localStorage snapshot before exportData() writes
    // it to a downloadable JSON file. Other keys and the non-secret AI fields
    // are preserved so a restore still rebuilds the endpoint configuration.
    sanitizeForBackup: function(data) {
        var out = {};
        Object.keys(data || {}).forEach(function(k) { out[k] = data[k]; });
        var raw = out[this.KEY];
        if (!raw) return out;
        try {
            var cfg = JSON.parse(raw);
            if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
                delete out[this.KEY];
                return out;
            }
            cfg.apiKey = '';
            out[this.KEY] = JSON.stringify(cfg);
        } catch (e) {
            delete out[this.KEY];
        }
        return out;
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AIConfig: AIConfig };
}
