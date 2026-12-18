// Language selector + locale parity check (run with node)
// Usage: node check-language-selector.js [js/index.js] [js/translations.js]
//
// The language dropdown is a hand-maintained template literal in js/index.js,
// so a translation silently becomes unreachable when its <option> is forgotten
// (20 of them were). Since the locales were split out of the single bundle this
// check also guards the split itself:
//   1) every shipped locale has an <option>, and every <option> is a shipped
//      locale or a known alias (e.g. zh -> zh-CN)
//   2) no duplicate option values, no empty or duplicated labels
//   3) every alias points at a language that exists
//   4) every js/locales/<code>.js registers its own filename and carries every
//      key of the `en` baseline, with no extras, no empty values and the same
//      runtime placeholders ({n}, {size}, {msg}...)
//   5) neither the core nor a locale file exceeds its size budget, so the table
//      cannot silently grow back into one megabyte bundle
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] || path.join(root, 'js', 'index.js');
// The translation table used to live in js/locales/; accept either location so
// a folder reshuffle cannot silently disable this check.
const localeCandidates = [
    process.argv[3],
    path.join(root, 'js', 'translations.js'),
    path.join(root, 'js', 'locales', 'translations.js')
].filter(Boolean);
const localesPath = localeCandidates.find((p) => fs.existsSync(p));
const localesDir = path.join(root, 'js', 'locales');

// The eager core holds the en baseline plus the lazy-loading helpers; a locale
// file is one dictionary and nothing else.
// 72KB for locales: the AI rule log, diagnostic and step keys added 75 more
// strings to every locale. Indic scripts such as Malayalam and Tamil are
// multi-byte UTF-8 and now legitimately land just under 68KB. The core
// baseline stays at 64KB to keep js/translations.js from growing again.
const CORE_SIZE_BUDGET = 64 * 1024;
const LOCALE_SIZE_BUDGET = 72 * 1024;
// 144KB per game locale: 525 UTF-8 strings in scripts such as Malayalam and
// Tamil legitimately reach ~127KB. The budget still catches a regression to a
// second monolithic bundle while leaving headroom for translated UI growth.
const GAME_LOCALE_SIZE_BUDGET = 144 * 1024;

let failed = 0;
function check(cond, msg) {
    if (!cond) { failed++; console.log('FAIL ' + msg); }
}

check(!!localesPath, 'translations.js not found (looked for: ' + localeCandidates.join(', ') + ')');
if (!localesPath) {
    console.log('language selector check: ' + failed + ' problem(s)');
    process.exit(1);
}

// --- translations.js -------------------------------------------------------
const localesSrc = fs.readFileSync(localesPath, 'utf8');
const sandbox = {
    window: { localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '' } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
        querySelectorAll: () => [],
        querySelector: () => null,
        getElementById: () => null,
        addEventListener() {},
        head: { appendChild() {} },
        createElement: () => ({})
    },
    console
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(
    localesSrc + '\n;globalThis.__t = translations;' +
    'globalThis.__a = (typeof languageAliases !== "undefined") ? languageAliases : {};' +
    'globalThis.__k = (typeof KNOWN_LOCALES !== "undefined") ? KNOWN_LOCALES : [];',
    sandbox,
    { filename: localesPath }
);
const translations = sandbox.__t;
const aliases = sandbox.__a || {};
const knownLocales = sandbox.__k || [];
check(translations && typeof translations === 'object', 'translations.js must define a translations object');
check(!!translations.en, 'translations.js must contain the en baseline');
check(Array.isArray(knownLocales) && knownLocales.length > 0, 'translations.js must export KNOWN_LOCALES');
check(typeof sandbox.registerLocale === 'function', 'translations.js must define registerLocale()');
check(typeof sandbox.ensureLocale === 'function', 'translations.js must define ensureLocale()');
// A page in a subfolder must still find js/locales/, so the URL has to be built
// from this script's own location, not from the document's.
check(/document\.currentScript/.test(localesSrc) && /localeBase \+ 'locales\/' \+ code/.test(localesSrc),
    'ensureLocale must resolve locales/ against document.currentScript');

const coreBytes = Buffer.byteLength(localesSrc);
check(coreBytes <= CORE_SIZE_BUDGET, 'js/translations.js is ' + Math.round(coreBytes / 1024) +
    'KB, over the ' + Math.round(CORE_SIZE_BUDGET / 1024) + 'KB budget: locales belong in js/locales/');


// --- locale files ----------------------------------------------------------
// Every declared locale must resolve to a file, and every file to a locale.
const files = fs.existsSync(localesDir)
    ? fs.readdirSync(localesDir).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''))
    : [];
check(files.length > 0, 'js/locales/ must contain the per-locale dictionaries');
knownLocales.forEach((code) => {
    check(files.indexOf(code) !== -1, 'KNOWN_LOCALES lists "' + code + '" but js/locales/' + code + '.js is missing');
});
files.forEach((code) => {
    check(knownLocales.indexOf(code) !== -1,
        'js/locales/' + code + '.js exists but "' + code + '" is missing from KNOWN_LOCALES');
});

const enKeys = Object.keys(translations.en || {});
const enSet = new Set(enKeys);
const phRe = /\{\s*[^{}\s]{1,14}\s*\}/g;
files.forEach((code) => {
    const file = path.join(localesDir, code + '.js');
    const source = fs.readFileSync(file, 'utf8');
    const size = Buffer.byteLength(source);
    check(size <= LOCALE_SIZE_BUDGET, 'js/locales/' + code + '.js is ' + Math.round(size / 1024) +
        'KB, over the ' + Math.round(LOCALE_SIZE_BUDGET / 1024) + 'KB budget');
    // A copy-pasted file that registers the wrong code would silently shadow
    // another language, so the filename is part of the contract.
    const declared = source.match(/^\s*registerLocale\(\s*['"]([^'"]+)['"]/m);
    check(!!declared && declared[1] === code,
        'js/locales/' + code + '.js must call registerLocale("' + code + '", {}) first');
    try {
        vm.runInContext(source, sandbox, { filename: file });
    } catch (e) {
        check(false, 'js/locales/' + code + '.js failed to evaluate: ' + e.message);
        return;
    }
    const dict = translations[code];
    check(!!dict && typeof dict === 'object', 'js/locales/' + code + '.js did not register a dictionary');
    if (!dict) return;
    const missing = enKeys.filter((k) => !(k in dict));
    check(missing.length === 0, 'locale "' + code + '" is missing ' + missing.length +
        ' key(s): ' + missing.slice(0, 5).join(', '));
    const extra = Object.keys(dict).filter((k) => !enSet.has(k));
    check(extra.length === 0, 'locale "' + code + '" has ' + extra.length +
        ' key(s) that en does not define: ' + extra.slice(0, 5).join(', '));
    const empty = Object.keys(dict).filter((k) => !String(dict[k] === undefined ? '' : dict[k]).trim());
    check(empty.length === 0, 'locale "' + code + '" has empty value(s): ' + empty.slice(0, 5).join(', '));
    // Runtime placeholders are substituted with String.replace, so a translation
    // that renames or drops one silently shows a raw "{サイズ}" or no number.
    const phProblems = [];
    enKeys.forEach((k) => {
        const want = (String(translations.en[k]).match(/\{\w+\}/g) || []).sort().join(',');
        const got = ((String(dict[k] === undefined ? '' : dict[k]).match(phRe)) || [])
            .map((s) => s.replace(/\s+/g, '')).sort().join(',');
        if (want !== got) phProblems.push(k);
    });
    check(phProblems.length === 0, 'locale "' + code + '" breaks the placeholder contract in ' +
        phProblems.length + ' value(s): ' + phProblems.slice(0, 5).join(', '));
});

// The key-backfill tool must not silently write an over-budget locale: falling
// back to English can itself be longer than the translated strings.
const addToolSrc = fs.readFileSync(path.join(root, 'scripts', 'tools', 'add-i18n-keys.js'), 'utf8');
check((addToolSrc.match(/Buffer\.byteLength\(out\) > BUDGET/g) || []).length >= 2,
    'i18n key tool must re-check the locale budget after falling back to English');

// --- game detail dictionaries ----------------------------------------------
// The game extension uses the same lazy-locale contract. It is a separate
// dictionary, so parity has to be checked against gameTranslations.en, not the
// module baseline above.
const gameDir = path.join(root, 'js', 'game-locales');
const gameFiles = fs.existsSync(gameDir)
    ? fs.readdirSync(gameDir).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, '')).sort()
    : [];
const gameSandbox = {
    window: {}, console, navigator: { language: 'en' },
    document: {
        documentElement: { setAttribute() {} }, querySelectorAll: () => [],
        querySelector: () => null, getElementById: () => null,
        createElement: () => ({}), addEventListener() {}, head: { appendChild() {} }
    }
};
gameSandbox.globalThis = gameSandbox;
vm.createContext(gameSandbox);
vm.runInContext(fs.readFileSync(localesPath, 'utf8') + '\n' +
    fs.readFileSync(path.join(root, 'js', 'game-translations.js'), 'utf8') +
    '\n;globalThis.__game = gameTranslations;', gameSandbox);
const gameEn = gameSandbox.__game && gameSandbox.__game.en ? gameSandbox.__game.en : {};
const gameEnKeys = Object.keys(gameEn);
check(gameEnKeys.length > 0, 'js/game-translations.js must expose the en game baseline');
check(gameFiles.length === knownLocales.length,
    'js/game-locales/ must contain ' + knownLocales.length + ' locale files, found ' + gameFiles.length);
knownLocales.forEach((code) => {
    check(gameFiles.indexOf(code) !== -1, 'game locale "' + code + '" has no js/game-locales/' + code + '.js');
});
gameFiles.forEach((code) => {
    check(knownLocales.indexOf(code) !== -1,
        'js/game-locales/' + code + '.js exists but "' + code + '" is not a known locale');
    const file = path.join(gameDir, code + '.js');
    const source = fs.readFileSync(file, 'utf8');
    const size = Buffer.byteLength(source);
    check(size <= GAME_LOCALE_SIZE_BUDGET, 'js/game-locales/' + code + '.js is ' + Math.round(size / 1024) +
        'KB, over the ' + Math.round(GAME_LOCALE_SIZE_BUDGET / 1024) + 'KB budget');
    const declared = source.match(/^\s*registerGameLocale\(\s*['"]([^'"]+)['"]/m);
    check(!!declared && declared[1] === code,
        'js/game-locales/' + code + '.js must call registerGameLocale("' + code + '", {}) first');
    try {
        vm.runInContext(source, gameSandbox, { filename: file });
    } catch (e) {
        check(false, 'js/game-locales/' + code + '.js failed to evaluate: ' + e.message);
        return;
    }
    const dict = gameSandbox.__game[code];
    check(!!dict && typeof dict === 'object', 'game locale "' + code + '" did not register a dictionary');
    if (!dict) return;
    const missing = gameEnKeys.filter((k) => !(k in dict));
    check(missing.length === 0, 'game locale "' + code + '" is missing ' + missing.length +
        ' key(s): ' + missing.slice(0, 5).join(', '));
    const extra = Object.keys(dict).filter((k) => !(k in gameEn));
    check(extra.length === 0, 'game locale "' + code + '" has ' + extra.length +
        ' unknown key(s): ' + extra.slice(0, 5).join(', '));
    const empty = Object.keys(dict).filter((k) => !String(dict[k] === undefined ? '' : dict[k]).trim());
    check(empty.length === 0, 'game locale "' + code + '" has empty value(s): ' + empty.slice(0, 5).join(', '));
    const tokenRe = /https?:\/\/[^\s]+|\{[A-Za-z0-9_]+\}|\.(?:iso|jar|zip|swf|wasm)\b|index\.html/g;
    const tokenProblems = gameEnKeys.filter((k) => {
        const want = (String(gameEn[k]).match(tokenRe) || []).sort().join(',');
        const got = (String(dict[k] === undefined ? '' : dict[k]).match(tokenRe) || []).sort().join(',');
        return want !== got;
    });
    check(tokenProblems.length === 0, 'game locale "' + code + '" breaks protected tokens in ' +
        tokenProblems.length + ' value(s): ' + tokenProblems.slice(0, 5).join(', '));
});

// --- selector --------------------------------------------------------------
const langs = ['en'].concat(knownLocales);
const indexSrc = fs.readFileSync(indexPath, 'utf8');
const marker = indexSrc.indexOf('var languagesHtml = `');
check(marker !== -1, 'js/index.js must build the language list in a languagesHtml template literal');
const open = marker === -1 ? -1 : indexSrc.indexOf('`', marker);
const close = open === -1 ? -1 : indexSrc.indexOf('`', open + 1);
check(close > open, 'the languagesHtml template literal must be terminated');
const tpl = (open === -1 || close === -1) ? '' : indexSrc.slice(open + 1, close);

const options = [];
const re = /<option value="([^"]*)"(?:[^>]*)>([^<]*)<\/option>/g;
let m;
while ((m = re.exec(tpl)) !== null) {
    if (m[1] === 'selectbox') continue;
    options.push({ code: m[1], label: m[2].trim() });
}
const codes = options.map((o) => o.code);
check(options.length > 0, 'the language <select> must contain options');

// 1) every shipped locale is reachable from the UI
langs.forEach((l) => {
    check(codes.indexOf(l) !== -1, 'language "' + l + '" is translated but has no <option>');
});
// 2) no option without a dictionary (an unknown value renders raw English)
codes.forEach((c) => {
    check(knownLocales.indexOf(c) !== -1 || c in aliases || c === 'en',
        '<option value="' + c + '"> matches no shipped locale or alias');
});
// 3) hygiene: unique values, unique non-empty labels that are not raw codes.
// A selectable value must also be a shipped locale, not an alias: an alias entry
// (e.g. the old "zh" next to "zh-CN") gives two ways to pick one language.
// Aliases still resolve for stored/browser values through getNormalizedLanguage.
// (labels such as "Afrikaans"/"Filipino"/"Hausa" are their own endonyms, so a
// "English - endonym" format cannot be enforced)
codes.forEach((c, i) => check(codes.indexOf(c) === i, 'duplicate <option value="' + c + '">'));
// An alias is a compatibility mapping for stored/browser values, never a menu
// entry of its own: "zh" next to "zh-CN" gave the list two names for one locale.
codes.forEach((c) => {
    check(!(c in aliases), '<option value="' + c + '"> is an alias of "' + aliases[c] + '", not a locale');
});
const labels = options.map((o) => o.label);
options.forEach((o, i) => {
    check(o.label.length > 0, '<option value="' + o.code + '"> must have a label');
    check(o.label.toUpperCase() !== o.label.toLowerCase() || o.label.length > 1,
          '<option value="' + o.code + '"> must have a readable label, not just the code');
    check(labels.indexOf(o.label) === i, 'duplicate language label "' + o.label + '"');
});
// 4) every alias must resolve to a real locale. Aliases covering browser
// locales (en-US, fr-CA, nn...) are deliberately not selectable, so they are
// not required to appear as an <option>.
Object.keys(aliases).forEach((a) => {
    check(aliases[a] === 'en' || knownLocales.indexOf(aliases[a]) !== -1,
        'alias "' + a + '" points at "' + aliases[a] + '", which is not a shipped locale');
});

// `?lang` must be consumed once. If it stays in the URL, ewtvT() re-reads it
// after a UI language switch and dynamic copy snaps back to the old language.
const translatorPath = path.join(root, 'js', 'translator.js');
if (fs.existsSync(translatorPath)) {
    const translatorSrc = fs.readFileSync(translatorPath, 'utf8');
    check(/searchParams\.delete\(['"]lang['"]\)/.test(translatorSrc),
        'translator.js must consume ?lang once so UI language switches are not overwritten by the URL');
    check(/ensureGameLocale/.test(translatorSrc),
        'translator.js must wait for ensureGameLocale before applying game copy');
}

if (failed) {
    console.log('language selector check: ' + failed + ' problem(s)');
    process.exit(1);
}
console.log('language selector check: ' + langs.length + ' locales (' + files.length + ' files) / ' +
            codes.length + ' options / ' + Object.keys(aliases).length + ' aliases / core ' +
            Math.round(coreBytes / 1024) + 'KB - ALL OK');
