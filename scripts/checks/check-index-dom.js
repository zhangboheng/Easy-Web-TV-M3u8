// Home page DOM guard (run with node)
// Usage: node check-index-dom.js [index.html] [js/index.js] [css/style.css]
//
// index.html is hand-maintained and has no build step, so structural mistakes
// survive forever: the category dialog and the source dialog both carried
// id="selectform" (duplicate id - getElementById only ever returns the first,
// and the category GO! button silently depended on document order), and the
// PWA prompt carried a .install-content wrapper with no CSS rule behind it.
// This check keeps those two fixed:
//   1) no duplicate id in index.html
//   2) no id="selectform" anywhere; the shared hook is class="selectform"
//   3) that class is styled, otherwise the dialogs lose their layout
//   4) every <label for="X"> in index.html points at an element that exists
//   5) no unstyled .install-content wrapper inside #install-prompt
//   6) no .stylebtn positional state machine and no links to the category pages
//      deleted in V8.2.1 (routes/countries.html, language.html, category.html):
//      that dead flow either did nothing or navigated to a 404.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const htmlPath = process.argv[2] || path.join(root, 'index.html');
const jsPath = process.argv[3] || path.join(root, 'js', 'index.js');
const cssPath = process.argv[4] || path.join(root, 'css', 'style.css');

let failed = 0;
function check(cond, msg) {
    if (!cond) { failed++; console.log('FAIL ' + msg); }
}

const html = fs.readFileSync(htmlPath, 'utf8');
const js = fs.existsSync(jsPath) ? fs.readFileSync(jsPath, 'utf8') : '';
const css = fs.readFileSync(cssPath, 'utf8');

// 1) Duplicate ids break getElementById and querySelector("#x") scoping.
const ids = [];
const idRe = /\sid="([^"]+)"/g;
let m;
while ((m = idRe.exec(html)) !== null) ids.push(m[1]);
const seen = {};
const duplicates = [];
ids.forEach((id) => {
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] === 2) duplicates.push(id);
});
check(duplicates.length === 0, 'index.html has duplicate id(s): ' + duplicates.join(', '));

// Shared history UI: the core must load before the UI module, and both scripts
// must exist because the modal is built outside js/index.js.
check(/<script src="js\/media-history\.js"><\/script>/.test(html),
    'index.html must load js/media-history.js');
check(/<script src="js\/media-history-ui\.js"><\/script>/.test(html),
    'index.html must load js/media-history-ui.js');
check(html.indexOf('js/media-history.js') < html.indexOf('js/media-history-ui.js'),
    'media-history core must load before its UI module');

// Rule sources: core/engine load before index.js; renderer loads after it.
check(/<script src="js\/rule-sources\.js(?:\?[^"]*)?"><\/script>/.test(html) &&
      /<script src="js\/rule-engine\.js(?:\?[^"]*)?"><\/script>/.test(html),
    'index.html must load the rule source core and engine');
check(/<script src="js\/rule-settings-ui\.js"><\/script>/.test(html),
    'index.html must load the rule source settings UI');
check(html.indexOf('js/rule-sources.js') < html.indexOf('js/index.js') &&
      html.indexOf('js/rule-engine.js') < html.indexOf('js/index.js'),
    'rule source core/engine must load before index.js');
check(/<script src="js\/apiproxy\.js"><\/script>/.test(html),
    'index.html must load js/apiproxy.js for rule-source test requests');
check(html.indexOf('js/apiproxy.js') < html.indexOf('js/rule-engine.js'),
    'apiproxy.js must load before rule-engine.js');
check(/data-target="rule"/.test(html) && /id="rule-sources-container"/.test(html) && /id="rule-editor-json"/.test(html),
    'index.html must declare the Rule Sources category, page and JSON editor');

// 2) The old #selectform hook (category/source dialogs) is fully gone.
check(!/id="selectform"/.test(html), 'index.html still uses id="selectform"');
check(!/id="selectform"/.test(js), 'js/index.js still emits id="selectform" in a template');
check(!/class="[^"]*\bselectform\b/.test(html), 'index.html still uses the removed class="selectform"');
check(!/\.selectform\s*\{/m.test(css), 'css/style.css still carries the orphaned .selectform rule');
check((html.match(/<div class="source-options" data-source-type="tv">/g) || []).length === 1,
    'index.html must declare exactly one active TV source-options container');

// 4) label[for] must resolve, otherwise clicking the text does nothing.
const forTargets = [];
const forRe = /<label[^>]*\sfor="([^"]+)"/g;
while ((m = forRe.exec(html)) !== null) forTargets.push(m[1]);
const danglingFor = forTargets.filter((t) => ids.indexOf(t) === -1);
check(danglingFor.length === 0, 'index.html <label for> points at missing id(s): ' + danglingFor.join(', '));

// 5) The install prompt is a flat list; a wrapper div here has no CSS behind it.
check(!/class="install-content"/.test(html), 'index.html reintroduced the unstyled .install-content wrapper');

// 6) The GO! flow was removed: it indexed .stylebtn by position (0 = GO!, 2 =
//    TV entry, 4 = radio entry) and pointed at pages deleted in V8.2.1, so it
//    either did nothing or navigated to a 404.
check(!/stylebtns\[\d\]/.test(js), 'js/index.js indexes .stylebtn by position again (state machine is dead code)');
check(!/routes\/(countries|language|category)\.html/.test(js),
    'js/index.js links to routes/countries|language|category.html - those pages were deleted in V8.2.1');
check(!/id="popupbox"/.test(html), 'index.html reintroduced the dead #popupbox category dialog');

// 7) translations.js must not label buttons by position either: a positional
//    loop overwrote icon buttons with text (it turned the source dialog's
//    Next arrow into "GO!" once the first .stylebtn moved).
const transPath = path.join(root, 'js', 'translations.js');
const trans = fs.existsSync(transPath) ? fs.readFileSync(transPath, 'utf8') : '';
// Locales live in js/locales/ now, so "is every language translated?" has to
// look at the whole set: the eager core plus one file per locale.
const localeDir = path.join(root, 'js', 'locales');
const localeFiles = fs.existsSync(localeDir)
    ? fs.readdirSync(localeDir).filter((f) => f.endsWith('.js'))
    : [];
const allTranslations = trans + '\n' + localeFiles
    .map((f) => fs.readFileSync(path.join(localeDir, f), 'utf8')).join('\n');
check(!/styleButtons\[\d\]/.test(trans), 'js/translations.js indexes .stylebtn by position again');
check(!/buttonFirst/.test(trans), 'js/translations.js reintroduced the unused buttonFirst (GO!) label');
check(/querySelector\('img, svg'\)|querySelector\("img, svg"\)/.test(trans),
    'js/translations.js must skip icon buttons when writing .stylebtn text');

// 7b) Chrome text that lives in index.html's overlays/dialogs must carry a
//     data-i18n key. These were plain English for a long time (loading overlay,
//     About box, confirm title, age gate, shortcut sheet, quick tip, install
//     prompt), which no other check could see because the text is static markup.
[
    ['\\.loading-text', 'loading_text'],
    ['#confirm-modal-title', 'dialog_confirm'],
    ['#infobox-title', 'sidenav_5'],
    ['about_publish', 'about_publish'],
    ['about_developer', 'about_developer'],
    ['#age-confirm-title', 'age_title'],
    ['#age-confirm-yes', 'age_yes'],
    ['#age-confirm-no', 'age_no'],
    ['#keyboard-modal-title', 'shortcuts_title'],
    ['#install-title', 'install_title'],
    ['#install-accept', 'install_btn'],
    ['#install-dismiss', 'install_dismiss'],
    ['guide-text', 'tip_text'],
    ['tip_help', 'tip_help']
].forEach(([where, key]) => {
    // The key has to exist in the en baseline ...
    check(new RegExp('^\\s{8}' + key + ': "', 'm').test(trans),
        'en baseline is missing the shell key "' + key + '"');
    // ... and the markup has to reference it.
    check(new RegExp('data-i18n="' + key + '"').test(html),
        'index.html must translate "' + where + '" via data-i18n="' + key + '"');
});

// 8) Source Control: the old #sourcebox dialog flow is gone, the settings
//    panel renders the source lists from SourceConfig, and the per-tab custom
//    sources exist only for movie and porn (the only consumers that accept an
//    arbitrary Apple CMS vod endpoint).
check(!/goToSource|returnSource/.test(js), 'js/index.js resurrected the deleted goToSource/returnSource flow');
check(!/id="sourcebox"/.test(html), 'index.html reintroduced the #sourcebox dialog');
check((html.match(/<div class="source-options(?: hidden)?" data-source-type="movie">/g) || []).length === 1,
    'index.html must declare exactly one movie source-options container');
const deadSourceIds = ['royalroad', 'hetushu', 'mangadex', 'mangapill', 'wymusic'];
const stillListed = deadSourceIds.filter((id) => html.indexOf('value="' + id + '"') !== -1 || trans.indexOf('"' + id + '":') !== -1);
check(stillListed.length === 0,
    'dead source ids with no consumer came back in index.html/translations.js: ' + stillListed.join(', '));
const srcConf = fs.existsSync(path.join(root, 'js', 'source-config.js'))
    ? fs.readFileSync(path.join(root, 'js', 'source-config.js'), 'utf8') : '';
check(!!srcConf, 'js/source-config.js is missing');
check(/getBuiltins: function/.test(srcConf) && /getEnabled: function/.test(srcConf) && /isValidUrl: function/.test(srcConf),
    'js/source-config.js lost its getBuiltins/getEnabled/isValidUrl API');
check(/reorder: function\(type, ids\)/.test(srcConf),
    'js/source-config.js lost its reorder() API for drag-sorted custom sources');
check(/reorderBuiltins: function\(type, ids\)/.test(srcConf) &&
      /BUILTIN_ORDER_KEY/.test(srcConf),
    'js/source-config.js lost its reorderBuiltins() API for drag-sorted built-in sources');
check(/proxy-item-builtin proxy-item-draggable/.test(js) &&
      /source-item-builtin proxy-item-draggable/.test(js),
    'js/index.js must render drag handles on built-in proxy/source rows too');
check(/reorderBuiltins\(ids\)/.test(js) && /reorderBuiltins\(type, ids\)/.test(js),
    'js/index.js must persist built-in drags via reorderBuiltins()');
check(/getEnabled\('movie'\)/.test(fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8')) &&
      /getEnabled\('porn'\)/.test(fs.readFileSync(path.join(root, 'js', 'toadult.js'), 'utf8')),
    'tocomprehensive.js/toadult.js no longer merge enabled custom sources');
// Built-in source dropdowns must follow the drag order from Source Control.
['js/tocomprehensive.js', 'js/toadult.js', 'js/tonovel.js', 'js/tomanga.js'].forEach(function(rel) {
    check(/getBuiltins\(/.test(fs.readFileSync(path.join(root, rel), 'utf8')),
          rel + ' does not order its built-in sources from SourceConfig.getBuiltins()');
});
const apiproxySrc = fs.readFileSync(path.join(root, 'js', 'apiproxy.js'), 'utf8');
check(/getMusicApiBase/.test(apiproxySrc) && /getNeteaseApiBase\(\)/.test(apiproxySrc) &&
      !/iwenwiki\.com/.test(apiproxySrc + srcConf),
    'js/apiproxy.js must read the configurable NetEase API base without a fixed fallback');
check(/options && options\.direct/.test(apiproxySrc) && /direct:\s*true/.test(apiproxySrc),
    'the configurable NetEase API must be tried directly before CORS proxies');
check(/SourceSettings\.render\(\)/.test(js) && /SourceSettings\.bindEvents\(\)/.test(js),
    'js/index.js must render and bind SourceSettings in initSourceControl');
// Source rows expose the same compact actions everywhere: built-ins get test
// + enable/pause, custom sources get test + enable/pause + edit + delete.
check(/data-act="builtin-test"/.test(js) && /data-act="builtin-toggle"/.test(js) &&
      /testSource\(type, testUrl, 'generic'\)/.test(js) &&
      /testSource\(type, testUrl \+ '\/search\?keywords=test&limit=1', 'netease'\)/.test(js) &&
      /testSource\(type, testUrl, 'generic'\)[\s\S]{0,700}SettingsModal\.loadSavedSources\(\)/.test(js),
    'built-in source rows must offer reachability test and enable/pause without losing saved state');
check(/data-act="edit"/.test(js) && /data-mode/.test(js) &&
      /SourceConfig\.update\(type, editId/.test(js),
    'custom source rows must offer edit via the shared add/save form');

// YouTube Source Control tab: custom channel RSS feeds power Theater's
// unified "YouTube" source, whose channels appear as sidebar categories.
check((html.match(/<div class="source-options(?: hidden)?" data-source-type="youtube">/g) || []).length === 1,
    'index.html must declare exactly one youtube source-options container');
check(/data-source-type="youtube"[^>]*data-i18n="source_type_youtube"/.test(html),
    'Source Control has no YouTube tab button');
check(/'youtube'/.test(srcConf) && /isValidYouTubeFeedUrl/.test(srcConf),
    'source-config.js lost the YouTube custom-source type/validator');
check(/channel_id=UCSMOQeBJ2RAnuFungnQOxLg/.test(srcConf) && /channel_id=UCz75RVbH8q2jdBJ4SnwuZZQ/.test(srcConf),
    'source-config.js is missing the two built-in YouTube channel RSS feeds');
const ytRss = fs.readFileSync(path.join(root, 'js', 'youtube-rss.js'), 'utf8');
const theaterJsForYt = fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8');
check(/getBuiltins\('youtube'\)/.test(ytRss) && /getEnabled\('youtube'\)/.test(ytRss) &&
      /YouTubeRss\.configuredChannels\(\)/.test(theaterJsForYt),
    'Theater does not list the built-in YouTube channels as sidebar categories');
check(/YT_ALL_SOURCE\s*=\s*'youtube:all'/.test(fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8')) &&
      /function isYouTubeAllSource/.test(fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8')),
    'Theater has no unified YouTube source entry');
check(/isValidYouTubeFeedUrl/.test(js), 'js/index.js does not validate YouTube RSS URLs');
check(/yt-rss:/.test(fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8')) &&
      /yt-rss:/.test(fs.readFileSync(path.join(root, 'js', 'comprehensive.js'), 'utf8')),
    'Theater does not handle yt-rss: YouTube channel sources');
check((allTranslations.match(/source_type_youtube/g) || []).length >= 90,
    'source_type_youtube is missing from the translated languages');

// Podcast Source Control tab: Apple online discovery can be turned off and
// configured without changing the local OPML/RSS subscription flow.
check((html.match(/<button class="source-type-btn" data-source-type="podcast"/g) || []).length === 1,
    'Source Control must have exactly one podcast tab button');
check((html.match(/<div class="source-options hidden" data-source-type="podcast"><\/div>/g) || []).length === 1,
    'index.html must declare exactly one podcast source-options container');
check(/podcast: \[/.test(srcConf) && /id: 'apple'/.test(srcConf),
    'source-config.js must declare the built-in Apple podcast search source');
check((allTranslations.match(/source_type_podcast/g) || []).length >= 90,
    'source_type_podcast is missing from the translated languages');
// Podcast OPML/RSS subscriptions are shared with routes/music.html through
// podcast_subscriptions. Source Control must render that list, allow removing
// entries, and refresh it when the other tab changes the shared key.
const toMusic = fs.readFileSync(path.join(root, 'js', 'tomusic.js'), 'utf8');
check(/getPodcastSubscriptions/.test(srcConf) && /removePodcastSubscription/.test(srcConf),
    'source-config.js must expose shared podcast subscription read/remove helpers');
check(/podcast-subscription-list-podcast/.test(js) &&
      /renderPodcastSubscriptions/.test(js) &&
      /data-act="podcast-delete"/.test(js),
    'Source Control podcast tab must display and manage imported podcast subscriptions');
check(/e\.key === SourceConfig\.PODCAST_KEY/.test(js) &&
      /SourceSettings\.renderPodcastSubscriptions\(\)/.test(js) &&
      /e\.key !== PODCAST_STORAGE_KEY/.test(toMusic),
    'podcast subscriptions must stay in sync across Source Control and the Music page');

// TV Source Control tab: built-in IPTV-org plus user-added M3U/M3U8 playlists.
check((html.match(/<button class="source-type-btn[^"]*" data-source-type="tv"/g) || []).length === 1,
    'Source Control must have exactly one TV tab button');
check((html.match(/<div class="source-options" data-source-type="tv"><\/div>/g) || []).length === 1,
    'index.html must declare exactly one TV source-options container');
check(/tv: \[/.test(srcConf) && /id: 'iptv_org'/.test(srcConf),
    'source-config.js must declare the built-in IPTV-org TV source');
check(/getActiveTvSources/.test(srcConf) && /TYPES: \[[^\]]*'tv'/.test(srcConf),
    'source-config.js must expose TV sources as a configurable source type');
check((allTranslations.match(/source_type_tv/g) || []).length >= 90,
    'source_type_tv is missing from the translated languages');

// Source Control tabs follow the homepage module order for the modules that
// have a source tab (TV, Movies, Novels, Manga, Music); non-homepage tabs keep
// their existing relative order afterwards.
const sourceTabOrder = ['tv', 'movie', 'novel', 'manga', 'music', 'podcast', 'youtube', 'porn'];
function sourceTypesFrom(pattern) {
    const out = [];
    let match;
    while ((match = pattern.exec(html)) !== null) out.push(match[1]);
    return out;
}
check(JSON.stringify(sourceTypesFrom(/<button class="source-type-btn[^"]*" data-source-type="([^"]+)"/g)) ===
      JSON.stringify(sourceTabOrder),
    'Source Control tab buttons must follow the homepage module order');
check(JSON.stringify(sourceTypesFrom(/<div class="source-options(?: hidden)?" data-source-type="([^"]+)"><\/div>/g)) ===
      JSON.stringify(sourceTabOrder),
    'Source Control source-options containers must follow the tab order');

// The documented M shortcut must open the real menu (Settings); it used to
// toggle the removed #mySidenav element and did nothing on the home page.
check(!/id=\"mySidenav\"/.test(html), 'index.html reintroduced the removed #mySidenav');
const toggleMenuBody = (js.match(/toggleMenu:\s*function\(\)\s*\{([\s\S]*?)\n    \}/) || ['', ''])[1]
    .replace(/\/\/.*$/gm, ''); // ignore the comment explaining the removed element
check(/SettingsModal\.(isOpen|show|hide)/.test(toggleMenuBody) && !/mySidenav/.test(toggleMenuBody),
    'KeyboardManager.toggleMenu() must toggle SettingsModal, not the removed sidenav');
check(/e\.key === 'm' \|\| e\.key === 'M'/.test(js),
    'home page no longer handles the M keyboard shortcut');

// Online music providers must be loaded on the Music page and consumed through
// the normalized adapter instead of NetEase response shapes.
const musicPage = fs.readFileSync(path.join(root, 'routes', 'music.html'), 'utf8');
check(/<script src="\.\.\/js\/music-providers\.js\?music-fix=5"><\/script>/.test(musicPage),
    'routes/music.html must load js/music-providers.js');
const toMusicSrc = fs.readFileSync(path.join(root, 'js', 'tomusic.js'), 'utf8');
check(/MusicProviders\.listArtists/.test(toMusicSrc) && /MusicProviders\.searchTracks/.test(toMusicSrc) &&
      /MusicProviders\.resolvePlayableUrl/.test(toMusicSrc),
    'tomusic.js must use the normalized MusicProviders API');
check(/id="musicSourceSelect"/.test(musicPage) &&
      /initMusicSourceSelect/.test(toMusicSrc) &&
      /MusicProviders\.activeIds\(\)/.test(toMusicSrc) &&
      /renderCategoryList/.test(toMusicSrc),
    'music page must expose a Theater-style source dropdown and provider-aware sidebar categories');
check(/#musicSourceSelect\s*\{[^}]*display:\s*none/.test(musicPage) &&
      /syncMusicSourceVisibility\(activeMusicTabId\(\)\)/.test(toMusicSrc) &&
      /syncMusicSourceVisibility\(tabId\)/.test(toMusicSrc),
    'music source dropdown must be hidden outside the Music tab');
check(!/ids\.length < 2/.test(toMusicSrc),
    'music source dropdown must stay visible when only one provider is enabled');
check(/\.sidebar\.show-mobile \.toggle-sidebar\s*\{[^}]*left:\s*250px/.test(musicPage) &&
      !/\.sidebar\.show-mobile \+ \.toggle-sidebar/.test(musicPage) &&
      /\.sidebar:not\(\.show-mobile\) \.toggle-sidebar i\s*\{[^}]*rotate\(180deg\)/.test(musicPage),
    'music mobile drawer must move and rotate its toggle with the sidebar state');
check(!/function buildApiUrl\(/.test(toMusicSrc),
    'tomusic.js must not rebuild NetEase API URLs locally');

const musicplayHtml = fs.readFileSync(path.join(root, 'catalogues', 'musicplay.html'), 'utf8');
check(/js\/apiproxy\.js\?music-promise=1/.test(musicPage) &&
      /js\/apiproxy\.js\?music-promise=1/.test(musicplayHtml),
    'music pages must cache-bust apiproxy.js after the fetchMusicJSON promise fix');
check(/<script src="\.\.\/js\/source-config\.js"><\/script>/.test(musicplayHtml) &&
      /<script src="\.\.\/js\/music-providers\.js\?music-fix=5"><\/script>/.test(musicplayHtml) &&
      /<script src="\.\.\/js\/music\.js\?music-fix=4"><\/script>/.test(musicplayHtml),
    'musicplay.html must load source-config.js and cache-busted music scripts');
const musicSrc = fs.readFileSync(path.join(root, 'js', 'music.js'), 'utf8');
check(/MusicProviders\.listTracks/.test(musicSrc) && /MusicProviders\.resolvePlayableUrl/.test(musicSrc),
    'music.js must load and play tracks through MusicProviders');
check(/get\('provider'\) \|\| '';/.test(musicSrc) &&
      /provider: providerId \|\| undefined/.test(musicSrc),
    'musicplay must let MusicProviders fail over when a link has no provider');
check(/favoriteKey\(/.test(musicSrc) && /favoriteFromKey\(/.test(musicSrc),
    'music.js must namespace favorites by provider');
check(/playableUrl: track\.playableUrl/.test(musicSrc) &&
      /fallback && fallback\.playableUrl/.test(musicSrc),
    'music.js must persist and reuse provider playback URLs for favorites');
check(/MusicProviders\.unavailableReason\(\)/.test(musicSrc) &&
      /music_source_jamendo_missing_key/.test(musicSrc) &&
      /music_source_netease_missing_url/.test(musicSrc),
    'musicplay error must distinguish missing Jamendo ID and missing NetEase URL');
check(!/ProxySettings\.t/.test(toMusicSrc) && !/ProxySettings\.t/.test(musicSrc),
    'music pages must use ewtvT() (ProxySettings only exists on index.html)');
check(/MusicProviders\.unavailableReason\(\)/.test(toMusicSrc) &&
      /music_source_jamendo_missing_key/.test(toMusicSrc) &&
      /music_source_netease_missing_url/.test(toMusicSrc),
    'music listing error must distinguish missing Jamendo ID and missing NetEase URL');

// --- Runtime: built-in source reorder persists and feeds getBuiltins() -------
(function () {
    const store = {};
    const sandbox = {
        window: { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } },
        console: console,
        URL: URL
    };
    require('vm').createContext(sandbox);
    require('vm').runInContext(srcConf + '\n;globalThis.__SC = SourceConfig;', sandbox);
    const SC = sandbox.__SC;
    const before = SC.getBuiltins('movie').map(s => s.id).join(',');
    SC.reorderBuiltins('movie', ['c621', 'hnzy']);
    const afterArr = SC.getBuiltins('movie').map(s => s.id);
    check(afterArr[0] === 'c621' && afterArr[1] === 'hnzy',
          'SourceConfig.reorderBuiltins() must persist built-in order (got ' + afterArr.join(',') + ')');
    SC.reorderBuiltins('movie', []); // reset
    check(SC.getBuiltins('movie').map(s => s.id).join(',') === before,
          'reorderBuiltins([]) must restore the default order');

    SC.saveNeteaseApiBase('  https://ne.example:3000/  ');
    check(SC.getNeteaseApiBase() === 'https://ne.example:3000',
          'NetEase API base URL must be normalized and persisted');
    check(SC.isValidNeteaseApiBase('ftp://ne.example') === false,
          'NetEase API base URL must reject non-http(s) schemes');
    SC.saveNeteaseApiBase('');
    check(SC.getNeteaseApiBase() === '',
          'clearing the NetEase API base URL must disable the provider');
})();

// 7) Offline shell completeness: every local script/stylesheet index.html loads
//    must be precached by sw.js. js/version.js was missing, so an offline first
//    visit ran without EWTV_VERSION (blank About badge, unversioned backup).
(function precacheCoverage() {
    const swPath = path.join(root, 'sw.js');
    if (!fs.existsSync(swPath)) { check(false, 'sw.js is missing'); return; }
    const swSrc = fs.readFileSync(swPath, 'utf8');
    const listMatch = swSrc.match(/PRECACHE_ASSETS = \[([\s\S]*?)\];/);
    const list = listMatch ? listMatch[1] : '';
    const refs = [];
    const refRe = /(?:src|href)="((?:js|css)\/[^"]+)"/g;
    let refMatch;
    while ((refMatch = refRe.exec(html)) !== null) refs.push(refMatch[1]);
    refs.forEach((ref) => {
        check(list.indexOf("'/" + ref + "'") !== -1,
              'sw.js PRECACHE_ASSETS must list /' + ref + ' (loaded by index.html)');
    });
})();

// The adult card used to carry a private 8-language table, so languages 9+
// stayed in English. Its copy now has to come from the shared dictionary.
check(!/AdultTranslations/.test(js),
    'js/index.js resurrected the private AdultTranslations table');
check(/data-adult="true"[\s\S]{0,400}data-i18n="button"/.test(js) &&
      /data-adult="true"[\s\S]{0,400}data-i18n="mobile_p7"/.test(js),
    'the dynamic adult card must use shared keys button / mobile_p7');

// Favicon coverage: with no <link rel="icon">, browsers request /favicon.ico
// from the GitHub Pages site root, which is outside this repository's subpath
// and returns 404. Every HTML entry must declare an app-relative icon that
// actually resolves to a file.
(function faviconCoverage() {
    const htmlFiles = [];
    (function walk(dir) {
        fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
            if (entry.name === '.git' || entry.name === 'node_modules') return;
            const abs = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(abs);
            else if (entry.isFile() && entry.name.endsWith('.html')) {
                htmlFiles.push(path.relative(root, abs));
            }
        });
    })(root);
    htmlFiles.forEach((rel) => {
        const page = fs.readFileSync(path.join(root, rel), 'utf8');
        const match = page.match(/<link[^>]+rel=["']icon["'][^>]*href=["']([^"']+)["']/i) ||
            page.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["']icon["']/i);
        check(!!match, rel + ' has no <link rel="icon">; browser will request site-root /favicon.ico');
        if (!match) return;
        check(!/^https?:\/\//.test(match[1]) && !match[1].startsWith('/'),
            rel + ' icon href must be app-relative: ' + match[1]);
        const resolved = path.resolve(path.dirname(path.join(root, rel)), match[1]);
        check(fs.existsSync(resolved), rel + ' icon href does not resolve: ' + match[1]);
    });
})();

console.log(failed === 0 ? 'index DOM check: ALL OK' : 'index DOM check: ' + failed + ' problem(s)');
process.exit(failed === 0 ? 0 : 1);
