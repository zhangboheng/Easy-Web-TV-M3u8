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
    const prompt = JSON.stringify(c.ai[0].body);
    check(/zh-CN/.test(prompt) && /\{page:1\}/.test(prompt) && /item/.test(prompt),
        'prompt must carry the UI language, placeholders and rule schema');
    check(prompt.indexOf('sk-secret-do-not-leak') === -1 &&
          JSON.stringify(r.rule).indexOf('sk-secret-do-not-leak') === -1,
        'the API key must never appear in the prompt or the generated rule');

    // 2. Page fetch / empty page failures must short-circuit before calling AI.
    c = setup({ fetchError: 'Failed to fetch' });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'fetch_failed' && c.ai.length === 0,
        'a blocked page fetch must return fetch_failed without calling AI');
    c = setup({ html: '   ' });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'empty_page' && c.ai.length === 0,
        'an empty page must fail before calling AI');

    // 3. Malformed AI output and invalid rules are rejected locally.
    c = setup({ aiText: 'not json' });
    r = await G.generate('https://example.com', 'comic', lang);
    check(!r.ok && r.code === 'invalid_json', 'malformed AI output must be invalid_json');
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

    // 13. When the detail sample cannot be read, the verified list rule is kept.
    c = setup({
        aiText: function(n) { return wrapped(n === 1 ? firstAttempt : refinedRule); },
        testResults: [{ ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
            { name: 'detail', ok: false, error: 'no items' }],
            items: [{ id: 'https://example.com/d/x' }] }],
        htmlBy: { 'https://example.com/d/x': '' }
    });
    r = await G.generate('https://example.com/', 'comic', lang);
    check(r.ok && r.rule.pages.detail.item === 'article.post' && c.ai.length === 1,
        'an unreadable detail sample must keep the verified list-only rule');

    // 14. Passing detail/content steps must not trigger a refinement round.
    c = setup({
        aiText: wrapped(refinedRule),
        testResults: [{ ok: true, count: 3, steps: [{ name: 'list', ok: true, count: 3 },
            { name: 'detail', ok: true, count: 1 }, { name: 'content', ok: true, count: 6 }] }]
    });
    r = await G.generate('https://example.com/', 'comic', lang);
    check(r.ok && c.ai.length === 1 && c.test.length === 1,
        'passing detail/content steps must not trigger refinement');

    if (failed) { console.log(failed + ' AI rule generator check(s) FAILED'); process.exit(1); }
    console.log('AI rule generator checks: ALL OK');
}
run().catch((e) => { console.log('AI rule generator checks crashed: ' + e.stack); process.exit(1); });
