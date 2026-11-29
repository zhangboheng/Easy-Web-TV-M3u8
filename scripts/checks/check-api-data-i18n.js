// Guard: API-returned content must never be translated.
// Usage: node scripts/checks/check-api-data-i18n.js
//
// Data that comes back from a source API (CMS category names, station/channel
// names, manga genres, RSS titles...) is displayed exactly as the API sent it.
// The interface dictionary only covers our own chrome. Two shortcuts are
// tempting and both are regressions:
//   1. a Chinese->English (or any name->label) table that rewrites API values
//      ("动作片" -> "Action"), which hides the real name from the user;
//   2. a translated unit glued to an API number ("1622 stations" -> "1622 个电台").
// This check fails if such a table comes back into a page script.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const jsDir = path.join(root, 'js');
const failures = [];

// A lookup table whose keys are non-latin text and whose values are latin
// labels is the signature of API-data translation ("'动作片': 'Action'").
const LATIN_VALUE = /['"][^\x00-\x7F]{1,20}['"]\s*:\s*['"][A-Za-z][^'"]*['"]/;
// Only *MAP style tables are inspected: ternaries such as
// `zh ? '全部' : 'All'` are our own chrome and legitimate.
const TABLE_DECL = /(?:var|let|const)\s+([A-Za-z_$][\w$]*(?:MAP|Map|LABELS|LABEL_TABLE))\s*=\s*\{/g;

fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).forEach((file) => {
    const rel = 'js/' + file;
    const src = fs.readFileSync(path.join(jsDir, file), 'utf8');
    let decl;
    TABLE_DECL.lastIndex = 0;
    while ((decl = TABLE_DECL.exec(src)) !== null) {
        const start = src.indexOf('{', decl.index);
        let depth = 0;
        let end = start;
        for (; end < src.length; end++) {
            const ch = src[end];
            if (ch === '{') depth++;
            else if (ch === '}') { depth--; if (depth === 0) break; }
        }
        const body = src.slice(start, end + 1);
        if (LATIN_VALUE.test(body)) {
            const line = src.slice(0, decl.index).split('\n').length;
            failures.push(rel + ':' + line + ' ' + decl[1]
                + ' translates API text into labels — display the API value as-is');
        }
    }
});

// The CMS category helper must stay a pass-through (it used to consult
// TC_CATEGORY_MAP and print English names in a non-Chinese UI).
const tcSrc = fs.readFileSync(path.join(jsDir, 'tocomprehensive.js'), 'utf8');
const fn = tcSrc.match(/function tcCategory\(name\)\s*\{([\s\S]*?)\n\}/);
if (!fn) {
    failures.push('js/tocomprehensive.js: tcCategory() is gone — categories are rendered somewhere else now');
} else if (/MAP|\[clean\]|tcT\(/.test(fn[1])) {
    failures.push('js/tocomprehensive.js: tcCategory() translates API category names again');
}

if (failures.length) {
    console.log('api-data i18n check: ' + failures.length + ' problem(s)');
    failures.forEach((f) => console.log('  - ' + f));
    process.exit(1);
}
console.log('api-data i18n check: API names are displayed as returned | ALL OK');
