// Player toolbar long-title check (run with node).
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failed = 0;
function check(ok, msg) { if (!ok) { failed++; console.log('FAIL ' + msg); } }

const css = read('css/player-toolbar.css');
check(/\.toolbar-left\s*\{[^}]*flex:\s*1 1 auto[^}]*min-width:\s*0/.test(css),
    'toolbar-left must shrink but never force right-side buttons off screen');
check(/\.toolbar-title\s*\{[^}]*min-width:\s*0[^}]*max-width:\s*none/.test(css),
    'toolbar title must be allowed to shrink past any page-local max-width');
check(/\.toolbar-title span\s*\{[^}]*text-overflow:\s*ellipsis/.test(css),
    'long titles must ellipsize');
check(/\.toolbar-right\s*\{[^}]*flex:\s*0 0 auto/.test(css),
    'right-side controls must keep their intrinsic size');

const pages = [
    'catalogues/tvplay.html', 'catalogues/complay.html', 'catalogues/mangaplay.html',
    'catalogues/musicplay.html', 'catalogues/podcastplay.html', 'catalogues/radioplay.html',
    'catalogues/novelplay.html', 'catalogues/adultplay.html'
];
pages.forEach((rel) => {
    const html = read(rel);
    const linkAt = html.indexOf('css/player-toolbar.css');
    const styleEnd = html.lastIndexOf('</style>');
    check(linkAt !== -1 && styleEnd !== -1 && linkAt > styleEnd,
        rel + ' must load player-toolbar.css after its inline styles');
});
check(read('sw.js').includes('/css/player-toolbar.css'),
    'sw.js must precache player-toolbar.css');

console.log('player toolbar check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
