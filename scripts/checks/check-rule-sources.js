// Rule source checks (run with node)
// Usage: node scripts/checks/check-rule-sources.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
let failed = 0;
function check(cond, msg) {
    if (!cond) { failed++; console.log('FAIL ' + msg); }
}

// Minimal localStorage stub before loading the browser globals.
const store = {};
global.window = {
    localStorage: {
        getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
        setItem: (k, v) => { store[k] = String(v); },
        removeItem: (k) => { delete store[k]; }
    }
};
const RuleSources = require(path.join(root, 'js', 'rule-sources.js'));
const RuleEngine = require(path.join(root, 'js', 'rule-engine.js'));

const good = {
    id: 'demo',
    name: 'Demo site',
    kind: 'comic',
    baseUrl: 'https://example.com',
    pages: {
        list: {
            url: 'https://example.com/list/{page:1}',
            item: '.post',
            fields: {
                id: { selector: 'h2 a', function: 'attr', param: 'href', regex: '/(\\d+)\\.html', replacement: '$1' },
                title: { selector: 'h2 a', function: 'text' },
                url: { selector: 'h2 a', function: 'attr', param: 'href', absoluteUrl: true }
            }
        }
    }
};

let result = RuleSources.validate(good);
check(result.ok, 'valid rule config should pass: ' + result.errors.join('; '));
check(RuleEngine.fill(good.pages.list.url, { page: 3 }) === 'https://example.com/list/3',
    'page placeholder must be resolved');
check(RuleEngine.fill('/detail/{pageOffset:200}', { page: 1 }) === '/detail/0' &&
      RuleEngine.fill('/detail/{pageOffset:200}', { page: 2 }) === '/detail/200' &&
      RuleEngine.fill('/detail/{pageOffset:200}', { page: 3 }) === '/detail/400',
    'pageOffset placeholder must convert page numbers into item offsets');
check(RuleEngine.fill('https://example.com/comic/{idCode:}/{cidCode}/{keyword:}',
    { idCode: 'a/b', cidCode: '12', keyword: 'one two' }) ===
    'https://example.com/comic/a%2Fb/12/one%20two',
    'id/cid/keyword placeholders must accept both {name} and {name:}');
check(RuleEngine.fill('https://example.com/article/{idCode}', { idCode: 'https://69story.com/article/3130-a.html' }) ===
    'https://69story.com/article/3130-a.html',
    'encoded full-URL ids must not produce a double URL');
check(RuleEngine.fill('{idCode}', { idCode: 'https://69story.com/article/3130-a.html' }) ===
    'https://69story.com/article/3130-a.html',
    'encoded whole-URL placeholder must recover the embedded absolute URL');
check(RuleEngine.absolute('/cover.jpg', 'https://example.com/list/1') === 'https://example.com/cover.jpg',
    'relative URL must resolve against baseUrl');
check(RuleEngine.absolute('javascript:alert(1)', 'https://example.com') === '',
    'javascript URL must be rejected');

const fakeNode = {
    textContent: 'A title',
    innerHTML: '<b>A title</b>',
    getAttribute: (name) => (name === 'href' ? '/post/123.html' : ''),
    querySelector: (sel) => (sel === 'h2 a' ? {
        textContent: 'A title',
        getAttribute: (name) => (name === 'href' ? '/post/123.html' : '')
    } : null)
};
const idField = result.rule.pages.list.fields.id;
check(RuleEngine.extract(fakeNode, idField, result.rule) === '123',
    'attr + regex + replacement must extract the canonical id');
check(RuleEngine.extract(fakeNode, result.rule.pages.list.fields.title, result.rule) === 'A title',
    'text extractor must work');
check(RuleEngine.extract(fakeNode, result.rule.pages.list.fields.url, result.rule) === 'https://example.com/post/123.html',
    'absoluteUrl must resolve extracted links');

const bad = JSON.parse(JSON.stringify(good));
bad.pages.list.fields.id.function = 'eval';
bad.pages.list.item = '';
result = RuleSources.validate(bad);
check(!result.ok && result.errors.some((e) => e.indexOf('unsupported function') !== -1),
    'unknown extractor function must be rejected');
check(result.errors.some((e) => e.indexOf('item: selector is required') !== -1),
    'empty item selector must be rejected');

result = RuleSources.add(good);
check(result.ok, 'add should persist a valid rule');
check(RuleSources.list().length === 1 + RuleSources.BUILTIN_RULES.length,
    'list should return the built-in rule plus the saved rule');
check(RuleSources.get('demo').name === 'Demo site', 'get should return the saved rule');
check(RuleSources.get('ikunzy') && RuleSources.get('ikunzy').enabled === false,
    'shipped rule source must be listed but disabled by default');
check(RuleSources.getEnabled('video').length === 0,
    'disabled shipped rule source must not be enabled by default');
RuleSources.setEnabled('ikunzy', true);
check(RuleSources.get('ikunzy').enabled === true, 'user can enable the shipped rule source');
check(RuleSources.getEnabled('video').length === 1 && RuleSources.getEnabled('video')[0].id === 'ikunzy',
    'enabled shipped rule source must become visible');
RuleSources.setEnabled('ikunzy', false);
check(RuleSources.getEnabled('video').length === 0,
    'disabling the shipped rule source must hide it again');
RuleSources.remove('ikunzy');
check(RuleSources.get('ikunzy') === null, 'user can delete the shipped rule source');
check(RuleSources.get('baozimh') && RuleSources.get('baozimh').enabled === false,
    'shipped comic rule source must be listed but disabled by default');
const baozimhRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'baozimh'; });
const baozimhValidated = RuleSources.validate(baozimhRule);
check(baozimhValidated.ok,
    'shipped baozimh rule must validate: ' + baozimhValidated.errors.join('; '));
const ikunzyRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'ikunzy'; });
const ikunzyValidated = RuleSources.validate(ikunzyRule);
check(ikunzyValidated.ok,
    'shipped ikunzy rule must validate: ' + ikunzyValidated.errors.join('; '));
const picaRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'pica177'; });
check(picaRule && picaRule.enabled === false && picaRule.adult === true && picaRule.kind === 'comic',
    'shipped 177pica rule must be an adult manga source that is disabled by default');
const picaValidated = RuleSources.validate(picaRule);
check(picaValidated.ok,
    'shipped 177pica rule must validate: ' + picaValidated.errors.join('; '));
check(picaRule.pages.content && picaRule.pages.content.url.indexOf('{page:1}') !== -1,
    'shipped 177pica rule must define a paginated content page');
check(picaRule.pages.list.item === 'article.post' &&
      /entry-title/.test(picaRule.pages.list.fields.title.selector) &&
      /gp-grid-cover/.test(picaRule.pages.list.fields.cover.selector) &&
      /entry-content/.test(picaRule.pages.content.item),
    'shipped 177pica rule must match the current card and content markup');
check(RuleSources.getEnabled('comic').every(function(r) { return r.id !== 'pica177'; }),
    'the adult 177pica rule must stay hidden while the adult gate is closed');
const xvRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'xvideos'; });
check(xvRule && xvRule.kind === 'adult' && xvRule.adult === true && xvRule.enabled === true,
    'shipped XVideos rule must be an enabled adult video source');
const xvValidated = RuleSources.validate(xvRule);
check(xvValidated.ok, 'shipped XVideos rule must validate: ' + xvValidated.errors.join('; '));
check(RuleSources.get('xvideos') && RuleSources.get('xvideos').enabled === true,
    'XVideos must be enabled by default while other built-ins stay off');
check(['list', 'search', 'detail', 'content'].every(function(name) {
        return xvRule.pages[name] && Object.keys(xvRule.pages[name].fields || {}).length;
    }) && Array.isArray(xvRule.categories) && xvRule.categories.length >= 3 &&
      xvRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }) &&
      xvRule.pages.content.fields.url && xvRule.pages.content.fields.url.selector === 'this' &&
      xvRule.pages.content.fields.url.function === 'html' &&
      xvRule.pages.content.fields.url.regex.indexOf('setVideoUrlHigh') !== -1,
    'shipped XVideos rule must define paginated list/search/detail/content and categories');
check(xvRule.request && xvRule.request.headers && xvRule.request.headers.Referer === 'https://www.xvideos.com/',
    'shipped XVideos rule must send its Referer header');
const missavRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'missav'; });
check(missavRule && missavRule.kind === 'adult' && missavRule.adult === true && missavRule.enabled === false,
    'shipped MissAV rule must be an adult source that is disabled by default');
const missavValidated = RuleSources.validate(missavRule);
check(missavValidated.ok,
    'shipped MissAV rule must validate: ' + missavValidated.errors.join('; '));
check(['list', 'search', 'detail', 'content'].every(function(name) {
        return missavRule.pages[name] && Object.keys(missavRule.pages[name].fields || {}).length;
    }) && missavRule.pages.list.url.indexOf('{page:1}') !== -1 &&
      missavRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      missavRule.pages.list.item === '.thumbnail.group' &&
      missavRule.pages.content.fields.url.function === 'html' &&
      missavRule.pages.content.fields.url.regex.indexOf('m3u8') !== -1 &&
      missavRule.pages.content.fields.url.unescapeSlashes === true,
    'shipped MissAV rule must define paginated list/search/detail/content with a static m3u8 extraction');
check(Array.isArray(missavRule.categories) && missavRule.categories.length >= 3 &&
      missavRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped MissAV rule must define paginated categories');
check(RuleSources.getEnabled('adult').length === 0,
    'enabled XVideos must still stay hidden while the adult gate is closed');
const mtRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'mangatown'; });
check(mtRule && mtRule.enabled === false && mtRule.adult === false && mtRule.kind === 'comic',
    'shipped MangaTown rule must be a general manga source that is disabled by default');
const mtValidated = RuleSources.validate(mtRule);
check(mtValidated.ok, 'shipped MangaTown rule must validate: ' + mtValidated.errors.join('; '));
// Reader images are loaded with referrerpolicy=no-referrer, so the page's
// mangahere CDN host returns 403. Extraction must rewrite it to the sibling
// mangatown host, which serves the same files without a Referer.
const mtImageField = mtRule.pages.content.fields.url;
const mtRawImage = '//zjcdn.mangahere.org/store/manga/24541/925.0/compressed/ip_001.jpg';
const mtFixedImage = RuleEngine.absolute(RuleEngine.applyRegex(mtRawImage, mtImageField), mtRule.baseUrl);
check(mtFixedImage === 'https://zjcdn.mangatown.com/store/manga/24541/925.0/compressed/ip_001.jpg',
    'MangaTown content must rewrite the Referer-protected CDN host: ' + mtFixedImage);
check(RuleEngine.absolute(RuleEngine.applyRegex(
    'https://other.example.com/a.jpg', mtImageField), mtRule.baseUrl) === 'https://other.example.com/a.jpg',
    'MangaTown URL rewrite must leave other hosts unchanged');
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return mtRule.pages[name] && mtRule.pages[name].fields;
    }) && Array.isArray(mtRule.categories) && mtRule.categories.length >= 3 &&
      mtRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }) &&
      mtRule.pages.content.url.indexOf('{page:1}') !== -1,
    'shipped MangaTown rule must define paginated list/detail/content/search and categories');
check(RuleSources.getEnabled('comic').every(function(r) { return r.id !== 'mangatown'; }),
    'shipped MangaTown rule must stay hidden until enabled');
const jpRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'jumpplus'; });
check(jpRule && jpRule.kind === 'comic' && jpRule.adult === false && jpRule.enabled === false,
    'shipped Jump+ rule must be a general manga source that is disabled by default');
const jpValidated = RuleSources.validate(jpRule);
check(jpValidated.ok, 'shipped Jump+ rule must validate: ' + jpValidated.errors.join('; '));
check(jpRule.pages.list.item === 'ul.series-list > li.series-list-item' &&
      jpRule.pages.detail.item === 'entry' &&
      jpRule.pages.detail.decode === 'gigaviewer-atom' &&
      jpRule.pages.detail.url.indexOf('atom/series/{idCode}') !== -1 &&
      jpRule.pages.content.url.indexOf('{cidCode}') !== -1 &&
      jpRule.pages.content.decode === 'gigaviewer-pages' && !jpRule.pages.search,
    'shipped Jump+ rule must use the series list, Atom chapter feed and GigaViewer page decoder');
check(jpRule.pages.content.unscramble === 'gigaviewer-tile-4x4',
    'shipped Jump+ rule must mark its pages for GigaViewer tile unscrambling');
const jpTilePlan = RuleEngine.gigaviewerTilePlan(822, 1200);
check(jpTilePlan && jpTilePlan.length === 16 &&
      jpTilePlan.some(function(t) { return t.sx === 200 && t.sy === 0 && t.dx === 0 && t.dy === 296; }) &&
      jpTilePlan.some(function(t) { return t.sx === 0 && t.sy === 296 && t.dx === 200 && t.dy === 0; }) &&
      RuleEngine.gigaviewerTilePlan(800, 1200) === null,
    'GigaViewer tile plan must transpose the 4x4 grid and reject unknown page sizes');
check(Array.isArray(jpRule.categories) && jpRule.categories.length >= 3 &&
      jpRule.categories.every(function(cat) { return /^https:\/\//.test(cat.url); }),
    'shipped Jump+ rule must define valid category URLs');
const jpThumb = 'https://cdn-scissors.gigaviewer.com/image/scale/x/https%3A%2F%2Fcdn-ak-img.shonenjumpplus.com%2Fpublic%2Fseries-thumbnail%2F12345-abcd';
check(RuleEngine.applyRegex(jpThumb, jpRule.pages.list.fields.id) === '12345',
    'Jump+ list must derive the series id from the thumbnail URL');
const jpPageHtml = '<p>https://cdn-ak-img.shonenjumpplus.com/public/page/2/1-abcdef</p>';
const jpPages = RuleEngine.decoders['gigaviewer-pages'](jpPageHtml);
check(jpPages.length === 1 && jpPages[0].url === 'https://cdn-ak-img.shonenjumpplus.com/public/page/2/1-abcdef' &&
      RuleEngine.decoders['gigaviewer-pages'](jpPageHtml + jpPageHtml).length === 1,
    'GigaViewer page decoder must extract and dedupe chapter image URLs');
const jpUnordered = '<p>https://cdn-ak-img.shonenjumpplus.com/public/page/2/20-abcdef ' +
    'https://cdn-ak-img.shonenjumpplus.com/public/page/2/9-abcdef</p>';
const jpSorted = RuleEngine.decoders['gigaviewer-pages'](jpUnordered);
check(jpSorted.length === 2 && /\/9-/.test(jpSorted[0].url) && /\/20-/.test(jpSorted[1].url),
    'GigaViewer page decoder must keep chapter pages in numeric order');
const jpAtom = '<entry><title>[第3話]テスト</title><link href="https://shonenjumpplus.com/episode/3"/></entry>' +
    '<entry><title>[イラスト]テスト</title><link href="https://shonenjumpplus.com/episode/9"/></entry>' +
    '<entry><title>[第1話]テスト</title><link href="https://shonenjumpplus.com/episode/1"/></entry>' +
    '<entry><title>[第2話]テスト</title><link href="https://shonenjumpplus.com/episode/2"/></entry>';
const jpChapters = RuleEngine.decoders['gigaviewer-atom'](jpAtom);
check(jpChapters.map(function(c) { return c.id; }).join(',') === '1,2,3,9',
    'Jump+ Atom decoder must sort chapters in ascending order and put specials last: ' +
    jpChapters.map(function(c) { return c.title; }).join(', '));
const jpAtomSimplified = '<entry><title>[第2话]テスト</title><link href="https://shonenjumpplus.com/episode/2"/></entry>' +
    '<entry><title>[第1话]テスト</title><link href="https://shonenjumpplus.com/episode/1"/></entry>';
check(RuleEngine.decoders['gigaviewer-atom'](jpAtomSimplified).map(function(c) { return c.id; }).join(',') === '1,2',
    'Atom decoder must sort simplified 话 chapter numbers as well as traditional 話');
const atomEngineSrc = fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8');
check(/\[話话\]/.test(atomEngineSrc),
    'Atom chapter regex must accept both traditional 話 and simplified 话');
// MangaKakalot is the first new Mihon/Katalog-style comic source.
['mangakakalot'].forEach(function(id) {
    const rule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === id; });
    check(rule && rule.kind === 'comic' && rule.adult === false && rule.enabled === false,
        'shipped ' + id + ' rule must be a general comic source that is disabled by default');
    check(rule && RuleSources.validate(rule).ok,
        'shipped ' + id + ' rule must validate: ' + (rule ? RuleSources.validate(rule).errors.join('; ') : 'missing'));
    check(RuleSources.getEnabled('comic').every(function(r) { return r.id !== id; }),
        'shipped ' + id + ' rule must stay hidden until enabled');
});
const mkRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'mangakakalot'; });
check(mkRule && mkRule.baseUrl === 'https://mangakakalot.fun' &&
      mkRule.pages.list.item === 'div.media-manga' &&
      mkRule.pages.list.decode === 'mangakakalot-list' &&
      mkRule.pages.detail.item === 'li.list-group-item a[href*="/chapter/"]' &&
      mkRule.pages.detail.fields.id.regex === 'chapter/([^/?]+/[^/?]+)' &&
      mkRule.pages.list.fields.id.regex === 'manga/([^/?]+)' &&
      mkRule.pages.content.url.indexOf('{cidCodeRaw}') !== -1 &&
      mkRule.pages.content.item.indexOf('imgx.mghcdn.com') !== -1 &&
      mkRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      Array.isArray(mkRule.categories) && mkRule.categories.length >= 4,
    'shipped MangaKakalot rule must use server-rendered selectors and composite chapter ids');
check(RuleEngine.decoders['mangakakalot-list']('', {}, mkRule, { page: 2 }).length === 0,
    'MangaKakalot decoder must stop at the single server-rendered directory page');
const ptRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'peertube'; });
check(ptRule && ptRule.kind === 'video' && ptRule.adult === false && ptRule.enabled === false,
    'shipped PeerTube rule must be a general video source that is disabled by default');
const ptValidated = RuleSources.validate(ptRule);
check(ptValidated.ok, 'shipped PeerTube rule must validate: ' + ptValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return ptRule.pages[name] && ptRule.pages[name].fields;
    }) && ptRule.pages.list.url.indexOf('{pageOffset:24}') !== -1 &&
      ptRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      ptRule.pages.detail.url.indexOf('{idCode}') !== -1 &&
      ptRule.pages.content.decode === 'peertube-video-content' &&
      Array.isArray(ptRule.categories) && ptRule.categories.length >= 3,
    'shipped PeerTube rule must define paginated list/search, detail, content and categories');
const ptJson = JSON.stringify({
    uuid: 'abc', name: 'Demo video',
    files: [
        { resolution: { label: 'Audio only' }, fileUrl: 'https://tilvids.com/audio.mp4' },
        { resolution: { label: '480p' }, height: 480, fileUrl: 'https://tilvids.com/480.mp4' }
    ],
    streamingPlaylists: [{ playlistUrl: 'https://tilvids.com/master.m3u8' }]
});
const ptItems = RuleEngine.decoders['peertube-video'].call(RuleEngine, ptJson, {}, ptRule);
check(ptItems.length === 1 && ptItems[0].id === 'abc' && ptItems[0].title === '480p' &&
      /480\.mp4$/.test(ptItems[0].url),
    'PeerTube decoder must prefer the highest non-audio file: ' + JSON.stringify(ptItems));
const ptHls = RuleEngine.decoders['peertube-video'].call(RuleEngine, JSON.stringify({
    uuid: 'hls', name: 'HLS only',
    files: [{ resolution: { label: 'Audio only' }, fileUrl: 'https://tilvids.com/audio.mp4' }],
    streamingPlaylists: [{ playlistUrl: '/static/master.m3u8' }]
}), {}, ptRule);
check(ptHls.length === 1 && ptHls[0].url === 'https://tilvids.com/static/master.m3u8',
    'PeerTube decoder must fall back to the HLS master playlist when no video file exists');

// TMDB Trailers: the content page must hand the player a `youtube:<key>`
// marker (the player switches to the official YouTube embed for it), and the
// detail ids must be the unique video keys so each episode resolves alone.
const trRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'tmdb-trailers'; });
check(trRule && trRule.kind === 'video' && trRule.adult === false && trRule.enabled === false,
    'shipped TMDB Trailers rule must be a general video source that is disabled by default');
const trValidated = RuleSources.validate(trRule);
check(trValidated.ok, 'shipped TMDB Trailers rule must validate: ' + trValidated.errors.join('; '));
const trVideos = JSON.stringify({ videos: { results: [
    { id: 'v1', key: 'abc123', site: 'YouTube', type: 'Trailer', name: 'Official Trailer' },
    { id: 'v2', key: 'def456', site: 'YouTube', type: 'Teaser', name: 'Teaser' },
    { id: 'v3', key: 'vimeo1', site: 'Vimeo', type: 'Featurette', name: 'Vimeo Clip' },
    { id: 'v4', key: 'abc123', site: 'YouTube', type: 'Clip', name: 'Duplicate' }
] } });
const trDetail = RuleEngine.decoders['tmdb-youtube-videos'].call(RuleEngine, trVideos, trRule.pages.detail, trRule);
check(trDetail.length === 2 && trDetail[0].id === 'abc123' && trDetail[1].id === 'def456' &&
      trDetail[0].title === 'Trailer: Official Trailer' &&
      trDetail[0].cover === 'https://img.youtube.com/vi/abc123/mqdefault.jpg',
    'TMDB Trailers detail must list unique YouTube video keys only: ' + JSON.stringify(trDetail));
const trContent = RuleEngine.decoders['tmdb-youtube-videos'].call(RuleEngine, trVideos, trRule.pages.content, trRule);
check(trContent.length === 2 && trContent[0].url === 'youtube:abc123' && trContent[1].url === 'youtube:def456',
    'TMDB Trailers content must return youtube:<key> markers and skip non-YouTube sites: ' + JSON.stringify(trContent));
const comprehensiveSrc = fs.readFileSync(path.join(root, 'js', 'comprehensive.js'), 'utf8');
check(comprehensiveSrc.indexOf("'youtube:'") !== -1 &&
      comprehensiveSrc.indexOf('youtubeMode = true;') !== -1 &&
      comprehensiveSrc.indexOf("classList.add('youtube-mode')") !== -1,
    'rule playback must switch to the YouTube embed for youtube:<key> streams');

// Pixiv: ranking HTML is decoded from __NEXT_DATA__, covers use the official
// OGP endpoint, and content pages rewrite i.pximg.net to a Referer-free host.
const pxRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'pixiv'; });
check(pxRule && pxRule.kind === 'comic' && pxRule.adult === false && pxRule.enabled === false,
    'shipped Pixiv rule must be an all-ages comic source that is disabled by default');
const pxValidated = RuleSources.validate(pxRule);
check(pxValidated.ok, 'shipped Pixiv rule must validate: ' + pxValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return pxRule.pages[name] && pxRule.pages[name].fields;
    }) && pxRule.pages.list.decode === 'pixiv-ranking' &&
      pxRule.pages.list.url.indexOf('{page:1}') !== -1 &&
      pxRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      pxRule.pages.detail.url.indexOf('{idCode}') !== -1 &&
      pxRule.pages.content.url.indexOf('{idCode}') !== -1 &&
      !pxRule.request.kind &&
      Array.isArray(pxRule.categories) && pxRule.categories.length >= 4,
    'shipped Pixiv rule must define paginated ranking/search, detail, content and categories');
const pxRankingHtml = '<script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({
    props: { pageProps: { assign: { contents: [
        { illust_id: 111, title: 'Illust', illust_type: '0' },
        { illust_id: 222, title: 'Manga', illust_type: '1' },
        { illust_id: 333, title: 'Ugoira', illust_type: '2' },
        { illust_id: 111, title: 'Duplicate', illust_type: '0' }
    ] } } }
}) + '</script>';
const pxList = RuleEngine.decoders['pixiv-ranking'].call(RuleEngine, pxRankingHtml);
check(pxList.length === 2 && pxList[0].id === '111' && pxList[0].title === 'Illust' &&
      pxList[0].cover === 'https://embed.pixiv.net/decorate.php?illust_id=111' &&
      pxList[0].url === 'https://www.pixiv.net/artworks/111' && pxList[1].id === '222',
    'Pixiv ranking decoder must keep unique static illusts/manga and skip ugoira: ' + JSON.stringify(pxList));
check(RuleEngine.decoders['pixiv-ranking'].call(RuleEngine, '<html>no data</html>').length === 0,
    'Pixiv ranking decoder must return no items when __NEXT_DATA__ is missing');
const pxSearch = RuleEngine.decoders['json'].call(RuleEngine, JSON.stringify({
    body: { illustManga: { data: [{ id: '444', title: 'Sample', illustType: 0 }] } }
}), pxRule.pages.search, pxRule);
check(pxSearch.length === 1 && pxSearch[0].id === '444' && pxSearch[0].title === 'Sample' &&
      pxSearch[0].cover === 'https://embed.pixiv.net/decorate.php?illust_id=444' &&
      pxSearch[0].url === 'https://www.pixiv.net/artworks/444',
    'Pixiv search must map ajax items with OGP covers: ' + JSON.stringify(pxSearch));
const pxDetail = RuleEngine.decoders['json'].call(RuleEngine, JSON.stringify({
    body: { illustId: '444', illustTitle: 'Sample Title', pageCount: 2 }
}), pxRule.pages.detail, pxRule);
check(pxDetail.length === 1 && pxDetail[0].id === 'read' && pxDetail[0].title === 'Sample Title' &&
      pxDetail[0].url === 'https://www.pixiv.net/artworks/444',
    'Pixiv detail must expose one readable chapter: ' + JSON.stringify(pxDetail));
const pxContent = RuleEngine.decoders['json'].call(RuleEngine, JSON.stringify({
    body: [
        { urls: { regular: 'https://i.pximg.net/img-master/img/2024/10/18/23/24/01/444_p0_master1200.jpg' } },
        { urls: { regular: 'https://i.pximg.net/img-master/img/2024/10/18/23/24/01/444_p1_master1200.jpg' } }
    ]
}), pxRule.pages.content, pxRule);
check(pxContent.length === 2 &&
      pxContent[0].url === 'https://i.pixiv.re/img-master/img/2024/10/18/23/24/01/444_p0_master1200.jpg' &&
      pxContent[1].url === 'https://i.pixiv.re/img-master/img/2024/10/18/23/24/01/444_p1_master1200.jpg',
    'Pixiv content must rewrite pximg page URLs to a Referer-free host: ' + JSON.stringify(pxContent));

const wkRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'wikimedia-commons'; });
check(wkRule && wkRule.kind === 'video' && wkRule.adult === false && wkRule.enabled === false,
    'shipped Wikimedia Commons rule must be a general video source that is disabled by default');
const wkValidated = RuleSources.validate(wkRule);
check(wkValidated.ok, 'shipped Wikimedia Commons rule must validate: ' + wkValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return wkRule.pages[name] && wkRule.pages[name].fields;
    }) && wkRule.pages.list.decode === 'wikimedia-video' &&
      wkRule.pages.content.decode === 'wikimedia-video-content' &&
      wkRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      wkRule.pages.content.url.indexOf('{cidCode}') !== -1 &&
      wkRule.pages.content.url.indexOf('videoinfo') !== -1 &&
      wkRule.pages.content.url.indexOf('viprop=url%7Cderivatives') !== -1 &&
      wkRule.categories.every(function(cat) { return cat.url.indexOf('origin=*') !== -1; }),
    'shipped Wikimedia Commons rule must define CORS-enabled list/search/detail/content and categories');
const wkJson = JSON.stringify({ query: { pages: {
    123: {
        pageid: 123, title: 'File:Demo.webm',
        imageinfo: [{
            mime: 'video/webm', size: 12345,
            url: 'https://upload.wikimedia.org/demo.webm',
            thumburl: '/thumb/demo.jpg',
            descriptionurl: 'https://commons.wikimedia.org/wiki/File:Demo.webm'
        }]
    },
    456: {
        pageid: 456, title: 'File:Not a video.jpg',
        imageinfo: [{ mime: 'image/jpeg', size: 1, url: 'https://upload.wikimedia.org/demo.jpg' }]
    }
} } });
const wkItems = RuleEngine.decoders['wikimedia-video'].call(RuleEngine, wkJson, {}, wkRule);
check(wkItems.length === 1 && wkItems[0].id === '123' && wkItems[0].title === 'Demo.webm' &&
      /demo\.webm$/.test(wkItems[0].playableUrl) && /thumb/.test(wkItems[0].cover),
    'Wikimedia list decoder must flatten pages and keep playable video files: ' + JSON.stringify(wkItems));
const wkContent = RuleEngine.decoders['wikimedia-video-content'].call(RuleEngine, wkJson, {}, wkRule);
check(wkContent.length === 1 && wkContent[0].title === 'WEBM' &&
      /demo\.webm$/.test(wkContent[0].url),
    'Wikimedia content decoder must return the direct upload URL');
const wkTranscodeJson = JSON.stringify({ query: { pages: {
    789: {
        pageid: 789, title: 'File:Big stream.ogv',
        imageinfo: [{
            mime: 'application/ogg', size: 1,
            url: 'https://upload.wikimedia.org/original.ogv',
            thumburl: '/thumb/big.jpg',
            descriptionurl: 'https://commons.wikimedia.org/wiki/File:Big_stream.ogv'
        }],
        videoinfo: [{
            mime: 'application/ogg', size: 1, duration: 10,
            url: 'https://upload.wikimedia.org/original.ogv',
            descriptionurl: 'https://commons.wikimedia.org/wiki/File:Big_stream.ogv',
            derivatives: [
                { src: 'https://upload.wikimedia.org/transcoded/240p.vp9.webm', type: 'video/webm', transcodekey: '240p.vp9.webm', height: 240, bandwidth: 100000 },
                { src: 'https://upload.wikimedia.org/transcoded/720p.vp9.webm', type: 'video/webm', transcodekey: '720p.vp9.webm', height: 720, bandwidth: 800000 }
            ]
        }]
    }
} } });
const wkTranscode = RuleEngine.decoders['wikimedia-video-content'].call(RuleEngine, wkTranscodeJson, {}, wkRule);
check(wkTranscode.length === 1 && /720p\.vp9\.webm$/.test(wkTranscode[0].url) &&
      wkTranscode[0].title === 'WEBM',
    'Wikimedia content must prefer a small WebM transcode over the original: ' + JSON.stringify(wkTranscode));
const comprehensiveSource = fs.readFileSync(path.join(root, 'js', 'comprehensive.js'), 'utf8');
check(/function ruleStreamType/.test(comprehensiveSource) &&
      comprehensiveSource.indexOf("return 'video/webm'") !== -1 &&
      comprehensiveSource.indexOf("return 'video/ogg'") !== -1 &&
      /webm\|ogv\|ogg\|mov/.test(comprehensiveSource),
    'rule playback must recognize webm/ogv/ogg/mov streams from Wikimedia Commons');

const fasyRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'fasynovel'; });
check(fasyRule && fasyRule.enabled === false && fasyRule.adult === false && fasyRule.kind === 'novel',
    'shipped FasyNovel rule must be a general novel source that is disabled by default');
const fasyValidated = RuleSources.validate(fasyRule);
check(fasyValidated.ok, 'shipped FasyNovel rule must validate: ' + fasyValidated.errors.join('; '));
check(fasyRule.pages.search && fasyRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      ['list', 'detail', 'content', 'search'].every(function(name) {
          return fasyRule.pages[name] && fasyRule.pages[name].fields;
      }) && Array.isArray(fasyRule.categories) && fasyRule.categories.length >= 8,
    'shipped FasyNovel rule must define list/detail/content/search, keyword search and categories');
check(fasyRule.pages.list.decode === 'json' && fasyRule.pages.list.request &&
      fasyRule.pages.list.request.method === 'POST' &&
      fasyRule.pages.list.request.body.indexOf('id={idCodeNum}') !== -1 &&
      !fasyRule.pages.list.request.proxy &&
      fasyRule.pages.list.fields.id.template.indexOf('{@catename:slug}') !== -1,
    'shipped FasyNovel rule must use the paginated category API without a hard-coded proxy');
check(fasyRule.pages.detail.decode === 'json' && fasyRule.pages.detail.item === 'list' &&
      fasyRule.pages.detail.jsonCheck && fasyRule.pages.detail.jsonCheck.path === 'status' &&
      fasyRule.pages.detail.request && fasyRule.pages.detail.request.method === 'POST' &&
      fasyRule.pages.detail.request.body.indexOf('bid={idCodeNum}') !== -1 &&
      !fasyRule.pages.detail.request.proxy,
    'shipped FasyNovel rule must read chapters from its POST JSON endpoint without a hard-coded proxy');
check(fasyRule.pages.content.url.indexOf('{idCodeRaw}') !== -1 &&
      fasyRule.pages.content.url.indexOf('{cidCode}') !== -1,
    'shipped FasyNovel rule must build chapter URLs from the composite book id');
check(RuleEngine.fill('{idCodeNum}|{idCodeRaw}', { idCode: '26/Slug' }) === '26|26/Slug' &&
      RuleEngine.fill('bid={idCodeNum}', { idCode: '26/Slug' }) === 'bid=26',
    'rule placeholders must expose numeric and raw forms of composite ids');
check(RuleEngine.fill('{cidCodeRaw}', { cidCode: 'https://example.com/c/1.html' }) ===
      'https://example.com/c/1.html',
    'cidCodeRaw must preserve an absolute chapter URL');
const rawUrlRule = JSON.parse(JSON.stringify(good));
rawUrlRule.pages.detail = { url: '{idCodeRaw}', item: 'li.mulu', fields: {
    id: { selector: 'a', function: 'attr', param: 'href' },
    title: { selector: 'a', function: 'text' }
} };
rawUrlRule.pages.content = { url: '{cidCodeRaw}', item: '.article-content', fields: {
    text: { selector: 'this', function: 'text' }
} };
result = RuleSources.validate(rawUrlRule);
check(result.ok, 'page rules may use whole-URL raw placeholders: ' + result.errors.join('; '));
check(!RuleSources.validate(Object.assign({}, good, { baseUrl: '{idCodeRaw}' })).ok,
    'baseUrl must remain an absolute http(s) URL');
check(/options && options.method/.test(fs.readFileSync(path.join(root, 'js', 'apiproxy.js'), 'utf8')) &&
      /options && options.body/.test(fs.readFileSync(path.join(root, 'js', 'apiproxy.js'), 'utf8')),
    'the proxy pool must forward rule POST methods and bodies');

const story69Rule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === '69story'; });
check(story69Rule && story69Rule.kind === 'novel' && story69Rule.adult === true && story69Rule.enabled === false,
    'shipped 69story rule must be an adult novel source that is disabled by default');
const story69Validated = RuleSources.validate(story69Rule);
check(story69Validated.ok, 'shipped 69story rule must validate: ' + story69Validated.errors.join('; '));
check(story69Rule.pages.list.url.indexOf('{page:1}') !== -1 &&
      story69Rule.pages.list.item === 'a[rel="bookmark"]' &&
      story69Rule.pages.list.fields.url.absoluteUrl === true &&
      story69Rule.pages.list.fields.id.absoluteUrl === true,
    'shipped 69story rule must list paginated story rows with absolute bookmark links');
check(story69Rule.pages.content && !story69Rule.pages.detail &&
      story69Rule.pages.content.url === '{idCodeRaw}' &&
      story69Rule.pages.content.item === 'div.entry-content' &&
      story69Rule.pages.content.fields.payload.function === 'html',
    'shipped 69story rule must be content-only: the article page carries the whole story');
check(Array.isArray(story69Rule.categories) && story69Rule.categories.length >= 5 &&
      story69Rule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped 69story rule must define paginated categories');

const ytbRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'yuetingba'; });
check(ytbRule && ytbRule.enabled === false && ytbRule.adult === false && ytbRule.kind === 'music',
    'shipped yuetingba rule must be a general music source that is disabled by default');
const ytbValidated = RuleSources.validate(ytbRule);
check(ytbValidated.ok, 'shipped yuetingba rule must validate: ' + ytbValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
      return ytbRule.pages[name] && ytbRule.pages[name].fields;
    }) && ytbRule.pages.list.url.indexOf('{page:1}') !== -1 &&
    ytbRule.pages.search.url.indexOf('{keyword}') !== -1 &&
    ytbRule.pages.detail.url.indexOf('{idCode}') !== -1 &&
    ytbRule.pages.detail.url.indexOf('{pageOffset:200}') !== -1 &&
    ytbRule.pages.content.url.indexOf('{cidCode}') !== -1,
    'shipped yuetingba rule must define paginated list/search, chapter detail and audio content');
check(ytbRule.pages.content.fields.playableUrl.replacement === '$1' &&
      ytbRule.pages.content.fields.playableUrl.regex.indexOf('[^\\s"<>]+') !== -1 &&
      Array.isArray(ytbRule.categories) && ytbRule.categories.length >= 10 &&
      ytbRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped yuetingba rule must extract a clean HTTP audio URL and expose paginated categories');
check(ytbRule.baseUrl.indexOf('https://') === 0 &&
      ['list', 'detail', 'search', 'content'].every(function(name) {
          return ytbRule.pages[name].url.indexOf('https://') === 0;
      }) && ytbRule.categories.every(function(cat) { return cat.url.indexOf('https://') === 0; }),
    'yuetingba catalogue/API URLs must use HTTPS on static HTTPS deployments');
const legacyYtb = JSON.parse(JSON.stringify(ytbRule));
legacyYtb.baseUrl = legacyYtb.baseUrl.replace(/^https:/, 'http:');
['list', 'detail', 'search', 'content'].forEach(function(name) {
    legacyYtb.pages[name].url = legacyYtb.pages[name].url.replace(/^https:/, 'http:');
});
legacyYtb.categories.forEach(function(cat) { cat.url = cat.url.replace(/^https:/, 'http:'); });
const migratedYtb = RuleSources.validate(legacyYtb).rule;
check(migratedYtb.pages.content.url.indexOf('https://www.yuetingba.cn/') === 0 &&
      migratedYtb.categories.every(function(cat) { return cat.url.indexOf('https://') === 0; }),
    'saved legacy yuetingba rules must be upgraded to HTTPS');
check(RuleSources.getEnabled('music').every(function(r) { return r.id !== 'yuetingba'; }),
    'shipped yuetingba rule must stay hidden in the music source dropdown until enabled');

const loyalRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'loyalbooks'; });
check(loyalRule && loyalRule.enabled === false && loyalRule.adult === false && loyalRule.kind === 'music',
    'shipped loyalbooks rule must be a general music source that is disabled by default');
const loyalValidated = RuleSources.validate(loyalRule);
check(loyalValidated.ok, 'shipped loyalbooks rule must validate: ' + loyalValidated.errors.join('; '));
check(loyalRule.pages.list.url.indexOf('{page:1}') !== -1 &&
      loyalRule.pages.detail.url.indexOf('{idCode}') !== -1 &&
      loyalRule.pages.detail.decode === 'playlist-js' &&
      !loyalRule.pages.search && !loyalRule.pages.content &&
      Array.isArray(loyalRule.categories) && loyalRule.categories.length >= 20 &&
      loyalRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped loyalbooks rule must define paginated categories and JS-playlist chapter decoding');
check(typeof RuleEngine.parsePlaylistJs === 'function' &&
      typeof RuleEngine.decoders['playlist-js'] === 'function',
    'RuleEngine must register the playlist-js decoder');
const loyalSample =
    '<h1><span>Sample Book</span></h1>' +
    '<img class="cover" src="/cover.jpg">' +
    'var audioPlaylist = new Playlist("1", [' +
    '{name:"1 - One", free:true, mp3:"http://archive.org/a.mp3"},' +
    '{name:"2 - Locked", free:false, mp3:"http://archive.org/b.mp3"},' +
    '{name:"3 - Two", free:true, mp3:"http://archive.org/c.mp3"}]);';
const loyalItems = RuleEngine.parsePlaylistJs(loyalSample, loyalRule.pages.detail, loyalRule);
check(loyalItems.length === 2 &&
      loyalItems[0].title === '1 - One' &&
      loyalItems[0].artistName === 'Sample Book' &&
      loyalItems[0].cover === 'https://www.loyalbooks.com/cover.jpg' &&
      loyalItems[0].playableUrl === 'https://archive.org/a.mp3' &&
      loyalItems[1].title === '3 - Two',
    'playlist-js decoder must keep free entries, skip locked entries and rewrite HTTP audio to HTTPS');
check(RuleSources.getEnabled('music').every(function(r) { return r.id !== 'loyalbooks'; }),
    'shipped loyalbooks rule must stay hidden in the music source dropdown until enabled');

const abfRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'audiobooksfree'; });
check(abfRule && abfRule.enabled === false && abfRule.adult === false && abfRule.kind === 'music',
    'shipped audiobooksfree rule must be a general music source that is disabled by default');
const abfValidated = RuleSources.validate(abfRule);
check(abfValidated.ok, 'shipped audiobooksfree rule must validate: ' + abfValidated.errors.join('; '));
check(abfRule.pages.list.url.indexOf('{page:1}') !== -1 &&
      abfRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      abfRule.pages.search.url.indexOf('{page:1}') !== -1 &&
      abfRule.pages.detail.url.indexOf('{idCode}') !== -1 &&
      !abfRule.pages.content &&
      Array.isArray(abfRule.categories) && abfRule.categories.length >= 40 &&
      abfRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped audiobooksfree rule must define paginated list/search, author categories and direct chapter detail');
check(abfRule.pages.detail.item === 'li.sr-playlist-item' &&
      abfRule.pages.detail.fields.playableUrl.param === 'data-audiopath' &&
      abfRule.pages.detail.fields.title.param === 'data-trackTitle' &&
      abfRule.pages.detail.fields.artistName.param === 'data-albumTitle' &&
      abfRule.pages.detail.fields.cover.param === 'data-albumArt',
    'audiobooksfree detail must read static chapter audio attributes from the DOM');
const abfNode = {
    textContent: '', innerHTML: '',
    getAttribute: function(name) {
        const attrs = {
            'data-audiopath': 'https://mp3.audiobooks.free/dracula/chapter-01.mp3',
            'data-trackTitle': 'CHAPTER I. Jonathan Harker’s Journal',
            'data-albumTitle': 'Dracula',
            'data-albumArt': '/covers/dracula.webp'
        };
        return attrs[name] || '';
    },
    querySelector: function() { return null; }
};
check(RuleEngine.extract(abfNode, abfRule.pages.detail.fields.id, abfRule) ===
      'https://mp3.audiobooks.free/dracula/chapter-01.mp3' &&
      RuleEngine.extract(abfNode, abfRule.pages.detail.fields.playableUrl, abfRule) ===
      'https://mp3.audiobooks.free/dracula/chapter-01.mp3' &&
      RuleEngine.extract(abfNode, abfRule.pages.detail.fields.title, abfRule) ===
      'CHAPTER I. Jonathan Harker’s Journal' &&
      RuleEngine.extract(abfNode, abfRule.pages.detail.fields.cover, abfRule) ===
      'https://audiobooks.free/covers/dracula.webp',
    'audiobooksfree chapter extractors must return the direct HTTPS stream and book metadata');
check(RuleSources.getEnabled('music').every(function(r) { return r.id !== 'audiobooksfree'; }),
    'shipped audiobooksfree rule must stay hidden in the music source dropdown until enabled');

check(baozimhRule.pages.search && baozimhRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      baozimhRule.pages.search.url.indexOf('{page:1}') !== -1,
    'shipped baozimh rule must define a paginated search page');
check(Array.isArray(baozimhRule.categories) && baozimhRule.categories.length >= 3 &&
      baozimhRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped baozimh rule must define paginated categories');
check(ikunzyRule.pages.search && ikunzyRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      ikunzyRule.pages.search.url.indexOf('{page:1}') !== -1,
    'shipped ikunzy rule must define a paginated search page');
check(ikunzyRule.pages.list.decode === 'applecms-vod' &&
      ikunzyRule.pages.list.url.indexOf('api.php/provide/vod/?ac=videolist') !== -1 &&
      ikunzyRule.pages.list.url.indexOf('{page:1}') !== -1,
    'shipped ikunzy rule must use the Apple CMS JSON API for its list page');
check(ikunzyRule.pages.search.decode === 'applecms-vod' &&
      ikunzyRule.pages.search.url.indexOf('wd={keyword}') !== -1 &&
      ikunzyRule.pages.search.url.indexOf('{page:1}') !== -1,
    'shipped ikunzy rule must search through the Apple CMS JSON API');
check(Array.isArray(ikunzyRule.categories) && ikunzyRule.categories.length >= 9 &&
      ikunzyRule.categories.every(function(cat) { return cat.url.indexOf('{page') !== -1; }),
    'shipped ikunzy rule must define paginated categories');
check(typeof RuleEngine.parseAppleCmsVod === 'function' &&
      JSON.stringify(RuleEngine.parseAppleCmsVod('{"code":1,"list":[' +
        '{"vod_id":60754,"vod_name":"武炼巅峰","vod_pic":"https://example.com/a.webp"},' +
        '{"vod_id":0,"vod_name":"skip-me"},{"vod_id":61,"vod_name":""}]}')) ===
      JSON.stringify([{ id: '60754', title: '武炼巅峰', cover: 'https://example.com/a.webp' }]),
    'parseAppleCmsVod must map vod_id/vod_name/vod_pic and drop empty rows');
check(RuleSources.getEnabled('comic').length === 1,
    'saved comic rule stays visible while the shipped comic rule is disabled');
RuleSources.setEnabled('baozimh', true);
check(RuleSources.get('baozimh').enabled === true, 'user can enable the shipped comic rule source');
check(RuleSources.getEnabled('comic').length === 2 &&
      RuleSources.getEnabled('comic').some(function(r) { return r.id === 'baozimh'; }),
    'enabled shipped comic rule source must become visible');
RuleSources.setEnabled('baozimh', false);
check(RuleSources.getEnabled('comic').length === 1,
    'disabling the shipped comic rule source must hide it again');
window.localStorage.setItem('adult', 'open');
check(RuleSources.getEnabled('comic').length === 1, 'enabled comic rule should be visible');
const adultRule = Object.assign({}, good, { id: 'adult', name: 'Adult', adult: true });
RuleSources.add(adultRule);
window.localStorage.setItem('adult', 'closed');
check(RuleSources.getEnabled('comic').length === 1 &&
      RuleSources.getEnabled('comic')[0].id === 'demo',
    'adult rule must be hidden when the adult switch is closed');
window.localStorage.setItem('adult', 'open');
window.localStorage.setItem('bannedcountries', 'true');
check(RuleSources.getEnabled('comic').length === 1,
    'adult rule must stay hidden in banned countries');
window.localStorage.removeItem('bannedcountries');

const imported = RuleSources.importJSON(JSON.stringify([Object.assign({}, good, { id: 'imported', name: 'Imported' })]));
check(imported.ok && imported.added.length === 1, 'JSON import should add the rule');
check(RuleSources.exportJSON('imported').indexOf('Imported') !== -1, 'JSON export should include the rule');
RuleSources.remove('imported');
check(RuleSources.get('imported') === null, 'remove should delete the rule');

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const indexJs = fs.readFileSync(path.join(root, 'js', 'index.js'), 'utf8');
const manga = fs.readFileSync(path.join(root, 'routes', 'manga.html'), 'utf8');
const toManga = fs.readFileSync(path.join(root, 'js', 'tomanga.js'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github', 'workflows', 'checks.yml'), 'utf8');

check(/<div class="settings-nav-item" data-target="rule">/.test(html),
    'Settings must have a dedicated Rule Sources category');
check(/<div class="settings-page" data-page="rule">/.test(html) && /id="rule-sources-container"/.test(html),
    'Rule Sources must have its own settings page and container');
check(!/data-source-type="rule"/.test(html),
    'Rule Sources must not be a Source Control content-type tab');
check(/id="rule-editor-overlay"/.test(html) && /id="rule-editor-json"/.test(html),
    'rule JSON editor modal must exist');
check(html.indexOf('js/rule-sources.js') < html.indexOf('js/index.js'),
    'rule-sources.js must load before index.js');
check(/rule-sources-container/.test(indexJs) && /RuleSettingsUI\.handleClick/.test(indexJs) &&
      /RuleSettingsUI\.render\(ruleContainer\)/.test(indexJs),
    'index.js must render and bind the dedicated Rule Sources page');
const saveFn = (indexJs.match(/saveSources:\s*function\(\)\s*\{([\s\S]*?)\n    \},/) || ['', ''])[1];
check(!/'rule'/.test(saveFn),
    'rule sources must not enter the Save Sources checkbox flow');
const userDataFn = (indexJs.match(/userDataKeys:\s*function\(\)\s*\{([\s\S]*?)\n    \},/) || ['', ''])[1];
check(userDataFn.indexOf('ewtv-rule-sources') === -1,
    'Clear History & Favorites must not delete rule source configs');
check(/js\/rule-sources\.js/.test(manga) && /js\/rule-engine\.js/.test(manga),
    'manga page must load the rule source engine');
check(/currentRuleSource/.test(toManga) && /loadRuleList/.test(toManga),
    'manga page must consume enabled rule sources');
check(/rule\.categories/.test(toManga) && /pages\.search/.test(toManga) && /sourceUrl/.test(toManga),
    'manga page must render rule categories and use rule search/category URLs');
check(/RuleEngine\.search\(rule/.test(toManga) && /RuleEngine\.list\(rule/.test(toManga),
    'manga rule search must call RuleEngine.search so its own decoder and fields apply');
const ruleEngineSrc = fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8');
check(/page:\s*function/.test(ruleEngineSrc) && /detail:\s*function/.test(ruleEngineSrc) &&
      /content:\s*function/.test(ruleEngineSrc) && /ctx\.sourceUrl/.test(ruleEngineSrc),
    'RuleEngine must expose generic page/detail/content consumers and category URL override');
check(/var body = method === 'GET' \? '' : \(request\.body \? this\.fill\(request\.body, ctx\) : ''\);/.test(ruleEngineSrc),
      'a page overriding a rule-wide POST method to GET must not inherit the POST body');
check(/mangaplay\.html\?/.test(toManga) && /'src=rule'/.test(toManga) && /mangaId=/.test(toManga),
    'rule source cards must open this app’s manga reader with a manga id');
const mangaReaderJs = fs.readFileSync(path.join(root, 'js', 'manga.js'), 'utf8');
const mangaPlayHtml = fs.readFileSync(path.join(root, 'catalogues', 'mangaplay.html'), 'utf8');
check(/loadRuleManga/.test(mangaReaderJs) && /RuleEngine\.detail/.test(mangaReaderJs) &&
      /RuleEngine\.content/.test(mangaReaderJs),
    'manga reader must load rule detail chapters and rule content pages');
check(/decodeBaozimhChapters/.test(mangaReaderJs) && /decodeBaozimhImages/.test(mangaReaderJs),
    'manga reader must decode the shipped baozimh rule chapters and images');
check(/js\/rule-sources\.js/.test(mangaPlayHtml) && /js\/rule-engine\.js/.test(mangaPlayHtml) &&
      mangaPlayHtml.indexOf('js/rule-engine.js') < mangaPlayHtml.indexOf('js/manga.js'),
    'mangaplay.html must load the rule engine before manga.js');
check(/id="favoriteBtn"/.test(mangaPlayHtml) && /id="favoritePanel"/.test(mangaPlayHtml) &&
      /chapter-item \.favorite-btn/.test(mangaPlayHtml) &&
      /MANGA_FAV_PREFIX/.test(mangaReaderJs) && /function loadMangaFavorites/.test(mangaReaderJs) &&
      /function toggleMangaFavorite/.test(mangaReaderJs) &&
      /favorite-btn/.test(mangaReaderJs),
    'manga reader must ship chapter favorites with its own storage prefix');
check(/reader-focus/.test(mangaPlayHtml) && /100dvh/.test(mangaPlayHtml) &&
      /needsImmersiveReaderFallback/.test(mangaReaderJs) &&
      /webkitRequestFullscreen/.test(mangaReaderJs) && /iPhone/.test(mangaReaderJs),
    'manga fullscreen must fall back to an immersive reader on iPhone browsers');
check(RuleSources.KINDS.indexOf('novel') !== -1,
    'rule sources must accept kind=novel');
const novelRoute = fs.readFileSync(path.join(root, 'routes', 'novel.html'), 'utf8');
const toNovel = fs.readFileSync(path.join(root, 'js', 'tonovel.js'), 'utf8');
const novelReaderJs = fs.readFileSync(path.join(root, 'js', 'novel.js'), 'utf8');
const novelPlayHtml = fs.readFileSync(path.join(root, 'catalogues', 'novelplay.html'), 'utf8');
check(/js\/rule-sources\.js/.test(novelRoute) && /js\/rule-engine\.js/.test(novelRoute),
    'novel page must load the rule source engine');
check(/js\/rule-sources\.js/.test(novelPlayHtml) && /js\/rule-engine\.js/.test(novelPlayHtml) &&
      /crypto-js/.test(novelPlayHtml) &&
      novelPlayHtml.indexOf('js/rule-engine.js') < novelPlayHtml.indexOf('js/novel.js'),
    'novelplay.html must load the rule engine and CryptoJS before novel.js');
check(/novelplay\.html\?/.test(toNovel) && /'src=rule'/.test(toNovel) && /bookId=/.test(toNovel),
    'rule source cards must open this app’s novel reader with a book id');
check(/novelRequestSeq/.test(toNovel) && /seq !== novelRequestSeq/.test(toNovel),
    'novel source switching must ignore stale list requests');
check(/rule\.categories/.test(toNovel) && /category\.url/.test(toNovel),
    'novel rule sources must render and use configured categories');
check(/RuleEngine\.search\(rule/.test(toNovel) && /RuleEngine\.list\(rule/.test(toNovel),
    'novel rule search must call RuleEngine.search so its own decoder and fields apply');
check(/loadRuleNovel/.test(novelReaderJs) && /RuleEngine\.content/.test(novelReaderJs) &&
      /RuleEngine\.detail/.test(novelReaderJs) && /decodeXbiqugePayload/.test(novelReaderJs) &&
      /source === 'rule'/.test(novelReaderJs) && /srcParam === 'rule' && bookIdParam/.test(novelReaderJs),
    'novel reader must support rule detail chapters, content text and encrypted chapter decode');
check(RuleSources.KINDS.indexOf('video') !== -1,
    'rule sources must accept kind=video');
check(RuleSources.KINDS.indexOf('music') !== -1,
    'rule sources must accept kind=music');
const comprehensiveRoute = fs.readFileSync(path.join(root, 'routes', 'comprehensive.html'), 'utf8');
const toComprehensive = fs.readFileSync(path.join(root, 'js', 'tocomprehensive.js'), 'utf8');
const comprehensiveReader = fs.readFileSync(path.join(root, 'js', 'comprehensive.js'), 'utf8');
const comPlayHtml = fs.readFileSync(path.join(root, 'catalogues', 'complay.html'), 'utf8');
check(/js\/rule-sources\.js/.test(comprehensiveRoute) && /js\/rule-engine\.js/.test(comprehensiveRoute),
    'Theater must load the rule source engine');
check(/js\/rule-sources\.js/.test(comPlayHtml) && /js\/rule-engine\.js/.test(comPlayHtml) &&
      comPlayHtml.indexOf('js/rule-engine.js') < comPlayHtml.indexOf('js/comprehensive.js'),
    'complay.html must load the rule engine before comprehensive.js');
check(/currentRuleSource/.test(toComprehensive) && /loadRuleVideos/.test(toComprehensive) &&
      /'src=rule'/.test(toComprehensive) && /complay\.html\?/.test(toComprehensive),
    'Theater must render rule video sources into this app’s player');
check(/pages\.search/.test(toComprehensive),
    'Theater must use rule search pages when a keyword is set');
const theaterSearch = toComprehensive.slice(toComprehensive.indexOf('function searchVideos'));
check(/rule:/.test(theaterSearch.slice(0, theaterSearch.indexOf('function searchVideos', 1) > -1
        ? theaterSearch.indexOf('function searchVideos', 1) : theaterSearch.length)) &&
      /loadRuleVideos\(searchRule/.test(theaterSearch),
    'Theater search box must dispatch rule sources to loadRuleVideos');
check(!/noMoreData = true;[\s\S]{0,120}\}\s*else\s*\{[\s\S]{0,200}noMoreData = true;/.test(
        toComprehensive.slice(toComprehensive.indexOf('function loadRuleVideos'))),
    'rule video lists must keep paginating after a non-empty page');
check(/loadRuleVideo/.test(comprehensiveReader) && /isRuleVideoSource/.test(comprehensiveReader) &&
      /RuleEngine\.content/.test(comprehensiveReader) && /rewriteRuleHls/.test(comprehensiveReader) &&
      /createObjectURL/.test(comprehensiveReader),
    'video player must resolve rule episodes through an HLS proxy rewrite');
const musicProvidersJs = fs.readFileSync(path.join(root, 'js', 'music-providers.js'), 'utf8');
const musicRoute = fs.readFileSync(path.join(root, 'routes', 'music.html'), 'utf8');
const musicPlayerHtml = fs.readFileSync(path.join(root, 'catalogues', 'musicplay.html'), 'utf8');
const toMusic = fs.readFileSync(path.join(root, 'js', 'tomusic.js'), 'utf8');
const musicReaderJs = fs.readFileSync(path.join(root, 'js', 'music.js'), 'utf8');
check(/ruleProviderIds/.test(musicProvidersJs) && /RuleEngine\.page/.test(musicProvidersJs) &&
      /resolvePlayableUrl/.test(musicProvidersJs) && /getProvider/.test(musicProvidersJs),
    'music providers must dispatch enabled music rules through the rule engine');
check(/js\/rule-sources\.js/.test(musicRoute) && /js\/rule-engine\.js/.test(musicRoute) &&
      /js\/rule-sources\.js/.test(musicPlayerHtml) && /js\/rule-engine\.js/.test(musicPlayerHtml) &&
      musicPlayerHtml.indexOf('js/rule-engine.js') < musicPlayerHtml.indexOf('js/music.js'),
    'music pages must load the rule engine before music providers and player');
check(/MusicProviders\.isRuleProvider/.test(toMusic) && /rule\.name \+ ' \(Rule\)'/.test(toMusic) &&
      /musicplay\.html\?/.test(toMusic) && /provider=/.test(toMusic),
    'music source dropdown and cards must carry rule provider ids');
check(/currentMusicRule/.test(toMusic) && /rule\.categories/.test(toMusic) &&
      /categoryItemHtml\('rule'/.test(toMusic) && /opts\.filter/.test(musicProvidersJs) &&
      /ctx\.sourceUrl = categoryUrl/.test(musicProvidersJs),
    'music rules must render configured categories and use their category URLs');
check(/sourceKind/.test(musicProvidersJs) && !/item\.audio \|\| item\.url/.test(musicProvidersJs),
    'music rule page URLs must not be mistaken for direct audio streams');
check(/ProxyConfig\.getProxies/.test(musicProvidersJs) && !/https:\/\/proxy\.corsfix\.com/.test(musicProvidersJs),
    'HTTPS rule audio must use a binary-capable proxy from the shared config, not a hard-coded fallback');
check(/setAttribute\('crossorigin', 'anonymous'\)/.test(musicReaderJs) &&
      /getProxies\(\{\s*kind:\s*'binary'\s*\}\)/.test(musicReaderJs) &&
      /removeAttribute\('crossorigin'\)/.test(musicReaderJs),
    'music player must send a browser Origin only for configured proxy URLs');
check(/MusicProviders\.isKnownProvider/.test(musicReaderJs),
    'music favorites must recognise rule provider ids');
// Genericity: no dead kinds, novel search/pagination, generic JSON pages,
// request headers and full-chain test coverage.
check(RuleSources.KINDS.indexOf('audio') === -1,
    'audio kind must not be offered without a consuming module');
check(RuleSources.KINDS.indexOf('gallery') === -1,
    'gallery must not be offered as a rule kind');
const legacyValidated = RuleSources.validate(Object.assign({}, good, { id: 'legacy', kind: 'gallery' }));
check(legacyValidated.ok && legacyValidated.rule.kind === 'comic',
    'legacy gallery rules must be migrated to comic on validation');
check(/pages\.search/.test(toNovel) && /hasMoreNovels = items\.length/.test(toNovel),
    'novel rules must use their search page and support pagination');
const ruleUi = fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8');
check(/KIND_FILTERS:\s*\['all', 'comic', 'video', 'novel', 'music', 'adult'\]/.test(ruleUi) &&
      /data-rule-kind/.test(ruleUi),
    'rule settings UI must expose all/comic/video/novel/music/adult filters');
check(/request\.headers/.test(fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8')) &&
      /function tryProxies\(url, consume, options\)/.test(
          fs.readFileSync(path.join(root, 'js', 'apiproxy.js'), 'utf8')),
    'rule request headers must be forwarded through the proxy pool');
check(/decoders\['json'\]/.test(fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8')) &&
      typeof RuleEngine.parseJson === 'function',
    'generic JSON page decoder must be registered');
const jsonRule = {
    version: 1, id: 'json-demo', name: 'JSON demo', kind: 'video', baseUrl: 'https://example.com',
    pages: { list: {
        url: 'https://example.com/api?page={page:1}', item: 'data.results', decode: 'json',
        fields: {
            id: 'id',
            title: 'info.name',
            cover: { path: 'image.url', absoluteUrl: true },
            url: { path: 'link', regex: '/(\\d+)$', replacement: '$1' }
        }
    } }
};
const jsonValidated = RuleSources.validate(jsonRule);
check(jsonValidated.ok, 'generic JSON rules must validate string and object field paths: ' +
      jsonValidated.errors.join('; '));
check(JSON.stringify(RuleEngine.parseJson(JSON.stringify({
    data: { results: [
        { id: 1, info: { name: 'A' }, image: { url: '/a.jpg' }, link: '/detail/11' },
        { id: 2, info: { name: 'B' }, image: { url: '/b.jpg' }, link: '/detail/22' }
    ] }
}), jsonValidated.rule.pages.list, jsonValidated.rule)) ===
      JSON.stringify([
          { id: '1', title: 'A', cover: 'https://example.com/a.jpg', url: '11' },
          { id: '2', title: 'B', cover: 'https://example.com/b.jpg', url: '22' }
      ]),
    'parseJson must resolve dot paths, regex and absolute URLs');
check(/self\.step\('search'/.test(fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8')) &&
      /name: 'detail'/.test(fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8')) &&
      /self\.step\('content'/.test(fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8')),
    'rule test button must exercise search, detail and content pages');
check(typeof RuleEngine.search === 'function',
    'RuleEngine must expose a search page runner');
const toAdultSrc = fs.readFileSync(path.join(root, 'js', 'toadult.js'), 'utf8');
check(/RuleEngine\.search\(/.test(toAdultSrc) && /RuleEngine\.search\(/.test(toComprehensive),
    'adult and theatre rule search must use pages.search, not a list URL override');
check(/sourceUrl:\s*ruleSourceUrl\(rule, category\)/.test(toAdultSrc) &&
      /sourceUrl:\s*ruleSourceUrl\(rule, category\)/.test(toComprehensive),
    'adult and theatre rule categories must override ctx.sourceUrl, not an ignored ctx.url');
check(/formatTestResult/.test(fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8')),
    'settings UI must display per-step test results');
const ruleUiSrc = fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8');
check(!/rule-source-message/.test(ruleUiSrc),
    'rule test results must not rely on the bottom Rule Sources status bar');
check(/act === 'test'[\s\S]{0,260}openEditor\(rule\)[\s\S]{0,260}runEditorTest\(\)/.test(ruleUiSrc),
    'rule lightning must open the existing rule editor and run its test');
check(/runEditorTest:\s*function/.test(ruleUiSrc) &&
      /testBtn\.addEventListener\('click', function\(\) \{ self\.runEditorTest\(\); \}\)/.test(ruleUiSrc),
    'the existing rule editor must own the shared test flow');
check(!/rule-test-modal/.test(html) && !/rule-test-modal/.test(ruleUiSrc),
    'rule test must reuse the rule editor instead of a second dialog');
check(/ErrorToast\.show\(self\.t\('rule_saved'/.test(ruleUiSrc),
    'rule save confirmation must use the shared toast now that the status bar is gone');
const templateRule = JSON.parse(new Function(ruleUiSrc + '\nreturn RuleSettingsUI.template();')());
const templateValidated = RuleSources.validate(Object.assign({}, templateRule, { name: 'Example site' }));
check(templateValidated.ok, 'Add rule source template must pass validation: ' +
      templateValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return templateRule.pages[name] && templateRule.pages[name].fields;
    }) && Array.isArray(templateRule.categories) && templateRule.request.headers,
    'Add rule source template must show every page type, categories and request headers');
check(templateRule.pages.search.decode === 'json' &&
      typeof templateRule.pages.search.fields.id === 'string' &&
      templateRule.pages.list.fields.cover.absoluteUrl === true,
    'Add rule source template must include JSON decode and HTML extractor examples');
const guideMatch = /<details id="rule-editor-guide"[\s\S]*?<\/details>/.exec(html);
check(!!guideMatch && !/data-i18n/.test(guideMatch[0]) &&
      /Rule writing guide/.test(guideMatch[0]) && /\{page:1\}/.test(guideMatch[0]) &&
      /\{pageOffset:200\}/.test(guideMatch[0]) && /decode: "json"/.test(guideMatch[0]),
    'rule editor must ship a static English writing guide, not translated strings');
['js/manga.js', 'js/tomanga.js', 'js/source-config.js', 'js/apiproxy.js'].forEach(function(file) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    check(!/jikan/i.test(source), file + ' must not contain the removed Jikan source');
});

check((html.match(/class="beta-badge">BETA<\/span>/g) || []).length === 1 &&
      /<div class="settings-nav-item" data-target="rule">[\s\S]{0,1200}?<span class="beta-badge">BETA<\/span>/.test(html) &&
      /\.beta-badge\s*\{/.test(fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8')) &&
      !/beta-badge/.test(fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8')),
    'BETA badge must appear only in the Rule Sources navigation item');

const ikunBuiltin = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'ikunzy'; });
const episodeTitle = ikunBuiltin.pages.detail.fields.title;
check(/\[\^\$\\r\\n\]/.test(episodeTitle.regex || '') && episodeTitle.replacement === '$1',
    'ikunzy episode titles must strip the raw "$ https://..." stream URL');

// Editing a built-in creates an explicit stored copy; list() prefers it, so
// the toggle must update that copy's enabled flag too.
const builtin = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'baozimh'; });
RuleSources.update(builtin.id, Object.assign({}, builtin, { name: 'Edited built-in', enabled: false }));
RuleSources.setEnabled(builtin.id, true);
check(RuleSources.get(builtin.id).enabled === true,
    'toggling an edited built-in rule must update its stored enabled flag');

const comprehensive = fs.readFileSync(path.join(root, 'js', 'comprehensive.js'), 'utf8');
check(/URL\.revokeObjectURL\(/.test(comprehensive) && /pagehide/.test(comprehensive),
    'rule video blob playlists must be revoked when replaced and on page hide');

const toMangaSrc = fs.readFileSync(path.join(root, 'js', 'tomanga.js'), 'utf8');
const toNovelSrc = fs.readFileSync(path.join(root, 'js', 'tonovel.js'), 'utf8');
check(/var mangaRequestSeq = 0;/.test(toMangaSrc) &&
      /if \(seq !== mangaRequestSeq\) return;/.test(toMangaSrc) &&
      (toMangaSrc.match(/mangaRequestSeq\+\+/g) || []).length >= 3,
    'manga lists must discard stale rule responses on source/category/search changes');
check(/if \(seq !== novelRequestSeq\) return;/.test(toNovelSrc) &&
      (toNovelSrc.match(/novelRequestSeq\+\+/g) || []).length >= 3,
    'novel lists must discard stale rule responses on source/category/search changes');

window.localStorage.setItem('ewtv-rule-sources', JSON.stringify({
    legacyStored: Object.assign({}, good, { id: 'legacyStored', kind: 'gallery' })
}));
check(RuleSources.get('legacyStored').kind === 'comic',
    'legacy gallery rules in local storage must load as comic');
window.localStorage.removeItem('ewtv-rule-sources');

// The Rule Sources UI must follow the same Sensitive Content gate as source dropdowns.
window.localStorage.removeItem('adult');
window.localStorage.removeItem('bannedcountries');
check(RuleSources.adultVisible() === false, 'adult rules are hidden while Sensitive Content is closed');
window.localStorage.setItem('adult', 'open');
check(RuleSources.adultVisible() === true, 'adult rules are visible while Sensitive Content is open');
check(RuleSources.getEnabled('adult').some(function(r) { return r.id === 'xvideos'; }),
    'enabled XVideos rule must appear once Sensitive Content is unlocked');
window.localStorage.setItem('bannedcountries', 'true');
check(RuleSources.adultVisible() === false, 'adult rules stay hidden in banned countries');
check(!RuleSources.getEnabled('adult').some(function(r) { return r.id === 'xvideos'; }),
    'XVideos must stay hidden in banned countries even when adult=open');
window.localStorage.removeItem('bannedcountries');
window.localStorage.removeItem('adult');

// Restore Default: the panel button reuses the existing background-reset
// label instead of adding a new key to 96 locale files.
RuleSources.add(Object.assign({}, good, { id: 'restore-demo', name: 'Restore demo' }));
RuleSources.setEnabled('baozimh', true);
RuleSources.remove('pica177');
check(RuleSources.get('restore-demo') && RuleSources.get('baozimh') && RuleSources.get('baozimh').enabled,
    'restore test needs saved, enabled and deleted overrides');
check(RuleSources.restoreDefaults() === true, 'restoreDefaults should clear rule storage');
check(RuleSources.storedList().length === 0 && Object.keys(RuleSources.builtinEnabled()).length === 0 &&
      RuleSources.builtinDeleted().length === 0, 'restoreDefaults must clear rules and built-in overrides');
check(RuleSources.get('pica177') && RuleSources.get('baozimh').enabled === false,
    'restoreDefaults must bring back deleted built-ins and their shipped enabled state');
check(RuleSources.list().length === RuleSources.BUILTIN_RULES.length,
    'restoreDefaults must leave exactly the shipped rules');

const ruleUiSource = fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8');
check(/data-act="restore-defaults"/.test(ruleUiSource),
    'Rule Sources panel must offer a Restore Default button');
check(/rule_restore_title/.test(ruleUiSource) && /rule_restore_msg/.test(ruleUiSource) &&
      /rule_restore_done/.test(ruleUiSource) &&
      !/settings_bg_reset_done/.test(ruleUiSource) && !/rule_delete_msg[\s\S]{0,200}restore-defaults/.test(ruleUiSource),
    'Restore Default must use rule-specific confirm/toast copy, not background/delete text');
check(/act === 'restore-defaults'[\s\S]{0,600}RuleSources\.restoreDefaults\(\)[\s\S]{0,300}self\.render\(container\)/.test(ruleUiSource),
    'Restore Default must reset the rules and re-render the panel');
check(/act === 'test'[\s\S]{0,120}if \(!this\.openEditor\(rule\)\) return;[\s\S]{0,80}this\.runEditorTest\(\)/.test(ruleUiSource),
    'list Test must not run when the editor failed to open');
check(/if \(!overlay \|\| !textarea \|\| !idEl\) return false;/.test(ruleUiSource),
    'openEditor must report failure when required DOM nodes are missing');
const ruleActionsCss = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
check(/\.rule-actions\s*\{[^}]*gap:/.test(ruleActionsCss),
    'Restore Default and Add rule source buttons must have a gap');
check(/adultVisible/.test(ruleUiSource), 'Rule Settings UI must read the shared adult gate');
check(/kind === 'adult' && !adultVisible\) return/.test(ruleUiSource),
    'adult option must be omitted from rule type dropdown/tabs while the gate is closed');
check(/rule\.adult && adultVisible/.test(ruleUiSource),
    'adult badge must be omitted from My rule sources while the gate is closed');
check(/refreshAdultVisibility/.test(ruleUiSource),
    'Rule Settings UI must expose a refresh hook for the sensitive toggle');
check(/RuleSettingsUI\.refreshAdultVisibility/.test(fs.readFileSync(path.join(root, 'js', 'index.js'), 'utf8')),
    'Sensitive Content toggle must refresh Rule Sources visibility');
check(/adultVisible\(\)/.test(fs.readFileSync(path.join(root, 'js', 'rule-sources.js'), 'utf8')),
    'getEnabled must share the adultVisible gate');

// Doramichi: experimental disabled-by-default short-drama video rule. Its list
// and search pages use article selectors; detail reads the RSC bookId/serials;
// content resolves an AES-GCM encrypted /api/episode-source descriptor into a
// signed HLS URL via a JSON-capable proxy.
const dmRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'doramichi'; });
check(dmRule && dmRule.kind === 'video' && dmRule.adult === false && dmRule.enabled === false,
    'shipped Doramichi rule must be a general video source that is disabled by default');
const dmValidated = RuleSources.validate(dmRule);
check(dmValidated.ok, 'shipped Doramichi rule must validate: ' + dmValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return dmRule.pages[name] && dmRule.pages[name].fields;
    }) && dmRule.pages.list.item === 'article' &&
      dmRule.pages.search.url.indexOf('{keyword}') !== -1 &&
      dmRule.pages.search.url.indexOf('{page:1}') !== -1 &&
      dmRule.pages.detail.url.indexOf('{idCode}') !== -1 &&
      dmRule.pages.content.url.indexOf('{cidCode}') !== -1 &&
      dmRule.pages.detail.decode === 'doramichi-episodes' &&
      dmRule.pages.content.decode === 'doramichi-stream' &&
      !dmRule.request.cacheBust && !dmRule.request.kind &&
      !(dmRule.pages.content.request && dmRule.pages.content.request.kind) &&
      Array.isArray(dmRule.categories) && dmRule.categories.length >= 4 &&
      dmRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }),
    'shipped Doramichi rule must define paginated list/search, RSC detail, encrypted content and categories');
const dmCard = {
    textContent: '黒のメイド', innerHTML: '',
    getAttribute: function(name) {
        const attrs = {
            'href': '/dorama/黒のメイド',
            'aria-label': '黒のメイド',
            'src': 'https://acf.goodshort.com/videobook/202601/cover-2l8Dk0zR70.jpg?w=3840'
        };
        return attrs[name] || '';
    },
    querySelector: function(sel) { return sel === 'h3 a' ? { textContent: '黒のメイド' } : this; }
};
check(RuleEngine.extract(dmCard, dmRule.pages.list.fields.id, dmRule) === '黒のメイド' &&
      RuleEngine.extract(dmCard, dmRule.pages.list.fields.title, dmRule) === '黒のメイド' &&
      RuleEngine.extract(dmCard, dmRule.pages.list.fields.cover, dmRule) ===
        'https://acf.goodshort.com/videobook/202601/cover-2l8Dk0zR70.jpg?w=640' &&
      RuleEngine.extract(dmCard, dmRule.pages.list.fields.url, dmRule) ===
        'https://doramichi.com/dorama/%E9%BB%92%E3%81%AE%E3%83%A1%E3%82%A4%E3%83%89',
    'Doramichi card extractors must decode the series slug, title, downscaled cover and absolute link');
const dmOssCard = Object.assign({}, dmCard, {
    getAttribute: function(name) {
        return name === 'src'
            ? 'https://v-mps.crazymaplestudios.com/images/a.jpg?x-oss-process=image/resize,w_3840/format,webp'
            : dmCard.getAttribute(name);
    }
});
check(RuleEngine.extract(dmOssCard, dmRule.pages.search.fields.cover, dmRule) ===
        'https://v-mps.crazymaplestudios.com/images/a.jpg?x-oss-process=image/resize,w_640/format,webp',
    'Doramichi search cover extractor must also downscale OSS w_3840 parameters');
const dmRsc = '<html><meta property="og:image" content="https://acf.goodshort.com/cover.jpg" />' +
    '<script>self.__next_f.push([1,"{\\"bookId\\":\\"31001257893\\",\\"episodes\\":[' +
    '{\\"serial_number\\":2},{\\"serial_number\\":1},{\\"serial_number\\":1}]}"])</script></html>';
const dmEpisodes = RuleEngine.decoders['doramichi-episodes'].call(RuleEngine, dmRsc);
check(dmEpisodes.length === 2 && dmEpisodes[0].id === '1' && dmEpisodes[1].id === '2' &&
      dmEpisodes[0].title === 'Episode 1' && dmEpisodes[0].cover === 'https://acf.goodshort.com/cover.jpg',
    'Doramichi detail decoder must return unique sorted episodes from the RSC stream: ' + JSON.stringify(dmEpisodes));
const dmHls = 'https://v3.goodshort.com/mts/books/893/31001257893/639606/wjyjslzqsj.m3u8?expiredTime=1799075250&tul=abc';
const dmCipher = require('crypto');
const dmIv = dmCipher.randomBytes(12);
const dmCtr = dmCipher.createCipheriv('aes-256-gcm', Buffer.from(dmRule.pages.content.key, 'base64'), dmIv);
const dmEnc = Buffer.concat([dmIv, Buffer.concat([dmCtr.update(dmHls), dmCtr.final()]), dmCtr.getAuthTag()]).toString('base64');
const dmApiBody = JSON.stringify({ descriptor: { source: 'GoodShort', chain: [
    { type: 'goodshort', source: 'GoodShort', enc: dmEnc }
] } });
const dmFetches = [];
global.fetchWithProxy = function(url, options) {
    dmFetches.push({ url: url, options: options || {} });
    if (url.indexOf('/api/episode-source/') !== -1) return Promise.resolve(dmApiBody);
    return Promise.resolve(dmRsc);
};
const dmChecks = Promise.all([
    RuleEngine.content(dmRule, { idCode: '黒のメイド', cidCode: '2', page: 1 }),
    RuleEngine.detail(dmRule, { idCode: '黒のメイド', page: 1 })
]).then(function(results) {
    delete global.fetchWithProxy;
    const streams = results[0], episodes = results[1];
    const apiCall = dmFetches.filter(function(f) { return f.url.indexOf('/api/episode-source/') !== -1; })[0];
    check(episodes.length === 2 && episodes[1].id === '2',
        'Doramichi RuleEngine.detail must expose episode serials as chapter ids');
    check(!!apiCall && apiCall.url.indexOf('/api/episode-source/31001257893/2?lang=ja') !== -1 &&
          apiCall.options.kind === 'json' && apiCall.options.cacheBust,
        'Doramichi content page must request the uncached JSON episode-source endpoint for the selected serial');
    check(streams.length === 1 && streams[0].id === '2' && streams[0].url === dmHls,
        'Doramichi content decoder must AES-GCM decrypt the signed HLS URL: ' + JSON.stringify(streams));
}, function(error) {
    delete global.fetchWithProxy;
    check(false, 'Doramichi content/decrypt chain failed: ' + (error && error.message || error));
});

const dmEmbeddedChecks = dmChecks.then(function() {
    const dmEmbeddedHtml = '<script>self.__next_f.push([1,"{\\"bookId\\":\\"31001257893\\",\\"sourceFirst\\":' +
        '{\\"chain\\":[{\\"enc\\":\\"' + dmEnc + '\\"}]}}"])</script>';
    let dmEmbeddedFetched = false;
    global.fetchWithProxy = function() { dmEmbeddedFetched = true; return Promise.reject(new Error('unexpected API call')); };
    return RuleEngine.decoders['doramichi-stream'].call(
        RuleEngine, dmEmbeddedHtml, dmRule.pages.content, dmRule, { cidCode: '1' }
    ).then(function(streams) {
        delete global.fetchWithProxy;
        check(!dmEmbeddedFetched && streams.length === 1 && streams[0].url === dmHls,
            'Doramichi content decoder must prefer the encrypted chain embedded in the episode RSC: ' + JSON.stringify(streams));
    }, function(error) {
        delete global.fetchWithProxy;
        check(false, 'Doramichi embedded-chain decode failed: ' + (error && error.message || error));
    });
});

check(/check-rule-sources\.js/.test(workflow), 'CI must run check-rule-sources.js');

// Exercise the music adapter with a stubbed rule engine: category URLs,
// chapter playback and search-result → first-chapter playback.
const originalRulePage = RuleEngine.page;
const rulePageCalls = [];
RuleEngine.page = function (rule, name, ctx) {
    rulePageCalls.push({ name: name, ruleId: rule && rule.id, ctx: ctx || {} });
    if (name === 'list' || name === 'search') {
        return Promise.resolve([{
            id: 'book-1', title: 'Audiobook',
            url: 'http://www.yuetingba.cn/book/detail/book-1',
            cover: 'http://www.yuetingba.cn/cover.jpg'
        }]);
    }
    if (name === 'detail') {
        if (rule.id === 'audiobooksfree') {
            return Promise.resolve([{
                id: 'https://mp3.audiobooks.free/dracula/chapter-01.mp3',
                title: 'Chapter 1',
                playableUrl: 'https://mp3.audiobooks.free/dracula/chapter-01.mp3'
            }]);
        }
        return Promise.resolve([{
            id: 'chapter-1', title: 'Chapter 1',
            url: 'http://www.yuetingba.cn/book/ting/chapter-1'
        }]);
    }
    if (name === 'content') {
        return Promise.resolve([{ playableUrl: 'http://example.com/a.mp3' }]);
    }
    return Promise.resolve([]);
};
let customProxies = [];
const binaryProxy = 'https://cors.luckydesigner.workers.dev/?';
global.ProxyConfig = {
    getCustom: function () { return customProxies; },
    getProxies: function (options) {
        if (!options || options.kind !== 'binary') return [];
        return customProxies.filter(function (p) { return p && p.enabled && p.url; })
            .map(function (p) { return p.url; }).concat([binaryProxy]);
    },
    buildUrl: function (prefix, target) { return prefix + encodeURIComponent(target); }
};
window.location = { protocol: 'https:' };
eval(fs.readFileSync(path.join(root, 'js', 'music-providers.js'), 'utf8'));
RuleSources.setEnabled('yuetingba', true);
RuleSources.setEnabled('audiobooksfree', true);
const musicProviderId = 'rule:yuetingba';
const abfMusicProviderId = 'rule:audiobooksfree';
const expectedAudio = binaryProxy + 'http%3A%2F%2Fexample.com%2Fa.mp3';
const expectedAbfAudio = 'https://mp3.audiobooks.free/dracula/chapter-01.mp3';
const musicChecks = [
    window.MusicProviders.listArtists({
        provider: musicProviderId, filter: { type: 'rule', value: '1' }, page: 3
    }).then(function (list) {
        const categoryCall = rulePageCalls.filter(function (call) {
            return call.name === 'list' && call.ctx.sourceUrl;
        }).pop();
        check(list.length === 1 && list[0].id === 'book-1',
            'music rule category list must normalize rule items');
        check(!!categoryCall && categoryCall.ctx.sourceUrl === ytbRule.categories[2].url &&
              categoryCall.ctx.page === 3,
            'music rule categories must override the list URL with their configured URL');
    }),
    window.MusicProviders.listTracks({ provider: musicProviderId, artistId: 'book-1', page: 2 })
        .then(function (tracks) {
            check(tracks.length === 1 && tracks[0].playableUrl === '' &&
                  tracks[0].sourceKind === 'chapter',
                'music rule chapter pages must not be treated as direct audio URLs');
            check(rulePageCalls.some(function (call) {
                return call.name === 'detail' && call.ctx.page === 2;
            }), 'music rule chapter lists must pass the requested page to the detail rule');
            return window.MusicProviders.resolvePlayableUrl(tracks[0]).then(function (url) {
                const contentCall = rulePageCalls.filter(function (call) {
                    return call.name === 'content';
                }).pop();
                check(url === expectedAudio, 'music rule chapter must resolve through its content page');
                check(!!contentCall && contentCall.ctx.idCode === 'book-1' &&
                      contentCall.ctx.cidCode === 'chapter-1',
                    'music rule content request must carry the book and chapter ids');
            });
        }),
    window.MusicProviders.searchTracks({ provider: musicProviderId, query: 'test' })
        .then(function (tracks) {
            check(tracks.length === 1 && tracks[0].playableUrl === '' &&
                  tracks[0].sourceKind === 'book',
                'music rule search results must be marked as books, not audio');
            return window.MusicProviders.resolvePlayableUrl(tracks[0]).then(function (url) {
                const detailCall = rulePageCalls.filter(function (call) {
                    return call.name === 'detail';
                }).pop();
                check(url === expectedAudio,
                    'music rule search result must play through its first chapter');
                check(!!detailCall && detailCall.ctx.idCode === 'book-1',
                    'music rule search playback must load the book detail page');
            });
        }),
    window.MusicProviders.searchTracks({ provider: abfMusicProviderId, query: 'dracula' })
        .then(function (tracks) {
            check(tracks.length === 1 && tracks[0].sourceKind === 'book' &&
                  tracks[0].playableUrl === '',
                'audiobooksfree search results must be treated as books');
            const contentCallsBefore = rulePageCalls.filter(function (call) {
                return call.name === 'content' && call.ruleId === 'audiobooksfree';
            }).length;
            return window.MusicProviders.resolvePlayableUrl(tracks[0]).then(function (url) {
                const contentCalls = rulePageCalls.filter(function (call) {
                    return call.name === 'content' && call.ruleId === 'audiobooksfree';
                });
                check(url === expectedAbfAudio,
                    'audiobooksfree search playback must use the chapter direct HTTPS audio');
                check(contentCalls.length === contentCallsBefore,
                    'audiobooksfree search playback must not request a content page');
            });
        })
];

Promise.all(musicChecks.concat([dmChecks, dmEmbeddedChecks])).then(function () {
    customProxies = [
        { enabled: false, url: 'https://disabled.example/?url=' },
        { enabled: true, url: 'https://proxy.example/?url=' }
    ];
    return window.MusicProviders.resolvePlayableUrl({
        provider: musicProviderId,
        playableUrl: 'http://example.com/b.mp3'
    }).then(function (url) {
        check(url === 'https://proxy.example/?url=http%3A%2F%2Fexample.com%2Fb.mp3',
            'HTTPS music playback must prefer an enabled custom proxy over the fallback');
    });
}).then(function () {
    RuleSources.setEnabled('yuetingba', false);
    RuleSources.setEnabled('audiobooksfree', false);
    RuleEngine.page = originalRulePage;
    delete global.ProxyConfig;
    if (failed) {
        console.log('rule sources: ' + failed + ' FAILED');
        process.exit(1);
    }
    console.log('rule sources: ALL OK');
}, function (error) {
    RuleSources.setEnabled('yuetingba', false);
    RuleSources.setEnabled('audiobooksfree', false);
    RuleEngine.page = originalRulePage;
    delete global.ProxyConfig;
    console.log('rule sources: FAILED with ' + (error && error.stack || error));
    process.exit(1);
});

