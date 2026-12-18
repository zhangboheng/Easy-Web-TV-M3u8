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
check(!html.includes('id="galleryBackBtn"'),
    'the header gallery back button must be removed; the bottom button is the only return');
check(!/galleryBackBtn/.test(js),
    'no galleryBackBtn references should remain in manga.js');

// Page-number jumping and a convenient return to the all-pages view.
check(/\.page-jump'\)[\s\S]{0,80}style\.display = 'none'/.test(js),
    'the all-pages view must hide the page-jump controls');
check(/\.page-jump'\)[\s\S]{0,80}style\.display = ''/.test(js),
    'single-page mode must show the page-jump controls');
check(/class="page-jump"[^>]*style="display: none;"/.test(html),
    'page-jump must start hidden before a chapter is opened');
check(/type="number"[^>]*id="pageInput"|id="pageInput"[^>]*type="number"/.test(html),
    'the page indicator must expose a numeric input for direct jumps');
check(/id="pageStepUp"/.test(html) && /id="pageStepDown"/.test(html),
    'page jump must have themed increment/decrement buttons');
check(/::-webkit-inner-spin-button/.test(html) && /-webkit-appearance:\s*none/.test(html),
    'native number spinner must be hidden in favour of themed controls');
check(/pageStepUp[\s\S]{0,400}openPage\(currentPageIndex \+ 1\)/.test(js) &&
      /pageStepDown[\s\S]{0,400}openPage\(currentPageIndex - 1\)/.test(js),
    'themed step buttons must move through the bounds-checked openPage()');
check(/stepUp\.disabled = currentPageIndex >= currentPages\.length - 1/.test(js) &&
      /stepDown\.disabled = currentPageIndex === 0/.test(js),
    'themed step buttons must disable at page boundaries');
check(/pageInput\.value = currentPageIndex \+ 1/.test(js),
    'an invalid page number must restore the current page in the input');
check(/Number\(pageInput\.value\)/.test(js) && /openPage\([^)]*-\s*1\)/.test(js),
    'entering a page number must jump through the bounds-checked openPage()');
check(/pageInput\.addEventListener\('(change|input)'/.test(js),
    'a committed page number must trigger the jump');
check(/id="allPagesBtn"[\s\S]{0,120}fa-th/.test(html) &&
      /allPagesBtn[\s\S]{0,200}showAllPages/.test(js),
    'the bottom bar must include a one-click return to all pages');
check(/\(e\.key === 'g' \|\| e\.key === 'G'\)[^)]*!e\.ctrlKey[^)]*!e\.metaKey[^)]*!e\.altKey/.test(js),
    'pressing G must focus the page input without hijacking browser Ctrl/Cmd/Alt+G');
check(/inField[\s\S]{0,120}(INPUT|TEXTAREA)/.test(js),
    'arrow-key page navigation must not fire while typing in a field');
check(!/\.reader-wrapper\.gallery-mode/.test(html) &&
      /\.manga-page\s*\{[\s\S]{0,240}max-height:\s*calc\(100vh - 100px\)/.test(html),
    'the all-pages view must keep full-size vertically scrolling images');

// Enter must jump exactly once: blur() already fires the change handler.
const enterBlock = (js.match(/pageInput\.addEventListener\('keydown'[\s\S]{0,300}?\}\);/) || [''])[0];
check(/e\.key === 'Enter'/.test(enterBlock) &&
      /e\.preventDefault\(\)/.test(enterBlock) &&
      /pageInput\.blur\(\)/.test(enterBlock) &&
      !/jumpToEnteredPage/.test(enterBlock),
    'Enter must only blur the page input; the change handler performs the single jump');

// New controls must use shared i18n titles, not hardcoded English.
check(/id="pageInput"[^>]*data-i18n-title="reader_jump_page"/.test(html),
    'page jump input must use a shared i18n title');
check(/id="pageStepUp"[^>]*data-i18n-title="play_next_page"/.test(html) &&
      /id="pageStepDown"[^>]*data-i18n-title="play_prev_page"/.test(html),
    'page step buttons must reuse the shared page i18n titles');
check(/id="allPagesBtn"[^>]*data-i18n-title="aria_back"/.test(html),
    'all-pages button must reuse the shared back i18n title');
const enSrc = read('js/translations.js');
check(/reader_jump_page:/.test(enSrc) && /tv_play_all:/.test(enSrc) && /tv_play_group:/.test(enSrc),
    'new UI copy must exist in the shared en dictionary');

console.log('manga reader check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
process.exit(failed ? 1 : 0);
