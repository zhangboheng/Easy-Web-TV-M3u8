// Generate the game translation extension from the existing eight-language tables.
// Usage:
//   node scripts/tools/generate-game-i18n.js manifest
//   node scripts/tools/generate-game-i18n.js seed
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');
const i18nLib = require('../checks/lib-i18n.js');

const root = path.resolve(__dirname, '..', '..');
const pairsPath = path.join(root, 'scripts', 'checks', 'i18n-pairs.json');
const manifestPath = path.join(root, 'scripts', 'checks', 'game-i18n-manifest.json');
const TARGET_LANGS = ['en', 'zh-CN', 'ja', 'ko', 'fr', 'de', 'es', 'ru'];
const TARGET_TO_SOURCE = {
    'en': 'en', 'zh-CN': 'zh', 'ja': 'ja', 'ko': 'ko',
    'fr': 'fr', 'de': 'de', 'es': 'es', 'ru': 'ru'
};
const CURATED_FILES = ['zh-CN', 'ja', 'ko', 'fr', 'de', 'es', 'ru'];

function q(value) { return JSON.stringify(String(value)); }
function snake(key) {
    return String(key)
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .toLowerCase();
}
function read(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }
function write(rel, text) {
    const dest = path.join(root, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, text, 'utf8');
}

function sharedEnKeys() {
    const sandbox = {
        window: {}, navigator: { language: 'en' }, console,
        document: {
            documentElement: { setAttribute() {} }, querySelectorAll: () => [],
            querySelector: () => null, getElementById: () => null,
            createElement: () => ({}), addEventListener() {}, head: { appendChild() {} }
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read('js/translations.js') + '\n;globalThis.__en = translations.en;', sandbox);
    return Object.keys(sandbox.__en || {});
}

function extractHotlinkCopy() {
    const src = read('js/hotlink-player.js');
    const decl = /var\s+COPY\s*=\s*\{/.exec(src);
    if (!decl) throw new Error('cannot locate COPY in js/hotlink-player.js');
    const open = src.indexOf('{', decl.index);
    let depth = 0;
    let end = -1;
    for (let i = open; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}' && --depth === 0) { end = i; break; }
    }
    if (end === -1) throw new Error('unterminated COPY table');
    return new Function('return (' + src.slice(open, end + 1) + ')')();
}

function readPages() {
    const pairs = JSON.parse(fs.readFileSync(pairsPath, 'utf8'));
    return pairs.map((pair) => {
        const js = pair[0];
        const html = pair[1];
        const table = i18nLib.extractI18nTable(read(js));
        if (!table || !table.en) throw new Error('cannot extract i18n table from ' + js);
        return { js: js, html: html, slug: path.basename(html, '.html'), table: table, keys: {} };
    });
}

function valueSignature(table, key) {
    return TARGET_LANGS.map((target) => {
        const lang = TARGET_TO_SOURCE[target];
        const dict = table[lang] || {};
        return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : '\u0001MISSING';
    }).join('\u0002');
}

function buildManifest() {
    const pages = readPages();
    const hotlinkCopy = extractHotlinkCopy();
    const signatures = new Map();
    pages.forEach((page) => {
        Object.keys(page.table.en).forEach((key) => {
            if (!signatures.has(key)) signatures.set(key, new Set());
            signatures.get(key).add(valueSignature(page.table, key));
        });
    });
    const canonicalBySignature = new Map();
    const usedCanonical = new Set();
    const existing = new Set(sharedEnKeys());
    function reserve(canonical, signature) {
        if (canonicalBySignature.has(signature)) return canonicalBySignature.get(signature);
        if (usedCanonical.has(canonical)) throw new Error('canonical key collision: ' + canonical);
        if (existing.has(canonical)) throw new Error('canonical key collides with translations.en: ' + canonical);
        usedCanonical.add(canonical);
        canonicalBySignature.set(signature, canonical);
        return canonical;
    }
    pages.forEach((page) => {
        Object.keys(page.table.en).forEach((key) => {
            const signature = valueSignature(page.table, key);
            const signatureKey = key + '\u0003' + signature;
            const canonical = signatures.get(key).size === 1
                ? reserve('game_shared_' + snake(key), signatureKey)
                : reserve('game_' + page.slug + '_' + snake(key), signatureKey);
            page.keys[key] = canonical;
        });
    });
    const hotlink = {};
    Object.keys(hotlinkCopy.en).forEach((key) => {
        hotlink[key] = reserve('hotlink_' + snake(key), 'hotlink.' + key);
    });
    const manifest = {
        pages: pages.map((page) => ({ js: page.js, html: page.html, slug: page.slug, keys: page.keys })),
        hotlink: hotlink
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    const pageKeyCount = usedCanonical.size - Object.keys(hotlink).length;
    console.log('manifest: ' + manifest.pages.length + ' pages / ' + pageKeyCount + ' page keys / ' +
        Object.keys(hotlink).length + ' hotlink keys / ' + existing.size + ' existing keys checked');
}

function dictForTarget(pages, hotlinkCopy, target) {
    const sourceLang = TARGET_TO_SOURCE[target];
    const dict = {};
    pages.forEach((page) => {
        Object.keys(page.keys).forEach((key) => {
            const value = (page.table[sourceLang] || {})[key];
            if (typeof value !== 'string' || !value.trim()) {
                throw new Error('missing ' + target + '.' + key + ' in ' + page.js);
            }
            dict[page.keys[key]] = value;
        });
    });
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    Object.keys(manifest.hotlink).forEach((key) => {
        const value = (hotlinkCopy[sourceLang] || {})[key];
        if (typeof value !== 'string' || !value.trim()) {
            throw new Error('missing hotlink ' + target + '.' + key);
        }
        dict[manifest.hotlink[key]] = value;
    });
    return dict;
}

function entries(dict) {
    return Object.keys(dict).map((key) => '    ' + q(key) + ': ' + q(dict[key])).join(',\n');
}

function localeFile(code, dict) {
    return 'registerGameLocale(' + q(code) + ', {\n' + entries(dict) + '\n});\n';
}

function runtimeFile(en) {
    const indented = entries(en).split('\n').map((line) => '  ' + line).join('\n');
    return [
        '/**',
        ' * Game detail i18n extension. Load after translations.js and before translator.js.',
        ' * The en baseline is eager; the other 95 dictionaries load on demand.',
        ' */',
        'if (typeof translations === "undefined") {',
        '    throw new Error("game-translations.js requires translations.js");',
        '}',
        '',
        'const gameTranslations = {',
        '    en: {',
        indented,
        '    }',
        '};',
        '',
        'Object.keys(gameTranslations.en).forEach(function (key) {',
        '    if (!(key in translations.en)) translations.en[key] = gameTranslations.en[key];',
        '});',
        '',
        'var gameLocaleBase = (function () {',
        '    var script = typeof document !== "undefined" ? document.currentScript : null;',
        '    return (script && script.src) ? script.src.replace(/[^/]*$/, "") : "js/";',
        '})();',
        'const gameLocaleLoading = {};',
        '',
        'function registerGameLocale(code, dict) {',
        '    if (!code || !dict || typeof dict !== "object") return;',
        '    gameTranslations[code] = dict;',
        '}',
        '',
        'function ensureGameLocale(lang) {',
        '    var code = typeof getNormalizedLanguage === "function" ? getNormalizedLanguage(lang) : lang;',
        '    if (code === "en" || gameTranslations[code]) return Promise.resolve(code);',
        '    if (gameLocaleLoading[code]) return gameLocaleLoading[code];',
        '    gameLocaleLoading[code] = new Promise(function (resolve) {',
        '        var el = document.createElement("script");',
        '        el.src = gameLocaleBase + "game-locales/" + code + ".js";',
        '        el.async = true;',
        '        el.onload = function () {',
        '            delete gameLocaleLoading[code];',
        '            resolve(gameTranslations[code] ? code : "en");',
        '        };',
        '        el.onerror = function () {',
        '            delete gameLocaleLoading[code];',
        '            resolve("en");',
        '        };',
        '        document.head.appendChild(el);',
        '    });',
        '    return gameLocaleLoading[code];',
        '}',
        '',
        'function mergeGameLocale(lang) {',
        '    var code = typeof getNormalizedLanguage === "function" ? getNormalizedLanguage(lang) : lang;',
        '    var dict = gameTranslations[code] || gameTranslations.en;',
        '    if (!translations[code]) translations[code] = {};',
        '    Object.keys(dict).forEach(function (key) { translations[code][key] = dict[key]; });',
        '}',
        ''
    ].join('\n');
}



const translateCacheDir = path.join(root, '.cache', 'game-i18n', 'browser');
const payloadPath = path.join(root, '.cache', 'game-i18n', 'payload.json');

function knownLocales() {
    const src = read('js/translations.js');
    const match = /const\s+KNOWN_LOCALES\s*=\s*(\[[\s\S]*?\]);/.exec(src);
    if (!match) throw new Error('cannot locate KNOWN_LOCALES');
    return JSON.parse(match[1]);
}

function gameEnFromRuntime() {
    const sandbox = {
        window: {}, navigator: { language: 'en' }, console,
        document: {
            currentScript: null, documentElement: { setAttribute() {} },
            querySelectorAll: () => [], querySelector: () => null, getElementById: () => null,
            createElement: () => ({}), addEventListener() {}, head: { appendChild() {} }
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read('js/translations.js') + '\n' + read('js/game-translations.js') +
        '\n;globalThis.__en = gameTranslations.en;', sandbox);
    return sandbox.__en;
}

function buildTranslatePayload() {
    const en = gameEnFromRuntime();
    const locales = knownLocales().filter((code) => CURATED_FILES.indexOf(code) === -1);
    fs.mkdirSync(path.dirname(payloadPath), { recursive: true });
    fs.writeFileSync(payloadPath, JSON.stringify({ en: en, locales: locales }), 'utf8');
    console.log('translate payload: ' + Object.keys(en).length + ' strings / ' + locales.length + ' locales');
}

function protectedTokens(text) {
    return String(text).match(/https?:\/\/[^\s]+|\{[A-Za-z0-9_]+\}|\.(?:iso|jar|zip|swf|wasm)\b|index\.html|[←→⚙]/g) || [];
}

function applyTranslationCache() {
    const payload = JSON.parse(fs.readFileSync(payloadPath, 'utf8'));
    const en = payload.en;
    const keys = Object.keys(en);
    const missing = [];
    const bad = [];
    payload.locales.forEach((code) => {
        const file = path.join(translateCacheDir, code + '.json');
        if (!fs.existsSync(file)) { missing.push(code); return; }
        const dict = JSON.parse(fs.readFileSync(file, 'utf8'));
        const absent = keys.filter((k) => !(k in dict) || !String(dict[k]).trim());
        const tokenLoss = keys.filter((k) => {
            const want = protectedTokens(en[k]).sort().join('|');
            const got = protectedTokens(dict[k] || '').sort().join('|');
            return want !== got;
        });
        if (absent.length || tokenLoss.length) {
            bad.push(code + ': missing=' + absent.length + ' tokenLoss=' + tokenLoss.length);
            return;
        }
        const ordered = {};
        keys.forEach((k) => { ordered[k] = dict[k]; });
        write('js/game-locales/' + code + '.js', localeFile(code, ordered));
    });
    console.log('apply: ' + (payload.locales.length - missing.length - bad.length) + ' written / ' +
        missing.length + ' missing / ' + bad.length + ' invalid');
    if (missing.length) console.log('missing locales: ' + missing.join(','));
    bad.forEach((line) => console.log('invalid ' + line));
    if (missing.length || bad.length) process.exitCode = 1;
}

function buildSeed() {
    if (!fs.existsSync(manifestPath)) throw new Error('run manifest first');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const hotlinkCopy = extractHotlinkCopy();

    const pages = readPages().map((page) => {
        const entry = manifest.pages.find((p) => p.js === page.js);
        if (!entry) throw new Error('manifest misses ' + page.js);
        page.keys = entry.keys;
        return page;
    });
    const en = {};
    pages.forEach((page) => {
        Object.keys(page.keys).forEach((key) => { en[page.keys[key]] = page.table.en[key]; });
    });
    Object.keys(manifest.hotlink).forEach((key) => { en[manifest.hotlink[key]] = hotlinkCopy.en[key]; });
    write('js/game-translations.js', runtimeFile(en));
    CURATED_FILES.forEach((code) => {
        write('js/game-locales/' + code + '.js', localeFile(code, dictForTarget(pages, hotlinkCopy, code)));
    });
    console.log('seed: ' + Object.keys(en).length + ' en keys / ' + CURATED_FILES.length + ' curated locales');
}

function startRelay() {
    if (!fs.existsSync(payloadPath)) throw new Error('run translate first');
    fs.mkdirSync(translateCacheDir, { recursive: true });
    const port = Number(process.env.EWGTV_RELAY_PORT || 8765);
    const server = http.createServer((req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
        if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
        const url = new URL(req.url, 'http://127.0.0.1');
        function send(status, body, type) {
            res.writeHead(status, { 'Content-Type': type || 'application/json' });
            res.end(body);
        }
        if (req.method === 'GET' && url.pathname === '/') {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end('<!doctype html><title>translation relay</title><body>relay ready</body>');
            return;
        }
        if (req.method === 'GET' && url.pathname === '/payload.json') {
            send(200, fs.readFileSync(payloadPath, 'utf8'));
            return;
        }
        if (req.method === 'GET' && url.pathname === '/status') {
            const files = fs.existsSync(translateCacheDir)
                ? fs.readdirSync(translateCacheDir).filter((f) => f.endsWith('.js') === false).map((f) => f.replace(/\.json$/, ''))
                : [];
            send(200, JSON.stringify({ written: files }));
            return;
        }
        const localeMatch = /^\/locale\/([^/]+)$/.exec(url.pathname);
        if (req.method === 'POST' && localeMatch) {
            const code = decodeURIComponent(localeMatch[1]);
            const chunks = [];
            req.on('data', (chunk) => chunks.push(chunk));
            req.on('end', () => {
                try {
                    const dict = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                    fs.writeFileSync(path.join(translateCacheDir, code + '.json'), JSON.stringify(dict));
                    send(200, JSON.stringify({ ok: true, code: code, keys: Object.keys(dict).length }));
                } catch (e) {
                    send(400, JSON.stringify({ ok: false, error: e.message }));
                }
            });
            return;
        }
        if (req.method === 'POST' && url.pathname === '/stop') {
            send(200, JSON.stringify({ ok: true }));
            server.close();
            return;
        }
        send(404, JSON.stringify({ ok: false }));
    });
    server.listen(port, '127.0.0.1', () => console.log('relay ready on http://127.0.0.1:' + port));
}


const command = process.argv[2];
const args = process.argv.slice(3);
if (command === 'manifest') buildManifest();
else if (command === 'seed') buildSeed();
else if (command === 'translate') {
    if (args.indexOf('--serve') !== -1) startRelay();
    else if (args.indexOf('--apply') !== -1) applyTranslationCache();
    else buildTranslatePayload();
} else {
    console.log('usage: node scripts/tools/generate-game-i18n.js manifest|seed|translate [--serve|--apply]');
    process.exit(2);
}

