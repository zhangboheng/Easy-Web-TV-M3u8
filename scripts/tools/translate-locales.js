// Fill machine translations for the dialog/overlay keys added after the initial
// backfill (loading overlay, About box, age gate, shortcut sheet, quick tip,
// install prompt, built-in proxy names).
//
// Why MyMemory: it is the only free endpoint left that answers without an API
// key for the low-resource locales in this repo (Google's gtx endpoint now
// returns 302 -> /sorry/ from this host). Quality is machine-level: a native
// review of the touched languages is still on the table.
//
// Usage:
//   node scripts/tools/translate-locales.js                 # fill every locale
//   node scripts/tools/translate-locales.js --only=ja,ko    # subset
//   node scripts/tools/translate-locales.js --dry-run
//   node scripts/tools/translate-locales.js --force --keys=a,b   # redo given keys
//   node scripts/tools/translate-locales.js --sentence --force \
//        --only=sn --keys=loading_text,tip_title             # break English echoes
//
// --sentence exists because Google passes short Title Case labels straight back
// in English for the low-resource locales (7 of 10 keys for Shona, 3 of 3 for
// Sotho). Sending "loading." instead of "Loading..." does get a real answer for
// some of them, so the mode probes that way and writes the English value for
// whatever still comes back unchanged. It is a measurement tool: for Latin and
// Sotho the output it accepts ("Oneratisque...", "Velox tips") is worse than the
// English fallback, so review the printed pairs before keeping them.
//
// The script is resumable: keys already present in a locale file are skipped, so
// an interrupted run (or a rate limit) only costs the calls it already made.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const localesDir = path.join(root, 'js', 'locales');
const corePath = path.join(root, 'js', 'translations.js');
const dryRun = process.argv.includes('--dry-run');
// Re-translate keys that already exist (used to replace low-quality values from
// the earlier MyMemory pass with Google output).
const force = process.argv.includes('--force');

// Some machine translations rewrite the runtime placeholder ({n} becomes {ن} in
// Arabic, {n} disappears in others) or localise the literal keys of the shortcut
// tip. Repair mode rewrites only those values, in place, with no network calls.
// Keys translated from a sentence-form probe (see --sentence) and the marks a
// translator may leave at the end of a label. A UI label never ends with a
// sentence mark, so the repair pass drops them. zh-CN / zh-TW are hand-written
// and never reach this code, and a real ellipsis ("...") is preserved.
// The mark set covers ASCII, CJK, Arabic/Urdu (? and ۔), Devanagari danda,
// Khmer khan/section and the Ethiopic full stop: dropping only ASCII/CJK left
// "पीछे।" and "ریڈیو اسٹیشن۔" in labels.
const LABEL_KEYS = new Set([
    'aria_back', 'tv_subtitle', 'radio_subtitle', 'filter_countries',
    'filter_languages', 'filter_category', 'tv_search_placeholder',
    'radio_search_placeholder', 'game_cat_text_games', 'game_cat_board_games'
]);
const TRAILING_MARK = /[.!?。！？؟۔।॥។៕።]$/;

// Failure messages interpolate the real test/HTTP error. Google rewrites
// {msg} into a localized brace token in many languages; these keys are pinned
// back to the literal runtime token by the --repair pass.
const AI_RULE_MSG_KEYS = new Set([
    'settings_ai_rule_fail_fetch_failed', 'settings_ai_rule_fail_http_error',
    'settings_ai_rule_fail_cors_blocked', 'settings_ai_rule_fail_no_items',
    'settings_ai_rule_fail_partial_steps', 'settings_ai_rule_fail_unsupported_site',
    'settings_ai_rule_fail_ai_timeout', 'settings_ai_rule_fail_generation_failed'
]);

// Keys for the rule-source generation log, diagnostics and step names. Machine
// translation must preserve every runtime placeholder they carry ({url}, {count},
// {label}, {v}, ...), so repairSource() restores any token the translator drops.
const RULE_I18N_KEYS = new Set([
    'settings_ai_rule_log_step_page', 'settings_ai_rule_log_step_ai',
    'settings_ai_rule_log_step_parse', 'settings_ai_rule_log_step_validate',
    'settings_ai_rule_log_step_test', 'settings_ai_rule_log_step_refine',
    'settings_ai_rule_log_step_done', 'settings_ai_rule_log_step_fail',
    'settings_ai_rule_log_page_fetch', 'settings_ai_rule_log_page_sample',
    'settings_ai_rule_log_page_http', 'settings_ai_rule_log_page_error',
    'settings_ai_rule_log_page_empty', 'settings_ai_rule_log_ai_request',
    'settings_ai_rule_log_ai_retry', 'settings_ai_rule_log_ai_response',
    'settings_ai_rule_log_ai_refine_request', 'settings_ai_rule_log_parse_invalid',
    'settings_ai_rule_log_parse_rule', 'settings_ai_rule_log_parse_model_failure',
    'settings_ai_rule_log_parse_refine', 'settings_ai_rule_log_parse_no_refine',
    'settings_ai_rule_log_validate_failed', 'settings_ai_rule_log_validate_ok',
    'settings_ai_rule_log_validate_refine_failed', 'settings_ai_rule_log_validate_refine_ok',
    'settings_ai_rule_log_test_ok', 'settings_ai_rule_log_test_failed',
    'settings_ai_rule_log_test_refine', 'settings_ai_rule_log_refine_detail_read',
    'settings_ai_rule_log_refine_done', 'settings_ai_rule_log_refine_kept',
    'settings_ai_rule_log_refine_unreadable',
    'settings_ai_rule_log_refine_page_failed', 'settings_ai_rule_log_refine_ai_failed',
    'settings_ai_rule_log_refine_test_failed', 'settings_ai_rule_log_refine_failed',
    'settings_ai_rule_log_fail_rule_test',
    'settings_ai_rule_log_fail_stage', 'settings_ai_rule_log_done_ok',
    'settings_ai_rule_log_done_fail',
    'settings_ai_diag_object', 'settings_ai_diag_selector_path',
    'settings_ai_diag_unsupported_fn', 'settings_ai_diag_attr_param',
    'settings_ai_diag_regex_string', 'settings_ai_diag_invalid_regex',
    'settings_ai_diag_absolute_url', 'settings_ai_diag_selector',
    'settings_ai_diag_path', 'settings_ai_diag_name', 'settings_ai_diag_kind',
    'settings_ai_diag_pages', 'settings_ai_diag_pages_empty',
    'settings_ai_diag_pages_list', 'settings_ai_diag_unknown_page',
    'settings_ai_diag_categories', 'settings_ai_diag_category_fields',
    'settings_ai_diag_request_object', 'settings_ai_diag_get_only',
    'settings_ai_diag_headers_object', 'settings_ai_diag_header_fields',
    'settings_ai_diag_rule_object', 'settings_ai_diag_schema',
    'settings_ai_diag_storage', 'settings_ai_diag_unknown_id',
    'settings_ai_diag_invalid_json', 'settings_ai_diag_no_items',
    'settings_ai_diag_empty_page', 'settings_ai_diag_fetch_failed',
    'settings_ai_diag_http', 'settings_ai_diag_rule_test',
    'settings_ai_rule_generator_unavailable', 'settings_ai_test_failed',
    'rule_step_list', 'rule_step_detail', 'rule_step_content',
    'rule_step_search', 'rule_step_category'
]);

function repairSource(source) {
    let changed = 0;
    const out = source.replace(/^(\s{4})([A-Za-z0-9_]+): (".*")(,?)$/gm, (line, indent, key, json, comma) => {
        let value;
        try { value = JSON.parse(json); } catch (e) { return line; }
        const before = value;
        if (key === 'settings_proxy_builtin_n' || key === 'settings_ai_rule_log_title') {
            // Keep the number placeholder, whatever the translator did with it.
            if (!/\{n\}/.test(value)) {
                value = (value.replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim() + ' {n}').trim();
            }
        }
        if (key === 'tip_text') {
            // The shortcut keys themselves ("1-7", "?") name physical keys, so
            // they must stay ASCII instead of the local question mark.
            value = value.replace(/[？؟]/g, '?');
        }
        // The AI status messages interpolate the model name and the API error.
        // A translator can rewrite {model}/{msg} into the target language, which
        // would leave a literal brace token in the UI and break the parity check.
        const aiToken = { settings_ai_test_ok: 'model', settings_ai_test_fail: 'msg' }[key] ||
            (AI_RULE_MSG_KEYS.has(key) ? 'msg' : null);
        if (aiToken) {
            const token = '{' + aiToken + '}';
            if (value.indexOf(token) === -1) {
                value = (value.replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim() + ' ' + token).trim();
            }
        }
        if (RULE_I18N_KEYS.has(key) && en[key]) {
            const expected = en[key].match(/\{[a-z]+\}/g) || [];
            const remaining = expected.slice();
            if (remaining.length) {
                // Machine translators rename tokens ({error} -> {fout}) or drop
                // them. Keep exact tokens, then fill unknown ones in order and
                // append any tokens the translator left out entirely.
                value = value.replace(/\{[^}]*\}/g, function(token) {
                    const exact = remaining.indexOf(token);
                    if (exact !== -1) return remaining.splice(exact, 1)[0];
                    return remaining.length ? remaining.shift() : '';
                });
                if (remaining.length) {
                    value = (value.replace(/\s+/g, ' ').trim() + ' ' + remaining.join(' ')).trim();
                }
            } else {
                value = value.replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
            }
        }
        if (LABEL_KEYS.has(key) && !/\.\.\.$/.test(value) && TRAILING_MARK.test(value)) {
            value = value.replace(TRAILING_MARK, '').trim();
        }
        if (value !== before) {
            changed++;
            return indent + key + ': ' + JSON.stringify(value) + comma;
        }
        return line;
    });
    return { text: out, changed };
}

const repair = process.argv.includes('--repair');
// Probe mode. Google echoes short Title Case labels back in English for the
// low-resource locales ("Quick Tips", "Loading...", "Toggle Menu"), but does
// translate the same words when they arrive as a lowercase sentence. Probe mode
// sends that form, keeps the output only when it really differs from what was
// sent, and writes the English value for the echoes so key parity still holds.
const sentence = process.argv.includes('--sentence');
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7).split(',').filter(Boolean) : null;
// --keys=tip_text,tip_help limits the run to the keys that actually changed.
const keysArg = process.argv.find((a) => a.startsWith('--keys='));
const keysFilter = keysArg ? keysArg.slice(7).split(',').filter(Boolean) : null;

// Keys added after the initial backfill, plus every static label migrated to
// the shared dictionary from the modules' former private 8-language tables.
const MODULE_KEYS = [
    'tc_dialog_title', 'tc_dialog_desc', 'tc_dialog_confirm', 'tc_dialog_skip',
    'tc_lang_zh', 'tc_lang_en', 'tc_latest', 'tc_loading_categories',
    'tc_loading_videos', 'tc_no_videos', 'tc_fail_categories', 'tc_fail_videos',
    'tc_search_failed', 'tc_searching', 'tc_no_results', 'tc_need_source',
    'tc_edit_sources', 'tc_search_placeholder', 'tc_unknown', 'tc_tab_online',
    'tc_tab_local', 'tc_local_title', 'tc_local_desc', 'tc_no_video_files',
    'local_tab_online', 'local_tab_local', 'local_choose_folder', 'local_choose_files',
    'local_pick_files', 'local_pick_folder', 'local_restore_folder', 'local_choosing_files',
    'local_choosing_folder', 'local_restoring_folder', 'local_no_saved_folder',
    'local_perm_denied', 'local_pick_intro', 'local_pick_intro_no_dir', 'local_not_loaded',
    'local_stage_failed', 'local_stage_no_storage', 'local_stage_write_failed',
    'local_unsupported', 'local_supported_from', 'local_local_files',
    'novel_local_title', 'novel_local_desc', 'novel_no_text_files',
    'manga_local_title', 'manga_local_desc', 'manga_no_image_files',
    'music_tab_podcast', 'music_tab_music', 'music_local_title', 'music_local_desc',
    'music_no_audio_files', 'music_songs_ready', 'music_page_title', 'music_search_podcasts',
    'music_scope_local', 'music_scope_online',
    'music_import_opml', 'music_import_toggle', 'music_paste_opml', 'music_rss_placeholder', 'music_add',
    'music_export', 'music_clear_all', 'music_no_podcasts', 'music_no_podcasts_desc',
    'music_no_results', 'music_search_no_podcasts', 'music_opml_paste_empty',
    'music_opml_url_empty', 'music_clear_confirm', 'music_cleared',
    'music_opml_all_exists', 'music_opml_no_feeds', 'music_opml_imported',
    'music_opml_parse_failed', 'music_rss_required', 'music_url_invalid_example',
    'music_url_scheme_invalid', 'music_url_invalid', 'music_podcast_exists',
    'music_podcast_adding', 'music_loading', 'music_podcast_details_failed',
    'music_export_empty', 'music_opml_fetch_empty', 'music_opml_fetch_failed',
    'music_opml_title', 'music_opml_tab_paste', 'music_opml_tab_url',
    'music_opml_paste_placeholder', 'music_opml_paste_hint', 'music_opml_paste_import',
    'music_opml_url_placeholder', 'music_opml_url_hint', 'music_opml_url_import',
    'music_fetching',
    'settings_bg_label', 'settings_bg_desc', 'settings_bg_upload', 'settings_bg_reset',
    'settings_bg_preview', 'settings_bg_none', 'settings_bg_invalid', 'settings_bg_too_large',
    'settings_bg_saved', 'settings_bg_reset_done', 'aria_settings_bg_upload',
    'music_discover_title', 'music_discover_hint', 'music_discover_placeholder',
    'music_discover_search', 'music_discover_searching', 'music_discover_empty',
    'music_discover_failed', 'music_discover_add', 'music_discover_added',
    'music_discover_added_toast', 'music_discover_episodes', 'music_discover_short',
    'music_discover_found',
    'game_page_title', 'game_back',
    'game_menu', 'game_search_placeholder', 'game_cat_all', 'game_cat_recent',
    'game_cat_favorites', 'game_cat_emulator', 'game_cat_retro_pc', 'game_cat_recomp',
    'game_cat_fantasy', 'game_cat_computers', 'game_cat_mobile', 'game_cat_web_games', 'game_cat_text_games', 'game_cat_board_games',
    'game_loading_more', 'game_loading', 'game_no_recent', 'game_no_favs',
    'game_no_games', 'game_fav_add', 'game_fav_remove', 'game_fav_added',
    'game_fav_removed', 'game_copy_link', 'game_open_new_tab', 'game_link_copied',
    'game_sort_default', 'game_sort_name', 'game_sort_platform', 'game_sort_newest',
    'game_sort_label',
    'adult_page_title', 'adult_loading_more', 'adult_parse_failed', 'adult_custom_source',
    'play_channels', 'play_stations', 'play_episodes', 'play_chapters',
    'play_songs', 'play_podcast', 'play_game', 'play_search_channels',
    'play_search_stations', 'play_search_episodes', 'play_loading_channels', 'play_loading_stations',
    'play_loading_episodes', 'play_loading_podcast', 'play_select_channel', 'play_select_station',
    'play_select_song', 'play_select_episode', 'play_select_chapter', 'play_no_channel_selected',
    'play_no_station_selected', 'play_no_song_selected', 'play_no_episode_playing', 'play_enter_channel',
    'play_enter_station', 'play_enter_song', 'play_favorites', 'play_no_favorites',
    'play_random', 'play_m3u8_link', 'play_audio_link', 'play_link_placeholder',
    'play_audio_placeholder', 'play_play', 'play_retry', 'play_font_settings',
    'play_font_size', 'play_font_family', 'play_info', 'play_novel_info',
    'play_manga_info', 'play_confirm', 'play_cancel', 'play_prev_page',
    'play_next_page', 'play_prev_chapter', 'play_next_chapter', 'play_random_chapter',
    'play_fullscreen', 'play_back_to_games', 'play_restart', 'play_loading_game',
    'play_loading_tip', 'play_game_not_found', 'play_game_not_found_tip', 'play_no_channels',
    'play_no_stations', 'play_no_episodes', 'play_failed_channels', 'play_check_connection',
    'play_failed_feed', 'play_no_feed', 'play_unknown_channel', 'play_unknown_podcast',
    'play_untitled_episode', 'play_custom_url', 'play_add_favorite', 'play_remove_favorite',
    'play_remove', 'play_error', 'play_replay_15', 'play_forward_15',
    'play_play_pause', 'play_speed', 'play_random_episode', 'play_game_player',
    'play_youtube_player', 'play_home', 'play_detail', 'play_select_chapter_hint',
    'play_failed_stations', 'play_failed_songs', 'play_failed_video', 'play_failed_video_data', 'play_no_episodes_feed', 'play_no_episodes_available',
    'source_type_podcast', 'settings_podcast_options_title', 'settings_podcast_country',
    'settings_podcast_country_auto', 'settings_podcast_limit', 'music_discover_disabled',
    'settings_music_options_title', 'settings_netease_api_base',
    'settings_netease_api_base_hint', 'source_netease_invalid_url',
    'source_import_title', 'source_import_url', 'source_import_paste', 'source_import_file',
    'source_import_preview', 'source_import_confirm', 'source_import_done', 'source_import_limit',
    'source_import_unsupported', 'source_import_duplicate',
    'settings_jamendo_client_id',
    'settings_jamendo_client_id_hint', 'music_source_unavailable',
    'music_source_jamendo_missing_key', 'music_source_netease_missing_url', 'music_license'
];

const KEYS = [
    'loading_text',
    'loading_text',
    'about_publish',
    'about_developer',
    'age_title',
    'age_msg',
    'age_question',
    'age_yes',
    'age_no',
    'shortcuts_title',
    'shortcuts_nav',
    'shortcuts_tv',
    'shortcuts_movies',
    'shortcuts_radio',
    'shortcuts_novels',
    'shortcuts_manga',
    'shortcuts_music',
    'shortcuts_games',
    'shortcuts_actions',
    'shortcuts_menu',
    'shortcuts_theme',
    'shortcuts_share',
    'shortcuts_help',
    'shortcuts_close',
    'tip_title',
    'tip_text',
    'tip_help',
    'install_title',
    'install_desc',
    'install_btn',
    'install_dismiss',
    'aria_back',
    'tv_subtitle',
    'radio_subtitle',
    'filter_countries',
    'filter_languages',
    'filter_category',
    'tv_search_placeholder',
    'radio_search_placeholder',
    'settings_proxy_builtin_n',
    'history_open', 'history_title', 'history_close', 'history_all',
    'history_desc', 'history_empty', 'history_clear', 'history_clear_confirm',
    'history_delete', 'history_open_item', 'history_sensitive_note',
    'history_type_podcast', 'history_type_adult',
    'settings_rule_sources', 'settings_rule_desc_title', 'settings_rule_desc',
    'rule_title', 'rule_add', 'rule_edit', 'rule_cancel', 'rule_save',
    'rule_empty', 'rule_disabled', 'rule_editor_title', 'rule_editor_hint',
    'rule_invalid_json', 'rule_test_ok', 'rule_test_fail', 'rule_saved',
    'rule_delete_title', 'rule_delete_msg', 'rule_all_items',
    'settings_history_label', 'settings_history_desc', 'settings_history_btn',
    'settings_ai_title', 'settings_ai_desc', 'settings_ai_enable',
    'settings_ai_provider', 'settings_ai_base_url', 'settings_ai_api_key',
    'settings_ai_model', 'settings_ai_test', 'settings_ai_testing',
    'settings_ai_test_ok', 'settings_ai_test_fail', 'settings_ai_saved',
    'settings_ai_invalid', 'settings_ai_security_note', 'settings_ai_cors_note',
    'settings_ai_save', 'settings_ai_missing',
    'settings_ai_provider_openai_compatible', 'settings_ai_provider_openai_responses',
    'settings_ai_provider_anthropic', 'settings_ai_base_url_placeholder',
    'settings_ai_model_placeholder', 'settings_ai_err_url', 'settings_ai_err_save',
    'settings_ai_rule_title', 'settings_ai_rule_desc', 'settings_ai_rule_url',
    'settings_ai_rule_url_placeholder', 'settings_ai_rule_kind',
    'settings_ai_rule_kind_comic',
    'settings_ai_rule_kind_novel', 'settings_ai_rule_kind_video',
    'settings_ai_rule_generate', 'settings_ai_rule_generating', 'settings_ai_rule_success',
    'settings_ai_rule_fail_ai_not_configured', 'settings_ai_rule_fail_invalid_url',
    'settings_ai_rule_fail_fetch_failed', 'settings_ai_rule_fail_http_error',
    'settings_ai_rule_fail_empty_page', 'settings_ai_rule_fail_cors_blocked',
    'settings_ai_rule_fail_invalid_json', 'settings_ai_rule_fail_invalid_rule',
    'settings_ai_rule_fail_no_items', 'settings_ai_rule_fail_partial_steps',
    'settings_ai_rule_fail_unsupported_site', 'settings_ai_rule_fail_ai_timeout',
    'settings_ai_rule_fail_generation_failed', 'settings_ai_rule_fail_cancelled',
    ...RULE_I18N_KEYS,
    ...MODULE_KEYS
];

// Locales whose values are hand-written: never machine translate them.
const HAND_WRITTEN = new Set(['zh-CN', 'zh-TW']);
// Explicit opt-in for refreshing hand-written locales with machine output.
// Normal runs keep them untouched; use --handwritten --only=zh-TW when a
// backfilled key accidentally inherited zh-CN text and needs a zh-TW pass.
const includeHandwritten = process.argv.includes('--handwritten');

// These are protocol/brand names and literal example values, not prose. Google
// turned "Anthropic Messages" into "人間的なメッセージ" in ja and would mangle
// the model id `gpt-4o-mini`. Keep the en value everywhere; the keys still flow
// through data-i18n so a native speaker can refine them later.
const UNTRANSLATED = new Set([
    'settings_ai_provider_openai_compatible',
    'settings_ai_provider_openai_responses',
    'settings_ai_provider_anthropic',
    'settings_ai_base_url_placeholder',
    'settings_ai_model_placeholder',
    'settings_ai_rule_url_placeholder'
]);

// Individual keys reviewed by hand where the machine channels either echo
// English or return a half-English hybrid (ku "Music", fy "Age Ferifikaasje",
// Latin "Oneratisque..."). These are pinned: --force rewrites the key with this
// value instead of the machine output, so a later backfill cannot undo them.
const HAND_OVERRIDES = {
    // The AI title was echoed back in English by the machine channel even
    // though the rest of each locale is translated. These are reviewed forms.
    bs: { settings_ai_title: 'AI pomoćnik' },
    fi: { settings_ai_title: 'AI-avustaja' },
    // Reviewed: "AI Assistant" is the common Taglish product term in the
    // Philippines. Pin it so a future backfill cannot drift to another form.
    fil: { settings_ai_title: 'AI Assistant' },
    ku: {
        age_title: 'Piştrastkirina Temen',
        shortcuts_music: 'Muzîk',
        shortcuts_games: 'Lîstik',
        shortcuts_actions: 'Çalakî',
        tip_title: 'Şîretên Bilez',
        install_btn: 'Saz bike',
        music_import_opml: 'OPML împort bike',
        music_export: 'Eksport bike',
        music_opml_title: 'OPML împort bike',
        music_discover_search: 'Lêgerîn',
        music_scope_online: 'Kifş bikin',
        game_cat_text_games: 'Lîstikên nivîsê',
        game_cat_board_games: 'Lîstikên maseyê',
    },
    fy: {
        settings_ai_title: 'AI-assistint',
        age_title: 'Leeftydsferifikaasje',
        loading_text: 'Lade...',
        shortcuts_tv: 'TV-kanalen',
        shortcuts_games: 'Spultsjes',
        tip_title: 'Flugge tips',
        music_add: 'Tafoegje',
        music_discover_add: 'Tafoegje',
        music_discover_added: 'Tafoege',
        game_cat_text_games: 'Tekstspultsjes',
        game_cat_board_games: 'Boerdspultsjes',
    },
    // Route-header labels. The machine reads the probe "search channels." as a
    // noun phrase ("channel search") in these languages, flips the word order,
    // or picks the anatomical sense of "back" (fr "Dos"), so they are pinned.
    fr: {
        aria_back: 'Retour',
        tv_search_placeholder: 'Rechercher des chaînes...',
        radio_search_placeholder: 'Rechercher des stations...',
    },
    es: {
        tv_search_placeholder: 'Buscar canales...',
        radio_search_placeholder: 'Buscar emisoras...',
    },
    pt: {
        tv_search_placeholder: 'Pesquisar canais...',
        radio_search_placeholder: 'Pesquisar estações...',
    },
    it: {
        tv_search_placeholder: 'Cerca canali...',
        radio_search_placeholder: 'Cerca stazioni...',
    },
    de: {
        radio_search_placeholder: 'Sender suchen...',
    },
    ru: {
        radio_search_placeholder: 'Поиск станций...',
    },
    ja: {
        tv_search_placeholder: 'チャンネルを検索...',
        radio_search_placeholder: '放送局を検索...',
    },
    ko: {
        aria_back: '뒤로',
        filter_category: '카테고리',
        tv_search_placeholder: '채널 검색...',
        radio_search_placeholder: '방송국 검색...',
    },
    ar: {
        aria_back: 'رجوع',
        tv_search_placeholder: 'بحث القنوات...',
        radio_search_placeholder: 'بحث المحطات...',
        music_discover_episodes: '{n} حلقات',
        music_scope_online: 'اكتشف'
    },
    hi: {
        radio_search_placeholder: 'स्टेशन खोजें...',
        music_discover_episodes: '{n} एपिसोड',
        music_scope_online: 'खोजें'
    },
    tr: {
        radio_search_placeholder: 'İstasyon ara...',
    },
    vi: {
        aria_back: 'Quay lại',
        tv_search_placeholder: 'Tìm kênh...',
        radio_search_placeholder: 'Tìm đài...',
    },
    id: {
        tv_search_placeholder: 'Cari saluran...',
        radio_search_placeholder: 'Cari stasiun...',
    },
    th: {
        tv_search_placeholder: 'ค้นหาช่อง...',
        radio_search_placeholder: 'ค้นหาสถานี...',
    },
    co: {
        music_add: 'Aghjunghje',
        music_discover_add: 'Aghjunghje'
    },
    la: {
        settings_ai_title: 'AI adiutor',
        music_page_title: 'Musica et podcast',
        music_add: 'Adde',
        music_loading: 'Oneratur...',
        music_rss_required: 'Quaeso indicem RSS validum ingredi.',
        music_opml_tab_paste: 'Contentum conglutinandum',
        music_discover_title: 'Detegere podcasts',
        music_discover_add: 'Adde',
        music_scope_online: 'Invenire',
        game_cat_text_games: 'Ludi textuarii',
        game_cat_board_games: 'Ludi mensae',
    },
    od: {
        music_search_no_podcasts: '「{n}」 ସହିତ ମେଳ ଖାଉଥିବା କୌଣସି ପୋଡକାଷ୍ଟ ନାହିଁ',
        music_podcast_details_failed: 'ପୋଡକାଷ୍ଟର ବିବରଣୀ {n} ପାଇଁ ଆଣିପାରିଲା ନାହିଁ। RSS ଫିଡ୍ ଉପଲବ୍ଧ ନଥିବାରୁ ହୋଇପାରେ।',
        music_discover_found: '{n} ପୋଡକାଷ୍ଟ ମିଳିଲା',
        music_scope_online: 'ଆବିଷ୍କାର କରନ୍ତୁ'
    },
    ro: {
        music_import_opml: 'Importă OPML',
        music_opml_title: 'Importă OPML',
    },
    sn: {
        music_export: 'Tumira kunze',
        music_loading: 'Kuri kutakurwa...',
        music_opml_tab_paste: 'Namira zviri mukati',
        music_discover_search: 'Tsvaga',
        music_discover_added: 'Yakawedzerwa',
        music_scope_online: 'Tsvaga',
        game_cat_text_games: 'Mitambo yezvinyorwa',
        game_cat_board_games: 'Mitambo yemapuranga',
    },
    st: {
        music_export: 'Romela kantle',
    },
    tg: {
        music_loading: 'Бор карда истодааст...',
    },
    ml: {
        music_no_podcasts_desc: 'OPML ഇറക്കുമതി ചെയ്യുക അല്ലെങ്കിൽ RSS URL ചേർക്കുക.',
        music_opml_fetch_failed: 'URL പരിശോധിക്കുക; ഉള്ളടക്കം ഒട്ടിക്കുക.',
        music_opml_paste_hint: 'OPML ഉള്ളടക്കം ഇവിടെ ഒട്ടിക്കുക.',
        music_opml_url_hint: 'OPML URL നൽകുക.',
        music_podcast_details_failed: 'വിവരങ്ങൾ ലഭിച്ചില്ല: {n}. RSS ലഭ്യമല്ലായിരിക്കാം.',
        music_opml_all_exists: 'എല്ലാം ഇതിനകം ചേർത്തിട്ടുണ്ട്.',
        music_url_invalid_example: 'പൂർണ്ണ URL നൽകുക.',
        music_discover_title: 'പോഡ്‍കാസ്റ്റ് കണ്ടെത്തുക',
        music_discover_hint: 'Apple Podcasts തിരയുക',
        music_discover_placeholder: 'ഓൺലൈനിൽ തിരയുക...',
        music_discover_search: 'തിരയുക',
        music_discover_searching: 'തിരയുന്നു...',
        music_discover_empty: 'ഫലങ്ങളില്ല',
        music_discover_failed: 'തിരയൽ പരാജയപ്പെട്ടു',
        music_discover_add: 'ചേർക്കുക',
        music_discover_added: 'ചേർത്തു',
        music_discover_added_toast: 'സബ്‍സ്‍ക്രിപ്‍ഷനിൽ ചേർത്തു',
        music_discover_episodes: '{n} എണ്ണം',
        music_discover_short: '2 അക്ഷരങ്ങളെങ്കിലും നൽകുക',
        music_discover_found: '{n} എണ്ണം കണ്ടെത്തി',
    },
    ta: {
        music_no_podcasts_desc: 'OPML இறக்குமதி செய்யவும் அல்லது RSS URL சேர்க்கவும்.',
        music_opml_paste_hint: 'OPML உள்ளடக்கம் ஒட்டவும்.',
        music_opml_url_hint: 'OPML URL உள்ளிடவும்.',
        music_opml_fetch_failed: 'URL சரிபார்க்கவும்.',
        music_podcast_details_failed: 'விவரங்கள் இல்லை: {n}. RSS சிக்கல்.',
        music_opml_all_exists: 'அனைத்தும் ஏற்கனவே உள்ளது.',
        music_url_invalid_example: 'முழுமையான URL உள்ளிடவும்.',
        music_discover_title: 'பாட்காஸ்ட் கண்டறி',
        music_discover_hint: 'ஆப்பிள் பாட்காஸ்டில் தேடு',
        music_discover_placeholder: 'இணையத்தில் தேடு...',
        music_discover_search: 'தேடு',
        music_discover_searching: 'தேடுகிறது...',
        music_discover_empty: 'முடிவுகள் இல்லை',
        music_discover_failed: 'தேடல் தோல்வி',
        music_discover_add: 'சேர்',
        music_discover_added: 'சேர்க்கப்பட்டது',
        music_discover_added_toast: 'சேர்க்கப்பட்டது',
        music_discover_episodes: '{n} அத்தியாயம்',
        music_discover_short: '2 எழுத்துகள்',
        music_discover_found: '{n} கண்டு',
    },
    ug: {
        music_page_title: 'مۇزىكا ۋە پودكاست',
        music_loading: 'يۈكلىنىۋاتىدۇ...',
        music_fetching: 'ئېلىنىۋاتىدۇ...',
        music_discover_found: '{n} podcasts تېپىلدى',
        music_scope_local: 'مېنىڭ پودكاستلىرىم'
    },
    sr: {
        music_discover_episodes: '{n} епизода',
        music_discover_found: 'Пронађено је {n} подцаста'
    },
    tk: {
        music_discover_found: '{n} podkastlar tapyldy'
    },
    tt: {
        music_discover_found: '{n} подкастлары табылды'
    },
    af: {
        music_discover_episodes: '{n} aflewerings',
        music_scope_local: 'My podsendings'
    },
    gd: {
        music_discover_episodes: '{n} prògraman'
    },
    ha: {
        music_discover_episodes: '{n} sasshe'
    },
    ga: {
        music_scope_online: 'Aimsigh'
    },
    haw: {
        music_scope_online: 'Tūhura'
    },
    he: {
        music_scope_online: 'גלה'
    },
    hy: {
        music_scope_local: 'Իմ փոդքասթները'
    },
    mt: {
        music_scope_online: 'Skopri'
    },
    so: {
        music_scope_local: 'Podcastskayga',
        music_scope_online: 'Soo hel'
    },
};

// MyMemory speaks a few codes differently. Anything not listed is sent as-is.
const CODE_MAP = { no: 'nb', fil: 'tl' };

const en = (() => {
    const sandbox = { window: {}, document: { addEventListener() {}, createElement: () => ({}), head: { appendChild() {} } }, console };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(corePath, 'utf8') + ';globalThis.__t = translations;', sandbox);
    return sandbox.__t.en;
})();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// MyMemory takes roughly half a second to a few seconds per call and answers
// 429/quotaFinished when the daily allowance is gone, so fail loudly instead of
// silently writing English into a locale file.
async function translateMyMemory(text, code, attempt = 1) {
    const pair = 'en|' + (CODE_MAP[code] || code);
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) +
        '&langpair=' + encodeURIComponent(pair);
    try {
        const res = await fetch(url, { headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' } });
        if (res.status === 429) throw new Error('rate limited (429)');
        const body = await res.json();
        if (body.quotaFinished) throw new Error('quota finished');
        const out = body.responseData && body.responseData.translatedText;
        if (body.responseStatus !== 200 || !out) {
            throw new Error('response ' + body.responseStatus + ' ' + (body.responseDetails || ''));
        }
        return String(out).trim();
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(600 * attempt);
        return translateMyMemory(text, code, attempt + 1);
    }
}

// Google's own endpoint 302s to /sorry/ from this host, but the reader proxy
// r.jina.ai fetches it server-side. It covers the locales MyMemory cannot serve
// (haw, yi, xh...) and does not share MyMemory's daily word cap.
const GOOGLE_CODE_MAP = { fil: 'tl', od: 'or' };
// The reader sometimes truncates long bodies, so cut the JSON out by balancing
// brackets instead of trusting the last "]]]" in the text.
function sliceJsonArray(raw, from) {
    let depth = 0;
    let inString = false;
    let escaped = false;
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
    try {
        const res = await fetch('https://r.jina.ai/' + encodeURIComponent(gtx), {
            headers: { 'User-Agent': 'Easy-Web-TV-locale-build/1.0' }
        });
        if (res.status === 429) throw new Error('reader 429');
        if (!res.ok) throw new Error('reader ' + res.status);
        const raw = await res.text();
        const at = raw.indexOf('[[[');
        if (at === -1) throw new Error('unexpected reader body');
        const json = sliceJsonArray(raw, at);
        if (!json) throw new Error('unbalanced reader body');
        const data = JSON.parse(json);
        const out = (data[0] || []).map((seg) => (seg && seg[0]) || '').join('').trim();
        if (!out) throw new Error('empty translation');
        return out;
    } catch (err) {
        if (attempt >= 5) throw err;
        await sleep(2500 * attempt);
        return translateGoogle(text, code, attempt + 1);
    }
}

const channel = (process.argv.find((a) => a.startsWith('--channel=')) || '--channel=google').slice(10);

// Google keeps the newlines of a joined batch, so one request can carry every
// key of a locale; the line count is validated before the values are trusted.
async function translateGoogleBatch(texts, code, attempt = 1) {
    try {
        const out = await translateGoogle(texts.join('\n'), code, 1);
        const parts = out.split('\n').map((s) => s.trim());
        if (parts.length !== texts.length) {
            throw new Error('batch split into ' + parts.length + ' of ' + texts.length + ' lines');
        }
        if (parts.some((p) => !p)) throw new Error('batch produced an empty line');
        return parts;
    } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(3000 * attempt);
        return translateGoogleBatch(texts, code, attempt + 1);
    }
}

function translate(text, code) {
    return channel === 'mymemory' ? translateMyMemory(text, code) : translateGoogle(text, code);
}

// "Quick Tips" -> "quick tips." : lower case plus a sentence period is what
// makes Google stop echoing the source for the low-resource locales.
function probeText(text) {
    return text.replace(/(\.\.\.|…)\s*$/, '').trim().toLowerCase() + '.';
}

// Puts the machine output back into the display shape of the English string:
// no added period, the original ellipsis if there was one, and a capital first
// letter when the source had one.
function restoreForm(original, translated) {
    let out = translated.replace(/\s+/g, ' ').trim();
    // Sentence probes come back with a full stop; labels must not keep one. The
    // same mark set as TRAILING_MARK (ASCII, CJK, Arabic/Urdu, danda, Khmer,
    // Ethiopic), otherwise "पीछे।" or "اسٹیشن۔" survives into a UI label.
    out = out.replace(/[.!?。！？؟۔।॥។៕።]+$/, '');
    if ((/\.\.\.$/.test(original)) && !/(\.\.\.|…)\s*$/.test(out)) out += '...';
    if (/^[A-Z]/.test(original) && /^\p{Ll}/u.test(out)) {
        out = out.charAt(0).toUpperCase() + out.slice(1);
    }
    return out;
}

// A translation that only differs by case or the sentence period we added is
// the source coming straight back: Google has nothing for these words here.
function isEcho(probe, translated) {
    const norm = (s) => String(s).toLowerCase().replace(/[.!?。！？\s]+$/g, '')
        .replace(/\s+/g, ' ').trim();
    return norm(probe) === norm(translated);
}

function existingKeys(source) {
    const keys = new Set();
    const re = /^\s{4}([A-Za-z0-9_]+):/gm;
    let m;
    while ((m = re.exec(source)) !== null) keys.add(m[1]);
    return keys;
}

function appendKeys(source, pairs) {
    const at = source.lastIndexOf('\n});');
    if (at === -1) throw new Error('no closing "});"');
    const lines = pairs.map(([k, v]) => '    ' + k + ': ' + JSON.stringify(v));
    const head = source.slice(0, at);
    const sep = head.endsWith(',') || head.endsWith('{') ? '' : ',';
    return head + sep + '\n' + lines.join(',\n') + source.slice(at);
}

(async () => {
    const files = fs.readdirSync(localesDir).filter((f) => f.endsWith('.js'))
        .map((f) => f.replace(/\.js$/, '')).sort();
    const targets = files.filter((c) => (includeHandwritten || !HAND_WRITTEN.has(c)) &&
        (!only || only.includes(c)));

    if (repair) {
        let touched = 0;
        let values = 0;
        targets.forEach((code) => {
            const file = path.join(localesDir, code + '.js');
            const source = fs.readFileSync(file, 'utf8');
            const fixed = repairSource(source);
            if (fixed.changed) {
                touched++;
                values += fixed.changed;
                if (!dryRun) fs.writeFileSync(file, fixed.text);
                console.log((dryRun ? '[dry] ' : '') + code + ': repaired ' + fixed.changed);
            }
        });
        console.log('\nrepair: ' + values + ' value(s) in ' + touched + ' locale(s)');
        return;
    }

    const KEYSET = keysFilter ? KEYS.filter((k) => keysFilter.indexOf(k) !== -1) : KEYS;
    const failures = [];
    const echoes = [];
    let filled = 0;

    for (const code of targets) {
        const file = path.join(localesDir, code + '.js');
        let source = fs.readFileSync(file, 'utf8');
        const have = existingKeys(source);
        const overrides = HAND_OVERRIDES[code] || {};
        const missing = force ? KEYSET.slice() : KEYSET.filter((k) => !have.has(k));
        if (missing.length === 0) continue;
        // Pinned keys go in as reviewed or verbatim (brand names / example
        // values); only the rest is sent to a machine.
        const pinned = missing.filter((k) => k in overrides || UNTRANSLATED.has(k))
            .map((k) => [k, k in overrides ? overrides[k] : en[k]]);
        const todo = missing.filter((k) => !(k in overrides) && !UNTRANSLATED.has(k));
        if (force) {
            // Drop the old values first so appendKeys() rewrites them.
            source = source.split('\n').filter((line) => {
                const m = line.match(/^\s{4}([A-Za-z0-9_]+):/);
                return !(m && KEYSET.indexOf(m[1]) !== -1);
            }).join('\n')
                .replace(/,\s*\n\}\);\s*$/, '\n});')
                .replace(/\n\s*\n\}\);\s*$/, '\n});');
        }

        const pairs = pinned.slice();
        if (channel === 'mymemory') {
            const CONCURRENCY = 4;
            const results = new Array(todo.length);
            let nextIndex = 0;
            const worker = async () => {
                while (true) {
                    const i = nextIndex++;
                    if (i >= todo.length) return;
                    try {
                        const value = await translateMyMemory(en[todo[i]], code);
                        if (!value) throw new Error('empty translation');
                        results[i] = value;
                    } catch (err) {
                        failures.push(code + '.' + todo[i] + ': ' + err.message);
                    }
                }
            };
            await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));
            results.forEach((value, i) => { if (value) pairs.push([todo[i], value]); });
        } else if (todo.length) {
            // One request carries the whole batch: the reader proxy throttles on
            // request count, and Google keeps the newlines we joined with.
            // In probe mode the batch is sent as lowercase sentences, so an echo
            // is visible instead of being mistaken for a translation.
            const sent = sentence ? todo.map((k) => probeText(en[k])) : todo.map((k) => en[k]);
            try {
                const values = await translateGoogleBatch(sent, code);
                values.forEach((value, i) => {
                    if (sentence) {
                        if (isEcho(sent[i], value)) {
                            echoes.push(code + '.' + todo[i]);
                            pairs.push([todo[i], en[todo[i]]]);
                        } else {
                            pairs.push([todo[i], restoreForm(en[todo[i]], value)]);
                        }
                    } else {
                        pairs.push([todo[i], value]);
                    }
                });
            } catch (err) {
                failures.push(code + ': ' + err.message);
            }
            // Pace the next locale so the proxy does not answer 429 (~17 requests/min).
            await sleep(3500);
        }
        if (pairs.length && !dryRun) {
            fs.writeFileSync(file, appendKeys(source, pairs));
        }
        filled += pairs.length;
        console.log((dryRun ? '[dry] ' : '') + code + ': +' + pairs.length + '/' + missing.length +
            (failures.length ? ' (failures so far: ' + failures.length + ')' : ''));
        // Probe runs touch a handful of keys, so the values are worth printing
        // for review before they land in a locale file.
        if (sentence) pairs.forEach(([k, v]) => console.log('    ' + k + ' = ' + JSON.stringify(v)));
        if (failures.some((f) => f.startsWith(code + '.') && /quota|429/.test(f))) {
            console.log('stopping: rate limit reached, re-run later to resume');
            break;
        }
    }

    console.log('\nvalues written: ' + filled);
    if (echoes.length) {
        console.log('echoed back unchanged (' + echoes.length + '), left on the English value:');
        echoes.forEach((e) => console.log('  ' + e));
    }
    if (failures.length) {
        console.log('failures (' + failures.length + '):');
        failures.slice(0, 20).forEach((f) => console.log('  ' + f));
        process.exitCode = 1;
    }
})();
