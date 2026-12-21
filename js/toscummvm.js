// ScummVM Page JavaScript - official Emscripten player hot-linked from
// scummvm.kuendig.io. Only public demo data is referenced by the presets below;
// no engine, game data or save files are bundled here.

var SCUMVM_BASE = 'https://scummvm.kuendig.io/scummvm.html';

// Demo/freeware entries from the public games.json + data index. Paths are
// verified against https://scummvm.kuendig.io/data/ before release. Literal
// URLs keep the shared URL checker able to resolve the registry without
// evaluating page helpers.
var SCUMVM_GAMES = [
    {
        name: "The Curse of Monkey Island (Demo)",
        path: "comi-win-large-demo-en",
        gameId: "scumm:comi",
        desc: "Windows Large Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/comi-win-large-demo-en scumm:comi"
    },
    {
        name: "The Secret of Monkey Island (Amiga Demo)",
        path: "monkey1-amiga-demo-en",
        gameId: "scumm:monkey",
        desc: "Amiga Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/monkey1-amiga-demo-en scumm:monkey"
    },
    {
        name: "Maniac Mansion (C64 Demo)",
        path: "maniac-c64-demo-en",
        gameId: "scumm:maniac",
        desc: "Commodore 64 Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/maniac-c64-demo-en scumm:maniac"
    },
    {
        name: "Grim Fandango (Large Demo)",
        path: "grim-win-demo2-en",
        gameId: "grim:grim",
        desc: "Windows Large Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/grim-win-demo2-en grim:grim"
    },
    {
        name: "Bedlam in SkyLand (CD Demo)",
        path: "sky-dos-v0365-cd-demo-en",
        gameId: "sky:sky",
        desc: "DOS v0365 CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/sky-dos-v0365-cd-demo-en sky:sky"
    },
    {
        name: "Simon the Sorcerer (CD Demo)",
        path: "simon1-acorn-cd-demo-en",
        gameId: "agos:simon1",
        desc: "Acorn 32-bit CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/simon1-acorn-cd-demo-en agos:simon1"
    },
    {
        name: "Simon the Sorcerer 2 (CD Demo)",
        path: "simon2-dos-cd-demo-en",
        gameId: "agos:simon2",
        desc: "DOS CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/simon2-dos-cd-demo-en agos:simon2"
    },
    {
        name: "Primordia (Demo)",
        path: "primordia-demo",
        gameId: "ags:primordia",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/primordia-demo ags:primordia"
    },
    {
        name: "Resonance (Demo)",
        path: "resonance-demo",
        gameId: "ags:resonance",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/resonance-demo ags:resonance"
    },
    {
        name: "Shardlight (Demo)",
        path: "shardlight-demo",
        gameId: "ags:shardlight",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/shardlight-demo ags:shardlight"
    },
    {
        name: "Technobabylon (Demo)",
        path: "technobabylon-demo",
        gameId: "ags:technobabylon",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/technobabylon-demo ags:technobabylon"
    },
    {
        name: "Gemini Rue (Demo)",
        path: "gemini_rue-demo",
        gameId: "ags:geminirue",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/gemini_rue-demo ags:geminirue"
    },
    {
        name: "The Blackwell Legacy (Demo)",
        path: "blackwell_legacy-demo",
        gameId: "ags:blackwell1",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/blackwell_legacy-demo ags:blackwell1"
    },
    {
        name: "Blackwell Unbound (Demo)",
        path: "blackwell_unbound-demo",
        gameId: "ags:blackwell2",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/blackwell_unbound-demo ags:blackwell2"
    },
    {
        name: "The Blackwell Convergence (Demo)",
        path: "blackwell_convergence-demo",
        gameId: "ags:blackwell3",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/blackwell_convergence-demo ags:blackwell3"
    },
    {
        name: "The Blackwell Deception (Demo)",
        path: "blackwell_deception-demo",
        gameId: "ags:blackwell4",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/blackwell_deception-demo ags:blackwell4"
    },
    {
        name: "The Blackwell Epiphany (Demo)",
        path: "blackwell_epiphany-demo",
        gameId: "ags:blackwell5",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/blackwell_epiphany-demo ags:blackwell5"
    },
    {
        name: "Meet the Mediaband (Freeware)",
        path: "meetmediaband",
        gameId: "director:mediaband",
        desc: "Freeware",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/meetmediaband director:mediaband"
    },
    {
        name: "Drascula: The Vampire Strikes Back (Freeware)",
        path: "drascula-1.0",
        gameId: "drascula:drascula",
        desc: "Freeware Version (English)",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/drascula-1.0 drascula:drascula"
    },
    {
        name: "Dreamweb (Amiga Demo)",
        path: "dreamweb-amiga-demo-en",
        gameId: "dreamweb:dreamweb",
        desc: "Amiga Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/dreamweb-amiga-demo-en dreamweb:dreamweb"
    },
    {
        name: "The Dig (DOS CD Demo)",
        path: "dig-dos-demo-en",
        gameId: "scumm:dig",
        desc: "DOS CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/dig-dos-demo-en scumm:dig"
    },
    {
        name: "Full Throttle (DOS Demo)",
        path: "ft-dos-demo-en",
        gameId: "scumm:ft",
        desc: "DOS Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/ft-dos-demo-en scumm:ft"
    },
    {
        name: "Sam and Max Hit the Road (DOS CD Demo)",
        path: "samnmax-dos-cd-demo-en",
        gameId: "scumm:samnmax",
        desc: "DOS CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/samnmax-dos-cd-demo-en scumm:samnmax"
    },
    {
        name: "Leisure Suit Larry 7 (DOS Demo)",
        path: "lsl7-dos-demo-en",
        gameId: "sci:lsl7",
        desc: "DOS Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/lsl7-dos-demo-en sci:lsl7"
    },
    {
        name: "Gabriel Knight 1 (DOS Demo)",
        path: "gk1-dos-demo-en",
        gameId: "sci:gk1",
        desc: "DOS Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/gk1-dos-demo-en sci:gk1"
    },
    {
        name: "Freddy Pharkas (DOS Demo)",
        path: "freddypharkas-dos-demo2-en",
        gameId: "sci:freddypharkas",
        desc: "DOS Alternative Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/freddypharkas-dos-demo2-en sci:freddypharkas"
    },
    {
        name: "Space Quest 6 (DOS Demo)",
        path: "sq6-dos-demo-en",
        gameId: "sci:sq6",
        desc: "DOS Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/sq6-dos-demo-en sci:sq6"
    },
    {
        name: "Shivers (Windows CD Demo)",
        path: "shivers-win-cd-demo-en",
        gameId: "sci:shivers",
        desc: "Windows CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/shivers-win-cd-demo-en sci:shivers"
    },
    {
        name: "Escape from Monkey Island (Windows Demo)",
        path: "monkey4-win-cd-demo-en",
        gameId: "grim:monkey4",
        desc: "Windows CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/monkey4-win-cd-demo-en grim:monkey4"
    },
    {
        name: "Myst (Windows CD Demo)",
        path: "myst-win-cd-demo-en",
        gameId: "mohawk:myst",
        desc: "Windows CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/myst-win-cd-demo-en mohawk:myst"
    },
    {
        name: "Riven (Windows Demo)",
        path: "riven-win-demo-en",
        gameId: "mohawk:riven",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/riven-win-demo-en mohawk:riven"
    },
    {
        name: "The Flight of the Amazon Queen (Demo)",
        path: "queen-amiga-demo2-en",
        gameId: "queen:queen",
        desc: "Amiga Alternative Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/queen-amiga-demo2-en queen:queen"
    },
    {
        name: "Lure of the Temptress (Demo)",
        path: "lure-st-demo-en",
        gameId: "lure:lure",
        desc: "Atari ST Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/lure-st-demo-en lure:lure"
    },
    {
        name: "Broken Sword 2.5 (Freeware)",
        path: "sword25-v1.0",
        gameId: "sword25:sword25",
        desc: "Freeware Version",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/sword25-v1.0 sword25:sword25"
    },
    {
        name: "The Longest Journey (Demo)",
        path: "tlj-demo-en",
        gameId: "stark:tlj",
        desc: "Windows Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/tlj-demo-en stark:tlj"
    },
    {
        name: "The Neverhood (Demo)",
        path: "neverhood-win-demo2-en",
        gameId: "neverhood:neverhood",
        desc: "Windows Alternative Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/neverhood-win-demo2-en neverhood:neverhood"
    },
    {
        name: "Nippon Safes Inc. (Demo)",
        path: "nippon-amiga-demo-en",
        gameId: "parallaction:nippon",
        desc: "Amiga Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/nippon-amiga-demo-en parallaction:nippon"
    },
    {
        name: "Guild of Thieves (Freeware)",
        path: "gotfree",
        gameId: "got:got",
        desc: "Freeware",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/gotfree got:got"
    },
    {
        name: "Hugo 1 (DOS Demo)",
        path: "hugo1-dos-1.1-demo-en",
        gameId: "hugo:hugo1",
        desc: "DOS V1.1 Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/hugo1-dos-1.1-demo-en hugo:hugo1"
    },
    {
        name: "Discworld (DOS CD Demo)",
        path: "dw-dos-cd-demo-en",
        gameId: "tinsel:dw",
        desc: "DOS CD Demo",
        url: "https://scummvm.kuendig.io/scummvm.html#--path=/data/games/dw-dos-cd-demo-en tinsel:dw"
    }
];

function $(id) { return document.getElementById(id); }

var currentScummvmUrl = SCUMVM_BASE;
var player = HotlinkPlayer.createPlayer({
    frameId: 'scummvmFrame',
    overlayId: 'loadingOverlay',
    url: function () { return currentScummvmUrl; },
    newTabUrl: function () { return SCUMVM_BASE; }
});

function buildGameList() {
    var select = $('gameSelect');
    if (!select) return;
    var input = $('gameSearch');
    var query = input ? (input.value || '').toLowerCase().trim() : '';
    var previous = select.value;
    select.innerHTML = '';
    var first = '';
    SCUMVM_GAMES.forEach(function (game, idx) {
        var haystack = [game.name, game.path, game.gameId, game.desc || ''].join(' ').toLowerCase();
        if (query && haystack.indexOf(query) === -1) return;
        var option = document.createElement('option');
        option.value = String(idx);
        option.textContent = game.name + ' — ' + game.desc;
        select.appendChild(option);
        if (!first) first = option.value;
    });
    var noResults = $('noResults');
    if (noResults) noResults.classList.toggle('hidden', select.options.length !== 0);
    if (select.querySelector('option[value="' + previous + '"]')) select.value = previous;
    else if (first) select.value = first;
}

function showPlayer(title) {
    $('uploadSection').classList.add('hidden');
    $('playerSection').classList.add('active');
    gameI18nSetText($('pageTitle'), 'game_palm_playing', title);
    $('resetBtn').style.display = '';
    $('fullscreenBtn').style.display = '';
    gameI18nSetTitle('game_palm_playing', title + ' - ScummVM - Easy Web TV');
}

function stopPlayback() {
    player.stop();
    $('playerSection').classList.remove('active');
    $('uploadSection').classList.remove('hidden');
    gameI18nSetText($('pageTitle'), 'game_webgame_page_title', ' - ScummVM');
    $('resetBtn').style.display = 'none';
    $('fullscreenBtn').style.display = 'none';
    gameI18nSetTitle('game_webgame_page_title', ' - ScummVM - Easy Web TV');
}

function launchSelected() {
    var select = $('gameSelect');
    if (!select || !$('scummvmFrame') || !select.options.length) return;
    var game = SCUMVM_GAMES[Number(select.value) || 0];
    if (!game) return;
    currentScummvmUrl = game.url;
    showPlayer(game.name);
    player.start();
}

document.getElementById('demoOpenBtn').addEventListener('click', launchSelected);

document.getElementById('backBtn').addEventListener('click', function () {
    if ($('playerSection').classList.contains('active')) {
        stopPlayback();
        return;
    }
    window.location.href = '../routes/game.html?category=recomp';
});
document.getElementById('resetBtn').addEventListener('click', stopPlayback);

document.getElementById('instructionsHeader').addEventListener('click', function () {
    var content = $('instructionsContent');
    content.classList.toggle('hidden');
    var icon = $('instructionsToggle');
    if (icon) icon.style.transform = content.classList.contains('hidden') ? '' : 'rotate(180deg)';
});

// The upstream player does not expose its own fullscreen button, so request
// fullscreen on the host iframe (allowed via allow="fullscreen" in the markup).
document.getElementById('fullscreenBtn').addEventListener('click', function () {
    var frame = $('scummvmFrame');
    if (!frame) return;
    if (document.fullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen();
    } else if (frame.requestFullscreen) {
        var request = frame.requestFullscreen();
        if (request && request.catch) request.catch(function () { /* fullscreen denied */ });
    } else if (frame.webkitRequestFullscreen) {
        var webkitRequest = frame.webkitRequestFullscreen();
        if (webkitRequest && webkitRequest.catch) webkitRequest.catch(function () { /* fullscreen denied */ });
    }
});

var searchInput = $('gameSearch');
if (searchInput) searchInput.addEventListener('input', buildGameList);
gameI18nSetTitle('game_webgame_page_title', ' - ScummVM - Easy Web TV');
buildGameList();
applyI18n();
