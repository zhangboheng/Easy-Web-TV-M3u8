// Add configured i18n keys to the en baseline and every lazy locale. Texts and
// hand-written overrides come from a JSON config; missing translations fall
// back to English. Placeholders such as {group} are pinned so placeholder
// parity stays green even when Google localises the token.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const corePath = path.join(root, 'js', 'translations.js');
const localesDir = path.join(root, 'js', 'locales');
const args = process.argv.slice(2);
const arg = (name) => {
    const hit = args.find((a) => a.startsWith('--' + name + '='));
    return hit ? hit.slice(name.length + 3) : null;
};
const keysFile = arg('keys') || 'i18n-reader-tv.json';
const dryRun = args.includes('--dry-run');
const BUDGET = 72 * 1024;

const cfg = JSON.parse(fs.readFileSync(path.resolve(__dirname, keysFile), 'utf8'));
const cacheFile = arg('cache') || cfg.cache || '.i18n-keys-trans.json';
const EN = cfg.en;
const HAND = cfg.hand || {};
const KEYS = Object.keys(EN);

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

const cachePath = path.join(__dirname, cacheFile);
const TRANS = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};

function normalize(value, enValue) {
    let out = String(value || '');
    (enValue.match(/\{\w+\}/g) || []).forEach((tok) => {
        if (!out.includes(tok)) {
            out = out.replace(/\{\s*[^{}\s]{1,14}\s*\}/g, '').trim()
                .replace(/[.。]$/, '') + ' ' + tok;
        }
    });
    return out.trim();
}

function pick(code) {
    const raw = HAND[code] || TRANS[code];
    if (!raw) return null;
    return KEYS.map((k, i) => normalize(raw[i], EN[k]));
}

function missingIn(src) {
    return KEYS.filter((k) => !new RegExp('\\b' + k + ':').test(src));
}

(async () => {
    const core = fs.readFileSync(corePath, 'utf8');
    const eol = eolOf(core);
    const a = core.indexOf('const translations = {');
    const end = core.indexOf('\n};', a);
    if (a < 0 || end < 0) throw new Error('en baseline not found');
    const enBlock = core.slice(a, end);
    const missing = missingIn(enBlock);
    if (missing.length) {
        const entries = {};
        missing.forEach((k) => { entries[k] = EN[k]; });
        const patched = addEntries(enBlock, entries, '        ', eol + '    }', eol);
        if (!dryRun) fs.writeFileSync(corePath, core.slice(0, a) + patched + core.slice(end));
        console.log('en: +' + missing.length + ' key(s)');
    }

    const codes = fs.readdirSync(localesDir).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
    let done = 0;
    let fallback = 0;
    function run(code) {
        const file = path.join(localesDir, code + '.js');
        const src = fs.readFileSync(file, 'utf8');
        const keys = missingIn(src);
        if (!keys.length) return;
        const vals = pick(code);
        if (!vals) fallback++;
        const entries = {};
        keys.forEach((k) => {
            const i = KEYS.indexOf(k);
            entries[k] = vals && vals[i] ? vals[i] : EN[k];
        });
        const leol = eolOf(src);
        let out = addEntries(src, entries, '    ', leol + '});', leol);
        if (Buffer.byteLength(out) > BUDGET) {
            fallback++;
            const enEntries = {};
            keys.forEach((k) => { enEntries[k] = EN[k]; });
            out = addEntries(src, enEntries, '    ', leol + '});', leol);
            if (Buffer.byteLength(out) > BUDGET) {
                throw new Error(code + '.js still exceeds the ' + BUDGET +
                    '-byte locale budget after English fallback; shorten existing strings by hand');
            }
        }
        if (!dryRun) fs.writeFileSync(file, out);
        done++;
    }
    codes.forEach(run);
    console.log('locales: ' + done + '/' + codes.length + ' updated, ' + fallback + ' fallback(s)');
})();
