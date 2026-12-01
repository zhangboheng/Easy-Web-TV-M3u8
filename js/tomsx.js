// MSX Page JavaScript - WebMSX emulator embedded by hotlink (author's
// stated use case: "Show MSX software running on any webpage").
// Presets are free/open homebrew ROMs loaded from their official GitHub
// releases; commercial ROMs are NOT included.

var WEBMSX_BASE = 'https://webmsx.org';


// Featured homebrew - every URL verified reachable with CORS (GitHub
// release assets). type: rom | disk | tape. machine: WebMSX MACHINE id.
var PRESETS = [
    {
        name: 'Nohzdyve',
        desc: 'MSX port of the Bandersnatch Easter-egg game - plainspooky (GPL-3.0)',
        type: 'rom',
        machine: '',
        url: 'https://github.com/plainspooky/nohzdyve/releases/download/v1.0/nohzdyve.rom'
    },
    {
        name: 'Go Penguin!',
        desc: 'MSX1 pixel-scroll platformer - albs-br (free release)',
        type: 'rom',
        machine: '',
        url: 'https://github.com/albs-br/penguin-platformer/releases/download/v.0.75.2/go-penguin.rom'
    },
    {
        name: 'Zeros Houkou R',
        desc: 'MSX turboR vertical shooter - suzuki-black (MIT)',
        type: 'rom',
        machine: 'tRJ',
        url: 'https://github.com/suzuki-black/ZeroNoHoukouR/releases/download/v0.4.8/ZeroNoHoukouR-v0.4.8.rom'
    }
];

// Internationalization (8 languages, same key set as topico8.js)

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
        icon.className = 'fas fa-microchip pi-icon';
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
    playMedia(p.url, p.name, p.type, p.machine);
}

// ---- player ------------------------------------------------------------
var currentMsxUrl = WEBMSX_BASE;
var player = HotlinkPlayer.createPlayer({
    frameId: 'msxFrame', overlayId: 'loadingOverlay',
    url: function () { return currentMsxUrl; },
    newTabUrl: function () { return WEBMSX_BASE; }
});

// Build a WebMSX launch URL: ROM= (cartridge short form), DISK=, TAPE=,
// optional MACHINE= (e.g. tRJ for Japanese turbo R).
function buildWebMsxUrl(mediaUrl, type, machine) {
    var param = type === 'disk' ? 'DISK' : type === 'tape' ? 'TAPE' : 'ROM';
    var url = WEBMSX_BASE + '?' + param + '=' + encodeURIComponent(mediaUrl);
    if (machine) url += '&MACHINE=' + encodeURIComponent(machine);
    return url;
}

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_palm_playing', title || 'MSX');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playMedia(mediaUrl, title, type, machine) {
    if (!document.getElementById('msxFrame')) return;
    showPlayer(title);
    currentMsxUrl = buildWebMsxUrl(mediaUrl, type, machine);
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_msx_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// Guess WebMSX media type from URL/file extension
function detectMediaType(name) {
    var n = (name || '').toLowerCase();
    if (/\.rom(\?|$)/.test(n) || /\.bin(\?|$)/.test(n)) return 'rom';
    if (/\.dsk(\?|$)/.test(n) || /\.zip(\?|$)/.test(n) || /\.gz(\?|$)/.test(n)) return 'disk';
    if (/\.cas(\?|$)/.test(n)) return 'tape';
    return null;
}

// ---- URL tab -----------------------------------------------------------
document.getElementById('urlLoadBtn').addEventListener('click', function () {
    var input = document.getElementById('mediaUrlInput');
    var url = (input.value || '').trim();
    if (!url) return;
    var errBox = document.getElementById('urlLoadError');
    if (errBox) errBox.classList.add('hidden');
    var type = detectMediaType(url);
    if (type) {
        playMedia(url, '', type, '');
        return;
    }
    // Unknown extension: use WebMSX AUTODETECT param
    showPlayer('MSX');
    currentMsxUrl = WEBMSX_BASE + '?AUTO=' + encodeURIComponent(url);
    player.start();
});

// ---- file tab ----------------------------------------------------------
document.getElementById('uploadBtn').addEventListener('click', function () {
    document.getElementById('mediaInput').click();
});
document.getElementById('mediaInput').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/\.(rom|bin|dsk|cas|zip|gz)$/i.test(file.name)) { showToast(t('game_msx_invalid_file')); return; }
    var type = detectMediaType(file.name);
    var objectUrl = URL.createObjectURL(file);
    playMedia(objectUrl, file.name, type || 'rom', '');
});

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=computer';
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
    var frame = document.getElementById('msxFrame');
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
