// TVBox / ZY subscription importer check (Apple CMS subset).
// Usage: node scripts/checks/check-source-importer.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const importer = require(path.join(root, 'js', 'source-importer.js'));
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

// TVBox: urls[], ZY: sites[] / sources[]; both use name + api/url.
const tvbox = JSON.stringify({ urls: [
    { name: 'A', api: 'https://a.example/api.php/provide/vod/at/json/?ac=videolist&pg=1&token=t' },
    { name: 'JS', api: 'csp_XY' },
    { name: 'Spider', api: 'https://b.example/api.php/provide/vod/', spider: 'spider.js' },
    { name: 'Other', api: 'https://c.example/api.php/provide/json/' }
] });
const r = importer.parseSubscription(tvbox);
check(r.sites.length === 1, 'only the Apple CMS entry should be imported');
check(r.sites[0].url === 'https://a.example/api.php/provide/vod/at/json/?token=t',
    'control params must be stripped, auth params preserved');
check(r.sites[0].probeUrl.includes('ac=videolist') && r.sites[0].probeUrl.includes('pg=1'),
    'probe URL must add ac=videolist&pg=1');
check(r.skipped.filter((x) => x.reason === 'unsupported-js-spider').length === 2,
    'csp_* and spider entries must be skipped');
check(r.skipped.some((x) => x.reason === 'unsupported-api'),
    'non-vod APIs must be skipped');

// TV imports use the `lives` / `urls` collections, never VOD `sites`.
const tvConfig = JSON.stringify({ lives: [
    { name: 'Live', url: 'https://live.example/iptv.m3u?token=t' },
    { name: 'Scripted', url: 'https://script.example/list.m3u', click: '(function(){})()' },
    { name: 'Vod', api: 'https://vod.example/api.php/provide/vod/' },
    { name: 'Relative', url: './local.txt' }
] });
const tv = importer.parseTvSubscription(tvConfig);
check(tv.sites.length === 1 && tv.sites[0].url.includes('token=t'),
    'TV import must accept direct M3U URLs and preserve query params');
check(tv.skipped.filter((x) => x.reason === 'unsupported-js-spider').length === 1 &&
      tv.skipped.some((x) => x.reason === 'unsupported-api') &&
      tv.skipped.some((x) => x.reason === 'invalid-url'),
    'TV import must skip scripted, VOD and relative entries');
// A TVBox config can carry both VOD `urls` and TV `lives`; lives must still load.
const mixed = importer.parseTvSubscription(JSON.stringify({
    urls: [{ name: 'Vod', api: 'https://vod.example/api.php/provide/vod/' }],
    lives: [{ name: 'Live', url: 'https://live.example/a.m3u8' }]
}));
check(mixed.sites.length === 1 && mixed.sites[0].url === 'https://live.example/a.m3u8' &&
      mixed.skipped.some((x) => x.reason === 'unsupported-api'),
    'TV import must read lives even when the config also has VOD urls');
const rawM3u = importer.parseTvSubscription('#EXTM3U\n#EXTINF:-1,Test\nhttps://x.example/y.m3u8\n', 'https://host.example/list.m3u');
check(rawM3u.sites.length === 1 && rawM3u.sites[0].url === 'https://host.example/list.m3u',
    'a fetched raw M3U must be saved under its subscription URL');

const zy = importer.parseSubscription(JSON.stringify({ sites: [
    { name: 'ZY', url: 'https://z.example/api.php/provide/vod/at/json' }
] }));
check(zy.sites.length === 1 && zy.sites[0].url.endsWith('/at/json/'),
    'ZY sources[]/sites[] must be recognised with a trailing slash');
check(importer.parseSubscription('{bad json').skipped[0].reason === 'invalid-json',
    'invalid JSON must be reported');
check(importer.parseSubscription(JSON.stringify({ urls: ['x'.repeat(2 * 1024 * 1024)] }))
    .skipped[0].reason === 'limit-exceeded', 'oversized input must be rejected');
const many = importer.parseSubscription(JSON.stringify({ sites: Array.from({ length: importer.MAX_SITES + 1 }, (_, i) => ({
    name: 'S' + i, api: 'https://m.example/api.php/provide/vod/?id=' + i
})) }));
check(many.sites.length === importer.MAX_SITES && many.skipped.some((x) => x.reason === 'limit-exceeded'),
    'subscription site count must be capped at MAX_SITES');
const dup = importer.parseSubscription(JSON.stringify({ urls: [
    'https://d.example/api.php/provide/vod/?ac=videolist&pg=1',
    'https://d.example/api.php/provide/vod/?pg=2'
] }));
check(dup.sites.length === 1 && dup.skipped.some((x) => x.reason === 'duplicate'),
    'canonical URLs must be deduplicated');

// TVBox `ext` is a playback hint, not JavaScript: "proxy" and config objects
// must never turn a working Apple CMS endpoint into an unsupported site.
const extHint = importer.parseSubscription(JSON.stringify({ sites: [
    { name: 'Proxy hint', api: 'https://p.example/api.php/provide/vod/', ext: 'proxy' },
    { name: 'Config hint', api: 'https://q.example/api.php/provide/vod/', ext: { box: 'TVBox' } },
    { name: 'Real spider', api: 'https://r.example/api.php/provide/vod/', spider: './js/spider.js' }
] }));
check(extHint.sites.length === 2 &&
      extHint.skipped.some((x) => x.reason === 'unsupported-js-spider' && x.name === 'Real spider'),
    'ext hints must not be mistaken for JS spiders');
const xml = importer.parseSubscription(JSON.stringify({ sites: [
    { name: 'XML', api: 'https://x.example/api.php/provide/vod/at/xml/?ac=videolist' }
] }));
check(xml.sites.length === 1 && xml.sites[0].url.includes('/at/json/'),
    'Apple CMS XML endpoints must be normalised to JSON');

// OPML import for the YouTube and Podcast Source Control tabs.
const ytOpml = [
    '<?xml version="1.0"?><opml version="2.0"><body><outline text="Channels">',
    '  <outline text="Blender" xmlUrl="https://www.youtube.com/feeds/videos.xml?channel_id=UCSMOQeBJ2RAnuFungnQOxLg"/>',
    '  <outline text="Other Channel" htmlUrl="https://www.youtube.com/channel/UC1234567890abcdefghij"/>',
    '  <outline text="Podcast feed" xmlUrl="https://pod.example/rss.xml"/>',
    '  <outline text="Dup Channel" xmlUrl="https://www.youtube.com/feeds/videos.xml?channel_id=UC1234567890abcdefghij"/>',
    '</outline></body></opml>'
].join('\n');
const ytParsed = importer.parseOpml(ytOpml, 'youtube', {
    existingUrls: ['https://www.youtube.com/feeds/videos.xml?channel_id=UCSMOQeBJ2RAnuFungnQOxLg']
});
check(ytParsed.sites.length === 1 &&
      ytParsed.sites[0].url === 'https://www.youtube.com/feeds/videos.xml?channel_id=UC1234567890abcdefghij',
    'YouTube OPML must canonicalise channel links and skip existing channels');
check(ytParsed.skipped.some((x) => x.reason === 'duplicate') &&
      ytParsed.skipped.some((x) => x.reason === 'unsupported-feed') &&
      !ytParsed.skipped.some((x) => x.name === 'Channels'),
    'YouTube OPML must report duplicate and non-YouTube feeds, ignoring category outlines');
check(importer.parseOpml('not xml', 'youtube').skipped[0].reason === 'invalid-opml',
    'invalid OPML must be reported');

const podOpml = '<?xml version="1.0"?><opml><body>' +
    '<outline text="Tech"><outline text="A &amp; B" type="rss" xmlUrl="https://pod.example/a.xml"/></outline>' +
    '<outline text="Bad" xmlUrl="ftp://bad.example/rss"/>' +
    '<outline text="A &amp; B" type="rss" xmlUrl="https://pod.example/a.xml"/>' +
    '</body></opml>';
const podParsed = importer.parseOpml(podOpml, 'podcast', { existingUrls: [] });
check(podParsed.sites.length === 1 && podParsed.sites[0].name === 'A & B' &&
      podParsed.sites[0].feedUrl === 'https://pod.example/a.xml' && podParsed.sites[0].category === 'Tech',
    'Podcast OPML must decode entities, inherit group category and deduplicate RSS outlines');
check(podParsed.skipped.some((x) => x.reason === 'invalid-url') &&
      podParsed.skipped.some((x) => x.reason === 'duplicate'),
    'Podcast OPML must report bad URLs and duplicates as skipped');
check(importer.parseOpml(podOpml, 'podcast', { existingUrls: ['https://pod.example/a.xml'] }).sites.length === 0,
    'existing podcast subscriptions must not be imported again');
check(importer.parseOpml('<div><outline text="A" xmlUrl="https://pod.example/a.xml"/></div>', 'podcast')
    .skipped[0].reason === 'invalid-opml',
    'OPML without an <opml> root must be rejected');
check(importer.parseOpml('<opml><body><!-- <outline text="Fake" xmlUrl="https://pod.example/fake.xml"/> -->'
    + '<![CDATA[<outline text="Cdata" xmlUrl="https://pod.example/cdata.xml"/>]]>'
    + '<outline text="News > Tech" xmlUrl="https://pod.example/real.xml"/></body></opml>', 'podcast')
    .sites[0].name === 'News > Tech' &&
    importer.parseOpml('<opml><body><!-- <outline text="Fake" xmlUrl="https://pod.example/fake.xml"/> -->'
    + '<outline text="Real" xmlUrl="https://pod.example/real.xml"/></body></opml>', 'podcast').sites.length === 1,
    'OPML parser must ignore comments/CDATA and accept > inside quoted attribute values');

check(importer.parseOpml('<opml><body><outline text="A&#99999999;&#xD800;&#0;" xmlUrl="https://pod.example/a.xml"/>'
    + '</body></opml>', 'podcast').sites[0].name === 'A',
    'invalid numeric XML entities must not throw while parsing OPML');
check(importer.parseOpml('<opml><body><outline text="Fake" xmlUrl="https://evil.example/rss?channel_id=UC1234567890abcdefghij"/>'
    + '</body></opml>', 'youtube').sites.length === 0,
    'non-YouTube URLs with a channel_id query must not be canonicalised to YouTube');

// Shared URL builder: query params survive and control params are replaced.
const proxyCtx = { URL: URL, ProxyConfig: { getProxies: () => [] }, console: console };
vm.runInNewContext(read('js/apiproxy.js'), proxyCtx);
const built = proxyCtx.buildVodUrl('https://e.example/api.php/provide/vod/?token=abc&ac=videolist&pg=9', { ac: 'videolist', wd: '海贼 王', pg: 2 });
check(built.includes('token=abc') && built.includes('ac=videolist') && built.includes('pg=2'),
    'buildVodUrl must preserve auth params and overwrite control params');
check(new URL(built).searchParams.get('wd') === '海贼 王', 'search terms must be encoded');
const catUrl = proxyCtx.buildVodUrl('https://e.example/api.php/provide/vod/?token=t', { ac: '', pg: 1 });
check(catUrl.includes('token=t&ac=&pg=1'), 'category probes must keep an explicit empty ac');
check(/buildVodUrl\(link, \{ ac: '', pg: 1 \}\)/.test(read('js/tocomprehensive.js')),
    'movie category loader must use the shared URL builder');
check(proxyCtx.buildVodUrl('https://e.example/api.php/provide/vod', { ac: 'videolist', pg: 1 })
    .endsWith('/vod/?ac=videolist&pg=1'), 'buildVodUrl must keep the Apple CMS trailing slash');

// UI + persistence wiring.
const indexSrc = read('js/index.js');
const html = read('index.html');
check(html.includes('js/source-importer.js') && html.indexOf('js/source-importer.js') < html.indexOf('js/index.js'),
    'index.html must load source-importer.js before index.js');
check(read('sw.js').includes('/js/source-importer.js'), 'sw.js must precache source-importer.js');
check(!/ErrorToast\.show\('/.test(indexSrc), 'import toasts must go through i18n');
['source-import-url-', 'source-import-json-', 'source-import-file-', 'source-import-preview-',
 'source-import-confirm-', 'source-import-list-'].forEach((id) => {
    check(indexSrc.includes(id), 'index.js must wire ' + id);
});
check(/SourceConfig\.addMany\(type, candidates\)/.test(indexSrc),
    'confirm action must batch-import selected sources');
check((indexSrc.match(/type === 'movie' \|\| type === 'porn' \|\| type === 'tv'/g) || []).length >= 3,
    'import UI must be wired for Movie, Porn and TV');
check((indexSrc.match(/type === 'youtube' \|\| type === 'podcast'/g) || []).length >= 4 &&
      /SourceImporter\.parseOpml\(text, type/.test(indexSrc) &&
      /SourceConfig\.importPodcasts\(candidatesOpml\)/.test(indexSrc),
    'Source Control must wire OPML import for YouTube and Podcast');
const opmlKeys = ['source_import_opml_title', 'source_import_opml_url', 'source_import_opml_file',
    'source_import_opml_paste', 'source_import_opml_invalid',
    'source_import_opml_youtube_hint', 'source_import_opml_podcast_hint'];
opmlKeys.forEach((key) => check(new RegExp(key + ': "').test(read('js/translations.js')), 'translations.js missing ' + key));
fs.readdirSync(path.join(root, 'js', 'locales')).filter((f) => f.endsWith('.js')).forEach((f) => {
    const src = read('js/locales/' + f);
    opmlKeys.forEach((key) => check(new RegExp('\\b' + key + ':').test(src), f + ' missing ' + key));
});
check(/parseTvSubscription\(text, sourceUrl\)/.test(indexSrc),
    'TV preview must use the TV subscription parser');
check(/testSource\(type, source\.url, probeMode\)/.test(indexSrc),
    'custom source probe must use the Apple CMS mode');
const sc = read('js/source-config.js');
check(/addMany: function/.test(sc) && /normalizeVodApi: function/.test(sc),
    'SourceConfig must expose batch import and URL normalisation');
const store = {};
const scCtx = {
    module: { exports: {} },
    window: { localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } } },
    URL: URL, Date: Date, Math: Math
};
vm.runInNewContext(sc, scCtx);
const SC = scCtx.module.exports;
const batch = SC.addMany('movie', [
    { name: 'Batch', url: 'https://batch.example/api.php/provide/vod/?ac=videolist&pg=1&token=t' },
    { name: 'Dup', url: 'https://batch.example/api.php/provide/vod/?pg=2&token=t' }
]);
check(batch.added === 1 && batch.updated === 1, 'addMany must add new sites and refresh duplicates');
check(SC.get('movie').length === 1 && SC.get('movie')[0].url.endsWith('?token=t'),
    'addMany must persist canonical URLs with auth params');
const tvBatch = SC.addMany('tv', [
    { name: 'TV', url: 'https://tv.example/list.m3u?t=abc&token=t' }
]);
check(tvBatch.added === 1 &&
      SC.getEnabled('tv')[0].url === 'https://tv.example/list.m3u?t=abc&token=t',
      'TV batch import must preserve every query parameter');
const ytBatch = SC.addMany('youtube', [
    { name: 'YT', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC1234567890abcdefghij' },
    { name: 'YT dup', url: 'https://youtube.com/feeds/videos.xml?channel_id=UC1234567890abcdefghij' }
]);
check(ytBatch.added === 1 && ytBatch.updated === 1 &&
      SC.getEnabled('youtube')[0].url === 'https://www.youtube.com/feeds/videos.xml?channel_id=UC1234567890abcdefghij',
    'YouTube OPML batch import must keep canonical channel RSS URLs');
const podBatch = SC.importPodcasts([
    { name: 'Pod A', feedUrl: 'https://pod.example/a.xml' },
    { name: 'Pod A', feedUrl: 'https://pod.example/a.xml' }
]);
check(podBatch.added === 1 && JSON.parse(store['podcast_subscriptions'])[0].name === 'Pod A',
    'Podcast OPML import must persist subscriptions in the podcast_subscriptions key');
const podVariantBatch = SC.importPodcasts([
    { name: 'Pod A refreshed', feedUrl: 'https://POD.EXAMPLE/a.xml/' }
]);
check(podVariantBatch.added === 0 && podVariantBatch.updated === 1 &&
      JSON.parse(store['podcast_subscriptions']).length === 1 &&
      JSON.parse(store['podcast_subscriptions'])[0].feedUrl === 'https://pod.example/a.xml',
    'Podcast import must dedupe case/trailing-slash variants like tomusic.js without rewriting the stored URL');
check(importer.parseOpml('<opml><body><outline text="Pod A" xmlUrl="https://POD.EXAMPLE/a.xml/"/></body></opml>',
      'podcast', { existingUrls: ['https://pod.example/a.xml'] }).sites.length === 0,
    'Podcast OPML preview must dedupe case/trailing-slash variants of existing subscriptions');

const probe = read('js/settings-probe.js');
check(/mode === 'applecms'/.test(probe) && /kind: isAppleCms \? 'json'/.test(probe),
    'SettingsProbe must use the Apple CMS JSON path');
check(/fetchSubscription: fetchSubscription/.test(probe),
    'SettingsProbe must expose subscription fetching');
check(/source-import-file-' \+ type/.test(indexSrc) && /file\.text\(\)/.test(indexSrc) && /FileReader/.test(indexSrc),
    'file upload must read the selected JSON (File.text with FileReader fallback)');
check(/source-import-file-' \+ type/.test(indexSrc) &&
      /file\.size > 2 \* 1024 \* 1024/.test(indexSrc) &&
      /onOpmlReadError/.test(indexSrc),
    'OPML file upload must guard the size limit and report read failures');
check(/e\.target\.value = ''/.test(indexSrc),
    'file picker must be cleared so reselecting the same file refreshes the preview');
check(/importReason: function\(reason, type\)/.test(indexSrc) &&
      /self\.importReason\(item\.reason, type\)/.test(indexSrc),
    'OPML skip reasons must use OPML-specific wording instead of mentioning JSON');

const importerCss = read('css/style.css');
check(/\.source-import-list\s*\{[\s\S]*?color: rgba\(255, 255, 255, 0\.9\)/.test(importerCss),
    'import preview list must use light text on the dark settings modal');
check(/\.source-import-row\s*\{[\s\S]*?color: rgba\(255, 255, 255, 0\.9\)/.test(importerCss),
    'import preview rows must not inherit black body text');
check(/\.source-import-name\s*\{\s*color: #fff/.test(importerCss),
    'import preview site names must be clearly readable');
check(/\.settings-input,\s*\.settings-textarea\s*\{[\s\S]*?background: #333[\s\S]*?color: #fff/.test(importerCss),
    'settings textarea must share the theme-aware input colours');
check(/\.settings-textarea::placeholder/.test(importerCss),
    'settings textarea placeholder must be readable on the dark input');
check(/check-source-importer\.js/.test(read('.github/workflows/checks.yml')),
    'checks.yml must run check-source-importer.js');

// Every locale needs the new keys: registerLocale() falls back silently.
const keys = ['source_import_title', 'source_import_url', 'source_import_paste', 'source_import_file',
    'source_import_preview', 'source_import_confirm', 'source_import_done', 'source_import_limit',
    'source_import_unsupported', 'source_import_duplicate'];
const core = read('js/translations.js');
keys.forEach((key) => check(new RegExp(key + ': "').test(core), 'translations.js missing ' + key));
fs.readdirSync(path.join(root, 'js', 'locales')).filter((f) => f.endsWith('.js')).forEach((f) => {
    const src = read('js/locales/' + f);
    keys.forEach((key) => check(new RegExp('\\b' + key + ':').test(src), f + ' missing ' + key));
});

const subscriptionText = JSON.stringify({ urls: [
    { name: 'Fetched', api: 'https://f.example/api.php/provide/vod/?token=f' }
] });
const probeCtx = {
    fetch: function () {
        return Promise.resolve({ ok: true, text: function () { return Promise.resolve(subscriptionText); } });
    },
    setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
    ProxyConfig: { getProxies: function () { return []; }, reportSuccess: function () {}, reportFailure: function () {} },
    SourceImporter: importer
};
vm.runInNewContext(probe, probeCtx);
probeCtx.SettingsProbe.fetchSubscription('https://sub.example/config.json').then(function (text) {
    check(text === subscriptionText, 'subscription URL must be fetched as raw JSON text');

    // A real subscription may be CORS-blocked and the JSON proxy may rate-limit.
    // The text fallback (Jina) must be unwrapped back into valid JSON.
    const wrappedText = JSON.stringify({ sites: [
        { name: 'Wrapped', api: 'https://w.example/api.php/provide/vod/' }
    ] });
    const fallbackCtx = {
        fetch: function (u) {
            if (u.indexOf('https://sub2.example/') === 0) return Promise.reject(new Error('CORS'));
            if (u.indexOf('json.example') !== -1) {
                return Promise.resolve({ ok: false, status: 429, text: function () { return Promise.resolve('error code: 1027'); } });
            }
            return Promise.resolve({
                ok: true,
                text: function () { return Promise.resolve('Title: \n\nURL Source: https://sub2.example/config.json\n\nMarkdown Content:\n' + wrappedText); }
            });
        },
        setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
        ProxyConfig: {
            getProxies: function (options) {
                return options && options.kind === 'text' ? ['https://r.jina.ai/'] : ['https://json.example/?url='];
            },
            reportSuccess: function () {}, reportFailure: function () {}
        },
        SourceImporter: importer
    };
    vm.runInNewContext(probe, fallbackCtx);
    return fallbackCtx.SettingsProbe.fetchSubscription('https://sub2.example/config.json')
        .then(function (text) {
            check(text === wrappedText, 'text proxy wrapper must be stripped from subscription JSON');
            check(importer.parseSubscription(text).sites.length === 1,
                'unwrapped subscription must be importable');

            const m3u = '#EXTM3U\n#EXTINF:-1,Test\nhttps://x.example/y.m3u8\n';
            const m3uCtx = {
                fetch: function (u) {
                    if (u.indexOf('https://host.example/') === 0) return Promise.reject(new Error('CORS'));
                    return Promise.resolve({
                        ok: true,
                        text: function () { return Promise.resolve('Title: \n\nMarkdown Content:\n' + m3u); }
                    });
                },
                setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
                ProxyConfig: {
                    getProxies: function (options) {
                        return options && options.kind === 'text' ? ['https://r.jina.ai/'] : [];
                    },
                    reportSuccess: function () {}, reportFailure: function () {}
                },
                SourceImporter: importer
            };
            vm.runInNewContext(probe, m3uCtx);
            return m3uCtx.SettingsProbe.fetchSubscription('https://host.example/list.m3u').then(function (text) {
                check(text === m3u, 'text proxy wrapper must be stripped from raw M3U');
                check(importer.parseTvSubscription(text, 'https://host.example/list.m3u').sites.length === 1,
                    'unwrapped M3U must be importable as a TV source');
                const opmlCtx = {
                    fetch: function () {
                        return Promise.resolve({ ok: true, text: function () { return Promise.resolve(podOpml); } });
                    },
                    setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
                    ProxyConfig: { getProxies: function () { return []; } },
                    SourceImporter: importer
                };
                vm.runInNewContext(probe, opmlCtx);
                return opmlCtx.SettingsProbe.fetchSubscription('https://host.example/subs.opml').then(function (opmlText) {
                    check(opmlText === podOpml && importer.parseOpml(opmlText, 'podcast').sites.length === 1,
                        'subscription URL fetch must pass raw OPML XML through unchanged');
                });
            });
        });
}).then(finish).catch(function (e) {
    check(false, 'subscription URL fetch failed: ' + e.message);
    finish();
});

function finish() {
    if (failures.length) {
        console.error('check-source-importer: ' + failures.length + ' failure(s)');
        failures.forEach((f) => console.error('  - ' + f));
        process.exit(1);
    }
    console.log('check-source-importer: OK');
}
