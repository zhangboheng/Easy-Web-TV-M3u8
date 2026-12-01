// i18n integrity check for migrated game detail pages (run with node).
// Usage: node check-i18n.js js/topalm.js [routes/palm.html]
// The old private eight-language tables are gone: canonical keys come from
// scripts/checks/game-i18n-manifest.json and values from js/game-translations.js.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const dir = __dirname;
const root = path.resolve(dir, '..', '..');
const file = process.argv[2];
const htmlFile = process.argv[3];
if (!file) {
    console.log('usage: node check-i18n.js <page.js> [page.html]');
    process.exit(2);
}
const manifestPath = path.join(dir, 'game-i18n-manifest.json');
if (!fs.existsSync(manifestPath)) {
    console.log('FAIL missing scripts/checks/game-i18n-manifest.json');
    process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
if (!manifest || !Array.isArray(manifest.pages)) {
    console.log('FAIL game-i18n-manifest.json must define a pages array');
    process.exit(1);
}
const entry = manifest.pages.find((p) => p.js === file);
if (!entry) {
    console.log('FAIL no manifest entry for ' + file);
    process.exit(1);
}
const gamePath = path.join(root, 'js', 'game-translations.js');
if (!fs.existsSync(gamePath)) {
    console.log('FAIL missing js/game-translations.js');
    process.exit(1);
}
const sandboxDoc = {
    documentElement: { lang: 'en', dir: 'ltr', setAttribute() {} },
    querySelectorAll: () => [], querySelector: () => null, getElementById: () => null,
    createElement: () => ({}), addEventListener() {}, head: { appendChild() {} }
};
function loadEn(sourcePath, expression, preludePath) {
    const sandbox = { window: {}, document: sandboxDoc, navigator: { language: 'en' }, console };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    const source = (preludePath ? fs.readFileSync(preludePath, 'utf8') + '\n' : '') +
        fs.readFileSync(sourcePath, 'utf8');
    vm.runInContext(source + '\n;globalThis.__en = ' + expression + ';', sandbox,
        { filename: sourcePath });
    return sandbox.__en || {};
}
const sharedEn = loadEn(path.join(root, 'js', 'translations.js'), 'translations.en');
const gameEn = loadEn(gamePath, 'gameTranslations.en', path.join(root, 'js', 'translations.js'));

const src = fs.readFileSync(path.join(root, file), 'utf8');
let ok = true;
function fail(msg) { console.log('FAIL ' + msg); ok = false; }
if (/var\s+i18n\s*=\s*\{/.test(src)) fail(file + ' still carries a private i18n table');
if (/ewtv-lang/.test(src)) fail(file + ' still reads ewtv-lang');

const pageKeys = new Set(Object.values(entry.keys || {}));
const allowed = new Set([...Object.keys(sharedEn), ...Object.keys(manifest.hotlink || {}), ...pageKeys]);
pageKeys.forEach((k) => { if (!(k in gameEn)) fail(file + ' uses key missing from gameTranslations.en: ' + k); });

const used = new Set();
function collect(re, text) {
    let m;
    while ((m = re.exec(text)) !== null) used.add(m[1]);
}
collect(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g, src);
if (htmlFile) collect(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g, fs.readFileSync(path.join(root, htmlFile), 'utf8'));
collect(/\b(?:gameT|t|ewtvT)\(\s*['"]([^'"]+)['"]/g, src);
collect(/gameI18nSetText\(\s*[^,]+,\s*['"]([^'"]+)['"]/g, src);
collect(/gameI18nSetTitle\(\s*['"]([^'"]+)['"]/g, src);
collect(/gameI18nToast\(\s*['"]([^'"]+)['"]/g, src);
used.forEach((k) => { if (!allowed.has(k)) fail(file + ' uses unknown key: ' + k); });

if (htmlFile) {
    const html = fs.readFileSync(path.join(root, htmlFile), 'utf8');
    const required = ['translations.js', 'game-translations.js', 'translator.js', 'game-i18n.js'];
    const indices = required.map((name) => html.indexOf('js/' + name));
    indices.forEach((idx, i) => {
        if (idx === -1) fail(htmlFile + ' does not load ' + required[i]);
    });
    for (let i = 1; i < indices.length; i++) {
        if (indices[i - 1] !== -1 && indices[i] !== -1 && indices[i - 1] > indices[i]) {
            fail(htmlFile + ' loads ' + required[i] + ' before ' + required[i - 1]);
        }
    }
}
console.log('page keys: ' + pageKeys.size + ' | used: ' + used.size + ' | game en keys: ' + Object.keys(gameEn).length +
    ' | ' + (ok ? 'ALL OK' : 'FAIL'));
process.exit(ok ? 0 : 1);
