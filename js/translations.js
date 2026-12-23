/**
 * Multi-language translation infrastructure
 *
 * The `en` baseline lives here and is always available. Every other locale
 * ships as js/locales/<code>.js (~6KB gzipped) and is registered on demand by
 * ensureLocale(), so the home page no longer downloads all 96 languages to
 * show one of them.
 *
 * Contract, enforced by scripts/checks/check-language-selector.js:
 *  - every locale file carries every key of `en`, no extras, no empty values;
 *  - the runtime placeholders ({n}, {size}, {msg}, {m}, {d}, {ok}) survive
 *    translation, because the shell substitutes them with String.replace;
 *  - the code a file registers must match its filename;
 *  - no locale file may exceed the size budget.
 *
 * en / zh-CN / zh-TW are hand-written; the other 93 locales were backfilled
 * with Google Translate (MyMemory for a dozen low-resource strings) and
 * deserve a native review before a public announcement.
 */
const translations = {
    en: {
        button: "Enter",
        mobile_p0: "Watch 6000+ TV Channels...",
        mobile_p1: "Watch Movies, Series, Animes...",
        mobile_p2: "Listen 28000+ Radio Stations...",
        mobile_p3: "Reading More Than 100000+ Books...",
        mobile_p4: "Reading Lots of Manga Books...",
        mobile_p5: "Listen to The World Music...",
        mobile_p6: "Play Classic Console Games...",
        mobile_p7: "Video porn...",
        mobile_p8: "Listen to Podcasts...",
        h2: "Select",
        sidenav_0: "Sensitive Content",
        sidenav_1: "Languages",
        sidenav_2: "Clear",
        sidenav_3: "Source",
        sidenav_4: "Version",
        sidenav_5: "About",
        // Settings Modal
        settings_title: "Settings",
        settings_basic: "Basic Settings",
        settings_advanced: "Advanced",
        settings_appearance: "Appearance",
        settings_source: "Source Control",
        settings_about: "About",
        settings_sensitive_label: "Sensitive Content",
        settings_sensitive_desc: "Toggle adult content visibility",
        settings_language_label: "Language",
        settings_language_desc: "Select your preferred language",
        settings_cache_label: "Clear Network Cache",
        settings_data_label: "Backup & Restore",
        settings_data_desc: "Export or import your favorites and history",
        settings_data_btn_export: "Export",
        settings_data_btn_import: "Import",
        settings_data_export_done: "Backup exported successfully!",
        settings_data_export_failed: "Backup failed: {msg}",
        settings_data_import_title: "Import data",
        settings_data_import_msg: "Import {n} entries? Existing entries with the same name will be overwritten.",
        settings_data_import_msg_one: "Import 1 entry? An existing entry with the same name will be overwritten.",
        settings_data_import_invalid: "Invalid backup file",
        settings_data_import_empty: "Backup file is empty",
        settings_data_import_done: "Data imported successfully!",
        settings_data_import_bad_json: "Import failed: invalid JSON",
        settings_data_import_read_error: "Import failed: cannot read file",
        history_open: "View history",
        history_title: "Viewing & Listening History",
        history_close: "Close history",
        history_all: "All",
        history_desc: "Recently watched or listened-to online content. Local files are not included.",
        history_empty: "No history yet",
        history_clear: "Clear history",
        history_clear_confirm: "Clear all viewing and listening history?",
        history_delete: "Remove",
        history_open_item: "Open",
        history_sensitive_note: "Adult entries appear only when sensitive content is enabled.",
        history_type_podcast: "Podcasts",
        history_type_adult: "Adult Content",
        settings_history_label: "Viewing History",
        settings_history_desc: "Recently watched or listened-to online content. Local files are not included.",
        settings_history_btn: "Open",
        app_link_copied: "Link copied to clipboard!",
        app_share_unsupported: "Sharing is not supported on this device",
        app_installed: "App installed successfully!",
        source_save_need_one: "Please select at least one source for each category",
        source_saved: "Sources saved successfully!",
        dialog_confirm: "Confirm",
        dialog_cancel: "Cancel",
        settings_cache_desc: "Remove cached pages, scripts and game images. Favorites and settings are kept.",
        settings_cache_btn: "Clear",
        settings_theme_label: "Dark Theme",
        settings_theme_desc: "Toggle dark/light mode",
        settings_bg_label: "Custom Background",
        settings_bg_desc: "Upload a local image to replace the site background. The image stays on this device.",
        settings_bg_upload: "Choose Image",
        settings_bg_reset: "Restore Default",
        settings_bg_preview: "Custom background preview",
        settings_bg_none: "No custom background is set",
        settings_bg_invalid: "Unsupported image. Use PNG, JPEG or WebP.",
        settings_bg_too_large: "Image is too large. Try a smaller file.",
        settings_bg_saved: "Custom background applied",
        settings_bg_reset_done: "Default background restored",
        aria_settings_bg_upload: "Choose a custom background image",
        settings_source_title: "Select Content Type",
        source_type_movie: "🎬 Movie",
        source_type_novel: "📖 Novel",
        source_type_manga: "📚 Manga",
        source_type_music: "🎵 Music",
        source_type_porn: "🔞 Porn",
        source_type_youtube: "📺 YouTube",
        source_type_tv: "📡 TV",
        settings_rule_sources: "Rule Sources",
        settings_rule_desc_title: "Configuration-based sources",
        settings_rule_desc: "Describe a website with page URLs and selectors. Rules are stored in this browser and are separate from built-in sources.",
        rule_title: "My rule sources",
        rule_add: "Add rule source",
        rule_edit: "Edit",
        rule_cancel: "Cancel",
        rule_save: "Save",
        rule_empty: "No rule sources yet.",
        rule_disabled: "Disabled",
        rule_editor_title: "Rule source",
        rule_editor_hint: "Paste a JSON rule. Test it before saving.",
        rule_invalid_json: "Invalid JSON",
        rule_test_ok: "OK: {n} items",
        rule_test_fail: "Test failed",
        rule_saved: "Rule source saved",
        rule_delete_title: "Delete rule source",
        rule_delete_msg: "Delete \"{name}\"? This cannot be undone.",
        rule_restore_title: "Restore default rules",
        rule_restore_msg: "Remove all custom rules and reset built-in rules to their defaults? This cannot be undone.",
        rule_restore_done: "Default rules restored",
        rule_all_items: "All items",
        source_type_podcast: "🎧 Podcast",
        settings_source_save: "Save Sources",
        settings_version_label: "Version",
        settings_version_desc: "Current application version",
        settings_developer_label: "Developer",
        settings_connect_label: "Connect",
        settings_connect_desc: "Follow us on social media",
        version_history_title: "Version History",
        version_history_close: "Close version history",
        settings_proxy: "Proxy Settings",
        settings_proxy_title: "Proxy Settings",
        settings_proxy_desc: "These CORS proxies are used by every online source. Built-in proxies are read-only; add your own below. Your proxies are tried first, then the built-ins as fallback.",
        settings_proxy_builtin: "Built-in proxies (read-only)",
        settings_proxy_builtin_tag: "Built-in (read-only)",
        settings_proxy_custom: "My proxies",
        settings_proxy_empty: "No custom proxies yet.",
        settings_proxy_name_ph: "Name (e.g. My proxy)",
        settings_proxy_url_ph: "https://example.com/?url=",
        settings_proxy_add: "Add proxy",
        settings_proxy_save: "Save changes",
        settings_proxy_hint: "Full proxy URL prefix ending with the target parameter.",
        settings_proxy_edit: "Edit",
        settings_proxy_delete: "Delete",
        settings_proxy_enable: "Enable",
        settings_proxy_disable: "Disable",
        settings_proxy_invalid: "Please enter a valid http(s) proxy URL."
,
        settings_proxy_cooldown: "Temporarily skipped after a failure",
        settings_proxy_test: "Test",
        settings_proxy_testing: "Testing...",
        settings_proxy_test_ok: "OK",
        settings_proxy_test_fail: "Failed",
        settings_drag_hint: "Drag to reorder",
        settings_drag_handle: "Drag handle",
        source_custom_title: "Custom sources",
        source_custom_add: "Add source",
        source_custom_invalid: "Please enter a valid http(s) source URL.",
        source_custom_empty: "No custom sources yet.",
        source_custom_name_ph: "Name (e.g. My source)",
        source_builtin_title: "Built-in sources (read-only)",
        // TVBox / ZY subscription import (Apple CMS sites only).
        source_import_title: "Import TVBox / ZY subscription",
        source_import_url: "Subscription URL (optional)",
        source_import_paste: "Or paste subscription JSON here",
        source_import_file: "Load JSON file",
        source_import_preview: "Preview",
        source_import_confirm: "Add selected",
        source_import_done: "Imported {n} sources; skipped {m}.",
        source_import_limit: "Limit reached",
        source_import_unsupported: "Unsupported site (JS spider / non Apple CMS)",
        source_import_duplicate: "Duplicate site",
        // OPML import for the YouTube and Podcast Source Control tabs.
        source_import_opml_title: "Import OPML",
        source_import_opml_url: "OPML URL (optional)",
        source_import_opml_paste: "Or paste OPML XML here",
        source_import_opml_file: "Load OPML file",
        source_import_opml_invalid: "Invalid OPML or failed to fetch URL",
        source_import_opml_youtube_hint: "Imports YouTube channel RSS feeds from OPML; non-YouTube feeds are skipped.",
        source_import_opml_podcast_hint: "Imports podcast RSS outlines into your local Music subscriptions.",
        // v8.6.4 hotfix: data management split + proxy health + update check.
        settings_userdata_label: "Clear History & Favorites",
        settings_userdata_desc: "Delete favorites, recently played entries and local-media reading positions. Sources, proxies and settings are kept.",
        settings_userdata_btn: "Clear",
        settings_userdata_stat: "{n} entries · {size}",
        settings_userdata_stat_one: "1 entry · {size}",
        settings_userdata_stat_empty: "Nothing saved yet",
        settings_cache_stat: "Cache Storage: {n} files · {size}",
        settings_cache_stat_one: "Cache Storage: 1 file · {size}",
        settings_reset_label: "Reset Everything",
        settings_reset_desc: "Erase all local data, settings, sources, proxies and cached files, then reload the app.",
        settings_reset_btn: "Reset",
        settings_reset_stat: "This site uses {size} in total",
        settings_cache_confirm_title: "Clear network cache",
        settings_cache_confirm_msg: "Cached pages, scripts and game images will be downloaded again on the next visit. Favorites and settings are kept.",
        settings_cache_done: "Network cache cleared",
        settings_cache_failed: "Could not clear the network cache",
        settings_cache_unsupported: "This browser cannot clear cache storage",
        settings_userdata_confirm_title: "Clear history and favorites",
        settings_userdata_confirm_msg: "This deletes {n} saved entries plus the local-media reading positions. Sources, proxies and settings are kept.",
        settings_userdata_confirm_msg_one: "This deletes 1 saved entry plus the local-media reading positions. Sources, proxies and settings are kept.",
        settings_userdata_done: "History and favorites cleared",
        settings_reset_confirm_title: "Reset everything",
        settings_reset_confirm_msg: "All local data will be erased: favorites, history, settings, sources, proxies and cached files. The app will reload.",
        settings_reset_blocked: "Another tab is still using the local media library. Close it and try again.",
        settings_proxy_health_label: "Proxy Health",
        settings_proxy_health_none: "All proxies are healthy.",
        settings_proxy_health_summary: "{n} proxy(ies) cooling down · next retry in ~{m} min",
        settings_proxy_health_summary_one: "1 proxy cooling down · next retry in ~{m} min",
        settings_proxy_health_test_all: "Test all",
        settings_proxy_health_reset: "Reset",
        settings_proxy_health_reorder: "Reorder",
        settings_proxy_health_reordered: "Proxies reordered by health",
        settings_proxy_health_reset_title: "Reset proxy health",
        settings_proxy_health_reset_msg: "Forget the recorded failures so every proxy is retried immediately.",
        settings_proxy_health_reset_done: "Proxy health reset",
        settings_proxy_test_progress: "Testing proxies… {d}/{n}",
        settings_proxy_test_done: "{ok}/{n} proxies answered",
        settings_proxy_test_unavailable: "Connectivity test is unavailable",
        settings_update_label: "App Update",
        settings_update_desc: "Cached version",
        settings_update_btn: "Check update",
        settings_update_checking: "Checking…",
        settings_update_reloading: "Updating and reloading…",
        settings_update_current: "You're on the latest version",
        settings_update_failed: "Update check failed. Try again later.",
        settings_theme_mode_label: "Theme Mode",
        settings_theme_mode_desc: "Follow system, or always use light/dark",
        settings_theme_mode_light: "Light",
        settings_theme_mode_dark: "Dark",
        settings_theme_mode_system: "Follow system",
        settings_search_placeholder: "Search settings",
        settings_search_empty: "No matching settings",
        // Accessible names for icon-only controls (data-i18n-aria-label).
        // A screen reader announces these instead of any visible text.
        aria_loading: "Loading",
        aria_open_menu: "Open menu",
        aria_close_settings: "Close settings",
        aria_toggle_sensitive: "Toggle sensitive content",
        aria_select_language: "Select language",
        aria_toggle_dark_theme: "Toggle dark theme",
        aria_toggle_theme_mode: "Toggle dark/light mode",
        aria_switch_to_dark: "Switch to dark mode",
        aria_switch_to_light: "Switch to light mode",
        aria_share_app: "Share this app",
        aria_keyboard_shortcuts: "Show keyboard shortcuts",
        aria_close_dialog: "Close dialog",
        aria_close_keyboard_shortcuts: "Close keyboard shortcuts",
        aria_close_guide: "Close tip",
        aria_entertainment_categories: "Entertainment categories",
        aria_enter_tv: "Enter TV channels",
        aria_enter_movies: "Enter movies and series",
        aria_enter_radio: "Enter radio stations",
        aria_enter_novels: "Enter novels",
        aria_enter_manga: "Enter manga",
        aria_enter_music: "Enter music",
        aria_enter_games: "Enter games",
        aria_wechat_qr: "WeChat QR code",
        // Route-page headers (routes/tv.html, routes/radio.html). They share the
        // same module dictionary now, so their top bar follows the UI language
        // like index.html does. `shortcuts_tv` / `shortcuts_radio` /
        // `sidenav_1` cover the titles and the "Languages" tab without new keys.
        aria_back: "Back",
        tv_subtitle: "6000+ channels",
        radio_subtitle: "28000+ stations",
        filter_countries: "Countries",
        filter_languages: "Languages",
        filter_category: "Category",
        tv_search_placeholder: "Search channels...",
        tv_source_all: "All channels",
        radio_search_placeholder: "Search stations...",
        // Overlay/dialog shell text that used to be hardcoded English in
        // index.html: the loading overlay, the About box, the confirm title
        // (dialog_confirm), the age gate, the shortcut sheet, the quick-tip
        // toast and the install prompt. Keys live at the end so the whole set
        // is easy to add to every locale in one go.
        loading_text: "Loading...",
        about_publish: "App Will Publish 2022 or later.",
        about_developer: "Developer: Zhang Boheng",
        age_title: "Age Verification",
        age_msg: "This section contains adult content intended for individuals 18 years or older.",
        age_question: "Are you over 18 years old?",
        age_yes: "Yes, I'm 18+",
        age_no: "No, I'm under 18",
        shortcuts_title: "Keyboard Shortcuts",
        shortcuts_nav: "Navigation",
        shortcuts_tv: "TV Channels",
        shortcuts_movies: "Movies & Series",
        shortcuts_radio: "Radio Stations",
        shortcuts_novels: "Novels",
        shortcuts_manga: "Manga",
        shortcuts_music: "Music",
        shortcuts_games: "Games",
        shortcuts_actions: "Actions",
        shortcuts_menu: "Toggle Menu",
        shortcuts_theme: "Toggle Theme",
        shortcuts_share: "Share",
        shortcuts_help: "Show this help",
        shortcuts_close: "Close dialog",
        tip_title: "Quick Tips",
        tip_text: "Press 1-7 to navigate",
        tip_help: "for all shortcuts",
        install_title: "Install Easy Web TV",
        install_desc: "Add to home screen for a better experience",
        install_btn: "Install",
        install_dismiss: "Not now",
        settings_proxy_builtin_n: "Built-in {n}",
        tc_latest: "Latest Updates",
        tc_loading_categories: "Loading categories...",
        tc_loading_videos: "Loading videos...",
        tc_no_videos: "No videos found",
        tc_fail_categories: "Failed to load categories",
        tc_fail_videos: "Failed to load videos",
        tc_search_failed: "Search failed",
        tc_searching: "Searching...",
        tc_no_results: "No results found",
        tc_search_placeholder: "Search videos...",
        tc_unknown: "Unknown",
        tc_tab_online: "Movies",
        tc_tab_local: "Local",
        tc_local_title: "Local Videos",
        tc_local_desc: "Choose video files (MP4/WebM/OGV/M4V/MOV) or a whole folder from your device. Files stay in this browser and are never uploaded.",
        tc_no_video_files: "No supported video files found.",
        local_tab_online: "Online",
        local_tab_local: "Local",
        local_choose_folder: "Choose folder",
        local_choose_files: "Choose files",
        local_pick_files: "Choose files",
        local_pick_folder: "Choose folder",
        local_restore_folder: "Restore folder",
        local_choosing_files: "Choosing files...",
        local_choosing_folder: "Choosing folder...",
        local_restoring_folder: "Restoring folder...",
        local_no_saved_folder: "No saved folder for this browser.",
        local_perm_denied: "Permission was not granted. Choose the folder again.",
        local_pick_intro: "Local files stay in this browser. Choose a folder to begin.",
        local_pick_intro_no_dir: "Local files stay in this browser. Choose files or a folder to begin.",
        local_not_loaded: "Local media library is not loaded.",
        local_unsupported: " unsupported file(s) skipped",
        local_supported_from: " supported file(s) from ",
        local_local_files: "local files",
        // Playback shell UI (catalogues/*play.html): site-owned chrome only.
        play_channels: "Channels",
        play_stations: "Stations",
        play_episodes: "Episodes",
        play_chapters: "Chapters",
        play_songs: "Songs",
        play_podcast: "Podcast",
        play_game: "Game",
        play_search_channels: "Search channels...",
        play_search_stations: "Search stations...",
        play_search_episodes: "Search episodes...",
        play_loading_channels: "Loading channels...",
        play_loading_stations: "Loading stations...",
        play_loading_episodes: "Loading episodes...",
        play_loading_podcast: "Loading podcast...",
        play_select_channel: "Select a channel",
        play_select_station: "Select a station",
        play_select_song: "Select a song",
        play_select_episode: "Select an episode",
        play_select_chapter: "Select a chapter",
        play_no_channel_selected: "No Channel Selected",
        play_no_station_selected: "No Station Selected",
        play_no_song_selected: "No Song Selected",
        play_no_episode_playing: "No episode playing",
        play_enter_channel: "Select a channel to start watching",
        play_enter_station: "Select a station to start listening",
        play_enter_song: "Select a song to start playing",
        play_favorites: "Favorites",
        play_no_favorites: "No favorites yet",
        play_random: "Random Play",
        play_m3u8_link: "Play M3U8 Link",
        play_audio_link: "Play Audio Link",
        play_link_placeholder: "Enter M3U8 URL...",
        play_audio_placeholder: "Enter audio URL...",
        play_play: "Play",
        play_retry: "Retry",
        play_font_settings: "Font Settings",
        play_font_size: "Font Size",
        play_font_family: "Font Family",
        play_reading_progress: "Reading progress",
        play_theme: "Theme",
        play_theme_dark: "Dark",
        play_theme_sepia: "Sepia",
        play_theme_light: "Light",
        play_line_spacing: "Line spacing",
        play_paragraph_spacing: "Paragraph spacing",
        play_info: "Info",
        play_novel_info: "Novel Info",
        play_manga_info: "Manga Info",
        play_confirm: "Confirm",
        play_cancel: "Cancel",
        play_prev_page: "Previous Page",
        play_next_page: "Next Page",
        play_prev_chapter: "Previous Chapter",
        play_next_chapter: "Next Chapter",
        play_random_chapter: "Random Chapter",
        play_fullscreen: "Fullscreen",
        play_focus_mode: "Focus mode",
        play_focus_exit: "Exit focus mode",
        play_switching: "Switching...",
        play_next_up: "Up next",
        play_next_episode: "Next episode",
        play_queue: "Queue",
        play_back_to_games: "Back to games",
        play_restart: "Restart",
        play_loading_game: "Loading game...",
        play_loading_tip: "The game loads from the local bundle; the first launch can take a moment",
        play_game_not_found: "Game not found",
        play_game_not_found_tip: "Go back to the games list and pick another one.",
        play_no_channels: "No channels found",
        play_no_stations: "No stations found",
        play_no_episodes: "No episodes found",
        play_failed_channels: "Failed to load channels",
        play_stream_mixed_content: "Insecure HTTP stream; desktop browsers block it on HTTPS pages. Try VLC or another player.",
        play_stream_failed: "Stream failed to load - source offline, geo-blocked, or a codec this browser cannot play (e.g. HEVC/H.265).",
        play_check_connection: "Please check your internet connection",
        play_failed_feed: "Failed to load podcast feed.",
        play_no_feed: "No podcast feed URL provided.",
        play_unknown_channel: "Unknown channel",
        play_unknown_podcast: "Unknown Podcast",
        play_untitled_episode: "Untitled Episode",
        play_custom_url: "Custom URL",
        play_add_favorite: "Add to favorites",
        play_remove_favorite: "Remove from favorites",
        play_remove: "Remove",
        play_error: "Error",
        play_replay_15: "Rewind 15s",
        play_forward_15: "Forward 15s",
        play_play_pause: "Play/Pause",
        play_speed: "Playback speed",
        play_random_episode: "Random Episode",
        play_game_player: "Game player",
        play_youtube_player: "YouTube embedded player",
        // Adult module page (routes/adult.html).
        adult_page_title: "Adult",
        adult_loading_more: "Loading more...",
        adult_parse_failed: "Failed to parse response",
        adult_custom_source: "Custom source",
        play_failed_stations: "Failed to load stations. Please check your internet connection",
        play_failed_songs: "Failed to load songs",
        play_failed_video: "Failed to load video",
        play_failed_video_data: "Failed to load video data. Please check your internet connection",
        play_no_episodes_feed: "No episodes found in this podcast feed",
        play_no_episodes_available: "No episodes available",
        play_home: "Home",
        play_detail: "Content Detail",
        play_select_chapter_hint: "Select a chapter to start reading",
        local_stage_failed: "These files are too large to keep in this browser. Choose a folder instead.",
        local_stage_no_storage: "This browser cannot keep local files. Choose a folder instead.",
        local_stage_write_failed: "Local files could not be saved (storage is full). Choose a folder instead.",
        novel_local_title: "Local Novels",
        novel_local_desc: "Choose TXT / Markdown files or a whole folder from your device. Files stay in this browser and are never uploaded.",
        novel_no_text_files: "No supported TXT / Markdown files found.",
        manga_local_title: "Local Manga",
        manga_local_desc: "Choose image or PDF files (JPG/PNG/WEBP/GIF/AVIF/PDF) or a whole folder from your device. Files stay in this browser and are never uploaded.",
        manga_no_image_files: "No supported image or PDF files found.",
        music_tab_podcast: "Podcast",
        music_tab_music: "Music",
        music_local_title: "Local Music",
        music_local_desc: "Choose local audio files or a folder. Files stay on this device and are never uploaded.",
        music_no_audio_files: "No supported audio files found.",
        music_songs_ready: "{n} local song(s) ready.",
        music_page_title: "Music & Podcast",
        music_search_podcasts: "Search podcasts...",
        music_scope_local: "My Podcasts",
        music_scope_online: "Discover",
        music_import_opml: "Import OPML",
        music_import_toggle: "Add Podcasts",
        music_paste_opml: "Paste OPML",
        music_rss_placeholder: "Enter Podcast RSS feed URL...",
        music_add: "Add",
        music_export: "Export",
        music_clear_all: "Clear All",
        music_no_podcasts: "No Podcasts Yet",
        music_no_podcasts_desc: "Import an OPML file or add a Podcast RSS feed URL to get started. Your subscriptions will be saved locally.",
        music_no_results: "No Results",
        music_search_no_podcasts: "No podcasts matching \"{n}\"",
        music_opml_paste_empty: "Please paste OPML content first.",
        music_opml_url_empty: "Please enter an OPML URL first.",
        music_clear_confirm: "Are you sure you want to remove all podcast subscriptions?",
        music_cleared: "All podcast subscriptions have been removed.",
        music_opml_all_exists: "All podcasts from this OPML are already in your subscriptions.",
        music_opml_no_feeds: "No RSS feeds found in this OPML file.",
        music_opml_imported: "Successfully imported {n} podcast(s).",
        music_opml_parse_failed: "Failed to parse OPML file. Please check the file format.",
        music_rss_required: "Please enter a valid RSS feed URL.",
        music_url_invalid_example: "Invalid URL format. Please enter a complete URL (e.g., https://example.com/feed.xml)",
        music_url_scheme_invalid: "URL must use http:// or https:// protocol.",
        music_url_invalid: "Invalid URL format. Please enter a valid URL.",
        music_podcast_exists: "This podcast is already in your subscriptions.",
        music_podcast_adding: "Adding podcast... Fetching details from RSS feed.",
        music_loading: "Loading...",
        music_podcast_details_failed: "Could not fetch podcast details for: {n}. The RSS feed may be unavailable.",
        music_export_empty: "No podcasts to export.",
        music_opml_fetch_empty: "The fetched OPML content is empty.",
        music_opml_fetch_failed: "Failed to fetch OPML from URL. Please check the URL or try pasting the content directly.",
        music_opml_title: "Import OPML",
        music_opml_tab_paste: "Paste Content",
        music_opml_tab_url: "From URL",
        music_opml_paste_placeholder: "Paste OPML XML content here...",
        music_opml_paste_hint: "Copy the content of your OPML file and paste it here. Works on TV browsers where file selection is not available.",
        music_opml_paste_import: "Import from Pasted Content",
        music_opml_url_placeholder: "Enter OPML file URL (e.g., https://example.com/subscriptions.opml)",
        music_opml_url_hint: "Enter the URL of an OPML file. The content will be fetched through a proxy. Works on TV browsers.",
        music_opml_url_import: "Import from URL",
        music_fetching: "Fetching...",
        music_discover_title: "Discover Podcasts",
        music_discover_hint: "Search Apple Podcasts by name or topic.",
        music_discover_placeholder: "Search online podcasts...",
        music_discover_search: "Search",
        music_discover_searching: "Searching...",
        music_discover_empty: "No podcasts found",
        music_discover_failed: "Search failed. Please try again.",
        music_discover_add: "Add",
        music_discover_added: "Added",
        music_discover_added_toast: "Added to your subscriptions.",
        music_discover_episodes: "{n} episodes",
        music_discover_short: "Type at least 2 characters to search.",
        music_discover_found: "Found {n} podcasts",
        settings_podcast_options_title: "Apple Podcasts search",
        settings_podcast_country: "Search region",
        settings_podcast_country_auto: "Auto (follow app language)",
        settings_podcast_limit: "Results per search",
        music_discover_disabled: "Online podcast discovery is turned off in Source Control.",
        settings_music_options_title: "Online music sources",
        settings_netease_api_base: "NetEase API base URL",
        settings_netease_api_base_hint: "Leave empty to disable NetEase Cloud Music. Use your own HTTPS endpoint exposing /artist/list, /search, /artist/songs and /song/url; it is stored only in this browser.",
        source_netease_invalid_url: "Please enter a valid http(s) NetEase API base URL.",
        settings_jamendo_client_id: "Jamendo client ID",
        settings_jamendo_client_id_hint: "Leave empty to disable Jamendo. The client ID is yours and is stored only in this browser.",
        music_source_unavailable: "No enabled online music source is available.",
        music_source_jamendo_missing_key: "Jamendo is enabled but no client ID is set in Source Control.",
        music_source_netease_missing_url: "NetEase is enabled but no API base URL is set in Source Control.",
        music_license: "License: {n}",
        game_page_title: "Games",
        game_back: "Back",
        game_menu: "Menu",
        game_search_placeholder: "Search games...",
        game_cat_all: "All Games",
        game_cat_recent: "Recently Played",
        game_cat_favorites: "Favorites",
        game_cat_emulator: "Emulator",
        game_cat_retro_pc: "Retro PC",
        game_cat_recomp: "Recomp",
        game_cat_fantasy: "Fantasy Console",
        game_cat_computers: "Computers",
        game_cat_mobile: "Mobile",
        game_cat_web_games: "Web Games",
        game_cat_text_games: "Text Games",
        game_cat_board_games: "Board Games",
        game_loading_more: "Loading more games...",
        game_loading: "Loading games...",
        game_no_recent: "No recently played games",
        game_no_favs: "No favorite games yet - tap the star on any game card",
        game_no_games: "No games found",
        game_fav_add: "Add to favorites",
        game_fav_remove: "Remove from favorites",
        game_fav_added: "Added to favorites",
        game_fav_removed: "Removed from favorites",
        game_copy_link: "Copy link",
        game_open_new_tab: "Open in a new tab",
        game_link_copied: "Link copied",
        game_sort_default: "Default order",
        game_sort_name: "Name (A-Z)",
        game_sort_platform: "Platform",
        game_sort_newest: "Newest first",
        game_sort_label: "Sort games",

        settings_ai_title: "AI Assistant",
        settings_ai_desc: "Configure an AI API to help generate rule sources.",
        settings_ai_enable: "Enable AI assistant",
        settings_ai_provider: "Provider",
        settings_ai_base_url: "Base URL",
        settings_ai_api_key: "API Key",
        settings_ai_model: "Model",
        settings_ai_test: "Test connection",
        settings_ai_testing: "Testing connection...",
        settings_ai_test_ok: "Connected: {model}",
        settings_ai_test_fail: "Connection failed: {msg}",
        settings_ai_saved: "AI settings saved.",
        settings_ai_invalid: "Invalid settings",
        settings_ai_security_note: "The API key stays on this device and is never included in backups.",
        settings_ai_cors_note: "Direct browser calls to official AI services may be blocked by CORS. Use a self-hosted gateway.",
        settings_ai_save: "Save",
        settings_ai_missing: "Base URL and Model are required.",
        settings_ai_provider_openai_compatible: "OpenAI Compatible",
        settings_ai_provider_openai_responses: "OpenAI Responses API",
        settings_ai_provider_anthropic: "Anthropic Messages",
        settings_ai_base_url_placeholder: "https://your-gateway/v1",
        settings_ai_model_placeholder: "gpt-4o-mini",
        settings_ai_err_url: "Base URL must be an absolute http(s) URL",
        settings_ai_err_save: "Could not save AI settings",
        settings_ai_rule_title: "Generate a rule with AI",
        settings_ai_rule_desc: "Enter a site URL. AI reads the page and proposes a rule; the page sample is sent to your configured AI service and may incur costs.",
        settings_ai_rule_url: "Website URL",
        settings_ai_rule_url_placeholder: "https://example.com/list",
        settings_ai_rule_kind: "Rule type",
        settings_ai_rule_kind_comic: "Comic",
        settings_ai_rule_kind_novel: "Novel",
        settings_ai_rule_kind_video: "Video",
        settings_ai_rule_kind_adult: "Adult",
        settings_ai_rule_generate: "Generate rule",
        settings_ai_rule_generating: "Generating rule: fetching page, AI, verification...",
        settings_ai_rule_success: "Rule generated and verified. Review and save it in the editor.",
        settings_ai_rule_fail_ai_not_configured: "Enable and configure AI Assistant in Basic settings first.",
        settings_ai_rule_fail_invalid_url: "Enter a valid http(s) URL.",
        settings_ai_rule_fail_fetch_failed: "Could not load the page. Check the URL and proxy settings. {msg}",
        settings_ai_rule_fail_http_error: "The site returned an HTTP error. {msg}",
        settings_ai_rule_fail_empty_page: "The page is empty; AI needs page content to build a rule.",
        settings_ai_rule_fail_cors_blocked: "The request is blocked by CORS. Check the AI gateway or proxy configuration. {msg}",
        settings_ai_rule_fail_invalid_json: "AI returned an invalid response. Try again.",
        settings_ai_rule_fail_invalid_rule: "The generated rule failed validation and was discarded.",
        settings_ai_rule_fail_no_items: "The generated rule found no items; nothing was saved. {msg}",
        settings_ai_rule_fail_partial_steps: "The generated rule failed a read test; nothing was saved. {msg}",
        settings_ai_rule_fail_unsupported_site: "This site cannot be turned into a rule automatically. {msg}",
        settings_ai_rule_fail_ai_timeout: "The AI service timed out. {msg}",
        settings_ai_rule_fail_generation_failed: "Rule generation failed. {msg}",
        settings_ai_rule_fail_cancelled: "Rule generation was cancelled.",
        settings_ai_rule_log_title: "Generation log ({n} steps)",
        settings_ai_rule_log_copy: "Copy log",
        settings_ai_rule_log_copied: "Log copied",
        settings_ai_rule_log_step_page: "page",
        settings_ai_rule_log_step_ai: "AI",
        settings_ai_rule_log_step_parse: "parse",
        settings_ai_rule_log_step_validate: "validate",
        settings_ai_rule_log_step_test: "test",
        settings_ai_rule_log_step_refine: "refine",
        settings_ai_rule_log_step_done: "done",
        settings_ai_rule_log_step_fail: "fail",
        settings_ai_rule_log_page_fetch: "fetching {url}",
        settings_ai_rule_log_page_sample: "sample ready: {count} chars (capped at {max})",
        settings_ai_rule_log_page_http: "HTTP {status}",
        settings_ai_rule_log_page_error: "page fetch failed: {error}",
        settings_ai_rule_log_page_empty: "empty page",
        settings_ai_rule_log_ai_request: "request #{n}",
        settings_ai_rule_log_ai_retry: "request #{n} (retry with feedback)",
        settings_ai_rule_log_ai_response: "response in {seconds}s",
        settings_ai_rule_log_ai_refine_request: "refinement request",
        settings_ai_rule_log_parse_invalid: "invalid JSON: {text}",
        settings_ai_rule_log_parse_rule: "rule object received: {pages}",
        settings_ai_rule_log_parse_model_failure: "model failure {code}: {diagnostic}",
        settings_ai_rule_log_parse_refine: "refined rule candidate received",
        settings_ai_rule_log_parse_no_refine: "no usable refined rule",
        settings_ai_rule_log_validate_failed: "validation failed: {errors}",
        settings_ai_rule_log_validate_ok: "validation passed",
        settings_ai_rule_log_validate_refine_failed: "refined rule rejected: {errors}",
        settings_ai_rule_log_validate_refine_ok: "refined rule passed",
        settings_ai_rule_log_test_ok: "read {count} items · {steps}",
        settings_ai_rule_log_test_failed: "read test failed: {error}",
        settings_ai_rule_log_test_refine: "refined read: {steps}",
        settings_ai_rule_log_refine_detail_read: "detail page read: {url} ({count} chars)",
        settings_ai_rule_log_refine_done: "detail/content added from the real page",
        settings_ai_rule_log_refine_kept: "kept the verified list-only rule",
        settings_ai_rule_log_refine_unreadable: "detail page unreadable: {error}",
        settings_ai_rule_log_refine_page_failed: "detail page unreadable: {error}",
        settings_ai_rule_log_refine_ai_failed: "refinement AI failed: {error}",
        settings_ai_rule_log_refine_test_failed: "refined rule test failed: {error}",
        settings_ai_rule_log_refine_failed: "refinement failed: {error}",
        settings_ai_rule_log_fail_rule_test: "rule test: {error}",
        settings_ai_rule_log_fail_stage: "{stage}: {error}",
        settings_ai_rule_log_done_ok: "rule ready: {pages}",
        settings_ai_rule_log_done_fail: "{code}: {detail}",
        settings_ai_diag_object: "{label}: must be an object",
        settings_ai_diag_selector_path: "{label}: selector or path is required",
        settings_ai_diag_unsupported_fn: "{label}: unsupported function \"{v}\"",
        settings_ai_diag_attr_param: "{label}: attr requires param",
        settings_ai_diag_regex_string: "{label}: regex must be a non-empty string",
        settings_ai_diag_invalid_regex: "{label}: invalid regex",
        settings_ai_diag_absolute_url: "{label}: must be an absolute http(s) URL",
        settings_ai_diag_selector: "{label}: selector is required",
        settings_ai_diag_path: "{label}: path is required",
        settings_ai_diag_name: "name is required",
        settings_ai_diag_kind: "kind must be one of: {v}",
        settings_ai_diag_pages: "pages is required",
        settings_ai_diag_pages_empty: "pages must define at least one page",
        settings_ai_diag_pages_list: "pages.list is required for browsing",
        settings_ai_diag_unknown_page: "unknown page \"{v}\"",
        settings_ai_diag_categories: "categories must be a non-empty array when provided",
        settings_ai_diag_category_fields: "id, name and absolute http(s) url are required",
        settings_ai_diag_request_object: "request must be an object",
        settings_ai_diag_get_only: "request.method only supports GET",
        settings_ai_diag_headers_object: "request.headers must be an object",
        settings_ai_diag_header_fields: "header names and string values are required",
        settings_ai_diag_rule_object: "rule must be an object",
        settings_ai_diag_schema: "rule failed schema validation",
        settings_ai_diag_storage: "storage unavailable",
        settings_ai_diag_unknown_id: "unknown rule id",
        settings_ai_diag_invalid_json: "invalid JSON",
        settings_ai_diag_no_items: "no items",
        settings_ai_diag_empty_page: "empty page",
        settings_ai_diag_fetch_failed: "fetch failed",
        settings_ai_diag_http: "HTTP {v}",
        settings_ai_diag_rule_test: "rule test: {msg}",
        settings_ai_rule_generator_unavailable: "generator unavailable",
        settings_ai_test_failed: "Test failed: {msg}",
        rule_step_list: "list",
        rule_step_detail: "detail",
        rule_step_content: "content",
        rule_step_search: "search",
        rule_step_category: "category",
        mv_picker_title: "Select a screen",
        mv_picker_screen: "Screen {n}",
        reader_jump_page: "Jump to page",
        tv_play_all: "Play all channels",
        tv_play_group: "Play all channels in {group}",
        mv_stream_error: "Stream error",
        mv_stream_ended: "Stream ended",
        mv_no_channel: "No channel",
        mv_empty_tile: "Empty",
        mv_channel: "Channel",
        mv_layout: "Multi-view layout",
        mv_layout_high_load: "Multi-view layout - high load"
    }
};

const KNOWN_LOCALES = [
    "zh-CN",
    "zh-TW",
    "ja",
    "ko",
    "fr",
    "de",
    "es",
    "ru",
    "ar",
    "pt",
    "it",
    "tr",
    "vi",
    "th",
    "id",
    "hi",
    "pl",
    "nl",
    "sv",
    "uk",
    "af",
    "sq",
    "am",
    "hy",
    "az",
    "eu",
    "be",
    "bn",
    "bs",
    "bg",
    "ca",
    "co",
    "hr",
    "cs",
    "da",
    "et",
    "fil",
    "fi",
    "gl",
    "ka",
    "el",
    "gu",
    "ha",
    "haw",
    "he",
    "hu",
    "is",
    "ga",
    "kn",
    "kk",
    "km",
    "ku",
    "ky",
    "lo",
    "la",
    "lv",
    "lt",
    "mk",
    "ms",
    "ml",
    "mt",
    "mr",
    "mn",
    "ne",
    "no",
    "od",
    "ps",
    "fa",
    "pa",
    "gd",
    "ro",
    "sr",
    "sn",
    "sd",
    "si",
    "sk",
    "sl",
    "so",
    "st",
    "su",
    "sw",
    "tg",
    "ta",
    "tt",
    "te",
    "tk",
    "ug",
    "ur",
    "uz",
    "cy",
    "fy",
    "xh",
    "yi",
    "yo",
    "zu"
];

// Registers a locale loaded from js/locales/<code>.js. Keys missing from the
// file are copied from en, so a partially translated locale degrades per key
// instead of rendering undefined.
function registerLocale(code, dict) {
    if (!code || !dict || typeof dict !== 'object') return;
    Object.keys(translations.en).forEach(function (key) {
        if (!(key in dict)) dict[key] = translations.en[key];
    });
    translations[code] = dict;
}

// Loads a locale on demand. Resolves with the code that is now usable: the
// requested one, or 'en' when the file is missing/offline. Repeated calls for
// the same locale share one request; loaded locales resolve immediately.
// Locale files sit next to this one, so the URL is resolved against the script
// rather than the page: a page in a subfolder (catalogues/...) would otherwise
// ask for catalogues/js/locales/<code>.js.
var localeBase = (function () {
    var script = typeof document !== 'undefined' ? document.currentScript : null;
    return (script && script.src) ? script.src.replace(/[^/]*$/, '') : 'js/';
})();
const localeLoading = {};
function ensureLocale(lang) {
    var code = getNormalizedLanguage(lang);
    if (code === 'en' || translations[code]) return Promise.resolve(code);
    if (localeLoading[code]) return localeLoading[code];
    localeLoading[code] = new Promise(function (resolve) {
        var el = document.createElement('script');
        el.src = localeBase + 'locales/' + code + '.js';
        el.async = true;
        el.onload = function () {
            // The promise only exists to dedupe while in flight: afterwards
            // translations[code] is the single source of truth.
            delete localeLoading[code];
            resolve(translations[code] ? code : 'en');
        };
        el.onerror = function () {
            // Forget the attempt too, so switching back to this language after
            // the network recovers retries instead of replaying the fallback.
            delete localeLoading[code];
            resolve('en');
        };
        document.head.appendChild(el);
    });
    return localeLoading[code];
}

// Language alias mapping (handling language variants)
const languageAliases = {
    'selectbox': 'en',
    'en-AU': 'en', 'en-CA': 'en', 'en-IN': 'en', 'en-NZ': 'en', 'en-ZA': 'en', 'en-GB': 'en', 'en-US': 'en',
    'zh': 'zh-CN', 'zh-HK': 'zh-TW',
    'fr-CA': 'fr', 'fr-FR': 'fr', 'fr-CH': 'fr',
    'de-AT': 'de', 'de-DE': 'de', 'de-LI': 'de', 'de-CH': 'de',
    'es-AR': 'es', 'es-419': 'es', 'es-MX': 'es', 'es-ES': 'es', 'es-US': 'es',
    'pt-BR': 'pt', 'pt-PT': 'pt',
    'it-IT': 'it', 'it-CH': 'it',
    'nn': 'no', 'nb': 'no'
};

/**
 * Locales written right-to-left. applyTranslation() mirrors the layout by
 * setting <html dir="rtl">; the CSS flips the few physical offsets the page
 * still uses (see the RTL block in css/style.css). Kept next to
 * getNormalizedLanguage() so a new locale is one line away from its direction.
 */
const RTL_LANGUAGES = ['ar', 'dv', 'fa', 'he', 'ps', 'sd', 'ug', 'ur', 'yi'];

/**
 * Writing direction for a UI language
 * @param {string} lang - Language code (alias or normalized)
 * @returns {string} - 'rtl' or 'ltr'
 */
function getTextDirection(lang) {
    return RTL_LANGUAGES.indexOf(getNormalizedLanguage(lang)) !== -1 ? 'rtl' : 'ltr';
}

/**
 * Get normalized language code
 * @param {string} lang - Original language code
 * @returns {string} - Normalized language code
 */
function getNormalizedLanguage(lang) {
    if (!lang) return 'en';
    // Check aliases first
    if (languageAliases[lang]) {
        return languageAliases[lang];
    }
    // Check for a shipped locale. translations[lang] cannot be used here:
    // a locale file may not have been loaded yet when the selector asks.
    if (lang === 'en' || KNOWN_LOCALES.indexOf(lang) !== -1) {
        return lang;
    }
    // Default to English
    return 'en';
}

// Legacy per-page key names kept by the module HTML/JS (`tabOnline`, `back`,
// ...). The value still lives only under the canonical key in this file and
// js/locales/*.js; this table is a name alias, not a second translation.
const LEGACY_I18N_KEYS = {
    tabOnline: 'local_tab_online', tabLocal: 'local_tab_local',
    chooseFolder: 'local_choose_folder', chooseFiles: 'local_choose_files',
    pickFiles: 'local_pick_files', pickFolder: 'local_pick_folder',
    restoreFolder: 'local_restore_folder', choosingFiles: 'local_choosing_files',
    choosingFolder: 'local_choosing_folder', restoringFolder: 'local_restoring_folder',
    noSavedFolder: 'local_no_saved_folder', permDenied: 'local_perm_denied',
    pickIntro: 'local_pick_intro', pickIntroNoDir: 'local_pick_intro_no_dir',
    unsupported: 'local_unsupported', supportedFrom: 'local_supported_from', localFiles: 'local_local_files',
    notLoaded: 'local_not_loaded', stageFailed: 'local_stage_failed',
    stageNoStorage: 'local_stage_no_storage', stageWriteFailed: 'local_stage_write_failed',
    latest: 'tc_latest',
    loadingCats: 'tc_loading_categories', loadingVids: 'tc_loading_videos',
    noVideos: 'tc_no_videos', failCats: 'tc_fail_categories', failVids: 'tc_fail_videos',
    searchFail: 'tc_search_failed', searching: 'tc_searching', noResults: 'tc_no_results',
    searchPh: 'tc_search_placeholder', unknown: 'tc_unknown', noVideoFiles: 'tc_no_video_files',
    tabPodcast: 'music_tab_podcast', tabMusic: 'music_tab_music',
    noTextFiles: 'novel_no_text_files', noImageFiles: 'manga_no_image_files',
    noAudioFiles: 'music_no_audio_files', songsReady: 'music_songs_ready',
    // Module-specific "Local X" panel headings share the HTML key name.
    pageTitle: 'game_page_title', back: 'game_back', menu: 'game_menu',
    searchPlaceholder: 'game_search_placeholder', catAll: 'game_cat_all',
    catRecent: 'game_cat_recent', catFavorites: 'game_cat_favorites',
    catEmulator: 'game_cat_emulator', catRetroPc: 'game_cat_retro_pc',
    catRecomp: 'game_cat_recomp', catFantasy: 'game_cat_fantasy',
    catComputers: 'game_cat_computers', catMobile: 'game_cat_mobile',
    catWebGames: 'game_cat_web_games', catTextGames: 'game_cat_text_games',
    catBoardGames: 'game_cat_board_games', loadingMore: 'game_loading_more',
    loading: 'game_loading', noRecent: 'game_no_recent', noFavs: 'game_no_favs',
    noGames: 'game_no_games', favAdd: 'game_fav_add', favRemove: 'game_fav_remove',
    favAdded: 'game_fav_added', favRemoved: 'game_fav_removed',
    copyLink: 'game_copy_link', openNewTab: 'game_open_new_tab',
    linkCopied: 'game_link_copied', sortDefault: 'game_sort_default',
    sortName: 'game_sort_name', sortPlatform: 'game_sort_platform',
    playBack: 'play_back_to_games', playHome: 'play_home',
    playRestart: 'play_restart', playFullscreen: 'play_fullscreen',
    playLoading: 'play_loading_game', playLoadingTip: 'play_loading_tip',
    restart: 'play_restart', fullscreen: 'play_fullscreen', loadingTip: 'play_loading_tip',
    playInvalidGame: 'play_game_not_found', playInvalidTip: 'play_game_not_found_tip',
    sortNewest: 'game_sort_newest', sortLabel: 'game_sort_label'
};

// A single HTML key name (`localTitle`) is shared by four modules whose copy
// differs. Each page marks its panel with `data-module`, so the alias table
// resolves the right canonical key without any page owning translations.
function legacyKeyFor(key) {
    if (key === 'localTitle' || key === 'localDesc') {
        var marker = typeof document !== 'undefined' && document.querySelector('[data-local-module]');
        var module = marker && marker.getAttribute('data-local-module');
        var map = {
            novel: [ 'novel_local_title', 'novel_local_desc' ],
            manga: [ 'manga_local_title', 'manga_local_desc' ],
            music: [ 'music_local_title', 'music_local_desc' ],
            comprehensive: [ 'tc_local_title', 'tc_local_desc' ]
        };
        var pair = map[module] || map.comprehensive;
        return key === 'localTitle' ? pair[0] : pair[1];
    }
    return LEGACY_I18N_KEYS[key] || key;
}

function lookupTranslation(dict, key) {
    if (!dict) return undefined;
    const name = legacyKeyFor(key);
    return dict[name] !== undefined ? dict[name] : dict[key];
}

// Look up a shared dictionary key from a module script (Theater/Novel/Manga/
// Music/Games). The active locale is the one translator.js normalised and
// stored; callers keep their own short alias (`tcT`, `localT`, `t`, `tgT`).
    function safeGetItem(key) {
        try {
            return typeof localStorage !== 'undefined' && localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function ewtvT(key) {
        const lang = (typeof window !== 'undefined' && window.getCurrentLanguage)
            ? window.getCurrentLanguage()
            : safeGetItem('preferredLanguage') || 'en';
    const code = (typeof getNormalizedLanguage === 'function')
        ? getNormalizedLanguage(lang) : 'en';
    return lookupTranslation(translations[code], key) || lookupTranslation(translations.en, key) || key;
}

/**
 * Apply translations to page elements
 * @param {string} lang - Language code
 */
function applyTranslation(lang) {
    const normalizedLang = getNormalizedLanguage(lang);
    const activeDict = translations[normalizedLang] || translations['en'];
    const t = new Proxy(activeDict, { get(target, prop) { return lookupTranslation(target, prop); } });

    // WCAG 3.1.1 (Language of Page): declare the language the page is actually
    // rendered in. index.html ships lang="en", so without this a screen reader
    // reads Japanese with an English voice and CJK line breaking uses the
    // English rules. The guard keeps the check sandbox (no documentElement) and
    // non-DOM callers working.
    if (typeof document !== 'undefined' && document && document.documentElement) {
        document.documentElement.lang = translations[normalizedLang] ? normalizedLang : 'en';
        // Right-to-left locales (Arabic, Hebrew, Persian, Urdu, ...) need the
        // direction on the root: text runs, punctuation, list markers and flex
        // order follow it. A locale without a loaded file stays 'ltr' with the
        // English fallback text, which is what actually renders.
        document.documentElement.dir = translations[normalizedLang]
            ? getTextDirection(normalizedLang) : 'ltr';
    }
    
    // Use native JavaScript instead of jQuery
    // Button texts: only plain-text buttons. Icon buttons (the source dialog's
    // Next/Return arrows) carry an <img>, and writing textContent would delete
    // the artwork; a positional loop also broke as soon as the first .stylebtn
    // on the page changed.
    document.querySelectorAll('.stylebtn').forEach((btn) => {
        if (btn.querySelector('img, svg')) return;
        btn.textContent = t.button;
    });
    
    // Mobile paragraphs
    const mobileParagraphs = document.querySelectorAll('.mobile li p');
    for (let i = 0; i <= 8 && i < mobileParagraphs.length; i++) {
        mobileParagraphs[i].textContent = t[`mobile_p${i}`] || translations['en'][`mobile_p${i}`] || '';
    }
    
    // Side navigation - use safer selectors
    const sidenav = document.getElementById('mySidenav');
    if (sidenav) {
        const sidenavItems = sidenav.querySelectorAll('.sidenav-item');
        if (sidenavItems.length >= 6) {
            // Sensitive Content
            const span0 = sidenavItems[0].querySelector('span');
            if (span0) span0.textContent = t.sidenav_0;
            
            // Languages
            const label1 = sidenavItems[1].querySelector('label');
            if (label1) label1.textContent = t.sidenav_1;
            
            // Clear
            const span2 = sidenavItems[2].querySelector('span');
            if (span2) span2.textContent = t.sidenav_2;
            
            // Source
            const span3 = sidenavItems[3].querySelector('span');
            if (span3) span3.textContent = t.sidenav_3;
            
            // Version
            const span4 = sidenavItems[4].querySelector('span');
            if (span4) span4.textContent = t.sidenav_4;
            
            // About
            const span5 = sidenavItems[5].querySelector('span');
            if (span5) span5.textContent = t.sidenav_5;
        }
    }
    
    // Settings Modal - translate all elements with data-i18n attribute
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        // Cache the author-provided text once so it can serve as a final fallback.
        if (el.dataset.i18nFallback === undefined) {
            el.dataset.i18nFallback = el.textContent;
        }
        // Fall back to English when the active language lacks the key, so a
        // switch never leaves text from the previously selected language.
        el.textContent = t[key] || translations['en'][key] || el.dataset.i18nFallback;
    });

    // Placeholder attributes follow the same translation table + English fallback.
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.setAttribute('placeholder', t[key] || translations['en'][key] || el.getAttribute('placeholder'));
    });

    // Accessible names for icon-only controls: they have no visible text, so
    // the label is the only thing a screen reader can announce. Leaving it in
    // English on a translated UI would break WCAG 3.1.2 (Language of Parts).
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
        const key = el.getAttribute('data-i18n-aria-label');
        const value = t[key] || translations['en'][key];
        if (value) el.setAttribute('aria-label', value);
    });

    // Route-module panels (Theater, Novel, Manga, Music, Games) mark their
    // own copy with these attributes. The shared dictionary is the single
    // source of truth, so re-applying a language updates them together with
    // the shell and no module owns a private translation table.
    document.querySelectorAll('[data-i18n-text]').forEach(el => {
        const key = el.getAttribute('data-i18n-text');
        el.textContent = t[key] || translations['en'][key] || el.textContent;
    });
    document.querySelectorAll('[data-i18n-tab]').forEach(el => {
        const key = el.getAttribute('data-i18n-tab');
        const value = t[key] || translations['en'][key];
        if (!value) return;
        el.textContent = value;
        if (el.parentElement) {
            el.parentElement.setAttribute('aria-label', value);
            el.parentElement.setAttribute('title', value);
        }
    });
    document.querySelectorAll('[data-tc]').forEach(el => {
        const key = el.getAttribute('data-tc');
        const value = t[key] || translations['en'][key];
        if (value) el.textContent = value;
    });

    // Tooltips. The route headers use plain <div> controls with a title
    // attribute (a mouse-only affordance), so the wording has to follow the UI
    // language as well instead of staying English.
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        const value = t[key] || translations['en'][key];
        if (value) el.setAttribute('title', value);
    });
    
    // Update Adult Content Item text when language changes
    if (typeof window.updateAdultContentItem === 'function') {
        window.updateAdultContentItem(normalizedLang);
    }

    // Labels that depend on runtime state (theme mode, open/closed panel) are
    // rendered by the shell, not by the markup table above. Let it re-apply the
    // ones it owns so a language switch does not leave them in the old locale.
    if (typeof CustomEvent === 'function' && typeof document.dispatchEvent === 'function') {
        document.dispatchEvent(new CustomEvent('ewtv:language-applied', {
            detail: { lang: normalizedLang }
        }));
    }
}
