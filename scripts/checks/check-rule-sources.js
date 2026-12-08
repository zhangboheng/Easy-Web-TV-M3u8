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
check(RuleEngine.fill('https://example.com/comic/{idCode:}/{cidCode}/{keyword:}',
    { idCode: 'a/b', cidCode: '12', keyword: 'one two' }) ===
    'https://example.com/comic/a%2Fb/12/one%20two',
    'id/cid/keyword placeholders must accept both {name} and {name:}');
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
check(RuleSources.getEnabled('comic').every(function(r) { return r.id !== 'pica177'; }),
    'the adult 177pica rule must stay hidden while the adult gate is closed');
const mtRule = RuleSources.BUILTIN_RULES.find(function(r) { return r.id === 'mangatown'; });
check(mtRule && mtRule.enabled === false && mtRule.adult === false && mtRule.kind === 'comic',
    'shipped MangaTown rule must be a general manga source that is disabled by default');
const mtValidated = RuleSources.validate(mtRule);
check(mtValidated.ok, 'shipped MangaTown rule must validate: ' + mtValidated.errors.join('; '));
check(['list', 'detail', 'content', 'search'].every(function(name) {
        return mtRule.pages[name] && mtRule.pages[name].fields;
    }) && Array.isArray(mtRule.categories) && mtRule.categories.length >= 3 &&
      mtRule.categories.every(function(cat) { return cat.url.indexOf('{page:1}') !== -1; }) &&
      mtRule.pages.content.url.indexOf('{page:1}') !== -1,
    'shipped MangaTown rule must define paginated list/detail/content/search and categories');
check(RuleSources.getEnabled('comic').every(function(r) { return r.id !== 'mangatown'; }),
    'shipped MangaTown rule must stay hidden until enabled');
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
const ruleEngineSrc = fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8');
check(/page:\s*function/.test(ruleEngineSrc) && /detail:\s*function/.test(ruleEngineSrc) &&
      /content:\s*function/.test(ruleEngineSrc) && /ctx\.sourceUrl/.test(ruleEngineSrc),
    'RuleEngine must expose generic page/detail/content consumers and category URL override');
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
check(/loadRuleNovel/.test(novelReaderJs) && /RuleEngine\.content/.test(novelReaderJs) &&
      /RuleEngine\.detail/.test(novelReaderJs) && /decodeXbiqugePayload/.test(novelReaderJs) &&
      /source === 'rule'/.test(novelReaderJs) && /srcParam === 'rule' && bookIdParam/.test(novelReaderJs),
    'novel reader must support rule detail chapters, content text and encrypted chapter decode');
check(RuleSources.KINDS.indexOf('video') !== -1,
    'rule sources must accept kind=video');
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
check(/rule\.request\.headers/.test(fs.readFileSync(path.join(root, 'js', 'rule-engine.js'), 'utf8')) &&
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
check(/formatTestResult/.test(fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8')),
    'settings UI must display per-step test results');
const ruleUiSrc = fs.readFileSync(path.join(root, 'js', 'rule-settings-ui.js'), 'utf8');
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
      /decode: "json"/.test(guideMatch[0]),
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

check(/check-rule-sources\.js/.test(workflow), 'CI must run check-rule-sources.js');

if (failed) {
    console.log('rule sources: ' + failed + ' FAILED');
    process.exit(1);
}
console.log('rule sources: ALL OK');

