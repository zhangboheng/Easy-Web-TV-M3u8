// Backfill the Source Control OPML import keys into every lazy locale file.
// Google's public gtx endpoint is preferred (r.jina.ai fallback); keys that echo
// English fall back to MyMemory. Resumable: locales with all keys are skipped.
//
// Usage:
//   node scripts/tools/translate-source-opml.js --dry-run
//   node scripts/tools/translate-source-opml.js --only=ja,ko
//   node scripts/tools/translate-source-opml.js            # write all locales
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const localesDir = path.join(root, 'js', 'locales');
const corePath = path.join(root, 'js', 'translations.js');
const dryRun = process.argv.includes('--dry-run');
const force = process.argv.includes('--force');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',').filter(Boolean)) : null;
const SIZE_BUDGET = 72 * 1024;

const KEYS = [
    'source_import_opml_title',
    'source_import_opml_url',
    'source_import_opml_paste',
    'source_import_opml_file',
    'source_import_opml_invalid',
    'source_import_opml_youtube_hint',
    'source_import_opml_podcast_hint'
];
const HAND_WRITTEN = new Set(['zh-CN', 'zh-TW']);
// Reviewed pin for locales where the machine channel echoes English back.
const HAND_OVERRIDES = {
    ja: {
        source_import_opml_podcast_hint: 'OPML のポッドキャスト RSS をローカルの音楽購読に取り込みます。'
    },
    ku: {
        source_import_opml_title: 'OPML împort bike'
    },
    ms: {
        source_import_opml_title: 'Import OPML'
    },
    // Concise Kannada strings keep kn.js under the 72 KiB locale budget.
    kn: {
        source_import_opml_title: 'OPML ಆಮದು',
        source_import_opml_url: 'OPML URL (ಐಚ್ಛಿಕ)',
        source_import_opml_paste: 'OPML XML ಅಂಟಿಸಿ',
        source_import_opml_file: 'OPML ಫೈಲ್',
        source_import_opml_invalid: 'ಅಮಾನ್ಯ OPML/URL',
        source_import_opml_youtube_hint: 'OPMLನಿಂದ YouTube RSS ಆಮದು; ಇತರ ಬಿಟ್ಟುಬಿಡಿ',
        source_import_opml_podcast_hint: 'ಪಾಡ್‌ಕ್ಯಾಸ್ಟ್ RSS ಅನ್ನು ಸಂಗೀತ ಚಂದಾದಾರಿಕೆಗೆ ಆಮದು'
    }
};
const GOOGLE_CODE_MAP = { fil: 'tl', od: 'or' };
const MEMORY_CODE_MAP = { no: 'nb', fil: 'tl', od: 'or' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readEnglish() {
    const source = fs.readFileSync(corePath, 'utf8');
    const out = {};
    for (const key of KEYS) {
        const re = new RegExp('^\\s+' + key + ': ("(?:[^"\\\\]|\\\\.)*")', 'm');
        const m = source.match(re);
        if (!m) throw new Error('missing English key ' + key);
        out[key] = JSON.parse(m[1]);
    }
    return out;
}

function sliceJsonArray(raw, from) {
    let depth = 0, inString = false, escaped = false;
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
        const direct = await fetch(gtx, { signal: AbortSignal.timeout(12000) });
        if (direct.ok) {
            const raw = await direct.text();
            if (raw.trim().startsWith('[[')) {
                const data = JSON.parse(raw);
                const out = (data[0] || []).map((seg) => (seg && seg[0]) || '').join('').trim();
                if (out) return out;
            }
        }
    } catch (err) { /* fall through to reader */ }
    try {
        const res = await fetch('https://r.jina.ai/' + encodeURIComponent(gtx), {
            headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' },
            signal: AbortSignal.timeout(25000)
        });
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
        if (attempt >= 4) throw err;
        await sleep(2000 * attempt);
        return translateGoogle(text, code, attempt + 1);
    }
}


async function translateMyMemory(text, code, attempt = 1) {
    const pair = 'en|' + (MEMORY_CODE_MAP[code] || code);
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
        '&langpair=' + encodeURIComponent(pair);
    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' },
            signal: AbortSignal.timeout(12000)
        });
        if (!res.ok) throw new Error('mymemory ' + res.status);
        const body = await res.json();
        if (body.quotaFinished) throw new Error('quota finished');
        const out = body.responseData && body.responseData.translatedText;
        if (body.responseStatus !== 200 || !out) throw new Error('response ' + body.responseStatus);
        return String(out).trim();
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(600 * attempt);
        return translateMyMemory(text, code, attempt + 1);
    }
}

function normalize(s) {
    return String(s || '').toLowerCase().replace(/[.!?。！？،،\s]+$/g, '').replace(/\s+/g, ' ').trim();
}

function existingKeys(source) {
    const keys = new Set();
    const re = /^\s{4}([A-Za-z0-9_]+):/gm;
    let m;
    while ((m = re.exec(source)) !== null) keys.add(m[1]);
    return keys;
}

function stripKeys(source) {
    return source.split('\n').filter((line) => {
        const m = line.match(/^\s{4}([A-Za-z0-9_]+):/);
        return !(m && KEYS.includes(m[1]));
    }).join('\n')
        .replace(/,\s*\n\}\);\s*$/, '\n});')
        .replace(/\n\s*\n\}\);\s*$/, '\n});');
}

function appendKeys(source, pairs) {
    const at = source.lastIndexOf('\n});');
    if (at === -1) throw new Error('no closing "});"');
    const head = source.slice(0, at);
    const sep = head.endsWith(',') || head.endsWith('{') ? '' : ',';
    const lines = pairs.map(([k, v]) => '    ' + k + ': ' + JSON.stringify(v));
    return head + sep + '\n' + lines.join(',\n') + source.slice(at);
}

const en = readEnglish();
const files = fs.readdirSync(localesDir).filter((f) => f.endsWith('.js'))
    .map((f) => f.replace(/\.js$/, '')).sort();
const targets = files.filter((c) => !HAND_WRITTEN.has(c) && (!only || only.has(c)));
const failures = [];
const echoes = [];
let filled = 0;

async function translateLocale(code) {
    const file = path.join(localesDir, code + '.js');
    let source = fs.readFileSync(file, 'utf8');
    const have = existingKeys(source);
    const missing = force ? KEYS.slice() : KEYS.filter((k) => !have.has(k));
    if (!missing.length) return;
    if (force) source = stripKeys(source);

    let values = null;
    try {
        const out = await translateGoogle(missing.map((k) => en[k]).join('\n'), code);
        const parts = out.split('\n').map((s) => s.trim());
        if (parts.length === missing.length && parts.every(Boolean)) values = parts;
    } catch (err) { /* fall through to per-key MyMemory */ }
    if (!values) {
        values = [];
        for (const key of missing) {
            try { values.push(await translateMyMemory(en[key], code)); }
            catch (err) { failures.push(code + '.' + key + ': ' + err.message); values.push(''); }
        }
    }
    const overrides = HAND_OVERRIDES[code] || {};
    const pairs = [];
    for (let i = 0; i < missing.length; i++) {
        const key = missing[i];
        if (key in overrides) { pairs.push([key, overrides[key]]); continue; }
        let value = String(values[i] || '').replace(/\s+/g, ' ').trim();
        if (!value || normalize(value) === normalize(en[key])) {
            // Google echoes short strings unchanged for some low-resource locales.
            echoes.push(code + '.' + key);
            try { value = await translateMyMemory(en[key], code); }
            catch (err) { failures.push(code + '.' + key + ': ' + err.message); continue; }
            value = String(value || '').replace(/\s+/g, ' ').trim();
        }
        if (!value) continue;
        if (/^[.!?。！؟]/.test(value)) value = value.replace(/^[.!?。！؟]\s*/, '');
        pairs.push([key, value]);
    }
    const next = appendKeys(source, pairs);
    if (Buffer.byteLength(next, 'utf8') > SIZE_BUDGET) {
        failures.push(code + ': size budget exceeded');
        return;
    }
    if (pairs.length && !dryRun) fs.writeFileSync(file, next);
    filled += pairs.length;
    console.log((dryRun ? '[dry] ' : '') + code + ': +' + pairs.length + '/' + missing.length);
}

(async () => {
    const CONCURRENCY = 3;
    let idx = 0;
    const worker = async () => {
        while (idx < targets.length) {
            const code = targets[idx++];
            try { await translateLocale(code); }
            catch (err) { failures.push(code + ': ' + err.message); }
            await sleep(500);
        }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));
    console.log('\nvalues written: ' + filled);
    if (echoes.length) {
        console.log('echoed back unchanged (' + echoes.length + '):');
        echoes.forEach((e) => console.log('  ' + e));
    }
    if (failures.length) {
        console.log('failures (' + failures.length + '):');
        failures.slice(0, 30).forEach((f) => console.log('  ' + f));
        process.exitCode = 1;
    }
})();
