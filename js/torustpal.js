// Legend of Sword and Fairy (DOS) page: rustpal hot-linked iframe plus the
// same cross-origin-isolation bootstrap used by the PS2 / Vita routes.
var RUSTPAL_BASE = '../xianjian/web/';
var RUSTPAL_UPSTREAM = 'https://madeye.github.io/Legend-of-Sword-and-Fairy/web/';

// The proxy path exists only while sw.js controls this page. Without it the
// iframe would 404 on static hosting, so use the upstream site until the
// isolation bootstrap below has a chance to install the service worker.
if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
    RUSTPAL_BASE = RUSTPAL_UPSTREAM;
}

// ---- cross-origin isolation bootstrap (rustpal page only) ---------------
// sw.js injects COOP/COEP for /routes/rustpal.html, which gives the hot-linked
// iframe the SharedArrayBuffer it needs. Reload once on first visit if the SW
// was not controlling the initial navigation.
HotlinkPlayer.ensureIsolated('rustpalIsoReload', '[rustpal]', '../sw.js');


function $(id) { return document.getElementById(id); }
function showToast(msg) {
    var toast = $('toast'); if (!toast) return;
    $('toastMessage').textContent = msg; toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { toast.classList.add('hidden'); }, 3000);
}
document.querySelectorAll('.upload-tab').forEach(function (el) {
    el.addEventListener('click', function () {
        document.querySelectorAll('.upload-tab').forEach(function (tab) { tab.classList.toggle('active', tab === el); });
    });
});
var player = HotlinkPlayer.createPlayer({
    frameId: 'rustpalFrame', overlayId: 'loadingOverlay',
    url: RUSTPAL_BASE, newTabUrl: RUSTPAL_UPSTREAM
});
function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_diablo_playing', title || 'Legend of Sword and Fairy');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}
function playRustpal() {
    if (!document.getElementById('rustpalFrame')) return;
    showPlayer('Legend of Sword and Fairy');
    player.start();
}
function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_rustpal_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}
document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = document.getElementById('rustpalFrame'); if (!frame) return;
    if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); }
    else if (frame.requestFullscreen) frame.requestFullscreen();
    else if (frame.webkitRequestFullscreen) frame.webkitRequestFullscreen();
});
document.getElementById('demoOpenBtn').addEventListener('click', playRustpal);
document.getElementById('demoOpenNewTab').href = RUSTPAL_UPSTREAM;
document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=recomp';
});
document.getElementById('resetBtn').addEventListener('click', stopPlayback);
document.getElementById('instructionsHeader').addEventListener('click', function () {
    document.getElementById('instructionsContent').classList.toggle('hidden');
    var icon = document.getElementById('instructionsToggle');
    if (icon) icon.style.transform = document.getElementById('instructionsContent').classList.contains('hidden') ? '' : 'rotate(180deg)';
});
applyI18n();
