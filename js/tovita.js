// PS Vita Page JavaScript - vitaslop (MIT, by cretz) embedded by hotlink to
// the official web app. No games are bundled: users add their own legally
// dumped packages inside the emulator; nothing is uploaded anywhere.
// NOTE: the embedded app needs WebGPU/JSPI/SharedArrayBuffer/OPFS. A cross-
// origin iframe cannot get cross-origin isolation from the embedding page, so
// if SharedArrayBuffer is unavailable we surface a clear explanation with a
// one-click escape hatch: open the emulator in a dedicated top-level tab.

var VITA_BASE = 'https://cretz.github.io/vitaslop/';

// ---- cross-origin isolation bootstrap (vita page only) -----------------
// Run before createPlayer so no earlier exception can skip the SW reload.
HotlinkPlayer.ensureIsolated('vitaIsoReload', '[vita]', '../sw.js');

// Internationalization (8 languages, same key set as toj2me.js)

// ---- helpers -----------------------------------------------------------
function $(id) { return document.getElementById(id); }

function showToast(msg) {
    var toast = $('toast');
    if (!toast) return;
    $('toastMessage').textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { toast.classList.add('hidden'); }, 3000);
}

// ---- tab switching (single tab, kept for structural parity) -------------
document.querySelectorAll('.upload-tab').forEach(function (el) {
    el.addEventListener('click', function () {
        document.querySelectorAll('.upload-tab').forEach(function (tab) {
            tab.classList.toggle('active', tab === el);
        });
    });
});

// ---- player ------------------------------------------------------------
var player = HotlinkPlayer.createPlayer({
    frameId: 'vitaFrame', overlayId: 'loadingOverlay',
    url: VITA_BASE, newTabUrl: VITA_BASE
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'PS Vita');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playVita() {
    if (!document.getElementById('vitaFrame')) return;
    showPlayer('PS Vita');
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_vita_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- demo tab ----------------------------------------------------------
document.getElementById('demoOpenBtn').addEventListener('click', playVita);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = VITA_BASE;
})();

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=emulator';
});
document.getElementById('resetBtn').addEventListener('click', stopPlayback);

// ---- instructions toggle ----------------------------------------------
document.getElementById('instructionsHeader').addEventListener('click', function () {
    document.getElementById('instructionsContent').classList.toggle('hidden');
    var icon = document.getElementById('instructionsToggle');
    if (icon) {
        icon.style.transform = document.getElementById('instructionsContent').classList.contains('hidden') ? '' : 'rotate(180deg)';
    }
});

// ---- fullscreen --------------------------------------------------------
// The upstream app does not ship its own fullscreen control, so the host
// page requests fullscreen on the iframe itself (allowed via allowfullscreen).
document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = document.getElementById('vitaFrame');
    if (!frame) return;
    if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
    } else if (frame.requestFullscreen) {
        frame.requestFullscreen();
    } else if (frame.webkitRequestFullscreen) {
        frame.webkitRequestFullscreen();
    }
});

// ---- init --------------------------------------------------------------
applyI18n();

