// Backfill the Sharp X68000 (WebX68k / px68k-libretro WASM) game strings with
// real machine translations, following scripts/tools/translate-game-neogeo.js.
// Uses Google's public gtx endpoint directly (r.jina.ai as fallback).
//
// Usage:
//   node scripts/tools/translate-game-x68000.js --dry-run
//   node scripts/tools/translate-game-x68000.js --only=af,sq
//   node scripts/tools/translate-game-x68000.js            # write all locales
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const localesDir = path.join(root, 'js', 'game-locales');
const enFile = path.join(root, 'js', 'game-translations.js');
const dryRun = process.argv.includes('--dry-run');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;
const SIZE_BUDGET = 144 * 1024;

const KEYS = [
    'game_x68000_page_title', 'game_x68000_demo_title',
    'game_x68000_demo_desc', 'game_x68000_demo_hint',
    'game_x68000_loading', 'game_x68000_controls_hint1',
    'game_x68000_controls_hint2', 'game_x68000_about_hint'
];

// Hand-written by the team; machine translation is skipped for these locales.
const HAND = {
    'zh-CN': {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Sharp X68000 模拟器',
        game_x68000_demo_desc: '通过热链嵌入官方 WebX68k 网页应用（px68k-libretro WebAssembly 移植版，GPL-2.0），在浏览器中运行 1987 年的 Sharp X68000 16 位家用电脑。使用上游内置系统盘启动 Human68k；可自行加载 .xdf、.d88 或 .img 软件磁盘。',
        game_x68000_demo_hint: '本仓库不内置任何 ROM 或磁盘镜像；IPLROM/Human68k 系统文件由上游 WebX68k 提供。软件磁盘仅在浏览器中读取，绝不上传。请使用“在新标签页中打开”链接体验独立完整版。',
        game_x68000_loading: '正在启动 WebX68k，请稍候...',
        game_x68000_controls_hint1: '点击“Start with System Disk”或“Start Without a Disk”，然后从工具栏或拖放方式插入 .xdf、.d88 或 .img 磁盘',
        game_x68000_controls_hint2: '点击画面获取键盘焦点；键盘、鼠标、虚拟手柄、实体手柄、即时存档和全屏均可在 WebX68k 内设置',
        game_x68000_about_hint: 'Sharp X68000：1987 年在日本发售的 16 位 Motorola 68000 家用电脑。由 WebX68k / px68k-libretro（GPL-2.0）提供模拟，通过热链嵌入。上游应用自带系统 ROM/系统盘；本仓库不捆绑任何专有文件。与 Sharp 或 URARA-works 无关联。'
    },
    ja: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Sharp X68000 エミュレーター',
        game_x68000_demo_desc: '公式 WebX68k Web アプリ（px68k-libretro の WebAssembly 移植版、GPL-2.0）へホットリンクして、1987 年の Sharp X68000 16 ビットパソコンをブラウザーで実行します。上流同梱のシステムディスクで Human68k が起動し、手持ちの .xdf / .d88 / .img ソフトディスクを読み込めます。',
        game_x68000_demo_hint: '当サイトには ROM やディスクイメージを同梱していません。IPLROM / Human68k システムファイルは上流 WebX68k が配信します。ソフトディスクはブラウザー内で読み込まれアップロードされません。単体版は「新しいタブで開く」からどうぞ。',
        game_x68000_loading: 'WebX68k を起動しています...',
        game_x68000_controls_hint1: '「Start with System Disk」または「Start Without a Disk」を押し、ツールバーまたはドラッグ＆ドロップで .xdf / .d88 / .img ディスクを挿入します',
        game_x68000_controls_hint2: '画面をクリックしてキーボード入力を有効にします。キーボード、マウス、仮想パッド、ゲームパッド、セーブステート、全画面表示は WebX68k 内で設定できます',
        game_x68000_about_hint: 'Sharp X68000：1987 年に日本で発売された 16 ビット Motorola 68000 パソコン。WebX68k / px68k-libretro（GPL-2.0）によるホットリンク嵌入です。上流アプリがシステム ROM／ディスクを提供し、当リポジトリには proprietary ファイルを同梱しません。Sharp および URARA-works とは無関係です。'
    },
    ko: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Sharp X68000 에뮬레이터',
        game_x68000_demo_desc: '공식 WebX68k 웹 앱(px68k-libretro WebAssembly 이식판, GPL-2.0)을 핫링크로 내장해 1987년 Sharp X68000 16비트 가정용 컴퓨터를 브라우저에서 실행합니다. 업스트림 시스템 디스크로 Human68k를 부팅하고 직접 .xdf, .d88, .img 소프트웨어 디스크를 넣을 수 있습니다.',
        game_x68000_demo_hint: '이 호스트는 ROM이나 디스크 이미지를 포함하지 않습니다. IPLROM/Human68k 시스템 파일은 업스트림 WebX68k에서 제공하며 소프트웨어 디스크는 브라우저에서만 읽히고 업로드되지 않습니다. 독립 실행판은 “새 탭에서 열기” 링크를 사용하세요.',
        game_x68000_loading: 'WebX68k 시작 중...',
        game_x68000_controls_hint1: '“Start with System Disk” 또는 “Start Without a Disk”를 누른 뒤 도구 모음이나 드래그 앤 드롭으로 .xdf, .d88, .img 디스크를 삽입하세요',
        game_x68000_controls_hint2: '화면을 클릭해 키보드 포커스를 맞추세요. 키보드, 마우스, 가상 패드, 게임패드, 세이브 상태 및 전체 화면은 WebX68k 내부에서 설정할 수 있습니다',
        game_x68000_about_hint: 'Sharp X68000: 1987년 일본에서 출시된 16비트 Motorola 68000 컴퓨터. WebX68k / px68k-libretro(GPL-2.0)를 핫링크로 내장합니다. 업스트림 앱이 시스템 ROM/디스크를 제공하며 이 저장소에는 독점 파일이 포함되지 않습니다. Sharp 및 URARA-works와 무관합니다.'
    },
    fr: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Émulateur Sharp X68000',
        game_x68000_demo_desc: 'Exécutez l’ordinateur personnel Sharp X68000 (16 bits, 1987) dans votre navigateur avec WebX68k (port WebAssembly de px68k-libretro, GPL-2.0), lié en hotlink à l’application web officielle. Démarre Human68k avec un disque système fourni en amont ; chargez vos propres disques logiciels .xdf, .d88 ou .img.',
        game_x68000_demo_hint: 'Aucun ROM ni image disque n’est inclus sur ce site ; WebX68k fournit lui-même ses fichiers système IPLROM/Human68k. Les disques logiciels sont lus dans le navigateur et ne sont jamais envoyés. Utilisez « Ouvrir dans un nouvel onglet » pour l’application autonome.',
        game_x68000_loading: 'Démarrage de WebX68k, veuillez patienter...',
        game_x68000_controls_hint1: 'Cliquez sur « Start with System Disk » ou « Start Without a Disk », puis insérez un disque .xdf, .d88 ou .img depuis la barre d’outils ou par glisser-déposer',
        game_x68000_controls_hint2: 'Cliquez sur l’écran pour activer le clavier ; clavier, souris, manette virtuelle, manettes, sauvegardes d’état et plein écran se configurent dans WebX68k',
        game_x68000_about_hint: 'Sharp X68000 : ordinateur personnel 16 bits Motorola 68000 sorti au Japon en 1987. Émulation par WebX68k / px68k-libretro (GPL-2.0), intégrée par hotlink. L’application amont fournit son propre ROM/disque système ; aucun fichier propriétaire n’est inclus ici. Sans lien avec Sharp ni URARA-works.'
    },
    de: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Sharp-X68000-Emulator',
        game_x68000_demo_desc: 'Betreiben Sie den 16-Bit-Heimcomputer Sharp X68000 (1987) im Browser mit WebX68k (px68k-libretro WebAssembly-Port, GPL-2.0), per Hotlink zur offiziellen Web-App. Startet Human68k mit einer mitgelieferten Systemdisk; eigene .xdf-, .d88- oder .img-Programmdisken lassen sich im Emulator laden.',
        game_x68000_demo_hint: 'Dieser Host bündelt keine ROMs oder Disk-Images; WebX68k liefert seine IPLROM/Human68k-Systemdateien selbst aus. Programmdisken werden nur im Browser gelesen und nie hochgeladen. Für die eigenständige App den Link „In neuem Tab öffnen“ nutzen.',
        game_x68000_loading: 'WebX68k wird gestartet, bitte warten...',
        game_x68000_controls_hint1: 'Klicken Sie auf „Start with System Disk“ oder „Start Without a Disk“ und legen Sie eine .xdf-, .d88- oder .img-Disk über die Symbolleiste oder per Drag & Drop ein',
        game_x68000_controls_hint2: 'Klicken Sie auf den Bildschirm für Tastaturfokus; Tastatur, Maus, virtuelles Pad, Gamepads, Save States und Vollbild werden in WebX68k konfiguriert',
        game_x68000_about_hint: 'Sharp X68000: 16-Bit-Motorola-68000-Heimcomputer, 1987 in Japan veröffentlicht. Emulation durch WebX68k / px68k-libretro (GPL-2.0), per Hotlink eingebunden. Die Upstream-App stellt ihr System-ROM/Systemdisk bereit; keine proprietären Dateien sind hier gebündelt. Nicht mit Sharp oder URARA-works verbunden.'
    },
    es: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Emulador de Sharp X68000',
        game_x68000_demo_desc: 'Ejecuta el ordenador doméstico Sharp X68000 (16 bits, 1987) en tu navegador con WebX68k (port de px68k-libretro a WebAssembly, GPL-2.0), enlazado en caliente a la aplicación web oficial. Arranca Human68k con un disco del sistema del proyecto; carga tus propios discos de software .xdf, .d88 o .img.',
        game_x68000_demo_hint: 'Este sitio no incluye ROM ni imágenes de disco; WebX68k sirve sus propios archivos de sistema IPLROM/Human68k. Los discos de software se leen en el navegador y nunca se suben. Usa «Abrir en una pestaña nueva» para la aplicación independiente.',
        game_x68000_loading: 'Iniciando WebX68k, espera...',
        game_x68000_controls_hint1: 'Pulsa «Start with System Disk» o «Start Without a Disk» e inserta un disco .xdf, .d88 o .img desde la barra de herramientas o arrastrándolo',
        game_x68000_controls_hint2: 'Haz clic en la pantalla para enfocar el teclado; teclado, ratón, pad virtual, mandos, estados guardados y pantalla completa se configuran dentro de WebX68k',
        game_x68000_about_hint: 'Sharp X68000: ordenador doméstico de 16 bits con Motorola 68000 lanzado en Japón en 1987. Emulación mediante WebX68k / px68k-libretro (GPL-2.0), integrada por hotlink. La aplicación original aporta su propio ROM/disco del sistema; no se incluyen archivos propietarios. Sin afiliación con Sharp ni URARA-works.'
    },
    ru: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Эмулятор Sharp X68000',
        game_x68000_demo_desc: 'Запустите 16-битный домашний компьютер Sharp X68000 (1987) в браузере с помощью WebX68k (порт px68k-libretro на WebAssembly, GPL-2.0), подключённого по горячей ссылке к официальному веб-приложению. Загружает Human68k с системным диском от проекта; вы можете добавлять собственные диски .xdf, .d88 или .img.',
        game_x68000_demo_hint: 'Этот сайт не содержит ROM и образов дисков: файлы IPLROM/Human68k поставляет сам WebX68k. Программные диски читаются только в браузере и никуда не загружаются. Для отдельного приложения используйте ссылку «Открыть в новой вкладке».',
        game_x68000_loading: 'Запуск WebX68k, подождите...',
        game_x68000_controls_hint1: 'Нажмите «Start with System Disk» или «Start Without a Disk», затем вставьте диск .xdf, .d88 или .img через панель инструментов либо перетаскиванием',
        game_x68000_controls_hint2: 'Нажмите на экран для ввода с клавиатуры; клавиатура, мышь, виртуальный геймпад, геймпады, сохранения и полноэкранный режим настраиваются внутри WebX68k',
        game_x68000_about_hint: 'Sharp X68000: 16-битный домашний компьютер на Motorola 68000, выпущенный в Японии в 1987 году. Эмуляция через WebX68k / px68k-libretro (GPL-2.0), подключённый по горячей ссылке. Системный ROM/диск предоставляет upstream; проприетарные файлы в этом репозитории отсутствуют. Не связано с Sharp или URARA-works.'
    },
    sr: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Sharp X68000 емулатор',
        game_x68000_demo_desc: 'Покрените 16-битни кућни рачунар Sharp X68000 из 1987. у прегледачу помоћу WebX68k (px68k-libretro WebAssembly порт, GPL-2.0), преко директне везе ка званичној веб апликацији. Покреће Human68k са системским диском из пројекта; учитајте сопствене софтверске дискове .xdf, .d88 или .img у емулатору.',
        game_x68000_demo_hint: 'Овај сајт не садржи ROM-ове ни слике дискова; WebX68k сам обезбеђује системске датотеке IPLROM/Human68k. Софтверски дискови се читају у прегледачу и никада се не отпремају. За самосталну апликацију користите везу „Отвори у новој картици“.',
        game_x68000_loading: 'Покретање WebX68k, сачекајте...',
        game_x68000_controls_hint1: 'Кликните на „Start with System Disk“ или „Start Without a Disk“, па убаците .xdf, .d88 или .img диск из траке са алаткама или превлачењем',
        game_x68000_controls_hint2: 'Кликните на екран за фокус тастатуре; тастатура, миш, виртуални џојстик, гејмпадови, снимци стања и цео екран подешавају се у WebX68k',
        game_x68000_about_hint: 'Sharp X68000: 16-битни домаћи рачунар са Motorola 68000, објављен 1987. у Јапану. Емулација преко WebX68k / px68k-libretro (GPL-2.0), преко директне везе. Апликација узводно обезбеђује сопствени системски ROM/диск; у овом репозиторијуму нема заштићених датотека. Није повезано са Sharp ни URARA-works.'
    }
};

const TOKENS = [
    'GPL-2.0', 'WebX68k', 'px68k-libretro', 'WebAssembly',
    'IPLROM/Human68k', 'Human68k', 'IPLROM', 'URARA-works',
    'Sharp', 'X68000', 'ROM', 'BIOS', '.xdf', '.d88', '.img'
].sort((a, b) => b.length - a.length);

// Google echoes English or drops protected tokens for these locales/keys.
const PINNED = {
    id: {
        game_x68000_page_title: 'Sharp X68000',
        game_x68000_demo_title: 'Emulator Sharp X68000',
        game_x68000_demo_desc: 'Jalankan komputer rumahan Sharp X68000 (16-bit, 1987) di peramban dengan WebX68k (port WebAssembly px68k-libretro, GPL-2.0), ditautkan langsung ke aplikasi web resmi. Menjalankan Human68k dengan disk sistem bawaan upstream; muat disk perangkat lunak .xdf, .d88 atau .img Anda sendiri di emulator.'
    },
    sl: {
        game_x68000_demo_desc: 'V brskalniku zaženite 16-bitni osebni računalnik Sharp X68000 (1987) z WebX68k (prenos px68k-libretro na WebAssembly, GPL-2.0), povezanim z uradno spletno aplikacijo. Zažene Human68k s sistemskim diskom iz projekta; lastne programske diske .xdf, .d88 ali .img naložite v emulatorju.'
    },
    so: {
        game_x68000_demo_desc: 'Ku socodka kombiyuutarka Sharp X68000 (16-bit, 1987) browser-kaaga adoo isticmaalaya WebX68k (dekedda WebAssembly ee px68k-libretro, GPL-2.0), oo si toos ah ugu xiran app-ka rasmiga ah. Waxay ku bilaabataa Human68k nidaamka disk ee mashruuca; ku shub diskaaga .xdf, .d88 ama .img gudaha emulator-ka.'
    }
};

const GOOGLE_CODE_MAP = { fil: 'tl', od: 'or' };
const MEMORY_CODE_MAP = { no: 'nb', fil: 'tl', od: 'or' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readEnglish() {
    const source = fs.readFileSync(enFile, 'utf8');
    const out = {};
    for (const key of KEYS) {
        const re = new RegExp('^\\s*"' + key + '":\\s*("(?:[^"\\\\]|\\\\.)*")', 'm');
        const m = source.match(re);
        if (!m) throw new Error('missing English key ' + key);
        out[key] = JSON.parse(m[1]);
    }
    return out;
}

function protect(text) {
    let out = text;
    const pairs = [];
    const tokens = [];
    TOKENS.forEach((token, i) => {
        if (!out.includes(token)) return;
        const placeholder = 'EWTVTOK' + i;
        out = out.split(token).join(placeholder);
        pairs.push([placeholder, token]);
        tokens.push(token);
    });
    return { text: out, pairs, tokens };
}

function restore(text, pairs) {
    let out = text;
    for (const [placeholder, token] of pairs.slice().sort((a, b) => b[0].length - a[0].length)) {
        const pattern = new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        out = out.replace(pattern, token);
    }
    return out;
}

function hasTokens(text, tokens) {
    return tokens.every((token) => text.includes(token));
}

function normalize(s) {
    return String(s).toLowerCase()
        .replace(/[.!?。！？…،،\s]+$/g, '')
        .replace(/\s+/g, ' ').trim();
}

function sliceJsonArray(raw, from) {
    let depth = 0, inString = false, escaped = false;
    for (let i = from; i < raw.length; i++) {
        const ch = raw[i];
        if (inString) {
            if (escaped) escaped = false;
            else if (ch === '\\') escaped = true;
            else if (ch === '"') inString = false;
            continue;
        }
        if (ch === '"') inString = true;
        else if (ch === '[') depth++;
        else if (ch === ']') {
            depth--;
            if (depth === 0) return raw.slice(from, i + 1);
        }
    }
    return null;
}

async function translateGoogle(text, code, attempt = 1) {
    const tl = GOOGLE_CODE_MAP[code] || code;
    const gtx = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' +
        encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text);
    // Direct gtx is preferred: r.jina.ai throttles heavily and sometimes drops
    // the reader body for longer URLs. Keep the reader as a fallback.
    try {
        const direct = await fetch(gtx, { signal: AbortSignal.timeout(15000) });
        if (direct.ok) {
            const raw = await direct.text();
            if (raw.trim().startsWith('[[')) {
                const data = JSON.parse(raw);
                const out = (data[0] || []).map((seg) => (seg && seg[0]) || '').join('').trim();
                if (out) return out;
            }
        }
    } catch (err) { /* fall through to reader */ }
    try {
        const res = await fetch('https://r.jina.ai/' + encodeURIComponent(gtx), {
            headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' },
            signal: AbortSignal.timeout(25000)
        });
        if (res.status === 429) throw new Error('reader 429');
        if (!res.ok) throw new Error('reader ' + res.status);
        const raw = await res.text();
        const at = raw.indexOf('[[[');
        if (at === -1) {
            console.log('  [reader body] ' + code + ': ' + raw.slice(0, 260).replace(/\s+/g, ' '));
            throw new Error('unexpected reader body');
        }
        const json = sliceJsonArray(raw, at);
        if (!json) throw new Error('unbalanced reader body');
        const data = JSON.parse(json);
        const out = (data[0] || []).map((seg) => (seg && seg[0]) || '').join('').trim();
        if (!out) throw new Error('empty translation');
        return out;
    } catch (err) {
        if (attempt >= 4) throw err;
        await sleep(2500 * attempt);
        return translateGoogle(text, code, attempt + 1);
    }
}

async function translateGoogleBatch(texts, code, attempt = 1) {
    try {
        const out = await translateGoogle(texts.join('\n'), code, 1);
        const parts = out.split('\n').map((s) => s.trim());
        if (parts.length !== texts.length) throw new Error('batch split into ' + parts.length + ' of ' + texts.length + ' lines');
        if (parts.some((p) => !p)) throw new Error('batch produced an empty line');
        return parts;
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(1500 * attempt);
        return translateGoogleBatch(texts, code, attempt + 1);
    }
}

// r.jina.ai drops the reader body when the encoded gateway URL gets too long,
// so keep each gtx request to four keys (~700 chars) and join the results.
async function translateKeys(texts, code) {
    const out = [];
    for (let i = 0; i < texts.length; i += 4) {
        const part = await translateGoogleBatch(texts.slice(i, i + 4), code);
        out.push.apply(out, part);
    }
    return out;
}

async function translateMyMemory(text, code, attempt = 1) {
    const pair = 'en|' + (MEMORY_CODE_MAP[code] || code);
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
        '&langpair=' + encodeURIComponent(pair);
    try {
        const res = await fetch(url, {
            headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' },
            signal: AbortSignal.timeout(15000)
        });
        if (res.status === 429) throw new Error('rate limited (429)');
        const body = await res.json();
        if (body.quotaFinished) throw new Error('quota finished');
        const out = body.responseData && body.responseData.translatedText;
        if (body.responseStatus !== 200 || !out) throw new Error('response ' + body.responseStatus);
        return String(out).trim();
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(600 * attempt);
        return translateMyMemory(text, code, attempt + 1);
    }
}


function stripKeys(source) {
    return source.split('\n').filter((line) => {
        const m = line.match(/^\s{4}"?([A-Za-z0-9_]+)"?:/);
        return !(m && KEYS.indexOf(m[1]) !== -1);
    }).join('\n')
        .replace(/,\s*\n\}\);\s*$/, '\n});')
        .replace(/\n\s*\n\}\);\s*$/, '\n});');
}

function appendKeys(source, pairs) {
    const at = source.lastIndexOf('\n});');
    if (at === -1) throw new Error('no closing "});"');
    const head = source.slice(0, at);
    const sep = head.endsWith(',') || head.endsWith('{') ? '' : ',';
    const lines = pairs.map(([k, v]) => '    "' + k + '": ' + JSON.stringify(v));
    return head + sep + '\n' + lines.join(',\n') + source.slice(at);
}

function fitBudget(source, values, en) {
    let result = appendKeys(source, KEYS.map((k) => [k, values[k]]));
    if (Buffer.byteLength(result) <= SIZE_BUDGET) return result;
    for (const key of KEYS.slice().reverse()) {
        if (key === 'game_x68000_page_title' || key === 'game_x68000_demo_title') continue;
        values[key] = en[key];
        result = appendKeys(source, KEYS.map((k) => [k, values[k]]));
        if (Buffer.byteLength(result) <= SIZE_BUDGET) break;
    }
    return result;
}

(async () => {
    const en = readEnglish();
    const files = fs.readdirSync(localesDir).filter((f) => f.endsWith('.js'))
        .map((f) => f.replace(/\.js$/, '')).sort();
    const targets = files.filter((code) => !only || only.has(code));
    const failures = [];
    const CONCURRENCY = Number(process.env.X68000_TRANSLATE_CONCURRENCY || 2);
    let cursor = 0;
    let filled = 0;

    async function worker() {
        while (cursor < targets.length) {
            const code = targets[cursor++];
            const file = path.join(localesDir, code + '.js');
            const source = stripKeys(fs.readFileSync(file, 'utf8'));
            let values;
            if (HAND[code]) {
                values = Object.assign({}, HAND[code]);
            } else {
                const prepared = KEYS.map((key) => protect(en[key]));
                const sent = prepared.map((p) => p.text);
                let translated;
                try {
                    translated = await translateKeys(sent, code);
                } catch (err) {
                    failures.push(code + ': ' + err.message);
                    console.log(code + ': FAILED ' + err.message);
                    continue;
                }
                values = {};
                const pinned = PINNED[code] || {};
                let fallbacks = 0;
                for (let i = 0; i < KEYS.length; i++) {
                    const key = KEYS[i];
                    if (pinned[key]) { values[key] = pinned[key]; continue; }
                    let value = restore(translated[i], prepared[i].pairs);
                    if (!hasTokens(value, prepared[i].tokens)) {
                        const missing = prepared[i].tokens.filter((t) => !value.includes(t));
                        failures.push(code + '.' + key + ': lost protected token ' + missing.join(','));
                        value = en[key];
                    }
                    if (key !== 'game_x68000_page_title' && key !== 'game_x68000_demo_title' &&
                        fallbacks < 2 && normalize(en[key]) === normalize(value)) {
                        fallbacks++;
                        try {
                            const alt = protect(await translateMyMemory(en[key], code));
                            const candidate = restore(alt.text, alt.pairs);
                            if (normalize(en[key]) !== normalize(candidate) && hasTokens(candidate, alt.tokens)) {
                                value = candidate;
                            }
                        } catch (err) {
                            failures.push(code + '.' + key + ' mymemory: ' + err.message);
                        }
                    }
                    values[key] = value;
                }
            }
            if (PINNED[code]) Object.assign(values, PINNED[code]);
            if (!dryRun) {
                const output = fitBudget(source, values, en);
                if (output !== appendKeys(source, KEYS.map((k) => [k, values[k]]))) {
                    console.log('  ' + code + ': shortened to fit the locale size budget');
                }
                fs.writeFileSync(file, output);
            }
            filled += KEYS.length;
            console.log((dryRun ? '[dry] ' : '') + code + ': ' + KEYS.length + '/' + KEYS.length +
                (failures.length ? ' (failures so far: ' + failures.length + ')' : ''));
            if (!HAND[code]) await sleep(1000);
        }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));
    console.log('\nvalues ' + (dryRun ? 'previewed' : 'written') + ': ' + filled);
    if (failures.length) {
        console.log('failures (' + failures.length + '):');
        failures.forEach((f) => console.log('  ' + f));
        process.exitCode = 1;
    }
})();

