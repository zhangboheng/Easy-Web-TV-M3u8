// Shared loading/empty state centering check (run with node).
// The eight module pages must load the shared stylesheet after their inline
// styles, and that stylesheet must centre loading/empty states inside the
// result containers rather than leaving them in the first grid cell.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failed = 0;
function check(cond, msg) { if (!cond) { failed++; console.log('FAIL ' + msg); } }

const css = read('css/state-centering.css');
check(/\.items-grid\s*>\s*\.no-results\s*\{[^}]*position:\s*absolute[^}]*top:\s*50%[^}]*left:\s*50%[^}]*transform:\s*translate\(-50%,\s*-50%\)/.test(css),
    'state-centering.css must centre TV/Radio no-result states in the items grid');
check(/\.game-grid[\s\S]{0,200}\.artist-grid\s*\{[^}]*min-height:\s*100%/.test(css) &&
      /\.game-grid\s*>\s*\.no-results[\s\S]{0,240}justify-content:\s*center/.test(css),
    'state-centering.css must give empty game/artist grids height and centre their states');
check(/\.podcast-grid\s*>\s*\.podcast-empty\s*\{[^}]*inset:\s*0[^}]*justify-content:\s*center/.test(css),
    'state-centering.css must centre podcast empty states in the available panel');
check(/\.content-grid\s*>\s*\.loading-state[\s\S]{0,700}\.content-grid\.has-results:has\(> \.empty-state\)/.test(css),
    'state-centering.css must centre card-grid states even with a stale has-results class');

const pages = [
    'routes/tv.html', 'routes/comprehensive.html', 'routes/radio.html',
    'routes/music.html', 'routes/adult.html', 'routes/novel.html',
    'routes/manga.html', 'routes/game.html'
];
pages.forEach((rel) => {
    const html = read(rel);
    const linkAt = html.indexOf('css/state-centering.css');
    const styleEnd = html.lastIndexOf('</style>');
    check(linkAt !== -1 && styleEnd !== -1 && linkAt > styleEnd,
        rel + ' must load state-centering.css after its inline styles');
});

const music = read('routes/music.html');
check(music.includes('#podcast.discovery-open #podcastEmpty') &&
      !music.includes('#podcast.discovery-open .podcast-empty'),
    'routes/music.html must hide only the local podcast empty state while online discovery is open');

console.log('state centering check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
