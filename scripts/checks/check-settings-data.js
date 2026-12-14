// Settings data-management check (v8.6.4 hotfix).
// Usage: node scripts/checks/check-settings-data.js
//
// The single "Clear Cache" button used to run localStorage.clear(): it deleted
// favorites, language, sources and proxies while leaving the real caches
// (CacheStorage + the local-media IndexedDB) untouched. Settings now exposes
// three explicit actions, and this check keeps their semantics apart.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('index.html');
const js = read('js/index.js');
const css = read('css/style.css');
const workflow = read('.github/workflows/checks.yml');
const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };
// Grab one object method body so the assertions cannot be satisfied by code in
// a different method.
const body = (name) => (js.match(new RegExp(name + ':\\s*function[\\s\\S]*?\\n    \\},')) || [''])[0];

check(/id="clear-network-cache-btn"/.test(html),
    'index.html must offer Clear Network Cache');
check(/id="clear-userdata-btn"/.test(html),
    'index.html must offer Clear History & Favorites');
check(/id="reset-all-btn"/.test(html),
    'index.html must offer Reset Everything');
check(!/id="clear-cache-btn"/.test(html),
    'the old single Clear Cache button came back');

const net = body('clearNetworkCache');
check(/caches\.keys\(\)/.test(net) && /caches\.delete\(/.test(net),
    'clearNetworkCache must delete CacheStorage entries');
check(!/localStorage\.clear|localStorage\.removeItem/.test(net),
    'clearNetworkCache must not delete localStorage entries');

const user = body('clearUserData');
check(/userDataKeys\(\)/.test(user) && /removeItem/.test(user),
    'clearUserData must delete the keys reported by userDataKeys()');
check(/clearProgress/.test(user),
    'clearUserData must clear the local-media reading positions');
// Clearing history must not drop folder grants or the staged-file list: that is
// the user's library, and re-granting a folder cannot be automated.
check(!/deleteLocalMediaDb/.test(user),
    'clearing history must not wipe the whole local-media database');
check(!/localStorage\.clear\(\)/.test(user),
    'clearUserData must not wipe every setting');

// The prefix list and the IndexedDB name live in their own helpers.
const keysFn = body('userDataKeys');
check(/'fav_'/.test(keysFn) && /radio_fav_/.test(keysFn),
    'userDataKeys must match the favorite prefixes (fav_/radio_fav_)');
check(/ewtv_game_recent/.test(keysFn) && /ewtv_game_favs/.test(keysFn),
    'userDataKeys must include the game favorites/recents keys');
check(/ewtv_media_history/.test(keysFn),
    'userDataKeys must include the shared viewing/listening history key');
// Backup/restore toasts used to be hardcoded English in an app translated into
// 96 languages: every one of them must go through ProxySettings.t().
['exportData', 'importData'].forEach(function (name) {
    const fn = body(name);
    check(fn.length > 0, name + ' not found');
    check(!/ErrorToast\.show\('/.test(fn) && !/ConfirmDialog\.show\(\s*'/.test(fn),
        name + ' must not show hardcoded English toasts/dialogs');
});
// Same rule for the whole shell: every toast goes through the i18n table, so a
// new English literal cannot slip back in.
check(!/ErrorToast\.show\('/.test(js),
    'js/index.js must not show hardcoded English toasts');
['settings_data_export_done', 'settings_data_export_failed', 'settings_data_import_title',
 'settings_data_import_msg', 'settings_data_import_msg_one', 'settings_data_import_invalid',
 'settings_data_import_empty', 'settings_data_import_done', 'settings_data_import_bad_json',
 'settings_data_import_read_error', 'settings_reset_blocked', 'settings_update_current'
].forEach(function (key) {
    check(new RegExp(key + ': "').test(read('js/translations.js')),
        'js/translations.js is missing ' + key);
});
check(/_import_msg_one' : 'settings_data_import_msg'/.test(body('importData')),
    'the import confirm must use a singular message for exactly one entry');

// A reset must not claim success while another tab still holds the media
// database: onblocked/onerror mean the data is still on disk.
const dbFn = body('deleteLocalMediaDb');
check(/req\.onsuccess = function\(\) \{ resolve\(true\); \};/.test(dbFn),
    'deleteLocalMediaDb must report success only on onsuccess');
check(/req\.onerror = function\(\) \{ resolve\(false\); \};/.test(dbFn) &&
      /req\.onblocked = function\(\) \{ resolve\(false\); \};/.test(dbFn),
    'deleteLocalMediaDb must report failure on onerror/onblocked');
check(/results\[0\] === false/.test(body('resetAllData')) &&
      /settings_reset_blocked/.test(body('resetAllData')),
    'resetAllData must stop (and say why) when the media database is still open elsewhere');

// clearProgress backs "clear history": it must report a failed transaction as a
// failure instead of pretending the positions were dropped.
const clearProgressSrc = read('js/local-media-core.js');
const clearProgressAt = clearProgressSrc.indexOf('function clearProgress()');
const clearProgressFn = clearProgressAt === -1 ? ''
    : clearProgressSrc.slice(clearProgressAt, clearProgressSrc.indexOf('\n    }', clearProgressAt));
check(/withStoreResult\(STORE_PROGRESS, 'readwrite'/.test(clearProgressFn) &&
      /cleared\.failed/.test(clearProgressFn),
    'clearProgress must use withStoreResult and report a failed transaction');

const reset = body('resetAllData');
check(/localStorage\.clear\(\)/.test(reset), 'resetAllData must clear localStorage');
check(/caches\.keys\(\)/.test(reset), 'resetAllData must clear CacheStorage');
check(/deleteLocalMediaDb/.test(reset), 'resetAllData must clear the local-media IndexedDB');
check(/location\.reload/.test(reset), 'resetAllData must reload the app');

check(/navigator\.storage\.estimate/.test(js),
    'Settings must show real storage usage (navigator.storage.estimate)');
check(/settings_last_page/.test(js),
    'Settings must remember the last visited page');
check(/#proxy-health-summary/.test(html) || /proxy-health-summary/.test(js),
    'Advanced must show the proxy health summary');
check(/ProxyConfig\.clearHealth/.test(js),
    'Advanced must offer resetting the proxy health cache');
check(/AppUpdate/.test(js) && /id="check-update-btn"/.test(html),
    'About must offer an update check');
check(/check-settings-data\.js/.test(workflow),
    'checks.yml must run check-settings-data.js');

// Source Control's nav badge counts visible content categories, not the
// dynamically rendered Podcast dropdown rows.
const badgeFn = body('_visibleItemCount');
check(/getAttribute\('data-page'\) === 'source'/.test(badgeFn) && /\.source-type-btn/.test(badgeFn),
    'Source Control badge must count visible source category tabs');
check(/class=\"settings-select podcast-select\"/.test(js),
    'Podcast search dropdowns must use the themed settings-select/podcast-select classes');
// Rule sources live in their own storage and renderer. They must appear as a
// dedicated Settings category but stay out of the Save Sources checkbox flow.
check(/data-target="rule"/.test(html) && /rule-sources-container/.test(js) && /RuleSettingsUI\.render/.test(js),
    'Settings must expose Rule Sources as a dedicated category');
const ruleSaveFn = (js.match(/saveSources:\s*function\(\)\s*\{([\s\S]*?)\n    \},/) || ['', ''])[1];
check(!/'rule'/.test(ruleSaveFn),
    'rule sources must not be saved by the built-in source checkbox flow');

// An empty saved value means the user turned discovery off. It must not be
// mistaken for "no saved setting" on the next load.
const loadSourcesFn = body('loadSavedSources');
check(/saved !== null/.test(loadSourcesFn),
    'disabled podcast discovery must survive a reload (empty string is a saved state)');

// The mobile single-column override must come after the desktop grid rule,
// otherwise equal-specificity desktop CSS wins the cascade at narrow widths.
const podcastGridIdx = css.indexOf('.podcast-settings {');
// Use a regex so this holds on both LF (CI) and CRLF (Windows checkout).
const podcastMobileIdx = css.search(/@media screen and \(max-width: 768px\)\s*\{\s*\.podcast-settings\s*\{/);
check(podcastGridIdx !== -1 && podcastMobileIdx > podcastGridIdx,
    'mobile podcast grid override must be declared after the base grid');

// Toasts raised from inside a dialog (e.g. Save Sources) used to sit at the
// same z-index as the settings overlay and below the modal itself.
function cssZ(selector) {
    const match = css.match(new RegExp(selector + '\\s*\\{[^}]*z-index:\\s*(\\d+)'));
    return match ? Number(match[1]) : -1;
}
['.settings-modal', '.confirm-modal', '.version-history-modal'].forEach((selector) => {
    check(cssZ('.error-toast') > cssZ(selector),
        '.error-toast z-index must be above ' + selector + ' so save/failure toasts are visible');
});

// Music providers are configured from the same Source Control tab list.
const sourceConfigSrc = read('js/source-config.js');
const musicBuiltinBlock = (sourceConfigSrc.match(/music:\s*\[([\s\S]*?)\]/) || ['', ''])[1];
const neteaseBuiltin = (musicBuiltinBlock.match(/\{[^}]*id: 'netease'[^}]*\}/) || [''])[0];
check(/id: 'netease'/.test(musicBuiltinBlock) && /id: 'jamendo'/.test(musicBuiltinBlock) &&
      /id: 'audius'/.test(musicBuiltinBlock),
    'Source Control music tab must list NetEase, Jamendo and Audius');
check(neteaseBuiltin && !/url:/.test(neteaseBuiltin),
    'NetEase built-in must not carry a hard-coded API URL');
check(/id="netease-api-base-input"/.test(js),
    'Source Control must render the NetEase API base URL input');
check(/getNeteaseApiBase/.test(sourceConfigSrc + js) && /saveNeteaseApiBase/.test(sourceConfigSrc + js),
    'NetEase API base URL must be saved and restored through SourceConfig');
check(/invalidNetease\s*=\s*true[\s\S]{0,500}neteaseInput\.value\s*=\s*\(typeof SourceConfig/.test(js),
    'an invalid NetEase URL must be replaced immediately with the previous saved value');
// Every shipped locale must carry the new keys; otherwise registerLocale()
// silently fills them with English and the Settings row is not localized.
const neteaseI18nKeys = [
    'settings_netease_api_base', 'settings_netease_api_base_hint',
    'source_netease_invalid_url', 'music_source_netease_missing_url'
];
const localesDir = path.join(root, 'js', 'locales');
fs.readdirSync(localesDir).filter((f) => f.endsWith('.js')).forEach((file) => {
    const text = fs.readFileSync(path.join(localesDir, file), 'utf8');
    neteaseI18nKeys.forEach((key) => {
        check(new RegExp('\\b' + key + '\\s*:').test(text),
            file + ' is missing NetEase i18n key: ' + key);
    });
});
check(/id="jamendo-client-id-input"/.test(js),
    'Source Control must render the Jamendo client ID input');
check(/getItem\('jamendo-client-id'/.test(js) && /setItem\('jamendo-client-id'/.test(js),
    'Jamendo client ID must be saved and restored');

if (failures.length) {
    failures.forEach((f) => console.log('FAIL: ' + f));
    process.exit(1);
}
console.log('settings data management: ALL OK');
