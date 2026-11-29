// Settings P1 check (run with node).
// Usage: node scripts/checks/check-settings-p1.js
//
// Guards the three P1 features: a "follow system" theme choice, backups that
// carry the local-media IndexedDB (progress + staged-file metadata), and a UI
// action that reorders built-in proxies by health.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('index.html');
const js = read('js/index.js');
const core = read('js/local-media-core.js');
const body = (name) => (js.match(new RegExp(name + ':\\s*function[\\s\\S]*?\\n    \\},')) || [''])[0];
const exp = body('exportData');
const imp = body('importData');
const workflow = read('.github/workflows/checks.yml');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

// --- Theme: system / light / dark -----------------------------------------
check(/id="theme-mode-select"/.test(html), 'Appearance must offer a theme-mode select');
check(/matchMedia\(['"]\(prefers-color-scheme: dark\)['"]\)/.test(js),
    'ThemeManager must listen to prefers-color-scheme');
check(/addEventListener\(['"]change['"]/.test(js) && /prefers-color-scheme/.test(js),
    'ThemeManager must follow live OS theme changes in system mode');
check(/themeMode/.test(js), 'ThemeManager must persist the selected mode');
check(!/localStorage\.setItem\(['"]theme['"],\s*['"]system['"]\)/.test(js),
    'system mode must not write theme="system" (would break other consumers)');

// --- Backup: localStorage + IndexedDB -------------------------------------
check(/exportSnapshot/.test(exp), 'exportData must include the local-media IndexedDB snapshot');
check(/importSnapshot/.test(imp), 'importData must restore the local-media IndexedDB snapshot');
check(/localMedia/.test(exp) && /localMedia/.test(imp),
    'backup payload must carry a localMedia section');
check(/getAll/.test(core) && /exportSnapshot/.test(core),
    'LocalMediaCore must expose an IndexedDB export helper');
check(/importSnapshot/.test(core),
    'LocalMediaCore must expose an IndexedDB import helper');
check(/STORE_HANDLES/.test(core) && /STORE_PROGRESS/.test(core) && /STORE_FILES/.test(core),
    'local-media export must cover handles, progress and staged files');

// --- Proxy: reorder by health ---------------------------------------------
check(/id="proxy-health-reorder-btn"/.test(html),
    'Proxy Health must offer a "reorder by health" button');
check(/reorderByHealth/.test(js), 'ProxySettings must implement reorderByHealth()');
check(/reorderBuiltins/.test(js), 'reorderByHealth must call ProxyConfig.reorderBuiltins()');
check(/getHealth\(\)/.test(js), 'reorderByHealth must rank proxies using getHealth()');

check(/check-settings-p1\.js/.test(workflow), 'checks.yml must run check-settings-p1.js');

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('settings P1: ALL OK');
