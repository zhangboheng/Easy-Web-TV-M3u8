// Player-shell overlay check (v8.6.4 hotfix).
// Usage: node scripts/checks/check-player-shell.js
//
// Eight catalogue player pages have their own inline <style>. On phones their
// mobile drawer used to start at top:0 with z-index <= the full-width toolbar,
// so the toolbar covered the drawer header and search field. They now share
// css/player-shell.css (loaded after the inline style) and js/player-shell.js.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

const pages = [
    'tvplay', 'adultplay', 'complay', 'mangaplay',
    'musicplay', 'novelplay', 'podcastplay', 'radioplay'
];

const css = read('css/player-shell.css');
const js = read('js/player-shell.js');

check(/--player-toolbar-h:\s*60px/.test(css),
    'player-shell.css must define the default --player-toolbar-h');
check(/@media screen and \(max-width: 768px\)/.test(css),
    'player-shell.css must scope the fix to phone widths');
check(/\.sidebar\.show-mobile\s*\{[\s\S]*?top:\s*var\(--player-toolbar-h\)[\s\S]*?height:\s*calc\(100vh[^\n]*\n[\s\S]*?height:\s*calc\(100dvh[\s\S]*?z-index:\s*300/.test(css),
    'player-shell.css must place the mobile drawer below the toolbar (100vh fallback + 100dvh + z-index 300)');
check(/\.toggle-sidebar:focus-visible\s*\{[\s\S]*?outline:/.test(css),
    'player-shell.css must keep a visible focus ring for the now-focusable drawer handle');
check(/\.sidebar-backdrop\s*\{[\s\S]*?z-index:\s*280/.test(css),
    'player-shell.css must style a backdrop below the drawer but above content');
// Declared inside the media query it used to become a stretched flex item on
// tablets/desktop; the base rule must stay outside.
const cssBeforeMedia = css.slice(0, css.indexOf('@media'));
check(/\.sidebar-backdrop\s*\{[\s\S]*?display:\s*none/.test(cssBeforeMedia),
    'player-shell.css must keep the backdrop out of flow at every width (base rule before the media query)');
check(/MutationObserver/.test(js),
    'player-shell.js must watch the sidebar/toolbar class for page-driven toggles');
check(/setProperty\('--player-toolbar-h'/.test(js),
    'player-shell.js must keep --player-toolbar-h in sync with the real toolbar height');
check(/classList\.remove\('show-mobile'\)/.test(js),
    'player-shell.js must close the drawer on backdrop click or Escape');
// #toggleSidebar lives inside #sidebar: marking the drawer aria-hidden would
// hide the only control that reopens it and trap focus on close.
check(!/setAttribute\('aria-hidden'/.test(js.replace(/backdrop\.setAttribute\('aria-hidden'[^\n]*\n/g, '')),
    'player-shell.js must not set aria-hidden on the drawer (it contains #toggleSidebar)');
check(/setAttribute\('role',\s*'button'\)/.test(js) && /setAttribute\('tabindex',\s*'0'\)/.test(js),
    'player-shell.js must expose #toggleSidebar as a keyboard-reachable button');
check(/stopPropagation\(\)/.test(js),
    'player-shell.js must stop Space from reaching the document play/pause shortcut');
// A page script that bails out early (missing URL param) used to leave a dead
// drawer handle.
check(/bindToggleFallback/.test(js) && /fallbackToggle/.test(js),
    'player-shell.js must toggle the drawer when the page never bound the handle');
// ...and that snapshot check has to stay synchronous inside the click dispatch.
// For a native click the browser runs a microtask checkpoint after EVERY
// listener callback, so a Promise (or setTimeout) scheduled in the capture
// phase fires BEFORE the page's own listener: its toggle and ours cancel out
// and the drawer never opens. That is the v8.6.4 regression this guards.
check(!/Promise\.resolve\(\)/.test(js) && !/setTimeout\(/.test(js),
    'player-shell.js must decide the drawer fallback synchronously, not in a microtask/timeout');
check(/document\.addEventListener\('click', function\(event\) \{\s*if \(isToggleClick\(event\)\) event\.ewtvDrawerBefore/.test(js),
    'player-shell.js must snapshot the drawer state in the document capture phase');
check(/if \(drawerState\(side\) === event\.ewtvDrawerBefore\) fallbackToggle\(side\);/.test(js),
    'player-shell.js must compare the snapshot in the document bubble phase (after the page handler)');
check(/visibility:\s*hidden/.test(css) && /\.sidebar\.show-mobile \.sidebar-content[\s\S]*?visibility:\s*visible/.test(css),
    'player-shell.css must keep the closed drawer content out of the tab order');

pages.forEach((page) => {
    const html = read('catalogues/' + page + '.html');
    const styleEnd = html.indexOf('</style>');
    const cssPos = html.indexOf('css/player-shell.css');
    const jsPos = html.indexOf('js/player-shell.js');
    check(cssPos !== -1 && styleEnd !== -1 && cssPos > styleEnd,
        page + '.html must load css/player-shell.css after its inline </style>');
    check(jsPos !== -1, page + '.html must load js/player-shell.js');
    check(/\.sidebar\.show-mobile\s*\{/.test(html),
        page + '.html must keep its .sidebar.show-mobile mobile drawer rules');
    check(/id="toggleSidebar"/.test(html) && /id="sidebar"/.test(html),
        page + '.html must keep #toggleSidebar and #sidebar for the shared sync');
});

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('player shell overlay: ' + pages.length + ' pages | ALL OK');
