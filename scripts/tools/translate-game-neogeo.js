// Backfill the Neo Geo game strings with real machine translations.
// Google's public gtx endpoint blocks this host directly; r.jina.ai fetches it
// server-side, the same path used by translate-locales.js for the older locales.
//
// Usage:
//   node scripts/tools/translate-game-neogeo.js --dry-run
//   node scripts/tools/translate-game-neogeo.js --only=af,sq
//   node scripts/tools/translate-game-neogeo.js            # write all locales
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const localesDir = path.join(root, 'js', 'game-locales');
const enFile = path.join(root, 'js', 'game-translations.js');
const dryRun = process.argv.includes('--dry-run');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;

const KEYS = [
    'game_neogeo_page_title', 'game_neogeo_demo_title',
    'game_neogeo_demo_desc', 'game_neogeo_demo_hint',
    'game_neogeo_loading', 'game_neogeo_loading_tip',
    'game_neogeo_controls_hint1', 'game_neogeo_controls_hint2',
    'game_neogeo_about_hint'
];

// These were written by hand and are intentionally left alone.
const HAND_WRITTEN = new Set(['zh-CN', 'ja', 'ko', 'fr', 'de', 'es', 'ru']);

// Google echoes the English "Neo Geo Emulator" for these low-resource locales.
const PINNED = {
    am: { game_neogeo_demo_title: 'የ Neo Geo ኢሙሌተር' },
    fil: { game_neogeo_demo_title: 'Emulator ng Neo Geo' },
    fy: { game_neogeo_demo_title: 'Neo Geo-emulator' },
    ha: { game_neogeo_demo_title: 'Emulator na Neo Geo' },
    id: {
        game_neogeo_loading: 'Memulai Neo-Geo Web Port, harap tunggu...',
        game_neogeo_about_hint: 'Neo Geo adalah platform arkade dan konsol rumahan dari SNK. Neo-Geo Web Port menggunakan frontend GPL-3.0-or-later dan EmulatorJS 4.2.3 (GPL-3); core FBNeo yang disematkan bersifat nonkomersial. Judul game dan merek dagang adalah milik masing-masing pemiliknya; tidak ada file game yang disertakan di sini.'
    },
    sn: { game_neogeo_demo_title: 'Emulator yeNeo Geo' },
    sr: {
        game_neogeo_loading: 'Pokreće se Neo-Geo Web Port, sačekajte...',
        game_neogeo_about_hint: 'Neo Geo je SNK-ova platforma za arkadne i kućne konzole. Neo-Geo Web Port koristi frontend pod licencom GPL-3.0-or-later i EmulatorJS 4.2.3 (GPL-3); prikačeno FBNeo jezgro je nekomercijalno. Nazivi igara i zaštitni znakovi pripadaju njihovim vlasnicima; ovde nisu uključene datoteke igara.'
    },
    st: { game_neogeo_demo_title: 'Emulator ea Neo Geo' }
};

// Brand names, file names, versions and technical terms must survive the
// translator unchanged. Longest first so "EmulatorJS 4.2.3" wins over "EmulatorJS".
const TOKENS = [
    'GPL-3.0-or-later', 'EmulatorJS 4.2.3', 'Neo-Geo Web Port',
    'WebAssembly', 'neogeo.zip', 'FBNeo', 'BIOS', 'ROM',
    'GPL-3', 'Neo Geo', 'SNK', '160'
].sort((a, b) => b.length - a.length);

const GOOGLE_CODE_MAP = { fil: 'tl', od: 'or' };
const MEMORY_CODE_MAP = { no: 'nb', fil: 'tl', od: 'or' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readEnglish() {
    const source = fs.readFileSync(enFile, 'utf8');
    const out = {};
    for (const key of KEYS) {
        const re = new RegExp('^\\s*"' + key + '":\\s*("(?:[^"\\\\]|\\\\.)*")', 'm');
        const m = source.match(re);
        if (!m) throw new Error('missing English key ' + key);
        out[key] = JSON.parse(m[1]);
    }
    return out;
}

function protect(text) {
    let out = text;
    const pairs = [];
    const tokens = [];
    TOKENS.forEach((token, i) => {
        if (!out.includes(token)) return;
        const placeholder = 'EWTVTOK' + i;
        out = out.split(token).join(placeholder);
        pairs.push([placeholder, token]);
        tokens.push(token);
    });
    return { text: out, pairs, tokens };
}

function restore(text, pairs) {
    let out = text;
    // Longest placeholder first: EWTVTOK10 must not be reduced to EWTVTOK1 + "0".
    for (const [placeholder, token] of pairs.slice().sort((a, b) => b[0].length - a[0].length)) {
        const pattern = new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        out = out.replace(pattern, token);
    }
    return out;
}

function hasTokens(text, tokens) {
    return tokens.every((token) => text.includes(token));
}

function normalize(s) {
    return String(s).toLowerCase()
        .replace(/[.!?。！？…،،\s]+$/g, '')
        .replace(/\s+/g, ' ').trim();
}

// Google sometimes truncates the reader body; cut the JSON out by balancing
// brackets instead of trusting the last "]]]" in the text.
function sliceJsonArray(raw, from) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = from; i < raw.length; i++) {
        const ch = raw[i];
        if (inString) {
            if (escaped) escaped = false;
            else if (ch === '\\') escaped = true;
            else if (ch === '"') inString = false;
            continue;
        }
        if (ch === '"') inString = true;
        else if (ch === '[') depth++;
        else if (ch === ']') {
            depth--;
            if (depth === 0) return raw.slice(from, i + 1);
        }
    }
    return null;
}

async function translateGoogle(text, code, attempt = 1) {
    const tl = GOOGLE_CODE_MAP[code] || code;
    const gtx = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' +
        encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text);
    try {
        const res = await fetch('https://r.jina.ai/' + encodeURIComponent(gtx), {
            headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' }
        });
        if (res.status === 429) throw new Error('reader 429');
        if (!res.ok) throw new Error('reader ' + res.status);
        const raw = await res.text();
        const at = raw.indexOf('[[[');
        if (at === -1) throw new Error('unexpected reader body');
        const json = sliceJsonArray(raw, at);
        if (!json) throw new Error('unbalanced reader body');
        const data = JSON.parse(json);
        const out = (data[0] || []).map((seg) => (seg && seg[0]) || '').join('').trim();
        if (!out) throw new Error('empty translation');
        return out;
    } catch (err) {
        if (attempt >= 5) throw err;
        await sleep(2500 * attempt);
        return translateGoogle(text, code, attempt + 1);
    }
}

// One request carries all nine keys: Google keeps the newlines we joined with,
// and the reader proxy throttles on request count.
async function translateGoogleBatch(texts, code, attempt = 1) {
    try {
        const out = await translateGoogle(texts.join('\n'), code, 1);
        const parts = out.split('\n').map((s) => s.trim());
        if (parts.length !== texts.length) {
            throw new Error('batch split into ' + parts.length + ' of ' + texts.length + ' lines');
        }
        if (parts.some((p) => !p)) throw new Error('batch produced an empty line');
        return parts;
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(3000 * attempt);
        return translateGoogleBatch(texts, code, attempt + 1);
    }
}

async function translateMyMemory(text, code, attempt = 1) {
    const pair = 'en|' + (MEMORY_CODE_MAP[code] || code);
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
        '&langpair=' + encodeURIComponent(pair);
    try {
        const res = await fetch(url, { headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' } });
        if (res.status === 429) throw new Error('rate limited (429)');
        const body = await res.json();
        if (body.quotaFinished) throw new Error('quota finished');
        const out = body.responseData && body.responseData.translatedText;
        if (body.responseStatus !== 200 || !out) {
            throw new Error('response ' + body.responseStatus + ' ' + (body.responseDetails || ''));
        }
        return String(out).trim();
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(600 * attempt);
        return translateMyMemory(text, code, attempt + 1);
    }
}

function stripKeys(source) {
    const lines = source.split('\n').filter((line) => {
        const m = line.match(/^\s{4}"?([A-Za-z0-9_]+)"?:/);
        return !(m && KEYS.indexOf(m[1]) !== -1);
    });
    return lines.join('\n')
        .replace(/,\s*\n\}\);\s*$/, '\n});')
        .replace(/\n\s*\n\}\);\s*$/, '\n});');
}

function appendKeys(source, pairs) {
    const at = source.lastIndexOf('\n});');
    if (at === -1) throw new Error('no closing "});"');
    const head = source.slice(0, at);
    const sep = head.endsWith(',') || head.endsWith('{') ? '' : ',';
    const lines = pairs.map(([k, v]) => '    "' + k + '": ' + JSON.stringify(v));
    return head + sep + '\n' + lines.join(',\n') + source.slice(at);
}


function isEcho(source, translated) {
    return normalize(source) === normalize(translated);
}

(async () => {
    const en = readEnglish();
    const files = fs.readdirSync(localesDir).filter((f) => f.endsWith('.js'))
        .map((f) => f.replace(/\.js$/, '')).sort();
    const targets = files.filter((code) =>
        !HAND_WRITTEN.has(code) && (!only || only.has(code)));
    const failures = [];
    let filled = 0;

    for (const code of targets) {
        const file = path.join(localesDir, code + '.js');
        const source = stripKeys(fs.readFileSync(file, 'utf8'));
        const prepared = KEYS.map((key) => protect(en[key]));
        const sent = prepared.map((p) => p.text);
        let values;
        try {
            values = await translateGoogleBatch(sent, code);
        } catch (err) {
            failures.push(code + ': ' + err.message);
            console.log(code + ': FAILED ' + err.message);
            continue;
        }

        const pairs = [];
        for (let i = 0; i < KEYS.length; i++) {
            const key = KEYS[i];
            let value = restore(values[i], prepared[i].pairs);
            if (!hasTokens(value, prepared[i].tokens)) {
                const missing = prepared[i].tokens.filter((t) => !value.includes(t));
                failures.push(code + '.' + key + ': lost protected token ' + missing.join(','));
                if (dryRun) console.error('  ' + key + ' raw: ' + JSON.stringify(values[i]) +
                    '\n  restored: ' + JSON.stringify(value));
                value = en[key];
            }
            // "Neo Geo" is a proper noun; an unchanged proper noun is correct.
            // For prose, fall back to MyMemory when Google echoes English.
            if (key !== 'game_neogeo_page_title' && isEcho(en[key], value)) {
                try {
                    const alt = protect(await translateMyMemory(en[key], code));
                    const candidate = restore(alt.text, alt.pairs);
                    if (!isEcho(en[key], candidate) && hasTokens(candidate, alt.tokens)) {
                        value = candidate;
                    }
                } catch (err) {
                    failures.push(code + '.' + key + ' mymemory: ' + err.message);
                }
            }
            if (PINNED[code] && PINNED[code][key]) value = PINNED[code][key];
            pairs.push([key, value]);
        }

        if (!dryRun) fs.writeFileSync(file, appendKeys(source, pairs));
        filled += pairs.length;
        console.log((dryRun ? '[dry] ' : '') + code + ': ' + pairs.length + '/' + KEYS.length +
            (failures.length ? ' (failures so far: ' + failures.length + ')' : ''));
        // The reader proxy throttles at roughly 17 requests/minute.
        await sleep(3500);
    }

    console.log('\nvalues ' + (dryRun ? 'previewed' : 'written') + ': ' + filled);
    if (failures.length) {
        console.log('failures (' + failures.length + '):');
        failures.slice(0, 30).forEach((f) => console.log('  ' + f));
        process.exitCode = 1;
    }
})();

