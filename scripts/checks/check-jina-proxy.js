// Jina Reader HTML-mode integration check (run with node).
// Ensures the shared proxy helper asks Jina for the original HTML - CSS
// selectors cannot be generated from its default markdown summary - and that
// the header is never sent to other proxies or used to drop rule headers.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
let ok = true;
function check(cond, msg) {
    if (!cond) { console.log('FAIL: ' + msg); ok = false; }
}

let pool = ['https://r.jina.ai/'];
const calls = [];
const sandbox = {
    console: console,
    Promise: Promise,
    Object: Object,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    AbortController: AbortController,
    fetch: function(url, opts) {
        calls.push({ url: url, opts: opts || {} });
        return Promise.resolve({
            ok: true,
            status: 200,
            text: function() { return Promise.resolve('<html class="post"></html>'); }
        });
    },
    ProxyConfig: { getProxies: function() { return pool.slice(); } }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'apiproxy.js'), 'utf8'),
    sandbox, { filename: 'apiproxy.js' });

async function run() {
    calls.length = 0;
    const text = await sandbox.fetchWithProxy('https://books.toscrape.com/');
    check(text === '<html class="post"></html>', 'fetchWithProxy must resolve the fetched text');
    check(calls.length === 1, 'one attempt expected with a single-proxy pool');
    check(calls[0].url === 'https://r.jina.ai/https%3A%2F%2Fbooks.toscrape.com%2F',
        'the Jina prefix must be followed by the encoded target URL');
    check(calls[0].opts.headers && calls[0].opts.headers['x-respond-with'] === 'html',
        'Jina requests must ask for the original HTML');

    calls.length = 0;
    pool = ['https://ordinary.example/?url='];
    await sandbox.fetchWithProxy('https://books.toscrape.com/');
    check(!calls[0].opts.headers || calls[0].opts.headers['x-respond-with'] === undefined,
        'the HTML-mode header must not leak to other proxies');

    calls.length = 0;
    pool = ['https://r.jina.ai/'];
    await sandbox.fetchWithProxy('https://books.toscrape.com/',
        { headers: { Referer: 'https://books.toscrape.com/' } });
    check(calls[0].opts.headers.Referer === 'https://books.toscrape.com/' &&
          calls[0].opts.headers['x-respond-with'] === 'html',
        'existing rule headers must survive the Jina header injection');

    calls.length = 0;
    const likeHeaders = { forEach: function(fn) {
        fn('https://books.toscrape.com/', 'Referer');
    } };
    await sandbox.fetchWithProxy('https://books.toscrape.com/', { headers: likeHeaders });
    check(calls[0].opts.headers.Referer === 'https://books.toscrape.com/' &&
          calls[0].opts.headers['x-respond-with'] === 'html',
        'Headers-like objects must be merged, not replaced');

    console.log('jina proxy check: ' + (ok ? 'ALL OK' : 'FAIL'));
    process.exit(ok ? 0 : 1);
}

run().catch(function(e) { console.log('FAIL: ' + e.message); process.exit(1); });
