// Regression checks for the podcast episode-list performance work.
// The sidebar used to build every episode row in one innerHTML write, read
// localStorage once per row and bind two listeners per row. The list is now a
// fixed-row-height virtual window: only the visible rows (plus a small buffer)
// exist in the DOM no matter how long the feed is.
// Run with: node scripts/checks/check-podcast-list.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
function check(condition, message) {
    if (!condition) failures.push(message);
}

const podcastJs = read('js/podcast.js');
const podcastHtml = read('catalogues/podcastplay.html');

// --- static guards -------------------------------------------------------
check(!/episodes\.indexOf\(/.test(podcastJs),
    'podcast.js must not do a linear indexOf lookup for every rendered episode');
check(!/document\.querySelectorAll\(['"]\.episode-item['"]\)/.test(podcastJs),
    'podcast.js must not rescan every episode row to update the active item');
check(/var EPISODE_ROW_HEIGHT\s*=\s*\d+/.test(podcastJs),
    'podcast.js has no fixed row-height constant for virtual scrolling');
check(/function renderVirtualWindow/.test(podcastJs),
    'podcast.js has no virtual window renderer');
check(/var visibleEpisodes/.test(podcastJs),
    'podcast.js has no filtered-episode state');
check(/id="episodeSpacer"/.test(podcastHtml) && /id="episodeWindow"/.test(podcastHtml),
    'podcastplay.html needs #episodeSpacer and #episodeWindow for virtual scrolling');
check(!/id="loadMoreIndicator"/.test(podcastHtml),
    'podcastplay.html still has the obsolete load-more indicator');
check(/episodeList['"]\)\.addEventListener\(['"]scroll/.test(podcastJs),
    'podcast.js must re-render the virtual window on episode-list scroll');
check(/episodeList['"]\)\.addEventListener\(['"]click/.test(podcastJs),
    'podcast.js must delegate episode clicks from #episodeList');
check(!/getElementById\(['"]episodeList['"]\)\.innerHTML\s*=/.test(podcastJs),
    'podcast.js must not replace #episodeList markup; it holds the virtual container');

// --- behavioural harness -------------------------------------------------
function makeStorage() {
    const data = {};
    const reads = [];
    return {
        reads,
        get length() { return Object.keys(data).length; },
        key(i) { return Object.keys(data)[i] || null; },
        getItem(k) {
            reads.push(k);
            return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null;
        },
        setItem(k, v) { data[k] = String(v); },
        removeItem(k) { delete data[k]; }
    };
}

function makeElement(id) {
    const classes = new Set();
    return {
        id,
        _html: '',
        _rows: {},
        style: {},
        listeners: {},
        dataset: {},
        scrollHeight: 0,
        clientHeight: 400,
        classList: {
            add(c) { classes.add(c); },
            remove(c) { classes.delete(c); },
            toggle(c) { classes.has(c) ? classes.delete(c) : classes.add(c); },
            contains(c) { return classes.has(c); }
        },
        get classes() { return Array.from(classes); },
        get innerHTML() { return this._html; },
        set innerHTML(v) {
            this._html = String(v);
            if (this.id === 'episodeWindow') {
                this._rows = {};
                const re = /class="episode-item" data-index="(\d+)"/g;
                let m;
                while ((m = re.exec(this._html)) !== null) {
                    this._rows[m[1]] = makeElement('row-' + m[1]);
                }
            }
        },
        insertAdjacentHTML(pos, html) {
            this._html += html;
            // Approximate real layout so the auto-fill loop stops after one page.
            this.scrollHeight = (this._html.match(/class="episode-item"/g) || []).length * 56;
        },
        appendChild(el) { this._html += (el && el._html) || ''; return el; },
        addEventListener(type, fn) {
            (this.listeners[type] || (this.listeners[type] = [])).push(fn);
        },
        querySelectorAll() { return []; },
        querySelector(sel) {
            const m = /\.episode-item\[data-index="(\d+)"\]/.exec(sel || '');
            return m ? (this._rows[m[1]] || null) : null;
        },
        closest() { return null; },
        getBoundingClientRect() { return { left: 0, width: 100 }; }
    };
}

const elements = {};
const domListeners = {};
const storage = makeStorage();
const sandbox = {
    console, URLSearchParams, AbortController, setTimeout, clearTimeout,
    localStorage: storage,
    location: { search: '?feed=https%3A%2F%2Fexample.com%2Ffeed.xml' },
    fetch() { return Promise.reject(new Error('not used')); },
    document: {
        addEventListener(type, fn) {
            (domListeners[type] || (domListeners[type] = [])).push(fn);
        },
        getElementById(id) {
            if (!elements[id]) elements[id] = makeElement(id);
            return elements[id];
        },
        querySelectorAll() { return []; },
        querySelector(sel) {
            const m = /\.episode-item\[data-index="(\d+)"\]/.exec(sel || '');
            return m ? (elements.episodeWindow._rows[m[1]] || null) : null;
        },
        createElement() { return makeElement('tmp'); },
        createTextNode() { return {}; },
        createDocumentFragment() { return makeElement('frag'); }
    }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
// Pre-create the virtual window nodes so a missing renderer fails as a clean
// assertion rather than an undefined-element exception.
elements.episodeWindow = makeElement('episodeWindow');
elements.episodeSpacer = makeElement('episodeSpacer');
vm.runInContext(podcastJs, sandbox);
// Fire the page bootstrap, but skip the network fetch so the harness stays
// deterministic. The delegated handlers are still installed exactly as in the
// browser.
sandbox.loadPodcastFeed = function () {};
(domListeners.DOMContentLoaded || []).forEach((fn) => fn({}));

const total = 250;
sandbox.__episodes = Array.from({ length: total }, (_, i) => ({
    index: i, title: 'Episode ' + i, pubDate: '', duration: '', description: '', imageUrl: ''
}));
vm.runInContext(
    'episodes = __episodes; visibleEpisodes = episodes.slice(); renderEpisodes(visibleEpisodes);',
    sandbox
);

const listEl = elements.episodeList;
const windowEl = elements.episodeWindow;
const spacerEl = elements.episodeSpacer;
const windowRows = () => (windowEl._html.match(/class="episode-item"/g) || []).length;
const firstIndex = () => {
    const m = windowEl._html.match(/data-index="(\d+)"/);
    return m ? parseInt(m[1], 10) : -1;
};

check(windowRows() > 0 && windowRows() <= 30,
    'virtual window rendered ' + windowRows() + ' rows; expected only the viewport plus buffer');
check(spacerEl.style.height === (total * 56) + 'px',
    'spacer height is ' + spacerEl.style.height + '; expected ' + (total * 56) + 'px');
check(storage.reads.length <= 1,
    'render read localStorage ' + storage.reads.length + ' times; expected at most one pass');
check((listEl.listeners.click || []).length === 1,
    'episode list must have exactly one delegated click listener, found ' +
    (listEl.listeners.click || []).length);

// Scrolling must move the rendered window, not the whole list.
listEl.scrollTop = 100 * 56;
if (typeof sandbox.renderVirtualWindow === 'function') {
    vm.runInContext('renderVirtualWindow();', sandbox);
    check(firstIndex() >= 85 && firstIndex() <= 100,
        'after scrolling to row 100 the window starts at ' + firstIndex() + '; expected ~92');
    check(windowRows() <= 30,
        'scrolled window rendered ' + windowRows() + ' rows; expected only the viewport plus buffer');
}

// Playing an off-screen episode must scroll it into the rendered window.
check(typeof sandbox.scrollEpisodeIntoView === 'function',
    'podcast.js has no scrollEpisodeIntoView helper');
if (typeof sandbox.scrollEpisodeIntoView === 'function') {
    vm.runInContext('scrollEpisodeIntoView(200);', sandbox);
    check(listEl.scrollTop > 0,
        'scrollEpisodeIntoView(200) left scrollTop at ' + listEl.scrollTop);
    check(firstIndex() <= 200 && 200 < firstIndex() + windowRows(),
        'episode 200 is not in the rendered window after scrollEpisodeIntoView');
}

// --- review regressions ---------------------------------------------------
// showError is still reachable on a missing/broken feed. It must not call the
// helpers removed with the load-more paginator.
let showErrorThrew = '';
elements.episodeLoading.style.display = ''; // simulate a failure before first paint
try { vm.runInContext('showError("review test")', sandbox); }
catch (e) { showErrorThrew = e.message; }
check(!showErrorThrew, 'showError threw: ' + showErrorThrew);
check(elements.episodeLoading.style.display === 'none',
    'showError left the episode loading spinner visible alongside the error');
check(!/\brenderedEpisodeCount\b/.test(podcastJs),
    'podcast.js still assigns the removed renderedEpisodeCount');
check(!/\bupdateLoadMoreIndicator\b/.test(podcastJs),
    'podcast.js still calls the removed updateLoadMoreIndicator');

// After a search the virtual rows are a subset; scrolling to a played episode
// must use its position in that subset, not its index in the full feed.
vm.runInContext('renderEpisodes(episodes.slice());', sandbox);
vm.runInContext('__subset = [episodes[200], episodes[201]]; renderEpisodes(__subset);', sandbox);
listEl.scrollTop = 0;
vm.runInContext('scrollEpisodeIntoView(200);', sandbox);
check(listEl.scrollTop === 0,
    'scrollEpisodeIntoView(200) scrolled to ' + listEl.scrollTop +
    ' in a 2-row filtered list; it used the global episode index');

// A playing row must regain its highlight after scrolling out and back.
vm.runInContext('renderEpisodes(episodes.slice());', sandbox);
vm.runInContext('currentEpisodeIndex = 5; setActiveEpisode(5);', sandbox);
const row5Active = () => !!(elements.episodeWindow._rows['5'] &&
    elements.episodeWindow._rows['5'].classes.indexOf('active') !== -1);
check(row5Active(), 'row 5 was not highlighted by setActiveEpisode');
listEl.scrollTop = 100 * 56;
vm.runInContext('renderVirtualWindow();', sandbox);
listEl.scrollTop = 0;
vm.runInContext('renderVirtualWindow();', sandbox);
check(row5Active(), 'the playing row lost its highlight after scrolling away and back');

// Once playback ends the highlight is cleared. Scrolling must not resurrect it
// just because currentEpisodeIndex still points at the finished episode.
vm.runInContext(
    'renderEpisodes(episodes.slice()); currentEpisodeIndex = 5; ' +
    'setActiveEpisode(5); clearActiveEpisode();',
    sandbox
);
listEl.scrollTop = 100 * 56;
vm.runInContext('renderVirtualWindow();', sandbox);
listEl.scrollTop = 0;
vm.runInContext('renderVirtualWindow();', sandbox);
check(!row5Active(), 'a finished episode regained its highlight after scrolling');

// Replaying a finished episode from the player button must restore the row
// highlight when the audio "play" event fires.
(elements.podcastAudio.listeners.play || []).forEach((fn) => fn({}));
check(row5Active(), 'replaying a finished episode did not restore the highlight');

// Feed-supplied metadata must never become markup.
vm.runInContext(
    '__xss = [{index: 900, title: "<img src=x>", pubDate: "<b>date</b>", ' +
    'duration: "<i>dur</i>", description: "", imageUrl: ""}]; renderEpisodes(__xss);',
    sandbox
);
check(windowEl._html.indexOf('<img src=x>') === -1,
    'episode title was injected as raw HTML');
check(windowEl._html.indexOf('<b>date</b>') === -1,
    'episode pubDate was injected as raw HTML');
check(windowEl._html.indexOf('<i>dur</i>') === -1,
    'episode duration was injected as raw HTML');

if (failures.length) {
    console.error('podcast list: ' + failures.length + ' failure(s)');
    failures.forEach((f) => console.error('  - ' + f));
    process.exit(1);
}
console.log('podcast list: virtual window + delegated handlers | ALL OK');
