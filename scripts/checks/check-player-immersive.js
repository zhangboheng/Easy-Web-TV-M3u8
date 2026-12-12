const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failed = [];
const check = (ok, msg) => { if (!ok) failed.push(msg); };

const css = read('css/player-immersive.css');
const js = read('js/player-immersive.js');

['ewtv-focus-mode', 'ewtv-chrome-hidden', '.vjs-control-bar', 'prefers-reduced-motion',
 'env(safe-area-inset-bottom', '--ewtv-player-art', 'ewtv-ambient-layer',
 'ewtv-next-card', 'ewtv-next-countdown', 'ewtv-cover-frame', 'station-logo',
 'ewtv-queue-open'].forEach((token) => {
    check(css.includes(token), 'player-immersive.css must define ' + token);
});
['setFocusMode', 'setArtwork', 'setTitle', 'showNowPlaying', 'showNextUp',
 'showSwitching', 'toggleQueue', 'play_focus_mode', 'play_focus_exit',
 'play_next_up', 'play_next_episode', 'aria-label', 'Escape', 'pointermove',
 'IDLE_MS', 'ewtv-ambient-layer', 'findPlayer', 'toggleFullscreen',
 'seekBy', 'adjustVolume', 'data-player-seekable'].forEach((token) => {
    check(js.includes(token), 'player-immersive.js must implement ' + token);
});
check(/\.video-js:not\(\.audio-player\)\s+\.vjs-control-bar\s*\{[^}]*overflow:\s*visible/.test(css),
    'player-immersive.css must let the Video.js hover time tooltip escape the control bar');
check(/ewtv-focus-mode\.ewtv-queue-open\s+\.toggle-sidebar[\s\S]*?left:\s*250px/.test(css),
    'player-immersive.css must keep the toggle handle flush with the 250px focus queue drawer');
check(js.includes('window.PlayerImmersive'), 'player-immersive.js must expose window.PlayerImmersive');

const pages = [
    { name: 'tvplay', module: 'tv', kind: 'video', script: 'js/tvplay.js' },
    { name: 'complay', module: 'comprehensive', kind: 'video', script: 'js/comprehensive.js' },
    { name: 'radioplay', module: 'radio', kind: 'audio', script: 'js/radio.js' },
    { name: 'musicplay', module: 'music', kind: 'audio', script: 'js/music.js' },
    { name: 'adultplay', module: 'adult', kind: 'video', script: 'js/adult.js' }
];

pages.forEach((page) => {
    const rel = 'catalogues/' + page.name + '.html';
    const html = read(rel);
    const seekable = (page.kind === 'video' && page.module !== 'tv') || page.module === 'music' ? 'true' : 'false';
    check(html.includes('data-player-module="' + page.module + '"') &&
          html.includes('data-player-kind="' + page.kind + '"') &&
          html.includes('data-player-seekable="' + seekable + '"'),
          rel + ' must declare its player module/kind/seekable contract');

    const styleEnd = html.lastIndexOf('</style>');
    const immersiveCss = html.indexOf('css/player-immersive.css');
    const shellCss = html.indexOf('css/player-shell.css');
    check(immersiveCss > styleEnd && immersiveCss > shellCss,
          rel + ' must load player-immersive.css after the inline style and player-shell.css');

    const i18nAt = html.indexOf('js/player-i18n.js');
    const immersiveAt = html.indexOf('js/player-immersive.js');
    const moduleAt = html.indexOf('../' + page.script);
    check(i18nAt !== -1 && immersiveAt > i18nAt && immersiveAt < moduleAt,
          rel + ' must load player-immersive.js after player-i18n.js and before its module script');

    check(html.includes('id="focusModeBtn"') &&
          html.includes('data-pt-title="play_focus_mode"') &&
          /class="action-btn ewtv-focus-btn"/.test(html) &&
          html.includes('class="action-buttons"') &&
          html.indexOf('id="focusModeBtn"') > html.indexOf('class="action-buttons"'),
          rel + ' must expose the translated focus-mode button in action-buttons');
    check(!html.includes('fullscreen-fallback.js'),
          rel + ' must keep native/Video.js fullscreen');

    const moduleJs = read(page.script);
    const hooks = {
        tv: ['showNowPlaying', 'showSwitching', 'channel.logo'],
        comprehensive: ['showNextUp', 'videoCover', 'PlayerImmersive'],
        radio: ['stationLogo', 'setArtwork', 'stations.length'],
        music: ['coverArt', 'setArtwork', 'id="queueBtn"'],
        adult: ['showNextUp', 'currentVideoCover', 'PlayerImmersive']
    }[page.module];
    hooks.forEach((token) => {
        const source = /^id=/.test(token) ? html : moduleJs;
        check(source.includes(token), rel + ' must wire ' + token);
    });
});

const en = read('js/translations.js');
const zhCn = read('js/locales/zh-CN.js');
const zhTw = read('js/locales/zh-TW.js');
['play_focus_mode', 'play_focus_exit', 'play_switching', 'play_next_up',
 'play_next_episode', 'play_queue'].forEach((key) => {
    [en, zhCn, zhTw].forEach((src) => {
        check(src.includes(key + ':'), 'shared dictionary must define ' + key);
    });
});
const localesDir = path.join(root, 'js', 'locales');
const translated = fs.readdirSync(localesDir).filter((f) => f.endsWith('.js'))
    .filter((f) => fs.readFileSync(path.join(localesDir, f), 'utf8').includes('play_focus_mode:'));
check(translated.length >= 90, 'player immersion copy must reach at least 90 locales');

if (failed.length) {
    failed.forEach((msg) => console.log('FAIL: ' + msg));
    process.exit(1);
}
console.log('player immersion: ' + pages.length + ' pages | ALL OK');
