// Proxy configuration integrity check (run with node).
// Ensures every proxy consumer sources its pool from ProxyConfig.getProxies()
// rather than maintaining its own hard-coded list.
const fs = require('fs');

let ok = true;
function check(cond, msg) {
  if (!cond) { console.log('FAIL: ' + msg); ok = false; }
}
function read(rel) { return fs.readFileSync(rel, 'utf8'); }

const config = read('js/proxy-config.js');
check(/const BUILTIN_PROXIES\s*=\s*\[/.test(config), 'proxy-config.js must define BUILTIN_PROXIES');
check(/getProxies:\s*function\(options\)/.test(config), 'ProxyConfig.getProxies() must accept capability options');
check(/getBuiltins:\s*function/.test(config), 'ProxyConfig must expose getBuiltins()');
check(/ProxyConfig\s*=\s*\{/.test(config) && /module\.exports/.test(config), 'ProxyConfig global/export missing');
// De-duplicated built-ins: one generic/binary/POST proxy plus one text-only
// reader. Dead public endpoints were removed after the 2026-12-14 audit.
const builtinBlock = config.split('const BUILTIN_PROXIES')[1].split('];')[0];
const urls = builtinBlock.match(/https:\/\/[^']+/g) || [];
check(urls.length === 2, 'built-in pool should contain 2 proxies, found ' + urls.length);
check(new Set(urls).size === urls.length, 'built-in pool must be de-duplicated');
check(urls[0].indexOf('luckydesigner') !== -1, 'first built-in must be the generic proxy, found ' + urls[0]);
check(urls[1] === 'https://r.jina.ai/', 'second built-in must be Jina Reader, found ' + urls[1]);
check(!/https:\/\/[^'\"]*(cors\.lol|corsfix|corsmirror|codetabs)/.test(builtinBlock),
      'built-in pool must not contain retired proxy URLs');
// Capability tags must keep Jina out of JSON, binary and POST paths.
const capsBlock = config.split('const PROXY_CAPABILITIES')[1].split('};')[0];
check(/'binary'/.test(capsBlock) && /'post'/.test(capsBlock),
      'capability map must tag generic and POST/binary support');
check(/'https:\/\/r\.jina\.ai\/'\s*:\s*\[\s*'text'\s*\]/.test(capsBlock),
      'Jina must be tagged as text-only');

check(/kind:\s*'json'/.test(read('js/apiproxy.js')),
      'JSON fetches must request the json-capable proxy pool');
check(/options\.kind\s*=\s*'post'/.test(read('js/rule-engine.js')),
      'POST rule pages must request the post-capable proxy pool');
check(/decode === 'json'[\s\S]{0,180}options\.kind\s*=\s*'json'/.test(read('js/rule-engine.js')),
      'GET JSON rule pages must request the json-capable proxy pool');

check(/getProxies\(\{\s*kind:\s*'binary'\s*\}\)/.test(read('js/music-providers.js')),
      'HTTPS rule audio must request the binary-capable proxy pool');
check(/function\s+getProxyPool\s*\(\s*kind\s*\)/.test(read('js/apiproxy.js')),
      'apiproxy must pass the capability kind into ProxyConfig');

// Health cache: failures are remembered locally and demoted for a cooldown.
check(/reportFailure:\s*function/.test(config), 'ProxyConfig must expose reportFailure()');
check(/reportSuccess:\s*function/.test(config), 'ProxyConfig must expose reportSuccess()');
check(/isCoolingDown:\s*function/.test(config), 'ProxyConfig must expose isCoolingDown()');
check(/installFetchObserver:\s*function/.test(config), 'ProxyConfig must expose installFetchObserver()');
check(/reportCorruption:\s*function/.test(config), 'ProxyConfig must expose reportCorruption()');
check(/reportCorruptionFor:\s*function/.test(config), 'ProxyConfig must expose reportCorruptionFor()');
check(/HEALTH_KEY/.test(config), 'proxy-config.js must define a health cache key');
check(/installFetchObserver\(\)/.test(config), 'the fetch observer must be installed on load');

const consumers = [
  'js/apiproxy.js', 'js/emulatorjs.js', 'js/todos.js',
  'js/toflash.js', 'js/tov86.js', 'js/towasm4.js', 'js/podcast.js'
];
consumers.forEach(function(rel) {
  const src = read(rel);
  check(/ProxyConfig\.getProxies\(/.test(src), rel + ' must use ProxyConfig.getProxies()');
  // No hard-coded proxy endpoints may remain in consumer code.
  check(!/https:\/\/[^'\"]*(cors\.lol|luckydesigner|codetabs|corsmirror|corsfix|allorigins|corsproxy\.io)/.test(src),
        rel + ' still hard-codes a proxy URL');
});

// Binary-corruption detectors must feed the health cache, otherwise a proxy
// that mangles downloads keeps being retried. Every consumer that downloads
// binary payloads needs one, because a custom proxy can still transcode bodies.
// They must report the URL they fetched (not a shared "last proxy" slot) so
// concurrent downloads stay attributable.
['js/emulatorjs.js', 'js/todos.js', 'js/toflash.js', 'js/tov86.js', 'js/towasm4.js'].forEach(function(rel) {
  const src = read(rel);
  check(/function hasBinaryCorruption\(blob, target\)/.test(src),
        rel + ' must detect binary corruption and accept the fetched URL');
  check(/reportCorruptionFor\(target\)/.test(src),
        rel + ' must report corruption for the URL it fetched');
});

// Every consumer page must load proxy-config.js BEFORE its business script.
['index.html', 'routes/emulatorjs.html', 'routes/dos.html', 'routes/flash.html',
 'routes/v86.html', 'routes/wasm4.html', 'catalogues/podcastplay.html'].forEach(function(rel) {
  const html = read(rel);
  check(/proxy-config\.js/.test(html), rel + ' must load proxy-config.js');
});

// Service worker must precache the shared config for offline use.
check(/'\/js\/proxy-config\.js'/.test(read('sw.js')), 'sw.js must precache proxy-config.js');

// --- 17. custom entries can be reordered persistently --------------------
// Load the real module with a minimal localStorage shim (same as check-proxy-health).
const path17 = require('path');
const root17 = path17.resolve(__dirname, '..', '..');
const store17 = {};
global.window = global.window || { localStorage: {
    getItem: function (k) { return store17[k] === undefined ? null : store17[k]; },
    setItem: function (k, v) { store17[k] = String(v); },
    removeItem: function (k) { delete store17[k]; }
} };
const PC17 = require(path17.join(root17, 'js', 'proxy-config.js')).ProxyConfig;
PC17.saveCustom([
  { id: 'a', name: 'A', url: 'https://a/', enabled: true },
  { id: 'b', name: 'B', url: 'https://b/', enabled: true },
  { id: 'c', name: 'C', url: 'https://c/', enabled: true }
]);
PC17.reorder(['c', 'a', 'b']);
check(PC17.getCustom().map(function (x) { return x.id; }).join(',') === 'c,a,b',
      'ProxyConfig.reorder() must persist the given id order');
PC17.reorder(['b']); // incomplete ids must not drop entries
check(PC17.getCustom().length === 3,
      'ProxyConfig.reorder() must not drop entries when ids are incomplete');
PC17.saveCustom([]);
check(/reorder:\s*function\(ids\)/.test(config), 'ProxyConfig must expose reorder()');

// --- 18. built-in proxies can be reordered and feed the live pool ----------
PC17.reorderBuiltins(['builtin-1', 'builtin-0']);
check(PC17.getBuiltins().map(function (x) { return x.id; }).join(',') === 'builtin-1,builtin-0',
      'ProxyConfig.reorderBuiltins() must persist built-in order, omitted ones appended');
check(PC17.getProxies().slice(0, 2).join(',') === [urls[1], urls[0]].join(','),
      'getProxies() must follow the reordered built-in order');
PC17.reorderBuiltins([]); // reset to default

// Capability filtering: Jina must not be offered to JSON / binary / POST paths.
check(PC17.getProxies({ kind: 'json' }).join(',') !== PC17.getProxies().join(','),
      'getProxies({kind:json}) must filter out text-only built-ins');
check(PC17.getProxies({ kind: 'binary' }).indexOf('https://r.jina.ai/') === -1,
      'getProxies({kind:binary}) must exclude Jina');
check(PC17.getProxies({ kind: 'post' }).indexOf('https://r.jina.ai/') === -1,
      'getProxies({kind:post}) must exclude Jina');
check(PC17.getProxies({ kind: 'text' }).indexOf('https://r.jina.ai/') !== -1,
      'getProxies({kind:text}) must keep Jina for HTML rule pages');
// The same tags apply if a user re-adds a known built-in as a custom entry.
PC17.saveCustom([{ id: 'jina-copy', name: 'Jina', url: 'https://r.jina.ai/', enabled: true }]);
check(PC17.getProxies({ kind: 'binary' }).indexOf('https://r.jina.ai/') === -1,
      'a user-added Jina entry must still be excluded from binary downloads');
PC17.saveCustom([]);

console.log('proxy config check: ' + (ok ? 'ALL OK' : 'FAIL'));
process.exit(ok ? 0 : 1);
