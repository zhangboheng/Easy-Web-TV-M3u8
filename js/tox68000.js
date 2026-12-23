// Sharp X68000 Page JavaScript - WebX68k (px68k-libretro WebAssembly port,
// GPL-2.0 by URARA-works), embedded by hotlink to the official web app at
// https://uraraworks.github.io/WebX68k/. This host bundles no ROMs, BIOS or
// disk images: the upstream app serves its own IPLROM/Human68k system disk,
// and users load their own legally obtained .xdf/.d88/.img software disks
// inside the emulator's own UI. No disk image is uploaded.
// The upstream worker does not require SharedArrayBuffer, so a plain
// cross-origin iframe is sufficient (no cross-origin isolation needed).

var X68000_BASE = 'https://uraraworks.github.io/WebX68k/';

function $(id) { return document.getElementById(id); }

var x68000Player = HotlinkPlayer.createPlayer({
    frameId: 'x68000Frame',
    overlayId: 'loadingOverlay',
    url: X68000_BASE,
    newTabUrl: X68000_BASE
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'Sharp X68000');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playX68000() {
    if (!document.getElementById('x68000Frame')) return;
    showPlayer('Sharp X68000');
    x68000Player.start();
}

function stopPlayback() {
    x68000Player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_x68000_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

document.getElementById('demoOpenBtn').addEventListener('click', playX68000);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = X68000_BASE;
})();

document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=computer';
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
    var frame = document.getElementById('x68000Frame');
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
