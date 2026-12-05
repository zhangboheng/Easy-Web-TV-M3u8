// Podcast discovery settings check (minimal Apple provider).
// Usage: node scripts/checks/check-podcast-discovery.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'podcast-discovery.js'), 'utf8');
const indexSrc = fs.readFileSync(path.join(root, 'js', 'index.js'), 'utf8');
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
