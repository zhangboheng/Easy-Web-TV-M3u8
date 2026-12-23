// Return navigation checks (run with node)
// Usage: node scripts/checks/check-return-nav.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
let failed = 0;
function check(cond, msg) {
    if (!cond) { failed++; console.log('FAIL ' + msg); }
}

const helperSrc = fs.readFileSync(path.join(root, 'js', 'return-nav.js'), 'utf8');
check(/sessionStorage/.test(helperSrc) && /function capture/.test(helperSrc) &&
      /function restore/.test(helperSrc) && /function go/.test(helperSrc) &&
      /stopImmediatePropagation/.test(helperSrc),
    'return-nav.js must capture, restore and intercept Back in capture phase');
check(/function safeTarget/.test(helperSrc) && /routes\/[A-Za-z0-9_-]+\.html/.test(helperSrc),
    'return targets must be whitelisted to in-app route pages');
check(/snapshot: snapshot/.test(helperSrc) && /function snapshot/.test(helperSrc),
    'return-nav.js must expose an explicit snapshot() for programmatic navigation');
check(/persistSelect: persistSelect/.test(helperSrc) && /function persistSelect/.test(helperSrc) &&
      /\.item-card,\s*\.favorite-item/.test(helperSrc) &&
      /\.remove-fav/.test(helperSrc),
    'return-nav.js must persist source dropdowns and snapshot delegated card clicks without stale control snapshots');

const sourcePages = ['comprehensive', 'manga', 'novel', 'music', 'radio', 'tv', 'adult', 'game'];
const playerPages = ['complay', 'mangaplay', 'novelplay', 'musicplay', 'podcastplay',
    'radioplay', 'tvplay', 'adultplay', 'gameplay'];
sourcePages.concat(playerPages).forEach(function (name) {
    const dir = playerPages.indexOf(name) === -1 ? 'routes' : 'catalogues';
    const file = fs.readFileSync(path.join(root, dir, name + '.html'), 'utf8');
    check(/<script src="\.\.\/js\/return-nav\.js"><\/script>/.test(file),
        dir + '/' + name + '.html must load return-nav.js');
    if (dir === 'catalogues') check(/id="backBtn"/.test(file),
        dir + '/' + name + '.html must have a #backBtn to intercept');
});
check(/\/js\/return-nav\.js/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')),
    'service worker must precache return-nav.js for offline use');

// --- Minimal DOM/window stubs -----------------------------------------------
function makeElement(opts) {
    const o = opts || {};
    const classes = new Set(o.classes || []);
    const attrs = Object.assign({}, o.attrs || {});
    return {
        id: o.id || '', tagName: o.tag || 'DIV', type: o.type || '',
        attrs: attrs,
        value: o.value || '', clicked: 0, events: [],
        getAttribute: function (name) { return name === 'href' ? (o.href || '') : (attrs[name] || null); },
        setAttribute: function (name, value) { attrs[name] = value; },
        classList: {
            contains: function (c) { return classes.has(c); },
            add: function (c) { classes.add(c); },
            remove: function (c) { classes.delete(c); }
        },
        click: function () { this.clicked++; },
        dispatchEvent: function (event) { this.events.push(event.type); return true; },
        closest: function () { return o.closest || null; }
    };
}

function makeStore() {
    const data = {};
    return {
        data: data,
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
        setItem: function (k, v) { data[k] = String(v); },
        removeItem: function (k) { delete data[k]; }
    };
}

function makeHarness(pageUrl) {
    const sessionStore = makeStore();
    const localStore = makeStore();
    const listeners = {};
    const location = new URL(pageUrl);
    const win = {
        location: location,
        scrollY: 420,
        scrollTo: function () {},
        sessionStorage: sessionStore,
        localStorage: localStore
    };
    win.document = {
        readyState: 'loading', // prevent auto restore from the install() call
        addEventListener: function (type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
        querySelectorAll: function (selector) {
            if (selector === '[data-id]') return win.nodes.filter(function (n) { return n.attrs['data-id']; });
            if (selector === '.tab-btn[data-tab]') return win.nodes.filter(function (n) {
                return n.classList.contains('tab-btn') && n.attrs['data-tab'];
            });
            return win.nodes;
        },
        getElementById: function (id) { return win.byId[id] || null; }
    };
    win.nodes = [];
    win.byId = {};
    win.emit = function (type, event) {
        (listeners[type] || []).forEach(function (fn) { fn(event); });
    };
    win.stored = sessionStore.data;
    win.localStored = localStore.data;
    global.window = win;
    return win;
}

// --- Behavior: capture -> go -> restore -------------------------------------
const win = makeHarness('file:///app/routes/comprehensive.html?source=x');
global.KeyboardEvent = global.KeyboardEvent || global.Event; // Node has no KeyboardEvent
const ReturnNav = require(path.join(root, 'js', 'return-nav.js'));

check(ReturnNav.playerName('/app/catalogues/complay.html?web=x') === 'complay.html',
    'playerName must recognize every catalogues/*play.html page');
check(ReturnNav.safeTarget('javascript:alert(1)') === '' &&
      ReturnNav.safeTarget('https://evil.example/routes/manga.html') === '' &&
      ReturnNav.safeTarget('../catalogues/complay.html') === '' &&
      ReturnNav.safeTarget('/app/routes/manga.html?page=2') === 'file:///app/routes/manga.html?page=2',
    'safeTarget must reject scripts, external hosts and player pages');

const sourceSelect = makeElement({ id: 'sourceSelect', tag: 'SELECT', value: 'rule:ikunzy' });
const category = makeElement({ attrs: { 'data-id': '35' }, classes: ['active', 'category-item'] });
const tab = makeElement({ attrs: { 'data-tab': 'online' }, classes: ['tab-btn', 'active'] });
const search = makeElement({ id: 'searchInput', tag: 'INPUT', type: 'text', value: '武炼' });
win.nodes = [sourceSelect, category, tab, search];
win.byId = { sourceSelect: sourceSelect, searchInput: search };
win.emit('click', clickEvent(makeElement({ href: '../catalogues/complay.html?web=42' })));
const state = ReturnNav.read();
check(!!state && state.player === 'complay.html' &&
      state.from === 'file:///app/routes/comprehensive.html?source=x',
    'clicking a player card must snapshot the source page URL and player');
check(state.selects.sourceSelect === 'rule:ikunzy' && state.actives['35'] === true &&
      state.actives['tab:online'] === true && state.inputs.searchInput === '武炼',
    'snapshot must include dropdown, category, tab and search values');
check(state.scrollY === 420, 'snapshot must include scroll position');

// Clicking links while already inside a player must not overwrite the snapshot.
win.location.href = 'file:///app/catalogues/complay.html?web=42';
win.emit('click', clickEvent(makeElement({ href: '../catalogues/mangaplay.html?m=x' })));
check(ReturnNav.read().player === 'complay.html',
    'a player must not overwrite the original list-page snapshot');

// Back on the matching player returns to the exact source page and consumes state.
const back = makeElement({});
const backEvent = clickEvent(back, true);
win.emit('click', backEvent);
check(backEvent.defaultPrevented && backEvent.stopped,
    'Back on a player must override its hard-coded handler when a snapshot exists');
check(win.location.href === 'file:///app/routes/comprehensive.html?source=x' &&
      ReturnNav.read().returning === true,
    'Back must restore the source URL and keep the snapshot for the destination to consume');

// Without a snapshot (or after it was consumed), Back is left to the original handler.
ReturnNav.clear();
const noStateEvent = clickEvent(makeElement({}), true);
win.emit('click', noStateEvent);
check(!noStateEvent.defaultPrevented, 'Back must not be intercepted without a snapshot');

// Restore applies dropdown/category/tab/search after returning to the list page.
const selected = makeElement({ id: 'sourceSelect', tag: 'SELECT', value: 'default' });
const cat = makeElement({ attrs: { 'data-id': '35' }, classes: ['category-item'] });
const tabBtn = makeElement({ attrs: { 'data-tab': 'online' }, classes: ['tab-btn'] });
const box = makeElement({ id: 'searchInput', tag: 'INPUT', type: 'text', value: '' });
win.nodes = [selected, cat, tabBtn, box];
win.byId = { sourceSelect: selected, searchInput: box };
ReturnNav.write({
    player: 'complay.html', from: 'file:///app/routes/comprehensive.html?source=x',
    selects: { sourceSelect: 'rule:ikunzy' },
    actives: { '35': true, 'tab:online': true },
    inputs: { searchInput: '武炼' }, scrollY: 420
});
win.location.href = 'file:///app/routes/comprehensive.html?source=x';
const restored = ReturnNav.restore(win.document);
check(restored === true && selected.value === 'rule:ikunzy' &&
      selected.events.indexOf('change') !== -1 && cat.clicked === 1 && tabBtn.clicked === 1 &&
      box.value === '武炼' && box.events.indexOf('keypress') !== -1,
    'restore must replay dropdown, active category/tab and search values');
check(ReturnNav.read() === null, 'restore must consume the snapshot after replaying it');

// All source dropdowns must survive a fresh page load (browser Back without
// BFCache, or fallback Back) rather than snapping to option #1.
[['js/tocomprehensive.js', 'THEATER_SOURCE_KEY'],
 ['js/toadult.js', 'ewtv-adult-source'],
 ['js/tomanga.js', 'ewtv-manga-source'],
 ['js/tonovel.js', 'ewtv-novel-source'],
 ['js/tomusic.js', 'MUSIC_SOURCE_KEY']].forEach(function (pair) {
    const src = fs.readFileSync(path.join(root, pair[0]), 'utf8');
    check(src.indexOf(pair[1]) !== -1 && /persistSelect|localStorage\.setItem/.test(src),
        pair[0] + ' must persist its source dropdown selection');
});
check(/localStorage\.setItem\('tv-source'/.test(fs.readFileSync(path.join(root, 'js', 'tv.js'), 'utf8')) &&
      /localStorage\.setItem\(SORT_KEY/.test(fs.readFileSync(path.join(root, 'js', 'togame.js'), 'utf8')),
    'TV source and Game sort dropdowns must stay persisted');

// Explicit snapshot covers programmatic navigation (e.g. YouTube channel play
// buttons) and Theater persists its source so any fresh load keeps YouTube.
const explicit = ReturnNav.snapshot(win.document, 'complay.html');
check(explicit && explicit.player === 'complay.html' &&
      explicit.selects.sourceSelect === 'rule:ikunzy' && explicit.actives['35'] === true,
    'explicit snapshot() must capture dropdown/category state before programmatic playback');

// persistSelect restores a saved selection and binds its change listener only
// once even when the page refreshes its dropdown repeatedly.
const persisted = {
    value: 'default', options: [{ value: 'default' }, { value: 'youtube:all' }],
    listeners: [],
    addEventListener: function (type, fn) { this.listeners.push({ type: type, fn: fn }); }
};
win.localStored['ewtv-theater-source'] = 'youtube:all';
ReturnNav.persistSelect(persisted, 'ewtv-theater-source');
ReturnNav.persistSelect(persisted, 'ewtv-theater-source');
check(persisted.value === 'youtube:all' && persisted.listeners.length === 1,
    'persistSelect must restore saved value and bind its change listener once');
persisted.value = 'default';
persisted.listeners[0].fn();
check(win.localStored['ewtv-theater-source'] === 'default',
    'persistSelect change listener must persist the new selection');

// In-place controls inside favourites/cards (Remove, Add, buttons) must not
// capture a stale player snapshot, while delegated card backgrounds still do.
ReturnNav.clear();
const controlTarget = {
    closest: function (selector) {
        return /button|\.remove-fav|\.discovery-add-btn|input|select|textarea/.test(selector) ? {} : null;
    }
};
win.emit('click', { target: controlTarget });
check(ReturnNav.read() === null,
    'clicking an in-place control inside a card must not snapshot a player return state');
const cardLink = {
    closest: function (selector) {
        if (/\.item-card,\s*\.favorite-item/.test(selector)) {
            return { querySelector: function () { return { getAttribute: function () { return '../catalogues/mangaplay.html?src=xkcd&id=1'; } }; },
                     getAttribute: function () { return null; } };
        }
        return null;
    }
};
win.emit('click', { target: cardLink });
check(ReturnNav.read() && ReturnNav.read().player === 'mangaplay.html',
    'clicking a delegated card background must still snapshot the player');
ReturnNav.clear();
const theaterSrc = fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8');
check(/ReturnNav\.snapshot\s*\(\s*document,\s*'complay\.html'\s*\)/.test(theaterSrc) &&
      /THEATER_SOURCE_KEY\s*=\s*'ewtv-theater-source'/.test(theaterSrc) &&
      /localStorage\.setItem\(THEATER_SOURCE_KEY/.test(theaterSrc) &&
      /localStorage\.getItem\(THEATER_SOURCE_KEY/.test(theaterSrc),
    'Theater must snapshot before YouTube channel playback and persist its source selection');

if (failed) {
    console.log('return navigation: ' + failed + ' FAILED');
    process.exitCode = 1;
} else {
    console.log('return navigation: ALL OK');
}

function clickEvent(target, asBack) {
    return {
        target: { closest: function (selector) {
            return selector === (asBack ? '#backBtn' : 'a[href]') ? target : null;
        } },
        defaultPrevented: false,
        stopped: false,
        preventDefault: function () { this.defaultPrevented = true; },
        stopImmediatePropagation: function () { this.stopped = true; }
    };
}
