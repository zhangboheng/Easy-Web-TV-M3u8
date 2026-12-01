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
    'sudoku':        { name: 'Sudoku',          url: 'https://sudoku.js.org/',                               repo: 'andreynering/sudoku',   license: 'MIT' }
};

// Date of the CI upstream audit for the curated hot-linked games. Shown as a
// checked-at label, never as a promise that the third-party host is live now.
var WEBGAME_CHECKED_AT = '2026-12-01';

// ---- helpers -----------------------------------------------------------
function $(id) { return document.getElementById(id); }

// ---- game resolution ----------------------------------------------------
// Resolve ?game=<key> from the URL. A missing/unknown key is an explicit
// invalid state: never silently launch a different game such as 2048.
var currentGameKey = new URLSearchParams(window.location.search).get('game');
var isCurrentGameValid = Boolean(currentGameKey && WEBGAME_REGISTRY[currentGameKey]);
var currentGame = isCurrentGameValid ? WEBGAME_REGISTRY[currentGameKey] : { name: t('game_webgame_invalid_game'), url: '' };
var WEBGAME_BASE = currentGame.url;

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
    window.location.href = '../routes/game.html?category=webgames';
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