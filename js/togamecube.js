// GameCube Page JavaScript - gamecube-webgpu (Dolphin WebAssembly port,
// GPL-2.0-or-later by alishobeiri), embedded by hotlink to the author's official
// hosted web app. No ROMs, BIOS or commercial games are bundled here: the
// upstream site ships three free homebrew titles and lets users open their own
// legally dumped disc images locally; nothing is uploaded.
//
// The host page is cross-origin isolated via sw.js (ISO_PATHS) and the iframe
// uses `credentialless` + `cross-origin-isolated`, matching the PS Vita / PS2
// pattern: a cross-origin iframe cannot inherit isolation from a non-isolated
// parent, and without SharedArrayBuffer the upstream Dolphin core hangs on
// "Loading the emulator core…". `credentialless` also exempts the upstream
// CORP: same-origin document from the parent's COEP: require-corp check.

var GAMECUBE_BASE = 'https://gamecube.alishobeiri.com/';

// Run before createPlayer so no earlier exception can skip the SW reload.
HotlinkPlayer.ensureIsolated('gamecubeIsoReload', '[gamecube]', '../sw.js');

function $(id) { return document.getElementById(id); }

var gamecubePlayer = HotlinkPlayer.createPlayer({
    frameId: 'gamecubeFrame',
    overlayId: 'loadingOverlay',
    url: GAMECUBE_BASE,
    newTabUrl: GAMECUBE_BASE
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'GameCube');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playGamecube() {
    if (!document.getElementById('gamecubeFrame')) return;
    showPlayer('GameCube');
    gamecubePlayer.start();
}

function stopPlayback() {
    gamecubePlayer.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_gamecube_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

document.getElementById('demoOpenBtn').addEventListener('click', playGamecube);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = GAMECUBE_BASE;
})();

document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=emulator';
});
document.getElementById('resetBtn').addEventListener('click', stopPlayback);

(function () {
    var header = document.getElementById('instructionsHeader');
    var content = document.getElementById('instructionsContent');
    if (!header || !content) return;
    header.addEventListener('click', function () {
        content.classList.toggle('hidden');
        var icon = document.getElementById('instructionsToggle');
        if (icon) {
            icon.style.transform = content.classList.contains('hidden') ? '' : 'rotate(180deg)';
        }
    });
})();

document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = document.getElementById('gamecubeFrame');
    if (!frame) return;
    if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
    } else if (frame.requestFullscreen) {
        frame.requestFullscreen();
    } else if (frame.webkitRequestFullscreen) {
        frame.webkitRequestFullscreen();
    }
});

applyI18n();
