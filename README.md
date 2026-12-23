![Easy-Web-TV](images/banner.jpg)

# Easy-Web-TV-M3u8

[![Issues](https://img.shields.io/github/issues/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/issues)
[![Forks](https://img.shields.io/github/forks/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/network/members)
[![Stars](https://img.shields.io/github/stars/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/stargazers)
[![License](https://img.shields.io/github/license/zhangboheng/Easy-Web-TV-M3u8)](https://github.com/zhangboheng/Easy-Web-TV-M3u8/blob/main/LICENSE)
[![Version](https://img.shields.io/badge/version-8.7.5-green)](https://github.com/zhangboheng/Easy-Web-TV-M3u8)

A lightweight, backend-free browser portal for IPTV, movies, radio, music, podcasts, novels, manga and browser games.

## Contents

- [Quick start](#quick-start)
- [Features](#features)
- [Game catalogue](#game-catalogue)
- [Sources & rules](#sources--rules)
- [Proxy](#proxy)
- [Project layout](#project-layout)
- [Credits & licences](#credits--licences)
- [License](#license)

## Quick start

```bash
git clone https://github.com/zhangboheng/Easy-Web-TV-M3u8.git
cd Easy-Web-TV-M3u8
python -m http.server 8000
# or: npx serve
```

Open `http://localhost:8000`. Use a local server rather than `file://`; preset catalogues and several APIs need HTTP for CORS.

[Live demo](https://zhangboheng.github.io/Easy-Web-TV-M3u8/)

## Features

- **TV & IPTV** — country/language/category filters, favourites, M3U/M3U8 playlists and custom `#EXTM3U` sources.
- **Theater** — searchable movies and series, playlist/newsletter sources, YouTube channels, viewing history and smart Back navigation.
- **Music & radio** — configurable NetEase/Jamendo/Audius providers, podcast discovery, RSS/OPML subscriptions and 28000+ radio stations.
- **Reading** — novels and manga with chapter navigation and local progress.
- **Games** — retro emulators, hot-linked open-source engines, web games, text games and board games with gamepad/fullscreen support.
- **Players** — speed control, ±10s skip, keyboard shortcuts, focus mode and ambient backdrop.
- **Personal** — favourites, unified history, backup/restore and 96 interface languages.

<details>
<summary>Screenshots</summary>

![Homepage](images/example.webp) · ![TV](images/tvscreen.webp) · ![Movie](images/moviescreen.webp) · ![Radio](images/radioscreen.webp) · ![Music](images/musicscreen.webp) · ![Game](images/gamescreen.webp)

</details>

## Game catalogue

**77 platforms** · **All 43 EmulatorJS-based emulators** plus standalone and hot-linked engines · Preset catalogue: 20694 games across 34 JSON files (34 catalogue files). Bring your own ROMs, BIOS images or game data where an upstream project does not bundle them.

| Area | Highlight | Note |
|------|-----------|------|
| Emulator | CHIP-8 (Chip8.js, MIT, hot-linked demo) | Built-in ROM picker; no ROM files bundled |
| Emulator | Vectrex (Phosphor, MIT, hot-linked demo) | BIOS-free demo; BYO BIOS/cart |
| Emulator | Nintendo 3DS (GAEMBOY 3DS Web, GPL-3.0-or-later; BYO decrypted dump/homebrew) | Azahar WebAssembly + WebGL2 |
| Emulator | Neo Geo (Neo-Geo Web Port, GPL-3.0-or-later; BYO ROM/BIOS) | EmulatorJS 4.2.3 + FBNeo/WASM |
| Emulator | GameCube (gamecube-webgpu / Dolphin WASM, GPL-2.0-or-later; BYO disc image) | Dolphin WASM + WebGPU |
| Computer | Atari ST (EstyJS embed) | Official static build hot-linked |
| Computer | Sharp X68000 (WebX68k / px68k-libretro, GPL-2.0; BYO software disk) | Official static build hot-linked; upstream provides system ROM/disk |
| Mobile | Android (v86, BYO Android-x86 image) | Vendored v86 engine; user-supplied image |
| Web Games | Felt World (hot-linked embed, MIT) | Official static build |
| Web Games | NOVA LANCER (hot-linked embed, MIT) | Official static build |
| Web Games | Casa de Gemas (hot-linked embed, MIT) | Official static build |
| Web Games | Papertrails (hot-linked embed, MIT) | Official static build |
| Web Games | 雾锁山门 (hot-linked embed, AGPL-3.0) | Official static build |
| Recomp | N64Recomp / n64hub | BYO game data; unofficial ports |

ROM lists live in `data/roms/`; the player auto-detects cores, caches lists and supports URL parameters such as `?core=snes9x`.

## Sources & rules

Settings → **Source Control** manages TV playlists and VOD subscriptions. TV imports `lives`/`urls` as M3U/M3U8; VOD imports Apple CMS `provide/vod` `sites` only. JS spiders, `csp_*` adapters and unknown API shapes are skipped, never executed. Preview and deselect sites before confirming. The YouTube and Podcast tabs additionally accept OPML (file, URL or pasted XML): YouTube extracts canonical `videos.xml?channel_id=...` channel feeds and Podcast imports RSS outlines into local Music subscriptions.

Settings → **Rule Sources** accepts JSON rules with URL templates, item selectors and extractors (`text`, `html`, `attr`, optional `regex`/`replacement`, `trim`, `absoluteUrl`). Placeholders: `{page:1}`, `{idCode}`, `{cidCode}` and `{keyword}`. A rule has a `kind` (`comic`, `novel`, `video`, `music`) and an enabled flag; most built-ins ship disabled, so enable only what you want.

- `decode: 'json'` reads JSON APIs via dot paths; `decode: 'applecms-vod'` reads standard Apple CMS lists.
- `asObject: true` wraps a single JSON object for field extraction.
- `request.kind` (`text`/`json`/`post`) pins the proxy capability; `request.cacheBust: true` avoids cached signed play URLs.
- `request.headers` can supply `Referer`, `User-Agent` or `Cookie` where needed.
- The ⚡ test button checks list, search, category, detail and content steps separately.

Enabled rules appear in the matching module dropdown as `<rule name> (Rule)`. Storage keys: `ewtv-rule-sources`, `ewtv-rule-builtin-enabled`, `ewtv-rule-builtin-deleted`; rules are included in backups and cleared by Reset.

## Proxy

This is a frontend-only static app. If a target site lacks permissive CORS headers, or an HTTPS deployment meets an `http://` resource, the browser blocks it. Requests are tried directly for known CORS hosts, then through **Settings → Proxy Settings**: custom prefix proxies first, then capability-tagged built-ins. Failed proxies are cooled down and each attempt has its own timeout.

Enter a prefix, not a full URL:

```text
https://your-worker.example/?url=
```

A usable proxy returns `Access-Control-Allow-Origin`, preserves JSON/HTML/text bytes, forwards `Range`/`Content-Range`/`206`, and relays method, headers and body for POST rules.

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = url.searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) return new Response('bad target', { status: 400 });
    const headers = new Headers();
    const range = request.headers.get('Range');
    if (range) headers.set('Range', range);
    const upstream = await fetch(target, {
      method: request.method, headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      redirect: 'follow'
    });
    const out = new Headers(upstream.headers);
    out.set('Access-Control-Allow-Origin', '*');
    out.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }
};
```

Use your exact deployment origin instead of `*` in production. Public proxies are best-effort; large binaries, IP:port streams and high request rates may still fail.

## Project layout

- `index.html`, `manifest.json`, `sw.js` — app shell and service worker.
- `routes/`, `js/`, `css/` — pages, modules and styles.
- `data/roms/`, `vendor/`, `catalogues/`, `gamebox/`, `images/` — catalogues, local runtimes, extra players and assets.
- `scripts/checks/` — Node checks used by CI. Run locally with `node scripts/checks/check-games.js js/togame.js` or the repository workflow.

<details>
<summary>Credits & licences</summary>

## Credits & licences

- Core: [Video.js](https://github.com/videojs/video.js), [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS), [iptv-org](https://github.com/iptv-org/iptv), [Radiobrowser](https://github.com/segler-alex/radiobrowser-api-rust), [Font Awesome](https://fontawesome.com/). Runtimes: js-dos GPL-2.0, Ruffle Apache-2.0/MIT, WASM-4 MIT, v86 BSD-2/LGPL.
- Emulators (hot-linked official builds): [CloudpilotEmu](https://github.com/cloudpilot-emu/cloudpilot-emu) GPL-3.0, [chip8](https://github.com/taniarascia/chip8) MIT, [Vectrex Phosphor](https://github.com/jimmykurc/vectrex-phosphor) MIT, [GAEMBOY 3DS Web](https://github.com/DomenicoGonnelli/gaemboy-3ds-web) GPL-3.0-or-later, [Neo-Geo Web Port](https://github.com/AliAl-ojeely/Neo-Geo-Web) GPL-3.0-or-later (pinned FBNeo core is noncommercial), [gamecube-webgpu](https://github.com/alishobeiri/gamecube-webgpu) GPL-2.0-or-later (Dolphin WASM port), [EstyJS](https://github.com/kaiec/EstyJS) GPL-2.0-or-later, [WebX68k](https://github.com/uraraworks/WebX68k) GPL-2.0 (px68k-libretro WASM; upstream app serves its own IPLROM/Human68k system disk, no ROM bundled here), [WIE](https://github.com/dlunch/wie) MIT, [vitaslop](https://github.com/cretz/vitaslop) MIT, [TabStationToo](https://github.com/TabStationToo/TabStationToo) GPL-3.0, [RA2 VM](https://github.com/ra2-games/ra2) GPL-3.0, [diabloweb](https://github.com/d07RiV/diabloweb), [z2rs](https://github.com/troyedwardsjr/z2rs) MIT, [rk86-js](https://github.com/begoon/rk86-js) MIT. No ROM, BIOS or firmware is bundled.
- Web games (hot-linked): [Connect Four](https://github.com/kenrick95/c4) MIT, [Minesweeper](https://github.com/michaelbutler/minesweeper) GPL-3.0, [Fifteen Puzzle](https://github.com/Kirilllive/Fifteen_puzzle_maker) MIT, [Snake](https://github.com/ramazancetinkaya/snake-game) MIT, [Civis](https://github.com/Venerons/civis) GPL-3.0, [Tetris](https://github.com/Binaryify/vue-tetris) MIT, [Solitaire](https://github.com/gcedo/react-solitaire) MIT, [Reacteroids](https://github.com/chriz001/Reacteroids) CC0-1.0, [Chinese Chess](https://github.com/itlwei/Chess) MIT, [Sudoku](https://github.com/andreynering/sudoku) MIT, [Arcomage HD](https://github.com/arcomage/arcomage-hd) MIT (code); assets © 2001 The 3DO Company, [Backgammonics](https://github.com/KilledByAPixel/Backgammonics) GPL-3.0, [Space Huggers](https://github.com/KilledByAPixel/SpaceHuggers) GPL-3.0, [LittleJS Arcade](https://github.com/KilledByAPixel/LittleJSArcade) MIT, [GoYomi](https://github.com/KilledByAPixel/GoYomi) GPL-3.0, [Reversiology](https://github.com/KilledByAPixel/Reversiology) GPL-3.0, [Hue Jumper 2k](https://github.com/KilledByAPixel/HueJumper2k) GPL-3.0, [Monopoly](https://github.com/intrepidcoder/monopoly) MIT.
- JS13K demos (hot-linked only): [Bounce Back](https://github.com/KilledByAPixel/BounceBack), [Dr1v3n Wild](https://github.com/KilledByAPixel/Drive13K), [L1TTLE PAWS](https://github.com/KilledByAPixel/JS13K2025), [NoteCraft](https://github.com/KilledByAPixel/NoteCraft), [Sunshine Golf](https://github.com/KilledByAPixel/Golf13K), [Egg Time Rewind](https://github.com/KilledByAPixel/EggTimeRewind13k), [SP13KTRA](https://github.com/KilledByAPixel/SP13KTRA), [Arcobaleno](https://github.com/KilledByAPixel/Arcobaleno), [Emoji High School](https://github.com/KilledByAPixel/EmojiHighSchool) — All rights reserved (JS13K competition demo; hot-linked only).
- Chinese open-source games (hot-linked): [THE BINDING 地下室的束缚](https://github.com/liyupi/binding-of-isaac-webgame) MIT, [五子棋 Gobang](https://github.com/mumuy/gobang) MIT, [汉字学习闯关](https://github.com/dhjz/hanzi-study) MIT, [3D 中国象棋](https://github.com/tsonglew/chess-cn) MIT, [单页三国杀 (SGS)](https://github.com/dreampuf/sgs) MIT (code); GPL-3.0 (art assets), [昆特牌 · GWENT Web](https://github.com/weixshaw/gwent-web) MIT (code); procedural art/audio by author; Witcher/Gwent names © CD PROJEKT RED, [Gwent Legacy](https://github.com/usersina/gwent-legacy) MIT (code); card art/names © CD PROJEKT RED, not covered by MIT.
- Fantasy consoles (hot-linked): [OS13k Tiny OS](https://github.com/KilledByAPixel/OS13k) GPL-3.0, [quadplay Fantasy Console](https://github.com/factory797/quadplay) LGPL-3.0 (runtime/IDE); bundled games CC, [SCRIPT-8 Los Hermanos Bros.](https://github.com/script-8/script-8.github.io) MIT (console; cassette © Javier Guerrero), [Raccoon Fantasy Console](https://github.com/lut0pia/raccoon) Unlicense, [Tiny Virtual Console](https://github.com/minigdx/tiny) MIT, [Nonogram](https://github.com/monkeyArms/nonogram) MIT.
- Text games (hot-linked embeds): [A Dark Room](https://github.com/doublespeakgames/adarkroom) MPL-2.0, [Life Restart 人生重开模拟器](https://github.com/VickScarlet/remake) MIT, [Candy Box 2](https://github.com/candybox2/candybox2.github.io) GPL-3.0, [Antimatter Dimensions](https://github.com/IvarK/AntimatterDimensionsSourceCode) MIT, [文字修仙 Xiuxian Cultivation](https://github.com/setube/vue-xiuxiangame) CC BY-NC 4.0, [我的放置仙途](https://github.com/setube/vue-idle-xiuxian) MIT, [桃源乡](https://github.com/setube/taoyuan) CC BY-NC 4.0, [云隐修仙录](https://github.com/setube/yunyin-xiuxian) CC BY-NC 4.0, [对抗宇宙熵增](https://github.com/setube/idle-negentropy-war) MIT, [我的荒野放置求生记](https://github.com/setube/idle-wild-my-survival-saga) CC BY-NC 4.0.
- Clean-room ports (hot-linked): [PvZ Portable](https://github.com/wszqkzqk/PvZ-Portable) LGPL-3.0-or-later (engine); original game assets © PopCap Games / EA, not included · [OpenLara](https://github.com/XProger/OpenLara) BSD-2-Clause (engine); original Tomb Raider data not included; upstream demo level is served by the author · [Deus Ex Web](https://github.com/Rydgel/deus_ex_web) AGPL-3.0 (code); original Deus Ex game files are read locally and not bundled · [openMX](https://github.com/FIZL0/openmx) GPL-3.0-or-later (code); original MX Unleashed game data not included; BYO disc image · [Mine Bombers: Reloaded](https://github.com/jeiel85/minebombers-reloaded) MIT OR Apache-2.0 (code); original Mine Bombers 3.11 game files not included; BYO files · [GTA: Vice City](https://github.com/joncodeofficial/gta-vice-city-wasm) MIT (browser client; upstream reVCDOS MIT); original GTA: Vice City PC game data not included; BYO files · [Half-Life / Counter-Strike 1.6 (WebXash)](https://github.com/x8BitRain/webXash) No explicit licence (web frontend); Xash3D FWGS engine GPL-3.0-or-later; BYO Half-Life / CS 1.6 files; upstream-hosted HL demos hot-linked · [Quake II (qwasm2-rs)](https://github.com/athola/qwasm2-rs) GPL-2.0-or-later (engine); Quake II demo data © id Software, served by upstream under its demo license · [AirStrike 3D / 2 / Gulf Thunder](https://github.com/ProPaint/openairstrike) MIT (engine); original AirStrike game data not included; BYO files · [Imperishable Night (TH08 Web)](https://github.com/N0zoM1z0/th08-web) MIT (web port); original Touhou 8 game data not included; BYO th08.dat / thbgm.dat · [Star Wars: Empire at War](https://github.com/Glenn332/Empire-At-War-Browser-Edition) GPL-3.0-or-later (engine); original Star Wars: Empire at War data not included; BYO Gold Pack.
- [N64Recomp](https://github.com/N64Recomp/N64Recomp) + [n64hub](https://n64hub.com/) — browser N64 ports; BYO lawfully obtained ROMs; not endorsed by Nintendo. [Legend of Sword and Fairy (DOS)](https://github.com/madeye/Legend-of-Sword-and-Fairy) GPL-3.0 engine, data © Softstar. [isle.pizza](https://isle.pizza/) ([isledecomp](https://github.com/isledecomp/isle)) runs without game files.
- More hot-linked games: [Norman the Necromancer](https://github.com/danprince/norman-the-necromancer) Unlicense, [Black Hole Square](https://github.com/Quinten/black-hole-square) MIT, [Skyline Runner](https://github.com/Wjd0011/skyline-runner) MIT, [Civic Nightmare](https://github.com/Daniele-Cangi/civic-nightmare) MIT, [Chess AI](https://github.com/zeyu2001/chess-ai) MIT, [Trivia Game](https://github.com/glauberm/a_trivia_game) MIT.
- [Tamaweb](https://github.com/autosam/Tamaweb) CC BY-NC-SA 4.0 (official static build hot-linked). [Blender Foundation Open Movies](https://www.blender.org/about/projects/) CC-BY, played via YouTube's official embed.

</details>

## Sponsor

[![Buy Me A Coffee](images/buymecoffeesponsor.jpeg)](https://www.buymeacoffee.com/zhangboheng)

## License

This project is licensed under the GNU Affero General Public License v3.0 — see [LICENSE](LICENSE). Third-party components keep their own licences; hot-linked projects are not copied into this repository. The GAEMBOY 3DS Web build keeps its own GPL notices, and no 3DS ROMs, BIOS, firmware or keys are bundled here.

---

Made with ❤️ by [Zhang Boheng](https://github.com/zhangboheng)
