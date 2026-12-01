// Browser-port page JS - hot-linked, iframe-embedded classic games rebuilt to
// run natively in the browser from their decompiled / reimplemented source.
// Nothing is bundled here: the engine and game pages are hosted upstream and
// shown in an iframe. Each game credits its upstream project and makes clear
// whether the user must supply their own game data.

var BROWSER_PORTS = {
    legoisland: {
        name: 'LEGO Island',
        url: 'https://isle.pizza/',
        repo: 'https://github.com/isledecomp/isle',
        license: 'open-source decompilation (isledecomp)',
        noAssets: true
    }
};

var _params = new URLSearchParams(window.location.search);
var _key = _params.get('game');
var game = BROWSER_PORTS[_key] || null;

// Internationalization (8 languages, same key set as the other recomp pages).



// ---- helpers -----------------------------------------------------------
function $(id) { return document.getElementById(id); }

var player = HotlinkPlayer.createPlayer({
    frameId: 'bpFrame',
    url: function () { return game ? game.url : ''; },
    newTabUrl: function () { return game ? game.url : ''; }
});

function showPlayer(title) {
    $('uploadSection').classList.add('hidden');
    $('playerSection').classList.add('active');
    gameI18nSetText($('pageTitle'), 'game_palm_playing', title || '');
    $('resetBtn').style.display = '';
    $('fullscreenBtn').style.display = '';
}

function stopPlayback() {
    player.stop();
    $('playerSection').classList.remove('active');
    $('uploadSection').classList.remove('hidden');
    gameI18nSetText($('pageTitle'), 'game_browserport_page_title');
    $('resetBtn').style.display = 'none';
    $('fullscreenBtn').style.display = 'none';
}

function playGame() {
    if (!game) { gameI18nToast('game_browserport_invalid_game'); return; }
    if (!$('bpFrame')) return;
    showPlayer(game.name);
    player.start();
}

// ---- controls -----------------------------------------------------------
$('demoOpenBtn').addEventListener('click', playGame);
$('fullscreenBtn').addEventListener('click', function () {
    var frame = $('bpFrame');
    if (!frame) return;
    if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
    } else if (frame.requestFullscreen) {
        frame.requestFullscreen();
    } else if (frame.webkitRequestFullscreen) {
        frame.webkitRequestFullscreen();
    }
});
$('backBtn').addEventListener('click', function () {
    if ($('playerSection').classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=recomp';
});
$('resetBtn').addEventListener('click', stopPlayback);
$('instructionsHeader').addEventListener('click', function () {
    $('instructionsContent').classList.toggle('hidden');
    var icon = $('instructionsToggle');
    if (icon) {
        icon.style.transform = $('instructionsContent').classList.contains('hidden') ? '' : 'rotate(180deg)';
    }
});

applyI18n();
// ---- init ---------------------------------------------------------------
(function () {
    if (!game) {
        $('demoOpenBtn').disabled = true;
        gameI18nSetText($('demoTitle'), 'game_browserport_invalid_game');
        gameI18nToast('game_browserport_invalid_game');
        return;
    }
    var link = $('demoOpenNewTab');
    if (link) link.href = game.url;
})();

