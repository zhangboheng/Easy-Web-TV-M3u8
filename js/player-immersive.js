/**
 * Shared player immersion controller (P0/P1).
 *
 * Contract:
 *  - never loads fullscreen-fallback.js; video pages keep native/Video.js fullscreen
 *  - never rewrites the mobile drawer geometry owned by player-shell.js
 *  - exposes setArtwork()/setTitle() for the later ambient-art stage
 */
(function () {
    'use strict';

    var IDLE_MS = 900;
    var SEEK_STEP = 10;
    var VOLUME_STEP = 0.05;
    var host = document.querySelector('.player-container');
    if (!host) return;

    var moduleName = host.getAttribute('data-player-module') ||
        (window.location.pathname.match(/(tvplay|complay|radioplay|musicplay|adultplay)/) || ['player'])[1];
    var playerKind = host.getAttribute('data-player-kind') || 'video';
    var seekable = host.getAttribute('data-player-seekable') !== 'false';
    var storageKey = 'ewtv-player-focus-' + moduleName;
    var sidebar = document.getElementById('sidebar');
    var toolbar = document.getElementById('top-toolbar');
    var focusBtn = null;
    var exitBtn = null;
    var ambientLayer = null;
    var nowCard = null;
    var nextCard = null;
    var nextTimer = null;
    var nextAction = null;
    var switchingCard = null;
    var switchingTimer = null;
    var queueOpen = false;
    var idleTimer = null;
    var focusMode = false;
    var previous = null;

    function t(key, fallback) {
        if (typeof window.pt === 'function') return window.pt(key);
        if (typeof window.ewtvT === 'function') return window.ewtvT(key);
        return fallback;
    }

    function readSaved() {
        try { return window.localStorage.getItem(storageKey) === '1'; }
        catch (e) { return false; }
    }

    function writeSaved(on) {
        try { window.localStorage.setItem(storageKey, on ? '1' : '0'); }
        catch (e) { /* private mode: the toggle still works for this page */ }
    }

    function updateLabels() {
        var enter = t('play_focus_mode', 'Focus mode');
        var exit = t('play_focus_exit', 'Exit focus mode');
        if (focusBtn) {
            focusBtn.setAttribute('data-pt-title', focusMode ? 'play_focus_exit' : 'play_focus_mode');
            focusBtn.setAttribute('title', focusMode ? exit : enter);
            focusBtn.setAttribute('aria-label', focusMode ? exit : enter);
            var icon = focusBtn.querySelector('i');
            if (icon) {
                icon.className = focusMode ? 'fas fa-compress-arrows-alt' : 'fas fa-expand-arrows-alt';
            }
        }
        if (exitBtn) {
            exitBtn.setAttribute('data-pt-title', 'play_focus_exit');
            exitBtn.setAttribute('title', exit);
            exitBtn.setAttribute('aria-label', exit);
        }
    }

    function isTypingTarget(el) {
        if (!el) return false;
        var tag = String(el.tagName || '').toLowerCase();
        return tag === 'input' || tag === 'textarea' || tag === 'select' || !!el.isContentEditable;
    }

    function interactiveChromeHasFocus() {
        var active = document.activeElement;
        if (!active || isTypingTarget(active)) return true;
        return !!active.closest('.vjs-control-bar, .action-buttons, .ewtv-focus-exit, .top-toolbar, .toggle-sidebar');
    }

    function clearIdle() {
        if (idleTimer) { window.clearTimeout(idleTimer); idleTimer = null; }
    }

    function scheduleIdle() {
        clearIdle();
        if (!focusMode) return;
        idleTimer = window.setTimeout(function () {
            idleTimer = null;
            if (!focusMode || interactiveChromeHasFocus()) { scheduleIdle(); return; }
            host.classList.add('ewtv-chrome-hidden');
        }, IDLE_MS);
    }

    function revealChrome() {
        host.classList.remove('ewtv-chrome-hidden');
        scheduleIdle();
    }

    function capturePrevious() {
        return {
            sidebarCollapsed: !!(sidebar && sidebar.classList.contains('collapsed')),
            sidebarMobile: !!(sidebar && sidebar.classList.contains('show-mobile')),
            toolbarHidden: !!(toolbar && toolbar.classList.contains('hidden'))
        };
    }

    function applyPrevious(state) {
        if (!state) return;
        if (sidebar) {
            sidebar.classList.toggle('collapsed', state.sidebarCollapsed);
            sidebar.classList.toggle('show-mobile', state.sidebarMobile);
        }
        if (toolbar) toolbar.classList.toggle('hidden', state.toolbarHidden);
    }

    function setFocusMode(on, persist) {
        on = !!on;
        if (on === focusMode) return;
        if (on) {
            previous = capturePrevious();
            focusMode = true;
            host.classList.add('ewtv-focus-mode');
            document.body.classList.add('ewtv-focus-mode');
            if (sidebar) {
                sidebar.classList.add('collapsed');
                sidebar.classList.remove('show-mobile');
            }
            // Keep toolbar in DOM flow (not display:none) so idle-chrome reveal can
            // show queue/focus controls; opacity is controlled by ewtv-chrome-hidden.
            if (toolbar) toolbar.classList.remove('hidden');
            syncQueueState();
            revealChrome();
        } else {
            focusMode = false;
            host.classList.remove('ewtv-focus-mode', 'ewtv-chrome-hidden');
            document.body.classList.remove('ewtv-focus-mode');
            applyPrevious(previous);
            previous = null;
            syncQueueState();
            clearIdle();
        }
        updateLabels();
        if (persist !== false) writeSaved(focusMode);
    }

    function createButtons() {
        var actionBar = host.querySelector('.action-buttons');
        var right = toolbar ? (toolbar.querySelector('.toolbar-right') || toolbar) : null;
        focusBtn = document.getElementById('focusModeBtn');
        if (!focusBtn) {
            focusBtn = document.createElement('div');
            focusBtn.id = 'focusModeBtn';
            focusBtn.innerHTML = '<i class="fas fa-expand-arrows-alt" aria-hidden="true"></i>';
            if (actionBar) {
                actionBar.insertBefore(focusBtn, actionBar.firstChild);
            } else if (right) {
                right.insertBefore(focusBtn, right.firstChild);
            }
        } else if (actionBar && focusBtn.parentNode !== actionBar) {
            actionBar.insertBefore(focusBtn, actionBar.firstChild);
        }
        if (focusBtn) {
            focusBtn.classList.add(actionBar ? 'action-btn' : 'toolbar-btn', 'ewtv-focus-btn');
            focusBtn.classList.remove(actionBar ? 'toolbar-btn' : 'action-btn');
            if (!focusBtn.querySelector('i')) {
                focusBtn.innerHTML = '<i class="fas fa-expand-arrows-alt" aria-hidden="true"></i>';
            }
            focusBtn.setAttribute('role', 'button');
            focusBtn.setAttribute('tabindex', '0');
            focusBtn.addEventListener('click', function () { setFocusMode(!focusMode); });
            focusBtn.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
                e.preventDefault();
                e.stopPropagation();
                setFocusMode(!focusMode);
            });
        }

        exitBtn = document.createElement('button');
        exitBtn.type = 'button';
        exitBtn.className = 'ewtv-focus-exit';
        exitBtn.setAttribute('data-pt-title', 'play_focus_exit');
        exitBtn.textContent = '\u00d7';
        exitBtn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            setFocusMode(false);
        });
        document.body.appendChild(exitBtn);
    }

    function findPlayer() {
        if (window.player && typeof window.player.paused === 'function') return window.player;
        if (typeof window.videojs === 'function') {
            try {
                var players = window.videojs.getPlayers ? window.videojs.getPlayers() : window.videojs.players;
                if (players) {
                    var ids = Object.keys(players);
                    for (var i = 0; i < ids.length; i++) {
                        var p = players[ids[i]];
                        if (p && typeof p.paused === 'function') return p;
                    }
                }
                var el = document.getElementById('video1');
                if (el && window.videojs.getPlayer) {
                    var byEl = window.videojs.getPlayer(el);
                    if (byEl && typeof byEl.paused === 'function') return byEl;
                }
            } catch (e) { /* ignore */ }
        }
        return null;
    }

    function editableKeyTarget(e) {
        var t = e.target;
        if (isTypingTarget(t)) return true;
        if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return true;
        return false;
    }

    function interactiveControlTarget(e) {
        var t = e && e.target;
        if (!t || !t.closest) return false;
        var tag = String(t.tagName || '').toLowerCase();
        if (tag === 'button' || tag === 'a' || tag === 'select' || tag === 'summary' || tag === 'option' || tag === 'label') return true;
        return !!t.closest('button, a[href], [role="button"], [role="link"], [role="menuitem"], [role="tab"], summary');
    }

    function isPlayerInternalTarget(target) {
        return !!(target && target.closest && target.closest('.video-js, .vjs-control-bar, .vjs-tech'));
    }

    function canSeek(p) {
        if (!seekable || !p) return false;
        try {
            var d = Number(p.duration());
            if (isFinite(d) && d > 0) return true;
            var s = p.seekable && p.seekable();
            return !!(s && s.length && isFinite(s.end(0)) && s.end(0) > 0);
        } catch (e) { return false; }
    }

    function seekBy(p, delta) {
        if (!canSeek(p)) return false;
        try {
            var current = Number(p.currentTime()) || 0;
            var target = current + delta;
            if (target < 0) target = 0;
            var max = NaN;
            var seekableRange = p.seekable && p.seekable();
            if (seekableRange && seekableRange.length) max = Number(seekableRange.end(seekableRange.length - 1));
            if (!isFinite(max)) max = Number(p.duration());
            if (isFinite(max) && max > 0 && target > max) target = max;
            p.currentTime(target);
            return true;
        } catch (e) { return false; }
    }

    function togglePlay(p) {
        if (!p) return false;
        try { if (p.paused()) p.play(); else p.pause(); return true; }
        catch (e) { return false; }
    }

    function toggleMute(p) {
        if (!p) return false;
        try { p.muted(!p.muted()); return true; }
        catch (e) { return false; }
    }

    function adjustVolume(p, delta) {
        if (!p) return false;
        try {
            var current = Number(p.volume());
            if (!isFinite(current)) current = 1;
            var next = Math.min(1, Math.max(0, current + delta));
            p.volume(next);
            if (next > 0 && p.muted && p.muted()) p.muted(false);
            return true;
        } catch (e) { return false; }
    }

    function toggleFullscreen(p) {
        if (!p || playerKind !== 'video') return false;
        try {
            if (p.isFullscreen && p.isFullscreen()) p.exitFullscreen();
            else if (p.requestFullscreen) p.requestFullscreen();
            return true;
        } catch (e) { return false; }
    }

    function shouldHandleGlobalKey(e) {
        if (e.defaultPrevented) return false;
        if (e.ctrlKey || e.metaKey || e.altKey) return false;
        if (editableKeyTarget(e)) return false;
        if (isPlayerInternalTarget(e.target)) return false;
        return true;
    }

    function bindEvents() {
        ['pointermove', 'mousedown', 'touchstart', 'keydown'].forEach(function (name) {
            document.addEventListener(name, revealChrome, { passive: true });
        });
        document.addEventListener('keydown', function (e) {
            if (editableKeyTarget(e)) return;
            if (e.key === 'Escape' && focusMode) {
                e.preventDefault();
                setFocusMode(false);
                return;
            }
            if ((e.key === 'i' || e.key === 'I') && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                setFocusMode(!focusMode);
                return;
            }
            var key = e.key;
            var lower = typeof key === 'string' ? key.toLowerCase() : key;
            var isSeekKey = key === 'ArrowLeft' || key === 'ArrowRight';
            // Live TV/Radio: block seek keys even inside video.js so the player
            // never tries to seek a non-seekable stream.
            if (isSeekKey && !seekable) {
                if (!e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !editableKeyTarget(e)) {
                    e.preventDefault();
                }
                return;
            }

            // F toggles fullscreen globally (video.js does not bind it by default).
            if (lower === 'f') {
                if (!e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !editableKeyTarget(e)) {
                    var fp = findPlayer();
                    if (toggleFullscreen(fp)) e.preventDefault();
                }
                return;
            }

            // M/K are not handled by Video.js core by default; handle them globally
            // (including when focus is inside the player controls) except typing targets.
            if (lower === 'm' || lower === 'k') {
                if (!e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !editableKeyTarget(e)) {
                    var kp = findPlayer();
                    if (lower === 'm') {
                        if (toggleMute(kp)) e.preventDefault();
                    } else {
                        if (togglePlay(kp)) e.preventDefault();
                    }
                }
                return;
            }

            // Video.js already handles Space/arrows when focus is inside the player.
            // Handle them globally only when focus is outside the player.
            if (!shouldHandleGlobalKey(e)) return;
            var p = findPlayer();
            if (key === ' ') {
                if (interactiveControlTarget(e)) return; // keep native button/link activation
                if (togglePlay(p)) e.preventDefault();
                return;
            }
            if (key === 'ArrowLeft') {
                if (seekBy(p, -SEEK_STEP)) e.preventDefault();
                return;
            }
            if (key === 'ArrowRight') {
                if (seekBy(p, SEEK_STEP)) e.preventDefault();
                return;
            }
            if (key === 'ArrowUp') {
                if (adjustVolume(p, VOLUME_STEP)) e.preventDefault();
                return;
            }
            if (key === 'ArrowDown') {
                if (adjustVolume(p, -VOLUME_STEP)) e.preventDefault();
            }
        });

        var wrapper = host.querySelector('.video-wrapper') || host;
        if (wrapper) {
            wrapper.addEventListener('wheel', function (e) {
                if (!e || e.ctrlKey) return;
                if (e.target && e.target.closest && e.target.closest('.vjs-volume-panel, input, select, textarea')) return;
                // Only hijack wheel when the pointer is over the actual player area.
                if (e.target && e.target.closest && !e.target.closest('.video-wrapper, .video-js, .vjs-tech, .audio-container')) return;
                var p = findPlayer();
                if (!p) return;
                var delta = e.deltaY < 0 ? VOLUME_STEP : -VOLUME_STEP;
                if (adjustVolume(p, delta)) {
                    e.preventDefault();
                    revealChrome();
                }
            }, { passive: false });
        }
    }

    function createAmbient() {
        ambientLayer = document.createElement('div');
        ambientLayer.className = 'ewtv-ambient-layer';
        ambientLayer.setAttribute('aria-hidden', 'true');
        host.insertBefore(ambientLayer, host.firstChild);
    }

    function setCardImage(img, url) {
        if (!img) return;
        var value = String(url || '').trim();
        if (!value) {
            img.removeAttribute('src');
            img.style.display = 'none';
            return;
        }
        img.style.display = '';
        img.onerror = function () { img.style.display = 'none'; };
        if (img.getAttribute('src') !== value) img.setAttribute('src', value);
    }

    function createCards() {
        nowCard = document.createElement('div');
        nowCard.className = 'ewtv-player-card ewtv-now-card';
        nowCard.setAttribute('aria-live', 'polite');
        nowCard.innerHTML = '<img alt="" /><div class="ewtv-now-copy">' +
            '<div class="ewtv-now-title"></div><div class="ewtv-now-subtitle"></div></div>';
        host.appendChild(nowCard);

        nextCard = document.createElement('div');
        nextCard.className = 'ewtv-player-card ewtv-next-card';
        nextCard.setAttribute('role', 'dialog');
        nextCard.innerHTML = '<div class="ewtv-next-head"><img class="ewtv-next-art" alt="" />' +
            '<div class="ewtv-next-copy"><div class="ewtv-next-label"></div>' +
            '<div class="ewtv-next-title"></div><div class="ewtv-next-subtitle"></div></div></div>' +
            '<div class="ewtv-next-actions"><button type="button" class="ewtv-next-action"></button>' +
            '<button type="button" class="ewtv-next-dismiss" aria-label="Dismiss">\u00d7</button></div>' +
            '<div class="ewtv-next-progress"><span></span></div>';
        nextCard.querySelector('.ewtv-next-action').addEventListener('click', function () {
            var fn = nextAction;
            hideNextUp();
            if (typeof fn === 'function') fn();
        });
        nextCard.querySelector('.ewtv-next-dismiss').addEventListener('click', hideNextUp);
        host.appendChild(nextCard);

        switchingCard = document.createElement('div');
        switchingCard.className = 'ewtv-player-card ewtv-switching';
        switchingCard.setAttribute('role', 'status');
        host.appendChild(switchingCard);
    }

    var nowTimer = null;

    function showNowPlaying(info) {
        info = info || {};
        if (!nowCard) return;
        if (nowTimer) { window.clearTimeout(nowTimer); nowTimer = null; }
        setArtwork(info.art || '');
        setTitle(info.title, info.subtitle);
        setCardImage(nowCard.querySelector('img'), info.art);
        nowCard.querySelector('.ewtv-now-title').textContent = String(info.title || '');
        var sub = nowCard.querySelector('.ewtv-now-subtitle');
        sub.textContent = String(info.subtitle || '');
        sub.style.display = info.subtitle ? '' : 'none';
        nowCard.classList.add('visible');
        var ms = Math.max(1500, Number(info.durationMs) || 4000);
        nowTimer = window.setTimeout(hideNowPlaying, ms);
    }

    function hideNowPlaying() {
        if (nowTimer) { window.clearTimeout(nowTimer); nowTimer = null; }
        if (nowCard) nowCard.classList.remove('visible');
    }

    function showSwitching(label) {
        if (!switchingCard) return;
        if (switchingTimer) window.clearTimeout(switchingTimer);
        switchingCard.textContent = String(label || t('play_switching', 'Switching...'));
        switchingCard.classList.add('visible');
        switchingTimer = window.setTimeout(hideSwitching, 8000);
    }

    function hideSwitching() {
        if (switchingTimer) { window.clearTimeout(switchingTimer); switchingTimer = null; }
        if (switchingCard) switchingCard.classList.remove('visible');
    }

    function hideNextUp() {
        if (nextTimer) { window.clearTimeout(nextTimer); nextTimer = null; }
        nextAction = null;
        if (nextCard) nextCard.classList.remove('visible');
    }

    function setArtwork(url) {
        var value = String(url || '').trim().replace(/["'\\\n\r]/g, '');
        host.style.setProperty('--ewtv-player-art', value ? 'url("' + value + '")' : 'none');
        host.setAttribute('data-player-art', value || '');
    }

    function setTitle(title, subtitle) {
        host.setAttribute('data-player-title', String(title || ''));
        host.setAttribute('data-player-subtitle', String(subtitle || ''));
    }

    function showNextUp(info) {
        info = info || {};
        if (!nextCard) return;
        hideNextUp();
        setArtwork(info.art || '');
        setCardImage(nextCard.querySelector('.ewtv-next-art'), info.art);
        nextCard.querySelector('.ewtv-next-label').textContent = t('play_next_up', 'Up next');
        nextCard.querySelector('.ewtv-next-title').textContent = String(info.title || '');
        nextCard.querySelector('.ewtv-next-subtitle').textContent = String(info.subtitle || '');
        nextCard.querySelector('.ewtv-next-title').style.display = info.title ? '' : 'none';
        nextCard.querySelector('.ewtv-next-subtitle').style.display = info.subtitle ? '' : 'none';
        nextCard.querySelector('.ewtv-next-action').textContent =
            t('play_next_episode', 'Next episode');
        nextAction = typeof info.onAction === 'function' ? info.onAction : null;
        nextCard.classList.add('visible');

        var ms = Math.max(1500, Number(info.countdownMs) || 5000);
        var bar = nextCard.querySelector('.ewtv-next-progress span');
        bar.style.animation = 'none';
        void bar.offsetWidth;
        bar.style.animation = 'ewtv-next-countdown ' + ms + 'ms linear forwards';
        nextTimer = window.setTimeout(function () {
            var fn = nextAction;
            hideNextUp();
            if (typeof fn === 'function') fn();
        }, ms);
    }

    function syncQueueState() {
        var mobile = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
        var expanded = sidebar ? (mobile ? sidebar.classList.contains('show-mobile')
            : !sidebar.classList.contains('collapsed')) : false;
        queueOpen = !!expanded;
        host.classList.toggle('ewtv-queue-open', queueOpen && focusMode);
        // Native sidebar handlers toggle toolbar.hidden; in focus mode keep the
        // toolbar in layout so idle-chrome opacity (not display:none) controls it.
        if (focusMode && toolbar) toolbar.classList.remove('hidden');
        return queueOpen;
    }

    function toggleQueue(force) {
        var mobile = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
        var expanded = false;
        if (sidebar) {
            expanded = mobile ? sidebar.classList.contains('show-mobile')
                : !sidebar.classList.contains('collapsed');
        }
        var next = (force === undefined) ? !expanded : !!force;
        if (sidebar) {
            if (mobile) {
                sidebar.classList.toggle('show-mobile', next);
            } else {
                sidebar.classList.toggle('collapsed', !next);
            }
            // Keep toolbar in sync with sidebar visibility (mirrors native toggles).
            // In focus mode the toolbar stays hidden; the queue overlay owns space.
            if (toolbar && !focusMode) {
                var nowExpanded = mobile ? sidebar.classList.contains('show-mobile')
                    : !sidebar.classList.contains('collapsed');
                toolbar.classList.toggle('hidden', !nowExpanded);
            }
        }
        syncQueueState();
        revealChrome();
        return queueOpen;
    }

    function init() {
        createAmbient();
        createCards();
        createButtons();
        updateLabels();
        bindEvents();
        var queueBtn = document.getElementById('queueBtn');
        if (queueBtn) {
            queueBtn.addEventListener('click', function () { toggleQueue(); });
        }
        var toggleSidebarBtn = document.getElementById('toggleSidebar');
        if (toggleSidebarBtn && sidebar) {
            toggleSidebarBtn.addEventListener('click', function () {
                // Native page handlers toggle sidebar classes first; sync queue/focus
                // state afterwards so CSS/JS do not fight the user's toggle.
                window.setTimeout(syncQueueState, 0);
            });
            if (typeof MutationObserver !== 'undefined') {
                new MutationObserver(function () { syncQueueState(); })
                    .observe(sidebar, { attributes: true, attributeFilter: ['class'] });
            }
        }
        syncQueueState();
        if (readSaved()) setFocusMode(true, false);
    }

    window.PlayerImmersive = {
        setArtwork: setArtwork,
        setTitle: setTitle,
        setFocusMode: setFocusMode,
        isFocusMode: function () { return focusMode; },
        showNowPlaying: showNowPlaying,
        hideNowPlaying: hideNowPlaying,
        showSwitching: showSwitching,
        hideSwitching: hideSwitching,
        showNextUp: showNextUp,
        hideNextUp: hideNextUp,
        toggleQueue: toggleQueue,
        module: moduleName
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
}());

