![Easy-Web-TV](images/banner.jpg)

# Easy-Web-TV-M3u8

[![Issues](https://img.shields.io/github/issues/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/issues)
[![Forks](https://img.shields.io/github/forks/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/network/members)
[![Stars](https://img.shields.io/github/stars/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/stargazers)
[![License](https://img.shields.io/github/license/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/blob/main/LICENSE)
[![Version](https://img.shields.io/badge/version-8.7.3-green)](https://github.com/zhangboheng/Easy-Web-TV-M3u8)

An all-in-one web entertainment platform to watch TV, movies, series, anime, shows, listen to music and radio, read novels and manga, and play games - all in one place.

## 📋 Table of Contents

- [Demo](#-demo)
- [Features](#-features)
- [Screenshots](#-screenshots)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [CORS / Proxy](#-cors--proxy)
- [Project Structure](#-project-structure)
- [Contributing](#-contributing)
- [Sponsor](#-sponsor)
- [Thanks](#-thanks)
- [License](#-license)

## 🎬 Demo

**[Live Demo](https://zhangboheng.github.io/Easy-Web-TV-M3u8/)**

## ✨ Features

### 📺 TV & IPTV
- Watch 6000+ TV channels from around the world
- Filter by country, language, and category
- Support for M3U8 video links
- **Source Control → 📡 TV** lists the built-in IPTV-org playlist (enabled by default) plus any M3U/M3U8 URL you add; sources can be tested, enabled/disabled and reordered in Settings
- The TV page has a source dropdown beside search: IPTV-org keeps Countries / Languages / Category tabs, while custom playlists show tabs from their `group-title` attributes and open channels in the TV player
- Custom sources must return an `#EXTM3U` playlist with `#EXTINF` rows and HTTP(S) stream URLs. HTTP streams inside an M3U may be blocked by browser mixed-content rules when this app is served over HTTPS; prefer HTTPS streams or a same-origin proxy
- Favorite channels for quick access

### 🎬 Movies & Series
- Search and watch movies, series, animes, and shows
- Multiple source options
- **Source selection dialog** with language badges (EN/CN), an archive.org classic-movies source (public-domain films) and Chinese CMS sources; reopen it anytime from the source dropdown
- **Subscription import**: Settings → Source Control → 📡 TV / 🎬 Movie / 🔞 Adult can load a TVBox or ZY Player JSON subscription by URL, paste or file. TV imports direct M3U/M3U8 URLs from `lives`/`urls`; VOD `sites` are skipped there and imported only under Movie/Adult. Only Apple CMS `provide/vod` endpoints are imported (up to 2000 sites; `at/xml/` endpoints are normalised to `at/json/`, and auth query params such as `token` are preserved); JS spiders, `csp_*` adapters and other API shapes are shown as skipped and are never executed. TVBox `ext` playback hints are ignored, not treated as spiders. URL import tries direct fetch, then JSON proxies, then text proxies (unwrapping Jina-style wrappers). Preview and deselect sites before confirming
- Favorites; online viewing history is available from the clock button or Settings → Viewing History
- 🎮 **Player controls**: playback speed (0.5x–2x), ±10s skip buttons around the progress bar, keyboard shortcuts (Space = play/pause, ←/→ = seek ±10s), plus Video.js built-ins (F fullscreen, M mute); mobile-friendly control bar
- 🧘 **Focus mode**: TV, Theater, Radio, Music and Adult players share an `I` shortcut / toolbar button that hides the sidebar and toolbar, fades idle controls and gives audio a larger now-playing stage; press `I` or `Esc` (or the × button) to exit
- 🌌 **Ambient stage**: the active channel logo, cover art or station favicon becomes a blurred backdrop; Music gets a large cover and a queue button, Radio gets a station logo, and Theater/Adult offer an “Up next” card instead of an abrupt auto-switch

### 🎵 Music & Radio
- Search and listen to music
- Online music sources are configurable under Settings → Source Control → 🎵 Music: NetEase Cloud Music uses your own compatible API base URL (unconfigured = disabled), Jamendo (requires your own free `client_id`, stored only in this browser; leave empty to disable), and Audius (keyless). Drag the provider rows to set failover order
- Jamendo tracks are Creative Commons licensed and show their license in the player; Audius content is artist-uploaded, so rights vary by track. Local music files, podcast discovery and RSS/OPML subscriptions are unaffected
- Browse and play podcasts with cover art and titles
- Podcast episode list with search and playback controls
- Apple Podcasts discovery is configurable under Settings → Source Control → 🎧 Podcast: turn online discovery off, override the search region, or choose 10/25/50/100/200 results per search; local RSS and OPML subscriptions keep working when discovery is off
- Access 28000+ radio stations worldwide
- Radio station search by name, country, language
- Favorites system for music and podcast episodes

### 📖 Reading
- Search and read novels/books
- Search and read manga
- Reading progress tracking
- Chapter navigation

### 🎮 Games
- Built-in mini games and a real-time virtual pet
- **Emulator support** for retro consoles, handhelds, arcade, DOS, Flash, and classic computers via EmulatorJS and hot-linked engines
- **Hot-linked browser games** including open-source classics, AI-generated web games, recompiled native-class ports, and standalone emulator apps
- A dedicated **Text Games** shelf for narrative and incremental works
- **20000+ preset games** across 40 platforms, with search and favorites on the game launcher
- Flexible ROM loading from preset lists, local uploads, or URLs, with BIOS upload where required
- Fast fetching, caching, and manual download fallback for unreliable sources
- Gamepad navigation, save/load states, fullscreen, recently played, and TV-friendly controls

### 🔧 Other Features
- 🌐 Support for 96 interface languages
- ⭐ Favorites system for all content types
- 🔍 Powerful search functionality
- ↩️ **Smart Back**: pressing Back in any player returns to the exact list page you came from, restoring the selected source dropdown, sidebar category, tab and search text (falls back to the module home page when the player was opened directly)
- 📱 Responsive design for mobile devices
- 🎨 Modern dark theme UI
- 🔒 Sensitive content filter (adult content)
- 🕘 **Viewing & listening history**: online movies/TV, music, podcasts, radio, reading, games and adult entries (only while sensitive content is enabled) are listed in one place. Local files are never recorded; entries can be removed individually or cleared in Settings.
- 💾 **Backup & Restore**: export all app data (favorites, viewing/listening history including adult entries, settings) as a JSON file and import it on any device

<details>
<summary>📸 Screenshots</summary>

## 📸 Screenshots

### Homepage

![Homepage](images/example.webp)

### TV

![TV](images/tvscreen.webp)

### Movie

![Movie](images/moviescreen.webp)

### Radio

![Radio](images/radioscreen.webp)

### Novel

![Novel](images/novelscreen.webp)

### Manga

![Manga](images/mangascreen.webp)

### Music & Podcast

![Music & Podcast](images/musicscreen.webp)

### Game

![Game](images/gamescreen.webp)

</details>

## 🛠️ Tech Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES6+, no framework - jQuery was fully removed in v8.4.2)
- **Video Player**: Video.js
- **Emulator**: EmulatorJS (RetroArch-based), plus vendored engines: js-dos, Ruffle, WASM-4, v86
- **Persistence**: localStorage (favorites, `ewtv_media_history`, settings, backups) + IndexedDB (local-media progress and Tamaweb saves)
- **APIs**:
  - [iptv-org](https://github.com/iptv-org/iptv) - TV channels
  - [Radiobrowser](https://github.com/segler-alex/radiobrowser-api-rust) - Radio stations

<details>
<summary>🎮 Emulator & ROM catalogue (77 platforms, click to expand)</summary>

## 🎮 Emulator Features

### Dynamic ROM Loading
- **JSON-based ROM catalogue**: ROM lists are stored in separate JSON files for easy maintenance
- **Platform-specific loading**: Each platform has its own JSON file under `data/roms/` (34 catalogue files)
- **Caching system**: Loaded ROM lists are cached for faster switching
- **Search filter**: Filter ROMs by name in real-time

### Supported Platforms

All 43 EmulatorJS-based emulators + 10 standalone/hot-linked engines and their cores. **Preset ROMs** = bundled games (`–` = none bundled; load your own via upload or URL). Preset total: **20694** games across 34 JSON files. Sega CD and PC-FX have no bundled games and require a BIOS file (uploaded on the emulator page) dumped from your own console. ³ v86 bootsector games (BootRogue/BootBASIC/bootOS, BSD-2) boot instantly via GitHub; OS images come from the official v86 demo CDN (copy.sh) and are downloaded, then booted via the Disk Image tab; WASM-4 has no bundled carts.

| Family | Platform | Core | Preset ROMs | JSON File |
|--------|----------|------|-------------|-----------|
| Nintendo | NES | fceumm | 805 | nes.json |
| Nintendo | SNES | snes9x | 772 | snes.json |
| Nintendo | GB / GBC | gambatte | 800 | gb.json |
| Nintendo | GBA | mgba | 992 | gba.json |
| Nintendo | Nintendo 64 | mupen64plus_next | 116 | n64.json |
| Nintendo | Nintendo DS | melonds | – | – |
| Nintendo | Virtual Boy | beetle_vb | 28 | vb.json |
| PlayStation | PS1 / PSX | pcsx_rearmed | – | – |
| PlayStation | PSP | ppsspp | – | – |
| Sega | Genesis / Mega Drive | genesis_plus_gx | 1841 | genesis.json |
| Sega | Master System | smsplus | 1283 | sms.json |
| Sega | Game Gear | smsplus | – ¹ | sms.json |
| Sega | Sega CD | picodrive | – ² | – |
| Sega | Sega 32X | picodrive | 33 | sega32x.json |
| Sega | Saturn | yabause | – | – |
| Atari | Atari 2600 | stella2014 | 4145 | atari2600.json |
| Atari | Atari 5200 | a5200 | 72 | atari5200.json |
| Atari | Atari 7800 | prosystem | 27 | atari7800.json |
| Atari | Atari Jaguar | virtualjaguar | 49 | atarijaguar.json |
| Atari | Atari Lynx | handy | 77 | atarilynx.json |
| Commodore | Commodore 64 | vice_x64 | 51 | c64.json |
| Commodore | Commodore 128 | vice_x128 | 5 | c128.json |
| Commodore | VIC-20 | vice_xvic | 156 | vic20.json |
| Commodore | PET | vice_xpet | 14 | pet.json |
| Commodore | Plus/4 | vice_xplus4 | 5 | plus4.json |
| Commodore | Amiga | puae | 1455 | amiga.json |
| Amstrad | Amstrad CPC | cap32 | 6719 | cpc.json |
| Thomson | Thomson MO/TO | crocods | – | thomson.json |
| Sinclair | ZX Spectrum | fuse | 67 | zx.json |
| Sinclair | ZX81 / ZX80 | 81 | 12 ⁵ | zx81.json |
| NEC | PC Engine / TurboGrafx-16 | mednafen_pce | 280 | pce.json |
| Philips | CD-i | same_cdi | – | cdi.json |
| NEC | PC-FX | mednafen_pcfx | – ² | – |
| SNK | Neo Geo Pocket / Color | mednafen_ngp | 82 | ngp.json |
| Bandai | WonderSwan / Color | mednafen_wswan | 208 | wonderswan.json |
| Coleco | ColecoVision | gearcoleco | 94 | coleco.json |
| 3DO | 3DO | opera | – | – |
| Arcade | Arcade (FBNeo, incl. Neo Geo / CPS1 / CPS3) | fbneo | 149 | arcade.json |
| Arcade | Arcade (MAME 2003+) | mame2003_plus | 153 | mame.json |
| Other | Flash (Ruffle) | ruffle | 100 | flash.json |
| Other | DOS (js-dos) | js-dos | 100 | dos.json |
| Other | Doom Engine (prboom) | prboom | 4 | doom.json |
| Retro PC | x86 PC (v86) | v86 | – ³ | – |
| Retro PC | BBC Micro (jsbeeb) | jsbeeb (embedded) | – | – |
| Retro PC | Apple II (apple2js) | apple2js (embedded) | – | – |
| Retro PC | Red Alert 2 / Yuri's Revenge (RA2 VM) | ra2vm (hot-linked embed, Alpha) | – | – |
| Recomp | Legend of Sword and Fairy (DOS, hot-linked embed, GPL-3.0 engine / Softstar game data) | rustpal (WASM) | – | – |
| Recomp | PvZ Portable (hot-linked WASM engine, LGPL-3.0-or-later code / PopCap assets not included) | C++20 / WebAssembly (hot-linked build) | – | – |
| Recomp | OpenLara (hot-linked Tomb Raider demo, BSD-2-Clause engine / original data not included) | C++ / WebGL (hot-linked build) | – | – |
| Recomp | Deus Ex Web (hot-linked engine, AGPL-3.0 code / BYO original game files) | Rust / WebAssembly (hot-linked build) | – | – |
| Recomp | openMX (hot-linked MX Unleashed rewrite, GPL-3.0-or-later code / BYO disc image) | Rust / WebAssembly (hot-linked build) | – | – |
| Recomp | Mine Bombers: Reloaded (hot-linked DOS port, MIT OR Apache-2.0 code / BYO game files) | Rust / WebAssembly (hot-linked build) | – | – |
| Recomp | GTA: Vice City (hot-linked WASM client, MIT code / BYO PC game files) | C++ / WebAssembly (hot-linked build) | – | – |
| Recomp | Half-Life / Counter-Strike 1.6 (WebXash, frontend no explicit licence / BYO game files) | C / WebAssembly (hot-linked build) | – | – |
| Recomp | Quake II (qwasm2-rs, GPL-2.0-or-later engine / upstream-hosted id Software demo data) | Rust / WebAssembly (hot-linked build) | – | – |
| Recomp | AirStrike 3D / 2 / Gulf Thunder (openairstrike, MIT engine / BYO game files) | C++17 / WebAssembly (hot-linked build) | – | – |
| Recomp | Imperishable Night (TH08 Web, MIT web port / BYO Touhou 8 DAT files) | C++ / WebAssembly (hot-linked build) | – | – |
| Recomp | Star Wars: Empire at War (GPL-3.0-or-later engine / BYO Gold Pack) | JavaScript / WebAssembly (hot-linked build) | – | – |
| Emulator | CHIP-8 (Chip8.js, MIT, hot-linked demo) | chip8.js (built-in ROM picker, no files bundled) | – | – |
| Emulator | Vectrex (Phosphor, MIT, hot-linked demo) | Phosphor (built-in BIOS-free demo; BYO BIOS/cart) | – | – |
| Fantasy | WASM-4 | wasm4 (vendored runtime) | – ³ | – |
| Fantasy | PICO-8 (hot-linked web builds) | pico8 (no runtime bundled) | 5 | – |
| Fantasy | OS13k Tiny OS (hot-linked demo, GPL-3.0) | browser JS (tiny OS + mini games) | – | – |
| Computer | MSX (WebMSX embed) | webmsx (hot-linked embed) | 3 ⁴ | – |
| Computer | Radio-86RK (rk86-js embed) | rk86-js (hot-linked embed) | – | – |
| Computer | Atari ST (EstyJS embed) | EstyJS (hot-linked embed) | – | – |
| Mobile | J2ME (J2meJS embed) | j2mejs (hot-linked embed) | – | – |
| Mobile | Android-x86 (v86, BYO Android-x86 image) | v86 (vendored engine) | – ⁵ | – |
| Mobile | Palm OS (CloudpilotEmu embed) | cloudpilot-emu (hot-linked embed) | – | – |
| Mobile | WIPI (WIE embed) | wie (hot-linked embed) | – | – |
| Web Games | Felt World (hot-linked embed, MIT) | three.js (hot-linked CDN) | – | – |
| Board Games | Backgammonics (hot-linked demo, GPL-3.0) | browser JS (GNU Backgammon AI + coach) | – | – |
| Web Games | Space Huggers (hot-linked demo, GPL-3.0) | Canvas / WebGL (JS13K) | – | – |
| Web Games | LittleJS Arcade (hot-linked demo, MIT) | LittleJS engine | – | – |
| Board Games | GoYomi (hot-linked demo, GPL-3.0) | browser JS (KataGo network, TensorFlow.js) | – | – |
| Board Games | Reversiology (hot-linked demo, GPL-3.0) | browser JS (Edax weights) | – | – |
| Web Games | Hue Jumper 2k (hot-linked demo, GPL-3.0) | Canvas / WebGL (2KB build) | – | – |
| Web Games | Bounce Back (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | Dr1v3n Wild (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | L1TTLE PAWS (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | NoteCraft (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | Sunshine Golf (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | Egg Time Rewind (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | SP13KTRA (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | Arcobaleno (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | Emoji High School (hot-linked demo, All rights reserved) | browser JS (JS13K competition) | – | – |
| Web Games | THE BINDING 地下室的束缚 (hot-linked demo, MIT) | Canvas 2D (fan roguelike) | – | – |
| Board Games | 五子棋 Gobang (hot-linked demo, MIT) | HTML5 / Canvas | – | – |
| Web Games | 汉字学习闯关 (hot-linked demo, MIT) | static HTML5 | – | – |
| Board Games | 3D 中国象棋 (hot-linked demo, MIT) | Godot WebGL export | – | – |
| Web Games | NOVA LANCER (hot-linked embed, MIT) | three.js (hot-linked single-file build) | – | – |
| Web Games | Casa de Gemas (hot-linked embed, MIT) | Canvas / Web Audio (hot-linked build) | – | – |
| Web Games | Papertrails (hot-linked embed, MIT) | Canvas (hot-linked build) | – | – |
| Web Games | 雾锁山门 (hot-linked embed, AGPL-3.0) | three.js (AI-generated single-HTML) | – | – |
| Web Games | A Dark Room (hot-linked embed, MPL-2.0) | jQuery (hot-linked build) | – | – |
| Web Games | 人生重开模拟器 Life Restart (hot-linked embed, MIT) | React (hot-linked build) | – | – |
| Web Games | Candy Box 2 (hot-linked embed, GPL-3.0) | jQuery / DOM text (hot-linked build) | – | – |
| Web Games | Antimatter Dimensions (hot-linked embed, MIT) | Vue 2 (hot-linked build) | – | – |
| Web Games | 文字修仙 Xiuxian Cultivation (hot-linked embed, CC BY-NC 4.0) | Vue 3 (hot-linked build) | – | – |
| Web Games | Cube Composer (hot-linked embed, MIT) | PureScript (hot-linked build) | – | – |
| Web Games | Hexapipes (hot-linked embed, MIT) | SvelteKit (hot-linked build) | – | – |
| Web Games | Mimstris (hot-linked embed, MIT) | React / Redux (hot-linked build) | – | – |
| Web Games | Esviji (hot-linked embed, MIT) | SVG / JavaScript (hot-linked build) | – | – |
| Web Games | Nonogram (hot-linked embed, MIT) | JavaScript grid puzzle (hot-linked build) | – | – |
| Web Games | Norman the Necromancer (hot-linked embed, Unlicense) | Canvas / JS13K (hot-linked build) | – | – |
| Web Games | Black Hole Square (hot-linked embed, MIT) | Canvas / JS13K (hot-linked build) | – | – |
| Web Games | Skyline Runner (hot-linked embed, MIT) | Canvas neon runner (hot-linked build) | – | – |
| Web Games | Civic Nightmare (hot-linked embed, MIT) | Godot HTML5 narrative game (hot-linked build) | – | – |
| Board Games | Chess AI (hot-linked embed, MIT) | JavaScript chess AI (hot-linked build) | – | – |
| Web Games | Trivia Game (hot-linked embed, MIT) | JavaScript quiz game (hot-linked build) | – | – |
| Board Games | 单页三国杀 (SGS) (hot-linked embed, MIT (code); GPL-3.0 (art assets)) | TypeScript / Vite (hot-linked build) | – | – |
| Board Games | 昆特牌 · GWENT Web (hot-linked embed, MIT) | vanilla ES Modules (hot-linked build) | – | – |
| Board Games | Gwent Legacy (hot-linked embed, MIT code; CDPR art) | Unity WebGL (hot-linked build) | – | – |
| Board Games | Monopoly (hot-linked embed, MIT) | JavaScript / HTML / CSS (hot-linked build) | – | – |
| Fantasy | Tiny Virtual Console (hot-linked editor, MIT) | Lua / WebGL browser console (hot-linked build) | – | – |
| **Total** | **77 platforms** | – | **20694** | **34 files** |

¹ Master System and Game Gear share `sms.json` (1283 games combined).
² No bundled games: load your own disc image via upload/URL, plus a BIOS file dumped from your own console (Sega CD: `bios_CD_U/J/E.bin`; PC-FX: `pcfx.rom`) using the BIOS upload box on the emulator page.
³ No bundled games: v86 bootsector demos boot from their authors' GitHub releases (BootRogue/BootBASIC/bootOS, BSD-2), OS images come from the official v86 demo CDN (copy.sh) and are downloaded to the Disk Image tab, and WASM-4 carts are loaded from the official cart library or your own file.
⁴ MSX presets are free/open homebrew ROMs hot-linked from their authors' official GitHub releases (nohzdyve GPL-3.0, Go Penguin!, Zeros Houkou R MIT); J2ME has no bundled presets - launch the official demo inside the page, paste a CORS-enabled jar URL, or choose a local jar with the installer inside the official player. Neither engine is bundled: WebMSX and J2meJS are embedded by hotlink per their authors' intended web-embedding use.
⁵ Android-x86 boots a user-provided image with the vendored v86 engine (BSD-2-Clause). No Android system image, GApps, or proprietary apps are bundled: bring a lawful Android-x86 ISO/IMG, preferably a compact x86 6/7 build, and allow time for the browser VM to boot.

⁵ ZX81 presets are 12 freeware homebrew programs by Kurt-Arne Johnsen, hot-linked from the author's repository whose license says "Totally free" and requests author credit; Thomson and CD-i ship empty preset JSON files and are intentionally user-supplied-media only.

### Core Features
- **Automatic core detection**: Upload any ROM file and the system automatically detects the platform
- **URL parameter support**: Direct link to specific platform (e.g., `?core=snes9x`)
- **No core selection UI**: Simplified interface with automatic detection
- **Error handling**: Comprehensive error handling with user-friendly messages
- **Smart CORS strategy**: direct fetch first for CORS-enabled hosts (GitHub raw, archive.org APIs), then failover through one shared proxy pool with a persistent health cache - a proxy that just failed is demoted for 1-30 minutes, text-transcoding proxies that mangle binary bodies (U+FFFD) get a long cooldown and are skipped by the downloaders, the pool is re-read on every request, and each attempt has its own timeout so a hung proxy cannot freeze the page

</details>

<details>
<summary>Rule sources (click to expand)</summary>

### Rule Sources (user configuration)

Settings → **Rule Sources** lets you add JSON configurations that describe how to browse a website: page URL templates, an item selector, and a small set of extractors (`text`, `html`, `attr`, optional `regex`/`replacement`, `trim`, `absoluteUrl`). Supported placeholders are `{page:1}`, `{idCode}`/`{idCode:}`, `{cidCode}`/`{cidCode:}` and `{keyword}`/`{keyword:}`. Each rule has a `kind` (`comic`, `novel`, `video`, `music`), an enabled flag and an adult flag. Adult rules stay hidden unless Sensitive Content is open and the country is not banned. `request.headers` (e.g. `Referer`, `User-Agent`, `Cookie`) can be supplied for sites that check request headers.

For JSON APIs that do not follow Apple CMS field names, a page can set `decode: 'json'`: `item` is a dot path to the array (e.g. `data.results`) and each field is either a dot path string or an object with `path`, `regex`, `replacement`, `trim` and `absoluteUrl`. `decode: 'applecms-vod'` remains available for Apple CMS `list` endpoints (`vod_id`/`vod_name`/`vod_pic`). Both decoders share one registry in the engine.

The ⚡ test button now reports each configured step (list, search, category, detail, content) instead of only the first list page, so a broken detail/content rule is visible before you open a player.

Enabled `comic` rules appear in the Manga page source dropdown, `novel` rules appear in the Novel page dropdown, and `music` rules appear in the Music page source dropdown (shown as `<rule name> (Rule)`). A rule can define `list`, `detail` and `content` pages: the list page renders the browse grid, `detail` supplies chapters and `content` supplies page images, so configured sites can be read inside the app's manga reader. Novel rules can use `content` to read full text in the novel reader. Rule sources are stored under `ewtv-rule-sources`, survive “Clear History & Favorites”, are included in backup export, and are removed by “Reset Everything”. No third-party site rule is enabled by default.

### Built-in rule sources (shipped, disabled by default)

Eight rules ship inside the app and show up in Settings → Rule Sources, but stay **disabled** until you enable them, so nothing is fetched or scraped by default:

- **ikun资源站** (`ikunzy`, kind `video`) - video episodes playable in the Theater player, with sidebar categories (剧情片/国产剧/欧美剧/日本剧/泰国剧/大陆综艺/日韩综艺/国产动漫/日本动漫) and keyword search. Its list/category/search pages use the site's Apple CMS JSON API (`decode: 'applecms-vod'`), so every card carries a real cover image; detail/episode pages are still scraped from the site's HTML.
- **包子漫画** (`baozimh`, kind `comic`) - comics readable in the manga reader, with sidebar categories (国漫/日漫/韩漫) and keyword search; chapter lists and the obfuscated per-chapter image payload are decoded by the app's reader (manga.js).
- **177pica** (`pica177`, kind `comic`, adult) - adult picture comics with paginated categories and keyword search; stays hidden until Sensitive Content is unlocked.
- **MangaTown** (`mangatown`, kind `comic`) - English manga readable in the manga reader, with paginated Latest/Hot/Completed categories and keyword search; chapter lists and page images come from the site's static HTML.
- **FasyNovel** (`fasynovel`, kind `novel`) - English novels readable in the novel reader, with sidebar categories (All/Contemporary Romance/Historical Romance/Fantasy Romance/Xuanhuan/LGBT/Werewolf & Vampire/Others/Original/Werewolf) and keyword search. Its paginated book list and chapter list are POST JSON endpoints; chapter text is read from the site's static HTML.
- **悦听吧有声小说** (`yuetingba`, kind `music`) - Chinese audiobooks playable in the Music player: paginated latest books, keyword search and all chapter pages loaded 200 at a time (the site uses offsets `/0`, `/200`, `/400`...). Catalogue and API pages use the site's HTTPS endpoint, so they work on HTTPS deployments such as GitHub Pages. The chapter audio API still returns a plain-text `http://` MP3 URL from a separate host; HTTP pages play it directly, while HTTPS pages use the binary-capable proxy from **Proxy Settings** (custom entries first, then the remaining built-in). Search results are books; opening one loads its chapters, and playing a result uses its first chapter.
- **Loyal Books** (`loyalbooks`, kind `music`) - public-domain English audiobooks from LibriVox/archive.org, browsable through Top 100, genre and language categories. Each book's chapter list is decoded from the page's JavaScript playlist; chapters stream directly over HTTPS from archive.org without a proxy. Search is intentionally omitted: the site uses a Google CSE widget and disallows `/search/` in `robots.txt`.
- **Audiobooks.free** (`audiobooksfree`, kind `music`) - public-domain English audiobooks browsable through 40 author categories, paginated library lists and keyword search. Book pages expose every chapter as static HTML with a direct HTTPS MP3 URL, so playback needs no proxy; search results are books and opening one loads its chapters.


A rule can expose a sidebar category list (`categories` with paginated `url` templates) and a `pages.search` page (`{keyword}` + `{page:1}` placeholders); the Manga, Theater, Novel and Music pages render those categories in the left menu and switch to the search URL while a keyword is set.

Enabling, disabling and deleting a built-in rule is persisted separately (`ewtv-rule-builtin-enabled` / `ewtv-rule-builtin-deleted`), so deleted rules do not come back after an app update.

</details>

## 🚀 Getting Started

### Prerequisites

- A modern web browser (Chrome, Firefox, Safari, Edge)
- Internet connection

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/zhangboheng/Easy-Web-TV-M3u8.git
   ```

2. Navigate to the project directory:
   ```bash
   cd Easy-Web-TV-M3u8
   ```

3. Open `index.html` in your browser or use a local server:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Using Node.js
   npx serve
   ```

4. Open `http://localhost:8000` in your browser

> **Note**: Always use a local server (or the GitHub Pages demo) instead of opening `index.html` via `file://` - the emulator preset ROM lists and several APIs require HTTP for CORS.

## 🔌 CORS / Proxy

This is a **frontend-only static app**: there is no backend that can relay requests for you. If a target site does not send permissive CORS headers, the browser blocks the response even when the URL is public. On an HTTPS deployment (for example GitHub Pages), `http://` APIs or media are also blocked by Mixed Content rules.

### How a request is fetched

1. **Direct fetch first** for known CORS-enabled hosts: `api.github.com`, `archive.org`, `itunes.apple.com`, `api.jamendo.com`, `discoveryprovider.audius.co`, `poetrydb.org`, `bible-api.com`.
2. If the direct fetch fails, the app retries through the shared pool in **Settings → Proxy Settings**.
3. **Custom proxies are tried first**, then built-in public proxies. A failed proxy is cooled down automatically so it cannot stall every later request. Built-ins are capability-tagged: `cors.luckydesigner.workers.dev` handles JSON / HTML / binary / POST; `r.jina.ai` is text-only and is skipped for JSON, downloads and POST rules. Retired defaults (corsmirror, corsfix, cors.lol, codetabs) are no longer tried.

### What to put in “Custom proxies”

Enter a **prefix**, not the full target URL. The app appends `encodeURIComponent(targetUrl)`:

```text
https://your-worker.example/?url=
```

For example, a target of `https://example.com/api` becomes:

```text
https://your-worker.example/?url=https%3A%2F%2Fexample.com%2Fapi
```

A usable proxy must:

- return `Access-Control-Allow-Origin: *` (or your site’s exact origin);
- return JSON/HTML/text bodies unchanged — no Markdown conversion for API pages;
- preserve bytes and HTTP status for MP3 / ROM / other binary files — never run the body through `response.text()`;
- forward `Range`, `Accept-Ranges`, `Content-Range` and `206 Partial Content` so audio/video seeking works;
- forward method, headers and body when a rule uses `POST` (some public proxies silently drop POST bodies).

### Minimal Cloudflare Worker

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = url.searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) {
      return new Response('bad target', { status: 400 });
    }

    const headers = new Headers();
    const range = request.headers.get('Range');
    if (range) headers.set('Range', range);
    const auth = request.headers.get('Authorization');
    if (auth) headers.set('Authorization', auth);

    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      redirect: 'follow'
    });

    const out = new Headers(upstream.headers);
    out.set('Access-Control-Allow-Origin', '*');
    out.set('Access-Control-Allow-Headers', 'Range, Authorization, Content-Type');
    out.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }
};
```

For production, replace `*` with your exact deployment origin.

### Known limitation

Built-in public proxies are best-effort only. Some reject large binaries, IP:port streams, POST bodies or high request rates, so a source that works locally can still fail on HTTPS GitHub Pages. For the built-in `yuetingba` audiobook rule, the catalogue/API pages use HTTPS, but the audio URL is still `http://IP:port/*.mp3`; HTTPS deployments therefore need your own binary-safe HTTPS proxy with Range support.

## 📁 Project Structure

The app is a static site. `index.html`, `manifest.json`, and `sw.js` are the main entry files; `routes/`, `js/`, and `css/` contain pages, modules, and styles.

Supporting directories include `data/roms/` (preset catalogues), `vendor/` (local runtimes), `catalogues/` and `gamebox/` (extra players and built-in games), and `images/` (assets).

`scripts/checks/` holds the Node check scripts that CI runs on every push (game catalogue, i18n page pairs, version consistency, remote image and hot-linked game URL reachability, and the regression suite). Run them locally with `node scripts/checks/check-games.js js/togame.js` and friends, or `node --check` every file in `js/`, `scripts/checks/` and `sw.js`.

A `docs/` folder may exist in a local clone; it holds Superpowers skill plans and drafts, is ignored by git, and no app file or check script reads from it.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## ☕ Sponsor

[![Buy Me A Coffee](images/buymecoffeesponsor.jpeg)](https://www.buymeacoffee.com/zhangboheng)

If you like this project, consider buying me a coffee! ☕

<details>
<summary>🙏 Credits & licences</summary>

## 🙏 Thanks

This project uses the following open source projects:

- [jQuery](https://github.com/jquery/jquery) - JavaScript library (used before v8.4.2)
- [iptv-org](https://github.com/iptv-org/iptv) - IPTV channels database
- [Radiobrowser](https://github.com/segler-alex/radiobrowser-api-rust) - Radio stations API
- [Video.js](https://github.com/videojs/video.js) - Video player
- [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) - RetroArch-based emulator
- [CloudpilotEmu](https://github.com/cloudpilot-emu/cloudpilot-emu) - Palm OS emulator (GPL-3.0, hot-linked embed)
- [Nonogram](https://github.com/monkeyArms/nonogram), [Norman the Necromancer](https://github.com/danprince/norman-the-necromancer), [Black Hole Square](https://github.com/Quinten/black-hole-square), [Skyline Runner](https://github.com/Wjd0011/skyline-runner), [Civic Nightmare](https://github.com/Daniele-Cangi/civic-nightmare), [Chess AI](https://github.com/zeyu2001/chess-ai), [Trivia Game](https://github.com/glauberm/a_trivia_game) and [Tiny Virtual Console](https://github.com/minigdx/tiny) - MIT / Unlicense browser games and fantasy console, hot-linked embeds only

- [WIE](https://github.com/dlunch/wie) - WIPI/SKVM/J2ME emulator (MIT, hot-linked embed)
- [vitaslop](https://github.com/cretz/vitaslop) - PlayStation Vita emulator (MIT, hot-linked embed)
- [TabStationToo](https://github.com/TabStationToo/TabStationToo) - PlayStation 2 emulator built on PCSX2 compiled to WebAssembly (GPL-3.0, hot-linked embed)
- [RA2 VM](https://github.com/ra2-games/ra2) - Red Alert 2 in the browser via v86 (GPL-3.0, hot-linked embed)
- [diabloweb](https://github.com/d07RiV/diabloweb) - Diablo in the browser via WebAssembly (built on the source-released [Devilution](https://github.com/diasurgical/devilution) engine; hot-linked embed)
- [z2rs](https://github.com/troyedwardsjr/z2rs) - Zelda II clean-room reconstruction in Rust/WebAssembly (MIT, hot-linked embed)
- [Legend of Sword and Fairy (DOS)](https://github.com/madeye/Legend-of-Sword-and-Fairy) - complete Rust/WASM port of the DOS engine from SDLPAL (GPL-3.0 engine, hot-linked embed; original game data © Softstar Entertainment, non-commercial study only)
- [rk86-js](https://github.com/begoon/rk86-js) - Radio-86RK emulator (MIT, hot-linked embed)
- [chip8](https://github.com/taniarascia/chip8) - CHIP-8 interpreter with a built-in ROM picker (MIT, hot-linked embed; no ROM files bundled)
- [Vectrex Phosphor](https://github.com/jimmykurc/vectrex-phosphor) - cycle-accurate Vectrex emulator with WebGL vector glow (MIT, hot-linked embed; built-in BIOS-free demo, bring your own BIOS/cart)
- [EstyJS](https://github.com/kaiec/EstyJS) - Atari ST 520/1040 emulator (GPL-2.0-or-later, hot-linked embed)
- [2048](https://github.com/devrsi0n/React-2048-game) (React-2048-game), [pacman](https://github.com/masonicGIT/pacman), [t-rex-runner](https://github.com/wayou/t-rex-runner), [spaceinvaders](https://github.com/dwmkerr/spaceinvaders), [skifree.js](https://github.com/basicallydan/skifree.js), [floppybird](https://github.com/nebez/floppybird), [HexGL](https://github.com/BKcore/HexGL), [Astray](https://github.com/wwwtyro/Astray), [q1k3](https://github.com/phoboslab/q1k3), [underrun](https://github.com/phoboslab/underrun) - open-source web games (MIT / GPL-3.0 / BSD-3-Clause / Apache-2.0 / Unlicense, hot-linked embeds)
- [N64Recomp](https://github.com/N64Recomp/N64Recomp) and [n64hub](https://n64hub.com/) - Nintendo 64 static recompilations (all 41 games currently listed by n64hub; both n64hub's own recomps and third-party web ports, each credited to its upstream author/repository; browser builds via RT64/Emscripten/WASM/WebGPU, hot-linked embeds; bring your own lawfully obtained ROM; independent projects not endorsed by Nintendo)
- [isle.pizza](https://isle.pizza/) ([isledecomp](https://github.com/isledecomp/isle)) - LEGO Island rebuilt from decompiled source, runs in the browser with no game files needed (hot-linked embed)
- [guizang-game-skill](https://github.com/op7418/guizang-game-skill) - AI-generated 3D action game demo 《雾锁山门》 (AGPL-3.0, demo content © 2026 歸藏, hot-linked embed)
- Text games (hot-linked embeds): [A Dark Room](https://github.com/doublespeakgames/adarkroom) (MPL-2.0), [Life Restart 人生重开模拟器](https://github.com/VickScarlet/remake) (MIT), [Candy Box 2](https://github.com/candybox2/candybox2.github.io) (GPL-3.0), [Antimatter Dimensions](https://github.com/IvarK/AntimatterDimensionsSourceCode) (MIT), [文字修仙 Xiuxian Cultivation](https://github.com/setube/vue-xiuxiangame) (CC BY-NC 4.0), [我的放置仙途](https://github.com/setube/vue-idle-xiuxian) (MIT), [桃源乡](https://github.com/setube/taoyuan) (CC BY-NC 4.0), [云隐修仙录](https://github.com/setube/yunyin-xiuxian) (CC BY-NC 4.0), [对抗宇宙熵增](https://github.com/setube/idle-negentropy-war) (MIT), [我的荒野放置求生记](https://github.com/setube/idle-wild-my-survival-saga) (CC BY-NC 4.0)
- Puzzle games (hot-linked embeds): [Cube Composer](https://github.com/sharkdp/cube-composer) (MIT), [Hexapipes](https://github.com/gereleth/hexapipes) (MIT), [Mimstris](https://github.com/mimshwright/mimstris) (MIT), [Esviji](https://github.com/esviji/esviji) (MIT)
- [Font Awesome](https://fontawesome.com/) - Icons
- Curated web-games batch (hot-linked embeds, last CI upstream check 2026-12-05): [Connect Four](https://github.com/kenrick95/c4) (MIT), [Minesweeper](https://github.com/michaelbutler/minesweeper) (GPL-3.0), [Fifteen Puzzle](https://github.com/Kirilllive/Fifteen_puzzle_maker) (MIT), [Snake](https://github.com/ramazancetinkaya/snake-game) (MIT), [Civis](https://github.com/Venerons/civis) (GPL-3.0), [Tetris](https://github.com/Binaryify/vue-tetris) (MIT), [Solitaire](https://github.com/gcedo/react-solitaire) (MIT), [Reacteroids](https://github.com/chriz001/Reacteroids) (CC0-1.0), [Chinese Chess](https://github.com/itlwei/Chess) (MIT), [Sudoku](https://github.com/andreynering/sudoku) (MIT)
- Gwent fan remakes (hot-linked embeds): [昆特牌 · GWENT Web](https://github.com/weixshaw/gwent-web) (MIT (code); procedural art/audio by author; Witcher/Gwent names © CD PROJEKT RED), [Gwent Legacy](https://github.com/usersina/gwent-legacy) (MIT (code); card art/names © CD PROJEKT RED, not covered by MIT)
- Recomp engine demos (hot-linked embeds): [OpenLara](https://github.com/XProger/OpenLara) (BSD-2-Clause (engine); original Tomb Raider data not included; upstream demo level is served by the author), [Deus Ex Web](https://github.com/Rydgel/deus_ex_web) (AGPL-3.0 (code); original Deus Ex game files are read locally and not bundled), [openMX](https://github.com/FIZL0/openmx) (GPL-3.0-or-later (code); original MX Unleashed game data not included; BYO disc image), [Mine Bombers: Reloaded](https://github.com/jeiel85/minebombers-reloaded) (MIT OR Apache-2.0 (code); original Mine Bombers 3.11 game files not included; BYO files), [GTA: Vice City](https://github.com/joncodeofficial/gta-vice-city-wasm) (MIT (browser client; upstream reVCDOS MIT); original GTA: Vice City PC game data not included; BYO files), [Half-Life / Counter-Strike 1.6 (WebXash)](https://github.com/x8BitRain/webXash) (No explicit licence (web frontend); Xash3D FWGS engine GPL-3.0-or-later; BYO Half-Life / CS 1.6 files; upstream-hosted HL demos hot-linked), [Quake II (qwasm2-rs)](https://github.com/athola/qwasm2-rs) (GPL-2.0-or-later (engine); Quake II demo data © id Software, served by upstream under its demo license), [AirStrike 3D / 2 / Gulf Thunder](https://github.com/ProPaint/openairstrike) (MIT (engine); original AirStrike game data not included; BYO files), [Imperishable Night (TH08 Web)](https://github.com/N0zoM1z0/th08-web) (MIT (web port); original Touhou 8 game data not included; BYO th08.dat / thbgm.dat), [Star Wars: Empire at War](https://github.com/Glenn332/Empire-At-War-Browser-Edition) (GPL-3.0-or-later (engine); original Star Wars: Empire at War data not included; BYO Gold Pack). Only the authors' official static builds are hot-linked; no engine code, game data or save files are bundled here. TH08 Web and Empire at War are served through the app's same-origin service-worker proxy solely to supply COOP/COEP for WebAssembly threads; no upstream code is copied into this repository. GLSMAC / Alpha Centauri is deliberately not embedded: its browser build requires cross-origin isolation that a third-party iframe cannot provide.
- Online P2P games (hot-linked embed): [Arcomage HD](https://github.com/arcomage/arcomage-hd) (MIT (code); assets © 2001 The 3DO Company, used by the upstream author under fair use - we only load the official static build and bundle no game assets; WebRTC peer-to-peer via PeerJS, no game server of our own)
- Fantasy Console hot-linked engine: [OS13k Tiny OS](https://github.com/KilledByAPixel/OS13k) (GPL-3.0; a tiny browser OS / mini game engine with built-in games; only the author's official static demo is hot-linked, no source or assets bundled)
- Fantasy Console hot-linked shells: [quadplay Fantasy Console](https://github.com/factory797/quadplay) (LGPL-3.0 (runtime/IDE); bundled games CC; the official launcher cartridge (`quad://console/launcher`) opens the console's Games / Online / System game picker), [SCRIPT-8 Los Hermanos Bros.](https://github.com/script-8/script-8.github.io) (MIT (console; cassette © Javier Guerrero)), [Raccoon Fantasy Console](https://github.com/lut0pia/raccoon) (Unlicense). Only official static demos are hot-linked; TIC-80 is deliberately not embedded because tic80.com sets `X-Frame-Options: SAMEORIGIN`.
- Board games (hot-linked embeds, now on their own Games tab): [Backgammonics](https://github.com/KilledByAPixel/Backgammonics) (GPL-3.0; the AI and coach use GNU Backgammon 1.01 neural-net weights and ported evaluation code, GPL-3.0, see upstream THIRD_PARTY_NOTICES.txt), [Connect Four](https://github.com/kenrick95/c4) (MIT), [Solitaire](https://github.com/gcedo/react-solitaire) (MIT), [Chinese Chess](https://github.com/itlwei/Chess) (MIT), [五子棋 Gobang](https://github.com/mumuy/gobang) (MIT), [3D 中国象棋](https://github.com/tsonglew/chess-cn) (MIT), [Chess AI](https://github.com/zeyu2001/chess-ai) (MIT), [单页三国杀 (SGS)](https://github.com/dreampuf/sgs) (MIT (code); GPL-3.0 (art assets)), [昆特牌 · GWENT Web](https://github.com/weixshaw/gwent-web) (MIT (code); procedural art/audio by author; Witcher/Gwent names © CD PROJEKT RED), [Gwent Legacy](https://github.com/usersina/gwent-legacy) (MIT (code); card art/names © CD PROJEKT RED, not covered by MIT), [Monopoly](https://github.com/intrepidcoder/monopoly) (MIT; JavaScript/HTML/CSS implementation, official static demo hot-linked, no assets or code bundled). Only official static demos are hot-linked, nothing is bundled here.
- KilledByAPixel games (hot-linked embeds): [Space Huggers](https://github.com/KilledByAPixel/SpaceHuggers) (GPL-3.0), [LittleJS Arcade](https://github.com/KilledByAPixel/LittleJSArcade) (MIT, Twemoji font CC BY 4.0), [Hue Jumper 2k](https://github.com/KilledByAPixel/HueJumper2k) (GPL-3.0)
- Board game coaches (hot-linked embeds): [GoYomi](https://github.com/KilledByAPixel/GoYomi) (GPL-3.0; KataGo network, TensorFlow.js and Web KaTrain notices in upstream THIRD_PARTY_NOTICES.txt), [Reversiology](https://github.com/KilledByAPixel/Reversiology) (GPL-3.0; Edax and Egaroucid notices in upstream THIRD_PARTY_NOTICES.txt). Only official demos are hot-linked; no code, weights or assets are bundled.
- JS13K competition demos (hot-linked embeds): [Bounce Back](https://github.com/KilledByAPixel/BounceBack), [Dr1v3n Wild](https://github.com/KilledByAPixel/Drive13K), [L1TTLE PAWS](https://github.com/KilledByAPixel/JS13K2025), [NoteCraft](https://github.com/KilledByAPixel/NoteCraft), [Sunshine Golf](https://github.com/KilledByAPixel/Golf13K), [Egg Time Rewind](https://github.com/KilledByAPixel/EggTimeRewind13k), [SP13KTRA](https://github.com/KilledByAPixel/SP13KTRA), [Arcobaleno](https://github.com/KilledByAPixel/Arcobaleno), [Emoji High School](https://github.com/KilledByAPixel/EmojiHighSchool). All rights reserved (JS13K competition demo; hot-linked only): the sources are published by the author for viewing and playing only; we hot-link the official demos and bundle no code, images, audio or other assets from these games.
- Chinese open-source games (hot-linked embeds): [THE BINDING 地下室的束缚](https://github.com/liyupi/binding-of-isaac-webgame) (MIT; a fan tribute to The Binding of Isaac, no original game assets, see its DISCLAIMER.md), [五子棋 Gobang](https://github.com/mumuy/gobang) (MIT, credit to passer-by.com), [汉字学习闯关](https://github.com/dhjz/hanzi-study) (MIT), [3D 中国象棋](https://github.com/tsonglew/chess-cn) (MIT). Only the official static demos are hot-linked; nothing is bundled.
- [单页三国杀 (SGS)](https://github.com/dreampuf/sgs) (MIT (code); GPL-3.0 (art assets)). Only the author's official GitHub Pages build is hot-linked; no code, card art, audio or other assets are copied into this repository. The upstream README has no separate LICENSE file, so its MIT notice and the GPL-3.0 QSanguosha asset provenance are credited here; 三国杀 trademark/original illustrations are not owned by the upstream project.
- [PvZ Portable](https://github.com/wszqkzqk/PvZ-Portable) - clean-room PvZ GOTY engine (LGPL-3.0-or-later code; original game assets and trademarks belong to PopCap Games / Electronic Arts and are not included). Only the author's official GitHub Pages WASM build is hot-linked; users import their own legally purchased game resources locally in the browser, and no code, assets or save data are bundled here.

- [Tamaweb](https://github.com/autosam/Tamaweb) - Virtual pet game (official static build hot-linked from autosam.github.io, CC BY-NC-SA 4.0)
- [js-dos](https://js-dos.com/), [Ruffle](https://ruffle.rs/), [WASM-4](https://wasm4.org/), [v86](https://github.com/copy/v86) - Vendored game runtimes
- [iptv-org/iptv](https://github.com/iptv-org/iptv), archive.org collections - Preset ROM/SWF sources
- [Blender Foundation Open Movies](https://www.blender.org/about/projects/) - Big Buck Bunny, Sintel, Tears of Steel, Elephants Dream, Cosmos Laundromat, Agent 327 and Spring (CC-BY), played via YouTube's official embedded player from the official Blender / Blender Studio channels; no video is downloaded, proxied or stored by this app

</details>

## Star History

<a href="https://www.star-history.com/?repos=zhangboheng%2FEasy-Web-TV-M3u8&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=zhangboheng/Easy-Web-TV-M3u8&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=zhangboheng/Easy-Web-TV-M3u8&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=zhangboheng/Easy-Web-TV-M3u8&type=date&legend=top-left" />
 </picture>
</a>

## 📄 License

This project is licensed under the GNU Affero General Public License v3.0 - see the [LICENSE](LICENSE) file for details.

Permissions of this weak copyleft license are conditioned on making available source code of licensed files and modifications of those files under the same license. Copyright and license notices must be preserved. Contributors provide an express grant of patent rights.

**Third-party components** keep their own licenses: the Tamaweb virtual pet is loaded from the author's official static build (CC BY-NC-SA 4.0, non-commercial - do not monetize this component separately; name/branding/assets have separate terms), and the vendored runtimes carry their own licenses (js-dos GPL-2.0, WASM-4 MIT, v86 BSD-2/LGPL, Ruffle Apache-2.0/MIT dual).

---

Made with ❤️ by [Zhang Boheng](https://github.com/zhangboheng)
