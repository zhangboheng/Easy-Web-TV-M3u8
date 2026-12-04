// Web Game Page JavaScript - a generic hot-link player for classic
// open-source web games. Each game runs from its author's official demo
// site in an iframe; nothing is bundled here. The registry below maps
// ?game=<key> to the upstream URL, title and license.

var WEBGAME_REGISTRY = {
    '2048':          { name: '2048',           url: 'https://devrsi0n.github.io/React-2048-game/',        repo: 'devrsi0n/React-2048-game',  license: 'MIT' },
    'pacman':        { name: 'Pac-Man',        url: 'https://masonicgit.github.io/pacman/',               repo: 'masonicGIT/pacman',         license: 'GPL-3.0' },
    'trex':          { name: 'T-Rex Runner',   url: 'https://wayou.github.io/t-rex-runner/',              repo: 'wayou/t-rex-runner',        license: 'BSD-3-Clause' },
    'spaceinvaders': { name: 'Space Invaders', url: 'https://dwmkerr.github.io/spaceinvaders/',           repo: 'dwmkerr/spaceinvaders',     license: 'MIT' },
    'skifree':       { name: 'SkiFree',        url: 'https://basicallydan.github.io/skifree.js/',         repo: 'basicallydan/skifree.js',   license: 'MIT' },
    'floppybird':    { name: 'Flappy Bird',    url: 'https://nebez.github.io/floppybird/',                repo: 'nebez/floppybird',          license: 'Apache-2.0' },
    'hexgl':         { name: 'HexGL',          url: 'https://hexgl.bkcore.com/play/',                     repo: 'BKcore/HexGL',              license: 'MIT' },
    'astray':        { name: 'Astray',         url: 'https://wwwtyro.github.io/Astray/',                  repo: 'wwwtyro/Astray',            license: 'Unlicense' },
    'q1k3':          { name: 'Q1K3',           url: 'https://phoboslab.org/q1k3/',                        repo: 'phoboslab/q1k3',            license: 'MIT' },
    'underrun':      { name: 'Underrun',       url: 'https://phoboslab.org/underrun/',                    repo: 'phoboslab/underrun',            license: 'MIT' },
    'papertrails':   { name: 'Papertrails',    url: 'https://xikhar.github.io/papertrails/',              repo: 'xikhar/papertrails',            license: 'MIT' },
    'wusuomon':      { name: '雾锁山门',        url: 'https://op7418.github.io/guizang-game-skill/',       repo: 'op7418/guizang-game-skill',   license: 'AGPL-3.0 (demo content © 2026 歸藏)' },
    // Text games (v8.6.1 batch): incremental / narrative browser games, all
    // hot-linked from their official hosted builds.
    'adarkroom':     { name: 'A Dark Room',           url: 'https://adarkroom.doublespeakgames.com/',      repo: 'doublespeakgames/adarkroom',                license: 'MPL-2.0' },
    'liferestart':   { name: '人生重开模拟器',          url: 'https://liferestart.syaro.io/',                repo: 'VickScarlet/remake',                        license: 'MIT' },
    'candybox2':     { name: 'Candy Box 2',           url: 'https://candybox2.github.io/',                 repo: 'candybox2/candybox2.github.io',             license: 'GPL-3.0' },
    'antimatter':    { name: 'Antimatter Dimensions', url: 'https://ivark.github.io/AntimatterDimensions/', repo: 'IvarK/AntimatterDimensionsSourceCode',     license: 'MIT' },
    'xiuxian':       { name: '文字修仙',               url: 'https://xiuxian.wenzi.games/',                 repo: 'setube/vue-xiuxiangame',                    license: 'CC BY-NC 4.0' },
    // Open-source puzzle batch (v8.6.2): all MIT-licensed with hosted demos.
    'cubecomposer':  { name: 'Cube Composer',   url: 'https://david-peter.de/cube-composer/',       repo: 'sharkdp/cube-composer',   license: 'MIT' },
    'hexapipes':     { name: 'Hexapipes',       url: 'https://hexapipes.vercel.app/hexagonal/5',   repo: 'gereleth/hexapipes',      license: 'MIT' },
    'mimstris':      { name: 'Mimstris',        url: 'https://mimstris.onrender.com/',              repo: 'mimshwright/mimstris',    license: 'MIT' },
    'esviji':        { name: 'Esviji',          url: 'https://esviji.com/',                        repo: 'esviji/esviji',           license: 'MIT' },
    // Curated web-games batch (v8.6.4): official demos, open-source licences,
    // upstream URLs checked by scripts/checks/check-webgame-urls.js.
    'connectfour':   { name: 'Connect Four',    url: 'https://kenrick95.github.io/c4/',            repo: 'kenrick95/c4',                     license: 'MIT' },
    'minesweeper':   { name: 'Minesweeper',     url: 'https://michaelbutler.github.io/minesweeper/', repo: 'michaelbutler/minesweeper',      license: 'GPL-3.0' },
    'fifteenpuzzle': { name: 'Fifteen Puzzle',  url: 'https://kirilllive.github.io/Fifteen_puzzle_maker/', repo: 'Kirilllive/Fifteen_puzzle_maker', license: 'MIT' },
    'snake':         { name: 'Snake',           url: 'https://ramazancetinkaya.github.io/snake-game/', repo: 'ramazancetinkaya/snake-game',  license: 'MIT' },
    'civis':         { name: 'Civis',           url: 'https://venerons.github.io/civis/',          repo: 'Venerons/civis',                   license: 'GPL-3.0' },
    // Classic web-games batch (v8.6.4 continuation): official demos, open-source
    // licences, and local card art; provenance remains player-page only.
    'tetris':        { name: 'Tetris',          url: 'https://binaryify.github.io/vue-tetris/?lan=en',          repo: 'Binaryify/vue-tetris',  license: 'MIT' },
    'solitaire':     { name: 'Solitaire',       url: 'https://gcedo.github.io/react-solitaire/dist/index.html', repo: 'gcedo/react-solitaire',  license: 'MIT' },
    'reacteroids':   { name: 'Reacteroids',     url: 'https://chriz001.github.io/Reacteroids/',                repo: 'chriz001/Reacteroids',  license: 'CC0-1.0' },
    'chinesechess':  { name: 'Chinese Chess',   url: 'https://itlwei.github.io/Chess/',                        repo: 'itlwei/Chess',          license: 'MIT' },
    'sudoku':        { name: 'Sudoku',          url: 'https://sudoku.js.org/',                               repo: 'andreynering/sudoku',   license: 'MIT' },
    // Online P2P batch: Arcomage HD connects players over WebRTC (PeerJS
    // signalling + STUN) with no game server of our own. The game code is MIT,
    // but the original 2001 game assets/text are copyrighted by 3DO and used
    // by the upstream author under fair use; do not bundle or redistribute
    // them - we only hot-link the official static build.
    'arcomage':      { name: 'Arcomage HD',     url: 'https://arcomage.github.io/',                           repo: 'arcomage/arcomage-hd',  license: 'MIT (code); assets © 2001 The 3DO Company' },
    // Fantasy Console batch: a tiny browser OS / mini game engine with built-in
    // games; only the official static demo of the author is hot-linked (GPL-3.0).
    // category drives the back link so it returns to the right shelf.
    'os13k':         { name: 'OS13k Tiny OS',   url: 'https://killedbyapixel.github.io/OS13k/',               repo: 'KilledByAPixel/OS13k',    category: 'fantasy', license: 'GPL-3.0' },
    // Board games: Backgammonics runs fully in the browser with a nine-level
    // GNU Backgammon AI; the GPL-3.0 weights and ported evaluation code are
    // credited in the upstream THIRD_PARTY_NOTICES.txt (hot-link only).
    'backgammonics': { name: 'Backgammonics',   url: 'https://killedbyapixel.github.io/Backgammonics/',       repo: 'KilledByAPixel/Backgammonics', license: 'GPL-3.0' },
    // KilledByAPixel arcade batch: five browser games hot-linked from the
    // author static demos; no code, weights or assets are bundled here.
    // LittleJS Arcade is MIT, the other four are GPL-3.0; GoYomi and
    // Reversiology credit their third-party networks in the app README.
    'spacehuggers':   { name: 'Space Huggers',   url: 'https://killedbyapixel.github.io/SpaceHuggers/',  repo: 'KilledByAPixel/SpaceHuggers',    license: 'GPL-3.0' },
    'littlejsarcade': { name: 'LittleJS Arcade', url: 'https://killedbyapixel.github.io/LittleJSArcade/', repo: 'KilledByAPixel/LittleJSArcade', license: 'MIT' },
    'goyomi':         { name: 'GoYomi',          url: 'https://killedbyapixel.github.io/GoYomi/',        repo: 'KilledByAPixel/GoYomi',         license: 'GPL-3.0' },
    'reversiology':   { name: 'Reversiology',    url: 'https://killedbyapixel.github.io/Reversiology/',  repo: 'KilledByAPixel/Reversiology',   license: 'GPL-3.0' },
    'huejumper2k':    { name: 'Hue Jumper 2k',   url: 'https://killedbyapixel.github.io/HueJumper2k/',   repo: 'KilledByAPixel/HueJumper2k',    license: 'GPL-3.0' },
    // KilledByAPixel JS13K competition builds: all-rights-reserved sources,
    // published by the author so the games can be viewed and played. We only
    // hot-link the official demos and copy no code or assets into this repo.
    'bounceback':     { name: 'Bounce Back',      url: 'https://killedbyapixel.github.io/BounceBack/',       repo: 'KilledByAPixel/BounceBack',        license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'drive13k':       { name: 'Dr1v3n Wild',      url: 'https://killedbyapixel.github.io/Drive13K/',        repo: 'KilledByAPixel/Drive13K',          license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'l1ttpaws':       { name: 'L1TTLE PAWS',      url: 'https://killedbyapixel.github.io/JS13K2025/',      repo: 'KilledByAPixel/JS13K2025',         license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'notecraft':      { name: 'NoteCraft',        url: 'https://killedbyapixel.github.io/NoteCraft/',       repo: 'KilledByAPixel/NoteCraft',         license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'golf13k':        { name: 'Sunshine Golf',    url: 'https://killedbyapixel.github.io/Golf13K/',        repo: 'KilledByAPixel/Golf13K',           license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'eggtimerewind':  { name: 'Egg Time Rewind',  url: 'https://killedbyapixel.github.io/EggTimeRewind13k/', repo: 'KilledByAPixel/EggTimeRewind13k', license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'sp13ktra':       { name: 'SP13KTRA',         url: 'https://killedbyapixel.github.io/SP13KTRA/',       repo: 'KilledByAPixel/SP13KTRA',          license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'arcobaleno':     { name: 'Arcobaleno',       url: 'https://killedbyapixel.github.io/Arcobaleno/',     repo: 'KilledByAPixel/Arcobaleno',        license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    'emojihighschool':{ name: 'Emoji High School',url: 'https://killedbyapixel.github.io/EmojiHighSchool/', repo: 'KilledByAPixel/EmojiHighSchool',  license: 'All rights reserved (JS13K competition demo; hot-linked only)' },
    // Chinese open-source web games: MIT-licensed, static, official hosted
    // demos only; no code or assets are copied into this repository.
    'thebinding':     { name: 'THE BINDING 地下室的束缚', url: 'https://yisa.codefather.cn/',              repo: 'liyupi/binding-of-isaac-webgame', license: 'MIT' },
    'gobang':         { name: '五子棋 Gobang',           url: 'https://passer-by.com/gobang/',            repo: 'mumuy/gobang',                    license: 'MIT' },
    'hanzistudy':     { name: '汉字学习闯关',             url: 'https://dhjz.github.io/hanzi-study/',      repo: 'dhjz/hanzi-study',                license: 'MIT' },
    'chesscn3d':      { name: '3D 中国象棋',             url: 'https://tsonglew.github.io/chess-cn/',     repo: 'tsonglew/chess-cn',               license: 'MIT' },
    // quadplay Fantasy Console: the official launcher cartridge is loaded
    // directly (quad://console/launcher), which opens the console game picker
    // (Games / Online / System tabs) in a single iframe. TIC-80 is excluded:
    // tic80.com sets X-Frame-Options: SAMEORIGIN and cannot be embedded here.
    'quadplay':      { name: 'quadplay Fantasy Console', url: 'https://factory797.github.io/quadplay/console/quadplay.html?game=quad://console/launcher', repo: 'factory797/quadplay', category: 'fantasy', license: 'LGPL-3.0 (runtime/IDE); bundled games CC' },
    'script8':       { name: 'SCRIPT-8 Los Hermanos Bros.', url: 'https://script-8.github.io/?id=cd8d6811adb3afb472aaf7505729cf01', repo: 'script-8/script-8.github.io', category: 'fantasy', license: 'MIT (console; cassette © Javier Guerrero)' },
    'raccoon':       { name: 'Raccoon Fantasy Console', url: 'https://raccoon.computer/',                  repo: 'lut0pia/raccoon',                 category: 'fantasy', license: 'Unlicense' },
    // GitHub open-source web games (2026-12-03 batch): official static demos
    // only; source/licence metadata is shown in the player, nothing is bundled.
    'nonogram':      { name: 'Nonogram', url: 'https://monkeyarms.github.io/nonogram/',                     repo: 'monkeyArms/nonogram',             license: 'MIT' },
    'norman':        { name: 'Norman the Necromancer', url: 'https://norman-the-necromancer.netlify.app/', repo: 'danprince/norman-the-necromancer', license: 'Unlicense' },
    'blackholesquare': { name: 'Black Hole Square', url: 'https://quinten.github.io/black-hole-square/',   repo: 'Quinten/black-hole-square',       license: 'MIT' },
    'skylinerunner': { name: 'Skyline Runner', url: 'https://wjd0011.github.io/skyline-runner/',             repo: 'Wjd0011/skyline-runner',          license: 'MIT' },
    'civicnightmare':{ name: 'Civic Nightmare', url: 'https://daniele-cangi.github.io/civic-nightmare/',   repo: 'Daniele-Cangi/civic-nightmare',   license: 'MIT' },
    'chessai':       { name: 'Chess AI', url: 'https://zeyu2001.github.io/chess-ai',                      repo: 'zeyu2001/chess-ai',               license: 'MIT' },
    'trivia':        { name: 'Trivia Game', url: 'https://glauberm.github.io/trivia-game/',                repo: 'glauberm/a_trivia_game',          license: 'MIT' },
    // 单页三国杀 (SGS): single-page Chinese card game. Code is MIT per README;
    // card/hero art comes from GPL-3.0 QSanguosha assets and the upstream
    // project does not own the 三国杀 trademark or original illustrations.
    // Only the official static GitHub Pages build is hot-linked.
    'sgs':           { name: '单页三国杀 (SGS)', url: 'https://dreampuf.github.io/sgs/',                     repo: 'dreampuf/sgs',                    license: 'MIT (code); GPL-3.0 (art assets)' },
    // PvZ Portable: clean-room C++20 reimplementation of the PvZ GOTY engine.
    // The upstream repository contains no PopCap/EA assets; the official WASM
    // build asks users to import resources from their own legally purchased
    // copy. Only that hosted build is hot-linked.
    'pvzportable':   { name: 'PvZ Portable', url: 'https://wszqkzqk.github.io/PvZ-Portable/pvz-portable.html', repo: 'wszqkzqk/PvZ-Portable', category: 'recomp', license: 'LGPL-3.0-or-later (engine); original game assets © PopCap Games / EA, not included' },
    // Tiny Virtual Console: the browser editor includes a sample-project picker
    // and a live Lua canvas, so it belongs beside the other fantasy consoles.
    'tiny':          { name: 'Tiny Virtual Console', url: 'https://minigdx.github.io/tiny/editor.html',    repo: 'minigdx/tiny',                    category: 'fantasy', license: 'MIT' }
};

// Date of the CI upstream audit for the curated hot-linked games. Shown as a
// checked-at label, never as a promise that the third-party host is live now.
var WEBGAME_CHECKED_AT = '2026-12-04';

// ---- helpers -----------------------------------------------------------
function $(id) { return document.getElementById(id); }

// ---- game resolution ----------------------------------------------------
// Resolve ?game=<key> from the URL. A missing/unknown key is an explicit
// invalid state: never silently launch a different game such as 2048.
var currentGameKey = new URLSearchParams(window.location.search).get('game');
var isCurrentGameValid = Boolean(currentGameKey && WEBGAME_REGISTRY[currentGameKey]);
var currentGame = isCurrentGameValid ? WEBGAME_REGISTRY[currentGameKey] : { name: t('game_webgame_invalid_game'), url: '' };
var WEBGAME_BASE = currentGame.url;
// Registry entries can opt into another shelf (fantasy consoles and clean-room
// recomp engines reuse this generic player but must return to their own tab).
var WEBGAME_BACK_CATEGORY = isCurrentGameValid &&
    (currentGame.category === 'fantasy' || currentGame.category === 'recomp')
    ? currentGame.category
    : 'webgames';

// Render the provenance panel from the registry so every page copy shares the
// same source/licence/check metadata. The date is a CI audit timestamp, not a
// live status probe: an unavailable third-party host is handled by the player.
function renderSourceStatus() {
    var panel = document.getElementById('sourceStatus');
    if (!panel) return;
    if (!isCurrentGameValid || !currentGame.repo) {
        panel.classList.add('hidden');
        return;
    }
    var link = document.getElementById('sourceLink');
    if (link) {
        link.href = 'https://github.com/' + currentGame.repo;
        link.textContent = currentGame.repo;
    }
    var license = document.getElementById('licenseValue');
    if (license) license.textContent = currentGame.license || '-';
    var checked = document.getElementById('upstreamValue');
    if (checked) {
        gameI18nSetText(checked, 'game_shared_upstream_checked', ' ' + WEBGAME_CHECKED_AT);
    }
    panel.classList.remove('hidden');
}

// ---- tab switching (single tab, kept for structural parity) -----------
document.querySelectorAll('.upload-tab').forEach(function (el) {
    el.addEventListener('click', function () {
        document.querySelectorAll('.upload-tab').forEach(function (tab) {
            tab.classList.toggle('active', tab === el);
        });
    });
});

// ---- player ------------------------------------------------------------
var player = HotlinkPlayer.createPlayer({
    frameId: 'webgameFrame',
    url: function () { return currentGame.url; },
    newTabUrl: function () { return currentGame.url; }
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_diablo_playing', title || currentGame.name);
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playWebgame() {
    if (!document.getElementById('webgameFrame')) return;
    if (!isCurrentGameValid) {
        gameI18nToast('game_webgame_invalid_game');
        return;
    }
    showPlayer(currentGame.name);
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_webgame_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- fullscreen --------------------------------------------------------
// Most of these games do not ship their own fullscreen control, so the host
// page requests fullscreen on the iframe itself (allowed via allowfullscreen).
document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = document.getElementById('webgameFrame');
    if (!frame) return;
    if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
    } else if (frame.requestFullscreen) {
        frame.requestFullscreen();
    } else if (frame.webkitRequestFullscreen) {
        frame.webkitRequestFullscreen();
    }
});

// ---- demo tab ----------------------------------------------------------
var demoOpenBtn = document.getElementById('demoOpenBtn');
if (isCurrentGameValid) {
    demoOpenBtn.addEventListener('click', playWebgame);
} else {
    demoOpenBtn.disabled = true;
    demoOpenBtn.setAttribute('data-i18n-title', 'game_webgame_invalid_game');
    demoOpenBtn.title = t('game_webgame_invalid_game');
    gameI18nToast('game_webgame_invalid_game');
}

// ---- back / reset ------------------------------------------------------
document.getElementById('backBtn').addEventListener('click', function () {
    var playerSection = document.getElementById('playerSection');
    if (playerSection.classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=' + WEBGAME_BACK_CATEGORY;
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

// ---- init --------------------------------------------------------------
// Show the resolved game name on the start screen and document.title.
// A valid game title is the registry name (data, not UI copy). The invalid
// state is UI copy, so register it with gameI18nSetTitle() to repaint the tab
// after a language switch instead of freezing the English baseline.
if (isCurrentGameValid) {
    document.title = currentGame.name + ' - Easy Web TV';
} else {
    gameI18nSetTitle('game_webgame_page_title', ' - Easy Web TV');
}
(function () {
    var title = document.querySelector('.upload-title');
    if (title) {
        if (isCurrentGameValid) {
            // The game name is data, not UI copy: without removing the static
            // data-i18n attribute a language switch would replace it with
            // "Web Game" and lose the selected game.
            title.removeAttribute('data-i18n');
            title.textContent = currentGame.name;
        } else {
            gameI18nSetText(title, 'game_webgame_page_title');
        }
    }
    var icon = document.querySelector('.upload-icon i');
    if (icon) icon.className = 'fas fa-gamepad';
})();

applyI18n();
renderSourceStatus();