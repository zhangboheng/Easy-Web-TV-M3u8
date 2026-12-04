// Custom background regression check.
// Usage: node scripts/checks/check-background-manager.js
// The uploaded image must stay on-device, cover every page, and remain
// translated in all 96 locales. This closes the loop that a missing script tag
// on one route would otherwise leave as a silently unthemed page.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === '.git' ? [] : walk(full);
        return entry.isFile() && entry.name.endsWith('.html') ? [full] : [];
    });
}

const htmlFiles = walk(root);
check(htmlFiles.length >= 50, 'expected all site HTML pages, found ' + htmlFiles.length);
htmlFiles.forEach((file) => {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const html = fs.readFileSync(file, 'utf8');
    const match = html.match(/<script\s+src="([^"]*background-manager\.js)"/);
    check(Boolean(match), rel + ' does not load background-manager.js');
    if (match) {
        const resolved = path.resolve(path.dirname(file), match[1]);
        check(fs.existsSync(resolved), rel + ' has a broken background-manager.js path');
    }
});

const manager = read('js/background-manager.js');
check(/var STORAGE_KEY = 'ewtv-background'/.test(manager), 'background manager must use the ewtv-background key');
check(/var CSS_VAR = '--ewtv-background-image'/.test(manager), 'background manager must set the shared CSS variable');
check(/window\.localStorage\.setItem/.test(manager), 'background manager must persist locally');
check(/window\.localStorage\.removeItem/.test(manager), 'background manager must support reset');
check(/window\.addEventListener\('storage'/.test(manager), 'background manager must sync other tabs');
check(/event\.key === null/.test(manager), 'background manager must clear on localStorage.clear() in another tab');
check(/toDataURL/.test(manager), 'background manager must compress images before storing them');
check(!/fetch\(|XMLHttpRequest|<svg|image\/svg/.test(manager), 'background manager must not upload images or accept SVG');
check(/'\/js\/background-manager\.js'/.test(read('sw.js')),
    'service worker must precache the shared background manager');

const style = read('css/style.css');
const main = read('css/main.css');
const emulator = read('css/emulatorjs.css');
check(/background-image:\s*var\(--ewtv-background-image, url\("\.\.\/images\/bg\.jpg"\)\)/.test(style),
    'home body must fall back to the bundled background');
check(/\[data-theme="dark"\] body\s*\{\s*background-image:\s*var\(--ewtv-background-image, none\)/.test(style),
    'dark theme must use the custom image but keep none as the default');
check(/background-image:\s*var\(--ewtv-background-image\)/.test(main),
    'main.css must honour the custom background variable');
check(/background-image:\s*var\(--ewtv-background-image, url\("\.\.\/images\/bg\.jpg"\)\)/.test(emulator),
    'emulatorjs.css must honour the custom background variable');

const inlinePages = ['routes/game.html', 'routes/music.html', 'catalogues/tvplay.html'];
inlinePages.forEach((rel) => {
    check(/background-image:\s*var\(--ewtv-background-image, url\("\.\.\/images\/bg\.jpg"\)\)/.test(read(rel)),
        rel + ' still hardcodes the default background');
});

const index = read('index.html');
['settings-bg-file', 'settings-bg-upload-btn', 'settings-bg-reset-btn',
 'settings-bg-preview', 'settings-bg-status'].forEach((id) => {
    check(index.includes('id="' + id + '"'), 'index.html is missing #' + id);
});
check(/accept="image\/png,image\/jpeg,image\/webp"/.test(index),
    'background upload must restrict accepted image formats');

const settingsJs = read('js/index.js');
check(/window\.addEventListener\('storage'/.test(settingsJs) && /STORAGE_KEY/.test(settingsJs),
    'Settings must refresh the background preview when another tab changes it');
check(/removeAttribute\('data-i18n'\)/.test(settingsJs) &&
      /setAttribute\('data-i18n', 'settings_bg_none'\)/.test(settingsJs),
    'the filename status must not be overwritten by applyTranslation()');

const keys = [
    'settings_bg_label', 'settings_bg_desc', 'settings_bg_upload', 'settings_bg_reset',
    'settings_bg_preview', 'settings_bg_none', 'settings_bg_invalid', 'settings_bg_too_large',
    'settings_bg_saved', 'settings_bg_reset_done', 'aria_settings_bg_upload'
];
const localesDir = path.join(root, 'js', 'locales');
const localeFiles = fs.readdirSync(localesDir).filter((name) => name.endsWith('.js')).sort();
check(localeFiles.length === 95, 'expected 95 locale files, found ' + localeFiles.length);
const dictionaries = [read('js/translations.js')]
    .concat(localeFiles.map((name) => fs.readFileSync(path.join(localesDir, name), 'utf8')));
dictionaries.forEach((source, i) => {
    const label = i === 0 ? 'js/translations.js' : localeFiles[i - 1];
    keys.forEach((key) => {
        check(new RegExp('\\b' + key + ':\\s*"').test(source), label + ' is missing ' + key);
    });
});

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('checked custom background on ' + htmlFiles.length + ' pages and ' + dictionaries.length + ' dictionaries | ALL OK');
