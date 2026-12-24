// Free read-aloud (Web Speech API) check for novelplay.html.
// Usage: node scripts/checks/check-novel-tts.js
const fs = require('fs');

let failed = 0;
function check(cond, msg) {
    if (!cond) { failed++; console.log('FAIL ' + msg); }
}
function read(path) {
    return fs.readFileSync(path, 'utf8');
}

const html = read('catalogues/novelplay.html');
const js = read('js/novel.js');
const tts = read('js/novel-tts.js');

const ttsScriptAt = html.indexOf('js/novel-tts.js');
const novelScriptAt = html.indexOf('js/novel.js');
check(ttsScriptAt !== -1 && novelScriptAt !== -1 && ttsScriptAt < novelScriptAt,
    'novelplay.html must load novel-tts.js before novel.js');
check(/id="ttsBtn"[^>]*role="button"[^>]*tabindex="0"[^>]*aria-label="Read aloud"/.test(html) &&
      /aria-label="Read aloud"/.test(html) &&
      /<i class="fas fa-volume-up"><\/i>/.test(html),
    'novelplay.html must expose a keyboard-operable English-labelled read-aloud toolbar button');
check(/id="ttsRate"/.test(html) && /id="ttsVoice"/.test(html) && /id="ttsAutoNext"/.test(html),
    'novelplay.html must expose rate, voice and auto-next-chapter controls');
check(!/data-i18n/.test(html.slice(html.indexOf('id="ttsBtn"'), html.indexOf('id="ttsBtn"') + 120)) &&
      !/data-i18n/.test(html.slice(html.indexOf('id="ttsRate"'), html.indexOf('id="ttsAutoNext"') + 120)),
    'read-aloud UI must not introduce new data-i18n keys');
check(/\.toolbar-btn\.tts-active/.test(html) && /\.reader-content \.tts-active/.test(html) &&
      /data-reader-theme="light"\] \.reader-content \.tts-active/.test(html),
    'read-aloud styles must cover the active button and all reader themes');

check(/if \(window\.NovelTTS\) window\.NovelTTS\.stop\('chapter-change'\);/.test(js) &&
      /var autoRead = window\.NovelTTS \? window\.NovelTTS\.shouldAutoStart\(\) : false;/.test(js) &&
      /if \(autoRead && window\.NovelTTS\)/.test(js) &&
      /tag === 'INPUT' \|\| tag === 'SELECT' \|\| tag === 'TEXTAREA'/.test(js),
    'chapter load must stop previous read-aloud, consume the auto-next handoff, and ignore arrow keys in form controls');

check(/var MAX_CHUNK = 100;/.test(tts) && /function chunkParagraph/.test(tts) &&
      /function buildQueue/.test(tts) && /\[\^\\s。！？；\.!\?;…\]/.test(tts),
    'novel-tts.js must split chapter text into bounded utterance chunks and drop punctuation-only chunks');
check(/speechSynthesis\.getVoices\(\)/.test(tts) && /voiceschanged/.test(tts) &&
      /detectLang/.test(tts) && /pickVoice/.test(tts),
    'novel-tts.js must refresh voices and pick a language-matching voice');
check(/speechSynthesis\.cancel\(\)/.test(tts) && /speechSynthesis\.pause\(\)/.test(tts) &&
      /speechSynthesis\.resume\(\)/.test(tts) && /speechSynthesis\.speak\(u\)/.test(tts),
    'novel-tts.js must drive speak/pause/resume/cancel');
check(/u\.onend/.test(tts) && /u\.onerror/.test(tts) && /var mySeq = seq;/.test(tts) &&
      /setTimeout\(function \(\) \{\s*if \(mySeq === seq && state === 'speaking'\) speakNext\(\);/.test(tts),
    'novel-tts.js must handle utterance end/error with a generation guard across deferred callbacks');
check(/tts-active/.test(tts) && /scrollIntoView/.test(tts) && /FOLLOW_LOCK_MS/.test(tts),
    'novel-tts.js must highlight and follow the active paragraph without fighting user scroll');
check(/FOLLOW_LOCK_MS/.test(tts) && /'PageUp' \|\| e\.key === 'PageDown'/.test(tts),
    'novel-tts.js must pause auto-follow for keyboard scrolling as well as wheel/touch');
check(/window\.currentChapterIndex < 0/.test(tts) && /Please select a chapter first\./.test(tts),
    'read-aloud must not speak the placeholder chapter before a chapter is selected');
check(/pagehide/.test(tts) && /novelTtsSettings/.test(tts) && /KEEPALIVE_MS/.test(tts) &&
      /pendingAutoStart/.test(tts) && /onvoiceschanged/.test(tts),
    'novel-tts.js must clean up on pagehide, persist settings, keep Chrome speech alive and hand off auto-next');
check(/function finish\(naturalEnd\)/.test(tts) &&
      /var continueAuto = naturalEnd !== false && autoContinuing;/.test(tts) &&
      /finish\(false\)/.test(tts) && /try \{ window\.turnPage\(window\.nextChapterUrl\); \}/.test(tts),
    'synthesis errors and failed page turns must not trigger auto-next-chapter');
check(/autoContinuing = !!continueAutoNext \|\| settings\.autoNext;/.test(tts),
    'auto-next-chapter setting must apply to manually started read-aloud sessions too');
check(/ALLOWED_RATES/.test(tts) && /normalizeRate/.test(tts),
    'novel-tts.js must normalize saved rate to an available option');
check(/e\.key === 'Enter' \|\| e\.key === ' '/.test(tts),
    'read-aloud button must be activatable via Enter and Space');
check(/var wasSpeaking = window\.speechSynthesis\.speaking;/.test(tts) &&
      /if \(wasSpeaking === false \|\| window\.speechSynthesis\.speaking === false\)/.test(tts) &&
      /if \(index < queue\.length\) speakNext\(\);/.test(tts) &&
      /else finish\(true\);/.test(tts),
    'resuming read-aloud must recover if the paused utterance already ended');

if (failed) {
    console.log('novel tts check: FAILED (' + failed + ')');
    process.exit(1);
}
console.log('novel tts check: ALL OK');
