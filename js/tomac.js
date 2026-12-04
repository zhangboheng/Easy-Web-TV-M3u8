// Classic Macintosh Page JavaScript - Infinite Mac (Apache 2.0) embedded by
// hotlink to the official web app at infinitemac.org. No ROMs and no software
// are bundled: the emulator boots System 7.1 from the Infinite Mac project
// inside the browser; nothing is uploaded anywhere.

var MAC_HOME = 'https://infinitemac.org/';
var MAC_BASE = 'https://infinitemac.org/embed';
var MAC_EMBED_URL = MAC_BASE + '?disk=System%207.1&infinite_hd=true';

// ---- cross-origin isolation bootstrap (mac page only) -------------------
// Run before createPlayer so no earlier exception can skip the SW reload.
HotlinkPlayer.ensureIsolated('macIsoReload', '[mac]', '../sw.js');

// Internationalization (8 languages, same key set as tops2.js)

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

document.querySelectorAll('.upload-tab').forEach(function (el) {
    el.addEventListener('click', function () {
        document.querySelectorAll('.upload-tab').forEach(function (tab) {
            tab.classList.toggle('active', tab === el);
        });
    });
});

// ---- player ------------------------------------------------------------
var player = HotlinkPlayer.createPlayer({
    frameId: 'macFrame', overlayId: 'loadingOverlay', url: MAC_EMBED_URL, newTabUrl: MAC_HOME
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || '');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playMac() {
    if (!document.getElementById('macFrame')) return;
    showPlayer('Classic Mac');
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_mac_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- demo tab ----------------------------------------------------------
document.getElementById('demoOpenBtn').addEventListener('click', playMac);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = MAC_HOME;
})();

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    if (document.getElementById('playerSection').classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=retropc';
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
document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = document.getElementById('macFrame');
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