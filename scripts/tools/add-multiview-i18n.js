// Add the two multi-view picker strings to the en baseline and every lazy
// locale. Google fills non-Chinese locales; failures and the tightest size
// budgets fall back to English, matching the repo's UNTRANSLATED practice.
// {n} is pinned so the placeholder-parity check stays green.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const corePath = path.join(root, 'js', 'translations.js');
const localesDir = path.join(root, 'js', 'locales');
const dryRun = process.argv.includes('--dry-run');
const BUDGET = 72 * 1024;

const EN = {
    mv_picker_title: 'Select a screen',
    mv_picker_screen: 'Screen {n}'
};
const HAND = {
    'zh-CN': ['选择播放窗口', '窗口 {n}'],
    'zh-TW': ['選擇播放視窗', '視窗 {n}']
};
const TIGHT = new Set(['kn', 'te', 'ml', 'ta', 'od']);

function eolOf(s) { return s.indexOf('\r\n') !== -1 ? '\r\n' : '\n'; }

function addEntries(src, entries, indent, marker, eol) {
    const at = src.lastIndexOf(marker);
    if (at < 0) throw new Error('closing marker not found: ' + JSON.stringify(marker));
    let prefix = src.slice(0, at);
    const clean = prefix.replace(/[ \t]*$/, '');
    if (clean.slice(-1) === '"') prefix = clean + ',' + prefix.slice(clean.length);
    const keys = Object.keys(entries);
    const block = keys.map((k, i) =>
        eol + indent + k + ': ' + JSON.stringify(entries[k]) + (i < keys.length - 1 ? ',' : '')
    ).join('');
    return prefix + block + src.slice(at);
}

// Translations are fetched in batches by fetch-multiview-i18n.ps1 (Node's fetch
// is blocked here); merge whatever batch files exist. Missing pairs fall back.
const transPath = path.join(__dirname, '.mv-trans.json');
const TRANS = fs.existsSync(transPath) ? JSON.parse(fs.readFileSync(transPath, 'utf8')) : {};

function pick(code) {
    if (HAND[code]) return HAND[code];
    const pair = TRANS[code];
    if (!pair || !pair[0]) return null;
    const title = pair[0];
    let screen = pair[1] || '';
    // Google sometimes localises the token ({n} -> {ن}); normalise it back so
    // check-language-selector's placeholder parity stays green.
    if (!/\{n\}/.test(screen)) {
        screen = screen.replace(/\{\s*[^{}\s]{1,14}\s*\}/g, '').trim()
            .replace(/[.。]$/, '') + ' {n}';
    }
    return [title, screen];
}

(async () => {
    const core = fs.readFileSync(corePath, 'utf8');
    const eol = eolOf(core);
    const a = core.indexOf('const translations = {');
    const end = core.indexOf('\n};', a);
    if (a < 0 || end < 0) throw new Error('en baseline not found');
    const enBlock = core.slice(a, end);
    const missing = Object.keys(EN).filter(k => !new RegExp('\\b' + k + ':').test(enBlock));
    if (missing.length) {
        const entries = {};
        missing.forEach(k => { entries[k] = EN[k]; });
        const patched = addEntries(enBlock, entries, '        ', eol + '    }', eol);
        if (!dryRun) fs.writeFileSync(corePath, core.slice(0, a) + patched + core.slice(end));
        console.log('en: +' + missing.length + ' key(s)');
    }

    const codes = fs.readdirSync(localesDir).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
    let done = 0;
    let fallback = 0;
    function run(code) {
        const file = path.join(localesDir, code + '.js');
        const src = fs.readFileSync(file, 'utf8');
        if (Object.keys(EN).every(k => src.includes(k + ':'))) return;
        const pair = pick(code);
        if (!pair) fallback++;
        const entries = pair
            ? { mv_picker_title: pair[0], mv_picker_screen: pair[1] }
            : EN;
        const leol = eolOf(src);
        let out = addEntries(src, entries, '    ', leol + '});', leol);
        if (Buffer.byteLength(out) > BUDGET) {
            fallback++;
            out = addEntries(src, EN, '    ', leol + '});', leol);
        }
        if (!dryRun) fs.writeFileSync(file, out);
        done++;
    }
    codes.forEach(run);
    console.log('locales: ' + done + '/' + codes.length + ' updated, ' + fallback + ' fallback(s)');
})();
