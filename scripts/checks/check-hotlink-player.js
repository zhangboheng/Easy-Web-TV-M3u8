// Guard the shared hot-link player helper (v8.6.0).
// Usage: node scripts/checks/check-hotlink-player.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
function check(cond, msg) { if (!cond) failures.push(msg); }

const helper = read('js/hotlink-player.js');
check(/ensureIsolated/.test(helper), 'hotlink-player.js must define ensureIsolated');
check(/window\.HotlinkPlayer/.test(helper), 'hotlink-player.js must expose window.HotlinkPlayer');

// The shared player owns the slow-load/failure UX for every iframe route.
check(/function createPlayer\(/.test(helper), 'hotlink-player.js must define createPlayer');
check(/\bcreatePlayer\s*:\s*createPlayer\b/.test(helper), 'HotlinkPlayer must export createPlayer');
check(/return\s*\{[\s\S]*\bstart\s*[\s\S]*\bstop\s*[\s\S]*\bretry\s*/.test(helper),
    'createPlayer must return start/stop/retry controls');
const hotlinkKeys = ['loadingSlow', 'upstreamUnavailable', 'retry', 'upstreamHint'];
hotlinkKeys.forEach((key) => {
    const canonical = 'hotlink_' + key.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
    check(new RegExp("(?:gameT|ewtvT)\\(\\s*['\"]" + canonical + "['\"]").test(helper),
        'shared hotlink copy must use canonical key ' + canonical);
});
check(/ewtv-languagechange/.test(helper),
    'shared hotlink copy must refresh on ewtv-languagechange');
check(!/var\s+COPY\s*=/.test(helper), 'shared hotlink player still carries a private COPY table');
check(/15000/.test(helper), 'shared hotlink player must surface the slow-load hint at 15s');
check(/30000/.test(helper), 'shared hotlink player must surface stalled upstream state at 30s');
check(/hotlinkRetry/.test(helper), 'shared hotlink player must create a retry control');
check(!/hotlinkNewTab/.test(helper), 'shared hotlink player must not create an official-page link');
check(/addEventListener\(['"]load['"]/.test(helper), 'shared hotlink player must listen for iframe load');
check(/about:blank/.test(helper), 'shared hotlink player must clear stopped iframes');
check(/removeAttribute\(['"]loading['"]\)/.test(helper),
    'shared hotlink player must remove lazy iframe loading');
check(helper.indexOf('pendingLoad') !== -1, 'shared hotlink player must track a pending real iframe load');
check(helper.indexOf('!pendingLoad') !== -1, 'iframe load handler must ignore reset loads');
check(!/frame\.src\s*===\s*['"]about:blank['"]/.test(helper),
    'iframe load handler must not infer completion from the current frame.src');

// sessionStorage throws in storage-blocked/private contexts. A throw here would
// abort the page script before createPlayer runs, so the isolation bootstrap
// must degrade to a non-isolated page instead of crashing.
const ensureBlock = helper.slice(helper.indexOf('function ensureIsolated'), helper.indexOf('function resolve'));
check(/try\s*\{[\s\S]*sessionStorage\.getItem[\s\S]*\}\s*catch/.test(ensureBlock),
    'ensureIsolated must guard sessionStorage.getItem');
check(/try\s*\{[\s\S]*sessionStorage\.setItem[\s\S]*\}\s*catch/.test(ensureBlock),
    'ensureIsolated must guard sessionStorage.setItem');
check(/try\s*\{[\s\S]*sessionStorage\.removeItem[\s\S]*\}\s*catch/.test(ensureBlock),
    'ensureIsolated must guard sessionStorage.removeItem');
check(!/(TAMAWEB_HOME|WEBGAME_BASE|MAC_EMBED_URL|RUSTPAL_BASE)/.test(helper),
    'shared hotlink player must not hardcode any page-specific URL');



// Every iframe-driven game route is declared in one manifest, so adding or
// removing a hot-linked page cannot silently escape the checks below.
const manifestRel = 'scripts/checks/hotlink-pages.json';
const manifestPath = path.join(root, manifestRel);
check(fs.existsSync(manifestPath), 'missing ' + manifestRel + ' hotlink page manifest');
const pages = fs.existsSync(manifestPath) ? JSON.parse(read(manifestRel)) : [];
const rustpalPage = pages.find((p) => p.route === 'routes/rustpal.html');
check(rustpalPage && rustpalPage.resolver && rustpalPage.resolver.name === 'RUSTPAL_BASE',
    'rustpal frame resolver must use the SW-proxied RUSTPAL_BASE');
check(rustpalPage && rustpalPage.newTabResolver && rustpalPage.newTabResolver.name === 'RUSTPAL_UPSTREAM',
    'rustpal new-tab resolver must use RUSTPAL_UPSTREAM');
const rustpalSource = read('js/torustpal.js');
check(/RUSTPAL_BASE\s*=\s*RUSTPAL_UPSTREAM/.test(rustpalSource),
    'rustpal must fall back to RUSTPAL_UPSTREAM when the service worker is unavailable');
if (Array.isArray(pages)) {
    const iframeRoutes = fs.readdirSync(path.join(root, 'routes'))
        .filter((f) => f.endsWith('.html'))
        .filter((f) => /<iframe\b/.test(read('routes/' + f)))
        .map((f) => 'routes/' + f)
        .sort();
    const manifestRoutes = pages.map((p) => p.route).sort();
    check(JSON.stringify(iframeRoutes) === JSON.stringify(manifestRoutes),
        'hotlink manifest routes must equal iframe routes: ' + JSON.stringify({ iframeRoutes, manifestRoutes }));

    const seen = new Set();
    pages.forEach((p) => {
        ['route', 'script', 'frameId', 'overlayId', 'resolver', 'newTabResolver', 'isolated'].forEach((key) => {
            check(Object.prototype.hasOwnProperty.call(p, key),
                (p.route || '<unknown>') + ' manifest entry is missing ' + key);
        });
        if (seen.has(p.route)) check(false, 'duplicate manifest route ' + p.route);
        seen.add(p.route);
        check(fs.existsSync(path.join(root, p.script)), p.route + ' script does not exist: ' + p.script);
        const html = read(p.route);
        const src = read(p.script);
        check(html.indexOf('id="' + p.frameId + '"') !== -1,
            p.route + ' is missing iframe id ' + p.frameId);
        check(!/loading\s*=\s*["']lazy["']/i.test(html),
            p.route + ' must not lazy-load its iframe: the player reveals it from display:none, ' +
            'and Chrome skips the later src assignment');
        check(html.indexOf('id="' + p.overlayId + '"') !== -1,
            p.route + ' is missing overlay id ' + p.overlayId);
        check(src.indexOf(p.frameId) !== -1,
            p.script + ' does not reference frame id ' + p.frameId);
        [p.resolver, p.newTabResolver].forEach((resolver) => {
            check(resolver && typeof resolver.name === 'string' && resolver.name.length > 0,
                p.route + ' resolver must name a URL constant or registry');
            if (!resolver || !resolver.name) return;
            const declared = new RegExp('\\bvar\\s+' + resolver.name + '\\s*=');
            check(declared.test(src), p.script + ' does not declare resolver ' + resolver.name);
            if (resolver.type === 'const' || resolver.type === 'prefix') {
                check(new RegExp('\\bvar\\s+' + resolver.name + "\\s*=\\s*'https://").test(src),
                    resolver.name + ' must be a literal https:// URL in ' + p.script);
            }
            if (resolver.type === 'proxy') {
                check(new RegExp('\\bvar\\s+' + resolver.name + "\\s*=\\s*'(?:\\.\\./|/)[^']+'").test(src),
                    resolver.name + ' must be a literal app-relative proxy path in ' + p.script);
            }
        });
        if (p.isolated) {
            check(/HotlinkPlayer\.ensureIsolated\(/.test(src),
                p.script + ' is marked isolated but does not call ensureIsolated');
        }
    });
}

// Every manifest page must delegate its iframe lifecycle to the shared player.
pages.forEach((p) => {
    const html = read(p.route);
    const src = read(p.script);
    const helperPos = html.indexOf('js/hotlink-player.js');
    const pagePos = html.indexOf(p.script.replace('js/', '../js/'));
    check(helperPos !== -1 && pagePos !== -1 && helperPos < pagePos,
        p.route + ' must load hotlink-player.js before ' + p.script);
    check(/HotlinkPlayer\.createPlayer\(/.test(src), p.script + ' does not call HotlinkPlayer.createPlayer');
    check(new RegExp("frameId\\s*:\\s*['\"]" + p.frameId + "['\"]").test(src),
        p.script + ' createPlayer must target iframe ' + p.frameId);
    check(!/\bvar\s+slowTimer\b|slowTimer\s*=\s*setTimeout/.test(src),
        p.script + ' still owns a slow-load timer');
    check(!/function\s+showSlowLink\s*\(/.test(src), p.script + ' still owns a slow-open link');
    check(!/addEventListener\(\s*['"]load['"]\s*,\s*hideOverlay/.test(src),
        p.script + ' still owns an iframe load handler');
    check(!/setTimeout\(\s*hideOverlay/.test(src), p.script + ' still uses a timed overlay hide');
});
const stylesheet = read('css/style.css');
check(/\.hotlink-retry\b/.test(stylesheet), 'css/style.css is missing .hotlink-retry styles');
check(!/\.hotlink-fallback-link\b/.test(stylesheet), 'css/style.css still has unused .hotlink-fallback-link styles');

// The shared player reads hotlink_* keys through gameT(), so every page that
// loads it must load the game translation stack first - including the local
// game shell, which is not an iframe route in hotlink-pages.json.
[].concat(pages.map((p) => p.route), ['catalogues/gameplay.html']).forEach((route) => {
    const html = read(route);
    const helperMatch = /<script[^>]+src="[^"]*js\/hotlink-player\.js"/.exec(html);
    const helperPos = helperMatch ? helperMatch.index : -1;
    ['game-translations.js', 'translator.js', 'game-i18n.js'].forEach((name) => {
        const scriptMatch = new RegExp('<script[^>]+src="[^"]*js\\/' + name.replace('.', '\\.') + '"').exec(html);
        const pos = scriptMatch ? scriptMatch.index : -1;
        check(pos !== -1 && helperPos !== -1 && pos < helperPos,
            route + ' must load ' + name + ' before hotlink-player.js');
    });
});


// Pages that need cross-origin isolation must use the shared helper.
const isolated = {
    'js/tomac.js': 'routes/mac.html',
    'js/ton64recomp.js': 'routes/n64recomp.html',
    'js/tops2.js': 'routes/ps2.html',
    'js/torustpal.js': 'routes/rustpal.html',
    'js/tovita.js': 'routes/vita.html'
};
Object.keys(isolated).forEach((js) => {
    const src = read(js);
    check(/HotlinkPlayer\.ensureIsolated\(/.test(src), js + ' does not call HotlinkPlayer.ensureIsolated');
    check(!/function ensureIsolation/.test(src), js + ' still has an inline isolation block');
    const isoPos = src.indexOf('HotlinkPlayer.ensureIsolated(');
    const playerPos = src.indexOf('HotlinkPlayer.createPlayer(');
    check(isoPos !== -1 && playerPos !== -1 && isoPos < playerPos,
        js + ' must call ensureIsolated before createPlayer');
    const html = read(isolated[js]);
    const helperPos = html.indexOf('js/hotlink-player.js');
    const pagePos = html.indexOf(js.replace('js/', 'js/'));
    check(helperPos !== -1, isolated[js] + ' does not load hotlink-player.js');
    check(helperPos !== -1 && pagePos !== -1 && helperPos < pagePos,
        isolated[js] + ' must load hotlink-player.js before ' + js);
});

// Any other page that still references crossOriginIsolated must also migrate.
const jsDir = path.join(root, 'js');
fs.readdirSync(jsDir).filter((f) => f.endsWith('.js') && f !== 'hotlink-player.js').forEach((f) => {
    if (isolated['js/' + f]) return;
    const src = read('js/' + f);
    if (/crossOriginIsolated/.test(src)) {
        check(/HotlinkPlayer\.ensureIsolated\(/.test(src),
            'js/' + f + ' uses crossOriginIsolated without the shared helper');
    }
});

// GitHub Pages serves this repository from /Easy-Web-TV-M3u8/, not from the
// site root. A root-relative /sw.js registration 404s there, so isolation (and
// SharedArrayBuffer for PS2 / Vita) never starts. Every registration must be
// resolved relative to the page; sw.js must treat its registration scope
// as the app base for precache URLs, isolated routes and the proxy path.
const SUBPATH_SW_URL = "'../sw.js'";
Object.keys(isolated).forEach((js) => {
    check(read(js).indexOf(SUBPATH_SW_URL) !== -1,
        js + ' must register sw.js relative to the page for GitHub Pages subpaths');
});
const indexSource = read('index.html');
check(indexSource.indexOf("navigator.serviceWorker.register('sw.js')") !== -1,
    'index.html must register sw.js relative to the page');
check(!/navigator\.serviceWorker\.register\(['"]\/sw\.js['"]\)/.test(indexSource),
    'index.html must not register /sw.js from the site root');
const swSource = read('sw.js');
check(swSource.indexOf("const APP_BASE = new URL(self.registration.scope).pathname.replace(/\\/$/, '');") !== -1,
    'sw.js must derive APP_BASE from the registration scope');
check(swSource.indexOf("new Request(APP_BASE + url, { cache: 'reload' })") !== -1,
    'sw.js precache requests must be relative to the app base');
check(swSource.indexOf('ISO_PATHS.some((path) => isoUrl.pathname === APP_BASE + path)') !== -1,
    'sw.js isolated-route matching must include the app base');
check(swSource.indexOf("proxyUrl.pathname.startsWith(APP_BASE + '/xianjian/')") !== -1,
    'sw.js proxy matching must include the app base');
check(swSource.indexOf("caches.match(APP_BASE + '/index.html')") !== -1,
    'sw.js offline navigation fallback must include the app base');

const rustpalBaseSource = read('js/torustpal.js');
check(rustpalBaseSource.indexOf("var RUSTPAL_BASE = '../xianjian/web/';") !== -1,
    'js/torustpal.js must use a subpath-relative SW proxy URL');
check(swSource.indexOf("icon: APP_BASE + '/images/logo.png'") !== -1,
    'sw.js notification icon must include the app base');
check(swSource.indexOf("badge: APP_BASE + '/images/logo.png'") !== -1,
    'sw.js notification badge must include the app base');
check(swSource.indexOf("data.url || APP_BASE + '/'") !== -1,
    'sw.js notification fallback URL must include the app base');

const pwaManifest = JSON.parse(read('manifest.json'));
check(pwaManifest.start_url === './',
    'manifest.json start_url must be relative to the deployed app directory');
check(pwaManifest.scope === './',
    'manifest.json scope must be relative to the deployed app directory');
(pwaManifest.shortcuts || []).forEach((shortcut) => {
    check(!shortcut.url.startsWith('/') && /^(?:\.\/)?routes\//.test(shortcut.url),
        'manifest.json shortcut must be app-relative: ' + shortcut.url);
    check(fs.existsSync(path.join(root, shortcut.url)),
        'manifest.json shortcut target does not exist: ' + shortcut.url);
});
(pwaManifest.icons || []).forEach((icon) => {
    check(!icon.src.startsWith('/') && fs.existsSync(path.join(root, icon.src)),
        'manifest.json icon must be an existing app-relative file: ' + icon.src);
});

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('hotlink player helper: ALL OK');
