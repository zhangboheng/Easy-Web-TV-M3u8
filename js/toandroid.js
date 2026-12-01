// Android-x86 Page JavaScript - v86 (BSD-2-Clause) vendored in vendor/v86.
// This host bundles the emulator engine only. Android-x86 ISO/disk images and
// Google apps are not bundled; users bring their own lawful image.
'use strict';


// ---- helpers -----------------------------------------------------------

var V86_RUNTIME = '../vendor/v86/libv86.js';
var V86_WASM = '../vendor/v86/v86.wasm';

var emulator = null;
var bootConfig = null;
var isPaused = false;

function showToast(message) {
    var toast = document.getElementById('toast');
    var text = document.getElementById('toastMessage');
    if (!toast || !text) return;
    text.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function() { toast.classList.add('hidden'); }, 3200);
}

function setOverlay(visible) {
    var overlay = document.getElementById('loadingOverlay');
    if (overlay) overlay.classList.toggle('hidden', !visible);
}

function showPlayer(name) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('resetBtn').style.display = 'flex';
    document.getElementById('playerSection').classList.add('active');
    window.scrollTo(0, 0);
    showToast(t('game_android_playing') + name);
}

function backToUpload() {
    if (emulator) {
        try { emulator.destroy(); } catch (e) { /* already gone */ }
        emulator = null;
    }
    bootConfig = null;
    isPaused = false;
    document.getElementById('uploadSection').classList.remove('hidden');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('playerSection').classList.remove('active');
    setOverlay(false);
}

function detectMount(name, size) {
    var lower = String(name || '').toLowerCase();
    if (/\.iso$/.test(lower)) return 'cdrom';
    if (/\.(img|ima|dsk|vfd)$/.test(lower) && size <= 3 * 1024 * 1024) return 'fda';
    return 'hda';
}

function bootImage(buffer, mount, name) {
    if (buffer.byteLength < 512) {
        showToast(t('game_android_invalid_file'));
        setOverlay(false);
        return;
    }
    if (typeof V86 !== 'function') {
        showToast(t('game_android_no_emulator'));
        setOverlay(false);
        return;
    }
    if (emulator) {
        try { emulator.destroy(); } catch (e) { /* already gone */ }
        emulator = null;
    }
    bootConfig = { buffer: buffer, mount: mount, name: name };
    var opts = {
        wasm_path: V86_WASM,
        memory_size: 512 * 1024 * 1024,
        vga_memory_size: 8 * 1024 * 1024,
        screen_container: document.getElementById('screen_container'),
        bios: { url: '../vendor/v86/seabios.bin' },
        vga_bios: { url: '../vendor/v86/vgabios.bin' },
        autostart: true
    };
    var image = { buffer: buffer };
    if (mount === 'fda') opts.fda = image;
    else if (mount === 'cdrom') opts.cdrom = image;
    else opts.hda = image;
    setOverlay(true);
    try {
        emulator = new V86(opts);
        emulator.add_listener('emulator-ready', function() { setOverlay(false); });
        setTimeout(function() { setOverlay(false); }, 20000);
        showPlayer(name);
    } catch (err) {
        console.error('Android-x86 boot failed:', err);
        setOverlay(false);
        showToast(t('game_android_load_failed'));
        backToUpload();
    }
}

function loadFile(file) {
    if (!file) return;
    file.arrayBuffer().then(function(buf) {
        bootImage(buf, detectMount(file.name, file.size), file.name);
    }).catch(function(err) {
        console.error('Android-x86 image read failed:', err);
        showToast(t('game_android_load_failed'));
    });
}

function bindEvents() {
    document.getElementById('backBtn').addEventListener('click', function() {
        if (document.getElementById('playerSection').classList.contains('active')) {
            backToUpload();
            return;
        }
        window.location.href = '../routes/game.html?category=mobile';
    });
    document.getElementById('resetBtn').addEventListener('click', backToUpload);
    var input = document.getElementById('diskInput');
    document.getElementById('uploadBtn').addEventListener('click', function() { input.click(); });
    input.addEventListener('change', function() {
        loadFile(input.files && input.files[0]);
        input.value = '';
    });
    document.getElementById('urlLoadBtn').addEventListener('click', function() {
        var url = (document.getElementById('diskUrlInput').value || '').trim();
        if (!/^https?:\/\//i.test(url)) {
            showToast(t('game_android_url_fetch_failed'));
            return;
        }
        setOverlay(true);
        fetch(url).then(function(res) {
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return res.arrayBuffer();
        }).then(function(buf) {
            var name = url.split('/').pop().split('?')[0] || 'android-x86.img';
            bootImage(buf, detectMount(name, buf.byteLength), name);
        }).catch(function(err) {
            console.error('Android-x86 URL image failed:', err);
            setOverlay(false);
            showToast(t('game_android_url_fetch_error'));
        });
    });
    document.getElementById('pauseBtn').addEventListener('click', function() {
        if (!emulator) return;
        isPaused = !isPaused;
        try { if (isPaused) emulator.stop(); else emulator.run(); } catch (e) { /* ignore */ }
        var btn = document.getElementById('pauseBtn');
        var label = btn.querySelector('span[data-i18n]');
        if (label) label.textContent = isPaused ? t('game_android_resume') : t('game_android_pause');
        var icon = btn.querySelector('i');
        if (icon) icon.className = isPaused ? 'fas fa-play' : 'fas fa-pause';
    });
    document.getElementById('restartBtn').addEventListener('click', function() {
        if (bootConfig) bootImage(bootConfig.buffer, bootConfig.mount, bootConfig.name);
    });
    document.getElementById('fullscreenBtn').addEventListener('click', function() {
        var wrapper = document.getElementById('screenWrapper');
        if (!wrapper) return;
        if (document.fullscreenElement) document.exitFullscreen();
        else if (wrapper.requestFullscreen) wrapper.requestFullscreen();
    });
    if (location.protocol === 'file:') showToast(t('game_android_file_protocol_hint'));
}

document.addEventListener('DOMContentLoaded', function() {
    applyTranslations();
    bindEvents();
});
