const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..', '..');
const store = {};
global.window = {
    localStorage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); },
        removeItem: function (k) { delete store[k]; }
    }
};

const SourceConfig = require(path.join(root, 'js', 'source-config.js'));
const TvPlaylist = require(path.join(root, 'js', 'tv-playlist.js'));
const tvJs = fs.readFileSync(path.join(root, 'js', 'tv.js'), 'utf8');
const tvHtml = fs.readFileSync(path.join(root, 'routes', 'tv.html'), 'utf8');
const indexJs = fs.readFileSync(path.join(root, 'js', 'index.js'), 'utf8');
const domCheck = fs.readFileSync(path.join(root, 'scripts', 'checks', 'check-index-dom.js'), 'utf8');
const translations = fs.readFileSync(path.join(root, 'js', 'translations.js'), 'utf8');
const zhCn = fs.readFileSync(path.join(root, 'js', 'locales', 'zh-CN.js'), 'utf8');
const zhTw = fs.readFileSync(path.join(root, 'js', 'locales', 'zh-TW.js'), 'utf8');

assert(SourceConfig.TYPES.includes('tv'), 'SourceConfig.TYPES must include tv');
assert(SourceConfig.getBuiltins('tv').some(function (s) { return s.id === 'iptv_org'; }),
       'IPTV-org must be a built-in TV source');

// Default: IPTV-org is on unless the user explicitly disabled it.
let active = SourceConfig.getActiveTvSources();
assert(active.length === 1 && active[0].id === 'iptv_org', 'default TV source must be IPTV-org');

// Custom M3U sources are appended after the enabled built-in.
store['ewtv-custom-sources'] = JSON.stringify({
    tv: [
        { id: 'custom-1', name: 'My M3U', url: 'https://example.com/list.m3u8', enabled: true },
        { id: 'custom-2', name: 'Off', url: 'https://example.com/off.m3u8', enabled: false }
    ]
});
active = SourceConfig.getActiveTvSources();
assert(active.length === 2 && active[1].id === 'custom-1' && active[1].custom === true,
       'enabled custom TV sources must follow built-ins; disabled ones must be omitted');

// User can turn IPTV-org off and keep only custom sources.
store.tv = '';
active = SourceConfig.getActiveTvSources();
assert(active.length === 1 && active[0].id === 'custom-1', 'empty tv built-in selection must disable IPTV-org');

// Shared parser must expose group-title for the TV page tabs.
const channels = TvPlaylist.parseM3U([
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="cnn.us" tvg-logo="https://x/logo.png" group-title="News",CNN',
    'https://example.com/cnn.m3u8',
    '#EXTINF:-1 tvg-id="disc.us" group-title="Documentary",Discovery',
    'https://example.com/disc.m3u8'
].join('\n'));
assert.strictEqual(channels.length, 2);
assert.deepStrictEqual(TvPlaylist.groups(channels), ['Documentary', 'News']);

// TV page wiring.
assert(/source-config\.js/.test(tvHtml) && /tv-playlist\.js/.test(tvHtml),
       'routes/tv.html must load source-config.js and tv-playlist.js');
assert(/class="tv-header-right"/.test(tvHtml) && /margin-left:\s*auto/.test(tvHtml),
       'routes/tv.html must group search + source dropdown in a right-aligned header container');
assert(/id="tvSourceSelect"/.test(tvHtml) && /class="source-select"/.test(tvHtml),
       'routes/tv.html must expose the TV source dropdown');
assert(/source-config\.js\?tv-fix=2/.test(tvHtml) && /tv-playlist\.js\?tv-fix=2/.test(tvHtml),
       'routes/tv.html must use cache-busting TV source script URLs');
assert(/tv\.js\?tv-fix=2/.test(tvHtml) && /tvplay\.js\?tv-fix=2/.test(fs.readFileSync(path.join(root, 'catalogues', 'tvplay.html'), 'utf8')),
       'TV page scripts must use cache-busting URLs so old SW cache cannot load stale logic');
assert(/'\/js\/tv\.js\?tv-fix=2'/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')) &&
       /'\/js\/tvplay\.js\?tv-fix=2'/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')),
       'sw.js must precache the cache-busted TV scripts');
assert(/class="source-group-strip"/.test(tvHtml) &&
       /id="sourceGroupPrev"/.test(tvHtml) && /id="sourceGroupNext"/.test(tvHtml) &&
       /flex-wrap:\s*nowrap/.test(tvHtml) && /overflow-x:\s*auto/.test(tvHtml),
       'TV custom source groups must be a single scrollable row with prev/next arrows');
assert(/function updateSourceGroupArrows/.test(tvJs) &&
       /function scrollSourceGroups/.test(tvJs) &&
       /sourceGroupPrev/.test(tvJs) && /sourceGroupNext/.test(tvJs) &&
       /scrollBy/.test(tvJs),
       'js/tv.js must drive the group arrows from the scroller position');

// A group tag must also offer a one-click jump into the player with every
// channel of that group loaded, not just a single pinned channel url.
assert(/source-group-play/.test(tvJs) && /ewtvT\('tv_play_all'\)/.test(tvJs),
       'tv.js must render a play-all link beside each source group tag using shared i18n');
assert(!/"Play all channels/.test(tvJs),
       'group play links must not hardcode English labels');
assert(/ewtvT\('tv_play_group'\)/.test(tvJs) && /replace\('\{group\}'/.test(tvJs),
       'group play tooltip must interpolate the group name from the shared dictionary');
assert(/type: 'source', key: currentTvSource\.id/.test(tvJs) &&
       /playParams\.set\('group', group\)/.test(tvJs),
       'group play link must target the configured source with its group');
const playLinkBuilder = (tvJs.match(/var playParams[\s\S]{0,500}var playHref[\s\S]{0,80}/) || [''])[0];
assert(!/channel/.test(playLinkBuilder),
       'group play link must not pin a single channel url');
assert(/renderSourceChannels\(btn\.getAttribute\('data-group'\) \|\| ''\)/.test(tvJs),
       'clicking a group tag must still filter the catalogue in place');
assert(/\.source-group-play\s*\{/.test(tvHtml),
       'routes/tv.html must style the group play link');
assert(/id="source"/.test(tvHtml) && /id="sourceTabs"/.test(tvHtml) && /id="source-grid"/.test(tvHtml),
       'routes/tv.html must expose a generic configured-source area');
assert(/getActiveTvSources/.test(tvJs) && /localStorage\.setItem\('tv-source'/.test(tvJs) &&
       /localStorage\.getItem\('tv-source'/.test(tvJs),
       'js/tv.js must populate and persist the selected TV source');
assert(/type: 'source'/.test(tvJs) && /channel: channel\.url/.test(tvJs),
       'js/tv.js must link channel cards to tvplay.html with source/group/channel filters');
assert(/data-source-type="tv"/.test(domCheck) && /source_type_tv/.test(domCheck),
       'Source Control DOM check must cover the TV tab');
const saveSourcesFn = (indexJs.match(/saveSources: function\(\)[\s\S]*?\n    \},/) || [''])[0];
assert(/else if \(checked\.length > 0 \|\| type === 'podcast' \|\| type === 'tv'\)/.test(saveSourcesFn) &&
       /setItem\(type, checked\.join\(','\)\)/.test(saveSourcesFn),
       'unchecking every built-in TV source must persist an empty tv selection');

// i18n keys.
['source_type_tv', 'tv_source_all'].forEach(function (key) {
    assert(translations.includes(key + ':'), 'translations.js missing ' + key);
    assert(zhCn.includes(key + ':'), 'zh-CN.js missing ' + key);
    assert(zhTw.includes(key + ':'), 'zh-TW.js missing ' + key);
});

console.log('tv sources check: ALL OK');
