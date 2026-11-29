// Game Play Page JS - Native JavaScript (No jQuery)
//
// Shell for the four locally bundled gamebox games (reached from the Games
// catalogue as ../catalogues/gameplay.html?game=<key>). The iframe lifecycle
// (loading overlay, slow-load hint, stalled fallback + retry) is delegated to
// js/hotlink-player.js so this page behaves exactly like the other players.
// An unknown/missing ?game= shows an explicit error instead of silently
// launching the first game in the list (v8.6.x).

var GAMEPLAY_REGISTRY = {
    'square-obstacles': {
        name: 'Square Obstacles',
        category: 'arcade',
        url: '../gamebox/ball/gameball.html'
    },
    'pong': {
        name: 'Pong',
        category: 'classic',
        url: '../gamebox/bong/gamebong.html'
    },
    'breakout': {
        name: 'Breakout',
        category: 'arcade',
        url: '../gamebox/breakout/gamebreakout.html'
    },
    'tic-tac-toe': {
        name: 'Tic Tac Toe',
        category: 'puzzle',
        url: '../gamebox/tic-tac-toe/tic-tac-toe-game.html'
    }
};

// All shell copy comes from the shared 96-locale dictionary via player-i18n.
function t(key) { return (typeof pt === 'function') ? pt(key) : key; }
function applyI18n() {
    if (typeof applyPlayerI18n === 'function') applyPlayerI18n();
}

// Read ?game=<key>. No silent fallback: an unknown key must be reported.
// Stop at '&' and '#' so "?game=pong#x" still resolves.
function getGameKey() {
    var match = new RegExp('[?&]game=([^&#]*)').exec(window.location.search);
    if (!match) return '';
    try {
        return decodeURIComponent(match[1].replace(/\+/g, ' '));
    } catch (e) {
        return match[1];
    }
}

var gameKey = getGameKey();
var currentGame = Object.prototype.hasOwnProperty.call(GAMEPLAY_REGISTRY, gameKey) ? GAMEPLAY_REGISTRY[gameKey] : null;
var isValid = Boolean(currentGame);

// The shared helper owns the iframe lifecycle: overlay show/hide, the 15s
// "still loading" toast and the 30s stalled fallback with a Retry button.
var player = HotlinkPlayer.createPlayer({
    frameId: 'gameFrame',
    overlayId: 'loadingOverlay',
    url: function () { return currentGame ? currentGame.url : 'about:blank'; }
});

function setControlsEnabled(enabled) {
    ['restartBtn', 'fullscreenBtn'].forEach(function (id) {
        var btn = document.getElementById(id);
        if (btn) btn.disabled = !enabled;
    });
}

// Unknown/missing game key: keep the iframe blank, explain the problem and
// disable the controls instead of launching an unrelated game.
function showInvalidGame() {
    var overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        // No spinner for a permanent error: it would suggest the game is still
        // coming.
        var spinner = overlay.querySelector('.loading-spinner');
        if (spinner) spinner.style.display = 'none';
        var text = overlay.querySelector('.loading-text');
        if (text) {
            text.innerHTML = '<span>' + t('playInvalidGame') + '</span><small>' + t('playInvalidTip') + '</small>';
        }
        overlay.classList.remove('hidden');
    }
    var title = document.getElementById('gameTitle');
    if (title) title.textContent = t('playInvalidGame');
    var category = document.getElementById('gameCategory');
    if (category) category.textContent = '-';
    document.title = t('playInvalidGame') + ' - Easy Web TV';
    setControlsEnabled(false);
}

function applyGameInfo() {
    var title = document.getElementById('gameTitle');
    if (title) title.textContent = currentGame.name;
    var category = document.getElementById('gameCategory');
    if (category) category.textContent = currentGame.category;
    document.title = currentGame.name + ' - Easy Web TV';
}

// Fullscreen promises reject when the request is not granted (policy, no user
// gesture, exiting twice via Esc) - swallow those so the console stays clean;
// the fullscreenchange handler still reports the real state.
function requestFullscreen(element) {
    var request = element.requestFullscreen || element.webkitRequestFullscreen || element.msRequestFullscreen;
    if (!request) return null;
    var result = request.call(element);
    if (result && result.catch) result.catch(function() {});
    return result;
}

function exitFullscreen() {
    var exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if (!exit) return null;
    var result = exit.call(document);
    if (result && result.catch) result.catch(function() {});
    return result;
}

function isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
}

// Toggle fullscreen
function toggleFullscreen() {
    var container = document.getElementById('gameplayContainer');
    if (!container) return;
    if (!isFullscreen()) {
        requestFullscreen(container);
    } else {
        exitFullscreen();
    }
}

// Restart the current game: the shared player re-arms the overlay and reloads
// the same URL (about:blank first, so re-opening the same src always works).
function restartGame() {
    if (!isValid) return;
    player.start();
}

// Keep the button label/icon in sync with the real fullscreen state instead of
// guessing on click (Esc leaves fullscreen without going through this page).
function updateFullscreenButton() {
    var fullscreenBtn = document.getElementById('fullscreenBtn');
    if (!fullscreenBtn) return;
    var icon = fullscreenBtn.querySelector('i');
    var span = fullscreenBtn.querySelector('span');
    var active = isFullscreen();
    if (icon) {
        icon.classList.toggle('fa-compress', active);
        icon.classList.toggle('fa-expand', !active);
    }
    if (span) span.textContent = active ? t('exitFullscreen') : t('fullscreen');
    fullscreenBtn.title = active ? t('exitFullscreen') : t('fullscreen');
    fullscreenBtn.setAttribute('aria-label', fullscreenBtn.title);
    var container = document.getElementById('gameplayContainer');
    if (container) container.classList.toggle('fullscreen', active);
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Game Play Page Loaded ===');

    applyI18n();

    // Back button - go to the games page, Web Games view
    var backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../routes/game.html?category=webgames';
        });
    }

    // Home button - go to home page
    var homeBtn = document.getElementById('homeBtn');
    if (homeBtn) {
        homeBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }

    // Restart button
    var restartBtn = document.getElementById('restartBtn');
    if (restartBtn) {
        restartBtn.addEventListener('click', function() {
            restartGame();
        });
    }

    // Fullscreen button
    var fullscreenBtn = document.getElementById('fullscreenBtn');
    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', function() {
            toggleFullscreen();
        });
    }

    // Listen for fullscreen changes (including Esc)
    document.addEventListener('fullscreenchange', updateFullscreenButton);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
    document.addEventListener('msfullscreenchange', updateFullscreenButton);
    updateFullscreenButton();

    // Keyboard shortcuts (ignored while typing in a form control)
    document.addEventListener('keydown', function(e) {
        var tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        // The back/home controls are divs with role="button": Enter/Space must work.
        var role = e.target && e.target.getAttribute ? e.target.getAttribute('role') : null;
        if (role === 'button' && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            e.target.click();
            return;
        }
        // ESC - leave fullscreen
        if (e.key === 'Escape') {
            if (isFullscreen()) toggleFullscreen();
            return;
        }
        // R - restart
        if (e.key === 'r' || e.key === 'R') {
            restartGame();
            return;
        }
        // F - fullscreen
        if (e.key === 'f' || e.key === 'F') {
            toggleFullscreen();
        }
    });

    // Unknown or missing ?game= key: report it instead of launching game #1.
    if (!isValid) {
        showInvalidGame();
        return;
    }

    applyGameInfo();
    player.start();
});
