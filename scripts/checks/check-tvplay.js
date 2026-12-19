// TV player (tvplay.js) integrity check (run with node).
// Covers the Phase-1 live-TV fixes: standard M3U parsing, proxy-pool fetch,
// local caching, and per-channel failover.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'tvplay.js'), 'utf8');
const playlistSrc = fs.readFileSync(path.join(root, 'js', 'tv-playlist.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'catalogues', 'tvplay.html'), 'utf8');
let ok = true;
function check(cond, msg) { if (!cond) { console.log('FAIL: ' + msg); ok = false; } }

check(/parseM3U/.test(src), 'tvplay.js must define parseM3U()');
check(/fetchWithProxy/.test(src), 'loadChannels must fetch through the proxy pool');
check(/tvCacheGet|tvCacheSet/.test(src), 'loadChannels must cache parsed channels');
check(/tryNextChannel/.test(src), 'tvplay.js must expose tryNextChannel() failover');
check(/markChannelFailed/.test(src), 'tvplay.js must expose markChannelFailed()');
check(/proxy-config\.js/.test(html) && /apiproxy\.js/.test(html),
      'tvplay.html must load proxy-config.js and apiproxy.js before tvplay.js');
check(/source-config\.js/.test(html) && /tv-playlist\.js/.test(html),
      'tvplay.html must load source-config.js and tv-playlist.js before tvplay.js');
check(/type === 'source'/.test(src) && /configuredTvSourceUrl\(/.test(src) &&
      /currentTvFilter\.group/.test(src) && /currentTvFilter\.channel/.test(src),
      'tvplay.js must resolve configured TV sources and apply group/channel filters');

// Task 1: multi-view layout control and persistence.
check(/id="tvLayoutBtn"/.test(html) && /tv-layout-btn/.test(html),
      'tvplay.html must expose the multi-view layout button');
check(/tv-multiview\.js/.test(html) &&
      html.indexOf('tv-multiview.js') < html.indexOf('tvplay.js'),
      'tvplay.html must load tv-multiview.js before tvplay.js');
check(/localStorage\.getItem\('ewtv-tv-layout'\)/.test(src) &&
      /localStorage\.setItem\('ewtv-tv-layout'/.test(src),
      'tvplay.js must persist the layout choice in localStorage');
check(/'1'\s*,\s*'2'\s*,\s*'3'\s*,\s*'4'\s*,\s*'6'\s*,\s*'9'/.test(src),
      'tvplay.js must accept exactly the six supported layouts');
check(!/decodeURIComponent\(title\)/.test(src),
      'URLSearchParams.get(title) is already decoded; decoding twice throws on "%" in source names');

// Task 3: switch between the single player and the multi-view grid.
check(/TvMultiview\.setLayout\(/.test(src) && /TvMultiview\.dispose\(/.test(src),
      'tvplay.js must switch between the single player and the grid');
check(/\.video-wrapper/.test(src) && /style\.display\s*=\s*'none'/.test(src),
      'tvplay.js must hide the single-player wrapper in multi-view mode');
check(/function setTvLayout\(value\)[\s\S]{0,400}applyMultiViewLayout\(\)/.test(src),
      'changing the layout must re-apply the grid');
check(/function applyMultiViewLayout\(\)[\s\S]{0,600}pauseSinglePlayer\(\)/.test(src) &&
      /wrapper\.style\.display\s*=\s*'none'/.test(src),
      'entering multi-view must pause the hidden single player so its audio does not mix with the grid');
check(/TvMultiview\.dispose\(\)[\s\S]{0,200}resumeSinglePlayer\(\)/.test(src),
      'returning to single view must resume the single player');
check(/if \(tvLayout === '1'\)[\s\S]{0,80}player\.play\(\)[\s\S]{0,120}pauseSinglePlayer\(\)/.test(src),
      'auto-playing the first channel in multi-view mode must keep the single player paused');
check(!/<video[^>]*id="video1"[^>]*autoplay/.test(html),
      'single player must not rely on the HTML autoplay attribute, which keeps playing while hidden');
check(/function pauseSinglePlayer\(\)[\s\S]{0,400}setSinglePlayerAutoplay\(false\)/.test(src),
      'pausing the single player must also disable Video.js autoplay before src() reloads');
check(/function playChannel\(url, name\)[\s\S]{0,900}setSinglePlayerAutoplay\(tvLayout === '1'\)[\s\S]{0,1800}player\.src\(/.test(src),
      'playChannel must configure autoplay from the active layout before setting the source');
check(/TvMultiview\.replaceTileChannel\(/.test(src),
      'tvplay.js must route channel picks to a target tile in multi-view mode');
check(/#videoGrid\s*\{/.test(html) && /\.mv-tile-picker/.test(html),
      'tvplay.html must style the video grid and tile picker');
check(/mv_picker_title/.test(src) && /mv_picker_screen/.test(src) && /dialog_cancel/.test(src),
      'tile picker copy must come from the shared i18n dictionary');
check(!/Select a screen|Screen ' \+|Cancel<\/button>/.test(src),
      'tile picker must not hardcode English copy');

// Task 4: offline availability of the new module.
const swSrc = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
check(/\/js\/tv-multiview\.js\?tv-fix=1/.test(swSrc),
      'sw.js must precache the multi-view module');

const multiSrc = fs.readFileSync(path.join(root, 'js', 'tv-multiview.js'), 'utf8');

// Task 2: independent per-tile player module.
check(/window\.TvMultiview\s*=/.test(multiSrc), 'tv-multiview.js must expose window.TvMultiview');
check(/LAYOUTS\s*=\s*\{[\s\S]{0,240}'9'\s*:\s*\[3,\s*3\]/.test(multiSrc),
      'tv-multiview.js must define all six grid layouts');
check(/function createTile/.test(multiSrc), 'tv-multiview.js must define a tile factory');
check(/function playTile\(index\)[\s\S]{0,600}muted\(true\)/.test(multiSrc),
      'tile autoplay must stay muted so every stream can start');
check(/function selectTile\(index,\s*unmute\)/.test(multiSrc),
      'unmuting must be an explicit user action');
check(/player\.on\('error'/.test(multiSrc) && /player\.on\('ended'/.test(multiSrc),
      'each tile must own its error and ended handlers');
['setLayout', 'selectTile', 'activeTile', 'replaceTileChannel', 'dispose'].forEach(function(name) {
    check(new RegExp('\\b' + name + '\\b').test(multiSrc),
          'TvMultiview must expose ' + name + '()');
});

const translationsSrc = fs.readFileSync(path.join(root, 'js', 'translations.js'), 'utf8');
const radioSrc = fs.readFileSync(path.join(root, 'js', 'radio.js'), 'utf8');
check(/play_stream_mixed_content:/.test(translationsSrc) && /play_stream_failed:/.test(translationsSrc),
      'stream failure copy must have baseline translation keys');
check(!/function isZhUser/.test(src) && /pt\(msgKey\)/.test(src) &&
      /setAttribute\('data-pt', msgKey\)/.test(src) &&
      /play_stream_mixed_content/.test(src) && /play_stream_failed/.test(src),
      'TV stream notices must follow the selected UI language');
check(/pt\(msgKey\)/.test(radioSrc) && /setAttribute\('data-pt', msgKey\)/.test(radioSrc) &&
      /play_stream_mixed_content/.test(radioSrc) && /play_stream_failed/.test(radioSrc),
      'radio stream notices must follow the selected UI language');

// ---- Review fixes: picker guard, tile i18n, live redraw, cache refresh ----
check(/activeTile\(\)[\s\S]{0,160}\?[\s\S]{0,60}tileIndex/.test(src),
      'tile picker must guard against a null activeTile() instead of throwing');
check(/mv_stream_error/.test(multiSrc) && /mv_stream_ended/.test(multiSrc) &&
      /mv_no_channel/.test(multiSrc) && /mv_empty_tile/.test(multiSrc) && /mv_channel/.test(multiSrc),
      'tile status/label copy must come from the shared i18n dictionary');
check(!/'Stream error'|'Stream ended'|'No channel'|'Empty'|'Channel'/.test(multiSrc),
      'multiview module must not hardcode English status copy');
check(/mv_layout/.test(src) && /mv_layout_high_load/.test(src) &&
      !/'Multi-view layout'|'high load'/.test(src),
      'layout button title must use shared i18n keys rather than English literals');
check(/data-i18n-title="mv_layout"/.test(html) && /data-i18n-aria-label="mv_layout"/.test(html),
      'layout button must expose title/aria i18n attributes for the initial language');
check(/ewtv-languagechange[\s\S]{0,500}(btn\.title|updateLayoutButtonTitle)/.test(src),
      'language switches must restore the high-load hint on the 9-tile layout button');
check(/ewtv-languagechange/.test(multiSrc) && /refreshLabels/.test(multiSrc),
      'tile copy must repaint when the UI language changes');
check(/function refreshLabels\(\)[\s\S]{0,300}categoryTitle/.test(multiSrc),
      'language redraw must re-read the translated category label so tile prefixes do not go stale');
check(/updateChannels/.test(multiSrc) && /TvMultiview\.updateChannels\(/.test(src),
      'background M3U refresh must refresh grid channels without rebuilding tiles');
check(/channels\.length = 0;[\s\S]{0,400}TvMultiview\.updateChannels\(channels\)/.test(src),
      'background refresh must mutate the shared channel pool in place so picker indices stay aligned');
['mv_stream_error', 'mv_stream_ended', 'mv_no_channel', 'mv_empty_tile',
 'mv_channel', 'mv_layout', 'mv_layout_high_load'].forEach(function (key) {
    check(new RegExp('\\b' + key + ':').test(translationsSrc),
          'shared en dictionary must define ' + key);
});

// --- Sandbox: minimal document / videojs / localStorage stubs --------------
const store = {};
function fakeEl() {
    return {
        innerHTML: '', textContent: '', style: {}, dataset: {},
        classList: { add(){}, remove(){}, contains(){ return false; }, toggle(){} },
        appendChild(){}, setAttribute(){}, addEventListener(){},
        querySelector(){ return null; }, querySelectorAll(){ return []; }, remove(){},
    };
}
const sandbox = {
    window: {
        addEventListener: function () {},
        localStorage: {
            getItem: function (k) { return k in store ? store[k] : null; },
            setItem: function (k, v) { store[k] = String(v); },
            removeItem: function (k) { delete store[k]; },
        },
        location: { protocol: 'https:', search: '', href: 'https://example.com/catalogues/tvplay.html' },
    },
    localStorage: {
        getItem: function (k) { return k in store ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); },
        removeItem: function (k) { delete store[k]; },
    },
    document: {
        addEventListener: function () {},
        querySelector: function () { return fakeEl(); },
        querySelectorAll: function () { return []; },
        getElementById: function () { return fakeEl(); },
        createElement: function () { return fakeEl(); },
        title: '',
    },
    console: console,
    setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
    URLSearchParams: URLSearchParams,
    fetch: function () { return Promise.reject(new Error('no network in check')); },
    videojs: function () {
        return { on(){}, src(){}, play(){}, error(){ return null; },
                 removeClass(){}, addClass(){}, controlBar:{ addClass(){} } };
    },
    escapeHtml: function (t) {
        return String(t == null ? '' : t)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(playlistSrc, sandbox);
vm.runInContext(src + '\n;globalThis.__parse=parseM3U; globalThis.__load=loadChannels;' +
                ' globalThis.__cacheGet=tvCacheGet; globalThis.__cacheSet=tvCacheSet;' +
                ' globalThis.__tryNext=tryNextChannel; globalThis.__markFailed=markChannelFailed;' +
                ' globalThis.__setChannels=function(a){ channels = a; };' +
                ' globalThis.__getChannels=function(){ return channels; };' +
                ' globalThis.__setIndex=function(i){ currentChannelIndex = i; };' +
                ' globalThis.__getIndex=function(){ return currentChannelIndex; };' +
                ' globalThis.__setTvLayout=setTvLayout;' +
                ' globalThis.__setPlayer=function(p){ player = p; };' +
                ' globalThis.__playChannel=playChannel;', sandbox);
const parseM3U = sandbox.__parse;

// Switching layouts must silence/restore the hidden single-channel player,
// including on a fresh page that opens directly in a saved multi-view layout.
const layoutPlayer = {
    pauseCalls: 0,
    playCalls: 0,
    autoplayCalls: 0,
    autoplayEnabled: false,
    lastAutoplay: null,
    pause: function () { layoutPlayer.pauseCalls++; },
    play: function () { layoutPlayer.playCalls++; return Promise.resolve(); },
    // Video.js autoplay(): a boolean argument reconfigures src() behaviour.
    autoplay: function (enabled) {
        if (typeof enabled === 'boolean') {
            layoutPlayer.autoplayEnabled = enabled;
            layoutPlayer.lastAutoplay = enabled;
            layoutPlayer.autoplayCalls++;
        }
        return layoutPlayer.autoplayEnabled;
    },
    currentSrc: function () { return 'https://x/a.m3u8'; },
    on: function () {}, one: function () {},
    // Mimic the old autoplay attribute: setting a source starts playback when
    // autoplay is still enabled. The fix must disable it before src().
    src: function () { if (layoutPlayer.autoplayEnabled) layoutPlayer.play(); },
    error: function () { return null; }, removeClass: function () {},
    addClass: function () {}, controlBar: { addClass: function () {} }
};
sandbox.__setPlayer(layoutPlayer);
sandbox.__setTvLayout('9');
check(layoutPlayer.pauseCalls === 1 && layoutPlayer.lastAutoplay === false,
      'switching to a multi-view layout must pause the single player and disable its autoplay');

// New category, saved layout = 9: loading the first channel must stay silent.
layoutPlayer.playCalls = 0;
sandbox.__playChannel('https://x/a.m3u8', 'A');
check(layoutPlayer.playCalls === 0 && layoutPlayer.autoplayEnabled === false,
      'auto-loading the first channel in multi-view must not start the hidden single player');

sandbox.__setTvLayout('1');
check(layoutPlayer.playCalls === 1 && layoutPlayer.autoplayEnabled === true,
      'switching back to one screen must resume the single player');

// --- 1. parseM3U: basic parse --------------------------------------------
const fixture = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="A.us@HD" tvg-logo="https://x/a.png" tvg-country="US" tvg-language="eng" group-title="News",A Channel (720p)',
    'https://cdn.example.com/a/index.m3u8',
    '#EXTVLCOPT:http-user-agent=Mozilla/5.0',
    '#EXTINF:-1 tvg-id="B.us@SD" group-title="Movies",B Channel',
    'http://stream.example.com/b/index.m3u8',
].join('\n');
const parsed = parseM3U(fixture);
check(parsed.length === 2, 'parseM3U should return 2 channels, got ' + parsed.length);
check(parsed[0].name === 'A Channel (720p)', 'channel name from EXTINF comma suffix');
check(parsed[0].tvgId === 'A.us@HD', 'tvg-id parsed');
check(parsed[0].logo === 'https://x/a.png', 'tvg-logo parsed');
check(parsed[0].group === 'News', 'group-title parsed');
check(parsed[0].opts.length === 1 && parsed[0].opts[0] === 'http-user-agent=Mozilla/5.0', 'EXTVLCOPT captured');
check(parsed[0].url === 'https://cdn.example.com/a/index.m3u8', 'URL line parsed');
check(parsed[1].url === 'http://stream.example.com/b/index.m3u8', 'http URL kept');

// --- 2. parseM3U: dedupe + non-http skipped + blank lines ------------------
const dup = [
    '#EXTINF:-1 tvg-id="C" group-title="X",C1',
    'https://x/c.m3u8',
    '#EXTINF:-1 tvg-id="C" group-title="X",C2',
    'https://x/c.m3u8',
    '#EXTINF:-1 tvg-id="D",D',
    'ftp://bad/d.m3u8',
    '',
    '   ',
].join('\n');
const parsedDup = parseM3U(dup);
check(parsedDup.length === 1, 'duplicate tvg-id+url collapsed, got ' + parsedDup.length);
check(parsedDup.every(function (c) { return /^https?:\/\//.test(c.url); }), 'non-http URLs skipped');

// --- 2b. parseM3U: non-http URL before an http URL keeps metadata ---------
const mixed = [
    '#EXTINF:-1 tvg-id="E" group-title="News",Chan E',
    'rtmp://bad',            // skipped scheme, must NOT discard metadata
    'https://e/x.m3u8',      // http url must keep tvg-id / name / group
].join('\n');
const parsedMixed = parseM3U(mixed);
check(parsedMixed.length === 1, 'non-http then http yields 1 channel, got ' + parsedMixed.length);
check(parsedMixed.length === 1 && parsedMixed[0].name === 'Chan E' && parsedMixed[0].tvgId === 'E' && parsedMixed[0].group === 'News',
      'non-http url must not discard channel metadata for the following http url');

// --- 3. loadChannels: proxy fetch + cache (behavioral) --------------------
const calls = [];
sandbox.fetchWithProxy = function (u) { calls.push(u); return Promise.resolve(fixture); };
const apiUrl = 'https://iptv-org.github.io/iptv/countries/us.m3u';
sandbox.__load(apiUrl)
    .then(function () {
        check(calls[0] === apiUrl, 'loadChannels calls fetchWithProxy with the api url');
        check(store['tvplay_cache_' + apiUrl] !== undefined, 'parsed channels cached in localStorage');

        const filteredUrl = 'https://example.com/custom.m3u8';
        return sandbox.__load(filteredUrl, { group: 'News' }).then(function () {
            const filtered = sandbox.__getChannels();
            check(filtered.length === 1 && filtered[0].group === 'News',
                  'configured source group filter must keep only matching channels');
        });
    })
    .then(function () {
        // --- 4. failover: advances past failed, skips mixed-content ---------
        sandbox.__setChannels([
            { url: 'https://a/x.m3u8', name: 'A', failed: false },
            { url: 'https://b/y.m3u8', name: 'B', failed: true },
            { url: 'https://c/z.m3u8', name: 'C', failed: false },
        ]);
        sandbox.__setIndex(0);
        sandbox.__markFailed(0);
        check(sandbox.__tryNext() === true, 'tryNextChannel advances past a failed channel');
        check(sandbox.__getIndex() === 2, 'tryNextChannel lands on the next working channel');

        sandbox.__setChannels([
            { url: 'https://a/x.m3u8', name: 'A', failed: true },
            { url: 'http://c/z.m3u8', name: 'C', failed: false },
        ]);
        sandbox.__setIndex(0);
        check(sandbox.__tryNext() === false,
              'tryNextChannel skips mixed-content http on https and stops when nothing remains');

        console.log('tvplay check: ' + (ok ? 'ALL OK' : 'FAIL'));
        process.exit(ok ? 0 : 1);
    })
    .catch(function (e) {
        console.log('FAIL: loadChannels threw: ' + e.message);
        process.exit(1);
    });
