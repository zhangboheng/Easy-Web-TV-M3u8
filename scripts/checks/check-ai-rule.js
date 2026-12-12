// AI rule generator checks (run with node)
// Usage: node scripts/checks/check-ai-rule.js
// The generator is the bridge between AI Assistant and rule sources. These
// checks run the real module in a VM with mocked page/AI/engine calls so a
// bad prompt, a leaked key or a skipped validation fails CI.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(root, rel));
let failed = 0;
function check(cond, msg) { if (!cond) { failed++; console.log('FAIL ' + msg); } }

const files = ['js/ai-config.js', 'js/rule-sources.js', 'js/rule-engine.js', 'js/ai-rule-generator.js'];
files.forEach((f) => check(exists(f), f + ' is missing'));
check(/req\.timeoutMs = 120000/.test(read('js/ai-rule-generator.js')),
    'generation requests must use a 120s direct timeout for slow models');
check(/comic\|novel\|video\|music\|adult/.test(read('js/ai-rule-generator.js')) &&
      /For kind=adult/.test(read('js/ai-rule-generator.js')) &&
      /KINDS: \['comic', 'novel', 'video', 'music', 'adult'\]/.test(read('js/rule-sources.js')),
    'AI rule generation must offer and describe the adult-video rule kind');

const store = {
    'ewtv-ai-config': JSON.stringify({ enabled: true, provider: 'openai-compatible',
        baseUrl: 'https://ai.example/v1', apiKey: 'sk-secret-do-not-leak', model: 'g-1' })
};
const sandbox = {
    console: console, URL: URL, module: { exports: {} },
    window: { localStorage: {
        getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
        setItem: (k, v) => { store[k] = String(v); },
        removeItem: (k) => { delete store[k]; }
    } }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
files.filter(exists).forEach((f) => vm.runInContext(read(f), sandbox, { filename: f }));
vm.runInContext('globalThis.__G = AIRuleGenerator; globalThis.__AI = AIConfig; globalThis.__RE = RuleEngine;', sandbox);
const G = sandbox.__G;
const AI = sandbox.__AI;
const RE = sandbox.__RE;
const lang = 'zh-CN';

const goodRule = {
    name: 'Demo', kind: 'comic', baseUrl: 'https://example.com',
    pages: { list: { url: 'https://example.com/list/{page:1}', item: '.post',
        fields: {
            id: { selector: 'h2 a', function: 'attr', param: 'href' },
            title: { selector: 'h2 a', function: 'text' }
        } } }
};
const html = '<div class="post"><h2><a href="/p/1.html">One</a></h2></div>';

function setup(opts) {
    const o = opts || {};
    const calls = { fetchPage: [], ai: [], test: [] };
    sandbox.fetchWithProxy = function(url) {
        calls.fetchPage.push(url);
        if (o.htmlBy && Object.prototype.hasOwnProperty.call(o.htmlBy, url)) {
            return Promise.resolve(o.htmlBy[url]);
        }
        return o.fetchError ? Promise.reject(new Error(o.fetchError))
            : Promise.resolve(o.html === undefined ? html : o.html);
    };
    AI.fetch = function(req, consume) {
        calls.ai.push(req);
        if (o.aiError) return Promise.reject(new TypeError(o.aiError));
        const text = typeof o.aiText === 'function' ? o.aiText(calls.ai.length) : (o.aiText || '');
        const p = AI.get().provider || 'openai-compatible';
        let raw;
        if (o.raw !== undefined) {
            raw = typeof o.raw === 'function' ? o.raw(calls.ai.length) : o.raw;
        } else if (o.sse) {
            raw = text.split('\n').map(function(chunk) {
                return 'data: ' + JSON.stringify({ choices: [{ delta: { content: chunk } }] });
            }).join('\n') + '\ndata: [DONE]\n\n';
        } else if (p === 'anthropic') {
            raw = JSON.stringify({ content: [{ type: 'text', text: text }] });
        } else if (p === 'openai-responses') {
            raw = JSON.stringify({ output_text: text });
        } else {
            raw = JSON.stringify({ choices: [{ message: { content: text } }] });
        }
        return consume({ text: () => Promise.resolve(raw) });
    };
    RE.test = function(rule) {
        calls.test.push(rule);
        if (o.testThrow) return Promise.reject(new TypeError(o.testThrow));
        return o.testResults && o.testResults.length
            ? Promise.resolve(o.testResults.shift())
            : Promise.resolve({ ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 }] });
    };
    return calls;
}

const wrapped = (rule) => '```json\n' + JSON.stringify({ ok: true, rule: rule, diagnostic: 'ok' }) + '\n```';

async function run() {
    if (!G) { console.log('generator module unavailable'); process.exit(1); }

    // Reasoning models can exhaust their token budget and return a transport
    // envelope with content:null. That envelope must never become a "rule".
    const emptyEnvelope = JSON.stringify({ choices: [{ message: { content: null } }],
        usage: { completion_tokens: 4096 } });
    check(G.responseText('openai-compatible', emptyEnvelope) === '',
        'empty chat-completion content must not fall back to the raw envelope');
    check(G.extractJSON(emptyEnvelope) === null,
        'a provider envelope must never be parsed as a generated rule');
    check(G.extractJSON(JSON.stringify({ ok: true, rule: goodRule })) !== null,
        'a normal wrapped rule must still parse');
    const missingBrace = '{"ok":true,"rule":{"name":"X","pages":{"list":{"url":"https://e.com","item":".a"}}},"diagnostic":"d"}';
    check(G.extractJSON(missingBrace) && G.extractJSON(missingBrace).rule.name === 'X',
        'a rule with one missing closing brace must be repaired before validation');
    const wrappedText = JSON.stringify({ ok: true, rule: goodRule, diagnostic: 'd' });
    check(G.extractJSON('Here:\n' + wrappedText + '\nNote: {done}') !== null,
        'prose after the JSON must not be swallowed by first-{/last-} parsing');
    check(G.extractJSON(JSON.stringify(wrappedText)) !== null,
        'a JSON object returned as a quoted string must still parse');
    check(G.extractJSON(wrappedText.replace(/\}{3}$/, '')) !== null,
        'a rule truncated by several closing braces must be recovered');
    check(G.normalizeCandidate(JSON.stringify(goodRule), 'https://example.com').name === 'Demo',
        'a stringified rule candidate must be parsed before validation');
    const normalized = G.normalizeCandidate({
        name: 'Demo',
        pages: { list: { url: '/list/{page:1}', item: '.post',
            fields: { title: { selector: 'h2', function: 'text', regex: [] } } } },
        categories: [{ name: 'Latest News', url: '/news' }]
    }, 'https://example.com');
    check(normalized.pages.list.url === 'https://example.com/list/{page:1}' &&
          normalized.categories[0].id === 'latest-news-1' &&
          normalized.categories[0].url === 'https://example.com/news' &&
          normalized.pages.list.fields.title.regex === undefined,
        'normalization must resolve URLs, fill category ids and drop unusable regexes');
    const rawPlaceholder = G.normalizeCandidate({
        name: 'Demo',
        pages: { detail: { url: '{idCodeRaw}', item: 'li.mulu', fields: {} } }
    }, 'https://example.com');
    check(rawPlaceholder.pages.detail.url === '{idCodeRaw}',
        'normalization must not resolve whole-URL placeholders against the site base');
    const genSource = read('js/ai-rule-generator.js');
    check(/maxTokens: 8192/.test(genSource) && /reasoning: opts\.lowReasoning/.test(genSource),
        'generation must raise the token cap and retry reasoning models with low effort');
    check(/A rule with only pages\.list is a valid success/.test(genSource) &&
          /Missing detail, content or search/.test(genSource),
        'the prompt must allow list-only rules instead of rejecting partial samples');
    check(genSource.indexOf('Every page must have an absolute http(s) url, a non-empty item') !== -1 &&
          genSource.indexOf('"detail":{"url":"...","item"') !== -1 &&
          genSource.indexOf('"content":{"url":"...","item"') !== -1,
        'the prompt must require an item selector on detail and content pages');
    check(genSource.indexOf('"categories":[{"id":"stable-slug"') !== -1,
        'the prompt must require a stable id for every category');
    check(genSource.indexOf('never use selector, function, param, regex or index as a key') !== -1,
        'the prompt must keep fields as a logical-name map');
    check(genSource.indexOf('regex must be a non-empty string when present') !== -1,
        'the prompt must reject empty or non-string regexes');
    check(genSource.indexOf('Use {idCodeRaw} or {cidCodeRaw}') !== -1 &&
          genSource.indexOf('they are URL-encoded') !== -1,
        'the prompt must explain raw placeholders for absolute ids');
    check(genSource.indexOf('instead of hardcoding this one sample URL') !== -1,
        'refinement must warn against hardcoding the first item URL');


    // Wiring: the module must be loaded, precached, registered in CI and have
    // a localized entry point in the Rule Sources page.
    const html = read('index.html');
    const sw = read('sw.js');
    const workflow = read('.github/workflows/checks.yml');
    const ui = read('js/rule-settings-ui.js');
    const en = read('js/translations.js');
    check(html.indexOf('js/ai-rule-generator.js') !== -1,
        'index.html must load the generator before the settings UI');
    check(html.indexOf('js/ai-rule-generator.js') < html.indexOf('js/rule-settings-ui.js'),
        'the generator must be loaded before RuleSettingsUI');
    check(sw.indexOf("'/js/ai-rule-generator.js'") !== -1,
        'sw.js must precache the generator for offline use');
    check(/check-ai-rule\.js/.test(workflow), 'CI must run the generator checks');
    check(ui.indexOf('data-act="ai-generate"') !== -1 &&
          ui.indexOf('settings_ai_rule_fail_') !== -1,
        'Rule Sources UI must offer generation and localized failures');
    check(ui.indexOf('rule-ai-log') !== -1 && ui.indexOf('data-act="copy-ai-log"') !== -1 &&
          ui.indexOf('aiLogOpen()') !== -1 &&
          ui.indexOf('if (!entries.length) details.open = false;') !== -1 &&
          en.indexOf('settings_ai_rule_log_title:') !== -1 &&
          read('js/locales/zh-CN.js').indexOf('settings_ai_rule_log_title:') !== -1,
        'Rule Sources UI must expose a collapsible, localized generation log');
    check(ui.indexOf('this.aiLogClear();') !== -1 &&
          ui.indexOf('this.aiLogClear();') < ui.indexOf('if (!cfg || !cfg.enabled'),
        'a new generation must clear the previous log before any early exit');
    check(en.indexOf('settings_ai_rule_generate:') !== -1,
        'English source dictionary must define the new UI keys');
    const zh = read('js/locales/zh-CN.js');
    const tool = read('scripts/tools/translate-locales.js');
    G.CODES.forEach(function(code) {
        const key = 'settings_ai_rule_fail_' + code;
        check(en.indexOf(key + ':') !== -1 && zh.indexOf(key + ':') !== -1 &&
              tool.indexOf("'" + key + "'") !== -1,
            key + ' must exist in en, zh-CN and the translation tool');
    });

    // 1. Happy path: page sample -> AI -> validate -> real test -> rule.
    let c = setup({ aiText: wrapped(goodRule) });
    let r = await G.generate('https://example.com/list', 'comic', lang);
    check(r.ok === true && r.rule && r.rule.id && r.count === 3,
        'a valid generated rule must pass validate and RuleEngine.test');
    check(c.fetchPage.length === 1 && c.fetchPage[0] === 'https://example.com/list',
        'the generator must fetch the user-supplied page sample');
    check(c.ai.length === 1 && c.test.length === 1,
        'generation must call the AI once and the rule test once');
    const logEntries = [];
    c = setup({ aiText: wrapped(goodRule) });
    r = await G.generate('https://example.com/list', 'comic', lang,
        function(entry) { logEntries.push(entry); });
    const logSteps = logEntries.map(function(e) { return e.step; });
    check(['page', 'ai', 'parse', 'validate', 'test', 'done'].every(function(s) {
        return logSteps.indexOf(s) !== -1;
    }), 'generation must emit page/AI/parse/validate/test/done progress entries');
    check(logEntries.every(function(e) { return e.text.indexOf('sk-secret-do-not-leak') === -1; }),
        'progress logs must never include the configured API key');
    const prompt = JSON.stringify(c.ai[0].body);
    check(/zh-CN/.test(prompt) && /\{page:1\}/.test(prompt) && /item/.test(prompt),
        'prompt must carry the UI language, placeholders and rule schema');
    check(prompt.indexOf('sk-secret-do-not-leak') === -1 &&
          JSON.stringify(r.rule).indexOf('sk-secret-do-not-leak') === -1,
        'the API key must never appear in the prompt or the generated rule');

    // 2. Page fetch / empty page failures must short-circuit before calling AI.
    const failLogs = [];
    c = setup({ fetchError: 'Failed to fetch' });
    r = await G.generate('https://example.com', 'comic', lang,
        function(entry) { failLogs.push(entry); });
    check(!r.ok && r.code === 'fetch_failed' && c.ai.length === 0,
        'a blocked page fetch must return fetch_failed without calling AI');
    check(failLogs.some(function(e) { return e.step === 'fail'; }),
        'a page fetch failure must appear in the progress log');
    c = setup({ html: '   ' });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'empty_page' && c.ai.length === 0,
        'an empty page must fail before calling AI');

    // 3. Malformed AI output and invalid rules are rejected locally.
    const badLogs = [];
    c = setup({ aiText: 'not json' });
    r = await G.generate('https://example.com', 'comic', lang,
        function(entry) { badLogs.push(entry); });
    check(!r.ok && r.code === 'invalid_json', 'malformed AI output must be invalid_json');
    check(badLogs.some(function(e) { return e.step === 'parse' && /invalid JSON/.test(e.text); }) &&
          badLogs.some(function(e) { return e.step === 'fail'; }),
        'malformed AI output must be visible as parse and fail entries in the log');
    c = setup({ aiText: JSON.stringify({ ok: true, rule: {} }) });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'invalid_rule' && c.test.length === 0 &&
          /name is required/.test(r.detail) && c.ai.length === 2,
        'schema failures must carry their reason, trigger one retry and never be tested');

    // 4. A failed real test is fed back once; a second success must win.
    c = setup({ aiText: wrapped(goodRule), testResults: [
        { ok: false, count: 0, steps: [{ name: 'list', ok: false, error: 'no items' }] },
        { ok: true, count: 2, steps: [{ name: 'list', ok: true, count: 2 }] }
    ] });
    r = await G.generate('https://example.com', 'comic', lang);
    check(r.ok && c.ai.length === 2 && c.test.length === 2,
        'one retry is allowed when the generated rule fails its first test');
    check(/no items/.test(JSON.stringify(c.ai[1].body)),
        'the retry prompt must include the real test failure');

    // 5. Two failures return a stable code, never a partially usable rule.
    c = setup({ aiText: wrapped(goodRule), testResults: [
        { ok: false, count: 0, steps: [{ name: 'list', ok: false, error: 'no items' }] },
        { ok: false, count: 0, steps: [{ name: 'list', ok: false, error: 'no items' }] }
    ] });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'no_items' && !r.rule,
        'a rule that never extracts items must fail with no_items');

    // A page-fetch failure during the rule test is not an AI gateway problem.
    c = setup({ aiText: wrapped(goodRule), testResults: [
        { ok: false, count: 0, steps: [{ name: 'list', ok: false, error: 'Failed to fetch' }] },
        { ok: false, count: 0, steps: [{ name: 'list', ok: false, error: 'Failed to fetch' }] }
    ] });
    r = await G.generate('https://example.com', 'novel', lang);
    check(!r.ok && r.code === 'fetch_failed',
        'a failed page fetch during rule testing must not be reported as CORS');

    // 6. AI-declared failure and bad URLs get stable codes too.
    c = setup({ aiText: JSON.stringify({ ok: false, code: 'unsupported_site', diagnostic: '需要登录' }) });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'unsupported_site' && /需要登录/.test(r.diagnostic),
        'an AI-declared failure must keep its code and language-specific diagnostic');
    c = setup({ aiText: function(n) {
        return n === 1
            ? JSON.stringify({ ok: false, code: 'invalid_rule', diagnostic: '样本缺少详情页' })
            : wrapped(goodRule);
    } });
    r = await G.generate('https://example.com', 'novel', lang);
    check(r.ok && c.ai.length === 2,
        'a model refusal over an incomplete sample must get one corrected retry');
    r = await G.generate('javascript:alert(1)', 'comic', lang);
    check(!r.ok && r.code === 'invalid_url', 'non-http URLs must be rejected before any fetch');

    // 7. A disabled assistant must refuse generation even when configured.
    store['ewtv-ai-config'] = JSON.stringify({ enabled: false, provider: 'openai-compatible',
        baseUrl: 'https://ai.example/v1', apiKey: '', model: 'g-1' });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'ai_not_configured',
        'a disabled AI assistant must not generate a rule');

    // 8. Real gateways wrap the model text; invalid content carries a snippet.
    store['ewtv-ai-config'] = JSON.stringify({ enabled: true, provider: 'openai-responses',
        baseUrl: 'https://ai.example/v1', apiKey: '', model: 'g-1' });
    c = setup({ aiText: wrapped(goodRule) });
    r = await G.generate('https://example.com', 'novel', lang);
    check(r.ok, 'OpenAI Responses output_text must be unwrapped before parsing');
    store['ewtv-ai-config'] = JSON.stringify({ enabled: true, provider: 'anthropic',
        baseUrl: 'https://api.anthropic.com', apiKey: '', model: 'g-1' });
    c = setup({ aiText: wrapped(goodRule) });
    r = await G.generate('https://example.com', 'novel', lang);
    check(r.ok, 'Anthropic text content must be unwrapped before parsing');
    store['ewtv-ai-config'] = JSON.stringify({ enabled: true, provider: 'openai-compatible',
        baseUrl: 'https://ai.example/v1', apiKey: '', model: 'g-1' });
    c = setup({ aiText: wrapped(goodRule), sse: true });
    r = await G.generate('https://example.com', 'novel', lang);
    check(r.ok, 'streamed SSE deltas must be joined before parsing');
    c = setup({ raw: '模型拒绝回答' });
    r = await G.generate('https://example.com', 'novel', lang);
    check(!r.ok && r.code === 'invalid_json' && /模型拒绝回答/.test(r.detail),
        'invalid_json must include a short raw snippet for diagnosis');
    c = setup({ aiError: 'Failed to fetch' });
    r = await G.generate('https://example.com', 'novel', lang);
    check(!r.ok && r.code === 'cors_blocked' && /Failed to fetch/.test(r.detail),
        'a CORS/preflight failure must map to cors_blocked with the real error');

    // 9. Common schema mistakes are fixed locally before validation.
    const relativeRule = { name: 'Relative', kind: 'novel', baseUrl: 'https://example.com',
        pages: { list: { url: '/list/{page:1}', item: '.post',
            fields: { title: { selector: 'h2 a', function: 'text' } } } },
        categories: [] };
    c = setup({ aiText: wrapped(relativeRule) });
    r = await G.generate('https://example.com/', 'novel', lang);
    check(r.ok && r.rule.pages.list.url === 'https://example.com/list/{page:1}' && !r.rule.categories,
        'relative urls and empty categories must be normalized before validation');

    // 10. Failures while reading pages during the local rule test are fetch
    // failures, not AI gateway CORS failures.
    const testFetchFail = { ok: false, error: 'Failed to fetch',
        steps: [{ name: 'detail', ok: false, error: 'Failed to fetch' }] };
    c = setup({ aiText: wrapped(goodRule), testResults: [testFetchFail, Object.assign({}, testFetchFail)] });
    r = await G.generate('https://example.com/', 'novel', lang);
    check(!r.ok && r.code === 'fetch_failed' && /rule test/.test(r.detail),
        'rule test fetch failures must be fetch_failed with a stage prefix');

    // 11. A thrown error inside rule testing must not be blamed on the AI gateway.
    c = setup({ aiText: wrapped(goodRule), testThrow: 'Failed to fetch' });
    r = await G.generate('https://example.com/', 'novel', lang);
    check(!r.ok && r.code === 'fetch_failed' && /rule test/.test(r.detail),
        'a thrown rule test error must be fetch_failed, not cors_blocked');

    // 12. detail/content steps that fail on the live site are refined with a
    //     real detail-page sample before the rule is handed back.
    const detailPageHtml = '<div class="single-content"><img src="https://img.example.com/a.jpg"></div>';
    const firstAttempt = { name: 'D', kind: 'comic', baseUrl: 'https://example.com',
        pages: { list: goodRule.pages.list,
            detail: { url: 'https://example.com/d/{idCode}', item: 'article.post',
                fields: { title: { selector: 'h1', function: 'text' } } } } };
    const refinedRule = { name: 'D', kind: 'comic', baseUrl: 'https://example.com',
        pages: { list: goodRule.pages.list,
            detail: { url: 'https://example.com/d/{idCode}', item: '.single-content',
                fields: { title: { selector: 'h1', function: 'text' } } },
            content: { url: 'https://example.com/d/{idCode}', item: '.single-content img',
                fields: { cover: { selector: 'this', function: 'attr', param: 'src' } } } } };
    c = setup({
        aiText: function(n) { return wrapped(n === 1 ? firstAttempt : refinedRule); },
        testResults: [
            { ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
                { name: 'detail', ok: true, count: 0 }],
              items: [{ id: 'https://example.com/d/x' }] },
            { ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
                { name: 'detail', ok: true, count: 1 }, { name: 'content', ok: true, count: 6 }] }
        ],
        htmlBy: { 'https://example.com/d/x': detailPageHtml }
    });
    r = await G.generate('https://example.com/', 'comic', lang);
    check(r.ok && r.rule.pages.content && r.rule.pages.content.item === '.single-content img',
        'failing detail/content steps must be refined with a real detail-page sample');
    check(c.ai.length === 2 && c.test.length === 2,
        'refinement must make exactly one extra AI call and one extra test');
    check(c.fetchPage.some(function(u) { return u === 'https://example.com/d/x'; }),
        'the detail-page sample must be fetched from the first list item');
    check(r.diagnostic === 'detail pages refined from a real page read',
        'a refined rule must be marked as refined');

    // 12b. A list-only novel rule is upgraded from a real detail-page sample.
    const novelRefined = Object.assign({}, refinedRule, { kind: 'novel' });
    c = setup({
        aiText: function(n) { return wrapped(n === 1 ? goodRule : novelRefined); },
        testResults: [
            { ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 }],
                items: [{ id: 'https://example.com/d/x' }] },
            { ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
                { name: 'detail', ok: true, count: 1 }, { name: 'content', ok: true, count: 6 }] }
        ],
        htmlBy: { 'https://example.com/d/x': detailPageHtml }
    });
    r = await G.generate('https://example.com/', 'novel', lang);
    check(r.ok && r.rule.pages.detail && r.rule.pages.content && c.ai.length === 2,
        'a list-only novel rule must refine detail/content from the first item page');

    // 12c. Single-article full-text pages may refine to content-only (no chapter list).
    const singleArticleRule = { name: 'Single', kind: 'novel', baseUrl: 'https://example.com',
        pages: { list: goodRule.pages.list,
            content: { url: '{idCodeRaw}', item: '.entry-content',
                fields: { title: { selector: 'h1', function: 'text' },
                    text: { selector: '.entry-content', function: 'text' } } } } };
    c = setup({
        aiText: function(n) { return wrapped(n === 1 ? goodRule : singleArticleRule); },
        testResults: [
            { ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 }],
                items: [{ id: 'https://example.com/d/x' }] },
            { ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
                { name: 'content', ok: true, count: 1 }] }
        ],
        htmlBy: { 'https://example.com/d/x': '<div class="entry-content"><p>hello</p></div>' }
    });
    r = await G.generate('https://example.com/', 'novel', lang);
    check(r.ok && !r.rule.pages.detail && r.rule.pages.content && r.rule.pages.content.url === '{idCodeRaw}',
        'single-article full-text pages must accept content-only refinement without inventing detail chapters');
    check(c.ai.length === 2 && c.test.length === 2,
        'content-only refinement must make one extra AI call and one extra test');
    const refinePrompt = JSON.stringify(c.ai[1].body);
    check(/full article body with NO chapter list/i.test(refinePrompt) &&
          /omit pages\.detail/i.test(refinePrompt) &&
          /Never invent a search page/i.test(JSON.stringify(c.ai[0].body)),
        'refinement prompt must allow content-only single articles and must not invent search');

    // 13. When the detail sample cannot be read, the verified list rule is kept.
    c = setup({
        aiText: function(n) { return wrapped(n === 1 ? firstAttempt : refinedRule); },
        testResults: [{ ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
            { name: 'detail', ok: false, error: 'no items' }],
            items: [{ id: 'https://example.com/d/x' }] }],
        htmlBy: { 'https://example.com/d/x': '' }
    });
    const unreadableLogs = [];
    r = await G.generate('https://example.com/', 'comic', lang, function(entry) { unreadableLogs.push(entry); });
    check(r.ok && r.rule.pages.detail.item === 'article.post' && c.ai.length === 1,
        'an unreadable detail sample must keep the verified list-only rule');
    check(unreadableLogs.some(function(e) { return e.key === 'refine_page_failed'; }) &&
          !unreadableLogs.some(function(e) { return e.key === 'refine_unreadable' && /Failed to fetch|empty detail page/i.test(e.text || ''); }),
        'detail-page read failures must be reported as refine_page_failed, not a generic refinement failure');

    // 13b. A refinement AI failure after the detail page was read must not be
    //      mislabeled as "detail page unreadable".
    c = setup({
        aiText: function(n) {
            if (n === 1) return wrapped(firstAttempt);
            throw new Error('Failed to fetch');
        },
        testResults: [{ ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
            { name: 'detail', ok: false, error: 'no items' }],
            items: [{ id: 'https://example.com/d/x' }] }],
        htmlBy: { 'https://example.com/d/x': detailPageHtml }
    });
    const refineAiLogs = [];
    r = await G.generate('https://example.com/', 'comic', lang, function(entry) { refineAiLogs.push(entry); });
    check(r.ok && r.rule.pages.detail.item === 'article.post',
        'a refinement AI failure must keep the verified list-only rule');
    check(refineAiLogs.some(function(e) { return e.key === 'refine_detail_read'; }) &&
          refineAiLogs.some(function(e) { return e.key === 'refine_ai_failed'; }) &&
          !refineAiLogs.some(function(e) { return e.key === 'refine_unreadable'; }),
        'after a detail sample is read, AI failures must be reported as refine_ai_failed');

    // 14. Passing detail/content steps must not trigger a refinement round.
    c = setup({
        aiText: wrapped(refinedRule),
        testResults: [{ ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
            { name: 'detail', ok: true, count: 1 }, { name: 'content', ok: true, count: 6 }] }]
    });
    r = await G.generate('https://example.com/', 'comic', lang);
    check(r.ok && c.ai.length === 1 && c.test.length === 1,
        'passing detail/content steps must not trigger refinement');

    // 15. The generation log and technical diagnostics must be localized, not
    //     hardcoded English in the UI.
    const logKeys = ['page_fetch', 'page_sample', 'ai_request', 'parse_invalid',
        'validate_failed', 'test_ok', 'refine_detail_read', 'refine_page_failed',
        'refine_ai_failed', 'refine_test_failed', 'done_fail'];
    logKeys.forEach(function(k) {
        const full = 'settings_ai_rule_log_' + k;
        check(en.indexOf(full + ':') !== -1 && zh.indexOf(full + ':') !== -1,
            full + ' must exist in en and zh-CN');
    });
    (en.match(/^\s{8}[A-Za-z0-9_]+:/gm) || []).map(function(line) {
        return line.trim().replace(/:$/, '');
    }).filter(function(key) {
        return /^settings_ai_(rule_log_|diag_|test_failed|rule_generator)|^rule_step_/.test(key);
    }).forEach(function(key) {
        if (key === 'settings_ai_rule_log_title' || key === 'settings_ai_rule_log_copy' ||
            key === 'settings_ai_rule_log_copied') return;
        check(tool.indexOf("'" + key + "'") !== -1,
            key + ' must be registered in the translation tool');
    });
    ['settings_ai_rule_log_step_page', 'settings_ai_rule_log_step_done',
        'settings_ai_diag_name', 'settings_ai_diag_pages_list',
        'settings_ai_diag_rule_test', 'rule_step_detail', 'settings_ai_test_failed',
        'settings_ai_rule_generator_unavailable'].forEach(function(key) {
        check(en.indexOf(key + ':') !== -1 && zh.indexOf(key + ':') !== -1,
            key + ' must exist in en and zh-CN');
    });
    check(/self\.log\(onLog, 'page', 'page_fetch'/.test(genSource) &&
          /self\.log\(onLog, 'test', res && res\.ok \? 'test_ok'/.test(genSource),
        'generation progress must emit stable localization keys');
    check(ui.indexOf("self.t('settings_ai_rule_log_step_'") !== -1 &&
          ui.indexOf("self.t('settings_ai_rule_log_'") !== -1 &&
          ui.indexOf('formatDiagnostic(') !== -1 && ui.indexOf('codeLabel(') !== -1 &&
          ui.indexOf("self2.message('Test failed: '") === -1,
        'Rule Sources UI must translate log steps, messages and diagnostics');
    const uiSandbox = { console: console, document: { getElementById: () => null },
        navigator: {}, module: { exports: {} } };
    vm.createContext(uiSandbox);
    vm.runInContext(read('js/rule-settings-ui.js'), uiSandbox);
    vm.runInContext('globalThis.__UI = RuleSettingsUI;', uiSandbox);
    const u = uiSandbox.__UI;
    const zhMap = {};
    zh.replace(/([\w]+): ("(?:[^"\\]|\\.)*")/g, function(m, k, v) {
        zhMap[k] = JSON.parse(v);
    });
    u.t = function(key, fallback) { return zhMap[key] || fallback; };
    u._aiLog = [
        { step: 'page', key: 'page_fetch', params: { url: 'https://example.com' }, fallback: 'fetching' },
        { step: 'validate', key: 'validate_failed',
            params: { errors: 'name is required; pages is required' }, fallback: 'failed' },
        { step: 'test', key: 'test_ok',
            params: { count: 3, steps: [{ name: 'detail', ok: false, error: 'no items' }] }, fallback: 'read' }
    ];
    const localizedLog = u.aiLogText();
    check(/正在抓取 https:\/\/example\.com/.test(localizedLog) &&
          /缺少 name/.test(localizedLog) && /缺少 pages/.test(localizedLog) &&
          /详情 !未读取到条目/.test(localizedLog) &&
          !/fetching|name is required|no items/.test(localizedLog),
        'a zh-CN user must see localized log messages, steps and diagnostics');

    if (failed) { console.log(failed + ' AI rule generator check(s) FAILED'); process.exit(1); }
    console.log('AI rule generator checks: ALL OK');
}
run().catch((e) => { console.log('AI rule generator checks crashed: ' + e.stack); process.exit(1); });
