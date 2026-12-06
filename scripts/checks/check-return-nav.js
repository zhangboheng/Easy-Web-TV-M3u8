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

function makeHarness(pageUrl) {
    const stored = {};
    const listeners = {};
    const location = new URL(pageUrl);
    const win = {
        location: location,
        scrollY: 420,
        scrollTo: function () {},
        sessionStorage: {
            getItem: function (k) { return Object.prototype.hasOwnProperty.call(stored, k) ? stored[k] : null; },
            setItem: function (k, v) { stored[k] = String(v); },
            removeItem: function (k) { delete stored[k]; }
        }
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
    win.stored = stored;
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
