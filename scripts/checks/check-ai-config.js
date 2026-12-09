// AI configuration checks (run with node)
// Usage: node scripts/checks/check-ai-config.js
//
// Phase 1 of the AI-assisted rule source feature: a Basic-settings config
// centre, a connection test, and a guarantee that the API key never leaks
// into a backup export. These checks run the real AIConfig module in a VM so
// they exercise behaviour, not just source-text patterns.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(root, rel));
let failed = 0;
function check(cond, msg) {
    if (!cond) { failed++; console.log('FAIL ' + msg); }
}

const aiPath = path.join(root, 'js', 'ai-config.js');
const html = read('index.html');
const js = read('js/index.js');
const sw = read('sw.js');
const en = read('js/translations.js');
const workflow = read('.github/workflows/checks.yml');

// --- 1. Module wiring -------------------------------------------------------
check(exists('js/ai-config.js'), 'js/ai-config.js is missing');
check(/<script src="js\/ai-config\.js"><\/script>/.test(html),
    'index.html must load js/ai-config.js');
check(html.indexOf('js/ai-config.js') < html.indexOf('js/index.js'),
    'ai-config.js must load before index.js (SettingsModal reads it on init)');
check(/\/js\/ai-config\.js/.test(sw), 'sw.js must precache js/ai-config.js');
check(/check-ai-config\.js/.test(workflow),
    '.github/workflows/checks.yml must register check-ai-config.js');

// --- 2. Real module behaviour ----------------------------------------------
const store = {};
let AIConfig = null;
let sandbox;
if (exists('js/ai-config.js')) {
    sandbox = {
        console: console,
        URL: URL,
        module: { exports: {} },
        window: {
            localStorage: {
                getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
                setItem: (k, v) => { store[k] = String(v); },
                removeItem: (k) => { delete store[k]; }
            }
        }
    };
    vm.runInNewContext(read('js/ai-config.js'), sandbox, { filename: 'ai-config.js' });
    AIConfig = sandbox.module.exports.AIConfig;
}

if (AIConfig) {
    check(AIConfig.KEY === 'ewtv-ai-config', 'AIConfig.KEY must be ewtv-ai-config');
    const initial = AIConfig.get();
    check(initial && initial.enabled === false && initial.provider === 'openai-compatible' &&
          initial.baseUrl === '' && initial.apiKey === '' && initial.model === '',
        'get() must return the documented defaults when nothing is saved');
    check(AIConfig.isConfigured() === false,
        'isConfigured() must be false with empty settings');

    const saved = AIConfig.save({
        enabled: true, provider: 'anthropic',
        baseUrl: '  https://api.example.com/v1/  ',
        apiKey: '  sk-secret-value-1234  ', model: '  deepseek-chat  '
    });
    check(saved.ok === true, 'save() must accept a complete valid config');
    check(saved.config.baseUrl === 'https://api.example.com/v1/' &&
          saved.config.apiKey === 'sk-secret-value-1234' &&
          saved.config.model === 'deepseek-chat',
        'save() must trim every text field');
    check(AIConfig.get().enabled === true && AIConfig.get().provider === 'anthropic',
        'get() must round-trip saved values');
    check(AIConfig.isConfigured() === true,
        'isConfigured() must be true when baseUrl, apiKey and model are all set');

    const masked = AIConfig.maskKey('sk-secret-value-1234');
    check(masked.indexOf('sk-secret-value-1234') === -1,
        'maskKey() must not expose the full key');
    check(masked.indexOf('1234') !== -1 && masked.indexOf('****') !== -1,
        'maskKey() must keep a short suffix and hide the middle');
    check(AIConfig.maskKey('abc') === '****',
        'maskKey() must fully hide very short keys');
    const badUrl = AIConfig.save({ baseUrl: 'javascript:alert(1)' });
    check(badUrl.ok === false && /http/i.test(badUrl.errors.join(' ')),
        'save() must reject non-http(s) base URLs');
    check(AIConfig.get().baseUrl === 'https://api.example.com/v1/',
        'a rejected save must not overwrite the stored config');

    const badProvider = AIConfig.save({ provider: 'not-a-provider' });
    check(badProvider.ok === true && badProvider.config.provider === 'openai-compatible',
        'unknown providers must fall back to openai-compatible');

    // Exactly three wire formats are supported, each with its own endpoint,
    // auth header and request body shape.
    check(AIConfig.PROVIDERS.length === 3 &&
          AIConfig.PROVIDERS.join(',') === 'openai-compatible,openai-responses,anthropic',
        'AIConfig.PROVIDERS must expose exactly the three supported formats');
    check(typeof AIConfig.buildRequest === 'function', 'AIConfig.buildRequest must exist');
    if (typeof AIConfig.buildRequest === 'function') {
    const base = 'https://gateway.example/v1/';
    const oc = AIConfig.buildRequest('openai-compatible', base, 'k-1', 'm-1');
    check(oc.url === 'https://gateway.example/v1/chat/completions' &&
          oc.headers.Authorization === 'Bearer k-1' &&
          Array.isArray(oc.body.messages) && oc.body.max_tokens === 8,
        'OpenAI Compatible must POST /chat/completions with Bearer auth');
    const or = AIConfig.buildRequest('openai-responses', base, 'k-2', 'm-2');
    check(or.url === 'https://gateway.example/v1/responses' &&
          or.headers.Authorization === 'Bearer k-2' &&
          typeof or.body.input === 'string' && or.body.max_output_tokens === 8 &&
          or.body.messages === undefined,
        'OpenAI Responses must POST /responses with input/max_output_tokens');
    const an = AIConfig.buildRequest('anthropic', 'https://api.anthropic.com', 'k-3', 'm-3');
    check(an.url === 'https://api.anthropic.com/v1/messages' &&
          an.headers['x-api-key'] === 'k-3' && !!an.headers['anthropic-version'] &&
          !an.headers.Authorization && Array.isArray(an.body.messages),
        'Anthropic Messages must POST /v1/messages with x-api-key');
    const an2 = AIConfig.buildRequest('anthropic', 'https://gw.example/v1/', 'k', 'm');
    check(an2.url === 'https://gw.example/v1/messages',
        'anthropic must not duplicate /v1 when baseUrl already includes it');
    const fallback = AIConfig.buildRequest('bogus', base, 'k', 'm');
    check(fallback.url === oc.url, 'unknown provider must use the OpenAI Compatible format');
    // A gateway may authenticate with a query parameter. The endpoint path
    // belongs before the query, not inside it, for all three wire formats.
    const q = 'https://gw.example/v1?key=abc';
    check(AIConfig.buildRequest('openai-compatible', q, 'k', 'm').url ===
          'https://gw.example/v1/chat/completions?key=abc' &&
          AIConfig.buildRequest('openai-responses', q, 'k', 'm').url ===
          'https://gw.example/v1/responses?key=abc' &&
          AIConfig.buildRequest('anthropic', 'https://api.anthropic.com/v1?key=abc', 'k', 'm').url ===
          'https://api.anthropic.com/v1/messages?key=abc',
        'endpoint paths must be appended before a Base URL query string');
    const an3 = AIConfig.buildRequest('anthropic', 'https://gw.example/?v=1', 'k', 'm');
    check(an3.url === 'https://gw.example/v1/messages?v=1',
        'anthropic must add /v1 even when the query contains v=1');
    check(oc.method === 'POST' && or.method === 'POST' && an.method === 'POST',
        'health requests carry a JSON body and must use POST, never GET with body');
    // Generation needs its own request builder: the health probe's fixed
    // "Reply with OK." body must not be reused for rule generation.
    check(typeof AIConfig.buildGenerationRequest === 'function',
        'AIConfig.buildGenerationRequest must exist for AI rule generation');
    if (typeof AIConfig.buildGenerationRequest === 'function') {
        const msgs = [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }];
        const g1 = AIConfig.buildGenerationRequest('openai-compatible', base, 'k', 'm', msgs, { maxTokens: 64 });
        check(g1.url === oc.url && g1.body.max_tokens === 64 &&
              g1.body.messages.length === 2 && g1.headers.Authorization === 'Bearer k',
            'OpenAI Compatible generation must send custom messages and max_tokens');
        const g2 = AIConfig.buildGenerationRequest('openai-responses', base, 'k', 'm', msgs, { maxTokens: 64 });
        check(g2.url === or.url && g2.body.max_output_tokens === 64 &&
              /system: S/.test(g2.body.input) && /user: U/.test(g2.body.input),
            'OpenAI Responses generation must flatten messages into input');
        const g3 = AIConfig.buildGenerationRequest('anthropic', 'https://api.anthropic.com', 'k', 'm', msgs, { maxTokens: 64 });
        check(g3.url === an.url && g3.body.system === 'S' &&
              g3.body.messages.length === 1 && g3.body.messages[0].role === 'user' &&
              g3.body.max_tokens === 64,
            'Anthropic generation must split the system message and cap tokens');
        const g4 = AIConfig.buildGenerationRequest('openai-compatible', base, '', 'm', msgs);
        check(g4.headers.Authorization === undefined && g4.body.max_tokens === 2048,
            'generation must omit empty auth headers and use a bounded default token cap');
        const g5 = AIConfig.buildGenerationRequest('openai-compatible', base, 'k', 'm', msgs,
            { maxTokens: 8192, reasoning: { effort: 'low' } });
        check(g5.body.max_tokens === 8192 && g5.body.reasoning.effort === 'low',
            'generation must pass an optional low-reasoning hint to reasoning models');
        check(g1.method === 'POST' && g2.method === 'POST' && g3.method === 'POST',
            'all generation requests must use POST: browsers reject GET with a body');
    }
    check(typeof AIConfig.buildModelsRequest === 'function',
        'AIConfig.buildModelsRequest must exist for model discovery');
    if (typeof AIConfig.buildModelsRequest === 'function') {
        const m1 = AIConfig.buildModelsRequest('openai-compatible', base, 'mk');
        check(m1.url === 'https://gateway.example/v1/models' &&
              m1.method === 'GET' && m1.headers.Authorization === 'Bearer mk',
            'OpenAI formats must list models from GET /models with Bearer auth');
        const m2 = AIConfig.buildModelsRequest('openai-responses', base, 'mk');
        check(m2.url === 'https://gateway.example/v1/models' && m2.method === 'GET',
            'OpenAI Responses must also list models from GET /models');
        const m3 = AIConfig.buildModelsRequest('anthropic', 'https://api.anthropic.com', 'mk');
        check(m3.url === 'https://api.anthropic.com/v1/models' &&
              m3.headers['x-api-key'] === 'mk' && !m3.headers.Authorization,
            'Anthropic must list models from GET /v1/models with x-api-key');
        const m4 = AIConfig.buildModelsRequest('openai-compatible', base, '');
        check(m4.headers.Authorization === undefined,
            'model discovery must work without an API key for local gateways');
    }
    }

    AIConfig.clear();
    check(AIConfig.get().enabled === false && AIConfig.get().apiKey === '',
        'clear() must restore the defaults');
    store[AIConfig.KEY] = '{broken json';
    check(AIConfig.get().enabled === false,
        'corrupted storage must fall back to defaults instead of throwing');

    // Validation without persistence: the connection test must not write a
    // key the user never clicked Save for.
    AIConfig.clear();
    const beforeProbe = store[AIConfig.KEY];
    const probe = AIConfig.prepare({ apiKey: 'probe-only-key',
        baseUrl: 'https://api.example.com/v1', model: 'm1' });
    check(probe.ok === true && probe.config.apiKey === 'probe-only-key' &&
          store[AIConfig.KEY] === beforeProbe,
        'prepare() must validate a probe without touching storage');

    // Backup safety: sanitize the snapshot BEFORE it is written to the file.
    AIConfig.save({ apiKey: 'sk-do-not-export', baseUrl: 'https://api.example.com/v1',
        model: 'gpt-4o-mini', enabled: true });
    const raw = store[AIConfig.KEY];
    const snapshot = {
        'fav_123': 'keep me',
        'settings_language': 'zh-CN',
        [AIConfig.KEY]: raw
    };
    const safe = AIConfig.sanitizeForBackup(snapshot);
    check(safe['fav_123'] === 'keep me' && safe['settings_language'] === 'zh-CN',
        'sanitizeForBackup() must leave unrelated backup entries untouched');
    const safeCfg = JSON.parse(safe[AIConfig.KEY]);
    check(safeCfg.apiKey === '', 'sanitizeForBackup() must blank out apiKey');
    check(safeCfg.baseUrl === 'https://api.example.com/v1' && safeCfg.model === 'gpt-4o-mini' &&
          safeCfg.enabled === true,
        'sanitizeForBackup() must keep the rest of the AI config');
    check(JSON.stringify(safe).indexOf('sk-do-not-export') === -1,
        'no API key may survive anywhere in a sanitized backup');
    check(store[AIConfig.KEY] === raw,
        'sanitizeForBackup() must not mutate the live config');
    const broken = AIConfig.sanitizeForBackup({ [AIConfig.KEY]: '{broken' });
    check(!Object.prototype.hasOwnProperty.call(broken, AIConfig.KEY),
        'a corrupt AI config must be dropped from the backup');

    // A local gateway (Ollama / llama.cpp) has no key. It must still count as
    // configured, and requests must not send empty auth headers that some
    // gateways reject with 401.
    store[AIConfig.KEY] = JSON.stringify({ enabled: true, provider: 'openai-compatible',
        baseUrl: 'http://localhost:11434/v1', apiKey: '', model: 'llama3' });
    check(AIConfig.isConfigured() === true,
        'isConfigured() must accept a local gateway without an API key');
    const noKeyChat = AIConfig.buildRequest('openai-compatible', 'http://localhost:11434/v1', '', 'm');
    const noKeyOr = AIConfig.buildRequest('openai-responses', 'http://localhost:11434/v1', '', 'm');
    const noKeyAn = AIConfig.buildRequest('anthropic', 'http://localhost:11434/v1', '', 'm');
    check(noKeyChat.headers.Authorization === undefined &&
          noKeyOr.headers.Authorization === undefined &&
          noKeyAn.headers['x-api-key'] === undefined,
        'no key must mean no empty Authorization / x-api-key header');
    store[AIConfig.KEY] = raw;

    // The export path must actually call the sanitiser.
    const exp = (js.match(/exportData:\s*function[\s\S]*?\n    \},/) || [''])[0];
    check(/AIConfig\.sanitizeForBackup\(data\)/.test(exp),
        'exportData() must sanitise the localStorage snapshot before writing it');
}
// --- 3. Basic settings UI --------------------------------------------------
[
    'ai-config-panel', 'ai-config-enabled', 'ai-config-provider',
    'ai-config-base-url', 'ai-config-api-key', 'ai-config-model',
    'ai-config-test', 'ai-config-save', 'ai-config-message',
    'ai-config-model-list'
].forEach((id) => {
    check(html.indexOf('id="' + id + '"') !== -1,
        'index.html Basic settings must provide #' + id);
});
check(!/id="ai-config-fetch-models"/.test(html),
    'model discovery must be automatic, not a manual Fetch models button');
check(/data-page="basic"[\s\S]*?id="ai-config-panel"/.test(html),
    'the AI config panel must live inside the Basic settings page');
check(/id="ai-config-api-key"[^>]*type="password"/.test(html),
    'the API key input must be type="password"');
check(/id="ai-config-fields"[^>]*\bhidden\b/.test(html),
    'AI fields must start collapsed until the assistant is enabled');
const fieldsBlock = (html.match(/id="ai-config-fields"[\s\S]*?\n                <\/div>/) || [''])[0];
check((fieldsBlock.match(/data-subitem="1"/g) || []).length >= 5,
    'AI field rows must be marked as sub-items so the Basic badge stays at 3');
check(/settings-item:not\(\[data-subitem\]\)/.test(js),
    'nav badge counting must exclude AI sub-items');
const providerSelect = (html.match(/<select id="ai-config-provider"[\s\S]*?<\/select>/) || [''])[0];
['openai-compatible', 'openai-responses', 'anthropic'].forEach((v) => {
    check(providerSelect.indexOf('value="' + v + '"') !== -1,
        'provider selector must offer ' + v);
});
check(providerSelect.split(/<option\b/g).length - 1 === 3,
    'provider selector must offer exactly three formats');
check(!/settings_ai_provider_custom/.test(providerSelect),
    'the old Custom provider option must be removed');



// index.js defines several bindEvents() methods (ProxySettings, SourceSettings,
// SettingsModal). Scope the extraction to SettingsModal before looking.
const settingsModalSrc = js.slice(js.indexOf('const SettingsModal = {'));
const bind = (settingsModalSrc.match(/bindEvents:\s*function[\s\S]*?\n    \},/) || [''])[0];
['syncAIConfig', 'saveAIConfig', 'testAIConnection', 'fetchAIModels'].forEach((fn) => {
    check(new RegExp(fn + ':\\s*function').test(js),
        'SettingsModal must implement ' + fn);
});
check(/ai-config-test'/.test(bind) && /ai-config-save'/.test(bind) &&
      /ai-config-enabled'/.test(bind),
    'SettingsModal.bindEvents() must wire the AI test, save and enable controls');
check(/ai-config-base-url'/.test(bind) && /fetchAIModels\(\)/.test(bind) &&
      /setTimeout/.test(bind),
    'changing Base URL must automatically trigger debounced model discovery');
const tcSrc = (js.match(/testAIConnection:\s*function[\s\S]*?\n    \},/) || [''])[0];
check(/settings_ai_cors_note/.test(tcSrc),
    'a CORS/preflight failure must point at the self-hosted gateway hint');

// --- 4. i18n ---------------------------------------------------------------
const aiI18nKeys = [
    'settings_ai_title', 'settings_ai_desc', 'settings_ai_enable',
    'settings_ai_provider', 'settings_ai_base_url', 'settings_ai_api_key',
    'settings_ai_model', 'settings_ai_test', 'settings_ai_testing',
    'settings_ai_test_ok', 'settings_ai_test_fail', 'settings_ai_saved',
    'settings_ai_invalid', 'settings_ai_security_note', 'settings_ai_cors_note',
    'settings_ai_save', 'settings_ai_missing',
    'settings_ai_provider_openai_compatible', 'settings_ai_provider_openai_responses',
    'settings_ai_provider_anthropic', 'settings_ai_base_url_placeholder',
    'settings_ai_model_placeholder', 'settings_ai_err_url', 'settings_ai_err_save'
];
aiI18nKeys.forEach((key) => {
    check(new RegExp('\\b' + key + ':\\s*"').test(en),
        'js/translations.js is missing ' + key);
});
// Every AI key must be part of the locale backfill tool, or newly added copy
// would stay English in the 93 machine-translated languages forever.
const tool = read('scripts/tools/translate-locales.js');
aiI18nKeys.forEach((key) => {
    check(tool.indexOf("'" + key + "'") !== -1,
        'translate-locales.js must backfill ' + key);
});
// Static labels: every visible string inside the AI panel must be a dictionary
// reference, including the three provider options and the two example values.
const aiPanel = html.slice(html.indexOf('<!-- AI assistant:'), html.indexOf('<!-- Advanced Page -->'));
check(aiPanel.length > 0, 'AI settings panel markers are missing from index.html');
const aiOptionTags = aiPanel.match(/<option\b[^>]*>/g) || [];
check(aiOptionTags.length === 3 && aiOptionTags.every((t) => /data-i18n="settings_ai_provider_/.test(t)),
    'every AI provider option must be localized with data-i18n');
['ai-config-base-url', 'ai-config-model'].forEach((id) => {
    const tag = (aiPanel.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>')) || [''])[0];
    check(/data-i18n-placeholder="settings_ai_/.test(tag),
        '#' + id + ' example value must be localized with data-i18n-placeholder');
});
const aiRefs = [];
let refMatch;
const refRe = /data-i18n(?:-placeholder|-aria-label)?="(settings_ai_[a-z_]+)"/g;
while ((refMatch = refRe.exec(aiPanel)) !== null) aiRefs.push(refMatch[1]);
check(aiRefs.length >= 10, 'AI panel must use shared dictionary keys for its static copy');
aiRefs.forEach((key) => {
    check(aiI18nKeys.indexOf(key) !== -1, 'AI panel references unknown dictionary key ' + key);
});
// Dynamic status text must go through t(), never a hardcoded English string.
const aiMethods = ['syncAIConfig', 'saveAIConfig', 'testAIConnection', 'fetchAIModels']
    .map((name) => (js.match(new RegExp(name + ':\\s*function[\\s\\S]*?\\n    \\},')) || [''])[0])
    .join('\n');
check(aiMethods.length > 0 && /ProxySettings\.t\(/.test(aiMethods),
    'AI settings methods must translate their messages through ProxySettings.t()');
check(/fields\.hidden\s*=/.test(aiMethods),
    'syncAIConfig must collapse/expand the AI fields with the switch');
const fmSrc = (js.match(/fetchAIModels:\s*function[\s\S]*?\n    \},/) || [''])[0];
check(fmSrc.length > 0 && !/AIConfig\.save\(/.test(fmSrc),
    'automatic model discovery must not persist a half-typed config');
check(!/aiConfigMessage\(/.test(fmSrc),
    'automatic model discovery must fail silently when the gateway is unreachable');
check(/AIConfig\.get\(\)/.test(fmSrc) && /savedCfg\.apiKey/.test(fmSrc),
    'model discovery must reuse the saved key when the password field is empty');
check(fmSrc.indexOf('_aiModelsSeq') < fmSrc.indexOf('isValidUrl'),
    'invalid input must invalidate in-flight discovery before returning');
check(/ai-config-provider'/.test(bind) && /addEventListener\('change', scheduleAIModels\)/.test(bind),
    'changing the protocol must re-run model discovery');
check((tcSrc.match(/_aiTestSeq/g) || []).length >= 3,
    'testAIConnection must ignore stale probe responses');
check(/oldList\.innerHTML = ''/.test(fmSrc),
    'model discovery must drop suggestions from a previous gateway');
check(/resp\.text\(\)/.test(tcSrc),
    'connection test must accept a gateway that answers with plain text');
check(/AIConfig\.prepare\(patch\)/.test(tcSrc) && !/AIConfig\.save\(/.test(tcSrc),
    'connection test must validate without persisting the credentials');
check(!/!cfg\.baseUrl \|\| !cfg\.apiKey/.test(tcSrc),
    'connection test must not require an API key for local gateways');
['ai-config-provider', 'ai-config-base-url', 'ai-config-api-key', 'ai-config-model'].forEach((id) => {
    const tag = (html.match(new RegExp('<(?:input|select)[^>]*id="' + id + '"[^>]*>')) || [''])[0];
    check(/aria-label="[^"]+"[^>]*data-i18n-aria-label="settings_ai_/.test(tag),
        '#' + id + ' must have a localized accessible name');
});
check(!/ErrorToast\.show\('/.test(aiMethods),
    'AI settings methods must not show hardcoded English toasts');
// Validation errors come from AIConfig as stable keys; the visible text must
// follow the UI language instead of showing the module's English fallback.
const aiSrc = read('js/ai-config.js');
check(/errorKeys\.push\('settings_ai_err_url'\)/.test(aiSrc) &&
      /errorKeys: \['settings_ai_err_save'\]/.test(aiSrc),
    'AIConfig.save() must attach i18n keys to validation errors');
const errText = (js.match(/aiErrorText:\s*function[\s\S]*?\n    \},/) || [''])[0];
check(/ProxySettings\.t\(k, k\)/.test(errText),
    'aiErrorText() must translate every error key through ProxySettings.t()');
check((aiMethods.match(/aiInvalidMessage\(/g) || []).length >= 2,
    'both AI save and connection-test paths must use aiInvalidMessage()');
// Dynamic status copy is rebuilt through a stored recipe: applyTranslation()
// only sees static attributes, so a language switch would otherwise leave the
// last AI result in the previous language.
check(/setAIMessage:\s*function/.test(js) && /retranslateAIMessage:\s*function/.test(js),
    'SettingsModal must keep a rebuildable AI message');
check(/retranslateAIMessage\(\)/.test(read('js/translator.js')),
    'translator.js must rebuild the AI status line on a language switch');
check(!/aiConfigMessage\(ProxySettings\.t/.test(aiMethods),
    'AI methods must use setAIMessage() so status text can be retranslated');
// The switch is independent of the endpoint form: a half-typed or invalid Base
// URL must never block enabling/disabling, nor be silently persisted.
check(/saveAIEnabled\(aiEnabled\.checked\)/.test(bind),
    'the AI switch must call saveAIEnabled() instead of revalidating the form');
check(/AIConfig\.save\(\{ enabled: !!enabled \}\)/.test(js),
    'saveAIEnabled() must persist only the enable flag');

// --- 5. ProxyConfig failover ------------------------------------------------
check(typeof AIConfig.fetch === 'function',
    'AIConfig must expose a proxy-aware fetch helper');
check(!/never through a public CORS proxy/.test(js) &&
      !/never sent to a CORS proxy|Only OpenAI-compatible chat endpoints/.test(read('js/ai-config.js')),
    'AI config comments must accurately describe proxy failover and all three protocols');
check(/AIConfig\.fetch\(/.test(tcSrc),
    'connection test must use the proxy-aware AI fetch');
check(/AIConfig\.fetch\(/.test(fmSrc),
    'model discovery must use the proxy-aware AI fetch');

// Real behaviour: a direct CORS failure must fall back to ProxyConfig entries.
const proxyCalls = [];
const proxySandbox = {
    console: console,
    module: { exports: {} },
    window: { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } },
    ProxyConfig: {
        getProxies: () => [
            'https://p1.example/?url=',
            { prefix: 'https://p2.example/', raw: true }
        ]
    },
    AbortController: function() { this.signal = {}; this.abort = function() {}; },
    timeouts: [],
    setTimeout: (fn, ms) => { proxySandbox.timeouts.push(ms); return 1; },
    clearTimeout: () => {},
    fetch: function(url, opts) {
        proxyCalls.push({ url: url, opts: opts });
        if (proxyCalls.length === 1) return Promise.reject(new TypeError('blocked by CORS'));
        return Promise.resolve({
            ok: true, status: 200,
            json: () => Promise.resolve({ data: [{ id: 'm1' }] })
        });
    }
};
vm.runInNewContext(read('js/ai-config.js'), proxySandbox, { filename: 'ai-config-proxy.js' });
const ProxyAI = proxySandbox.module.exports.AIConfig;

// Exhausted failover must preserve the original error so the UI can tell a
// CORS/preflight failure from a bad key (HTTP 401).
const failSandbox = {
    console: console,
    module: { exports: {} },
    window: { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } },
    ProxyConfig: { getProxies: () => [] },
    AbortController: function() { this.signal = {}; this.abort = function() {}; },
    setTimeout: () => 1,
    clearTimeout: () => {},
    fetch: () => Promise.reject(new TypeError('blocked by CORS'))
};
vm.runInNewContext(read('js/ai-config.js'), failSandbox, { filename: 'ai-config-fail.js' });
const FailAI = failSandbox.module.exports.AIConfig;

async function runProxyTests() {
    if (typeof ProxyAI.fetch !== 'function') return;
    const req = {
        url: 'https://opencode.ai/inference/go/models',
        method: 'GET', headers: { 'x-test': '1' }
    };
    const result = await ProxyAI.fetch(req, (r) => r.json());
    check(proxyCalls.length === 2,
        'a direct CORS failure must fall back to the ProxyConfig pool');
    check(proxyCalls[1].url === 'https://p1.example/?url=' + encodeURIComponent(req.url),
        'proxy entries must wrap the target with encodeURIComponent');
    check(result && result.data && result.data[0].id === 'm1',
        'the first usable proxy response must be returned');

    let caught = null;
    try {
        await FailAI.fetch({ url: 'https://x.test/models', method: 'GET' }, (r) => r.json());
    } catch (e) { caught = e; }
    check(caught && caught.name === 'TypeError' && /CORS/.test(String(caught.message)),
        'a CORS TypeError must survive failover exhaustion so the UI can explain it');

    // Regression: a body without an explicit method must still be POST. The
    // browser used to reject it as "GET/HEAD method cannot have body".
    const bodyReq = { url: 'https://x.test/v1/chat/completions', body: { model: 'm' } };
    await ProxyAI.fetch(bodyReq, (r) => r.json());
    check(proxyCalls[2] && proxyCalls[2].opts.method === 'POST' &&
          proxyCalls[2].opts.body === JSON.stringify(bodyReq.body),
        'a request with a body must fall back to POST instead of GET');

    // Regression: generation requests take 30-90s on free-tier models; the
    // 15s default used to abort them and hand the request to CORS proxies.
    proxySandbox.timeouts.length = 0;
    await ProxyAI.fetch({ url: 'https://x.test/v1/chat/completions', method: 'POST',
        headers: {}, body: '{}' }, (r) => r.json());
    check(proxySandbox.timeouts[0] === 15000,
        'default direct timeout must stay at 15s for probes and model discovery');
    proxySandbox.timeouts.length = 0;
    await ProxyAI.fetch({ url: 'https://x.test/v1/chat/completions', method: 'POST',
        headers: {}, body: '{}', timeoutMs: 120000 }, (r) => r.json());
    check(proxySandbox.timeouts[0] === 120000,
        'req.timeoutMs must extend the direct attempt for generation requests');
}

runProxyTests().then(function() {
    if (failed) {
        console.log(failed + ' AI config check(s) FAILED');
        process.exit(1);
    }
    console.log('AI config checks: ALL OK');
});
