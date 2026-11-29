// Split the single-file translation table into per-locale files.
//
// Why: js/translations.js grew to 1.27MB (264KB gzip) once the 93 machine
// translated locales were backfilled. The home page loaded all of it on every
// visit to display one language. The `en` baseline stays inline (it is the
// fallback every other locale inherits keys from) and each other locale moves
// to js/locales/<code>.js, loaded on demand by ensureLocale().
//
// Usage: node scripts/tools/split-translations.js [--dry-run]
//
// The script is deterministic: it reads js/translations.js, writes
// js/locales/*.js and rewrites js/translations.js with the same `en` block,
// the alias table and applyTranslation(), plus the new lazy-loading helpers.
// Keep it in the repo so a future locale can be regenerated instead of being
// hand-split.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const sourcePath = path.join(root, 'js', 'translations.js');
const localesDir = path.join(root, 'js', 'locales');
const dryRun = process.argv.includes('--dry-run');

const src = fs.readFileSync(sourcePath, 'utf8');
const objStart = src.indexOf('const translations = {');
const objEnd = src.indexOf('\n};', objStart);
if (objStart === -1 || objEnd === -1) {
    console.error('FAIL: could not locate the translations object');
    process.exit(1);
}

// Locale blocks are declared as `en: {`, `"zh-CN": {`, `zh-TW: {` ...
const marks = [];
const markRe = /\n    (?:'([A-Za-z0-9_-]+)'|"([A-Za-z0-9_-]+)"|([A-Za-z0-9_-]+)): \{/g;
let match;
while ((match = markRe.exec(src)) !== null && markRe.lastIndex < objEnd) {
    marks.push({ id: match[1] || match[2] || match[3], at: match.index, body: markRe.lastIndex });
}
if (marks.length < 2) {
    // Already split: js/translations.js holds only the en baseline now, so
    // there is nothing to extract. Re-running must not truncate the core.
    console.log('nothing to do: js/translations.js has no per-locale blocks (already split)');
    process.exit(0);
}

// Body of a locale block = everything between `{` and the closing `\n    }`.
function blockBody(index) {
    const from = marks[index].body;
    const limit = index + 1 < marks.length ? marks[index + 1].at : objEnd;
    const close = src.lastIndexOf('\n    }', limit);
    if (close < from) {
        console.error('FAIL: no closing brace for ' + marks[index].id);
        process.exit(1);
    }
    return src.slice(from, close);
}

// Locale files put keys at four spaces, so drop the object nesting indent.
function dedent(text) {
    return text.split('\n').map((line) => (line.startsWith('    ') ? line.slice(4) : line)).join('\n');
}

if (marks[0].id !== 'en') {
    console.error('FAIL: the en block must come first');
    process.exit(1);
}
const enBody = blockBody(0);
const enKeys = [...enBody.matchAll(/^[ \t]{8}([A-Za-z0-9_]+):/gm)].map((m) => m[1]);

// --- per-locale files -------------------------------------------------------
const written = [];
marks.slice(1).forEach((mk, i) => {
    const body = dedent(blockBody(i + 1)).replace(/^\n+/, '').replace(/\s*$/, '');
    const keys = [...body.matchAll(/^[ \t]{4}([A-Za-z0-9_]+):/gm)].map((m) => m[1]);
    if (keys.length !== enKeys.length) {
        console.error('FAIL: ' + mk.id + ' has ' + keys.length + ' keys, en has ' + enKeys.length);
        process.exit(1);
    }
    const out = '// Machine-translated locale: see js/translations.js for the key-parity and\n' +
        '// placeholder contract. Loaded on demand by ensureLocale().\n' +
        'registerLocale(' + JSON.stringify(mk.id) + ', {\n' +
        body + '\n});\n';
    written.push({ id: mk.id, file: path.join(localesDir, mk.id + '.js'), text: out });
});


// --- the eager core --------------------------------------------------------
const tailStart = src.indexOf('\n// Language alias mapping');
if (tailStart === -1) {
    console.error('FAIL: could not locate the alias table');
    process.exit(1);
}
const tail = src.slice(tailStart)
    // The runtime fill used to patch gaps for every locale at load time. It is
    // dead once locales arrive later, so registerLocale() does that job now.
    .replace(/\n\/\/ P2: guarantee every locale[\s\S]*?\n\}\)\(\);\n/, '\n')
    .replace(
        '    // Check for direct match\n    if (translations[lang]) {\n        return lang;\n    }',
        '    // Check for a shipped locale. translations[lang] cannot be used here:\n' +
        '    // a locale file may not have been loaded yet when the selector asks.\n' +
        "    if (lang === 'en' || KNOWN_LOCALES.indexOf(lang) !== -1) {\n        return lang;\n    }"
    );

const header = '/**\n' +
    ' * Multi-language translation infrastructure\n' +
    ' *\n' +
    ' * The `en` baseline lives here and is always available. Every other locale\n' +
    ' * ships as js/locales/<code>.js (~5KB gzipped) and is registered on demand by\n' +
    ' * ensureLocale(), so the home page no longer downloads all 96 languages to\n' +
    ' * show one of them.\n' +
    ' *\n' +
    ' * Contract, enforced by scripts/checks/check-language-selector.js:\n' +
    ' *  - every locale file carries every key of `en`, no extras, no empty values;\n' +
    ' *  - the runtime placeholders ({n}, {size}, {msg}, {m}, {d}, {ok}) survive\n' +
    ' *    translation, because the shell substitutes them with String.replace;\n' +
    ' *  - the code a file registers must match its filename;\n' +
    ' *  - no locale file may exceed the size budget.\n' +
    ' *\n' +
    ' * en / zh-CN / zh-TW are hand-written; the other 93 locales were backfilled\n' +
    ' * with Google Translate (MyMemory for a dozen low-resource strings) and\n' +
    ' * deserve a native review before a public announcement.\n' +
    ' */\n';

const infra = 'const KNOWN_LOCALES = [\n' +
    marks.slice(1).map((mk) => '    ' + JSON.stringify(mk.id)).join(',\n') + '\n];\n' +
`
// Registers a locale loaded from js/locales/<code>.js. Keys missing from the
// file are copied from en, so a partially translated locale degrades per key
// instead of rendering undefined.
function registerLocale(code, dict) {
    if (!code || !dict || typeof dict !== 'object') return;
    Object.keys(translations.en).forEach(function (key) {
        if (!(key in dict)) dict[key] = translations.en[key];
    });
    translations[code] = dict;
}

// Loads a locale on demand. Resolves with the code that is now usable: the
// requested one, or 'en' when the file is missing/offline. Repeated calls for
// the same locale share one request; loaded locales resolve immediately.
//
// Locale files sit next to this one, so the URL is resolved against the script
// rather than the page: a page in a subfolder (catalogues/...) would otherwise
// ask for catalogues/js/locales/<code>.js.
var localeBase = (function () {
    var script = typeof document !== 'undefined' ? document.currentScript : null;
    return (script && script.src) ? script.src.replace(/[^/]*$/, '') : 'js/';
})();
const localeLoading = {};
function ensureLocale(lang) {
    var code = getNormalizedLanguage(lang);
    if (code === 'en' || translations[code]) return Promise.resolve(code);
    if (localeLoading[code]) return localeLoading[code];
    localeLoading[code] = new Promise(function (resolve) {
        var el = document.createElement('script');
        el.src = localeBase + 'locales/' + code + '.js';
        el.async = true;
        el.onload = function () {
            // The promise only exists to dedupe while in flight: afterwards
            // translations[code] is the single source of truth.
            delete localeLoading[code];
            resolve(translations[code] ? code : 'en');
        };
        el.onerror = function () {
            // Forget the attempt too, so switching back to this language after
            // the network recovers retries instead of replaying the fallback.
            delete localeLoading[code];
            resolve('en');
        };
        document.head.appendChild(el);
    });
    return localeLoading[code];
}
`;

const core = header +
    'const translations = {\n    en: {' + enBody + '\n    }\n};\n\n' +
    infra +
    tail;

if (!dryRun) {
    fs.mkdirSync(localesDir, { recursive: true });
    written.forEach((w) => fs.writeFileSync(w.file, w.text));
    fs.writeFileSync(sourcePath, core);
}

console.log('locales written: ' + written.length + (dryRun ? ' (dry run)' : ''));
console.log('en keys: ' + enKeys.length);
console.log('core bytes: ' + Buffer.byteLength(core) + ' (was ' + Buffer.byteLength(src) + ')');
console.log('largest locale: ' + written
    .map((w) => ({ id: w.id, size: Buffer.byteLength(w.text) }))
    .sort((a, b) => b.size - a.size)
    .slice(0, 3)
    .map((w) => w.id + '=' + (w.size / 1024).toFixed(1) + 'KB')
    .join(' '));
