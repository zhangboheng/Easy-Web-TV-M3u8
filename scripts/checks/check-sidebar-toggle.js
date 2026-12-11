// Shared mobile sidebar toggle check (run with node)
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failed = 0;
function check(cond, msg) { if (!cond) { failed++; console.log('FAIL ' + msg); } }

const css = read('css/sidebar-toggle.css');
check(/max-width: 768px/.test(css) &&
      /left: 0 !important/.test(css) && /top: 50% !important/.test(css) &&
      /position: fixed !important/.test(css) &&
      /translateY\(-50%\) !important/.test(css) &&
      /left: 250px !important/.test(css) &&
      /rotate\(180deg\) !important/.test(css) && /rotate\(0\) !important/.test(css) &&
      !/(^|\s)(width|height|background|border|border-radius|box-shadow|color|font-size)\s*:/m.test(css),
    'sidebar-toggle.css must keep edge-centred geometry and flip the chevron without changing button styling');

const pages = [
    'routes/game.html', 'routes/manga.html', 'routes/novel.html',
    'routes/comprehensive.html', 'routes/adult.html', 'routes/music.html',
    'catalogues/complay.html', 'catalogues/tvplay.html', 'catalogues/adultplay.html',
    'catalogues/musicplay.html', 'catalogues/novelplay.html', 'catalogues/podcastplay.html',
    'catalogues/radioplay.html', 'catalogues/mangaplay.html'
];

pages.forEach((rel) => {
    const html = read(rel);
    const linkAt = html.indexOf('css/sidebar-toggle.css');
    const styleEnd = html.lastIndexOf('</style>');
    check(linkAt !== -1 && styleEnd !== -1 && linkAt > styleEnd,
        rel + ' must load sidebar-toggle.css after its inline styles');

    // The desktop handle is absolutely positioned inside .sidebar, so its left
    // offset must equal the sidebar width or a visible gap appears.
    const sidebarWidth = html.match(/\.sidebar\s*\{[^}]*?\bwidth:\s*(\d+)px/);
    const toggleLeft = html.match(/\.toggle-sidebar\s*\{[^}]*?\bleft:\s*(\d+)px/);
    check(sidebarWidth && toggleLeft && Number(sidebarWidth[1]) === Number(toggleLeft[1]),
        rel + ' desktop toggle left must match sidebar width');
});

console.log('sidebar toggle check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
