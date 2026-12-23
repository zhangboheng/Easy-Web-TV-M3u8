// Regression checks for the v8.5.3 game-module bug batch.
// Run with: node scripts/checks/check-game-regressions.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const maybeRead = (rel) => fs.existsSync(path.join(root, rel)) ? read(rel) : '';
const failures = [];
function check(condition, message) {
    if (!condition) failures.push(message);
}

const togame = read('js/togame.js');
const gamesMatch = togame.match(/var games = \[([\s\S]*?)\n\];/);
check(Boolean(gamesMatch), 'togame.js games array not found');
const games = gamesMatch ? eval('[' + gamesMatch[1] + ']') : [];

const vita = read('js/tovita.js');
const webgame = read('js/towebgame.js');
const webgameHtml = read('routes/webgame.html');
const diabloHtml = read('routes/diablo.html');
const z2rsHtml = read('routes/z2rs.html');
const ps2Html = read('routes/ps2.html');
const vitaHtml = read('routes/vita.html');
const readme = read('README.md');
const indexJs = read('js/index.js');
const indexHtml = read('index.html');
const novelHtml = read('catalogues/novelplay.html');
const musicJs = read('js/music.js');
const styleCss = read('css/style.css');
const checksYml = read('.github/workflows/checks.yml');
// i18n pairs moved to JSON in v8.6.0; syntax checks use the js/*.js glob.
const i18nPairsRaw = read('scripts/checks/i18n-pairs.json');
const syntaxGlobOk = /js\/\*\.js/.test(checksYml);
const emulatorJs = read('js/emulatorjs.js');
const emulatorJsHtml = read('routes/emulatorjs.html');
const sw = read('sw.js');

// Game detail copy now lives in the shared game dictionary. Load its en
// baseline once so the legacy per-language assertions can be replaced with
// canonical key assertions (and no private table can creep back in).
const gameManifest = JSON.parse(read('scripts/checks/game-i18n-manifest.json'));
const gameEn = (function () {
    const sandbox = {
        window: {}, console,
        navigator: { language: 'en' },
        document: {
            documentElement: { setAttribute() {} }, querySelectorAll: () => [],
            querySelector: () => null, getElementById: () => null,
            createElement: () => ({}), addEventListener() {}, head: { appendChild() {} }
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(read('js/translations.js') + '\n' + read('js/game-translations.js') +
        '\n;globalThis.__gameEn = gameTranslations.en;', sandbox);
    return sandbox.__gameEn;
})();
function gameKey(jsRel, legacyKey) {
    const entry = gameManifest.pages.find((p) => p.js === jsRel);
    return entry && entry.keys[legacyKey];
}
function gameValue(jsRel, legacyKey) {
    const key = gameKey(jsRel, legacyKey);
    return key ? gameEn[key] : '';
}
function gamePageHas(jsRel, re) {
    const entry = gameManifest.pages.find((p) => p.js === jsRel);
    return !!entry && Object.values(entry.keys || {}).some((k) => re.test(gameEn[k] || ''));
}


// 1. Vita back navigation must return to the emulator category.
check(/game\.html\?category=emulator/.test(vita), 'Vita back link does not use category=emulator');
check(!/game\.html\?category=mobile/.test(vita), 'Vita back link still uses category=mobile');

// 2. Exactly one Sega CD card, pointing at the BIOS-aware platform parameter.
const segaCd = games.filter((g) => g.platform === 'Sega CD');
check(segaCd.length === 1, 'expected exactly one Sega CD card, found ' + segaCd.length);
check(
    games.every((g) => g.platform !== 'Sega CD' || /platform=segacd/.test(g.url)),
    'Sega CD cards must include platform=segacd'
);

// 3. Embedded players must not promise persistent browser storage.
for (const [name, jsRel] of [['ps2', 'js/tops2.js'], ['vita', 'js/tovita.js']]) {
    check(/link\.href = \w+/.test(read(jsRel)), name + ' new-tab link is not wired to its URL constant');
    const hint = gameValue(jsRel, 'demoHint');
    check(/tab/i.test(hint), name + ' demoHint does not explain the persistent new-tab option');
}
for (const [name, html] of [['ps2', ps2Html], ['vita', vitaHtml]]) {
    check(/open in a new tab/i.test(html), name + ' static HTML fallback lacks new-tab guidance');
}
check(!/nothing is uploaded\);[\s\S]{0,200}stay in your browser/.test(readme), 'README still promises persistent browser storage for credentialless embeds');

// 4. Unknown Web Game keys must be reported, not silently replaced by 2048.
check(!/return WEBGAME_REGISTRY\['2048'\]/.test(webgame), 'towebgame.js still silently falls back to 2048');
check(Boolean(gameKey('js/towebgame.js', 'invalidGame')), 'towebgame.js has no invalid-game i18n key');
check(/demoOpenBtn.*disabled|disabled.*demoOpenBtn/.test(webgame), 'towebgame.js does not disable launch on invalid game key');

// 5. Cosmetic and documentation drift.
check(!/Starting RA2 VM/.test(diabloHtml), 'Diablo fallback still says RA2 VM');
check(!/Starting RA2 VM/.test(z2rsHtml), 'Zelda II fallback still says RA2 VM');
check(!/<span data-i18n="tabDemo">Emulator<\/span>/.test(webgameHtml), 'Web Game fallback tab still says Emulator');
check(!/}\/\/ ---- fullscreen/.test(webgame), 'towebgame.js still has }// formatting');
check(!/18 catalogue files/.test(readme), 'README still says 18 catalogue files');
check(!/across 29 JSON files/.test(readme), 'README still says 29 JSON files');
check(/All 43 EmulatorJS-based/.test(readme), 'README does not say 43 EmulatorJS emulators');
check(!/50 platforms/.test(readme), 'README still says 50 platforms');

// 6. Recently played is a dedicated sidebar view, not an All-page shelf.
const gameHtml = read('routes/game.html');
check(/data-category="recent"/.test(gameHtml), 'game sidebar has no recently-played entry');
check(/fa-clock-rotate-left/.test(gameHtml), 'recently-played sidebar entry lacks a clock icon');
check(!/recent-section/.test(togame), 'togame.js still renders the recent shelf');
check(/data-category="textgames"/.test(gameHtml), 'game sidebar has no text games entry');
check(/fa-book-open/.test(gameHtml), 'text games sidebar entry lacks a book icon');
check(/data-category="boardgames"/.test(gameHtml), 'game sidebar has no board games entry');
check(/fa-chess-board/.test(gameHtml), 'board games sidebar entry lacks a chessboard icon');
check(/data-category="favorites"/.test(gameHtml), 'game sidebar has no favorites entry');
check(/fa-star/.test(gameHtml), 'favorites sidebar entry lacks a star icon');
check(/currentCategory === 'favorites'/.test(togame), 'togame.js has no dedicated favorites view');
check(/favoriteGamesHtml/.test(togame), 'togame.js has no favorites renderer');
check(/tgT\('noFavs'\)/.test(togame), 'favorites view has no shared empty state message');
check(/game\.name\.toLowerCase\(\).indexOf\(q\).*game\.platform/.test(togame) ||
      /game\.platform[\s\S]{0,120}toLowerCase/.test(togame), 'game search does not match platform names');
check(!/recent-row/.test(gameHtml), 'game.html still styles the recent shelf');
check(/currentCategory === 'recent'/.test(togame), 'togame.js has no dedicated recent view');
check(/tgT\('noRecent'\)/.test(togame), 'recent view has no shared empty state message');
check(/recent-empty/.test(gameHtml), 'recent empty state has no centering rule');
check(/\.recent-empty[\s\S]*?min-height:\s*60vh/.test(gameHtml), 'recent empty state is not vertically centered');

// 7. Games render incrementally (Theater-style infinite scroll) so All Games
// does not build one huge DOM as the catalogue grows.
check(/var GAMES_PER_PAGE\s*=\s*\d+/.test(togame), 'togame.js has no page-size constant');
check(/var visibleGames/.test(togame), 'togame.js has no filtered-games state');
check(/var renderedGameCount/.test(togame), 'togame.js has no rendered-count state');
check(/function loadMoreGames/.test(togame), 'togame.js has no incremental load function');
check(/function checkAutoLoadGames/.test(togame), 'togame.js has no wide-screen auto-load fallback');
check(/id="loadMoreIndicator"/.test(gameHtml), 'game.html has no load-more indicator');
check(/mainContent['"]\)\.addEventListener\(['"]scroll/.test(togame), 'togame.js does not listen for main-content scrolling');

// 8. Browser-native dialogs bypass the app theme. All app-level prompts must
// use the themed ConfirmModal/ErrorToast instead.
check(!/(^|[^.[:alnum:]_])(confirm|alert|prompt)\s*\(/.test(indexJs), 'index.js still uses a native confirm/alert/prompt dialog');
check(!/(^|[^.[:alnum:]_])(confirm|alert|prompt)\s*\(/.test(musicJs), 'music.js still uses a native confirm/alert/prompt dialog');
check(/const ConfirmModal\s*=/.test(indexJs), 'index.js has no themed ConfirmModal');
check(/ConfirmModal\.show\(/.test(indexJs), 'index.js does not show the themed ConfirmModal');
check(/id="confirm-modal"/.test(indexHtml), 'index.html has no themed confirm modal');
check(/id="modalOverlay"/.test(novelHtml), 'novelplay.html has no themed confirm modal');
check(/ConfirmDialog\.show\(/.test(indexJs), 'index.js does not route confirmations through ConfirmDialog');
check(/\.confirm-modal-overlay/.test(styleCss), 'style.css has no themed confirm-modal styles');
check(/function showMusicError/.test(musicJs), 'music.js has no themed fallback for playback errors');

// 9. EmulatorJS stable additions: first low-risk batch.
const newEmulatorCards = [
    { platform: 'ZX81/ZX80', core: '81', image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/ZX81.png' },
    { platform: 'Thomson MO/TO', core: 'crocods', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Thomson_MO5-IMG_1732.jpg/330px-Thomson_MO5-IMG_1732.jpg' },
    { platform: 'Philips CD-i', core: 'same_cdi', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Philips_CD-i_210_player_%2830179599718%29.jpg/330px-Philips_CD-i_210_player_%2830179599718%29.jpg' }
];
newEmulatorCards.forEach(({ platform, core, image }) => {
    const card = games.filter((g) => g.platform === platform);
    check(card.length === 1, 'expected exactly one ' + platform + ' card, found ' + card.length);
    check(card.length === 1 && card[0].category === 'emulator', platform + ' is not in the emulator category');
    check(card.length === 1 && card[0].url === '../routes/emulatorjs.html?core=' + core,
        platform + ' does not point at the EmulatorJS ' + core + ' core');
    check(card.length === 1 && card[0].image === image, platform + ' does not use its dedicated hosted image');
    check(/^https:\/\/(raw\.githubusercontent\.com|upload\.wikimedia\.org)\//.test(card.length === 1 ? card[0].image : ''), platform + ' image must be a hosted network image');
    check(new RegExp("'" + core + "':").test(emulatorJs), 'emulatorjs.js has no ' + core + ' core-to-platform mapping');
});
check(/^\s*'p': '81',/m.test(emulatorJs), 'emulatorjs.js does not detect .p files as ZX81 core');
check(/^\s*'tzx': '81',/m.test(emulatorJs), 'emulatorjs.js does not map .tzx to ZX81 core');
check(/^\s*'dsk': 'crocods',/m.test(emulatorJs), 'emulatorjs.js does not map .dsk to Thomson core');
check(/^\s*'chd': 'same_cdi',/m.test(emulatorJs), 'emulatorjs.js does not map .chd to CD-i core');
check(/^\s*'cue': 'same_cdi',/m.test(emulatorJs), 'emulatorjs.js does not map .cue to CD-i core');
check(/accept="[^"]*\.p[^"]*"/.test(emulatorJsHtml), 'emulator upload accept list lacks .p files');
check(/accept="[^"]*\.dsk[^"]*"/.test(emulatorJsHtml), 'emulator upload accept list lacks .dsk files');
check(/accept="[^"]*\.chd[^"]*"/.test(emulatorJsHtml), 'emulator upload accept list lacks .chd files');

// 9b. NeoGeo BIOS. FBNeo arcade cores only start when a complete "neogeo.zip"
// ARCHIVE is in their FS search paths, and EmulatorJS resolves EJS_biosUrl
// relative to the page - so the file must sit at routes/neogeo.zip with exactly
// that name. There used to be a byte-identical routes/bios/neogeo.zip that no
// code ever fetched; it was removed, and these checks keep it from coming back.
const neogeoZip = path.join(root, 'routes', 'neogeo.zip');
check(fs.existsSync(neogeoZip), 'routes/neogeo.zip (NeoGeo BIOS) is missing - FBNeo arcade games cannot start');
check(fs.existsSync(neogeoZip) && fs.statSync(neogeoZip).size > 1024 * 1024,
    'routes/neogeo.zip is too small to be a complete NeoGeo BIOS archive');
check(/var EJS_biosUrl = 'neogeo\.zip';/.test(emulatorJs),
    'emulatorjs.js must hand EmulatorJS a biosUrl named exactly "neogeo.zip"');
check(/var EJS_dontExtractBIOS = true;/.test(emulatorJs),
    'emulatorjs.js must keep EJS_dontExtractBIOS = true (the core needs the .zip, not loose files)');
check(!fs.existsSync(path.join(root, 'routes', 'bios', 'neogeo.zip')),
    'routes/bios/neogeo.zip is an unused duplicate - keep only routes/neogeo.zip');
check(!/routes\/bios\//.test(emulatorJs),
    'emulatorjs.js still points users at routes/bios/, the BIOS lives in routes/');
const biosMissing = gameValue('js/emulatorjs.js', 'biosMissing');
check(/routes\//.test(biosMissing), 'every BIOS message must name the routes/ folder that actually holds the BIOS');


// Engine page copy is validated through the shared canonical dictionary by
// check-i18n.js; this file only pins the migration-specific invariants.

// 10. Preset JSON files. ZX81 has a curated freeware/homebrew set; Thomson and
// CD-i intentionally ship with empty lists so the preset control can hide cleanly.
const zx81Json = JSON.parse(read('data/roms/zx81.json'));
const thomsonJson = JSON.parse(read('data/roms/thomson.json'));
const cdiJson = JSON.parse(read('data/roms/cdi.json'));
check(zx81Json.platform === 'zx81' && zx81Json.core === '81', 'ZX81 preset JSON metadata is wrong');
check(zx81Json.games.length >= 10, 'ZX81 preset list is too small');
check(zx81Json.games.every((g) => /^https:\/\/raw\.githubusercontent\.com\/Retronissen\//.test(g.url)),
    'ZX81 presets must come from the credited freeware repository');
check(zx81Json.games.every((g) => /\.p$/i.test(g.filename)), 'ZX81 presets must be .p program files');
check(zx81Json.games.every((g) => /Kurt-Arne Johnsen/.test(g.name)), 'ZX81 presets must credit the author');
check(thomsonJson.platform === 'thomson' && thomsonJson.core === 'crocods' && thomsonJson.games.length === 0,
    'Thomson preset JSON must be a valid empty list');
check(cdiJson.platform === 'cdi' && cdiJson.core === 'same_cdi' && cdiJson.games.length === 0,
    'CD-i preset JSON must be a valid empty list');

// Additional regression checks for later hot-linked platform pages.
const macJs = maybeRead('js/tomac.js');
const macHtml = maybeRead('routes/mac.html');
const macCard = games.filter((g) => g.platform === 'Classic Mac');
check(macCard.length === 1, 'expected exactly one Classic Mac card, found ' + macCard.length);
check(macCard.length === 1 && macCard[0].category === 'retropc', 'Classic Mac is not in the retropc category');
check(macCard.length === 1 && macCard[0].url === '../routes/mac.html', 'Classic Mac does not point at routes/mac.html');
check(macCard.length === 1 && macCard[0].image === 'https://cdn.simpleicons.org/apple/ffffff', 'Classic Mac does not use the light Apple icon');
check(/^https:\/\/cdn\.simpleicons\.org\//.test(macCard.length === 1 ? macCard[0].image : ''), 'Classic Mac image must be a colored Simple Icons CDN URL');
check(/MAC_HOME\s*=\s*'https:\/\/infinitemac\.org\/'/.test(macJs), 'tomac.js has no dedicated MAC_HOME');
check(/link\.href = MAC_HOME/.test(macJs), 'tomac.js new-tab link should point at MAC_HOME');
check(/game\.html\?category=retropc/.test(macJs), 'Classic Mac back link does not use category=retropc');
check(/SystemJS|System\.import|load/.test(macJs), 'tomac.js does not load the Infinite Mac app');
check(/allow=\"[^\"]*fullscreen/.test(macHtml), 'mac.html iframe does not allow fullscreen');

check(/open in a new tab/i.test(macHtml), 'mac.html static HTML fallback lacks new-tab guidance');
check(i18nPairsRaw.indexOf('js/tomac.js') !== -1 && i18nPairsRaw.indexOf('routes/mac.html') !== -1, 'checks.yml does not run i18n pairs for the Classic Mac page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/tomac.js');
check(!/allowfullscreen/.test(macHtml), 'mac.html iframe has redundant allowfullscreen attribute');
check(/\(v86, BYO Android-x86 image\)/.test(readme), 'README platform table has no Android / v86 row');
const rkJs = maybeRead('js/tork86.js');
const rkHtml = maybeRead('routes/rk86.html');
const rkCard = games.filter((g) => g.platform === 'Radio-86RK');
check(rkCard.length === 1, 'expected exactly one Radio-86RK card, found ' + rkCard.length);
check(rkCard.length === 1 && rkCard[0].category === 'computer', 'Radio-86RK is not in the computer category');
check(rkCard.length === 1 && rkCard[0].url === '../routes/rk86.html', 'Radio-86RK does not point at routes/rk86.html');
check(rkCard.length === 1 && rkCard[0].image === '../images/rk86.svg', 'Radio-86RK does not use its dedicated image');
check(fs.existsSync(path.join(root, 'images/rk86.svg')), 'Radio-86RK image is missing: ../images/rk86.svg');
check(/RK_HOME\s*=\s*'https:\/\/rk86\.ru\/'/.test(rkJs), 'tork86.js has no dedicated RK_HOME');
check(/RK_HOME\s*=\s*'https:\/\/rk86\.ru\/'/.test(rkJs), 'tork86.js has no dedicated RK_HOME');
check(/game\.html\?category=computer/.test(rkJs), 'Radio-86RK back link does not use category=computer');
check(/allow=\"[^\"]*fullscreen/.test(rkHtml), 'rk86.html iframe does not allow fullscreen');

check(/open in a new tab/i.test(rkHtml), 'rk86.html static HTML fallback lacks new-tab guidance');
check(i18nPairsRaw.indexOf('js/tork86.js') !== -1 && i18nPairsRaw.indexOf('routes/rk86.html') !== -1, 'checks.yml does not run i18n pairs for the Radio-86RK page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/tork86.js');
check(!/allowfullscreen/.test(rkHtml), 'rk86.html iframe has redundant allowfullscreen attribute');
check(Boolean(gameKey('js/tork86.js', 'demoHint')), 'tork86.js demoHint must come from the shared game dictionary');
const estyJs = maybeRead('js/toesty.js');
const estyHtml = maybeRead('routes/esty.html');
const estyCard = games.filter((g) => g.platform === 'Atari ST');
check(estyCard.length === 1, 'expected exactly one Atari ST card, found ' + estyCard.length);
check(estyCard.length === 1 && estyCard[0].category === 'computer', 'Atari ST is not in the computer category');
check(estyCard.length === 1 && estyCard[0].url === '../routes/esty.html', 'Atari ST does not point at routes/esty.html');
check(estyCard.length === 1 && estyCard[0].image === 'https://cdn.simpleicons.org/atari/ffffff', 'Atari ST does not use the light Atari icon');
check(/^https:\/\/cdn\.simpleicons\.org\//.test(estyCard.length === 1 ? estyCard[0].image : ''), 'Atari ST image must be a colored Simple Icons CDN URL');
check(/ESTY_HOME\s*=\s*'https:\/\/kaiec\.github\.io\/EstyJS\/'/.test(estyJs), 'toesty.js has no dedicated ESTY_HOME');
check(/link\.href = ESTY_HOME/.test(estyJs), 'toesty.js new-tab link should point at ESTY_HOME');
check(/newTabUrl:\s*ESTY_HOME/.test(estyJs), 'toesty.js shared player official link should point at ESTY_HOME');
check(/href=\"https:\/\/kaiec\.github\.io\/EstyJS\/\"/.test(estyHtml), 'esty.html static new-tab link is not the official EstyJS app');
check(/game\.html\?category=computer/.test(estyJs), 'Atari ST back link does not use category=computer');
check(/allow=\"[^\"]*fullscreen/.test(estyHtml), 'esty.html iframe does not allow fullscreen');
check(/open in a new tab/i.test(estyHtml), 'esty.html static HTML fallback lacks new-tab guidance');
check(i18nPairsRaw.indexOf('js/toesty.js') !== -1 && i18nPairsRaw.indexOf('routes/esty.html') !== -1, 'checks.yml does not run i18n pairs for the Atari ST page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/toesty.js');
check(!/allowfullscreen/.test(estyHtml), 'esty.html iframe has redundant allowfullscreen attribute');
check(/Atari ST \(EstyJS embed\)/.test(readme), 'README platform table has no Atari ST / EstyJS row');
const androidJs = maybeRead('js/toandroid.js');
const androidHtml = maybeRead('routes/android.html');
const androidCard = games.filter((g) => g.platform === 'Android');
check(androidCard.length === 1, 'expected exactly one Android card, found ' + androidCard.length);
check(androidCard.length === 1 && androidCard[0].category === 'mobile', 'Android is not in the mobile category');
check(androidCard.length === 1 && androidCard[0].url === '../routes/android.html', 'Android does not point at routes/android.html');
check(androidCard.length === 1 && androidCard[0].image === 'https://cdn.simpleicons.org/android/3DDC84', 'Android does not use the brand-green Android icon');
check(/^https:\/\/cdn\.simpleicons\.org\//.test(androidCard.length === 1 ? androidCard[0].image : ''), 'Android image must be a colored Simple Icons CDN URL');
check(/V86_RUNTIME\s*=\s*'..\/vendor\/v86\/libv86\.js'/.test(androidJs), 'toandroid.js does not load the vendored v86 engine');
check(/V86_WASM\s*=\s*'..\/vendor\/v86\/v86\.wasm'/.test(androidJs), 'toandroid.js does not load the vendored v86 WASM binary');
check(/bios:\s*\{\s*url:\s*'..\/vendor\/v86\/seabios\.bin'/.test(androidJs), 'toandroid.js does not load the vendored SeaBIOS');
check(/vga_bios:\s*\{\s*url:\s*'..\/vendor\/v86\/vgabios\.bin'/.test(androidJs), 'toandroid.js does not load the vendored VGA BIOS');
check(gamePageHas('js/toandroid.js', /BYO|Bring your own|own Android/i),
    'toandroid.js dictionary must explain BYO image support');
check(/game\.html\?category=mobile/.test(androidJs), 'Android back link does not use category=mobile');
check(i18nPairsRaw.indexOf('js/toandroid.js') !== -1 && i18nPairsRaw.indexOf('routes/android.html') !== -1, 'checks.yml does not run i18n pairs for the Android page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/toandroid.js');
check(/\(v86, BYO Android-x86 image\)/.test(readme), 'README platform table has no Android / v86 row');
const feltJs = maybeRead('js/tofelt.js');
const feltHtml = maybeRead('routes/feltworld.html');
const feltCard = games.filter((g) => g.name === 'Felt World');
check(feltCard.length === 1, 'expected exactly one Felt World card, found ' + feltCard.length);
check(feltCard.length === 1 && feltCard[0].id === 128, 'Felt World card should use id 128');
check(feltCard.length === 1 && feltCard[0].category === 'webgames', 'Felt World is not in the webgames category');
check(feltCard.length === 1 && feltCard[0].url === '../routes/feltworld.html', 'Felt World does not point at routes/feltworld.html');
check(feltCard.length === 1 && feltCard[0].image === 'https://raw.githubusercontent.com/az9713/opus-5.5-open-world-game/master/screenshots/air.jpg', 'Felt World does not use its GitHub-hosted image');
check(/^https:\/\/raw\.githubusercontent\.com\//.test(feltCard.length === 1 ? feltCard[0].image : ''), 'Felt World image must be GitHub-hosted');
check(/FELT_HOME\s*=\s*'https:\/\/az9713\.github\.io\/opus-5\.5-open-world-game\/feltworld\/'/.test(feltJs), 'tofelt.js has no dedicated FELT_HOME');
check(/link\.href = FELT_HOME/.test(feltJs), 'tofelt.js new-tab link should point at FELT_HOME');
check(/newTabUrl:\s*FELT_HOME/.test(feltJs), 'tofelt.js shared player official link should point at FELT_HOME');
check(/href=\"https:\/\/az9713\.github\.io\/opus-5\.5-open-world-game\/feltworld\/\"/.test(feltHtml), 'feltworld.html static new-tab link is not the official Felt World app');
check(/game\.html\?category=webgames/.test(feltJs), 'Felt World back link does not use category=webgames');
check(/allow=\"[^\"]*fullscreen/.test(feltHtml), 'feltworld.html iframe does not allow fullscreen');
check(!/allowfullscreen/.test(feltHtml), 'feltworld.html iframe has redundant allowfullscreen attribute');
check(/open in a new tab/i.test(feltHtml), 'feltworld.html static HTML fallback lacks new-tab guidance');
check(i18nPairsRaw.indexOf('js/tofelt.js') !== -1 && i18nPairsRaw.indexOf('routes/feltworld.html') !== -1, 'checks.yml does not run i18n pairs for the Felt World page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/tofelt.js');
check(!/allowfullscreen/.test(feltHtml), 'feltworld.html iframe has redundant allowfullscreen attribute');
check(/Felt World \(hot-linked embed, MIT\)/.test(readme), 'README platform table has no Felt World / MIT row');
// NOVA LANCER + Casa de Gemas.
const novaJs = maybeRead('js/tonova.js');
const novaHtml = maybeRead('routes/nova.html');
const novaCard = games.filter((g) => g.name === 'NOVA LANCER');
check(novaCard.length === 1, 'expected exactly one NOVA LANCER card, found ' + novaCard.length);
check(novaCard.length === 1 && novaCard[0].id === 131, 'NOVA LANCER card should use id 131');
check(novaCard.length === 1 && novaCard[0].category === 'webgames', 'NOVA LANCER is not in webgames');
check(novaCard.length === 1 && novaCard[0].url === '../routes/nova.html', 'NOVA LANCER route is wrong');
check(novaCard.length === 1 && novaCard[0].image === 'https://raw.githubusercontent.com/tanuu5/nova-lancer/main/docs/screenshots/hero.jpg', 'NOVA LANCER image is wrong');
check(/^https:\/\/raw\.githubusercontent\.com\//.test(novaCard.length === 1 ? novaCard[0].image : ''), 'NOVA LANCER image must be GitHub-hosted');
check(/NOVA_HOME\s*=\s*'https:\/\/tanuu5\.github\.io\/nova-lancer\/'/.test(novaJs), 'tonova.js has no NOVA_HOME');
check(/link\.href = NOVA_HOME/.test(novaJs), 'tonova.js new-tab link is wrong');
check(/game\.html\?category=webgames/.test(novaJs), 'NOVA LANCER back link is wrong');
check(/href=\"https:\/\/tanuu5\.github\.io\/nova-lancer\/\"/.test(novaHtml), 'nova.html new-tab link is wrong');
check(/allow=\"[^\"]*fullscreen/.test(novaHtml), 'nova.html iframe lacks fullscreen permission');
check(!/allowfullscreen/.test(novaHtml), 'nova.html has redundant allowfullscreen');
check(/open in a new tab/i.test(novaHtml), 'nova.html lacks new-tab guidance');
check(i18nPairsRaw.indexOf('js/tonova.js') !== -1 && i18nPairsRaw.indexOf('routes/nova.html') !== -1, 'checks.yml misses NOVA LANCER i18n pair');
check(syntaxGlobOk, 'checks.yml misses NOVA LANCER syntax check');
const casaJs = maybeRead('js/tocasa.js');
const casaHtml = maybeRead('routes/casa.html');
const tamaJs = maybeRead('js/totamaweb.js');
const tamaHtml = maybeRead('routes/tamaweb.html');
const tamaCard = games.filter((g) => g.name === 'Tamaweb');
check(tamaCard.length === 1, 'expected exactly one Tamaweb card, found ' + tamaCard.length);
check(tamaCard.length === 1 && tamaCard[0].url === '../routes/tamaweb.html',
    'Tamaweb card must use the dedicated hotlink route');
check(tamaCard.length === 1 && !/gamebox\/tamaweb/.test(tamaCard[0].image),
    'Tamaweb card must not use a vendored gamebox image');
check(fs.existsSync(path.join(root, 'images/pet.svg')), 'Tamaweb image is missing: images/pet.svg');
check(/https:\/\/autosam\.github\.io\/Tamaweb\//.test(tamaJs),
    'totamaweb.js must point at the official Tamaweb static build');
check(!/openInNewTab\s*:/.test(tamaJs), 'totamaweb.js should not carry the dead openInNewTab copy key (shared player owns the fallback UX)');
check(/id="tamaFrame"/.test(tamaHtml), 'tamaweb.html iframe is missing');
check(i18nPairsRaw.indexOf('js/totamaweb.js') !== -1 && i18nPairsRaw.indexOf('routes/tamaweb.html') !== -1,
    'checks.yml does not run i18n pairs for the Tamaweb page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/totamaweb.js');
check(!fs.existsSync(path.join(root, 'gamebox/tamaweb')), 'vendored gamebox/tamaweb still exists');
check(!/vendored under `gamebox\/tamaweb\/`/.test(readme), 'README still describes Tamaweb as vendored');
const casaCard = games.filter((g) => g.name === 'Casa de Gemas');
check(casaCard.length === 1, 'expected exactly one Casa de Gemas card, found ' + casaCard.length);
check(casaCard.length === 1 && casaCard[0].id === 132, 'Casa de Gemas card should use id 132');
check(casaCard.length === 1 && casaCard[0].category === 'webgames', 'Casa de Gemas is not in webgames');
check(casaCard.length === 1 && casaCard[0].url === '../routes/casa.html', 'Casa de Gemas route is wrong');
check(casaCard.length === 1 && casaCard[0].image === 'https://raw.githubusercontent.com/deepujain/casadegema/main/preview.png', 'Casa de Gemas image is wrong');
check(/^https:\/\/raw\.githubusercontent\.com\//.test(casaCard.length === 1 ? casaCard[0].image : ''), 'Casa de Gemas image must be GitHub-hosted');
check(/CASA_HOME\s*=\s*'https:\/\/deepujain\.github\.io\/casadegema\/'/.test(casaJs), 'tocasa.js has no CASA_HOME');
check(/link\.href = CASA_HOME/.test(casaJs), 'tocasa.js new-tab link is wrong');
check(/game\.html\?category=webgames/.test(casaJs), 'Casa de Gemas back link is wrong');
check(/href=\"https:\/\/deepujain\.github\.io\/casadegema\/\"/.test(casaHtml), 'casa.html new-tab link is wrong');
check(/allow=\"[^\"]*fullscreen/.test(casaHtml), 'casa.html iframe lacks fullscreen permission');
check(!/allowfullscreen/.test(casaHtml), 'casa.html has redundant allowfullscreen');
check(/open in a new tab/i.test(casaHtml), 'casa.html lacks new-tab guidance');
check(i18nPairsRaw.indexOf('js/tocasa.js') !== -1 && i18nPairsRaw.indexOf('routes/casa.html') !== -1, 'checks.yml misses Casa de Gemas i18n pair');
check(syntaxGlobOk, 'checks.yml misses Casa de Gemas syntax check');
check(/NOVA LANCER \(hot-linked embed, MIT\)/.test(readme), 'README has no NOVA LANCER credit');
check(/Casa de Gemas \(hot-linked embed, MIT\)/.test(readme), 'README has no Casa de Gemas credit');
// Papertrails: curated Fable List candidate, generic webgame hot-link player.
const papertrailsCard = games.filter((g) => g.name === 'Papertrails');
check(papertrailsCard.length === 1, 'expected exactly one Papertrails card, found ' + papertrailsCard.length);
check(papertrailsCard.length === 1 && papertrailsCard[0].id === 133, 'Papertrails card should use id 133');
check(papertrailsCard.length === 1 && papertrailsCard[0].category === 'webgames', 'Papertrails is not in webgames');
check(papertrailsCard.length === 1 && papertrailsCard[0].url === '../routes/webgame.html?game=papertrails', 'Papertrails route is wrong');
check(papertrailsCard.length === 1 && papertrailsCard[0].image === 'https://raw.githubusercontent.com/xikhar/papertrails/master/screenshots/hero.png', 'Papertrails image is wrong');
check(/^https:\/\/raw\.githubusercontent\.com\//.test(papertrailsCard.length === 1 ? papertrailsCard[0].image : ''), 'Papertrails image must be GitHub-hosted');
check(/'papertrails':\s*\{\s*name:\s*'Papertrails',\s*url:\s*'https:\/\/xikhar\.github\.io\/papertrails\/',\s*repo:\s*'xikhar\/papertrails',\s*license:\s*'MIT'\s*\}/.test(webgame),
    'towebgame.js has no correct Papertrails registry entry');
check(/Papertrails \(hot-linked embed, MIT\)/.test(readme), 'README has no Papertrails credit');

// 雾锁山门: AI-generated single-HTML 3D action game hot-linked via the generic player.
const wusuomonCard = games.filter((g) => g.name === '雾锁山门 (AI 3D)');
check(wusuomonCard.length === 1, 'expected exactly one 雾锁山门 (AI 3D) card, found ' + wusuomonCard.length);
check(wusuomonCard.length === 1 && wusuomonCard[0].id === 176, '雾锁山门 (AI 3D) card should use id 176');
check(wusuomonCard.length === 1 && wusuomonCard[0].category === 'webgames', '雾锁山门 (AI 3D) is not in webgames');
check(wusuomonCard.length === 1 && wusuomonCard[0].url === '../routes/webgame.html?game=wusuomon', '雾锁山门 (AI 3D) route is wrong');
check(wusuomonCard.length === 1 && wusuomonCard[0].image === 'https://raw.githubusercontent.com/op7418/guizang-game-skill/main/media/cover.jpg', '雾锁山门 (AI 3D) image is wrong');
check(/^https:\/\/raw\.githubusercontent\.com\//.test(wusuomonCard.length === 1 ? wusuomonCard[0].image : ''), '雾锁山门 (AI 3D) image must be GitHub-hosted');
check(/'wusuomon':\s*\{\s*name:\s*'雾锁山门',\s*url:\s*'https:\/\/op7418\.github\.io\/guizang-game-skill\/',\s*repo:\s*'op7418\/guizang-game-skill',\s*license:\s*'AGPL-3\.0 \(demo content © 2026 歸藏\)'\s*\}/.test(webgame),
    'towebgame.js has no correct 雾锁山门 registry entry');
check(/雾锁山门 \(hot-linked embed, AGPL-3\.0\)/.test(readme), 'README has no 雾锁山门 credit');

const toComp = read('js/tocomprehensive.js');
const comp = read('js/comprehensive.js');
const compHtml = read('catalogues/complay.html');
const theaterRouteHtml = read('routes/comprehensive.html');
const ytRssShared = maybeRead('js/youtube-rss.js');
check(/youtube-nocookie\.com\/embed\//.test(comp), 'comprehensive.js does not use the official YouTube embed endpoint');
check(/id="youtubeFrame"/.test(compHtml), 'complay.html has no YouTube iframe container');
check(/youtube-mode/.test(comp) && /favorite-btn/.test(comp),
    'comprehensive.js has no YouTube-mode favourite suppression');
check(!/tcT\(noResults\)/.test(toComp), 'tocomprehensive.js still has unquoted tcT(noResults) bug');
check(/function parseYouTubeRss/.test(toComp) && /getElementsByTagName\('yt:videoId'\)/.test(ytRssShared),
    'shared YouTube RSS helper has no videoId parser');
const ytChannelSandbox = {
    window: {},
    localStorage: { getItem: function (key) { return key === 'youtube' ? 'kept' : null; } },
    console: console
};
ytChannelSandbox.window.localStorage = ytChannelSandbox.localStorage;
ytChannelSandbox.window.SourceConfig = {
    getBuiltins: function () {
        return [
            { id: 'kept', name: 'Kept', url: 'https://feed.example/kept' },
            { id: 'off', name: 'Disabled', url: 'https://feed.example/off' }
        ];
    },
    getEnabled: function () {
        return [{ id: 'custom', name: 'Custom', url: 'https://feed.example/custom' }];
    }
};
vm.createContext(ytChannelSandbox);
vm.runInContext(ytRssShared, ytChannelSandbox, { filename: 'youtube-rss.js' });
const configuredChannels = ytChannelSandbox.window.YouTubeRss.configuredChannels();
check(configuredChannels.length === 2 &&
      configuredChannels.some((c) => c.url === 'https://feed.example/kept') &&
      configuredChannels.some((c) => c.url === 'https://feed.example/custom') &&
      !configuredChannels.some((c) => c.url === 'https://feed.example/off'),
    'configuredChannels() must skip disabled built-ins and include enabled custom channels');
check(/fetchWithProxy/.test(toComp) && /function fetchYouTubeRss/.test(toComp) && /YouTubeRss\.fetch/.test(toComp),
    'YouTube RSS is not fetched through the shared helper/proxy');
check(/function loadYouTubeRssVideo/.test(comp) && /yt-rss:/.test(comp),
    'comprehensive.js has no YouTube RSS playback branch');
const rssVideoFn = (comp.match(/function loadYouTubeRssVideo[\s\S]*?\n}/) || [''])[0];
check(/links = \[videoId\]/.test(rssVideoFn), 'single-video YouTube row must stay clickable');
check(/getEnabled\('youtube'\)/.test(ytRssShared) && /getBuiltins\('youtube'\)/.test(ytRssShared),
    'shared YouTube helper must merge enabled built-in/custom channels');
check(/YouTubeRss\.configuredChannels\(\)/.test(toComp) && /YouTubeRss\.configuredChannels\(\)/.test(comp),
    'Theater and play page must share configured-channel resolution');
const youtubeCardsFn = (toComp.match(/function renderYouTubeRssCards[\s\S]*?\n}/) || [''])[0];
check(!/ytlist/.test(youtubeCardsFn), 'single-video YouTube cards must stay single-video links');
check(/yt-channel-play/.test(toComp) && /ytlist=/.test(toComp) && /isAll \? 'all' : 'channel'/.test(toComp),
    'YouTube categories need one-click play for All and each channel');
check(!/game_ra2_demo_open|tv_play_all|tv_play_group/.test(toComp) &&
      /<i class="fas fa-play"><\/i><\/button>/.test(toComp),
    'Theater YouTube play control must not use translated launch labels');
check(/\.yt-channel-play\s*\{[^}]*border-radius:\s*50%/.test(theaterRouteHtml) &&
      !/\.yt-channel-play em/.test(theaterRouteHtml),
    'Theater YouTube play control must use the circular TV-style icon button');
check(/icon: 'fab fa-youtube'/.test(toComp) && !/'fas ' \+ cat\.icon/.test(toComp),
    'YouTube category icon must use Font Awesome brands family');
check(/<script src="\.\.\/js\/source-config\.js"><\/script>[\s\S]{0,2000}<script src="\.\.\/js\/comprehensive\.js(?:\?v=[^"]*)?"><\/script>/.test(compHtml),
    'play page does not load SourceConfig for the All playlist');
check(/<script src="\.\.\/js\/youtube-rss\.js"><\/script>[\s\S]{0,2000}<script src="\.\.\/js\/comprehensive\.js(?:\?v=[^"]*)?"><\/script>/.test(compHtml),
    'play page does not load the shared YouTube RSS helper');
check(/youtube-rss\.js[\s\S]{0,2000}tocomprehensive\.js/.test(theaterRouteHtml),
    'Theater list page does not load the shared YouTube RSS helper');
check(/\/js\/youtube-rss\.js/.test(sw), 'service worker does not precache the shared YouTube RSS helper');
check(/ytlist/.test(comp) && /loadYouTubeVideos/.test(comp) && /mode === 'all'/.test(comp) && /mode === 'channel'/.test(comp),
    'play page needs both All and channel playlist modes');
check(/YouTubeRss\.fetch/.test(comp) && /YouTubeRss\.configuredChannels\(\)/.test(comp),
    'play page must resolve configured channels for the All playlist');
check(/sidebar\.classList\.remove\('collapsed'\)/.test(comp) && /episodeCount'\)\.textContent = videos\.length/.test(comp),
    'YouTube playlist mode does not expose the populated sidebar');
check(/frame\.src\s*=\s*'https:\/\/www\.youtube-nocookie\.com\/embed\/'\s*\+\s*encodeURIComponent\(links\[index\]\)/.test(comp),
    'YouTube playlist clicks do not switch the embed iframe');
check(!/if \(wrapper && wrapper\.classList\.contains\('youtube-mode'\)\) return;/.test(comp),
    'YouTube mode still blocks sidebar click-through');
// The rule loader must keep the loading placeholder until its request settles.
const theaterRuleLoader = (toComp.match(/function loadRuleVideos\([\s\S]*?\n}/) || [''])[0];
const theaterRulePreRequest = theaterRuleLoader.split('request.then')[0];
check(!/contentGrid'\)\.innerHTML = ''/.test(theaterRulePreRequest),
    'Theater rule loader must not clear the Loading state before the request settles');
check(/request\.then[\s\S]*?contentGrid'\)\.innerHTML = ''/.test(theaterRuleLoader),
    'Theater rule loader must replace the Loading state when results arrive');
check(/Blender Foundation Open Movies/.test(readme), 'README has no Blender open movies credit');
// Theater source selection is handled by Settings > Source Control, like the
// other module pages; the private first-visit picker must stay removed.
const theaterHtml = read('routes/comprehensive.html');
check(!/sourceDialogOverlay|source-dialog|__edit__|movieDialogSeen/.test(theaterHtml + toComp),
    'Theater must not reintroduce the private source picker dialog');
const removedTcKeys = [
    'tc_dialog_title', 'tc_dialog_desc', 'tc_dialog_confirm', 'tc_dialog_skip',
    'tc_lang_zh', 'tc_lang_en', 'tc_need_source', 'tc_edit_sources'
];
const dictSources = [read('js/translations.js'), read('scripts/tools/translate-locales.js')].concat(
    fs.readdirSync(path.join(root, 'js', 'locales'))
        .filter((f) => f.endsWith('.js'))
        .map((f) => read('js/locales/' + f)));
check(removedTcKeys.every((k) => dictSources.every((s) => s.indexOf(k + ':') === -1)),
    'removed Theater source-dialog translation keys must stay deleted');

// Recomp cards must label a real platform, not repeat the game title.
const recompCards = games.filter((g) => g.category === 'recomp');
check(recompCards.length === 58, 'expected 58 recomp cards, found ' + recompCards.length);
check(recompCards.every((g) => g.name !== g.platform),
    'recomp cards must not use the game name as the platform label');
check(recompCards.every((g) => g.url.indexOf('n64recomp.html') === -1 || g.platform === 'Nintendo 64'),
    'N64 recomp cards must use Nintendo 64 as the platform label');
check(recompCards.every((g) => g.name !== 'Zelda II' || g.platform === 'NES'),
    'Zelda II recomp card must use NES as the platform label');
check(recompCards.every((g) => !['Red Alert 2', 'Diablo', 'PvZ Portable', 'OpenLara', 'Deus Ex Web', 'openMX', 'Mine Bombers: Reloaded', 'GTA: Vice City', 'Half-Life / Counter-Strike 1.6 (WebXash)'].includes(g.name) || g.platform === 'PC'),
    'desktop recomp cards must use PC as the platform label');
const supplementalRemoteCovers = [
    { name: 'Red Alert 2', image: 'https://raw.githubusercontent.com/ra2-games/ra2/main/docs/assets/ra2vm-poster.jpg' },
    { name: 'Diablo', image: 'https://raw.githubusercontent.com/d07RiV/diabloweb/master/public/icon-192.png' },
    { name: 'Zelda II', image: 'https://raw.githubusercontent.com/troyedwardsjr/z2rs/main/crates/z2-web/site/assets/hero.webp' },
    { name: 'LEGO Island (Browser Port)', image: 'https://raw.githubusercontent.com/isledecomp/isle.pizza/master/public/images/install.webp' }
];
supplementalRemoteCovers.forEach(({ name, image }) => {
    const card = games.filter((g) => g.name === name);
    check(card.length === 1 && card[0].image === image,
        name + ' does not use its GitHub-hosted cover image');
});



// N64 static recompilations: one generic player covering all 41 n64hub games.
const n64RecompGames = [
    { key: 'sm64', id: 134, name: 'Super Mario 64', slug: 'super-mario-64' },
    { key: 'fzerox', id: 135, name: 'F-Zero X', slug: 'f-zero-x' },
    { key: 'marioparty', id: 136, name: 'Mario Party', slug: 'mario-party' },
    { key: 'rush2049', id: 137, name: 'San Francisco Rush 2049', slug: 'rush-2049' },
    { key: 'goldeneye', id: 138, name: 'GoldenEye 007', slug: 'goldeneye' },
    { key: 'majorasmask', id: 139, name: "The Legend of Zelda: Majora's Mask", slug: 'majoras-mask' },
    { key: 'banjokazooie', id: 140, name: 'Banjo-Kazooie', slug: 'banjo-kazooie' },
    { key: 'conker', id: 141, name: "Conker's Bad Fur Day", slug: 'conker' },
    { key: 'dk64', id: 142, name: 'Donkey Kong 64', slug: 'donkey-kong-64' },
    { key: 'waverace64', id: 143, name: 'Wave Race 64', slug: 'wave-race-64' },
    { key: 'pilotwings64', id: 144, name: 'Pilotwings 64', slug: 'pilotwings-64' },
    { key: 'banjotooie', id: 145, name: 'Banjo-Tooie', slug: 'banjo-tooie' },
    { key: 'mariokart64', id: 146, name: 'Mario Kart 64', slug: 'mario-kart-64' },
    { key: 'starfox64', id: 147, name: 'Star Fox 64', slug: 'star-fox-64' },
    { key: 'oot', id: 148, name: 'The Legend of Zelda: Ocarina of Time', slug: 'ocarina-of-time' },
    { key: 'diddykongracing', id: 149, name: 'Diddy Kong Racing', slug: 'diddy-kong-racing' },
    { key: 'jetforcegemini', id: 150, name: 'Jet Force Gemini', slug: 'jet-force-gemini' },
    { key: 'racer', id: 151, name: 'Star Wars Episode I: Racer', slug: 'star-wars-episode-1-racer' },
    { key: 'pokemonsnap', id: 152, name: 'Pokémon Snap', slug: 'pokemon-snap' },
    { key: 'rush2', id: 153, name: 'Rush 2: Extreme Racing USA', slug: 'rush-2' },
    { key: 'snowboarding1080', id: 154, name: '1080° Snowboarding', slug: '1080-snowboarding' },
    { key: 'sssv', id: 155, name: 'Space Station Silicon Valley', slug: 'space-station-silicon-valley' },
    { key: 'thps2', id: 156, name: "Tony Hawk's Pro Skater 2", slug: 'tony-hawks-pro-skater-2' },
    { key: 'roguesquadron', id: 157, name: 'Star Wars: Rogue Squadron', slug: 'star-wars-rogue-squadron' },
    { key: 'beetle', id: 158, name: 'Beetle Adventure Racing!', slug: 'beetle-adventure-racing' },
    { key: 'turokragewars', id: 159, name: 'Turok: Rage Wars', slug: 'turok-rage-wars' },
    { key: 'wwfmercy', id: 160, name: 'WWF No Mercy', slug: 'wwf-no-mercy' },
    { key: 'mariotennis', id: 161, name: 'Mario Tennis', slug: 'mario-tennis' },
    { key: 'perfectdark', id: 162, name: 'Perfect Dark', slug: 'perfect-dark' },
    { key: 'marioparty2', id: 163, name: 'Mario Party 2', slug: 'mario-party-2' },
    { key: 'marioparty3', id: 164, name: 'Mario Party 3', slug: 'mario-party-3' },
    { key: 'smashbros', id: 165, name: 'Super Smash Bros.', slug: 'super-smash-bros' },
    { key: 'papermario', id: 166, name: 'Paper Mario', slug: 'paper-mario' },
    { key: 'mariogolf', id: 167, name: 'Mario Golf', slug: 'mario-golf' },
    { key: 'rayman2', id: 168, name: 'Rayman 2', slug: 'rayman-2' },
    { key: 'goinquackers', id: 169, name: "Donald Duck: Goin' Quackers", slug: 'goin-quackers' },
    { key: 'dinosaurplanet', id: 170, name: 'Dinosaur Planet', slug: 'dinosaur-planet' },
    { key: 'turok', id: 171, name: 'Turok: Dinosaur Hunter', slug: 'turok-dinosaur-hunter' },
    { key: 'turok2', id: 172, name: 'Turok 2: Seeds of Evil', slug: 'turok-2' },
    { key: 'turok3', id: 173, name: 'Turok 3: Shadow of Oblivion', slug: 'turok-3' },
    { key: 'excitebike64', id: 174, name: 'Excitebike 64', slug: 'excitebike-64' }
];
check(n64RecompGames.length === 41, 'expected all 41 n64hub games, found ' + n64RecompGames.length);
const n64Js = maybeRead('js/ton64recomp.js');
const n64Html = maybeRead('routes/n64recomp.html');
const n64JsHead = n64Js.split('// ---- helpers')[0];
const n64Sandbox = { localStorage: { getItem: () => null } };
const n64Registry = new Function('localStorage', 'HotlinkPlayer', n64JsHead + '; return N64_REGISTRY;')(
    n64Sandbox.localStorage,
    { ensureIsolated: function () {} }
);
n64RecompGames.forEach((game) => {
    const card = games.filter((g) => g.name === game.name);
    check(card.length === 1, 'expected exactly one ' + game.name + ' card, found ' + card.length);
    check(card.length === 1 && card[0].id === game.id, game.name + ' card should use id ' + game.id);
    check(card.length === 1 && card[0].category === 'recomp', game.name + ' is not in recomp');
    check(card.length === 1 && card[0].url === '../routes/n64recomp.html?game=' + game.key,
        game.name + ' route is wrong');
    const expectedRemoteImage = 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/';
    check(card.length === 1 && card[0].image.startsWith(expectedRemoteImage) || card.length === 1 && game.key === 'dinosaurplanet' && card[0].image === 'https://raw.githubusercontent.com/n64hub/dinosaur-planet-recomp/main/icons/512.png',
        game.name + ' image is wrong');
    check(n64Registry[game.key] && n64Registry[game.key].url === 'https://n64hub.com/' + game.slug + '/',
        'ton64recomp.js has no correct ' + game.name + ' registry entry');
    check(!/n64FallbackList/.test(n64Html) && !/n64FallbackList/.test(n64Js),
        'n64recomp must not render the long n64hub game page link list');
});
check(/N64HUB_HOME\s*=\s*'https:\/\/n64hub\.com\/'/.test(n64Js), 'ton64recomp.js has no N64HUB_HOME');
check(/credentialless/.test(n64Html), 'n64recomp.html iframe lacks credentialless isolation');
check(/cross-origin-isolated/.test(n64Html), 'n64recomp.html iframe lacks cross-origin-isolated permission');
check(gamePageHas('js/ton64recomp.js', /WebGPU/),
    'ton64recomp.js dictionary must explain WebGPU requirements');
check(gamePageHas('js/ton64recomp.js', /bring[- ]your[- ]own|Bring your own/i),
    'ton64recomp.js dictionary must explain BYO ROM requirement');
check(/Nintendo/.test(n64Js), 'ton64recomp.js has no Nintendo-unsupported notice');
check(/Object\.prototype\.hasOwnProperty\.call\(N64_REGISTRY,\s*currentGameKey\)/.test(n64Js),
    'N64 game key validation must use an own-property check');
check(Boolean(gameKey('js/ton64recomp.js', 'invalidGame')),
    'N64 recomp invalidGame message must come from the shared game dictionary');
check(!/Super Mario 64 \/ F-Zero X \/ Mario Party/.test(n64Js) && !/Super Mario 64 \/ F-Zero X \/ Mario Party/.test(n64Html),
    'N64 recomp ROM guidance must not mention only three supported games');
const n64DivOpens = (n64Html.match(/<div\b/g) || []).length;
const n64DivCloses = (n64Html.match(/<\/div>/g) || []).length;
check(n64DivOpens === n64DivCloses, 'n64recomp.html has unbalanced div tags (' + n64DivOpens + ' open / ' + n64DivCloses + ' close)');
check(/game\.html\?category=recomp/.test(n64Js), 'N64 recomp back link does not use category=recomp');
check(i18nPairsRaw.indexOf('js/ton64recomp.js') !== -1 && i18nPairsRaw.indexOf('routes/n64recomp.html') !== -1, 'checks.yml misses N64 recomp i18n pair');
const syntaxSection = checksYml.split('JavaScript syntax')[1] || '';
// The syntax step may list the script explicitly or cover it with the js/*.js
// glob, which checks every page script (including this one).
check(/js\/ton64recomp\.js/.test(syntaxSection) || /js\/\*\.js/.test(syntaxSection),
    'checks.yml misses N64 recomp syntax check');
check(/\/routes\/n64recomp\.html/.test(sw), 'sw.js does not isolate the N64 recomp route');
check(/N64Recomp/i.test(readme) && /n64hub/i.test(readme), 'README has no N64Recomp / n64hub credit');
check(/bring[- ]your[- ]own|BYO/i.test(readme), 'README has no BYO ROM notice for N64 recompilations');


// v8.6.0: remote game images must keep the Games-icon fallback and be cached
// by the service worker so a hot-link outage does not blank the cards.
check(/onerror="this\.src=\\'..\/images\/game\.svg\\'"/.test(togame),
    'game cards must fall back to ../images/game.svg when a remote image fails');
check(/GAME_IMAGE_CACHE/.test(sw) && /GAME_IMAGE_HOSTS/.test(sw),
    'sw.js must cache hot-linked game card images');
check(/check-remote-images\.js/.test(checksYml),
    'checks.yml must verify remote game image URLs');

// v8.6.1: text-games batch - five narrative / incremental games hot-linked
// through the generic player routes/webgame.html?game=<key>.
const TEXT_GAMES = [
    ['adarkroom',  'A Dark Room',           'https://adarkroom.doublespeakgames.com/',     'doublespeakgames/adarkroom',              'MPL-2.0'],
    ['liferestart', '人生重开模拟器',        'https://liferestart.syaro.io/',               'VickScarlet/remake',                      'MIT'],
    ['candybox2',  'Candy Box 2',           'https://candybox2.github.io/',                'candybox2/candybox2.github.io',           'GPL-3.0'],
    ['antimatter', 'Antimatter Dimensions', 'https://ivark.github.io/AntimatterDimensions/', 'IvarK/AntimatterDimensionsSourceCode',  'MIT'],
    ['xiuxian',    '文字修仙',               'https://xiuxian.wenzi.games/',               'setube/vue-xiuxiangame',                  'CC BY-NC 4.0']
];
// Parse the real objects instead of grepping the whole file: a substring test
// on the file text is satisfied by any other entry (e.g. 'MIT' appears on the
// 2048 line), so it cannot detect a wrong value in a specific game entry.
const wgRegistry = eval('(' + (webgame.match(/var WEBGAME_REGISTRY = (\{[\s\S]*?\n\});/) || ['', '{}'])[1] + ')');
const wgAbout = gameValue('js/towebgame.js', 'aboutHint');
const wgHint = gameValue('js/towebgame.js', 'demoHint');
check(Boolean(gameKey('js/towebgame.js', 'invalidGame')),
    'towebgame.js invalidGame message must come from the shared game dictionary');

for (const [key, name, url, repo, license] of TEXT_GAMES) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].category === 'textgames', name + ' is not a single card in the textgames category');
    check(card.length === 1 && /^https:\/\/raw\.githubusercontent\.com\//.test(card[0].image),
        name + ' card image must be a hot-linked raw.githubusercontent.com URL');
    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.url === url, name + ' registry URL is wrong: ' + entry.url);
    check(entry.repo === repo, name + ' registry repo is wrong: ' + entry.repo);
    check(entry.license === license, name + ' registry license is wrong: ' + entry.license);
    check(entry.category === 'textgames', name + ' registry category must be textgames');
}

const TEXT_GAMES_BATCH_866 = [
    ['idlexiuxian', 243, '我的放置仙途',            'https://idle-xiuxian.wenzi.games/',             'setube/vue-idle-xiuxian',       'MIT',           'https://opengraph.githubassets.com/1/setube/vue-idle-xiuxian'],
    ['taoyuan', 244, '桃源乡',                      'https://taoyuan.wenzi.games/',                   'setube/taoyuan',                 'CC BY-NC 4.0',  'https://raw.githubusercontent.com/setube/taoyuan/main/images/1.png'],
    ['yunyin', 245, '云隐修仙录',                   'https://yunyin.wenzi.games/',                    'setube/yunyin-xiuxian',          'CC BY-NC 4.0',  'https://raw.githubusercontent.com/setube/yunyin-xiuxian/main/images/1.png'],
    ['negentropy', 246, '对抗宇宙熵增',             'https://idle-negentropy-war.wenzi.games/',      'setube/idle-negentropy-war',     'MIT',           'https://raw.githubusercontent.com/setube/idle-negentropy-war/main/repository-images.png'],
    ['wildsurvival', 247, '我的荒野放置求生记',     'https://idle-wild-my-survival-saga.wenzi.games/', 'setube/idle-wild-my-survival-saga', 'CC BY-NC 4.0', 'https://opengraph.githubassets.com/1/setube/idle-wild-my-survival-saga']
];
for (const [key, id, name, url, repo, license, image] of TEXT_GAMES_BATCH_866) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].id === id && card[0].name === name && card[0].image === image,
        name + ' card should use id ' + id + ' and its official hot-linked image');
    check(card.length === 1 && card[0].category === 'textgames', name + ' is not in the textgames category');
    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.name === name && entry.url === url && entry.repo === repo && entry.license === license,
        name + ' registry entry has wrong name/url/repo/licence');
    check(entry.category === 'textgames', name + ' registry entry must mark category=textgames for the back link');
}

// Every language must list the new text games in aboutHint and must not claim
// that all works are open source (Xiuxian Cultivation is CC BY-NC 4.0).
const TEXT_GAME_MENTIONS = ['A Dark Room', 'Candy Box 2', 'Antimatter Dimensions',
    '我的放置仙途', '桃源乡', '云隐修仙录', '对抗宇宙熵增', '我的荒野放置求生记'];
const NEW_WEB_GAME_MENTIONS = ['Tetris', 'Solitaire', 'Reacteroids', 'Chinese Chess', 'Sudoku', 'Arcomage HD', 'OS13k', 'Backgammonics', 'Space Huggers', 'LittleJS Arcade', 'GoYomi', 'Reversiology', 'Hue Jumper 2k', 'Bounce Back', 'Dr1v3n Wild', 'L1TTLE PAWS', 'NoteCraft', 'Sunshine Golf', 'Egg Time Rewind', 'SP13KTRA', 'Arcobaleno', 'Emoji High School', 'THE BINDING 地下室的束缚', '五子棋 Gobang', '汉字学习闯关', '3D 中国象棋', '单页三国杀 (SGS)', 'Monopoly'];
// Keyed by language so adding or reordering a language cannot silently skip a check.
const FREE_LICENSE_HINT = {
    zh: /自由许可/, en: /free-licensed/, ja: /フリーライセンス/, ko: /자유 라이선스/,
    fr: /licence libre/, de: /frei lizenziert/, es: /licencia libre/, ru: /свободную лицензию/
};
TEXT_GAME_MENTIONS.forEach((n) => check(wgAbout.indexOf(n) !== -1, 'webgame aboutHint is missing ' + n));
check(/Life Restart/.test(wgAbout), 'webgame aboutHint is missing Life Restart');
check(/Xiuxian/.test(wgAbout), 'webgame aboutHint is missing Xiuxian Cultivation');
NEW_WEB_GAME_MENTIONS.forEach((n) => check(wgAbout.indexOf(n) !== -1,
    'webgame aboutHint is missing new web game ' + n));
check(/free-licensed/i.test(wgHint),
    'webgame demoHint does not say the works are open source or free-licensed');

check(/A Dark Room/.test(webgameHtml), 'webgame.html fallback aboutHint does not mention the text games');
TEXT_GAME_MENTIONS.forEach((n) => check(webgameHtml.indexOf(n) !== -1,
    'webgame.html fallback aboutHint is missing new text game ' + n));
NEW_WEB_GAME_MENTIONS.forEach((n) => check(webgameHtml.indexOf(n) !== -1,
    'webgame.html fallback aboutHint is missing new web game ' + n));

// v8.6.4: curated web-games refresh. Every new card is hot-linked from an
// official demo and has a verifiable open-source licence. Cards keep the same
// fields and markup as every other card; provenance is shown only in the
// player page, where the CI upstream-check date is also displayed.
const STANDARD_CARD_FIELDS = ['category', 'id', 'image', 'name', 'platform', 'url'];
const NEW_WEB_GAMES_865 = [
    ['connectfour', 187, 'Connect Four',   'https://kenrick95.github.io/c4/',                  'kenrick95/c4',                    'MIT',       'https://raw.githubusercontent.com/kenrick95/c4/master/browser/public/logo.svg'],
    ['minesweeper', 188, 'Minesweeper',    'https://michaelbutler.github.io/minesweeper/',      'michaelbutler/minesweeper',       'GPL-3.0',   'https://raw.githubusercontent.com/michaelbutler/minesweeper/master/images/paused.png'],
    ['fifteenpuzzle', 189, 'Fifteen Puzzle', 'https://kirilllive.github.io/Fifteen_puzzle_maker/', 'Kirilllive/Fifteen_puzzle_maker', 'MIT',       'https://raw.githubusercontent.com/Kirilllive/Fifteen_puzzle_maker/main/icon.jpg'],
    ['snake', 190, 'Snake',                 'https://ramazancetinkaya.github.io/snake-game/',    'ramazancetinkaya/snake-game',     'MIT',       '../images/snake.svg'],
    ['civis', 191, 'Civis',                 'https://venerons.github.io/civis/',                 'Venerons/civis',                  'GPL-3.0',   'https://raw.githubusercontent.com/Venerons/civis/master/img/logo-flat.png']
];
const NEW_WEB_GAMES_865B = [
    ['tetris', 192, 'Tetris',        'https://binaryify.github.io/vue-tetris/?lan=en',              'Binaryify/vue-tetris', 'MIT',       '../images/tetris.svg'],
    ['solitaire', 193, 'Solitaire',  'https://gcedo.github.io/react-solitaire/dist/index.html',     'gcedo/react-solitaire', 'MIT',     '../images/solitaire.svg'],
    ['reacteroids', 194, 'Reacteroids', 'https://chriz001.github.io/Reacteroids/',                 'chriz001/Reacteroids', 'CC0-1.0',   '../images/reacteroids.svg'],
    ['chinesechess', 195, 'Chinese Chess', 'https://itlwei.github.io/Chess/',                      'itlwei/Chess',         'MIT',       '../images/chinesechess.svg'],
    ['sudoku', 196, 'Sudoku',        'https://sudoku.js.org/',                                     'andreynering/sudoku',  'MIT',       '../images/sudoku.svg']
];
const ONLINE_WEB_GAMES = [
    ['arcomage', 197, 'Arcomage HD', 'https://arcomage.github.io/', 'arcomage/arcomage-hd', 'MIT (code); assets © 2001 The 3DO Company', 'https://raw.githubusercontent.com/arcomage/arcomage-hd/main/assets/logo/logo.svg'],
    ['backgammonics', 199, 'Backgammonics', 'https://killedbyapixel.github.io/Backgammonics/', 'KilledByAPixel/Backgammonics', 'GPL-3.0', 'https://raw.githubusercontent.com/KilledByAPixel/Backgammonics/master/icon-192.png'],
    ['spacehuggers', 200, 'Space Huggers', 'https://killedbyapixel.github.io/SpaceHuggers/', 'KilledByAPixel/SpaceHuggers', 'GPL-3.0', 'https://raw.githubusercontent.com/KilledByAPixel/SpaceHuggers/main/screenshot.png'],
    ['littlejsarcade', 201, 'LittleJS Arcade', 'https://killedbyapixel.github.io/LittleJSArcade/', 'KilledByAPixel/LittleJSArcade', 'MIT', 'https://raw.githubusercontent.com/KilledByAPixel/LittleJSArcade/main/images/screenshots.png'],
    ['goyomi', 202, 'GoYomi', 'https://killedbyapixel.github.io/GoYomi/', 'KilledByAPixel/GoYomi', 'GPL-3.0', 'https://raw.githubusercontent.com/KilledByAPixel/GoYomi/master/icon-180.png'],
    ['reversiology', 203, 'Reversiology', 'https://killedbyapixel.github.io/Reversiology/', 'KilledByAPixel/Reversiology', 'GPL-3.0', 'https://raw.githubusercontent.com/KilledByAPixel/Reversiology/main/icon-192.png'],
    ['huejumper2k', 204, 'Hue Jumper 2k', 'https://killedbyapixel.github.io/HueJumper2k/', 'KilledByAPixel/HueJumper2k', 'GPL-3.0', 'https://raw.githubusercontent.com/KilledByAPixel/HueJumper2k/master/screenshot.jpg'],
    ['bounceback', 205, 'Bounce Back', 'https://killedbyapixel.github.io/BounceBack/', 'KilledByAPixel/BounceBack', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/BounceBack/master/screenshot.png'],
    ['drive13k', 206, 'Dr1v3n Wild', 'https://killedbyapixel.github.io/Drive13K/', 'KilledByAPixel/Drive13K', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/Drive13K/main/screenshot.png'],
    ['l1ttpaws', 207, 'L1TTLE PAWS', 'https://killedbyapixel.github.io/JS13K2025/', 'KilledByAPixel/JS13K2025', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/JS13K2025/main/game/screenshot.png'],
    ['notecraft', 208, 'NoteCraft', 'https://killedbyapixel.github.io/NoteCraft/', 'KilledByAPixel/NoteCraft', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/NoteCraft/master/screenshotSmall.png'],
    ['golf13k', 209, 'Sunshine Golf', 'https://killedbyapixel.github.io/Golf13K/', 'KilledByAPixel/Golf13K', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/Golf13K/main/cover.png'],
    ['eggtimerewind', 210, 'Egg Time Rewind', 'https://killedbyapixel.github.io/EggTimeRewind13k/', 'KilledByAPixel/EggTimeRewind13k', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/EggTimeRewind13k/main/screen1.png'],
    ['sp13ktra', 211, 'SP13KTRA', 'https://killedbyapixel.github.io/SP13KTRA/', 'KilledByAPixel/SP13KTRA', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/SP13KTRA/main/cover.jpg'],
    ['arcobaleno', 212, 'Arcobaleno', 'https://killedbyapixel.github.io/Arcobaleno/', 'KilledByAPixel/Arcobaleno', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/Arcobaleno/main/cover.png'],
    ['emojihighschool', 213, 'Emoji High School', 'https://killedbyapixel.github.io/EmojiHighSchool/', 'KilledByAPixel/EmojiHighSchool', 'All rights reserved (JS13K competition demo; hot-linked only)', 'https://raw.githubusercontent.com/KilledByAPixel/EmojiHighSchool/master/cover.png'],
    ['thebinding', 214, 'THE BINDING 地下室的束缚', 'https://yisa.codefather.cn/', 'liyupi/binding-of-isaac-webgame', 'MIT', 'https://raw.githubusercontent.com/liyupi/binding-of-isaac-webgame/main/screenshots/03-shooting.png'],
    ['gobang', 215, '五子棋 Gobang', 'https://passer-by.com/gobang/', 'mumuy/gobang', 'MIT', 'https://raw.githubusercontent.com/mumuy/gobang/main/favicon.png'],
    ['hanzistudy', 216, '汉字学习闯关', 'https://dhjz.github.io/hanzi-study/', 'dhjz/hanzi-study', 'MIT', 'https://raw.githubusercontent.com/dhjz/hanzi-study/master/appimg/app1.jpg'],
    ['chesscn3d', 217, '3D 中国象棋', 'https://tsonglew.github.io/chess-cn/', 'tsonglew/chess-cn', 'MIT', 'https://raw.githubusercontent.com/tsonglew/chess-cn/master/docs/godot-preview/board.png']
];
const NEW_GITHUB_WEB_GAMES = [
    ['nonogram', 223, 'Nonogram', 'https://monkeyarms.github.io/nonogram/', 'monkeyArms/nonogram', 'MIT', 'https://raw.githubusercontent.com/monkeyArms/nonogram/master/example/images/icon-generate.svg'],
    ['norman', 224, 'Norman the Necromancer', 'https://norman-the-necromancer.netlify.app/', 'danprince/norman-the-necromancer', 'Unlicense', 'https://opengraph.githubassets.com/1/danprince/norman-the-necromancer'],
    ['blackholesquare', 225, 'Black Hole Square', 'https://quinten.github.io/black-hole-square/', 'Quinten/black-hole-square', 'MIT', 'https://raw.githubusercontent.com/Quinten/black-hole-square/master/src/assets/icon.png'],
    ['skylinerunner', 226, 'Skyline Runner', 'https://wjd0011.github.io/skyline-runner/', 'Wjd0011/skyline-runner', 'MIT', 'https://raw.githubusercontent.com/Wjd0011/skyline-runner/main/docs/preview.png'],
    ['civicnightmare', 227, 'Civic Nightmare', 'https://daniele-cangi.github.io/civic-nightmare/', 'Daniele-Cangi/civic-nightmare', 'MIT', 'https://raw.githubusercontent.com/Daniele-Cangi/civic-nightmare/main/asset_sources/marketing/civic_nightmare_itch_cover_v1.png'],
    ['chessai', 228, 'Chess AI', 'https://zeyu2001.github.io/chess-ai', 'zeyu2001/chess-ai', 'MIT', 'https://opengraph.githubassets.com/1/zeyu2001/chess-ai'],
    ['trivia', 229, 'Trivia Game', 'https://glauberm.github.io/trivia-game/', 'glauberm/a_trivia_game', 'MIT', 'https://opengraph.githubassets.com/1/glauberm/a_trivia_game'],
    ['sgs', 233, '单页三国杀 (SGS)', 'https://dreampuf.github.io/sgs/', 'dreampuf/sgs', 'MIT (code); GPL-3.0 (art assets)', 'https://opengraph.githubassets.com/1/dreampuf/sgs'],
    ['gwent-web', 235, '昆特牌 · GWENT Web', 'https://weixshaw.github.io/gwent-web/', 'weixshaw/gwent-web', 'MIT (code); procedural art/audio by author; Witcher/Gwent names © CD PROJEKT RED', 'https://raw.githubusercontent.com/weixshaw/gwent-web/main/screenshots/intro.png'],
    ['gwent-legacy', 236, 'Gwent Legacy', 'https://usersina.github.io/gwent-legacy/', 'usersina/gwent-legacy', 'MIT (code); card art/names © CD PROJEKT RED, not covered by MIT', 'https://raw.githubusercontent.com/usersina/gwent-legacy/main/Screenshots/battle.jpg']
];
NEW_GITHUB_WEB_GAMES.forEach(([, , name, , , , image]) => {
    check(/^https:\/\//.test(image), name + ' cover image must be hot-linked, not a local SVG');
});
// v8.6.5: board / card games moved off the catch-all Web Games shelf into
// their own tab. Their registry entries carry the category so the generic
// player sends players back to the right shelf.
const BOARD_GAMES_866 = [
    ['connectfour', 187, 'Connect Four',   'https://kenrick95.github.io/c4/',                        'kenrick95/c4',                    'MIT',       'https://raw.githubusercontent.com/kenrick95/c4/master/browser/public/logo.svg'],
    ['solitaire', 193, 'Solitaire',        'https://gcedo.github.io/react-solitaire/dist/index.html', 'gcedo/react-solitaire',           'MIT',       '../images/solitaire.svg'],
    ['chinesechess', 195, 'Chinese Chess', 'https://itlwei.github.io/Chess/',                         'itlwei/Chess',                    'MIT',       '../images/chinesechess.svg'],
    ['arcomage', 197, 'Arcomage HD',       'https://arcomage.github.io/',                             'arcomage/arcomage-hd',            'MIT (code); assets © 2001 The 3DO Company', 'https://raw.githubusercontent.com/arcomage/arcomage-hd/main/assets/logo/logo.svg'],
    ['backgammonics', 199, 'Backgammonics','https://killedbyapixel.github.io/Backgammonics/',         'KilledByAPixel/Backgammonics',    'GPL-3.0',   'https://raw.githubusercontent.com/KilledByAPixel/Backgammonics/master/icon-192.png'],
    ['goyomi', 202, 'GoYomi',              'https://killedbyapixel.github.io/GoYomi/',                'KilledByAPixel/GoYomi',           'GPL-3.0',   'https://raw.githubusercontent.com/KilledByAPixel/GoYomi/master/icon-180.png'],
    ['reversiology', 203, 'Reversiology',  'https://killedbyapixel.github.io/Reversiology/',          'KilledByAPixel/Reversiology',     'GPL-3.0',   'https://raw.githubusercontent.com/KilledByAPixel/Reversiology/main/icon-192.png'],
    ['gobang', 215, '五子棋 Gobang',        'https://passer-by.com/gobang/',                           'mumuy/gobang',                    'MIT',       'https://raw.githubusercontent.com/mumuy/gobang/main/favicon.png'],
    ['chesscn3d', 217, '3D 中国象棋',       'https://tsonglew.github.io/chess-cn/',                    'tsonglew/chess-cn',               'MIT',       'https://raw.githubusercontent.com/tsonglew/chess-cn/master/docs/godot-preview/board.png'],
    ['chessai', 228, 'Chess AI',           'https://zeyu2001.github.io/chess-ai',                     'zeyu2001/chess-ai',               'MIT',       'https://opengraph.githubassets.com/1/zeyu2001/chess-ai'],
    ['sgs', 233, '单页三国杀 (SGS)',        'https://dreampuf.github.io/sgs/',                         'dreampuf/sgs',                    'MIT (code); GPL-3.0 (art assets)', 'https://opengraph.githubassets.com/1/dreampuf/sgs'],
    ['gwent-web', 235, '昆特牌 · GWENT Web','https://weixshaw.github.io/gwent-web/',                   'weixshaw/gwent-web',              'MIT (code); procedural art/audio by author; Witcher/Gwent names © CD PROJEKT RED', 'https://raw.githubusercontent.com/weixshaw/gwent-web/main/screenshots/intro.png'],
    ['gwent-legacy', 236, 'Gwent Legacy',  'https://usersina.github.io/gwent-legacy/',                'usersina/gwent-legacy',           'MIT (code); card art/names © CD PROJEKT RED, not covered by MIT', 'https://raw.githubusercontent.com/usersina/gwent-legacy/main/Screenshots/battle.jpg'],
    ['monopoly', 248, 'Monopoly',          'https://www.intrepidcoder.com/projects/monopoly/',        'intrepidcoder/monopoly',          'MIT',       'https://opengraph.githubassets.com/0/intrepidcoder/monopoly']
];
const BOARD_GAME_KEYS = new Set(BOARD_GAMES_866.map(([key]) => key));
const ALL_NEW_WEB_GAMES_865 = NEW_WEB_GAMES_865.concat(NEW_WEB_GAMES_865B, ONLINE_WEB_GAMES, NEW_GITHUB_WEB_GAMES);
for (const [key, id, name, url, repo, license, image] of ALL_NEW_WEB_GAMES_865) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].id === id, name + ' card should use id ' + id);
    check(card.length === 1 && card[0].name === name, name + ' card name is wrong');
    const expectedCategory = BOARD_GAME_KEYS.has(key) ? 'boardgames' : 'webgames';
    check(card.length === 1 && card[0].category === expectedCategory, name + ' is not in ' + expectedCategory);
    check(card.length === 1 && card[0].image === image, name + ' card image is wrong');
    check(card.length === 1 && Object.keys(card[0]).sort().join(',') === STANDARD_CARD_FIELDS.join(','),
        name + ' card has fields that ordinary game cards do not have');

    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.name === name && entry.url === url && entry.repo === repo && entry.license === license,
        name + ' registry entry has wrong name/url/repo/licence');
}
// Fantasy Console shells (not single cartridges): tiny browser consoles that
// live beside PICO-8 and WASM-4 but reuse the generic web game player, so they
// need their own category assertion.
const FANTASY_WEB_GAMES = [
    ['os13k', 198, 'OS13k Tiny OS', 'https://killedbyapixel.github.io/OS13k/', 'KilledByAPixel/OS13k', 'GPL-3.0', 'https://raw.githubusercontent.com/KilledByAPixel/OS13k/master/games/bounceBack.png'],
    ['quadplay', 218, 'quadplay Fantasy Console', 'https://factory797.github.io/quadplay/console/quadplay.html?game=quad://console/launcher', 'factory797/quadplay', 'LGPL-3.0 (runtime/IDE); bundled games CC', 'https://raw.githubusercontent.com/factory797/quadplay/main/console/gamepad.png'],
    ['script8', 221, 'SCRIPT-8 Los Hermanos Bros.', 'https://script-8.github.io/?id=cd8d6811adb3afb472aaf7505729cf01', 'script-8/script-8.github.io', 'MIT (console; cassette © Javier Guerrero)', 'https://raw.githubusercontent.com/script-8/script-8.github.io/main/static/media/loshermanosbros-lite.c3b13663.gif'],
    ['raccoon', 222, 'Raccoon Fantasy Console', 'https://raccoon.computer/', 'lut0pia/raccoon', 'Unlicense', 'https://raw.githubusercontent.com/lut0pia/raccoon/master/favicon.png'],
    ['tiny', 230, 'Tiny Virtual Console', 'https://minigdx.github.io/tiny/editor.html', 'minigdx/tiny', 'MIT', 'https://raw.githubusercontent.com/minigdx/tiny/main/tiny-samples/breakout/game.png']
];
for (const [key, id, name, url, repo, license, image] of FANTASY_WEB_GAMES) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].id === id, name + ' card should use id ' + id);
    check(card.length === 1 && card[0].name === name, name + ' card name is wrong');
    check(card.length === 1 && card[0].category === 'fantasy', name + ' is not in fantasy');
    check(card.length === 1 && card[0].image === image, name + ' card image is wrong');
    check(card.length === 1 && Object.keys(card[0]).sort().join(',') === STANDARD_CARD_FIELDS.join(','),
        name + ' card has fields that ordinary game cards do not have');

    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.name === name && entry.url === url && entry.repo === repo && entry.license === license,
        name + ' registry entry has wrong name/url/repo/licence');
}
FANTASY_WEB_GAMES.forEach(([key, , name]) => {
    const entry = wgRegistry[key];
    check(Boolean(entry) && entry.category === 'fantasy',
        name + ' registry entry must mark category=fantasy for the back link');
});

// Clean-room recomp engines also reuse the generic hot-link player, but their
// cards live on the Recomp shelf, so they need their own category assertion.
const RECOMP_WEB_GAMES = [
    ['pvzportable', 234, 'PvZ Portable', 'https://wszqkzqk.github.io/PvZ-Portable/pvz-portable.html', 'wszqkzqk/PvZ-Portable', 'LGPL-3.0-or-later (engine); original game assets © PopCap Games / EA, not included', 'https://raw.githubusercontent.com/wszqkzqk/PvZ-Portable/main/icon-readme.png'],
    ['openlara', 237, 'OpenLara', 'https://xproger.github.io/OpenLara/', 'XProger/OpenLara', 'BSD-2-Clause (engine); original Tomb Raider data not included; upstream demo level is served by the author', 'https://opengraph.githubassets.com/1/XProger/OpenLara'],
    ['deusexweb', 238, 'Deus Ex Web', 'https://rydgel.github.io/deus_ex_web/', 'Rydgel/deus_ex_web', 'AGPL-3.0 (code); original Deus Ex game files are read locally and not bundled', 'https://raw.githubusercontent.com/Rydgel/deus_ex_web/master/docs/readme/card.jpg'],
    ['openmx', 239, 'openMX', 'https://openmx.dev/', 'FIZL0/openmx', 'GPL-3.0-or-later (code); original MX Unleashed game data not included; BYO disc image', 'https://raw.githubusercontent.com/FIZL0/openmx/main/docs/screenshots/ride-free06.jpg'],
    ['minebombers', 240, 'Mine Bombers: Reloaded', 'https://jeiel85.github.io/minebombers-reloaded/', 'jeiel85/minebombers-reloaded', 'MIT OR Apache-2.0 (code); original Mine Bombers 3.11 game files not included; BYO files', 'https://opengraph.githubassets.com/1/jeiel85/minebombers-reloaded'],
    ['gtavc', 241, 'GTA: Vice City', 'https://joncodeofficial.github.io/gta-vice-city-wasm/', 'joncodeofficial/gta-vice-city-wasm', 'MIT (browser client; upstream reVCDOS MIT); original GTA: Vice City PC game data not included; BYO files', 'https://opengraph.githubassets.com/1/joncodeofficial/gta-vice-city-wasm'],
    ['webxash', 242, 'Half-Life / Counter-Strike 1.6 (WebXash)', 'https://x8bitrain.github.io/webXash/', 'x8BitRain/webXash', 'No explicit licence (web frontend); Xash3D FWGS engine GPL-3.0-or-later; BYO Half-Life / CS 1.6 files; upstream-hosted HL demos hot-linked', 'https://opengraph.githubassets.com/1/x8bitrain/webXash']
];
for (const [key, id, name, url, repo, license, image] of RECOMP_WEB_GAMES) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].id === id, name + ' card should use id ' + id);
    check(card.length === 1 && card[0].name === name, name + ' card name is wrong');
    check(card.length === 1 && card[0].category === 'recomp', name + ' is not in recomp');
    check(card.length === 1 && card[0].image === image, name + ' card image is wrong');
    check(card.length === 1 && Object.keys(card[0]).sort().join(',') === STANDARD_CARD_FIELDS.join(','),
        name + ' card has fields that ordinary game cards do not have');

    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.name === name && entry.url === url && entry.repo === repo && entry.license === license,
        name + ' registry entry has wrong name/url/repo/licence');
    check(entry.category === 'recomp', name + ' registry entry must mark category=recomp for the back link');
}
// v8.6.6: a second recomp batch - full classic-game engines rebuilt for the
// web. They reuse the generic hot-link player but live on the Recomp shelf.
const RECOMP_ENGINE_GAMES = [
    ['qwasm2', 249, 'Quake II (qwasm2-rs)', 'https://athola.github.io/qwasm2-rs/play/', 'athola/qwasm2-rs', 'GPL-2.0-or-later (engine); Quake II demo data © id Software, served by upstream under its demo license', 'https://raw.githubusercontent.com/GMH-Code/Qwasm2/main/stuff/icon/Quake2.png'],
    ['openairstrike', 250, 'AirStrike 3D / 2 / Gulf Thunder', 'https://propaint.github.io/openairstrike/', 'ProPaint/openairstrike', 'MIT (engine); original AirStrike game data not included; BYO files', 'https://raw.githubusercontent.com/ProPaint/openairstrike/main/apps/web/site/icons/icon-192.png'],
    ['th08web', 251, 'Imperishable Night (TH08 Web)', '../webgame-proxy/th08web/', 'N0zoM1z0/th08-web', 'MIT (web port); original Touhou 8 game data not included; BYO th08.dat / thbgm.dat', 'https://raw.githubusercontent.com/N0zoM1z0/th08-web/main/resources/th08-web-social-preview.jpg'],
    ['eawbrowser', 252, 'Star Wars: Empire at War', '../webgame-proxy/eawbrowser/', 'Glenn332/Empire-At-War-Browser-Edition', 'GPL-3.0-or-later (engine); original Star Wars: Empire at War data not included; BYO Gold Pack', 'https://raw.githubusercontent.com/Glenn332/Empire-At-War-Browser-Edition/main/public/icons/share.jpg']
];
for (const [key, id, name, url, repo, license, image] of RECOMP_ENGINE_GAMES) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].id === id && card[0].name === name && card[0].image === image,
        name + ' card should use id ' + id + ' and its official hot-linked image');
    check(card.length === 1 && card[0].category === 'recomp', name + ' is not in recomp');
    check(card.length === 1 && Object.keys(card[0]).sort().join(',') === STANDARD_CARD_FIELDS.join(','),
        name + ' card has fields that ordinary game cards do not have');
    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.name === name && entry.url === url && entry.repo === repo && entry.license === license,
        name + ' registry entry has wrong name/url/repo/licence');
    check(entry.category === 'recomp', name + ' registry entry must mark category=recomp for the back link');
    if (key === 'th08web' || key === 'eawbrowser') {
        check(/^https:\/\//.test(entry.newTabUrl || ''),
            name + ' proxied registry entry must keep its upstream https new-tab URL');
    }
    check(readme.includes('[' + name + '](https://github.com/' + repo + ')') && readme.includes(license),
        'README is missing the source/licence credit for ' + name);
}
check(/'fantasy' \|\| currentGame\.category === 'recomp'/.test(webgame),
    'generic web game player must send recomp cards back to the recomp shelf');
check(/currentGame\.category === 'boardgames'/.test(webgame),
    'generic web game player must send board-game cards back to the boardgames shelf');
check(/id="webgameFrame"[^>]*allow="[^"]*pointer-lock[^"]*cross-origin-isolated/.test(webgameHtml),
    'webgame iframe must allow pointer lock and cross-origin isolation for threaded WASM games');
check(/ISOLATED_WEBGAMES\s*=\s*\{\s*th08web:\s*true,\s*eawbrowser:\s*true\s*\}/.test(webgame) &&
      /if \(isCurrentGameValid && ISOLATED_WEBGAMES\[currentGameKey\]\)[\s\S]{0,160}ensureIsolated\('webgameIsoReload'/.test(webgame),
    'only threaded web games may bootstrap cross-origin isolation');
check(/ISO_WEBGAME_KEYS\s*=\s*\['th08web', 'eawbrowser'\]/.test(sw) &&
      /ISO_WEBGAME_KEYS\.indexOf\(isoUrl\.searchParams\.get\('game'\)\)/.test(sw),
    'sw.js must inject COOP/COEP only for the threaded web game keys');
check(/WEBGAME_PROXY_UPSTREAMS[\s\S]{0,260}th08web[\s\S]{0,160}eawbrowser/.test(sw),
    'sw.js must map both threaded web games to their upstream origin');
check(/key === 'eawbrowser'[\s\S]{0,300}Object\.defineProperty\(navigator\.serviceWorker, "register"/.test(sw),
    'Empire at War proxy must neutralise its nonessential upstream service-worker registration');

// The registry, SW proxy map and isolation list must stay a closed set: a new
// proxied demo missing from any one of them breaks either loading or SAB.
const proxiedKeys = Object.keys(wgRegistry)
    .filter((key) => /^\.\.\/webgame-proxy\/([^/]+)\/$/.test(wgRegistry[key].url || ''))
    .map((key) => wgRegistry[key].url.match(/webgame-proxy\/([^/]+)\//)[1]);
const swProxyBlock = (sw.match(/WEBGAME_PROXY_UPSTREAMS = \{([\s\S]*?)\};/) || ['', ''])[1];
const isoBlock = (webgame.match(/ISOLATED_WEBGAMES = \{([\s\S]*?)\}/) || ['', ''])[1];
check(proxiedKeys.length > 0, 'webgame registry must contain same-origin proxy entries');
proxiedKeys.forEach((key) => {
    const upstream = (swProxyBlock.match(new RegExp(key + ":\\s*'([^']+)'")) || [])[1];
    check(Boolean(upstream), 'sw.js has no proxy upstream for registry key ' + key);
    check(upstream === wgRegistry[key].newTabUrl,
        key + ' newTabUrl must equal its sw.js proxy upstream');
    check(isoBlock.indexOf(key + ': true') !== -1,
        key + ' proxy entry must be in ISOLATED_WEBGAMES');
});
check(/currentGame\.category === 'textgames'/.test(webgame),
    'generic web game player must send text-game cards back to the textgames shelf');
check(/PvZ Portable/.test(readme) && /wszqkzqk\/PvZ-Portable/.test(readme),
    'README has no PvZ Portable source/licence credit');
RECOMP_WEB_GAMES.slice(1).forEach(([, , name, , repo, license]) => {
    check(readme.includes('[' + name + '](https://github.com/' + repo + ')') && readme.includes(license),
        'README is missing the source/licence credit for ' + name);
});
check(/\*\*77 platforms\*\*/.test(readme),
    'README platform total must count the four new recomp rows (73 + 4)');
check(/^https:\/\//.test(FANTASY_WEB_GAMES.find((entry) => entry[0] === 'tiny')[6]),
    'Tiny Virtual Console cover image must be hot-linked, not a local SVG');
ALL_NEW_WEB_GAMES_865.forEach(([key, , name]) => {
    const entry = wgRegistry[key];
    check(Boolean(entry) && entry.category !== 'fantasy',
        name + ' is a Web Game and must not set category=fantasy');
});
check(/var WEBGAME_BACK_CATEGORY\s*=/.test(webgame) &&
      /game\.html\?category=' \+ WEBGAME_BACK_CATEGORY/.test(webgame),
    'webgame back link must use the resolved WEBGAME_BACK_CATEGORY');

// Every dedicated game player must return to the shelf its cards live on.
// The old bare `game.html` links dropped players on the All view, which made
// emulator / retropc / fantasy cards look like they had lost their category.
const DEDICATED_PLAYER_BACK_CATEGORIES = {
    'js/emulatorjs.js': 'emulator',
    'js/toflash.js': 'emulator',
    'js/todos.js': 'emulator',
    'js/tov86.js': 'retropc',
    'js/tojsbeeb.js': 'retropc',
    'js/toapple2js.js': 'retropc',
    'js/towasm4.js': 'fantasy'
};
Object.keys(DEDICATED_PLAYER_BACK_CATEGORIES).forEach((rel) => {
    const expected = DEDICATED_PLAYER_BACK_CATEGORIES[rel];
    const src = read(rel);
    check(!/window\.location\.href\s*=\s*['"](?:\.\.\/routes\/)?game\.html['"]/.test(src),
        rel + ' still has an uncategorised game.html back link');
    check(src.indexOf("game.html?category=" + expected) !== -1,
        rel + ' back link must use category=' + expected);
});
// The script URLs carry a cache-buster so browsers that cached the old bare
// back link actually fetch the corrected handler after a release.
const DEDICATED_PLAYER_SCRIPT_TAGS = {
    'routes/emulatorjs.html': '../js/emulatorjs.js?v=20261220a',
    'routes/flash.html': '../js/toflash.js?v=20261220a',
    'routes/dos.html': '../js/todos.js?v=20261220a',
    'routes/v86.html': '../js/tov86.js?v=20261220a',
    'routes/jsbeeb.html': '../js/tojsbeeb.js?v=20261205a',
    'routes/apple2.html': '../js/toapple2js.js?v=20261205a',
    'routes/wasm4.html': '../js/towasm4.js?v=20261220a',
    'routes/webgame.html': '../js/towebgame.js?v=20261205d'
};
Object.keys(DEDICATED_PLAYER_SCRIPT_TAGS).forEach((rel) => {
    const tag = DEDICATED_PLAYER_SCRIPT_TAGS[rel];
    check(read(rel).includes('src="' + tag + '"'), rel + ' must load ' + tag + ' to bust the cached player script');
});
check(/var WEBGAME_CHECKED_AT\s*=\s*'2026-12-05'/.test(webgame),
    'towebgame.js has no explicit upstream check date');
check(/function renderSourceStatus\s*\(/.test(webgame) && /renderSourceStatus\(\);/.test(webgame),
    'web game player does not render the source/licence/upstream status panel');
check(/id="sourceStatus"/.test(webgameHtml) && /id="sourceLink"/.test(webgameHtml) &&
      /id="licenseValue"/.test(webgameHtml) && /id="upstreamValue"/.test(webgameHtml),
    'webgame.html has no source/licence/upstream status panel');
check(/data-i18n="game_shared_source_label"/.test(webgameHtml) &&
      /data-i18n="game_shared_license_label"/.test(webgameHtml) &&
      /data-i18n="game_shared_upstream_label"/.test(webgameHtml),
    'webgame source panel labels are not translated');
check(!/class="game-source"/.test(togame) && !/game\.checkedAt/.test(togame) && !/game\.license/.test(togame),
    'game cards still render licence and upstream check metadata');
check(!/\.game-source/.test(gameHtml), 'game card stylesheet still contains source-status styles');
ALL_NEW_WEB_GAMES_865.forEach(([, , name, , repo, license]) => {
    check(readme.includes('[' + name + '](https://github.com/' + repo + ')') && readme.includes(license),
        'README is missing the source/licence credit for ' + name);
});

for (const [key, id, name, url, repo, license, image] of BOARD_GAMES_866) {
    const card = games.filter((g) => g.url === '../routes/webgame.html?game=' + key);
    check(card.length === 1 && card[0].id === id && card[0].name === name && card[0].image === image,
        name + ' board card should use id ' + id + ' and its hot-linked image');
    check(card.length === 1 && card[0].category === 'boardgames', name + ' is not in the boardgames category');
    const entry = wgRegistry[key];
    check(Boolean(entry), 'towebgame.js has no ' + name + ' registry entry for key ' + key);
    if (!entry) continue;
    check(entry.name === name && entry.url === url && entry.repo === repo && entry.license === license,
        name + ' registry entry has wrong name/url/repo/licence');
    check(entry.category === 'boardgames', name + ' registry entry must mark category=boardgames for the back link');
    check(readme.includes('[' + name + '](https://github.com/' + repo + ')') && readme.includes(license),
        'README is missing the source/licence credit for ' + name);
}


FANTASY_WEB_GAMES.forEach(([, , name, , repo, license]) => {
    check(readme.includes('[' + name + '](https://github.com/' + repo + ')') && readme.includes(license),
        'README is missing the source/licence credit for ' + name);
});

check(/free-licensed/.test(webgameHtml), 'webgame.html fallback demoHint still claims every game is open source');
check(/Text games \(hot-linked embeds\)/.test(readme), 'README has no text-games credit entry');
TEXT_GAMES_BATCH_866.forEach(([, , name, , repo, license]) => {
    check(readme.includes('[' + name + '](https://github.com/' + repo + ')') && readme.includes(license),
        'README is missing the source/licence credit for ' + name);
});
check(i18nPairsRaw.indexOf('js/towebgame.js') !== -1, 'i18n-pairs.json misses js/towebgame.js');

// v8.6.1: the hot-linked game URLs themselves must be verified in CI, not only
// the card images - a dead upstream would otherwise show a blank iframe.
const webgameUrls = Object.keys(wgRegistry).map((k) => wgRegistry[k].newTabUrl || wgRegistry[k].url);
check(webgameUrls.length >= 17 && webgameUrls.every((u) => /^https:\/\//.test(u)),
    'every webgame registry entry must use an https URL');
check(/check-webgame-urls\.js/.test(checksYml), 'checks.yml must verify the hot-linked game URLs');

// v8.6.1: the catalogue check must not regress into a tautology. The old
// `expectedMobile = Math.max(1, mobile.length)` made the mobile assertion
// true by construction, and the id101/id102 point checks were already covered
// by the global uniqueness scan.
const catalogueCheckRaw = read('scripts/checks/check-games.js');
// Strip comments first: the file documents the old tautology in prose, and a
// grep over raw text would report that explanation as a live regression.
const catalogueCheck = catalogueCheckRaw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
check(!/Math\.max\(1,\s*mobile\.length\)/.test(catalogueCheck),
    'check-games.js reintroduces a self-referential category assertion (always true)');
check(/CATEGORY_FLOORS/.test(catalogueCheck) && /data-category=/.test(catalogueCheck),
    'check-games.js must keep category floors and the game.html tab cross-check');
check(/readFileSync\(path\.join\(root,\s*'routes\/game\.html'\)/.test(catalogueCheck),
    'check-games.js must read routes/game.html to verify card categories against its tabs');

// v8.6.1: the check scripts live in scripts/checks/ (they are project CI tooling,
// not Superpowers skill output, which owns the local-only docs/ folder). Guard
// the directory contract so a future move cannot silently drop checks from CI:
// every script referenced by the workflow must exist, and every check script in
// the folder must be invoked by it.
const checkDir = 'scripts/checks';
const workflowRefs = Array.from(new Set(checksYml.match(/scripts\/checks\/[\w.-]+\.js/g) || []));
check(workflowRefs.length >= 14, 'checks.yml should invoke at least 14 check scripts, found ' + workflowRefs.length);
workflowRefs.forEach((rel) => check(fs.existsSync(path.join(root, rel)), 'checks.yml runs a missing script: ' + rel));
const dirScripts = fs.readdirSync(path.join(root, checkDir))
    .filter((f) => f.startsWith('check-') && f.endsWith('.js'))
    .map((f) => checkDir + '/' + f);
// check-i18n.js is invoked indirectly through check-i18n-all.js.
const notRun = dirScripts.filter((rel) => !workflowRefs.includes(rel) && rel !== 'scripts/checks/check-i18n.js');
check(notRun.length === 0, 'check scripts not invoked by checks.yml: ' + notRun.join(', '));
check(!/docs\/superpowers/.test(checksYml), 'checks.yml still points at the old docs/superpowers location');

// v8.6.1: docs/ is the local-only Superpowers skill folder, so it must stay
// ignored at the root and no check script may read or run anything from it.
const gitignore = maybeRead('.gitignore');
check(/^\/docs\/$/m.test(gitignore), '.gitignore no longer ignores the root docs/ folder (skill drafts would be committed)');
check(!/^\s*!\/?docs\//m.test(gitignore), '.gitignore re-includes docs/ after ignoring it');
check(!/['"(]docs\//.test(checksYml), 'checks.yml runs a script out of the local-only docs/ folder');
const otherChecks = dirScripts.filter((rel) => rel !== 'scripts/checks/check-game-regressions.js');
otherChecks.forEach((rel) => check(!/read\(['"]docs\/|docs\/superpowers/.test(read(rel)),
    rel + ' still reads a file out of the local-only docs/ folder'));

// v8.6.2: J2ME's official demo must launch inside the page's hotlinked iframe.
// Opening the demo with window.open bypasses the shared player and contradicts
// the README's "hot-linked embed" claim.
const j2meJs = maybeRead('js/toj2me.js');
const j2meHtml = maybeRead('routes/j2me.html');
check(/function playDemo\s*\(/.test(j2meJs), 'toj2me.js has no playDemo() function');
check(/demoOpenBtn'\)\.addEventListener\('click',\s*playDemo\)/.test(j2meJs),
    'J2ME official demo button does not call playDemo()');
check(/function playDemo\s*\([\s\S]*?currentJ2meUrl\s*=\s*J2ME_BASE;[\s\S]*?player\.start\(\);/.test(j2meJs),
    'J2ME playDemo() must load J2ME_BASE in the embedded player');
check(!/window\.open\(\s*J2ME_BASE/.test(j2meJs),
    'J2ME official demo still opens a new browser tab');
check(/<i class="fas fa-play"><\/i>[\s\S]{0,160}data-i18n="game_j2me_demo_open"/.test(j2meHtml),
    'J2ME demo button icon does not signal in-page playback');

// J2meJS runs on rosabis.github.io. A blob: URL created by this page belongs to
// the parent origin, so the iframe cannot fetch it; the old "Local Jar" input
// therefore downloaded the URL as a relative path and always failed. Send users
// to the official installer inside the embedded player instead.
check(!/URL\.createObjectURL/.test(j2meJs),
    'J2ME must not pass a parent-origin blob: URL to the cross-origin J2meJS iframe');
check(!/id="jarInput"/.test(j2meHtml),
    'J2ME page must not offer a host-side local jar file input');
check(/uploadBtn'\)\.addEventListener\('click',\s*playDemo\)/.test(j2meJs),
    'J2ME local-install button must open the embedded official installer');

// 11. Games catalogue UX hardening (v8.6.x P0 batch). These pin the behaviour
// users rely on: lazy images, IME-safe debounced search with URL state,
// per-category counters, sorting, favoriting feedback and the card menu.
check(/loading="lazy"/.test(togame) && /decoding="async"/.test(togame),
    'togame.js game cards are not lazy-loaded');
check(/function escapeHtml\s*\(/.test(togame),
    'togame.js has no escapeHtml helper - card copy is interpolated unescaped');
check(/aria-pressed=/.test(togame), 'favorite button has no aria-pressed state');
check(/compositionstart/.test(togame) && /searchTimer/.test(togame),
    'game search is not debounced / IME-aware');
check(/history\.replaceState/.test(togame), 'game search state is not mirrored into the URL');
check(/pageshow/.test(togame), 'recent/favorites views do not refresh after a bfcache restore');
check(/getRecent\(\)[\s\S]{0,200}Array\.isArray/.test(togame) && /getFavs\(\)[\s\S]{0,200}Array\.isArray/.test(togame),
    'favorites/recent storage is read without a shape guard');
check(/dataset\.count/.test(togame) && /\.category-item::after/.test(gameHtml),
    'sidebar category counters are missing');
check(/\.category-item\[data-empty="1"\]/.test(gameHtml),
    'empty sidebar categories are not visually muted');
check(/function sortGames\s*\(/.test(togame) && /id="sortSelect"/.test(gameHtml),
    'game catalogue has no sort control');
check(/game-more-btn/.test(togame) && /\.game-card-menu/.test(gameHtml),
    'game cards have no actions menu');
check(/copyLink/.test(togame) && /openNewTab/.test(togame),
    'card actions menu lacks copy-link / open-in-new-tab entries');

// 12. Card markup and asset delivery. The card wrapper is a div with an inner
// <a>: interactive controls must never be nested inside the link (invalid HTML
// and ambiguous for screen readers). And same-origin assets must stay
// network-first in the service worker, otherwise a deploy would keep serving
// cached JS/CSS until the cache version is bumped.
check(/<div class="game-card" data-game-id=/.test(togame),
    'game cards are not rendered as a wrapper div');
check(/class="game-card-link"/.test(togame) && /\.game-card-link\s*\{/.test(gameHtml),
    'game cards have no inner .game-card-link anchor (or it has no styles)');
check(/<\/a>'[\s\S]{0,160}game-fav-btn/.test(togame),
    'favorite/menu buttons must be siblings of the card link, not nested inside it');
check(!/tabindex="0">[^']*game-fav-btn/.test(togame), 'card link still wraps the card controls');
check(/CACHE_NAME\s*=\s*'easy-web-tv-v/.test(sw), 'sw.js cache name is not versioned');
check(/Network-first/.test(sw), 'sw.js is no longer network-first for same-origin assets');
check(/caches\.keys\(\)[\s\S]{0,600}caches\.delete\(cacheName\)/.test(sw),
    'sw.js does not prune outdated caches on activate');

// 13. D-pad / arrow-key ring must only contain what the user can actually see.
// The sidebar is width:0 while closed, so its categories have to drop out of
// the ring (otherwise the first press focuses an invisible row) and the ring
// must survive being empty (empty Favorites on a phone would hit items[0]).
check(/sidebar\.offsetWidth > 0/.test(togame),
    'getFocusables still includes the categories of a closed sidebar');
check((togame.match(/if \(!items\.length\) return;/g) || []).length >= 2,
    'arrow/gamepad navigation lacks the empty-focus-ring guard');
check(/id="menuBtn"[^>]*role="button"[^>]*tabindex="0"/.test(gameHtml) && /id="backBtn"[^>]*role="button"[^>]*tabindex="0"/.test(gameHtml),
    'header buttons are not reachable with a keyboard/gamepad');
check(/id="toggleSidebar"[^>]*role="button"/.test(gameHtml),
    'sidebar toggle is not reachable with a keyboard/gamepad');
check(/getAttribute\('role'\) === 'button'/.test(togame),
    'Enter/Space does not activate the role=button sidebar rows and header buttons');

// 14. Every data-i18n key on the page must exist in the shared dictionary
// (js/translations.js + js/locales/*.js), so all 96 languages render the label.
const sharedTranslationSource = read('js/translations.js');
const domI18nKeys = [...new Set([...gameHtml.matchAll(/data-i18n(?:-title)?="([^"]+)"/g)].map((m) => m[1]))];
const missingI18nKeys = domI18nKeys.filter((k) => {
    const defined = new RegExp('(^|\s|[\{,])\s*' + k + '\s*:').test(sharedTranslationSource)
        || sharedTranslationSource.indexOf(k + ": '") >= 0;
    return !defined;
});
check(!missingI18nKeys.length,
    'routes/game.html uses i18n keys missing from the shared dictionary: ' + missingI18nKeys.join(', '));

// 15. Document language and disclosure state. <html> must declare a language
// before the script runs (screen readers guess otherwise), and the two sidebar
// toggles must expose whether the sidebar is open.
check(/^<!DOCTYPE html>\s*<html lang="\w[\w-]*">/.test(gameHtml),
    'routes/game.html does not declare a language on <html>');
check(/id="menuBtn"[^>]*aria-expanded/.test(gameHtml) && /id="toggleSidebar"[^>]*aria-expanded/.test(gameHtml),
    'sidebar toggles do not expose aria-expanded');
check(/setAttribute\('aria-expanded'/.test(togame),
    'aria-expanded is never kept in sync when the sidebar opens or closes');
check(/function t\(key\) \{ return ewtvT\(key\); \}/.test(togame),
    'the games page must read UI strings from the shared dictionary');
check(/document\.title = t\('pageTitle'\)/.test(togame),
    'the games page keeps an English <title> after a language switch');
check(/setAttribute\('aria-current'/.test(togame),
    'the selected sidebar category is conveyed by colour only (no aria-current)');

// 16. Game detail i18n migration guards (96-locale unification).
const gameI18nManifest = JSON.parse(read('scripts/checks/game-i18n-manifest.json'));
const i18nPairs = JSON.parse(i18nPairsRaw);
check(i18nPairs.length === gameI18nManifest.pages.length,
    'i18n-pairs.json must cover every game detail page (' + gameI18nManifest.pages.length + '), found ' + i18nPairs.length);
i18nPairs.forEach(function (pair) {
    const jsRel = pair[0];
    const htmlRel = pair[1];
    const src = maybeRead(jsRel);
    const html = maybeRead(htmlRel);
    check(!!src && !/var\s+i18n\s*=\s*\{/.test(src),
        jsRel + ' still carries a private i18n dictionary');
    check(!!src && !/ewtv-lang['"]/.test(src),
        jsRel + ' still reads the legacy ewtv-lang storage key');
    check(!!html && html.indexOf('js/game-translations.js') !== -1 && html.indexOf('js/game-i18n.js') !== -1,
        htmlRel + ' does not load the shared game translation stack');
});
const hotlinkSrc = read('js/hotlink-player.js');
check(!/var\s+COPY\s*=/.test(hotlinkSrc), 'hotlink-player.js still carries a private COPY dictionary');
check(!/ewtv-lang['"]/.test(hotlinkSrc), 'hotlink-player.js still reads the legacy ewtv-lang storage key');
check(/ewtv-languagechange/.test(hotlinkSrc), 'hotlink-player.js must refresh copy on ewtv-languagechange');
const translatorSrc = read('js/translator.js');
check(/ensureGameLocale/.test(translatorSrc), 'translator.js must wait for the game dictionary');
check(/\/(?:js\/)?game-translations\.js/.test(sw), 'sw.js must precache js/game-translations.js');
check(/\/(?:js\/)?game-i18n\.js/.test(sw), 'sw.js must precache js/game-i18n.js');
check(fs.existsSync(path.join(root, 'scripts', 'checks', 'game-i18n-manifest.json')),
    'missing scripts/checks/game-i18n-manifest.json');
check(fs.existsSync(path.join(root, 'js', 'game-translations.js')),
    'missing js/game-translations.js');

// 17. Verified open-source emulators: Chip8.js and Vectrex Phosphor.
// Both are dedicated hot-linked player pages under the emulator category; no
// BIOS/cart/ROM files are bundled by this host.
const chip8Js = maybeRead('js/tochip8.js');
const chip8Html = maybeRead('routes/chip8.html');
const vectrexJs = maybeRead('js/tovectrex.js');
const vectrexHtml = maybeRead('routes/vectrex.html');
const chip8Card = games.filter((g) => g.name === 'Chip8.js');
const vectrexCard = games.filter((g) => g.name === 'Vectrex Phosphor');
check(chip8Card.length === 1, 'expected exactly one Chip8.js card, found ' + chip8Card.length);
check(chip8Card.length === 1 && chip8Card[0].id === 231, 'Chip8.js card should use id 231');
check(chip8Card.length === 1 && chip8Card[0].platform === 'CHIP-8', 'Chip8.js platform is wrong');
check(chip8Card.length === 1 && chip8Card[0].category === 'emulator', 'Chip8.js is not in the emulator category');
check(chip8Card.length === 1 && chip8Card[0].image === 'https://opengraph.githubassets.com/1/taniarascia/chip8', 'Chip8.js card image is wrong');
check(chip8Card.length === 1 && chip8Card[0].url === '../routes/chip8.html', 'Chip8.js route is wrong');
check(vectrexCard.length === 1, 'expected exactly one Vectrex Phosphor card, found ' + vectrexCard.length);
check(vectrexCard.length === 1 && vectrexCard[0].id === 232, 'Vectrex Phosphor card should use id 232');
check(vectrexCard.length === 1 && vectrexCard[0].platform === 'Vectrex', 'Vectrex Phosphor platform is wrong');
check(vectrexCard.length === 1 && vectrexCard[0].category === 'emulator', 'Vectrex Phosphor is not in the emulator category');
check(vectrexCard.length === 1 && vectrexCard[0].image === 'https://raw.githubusercontent.com/jimmykurc/vectrex-phosphor/main/docs/screenshot.png', 'Vectrex Phosphor card image is wrong');
check(vectrexCard.length === 1 && vectrexCard[0].url === '../routes/vectrex.html', 'Vectrex Phosphor route is wrong');
[chip8Card, vectrexCard].forEach(function (cards) {
    check(cards.length === 1 && /^https:\/\//.test(cards[0].image) && !/\.svg(?:\?|$)/.test(cards[0].image),
        'emulator card images must be remote non-SVG URLs');
});
check(/CHIP8_HOME\s*=\s*'https:\/\/taniarascia\.github\.io\/chip8\/'/.test(chip8Js),
    'tochip8.js has no official CHIP8_HOME');
check(/VECTREX_HOME\s*=\s*'https:\/\/jimmykurc\.github\.io\/vectrex-phosphor\/'/.test(vectrexJs),
    'tovectrex.js has no official VECTREX_HOME');
check(/link\.href = CHIP8_HOME/.test(chip8Js) && /newTabUrl: CHIP8_HOME/.test(chip8Js),
    'tochip8.js new-tab link does not use the official demo URL');
check(/link\.href = VECTREX_HOME/.test(vectrexJs) && /newTabUrl: VECTREX_HOME/.test(vectrexJs),
    'tovectrex.js new-tab link does not use the official demo URL');
check(/game\.html\?category=emulator/.test(chip8Js) && /game\.html\?category=emulator/.test(vectrexJs),
    'emulator players do not return to category=emulator');
check(/href="https:\/\/taniarascia\.github\.io\/chip8\/"/.test(chip8Html),
    'chip8.html static new-tab link is not the official Chip8.js demo');
check(/href="https:\/\/jimmykurc\.github\.io\/vectrex-phosphor\/"/.test(vectrexHtml),
    'vectrex.html static new-tab link is not the official Phosphor demo');
check(/open in a new tab/i.test(chip8Html) && /open in a new tab/i.test(vectrexHtml),
    'emulator player pages lack static new-tab guidance');
check(/allow="[^"]*fullscreen/.test(chip8Html) && /allow="[^"]*fullscreen/.test(vectrexHtml),
    'emulator iframes lack fullscreen permission');
check(!/allowfullscreen/.test(chip8Html) && !/allowfullscreen/.test(vectrexHtml),
    'emulator iframes have redundant allowfullscreen attribute');
check(i18nPairsRaw.indexOf('js/tochip8.js') !== -1 && i18nPairsRaw.indexOf('routes/chip8.html') !== -1,
    'checks.yml/i18n pairs miss the Chip8.js page');
check(i18nPairsRaw.indexOf('js/tovectrex.js') !== -1 && i18nPairsRaw.indexOf('routes/vectrex.html') !== -1,
    'checks.yml/i18n pairs miss the Vectrex Phosphor page');
check(syntaxGlobOk, 'checks.yml does not syntax-check the new emulator scripts');
check(gameManifest.pages.some((p) => p.slug === 'chip8' && p.html === 'routes/chip8.html'),
    'game-i18n-manifest.json has no chip8 page entry');
check(gameManifest.pages.some((p) => p.slug === 'vectrex' && p.html === 'routes/vectrex.html'),
    'game-i18n-manifest.json has no vectrex page entry');
['chip8', 'vectrex'].forEach(function (slug) {
    const entry = gameManifest.pages.find((p) => p.slug === slug);
    check(!!entry, 'game-i18n-manifest.json has no ' + slug + ' entry');
    if (entry) {
        Object.keys(entry.keys).forEach(function (role) {
            const key = entry.keys[role];
            check(key in gameEn, slug + ' uses i18n key missing from gameTranslations.en: ' + key);
        });
    }
});
const localeFiles = fs.readdirSync(path.join(root, 'js', 'game-locales')).filter((f) => f.endsWith('.js'));
check(localeFiles.length === 95, 'expected 95 game locale files, found ' + localeFiles.length);
localeFiles.forEach(function (file) {
    const src = maybeRead('js/game-locales/' + file);
    check(src.indexOf('"game_chip8_page_title"') !== -1 && src.indexOf('"game_vectrex_page_title"') !== -1,
        file + ' has no Chip8.js / Vectrex Phosphor i18n fallback keys');
    check(src.indexOf('"game_webgame_about_hint"') !== -1 && src.indexOf('单页三国杀 (SGS)') !== -1,
        file + ' has no 单页三国杀 (SGS) in game_webgame_about_hint');
});
check(readme.indexOf('| Emulator | CHIP-8 (Chip8.js, MIT, hot-linked demo)') !== -1,
    'README platform table has no CHIP-8 / Chip8.js row');
check(readme.indexOf('| Emulator | Vectrex (Phosphor, MIT, hot-linked demo)') !== -1,
    'README platform table has no Vectrex / Phosphor row');
check(readme.indexOf('[chip8](https://github.com/taniarascia/chip8)') !== -1,
    'README has no chip8 credit');
check(readme.indexOf('[Vectrex Phosphor](https://github.com/jimmykurc/vectrex-phosphor)') !== -1,
    'README has no Vectrex Phosphor credit');
const hotlinkPages = JSON.parse(read('scripts/checks/hotlink-pages.json'));
check(hotlinkPages.some((p) => p.route === 'routes/chip8.html' && p.frameId === 'chip8Frame' && p.script === 'js/tochip8.js'),
    'hotlink-pages.json has no Chip8.js page entry');
check(hotlinkPages.some((p) => p.route === 'routes/vectrex.html' && p.frameId === 'vectrexFrame' && p.script === 'js/tovectrex.js'),
    'hotlink-pages.json has no Vectrex Phosphor page entry');

// Nintendo 3DS hotlink: GAEMBOY 3DS Web / Azahar (GPL-3.0-or-later). The page
// must stay NON-isolated: the upstream coi-sw.js supplies COOP/COEP/CORP inside
// the iframe, while a COEP parent would block the cross-origin document.
const gaemboy3dsJs = maybeRead('js/togaemboy3ds.js');
const gaemboy3dsHtml = maybeRead('routes/gaemboy3ds.html');
const gaemboy3dsCard = games.filter((g) => g.name === 'Nintendo 3DS Emulator');
check(gaemboy3dsCard.length === 1, 'expected exactly one Nintendo 3DS Emulator card, found ' + gaemboy3dsCard.length);
check(gaemboy3dsCard.length === 1 && gaemboy3dsCard[0].id === 253, 'Nintendo 3DS card should use id 253');
check(gaemboy3dsCard.length === 1 && gaemboy3dsCard[0].platform === '3DS', 'Nintendo 3DS platform is wrong');
check(gaemboy3dsCard.length === 1 && gaemboy3dsCard[0].category === 'emulator', 'Nintendo 3DS is not in the emulator category');
check(gaemboy3dsCard.length === 1 && gaemboy3dsCard[0].image === 'https://opengraph.githubassets.com/1/DomenicoGonnelli/gaemboy-3ds-web',
    'Nintendo 3DS card image is wrong');
check(gaemboy3dsCard.length === 1 && gaemboy3dsCard[0].url === '../routes/gaemboy3ds.html', 'Nintendo 3DS route is wrong');
check(gaemboy3dsCard.length === 1 && /^https:\/\//.test(gaemboy3dsCard[0].image) &&
      !/\.svg(?:\?|$)/.test(gaemboy3dsCard[0].image),
    'Nintendo 3DS card image must be a remote non-SVG URL');
check(/GAEMBOY3DS_BASE\s*=\s*'https:\/\/domenicogonnelli\.github\.io\/gaemboy-3ds-web\/'/.test(gaemboy3dsJs),
    'togaemboy3ds.js has no official GAEMBOY3DS_BASE');
check(!/HotlinkPlayer\.ensureIsolated\(/.test(gaemboy3dsJs) && !/crossOriginIsolated/.test(gaemboy3dsJs) &&
      sw.indexOf("'/routes/gaemboy3ds.html'") === -1,
    'Nintendo 3DS page must stay non-isolated and let the upstream self-isolate');
check(/newTabUrl: GAEMBOY3DS_BASE/.test(gaemboy3dsJs) && /link\.href = GAEMBOY3DS_BASE/.test(gaemboy3dsJs),
    'togaemboy3ds.js new-tab link does not use the official build');
check(/game\.html\?category=emulator/.test(gaemboy3dsJs),
    'Nintendo 3DS player does not return to category=emulator');
check(/href="https:\/\/domenicogonnelli\.github\.io\/gaemboy-3ds-web\/"/.test(gaemboy3dsHtml),
    'gaemboy3ds.html static new-tab link is not the official build');
check(/open in a new tab/i.test(gaemboy3dsHtml), 'Nintendo 3DS player page lacks static new-tab guidance');
check(/data-i18n="game_browserport_open_in_new_tab"/.test(gaemboy3dsHtml),
    'Nintendo 3DS new-tab link must use the shared translated label');
check(/allow="[^"]*fullscreen/.test(gaemboy3dsHtml) && !/allowfullscreen/.test(gaemboy3dsHtml),
    'Nintendo 3DS iframe needs fullscreen permission without redundant allowfullscreen');
check(i18nPairsRaw.indexOf('js/togaemboy3ds.js') !== -1 &&
      i18nPairsRaw.indexOf('routes/gaemboy3ds.html') !== -1,
    'i18n pairs miss the Nintendo 3DS page');
check(gameManifest.pages.some((p) => p.slug === 'gaemboy3ds' && p.html === 'routes/gaemboy3ds.html'),
    'game-i18n-manifest.json has no gaemboy3ds entry');
const gaemboy3dsEntry = gameManifest.pages.find((p) => p.slug === 'gaemboy3ds');
if (gaemboy3dsEntry) {
    Object.keys(gaemboy3dsEntry.keys).forEach(function (role) {
        const key = gaemboy3dsEntry.keys[role];
        check(key in gameEn, 'gaemboy3ds uses i18n key missing from gameTranslations.en: ' + key);
    });
}
localeFiles.forEach(function (file) {
    const src = maybeRead('js/game-locales/' + file);
    check(src.indexOf('"game_3ds_page_title"') !== -1 && src.indexOf('"game_3ds_about_hint"') !== -1,
        file + ' has no Nintendo 3DS i18n fallback keys');
});
check(readme.indexOf('| Emulator | Nintendo 3DS (GAEMBOY 3DS Web, GPL-3.0-or-later; BYO decrypted dump/homebrew) |') !== -1,
    'README platform table has no Nintendo 3DS row');
check(readme.indexOf('[GAEMBOY 3DS Web](https://github.com/DomenicoGonnelli/gaemboy-3ds-web)') !== -1,
    'README has no GAEMBOY 3DS Web credit');
check(hotlinkPages.some((p) => p.route === 'routes/gaemboy3ds.html' &&
      p.frameId === 'gaemboy3dsFrame' && p.script === 'js/togaemboy3ds.js' && p.isolated === false),
    'hotlink-pages.json has no non-isolated Nintendo 3DS page entry');

// Neo Geo hotlink: Neo-Geo Web Port (GPL-3.0-or-later), EmulatorJS 4.2.3 plus
// a pinned noncommercial FBNeo/WASM core. The legacy core needs no threads, so
// the parent page must stay NON-isolated. ROMs and neogeo.zip are linked by the
// user inside the upstream library manager; nothing is bundled here.
const neogeoJs = maybeRead('js/toneogeo.js');
const neogeoHtml = maybeRead('routes/neogeo.html');
const neogeoCard = games.filter((g) => g.name === 'Neo Geo Emulator');
check(neogeoCard.length === 1, 'expected exactly one Neo Geo Emulator card, found ' + neogeoCard.length);
check(neogeoCard.length === 1 && neogeoCard[0].id === 255, 'Neo Geo card should use id 255');
check(neogeoCard.length === 1 && neogeoCard[0].platform === 'Neo Geo', 'Neo Geo platform is wrong');
check(neogeoCard.length === 1 && neogeoCard[0].category === 'emulator', 'Neo Geo is not in the emulator category');
check(neogeoCard.length === 1 && neogeoCard[0].image === 'https://opengraph.githubassets.com/1/AliAl-ojeely/Neo-Geo-Web',
    'Neo Geo card image is wrong');
check(neogeoCard.length === 1 && neogeoCard[0].url === '../routes/neogeo.html', 'Neo Geo route is wrong');
check(neogeoCard.length === 1 && /^https:\/\//.test(neogeoCard[0].image) &&
      !/\.svg(?:\?|$)/.test(neogeoCard[0].image),
    'Neo Geo card image must be a remote non-SVG URL');
check(/NEOGEO_BASE\s*=\s*'https:\/\/alial-ojeely\.github\.io\/Neo-Geo-Web\/'/.test(neogeoJs),
    'toneogeo.js has no official NEOGEO_BASE');
check(!/HotlinkPlayer\.ensureIsolated\(/.test(neogeoJs) && !/crossOriginIsolated/.test(neogeoJs) &&
      sw.indexOf("'/routes/neogeo.html'") === -1,
    'Neo Geo page must stay non-isolated: the FBNeo core needs no threads');
check(/newTabUrl: NEOGEO_BASE/.test(neogeoJs) && /link\.href = NEOGEO_BASE/.test(neogeoJs),
    'toneogeo.js new-tab link does not use the official build');
check(/game\.html\?category=emulator/.test(neogeoJs),
    'Neo Geo player does not return to category=emulator');
check(/href="https:\/\/alial-ojeely\.github\.io\/Neo-Geo-Web\/"/.test(neogeoHtml),
    'neogeo.html static new-tab link is not the official build');
check(/open in a new tab/i.test(neogeoHtml), 'Neo Geo player page lacks static new-tab guidance');
check(/data-i18n="game_browserport_open_in_new_tab"/.test(neogeoHtml),
    'Neo Geo new-tab link must use the shared translated label');
check(/allow="[^"]*fullscreen/.test(neogeoHtml) && !/allowfullscreen/.test(neogeoHtml),
    'Neo Geo iframe needs fullscreen permission without redundant allowfullscreen');
check(i18nPairsRaw.indexOf('js/toneogeo.js') !== -1 &&
      i18nPairsRaw.indexOf('routes/neogeo.html') !== -1,
    'i18n pairs miss the Neo Geo page');
check(gameManifest.pages.some((p) => p.slug === 'neogeo' && p.html === 'routes/neogeo.html'),
    'game-i18n-manifest.json has no neogeo entry');
const neogeoEntry = gameManifest.pages.find((p) => p.slug === 'neogeo');
if (neogeoEntry) {
    Object.keys(neogeoEntry.keys).forEach(function (role) {
        const key = neogeoEntry.keys[role];
        check(key in gameEn, 'neogeo uses i18n key missing from gameTranslations.en: ' + key);
    });
}
localeFiles.forEach(function (file) {
    const src = maybeRead('js/game-locales/' + file);
    check(src.indexOf('"game_neogeo_page_title"') !== -1 && src.indexOf('"game_neogeo_about_hint"') !== -1,
        file + ' has no Neo Geo i18n fallback keys');
});
check(readme.indexOf('| Emulator | Neo Geo (Neo-Geo Web Port, GPL-3.0-or-later; BYO ROM/BIOS) |') !== -1,
    'README platform table has no Neo Geo row');
check(readme.indexOf('[Neo-Geo Web Port](https://github.com/AliAl-ojeely/Neo-Geo-Web)') !== -1,
    'README has no Neo-Geo Web Port credit');
check(hotlinkPages.some((p) => p.route === 'routes/neogeo.html' &&
      p.frameId === 'neogeoFrame' && p.script === 'js/toneogeo.js' && p.isolated === false),
    'hotlink-pages.json has no non-isolated Neo Geo page entry');

// GameCube hotlink: gamecube-webgpu (Dolphin WASM, GPL-2.0-or-later). The
// upstream site needs SharedArrayBuffer for its WebAssembly JIT workers, and
// a cross-origin iframe cannot become cross-origin isolated from a
// non-isolated parent. sw.js injects COOP/COEP on /routes/gamecube.html while
// the iframe uses `credentialless` + `cross-origin-isolated` (the same pattern
// as PS Vita / PS2) so upstream's CORP: same-origin document loads in an
// isolated frame instead of hanging on "Loading the emulator core…".
const gamecubeJs = maybeRead('js/togamecube.js');
const gamecubeHtml = maybeRead('routes/gamecube.html');
const gamecubeCard = games.filter((g) => g.name === 'GameCube Emulator');
check(gamecubeCard.length === 1, 'expected exactly one GameCube Emulator card, found ' + gamecubeCard.length);
check(gamecubeCard.length === 1 && gamecubeCard[0].id === 256, 'GameCube card should use id 256');
check(gamecubeCard.length === 1 && gamecubeCard[0].platform === 'GameCube' &&
      gamecubeCard[0].category === 'emulator' &&
      gamecubeCard[0].url === '../routes/gamecube.html',
    'GameCube card metadata is wrong');
check(gamecubeJs.indexOf("var GAMECUBE_BASE = 'https://gamecube.alishobeiri.com/';") !== -1,
    'togamecube.js must hot-link the official gamecube-webgpu site');
check(/HotlinkPlayer\.ensureIsolated\(/.test(gamecubeJs),
    'GameCube page must bootstrap cross-origin isolation via ensureIsolated');
check(/credentialless/.test(gamecubeHtml) && /cross-origin-isolated/.test(gamecubeHtml),
    'GameCube iframe must use credentialless + cross-origin-isolated so upstream CORP loads and gets SharedArrayBuffer');
check(/allow="fullscreen; autoplay; gamepad; cross-origin-isolated"/.test(gamecubeHtml),
    'GameCube iframe must allow fullscreen, autoplay, gamepad and cross-origin-isolated');
check(/link\.href = GAMECUBE_BASE/.test(gamecubeJs),
    'togamecube.js new-tab link is not wired to GAMECUBE_BASE');
check(/open in a new tab/i.test(gamecubeHtml),
    'GameCube static HTML fallback lacks new-tab guidance');
const gamecubeEntry = gameManifest.pages.find((p) => p.slug === 'gamecube');
check(!!gamecubeEntry && gamecubeEntry.js === 'js/togamecube.js' &&
      gamecubeEntry.html === 'routes/gamecube.html',
    'game-i18n-manifest.json has no gamecube page entry');
if (gamecubeEntry) {
    Object.keys(gamecubeEntry.keys).forEach(function (role) {
        const key = gamecubeEntry.keys[role];
        check(key in gameEn, 'gamecube uses i18n key missing from gameTranslations.en: ' + key);
    });
}
localeFiles.forEach(function (file) {
    const src = maybeRead('js/game-locales/' + file);
    check(src.indexOf('"game_gamecube_page_title"') !== -1 &&
          src.indexOf('"game_gamecube_about_hint"') !== -1,
        file + ' has no GameCube i18n fallback keys');
});
check(readme.indexOf('| Emulator | GameCube (gamecube-webgpu / Dolphin WASM, GPL-2.0-or-later; BYO disc image) |') !== -1,
    'README platform table has no GameCube row');
check(readme.indexOf('[gamecube-webgpu](https://github.com/alishobeiri/gamecube-webgpu)') !== -1,
    'README has no gamecube-webgpu credit');
check(hotlinkPages.some((p) => p.route === 'routes/gamecube.html' &&
      p.frameId === 'gamecubeFrame' && p.script === 'js/togamecube.js' && p.isolated === true),
    'hotlink-pages.json has no isolated GameCube page entry');
check(maybeRead('sw.js').indexOf("'/routes/gamecube.html'") !== -1,
    'sw.js must inject COOP/COEP on /routes/gamecube.html');
check(/event\.request\.mode === 'navigate' && requestUrl\.origin !== self\.location\.origin/.test(maybeRead('sw.js')),
    'sw.js must bypass cross-origin document navigations so hot-linked isolated iframes keep COOP/COEP');

// Sharp X68000 (WebX68k / px68k-libretro, GPL-2.0): hot-linked in the
// `computer` category beside Atari ST / MSX. Its worker does not need
// SharedArrayBuffer, so a plain cross-origin iframe is used without ISO_PATHS.
const x68000Js = maybeRead('js/tox68000.js');
const x68000Html = maybeRead('routes/x68000.html');
const x68000Card = games.filter((g) => g.platform === 'X68000');
check(x68000Card.length === 1, 'expected exactly one X68000 card, found ' + x68000Card.length);
check(x68000Card.length === 1 && x68000Card[0].id === 257, 'X68000 card must use id 257');
check(x68000Card.length === 1 && x68000Card[0].name === 'Sharp X68000 Emulator', 'X68000 card has unexpected name');
check(x68000Card.length === 1 && x68000Card[0].category === 'computer', 'X68000 is not in the computer category');
check(x68000Card.length === 1 && x68000Card[0].url === '../routes/x68000.html', 'X68000 does not point at routes/x68000.html');
check(x68000Card.length === 1 && x68000Card[0].image === 'https://uraraworks.github.io/WebX68k/x68icon.png',
    'X68000 card must use the upstream icon');
check(/X68000_BASE\s*=\s*'https:\/\/uraraworks\.github\.io\/WebX68k\/'/.test(x68000Js),
    'tox68000.js has no dedicated X68000_BASE');
check(/link\.href = X68000_BASE/.test(x68000Js), 'tox68000.js new-tab link should point at X68000_BASE');
check(/newTabUrl:\s*X68000_BASE/.test(x68000Js), 'tox68000.js shared player official link should point at X68000_BASE');
check(/href="https:\/\/uraraworks\.github\.io\/WebX68k\/"/.test(x68000Html),
    'x68000.html static new-tab link is not the official WebX68k app');
check(/game\.html\?category=computer/.test(x68000Js), 'X68000 back link does not use category=computer');
check(/allow="[^"]*fullscreen/.test(x68000Html), 'x68000.html iframe does not allow fullscreen');
check(!/allowfullscreen|credentialless|cross-origin-isolated/.test(x68000Html),
    'x68000.html iframe should stay plain because WebX68k needs no SharedArrayBuffer');
check(/bundles no ROMs or disk images/.test(x68000Html) && /GPL-2\.0/.test(x68000Html),
    'x68000.html must state that no ROMs are bundled and credit GPL-2.0 upstream');
check(i18nPairsRaw.indexOf('js/tox68000.js') !== -1 && i18nPairsRaw.indexOf('routes/x68000.html') !== -1,
    'checks.yml does not run i18n pairs for the X68000 page');
check(syntaxGlobOk, 'checks.yml does not syntax-check js/tox68000.js');
const x68000Entry = gameManifest.pages.find((p) => p.slug === 'x68000');
check(Boolean(x68000Entry) && x68000Entry.html === 'routes/x68000.html',
    'game-i18n-manifest.json has no x68000 page entry');
if (x68000Entry) {
    Object.keys(x68000Entry.keys).forEach(function (role) {
        const key = x68000Entry.keys[role];
        check(key in gameEn, 'x68000 uses i18n key missing from gameTranslations.en: ' + key);
    });
}
localeFiles.forEach(function (file) {
    const src = maybeRead('js/game-locales/' + file);
    check(src.indexOf('"game_x68000_page_title"') !== -1 &&
          src.indexOf('"game_x68000_about_hint"') !== -1,
        file + ' has no X68000 i18n fallback keys');
});
check(readme.indexOf('| Computer | Sharp X68000 (WebX68k / px68k-libretro, GPL-2.0; BYO software disk) |') !== -1,
    'README platform table has no X68000 row');
check(readme.indexOf('[WebX68k](https://github.com/uraraworks/WebX68k)') !== -1,
    'README has no WebX68k credit');
check(hotlinkPages.some((p) => p.route === 'routes/x68000.html' &&
      p.frameId === 'x68000Frame' && p.script === 'js/tox68000.js' && p.isolated === false),
    'hotlink-pages.json has no non-isolated X68000 page entry');
check(maybeRead('sw.js').indexOf("'/routes/x68000.html'") === -1,
    'sw.js must not inject COOP/COEP on /routes/x68000.html');

// Eight module pages render cards in a grid whose container keeps a viewport
// height. With few search hits, grid's default `align-content: stretch` turns
// the single short row into tall strips. Every module grid must opt out.
const moduleGrids = [
    ['routes/adult.html', '.content-grid'],
    ['routes/comprehensive.html', '.content-grid'],
    ['routes/manga.html', '.content-grid'],
    ['routes/music.html', '.podcast-grid'],
    ['routes/novel.html', '.content-grid'],
    ['routes/tv.html', '.items-grid'],
    ['routes/radio.html', '.items-grid'],
    ['routes/game.html', '.game-grid'],
];
moduleGrids.forEach(function (entry) {
    const src = read(entry[0]);
    const selectorPos = src.indexOf(entry[1] + ' {');
    const block = selectorPos === -1 ? '' : src.slice(selectorPos, src.indexOf('}', selectorPos));
    check(/\balign-content\s*:\s*start\b/.test(block),
        entry[0] + ' ' + entry[1] + ' must use align-content:start so short search results keep natural card height');
});

// RadioBrowser caps station endpoints at 1000 rows unless limit/offset are
// supplied. The module card advertises the real stationcount, so the player
// must page through every station instead of silently stopping at the API
// default first page.
const radioJs = read('js/radio.js');
check(/RADIO_PAGE_SIZE\s*=\s*1000/.test(radioJs),
    'radio.js must define a 1000-station page size');
check(/limit=.*offset=/.test(radioJs),
    'radio.js must request stations with limit and offset so lists over 1000 are reachable');
check(/function loadMoreStations/.test(radioJs),
    'radio.js must expose a load-more handler for additional station pages');
const radioJsCount = (read('js/toradio.js').match(/&count='\s*\+\s*encodeURIComponent\(stationcount\)/g) || []).length;
check(radioJsCount === 3,
    'toradio.js must pass stationcount to all three radio player links (found ' + radioJsCount + ')');

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('ALL REGRESSION CHECKS OK');
