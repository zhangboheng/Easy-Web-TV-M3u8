// Shared custom-background manager (v8.6.7).
// The uploaded image never leaves the device: it is decoded, downscaled and
// encoded to a small data URL, then stored in localStorage. Every page loads
// this script in <head> and sets --ewtv-background-image before first paint,
// so the same background covers the home shell and all module pages.
(function () {
    'use strict';

    var STORAGE_KEY = 'ewtv-background';
    var CSS_VAR = '--ewtv-background-image';
    var MAX_INPUT_BYTES = 20 * 1024 * 1024;
    var MAX_DATA_URL_CHARS = 1024 * 1024;
    var EDGES = [1920, 1600, 1280, 1024];
    var MIME_BY_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
    var ALLOWED = { 'image/jpeg': true, 'image/png': true, 'image/webp': true };
    var VALID_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

    function normalizeMime(file) {
        var mime = String(file.type || '').toLowerCase();
        if (ALLOWED[mime]) return mime;
        var ext = String(file.name || '').split('.').pop().toLowerCase();
        return MIME_BY_EXT[ext] || '';
    }

    function parseRecord(raw) {
        if (!raw) return null;
        try {
            var record = JSON.parse(raw);
            if (record && VALID_DATA_URL.test(record.dataUrl)) return record;
        } catch (e) { /* corrupt or foreign value */ }
        return null;
    }

    function readStored() {
        try {
            return parseRecord(window.localStorage.getItem(STORAGE_KEY));
        } catch (e) {
            return null;
        }
    }

    function apply(dataUrl) {
        var root = document.documentElement;
        if (!root) return;
        if (dataUrl && VALID_DATA_URL.test(dataUrl)) {
            root.style.setProperty(CSS_VAR, 'url("' + dataUrl + '")');
        } else {
            root.style.removeProperty(CSS_VAR);
        }
    }

    function load() {
        var record = readStored();
        apply(record ? record.dataUrl : null);
        return record;
    }

    function clear() {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch (e) { /* storage blocked */ }
        apply(null);
    }

    function loadImage(file) {
        return new Promise(function (resolve, reject) {
            var objectUrl = URL.createObjectURL(file);
            var image = new Image();
            image.onload = function () {
                URL.revokeObjectURL(objectUrl);
                resolve(image);
            };
            image.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('decode failed'));
            };
            image.src = objectUrl;
        });
    }

    function encode(image, edge, type, quality) {
        var width = image.naturalWidth || image.width;
        var height = image.naturalHeight || image.height;
        var scale = Math.min(1, edge / Math.max(width, height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        var context = canvas.getContext('2d');
        if (!context) return null;
        context.fillStyle = '#000009';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        var dataUrl = canvas.toDataURL(type, quality);
        // Older Safari silently falls back to PNG for WebP; skip that result
        // because PNG screenshots are far too large for localStorage.
        if (type === 'image/webp' && dataUrl.indexOf('data:image/webp;') !== 0) return null;
        return VALID_DATA_URL.test(dataUrl) && dataUrl.length <= MAX_DATA_URL_CHARS ? dataUrl : null;
    }

    function saveFile(file) {
        if (!file) return Promise.reject(new Error('no file'));
        var mime = normalizeMime(file);
        if (!ALLOWED[mime]) return Promise.reject(new Error('unsupported'));
        if (file.size > MAX_INPUT_BYTES) return Promise.reject(new Error('too large'));

        return loadImage(file).then(function (image) {
            var dataUrl = null;
            for (var i = 0; i < EDGES.length && !dataUrl; i += 1) {
                var formats = ['image/webp', 'image/jpeg'];
                for (var j = 0; j < formats.length && !dataUrl; j += 1) {
                    dataUrl = encode(image, EDGES[i], formats[j], 0.82);
                    if (!dataUrl) dataUrl = encode(image, EDGES[i], formats[j], 0.68);
                }
            }
            if (!dataUrl) throw new Error('too large');
            var record = {
                dataUrl: dataUrl,
                name: String(file.name || 'background'),
                mime: dataUrl.slice(5, dataUrl.indexOf(';')),
                bytes: dataUrl.length,
                updatedAt: Date.now()
            };
            try {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
            } catch (e) {
                throw new Error('storage blocked');
            }
            apply(dataUrl);
            return record;
        });
    }

    window.EwtvBackground = {
        STORAGE_KEY: STORAGE_KEY,
        CSS_VAR: CSS_VAR,
        init: load,
        apply: apply,
        clear: clear,
        getStored: readStored,
        saveFile: saveFile
    };

    load();
    window.addEventListener('storage', function (event) {
        // localStorage.clear() (Reset Everything) reports key === null. Treat
        // that as a removal too, otherwise another open tab keeps the old image.
        if (!event || event.key === null || event.key === STORAGE_KEY) {
            var record = event && event.key === STORAGE_KEY
                ? parseRecord(event.newValue)
                : null;
            apply(record ? record.dataUrl : null);
        }
    });
}());
