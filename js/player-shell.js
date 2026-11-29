// Shared player-shell overlay fix (v8.6.4 hotfix).
//
// Keeps the mobile drawer below the real player toolbar instead of under it:
//  - maintains --player-toolbar-h (0 when the page hides the toolbar), used by
//    css/player-shell.css to offset .sidebar.show-mobile and the backdrop
//  - adds a tap-to-dismiss backdrop and Escape-to-close without interfering
//    with each page's existing #toggleSidebar handler (show-mobile stays the
//    one source of truth for the drawer state)
(function() {
    'use strict';

    var MOBILE_QUERY = window.matchMedia('(max-width: 768px)');
    var root = document.documentElement;

    function shell() {
        return document.querySelector('.player-container, .reader-container, .podcast-container');
    }

    function sidebar() {
        return document.getElementById('sidebar');
    }

    function toolbar() {
        return document.querySelector('.top-toolbar');
    }

    function toggle() {
        return document.getElementById('toggleSidebar');
    }

    function isToolbarVisible(bar) {
        return !!bar && !bar.classList.contains('hidden') &&
            window.getComputedStyle(bar).display !== 'none';
    }

    function sync(backdrop) {
        var bar = toolbar();
        var side = sidebar();
        var mobile = MOBILE_QUERY.matches;
        var toolbarH = mobile && isToolbarVisible(bar) ? Math.round(bar.getBoundingClientRect().height) : 0;
        root.style.setProperty('--player-toolbar-h', toolbarH + 'px');

        if (!backdrop || !side) return;
        var open = mobile && side.classList.contains('show-mobile');
        backdrop.classList.toggle('visible', open);

        // #toggleSidebar lives INSIDE #sidebar, so the drawer must never be
        // marked aria-hidden: that would hide the only control that reopens it
        // (and trap focus when the search field was focused on close).
        var btn = toggle();
        if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    // Close through the page's own handler so toolbar visibility (and the
    // reader/expanded state on the media pages) stays in sync; fall back to the
    // class when a page never bound its handler (e.g. a player opened without
    // the URL params it requires).
    function closeDrawer(side) {
        if (!side.classList.contains('show-mobile')) return;
        var btn = toggle();
        // Reuse the page handler only while the mobile drawer rules apply: on a
        // desktop resize the same click would toggle the desktop `collapsed`
        // state instead of just clearing the stale drawer class.
        if (MOBILE_QUERY.matches && btn) btn.click();
        if (side.classList.contains('show-mobile')) side.classList.remove('show-mobile');
        // Never leave focus inside the now zero-width panel.
        var active = document.activeElement;
        if (active && side.contains(active)) {
            if (btn && typeof btn.focus === 'function') btn.focus();
            else if (typeof active.blur === 'function') active.blur();
        }
    }

    // Page scripts wire #toggleSidebar themselves, but some bail out before that
    // when a required URL param is missing (podcastplay without ?feed=) or throw
    // while loading data, which left a dead handle. Every click is snapshot
    // checked: if nothing changed the drawer state, apply the toggle the page
    // would have applied.
    function drawerState(side) {
        return (side.classList.contains('show-mobile') ? 'm' : '') +
            (side.classList.contains('collapsed') ? 'c' : '');
    }

    function fallbackToggle(side) {
        var bar = toolbar();
        if (MOBILE_QUERY.matches) side.classList.toggle('show-mobile');
        else side.classList.toggle('collapsed');
        if (!bar) return;
        var expanded = MOBILE_QUERY.matches
            ? side.classList.contains('show-mobile')
            : !side.classList.contains('collapsed');
        if (expanded) bar.classList.remove('hidden');
        else bar.classList.add('hidden');
    }

    function bindToggleFallback(side) {
        function isToggleClick(event) {
            var btn = toggle();
            return !!btn && (event.target === btn || btn.contains(event.target));
        }
        // Capture phase: snapshot before the page's own click listener runs.
        document.addEventListener('click', function(event) {
            if (isToggleClick(event)) event.ewtvDrawerBefore = drawerState(side);
        }, true);
        // Document bubble phase: every listener of this click has run by now, in
        // particular the page handler that sits on the button itself.
        //
        // This must stay synchronous inside the same dispatch. A Promise or
        // setTimeout would be wrong for a native click: the browser performs a
        // microtask checkpoint after EVERY listener callback, so a microtask
        // scheduled from the capture listener fires before the page handler -
        // both toggles then cancel out and the drawer never moves.
        document.addEventListener('click', function(event) {
            if (!isToggleClick(event)) return;
            if (event.ewtvDrawerBefore === undefined) return;
            if (drawerState(side) === event.ewtvDrawerBefore) fallbackToggle(side);
        }, false);
    }

    // The handle is a plain <div> in the page markup: make it a real button so
    // aria-expanded means something and the drawer can be opened from a keyboard.
    function enhanceToggle() {
        var btn = toggle();
        if (!btn || btn.getAttribute('role') === 'button') return;
        btn.setAttribute('role', 'button');
        btn.setAttribute('tabindex', '0');
        btn.setAttribute('aria-controls', 'sidebar');
        if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', 'Toggle list');
        btn.addEventListener('keydown', function(event) {
            if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
            // Space is play/pause on the media pages: stop it here so the
            // document-level shortcut does not fire as well.
            event.preventDefault();
            event.stopPropagation();
            btn.click();
        });
    }

    function init() {
        var host = shell();
        var side = sidebar();
        if (!host || !side) return;

        var backdrop = document.createElement('div');
        backdrop.className = 'sidebar-backdrop';
        backdrop.setAttribute('aria-hidden', 'true');
        host.appendChild(backdrop);

        sync(backdrop);

        if (typeof MutationObserver !== 'undefined') {
            var observer = new MutationObserver(function() { sync(backdrop); });
            observer.observe(side, { attributes: true, attributeFilter: ['class'] });
            var bar = toolbar();
            if (bar) observer.observe(bar, { attributes: true, attributeFilter: ['class', 'style'] });
        }

        backdrop.addEventListener('click', function() {
            closeDrawer(side);
        });

        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape') closeDrawer(side);
        });

        enhanceToggle();
        bindToggleFallback(side);

        window.addEventListener('resize', function() { sync(backdrop); });
        window.addEventListener('orientationchange', function() { sync(backdrop); });
        if (MOBILE_QUERY.addEventListener) {
            MOBILE_QUERY.addEventListener('change', function() { sync(backdrop); });
        }
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function() { sync(backdrop); });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
