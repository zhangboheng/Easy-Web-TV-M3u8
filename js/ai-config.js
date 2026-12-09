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

    // Merge a patch into a config snapshot and validate it WITHOUT writing
    // storage. A connection test uses this so probing a gateway never persists
    // a key the user has not explicitly saved.
    prepare: function(patch) {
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
        // Stable i18n keys travel with the English errors: logs and Node checks
        // keep the readable text, while the UI swaps in the selected language.
        var errorKeys = [];
        if (next.baseUrl && !this.isValidUrl(next.baseUrl)) {
            errors.push('baseUrl must be an absolute http(s) URL');
            errorKeys.push('settings_ai_err_url');
        }
        if (errors.length) return { ok: false, errors: errors, errorKeys: errorKeys, config: next };
        return { ok: true, errors: [], errorKeys: [], config: next };
    },

    // Persist a validated patch. Invalid input never touches storage, so a
    // typo in Base URL cannot silently erase a good key.
    save: function(patch) {
        var result = this.prepare(patch);
        if (!result.ok) return result;
        try {
            window.localStorage.setItem(this.KEY, JSON.stringify(result.config));
        } catch (e) {
            return { ok: false, errors: ['could not save AI settings'],
                errorKeys: ['settings_ai_err_save'], config: result.config };
        }
        return result;
    },

    clear: function() {
        try { window.localStorage.removeItem(this.KEY); } catch (e) {}
    },

    // Credentials are complete when the endpoint and model are filled. An API
    // key is optional: local gateways (Ollama, llama.cpp, ...) need none, and
    // both model discovery and the request builder work without one.
    isConfigured: function() {
        var c = this.get();
        return !!(c.baseUrl && c.model);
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

    // Append a path without breaking a base URL that carries a query string
    // (some gateways authenticate with "?key=..."). Plain concatenation used
    // to produce ".../v1?key=abc/chat/completions", which never resolves.
    withPath: function(root, path) {
        var s = String(root || '').replace(/\/+$/, '');
        if (typeof URL === 'undefined') return s + '/' + path;
        try {
            var u = new URL(s);
            u.pathname = u.pathname.replace(/\/+$/, '') + '/' + path;
            u.hash = '';
            return u.toString();
        } catch (e) { return s + '/' + path; }
    },

    // Anthropic needs a /v1 suffix unless the gateway URL already has it.
    // Look at the pathname so a trailing query cannot hide an existing /v1.
    anthropicRoot: function(root) {
        var s = String(root || '').replace(/\/+$/, '');
        if (typeof URL !== 'undefined') {
            try {
                var u = new URL(s);
                if (/\/v1\/?$/i.test(u.pathname)) return s;
                u.pathname = u.pathname.replace(/\/+$/, '') + '/v1';
                u.hash = '';
                return u.toString();
            } catch (e) { /* use the string check below */ }
        }
        return /\/v1$/i.test(s) ? s : s + '/v1';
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
            var anthropicRoot = this.anthropicRoot(root);
            var ah = {
                'Content-Type': 'application/json',
                'anthropic-version': '2023-06-01'
            };
            if (key) ah['x-api-key'] = key;
            return {
                method: 'POST',
                url: this.withPath(anthropicRoot, 'messages'),
                headers: ah,
                body: {
                    model: name,
                    max_tokens: 8,
                    messages: [{ role: 'user', content: 'Reply with OK.' }]
                }
            };
        }
        if (p === 'openai-responses') {
            var rh = { 'Content-Type': 'application/json' };
            if (key) rh.Authorization = 'Bearer ' + key;
            return {
                method: 'POST',
                url: this.withPath(root, 'responses'),
                headers: rh,
                body: {
                    model: name,
                    input: 'Reply with OK.',
                    max_output_tokens: 8
                }
            };
        }
        var ch = { 'Content-Type': 'application/json' };
        if (key) ch.Authorization = 'Bearer ' + key;
        return {
            method: 'POST',
            url: this.withPath(root, 'chat/completions'),
            headers: ch,
            body: {
                model: name,
                max_tokens: 8,
                messages: [{ role: 'user', content: 'Reply with OK.' }]
            }
        };
    },

    // Build a generation request with caller-supplied messages. Kept separate
    // from the fixed health probe so the probe's contract cannot drift when the
    // rule generator needs a longer prompt and a larger token cap.
    buildGenerationRequest: function(provider, baseUrl, apiKey, model, messages, options) {
        var p = this.PROVIDERS.indexOf(provider) !== -1 ? provider : 'openai-compatible';
        var root = String(baseUrl || '').replace(/\/+$/, '');
        var key = String(apiKey || '');
        var name = String(model || '');
        var opts = options || {};
        var max = Number(opts.maxTokens) > 0 ? Math.min(Number(opts.maxTokens), 8192) : 2048;
        var arr = Array.isArray(messages) ? messages : [];

        if (p === 'anthropic') {
            var ah = { 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01' };
            if (key) ah['x-api-key'] = key;
            var system = '';
            var msgs = [];
            arr.forEach(function(m) {
                if (m && m.role === 'system') system += String(m.content || '') + '\n';
                else msgs.push(m);
            });
            var body = { model: name, max_tokens: max, messages: msgs };
            if (system.trim()) body.system = system.trim();
            return { method: 'POST', url: this.withPath(this.anthropicRoot(root), 'messages'), headers: ah, body: body };
        }
        if (p === 'openai-responses') {
            var rh = { 'Content-Type': 'application/json' };
            if (key) rh.Authorization = 'Bearer ' + key;
            var input = arr.map(function(m) {
                if (!m) return '';
                return m.role ? (m.role + ': ' + String(m.content || '')) : String(m.content || '');
            }).join('\n');
            return {
                method: 'POST',
                url: this.withPath(root, 'responses'),
                headers: rh,
                body: { model: name, input: input, max_output_tokens: max }
            };
        }
        var ch = { 'Content-Type': 'application/json' };
        if (key) ch.Authorization = 'Bearer ' + key;
        var body = { model: name, max_tokens: max, messages: arr };
        // Optional reasoning hint (e.g. OpenRouter's low-effort mode) keeps a
        // reasoning model from spending the whole budget before emitting text.
        if (opts.reasoning) body.reasoning = opts.reasoning;
        return {
            method: 'POST',
            url: this.withPath(root, 'chat/completions'),
            headers: ch,
            body: body
        };
    },

    // Model discovery uses the same three formats but a GET /models endpoint.
    // Gateways without it simply leave the Model field editable by hand.
    buildModelsRequest: function(provider, baseUrl, apiKey) {
        var root = String(baseUrl || '').replace(/\/+$/, '');
        var key = String(apiKey || '');
        var p = this.PROVIDERS.indexOf(provider) !== -1 ? provider : 'openai-compatible';
        if (p === 'anthropic') {
            var ar = this.anthropicRoot(root);
            var ah = { 'anthropic-version': '2023-06-01' };
            if (key) ah['x-api-key'] = key;
            return { url: this.withPath(ar, 'models'), method: 'GET', headers: ah };
        }
        var oh = {};
        if (key) oh.Authorization = 'Bearer ' + key;
        return { url: this.withPath(root, 'models'), method: 'GET', headers: oh };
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
                    cur.direct ? (Number(req.timeoutMs) > 0 ? Number(req.timeoutMs) : 15000) : 30000) : null;
                var hasBody = req.body !== undefined;
                // A request with a body must never fall back to GET: the
                // browser rejects it before the network call is even made.
                var opts = { method: req.method || (hasBody ? 'POST' : 'GET'), headers: req.headers || {} };
                if (hasBody) {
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
