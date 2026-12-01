// J2ME Page JavaScript - J2meJS (GPL-2.0, by Rosabis) embedded by hotlink
// to the official GitHub Pages demo. The demo launcher and CORS-enabled jar
// URLs both run inside the same iframe; local files are chosen inside the
// official player's own installer. No jar files are bundled.

var J2ME_BASE = 'https://rosabis.github.io/J2meJS/java/';

// Internationalization (8 languages, same key set as tomsx.js)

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

// ---- tab switching -----------------------------------------------------
var TAB_BOXES = { demo: 'demoBox', url: 'urlBox', file: 'uploadBox' };
function switchTab(tab) {
    document.querySelectorAll('.upload-tab').forEach(function (el) {
        el.classList.toggle('active', el.getAttribute('data-tab') === tab);
    });
    Object.keys(TAB_BOXES).forEach(function (key) {
        var box = $(TAB_BOXES[key]);
        if (box) box.classList.toggle('hidden', key !== tab);
    });
}
document.querySelectorAll('.upload-tab').forEach(function (el) {
    el.addEventListener('click', function () { switchTab(el.getAttribute('data-tab')); });
});

// ---- demo tab ----------------------------------------------------------
document.getElementById('demoOpenBtn').addEventListener('click', playDemo);

// ---- player ------------------------------------------------------------
var currentJ2meUrl = '';
var player = HotlinkPlayer.createPlayer({
    frameId: 'j2meFrame', overlayId: 'loadingOverlay',
    url: function () { return currentJ2meUrl; },
    newTabUrl: function () { return J2ME_BASE; }
});

function showPlayer(title, titleKey) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing',
        titleKey ? null : (title || 'J2ME'), titleKey);
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playJar(jarUrl, title) {
    if (!document.getElementById('j2meFrame')) return;
    showPlayer(title);
    // J2meJS loads jars with XHR from its own origin. Only CORS-enabled
    // http(s) URLs can be passed here; a parent-origin blob: URL would be
    // resolved as a relative path inside rosabis.github.io and fail.
    currentJ2meUrl = J2ME_BASE + 'main.html?jars=' + encodeURIComponent(jarUrl);
    player.start();
}

function playDemo() {
    if (!document.getElementById('j2meFrame')) return;
    showPlayer(null, 'game_j2me_demo_title');
    currentJ2meUrl = J2ME_BASE;
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_j2me_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- URL tab -----------------------------------------------------------
document.getElementById('urlLoadBtn').addEventListener('click', function () {
    var input = document.getElementById('jarUrlInput');
    var url = (input.value || '').trim();
    if (!url) return;
    var errBox = document.getElementById('urlLoadError');
    if (errBox) errBox.classList.add('hidden');
    if (!/\.jar(\?|$)/i.test(url)) { showToast(t('game_j2me_invalid_file')); return; }
    playJar(url, url.split('/').pop() || '');
});

// ---- local install tab -------------------------------------------------
// A parent-origin blob: URL cannot be fetched by the cross-origin J2meJS
// iframe. Open the official demo instead; its own installer reads the user's
// file locally and keeps it in the iframe's browser storage.
document.getElementById('uploadBtn').addEventListener('click', playDemo);

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=mobile';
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
// The upstream app does not ship its own fullscreen control, so the host
// page requests fullscreen on the iframe itself (allowed via allowfullscreen).
document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = document.getElementById('j2meFrame');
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
