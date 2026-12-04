// N64 Static Recomp Page JavaScript - curated N64Recomp browser builds from
// n64hub.com, embedded by hotlink. No ROMs, engines or game data are bundled:
// players must lawfully supply their own ROM inside the upstream app. These
// are independent, unofficial projects not endorsed by Nintendo.

var N64HUB_HOME = 'https://n64hub.com/';

// ---- cross-origin isolation bootstrap ------------------------------------
// Run before createPlayer so no earlier exception can skip the SW reload.
HotlinkPlayer.ensureIsolated('n64IsoReload', '[n64recomp]', '../sw.js');

// Only these keys are accepted; an unknown/missing ?game= never silently
// launches a different title. Metadata follows n64hub's Games table; "repo"
// is the recomp/upstream repository and web ports live in the n64hub org.
var N64HUB_GAMES = [
    { key: 'rush2049', name: 'San Francisco Rush 2049', url: 'https://n64hub.com/rush-2049/', repo: 'n64hub/rush-2049-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'San Francisco Rush 2049 (USA)' },
    { key: 'goldeneye', name: 'GoldenEye 007', url: 'https://n64hub.com/goldeneye/', repo: 'podulator/GoldenEye64Recomp', recomp: 'GoldenEye64Recomp by podulator, from cblock85', license: 'see upstream', rom: 'GoldenEye 007 (USA)' },
    { key: 'majorasmask', name: "The Legend of Zelda: Majora's Mask", url: 'https://n64hub.com/majoras-mask/', repo: 'Zelda64Recomp/Zelda64Recomp', recomp: 'Zelda 64: Recompiled by Zelda64Recomp', license: 'see upstream', rom: "The Legend of Zelda: Majora's Mask (USA)" },
    { key: 'banjokazooie', name: 'Banjo-Kazooie', url: 'https://n64hub.com/banjo-kazooie/', repo: 'BanjoRecomp/BanjoRecomp', recomp: 'Banjo: Recompiled by BanjoRecomp', license: 'see upstream', rom: 'Banjo-Kazooie (USA)' },
    { key: 'conker', name: "Conker's Bad Fur Day", url: 'https://n64hub.com/conker/', repo: 'sciaschi/CBFD-Recompiled', recomp: "CBFD-Recompiled by sciaschi", license: 'see upstream', rom: "Conker's Bad Fur Day (USA)" },
    { key: 'dk64', name: 'Donkey Kong 64', url: 'https://n64hub.com/donkey-kong-64/', repo: 'Rainchus/Donkey-Kong-64-Recompiled', recomp: 'Donkey Kong 64: Recompiled by Rainchus', license: 'see upstream', rom: 'Donkey Kong 64 (USA)' },
    { key: 'waverace64', name: 'Wave Race 64', url: 'https://n64hub.com/wave-race-64/', repo: 'danielgomesvieira2000/wave-race-64-recomp', recomp: 'Wave Race 64: Recompiled by danielgomesvieira2000', license: 'see upstream', rom: 'Wave Race 64 (USA)' },
    { key: 'pilotwings64', name: 'Pilotwings 64', url: 'https://n64hub.com/pilotwings-64/', repo: 'danielgomesvieira2000/pilotwings-64-recomp', recomp: 'Pilotwings 64: Recompiled by danielgomesvieira2000', license: 'see upstream', rom: 'Pilotwings 64 (USA)' },
    { key: 'banjotooie', name: 'Banjo-Tooie', url: 'https://n64hub.com/banjo-tooie/', repo: 'Vidanox/BanjoTooieRecompiled', recomp: 'Banjo-Tooie: Recompiled by Vidanox', license: 'see upstream', rom: 'Banjo-Tooie (USA)' },
    { key: 'mariokart64', name: 'Mario Kart 64', url: 'https://n64hub.com/mario-kart-64/', repo: 'sonicdcer/MarioKart64Recomp', recomp: 'MarioKart64Recomp by sonicdcer', license: 'see upstream', rom: 'Mario Kart 64 (USA)' },
    { key: 'starfox64', name: 'Star Fox 64', url: 'https://n64hub.com/star-fox-64/', repo: 'sonicdcer/Starfox64Recomp', recomp: 'Starfox64Recomp by sonicdcer', license: 'see upstream', rom: 'Star Fox 64 (USA)' },
    { key: 'oot', name: 'The Legend of Zelda: Ocarina of Time', url: 'https://n64hub.com/ocarina-of-time/', repo: 'JonB-Dev/oot-recompiled', recomp: 'OoT: Recompiled by JonB-Dev', license: 'see upstream', rom: 'The Legend of Zelda: Ocarina of Time (USA)' },
    { key: 'diddykongracing', name: 'Diddy Kong Racing', url: 'https://n64hub.com/diddy-kong-racing/', repo: 'ThatGuyMcd/DKR-R', recomp: 'DKR-R by ThatGuyMcd', license: 'see upstream', rom: 'Diddy Kong Racing (USA)' },
    { key: 'jetforcegemini', name: 'Jet Force Gemini', url: 'https://n64hub.com/jet-force-gemini/', repo: 'VibinToast/JetForceGemini-Recomp', recomp: 'Jet Force Gemini: Recompiled by VibinToast', license: 'see upstream', rom: 'Jet Force Gemini (USA)' },
    { key: 'racer', name: 'Star Wars Episode I: Racer', url: 'https://n64hub.com/star-wars-episode-1-racer/', repo: 'sp00nznet/racer', recomp: 'racer by sp00nznet', license: 'see upstream', rom: 'Star Wars Episode I: Racer (USA)' },
    { key: 'pokemonsnap', name: 'Pokémon Snap', url: 'https://n64hub.com/pokemon-snap/', repo: 'JackandBeans/Snap64Recomp', recomp: 'Snap64Recomp by JackandBeans', license: 'see upstream', rom: 'Pokémon Snap (USA)' },
    { key: 'rush2', name: 'Rush 2: Extreme Racing USA', url: 'https://n64hub.com/rush-2/', repo: 'bryantmh/rush2recompiled', recomp: 'Rush 2 Recompiled by bryantmh', license: 'see upstream', rom: 'Rush 2: Extreme Racing USA (USA)' },
    { key: 'snowboarding1080', name: '1080° Snowboarding', url: 'https://n64hub.com/1080-snowboarding/', repo: 'thebradshaw/1080-Snowboarding-decomp', recomp: '1080° Snowboarding: Recompiled by thebradshaw', license: 'see upstream', rom: '1080° Snowboarding (USA)' },
    { key: 'sssv', name: 'Space Station Silicon Valley', url: 'https://n64hub.com/space-station-silicon-valley/', repo: 'scottjco/SSSV_Recomp', recomp: 'SSSV_Recomp by scottjco', license: 'see upstream', rom: 'Space Station Silicon Valley (USA)' },
    { key: 'thps2', name: "Tony Hawk's Pro Skater 2", url: 'https://n64hub.com/tony-hawks-pro-skater-2/', repo: 'THPS64Recomp/THPS2-64Recomp', recomp: "THPS2 64: Recompiled by THPS64Recomp", license: 'see upstream', rom: "Tony Hawk's Pro Skater 2 (USA)" },
    { key: 'roguesquadron', name: 'Star Wars: Rogue Squadron', url: 'https://n64hub.com/star-wars-rogue-squadron/', repo: 'MikeSemicolonD/RogueSquadron64Recomp', recomp: 'Rogue Squadron 64 Recompiled by MikeSemicolonD', license: 'see upstream', rom: 'Star Wars: Rogue Squadron (USA)' },
    { key: 'beetle', name: 'Beetle Adventure Racing!', url: 'https://n64hub.com/beetle-adventure-racing/', repo: 'bryankruman/BeetleRecomp', recomp: 'BeetleRecomp by bryankruman', license: 'see upstream', rom: 'Beetle Adventure Racing! (USA)' },
    { key: 'turokragewars', name: 'Turok: Rage Wars', url: 'https://n64hub.com/turok-rage-wars/', repo: 'wootbeer/PaxDino', recomp: 'PaxDino: Rage Wars Modernized by wootbeer', license: 'see upstream', rom: 'Turok: Rage Wars (USA)' },
    { key: 'wwfmercy', name: 'WWF No Mercy', url: 'https://n64hub.com/wwf-no-mercy/', repo: 'jessetbh/WWFNoMercyRecomp', recomp: 'WWF No Mercy: Recompiled by jessetbh', license: 'see upstream', rom: 'WWF No Mercy (USA)' },
    { key: 'mariotennis', name: 'Mario Tennis', url: 'https://n64hub.com/mario-tennis/', repo: 'Ieatzcrayonz/MarioTennisRecomp', recomp: 'Mario Tennis: Recompiled by Ieatzcrayonz', license: 'see upstream', rom: 'Mario Tennis (USA)' },
    { key: 'perfectdark', name: 'Perfect Dark', url: 'https://n64hub.com/perfect-dark/', repo: 'n64hub/perfect-dark-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Perfect Dark (USA)' },
    { key: 'sm64', name: 'Super Mario 64', url: 'https://n64hub.com/super-mario-64/', repo: 'n64hub/super-mario-64-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Super Mario 64 (USA)' },
    { key: 'fzerox', name: 'F-Zero X', url: 'https://n64hub.com/f-zero-x/', repo: 'n64hub/f-zero-x-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'F-Zero X (USA)' },
    { key: 'marioparty', name: 'Mario Party', url: 'https://n64hub.com/mario-party/', repo: 'n64hub/mario-party-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Mario Party (USA)' },
    { key: 'marioparty2', name: 'Mario Party 2', url: 'https://n64hub.com/mario-party-2/', repo: 'n64hub/mario-party-2-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Mario Party 2 (USA)' },
    { key: 'marioparty3', name: 'Mario Party 3', url: 'https://n64hub.com/mario-party-3/', repo: 'n64hub/mario-party-3-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Mario Party 3 (USA)' },
    { key: 'smashbros', name: 'Super Smash Bros.', url: 'https://n64hub.com/super-smash-bros/', repo: 'n64hub/super-smash-bros-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Super Smash Bros. (USA)' },
    { key: 'papermario', name: 'Paper Mario', url: 'https://n64hub.com/paper-mario/', repo: 'n64hub/paper-mario-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Paper Mario (USA)' },
    { key: 'mariogolf', name: 'Mario Golf', url: 'https://n64hub.com/mario-golf/', repo: 'n64hub/mario-golf-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Mario Golf (USA)' },
    { key: 'rayman2', name: 'Rayman 2', url: 'https://n64hub.com/rayman-2/', repo: 'n64hub/rayman-2-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Rayman 2 (USA)' },
    { key: 'goinquackers', name: "Donald Duck: Goin' Quackers", url: 'https://n64hub.com/goin-quackers/', repo: 'n64hub/donald-duck-goin-quackers-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: "Donald Duck: Goin' Quackers (USA)" },
    { key: 'dinosaurplanet', name: 'Dinosaur Planet', url: 'https://n64hub.com/dinosaur-planet/', repo: 'n64hub/dinosaur-planet-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Dinosaur Planet (USA)' },
    { key: 'turok', name: 'Turok: Dinosaur Hunter', url: 'https://n64hub.com/turok-dinosaur-hunter/', repo: 'n64hub/turok-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Turok: Dinosaur Hunter (USA)' },
    { key: 'turok2', name: 'Turok 2: Seeds of Evil', url: 'https://n64hub.com/turok-2/', repo: 'n64hub/turok-2-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Turok 2: Seeds of Evil (USA)' },
    { key: 'turok3', name: 'Turok 3: Shadow of Oblivion', url: 'https://n64hub.com/turok-3/', repo: 'n64hub/turok-3-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Turok 3: Shadow of Oblivion (USA)' },
    { key: 'excitebike64', name: 'Excitebike 64', url: 'https://n64hub.com/excitebike-64/', repo: 'n64hub/excitebike-64-recomp', recomp: "this project's own recomp", license: 'GPL-3.0', rom: 'Excitebike 64 (USA)' }
];


var N64_REGISTRY = {};
N64HUB_GAMES.forEach(function (game) { N64_REGISTRY[game.key] = game; });
// Internationalization (8 languages, same key set as topalm.js / tops2.js).

// ---- helpers -------------------------------------------------------------
function $(id) { return document.getElementById(id); }

// ---- game resolution -----------------------------------------------------
var currentGameKey = new URLSearchParams(window.location.search).get('game');
var isCurrentGameValid = Boolean(currentGameKey && Object.prototype.hasOwnProperty.call(N64_REGISTRY, currentGameKey));
var currentGame = isCurrentGameValid ? N64_REGISTRY[currentGameKey] : { name: t('game_n64recomp_invalid_game'), url: '' };

// ---- player --------------------------------------------------------------
var player = HotlinkPlayer.createPlayer({
    frameId: 'n64Frame', overlayId: 'loadingOverlay', url: function () { return currentGame.url || N64HUB_HOME; }, newTabUrl: function () { return currentGame.url || N64HUB_HOME; }
});

function showPlayer(title) {
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('playerSection').classList.add('active');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_diablo_playing', title || 'N64');
    document.getElementById('resetBtn').style.display = '';
    document.getElementById('fullscreenBtn').style.display = '';
}

function playN64Recomp() {
    if (!document.getElementById('n64Frame')) return;
    if (!isCurrentGameValid) { gameI18nToast('game_n64recomp_invalid_game'); return; }
    showPlayer(currentGame.name);
    player.start();
}

function stopPlayback() {
    player.stop();
    document.getElementById('playerSection').classList.remove('active');
    document.getElementById('uploadSection').classList.remove('hidden');
    gameI18nSetText(document.getElementById('pageTitle'), 'game_n64recomp_page_title');
    document.getElementById('resetBtn').style.display = 'none';
    document.getElementById('fullscreenBtn').style.display = 'none';
}

// ---- navigation and controls ---------------------------------------------
$('fullscreenBtn').addEventListener('click', function () {
    var frame = $('n64Frame');
    if (!frame) return;
    if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
    } else if (frame.requestFullscreen) {
        frame.requestFullscreen();
    } else if (frame.webkitRequestFullscreen) {
        frame.webkitRequestFullscreen();
    }
});

var demoOpenBtn = $('demoOpenBtn');
if (isCurrentGameValid) {
    demoOpenBtn.addEventListener('click', playN64Recomp);
} else {
    demoOpenBtn.disabled = true;
    demoOpenBtn.setAttribute('data-i18n-title', 'game_n64recomp_invalid_game');
    demoOpenBtn.title = t('game_n64recomp_invalid_game');
    gameI18nToast('game_n64recomp_invalid_game');
}

$('backBtn').addEventListener('click', function () {
    if ($('playerSection').classList.contains('active')) { stopPlayback(); return; }
    window.location.href = '../routes/game.html?category=recomp';
});
$('resetBtn').addEventListener('click', stopPlayback);

$('instructionsHeader').addEventListener('click', function () {
    $('instructionsContent').classList.toggle('hidden');
    var icon = $('instructionsToggle');
    if (icon) {
        icon.style.transform = $('instructionsContent').classList.contains('hidden') ? '' : 'rotate(180deg)';
    }
});

// ---- init ----------------------------------------------------------------
(function () {
    var title = document.querySelector('.upload-title');
    if (title) {
        // A valid game name is data: remove the static dictionary key so a
        // language switch cannot replace the selected game with the page title.
        title.removeAttribute('data-i18n');
        if (isCurrentGameValid) {
            title.textContent = currentGame.name;
        } else {
            gameI18nSetText(title, 'game_n64recomp_page_title');
        }
    }
    var icon = document.querySelector('.upload-icon i');
    if (icon) icon.className = 'fas fa-gamepad';
    var link = $('demoOpenNewTab');
    if (link) {
        link.href = currentGame.url || N64HUB_HOME;
        gameI18nSetText(link, 'game_n64recomp_open_in_new_tab');
    }
})();
applyI18n();
