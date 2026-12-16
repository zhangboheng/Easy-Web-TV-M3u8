// Nintendo 3DS Page JavaScript - GAEMBOY 3DS Web (GPL-3.0-or-later):
// Azahar compiled to WebAssembly with a WebGL2 worker renderer, embedded by
// hotlink to the author's official GitHub Pages build. No ROM, BIOS, firmware
// or keys are bundled; users import their own decrypted dumps or homebrew
// inside the emulator.
//
// The host page deliberately stays NON-isolated. The upstream page registers
// its own coi-sw.js and reloads once, which supplies COOP/COEP/CORP inside the
// iframe. Injecting those headers on this parent would block the cross-origin
// GitHub Pages document under COEP require-corp.

var GAEMBOY3DS_BASE = 'https://domenicogonnelli.github.io/gaemboy-3ds-web/';

function $(id) { return document.getElementById(id); }

var gaemboy3dsPlayer = HotlinkPlayer.createPlayer({
    frameId: 'gaemboy3dsFrame',
    overlayId: 'loadingOverlay',
    url: GAEMBOY3DS_BASE,
    newTabUrl: GAEMBOY3DS_BASE
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'Nintendo 3DS');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playGaemboy3ds() {
    if (!document.getElementById('gaemboy3dsFrame')) return;
    showPlayer('Nintendo 3DS');
    gaemboy3dsPlayer.start();
}

function stopPlayback() {
    gaemboy3dsPlayer.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_3ds_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

document.getElementById('demoOpenBtn').addEventListener('click', playGaemboy3ds);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = GAEMBOY3DS_BASE;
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
    var frame = document.getElementById('gaemboy3dsFrame');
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
