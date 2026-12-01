// Casa de Gemas page controller - hot-linked official static build.
// No game code or assets are bundled by this host.

var CASA_HOME = 'https://deepujain.github.io/casadegema/';


// ---- helpers
function $(id) { return document.getElementById(id); }
function showToast(msg) { var toast = $('toast'); if (!toast) return; $('toastMessage').textContent = msg; toast.classList.remove('hidden'); clearTimeout(showToast._timer); showToast._timer = setTimeout(function () { toast.classList.add('hidden'); }, 3000); }
var player = HotlinkPlayer.createPlayer({
    frameId: 'casaFrame', overlayId: 'loadingOverlay', url: CASA_HOME, newTabUrl: CASA_HOME
});
function showPlayer() { $('uploadSection').classList.add('hidden'); $('playerSection').classList.add('active'); gameI18nSetText($('pageTitle'), 'game_palm_playing', 'Casa de Gemas'); $('resetBtn').style.display = ''; $('fullscreenBtn').style.display = ''; }
function playGame() { if (!$('casaFrame')) return; showPlayer(); player.start(); }
function stopPlayback() { player.stop(); $('playerSection').classList.remove('active'); $('uploadSection').classList.remove('hidden'); gameI18nSetText($('pageTitle'), 'game_casa_page_title'); $('resetBtn').style.display = 'none'; $('fullscreenBtn').style.display = 'none'; }
$('demoOpenBtn').addEventListener('click', playGame);
(function () { var link = $('demoOpenNewTab'); if (link) link.href = CASA_HOME; })();
$('backBtn').addEventListener('click', function () { if ($('playerSection').classList.contains('active')) { stopPlayback(); return; } window.location.href = '../routes/game.html?category=webgames'; });
$('resetBtn').addEventListener('click', stopPlayback);
$('fullscreenBtn').addEventListener('click', function () { var wrapper = $('casaWrapper'); if (!wrapper) return; if (document.fullscreenElement) document.exitFullscreen(); else if (wrapper.requestFullscreen) wrapper.requestFullscreen(); });
document.addEventListener('fullscreenchange', function () { var icon = $('fullscreenBtn').querySelector('i'); if (icon) icon.className = document.fullscreenElement ? 'fas fa-compress' : 'fas fa-expand'; });
(function () { var header = $('instructionsHeader'); var toggle = $('instructionsToggle'); if (!header || !toggle) return; header.addEventListener('click', function () { $('instructionsContent').classList.toggle('collapsed'); toggle.classList.toggle('fa-chevron-up'); toggle.classList.toggle('fa-chevron-down'); }); })();
applyI18n();
