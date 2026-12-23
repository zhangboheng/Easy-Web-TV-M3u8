// Backfill the GameCube (gamecube-webgpu / Dolphin WASM) game strings with
// real machine translations, following scripts/tools/translate-game-neogeo.js.
// Uses Google's public gtx endpoint directly (r.jina.ai as fallback).
//
// Usage:
//   node scripts/tools/translate-game-gamecube.js --dry-run
//   node scripts/tools/translate-game-gamecube.js --only=af,sq
//   node scripts/tools/translate-game-gamecube.js            # write all locales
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
    'game_gamecube_page_title', 'game_gamecube_demo_title',
    'game_gamecube_demo_desc', 'game_gamecube_demo_hint',
    'game_gamecube_loading', 'game_gamecube_controls_hint1',
    'game_gamecube_controls_hint2', 'game_gamecube_about_hint'
];

// Hand-written by the team; machine translation is skipped for these locales.
const HAND = {
    'zh-CN': {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'GameCube 模拟器',
        game_gamecube_demo_desc: '使用 gamecube-webgpu（Dolphin 的 WebAssembly 移植版，GPL-2.0-or-later，热链至官方网页应用）在浏览器中运行 GameCube 游戏。PowerPC 到 WASM 的转译器与 WebGPU 渲染均在本地运行。',
        game_gamecube_demo_hint: '不内置 ROM、BIOS 或商业游戏。上游提供 3 款免费自制游戏，也可在本地打开自己的光盘镜像；文件仅在浏览器中读取，绝不上传。请使用“在新标签页中打开”链接体验独立完整版。',
        game_gamecube_loading: '正在启动 gamecube-webgpu，请稍候...',
        game_gamecube_controls_hint1: '选择内置自制游戏，或打开自己的 .iso、.rvz、.gcm 或 .dol/.elf 文件，然后按电源键启动',
        game_gamecube_controls_hint2: '点击游戏画面获取键盘焦点；按键、手柄和屏幕触控按键均可在模拟器内设置',
        game_gamecube_about_hint: 'GameCube：任天堂 2001-2007 年的家用主机。由 gamecube-webgpu（Dolphin WebAssembly 移植版，GPL-2.0-or-later）提供模拟，通过热链嵌入。需要支持 WebGPU、WebAssembly 线程和 SharedArrayBuffer 的桌面 Chrome/Edge；不支持 Wii 光盘。与任天堂无关联。'
    },
    ja: {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'GameCube エミュレーター',
        game_gamecube_demo_desc: 'gamecube-webgpu（Dolphin の WebAssembly 移植版、GPL-2.0-or-later、公式 Web アプリへホットリンク）で GameCube ゲームをブラウザーで実行します。PowerPC→WASM 変換と WebGPU 描画はローカルで動作します。',
        game_gamecube_demo_hint: 'ROM、BIOS、市販ゲームは同梱していません。上流提供の無料 homebrew 3 本、または手持ちのディスクイメージをローカルで開けます。ファイルはブラウザー内で読み込まれアップロードされません。単体版は「新しいタブで開く」からどうぞ。',
        game_gamecube_loading: 'gamecube-webgpu を起動しています...',
        game_gamecube_controls_hint1: '内蔵 homebrew を選ぶか、手持ちの .iso、.rvz、.gcm、.dol/.elf ファイルを開き、電源ボタンで起動します',
        game_gamecube_controls_hint2: '画面をクリックしてキーボード入力を有効にします。キー設定、ゲームパッド、画面タッチ操作はエミュレーター内で設定できます',
        game_gamecube_about_hint: 'GameCube：任天堂の据え置きゲーム機（2001-2007）。gamecube-webgpu（Dolphin の WebAssembly 移植版、GPL-2.0-or-later）によるホットリンク嵌入です。WebGPU・WebAssembly スレッド・SharedArrayBuffer 対応のデスクトップ Chrome/Edge が必要です。Wii ディスクは非対応。任天堂とは無関係です。'
    },
    ko: {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'GameCube 에뮬레이터',
        game_gamecube_demo_desc: 'gamecube-webgpu(Dolphin의 WebAssembly 이식판, GPL-2.0-or-later, 공식 웹 앱 핫링크)로 브라우저에서 GameCube 게임을 실행합니다. PowerPC→WASM 변환과 WebGPU 렌더링은 로컬에서 수행됩니다.',
        game_gamecube_demo_hint: 'ROM, BIOS, 상용 게임은 포함되지 않습니다. 업스트림 무료 홈브루 3개를 선택하거나 합법적으로 확보한 디스크 이미지를 로컬에서 열 수 있으며 파일은 업로드되지 않습니다. 독립 실행판은 “새 탭에서 열기” 링크를 사용하세요.',
        game_gamecube_loading: 'gamecube-webgpu 시작 중...',
        game_gamecube_controls_hint1: '내장 홈브루를 선택하거나 직접 .iso, .rvz, .gcm, .dol/.elf 파일을 연 뒤 전원 버튼으로 부팅하세요',
        game_gamecube_controls_hint2: '게임 화면을 클릭해 키보드 포커스를 맞추세요. 키 매핑, 게임패드, 화면 터치 컨트롤은 에뮬레이터 내부에서 설정할 수 있습니다',
        game_gamecube_about_hint: 'GameCube: 닌텐도의 가정용 콘솔(2001-2007). gamecube-webgpu(Dolphin WebAssembly 이식판, GPL-2.0-or-later)를 핫링크로 내장합니다. WebGPU, WebAssembly 스레드, SharedArrayBuffer를 지원하는 데스크톱 Chrome/Edge가 필요하며 Wii 디스크는 지원하지 않습니다. 닌텐도와 무관합니다.'
    },
    fr: {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'Émulateur GameCube',
        game_gamecube_demo_desc: 'Exécutez des jeux GameCube dans votre navigateur avec gamecube-webgpu (port WebAssembly de Dolphin, GPL-2.0-or-later, lié en hotlink à l’application web officielle). Le traducteur PowerPC→WASM et le rendu WebGPU s’exécutent localement.',
        game_gamecube_demo_hint: 'Aucun ROM, BIOS ni jeu commercial n’est inclus. Trois homebrew gratuits proviennent de l’amont, ou ouvrez votre propre image disque localement ; les fichiers restent dans le navigateur et ne sont jamais envoyés. Utilisez le lien « Ouvrir dans un nouvel onglet » pour l’application autonome.',
        game_gamecube_loading: 'Démarrage de gamecube-webgpu, veuillez patienter...',
        game_gamecube_controls_hint1: 'Choisissez un homebrew intégré ou ouvrez votre propre fichier .iso, .rvz, .gcm ou .dol/.elf, puis appuyez sur le bouton d’alimentation',
        game_gamecube_controls_hint2: 'Cliquez sur l’écran du jeu pour activer le clavier ; touches, manette et commandes tactiles se configurent dans l’émulateur',
        game_gamecube_about_hint: 'GameCube : console de salon de Nintendo (2001-2007). Émulation via gamecube-webgpu (port Dolphin WebAssembly, GPL-2.0-or-later), intégrée par hotlink. Nécessite Chrome/Edge de bureau avec WebGPU, threads WebAssembly et SharedArrayBuffer ; les disques Wii ne sont pas pris en charge. Sans lien avec Nintendo.'
    },
    de: {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'GameCube-Emulator',
        game_gamecube_demo_desc: 'Spielen Sie GameCube-Spiele im Browser mit gamecube-webgpu (einem Dolphin-WebAssembly-Port, GPL-2.0-or-later, per Hotlink zur offiziellen Web-App). PowerPC→WASM-Übersetzung und WebGPU-Rendering laufen lokal.',
        game_gamecube_demo_hint: 'Keine ROMs, BIOS oder kommerziellen Spiele gebündelt. Drei kostenlose Homebrew-Titel stammen vom Upstream, oder öffnen Sie Ihr eigenes Disc-Image lokal; Dateien werden nur im Browser gelesen und nie hochgeladen. Für die eigenständige App den Link „In neuem Tab öffnen“ nutzen.',
        game_gamecube_loading: 'gamecube-webgpu wird gestartet, bitte warten...',
        game_gamecube_controls_hint1: 'Wählen Sie ein integriertes Homebrew-Spiel oder öffnen Sie Ihre eigene .iso-, .rvz-, .gcm- oder .dol/.elf-Datei und drücken Sie den Einschaltknopf',
        game_gamecube_controls_hint2: 'Klicken Sie auf den Spielbildschirm für Tastaturfokus; Tastenbelegung, Gamepad und Touch-Steuerung lassen sich im Emulator konfigurieren',
        game_gamecube_about_hint: 'GameCube: Nintendos Heimkonsole (2001-2007). Emulation über gamecube-webgpu (Dolphin-WebAssembly-Port, GPL-2.0-or-later), per Hotlink eingebunden. Erfordert Desktop-Chrome/Edge mit WebGPU, WebAssembly-Threads und SharedArrayBuffer; Wii-Discs werden nicht unterstützt. Nicht mit Nintendo verbunden.'
    },
    es: {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'Emulador de GameCube',
        game_gamecube_demo_desc: 'Ejecuta juegos de GameCube en tu navegador con gamecube-webgpu (un port de Dolphin a WebAssembly, GPL-2.0-or-later, enlazado en caliente a la aplicación web oficial). El traductor PowerPC→WASM y el renderizado WebGPU se ejecutan localmente.',
        game_gamecube_demo_hint: 'No se incluyen ROM, BIOS ni juegos comerciales. El proyecto original ofrece tres títulos homebrew gratuitos, o abre tu propia imagen de disco localmente; los archivos se leen en el navegador y nunca se suben. Usa el enlace «Abrir en una pestaña nueva» para la aplicación independiente.',
        game_gamecube_loading: 'Iniciando gamecube-webgpu, espera...',
        game_gamecube_controls_hint1: 'Elige un homebrew integrado o abre tu propio archivo .iso, .rvz, .gcm o .dol/.elf y pulsa el botón de encendido',
        game_gamecube_controls_hint2: 'Haz clic en la pantalla del juego para enfocar el teclado; teclas, mando y controles táctiles se configuran dentro del emulador',
        game_gamecube_about_hint: 'GameCube: consola de sobremesa de Nintendo (2001-2007). Emulación mediante gamecube-webgpu (port WebAssembly de Dolphin, GPL-2.0-or-later), integrada por hotlink. Requiere Chrome/Edge de escritorio con WebGPU, hilos WebAssembly y SharedArrayBuffer; no admite discos de Wii. Sin afiliación con Nintendo.'
    },
    ru: {
        game_gamecube_page_title: 'GameCube',
        game_gamecube_demo_title: 'Эмулятор GameCube',
        game_gamecube_demo_desc: 'Запускайте игры GameCube в браузере с помощью gamecube-webgpu (порт Dolphin на WebAssembly, GPL-2.0-or-later, подключён по горячей ссылке к официальному веб-приложению). Трансляция PowerPC→WASM и рендеринг WebGPU работают локально.',
        game_gamecube_demo_hint: 'ROM, BIOS и коммерческие игры не включены. В проекте есть три бесплатных homebrew, либо откройте собственный образ диска локально: файлы читаются в браузере и никуда не загружаются. Для отдельного приложения используйте ссылку «Открыть в новой вкладке».',
        game_gamecube_loading: 'Запуск gamecube-webgpu, подождите...',
        game_gamecube_controls_hint1: 'Выберите встроенную homebrew-игру или откройте свой файл .iso, .rvz, .gcm либо .dol/.elf и нажмите кнопку питания',
        game_gamecube_controls_hint2: 'Нажмите на экран игры для ввода с клавиатуры; клавиши, геймпад и сенсорное управление настраиваются внутри эмулятора',
        game_gamecube_about_hint: 'GameCube: домашняя консоль Nintendo (2001-2007). Эмуляция через gamecube-webgpu (порт Dolphin на WebAssembly, GPL-2.0-or-later), подключённый по горячей ссылке. Требуется настольный Chrome/Edge с WebGPU, потоками WebAssembly и SharedArrayBuffer; диски Wii не поддерживаются. Не связано с Nintendo.'
    }
};

const TOKENS = [
    'GPL-2.0-or-later', 'gamecube-webgpu', 'SharedArrayBuffer',
    'WebAssembly', 'Chrome/Edge', 'PowerPC', 'WebGPU', 'Dolphin',
    'Nintendo', 'GameCube', 'Wii', 'BIOS', 'ROM',
    '.iso', '.rvz', '.gcm', '.dol', '.elf'
].sort((a, b) => b.length - a.length);

// Google echoes English "GameCube Emulator" for these low-resource locales.
const PINNED = {
    af: { game_gamecube_demo_title: 'GameCube-emulator' },
    am: { game_gamecube_demo_title: 'የ GameCube ኢሙሌተር' },
    bs: { game_gamecube_demo_title: 'Emulator za GameCube' },
    fil: { game_gamecube_demo_title: 'Emulator ng GameCube' },
    fy: { game_gamecube_demo_title: 'GameCube-emulator' },
    ha: { game_gamecube_demo_title: 'Emulator na GameCube' },
    id: {
        game_gamecube_demo_title: 'Emulator GameCube',
        game_gamecube_about_hint: 'GameCube: konsol rumah Nintendo (2001-2007). Emulasi melalui gamecube-webgpu (port Dolphin WebAssembly, GPL-2.0-or-later), hot-linked. Membutuhkan Chrome/Edge desktop dengan WebGPU, thread WebAssembly dan SharedArrayBuffer; cakram Wii tidak didukung. Tidak berafiliasi dengan Nintendo.'
    },
    la: { game_gamecube_demo_title: 'Aemulator GameCube' },
    lo: { game_gamecube_demo_title: 'ເຄື່ອງຈຳລອງ GameCube' },
    sn: { game_gamecube_demo_title: 'Emulator yeGameCube' },
    so: { game_gamecube_demo_title: 'Emulator-ka GameCube' },
    sr: {
        game_gamecube_demo_title: 'Емулатор за GameCube',
        game_gamecube_demo_desc: 'Покрените GameCube игре у прегледачу помоћу gamecube-webgpu (Dolphin WebAssembly порт, GPL-2.0-or-later, преко директне везе ка званичној веб апликацији). Преводилац PowerPC→WASM и WebGPU приказ раде локално.',
        game_gamecube_demo_hint: 'Нису укључени ROM, BIOS ни комерцијалне игре. Три бесплатне homebrew игре долазе од пројекта, или локално отворите сопствени диск-имиџ; датотеке се читају у прегледачу и никада се не отпремају. За самосталну апликацију користите везу „Отвори у новој картици“.',
        game_gamecube_loading: 'Покретање gamecube-webgpu, сачекајте...',
        game_gamecube_controls_hint1: 'Изаберите уграђену homebrew игру или отворите сопствени .iso, .rvz, .gcm или .dol/.elf фајл, па притисните дугме за паљење',
        game_gamecube_about_hint: 'GameCube: Nintendo кућна конзола (2001-2007). Емулација преко gamecube-webgpu (Dolphin WebAssembly порт, GPL-2.0-or-later), преко директне везе. Захтева десктоп Chrome/Edge са WebGPU, WebAssembly нити и SharedArrayBuffer; Wii дискови нису подржани. Није повезано са Nintendo.'
    },
    st: { game_gamecube_demo_title: 'Emulator ea GameCube' },
    sv: { game_gamecube_demo_title: 'GameCube-emulator' },
    tt: {
        game_gamecube_demo_title: 'GameCube эмуляторы',
        game_gamecube_about_hint: 'GameCube: Nintendoның өй консоле (2001-2007). Эмуляция gamecube-webgpu (Dolphin WebAssembly порты, GPL-2.0-or-later) аша, hot-link белән. WebGPU, WebAssembly потоклары һәм SharedArrayBuffer булган өстәл Chrome/Edge кирәк; Wii дисклары хупланмый. Nintendo белән бәйле түгел.'
    },
    ug: { game_gamecube_demo_title: 'GameCube ئېمۇلياتورى' },
    vi: {
        game_gamecube_about_hint: 'GameCube: Máy chơi game gia đình của Nintendo (2001-2007). Giả lập qua gamecube-webgpu (cổng Dolphin WebAssembly, GPL-2.0-or-later), được liên kết nóng. Yêu cầu Chrome/Edge trên máy tính có WebGPU, luồng WebAssembly và SharedArrayBuffer; không hỗ trợ đĩa Wii. Không liên kết với Nintendo.'
    },
    xh: { game_gamecube_demo_title: 'I-Emulator yeGameCube' }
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
        if (key === 'game_gamecube_page_title' || key === 'game_gamecube_demo_title') continue;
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
    const CONCURRENCY = Number(process.env.GC_TRANSLATE_CONCURRENCY || 2);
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
                let fallbacks = 0;
                for (let i = 0; i < KEYS.length; i++) {
                    const key = KEYS[i];
                    let value = restore(translated[i], prepared[i].pairs);
                    if (!hasTokens(value, prepared[i].tokens)) {
                        const missing = prepared[i].tokens.filter((t) => !value.includes(t));
                        failures.push(code + '.' + key + ': lost protected token ' + missing.join(','));
                        value = en[key];
                    }
                    if (key !== 'game_gamecube_page_title' && key !== 'game_gamecube_demo_title' &&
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

