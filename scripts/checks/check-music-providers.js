// Music provider adapter check.
// Usage: node scripts/checks/check-music-providers.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'music-providers.js'), 'utf8');
const apiProxySrc = fs.readFileSync(path.join(root, 'js', 'apiproxy.js'), 'utf8');
const toMusicSrc = fs.readFileSync(path.join(root, 'js', 'tomusic.js'), 'utf8');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

// The NetEase adapter chains .then() on fetchMusicJSON; a callback-only helper
// returned undefined and silently disabled every NetEase listing/playback.
// Tolerate CRLF checkouts: on Windows the closing brace follows `return promise;` via \r\n.
check(/function fetchMusicJSON[\s\S]*?\n\s*return promise;\s*\}/.test(apiProxySrc),
    'fetchMusicJSON must return its promise for MusicProviders');
check(/if \(!query\) \{[\s\S]{0,300}isLoading = false;[\s\S]{0,200}artistRequestSeq\+\+;[\s\S]{0,200}loadArtists\(\);/.test(toMusicSrc),
    'clearing a search while a request is in flight must reset isLoading before reloading artists');
check(/typeof onDone === 'function'/.test(apiProxySrc) &&
      /onDone\(data\)/.test(apiProxySrc) && /onFail\(err\)/.test(apiProxySrc),
    'fetchMusicJSON must keep its legacy callback contract');

const store = {};
const calls = [];

const sandbox = {
    window: {
        localStorage: {
            getItem: (k) => (k in store ? store[k] : null),
            setItem: (k, v) => { store[k] = String(v); }
        }
    },
    console,
    encodeURIComponent,
    Promise,
    fetchMusicJSON: function (p) {
        calls.push(['netease', p]);
        if (p.indexOf('/artist/list') === 0) {
            return Promise.resolve({ artists: [{ id: 1, name: 'NE Artist', picUrl: 'https://img/ne.jpg' }] });
        }
        if (p.indexOf('/search') === 0) {
            return Promise.resolve({ result: { songs: [{ id: 7, name: 'NE Song', ar: [{ name: 'NE Artist' }], al: { picUrl: 'https://img/ne.jpg' } }] } });
        }
        if (p.indexOf('/song/url') === 0) return Promise.resolve({ data: [{ url: 'https://audio/ne.mp3' }] });
        return Promise.resolve({});
    },
    fetchJSONWithProxy: function (url) {
        calls.push(['proxy', url]);
        if (url.indexOf('api.jamendo.com') !== -1) {
            if (url.indexOf('client_id=invalid') !== -1) {
                return Promise.resolve({ headers: { status: 'failed', error_message: 'bad client' }, results: [] });
            }
            if (url.indexOf('/artists/') !== -1) {
                return Promise.resolve({ headers: { status: 'success' }, results: [{ id: '10', name: 'JA Artist', image: 'https://img/ja.jpg' }] });
            }
            return Promise.resolve({
                headers: { status: 'success' },
                results: [{
                    id: '11', name: 'JA Song', artist_name: 'JA Artist',
                    image: 'https://img/ja.jpg', audio: 'https://audio/ja.mp3',
                    licenses: { ccnc: 'true', ccnd: 'true', ccsa: 'false', prolicensing: 'false' }
                }]
            });
        }
        if (url.indexOf('/tracks/trending') !== -1) {
            return Promise.resolve({ data: [{
                id: 'Au1', title: 'AU Trend',
                user: { id: 'u1', name: 'AU Artist', profile_picture: { '150x150': 'https://img/au.jpg' } }
            }] });
        }
        if (url.indexOf('/tracks/search') !== -1) {
            return Promise.resolve({ data: [{
                id: 'Au2', title: 'AU Song', user: { name: 'AU Artist' },
                artwork: { '480x480': 'https://img/au.jpg' },
                stream: {
                    url: 'https://audio/au.mp3',
                    mirrors: [{ url: 'https://mirror/au.mp3' }]
                }
            }] });
        }
        if (url.indexOf('/users/u1/tracks') !== -1) {
            return Promise.resolve({ data: [{
                id: 'Au3', title: 'AU Track', user: { name: 'AU Artist' },
                artwork: { '480x480': 'https://img/au.jpg' },
                stream: { url: 'https://audio/au3.mp3' }
            }] });
        }
        return Promise.resolve({ data: [] });
    },
    SourceConfig: {
        getBuiltins: function (type) {
            check(type === 'music', 'adapter must request music built-ins');
            return [{ id: 'netease' }, { id: 'jamendo' }, { id: 'audius' }];
        }
    }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(src + '\n;globalThis.__MP = window.MusicProviders;', sandbox);
const MP = sandbox.__MP;

check(MP && MP.activeIds().join(',') === 'netease,jamendo,audius',
    'default provider order must follow Source Control built-ins');
store.music = 'jamendo,audius';
check(MP.activeIds().join(',') === 'jamendo,audius',
    'saved Source Control selection must control enabled providers');
store.music = 'wymusic';
check(MP.activeIds().join(',') === 'netease,jamendo,audius',
    'stale saved ids must not disable every music provider');
delete store.music;
check(MP.neteaseConfigured() === false, 'empty NetEase API base URL must be reported as unconfigured');
store['netease-api-base'] = 'https://ne.example';
check(MP.neteaseConfigured() === true, 'saved NetEase API base URL must be accepted');
store.music = 'netease';
delete store['netease-api-base'];
check(MP.unavailableReason() === 'netease-missing-url',
    'only NetEase enabled without an API base URL must report the precise reason');
store['netease-api-base'] = 'https://ne.example';
check(MP.unavailableReason() === 'no-provider',
    'configured NetEase must not report a missing-URL failure');
delete store.music;
delete store['netease-api-base'];
check(MP.jamendoConfigured() === false, 'empty Jamendo client id must be reported as unconfigured');
store['jamendo-client-id'] = 'abc123';
check(MP.jamendoConfigured() === true, 'saved Jamendo client id must be accepted');
store.music = 'jamendo';
store['jamendo-client-id'] = '';
check(MP.unavailableReason() === 'jamendo-missing-key',
    'only Jamendo enabled without a client id must report the precise reason');
store['jamendo-client-id'] = 'abc123';
check(MP.unavailableReason() === 'no-provider',
    'configured Jamendo must not report a missing-key failure');
delete store.music;

MP.listArtists({ provider: 'netease', filter: { type: 'area', value: '大陆' }, page: 1 }).then((artists) => {
    check(artists[0].provider === 'netease' && artists[0].name === 'NE Artist',
        'NetEase artist response must normalize');
    return MP.searchTracks({ provider: 'jamendo', query: 'jazz' });
}).then((tracks) => {
    check(tracks[0].provider === 'jamendo' && tracks[0].playableUrl === 'https://audio/ja.mp3' &&
          tracks[0].license === 'CC BY-NC, CC BY-ND',
        'Jamendo track response must normalize object-shaped licenses without dropping the list');
    check(calls.some((c) => String(c[1]).indexOf('client_id=abc123') !== -1),
        'Jamendo requests must include the saved client_id');
    store['jamendo-client-id'] = 'invalid';
    return MP.listArtists({ provider: 'jamendo', page: 1 }).then(
        () => { check(false, 'Jamendo failed header must reject'); },
        () => { check(true, 'Jamendo failed header must reject'); }
    );
}).then(() => {
    store['jamendo-client-id'] = 'abc123';
    return MP.listArtists({ provider: 'audius', page: 1 });
}).then((artists) => {
    check(artists.length === 1 && artists[0].provider === 'audius' && artists[0].name === 'AU Artist',
        'Audius trending tracks must collapse into artist cards');
    return MP.searchTracks({ provider: 'audius', query: 'song' });
}).then((tracks) => {
    check(tracks[0].playableUrl === 'https://audio/au.mp3' &&
          tracks[0].streamUrls.length === 2,
        'Audius search must use the embedded stream URL and keep mirrors for failover');
    return MP.resolvePlayableUrl({ provider: 'audius', id: 'Au1', playableUrl: '' });
}).then((url) => {
    check(url === 'https://discoveryprovider.audius.co/v1/tracks/Au1/stream?app_name=easy-web-tv',
        'Audius fallback stream URL must be derived from the track id');
    return MP.resolvePlayableUrl({ provider: 'netease', id: 7 });
}).then((url) => {
    check(url === 'https://audio/ne.mp3', 'NetEase resolvePlayableUrl must call /song/url');
    return MP.listTracks({ provider: 'audius', artistId: 'u1', page: 1 });
}).then((tracks) => {
    check(tracks[0].id === 'Au3' && tracks[0].provider === 'audius',
        'Audius artist track list must normalize');
    if (failures.length) {
        failures.forEach((msg) => console.log('FAIL ' + msg));
        process.exit(1);
    }
    console.log('music providers | ALL OK');
    process.exit(0);
}).catch((error) => {
    console.log('FAIL music provider check threw: ' + (error && error.message ? error.message : error));
    process.exit(1);
});
