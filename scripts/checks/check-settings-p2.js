// Settings P2 check (run with node).
// Usage: node scripts/checks/check-settings-p2.js
//
// Guards the four P2 polish items: complete locale coverage for the Settings
// strings, auto-computed nav badges (no hand-maintained numbers), an auditable
// version changelog in js/changelog.js, and the settings search + focus trap.
// Also guards the two a11y gaps found while auditing: accessible names must
// follow the UI language, and a stacked dialog must own Tab and Escape.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('index.html');
const js = read('js/index.js');
const css = read('css/style.css');
const changelog = read('js/changelog.js');
const sw = read('sw.js');
const workflow = read('.github/workflows/checks.yml');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };
// Method body lookup scoped to SettingsModal: other objects define init()/hide()
// too, so an unscoped regex would match the wrong one.
const settingsStart = js.indexOf('const SettingsModal');
const settingsBlock = settingsStart === -1 ? '' : js.slice(settingsStart, js.indexOf('\n};', settingsStart));
const method = (name) => {
    const at = settingsBlock.indexOf(name + ': function');
    if (at === -1) return '';
    const rest = settingsBlock.slice(at);
    const end = rest.search(/\n    \},?\n/);
    return end === -1 ? rest : rest.slice(0, end);
};

// --- A: every locale exposes the full en key set ----------------------------
// The dictionaries are split: js/translations.js holds the en baseline plus the
// loader, js/locales/<code>.js holds one locale each. Evaluate the core, then
// register every file the way the browser does, and compare key sets.
const localeDir = path.join(root, 'js', 'locales');
const localeFiles = fs.existsSync(localeDir)
    ? fs.readdirSync(localeDir).filter((f) => f.endsWith('.js')).map((f) => f.replace(/\.js$/, ''))
    : [];
const sandbox = {
    window: {}, document: { addEventListener() {}, createElement: () => ({}), head: { appendChild() {} } },
    navigator: { language: 'en' }, console
};
sandbox.window = sandbox;
vm.runInNewContext(read('js/translations.js') +
    '\n;globalThis.__t = translations; globalThis.__k = KNOWN_LOCALES;', sandbox);
const coreLocaleKeys = Object.keys(sandbox.__t || {});
const gaps = [];
localeFiles.forEach((code) => {
    vm.runInContext(fs.readFileSync(path.join(localeDir, code + '.js'), 'utf8'), sandbox);
    const dict = sandbox.__t[code];
    if (!dict) { gaps.push(code + ' (not registered)'); return; }
    Object.keys(sandbox.__t.en).forEach((key) => {
        if (!(key in dict)) gaps.push(code + '.' + key);
    });
});
const enKeys = Object.keys(sandbox.__t.en);
const knownLocales = sandbox.__k || [];
check(Array.isArray(knownLocales) && knownLocales.length >= 90,
    'translations.js must expose the full locale list, found ' + knownLocales.length);
check(knownLocales.length === localeFiles.length,
    'KNOWN_LOCALES (' + knownLocales.length + ') and js/locales/ (' + localeFiles.length + ') disagree');
check(coreLocaleKeys.length === 1 && coreLocaleKeys[0] === 'en',
    'js/translations.js must inline only the en baseline, found: ' + coreLocaleKeys.join(', '));
check(gaps.length === 0,
    'every locale must expose all ' + enKeys.length + ' en keys, missing: ' + gaps.slice(0, 5).join(', '));
check(/function registerLocale\(/.test(read('js/translations.js')) &&
      /if \(!\(key in dict\)\) dict\[key\] = translations\.en\[key\]/.test(read('js/translations.js')),
    'translations.js must normalise missing keys when a locale registers (registerLocale)');

// --- B: nav badges are computed, never hardcoded ---------------------------
check(!/<span class="nav-badge">\d+<\/span>/.test(html),
    'index.html must not hardcode nav badge numbers; SettingsModal.updateNavBadges() owns them');
check(/updateNavBadges:\s*function/.test(js), 'SettingsModal must implement updateNavBadges()');
check(/_visibleItemCount:\s*function/.test(js), 'updateNavBadges must count visible rows via _visibleItemCount()');
check(/this\.updateNavBadges\(\);/.test(method('init')),
    'SettingsModal.init() must populate the badges on load');
check(/this\.updateNavBadges\(\);/.test(method('syncPornVisibility')),
    'syncPornVisibility() must refresh the badges (sensitive content changes row visibility)');
check(/badge\.textContent !== text/.test(js), 'updateNavBadges must keep the DOM in sync');

// --- C: changelog lives in js/changelog.js and is validated ----------------
const logSandbox = { window: {} };
vm.runInNewContext(changelog, logSandbox);
const entries = logSandbox.window.EWTV_CHANGELOG;
check(Array.isArray(entries) && entries.length >= 41,
    'js/changelog.js must list every release, found ' + (entries && entries.length));
if (Array.isArray(entries)) {
    const badFormat = entries.filter((e) => !/^\[\d{4}-\d{2}-\d{2}\] \S/.test(e));
    check(badFormat.length === 0, 'changelog entries must look like "[YYYY-MM-DD] ...": ' + badFormat[0]);
    const versions = entries.map((e) => (e.match(/V(\d+\.\d+\.\d+)\b/) || [])[1]).filter(Boolean);
    const dupes = versions.filter((v, i) => versions.indexOf(v) !== i);
    check(dupes.length === 0, 'changelog must not repeat a version: ' + dupes.join(', '));
    const dates = entries.map((e) => e.slice(1, 11));
    const outOfOrder = dates.filter((d, i) => i > 0 && d > dates[i - 1]);
    check(outOfOrder.length === 0, 'changelog must be newest first, saw ' + outOfOrder[0]);
    const version = (read('js/version.js').match(/EWTV_VERSION\s*=\s*'([^']+)'/) || [])[1];
    check(versions[0] === version,
        'first changelog entry must be V' + version + ', found V' + versions[0]);
}
check(!/<p>\[\d{4}-\d{2}-\d{2}\]/.test(js),
    'js/index.js must render the changelog from data, not inline <p> entries');
check(/window\.EWTV_CHANGELOG/.test(js), 'js/index.js must render window.EWTV_CHANGELOG');
check(html.indexOf('js/changelog.js') !== -1 &&
    html.indexOf('js/changelog.js') < html.indexOf('js/index.js'),
    'index.html must load js/changelog.js before js/index.js');
check(/'\/js\/changelog\.js'/.test(sw), 'sw.js must precache /js/changelog.js');
check(/changelogSource/.test(read('scripts/checks/check-version.js')),
    'check-version.js must read the changelog from js/changelog.js');

// --- D: settings search + focus trap --------------------------------------
check(/id="settings-search"/.test(html), 'Settings must offer a search input');
check(/data-i18n-placeholder="settings_search_placeholder"/.test(html),
    'the search input needs a translated placeholder');
check(/id="settings-search-empty"/.test(html), 'Settings search needs an empty-state hint');
check(/filterSettings:\s*function/.test(js), 'SettingsModal must implement filterSettings()');
check(/DOM\.on\('#settings-search', 'input'/.test(js), 'the search input must filter on input');
check(/trapFocus:\s*function/.test(js), 'SettingsModal must trap Tab inside the dialog');
check(/SettingsModal\.trapFocus\(e\)/.test(js), 'the focus trap must be bound to keydown');
check(/this\.clearSearch\(\);/.test(method('hide')),
    'hide() must clear the search so the panel reopens complete');
check(/isLockedHidden:\s*function/.test(js) && /setLockedHidden:\s*function/.test(js),
    'SettingsModal must separate locked-hidden policy state from search filtering');
const filterFn = method('filterSettings');
check(filterFn.indexOf('isLockedHidden') !== -1 && filterFn.indexOf('settings-search-hidden') !== -1 &&
      filterFn.indexOf('style.display') === -1,
    'settings search must not clear locked hidden rows or write inline display');
check(js.indexOf('SettingsModal.setLockedHidden(sensitiveSetting, true)') !== -1,
    'banned-country policy must lock the Sensitive Content row instead of only hiding it inline');
check(method('syncPornVisibility').indexOf('setLockedHidden(pornBtn') !== -1 &&
      method('syncPornVisibility').indexOf('setLockedHidden(pornPanel') !== -1,
    'Porn tab and panel must use locked-hidden state');
check(method('_visibleItemCount').indexOf('isLockedHidden') !== -1 &&
      method('_visibleItemCount').indexOf('settings-search-hidden') !== -1,
    'nav badges must exclude locked-hidden and search-filtered rows');
check(js.indexOf('SettingsModal.isLockedHidden(item)') !== -1,
    'banned-country badge count must exclude locked-hidden rows');
check(/\.settings-item\[data-locked-hidden="true"\]/.test(css) &&
      /\.settings-item\.settings-search-hidden/.test(css) &&
      /\.source-type-btn\[data-locked-hidden="true"\]/.test(css) &&
      /display:\s*none\s*!important/.test(css),
    'CSS must keep policy-hidden and search-hidden rows hidden independently');


check(/check-settings-p2\.js/.test(workflow), 'checks.yml must run check-settings-p2.js');

// --- E: accessible names follow the UI language ---------------------------
// Icon-only controls have no visible text, so their aria-label is the whole
// accessible name. Hardcoding it in English leaves screen-reader users hearing
// the wrong language on a translated UI, and nothing in the markup tells
// anyone the label needs translating.
const translationsSrc = read('js/translations.js');
check(/\[data-i18n-aria-label\]/.test(translationsSrc),
    'translations.js must translate [data-i18n-aria-label] attributes');
const ariaKeys = Array.from(html.matchAll(/data-i18n-aria-label="([^"]+)"/g)).map((m) => m[1]);
check(ariaKeys.length >= 10,
    'icon-only controls must declare data-i18n-aria-label, found ' + ariaKeys.length);
const unknownAria = Array.from(new Set(ariaKeys)).filter((k) => !(k in sandbox.__t.en));
check(unknownAria.length === 0,
    'data-i18n-aria-label points at unknown keys: ' + unknownAria.join(', '));
// Proper nouns stay in their own language; everything else must be translatable.
const PROPER_NOUNS = ['GitHub Profile', 'YouTube Channel', 'Telegram Channel', 'WeChat'];
const untranslatedAria = Array.from(html.matchAll(/<[^>]*\saria-label="([^"]+)"[^>]*>/g))
    .filter((m) => m[0].indexOf('data-i18n-aria-label') === -1)
    .map((m) => m[1])
    .filter((label) => PROPER_NOUNS.indexOf(label) === -1);
check(untranslatedAria.length === 0,
    'these aria-labels need data-i18n-aria-label: ' + untranslatedAria.join(' | '));
check(!/setAttribute\('aria-label',\s*'(Open menu|Close settings|Switch to)/.test(js),
    'js/index.js must resolve dynamic aria-labels through the i18n table');
check(/syncMenuAria:\s*function/.test(js) && /data-i18n-aria-label="aria_open_menu"/.test(html),
    'the menu button label must follow both the language and the open state');
check(/ewtv:language-applied/.test(translationsSrc) && /ewtv:language-applied/.test(js),
    'a language switch must re-apply the labels the shell renders itself');

// --- F: a stacked dialog owns focus and Escape ----------------------------
// Settings > reset/clear opens the themed confirm dialog on top of the panel.
// Without an owner, Tab walks the page behind two overlays and Escape closes
// the panel under the dialog.
const confirmAt = js.indexOf('const ConfirmModal = {');
const confirmBlock = confirmAt === -1 ? '' : js.slice(confirmAt, js.indexOf('\n};', confirmAt));
check(/function trapFocusWithin\(/.test(js), 'the dialogs must share one focus-trap helper');
check(/trapFocusWithin:\s*function|trapFocusWithin\(DOM\.\$\('#settings-modal'\), e\)/.test(js),
    'SettingsModal.trapFocus must delegate to the shared helper');
check(/trapFocusWithin\(DOM\.\$\('#confirm-modal'\), e\)/.test(confirmBlock),
    'the confirm dialog must trap Tab while it is on top');
check(/this\.lastFocused = document\.activeElement/.test(confirmBlock),
    'ConfirmModal.show() must remember the opener so focus can come back');
check(/restore\.focus\(\);/.test(confirmBlock),
    'ConfirmModal.hide() must return focus to the opener');
check(/DOM\.hasClass\('#confirm-modal', 'show'\)/.test(method('trapFocus')),
    'SettingsModal.trapFocus must yield to a stacked confirm dialog');
check(/if \(DOM\.hasClass\('#confirm-modal', 'show'\)\) return;/.test(method('bindEvents')),
    'Escape must not close the settings panel while a confirm dialog is open');
check(/trapFocusWithin\(DOM\.\$\('#version-history-modal'\), e\)/.test(js),
    'the version history dialog must trap Tab while it is on top');

// --- Search must not become the remembered page ---------------------------
check(/\{ persist: false \}/.test(method('filterSettings')),
    'filterSettings must jump to the match with { persist: false }');
check(/persist !== false/.test(method('afterShowPage')),
    'afterShowPage must skip the settings_last_page write when persist is false');
check(/options\.persist === false/.test(method('showPage')),
    'showPage must accept a persist option instead of always remembering the page');

// --- Storage stats: one read per metric, explicit scope -------------------
check(/versionPromise/.test(js) && /if \(!this\.versionPromise\)/.test(js),
    'AppUpdate.showCachedVersion must read sw.js once per page load');
check(/entries: reqs\.length/.test(js) && /content-length/i.test(js),
    'cacheStats must count files and prefer Content-Length over reading every blob');
check(/Cache Storage: \{n\} files/.test(js) && /This site uses \{size\} in total/.test(js),
    'the storage rows must label the Cache Storage and whole-origin scopes');
check(/_stat_one'/.test(js) && /_stat_one: /.test(read('js/translations.js')),
    'the storage counters must use a singular string when the count is 1');

// --- G: strings composed in JS follow the language too ---------------------
// applyTranslation only rewrites the markup table. The counters, the proxy
// health line and the cached version are built in JS, so they need their own
// refresh - and a live health line must never carry data-i18n, or a language
// switch would replace "2 proxies cooling down" with "All proxies are healthy".
const langHandler = (js.match(/ewtv:language-applied[\s\S]*?\n        \}\);/) || [''])[0];
check(/id="proxy-health-summary"/.test(html) &&
      !/id="proxy-health-summary"[^>]*data-i18n=/.test(html),
    '#proxy-health-summary must not carry data-i18n (it reports live cooldown state)');
check(html.indexOf('data-i18n="settings_proxy_title"') !== -1 &&
      html.indexOf('id="proxy-health-summary"') > html.indexOf('data-i18n="settings_proxy_title"') &&
      html.indexOf('id="proxy-health-summary"') < html.indexOf('data-i18n="settings_proxy_builtin"'),
    'Proxy Health must sit inside the Proxy Settings section, before the built-in proxy list');

check(/refreshStorageStats\(\)/.test(langHandler),
    'a language switch must rebuild the storage counters');
check(/renderHealthSummary/.test(langHandler),
    'a language switch must rebuild the proxy health line');
check(/showCachedVersion/.test(langHandler) && /AppUpdate\.versionPromise/.test(langHandler),
    'a language switch must rebuild the cached-version label without re-reading sw.js');
// "This deletes 1 saved entries" is wrong in every language that inflects.
check(/settings_userdata_confirm_msg_one: "/.test(read('js/translations.js')) &&
      /_confirm_msg_one' : 'settings_userdata_confirm_msg'/.test(method('clearUserData')),
    'the clear-history confirm must use a singular message for exactly one entry');
check(/settings_proxy_health_summary_one: "/.test(read('js/translations.js')) &&
      /cooling\.length === 1/.test(js) &&
      /settings_proxy_health_summary_one/.test(js),
    'the proxy health line must use a singular message for exactly one cooldown');
// --- H: the update button tells the truth ---------------------------------
// It used to reload unconditionally, announcing an update even when the worker
// was byte-identical; a failed check also forced a reload that failed again.
const appUpdateAt = js.indexOf('const AppUpdate = {');
const appUpdateBlock = appUpdateAt === -1 ? '' : js.slice(appUpdateAt, js.indexOf('\n};', appUpdateAt));
check(/settings_update_current/.test(appUpdateBlock),
    'the update check must report "already up to date" when no worker was installed');
check(!/reloadSoon\('settings_update_failed'/.test(appUpdateBlock),
    'a failed update check must not reload the page');
check(/btn\.disabled = false/.test(appUpdateBlock) && /originalLabel/.test(appUpdateBlock),
    'the update button must be restored after a check that found nothing');

// --- I: the confirm dialog is translated too -------------------------------
// Its buttons used to be the literals "Cancel"/"Confirm" in every language, and
// every settings action goes through this dialog.
check(/id="confirm-modal-ok"[^>]*data-i18n="dialog_confirm"/.test(read('index.html')) &&
      /id="confirm-modal-cancel"[^>]*data-i18n="dialog_cancel"/.test(read('index.html')),
    'the confirm dialog buttons must carry data-i18n so a language switch updates them');
check(/confirmLabel \|\| ProxySettings\.t\('dialog_confirm'/.test(js) &&
      /cancelLabel \|\| ProxySettings\.t\('dialog_cancel'/.test(js),
    'ConfirmModal.show must default to translated button labels');

// --- J: global shortcuts stay out of open dialogs --------------------------
// "t"/"m"/"3" used to fire behind an open Settings panel: the theme flipped and
// a digit navigated away from the panel the user was reading.
const shortcutAt = js.indexOf('Number keys 1-7 for quick navigation');
const shortcutHead = shortcutAt === -1 ? '' : js.slice(Math.max(0, shortcutAt - 1800), shortcutAt);
check(/if \(document\.querySelector\([^;]*#settings-modal\.show[^;]*\{\s*return;/.test(shortcutHead),
    'global shortcuts must return early while a dialog is open');
check(/e\.key === 'Escape'/.test(shortcutHead),
    'Escape must stay available while a dialog is open, so it is handled before that gate');

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('settings P2: ALL OK');