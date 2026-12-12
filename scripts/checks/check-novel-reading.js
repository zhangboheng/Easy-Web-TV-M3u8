const fs = require('fs');

let failed = 0;
function check(cond, msg) {
    if (!cond) {
        failed++;
        console.log('FAIL ' + msg);
    }
}
function read(path) {
    return fs.readFileSync(path, 'utf8');
}

const html = read('catalogues/novelplay.html');
const js = read('js/novel.js');
const listHtml = read('routes/novel.html');
const listJs = read('js/tonovel.js');
const mangaListHtml = read('routes/manga.html');
const mangaListJs = read('js/tomanga.js');
const mangaPlayHtml = read('catalogues/mangaplay.html');
const mangaJs = read('js/manga.js');
const translations = read('js/translations.js');

const i1024 = html.indexOf('@media screen and (max-width: 1024px)');
const i768 = html.indexOf('@media screen and (max-width: 768px)');
const i480 = html.indexOf('@media screen and (max-width: 480px)');
const media1024 = i1024 >= 0 && i768 > i1024 ? html.slice(i1024, i768) : '';
const mobileCss = i768 >= 0 && i480 > i768 ? html.slice(i768, i480) : '';

check(/\.toolbar-left\s*\{[^}]*min-width:\s*0/.test(html),
    'toolbar-left must be shrinkable so the font button cannot be pushed off-screen');
check(/\.toolbar-title\s*\{[^}]*min-width:\s*0[\s\S]{0,120}flex:\s*1\s+1\s+auto/.test(html),
    'toolbar-title must ellipsize instead of growing to 400px');
check(/\.toolbar-right\s*\{[^}]*flex:\s*0\s+0\s+auto/.test(html),
    'toolbar-right must keep the font button visible');
check(/\.toolbar-title span\s*\{[^}]*text-overflow:\s*ellipsis/.test(html),
    'long chapter titles must show an ellipsis');

check(/--reader-nav-h:\s*0px/.test(html),
    'reader container must expose --reader-nav-h');
check(/\.reader-area\s*\{[^}]*padding:\s*30px 0 calc\(30px \+ var\(--reader-nav-h\)\)/.test(html),
    'reader area must reserve space for the fixed bottom nav');
check(/\.reader-nav\s*\{[^}]*left:\s*280px/.test(html),
    'reader nav left must match the 280px desktop sidebar');
check(/\.reader-nav\s*\{[^}]*left:\s*250px/.test(media1024),
    'reader nav left must match the 250px tablet sidebar');
check(/env\(safe-area-inset-bottom\)/.test(html),
    'reader nav must respect the iPhone safe area');
check(/function setReaderNavVisible\(visible\)[\s\S]{0,220}nav\.style\.display/.test(js),
    'novel.js must control reader nav visibility through a helper');
check(/setReaderNavVisible\(true\)/.test(js),
    'chapter load must show the bottom nav and resync its height');

check(/\.font-panel\s*\{[^}]*z-index:\s*320/.test(html),
    'font panel must sit above the mobile drawer');
check(/\.font-panel\s*\{[^}]*top:\s*calc\(var\(--player-toolbar-h\) \+ 10px\)/.test(html),
    'font panel must follow the actual toolbar height');
check(/\.font-panel[\s\S]{0,180}right:\s*10px/.test(mobileCss),
    'font panel must inset from the right edge on mobile');
check(/function closeMobileDrawer\(\)/.test(js) &&
    /closeMobileDrawer\(\);[\s\S]{0,220}fontPanel\.classList\.toggle\('show'\)/.test(js),
    'opening font settings must close the mobile drawer');
check(/if \(window\.innerWidth <= 768\) \{[\s\S]{0,260}sidebar\.classList\.toggle\('show-mobile'\)[\s\S]{0,260}toolbar\.classList\.remove\('hidden'\)/.test(js),
    'mobile drawer toggling must keep the toolbar visible');

check(/id="fullscreenBtn"/.test(html),
    'novel reader must expose a fullscreen/immersive button');
check(/reader-focus/.test(html) && /100dvh/.test(html),
    'novel reader must ship the in-page immersive fallback');
check(/function setupFullscreenButton\(\)/.test(js),
    'novel.js must wire the immersive reader button');
check(/function nativeFullscreenActive\(\)/.test(js) &&
      /function syncReaderFullscreenState\(\)/.test(js) &&
      /addEventListener\(eventName, syncReaderFullscreenState\)/.test(js),
    'novel fullscreen must add reader-focus for native fullscreen and restore it on fullscreenchange');
check(/if \(nativeFullscreenActive\(\)\)[\s\S]{0,320}exitFullscreen/.test(js),
    'novel fullscreen button must exit native fullscreen before the fallback');
check(/\.reader-container\.reader-focus \.reader-nav[\s\S]{0,160}z-index:\s*950/.test(html) &&
      !/\.reader-container\.reader-focus \.reader-nav[\s\S]{0,160}display:\s*none/.test(html),
    'novel immersive mode must keep chapter navigation visible');

check(/id="fullscreenBtn"/.test(mangaPlayHtml) && /reader-focus/.test(mangaPlayHtml),
    'manga reader must expose a fullscreen/immersive button');
check(/function nativeFullscreenActive\(\)/.test(mangaJs) &&
      /function syncReaderFullscreenState\(\)/.test(mangaJs) &&
      /addEventListener\(eventName, syncReaderFullscreenState\)/.test(mangaJs),
    'manga fullscreen must add reader-focus for native fullscreen and restore it on fullscreenchange');
check(/if \(nativeFullscreenActive\(\)\)[\s\S]{0,320}exitFullscreen/.test(mangaJs),
    'manga fullscreen button must exit native fullscreen before the fallback');
check(/\.reader-container\.reader-focus \.nav-buttons[\s\S]{0,160}z-index:\s*950/.test(mangaPlayHtml),
    'manga immersive mode must keep page/chapter navigation above the fullscreen reader');

check(/id="readingProgressFill"/.test(html) && /id="readingProgressText"/.test(html) &&
    /function syncReadingProgress\(\)/.test(js),
    'novel reader must show a chapter reading progress bar and percentage');
check(/if \(!area \|\| currentChapterIndex < 0\) return 0;/.test(js),
    'reading progress must stay at 0% before a chapter is opened');

check(/--reader-bg:/.test(html) && /data-reader-theme="sepia"/.test(html) &&
    /data-reader-theme="light"/.test(html) && /id="readerTheme"/.test(html),
    'novel reader must expose dark/sepia/light themes');
check(/id="lineSpacing"/.test(html) && /id="paragraphSpacing"/.test(html) &&
    /function updateReaderStyle\(\)/.test(js),
    'novel reader must expose line and paragraph spacing controls');
check(/PROGRESS_PREFIX\s*=\s*'novelProgress_'/.test(js) &&
    /function saveNovelProgress\(\)/.test(js) &&
    /function restoreChapterScroll\(url\)/.test(js),
    'scroll position memory must cover every novel source');
const restoreScrollBody = js.slice(js.indexOf('function restoreChapterScroll(url)'),
    js.indexOf('function findLocalNovelFile'));
check(!/LocalMediaCore\.getProgress/.test(restoreScrollBody),
    'chapter restore must use synchronous progress only, avoiding an async scroll race');
const restoreLocalBody = js.slice(js.indexOf('function restoreLocalNovelPosition'),
    js.indexOf('function getNovelBookKey'));
check(/getNovelProgressKey\(chapters\[index\]\.url\)/.test(restoreLocalBody) &&
      /localStorage\.setItem/.test(restoreLocalBody),
    'legacy LocalMediaCore progress must be migrated into the synchronous progress key');
check(/function setupSwipeNavigation\(\)/.test(js),
    'mobile reader must support horizontal swipe chapter navigation');
check(/function scrollActiveChapterIntoView\(\)/.test(js),
    'opening the chapter list must reveal the active chapter');
[
    'play_reading_progress', 'play_theme', 'play_theme_dark', 'play_theme_sepia',
    'play_theme_light', 'play_line_spacing', 'play_paragraph_spacing'
].forEach((key) => {
    check(new RegExp('\\b' + key + ':').test(translations),
        'translations.en must define ' + key);
});

check(/function htmlPayloadToText\(payload\)/.test(js) &&
    /htmlPayloadToText\(raw\)/.test(js),
    'rule content must preserve HTML block boundaries when converting to text');
check(/id="loadMoreIndicator"/.test(listHtml),
    'novel list must expose the pagination loading indicator');
check(/function clearNovelGrid\(\)[\s\S]{0,220}grid\.classList\.remove\('has-results'\)/.test(listJs),
    'clearing the novel grid must also reset the results state so fresh loads show a spinner');
check(/function showLoading\(show = true\)[\s\S]{0,620}grid\.children\.length === 0[\s\S]{0,320}Loading novels\.\.\./.test(listJs),
    'source/category/search reloads must show an in-grid loading spinner');
check(/function showLoading\(show = true\)[\s\S]{0,620}indicator\.style\.display = show && !showGridLoading/.test(listJs),
    'the bottom load-more indicator must only appear while appending a page');
check(/id="loadMoreIndicator"/.test(mangaListHtml),
    'manga list must expose the pagination loading indicator');
check(/function clearMangaGrid\(\)[\s\S]{0,220}grid\.classList\.remove\('has-results'\)/.test(mangaListJs),
    'clearing the manga grid must also reset the results state so fresh loads show a spinner');
check(/function showLoading\(show = true\)[\s\S]{0,620}grid\.children\.length === 0[\s\S]{0,320}Loading manga\.\.\./.test(mangaListJs),
    'manga source/category/search reloads must show an in-grid loading spinner');
check(/function showLoading\(show = true\)[\s\S]{0,620}indicator\.style\.display = show && !showGridLoading/.test(mangaListJs),
    'the manga bottom load-more indicator must only appear while appending a page');





if (failed) {
    console.log('novel reading check: FAILED (' + failed + ')');
    process.exit(1);
}
console.log('novel reading check: ALL OK');
