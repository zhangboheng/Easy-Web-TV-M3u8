// Game Page JS - Modern UI Version
// Native JavaScript (No jQuery)

// UI strings live in js/translations.js + js/locales/*.js.
// Keep `t`/`tgT` so the existing render code stays unchanged.
function t(key) { return ewtvT(key); }
function tgT(key) { return ewtvT(key); }

// Game data
var games = [
    // Emulator Games
    {
        id: 26,
        name: 'Arcade Emulator',
        platform: 'Arcade',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/FBNEO.png',
        url: '../routes/emulatorjs.html?core=fbneo'
    },
    {
        id: 20,
        name: 'Atari 2600 Emulator',
        platform: 'Atari 2600',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/A2600.png',
        url: '../routes/emulatorjs.html?core=stella2014'
    },
    {
        id: 32,
        name: 'Commodore PET Emulator',
        platform: 'PET',
        category: 'emulator',
        image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Commodore_2001_Series-IMG_0448b.jpg/330px-Commodore_2001_Series-IMG_0448b.jpg',
        url: '../routes/emulatorjs.html?core=vice_xpet'
    },
    {
        id: 31,
        name: 'Commodore VIC-20 Emulator',
        platform: 'VIC-20',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/VIC20.png',
        url: '../routes/emulatorjs.html?core=vice_xvic'
    },
    {
        id: 28,
        name: 'ColecoVision Emulator',
        platform: 'ColecoVision',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Coleco%20-%20ColecoVision/Named_Titles/2010%20-%20The%20Graphic%20Action%20Game%20%28USA%2C%20Europe%29.png',
        url: '../routes/emulatorjs.html?core=gearcoleco'
    },
    {
        id: 29,
        name: 'Commodore 64 Emulator',
        platform: 'C64',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/C64.png',
        url: '../routes/emulatorjs.html?core=vice_x64'
    },
    {
        id: 22,
        name: 'Atari 5200 Emulator',
        platform: 'Atari 5200',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/A5200.png',
        url: '../routes/emulatorjs.html?core=a5200'
    },
    {
        id: 5,
        name: 'NES Emulator',
        platform: 'NES',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/FC.png',
        url: '../routes/emulatorjs.html?core=fceumm'
    },
    {
        id: 33,
        name: 'Commodore Plus/4 Emulator',
        platform: 'Plus/4',
        category: 'emulator',
        image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Commodore_Plus_4.jpg/330px-Commodore_Plus_4.jpg',
        url: '../routes/emulatorjs.html?core=vice_xplus4'
    },
    {
        id: 13,
        name: 'Master System Emulator',
        platform: 'Master System',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/SMS.png',
        url: '../routes/emulatorjs.html?core=smsplus'
    },
    {
        id: 34,
        name: 'Amiga Emulator',
        platform: 'Amiga',
        category: 'emulator',
        image: 'https://cdn.simpleicons.org/commodore/ffffff',
        url: '../routes/emulatorjs.html?core=puae'
    },
    {
        id: 30,
        name: 'Commodore 128 Emulator',
        platform: 'C128',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/C128.png',
        url: '../routes/emulatorjs.html?core=vice_x128'
    },
    {
        id: 21,
        name: 'Atari 7800 Emulator',
        platform: 'Atari 7800',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/A7800.png',
        url: '../routes/emulatorjs.html?core=prosystem'
    },
    {
        id: 12,
        name: 'Genesis Emulator',
        platform: 'Genesis',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/GENESIS.png',
        url: '../routes/emulatorjs.html?core=genesis_plus_gx'
    },
    {
        id: 24,
        name: 'Atari Lynx Emulator',
        platform: 'Atari Lynx',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/LYNX.png',
        url: '../routes/emulatorjs.html?core=handy'
    },
    {
        id: 8,
        name: 'Game Boy Emulator',
        platform: 'GB/GBC',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/GB.png',
        url: '../routes/emulatorjs.html?core=gambatte'
    },
    {
        id: 36,
        name: 'Sega Game Gear Emulator',
        platform: 'Game Gear',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/GG.png',
        url: '../routes/emulatorjs.html?core=smsplus'
    },
    {
        id: 6,
        name: 'SNES Emulator',
        platform: 'SNES',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/SNES.png',
        url: '../routes/emulatorjs.html?core=snes9x'
    },
    {
        id: 14,
        name: 'Sega CD Emulator',
        platform: 'Sega CD',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/MD.png',
        url: '../routes/emulatorjs.html?core=picodrive&platform=segacd'
    },
    {
        id: 25,
        name: '3DO Emulator',
        platform: '3DO',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/3DO.png',
        url: '../routes/emulatorjs.html?core=opera'
    },
    {
        id: 23,
        name: 'Atari Jaguar Emulator',
        platform: 'Atari Jaguar',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/JAGUAR.png',
        url: '../routes/emulatorjs.html?core=virtualjaguar'
    },
    {
        id: 35,
        name: 'Sega 32X Emulator',
        platform: 'Sega 32X',
        category: 'emulator',
        image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Sega-Genesis-32X-01.jpg/330px-Sega-Genesis-32X-01.jpg',
        url: '../routes/emulatorjs.html?core=picodrive'
    },
    {
        id: 10,
        name: 'PS1 Emulator',
        platform: 'PS1',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/PSX.png',
        url: '../routes/emulatorjs.html?core=pcsx_rearmed'
    },
    {
        id: 15,
        name: 'Saturn Emulator',
        platform: 'Saturn',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/SATURN.png',
        url: '../routes/emulatorjs.html?core=yabause'
    },
    {
        id: 37,
        name: 'Virtual Boy Emulator',
        platform: 'Virtual Boy',
        category: 'emulator',
        image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Virtual-Boy-Set.png/330px-Virtual-Boy-Set.png',
        url: '../routes/emulatorjs.html?core=beetle_vb'
    },
    {
        id: 38,
        name: 'PC Engine Emulator',
        platform: 'PCE',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/PCE.png',
        url: '../routes/emulatorjs.html?core=mednafen_pce'
    },
    {
        id: 39,
        name: 'WonderSwan Emulator',
        platform: 'WS',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/WS.png',
        url: '../routes/emulatorjs.html?core=mednafen_wswan'
    },
    {
        id: 40,
        name: 'Neo Geo Pocket Emulator',
        platform: 'NGP',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/NGP.png',
        url: '../routes/emulatorjs.html?core=mednafen_ngp'
    },
    {
        id: 41,
        name: 'Amstrad CPC Emulator',
        platform: 'CPC',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/CPC.png',
        url: '../routes/emulatorjs.html?core=cap32'
    },
    {
        id: 42,
        name: 'Doom Engine (prboom)',
        platform: 'DOOM',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/DOOM.png',
        url: '../routes/emulatorjs.html?core=prboom'
    },
    // PS2 emulator (TabStationToo, PCSX2 compiled to WebAssembly, GPL-3.0):
    // embedded by hotlink to the official hosted web app (verified frameable
    // with cross-origin isolation delegation). Bring your own BIOS dump and
    // disc images - picked inside the emulator's Disc library; needs desktop
    // Chrome/Edge.
    {
        id: 43,
        name: 'PS2 Emulator',
        platform: 'PS2',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/tabstationtoo/TabStationToo/wasm/bin/resources/icons/AppBanner.svg',
        url: '../routes/ps2.html'
    },
    // PS Vita emulator (vitaslop, MIT): embedded by hotlink to the official
    // hosted web app (verified frameable). Bring your own games - imported
    // inside the emulator's own library UI; needs desktop Chrome/Edge.
    {
        id: 123,
        name: 'PS Vita Emulator',
        platform: 'PS Vita',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/cretz/vitaslop/main/projects/vitaslop-web/web/icon.svg',
        url: '../routes/vita.html'
    },
    // Nintendo 3DS emulator (GAEMBOY 3DS Web / Azahar, GPL-3.0-or-later):
    // embedded by hotlink to the author's official hosted web app. The host
    // page stays non-isolated; the upstream registers its own isolation worker.
    // Bring your own decrypted dump or homebrew inside the emulator UI.
    {
        id: 253,
        name: 'Nintendo 3DS Emulator',
        platform: '3DS',
        category: 'emulator',
        image: 'https://opengraph.githubassets.com/1/DomenicoGonnelli/gaemboy-3ds-web',
        url: '../routes/gaemboy3ds.html'
    },
    // GameCube emulator (gamecube-webgpu / Dolphin WASM, GPL-2.0-or-later):
    // embedded by hotlink to the author's official hosted web app. The host
    // page and iframe are cross-origin isolated (credentialless) so upstream
    // gets SharedArrayBuffer for its Dolphin WASM workers.
    // Three free homebrew titles come from upstream; bring your own legally
    // dumped disc images. Needs desktop Chrome/Edge with WebGPU + SAB.
    {
        id: 256,
        name: 'GameCube Emulator',
        platform: 'GameCube',
        category: 'emulator',
        image: 'https://opengraph.githubassets.com/1/alishobeiri/gamecube-webgpu',
        url: '../routes/gamecube.html'
    },
    {
        id: 44,
        name: 'ZX Spectrum Emulator',
        platform: 'ZX',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/ZXS.png',
        url: '../routes/emulatorjs.html?core=fuse'
    },
    {
        id: 45,
        name: 'PSP Emulator',
        platform: 'PSP',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Sony%20-%20PlayStation%20Portable/Named_Titles/Ace%20Combat%20X%20-%20Skies%20of%20Deception%20%28Europe%29%20%28En%2CJa%2CFr%2CDe%2CEs%2CIt%2CKo%29.png',
        url: '../routes/emulatorjs.html?core=ppsspp'
    },
    {
        id: 47,
        name: 'PC-FX Emulator',
        platform: 'PC-FX',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/NEC%20-%20PC-FX/Named_Titles/Battle%20Heat%20%28Japan%29.png',
        url: '../routes/emulatorjs.html?core=mednafen_pcfx'
    },
    {
        id: 48,
        name: 'Flash Player (Ruffle)',
        platform: 'Flash',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/ruffle-rs/ruffle/master/web/packages/demo/public/logo.svg',
        url: '../routes/flash.html'
    },
    {
        id: 49,
        name: 'DOS Emulator (js-dos)',
        platform: 'DOS',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/MSDOS.png',
        url: '../routes/dos.html'
    },
    {
        id: 50,
        name: 'ZX81/ZX80 Emulator',
        platform: 'ZX81/ZX80',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/ZX81.png',
        url: '../routes/emulatorjs.html?core=81'
    },
    {
        id: 51,
        name: 'Thomson MO/TO Emulator',
        platform: 'Thomson MO/TO',
        category: 'emulator',
        image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Thomson_MO5-IMG_1732.jpg/330px-Thomson_MO5-IMG_1732.jpg',
        url: '../routes/emulatorjs.html?core=crocods'
    },
    {
        id: 52,
        name: 'Philips CD-i Emulator',
        platform: 'Philips CD-i',
        category: 'emulator',
        image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Philips_CD-i_210_player_%2830179599718%29.jpg/330px-Philips_CD-i_210_player_%2830179599718%29.jpg',
        url: '../routes/emulatorjs.html?core=same_cdi'
    },
    {
        id: 9,
        name: 'N64 Emulator',
        platform: 'N64',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/N64.png',
        url: '../routes/emulatorjs.html?core=mupen64plus_next'
    },
    {
        id: 27,
        name: 'MAME 2003+ Emulator',
        platform: 'MAME',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/MAME.png',
        url: '../routes/emulatorjs.html?core=mame2003_plus'
    },
    {
        id: 7,
        name: 'GBA Emulator',
        platform: 'GBA',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/YoMama78/MuOS-Consoles/main/preview/GBA.png',
        url: '../routes/emulatorjs.html?core=mgba'
    },
    {
        id: 17,
        name: 'NDS Emulator',
        platform: 'NDS',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%20DS/Named_Titles/Chrono%20Trigger%20%28USA%29%20%28En%2CFr%29.png',
        url: '../routes/emulatorjs.html?core=melonds'
    },

    {
        id: 103,
        name: 'Retro PC (x86)',
        platform: 'x86 PC',
        category: 'retropc',
        image: '../images/v86.svg',
        url: '../routes/v86.html'
    },
    // Red Alert 2 (RA2 VM: v86 + Win32/DirectX layer, hot-link) - recomp category
    {
        id: 110,
        name: 'Red Alert 2',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/ra2-games/ra2/main/docs/assets/ra2vm-poster.jpg',
        url: '../routes/ra2.html'
    },
    // Diablo (diabloweb: WASM port of the open-source Devilution engine, hot-link) - recomp category
    {
        id: 111,
        name: 'Diablo',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/d07RiV/diabloweb/master/public/icon-192.png',
        url: '../routes/diablo.html'
    },
    // Zelda II (z2rs: Rust clean-room reconstruction compiled to WASM, hot-link, BYO ROM) - recomp category
    {
        id: 112,
        name: 'Zelda II',
        platform: 'NES',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/troyedwardsjr/z2rs/main/crates/z2-web/site/assets/hero.webp',
        url: '../routes/z2rs.html'
    },
    {
        id: 104,
        name: 'BBC Micro Emulator',
        platform: 'BBC Micro',
        category: 'retropc',
        image: 'https://raw.githubusercontent.com/mattgodbolt/jsbeeb/master/public/images/jsbeeb-example.png',
        url: '../routes/jsbeeb.html'
    },
    {
        id: 105,
        name: 'Apple II Emulator',
        platform: 'Apple II',
        category: 'retropc',
        image: 'https://cdn.simpleicons.org/apple/ffffff',
        url: '../routes/apple2.html'
    },
    {
        id: 124,
        name: 'Classic Macintosh Emulator',
        platform: 'Classic Mac',
        category: 'retropc',
        image: 'https://cdn.simpleicons.org/apple/ffffff',
        url: '../routes/mac.html'
    },
    {
        id: 106,
        name: 'WASM-4 Fantasy Console',
        platform: 'WASM-4',
        category: 'fantasy',
        image: 'https://cdn.simpleicons.org/webassembly/ffffff',
        url: '../routes/wasm4.html'
    },
    {
        id: 107,
        name: 'PICO-8 Web Games',
        platform: 'PICO-8',
        category: 'fantasy',
        image: '../images/pico8.svg',
        url: '../routes/pico8.html'
    },
    {
        id: 108,
        name: 'MSX Homebrew',
        platform: 'MSX',
        category: 'computer',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Microsoft%20-%20MSX/Named_Titles/10-Yard%20Fight%20%28Japan%29.png',
        url: '../routes/msx.html'
    },
    {
        id: 125,
        name: 'Radio-86RK Emulator',
        platform: 'Radio-86RK',
        category: 'computer',
        image: '../images/rk86.svg',
        url: '../routes/rk86.html'
    },
    {
        id: 126,
        name: 'Atari ST Emulator',
        platform: 'Atari ST',
        category: 'computer',
        image: 'https://cdn.simpleicons.org/atari/ffffff',
        url: '../routes/esty.html'
    },
    // Sharp X68000 (WebX68k / px68k-libretro WASM, GPL-2.0): hot-linked to the
    // official web app. The upstream app provides its own system ROM/disk;
    // bring your own legally obtained .xdf/.d88/.img software disks locally.
    {
        id: 257,
        name: 'Sharp X68000 Emulator',
        platform: 'X68000',
        category: 'computer',
        image: 'https://uraraworks.github.io/WebX68k/x68icon.png',
        url: '../routes/x68000.html'
    },
    {
        id: 127,
        name: 'Android-x86 Emulator',
        platform: 'Android',
        category: 'mobile',
        image: 'https://cdn.simpleicons.org/android/3DDC84',
        url: '../routes/android.html'
    },
    {
        id: 109,
        name: 'J2ME Mobile Games',
        platform: 'J2ME',
        category: 'mobile',
        image: 'https://raw.githubusercontent.com/rosabis/J2meJS/main/java/img/icon-512.png',
        url: '../routes/j2me.html'
    },
    // Palm OS emulator (CloudpilotEmu hot-link, GPL-3.0) - mobile category
    {
        id: 101,
        name: 'Palm OS Emulator',
        platform: 'Palm OS',
        category: 'mobile',
        image: 'https://raw.githubusercontent.com/cloudpilot-emu/cloudpilot-emu/master/doc/images/m515.jpeg',
        url: '../routes/palm.html'
    },
    // WIPI emulator (WIE hot-link, MIT) - mobile category
    {
        id: 102,
        name: 'WIPI Emulator',
        platform: 'WIPI',
        category: 'mobile',
        image: 'https://raw.githubusercontent.com/dlunch/WIE/main/wie-app/icons/icon.png',
        url: '../routes/wipi.html'
    },
    {
        id: 1,
        name: 'Square Obstacles',
        platform: 'PC',
        category: 'webgames',
        image: '../gamebox/ball/squareobstacle.png',
        url: '../catalogues/gameplay.html?game=square-obstacles'
    },
    {
        id: 2,
        name: 'Pong',
        platform: 'PC',
        category: 'webgames',
        image: '../gamebox/bong/bong.png',
        url: '../catalogues/gameplay.html?game=pong'
    },
    {
        id: 3,
        name: 'Breakout',
        platform: 'PC',
        category: 'webgames',
        image: '../gamebox/breakout/breakout.png',
        url: '../catalogues/gameplay.html?game=breakout'
    },
    {
        id: 4,
        name: 'Tic Tac Toe',
        platform: 'PC',
        category: 'webgames',
        image: '../gamebox/tic-tac-toe/tictactoe.png',
        url: '../catalogues/gameplay.html?game=tic-tac-toe'
    },
    // Tamaweb virtual pet (hot-linked official static build, CC BY-NC-SA 4.0)
    {
        id: 100,
        name: 'Tamaweb',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/autosam/Tamaweb/main/apple-icon.png',
        url: '../routes/tamaweb.html'
    },
    // Open-source web games (hot-link via the generic player routes/webgame.html?game=<key>)
    {
        id: 113,
        name: '2048',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/devrsi0n/React-2048-game/master/public/favicon.ico',
        url: '../routes/webgame.html?game=2048'
    },
    {
        id: 114,
        name: 'Pac-Man',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/masonicGIT/pacman/master/shots/montage2.png',
        url: '../routes/webgame.html?game=pacman'
    },
    {
        id: 115,
        name: 'T-Rex Runner',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/wayou/t-rex-runner/master/img/chrome_offline_game.gif',
        url: '../routes/webgame.html?game=trex'
    },
    {
        id: 116,
        name: 'Space Invaders',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/dwmkerr/spaceinvaders/master/jev-invaders/docs/reflexive.gif',
        url: '../routes/webgame.html?game=spaceinvaders'
    },
    {
        id: 117,
        name: 'SkiFree',
        platform: 'PC',
        category: 'webgames',
        image: '../images/skifree.svg',
        url: '../routes/webgame.html?game=skifree'
    },
    {
        id: 118,
        name: 'Flappy Bird',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/nebez/floppybird/master/screencap.png',
        url: '../routes/webgame.html?game=floppybird'
    },
    {
        id: 119,
        name: 'HexGL',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/BKcore/HexGL/master/icon_256.png',
        url: '../routes/webgame.html?game=hexgl'
    },
    {
        id: 120,
        name: 'Astray',
        platform: 'PC',
        category: 'webgames',
        image: '../images/astray.svg',
        url: '../routes/webgame.html?game=astray'
    },
    {
        id: 121,
        name: 'Q1K3',
        platform: 'PC',
        category: 'webgames',
        image: '../images/q1k3.svg',
        url: '../routes/webgame.html?game=q1k3'
    },
    {
        id: 122,
        name: 'Underrun',
        platform: 'PC',
        category: 'webgames',
        image: '../images/underrun.svg',
        url: '../routes/webgame.html?game=underrun'
    },
    {
        id: 128,
        name: 'Felt World',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/az9713/opus-5.5-open-world-game/master/screenshots/air.jpg',
        url: '../routes/feltworld.html'
    },
    {
        id: 131,
        name: 'NOVA LANCER',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/tanuu5/nova-lancer/main/docs/screenshots/hero.jpg',
        url: '../routes/nova.html'
    },
    {
        id: 132,
        name: 'Casa de Gemas',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/deepujain/casadegema/main/preview.png',
        url: '../routes/casa.html'
    },
    {
        id: 133,
        name: 'Papertrails',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/xikhar/papertrails/master/screenshots/hero.png',
        url: '../routes/webgame.html?game=papertrails'
    },
    // 雾锁山门 (AI-generated 3D action game, hot-link via the generic player, AGPL-3.0 + demo content © 2026 歸藏)
    {
        id: 176,
        name: '雾锁山门 (AI 3D)',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/op7418/guizang-game-skill/main/media/cover.jpg',
        url: '../routes/webgame.html?game=wusuomon'
    },
    // Text games (v8.6.1 batch): narrative / incremental games via the same
    // generic hot-link player. Card images are hot-linked from each project's
    // official repository (onerror falls back to ../images/game.svg).
    {
        id: 178,
        name: 'A Dark Room',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/doublespeakgames/adarkroom/master/img/adr.png',
        url: '../routes/webgame.html?game=adarkroom'
    },
    {
        id: 179,
        name: '人生重开模拟器',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/AliyunWorkbench/lifeRestart/master/view/images/icons/icon-512x512.png',
        url: '../routes/webgame.html?game=liferestart'
    },
    {
        id: 180,
        name: 'Candy Box 2',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/candybox2/candybox2.github.io/master/favicon.png',
        url: '../routes/webgame.html?game=candybox2'
    },
    {
        id: 181,
        name: 'Antimatter Dimensions',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/IvarK/AntimatterDimensionsSourceCode/master/public/icon.png',
        url: '../routes/webgame.html?game=antimatter'
    },
    {
        id: 182,
        name: '文字修仙',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/setube/vue-xiuxiangame/master/public/icons/icon-512x512.png',
        url: '../routes/webgame.html?game=xiuxian'
    },
    {
        id: 183,
        name: 'Cube Composer',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/sharkdp/cube-composer/master/img/favicon-196.png',
        url: '../routes/webgame.html?game=cubecomposer'
    },
    {
        id: 184,
        name: 'Hexapipes',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/gereleth/hexapipes/main/static/og_image_v1.png',
        url: '../routes/webgame.html?game=hexapipes'
    },
    {
        id: 185,
        name: 'Mimstris',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/mimshwright/mimstris/master/screenshot.gif',
        url: '../routes/webgame.html?game=mimstris'
    },
    {
        id: 186,
        name: 'Esviji',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/esviji/esviji/master/static/img/esviji-logo-180.png',
        url: '../routes/webgame.html?game=esviji'
    },
    {
        id: 187,
        name: 'Connect Four',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/kenrick95/c4/master/browser/public/logo.svg',
        url: '../routes/webgame.html?game=connectfour'
    },
    {
        id: 188,
        name: 'Minesweeper',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/michaelbutler/minesweeper/master/images/paused.png',
        url: '../routes/webgame.html?game=minesweeper'
    },
    {
        id: 189,
        name: 'Fifteen Puzzle',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/Kirilllive/Fifteen_puzzle_maker/main/icon.jpg',
        url: '../routes/webgame.html?game=fifteenpuzzle'
    },
    {
        id: 190,
        name: 'Snake',
        platform: 'PC',
        category: 'webgames',
        image: '../images/snake.svg',
        url: '../routes/webgame.html?game=snake'
    },
    {
        id: 191,
        name: 'Civis',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/Venerons/civis/master/img/logo-flat.png',
        url: '../routes/webgame.html?game=civis'
    },
    {
        id: 192,
        name: 'Tetris',
        platform: 'PC',
        category: 'webgames',
        image: '../images/tetris.svg',
        url: '../routes/webgame.html?game=tetris'
    },
    {
        id: 193,
        name: 'Solitaire',
        platform: 'PC',
        category: 'boardgames',
        image: '../images/solitaire.svg',
        url: '../routes/webgame.html?game=solitaire'
    },
    {
        id: 194,
        name: 'Reacteroids',
        platform: 'PC',
        category: 'webgames',
        image: '../images/reacteroids.svg',
        url: '../routes/webgame.html?game=reacteroids'
    },
    {
        id: 195,
        name: 'Chinese Chess',
        platform: 'PC',
        category: 'boardgames',
        image: '../images/chinesechess.svg',
        url: '../routes/webgame.html?game=chinesechess'
    },
    {
        id: 196,
        name: 'Sudoku',
        platform: 'PC',
        category: 'webgames',
        image: '../images/sudoku.svg',
        url: '../routes/webgame.html?game=sudoku'
    },
    // Arcomage HD: online P2P card game, hot-linked from the author's official
    // static build (MIT code, original game assets © 2001 The 3DO Company).
    {
        id: 197,
        name: 'Arcomage HD',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/arcomage/arcomage-hd/main/assets/logo/logo.svg',
        url: '../routes/webgame.html?game=arcomage'
    },
    // OS13k Tiny OS: a 13KB browser OS / mini game engine listed under Fantasy
    // Console beside PICO-8 and WASM-4, played through the generic hot-link
    // player. Only the official static demo of the author is loaded (GPL-3.0).
    {
        id: 198,
        name: 'OS13k Tiny OS',
        platform: 'OS13k',
        category: 'fantasy',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/OS13k/master/games/bounceBack.png',
        url: '../routes/webgame.html?game=os13k'
    },
    // Backgammonics: browser backgammon with a nine-level GNU Backgammon AI
    // and a move-by-move coach; hot-linked from the official static demo,
    // GPL-3.0 with third-party notices credited in the README.
    {
        id: 199,
        name: 'Backgammonics',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/Backgammonics/master/icon-192.png',
        url: '../routes/webgame.html?game=backgammonics'
    },
    // Five more KilledByAPixel browser games: an action platformer, an arcade
    // collection, two board games with built-in coaches, and a tiny 3D racer.
    // Every card loads the official static demo in the generic web player.
    {
        id: 200,
        name: 'Space Huggers',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/SpaceHuggers/main/screenshot.png',
        url: '../routes/webgame.html?game=spacehuggers'
    },
    {
        id: 201,
        name: 'LittleJS Arcade',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/LittleJSArcade/main/images/screenshots.png',
        url: '../routes/webgame.html?game=littlejsarcade'
    },
    {
        id: 202,
        name: 'GoYomi',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/GoYomi/master/icon-180.png',
        url: '../routes/webgame.html?game=goyomi'
    },
    {
        id: 203,
        name: 'Reversiology',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/Reversiology/main/icon-192.png',
        url: '../routes/webgame.html?game=reversiology'
    },
    {
        id: 204,
        name: 'Hue Jumper 2k',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/HueJumper2k/master/screenshot.jpg',
        url: '../routes/webgame.html?game=huejumper2k'
    },
    // KilledByAPixel JS13K competition games: all-rights-reserved sources,
    // loaded only from the official hosted demos (no bundled code or assets).
    {
        id: 205,
        name: 'Bounce Back',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/BounceBack/master/screenshot.png',
        url: '../routes/webgame.html?game=bounceback'
    },
    {
        id: 206,
        name: 'Dr1v3n Wild',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/Drive13K/main/screenshot.png',
        url: '../routes/webgame.html?game=drive13k'
    },
    {
        id: 207,
        name: 'L1TTLE PAWS',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/JS13K2025/main/game/screenshot.png',
        url: '../routes/webgame.html?game=l1ttpaws'
    },
    {
        id: 208,
        name: 'NoteCraft',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/NoteCraft/master/screenshotSmall.png',
        url: '../routes/webgame.html?game=notecraft'
    },
    {
        id: 209,
        name: 'Sunshine Golf',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/Golf13K/main/cover.png',
        url: '../routes/webgame.html?game=golf13k'
    },
    {
        id: 210,
        name: 'Egg Time Rewind',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/EggTimeRewind13k/main/screen1.png',
        url: '../routes/webgame.html?game=eggtimerewind'
    },
    {
        id: 211,
        name: 'SP13KTRA',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/SP13KTRA/main/cover.jpg',
        url: '../routes/webgame.html?game=sp13ktra'
    },
    {
        id: 212,
        name: 'Arcobaleno',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/Arcobaleno/main/cover.png',
        url: '../routes/webgame.html?game=arcobaleno'
    },
    {
        id: 213,
        name: 'Emoji High School',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/KilledByAPixel/EmojiHighSchool/master/cover.png',
        url: '../routes/webgame.html?game=emojihighschool'
    },
    // Chinese MIT-licensed browser games: fan-made roguelike, Gomoku AI,
    // Chinese-character learning and a 3D Chinese chess variant.
    {
        id: 214,
        name: 'THE BINDING 地下室的束缚',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/liyupi/binding-of-isaac-webgame/main/screenshots/03-shooting.png',
        url: '../routes/webgame.html?game=thebinding'
    },
    {
        id: 215,
        name: '五子棋 Gobang',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/mumuy/gobang/main/favicon.png',
        url: '../routes/webgame.html?game=gobang'
    },
    {
        id: 216,
        name: '汉字学习闯关',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/dhjz/hanzi-study/master/appimg/app1.jpg',
        url: '../routes/webgame.html?game=hanzistudy'
    },
    {
        id: 217,
        name: '3D 中国象棋',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/tsonglew/chess-cn/master/docs/godot-preview/board.png',
        url: '../routes/webgame.html?game=chesscn3d'
    },
    // Fantasy Console shells: SCRIPT-8 boots a cassette inside its console UI,
    // Raccoon opens its browser console/editor, and quadplay's app.html opens
    // the console game picker (Games / Online / System tabs). TIC-80 is absent
    // because tic80.com sets X-Frame-Options: SAMEORIGIN and cannot be embedded.
    {
        id: 218,
        name: 'quadplay Fantasy Console',
        platform: 'quadplay',
        category: 'fantasy',
        image: 'https://raw.githubusercontent.com/factory797/quadplay/main/console/gamepad.png',
        url: '../routes/webgame.html?game=quadplay'
    },
    {
        id: 221,
        name: 'SCRIPT-8 Los Hermanos Bros.',
        platform: 'SCRIPT-8',
        category: 'fantasy',
        image: 'https://raw.githubusercontent.com/script-8/script-8.github.io/main/static/media/loshermanosbros-lite.c3b13663.gif',
        url: '../routes/webgame.html?game=script8'
    },
    {
        id: 222,
        name: 'Raccoon Fantasy Console',
        platform: 'Raccoon',
        category: 'fantasy',
        image: 'https://raw.githubusercontent.com/lut0pia/raccoon/master/favicon.png',
        url: '../routes/webgame.html?game=raccoon'
    },
    // GitHub open-source web games (2026-12-03 batch): MIT/Unlicense demos
    // hot-linked from the authors' official static builds; no assets bundled.
    // Cover images are hot-linked from each upstream repository too.
    {
        id: 223,
        name: 'Nonogram',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/monkeyArms/nonogram/master/example/images/icon-generate.svg',
        url: '../routes/webgame.html?game=nonogram'
    },
    {
        id: 224,
        name: 'Norman the Necromancer',
        platform: 'PC',
        category: 'webgames',
        image: 'https://opengraph.githubassets.com/1/danprince/norman-the-necromancer',
        url: '../routes/webgame.html?game=norman'
    },
    {
        id: 225,
        name: 'Black Hole Square',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/Quinten/black-hole-square/master/src/assets/icon.png',
        url: '../routes/webgame.html?game=blackholesquare'
    },
    {
        id: 226,
        name: 'Skyline Runner',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/Wjd0011/skyline-runner/main/docs/preview.png',
        url: '../routes/webgame.html?game=skylinerunner'
    },
    {
        id: 227,
        name: 'Civic Nightmare',
        platform: 'PC',
        category: 'webgames',
        image: 'https://raw.githubusercontent.com/Daniele-Cangi/civic-nightmare/main/asset_sources/marketing/civic_nightmare_itch_cover_v1.png',
        url: '../routes/webgame.html?game=civicnightmare'
    },
    {
        id: 228,
        name: 'Chess AI',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://opengraph.githubassets.com/1/zeyu2001/chess-ai',
        url: '../routes/webgame.html?game=chessai'
    },
    {
        id: 229,
        name: 'Trivia Game',
        platform: 'PC',
        category: 'webgames',
        image: 'https://opengraph.githubassets.com/1/glauberm/a_trivia_game',
        url: '../routes/webgame.html?game=trivia'
    },
    // 单页三国杀 (SGS): single-page Chinese card game hot-linked from the
    // author's official GitHub Pages build. Code is MIT per README; card/hero
    // art comes from GPL-3.0 QSanguosha assets and the 三国杀 trademark is not
    // owned by the upstream project. Nothing is bundled here.
    {
        id: 233,
        name: '单页三国杀 (SGS)',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://opengraph.githubassets.com/1/dreampuf/sgs',
        url: '../routes/webgame.html?game=sgs'
    },
    // Gwent fan remakes (2026-12-05 batch): official static demos only. The
    // MIT licences cover code; CDPR names/art are credited, not bundled here.
    {
        id: 235,
        name: '昆特牌 · GWENT Web',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/weixshaw/gwent-web/main/screenshots/intro.png',
        url: '../routes/webgame.html?game=gwent-web'
    },
    {
        id: 236,
        name: 'Gwent Legacy',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://raw.githubusercontent.com/usersina/gwent-legacy/main/Screenshots/battle.jpg',
        url: '../routes/webgame.html?game=gwent-legacy'
    },
    // PvZ Portable: clean-room PvZ GOTY engine (LGPL-3.0-or-later code, no
    // PopCap/EA assets bundled). Official WASM build is hot-linked from the
    // author's GitHub Pages; belongs with the other recomp engines.
    {
        id: 234,
        name: 'PvZ Portable',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/wszqkzqk/PvZ-Portable/main/icon-readme.png',
        url: '../routes/webgame.html?game=pvzportable'
    },
    // More clean-room / recompiled desktop engines using the generic player.
    // OpenLara ships an official demo level upstream; the other engines read
    // legally owned game data locally in the browser. Nothing is bundled here.
    {
        id: 237,
        name: 'OpenLara',
        platform: 'PC',
        category: 'recomp',
        image: 'https://opengraph.githubassets.com/1/XProger/OpenLara',
        url: '../routes/webgame.html?game=openlara'
    },
    {
        id: 238,
        name: 'Deus Ex Web',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/Rydgel/deus_ex_web/master/docs/readme/card.jpg',
        url: '../routes/webgame.html?game=deusexweb'
    },
    {
        id: 239,
        name: 'openMX',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/FIZL0/openmx/main/docs/screenshots/ride-free06.jpg',
        url: '../routes/webgame.html?game=openmx'
    },
    {
        id: 240,
        name: 'Mine Bombers: Reloaded',
        platform: 'PC',
        category: 'recomp',
        image: 'https://opengraph.githubassets.com/1/jeiel85/minebombers-reloaded',
        url: '../routes/webgame.html?game=minebombers'
    },
    // GTA: Vice City WASM client (MIT; upstream reVCDOS MIT). The author hosts
    // the static build on GitHub Pages; original game files are never bundled.
    {
        id: 241,
        name: 'GTA: Vice City',
        platform: 'PC',
        category: 'recomp',
        image: 'https://opengraph.githubassets.com/1/joncodeofficial/gta-vice-city-wasm',
        url: '../routes/webgame.html?game=gtavc'
    },
    // WebXash fronts the Xash3D FWGS WASM engine for Half-Life / CS 1.6. The
    // frontend has no explicit licence; only the official static build and
    // upstream-hosted demo zips are hot-linked, and full games are BYO.
    {
        id: 242,
        name: 'Half-Life / Counter-Strike 1.6 (WebXash)',
        platform: 'PC',
        category: 'recomp',
        image: 'https://opengraph.githubassets.com/1/x8bitrain/webXash',
        url: '../routes/webgame.html?game=webxash'
    },

    // Second text-games batch (v8.6.5): Chinese narrative / incremental games
    // hot-linked from their authors' static demo sites.
    {
        id: 243,
        name: '我的放置仙途',
        platform: 'PC',
        category: 'textgames',
        image: 'https://opengraph.githubassets.com/1/setube/vue-idle-xiuxian',
        url: '../routes/webgame.html?game=idlexiuxian'
    },
    {
        id: 244,
        name: '桃源乡',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/setube/taoyuan/main/images/1.png',
        url: '../routes/webgame.html?game=taoyuan'
    },
    {
        id: 245,
        name: '云隐修仙录',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/setube/yunyin-xiuxian/main/images/1.png',
        url: '../routes/webgame.html?game=yunyin'
    },
    {
        id: 246,
        name: '对抗宇宙熵增',
        platform: 'PC',
        category: 'textgames',
        image: 'https://raw.githubusercontent.com/setube/idle-negentropy-war/main/repository-images.png',
        url: '../routes/webgame.html?game=negentropy'
    },
    {
        id: 247,
        name: '我的荒野放置求生记',
        platform: 'PC',
        category: 'textgames',
        image: 'https://opengraph.githubassets.com/1/setube/idle-wild-my-survival-saga',
        url: '../routes/webgame.html?game=wildsurvival'
    },
    // Monopoly (v8.6.5): MIT browser implementation, official static demo only.
    {
        id: 248,
        name: 'Monopoly',
        platform: 'PC',
        category: 'boardgames',
        image: 'https://opengraph.githubassets.com/0/intrepidcoder/monopoly',
        url: '../routes/webgame.html?game=monopoly'
    },
    // Tiny Virtual Console: MIT fantasy console editor with a sample-game
    // picker and live Lua canvas; uses the generic hot-link player.
    {
        id: 230,
        name: 'Tiny Virtual Console',
        platform: 'Tiny',
        category: 'fantasy',
        image: 'https://raw.githubusercontent.com/minigdx/tiny/main/tiny-samples/breakout/game.png',
        url: '../routes/webgame.html?game=tiny'
    },
    // Verified open-source emulators: official MIT demos hot-linked in dedicated
    // players. No BIOS, cartridge or ROM images are bundled by this host.
    {
        id: 231,
        name: 'Chip8.js',
        platform: 'CHIP-8',
        category: 'emulator',
        image: 'https://opengraph.githubassets.com/1/taniarascia/chip8',
        url: '../routes/chip8.html'
    },
    {
        id: 232,
        name: 'Vectrex Phosphor',
        platform: 'Vectrex',
        category: 'emulator',
        image: 'https://raw.githubusercontent.com/jimmykurc/vectrex-phosphor/main/docs/screenshot.png',
        url: '../routes/vectrex.html'
    },

    {
        id: 134,
        name: 'Super Mario 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Super%20Mario%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=sm64'
    },
    {
        id: 135,
        name: 'F-Zero X',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/F-Zero%20X%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=fzerox'
    },
    {
        id: 136,
        name: 'Mario Party',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Mario%20Party%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=marioparty'
    },
    {
        id: 137,
        name: 'San Francisco Rush 2049',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/San%20Francisco%20Rush%202049%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=rush2049'
    },
    {
        id: 138,
        name: 'GoldenEye 007',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/007%20-%20GoldenEye%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=goldeneye'
    },
    {
        id: 139,
        name: "The Legend of Zelda: Majora's Mask",
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Legend%20of%20Zelda%2C%20The%20-%20Majora%27s%20Mask%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=majorasmask'
    },
    {
        id: 140,
        name: 'Banjo-Kazooie',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Banjo-Kazooie%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=banjokazooie'
    },
    {
        id: 141,
        name: "Conker's Bad Fur Day",
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Conker%27s%20Bad%20Fur%20Day%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=conker'
    },
    {
        id: 142,
        name: 'Donkey Kong 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Donkey%20Kong%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=dk64'
    },
    {
        id: 143,
        name: 'Wave Race 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Wave%20Race%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=waverace64'
    },
    {
        id: 144,
        name: 'Pilotwings 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Pilotwings%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=pilotwings64'
    },
    {
        id: 145,
        name: 'Banjo-Tooie',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Banjo-Tooie%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=banjotooie'
    },
    {
        id: 146,
        name: 'Mario Kart 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Mario%20Kart%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=mariokart64'
    },
    {
        id: 147,
        name: 'Star Fox 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Star%20Fox%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=starfox64'
    },
    {
        id: 148,
        name: 'The Legend of Zelda: Ocarina of Time',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Legend%20of%20Zelda%2C%20The%20-%20Ocarina%20of%20Time%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=oot'
    },
    {
        id: 149,
        name: 'Diddy Kong Racing',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Diddy%20Kong%20Racing%20%28USA%29%20%28En%2CFr%29.png',
        url: '../routes/n64recomp.html?game=diddykongracing'
    },
    {
        id: 150,
        name: 'Jet Force Gemini',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Jet%20Force%20Gemini%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=jetforcegemini'
    },
    {
        id: 151,
        name: 'Star Wars Episode I: Racer',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Star%20Wars%20Episode%20I%20-%20Racer%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=racer'
    },
    {
        id: 152,
        name: 'Pokémon Snap',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Pokemon%20Snap%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=pokemonsnap'
    },
    {
        id: 153,
        name: 'Rush 2: Extreme Racing USA',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Rush%202%20-%20Extreme%20Racing%20USA%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=rush2'
    },
    {
        id: 154,
        name: '1080° Snowboarding',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/1080%20TenEighty%20Snowboarding%20%28Europe%29%20%28En%2CJa%2CFr%2CDe%29.png',
        url: '../routes/n64recomp.html?game=snowboarding1080'
    },
    {
        id: 155,
        name: 'Space Station Silicon Valley',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/SpaceStation%20Silicon%20Valley%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=sssv'
    },

    {
        id: 156,
        name: "Tony Hawk's Pro Skater 2",
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Tony%20Hawk%27s%20Pro%20Skater%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=thps2'
    },
    {
        id: 157,
        name: 'Star Wars: Rogue Squadron',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Star%20Wars%20-%20Rogue%20Squadron%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=roguesquadron'
    },
    {
        id: 158,
        name: 'Beetle Adventure Racing!',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Beetle%20Adventure%20Racing%21%20%28USA%29%20%28En%2CFr%2CDe%29.png',
        url: '../routes/n64recomp.html?game=beetle'
    },
    {
        id: 159,
        name: 'Turok: Rage Wars',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Turok%20-%20Rage%20Wars%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=turokragewars'
    },
    {
        id: 160,
        name: 'WWF No Mercy',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/WWF%20No%20Mercy%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=wwfmercy'
    },
    {
        id: 161,
        name: 'Mario Tennis',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Mario%20Tennis%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=mariotennis'
    },
    {
        id: 162,
        name: 'Perfect Dark',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Perfect%20Dark%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=perfectdark'
    },
    {
        id: 163,
        name: 'Mario Party 2',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Mario%20Party%202%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=marioparty2'
    },
    {
        id: 164,
        name: 'Mario Party 3',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Mario%20Party%203%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=marioparty3'
    },
    {
        id: 165,
        name: 'Super Smash Bros.',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Super%20Smash%20Bros.%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=smashbros'
    },
    {
        id: 166,
        name: 'Paper Mario',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Paper%20Mario%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=papermario'
    },
    {
        id: 167,
        name: 'Mario Golf',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Mario%20Golf%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=mariogolf'
    },
    {
        id: 168,
        name: 'Rayman 2',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Rayman%202%20-%20The%20Great%20Escape%20%28USA%29%20%28En%2CFr%2CDe%2CEs%2CIt%29.png',
        url: '../routes/n64recomp.html?game=rayman2'
    },
    {
        id: 169,
        name: "Donald Duck: Goin' Quackers",
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Donald%20Duck%20-%20Goin%27%20Quackers%20%28USA%29%20%28En%2CFr%2CDe%2CEs%2CIt%29.png',
        url: '../routes/n64recomp.html?game=goinquackers'
    },
    {
        id: 170,
        name: 'Dinosaur Planet',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/n64hub/dinosaur-planet-recomp/main/icons/512.png',
        url: '../routes/n64recomp.html?game=dinosaurplanet'
    },
    {
        id: 171,
        name: 'Turok: Dinosaur Hunter',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Turok%20-%20Dinosaur%20Hunter%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=turok'
    },
    {
        id: 172,
        name: 'Turok 2: Seeds of Evil',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Turok%202%20-%20Seeds%20of%20Evil%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=turok2'
    },
    {
        id: 173,
        name: 'Turok 3: Shadow of Oblivion',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Turok%203%20-%20Shadow%20of%20Oblivion%20%28USA%29%20%28Beta%29%20%282000-05-31%29.png',
        url: '../routes/n64recomp.html?game=turok3'
    },
    {
        id: 174,
        name: 'Excitebike 64',
        platform: 'Nintendo 64',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/libretro/libretro-thumbnails/master/Nintendo%20-%20Nintendo%2064/Named_Titles/Excitebike%2064%20%28USA%29.png',
        url: '../routes/n64recomp.html?game=excitebike64'
    },
    {
        id: 175,
        name: 'LEGO Island (Browser Port)',
        platform: 'PC / Web',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/isledecomp/isle.pizza/master/public/images/install.webp',
        url: '../routes/browserport.html?game=legoisland'
    },
    // Legend of Sword and Fairy (DOS): complete Rust/WASM engine port running
    // the original game data, hot-linked to the official demo site in an iframe.
    // The dedicated route gets COOP/COEP from sw.js so SharedArrayBuffer works.
    {
        id: 177,
        name: 'Legend of Sword and Fairy (DOS)',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/madeye/Legend-of-Sword-and-Fairy/master/screenshots/splash.png',
        url: '../routes/rustpal.html'
    },
    // Classic game engines rebuilt for the web and hot-linked from their
    // authors' official static builds. BYO data stays on the player's machine.
    {
        id: 249,
        name: 'Quake II (qwasm2-rs)',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/GMH-Code/Qwasm2/main/stuff/icon/Quake2.png',
        url: '../routes/webgame.html?game=qwasm2'
    },
    {
        id: 250,
        name: 'AirStrike 3D / 2 / Gulf Thunder',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/ProPaint/openairstrike/main/apps/web/site/icons/icon-192.png',
        url: '../routes/webgame.html?game=openairstrike'
    },
    {
        id: 251,
        name: 'Imperishable Night (TH08 Web)',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/N0zoM1z0/th08-web/main/resources/th08-web-social-preview.jpg',
        url: '../routes/webgame.html?game=th08web'
    },
    {
        id: 252,
        name: 'Star Wars: Empire at War',
        platform: 'PC',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/Glenn332/Empire-At-War-Browser-Edition/main/public/icons/share.jpg',
        url: '../routes/webgame.html?game=eawbrowser'
    },
    {
        id: 254,
        name: 'ScummVM Classic Adventures',
        platform: 'Multi-platform',
        category: 'recomp',
        image: 'https://raw.githubusercontent.com/scummvm/scummvm/master/icons/scummvm.svg',
        url: '../routes/scummvm.html'
    },
    // Neo Geo (Neo-Geo Web Port, GPL-3.0-or-later): hot-linked to the author's
    // official GitHub Pages static app. EmulatorJS 4.2.3 + pinned FBNeo/WASM;
    // users link their own legally obtained ROM ZIPs and neogeo.zip in the
    // upstream library UI. No ROM, BIOS or firmware is bundled here.
    {
        id: 255,
        name: 'Neo Geo Emulator',
        platform: 'Neo Geo',
        category: 'emulator',
        image: 'https://opengraph.githubassets.com/1/AliAl-ojeely/Neo-Geo-Web',
        url: '../routes/neogeo.html'
    }
];

var currentCategory = 'all';
var searchQuery = '';

// Sort order (P0 UX): persisted per browser, mirrored into ?sort= so a shared
// or reloaded link keeps the same order.
var SORT_KEY = 'ewtv_game_sort';
var gameSort = 'default';
var searchTimer = null;
var isComposing = false;

// Incremental rendering state (Theater-style infinite scroll over local data).
var GAMES_PER_PAGE = 24;
var visibleGames = [];
var renderedGameCount = 0;

// ---------- Favorites & Recent (v8.5.0) ----------
var FAV_KEY = 'ewtv_game_favs';
var RECENT_KEY = 'ewtv_game_recent';

function loadJson(key, fallback) {
    try {
        var raw = localStorage.getItem(key);
        if (!raw) return fallback;
        var val = JSON.parse(raw);
        return val === null || val === undefined ? fallback : val;
    } catch (e) {
        return fallback;
    }
}

function saveJson(key, val) {
    try {
        localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
        console.warn('localStorage save failed:', key, e);
    }
}

// Favorites are stored as an array of id strings. Older builds (or a manually
// edited localStorage entry) could leave a non-array or null holes behind, so
// sanitise on read instead of crashing the whole grid render.
function getFavs() {
    var val = loadJson(FAV_KEY, []);
    if (!Array.isArray(val)) return [];
    return val.filter(function (id) {
        return id !== null && id !== undefined && id !== '';
    }).map(String);
}

function isFav(id) {
    return getFavs().indexOf(String(id)) !== -1;
}

function toggleFav(id) {
    var favs = getFavs();
    var sid = String(id);
    var idx = favs.indexOf(sid);
    if (idx === -1) {
        favs.unshift(sid);
    } else {
        favs.splice(idx, 1);
    }
    saveJson(FAV_KEY, favs);
    return idx === -1;
}

// Same defensive read for recently played: entries must be objects with an id,
// otherwise a stale/corrupt record would render an "undefined" title.
function getRecent() {
    var val = loadJson(RECENT_KEY, []);
    if (!Array.isArray(val)) return [];
    return val.filter(function (item) {
        return item && typeof item === 'object' && item.id !== undefined && item.id !== null;
    }).map(function (item) {
        return { id: String(item.id), ts: Number(item.ts) || 0 };
    });
}

function pushRecent(id) {
    var recent = getRecent();
    var sid = String(id);
    var idx = -1;
    for (var i = 0; i < recent.length; i++) {
        if (recent[i].id === sid) { idx = i; break; }
    }
    if (idx !== -1) recent.splice(idx, 1);
    recent.unshift({ id: sid, ts: Date.now() });
    if (recent.length > 12) recent.length = 12;
    saveJson(RECENT_KEY, recent);

    // Shared history covers every game, including external links that do not
    // use the gameplay.html?game= route. findGameById is hoisted, so the card
    // title is available even though the helper is declared below.
    if (window.MediaHistory) {
        var game = findGameById(sid);
        window.MediaHistory.record({
            module: 'game',
            id: 'game:' + sid,
            title: (game && game.name) ? game.name : sid,
            subtitle: (game && game.platform) ? game.platform : '',
            href: (game && game.url) ? game.url : '',
            meta: { gameId: sid }
        });
    }
}

function findGameById(id) {
    var sid = String(id);
    for (var i = 0; i < games.length; i++) {
        if (String(games[i].id) === sid) return games[i];
    }
    return null;
}

// Each game ID is an identity key for favorites and Continue Playing, so no
// normalization is performed at runtime; duplicate cards must be removed in
// the source array below.

// ---------- Keyboard / Gamepad focus navigation (v8.5.0) ----------
var GamepadNav = {
    repeatDelay: 200,
    _lastRepeat: 0,
    _rafId: null,

    // All focusable elements in navigation order: header buttons, the sidebar
    // toggle, sidebar categories, then visible cards. Cards contribute their
    // inner <a> (the card wrapper itself is not focusable).
    // While the sidebar is closed (width:0 on phones, .collapsed on desktop) its
    // categories are clipped, so they must be skipped - otherwise the first d-pad
    // press moves focus onto an invisible row and nothing seems to happen. The
    // toggle button lives outside that clipped area, so it stays reachable.
    getFocusables: function() {
        var sidebar = document.getElementById('sidebar');
        var sidebarOpen = !sidebar || sidebar.offsetWidth > 0;
        var visible = function(el) {
            if (!el.getClientRects().length) return false;
            var rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        };
        var items = [];
        $$('.header-btn[tabindex], .toggle-sidebar[tabindex], .category-item, .game-card-link').forEach(function(el) {
            if (!sidebarOpen && el.classList.contains('category-item')) return;
            if (visible(el)) items.push(el);
        });
        return items;
    },

    // Move focus to the geometrically nearest element in the given direction
    move: function(el, dx, dy) {
        var items = this.getFocusables();
        if (!items.length) return;
        var idx = items.indexOf(el);
        if (idx === -1) { items[0].focus(); return; }
        var rect = el.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var best = null, bestScore = Infinity;
        for (var i = 0; i < items.length; i++) {
            if (i === idx) continue;
            var r = items[i].getBoundingClientRect();
            var ox = r.left + r.width / 2 - cx;
            var oy = r.top + r.height / 2 - cy;
            var sameRow = Math.abs(oy) < rect.height * 0.6;
            var forward;
            if (dx > 0) forward = sameRow && ox > 0;
            else if (dx < 0) forward = sameRow && ox < 0;
            else if (dy > 0) forward = oy > 0;
            else forward = oy < 0;
            if (!forward) continue;
            // Score: dominant-axis distance + small cross-axis penalty
            var score = dy !== 0 ? Math.abs(oy) * 2 + Math.abs(ox) * 3 : Math.abs(ox) * 2 + Math.abs(oy) * 3;
            if (score < bestScore) { bestScore = score; best = items[i]; }
        }
        // Fallback for left/right: if nothing on the same row, jump to the nearest
        // element in that direction (e.g. sidebar -> game grid)
        if (!best && dx !== 0) {
            for (var j = 0; j < items.length; j++) {
                if (j === idx) continue;
                var r2 = items[j].getBoundingClientRect();
                var ox2 = r2.left + r2.width / 2 - cx;
                var oy2 = Math.abs(r2.top + r2.height / 2 - cy);
                if ((dx > 0 && ox2 > 0) || (dx < 0 && ox2 < 0)) {
                    var score2 = Math.abs(ox2) + oy2;
                    if (score2 < bestScore) { bestScore = score2; best = items[j]; }
                }
            }
        }
        if (best) best.focus();
    },

    handleKey: function(e) {
        var target = e.target;
        // Don't hijack typing in the search box or other form controls
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
            return;
        }
        var focused = document.activeElement;
        var items = this.getFocusables();
        var inside = focused && (items.indexOf(focused) !== -1);
        var key = e.key;
        if (key === 'ArrowRight' || key === 'ArrowLeft' || key === 'ArrowUp' || key === 'ArrowDown') {
            // Nothing focusable (empty Favorites / no search results on a phone with
            // the sidebar closed): keep the browser default so the page can scroll.
            if (!items.length) return;
            e.preventDefault();
            if (!inside) { items[0].focus(); return; }
            this.move(focused, key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0, key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0);
        } else if (key === 'Enter' || key === ' ') {
            // Anchors and native <button>s activate themselves. The clickable divs
            // (sidebar rows, header buttons, the sidebar toggle) need a click.
            if (inside && focused.getAttribute('role') === 'button') {
                e.preventDefault();
                focused.click();
            }
        }
    },

    handleGamepad: function(gp) {
        var now = Date.now();
        if (now - this._lastRepeat < this.repeatDelay) return;
        var pressed =
            ((gp.buttons[14] && gp.buttons[14].pressed) || (gp.axes[0] !== undefined && gp.axes[0] < -0.5)) ? 'left' :
            ((gp.buttons[15] && gp.buttons[15].pressed) || (gp.axes[0] !== undefined && gp.axes[0] > 0.5)) ? 'right' :
            ((gp.buttons[12] && gp.buttons[12].pressed) || (gp.axes[1] !== undefined && gp.axes[1] < -0.5)) ? 'up' :
            ((gp.buttons[13] && gp.buttons[13].pressed) || (gp.axes[1] !== undefined && gp.axes[1] > 0.5)) ? 'down' :
            (gp.buttons[0] && gp.buttons[0].pressed) ? 'ok' : null;
        if (!pressed) return;
        this._lastRepeat = now;
        var focused = document.activeElement;
        var items = this.getFocusables();
        // Empty grid + closed sidebar: nothing to focus, and items[0] would throw.
        if (!items.length) return;
        if (pressed === 'ok') {
            if (focused && items.indexOf(focused) !== -1) focused.click();
            else items[0].focus();
            return;
        }
        if (!focused || items.indexOf(focused) === -1) { items[0].focus(); return; }
        this.move(focused,
            pressed === 'right' ? 1 : pressed === 'left' ? -1 : 0,
            pressed === 'down' ? 1 : pressed === 'up' ? -1 : 0);
    },

    pollGamepads: function() {
        var self = this;
        var poll = function() {
            var pads = navigator.getGamepads ? navigator.getGamepads() : [];
            for (var i = 0; i < pads.length; i++) {
                if (pads[i] && pads[i].connected) {
                    self.handleGamepad(pads[i]);
                    break;
                }
            }
            self._rafId = requestAnimationFrame(poll);
        };
        if (this._rafId === null) poll();
    }
};

// Helper functions
function $(selector) {
    return document.querySelector(selector);
}

function $$(selector) {
    return document.querySelectorAll(selector);
}

// Escape a string for safe interpolation into innerHTML (text nodes and
// double-quoted attributes). Mirrors js/emulatorjs.js.
function escapeHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Build one card's HTML (shared by grid + recent row). The card is a wrapper
// <div>; the clickable area is an inner <a> so the star and "..." controls are
// siblings rather than nested inside a link (invalid HTML, and taps on them
// would otherwise be ambiguous for assistive tech).
function gameCardHtml(game) {
    var fav = isFav(game.id);
    var name = escapeHtml(game.name);
    var platform = escapeHtml(game.platform || '');
    var label = escapeHtml(fav ? tgT('favRemove') : tgT('favAdd'));
    var html = '<div class="game-card" data-game-id="' + escapeHtml(game.id) + '">';
    html += '  <a class="game-card-link" href="' + escapeHtml(game.url) + '"' + (game.external ? ' target="_blank" rel="noopener"' : '') + ' tabindex="0">';
    html += '    <div class="game-image-wrapper">';
    html += '      <img class="game-image" src="' + escapeHtml(game.image) + '" alt="' + name + '" loading="lazy" decoding="async" onerror="this.src=\'../images/game.svg\'">';
    html += '    </div>';
    html += '    <div class="game-overlay"></div>';
    html += '    <div class="play-icon"><i class="fas fa-play"></i></div>';
    html += '    <div class="game-info">';
    html += '      <span class="game-platform">' + platform + '</span>';
    html += '      <h4 class="game-name">' + name + '</h4>';
    html += '    </div>';
    html += '  </a>';
    html += '  <button class="game-fav-btn' + (fav ? ' active' : '') + '" data-fav-id="' + escapeHtml(game.id) + '" title="' + label + '" aria-label="' + label + '" aria-pressed="' + (fav ? 'true' : 'false') + '"><i class="fa' + (fav ? 's' : 'r') + ' fa-star"></i></button>';
    html += '  <button class="game-more-btn" data-more-id="' + escapeHtml(game.id) + '" title="' + escapeHtml(tgT('openNewTab')) + '" aria-label="' + escapeHtml(tgT('openNewTab')) + '"><i class="fas fa-ellipsis-v"></i></button>';
    html += '</div>';
    return html;
}

// Shared search predicate: name or platform, case-insensitive. Used by the
// main grid and by the recent/favorites views so the search box behaves the
// same everywhere (and a reloaded ?q= never lands in an unfiltered view).
function matchesSearch(game, q) {
    if (!q) return true;
    return game.name.toLowerCase().indexOf(q) !== -1 || Boolean(game.platform && game.platform.toLowerCase().indexOf(q) !== -1);
}

// Render recently played games as a dedicated sidebar view.
function recentGamesHtml() {
    var recent = getRecent();
    var q = searchQuery.toLowerCase();
    var cards = '';
    var shown = 0;
    for (var i = 0; i < recent.length && shown < 12; i++) {
        var game = findGameById(recent[i].id);
        if (game && matchesSearch(game, q)) {
            cards += gameCardHtml(game);
            shown++;
        }
    }
    if (!shown) {
        return '<div class="no-results recent-empty"><i class="fas fa-clock-rotate-left"></i><p>' +
            (q ? tgT('noGames') : tgT('noRecent')) + '</p></div>';
    }
    return cards;
}

// Render starred games as a dedicated sidebar view. Unlike Recently Played
// (a short "continue where you left off" shelf), favorites are user-curated
// and must all be reachable, so there is no arbitrary 12-card cap here.
function favoriteGamesHtml() {
    var favs = getFavs();
    var q = searchQuery.toLowerCase();
    var cards = '';
    for (var i = 0; i < favs.length; i++) {
        var game = findGameById(favs[i]);
        if (game && matchesSearch(game, q)) cards += gameCardHtml(game);
    }
    if (!cards) {
        return '<div class="no-results recent-empty"><i class="fas fa-star"></i><p>' +
            (q ? tgT('noGames') : tgT('noFavs')) + '</p></div>';
    }
    return cards;
}

// Load the next batch of filtered games into the grid.
function loadMoreGames() {
    if (renderedGameCount >= visibleGames.length) return;
    var grid = $('#gameGrid');
    var next = visibleGames.slice(renderedGameCount, renderedGameCount + GAMES_PER_PAGE);
    var html = '';
    next.forEach(function(game) { html += gameCardHtml(game); });
    grid.insertAdjacentHTML('beforeend', html);
    renderedGameCount += next.length;
    var indicator = $('#loadMoreIndicator');
    if (indicator) {
        indicator.style.display = renderedGameCount < visibleGames.length ? '' : 'none';
    }
}

// Theater-style fallback: if the first batch does not fill the viewport on a
// wide screen, keep appending batches until scrolling is actually possible.
function checkAutoLoadGames() {
    if (renderedGameCount >= visibleGames.length) return;
    var main = $('#mainContent');
    if (!main || main.scrollHeight > main.clientHeight + 100) return;
    loadMoreGames();
    checkAutoLoadGames();
}

// ---------- Search / sort / URL state (P0 UX) ----------

// Mirror the current view into the query string so reloading or sharing the
// URL keeps the category, the query and the sort order. replaceState keeps the
// back button working as a normal history entry.
function syncUrlState() {
    try {
        var params = new URLSearchParams();
        if (currentCategory && currentCategory !== 'all') params.set('category', currentCategory);
        if (searchQuery) params.set('q', searchQuery);
        if (gameSort !== 'default') params.set('sort', gameSort);
        var qs = params.toString();
        history.replaceState(null, '', qs ? '?' + qs : window.location.pathname);
    } catch (e) {
        // file:// and locked-down contexts can reject replaceState.
    }
}

function scheduleSearch(value) {
    searchQuery = String(value || '').trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
        syncUrlState();
        renderGames();
    }, 120);
}

// Sorting is display-only: the underlying `games` array keeps its curated
// order so ids and favorites stay stable.
function sortGames(list) {
    var sorted = list.slice();
    if (gameSort === 'name') {
        sorted.sort(function (a, b) { return a.name.localeCompare(b.name); });
    } else if (gameSort === 'platform') {
        sorted.sort(function (a, b) {
            return String(a.platform).localeCompare(String(b.platform)) || a.name.localeCompare(b.name);
        });
    } else if (gameSort === 'newest') {
        sorted.sort(function (a, b) { return Number(b.id) - Number(a.id); });
    }
    return sorted;
}

// Paint the per-category counts into the sidebar via data-count (rendered by
// .category-item::after). Recent/favorites count only playable entries.
function updateCategoryCounts() {
    var counts = { all: games.length, recent: 0, favorites: 0 };
    games.forEach(function (game) {
        counts[game.category] = (counts[game.category] || 0) + 1;
    });
    counts.recent = getRecent().filter(function (item) { return findGameById(item.id); }).length;
    counts.favorites = getFavs().filter(function (id) { return findGameById(id); }).length;
    $$('.category-item').forEach(function (el) {
        var n = counts[el.dataset.category] || 0;
        el.dataset.count = String(n);
        el.dataset.empty = n === 0 ? '1' : '0';
    });
}

// Render games
function renderGames() {
    var grid = $('#gameGrid');
    grid.innerHTML = '';
    visibleGames = [];
    renderedGameCount = 0;
    updateCategoryCounts();
    var indicator = $('#loadMoreIndicator');
    if (indicator) indicator.style.display = 'none';

    // Recently played and favorites are their own sidebar views rather than shelves on All Games.
    if (currentCategory === 'recent') {
        grid.innerHTML = recentGamesHtml();
        return;
    }
    if (currentCategory === 'favorites') {
        grid.innerHTML = favoriteGamesHtml();
        return;
    }

    var filteredGames = games;
    
    // Filter by category
    if (currentCategory !== 'all') {
        filteredGames = filteredGames.filter(function(game) {
            return game.category === currentCategory;
        });
    }
    
    // Filter by search: match the game name or its platform (e.g. "N64" finds
    // every N64Recomp card, not just titles that literally contain N64).
    if (searchQuery) {
        var q = searchQuery.toLowerCase();
        filteredGames = filteredGames.filter(function(game) {
            return matchesSearch(game, q);
        });
    }
    
    if (filteredGames.length === 0) {
        grid.innerHTML = '<div class="no-results"><i class="fas fa-gamepad"></i><p>' + tgT('noGames') + '</p></div>';
        return;
    }

    visibleGames = sortGames(filteredGames);
    loadMoreGames();
    checkAutoLoadGames();
}

// Toggle sidebar
function toggleSidebar() {
    var sidebar = $('#sidebar');
    var mainContent = $('#mainContent');
    
    if (window.innerWidth <= 768) {
        sidebar.classList.toggle('show-mobile');
    } else {
        sidebar.classList.toggle('collapsed');
        mainContent.classList.toggle('expanded');
    }
    syncSidebarAria();
}

// Both the header button and the edge toggle drive the same sidebar, so their
// disclosure state has to match what the user actually sees.
function syncSidebarAria() {
    var sidebar = $('#sidebar');
    if (!sidebar) return;
    var open = window.innerWidth <= 768
        ? sidebar.classList.contains('show-mobile')
        : !sidebar.classList.contains('collapsed');
    ['#menuBtn', '#toggleSidebar'].forEach(function(sel) {
        var el = $(sel);
        if (el) el.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
}

// The selected category is styled with colour only; expose it so a screen reader
// (or a TV UI review) can tell which view is current.
function syncCategoryAria() {
    $$('.category-item').forEach(function(el) {
        el.setAttribute('aria-current', el.classList.contains('active') ? 'page' : 'false');
    });
}

// Show toast notification
function showToast(message, type) {
    type = type || 'info';
    
    // Remove existing toast
    var existingToast = $('.toast-notification');
    if (existingToast) {
        existingToast.remove();
    }
    
    var header = document.querySelector('.top-header');
    // The header is one row on desktop and two on mobile; anchor the toast
    // below it instead of using a fixed 80px that overlaps on phones.
    var toastTop = (header ? header.getBoundingClientRect().bottom : 70) + 12;

    var toast = document.createElement('div');
    toast.className = 'toast-notification ' + type;
    toast.setAttribute('role', 'status');
    toast.style.cssText = 'position: fixed; top: ' + toastTop + 'px; right: 20px; max-width: min(90vw, 480px); padding: 15px 20px; background: rgba(0,0,0,0.9); border: 2px solid #a3001b; border-radius: 10px; color: #fff; z-index: 9999; display: flex; align-items: center; gap: 10px;';
    toast.innerHTML = '<i class="fas fa-info-circle" style="color: #a3001b"></i><span style="word-break: break-all">' + escapeHtml(message) + '</span>';
    
    document.body.appendChild(toast);
    
    setTimeout(function() {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(function() {
            toast.remove();
        }, 300);
    }, 3000);
}

// ---------- Card actions menu (P0 UX) ----------
// A "..." button on every card offers "Copy link" / "Open in a new tab", which
// the plain card anchor cannot do (touch devices have no right-click).
var menuTrigger = null;

function closeCardMenu() {
    var menu = document.getElementById('gameCardMenu');
    var hadFocus = Boolean(menu && menu.contains(document.activeElement));
    if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
    $$('.game-card.is-menu-open').forEach(function (card) { card.classList.remove('is-menu-open'); });
    // Keyboard users must not lose their place when the menu closes.
    if (hadFocus && menuTrigger && document.body.contains(menuTrigger)) menuTrigger.focus();
    menuTrigger = null;
}

function copyToClipboard(text, okMessage) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
            showToast(okMessage);
        }, function () {
            // Clipboard blocked (insecure origin / denied permission): show the
            // link so it can still be copied by hand.
            showToast(text);
        });
        return;
    }
    showToast(text);
}

function openCardMenu(button, game) {
    closeCardMenu();
    menuTrigger = button;
    var card = button.closest ? button.closest('.game-card') : null;
    if (card) card.classList.add('is-menu-open');
    var rect = button.getBoundingClientRect();
    var menu = document.createElement('div');
    menu.id = 'gameCardMenu';
    menu.className = 'game-card-menu';
    menu.setAttribute('data-for-id', String(game.id));
    menu.style.top = Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 130)) + 'px';
    menu.style.left = Math.max(8, Math.min(rect.left - 150, window.innerWidth - 210)) + 'px';
    menu.innerHTML = '<button type="button" data-action="copy"><i class="fas fa-link"></i><span>' +
        escapeHtml(tgT('copyLink')) + '</span></button>' +
        '<button type="button" data-action="newtab"><i class="fas fa-external-link-alt"></i><span>' +
        escapeHtml(tgT('openNewTab')) + '</span></button>';
    document.body.appendChild(menu);
    var firstItem = menu.querySelector('button');
    if (firstItem) firstItem.focus();
    menu.addEventListener('click', function (e) {
        var action = e.target.closest ? e.target.closest('[data-action]') : null;
        if (!action) return;
        e.preventDefault();
        e.stopPropagation();
        if (action.dataset.action === 'copy') {
            copyToClipboard(new URL(game.url, window.location.href).href, tgT('linkCopied'));
        } else {
            // Opening in a new tab is still a play action: keep both the
            // legacy recent list and the shared history in sync.
            pushRecent(game.id);
            window.open(game.url, '_blank', 'noopener');
        }
        closeCardMenu();
    });
}

// Keep --game-header-h in sync with the real toolbar height: the header is one
// row on desktop and two on phones, and a translated label can change it, so the
// sidebar offset and the grid's top margin are measured instead of hard-coded.
function syncHeaderHeight() {
    var header = document.querySelector('.top-header');
    if (!header) return;
    var height = Math.round(header.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--game-header-h', height + 'px');
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Game Page Loaded ===');

    // Translate all static HTML copy (titles, sidebar, placeholders, loading
    // states) and set the document language.
    // Shared applyTranslation() handles all [data-i18n*] copy; set the tab
    // title from the same dictionary so it follows a language switch too.
    document.title = t('pageTitle') + ' - Easy Web TV';
    syncHeaderHeight();
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(syncHeaderHeight);
    }

    // Deep link: ?category=<id> selects the category (e.g. back links from
    // the standalone emulator pages: fantasy / computer / mobile / retropc)
    var urlCategory = new URLSearchParams(window.location.search).get('category');
    // Backward compatibility: the category was renamed 'others' -> 'webgames'
    // (v8.5.2); old deep links / bookmarks keep working.
    if (urlCategory === 'others') urlCategory = 'webgames';
    if (urlCategory) {
        var target = document.querySelector('.category-item[data-category="' + urlCategory + '"]');
        if (target) {
            $$('.category-item').forEach(function(el) { el.classList.remove('active'); });
            target.classList.add('active');
            currentCategory = urlCategory;
        }
    }

    // Search + sort deep links: ?q= and ?sort= (persisted in localStorage for
    // sort when the URL has no explicit value).
    var initialQuery = (new URLSearchParams(window.location.search).get('q') || '').trim();
    if (initialQuery) {
        searchQuery = initialQuery;
        $('#searchInput').value = initialQuery;
    }
    var savedSort = '';
    try { savedSort = localStorage.getItem(SORT_KEY) || ''; } catch (e) { savedSort = ''; }
    var initialSort = new URLSearchParams(window.location.search).get('sort');
    if (['name', 'platform', 'newest'].indexOf(initialSort) !== -1) {
        gameSort = initialSort;
    } else if (['name', 'platform', 'newest'].indexOf(savedSort) !== -1) {
        gameSort = savedSort;
    }
    if ($('#sortSelect')) $('#sortSelect').value = gameSort;

    // Render initial games
    syncCategoryAria();
    renderGames();
    
    // Incremental loading: reveal the next batch near the bottom, like Theater.
    $('#mainContent').addEventListener('scroll', function() {
        if (!$('#loadMoreIndicator') || $('#loadMoreIndicator').style.display === 'none') return;
        var main = $('#mainContent');
        if (main.scrollTop + main.clientHeight >= main.scrollHeight - 100) {
            loadMoreGames();
        }
    });
    // Favorites & recent: event delegation on the grid (v8.5.0)
    $('#gameGrid').addEventListener('click', function(e) {
        var moreBtn = e.target.closest ? e.target.closest('.game-more-btn') : null;
        if (moreBtn) {
            e.preventDefault();
            e.stopPropagation();
            var moreGame = findGameById(moreBtn.dataset.moreId);
            if (moreGame) {
                // Toggle: tapping the same "..." twice closes its menu.
                var openMenu = document.getElementById('gameCardMenu');
                if (openMenu && openMenu.getAttribute('data-for-id') === String(moreGame.id)) {
                    closeCardMenu();
                } else {
                    openCardMenu(moreBtn, moreGame);
                }
            }
            return;
        }
        var favBtn = e.target.closest ? e.target.closest('.game-fav-btn') : null;
        if (favBtn) {
            e.preventDefault();
            e.stopPropagation();
            closeCardMenu();
            var added = toggleFav(favBtn.dataset.favId);
            // Update only this star so infinite-scroll position is preserved.
            var newLabel = added ? tgT('favRemove') : tgT('favAdd');
            favBtn.classList.toggle('active', added);
            favBtn.setAttribute('aria-pressed', added ? 'true' : 'false');
            favBtn.setAttribute('title', newLabel);
            favBtn.setAttribute('aria-label', newLabel);
            favBtn.innerHTML = '<i class="fa' + (added ? 's' : 'r') + ' fa-star"></i>';
            showToast(added ? tgT('favAdded') : tgT('favRemoved'));
            updateCategoryCounts();
            // In the Favorites view an unstar removes the card from the list,
            // so refresh the whole view to keep it in sync.
            if (currentCategory === 'favorites' && !added) renderGames();
            return;
        }
        var card = e.target.closest ? e.target.closest('.game-card[data-game-id]') : null;
        if (card) {
            pushRecent(card.dataset.gameId);
            updateCategoryCounts();
            // navigation proceeds normally via the anchor href
        }
    });
    
    // Keyboard arrows/Enter navigation + gamepad polling (v8.5.0)
    document.addEventListener('keydown', function(e) {
        GamepadNav.handleKey(e);
    });
    if (navigator.getGamepads) {
        window.addEventListener('gamepadconnected', function() {
            GamepadNav.pollGamepads();
        });
        // Start polling immediately if a pad is already connected
        var existingPads = navigator.getGamepads();
        for (var pi = 0; pi < existingPads.length; pi++) {
            if (existingPads[pi] && existingPads[pi].connected) {
                GamepadNav.pollGamepads();
                break;
            }
        }
    }
    
    // Back button
    $('#backBtn').addEventListener('click', function() {
        window.location.href = '../index.html';
    });
    
    // Menu toggle
    $('#menuBtn').addEventListener('click', function() {
        toggleSidebar();
    });
    
    // Toggle sidebar button
    $('#toggleSidebar').addEventListener('click', function() {
        toggleSidebar();
    });
    syncSidebarAria();
    
    // Category selection
    $$('.category-item').forEach(function(item) {
        item.addEventListener('click', function() {
            $$('.category-item').forEach(function(el) {
                el.classList.remove('active');
            });
            this.classList.add('active');
            currentCategory = this.dataset.category;
            syncCategoryAria();
            syncUrlState();
            renderGames();
            
            // Hide sidebar on mobile
            if (window.innerWidth <= 768) {
                $('#sidebar').classList.remove('show-mobile');
                syncSidebarAria();
            }
        });
    });
    
    // Search functionality: debounced, IME-aware (compositionstart/end keeps
    // Chinese/Japanese/Korean input from re-rendering mid-composition) and
    // mirrored into ?q= so a reload keeps the query.
    var searchInput = $('#searchInput');
    searchInput.addEventListener('compositionstart', function() {
        isComposing = true;
    });
    searchInput.addEventListener('compositionend', function() {
        isComposing = false;
        scheduleSearch(this.value);
    });
    searchInput.addEventListener('input', function() {
        if (!isComposing) scheduleSearch(this.value);
    });
    searchInput.addEventListener('keydown', function(e) {
        if (e.key !== 'Escape') return;
        this.value = '';
        clearTimeout(searchTimer);
        searchQuery = '';
        syncUrlState();
        renderGames();
    });
    $('#searchBtn').addEventListener('click', function() {
        scheduleSearch($('#searchInput').value);
    });

    // Sort order: persisted locally and reflected in ?sort=.
    if ($('#sortSelect')) {
        $('#sortSelect').addEventListener('change', function() {
            gameSort = this.value;
            try { localStorage.setItem(SORT_KEY, gameSort); } catch (e) { /* storage blocked */ }
            syncUrlState();
            renderGames();
        });
    }

    // Card actions menu: clicking anywhere else, scrolling or pressing Esc
    // closes it.
    document.addEventListener('click', function(e) {
        if (!e.target.closest || !e.target.closest('.game-card-menu')) closeCardMenu();
    });
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') closeCardMenu();
    });
    $('#mainContent').addEventListener('scroll', closeCardMenu);

    // bfcache restore: the game page is reached via a real navigation, so
    // coming back must refresh the recent/favorites views and the counters.
    window.addEventListener('pageshow', function(e) {
        if (!e.persisted) return;
        updateCategoryCounts();
        if (currentCategory === 'recent' || currentCategory === 'favorites') renderGames();
    });
    
    // Handle window resize
    var gameResizeTimer = null;
    window.addEventListener('resize', function() {
        if (window.innerWidth > 768) {
            $('#sidebar').classList.remove('show-mobile');
            syncSidebarAria();
        }
        syncHeaderHeight();
        clearTimeout(gameResizeTimer);
        gameResizeTimer = setTimeout(function() {
            syncHeaderHeight();
            checkAutoLoadGames();
        }, 200);
    });
    window.addEventListener('orientationchange', function() {
        setTimeout(syncHeaderHeight, 100);
    });
});
