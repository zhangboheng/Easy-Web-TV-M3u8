// vivyTV CYC rule-source check (run with node).
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const store = {};
global.window = {
    localStorage: {
        getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
        setItem: (k, v) => { store[k] = String(v); },
        removeItem: (k) => { delete store[k]; }
    }
};
const RuleSources = require(path.join(root, 'js', 'rule-sources.js'));
const RuleEngine = require(path.join(root, 'js', 'rule-engine.js'));
let failed = 0;
function check(ok, msg) { if (!ok) { failed++; console.log('FAIL ' + msg); } }

const rule = RuleSources.BUILTIN_RULES.find((r) => r.id === 'vivytv');
check(!!rule, 'vivytv built-in rule must exist');
if (rule) {
    const validated = RuleSources.validate(rule);
    check(validated.ok, 'vivytv rule must validate: ' + validated.errors.join('; '));
    check(rule.kind === 'video' && rule.adult === false && rule.enabled === false,
        'vivytv must be a disabled, non-adult video rule');
    check(rule.request && rule.request.kind === 'text' && rule.request.proxy === 'https://r.jina.ai/' &&
          rule.request.headers && rule.request.headers['x-respond-with'] === 'text',
        'vivytv must use Jina raw text mode');
    check(rule.pages.list.url.includes('zone_id%3D1') && rule.pages.list.url.includes('{page:1}'),
        'vivytv list must use a paginated zone 1 endpoint');
    check(rule.pages.search.url.includes('videos%2Fsearch') &&
          rule.pages.search.url.includes('{keyword}'),
        'vivytv search must use the CYC search endpoint');
    check(rule.pages.detail.url.includes('{idCode}%2Fsections') &&
          rule.pages.detail.url.includes('player_code%3Dcychub'),
        'vivytv detail must resolve sections for the video id');
    check(rule.pages.content.url.includes('sections%2F{cidCode}%2Fplay-url') &&
          rule.pages.content.asObject === true && rule.pages.content.request.cacheBust === true,
        'vivytv content must decode a single play-url object with cache busting');
    check(Array.isArray(rule.categories) && rule.categories.length >= 4,
        'vivytv must expose TV, movie and ranking categories');
}

const list = RuleEngine.parseJson(JSON.stringify({
    code: 0,
    data: { list: [{ video_id: 3954, title: '冷淡的佐藤同学', cover_url: 'https://img.example/a.jpg' }] }
}), { item: 'data.list', decode: 'json', fields: { id: 'video_id', title: 'title', cover: 'cover_url' } }, null, null);
check(list.length === 1 && list[0].id === '3954' && /^https:/.test(list[0].cover),
    'generic JSON list decoding must keep CYC ids and covers');

const play = RuleEngine.parseJson(JSON.stringify({
    code: 0,
    data: { url: 'https://cdn.example/ep01.mp3?expires=123' }
}), { item: 'data', decode: 'json', asObject: true, fields: { url: 'url' } }, null, null);
check(play.length === 1 && /\.mp3\?/.test(play[0].url),
    'asObject must decode the signed play-url response');

const bad = Object.assign({}, rule, { request: { kind: 'bogus' } });
check(!RuleSources.validate(bad).ok, 'unknown request.kind must be rejected');
const badCache = Object.assign({}, rule, { pages: Object.assign({}, rule.pages, {
    content: Object.assign({}, rule.pages.content, { request: { cacheBust: 'yes' } })
}) });
check(!RuleSources.validate(badCache).ok, 'non-boolean cacheBust must be rejected');
const badObject = Object.assign({}, rule, { pages: Object.assign({}, rule.pages, {
    content: Object.assign({}, rule.pages.content, { asObject: 'yes' })
}) });
check(!RuleSources.validate(badObject).ok, 'non-boolean asObject must be rejected');

const engine = read('js/rule-engine.js');
check(/request\.kind/.test(engine) && /request\.cacheBust/.test(engine) && /pageRule\.asObject/.test(engine),
    'rule engine must honor kind, cacheBust and asObject');
check(/usesSourceOverride[\s\S]*?delete request\.body/.test(engine),
    'category URL overrides must keep the rule proxy/header policy');
const proxy = read('js/apiproxy.js');
check(/fetchUrl\.indexOf\('\?'\) === -1 \? '\?_nc=' : '&_nc='/.test(proxy),
    'proxy layer must append cache keys to prefix-style reader URLs');
check(/hasRespondWith/.test(proxy),
    'proxy layer must not overwrite an explicit Jina x-respond-with header');
const player = read('js/comprehensive.js');
check(/\\.mp3/.test(player) && /audio\/mpeg/.test(player),
    'Theater must play mp3 rule streams with the audio/mpeg MIME type');

console.log('vivyTV rule check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
