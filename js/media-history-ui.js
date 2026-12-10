// History panel for the home page. Kept separate from js/index.js so the data
// core can also be loaded by route/catalogue pages without pulling in UI code.
(function (global) {
    'use strict';
    if (!global || !global.document || !global.MediaHistory) return;

    var MODULE_LABELS = {
        movie: ['shortcuts_movies', 'Movies & Series'],
        tv: ['shortcuts_tv', 'TV Channels'],
        music: ['shortcuts_music', 'Music'],
        podcast: ['history_type_podcast', 'Podcasts'],
        radio: ['shortcuts_radio', 'Radio Stations'],
        novel: ['shortcuts_novels', 'Novels'],
        manga: ['shortcuts_manga', 'Manga'],
        game: ['shortcuts_games', 'Games'],
        adult: ['history_type_adult', 'Adult Content']
    };
    var ORDER = ['movie', 'tv', 'music', 'podcast', 'radio', 'novel', 'manga', 'game', 'adult'];
    var els = {};

    function t(key, fallback) {
        try {
            if (global.ProxySettings && typeof global.ProxySettings.t === 'function') {
                var value = global.ProxySettings.t(key, fallback);
                if (value && value !== key) return value;
            }
        } catch (e) { /* translation not ready yet */ }
        try {
            if (typeof global.ewtvT === 'function') {
                var shared = global.ewtvT(key);
                if (shared && shared !== key) return shared;
            }
        } catch (e) { /* ignore */ }
        return fallback;
    }

    function resolve() {
        els.overlay = global.document.getElementById('history-modal-overlay');
        els.modal = global.document.getElementById('history-modal');
        els.close = global.document.getElementById('history-close');
        els.list = global.document.getElementById('history-list');
        els.empty = global.document.getElementById('history-empty');
        els.note = global.document.getElementById('history-sensitive-note');
        els.filter = global.document.getElementById('history-filter');
        els.clear = global.document.getElementById('history-clear');
        els.headerBtn = global.document.getElementById('history-btn');
        els.settingsBtn = global.document.getElementById('open-history-btn');
    }

    function moduleLabel(module) {
        var pair = MODULE_LABELS[module] || ['', module];
        return t(pair[0], pair[1]);
    }

    function formatTime(ts) {
        var date = new Date(ts);
        if (isNaN(date.getTime())) return '';
        try { return date.toLocaleString(); } catch (e) { return String(ts); }
    }

    function makeButton(label, className, onClick) {
        var btn = global.document.createElement('button');
        btn.type = 'button';
        btn.className = className;
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        return btn;
    }

    function makeItem(item) {
        var row = global.document.createElement('div');
        row.className = 'history-item';

        var info = global.document.createElement('div');
        info.className = 'history-item-info';

        var title = global.document.createElement('div');
        title.className = 'history-item-title';
        title.textContent = item.title || item.id;

        var meta = global.document.createElement('div');
        meta.className = 'history-item-meta';
        var bits = [moduleLabel(item.module), formatTime(item.ts)];
        if (item.subtitle) bits.push(item.subtitle);
        meta.textContent = bits.filter(Boolean).join(' · ');

        info.appendChild(title);
        info.appendChild(meta);

        var actions = global.document.createElement('div');
        actions.className = 'history-item-actions';
        if (item.href) {
            actions.appendChild(makeButton(t('history_open_item', 'Open'), 'history-action', function () {
                // list() already normalises stored hrefs, but older backups and
                // hand-edited storage can still contain relative paths. Resolve
                // again at click time so Open is never relative to index.html.
                var href = global.MediaHistory.absoluteHref
                    ? global.MediaHistory.absoluteHref(item.href) : item.href;
                if (href) global.location.href = href;
            }));
        }
        actions.appendChild(makeButton(t('history_delete', 'Remove'), 'history-action history-action-danger', function () {
            global.MediaHistory.remove(item.module, item.id);
            render();
        }));

        row.appendChild(info);
        row.appendChild(actions);
        return row;
    }

    function render() {
        if (!els.list) return;
        var selected = els.filter ? els.filter.value : '';
        var items = global.MediaHistory.list(selected ? { module: selected } : {});
        els.list.textContent = '';
        items.forEach(function (item) { els.list.appendChild(makeItem(item)); });
        if (els.empty) els.empty.hidden = items.length !== 0;
        if (els.note) els.note.hidden = global.MediaHistory.adultVisible();
    }

    function open() {
        if (!els.modal || !els.overlay) return;
        render();
        els.overlay.classList.add('show');
        els.modal.classList.add('show');
        els.modal.setAttribute('aria-hidden', 'false');
        var closeBtn = els.close || els.modal.querySelector('.history-close');
        if (closeBtn) closeBtn.focus();
    }

    function close() {
        if (!els.modal || !els.overlay) return;
        els.overlay.classList.remove('show');
        els.modal.classList.remove('show');
        els.modal.setAttribute('aria-hidden', 'true');
    }

    function bind() {
        resolve();
        if (els.headerBtn) els.headerBtn.addEventListener('click', open);
        if (els.settingsBtn) els.settingsBtn.addEventListener('click', function () {
            // The settings panel stays behind the modal; keeping it open makes
            // returning to the advanced page natural after closing history.
            open();
        });
        if (els.close) els.close.addEventListener('click', close);
        if (els.overlay) els.overlay.addEventListener('click', close);
        if (els.filter) els.filter.addEventListener('change', render);
        if (els.clear) {
            els.clear.addEventListener('click', function () {
                var message = t('history_clear_confirm', 'Clear all viewing and listening history?');
                if (global.confirm(message)) {
                    global.MediaHistory.clear();
                    render();
                }
            });
        }
        global.document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && els.modal && els.modal.classList.contains('show')) close();
        });
    }

    if (global.document.readyState === 'loading') {
        global.document.addEventListener('DOMContentLoaded', bind);
    } else {
        bind();
    }

    global.MediaHistoryUI = { open: open, close: close, render: render };
})(window);

