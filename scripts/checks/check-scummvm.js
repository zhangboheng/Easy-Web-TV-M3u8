// Validate the ScummVM hot-link registry (v8.7.5).
// Usage: node scripts/checks/check-scummvm.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
function check(cond, msg) { if (!cond) failures.push(msg); }

const BASE = 'https://scummvm.kuendig.io/scummvm.html';
function scummVmHash(p, id) {
    return BASE + '#--path=/data/games/' + p + ' ' + id;
}

const src = read('js/toscummvm.js');
check(/var SCUMVM_BASE = 'https:\/\/scummvm\.kuendig\.io\/scummvm\.html';/.test(src),
    'toscummvm.js must hot-link the official ScummVM player');
check(/HotlinkPlayer\.createPlayer\(/.test(src), 'toscummvm.js must use HotlinkPlayer.createPlayer');

const block = src.match(/var SCUMVM_GAMES = \[([\s\S]*?)\n\];/);
check(Boolean(block), 'toscummvm.js must declare a SCUMVM_GAMES registry');
let games = [];
if (block) {
    try {
        games = eval('[' + block[1] + ']');
    } catch (e) {
        check(false, 'SCUMVM_GAMES cannot be evaluated: ' + (e && e.message));
    }
}

check(games.length >= 30, 'ScummVM registry needs at least 30 public demo presets');
const seen = new Set();
games.forEach((game) => {
    const label = game && game.name ? game.name : '<unnamed>';
    check(typeof game.name === 'string' && game.name.length > 0, label + ' has no name');
    check(typeof game.path === 'string' && /^[a-z0-9][a-z0-9_.\/-]*$/.test(game.path),
        label + ' has an unsafe data path: ' + game.path);
    check(typeof game.gameId === 'string' && /^[a-z0-9]+:[a-z0-9_-]+$/.test(game.gameId),
        label + ' has an invalid ScummVM game id: ' + game.gameId);
    check(game.url === scummVmHash(game.path, game.gameId),
        label + ' URL does not match the documented hash contract');
    if (seen.has(game.path)) check(false, 'duplicate ScummVM data path: ' + game.path);
    seen.add(game.path);
});

const route = read('routes/scummvm.html');
check(route.indexOf('id="scummvmFrame"') !== -1, 'routes/scummvm.html is missing scummvmFrame');
check(route.indexOf('id="loadingOverlay"') !== -1, 'routes/scummvm.html is missing loadingOverlay');
check(!/loading\s*=\s*["']lazy["']/i.test(route), 'routes/scummvm.html must not lazy-load its iframe');
check(!fs.existsSync(path.join(root, 'data', 'scummvm')),
    'ScummVM integration must not bundle game data under data/scummvm/');

const catalogue = read('js/togame.js');
const card = catalogue.match(/\{\s*id:\s*254,[\s\S]*?\n    \}/);
check(Boolean(card), 'togame.js must declare the ScummVM catalogue card (id 254)');
if (card) {
    check(/name:\s*'ScummVM Classic Adventures'/.test(card[0]),
        'ScummVM card has an unexpected name');
    check(/category:\s*'recomp'/.test(card[0]),
        'ScummVM card must be in the recomp category');
    check(/url:\s*'\.\.\/routes\/scummvm\.html'/.test(card[0]),
        'ScummVM card must link to routes/scummvm.html');
}
const backCategory = src.match(/window\.location\.href\s*=\s*'\.\.\/routes\/game\.html\?category=([a-z]+)'/);
check(Boolean(backCategory) && backCategory[1] === 'recomp',
    'ScummVM back link must return to the recomp category');

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('scummvm registry: ' + games.length + ' demos | ALL OK');
