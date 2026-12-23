// Easy Web TV Service Worker
// v8.6.0: cache hot-linked game card images across version bumps, but only
// after a CORS re-fetch confirms a real 2xx (an opaque no-cors 404 looks like
// status 0 and would suppress the card's Games-icon onerror fallback).
// Cache name is kept in sync with js/version.js by check-version.js.
const CACHE_NAME = 'easy-web-tv-v8.7.5';

// Cross-origin-isolated generic Web Game pages are served through this same-origin
// proxy so COEP require-corp does not block their documents. Both upstreams opt
// in with Access-Control-Allow-Origin; no code or game data is bundled here.
const WEBGAME_PROXY_UPSTREAMS = {
  th08web: 'https://th08-web.pages.dev/',
  eawbrowser: 'https://playeaw.com/'
};

// GitHub Pages serves this app from /Easy-Web-TV-M3u8/ while local dev
// serves it from /. Derive the app root from the SW scope so precache
// URLs and the isolated-route checks work in both layouts.
const APP_BASE = new URL(self.registration.scope).pathname.replace(/\/$/, '');

// Assets to cache on install - only local assets that exist
// v8.5.0: slimmed down to the index shell only; route pages, engines and
// platform assets are cached at runtime by the fetch handler on first visit.
// v8.5.4: browser-local media library (novel/manga/music/video) with 8-language
// panel i18n, single-scan folder resolution and throttled progress writes.
// v8.5.5: local manga PDF support (vendored pdf.js), storage/resolution/decoding
// hardening, and unified route headers.
// v8.5.6: curated YouTube embeds (7 Blender open movies, official iframe only,
// 8-language source picker), Mist Gate hot-linked game, and Theatre card layout fix.
// v8.5.7: refreshed Theatre/Adult sources, full-screen two-column Settings panel,
// Porn-category and badge sync with Sensitive Content, source-tab i18n fallback,
// and a hardened global keydown handler.
// v8.5.8: unified CORS proxy pool with a persistent health cache (a proxy that
// just failed is demoted for 1-30min and every fetch path re-reads the pool per
// request, so demotions and Settings changes apply without a reload), per-attempt
// timeouts on every failover loop, and the UI translated into 96 languages.
// v8.5.9: redesigned Source Control (built-in rows + custom sources for Movie/Adult),
// unified module/player headers, grid card-height fix, 96-language inline texts,
// a language-switch fix that preserves saved source selections, the Legend of
// Sword and Fairy (DOS) player with per-page isolation, and online game card art.
// v8.6.4: consolidated all main-module, playback-shell and home Adult card copy into
// the shared 96-locale dictionary, refreshed late-injected player text, consumed ?lang
// once so in-page switches stick, cache-busted precache installs on version bumps, and
// corrected the catalogue counters above to the 34 files actually shipped in data/roms/
// (the cache name follows js/version.js automatically).
// v8.6.3: rebuilt Games catalogue cards (wrapper div + inner link, favourites and
// card actions menu, IME-safe search, sort/URL state, d-pad ring) and added the
// standalone catalogues/gameplay.html shell for the four local web games.
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/favicon.ico',
  '/css/style.css',
  '/css/main.css',
  '/css/player-toolbar.css',
  '/css/module-header.css',

  '/js/index.js',
  '/js/background-manager.js',
  '/js/version.js',
  '/js/matrix-rain.js',
  '/js/proxy-config.js',
  '/js/ai-config.js',
  '/js/ai-rule-generator.js',
  '/js/apiproxy.js',
  '/js/source-config.js',
  '/js/source-config.js?tv-fix=2',
  '/js/youtube-rss.js',
  '/js/game-download-progress.js',
  '/js/source-importer.js',
  '/js/tv.js',
  '/js/tv.js?tv-fix=2',
  '/js/tvplay.js',
  '/js/tvplay.js?tv-fix=2',
  '/js/tv-multiview.js?tv-fix=1',
  '/js/tv-playlist.js',
  '/js/tv-playlist.js?tv-fix=2',
  '/js/rule-sources.js',
  '/js/rule-sources.js?rule-fix=3',
  '/js/rule-sources.js?v=20261220c',
  '/js/rule-engine.js',
  '/js/rule-engine.js?rule-fix=3',
  '/js/rule-engine.js?v=20261220c',
  '/js/comprehensive.js?v=20261220c',
  '/js/tocomprehensive.js?v=20261220c',
  '/js/rule-settings-ui.js',
  '/js/return-nav.js',
  '/js/settings-probe.js',
  '/js/local-media-core.js',
  '/js/media-history.js',
  '/js/media-history-ui.js',
  '/js/translator.js',
  '/js/player-i18n.js',
  '/css/player-immersive.css',
  '/js/player-immersive.js',
  // Only the translation core (infrastructure + the `en` baseline) is
  // precached. The 95 other languages live in /js/locales/<code>.js and the
  // game detail extension in /js/game-locales/<code>.js; both are fetched on
  // demand and cached on first use by the network-first handler below. Listing
  // all of them here would move ~530KB of gzip back into the install step,
  // which is exactly what the split removed from the first visit.
  '/js/translations.js',
  '/js/game-translations.js',
  '/js/game-i18n.js',
  '/js/dom.js',
  '/js/changelog.js',
  '/images/logo.png',
  '/images/logo-192.png',
  '/images/logo-512.png',
  '/images/bg.jpg',
  '/images/menuicon.png',
  '/images/tv.svg',
  '/images/comprehensive.svg',
  '/images/radio.svg',
  '/images/reading.svg',
  '/images/manga.svg',
  '/images/music.svg',
  '/images/game.svg',
  '/images/category.svg',
  '/images/language.svg',
  '/images/earth.svg',
  '/manifest.json'
];

// External domains to skip caching (CDN, cross-origin resources)
const SKIP_CACHE_DOMAINS = [
  'vjs.zencdn.net',
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'iptv-org.github.io',
  'api.',
  'ipdata.co',
  'locationiq.com'
];

// Game card images are hot-linked from public hosts (v8.6.0). Cache them on
// first load so a flaky upstream or going offline does not blank the cards;
// the cards still fall back to the local Games icon via their onerror handler.
const GAME_IMAGE_CACHE = 'ewtv-game-images-v1';
const GAME_IMAGE_HOSTS = ['raw.githubusercontent.com', 'cdn.simpleicons.org'];

// Install event - cache core assets
self.addEventListener('install', (event) => {
  console.log('[ServiceWorker] Install');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[ServiceWorker] Pre-caching assets');
        // A version bump changes same-origin files under unchanged URLs. Use a
        // cache-busting request here too, otherwise install can precache the
        // previous release straight from the browser HTTP cache.
        return cache.addAll(PRECACHE_ASSETS.map(
            (url) => new Request(APP_BASE + url, { cache: 'reload' })
        ));
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[ServiceWorker] Activate');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          // Keep the game-image cache across version bumps - it is content
          // addressed by URL and only ever holds successful responses.
          if (cacheName !== CACHE_NAME && cacheName !== GAME_IMAGE_CACHE) {
            console.log('[ServiceWorker] Removing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - network-first for same-origin, fallback to cache when offline
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // Skip non-http(s) requests (chrome-extension, etc.)
  if (!event.request.url.startsWith('http://') && !event.request.url.startsWith('https://')) {
    return;
  }

  const requestUrl = new URL(event.request.url);
  // Cross-origin document navigations (hot-linked emulator iframes) must
  // bypass the Service Worker entirely. Calling event.respondWith(fetch(...))
  // on a cross-origin navigation strips upstream COOP/COEP headers, so the
  // iframe is not cross-origin isolated and loses SharedArrayBuffer even
  // though the upstream sends them; the emulator then hangs on loading.
  if (event.request.mode === 'navigate' && requestUrl.origin !== self.location.origin) {
    return;
  }

  // Same-origin documents/scripts/stylesheets keep their filenames across
  // releases, so bypass the browser HTTP cache for them before the early
  // proxy/isolation branches. Images, media and Range requests keep the normal
  // cache path; a full revalidation of a video byte range is wasteful.
  const bypassDestinations = ['', 'document', 'script', 'style', 'worker', 'manifest'];
  const networkRequest = (function () {
    if (requestUrl.origin !== self.location.origin ||
        event.request.headers.get('range') !== null ||
        bypassDestinations.indexOf(event.request.destination) === -1) {
      return event.request;
    }
    try {
      return new Request(event.request, { cache: 'reload' });
    } catch (e) {
      // Older engines can refuse to copy a navigation Request. Keep serving
      // the original request instead of failing the whole fetch handler.
      return event.request;
    }
  })();

  const proxyUrl = requestUrl;
  // Same-origin proxy for the two threaded Web Game demos. COEP require-corp
  // on the parent page would otherwise block their cross-origin documents;
  // serving them from this origin keeps the iframe isolated and playable.
  const webgameProxyPrefix = APP_BASE + '/webgame-proxy/';
  if (proxyUrl.origin === self.location.origin && proxyUrl.pathname.startsWith(webgameProxyPrefix)) {
    const rest = proxyUrl.pathname.slice(webgameProxyPrefix.length);
    const slash = rest.indexOf('/');
    const key = slash === -1 ? rest : rest.slice(0, slash);
    const tail = slash === -1 ? '' : rest.slice(slash + 1);
    const upstreamBase = WEBGAME_PROXY_UPSTREAMS[key];
    if (!upstreamBase) {
      event.respondWith(new Response('Unknown web game proxy', { status: 404 }));
      return;
    }
    const upstreamUrl = upstreamBase + tail + proxyUrl.search;
    event.respondWith(
      fetch(upstreamUrl, { mode: 'cors', credentials: 'omit' }).then((response) => {
        const headers = new Headers(response.headers);
        // Fetch has already decoded the body; stale encoding/length headers
        // would make the browser try to decode it a second time.
        headers.delete('content-encoding');
        headers.delete('content-length');
        headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
        headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
        headers.set('Cache-Control', 'no-store');
        const responseOptions = {
          status: response.status,
          statusText: response.statusText,
          headers: headers
        };
        // playeaw.com registers its own /sw.js, which a nested service-worker
        // script fetch cannot reach through this proxy. Neutralise only that
        // nonessential registration; the game itself is unaffected.
        if (key === 'eawbrowser' && (headers.get('content-type') || '').indexOf('text/html') !== -1) {
          return response.text().then((html) => new Response(
            html.replace(/<head>/i, '<head><script>if (navigator.serviceWorker) { Object.defineProperty(navigator.serviceWorker, "register", { value: function () { return Promise.resolve(null); }, configurable: true }); }</script>'),
            responseOptions
          ));
        }
        return new Response(response.body, responseOptions);
      }).catch(() => new Response('Upstream unavailable', { status: 502 }))
    );
    return;
  }

  // Hot-linked proxy for Legend of Sword and Fairy (DOS): serve the upstream
  // GitHub Pages files under this origin so the iframe inherits COOP/COEP and
  // can use SharedArrayBuffer. No game files are bundled in this repository.
  if (proxyUrl.origin === self.location.origin && proxyUrl.pathname.startsWith(APP_BASE + '/xianjian/')) {
    const upstreamPath = proxyUrl.pathname.slice((APP_BASE + '/xianjian/').length) + proxyUrl.search;
    const upstreamUrl = 'https://madeye.github.io/Legend-of-Sword-and-Fairy/' + upstreamPath;
    event.respondWith(
      fetch(upstreamUrl, { mode: 'cors', credentials: 'omit' }).then((response) => {
        const headers = new Headers(response.headers);
        headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
        headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
        headers.set('Cache-Control', 'no-store');
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: headers
        });
      }).catch(() => new Response('Upstream unavailable', { status: 502 }))
    );
    return;
  }

  // Cross-origin isolation for the PS Vita / PS2 / Classic Mac / rustpal /
  // GameCube pages and the two threaded Web Game keys only. Injecting COOP/COEP
  // on these top-level navigations lets their credentialless / proxied frames
  // use SharedArrayBuffer - without touching any other page's hot-linked frames.
  const isoUrl = requestUrl;
  const ISO_PATHS = ['/routes/vita.html', '/routes/ps2.html', '/routes/mac.html', '/routes/n64recomp.html', '/routes/rustpal.html', '/routes/gamecube.html'];
  const ISO_WEBGAME_KEYS = ['th08web', 'eawbrowser'];
  const needsIso = ISO_PATHS.some((path) => isoUrl.pathname === APP_BASE + path) ||
    (isoUrl.pathname === APP_BASE + '/routes/webgame.html' &&
      ISO_WEBGAME_KEYS.indexOf(isoUrl.searchParams.get('game')) !== -1);
  if (event.request.mode === 'navigate' && isoUrl.origin === self.location.origin && needsIso) {
    event.respondWith(
      fetch(networkRequest)
        .then((response) => {
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          if (response.ok && response.status === 200) {
            // cache the ORIGINAL response (headers don't matter offline)
            const cacheClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheClone));
          }
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: headers
          });
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          return new Response('', { status: 504, statusText: 'Offline' });
        })
    );
    return;
  }

  // Cache game card images separately so an upstream hiccup or going offline
  // does not leave blank cards (the DOM onerror still shows the Games icon).
  // Both hosts send CORS headers, so re-fetch in cors mode to see the real
  // status: an opaque no-cors response masks a 404 as status 0, which would
  // get cached and permanently suppress the card's onerror fallback.
  const imageUrl = requestUrl;
  if (event.request.destination === 'image' && GAME_IMAGE_HOSTS.includes(imageUrl.hostname)) {
    event.respondWith(
      caches.open(GAME_IMAGE_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const response = await fetch(new Request(event.request.url, { mode: 'cors', credentials: 'omit' }));
          if (response.ok) {
            cache.put(event.request, response.clone());
            return response;
          }
          // Upstream returned 404/5xx: do NOT cache it, and return a real
          // error so the <img> onerror handler swaps in the Games icon.
          return new Response('', { status: response.status, statusText: 'Image unavailable' });
        } catch (e) {
          return new Response('', { status: 504, statusText: 'Image unavailable' });
        }
      })
    );
    return;
  }

  // Skip external domains (CDN, cross-origin) - they should not be cached
  for (const domain of SKIP_CACHE_DOMAINS) {
    if (requestUrl.hostname.includes(domain) || event.request.url.includes(domain)) {
      // Just fetch from network, don't cache
      event.respondWith(fetch(event.request).catch(() => console.log('[ServiceWorker] External fetch failed, but that is expected for:', event.request.url)));
      return;
    }
  }

  // Network-first: always fetch fresh HTML/JS/CSS online so they stay in sync;
  // fall back to the cached copy only when the network is unavailable (offline).
  // The cache-busting networkRequest was built above and is shared by the
  // isolated-route branch.
  event.respondWith(
    fetch(networkRequest)
      .then((response) => {
        const isSameOrigin = requestUrl.origin === self.location.origin;
        if (response && response.ok && response.status === 200 && isSameOrigin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') return caches.match(APP_BASE + '/index.html');
        return new Response('', { status: 504, statusText: 'Offline' });
      })
  );
});

// Handle push notifications (for future use)
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body || 'New content available!',
      icon: APP_BASE + '/images/logo.png',
      badge: APP_BASE + '/images/logo.png',
      vibrate: [100, 50, 100],
      data: {
        url: data.url || APP_BASE + '/'
      }
    };

    event.waitUntil(
      self.registration.showNotification(data.title || 'Easy Web TV', options)
    );
  }
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      const url = event.notification.data.url;
      
      // Check if a window is already open
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) {
          return client.focus();
        }
      }
      
      // Open new window
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});
