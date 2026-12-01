// Rewrite the 29 migrated game detail pairs to canonical game i18n keys.
// Usage: node scripts/tools/rewrite-game-i18n.js
// Idempotent: canonical keys are left alone, private tables/helpers are removed.
const fs = require('fs');
const path = require('path');
const { extractI18nTable } = require('../checks/lib-i18n.js');

const root = path.resolve(__dirname, '..', '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'scripts/checks/game-i18n-manifest.json'), 'utf8'));
const pairs = JSON.parse(fs.readFileSync(path.join(root, 'scripts/checks/i18n-pairs.json'), 'utf8'));
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const write = (rel, text) => fs.writeFileSync(path.join(root, rel), text, 'utf8');

function braceEnd(src, open) {
    let depth = 0;
    for (let i = open; i < src.length; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}' && --depth === 0) return i;
    }
    return -1;
}

function removeI18nTable(src) {
    const decl = /(?:^|\n)[ \t]*(?:var|let|const)[ \t]+i18n[ \t]*=[ \t]*\{/.exec(src);
    if (!decl) return src;
    const open = src.indexOf('{', decl.index);
    const end = braceEnd(src, open);
    if (end === -1) throw new Error('unterminated i18n table');
    let stop = end + 1;
    if (src[stop] === ';') stop++;
    if (src[stop] === '\r' && src[stop + 1] === '\n') stop += 2;
    else if (src[stop] === '\n') stop++;
    return src.slice(0, decl.index) + '\n' + src.slice(stop);
}

function removeFunction(src, name) {
    const re = new RegExp('(?:^|\\n)[ \\t]*function\\s+' + name + '\\s*\\(');
    let match;
    while ((match = re.exec(src)) !== null) {
        const open = src.indexOf('{', match.index);
        if (open === -1) break;
        const end = braceEnd(src, open);
        if (end === -1) throw new Error('unterminated function ' + name);
        let stop = end + 1;
        if (src[stop] === ';') stop++;
        while (src[stop] === '\r' || src[stop] === '\n') stop++;
        src = src.slice(0, match.index) + '\n' + src.slice(stop);
    }
    return src;
}

function rewriteJs(src, map, slug) {
    src = removeI18nTable(src);
    ['getLang', 't', 'applyI18n', 'applyTranslations'].forEach((name) => {
        src = removeFunction(src, name);
    });
    src = src.replace(/^[ \t]*var\s+currentLang\s*=.*\r?\n/gm, '');
    src = src.replace(/^[ \t]*if\s*\(!i18n\[currentLang\]\)[^\r\n]*\r?\n/gm, '');

    const unknown = new Set();
    src = src.replace(/data-i18n(?:-[a-z-]+)?=\\?["']([^"']+)\\?["']/g, (all, key) => {
        const canonical = map[key];
        if (!canonical) return all;
        return all.replace(key, canonical);
    });
    src = src.replace(/\bt\(\s*(['"])([^'"]+)\1\s*(?:,[^)]*)?\)/g, (all, quote, key) => {
        const canonical = map[key];
        if (!canonical) {
            unknown.add(key);
            return all;
        }
        return 't(' + quote + canonical + quote + ')';
    });

    // Dynamic copy that used to be assigned from t() now carries its canonical
    // key so game-i18n.js can repaint it after a language switch.
    src = src.replace(/(document\.title\s*=\s*)t\((['"])([^'"]+)\2\)/g,
        (all, prefix, quote, key) => {
            const canonical = map[key] || key;
            return 'gameI18nSetTitle(' + quote + canonical + quote + ')';
        });
    src = src.replace(/((?:\$|document\.getElementById\([^)]*\))[^=;\n]*?\.textContent\s*=\s*)t\((['"])([^'"]+)\2\)(?!\s*\+)/g,
        (all, prefix, quote, key) => {
            const canonical = map[key] || key;
            return 'gameI18nSetText(' + prefix.replace(/\.textContent\s*=\s*$/, ', ') + quote + canonical + quote + ')';
        });

    if (unknown.size) {
        console.log('WARN ' + slug + ' unmapped JS keys: ' + [...unknown].join(', '));
    }
    return src;
}

function rewriteHtml(html, map) {
    const unknown = new Set();
    const out = html.replace(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g, (all, key) => {
        const canonical = map[key];
        if (!canonical) {
            unknown.add(key);
            return all;
        }
        return all.replace(key, canonical);
    });
    if (unknown.size) {
        console.log('WARN unmapped HTML keys: ' + [...unknown].join(', '));
    }
    return out;
}

function scriptTag(name) {
    return '<script src="../js/' + name + '"></script>';
}

function ensureStack(html) {
    const stack = ['translations.js', 'game-translations.js', 'translator.js', 'game-i18n.js'];
    if (html.indexOf('js/game-translations.js') !== -1 && html.indexOf('js/game-i18n.js') !== -1) {
        return html;
    }
    if (html.indexOf('js/translations.js') === -1) {
        const insertion = stack.map(scriptTag).join('\n    ') + '\n    ';
        const idx = html.indexOf('<script');
        return idx === -1
            ? html.replace('</body>', '    ' + insertion + '</body>')
            : html.slice(0, idx) + insertion + html.slice(idx);
    }
    if (html.indexOf('js/game-translations.js') === -1) {
        html = html.replace(/(<script src="\.\.\/js\/translations\.js"><\/script>)/,
            '$1\n    ' + scriptTag('game-translations.js'));
    }
    if (html.indexOf('js/translator.js') === -1) {
        html = html.replace(/(<script src="\.\.\/js\/game-translations\.js"><\/script>)/,
            '$1\n    ' + scriptTag('translator.js'));
    }
    if (html.indexOf('js/game-i18n.js') === -1) {
        html = html.replace(/(<script src="\.\.\/js\/translator\.js"><\/script>)/,
            '$1\n    ' + scriptTag('game-i18n.js'));
    }
    return html;
}

let changed = 0;
pairs.forEach(([jsRel, htmlRel]) => {
    const entry = manifest.pages.find((p) => p.js === jsRel);
    if (!entry) throw new Error('no manifest entry for ' + jsRel);
    // Validate against the ORIGINAL private table before rewriting it.
    const original = read(jsRel);
    const table = extractI18nTable(original);
    const map = entry.keys;
    if (table) {
        Object.keys(table.en).forEach((key) => {
            if (!map[key]) throw new Error(jsRel + ' has unmapped key ' + key);
        });
    }

    const nextJs = rewriteJs(original, map, entry.slug);
    const nextHtml = ensureStack(rewriteHtml(read(htmlRel), map));
    if (nextJs !== original) write(jsRel, nextJs);
    if (nextHtml !== read(htmlRel)) write(htmlRel, nextHtml);
    changed++;
});

const gameplay = 'catalogues/gameplay.html';
const nextGameplay = ensureStack(read(gameplay));
if (nextGameplay !== read(gameplay)) write(gameplay, nextGameplay);

console.log('rewrote ' + changed + ' game detail pairs + ' + gameplay);

