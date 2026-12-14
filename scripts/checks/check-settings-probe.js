// Settings connectivity probe check (run with node).
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(root, 'js', 'settings-probe.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const proxyConf = fs.readFileSync(path.join(root, 'js', 'proxy-config.js'), 'utf8');
let ok = true;
function check(c, m) { if (!c) { console.log('FAIL: ' + m); ok = false; } }
check(/var SettingsProbe\s*=/.test(src), 'settings-probe.js must define SettingsProbe');
check(/AbortController/.test(src), 'probe must use a timeout');
check(/ProxyConfig\.getProxies\(/.test(src), 'proxy probe must use the live proxy pool');
check(/fetch\(/.test(src) && !/fetchJSONWithProxy/.test(src), 'probe must not depend on apiproxy.js');
check(/testProxy:\s*testProxy/.test(src) && /testSource:\s*testSource/.test(src), 'probe must expose testProxy/testSource');
check(/reportFailure/.test(src) && /reportSuccess/.test(src), 'probe must feed the health cache');
const probeTag = html.indexOf('settings-probe.js');
const indexTag = html.indexOf('js/index.js');
check(probeTag !== -1 && probeTag < indexTag, 'index.html must load settings-probe.js before index.js');
check(/\/js\/settings-probe\.js/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')),
      'sw.js must precache settings-probe.js for offline Settings');

// --- Runtime behaviour: testProxy(url) must probe THAT proxy only -----------
// Regression guard: an earlier version looped over the whole enabled pool,
// so clicking ⚡ on a broken custom proxy showed a false ✓ from a built-in.
(function () {
    const urls = [];
    const ctx = {
        fetch: function (u) {
            urls.push(u);
            var body = String(u).indexOf('playlist.m3u8') !== -1
                ? '#EXTM3U\n#EXTINF:-1,Test\nhttps://stream.example/live.m3u8\n'
                : 'ok';
            return Promise.resolve({ ok: true, text: function () { return Promise.resolve(body); } });
        },
        AbortController: function () { this.signal = {}; this.abort = function () {}; },
        setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
        ProxyConfig: {
            getProxies: function () { return ['https://builtin.example/?url=']; },
            reportSuccess: function () {}, reportFailure: function () {}
        }
    };
    require('vm').createContext(ctx);
    require('vm').runInContext(src, ctx);
    return ctx.SettingsProbe.testProxy('https://my-custom.example/?url=').then(function () {
        check(urls.length === 1 && urls[0].indexOf('my-custom.example') !== -1,
              'testProxy(url) must fetch through the passed proxy, not the shared pool');
        check(/type === 'tv'/.test(src) && /#EXTM3U/.test(src) && /#EXTINF/.test(src),
              'testSource must validate M3U playlists for custom TV sources');
        return ctx.SettingsProbe.testSource('tv', 'https://example.com/playlist.m3u8');
    }).then(function (res) {
        check(res.ok === true, 'testSource(tv) must accept a valid M3U playlist');
        check(/mode === 'generic'/.test(src) && /isGeneric/.test(src),
              'testSource must support a generic reachability mode for built-in sources');
        return ctx.SettingsProbe.testSource('movie', 'https://example.com/builtin', 'generic');
    }).then(function (res) {
        check(res.ok === true, 'testSource(generic) must accept any non-empty response');

        // A non-OK HTTP response must never be treated as a reachable source,
        // even when the proxy returns a non-empty error page.
        const ctx2 = {
            fetch: function () {
                return Promise.resolve({
                    ok: false, status: 404,
                    text: function () { return Promise.resolve('<html>not found</html>'); }
                });
            },
            AbortController: function () { this.signal = {}; this.abort = function () {}; },
            setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
            ProxyConfig: { getProxies: function () { return []; } }
        };
        require('vm').createContext(ctx2);
        require('vm').runInContext(src, ctx2);
        return ctx2.SettingsProbe.testSource('movie', 'https://example.com/404', 'generic');
    }).then(function (res) {
        check(res.ok === false, 'testSource must reject a non-OK HTTP response');

        // NetEase mode must validate the configured API response and must not
        // append Apple CMS pagination parameters to the probe URL.
        const neteaseUrls = [];
        const ctxNetease = {
            fetch: function (u) {
                neteaseUrls.push(u);
                return Promise.resolve({
                    ok: true,
                    text: function () {
                        return Promise.resolve('{"code":200,"result":{"songs":[]}}');
                    }
                });
            },
            AbortController: function () { this.signal = {}; this.abort = function () {}; },
            setTimeout: setTimeout, clearTimeout: clearTimeout, Date: Date, Promise: Promise,
            ProxyConfig: { getProxies: function () { return []; } }
        };
        require('vm').createContext(ctxNetease);
        require('vm').runInContext(src, ctxNetease);
        return ctxNetease.SettingsProbe.testSource(
            'music', 'https://ne.example/search?keywords=test&limit=1', 'netease'
        ).then(function (neRes) {
            check(neRes.ok === true, 'testSource(netease) must accept a NetEase JSON payload');
            check(neteaseUrls.length === 1 && neteaseUrls[0].indexOf('ac=videolist') === -1,
                'testSource(netease) must probe the exact API URL');
        });
    });
})().then(function () {
    console.log('settings probe check: ' + (ok ? 'ALL OK' : 'FAIL'));
    process.exit(ok ? 0 : 1);
}).catch(function (e) {
    console.log('FAIL: probe runtime check threw: ' + e.message);
    process.exit(1);
});
