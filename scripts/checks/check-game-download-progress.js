// URL Input download feedback regression: byte/progress bar.
// Usage: node scripts/checks/check-game-download-progress.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
function check(condition, message) { if (!condition) failures.push(message); }

const helper = read('js/game-download-progress.js');
const css = read('css/emulatorjs.css');
const sw = read('sw.js');

const routes = [
    { route: 'routes/emulatorjs.html', js: 'emulatorjs.js' },
    { route: 'routes/dos.html', js: 'todos.js' },
    { route: 'routes/flash.html', js: 'toflash.js' },
    { route: 'routes/v86.html', js: 'tov86.js' },
    { route: 'routes/wasm4.html', js: 'towasm4.js' }
];
routes.forEach(function (entry) {
    const html = read(entry.route);
    const js = read('js/' + entry.js);
    const helperPos = html.indexOf('game-download-progress.js');
    const businessPos = html.indexOf('<script src="../js/' + entry.js);
    check(helperPos !== -1,
        entry.route + ' does not load the shared download progress helper');
    check(businessPos !== -1 && helperPos < businessPos,
        entry.route + ' must load the progress helper before ' + entry.js);
    check(js.indexOf('GameDownloadProgress.start') !== -1,
        entry.js + ' never starts the download progress UI');
    check(js.indexOf('GameDownloadProgress.attempt') !== -1,
        entry.js + ' never shows the per-attempt badge');
    check(js.indexOf('GameDownloadProgress.progress') !== -1,
        entry.js + ' never updates the byte/progress bar');
    check(js.indexOf('GameDownloadProgress.fail') !== -1,
        entry.js + ' never clears the progress UI on failure');
    check(js.indexOf('readResponseBlob') !== -1,
        entry.js + ' still calls response.blob() without stream progress');
});
const v86Js = read('js/tov86.js');
const wasm4Js = read('js/towasm4.js');
['emulatorjs.js', 'todos.js', 'toflash.js'].forEach(function (name) {
    const js = read('js/' + name);
    check(!/badge: viaProxy \? 'PROXY/.test(js), name + ' still uses an English PROXY badge');
    check(!/badge: viaProxy \? 'DIRECT'/.test(js), name + ' still uses an English DIRECT badge');
});
['tov86.js', 'towasm4.js'].forEach(function (name) {
    const js = read('js/' + name);
    check(!/badge: current\.viaProxy \? 'PROXY/.test(js), name + ' still uses an English PROXY badge');
    check(!/badge: current\.viaProxy \? 'DIRECT'/.test(js), name + ' still uses an English DIRECT badge');
});
check(/if \(seq !== cartLoadSeq\) return null;/.test(wasm4Js) &&
      /if \(loaded === null \|\| loaded === undefined\) return;/.test(wasm4Js),
    'towasm4.js must not mark a superseded cart load as successful');
check(/var booted = bootImage\(/.test(v86Js) && /booted === false/.test(v86Js) &&
      /GameDownloadProgress\.fail/.test(v86Js),
    'tov86.js marks a download done even when the image fails to boot');
check(/loadCart\(buf, name\)\.then\(function\(loaded\)/.test(wasm4Js) &&
      /loaded === false/.test(wasm4Js) && /GameDownloadProgress\.fail/.test(wasm4Js),
    'towasm4.js marks a download done even when the cart fails to boot');
check(/\.url-load-progress/.test(css) && /\.udp-track\.indeterminate/.test(css) &&
      /@keyframes udp-slide/.test(css), 'game CSS has no determinate/indeterminate progress styles');
check(!/udp-time|setInterval|deadline/.test(helper),
      'game download helper still renders a countdown timer');
check(!/\.udp-time/.test(css), 'game CSS still styles the removed countdown');
check(/\/js\/game-download-progress\.js/.test(sw),
    'service worker does not precache the shared download progress helper');

// Minimal DOM stub: enough to exercise the real helper in Node without a browser.
function makeEl(tag) {
    var classes = {};
    var el = {
        tagName: tag,
        id: '',
        innerHTML: '',
        textContent: '',
        style: {},
        children: [],
        parentNode: null,
        nextSibling: null,
        _q: {},
        _classes: classes
    };
    Object.defineProperty(el, 'className', {
        get: function () { return Object.keys(classes).filter((k) => classes[k]).join(' '); },
        set: function (value) {
            classes = {};
            String(value || '').split(/\s+/).filter(Boolean).forEach((c) => { classes[c] = true; });
            el._classes = classes;
        }
    });
    el.classList = {
        add: function () {
            for (var i = 0; i < arguments.length; i++) classes[arguments[i]] = true;
        },
        remove: function () {
            for (var i = 0; i < arguments.length; i++) delete classes[arguments[i]];
        },
        contains: function (name) { return !!classes[name]; }
    };
    el.appendChild = function (child) {
        child.parentNode = el;
        el.children.push(child);
        return child;
    };
    el.insertBefore = function (child, ref) {
        child.parentNode = el;
        var at = ref ? el.children.indexOf(ref) : -1;
        if (at >= 0) el.children.splice(at, 0, child); else el.children.push(child);
        return child;
    };
    el.querySelector = function (selector) {
        if (!el._q[selector]) el._q[selector] = makeEl('div');
        return el._q[selector];
    };
    return el;
}

const body = makeEl('body');
const errorBox = makeEl('div');
errorBox.id = 'urlLoadError';
body.appendChild(errorBox);
const byId = { urlLoadError: errorBox };
const timers = [];
const sandbox = {
    document: {
        createElement: makeEl,
        getElementById: function (id) { return byId[id] || null; },
        body: body
    },
    window: {},
    console: console,
    Blob: Blob,
    Date: Date,
    Math: Math,
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms, cleared: false }); return timers.length; },
    clearTimeout: function (id) { if (id && timers[id - 1]) timers[id - 1].cleared = true; },
    setInterval: function () { return 1; },
    clearInterval: function () {}
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(helper, sandbox);
const G = sandbox.window.GameDownloadProgress;
check(G && typeof G.start === 'function' && typeof G.attempt === 'function' &&
      typeof G.progress === 'function' && typeof G.readResponseBlob === 'function',
    'GameDownloadProgress does not expose the expected API');

G.start({ text: 'Downloading ROM', file: 'game.nes' });
const progressEl = body.children[body.children.length - 1];
check(progressEl && progressEl.classList.contains('url-load-progress') &&
      !progressEl.classList.contains('hidden'), 'start() does not show the progress panel');
check(progressEl.querySelector('.udp-text').textContent === 'Downloading ROM' &&
      progressEl.querySelector('.udp-detail').textContent === 'game.nes',
    'start() does not render the status text and filename');
G.attempt({ text: 'Downloading ROM', badge: 'PROXY 1/2' });
check(progressEl.querySelector('.udp-badge').textContent === 'PROXY 1/2' &&
      progressEl.querySelector('.udp-track').classList.contains('indeterminate'),
    'attempt() does not show the proxy badge and indeterminate bar');
G.progress(50, 100);
check(progressEl.querySelector('.udp-bar').style.width === '50%' &&
      /50%/.test(progressEl.querySelector('.udp-detail').textContent),
    'progress() does not render a determinate percentage bar');
G.progress(10, 0);
check(progressEl.querySelector('.udp-track').classList.contains('indeterminate'),
    'progress() does not fall back to an indeterminate bar without Content-Length');
G.done();
check(progressEl.querySelector('.udp-bar').style.width === '100%',
    'done() does not complete the progress bar');
const hideTimer = timers[timers.length - 1];
check(hideTimer && hideTimer.ms === 1200 && !hideTimer.cleared,
      'done() does not schedule the auto-hide timer');
G.start({ text: 'Downloading ROM again', file: 'game2.nes' });
check(hideTimer.cleared, 'a new download does not cancel the previous auto-hide timer');
check(!progressEl.classList.contains('hidden'), 'start() leaves the progress panel hidden');
G.hide();
G.fail('Download failed');
check(!progressEl.classList.contains('hidden'), 'fail() does not re-show a hidden progress panel');
G.done();
G.fail('Retry failed');
check(!progressEl.classList.contains('udp-done') && progressEl.classList.contains('udp-failed') &&
      progressEl.querySelector('.udp-bar').style.width === '0%',
      'fail() does not clear the previous success state');

async function checkStream() {
    const chunks = [new Uint8Array([1, 2]), new Uint8Array([3, 4])];
    let at = 0;
    const response = {
        headers: {
            get: function (name) {
                return name === 'content-length' ? '4' : 'application/octet-stream';
            }
        },
        body: {
            getReader: function () {
                return {
                    read: function () {
                        return Promise.resolve(at < chunks.length
                            ? { done: false, value: chunks[at++] }
                            : { done: true });
                    },
                    cancel: function () {}
                };
            }
        }
    };
    const seen = [];
    const blob = await G.readResponseBlob(response, function (loaded, total) {
        seen.push([loaded, total]);
    });
    check(blob.size === 4, 'readResponseBlob() lost bytes from the stream');
    check(seen.length === 3 && seen[0][0] === 2 && seen[1][0] === 4 && seen[2][1] === 4,
        'readResponseBlob() did not emit incremental progress and a final total');
}

checkStream().then(function () {
    if (failures.length) {
        failures.forEach((f) => console.log('FAIL: ' + f));
        process.exit(1);
    }
    console.log('game download progress: ALL OK');
});
