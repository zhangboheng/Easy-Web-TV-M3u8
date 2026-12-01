// PICO-8 Page JavaScript - featured web builds played via each author's
// official host (itch.io embeds etc). PICO-8 itself is a paid, closed-source
// fantasy console by Lexaloffle and is NOT bundled here; see the About panel.

// Featured games - every entry verified reachable and iframe-friendly.
// "page"  = the author's store/info page (also used as Open Standalone)
// "embed" = itch.io's official embed widget for that upload (bypasses the
//           itch.zone hotlink protection; widget wraps the real play frame)
var PRESETS = [
    {
        name: 'POOM',
        desc: 'DOOM demake - freds72 & Paranoid Cactus (free, itch.io)',
        page: 'https://freds72.itch.io/poom',
        embed: 'https://itch.io/embed-upload/7204900?color=333333'
    },
    {
        name: 'Dank Tomb',
        desc: 'Dungeon crawler - Jakub Wasilewski (free, itch.io)',
        page: 'https://krajzeg.itch.io/dank-tomb',
        embed: 'https://itch.io/embed-upload/553564?color=333333'
    },
    {
        name: 'Ascent',
        desc: 'Platformer - Johan Peitz (free, itch.io)',
        page: 'https://johanpeitz.itch.io/ascent',
        embed: 'https://itch.io/embed-upload/6414077?color=333333'
    },
    {
        name: 'PICO Sonic',
        desc: 'Sonic-style platformer - komehara (free, itch.io)',
        page: 'https://komehara.itch.io/pico-sonic',
        embed: 'https://itch.io/embed-upload/3206704?color=333333'
    },
    {
        name: 'Manbomber',
        desc: '1-4 player bomber - fresh-d (free, itch.io)',
        page: 'https://fresh-d.itch.io/manbomber',
        embed: 'https://itch.io/embed-upload/3193778?color=333333'
    }
];

// Internationalization (same language set as towasm4.js)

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
var TAB_BOXES = { preset: 'presetBox', url: 'urlBox', file: 'uploadBox' };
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

// ---- preset list -------------------------------------------------------
function buildPresetList() {
    var list = $('presetList');
    if (!list) return;
    list.innerHTML = '';
    PRESETS.forEach(function (p, idx) {
        var item = document.createElement('div');
        item.className = 'preset-item';
        var icon = document.createElement('i');
        icon.className = 'fas fa-gamepad pi-icon';
        var textWrap = document.createElement('div');
        textWrap.className = 'pi-text';
        var name = document.createElement('div');
        name.className = 'pi-name';
        name.textContent = p.name;
        var desc = document.createElement('div');
        desc.className = 'pi-desc';
        desc.textContent = p.desc;
        textWrap.appendChild(name);
        textWrap.appendChild(desc);
        item.appendChild(icon);
        item.appendChild(textWrap);
        item.addEventListener('click', function () { playPreset(idx); });
        list.appendChild(item);
    });
}

function playPreset(idx) {
    var p = PRESETS[idx];
    if (!p) return;
    playUrl(p.embed, p.name, p.page);
}

// ---- player ------------------------------------------------------------
var currentPicoUrl = '';
var currentPicoTabUrl = '';
var player = HotlinkPlayer.createPlayer({
    frameId: 'picoFrame', overlayId: 'loadingOverlay',
    url: function () { return currentPicoUrl; },
    newTabUrl: function () { return currentPicoTabUrl || currentPicoUrl; }
});

function playUrl(url, title, tabUrl) {
    if (!document.getElementById('picoFrame')) return;
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_pico8_playing', title || 'PICO-8');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
    currentPicoUrl = url;
    currentPicoTabUrl = tabUrl || url;
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_pico8_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// itch.io game page -> official embed widget URL (bypasses itch.zone
// hotlink protection by loading through itch.io's own embed-upload page)
function resolveItchEmbed(pageUrl, callback) {
    if (location.protocol === 'file:') { callback(null, t('game_pico8_file_protocol_hint')); return; }
    fetch(pageUrl)
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (html) {
            var m = html.match(/html-classic\.itch\.zone\/html\/(\d+)/);
            callback(m ? 'https://itch.io/embed-upload/' + m[1] + '?color=333333' : null,
                     m ? null : t('game_pico8_load_failed'));
        })
        .catch(function () { callback(null, t('game_pico8_load_failed')); });
}

// ---- URL tab -----------------------------------------------------------
document.getElementById('urlLoadBtn').addEventListener('click', function () {
    var input = document.getElementById('buildUrlInput');
    var url = (input.value || '').trim();
    if (!url) return;
    var errBox = document.getElementById('urlLoadError');
    if (errBox) errBox.classList.add('hidden');
    // itch.io game page: resolve the official play URL first
    if (/^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+\/?$/i.test(url)) {
        showToast('itch.io ...');
        resolveItchEmbed(url, function (embedUrl, err) {
            if (embedUrl) { playUrl(embedUrl, url.split('/').pop(), url); }
            else { showToast(err || t('game_pico8_load_failed')); }
        });
        return;
    }
    playUrl(url, '');
});

// ---- file tab ----------------------------------------------------------
document.getElementById('uploadBtn').addEventListener('click', function () {
    document.getElementById('buildInput').click();
});
document.getElementById('buildInput').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) { showToast(t('game_pico8_invalid_file')); return; }
    // Single-file HTML export only: render it into the iframe via blob URL.
    // (Multi-file PICO-8 exports reference js/png assets -> use URL tab.)
    var reader = new FileReader();
    reader.onload = function () {
        playUrl(URL.createObjectURL(new Blob([reader.result], { type: 'text/html' })), file.name);
    };
    reader.readAsText(file);
});

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=fantasy';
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
    var frame = document.getElementById('picoFrame');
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
buildPresetList();
