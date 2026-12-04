// Route/player page i18n check.
// Usage: node scripts/checks/check-route-i18n.js
//
// The 96-locale module dictionary (js/translations.js + js/translator.js) is the
// only i18n source for the route pages that opt in, so two things can silently
// break the top bar: the page loads the dictionary but not the applier, or a
// data-i18n key that no dictionary defines (which renders the raw key).
//
// applyTranslation() writes textContent, so a key on an element that also holds
// an <i>/<img>/<svg> icon would delete the artwork - the text has to live in its
// own <span>. That is checked too, because it is invisible in review.
//
// Finally: route modules must ALL be on the same 96-locale system. A page with
// its own 8-language table silently shows English at language 9, so the app
// "has 96 languages" only on some screens. The check walks every module page
// reachable from index.html and verifies it has one of the recognised engines.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

// Pages that must follow the module dictionary. Add a page here when it starts
// using data-i18n, so a future edit cannot drop the scripts or invent a key.
const PAGES = [
    'index.html',
    'routes/comprehensive.html', 'routes/novel.html', 'routes/manga.html',
    'routes/music.html', 'routes/game.html', 'routes/tv.html', 'routes/radio.html',
    'routes/adult.html'
];
const REQUIRED_KEYS = {
    'routes/tv.html': ['shortcuts_tv', 'tv_subtitle', 'filter_countries', 'filter_languages', 'filter_category', 'tv_search_placeholder'],
    'routes/radio.html': ['shortcuts_radio', 'radio_subtitle', 'filter_countries', 'filter_languages', 'filter_category', 'radio_search_placeholder'],
    'routes/comprehensive.html': ['tabOnline', 'dlgTitle'],
    'routes/novel.html': ['tabOnline', 'localTitle'],
    'routes/manga.html': ['tabOnline', 'localTitle'],
    'routes/music.html': ['tabPodcast', 'localTitle'],
    'routes/game.html': ['pageTitle', 'catAll', 'searchPlaceholder'],
    'routes/adult.html': ['adult_page_title', 'tc_search_placeholder', 'tc_loading_categories', 'adult_loading_more']
};

const sandbox = {
    window: {},
    document: { addEventListener() {}, createElement: () => ({}), head: { appendChild() {} } },
    console
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(read('js/translations.js')
    + ';globalThis.__t = translations; globalThis.__dir = getTextDirection;'
    + '; globalThis.__aliases = LEGACY_I18N_KEYS;', sandbox);
const en = sandbox.__t.en;
// Legacy page keys are valid names resolved through the alias table; their
// values still live only under canonical keys in translations.js/locales.
const enKeys = new Set([...Object.keys(en), ...Object.keys(sandbox.__aliases), 'localTitle', 'localDesc']);
// Game detail pages use the canonical keys from the game extension.
const gameManifest = JSON.parse(read('scripts/checks/game-i18n-manifest.json'));
const gameSandbox = {
    window: {}, console, navigator: { language: 'en' },
    document: {
        documentElement: { setAttribute() {} }, querySelectorAll: () => [],
        querySelector: () => null, getElementById: () => null,
        createElement: () => ({}), addEventListener() {}, head: { appendChild() {} }
    }
};
gameSandbox.globalThis = gameSandbox;
vm.createContext(gameSandbox);
vm.runInContext(read('js/translations.js') + '\n' + read('js/game-translations.js') +
    '\n;globalThis.__gameEn = gameTranslations.en;', gameSandbox);
Object.keys(gameSandbox.__gameEn || {}).forEach((key) => enKeys.add(key));
const DETAIL_MODULE_SCRIPT = {};
gameManifest.pages.forEach((page) => {
    PAGES.push(page.html);
    if (page.keys && page.keys.pageTitle) REQUIRED_KEYS[page.html] = [page.keys.pageTitle];
    DETAIL_MODULE_SCRIPT[page.html] = page.js;
});
const directionOf = sandbox.__dir;

const KEY_RE = /data-i18n(?:-[a-z-]+)?="([^"]+)"|data-tc="([^"]+)"/g;

PAGES.forEach((page) => {
    if (!fs.existsSync(path.join(root, page))) {
        check(false, page + ' does not exist');
        return;
    }
    const html = read(page);
    // 1) dictionary + applier, in this order (translator.js reads translations.js
    //    and ensureLocale()) and before any page script that renders the header.
    const hasDict = /src="(?:\.\.\/)?js\/translations\.js"/.test(html);
    const hasApplier = /src="(?:\.\.\/)?js\/translator\.js"/.test(html);
    check(hasDict, page + ' must load js/translations.js to translate its chrome');
    check(hasApplier, page + ' must load js/translator.js, otherwise nothing applies the dictionary');
    if (hasDict && hasApplier) {
        check(html.indexOf('js/translations.js') < html.indexOf('js/translator.js'),
            page + ' loads translator.js before translations.js');
    }

    // 2) every key the markup asks for exists in the en baseline.
    const used = new Set();
    let m;
    while ((m = KEY_RE.exec(html)) !== null) used.add(m[1] || m[2]);
    used.forEach((key) => {
        check(enKeys.has(key), page + ' uses data-i18n key "' + key + '" that js/translations.js does not define');
    });

    // 3) the page declares the header keys it is responsible for.
    (REQUIRED_KEYS[page] || []).forEach((key) => {
        check(used.has(key), page + ' no longer translates its header: missing data-i18n="' + key + '"');
    });

    // 4) module scripts must read from the shared dictionary, not a private
    //    8-language table (that silently shows English for language 9+).
    if (page.startsWith('routes/')) {
        const moduleScript = Object.assign({
            'routes/comprehensive.html': 'js/tocomprehensive.js',
            'routes/novel.html': 'js/tonovel.js',
            'routes/manga.html': 'js/tomanga.js',
            'routes/music.html': 'js/tomusic.js',
            'routes/game.html': 'js/togame.js',
            'routes/tv.html': 'js/totv.js',
            'routes/radio.html': 'js/toradio.js',
            'routes/adult.html': 'js/toadult.js'
        }, DETAIL_MODULE_SCRIPT)[page];
        if (fs.existsSync(path.join(root, moduleScript))) {
            const js = read(moduleScript);
            check(!/TC_I18N|LOCAL_I18N|var i18n\s*=\s*\{/.test(js),
                moduleScript + ' still carries a private i18n dictionary');
            check(/ewtvT|applyTranslation/.test(js) || /data-i18n/.test(html),
                moduleScript + ' is not wired to the shared 96-locale engine');
        }
    }

    // 5) a key on a container with an icon inside would wipe that icon.
    const tagRe = /<([a-zA-Z][\w-]*)([^>]*\sdata-i18n="[^"]*"[^>]*)>([\s\S]*?)<\/\1>/g;
    while ((m = tagRe.exec(html)) !== null) {
        const inner = m[3];
        check(!/<\s*(i|img|svg|picture|video|canvas)\b/i.test(inner),
            page + ' puts data-i18n on a <' + m[1] + '> that contains an icon/element: applyTranslation() '
            + 'rewrites textContent and would delete it (wrap the text in a <span>)');
    }
});

// The music page used to translate only its tab labels; the podcast manager
// stayed in hardcoded English. Static copy must carry data-i18n keys and the
// dynamic copy must be rebuilt on a UI language change.
const musicHtml = read('routes/music.html');
const musicJs = read('js/tomusic.js');
check(/data-i18n(?:-text|-placeholder)?="music_search_podcasts"/.test(musicHtml),
    'routes/music.html podcast search must use the shared dictionary');
check(/ewtv-languagechange/.test(musicJs),
    'js/tomusic.js must refresh dynamic podcast copy on ewtv-languagechange');
check(!musicHtml.includes('<h3>No Podcasts Yet</h3>') && !(musicHtml.includes('placeholder="Search podcasts..."') && !musicHtml.includes('data-i18n-placeholder="music_search_podcasts"')) && !musicJs.includes("showConfirm('Are you sure you want to remove all podcast"),
    'music/podcast UI must not keep hardcoded English copy');

// Podcast discovery: users must be able to search the Apple/iTunes catalogue
// and add a result as a subscription, not only paste RSS/OPML manually.
const discoveryPath = path.join(root, 'js/podcast-discovery.js');
const discoveryJs = fs.existsSync(discoveryPath) ? read('js/podcast-discovery.js') : '';
check(musicHtml.includes('id="podcastSearchInput"') && musicHtml.includes('id="podcastDiscoveryResults"') &&
    musicHtml.includes('data-podcast-scope="online"') && !musicHtml.includes('id="podcastDiscoverInput"'),
    'routes/music.html must use one header search box with a local/online scope switch for discovery');
check(musicHtml.includes('js/podcast-discovery.js') && musicHtml.indexOf('js/podcast-discovery.js') < musicHtml.indexOf('js/tomusic.js'),
    'routes/music.html must load podcast-discovery.js before tomusic.js');
check(musicJs.includes('PodcastDiscovery.search(') && musicJs.includes('addDiscoveredPodcast('),
    'js/tomusic.js must wire podcast search results into subscriptions');
check(musicJs.includes('setPodcastSearchScope(') && musicJs.includes("data-podcast-scope") &&
    !musicJs.includes('podcastDiscoverInput'),
    'js/tomusic.js must drive discovery from the header search box scope switch');
check(discoveryJs.includes('itunes.apple.com/search') && discoveryJs.includes('feedUrl'),
    'js/podcast-discovery.js must query iTunes and expose feedUrl');
check(read('js/apiproxy.js').includes("'itunes.apple.com'"),
    'js/apiproxy.js must allow direct CORS fetch for itunes.apple.com');

// Podcast import panel: a translated toolbar toggle reveals/collapses the
// inline panel, and the mobile breakpoint must remove the desktop min-width
// that previously pushed the header past the right edge on 320px screens.
check(musicHtml.includes('id="podcastImportToggle"') &&
    musicHtml.includes('data-i18n-title="music_import_toggle"') &&
    musicHtml.includes('aria-controls="podcastImportArea"') &&
    musicHtml.includes('id="podcastImportArea"') &&
    musicHtml.indexOf('id="podcastImportToggle"') > musicHtml.indexOf('id="podcastSearchBox"') &&
    musicHtml.indexOf('id="podcastImportToggle"') < musicHtml.indexOf('id="musicSearchBox"') &&
    musicJs.includes('setPodcastImportOpen('),
    'music/podcast UI must expose a translated toolbar toggle for the import area');
check(/\.podcast-import-area\.is-collapsed\s*\{\s*display:\s*none;\s*\}/.test(musicHtml) &&
    /@media screen and \(max-width:\s*768px\)[\s\S]*?\.header-right\s*\{[^}]*min-width:\s*0/.test(musicHtml),
    'music/podcast UI must collapse the import area and reset header-right min-width on mobile');

// Catalogue playback shells must use the same shared dictionary. Check each
// page loads translations.js -> translator.js -> player-i18n.js and that every
// data-i18n key it uses exists in the shared dictionary/alias table.
const PLAY_PAGES = fs.readdirSync(path.join(root, 'catalogues'))
    .filter((f) => f.endsWith('play.html')).sort();
PLAY_PAGES.forEach((name) => {
    const rel = 'catalogues/' + name;
    const html = read(rel);
    const order = ['translations.js', 'translator.js', 'player-i18n.js']
        .map((jsFile) => html.indexOf('js/' + jsFile));
    check(order.every((idx) => idx !== -1), rel + ' does not load the shared player i18n stack');
    check(order[0] < order[1] && order[1] < order[2], rel + ' loads the shared i18n scripts out of order');
    const usedKeys = [...new Set([...html.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)].map((m) => m[1]))];
    usedKeys.forEach((key) => {
        check(enKeys.has(key), rel + ' uses data-i18n key "' + key + '" missing from the shared dictionary');
    });
});

// The locale can arrive (or a language can be switched) after player scripts
// have already injected error/empty states. The adapter must re-scan the DOM.
const playerAdapter = read('js/player-i18n.js');
check(/MutationObserver/.test(playerAdapter),
    'js/player-i18n.js must re-apply data-pt* to nodes injected after initial load');

// Dynamically injected player copy must be marked with data-pt* so it can be
// refreshed when the lazy locale arrives. A bare pt() baked into innerHTML
// before the locale loads stays English forever.
const PLAYER_SCRIPTS = [
    'js/tvplay.js', 'js/radio.js', 'js/music.js', 'js/podcast.js',
    'js/comprehensive.js', 'js/adult.js'
];
PLAYER_SCRIPTS.forEach((rel) => {
    if (!fs.existsSync(path.join(root, rel))) return;
    const js = read(rel);
    check(!/>\s*data-pt-title=/.test(js), rel + ' has malformed dynamic data-pt-title markup');
    const usedPt = [...new Set([...js.matchAll(/data-pt(?:-title|-placeholder)?="([^"]+)"/g)].map((m) => m[1]))];
    usedPt.forEach((key) => {
        check(enKeys.has(key), rel + ' uses dynamic data-pt key "' + key + '" missing from the shared dictionary');
    });
});

// The dictionary has to survive offline too: sw.js precaches the core and the
// applier, while the per-locale files are cached on first use.
const sw = read('sw.js');
check(/'\/(?:js\/)?translations\.js'/.test(sw), 'sw.js must precache js/translations.js');
check(/'\/(?:js\/)?translator\.js'/.test(sw), 'sw.js must precache js/translator.js');

// Direction: <html dir> is what makes Arabic/Hebrew/Persian/Urdu render as RTL
// and what triggers the [dir="rtl"] rules. A locale missing from RTL_LANGUAGES
// renders RTL text inside an LTR layout, which is invisible from the English UI.
const RTL_EXPECTED = ['ar', 'fa', 'he', 'ps', 'sd', 'ug', 'ur', 'yi'];
RTL_EXPECTED.forEach((code) => {
    if (!fs.existsSync(path.join(root, 'js/locales', code + '.js'))) return;
    check(directionOf(code) === 'rtl',
        'js/translations.js must list "' + code + '" in RTL_LANGUAGES (js/locales/' + code + '.js ships)');
});
['en', 'zh-CN', 'ja', 'de', 'fil'].forEach((code) => {
    check(directionOf(code) === 'ltr', 'js/translations.js marks "' + code + '" as RTL');
});
const styleCss = read('css/style.css');
check(/\[dir="rtl"\] #main/.test(styleCss),
    'css/style.css must mirror #main under [dir="rtl"] (the floating column is pinned right)');
check(/\[dir="rtl"\] \.guide-tooltip/.test(styleCss),
    'css/style.css must mirror .guide-tooltip under [dir="rtl"]');

if (failures.length) {
    console.log('route i18n check: ' + failures.length + ' problem(s)');
    failures.forEach((f) => console.log('  - ' + f));
    process.exit(1);
}
console.log('route i18n check: ' + PAGES.length + ' module pages + ' + PLAY_PAGES.length + ' play pages | ' + enKeys.size + ' en keys | ALL OK');
