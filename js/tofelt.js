// Felt World Page JavaScript - Felt World (MIT) embedded by hotlink to the
// official static build at
// https://az9713.github.io/opus-5.5-open-world-game/feltworld/.
// No game code, textures, audio or assets are bundled by this host.

var FELT_HOME = 'https://az9713.github.io/opus-5.5-open-world-game/feltworld/';

// Internationalization (8 languages, same key set as toesty.js).

// ---- helpers -------------------------------------------------------------
function $(id) { return document.getElementById(id); }

function showToast(msg) {
    var toast = $('toast');
    if (!toast) return;
    $('toastMessage').textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { toast.classList.add('hidden'); }, 3000);
}

// ---- player --------------------------------------------------------------
var player = HotlinkPlayer.createPlayer({
    frameId: 'feltFrame', overlayId: 'loadingOverlay', url: FELT_HOME, newTabUrl: FELT_HOME
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'Felt World');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playFelt() {
    if (!document.getElementById('feltFrame')) return;
    showPlayer('Felt World');
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_feltworld_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- controls ------------------------------------------------------------
$('demoOpenBtn').addEventListener('click', playFelt);
(function () {
    var link = $('demoOpenNewTab');
    if (link) link.href = FELT_HOME;
})();

$('backBtn').addEventListener('click', function () {
    if ($('playerSection').classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=webgames';
});
$('resetBtn').addEventListener('click', stopPlayback);
$('fullscreenBtn').addEventListener('click', function () {
    var wrapper = $('feltWrapper');
    if (!wrapper) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (wrapper.requestFullscreen) wrapper.requestFullscreen();
});

document.addEventListener('fullscreenchange', function () {
    var icon = $('fullscreenBtn').querySelector('i');
    if (icon) icon.className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand';
});

(function () {
    var header = $('instructionsHeader');
    var toggle = $('instructionsToggle');
    if (!header || !toggle) return;
    header.addEventListener('click', function () {
        $('instructionsContent').classList.toggle('collapsed');
        toggle.classList.toggle('fa-chevron-up');
        toggle.classList.toggle('fa-chevron-down');
    });
})();

applyI18n();
