// Shared viewing/listening history guard (run with node)
//
// The history feature is intentionally cross-cutting: a missed script tag means
// a whole module silently stops recording, and a missed localStorage key means
// "Clear History" leaves sensitive records behind. This check keeps those
// contracts visible without needing a browser.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const failures = [];
function check(cond, msg) { if (!cond) failures.push(msg); }
function read(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }

const core = read('js/media-history.js');
const ui = read('js/media-history-ui.js');
const indexHtml = read('index.html');
const indexJs = read('js/index.js');
const css = read('css/style.css');

check(/KEY = 'ewtv_media_history'/.test(core), 'history core must use the ewtv_media_history key');
check(/MAX_ITEMS = 240/.test(core), 'history core must cap stored entries');
check(/MODULES = \{[\s\S]*adult: 1/.test(core), 'history core must include the adult module');
check(/function adultVisible\(\)/.test(core) && /bannedcountries/.test(core) &&
      /getItem\('adult'\) === 'open'/.test(core),
    'adult history must obey the existing sensitive-content gate');
check(/entry\.local === true \|\| entry\.skipLocal === true/.test(core),
    'record() must reject explicit local-media entries');
check(/isLocalId\(id\)/.test(core) && /src === 'local'/.test(core),
    'history must reject local/blob/file/data ids and src=local links');
check(/localStorage\.setItem\(KEY/.test(core) && /catch \(e\)/.test(core),
    'history writes must be best-effort and never break playback');
check(!/\|key\|/.test(core),
    'history must keep the in-app key=<category> query parameter instead of treating it as a credential');
check(/function genericTitle/.test(core),
    'record() must not overwrite a real title with Play/Episode labels');
check(!/path === 'gameplay\.html'/.test(core),
    'game history must use the canonical numeric id from pushRecent, not the gameplay.html slug');
check(/function recordFromHref/.test(core) && /bindDelegatedRecorder/.test(core),
    'history core must provide both explicit and delegated recording');
check(/case 'manga':[\s\S]{0,400}p\.get\('mangaId'\) \|\| tab/.test(core),
    'rule-source manga history must key on mangaId, not the rule id');

// A relative catalogue href recorded on a list page must not be stored as-is:
// Open is clicked from index.html, where ../catalogues would resolve outside
// the app's subpath. Exercise the real module with a tiny DOM anchor shim.
function makeHistoryWindow(base) {
    const store = {};
    const win = {
        location: { href: base, pathname: new URL(base).pathname },
        document: {
            addEventListener: function () {},
            createElement: function () {
                let parsed = null;
                return {
                    set href(value) {
                        try { parsed = new URL(String(value), base); } catch (e) { parsed = null; }
                    },
                    get href() { return parsed ? parsed.href : ''; },
                    get pathname() { return parsed ? parsed.pathname : ''; },
                    get search() { return parsed ? parsed.search : ''; }
                };
            }
        },
        localStorage: {
            getItem: function (key) { return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null; },
            setItem: function (key, value) { store[key] = String(value); },
            removeItem: function (key) { delete store[key]; }
        },
        URL: URL,
        URLSearchParams: URLSearchParams
    };
    win.window = win;
    vm.runInNewContext(core, win);
    return { win: win, store: store };
}

const historyBase = 'https://example.github.io/App/';
const mangaHref = '../catalogues/mangaplay.html?src=rule&id=baozimh&mangaId=abc&title=Test';
const mangaAbsolute = new URL(mangaHref, new URL('catalogues/', historyBase).href).href;
const historyHarness = makeHistoryWindow(historyBase);
const history = historyHarness.win.MediaHistory;
history.recordFromHref(mangaHref, 'Test');
const recorded = JSON.parse(historyHarness.store[history.KEY]);
check(recorded.length === 1 && recorded[0].href === mangaAbsolute,
    'history must store catalogue hrefs resolved to absolute app URLs');

historyHarness.store[history.KEY] = JSON.stringify([{
    module: 'manga', id: 'manga:src:legacy', title: 'Legacy',
    href: mangaHref, ts: 1
}]);
const legacyList = history.list();
check(legacyList.length === 1 && legacyList[0].href === mangaAbsolute,
    'reading legacy history must normalise relative hrefs without clearing them');
check(/MediaHistory\.absoluteHref/.test(ui) && /global\.location\.href = href/.test(ui),
    'history Open must resolve hrefs again as a fallback for old entries');
check(history.absoluteHref('complay.html?web=x') === new URL('catalogues/complay.html?web=x', historyBase).href,
    'bare player hrefs must also resolve under the app catalogue directory');
const listHarness = makeHistoryWindow('https://example.github.io/App/catalogues/tomanga.html');
check(listHarness.win.MediaHistory.absoluteHref(mangaHref) === mangaAbsolute,
    'recording from a catalogue page must resolve to the same app URL as from home');

// Every page that records or displays history must load the core.
const pages = [
    'index.html',
    'routes/comprehensive.html', 'routes/tv.html', 'routes/radio.html',
    'routes/music.html', 'routes/novel.html', 'routes/manga.html',
    'routes/adult.html', 'routes/game.html',
    'catalogues/complay.html', 'catalogues/tvplay.html',
    'catalogues/radioplay.html', 'catalogues/podcastplay.html',
    'catalogues/musicplay.html', 'catalogues/novelplay.html',
    'catalogues/mangaplay.html', 'catalogues/adultplay.html'
];
pages.forEach((rel) => {
    const src = read(rel);
    const expected = rel === 'index.html' ? 'js/media-history.js' : '../js/media-history.js';
    check(src.includes(expected), rel + ' must load ' + expected);
});
check(indexHtml.includes('js/media-history-ui.js'), 'index.html must load the history UI module');

// Explicit playback hooks. Local branches must return before each hook.
const hookExpectations = {
    'js/comprehensive.js': [/historyTitle = \(videoName && videoName !== 'Unknown'\) \? videoName : ''/, /recordFromHref\(window\.location\.href, historyTitle \|\| name, name \|\| ''/, /isLocalPlayback\(\)/],
    'js/tvplay.js': [/MediaHistory\.recordFromHref\([\s\S]{0,40}window\.location\.href[\s\S]{0,200}'tv'\)/],
    'js/radio.js': [/MediaHistory\.recordFromHref\([\s\S]{0,40}window\.location\.href[\s\S]{0,200}'radio'\)/],
    'js/podcast.js': [/MediaHistory\.record\(\{[\s\S]*module: 'podcast'/, /title: historyTitle \|\| 'Podcast'/, /subtitle: historySubtitle/],
    'js/tomusic.js': [/song\.file \|\| song\.localUrl/, /!song\.file && !song\.localUrl/, /module: 'music'/],
    'js/music.js': [/MediaHistory\.record\(\{[\s\S]*module: 'music'/],
    'js/togame.js': [/function pushRecent[\s\S]*MediaHistory\.record\(\{[\s\S]*module: 'game'/],
    'js/adult.js': [/MediaHistory\.recordFromHref\(window\.location\.href/]
};
Object.keys(hookExpectations).forEach((rel) => {
    const src = read(rel);
    hookExpectations[rel].forEach((re) => {
        check(re.test(src), rel + ' is missing a history hook: ' + re.source);
    });
});

const gameSrc = read('js/togame.js');
check(/pushRecent\(game\.id\)[\s\S]{0,80}window\.open\(game\.url/.test(gameSrc),
    'opening a game in a new tab must still record it');

const toAdult = read('js/toadult.js');
check(/adultplay\.html\?web=[\s\S]{0,120}&title=/.test(toAdult),
    'adult cards must carry the film title into the player URL');
const adultSrc = read('js/adult.js');
check(/historyTitle[\s\S]{0,200}currentVideoName/.test(adultSrc) &&
      /recordFromHref\(window\.location\.href, historyTitle/.test(adultSrc),
    'adult player must record the film title, not the play-source label');

// Settings clear must delete the history key, otherwise adult records survive.
const keysFn = (indexJs.match(/userDataKeys:\s*function\(\)[\s\S]*?\n    \},/) || [''])[0];
check(/ewtv_media_history/.test(keysFn),
    'js/index.js userDataKeys() must include ewtv_media_history');

// Home page UI contract.
['history-modal-overlay', 'history-modal', 'history-title', 'history-close',
 'history-filter', 'history-list', 'history-empty', 'history-sensitive-note',
 'history-clear', 'history-btn', 'open-history-btn'].forEach((id) => {
    check(new RegExp('id="' + id + '"').test(indexHtml), 'index.html is missing #' + id);
});
check(/\.history-modal\s*\{/.test(css) && /\.history-modal\.show\s*\{/.test(css),
    'css/style.css must style .history-modal and its .show state');
const filterBlock = (indexHtml.match(/<select id="history-filter"[\s\S]*?<\/select>/) || [''])[0];
check(!/data-i18n="source_type_/.test(filterBlock),
    'history filter must be text-only: do not reuse source_type_* keys with emoji');
check(/data-i18n="history_type_podcast"/.test(filterBlock) &&
      /data-i18n="history_type_adult"/.test(filterBlock),
    'history filter must use the text-only podcast/adult keys');
check(!/source_type_/.test(ui),
    'history item labels must also be text-only, matching the filter');
['tvplay', 'radio'].forEach((file) => {
    const source = read('js/' + file + '.js');
    check(/MediaHistory\.recordFromHref\(/.test(source),
        file + '.js must reuse href-based history ids so one channel is not recorded twice');
});

check(/MediaHistory\.list\(/.test(ui) && /MediaHistory\.remove\(/.test(ui) &&
      /MediaHistory\.clear\(/.test(ui) && /adultVisible\(\)/.test(ui),
    'history UI must list, remove, clear and re-check the adult gate');

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('media history: ALL OK');
