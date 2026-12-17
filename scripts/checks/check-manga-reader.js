// Manga reader all-pages/single-page behaviour check (run with node).
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const js = read('js/manga.js');
const html = read('catalogues/mangaplay.html');
let failed = 0;
function check(ok, msg) { if (!ok) { failed++; console.log('FAIL ' + msg); } }

check(/let isScrollMode = true/.test(js) && !/isGalleryMode|gallery-mode/.test(js),
    'manga.js must keep the original all-pages scroll mode, not a tiled gallery');
check(/data-page-index="\$\{index\}"/.test(js),
    'all-pages images must carry their page index');
check(/function openPage\(index\)/.test(js) &&
      /currentPageIndex = Math\.max\(0, Math\.min\(currentPages\.length - 1, Math\.floor\(page\)\)\)/.test(js),
    'opening an image must select that exact page index');
check(/function showAllPages\(\)/.test(js) && /addEventListener\('click', showAllPages\)/.test(js),
    'a single page must be able to return to the all-pages view');
check(/if \(isScrollMode\) return;[\s\S]{0,160}manga-page\[data-page-index\]/.test(js),
    'reader tap-to-navigate must not steal all-pages image clicks');
check(/if \(e\.type === 'keydown'\) e\.preventDefault\(\)/.test(js),
    'keyboard page open must prevent Space from scrolling the chapter');
check(/currentRule\.pages\.content\.unscramble === 'gigaviewer-tile-4x4'[\s\S]{0,160}unscrambleGigaviewerPages\(currentPages\)/.test(js) &&
      /function unscrambleGigaviewerPages\(/.test(js) &&
      /RuleEngine\.gigaviewerTilePlan\(img\.naturalWidth, img\.naturalHeight\)/.test(js) &&
      /pdfObjectUrls\.push\(url\)/.test(js),
    'GigaViewer unscramble must be rule-driven, size-checked and clean up its blob URLs');

check(/isScrollMode = true;[\s\S]{0,80}displayPages\(\)/.test(js),
    'chapter changes must reopen the all-pages view');
check(html.includes('id="galleryBackBtn"') && /id="galleryBackBtn"[\s\S]{0,120}data-i18n-title="aria_back"/.test(html),
    'the back button must use an existing i18n title');
check(!/\.reader-wrapper\.gallery-mode/.test(html) &&
      /\.manga-page\s*\{[\s\S]{0,240}max-height:\s*calc\(100vh - 100px\)/.test(html),
    'the all-pages view must keep full-size vertically scrolling images');

console.log('manga reader check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
