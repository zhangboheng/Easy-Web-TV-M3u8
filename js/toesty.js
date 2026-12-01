// Atari ST Page JavaScript - EstyJS (GPL-2.0-or-later) embedded by hotlink to the
// official web app at https://kaiec.github.io/EstyJS/. No ROMs or disk images are
// bundled by this host: the open-source EmuTOS ROM is part of the upstream app,
// and .st/.sts floppy images are loaded inside the emulator's own UI.

var ESTY_HOME = 'https://kaiec.github.io/EstyJS/';

// Internationalization (8 languages, same key set as tork86.js)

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
    frameId: 'estyFrame', overlayId: 'loadingOverlay', url: ESTY_HOME, newTabUrl: ESTY_HOME
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'Atari ST');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playEsty() {
    if (!document.getElementById('estyFrame')) return;
    showPlayer('Atari ST');
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_esty_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- demo tab ----------------------------------------------------------
document.getElementById('demoOpenBtn').addEventListener('click', playEsty);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = ESTY_HOME;
})();

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    if (document.getElementById('playerSection').classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=computer';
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
    var frame = document.getElementById('estyFrame');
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
