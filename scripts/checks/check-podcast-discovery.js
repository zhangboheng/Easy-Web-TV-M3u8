// Podcast discovery settings check (minimal Apple provider).
// Usage: node scripts/checks/check-podcast-discovery.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'podcast-discovery.js'), 'utf8');
const indexSrc = fs.readFileSync(path.join(root, 'js', 'index.js'), 'utf8');
const musicHtml = fs.readFileSync(path.join(root, 'routes', 'music.html'), 'utf8');
const toMusicJs = fs.readFileSync(path.join(root, 'js', 'tomusic.js'), 'utf8');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

const store = {
    podcast: 'apple',
    'podcast-country': 'cn',
    'podcast-limit': '25'
};
let requestedUrl = '';

const sandbox = {
    window: {
        localStorage: {
            getItem: (key) => (key in store ? store[key] : null),
            setItem: (key, value) => { store[key] = String(value); }
        }
    },
    fetch: function (url) {
        requestedUrl = url;
        return Promise.resolve({
            ok: true,
            json: function () {
                return Promise.resolve({
                    results: [{
                        collectionName: 'Test Podcast',
                        artistName: 'Test Author',
                        primaryGenreName: 'Technology',
                        feedUrl: 'https://example.com/feed.xml',
                        artworkUrl600: 'https://example.com/art.jpg',
                        trackCount: 12
                    }]
                });
            }
        });
    },
    console: console
};
sandbox.fetchJSONWithProxy = function (url) {
    return sandbox.fetch(url).then(function (response) { return response.json(); });
};
vm.createContext(sandbox);
vm.runInContext(src + '\n;globalThis.__PD = window.PodcastDiscovery;', sandbox, { filename: 'js/podcast-discovery.js' });
const PD = sandbox.__PD;

check(!!PD && typeof PD.search === 'function' && typeof PD.getSettings === 'function',
    'PodcastDiscovery must expose search() and getSettings()');

// --- discovery result card layout ----------------------------------------
// Search results use a masonry grid so long titles/categories can never push
// the Add button below the clipped card edge.
check(/\.podcast-grid\.discovery-results\s*\{[^}]*grid-auto-rows:\s*8px/.test(musicHtml),
    'discovery results grid must use a small fixed row unit for masonry spans');
check(musicHtml.includes('.podcast-grid.discovery-results.masonry-measure') &&
    musicHtml.includes('grid-auto-rows: auto') &&
    musicHtml.includes('.masonry-measure .discovery-card') &&
    musicHtml.includes('grid-row-end: auto !important'),
    'a measurement mode must let discovery cards size to their own content');
check(musicHtml.includes('-webkit-line-clamp: 1') &&
    musicHtml.includes('-webkit-line-clamp: 3') &&
    musicHtml.includes('-webkit-line-clamp: 2'),
    'discovery card category/title/subtitle need line clamps so the Add button stays visible');
check(/\.discovery-add-btn\s*\{[^}]*position:\s*sticky[^}]*flex:\s*0 0 auto/.test(musicHtml),
    'discovery Add button must be sticky and non-shrinking');
check(toMusicJs.includes('function layoutDiscoveryMasonry') &&
    toMusicJs.includes('layoutDiscoveryMasonry();') &&
    toMusicJs.includes("classList.add('masonry-measure')") &&
    /gridRowEnd\s*=\s*'span '/.test(toMusicJs),
    'tomusic.js must measure discovery cards and write grid row spans');
check(toMusicJs.includes('class="card-title" title="') &&
    toMusicJs.includes('class="card-subtitle" title="') &&
    toMusicJs.includes('class="card-type" title="'),
    'clamped discovery text must expose the full value via title attributes');
check(toMusicJs.includes("if (grid.querySelectorAll('.discovery-card').length) layoutDiscoveryMasonry();"),
    'discovery masonry must re-measure after the responsive column count changes');

// Touch devices cannot hover to reveal the podcast remove control: show it
// permanently with a larger tap target and support keyboard activation.
check(/@media\s*\(hover:\s*none\),\s*\(pointer:\s*coarse\),\s*screen and \(max-width:\s*768px\)/.test(musicHtml) &&
      /\.card-item \.podcast-remove\s*\{[^}]*opacity:\s*1[^}]*\}/.test(musicHtml) &&
      /\.card-item \.podcast-remove\s*\{[^}]*width:\s*36px[^}]*\}/.test(musicHtml),
    'podcast remove control must stay visible with a finger-sized target on touch/mobile screens');
check(toMusicJs.includes('role="button" tabindex="0" aria-label="') &&
      toMusicJs.includes('function removePodcastByFeed') &&
      /#podcastGrid'\)\.addEventListener\('keydown'/.test(toMusicJs),
    'podcast remove control must be keyboard accessible and share one removal handler');

const settings = PD.getSettings();
check(settings.enabled === true, 'enabled podcast discovery must be reported as enabled');
check(settings.country === 'cn', 'saved country override must be reported');
check(settings.limit === 25, 'saved result limit must be reported');

store['podcast-country'] = 'gb';
check(PD.getSettings().country === 'gb',
    'dropdown-only country codes such as GB must be accepted');
store['podcast-country'] = 'cn';

// The settings dropdown and getSettings() whitelist must not drift apart.
const dropdownBlock = (indexSrc.match(/PODCAST_COUNTRIES:\s*\[([^\]]*)\]/) || ['', ''])[1];
const dropdownCodes = (dropdownBlock.match(/'[^']*'/g) || [])
    .map((s) => s.slice(1, -1)).filter(Boolean);
const allowBlock = (src.match(/var COUNTRY_CODES = \[([\s\S]*?)\];/) || ['', ''])[1];
const allowedCodes = (allowBlock.match(/'[^']+'/g) || []).map((s) => s.slice(1, -1));
check(dropdownCodes.length > 0 &&
    dropdownCodes.length === allowedCodes.length &&
    dropdownCodes.every((code) => allowedCodes.indexOf(code) !== -1),
    'Country codes in Source Control dropdown must exactly match PodcastDiscovery.getSettings() whitelist');

['podcast', 'podcast-country', 'podcast-limit'].forEach((key) => {
    check(indexSrc.indexOf("'" + key + "'") !== -1 && src.indexOf("'" + key + "'") !== -1,
        'Settings writer and PodcastDiscovery reader must agree on key ' + key);
});

PD.search('测试', 'en').then(function (results) {
    check(/[?&]country=cn(?:&|$)/.test(requestedUrl), 'search URL must use the saved country override');
    check(/[?&]limit=25(?:&|$)/.test(requestedUrl), 'search URL must use the saved result limit');
    check(results.length === 1, 'Apple result must normalize to one subscription-ready item');
    check(results[0].feedUrl === 'https://example.com/feed.xml', 'feedUrl must survive normalization');

    store.podcast = '';
    const off = PD.getSettings();
    check(off.enabled === false, 'empty podcast key must disable online discovery');
    return PD.search('测试', 'en');
}).then(function (results) {
    check(results.length === 0, 'disabled discovery must resolve with an empty result set');
    if (failures.length) {
        failures.forEach((msg) => console.log('FAIL ' + msg));
        process.exit(1);
    }
    console.log('podcast discovery settings | ALL OK');
    process.exit(0);
}).catch(function (error) {
    console.log('FAIL podcast discovery check threw: ' + (error && error.message ? error.message : error));
    process.exit(1);
});
