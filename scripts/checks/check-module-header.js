// Module list header check (run with node).
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failed = 0;
function check(ok, msg) { if (!ok) { failed++; console.log('FAIL ' + msg); } }

const css = read('css/module-header.css');
check(/\.header-right select,[\s\S]*?max-width:\s*180px/.test(css),
    'header dropdowns must have a hard desktop max-width');
check(/max-width:\s*40vw/.test(css),
    'header dropdowns must have a tight mobile max-width');
check(/\.header-right > \.search-box input,[\s\S]*?width:\s*100%/.test(css),
    'search input must fill its flex slot instead of keeping a fixed width');
check(/min-width:\s*0/.test(css), 'flex children must be allowed to shrink');

const pages = [
    'routes/tv.html', 'routes/manga.html', 'routes/music.html',
    'routes/novel.html', 'routes/adult.html', 'routes/comprehensive.html',
    'routes/game.html'
];
pages.forEach((rel) => {
    const html = read(rel);
    const linkAt = html.indexOf('css/module-header.css');
    const styleEnd = html.lastIndexOf('</style>');
    check(linkAt !== -1 && styleEnd !== -1 && linkAt > styleEnd,
        rel + ' must load module-header.css after its inline styles');
});
check(read('sw.js').includes('/css/module-header.css'),
    'sw.js must precache module-header.css');

console.log('module header check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
