/**
 * Return navigation: remembers the list page state when a card opens a player,
 * and restores it when that player's Back button is pressed.
 *
 * State is a one-shot DOM snapshot in sessionStorage. It is captured only when
 * leaving a non-player page for a catalogues/*play.html page, and consumed by
 * a capture-phase click handler on the player's #backBtn (so each page's own
 * hard-coded back handler is bypassed only when we really came from a list).
 *
 * Node-friendly export for scripts/checks/check-return-nav.js.
 */
(function (root) {
    'use strict';

    var KEY = 'ewtv-return-state';
    var PLAYER_FALLBACKS = {
        'complay.html': '../routes/comprehensive.html',
        'mangaplay.html': '../routes/manga.html',
        'novelplay.html': '../routes/novel.html',
        'musicplay.html': '../routes/music.html',
        'podcastplay.html': '../routes/music.html',
        'radioplay.html': '../routes/radio.html',
        'tvplay.html': '../routes/tv.html',
        'adultplay.html': '../routes/adult.html',
        'gameplay.html': '../routes/game.html'
    };

    function storage() {
        try { return root.sessionStorage || null; } catch (e) { return null; }
    }

    function read() {
        var store = storage();
        if (!store) return null;
        try { return JSON.parse(store.getItem(KEY) || 'null'); } catch (e) { return null; }
    }

    function write(state) {
        var store = storage();
        if (!store) return;
        try { store.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
    }

    function clear() {
        var store = storage();
        if (!store) return;
        try { store.removeItem(KEY); } catch (e) { /* storage blocked */ }
    }

    function pathOf(locationLike) {
        return String((locationLike && locationLike.pathname) || '') +
            String((locationLike && locationLike.search) || '') +
            String((locationLike && locationLike.hash) || '');
    }

    function playerName(url) {
        var match = /\/catalogues\/([A-Za-z0-9_-]*play\.html)/.exec(String(url || ''));
        return match ? match[1] : '';
    }

    // Only in-app route pages are safe return targets. file:// has an opaque
    // origin, so validate protocol/host plus a path whitelist instead.
    function safeTarget(url) {
        if (!url || typeof url !== 'string' || /^\s*javascript:/i.test(url)) return '';
        try {
            var current = root.location;
            var target = new URL(url, current.href);
            if (target.protocol !== current.protocol || target.host !== current.host) return '';
            var path = target.pathname.replace(/^\/+/, '');
            if (!/(^|\/)routes\/[A-Za-z0-9_-]+\.html$/.test(path) &&
                !/(^|\/)index\.html$/.test(path)) return '';
            return target.href;
        } catch (e) {
            return '';
        }
    }

    function snapshot(doc, player) {
        doc = doc || root.document;
        player = player || 'complay.html';
        if (!doc || !doc.addEventListener || !PLAYER_FALLBACKS[player]) return null;
        var state = {
            player: player,
            // Keep an absolute URL: relative paths resolve to the wrong
            // root when the app is opened directly via file://.
            from: root.location.href,
            selects: {},
            actives: {},
            inputs: {},
            scrollY: root.scrollY || 0,
            savedAt: Date.now()
        };
        Array.prototype.forEach.call(doc.querySelectorAll('select[id]'), function (select) {
            state.selects[select.id] = select.value;
        });
        Array.prototype.forEach.call(doc.querySelectorAll('.active[data-id]'), function (el) {
            state.actives[el.getAttribute('data-id')] = true;
        });
        Array.prototype.forEach.call(doc.querySelectorAll('.tab-btn.active[data-tab]'), function (el) {
            state.actives['tab:' + el.getAttribute('data-tab')] = true;
        });
        Array.prototype.forEach.call(doc.querySelectorAll('input[id]'), function (el) {
            if (el.type === 'text' || el.type === 'search') state.inputs[el.id] = el.value;
        });
        write(state);
        return state;
    }

    function playerHrefFrom(node) {
        if (!node || !node.closest) return '';
        // Controls that act in place (remove-favourite, discovery Add, form
        // fields, channel play buttons that snapshot explicitly) must not
        // leave a stale player snapshot behind.
        if (node.closest('button, input, select, textarea, .remove-fav, .discovery-add-btn')) {
            return '';
        }
        var link = node.closest('a[href]');
        if (link) return link.target === '_blank' ? '' : link.getAttribute('href');
        // Delegated card handlers (tv.js, toradio.js) navigate via
        // location.href = card.querySelector('a').href, and manga favourites
        // keep the player URL in data-url; the click target is not an <a>.
        var card = node.closest('.item-card, .favorite-item');
        if (!card) return '';
        var inner = card.querySelector('a[href]');
        if (inner && PLAYER_FALLBACKS[playerName(inner.getAttribute('href'))]) {
            return inner.getAttribute('href');
        }
        var dataUrl = card.getAttribute('data-url');
        return dataUrl || '';
    }

    function capture(doc) {
        doc = doc || root.document;
        if (!doc || !doc.addEventListener) return;
        doc.addEventListener('click', function (event) {
            // A player opening another player must not overwrite the original
            // list-page snapshot.
            if (playerName(pathOf(root.location))) return;
            var href = playerHrefFrom(event && event.target);
            var player = playerName(href);
            if (!PLAYER_FALLBACKS[player]) return;
            snapshot(doc, player);
        }, true);
    }

    function restoreActive(doc, state) {
        var groups = [
            doc.querySelectorAll('[data-id]'),
            doc.querySelectorAll('.tab-btn[data-tab]')
        ];
        Array.prototype.forEach.call(groups, function (nodes) {
            Array.prototype.forEach.call(nodes, function (el) {
                var key = el.classList.contains('tab-btn')
                    ? 'tab:' + el.getAttribute('data-tab')
                    : el.getAttribute('data-id');
                if (!key || !state.actives || !state.actives[key]) return;
                if (el.classList.contains('active')) return;
                // Mimic a real click so the page's own handler updates its
                // variables and clears sibling active states.
                try { el.click(); } catch (e) { el.classList.add('active'); }
            });
        });
    }

    function restoreInputs(doc, state) {
        Object.keys(state.inputs || {}).forEach(function (id) {
            var el = doc.getElementById(id);
            if (!el || el.value === state.inputs[id]) return;
            el.value = state.inputs[id];
            var init = { bubbles: true, cancelable: true, key: 'Enter', which: 13, keyCode: 13 };
            try {
                // Text filters listen to 'input', search boxes to Enter.
                el.dispatchEvent(new Event('input', init));
                el.dispatchEvent(new KeyboardEvent('keypress', init));
                el.dispatchEvent(new KeyboardEvent('keyup', init));
            } catch (e) { /* older DOM implementations */ }
        });
    }

    function restore(doc) {
        doc = doc || root.document;
        if (!doc || !doc.addEventListener) return false;
        var state = read();
        if (!state || !state.from || safeTarget(state.from) !== state.from) return false;
        // Compare paths only: the translator drops ?lang=... from the URL, and
        // the snapshot's query/hash may differ from the current location.
        var fromPath;
        try { fromPath = new URL(state.from, root.location.href).pathname; }
        catch (e) { return false; }
        if (fromPath !== root.location.pathname) return false;
        Object.keys(state.selects || {}).forEach(function (id) {
            var el = doc.getElementById(id);
            if (!el || el.tagName !== 'SELECT' || el.value === state.selects[id]) return;
            el.value = state.selects[id];
            try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { /* older DOM */ }
        });
        restoreActive(doc, state);
        restoreInputs(doc, state);
        clear();
        var scrollY = state.scrollY || 0;
        try { root.scrollTo(0, scrollY); } catch (e) { /* unsupported */ }
        setTimeout(function () {
            try { root.scrollTo(0, scrollY); } catch (e) { /* unsupported */ }
        }, 300);
        return true;
    }

    function absolute(url) {
        try { return new URL(url, root.location.href).href; } catch (e) { return url; }
    }

    function go(fallback) {
        var state = read();
        var target = state && safeTarget(state.from);
        if (target) {
            // Keep the snapshot for the destination page: restore() consumes
            // it after replaying the dropdown/tab/category/search values.
            state.returning = true;
            write(state);
            root.location.href = absolute(target);
            return true;
        }
        clear();
        if (fallback) {
            root.location.href = absolute(fallback);
            return false;
        }
        return false;
    }

    function bindBack(doc) {
        doc = doc || root.document;
        if (!doc || !doc.addEventListener) return;
        doc.addEventListener('click', function (event) {
            var button = event && event.target && event.target.closest ? event.target.closest('#backBtn') : null;
            if (!button) return;
            var state = read();
            if (!state || !state.player || state.returning) return;
            // Only intercept on the player this snapshot came from. Game
            // detail pages also have #backBtn but no player snapshot.
            var current = playerName(pathOf(root.location));
            if (current !== state.player || !safeTarget(state.from)) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            go(PLAYER_FALLBACKS[current]);
        }, true);
    }

    function scheduleRestore() {
        if (typeof document === 'undefined' || !document.addEventListener) return;
        // Module scripts register their DOMContentLoaded handlers first when
        // return-nav.js is loaded after them; defer one tick to avoid racing.
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { setTimeout(restore, 0); });
        } else {
            setTimeout(restore, 0);
        }
    }

    function persistSelect(select, key) {
        if (!select || !key) return;
        try {
            var saved = root.localStorage.getItem(key);
            if (saved && Array.prototype.some.call(select.options, function (o) {
                return o.value === saved;
            })) {
                select.value = saved;
            }
        } catch (e) { /* storage blocked */ }
        // Music refreshes the dropdown on language/tab switches; bind the
        // persistence listener only once per select+key.
        if (select.__ewtvPersistKey === key) return;
        select.__ewtvPersistKey = key;
        select.addEventListener('change', function () {
            try { root.localStorage.setItem(key, select.value); } catch (e) { /* storage blocked */ }
        });
    }

    var ReturnNav = {
        KEY: KEY,
        PLAYER_FALLBACKS: PLAYER_FALLBACKS,
        playerName: playerName,
        safeTarget: safeTarget,
        read: read,
        write: write,
        clear: clear,
        snapshot: snapshot,
        persistSelect: persistSelect,
        capture: capture,
        restore: restore,
        go: go,
        bindBack: bindBack,
        install: function () {
            capture(root.document);
            bindBack(root.document);
            scheduleRestore();
        }
    };

    root.ReturnNav = ReturnNav;
    if (typeof module !== 'undefined' && module.exports) module.exports = ReturnNav;
    ReturnNav.install();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

