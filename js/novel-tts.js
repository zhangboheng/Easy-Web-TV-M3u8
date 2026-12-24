// Free read-aloud for novelplay.html using the browser's Web Speech API.
// No backend, no API key, no translation keys; UI labels are English.
(function () {
    'use strict';
    var SETTINGS_KEY = 'novelTtsSettings';
    var MAX_CHUNK = 100;       // chars per utterance (Chrome long-text safety)
    var KEEPALIVE_MS = 9000;   // Chrome desktop speech-stall workaround
    var FOLLOW_LOCK_MS = 2500; // pause auto-scroll while the user scrolls
    var ALLOWED_RATES = [0.75, 1, 1.25, 1.5, 2];

    var state = 'idle';        // idle | speaking | paused
    var seq = 0;               // generation guard for async speak callbacks
    var queue = [];
    var index = 0;
    var contentRoot = null;
    var keepAliveTimer = null;
    var followSuppressUntil = 0;
    var autoContinuing = false;
    var pendingAutoStart = false;
    var settings = loadSettings();

    function normalizeRate(value) {
        var n = Number(value);
        return ALLOWED_RATES.indexOf(n) !== -1 ? n : 1;
    }
    function loadSettings() {
        try {
            var v = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
            return {
                rate: normalizeRate(v.rate),
                voiceURI: typeof v.voiceURI === 'string' ? v.voiceURI : '',
                autoNext: !!v.autoNext
            };
        } catch (e) { return { rate: 1, voiceURI: '', autoNext: false }; }
    }
    function saveSettings() {
        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
    }
    function supported() {
        return typeof window !== 'undefined' &&
            'speechSynthesis' in window &&
            typeof window.SpeechSynthesisUtterance === 'function';
    }
    function voices() {
        return supported() ? (window.speechSynthesis.getVoices() || []) : [];
    }
    function detectLang(text) {
        var sample = String(text || '').slice(0, 400);
        if (/[\u3040-\u30ff]/.test(sample)) return 'ja-JP';
        if (/[\u4e00-\u9fff]/.test(sample)) return 'zh-CN';
        return 'en-US';
    }
    function pickVoice(lang) {
        var list = voices();
        if (settings.voiceURI) {
            var exact = list.filter(function (v) { return v.voiceURI === settings.voiceURI; })[0];
            if (exact) return exact;
        }
        var prefix = lang.split('-')[0].toLowerCase();
        return list.filter(function (v) {
            return (v.lang || '').toLowerCase().indexOf(prefix) === 0;
        })[0] || null;
    }

    function paragraphs(root) {
        if (!root) return [];
        return [].slice.call(root.querySelectorAll('p, h2, h3, li')).filter(function (el) {
            return (el.textContent || '').trim();
        });
    }
    function chunkParagraph(text) {
        var out = [];
        var sentences = String(text).replace(/\s+/g, ' ')
            .match(/[^。！？；.!?;…]+[。！？；.!?;…]?/g) || [String(text)];
        var buf = '';
        sentences.forEach(function (s) {
            if (buf && buf.length + s.length > MAX_CHUNK) { out.push(buf.trim()); buf = ''; }
            while (s.length > MAX_CHUNK) {
                if (buf) { out.push(buf.trim()); buf = ''; }
                out.push(s.slice(0, MAX_CHUNK).trim());
                s = s.slice(MAX_CHUNK);
            }
            buf += s;
        });
        if (buf.trim()) out.push(buf.trim());
        return out;
    }

    function buildQueue(root) {
        var items = [];
        paragraphs(root).forEach(function (el) {
            chunkParagraph(el.textContent || '').forEach(function (text) {
                if (text && /[^\s。！？；.!?;…]/.test(text)) items.push({ text: text, el: el });
            });
        });
        return items;
    }

    function clearHighlight() {
        if (!contentRoot) return;
        [].forEach.call(contentRoot.querySelectorAll('.tts-active'), function (el) {
            el.classList.remove('tts-active');
        });
    }
    function highlight(item) {
        clearHighlight();
        if (!item || !item.el) return;
        item.el.classList.add('tts-active');
        if (Date.now() < followSuppressUntil) return;
        try { item.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    }
    function clearKeepAlive() {
        if (keepAliveTimer) { clearInterval(keepAliveTimer); keepAliveTimer = null; }
    }
    function startKeepAlive() {
        clearKeepAlive();
        keepAliveTimer = setInterval(function () {
            if (state !== 'speaking' || !supported()) { clearKeepAlive(); return; }
            try { window.speechSynthesis.pause(); window.speechSynthesis.resume(); }
            catch (e) { /* ignore */ }
        }, KEEPALIVE_MS);
    }
    function updateButton() {
        var btn = document.getElementById('ttsBtn');
        if (!btn) return;
        var icon = btn.querySelector('i');
        var label = state === 'speaking' ? 'Pause read aloud'
                  : state === 'paused' ? 'Resume read aloud' : 'Read aloud';
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
        btn.classList.toggle('tts-active', state !== 'idle');
        if (icon) {
            icon.className = state === 'speaking' ? 'fas fa-pause'
                           : state === 'paused' ? 'fas fa-play' : 'fas fa-volume-up';
        }
    }
    function finish(naturalEnd) {
        clearKeepAlive();
        clearHighlight();
        var continueAuto = naturalEnd !== false && autoContinuing;
        state = 'idle';
        autoContinuing = false;
        updateButton();
        if (continueAuto && settings.autoNext &&
            typeof window.turnPage === 'function' && window.nextChapterUrl) {
            // loadChapter() calls stop('chapter-change'), which must preserve
            // this one-shot handoff until the new chapter renders.
            pendingAutoStart = true;
            try { window.turnPage(window.nextChapterUrl); }
            catch (e) { pendingAutoStart = false; }
        }
    }
    function speakNext() {
        if (state !== 'speaking') return;
        if (index >= queue.length) { finish(true); return; }
        var item = queue[index++];
        var mySeq = seq;
        var u = new window.SpeechSynthesisUtterance(item.text);
        var detected = detectLang(item.text);
        var voice = pickVoice(detected);
        u.lang = voice ? voice.lang : detected;
        if (voice) u.voice = voice;
        u.rate = settings.rate;
        u.onstart = function () { if (mySeq === seq) highlight(item); };
        u.onend = function () {
            if (mySeq === seq && state === 'speaking') {
                setTimeout(function () {
                    if (mySeq === seq && state === 'speaking') speakNext();
                }, 0);
            }
        };
        u.onerror = function (ev) {
            if (mySeq !== seq) return;
            if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return;
            finish(false);
        };
        try {
            window.speechSynthesis.speak(u);
            startKeepAlive();
        } catch (e) { finish(false); }
    }

    function startFrom(root, continueAutoNext) {
        if (!supported()) {
            if (typeof window.showToast === 'function') {
                window.showToast('Speech synthesis is not available in this browser.', 'warning');
            }
            return false;
        }
        stop('restart');
        contentRoot = root || document.getElementById('readerContent');
        queue = buildQueue(contentRoot);
        if (!queue.length) return false;
        index = 0;
        autoContinuing = !!continueAutoNext || settings.autoNext;
        state = 'speaking';
        updateButton();
        // Synchronous inside the user's click stack: required by iOS Safari.
        speakNext();
        return true;
    }
    function stop(reason) {
        seq++;
        autoContinuing = false;
        if (reason !== 'chapter-change') pendingAutoStart = false;
        clearKeepAlive();
        clearHighlight();
        if (supported()) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        state = 'idle';
        updateButton();
    }
    function toggle() {
        if (!supported()) { startFrom(document.getElementById('readerContent'), false); return; }
        if (state === 'idle') {
            if (typeof window.currentChapterIndex !== 'number' || window.currentChapterIndex < 0) {
                if (typeof window.showToast === 'function') {
                    window.showToast('Please select a chapter first.', 'warning');
                }
                return;
            }
            startFrom(document.getElementById('readerContent'), false);
        } else if (state === 'speaking') {
            try { window.speechSynthesis.pause(); } catch (e) {}
            state = 'paused';
            clearKeepAlive();
            updateButton();
        } else {
            var wasSpeaking = window.speechSynthesis.speaking;
            try { window.speechSynthesis.resume(); } catch (e) {}
            state = 'speaking';
            startKeepAlive();
            updateButton();
            // Some engines finish the current utterance while paused; if so,
            // resume() is a no-op and the queue (or finish) must be driven here.
            if (wasSpeaking === false || window.speechSynthesis.speaking === false) {
                if (index < queue.length) speakNext();
                else finish(true);
            }
        }
    }

    function init() {
        var btn = document.getElementById('ttsBtn');
        if (btn) {
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                toggle();
            });
            btn.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    toggle();
                }
            });
        }

        var rateSel = document.getElementById('ttsRate');
        if (rateSel) {
            rateSel.value = String(settings.rate);
            rateSel.addEventListener('change', function () {
                settings.rate = normalizeRate(this.value);
                saveSettings();
            });
        }
        var voiceSel = document.getElementById('ttsVoice');
        function fillVoices() {
            if (!voiceSel) return;
            var list = voices();
            var prev = settings.voiceURI;
            voiceSel.innerHTML = '';
            var autoOpt = document.createElement('option');
            autoOpt.value = '';
            autoOpt.textContent = 'Auto (follow text language)';
            voiceSel.appendChild(autoOpt);
            list.forEach(function (v) {
                var opt = document.createElement('option');
                opt.value = v.voiceURI;
                opt.textContent = (v.name || v.voiceURI) + ' (' + v.lang + ')';
                voiceSel.appendChild(opt);
            });
            if (prev) voiceSel.value = prev;
            if (settings.voiceURI && voiceSel.value !== settings.voiceURI) {
                settings.voiceURI = voiceSel.value;
                saveSettings();
            }
        }
        if (voiceSel) {
            fillVoices();
            voiceSel.addEventListener('change', function () {
                settings.voiceURI = this.value;
                saveSettings();
            });
        }
        if (supported() && window.speechSynthesis.addEventListener) {
            window.speechSynthesis.addEventListener('voiceschanged', fillVoices);
        } else if (supported()) {
            window.speechSynthesis.onvoiceschanged = fillVoices;
        }
        var autoChk = document.getElementById('ttsAutoNext');
        if (autoChk) {
            autoChk.checked = settings.autoNext;
            autoChk.addEventListener('change', function () {
                settings.autoNext = this.checked;
                saveSettings();
            });
        }
        var readerArea = document.getElementById('readerArea');
        if (readerArea) {
            readerArea.addEventListener('wheel', function () {
                followSuppressUntil = Date.now() + FOLLOW_LOCK_MS;
            }, { passive: true });
            readerArea.addEventListener('touchmove', function () {
                followSuppressUntil = Date.now() + FOLLOW_LOCK_MS;
            }, { passive: true });
        }
        window.addEventListener('keydown', function (e) {
            if (e.key === 'PageUp' || e.key === 'PageDown' || e.key === 'Home' || e.key === 'End') {
                followSuppressUntil = Date.now() + FOLLOW_LOCK_MS;
            }
        });
        window.addEventListener('pagehide', function () { stop('pagehide'); });
        updateButton();
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else { init(); }

    window.NovelTTS = {
        supported: supported,
        startFrom: startFrom,
        stop: stop,
        toggle: toggle,
        shouldAutoStart: function () {
            var pending = pendingAutoStart;
            pendingAutoStart = false;
            return pending;
        },
        settings: function () { return settings; }
    };
})();

