// Neo Geo Page JavaScript - Neo-Geo Web Port (GPL-3.0-or-later):
// EmulatorJS 4.2.3 + a pinned FBNeo WebAssembly core, embedded by hotlink to
// the author's official GitHub Pages static app. No ROM, BIOS or preview files
// are bundled here: users link their own legally obtained ROM ZIPs and
// neogeo.zip inside the upstream local library manager.
//
// The host page deliberately stays NON-isolated. Upstream runs the legacy
// no-threads FBNeo core, so neither COOP/COEP nor SharedArrayBuffer is needed.

var NEOGEO_BASE = 'https://alial-ojeely.github.io/Neo-Geo-Web/';

function $(id) { return document.getElementById(id); }

var neogeoPlayer = HotlinkPlayer.createPlayer({
    frameId: 'neogeoFrame',
    overlayId: 'loadingOverlay',
    url: NEOGEO_BASE,
    newTabUrl: NEOGEO_BASE
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'Neo Geo');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playNeogeo() {
    if (!document.getElementById('neogeoFrame')) return;
    showPlayer('Neo Geo');
    neogeoPlayer.start();
}

function stopPlayback() {
    neogeoPlayer.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_neogeo_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

document.getElementById('demoOpenBtn').addEventListener('click', playNeogeo);
(function () {
    var link = document.getElementById('demoOpenNewTab');
    if (link) link.href = NEOGEO_BASE;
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
    var frame = document.getElementById('neogeoFrame');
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
