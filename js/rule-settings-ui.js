/**
 * Settings UI for user-defined rule sources.
 *
 * Rendered in the dedicated Settings → Rule Sources category, so it reuses
 * the existing settings shell without touching SourceConfig's simple
 * {id,name,url} model.
 */
const RuleSettingsUI = {
    KIND_FILTERS: ['all', 'comic', 'video', 'novel', 'music', 'adult'],
    _kindFilter: 'all',

    t: function(key, fallback) {
        return (typeof ProxySettings !== 'undefined' && ProxySettings.t)
            ? ProxySettings.t(key, fallback)
            : fallback;
    },

    escape: function(text) {
        if (typeof ProxySettings !== 'undefined' && ProxySettings.escapeHtml) {
            return ProxySettings.escapeHtml(text);
        }
        return String(text === null || text === undefined ? '' : text)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    // Rule sources use plain category names like the other rule kinds. The
    // source_type_music translation is shared with Source Control, where the
    // leading emoji is intentional, so strip it only for this panel.
    kindLabel: function(kind) {
        if (kind === 'music') {
            return String(this.t('source_type_music', 'Music')).replace(/^\S+\s+/, '');
        }
        return this.t('settings_ai_rule_kind_' + kind, kind);
    },

    template: function() {
        // Complete valid example: every supported page, field shape and
        // top-level option is shown so users can copy the parts they need.
        var listFields = {
            id: { selector: 'h2 a', function: 'attr', param: 'href', regex: '/(\\d+)\\.html/', replacement: '$1' },
            title: { selector: 'h2 a', function: 'text', trim: true },
            url: { selector: 'h2 a', function: 'attr', param: 'href', absoluteUrl: true },
            cover: { selector: 'img', function: 'attr', param: 'src,data-src', absoluteUrl: true },
            desc: { selector: '.summary', function: 'html', regex: '<[^>]+>', replacement: '' }
        };
        return JSON.stringify({
            version: 1,
            id: '',
            name: '',
            kind: 'comic',
            baseUrl: 'https://example.com',
            adult: false,
            enabled: true,
            pages: {
                list: {
                    url: 'https://example.com/list/{page:1}',
                    item: '.post',
                    fields: listFields
                },
                detail: {
                    url: 'https://example.com/comic/{idCode}',
                    item: '.chapter-list li',
                    fields: {
                        id: { selector: 'a', function: 'attr', param: 'href', regex: '/(\\d+)\\.html/', replacement: '$1' },
                        title: { selector: 'a', function: 'text', trim: true },
                        url: { selector: 'a', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                content: {
                    url: 'https://example.com/comic/{idCode}/{cidCode}/{page:1}',
                    item: '.reader img',
                    fields: {
                        url: { selector: 'this', function: 'attr', param: 'src,data-src', absoluteUrl: true }
                    }
                },
                search: {
                    url: 'https://example.com/api/search?q={keyword}&page={page:1}',
                    item: 'data.results',
                    decode: 'json',
                    fields: {
                        id: 'id',
                        title: 'info.name',
                        cover: { path: 'image.url', absoluteUrl: true },
                        url: { path: 'link', regex: '/(\\d+)$/', replacement: '$1' }
                    }
                }
            },
            categories: [
                { id: 'all', name: 'All', url: 'https://example.com/list/{page:1}' },
                { id: 'action', name: 'Action', url: 'https://example.com/category/action/{page:1}' }
            ],
            request: {
                method: 'GET',
                headers: {
                    Referer: 'https://example.com/',
                    'User-Agent': 'Mozilla/5.0',
                    Cookie: ''
                }
            }
        }, null, 2);
    },

    render: function(container) {
        if (!container || typeof RuleSources === 'undefined') return;
        var self = this;
        var rules = RuleSources.list();
        var adultVisible = typeof RuleSources.adultVisible === 'function' && RuleSources.adultVisible();
        if (!adultVisible && this._kindFilter === 'adult') this._kindFilter = 'all';
        var kindFilter = this.KIND_FILTERS.indexOf(this._kindFilter) !== -1 ? this._kindFilter : 'all';
        var shown = kindFilter === 'all'
            ? rules
            : rules.filter(function(rule) { return String(rule.kind || '') === kindFilter; });
        var add = this.t('rule_add', 'Add rule source');
        var empty = this.t('rule_empty', 'No rule sources yet.');
        var test = this.t('settings_proxy_test', 'Test');
        var edit = this.t('rule_edit', 'Edit');
        var del = this.t('settings_proxy_delete', 'Delete');
        var enable = this.t('settings_proxy_enable', 'Enable');
        var disable = this.t('settings_proxy_disable', 'Disable');
        var aiCfg = (typeof AIConfig !== 'undefined') ? AIConfig.get() : null;
        var aiReady = !!(aiCfg && aiCfg.enabled && AIConfig.isConfigured());
        var kinds = ['comic', 'novel', 'video', 'music', 'adult'].filter(function(kind) {
            return kind !== 'adult' || adultVisible;
        }).map(function(kind) {
            var label = self.kindLabel(kind);
            return '<option value="' + kind + '"' + (kind === 'comic' ? ' selected' : '') + '>' +
                self.escape(label) + '</option>';
        }).join('');
        var html = '<section class="rule-panel rule-panel-ai">' +
            '<div class="rule-panel-head">' +
                '<span class="rule-panel-icon" aria-hidden="true">✦</span>' +
                '<div class="rule-panel-heading">' +
                    '<div class="rule-panel-title">' +
                        this.escape(this.t('settings_ai_rule_title', 'Generate a rule with AI')) +
                    '</div>' +
                    '<div class="rule-panel-subtitle">' +
                        this.escape(this.t('settings_ai_rule_desc', 'Enter a site URL and AI builds a rule.')) +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="rule-ai-row">' +
                '<label class="rule-ai-field" for="rule-ai-url">' +
                    '<span class="rule-ai-label">' +
                        this.escape(this.t('settings_ai_rule_url', 'Website URL')) + '</span>' +
                    '<input id="rule-ai-url" class="rule-ai-input" type="url" spellcheck="false" placeholder="' +
                        this.escape(this.t('settings_ai_rule_url_placeholder', 'https://example.com/list')) +
                        '" aria-label="' + this.escape(this.t('settings_ai_rule_url', 'Website URL')) + '">' +
                '</label>' +
                '<label class="rule-ai-field" for="rule-ai-kind">' +
                    '<span class="rule-ai-label">' +
                        this.escape(this.t('settings_ai_rule_kind', 'Rule type')) + '</span>' +
                    '<select id="rule-ai-kind" class="rule-ai-select" aria-label="' +
                        this.escape(this.t('settings_ai_rule_kind', 'Rule type')) + '">' + kinds + '</select>' +
                '</label>' +
                '<button type="button" class="settings-btn rule-ai-btn" id="rule-ai-generate" data-act="ai-generate">' +
                    this.escape(this.t('settings_ai_rule_generate', 'Generate rule')) + '</button>' +
            '</div>' +
            '<div id="rule-ai-status" class="rule-status" role="status" aria-live="polite"></div>' +
            '<details id="rule-ai-log" class="rule-ai-log" hidden>' +
                '<summary id="rule-ai-log-summary"></summary>' +
                '<div id="rule-ai-log-body" class="rule-ai-log-body"></div>' +
                '<button type="button" class="settings-btn rule-ai-log-copy" data-act="copy-ai-log">' +
                    this.escape(this.t('settings_ai_rule_log_copy', 'Copy log')) + '</button>' +
            '</details>' +
        '</section>';
        html += '<section class="rule-panel rule-panel-list">';
        html += '<div class="rule-panel-head">' +
            '<span class="rule-panel-icon" aria-hidden="true">▤</span>' +
            '<div class="rule-panel-heading">' +
                '<div class="rule-panel-title">' +
                    this.escape(this.t('rule_title', 'My rule sources')) + '</div>' +
            '</div>' +
            '<span class="rule-count" aria-label="' + shown.length + '">' + shown.length + '</span>' +
        '</div>';
        html += '<div class="source-type-selector rule-kind-selector" role="tablist" aria-label="' +
            this.escape(this.t('settings_ai_rule_kind', 'Rule type')) + '">';
        this.KIND_FILTERS.forEach(function(kind) {
            if (kind === 'adult' && !adultVisible) return;
            var label = kind === 'all'
                ? self.t('rule_all_items', 'All items')
                : self.kindLabel(kind);
            var active = kind === kindFilter;
            html += '<button type="button" class="source-type-btn' + (active ? ' active' : '') +
                '" data-rule-kind="' + kind + '" role="tab" aria-selected="' + active + '">' +
                self.escape(label) + '</button>';
        });
        html += '</div>';
        html += '<div class="proxy-list" id="rule-source-list">';
        if (shown.length) {
            shown.forEach(function(rule) {
                var badge = rule.enabled ? '' : ' <span class="rule-disabled">' +
                    this.escape(this.t('rule_disabled', 'Disabled')) + '</span>';
                var adult = rule.adult && adultVisible ? ' <span class="rule-adult">🔞</span>' : '';
                html += '<div class="proxy-item rule-source-item" data-id="' + this.escape(rule.id) + '">' +
                    '<div class="proxy-item-body">' +
                        '<div class="proxy-item-name">' + this.escape(rule.name) + adult + badge + '</div>' +
                        '<div class="proxy-item-url rule-source-meta">' +
                            '<span class="rule-kind-badge">' + this.escape(rule.kind) + '</span>' +
                            '<span class="rule-item-id">' + this.escape(rule.id) + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="proxy-item-actions">' +
                        '<button type="button" class="proxy-mini-btn" data-act="test" aria-label="' + test + '">⚡</button>' +
                        '<button type="button" class="proxy-mini-btn" data-act="edit" aria-label="' + edit + '">✎</button>' +
                        '<button type="button" class="proxy-mini-btn" data-act="toggle" aria-label="' +
                            (rule.enabled ? disable : enable) + '">' + (rule.enabled ? '⏸' : '▶') + '</button>' +
                        '<button type="button" class="proxy-mini-btn danger" data-act="delete" aria-label="' + del + '">✕</button>' +
                    '</div>' +
                '</div>';
            }, this);
        } else {
            var emptyText = rules.length
                ? this.t('tc_no_results', 'No results found')
                : empty;
            html += '<div class="proxy-empty">' + this.escape(emptyText) + '</div>';
        }
        html += '</div>';
        html += '<div class="rule-actions">' +
            '<button type="button" class="settings-btn" data-act="restore-defaults">' +
                this.escape(this.t('settings_bg_reset', 'Restore Default')) + '</button>' +
            '<button type="button" class="settings-btn" data-act="add">' + this.escape(add) + '</button>' +
            '</div>';
        html += '</section>';
        container.innerHTML = html;
        this.renderAiLog();
        if (!aiReady) {
            var aiHint = document.getElementById('rule-ai-status');
            if (aiHint) aiHint.textContent = this.t('settings_ai_rule_fail_ai_not_configured', 'Configure AI Assistant first.');
        } else if (this._aiMessage) {
            this.retranslateMessage();
        }
    },

    // Sensitive Content can be switched while the Settings dialog is open.
    // Re-render the panel so the adult filter/tab and rule badges follow it.
    refreshAdultVisibility: function() {
        if (typeof document === 'undefined') return;
        var container = document.getElementById('rule-sources-container');
        if (container) this.render(container);
    },

    aiStatus: function(text, ok) {
        var el = document.getElementById('rule-ai-status');
        if (!el) return;
        el.textContent = text || '';
        el.classList.toggle('ok', !!ok);
    },

    // Generation progress is kept outside the status line: it is diagnostic
    // data, shown collapsed by default and expanded automatically on failure.
    aiLogClear: function() {
        this._aiLog = [];
        this.renderAiLog();
    },

    aiLog: function(entry) {
        if (!this._aiLog) this._aiLog = [];
        this._aiLog.push({
            step: String((entry && entry.step) || 'log'),
            key: String((entry && entry.key) || ''),
            params: (entry && entry.params) || {},
            fallback: String((entry && entry.text) || '')
        });
        if (this._aiLog.length > 200) this._aiLog.splice(0, this._aiLog.length - 200);
        this.renderAiLog();
    },

    formatSteps: function(steps) {
        var self = this;
        return (steps || []).map(function(s) {
            var name = self.t('rule_step_' + s.name, s.name);
            return name + (s.ok ? ' ' + s.count : ' !' + self.formatDiagnostic(s.error));
        }).join(', ');
    },

    // Validator / rule-test errors are technical strings. Translate the known
    // ones and leave model diagnostics and browser errors as they are: the
    // model is already asked to answer in the user's language.
    DIAGNOSTIC_RULES: [
        { re: /^must be an object$/, key: 'settings_ai_diag_object', en: '{label}: must be an object' },
        { re: /^selector or path is required$/, key: 'settings_ai_diag_selector_path', en: '{label}: selector or path is required' },
        { re: /^unsupported function "(.+)"$/, key: 'settings_ai_diag_unsupported_fn', en: '{label}: unsupported function "{v}"' },
        { re: /^attr requires param$/, key: 'settings_ai_diag_attr_param', en: '{label}: attr requires param' },
        { re: /^regex must be a non-empty string$/, key: 'settings_ai_diag_regex_string', en: '{label}: regex must be a non-empty string' },
        { re: /^invalid regex$/, key: 'settings_ai_diag_invalid_regex', en: '{label}: invalid regex' },
        { re: /^must be an absolute http\(s\) URL$/, key: 'settings_ai_diag_absolute_url', en: '{label}: must be an absolute http(s) URL' },
        { re: /^selector is required$/, key: 'settings_ai_diag_selector', en: '{label}: selector is required' },
        { re: /^path is required$/, key: 'settings_ai_diag_path', en: '{label}: path is required' },
        { re: /^name is required$/, key: 'settings_ai_diag_name', en: 'name is required' },
        { re: /^kind must be one of: (.+)$/, key: 'settings_ai_diag_kind', en: 'kind must be one of: {v}' },
        { re: /^pages is required$/, key: 'settings_ai_diag_pages', en: 'pages is required' },
        { re: /^pages must define at least one page$/, key: 'settings_ai_diag_pages_empty', en: 'pages must define at least one page' },
        { re: /^pages\.list is required for browsing$/, key: 'settings_ai_diag_pages_list', en: 'pages.list is required for browsing' },
        { re: /^unknown page "(.+)"$/, key: 'settings_ai_diag_unknown_page', en: 'unknown page "{v}"' },
        { re: /^categories must be a non-empty array when provided$/, key: 'settings_ai_diag_categories', en: 'categories must be a non-empty array when provided' },
        { re: /^id, name and absolute http\(s\) url are required$/, key: 'settings_ai_diag_category_fields', en: 'id, name and absolute http(s) url are required' },
        { re: /^request must be an object$/, key: 'settings_ai_diag_request_object', en: 'request must be an object' },
        { re: /^request\.method only supports GET$/, key: 'settings_ai_diag_get_only', en: 'request.method only supports GET' },
        { re: /^request\.headers must be an object$/, key: 'settings_ai_diag_headers_object', en: 'request.headers must be an object' },
        { re: /^header names and string values are required$/, key: 'settings_ai_diag_header_fields', en: 'header names and string values are required' },
        { re: /^rule must be an object$/, key: 'settings_ai_diag_rule_object', en: 'rule must be an object' },
        { re: /^rule failed schema validation$/, key: 'settings_ai_diag_schema', en: 'rule failed schema validation' },
        { re: /^storage unavailable$/, key: 'settings_ai_diag_storage', en: 'storage unavailable' },
        { re: /^unknown rule id$/, key: 'settings_ai_diag_unknown_id', en: 'unknown rule id' },
        { re: /^invalid JSON$/, key: 'settings_ai_diag_invalid_json', en: 'invalid JSON' },
        { re: /^no items$/, key: 'settings_ai_diag_no_items', en: 'no items' },
        { re: /^empty page$/, key: 'settings_ai_diag_empty_page', en: 'empty page' },
        { re: /^fetch failed$/, key: 'settings_ai_diag_fetch_failed', en: 'fetch failed' },
        { re: /^HTTP (\d+)$/, key: 'settings_ai_diag_http', en: 'HTTP {v}' }
    ],

    codeLabel: function(code) {
        var text = this.t('settings_ai_rule_fail_' + code, code);
        return String(text).replace(/\s*\{msg\}\s*$/, '').replace(/\{msg\}/g, '')
            .replace(/[。.!]+$/, '').trim();
    },

    formatDiagnosticLine: function(line) {
        var raw = String(line == null ? '' : line).trim();
        if (!raw) return '';
        var label = '';
        var msg = raw;
        var parts = /^(.+?): (.+)$/.exec(raw);
        if (parts) { label = parts[1]; msg = parts[2]; }
        if (label === 'rule test') {
            return this.t('settings_ai_diag_rule_test', 'rule test: {msg}')
                .replace('{msg}', this.formatDiagnostic(msg));
        }
        var codes = (typeof AIRuleGenerator !== 'undefined' && AIRuleGenerator.CODES) || [];
        if (codes.indexOf(label) !== -1) {
            return this.codeLabel(label) + ': ' + this.formatDiagnostic(msg);
        }
        for (var i = 0; i < this.DIAGNOSTIC_RULES.length; i++) {
            var rule = this.DIAGNOSTIC_RULES[i];
            var m = rule.re.exec(msg);
            if (!m) continue;
            return this.t(rule.key, rule.en)
                .replace('{label}', label)
                .replace('{v}', m[1] || '');
        }
        return raw;
    },

    formatDiagnostic: function(text) {
        var self = this;
        return String(text == null ? '' : text).split('; ').map(function(line) {
            return self.formatDiagnosticLine(line);
        }).filter(function(line) { return !!line; }).join('; ');
    },

    aiLogText: function() {
        var self = this;
        return (this._aiLog || []).map(function(e, i) {
            var step = self.t('settings_ai_rule_log_step_' + e.step, e.step);
            var msg = self.t('settings_ai_rule_log_' + e.key, e.fallback || e.key);
            var params = e.params || {};
            Object.keys(params).forEach(function(k) {
                var v = params[k];
                if (k === 'steps') v = self.formatSteps(v);
                else if (k === 'errors' || k === 'error' || k === 'detail') v = self.formatDiagnostic(v);
                else if (k === 'code') v = self.codeLabel(v);
                msg = msg.split('{' + k + '}').join(String(v));
            });
            return ('0' + (i + 1)).slice(-2) + ' ' + step + ' · ' + msg;
        }).join('\n');
    },

    renderAiLog: function() {
        var details = document.getElementById('rule-ai-log');
        var summary = document.getElementById('rule-ai-log-summary');
        var body = document.getElementById('rule-ai-log-body');
        if (!details || !summary || !body) return;
        var entries = this._aiLog || [];
        var title = this.t('settings_ai_rule_log_title', 'Generation log ({n} steps)');
        summary.textContent = title.replace('{n}', entries.length);
        body.textContent = this.aiLogText();
        details.hidden = !entries.length;
        if (!entries.length) details.open = false;
    },

    aiLogOpen: function() {
        var details = document.getElementById('rule-ai-log');
        if (details) details.open = true;
    },

    copyAiLog: function() {
        var text = this.aiLogText();
        if (!text) return;
        var self = this;
        var copied = this.t('settings_ai_rule_log_copied', 'Log copied');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function() { self.aiStatus(copied, true); },
                function() { self.aiStatus(text.slice(0, 240), false); });
            return;
        }
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); self.aiStatus(copied, true); }
        catch (e) { self.aiStatus(text.slice(0, 240), false); }
        document.body.removeChild(ta);
    },

    aiStatusKey: function(key, detail, ok) {
        var msg = this.t(key, key);
        var d = String(detail == null ? '' : detail).slice(0, 240);
        var localized = this.formatDiagnostic(d);
        if (d) msg = /\{msg\}/.test(msg) ? msg.replace('{msg}', localized) : msg + ' (' + localized + ')';
        this._aiMessage = { key: key, detail: d, ok: !!ok };
        this.aiStatus(msg, ok);
    },

    aiFailure: function(code, detail) {
        this.aiStatusKey('settings_ai_rule_fail_' + code, detail, false);
        if (this._aiLog && this._aiLog.length) this.aiLogOpen();
    },

    retranslateMessage: function() {
        this.renderAiLog();
        if (!this._aiMessage) return;
        var m = this._aiMessage;
        this.aiStatusKey(m.key, m.detail, m.ok);
    },

    generate: function(container, btn) {
        var self = this;
        var input = document.getElementById('rule-ai-url');
        var kindEl = document.getElementById('rule-ai-kind');
        var url = String((input && input.value) || '').trim();
        var kind = (kindEl && kindEl.value) || 'comic';
        this.aiLogClear();
        var cfg = (typeof AIConfig !== 'undefined') ? AIConfig.get() : null;
        if (!cfg || !cfg.enabled || !AIConfig.isConfigured()) {
            this.aiFailure('ai_not_configured', '');
            return;
        }
        if (!/^https?:\/\//i.test(url)) {
            this.aiFailure('invalid_url', '');
            return;
        }
        if (typeof AIRuleGenerator === 'undefined') {
            this.aiFailure('generation_failed',
                this.t('settings_ai_rule_generator_unavailable', 'generator unavailable'));
            return;
        }
        if (btn) btn.disabled = true;
        this.aiStatus(this.t('settings_ai_rule_generating', 'Generating rule...'), false);
        var lang = (typeof getCurrentLanguage === 'function') ? getCurrentLanguage() : 'en';
        AIRuleGenerator.generate(url, kind, lang, function(entry) { self.aiLog(entry); }).then(function(result) {
            if (btn) btn.disabled = false;
            if (result && result.ok && result.rule) {
                self.aiStatusKey('settings_ai_rule_success', '', true);
                // A generated id is not stored yet: clear it so Save uses add().
                var editorRule = JSON.parse(JSON.stringify(result.rule));
                editorRule.id = '';
                self.openEditor(editorRule);
                return;
            }
            self.aiFailure((result && result.code) || 'generation_failed',
                ((result && result.detail) || (result && result.diagnostic) || ''));
        }).catch(function(error) {
            if (btn) btn.disabled = false;
            self.aiFailure('generation_failed', error && error.message ? error.message : String(error));
        });
    },

    formatTestResult: function(result) {
        var base = result.ok
            ? this.t('rule_test_ok', 'OK: {n} items').replace('{n}', result.count)
            : this.t('rule_test_fail', 'Test failed') + ': ' + this.formatDiagnostic(result.error);
        var details = (result.steps || [])
            .filter(function(step) { return step.name !== 'list'; })
            .map(function(step) {
                return this.t('rule_step_' + step.name, step.name) +
                    (step.ok ? ' ' + step.count : ' !' + this.formatDiagnostic(step.error));
            }, this);
        return details.length ? base + ' · ' + details.join(' · ') : base;
    },

    handleClick: function(e, container) {
        var kindBtn = e.target.closest('[data-rule-kind]');
        if (kindBtn && container.contains(kindBtn)) {
            this._kindFilter = kindBtn.getAttribute('data-rule-kind') || 'all';
            this.render(container);
            return;
        }
        var btn = e.target.closest('[data-act]');
        if (!btn || !container.contains(btn)) return;
        var act = btn.getAttribute('data-act');
        if (act === 'ai-generate') { this.generate(container, btn); return; }
        if (act === 'copy-ai-log') { this.copyAiLog(); return; }
        var row = btn.closest('.rule-source-item');
        var id = row && row.getAttribute('data-id');
        if (act === 'add') { this.openEditor(null); return; }
        if (act === 'restore-defaults') {
            var self = this;
            ConfirmDialog.show(
                this.t('rule_restore_title', 'Restore default rules'),
                this.t('rule_restore_msg', 'Remove all custom rules and reset built-in rules to their defaults? This cannot be undone.'),
                function() {
                    RuleSources.restoreDefaults();
                    self.render(container);
                    ErrorToast.show(self.t('rule_restore_done', 'Default rules restored'), 2000);
                },
                undefined, undefined, true
            );
            return;
        }
        if (!id) return;
        var rule = RuleSources.get(id);
        if (!rule) return;
        if (act === 'edit') { this.openEditor(rule); return; }
        if (act === 'toggle') {
            RuleSources.setEnabled(id, !rule.enabled);
            this.render(container);
            return;
        }
        if (act === 'delete') {
            var self = this;
            ConfirmDialog.show(
                this.t('rule_delete_title', 'Delete rule source'),
                this.t('rule_delete_msg', 'Delete "{name}"? This cannot be undone.').replace('{name}', rule.name),
                function() { RuleSources.remove(id); self.render(container); },
                undefined, undefined, true
            );
            return;
        }
        if (act === 'test') {
            if (!this.openEditor(rule)) return;
            this.runEditorTest();
            return;
        }
    },

    runEditorTest: function() {
        var self = this;
        var msg = document.getElementById('rule-editor-message');
        var rule = this.readEditor();
        if (!rule || !msg) return;
        msg.classList.remove('ok');
        msg.textContent = this.t('settings_proxy_testing', 'Testing...');
        RuleEngine.test(rule).then(function(result) {
            msg.textContent = self.formatTestResult(result);
            msg.classList.toggle('ok', !!result.ok);
        }).catch(function(error) {
            msg.textContent = self.t('settings_ai_test_failed', 'Test failed: {msg}').replace(
                '{msg}', self.formatDiagnostic(error && error.message ? error.message : String(error)));
            msg.classList.remove('ok');
        });
    },

    openEditor: function(rule) {
        var overlay = document.getElementById('rule-editor-overlay');
        var textarea = document.getElementById('rule-editor-json');
        var idEl = document.getElementById('rule-editor-id');
        var msg = document.getElementById('rule-editor-message');
        if (!overlay || !textarea || !idEl) return false;
        idEl.value = rule ? rule.id : '';
        textarea.value = rule ? JSON.stringify(rule, null, 2) : this.template();
        if (msg) msg.textContent = '';
        overlay.classList.add('show');
        textarea.focus();
        return true;
    },

    closeEditor: function() {
        var overlay = document.getElementById('rule-editor-overlay');
        if (overlay) overlay.classList.remove('show');
    },

    readEditor: function() {
        var textarea = document.getElementById('rule-editor-json');
        var msg = document.getElementById('rule-editor-message');
        var parsed;
        try { parsed = JSON.parse(textarea.value); }
        catch (e) {
            if (msg) msg.textContent = this.t('rule_invalid_json', 'Invalid JSON');
            return null;
        }
        var validated = RuleSources.validate(parsed);
        if (!validated.ok && msg) msg.textContent = validated.errors.join('\n');
        return validated.ok ? validated.rule : null;
    },

    bindEditor: function() {
        var self = this;
        var closeBtn = document.getElementById('rule-editor-close');
        var cancelBtn = document.getElementById('rule-editor-cancel');
        var saveBtn = document.getElementById('rule-editor-save');
        var testBtn = document.getElementById('rule-editor-test');
        var overlay = document.getElementById('rule-editor-overlay');
        if (closeBtn) closeBtn.addEventListener('click', function() { self.closeEditor(); });
        if (cancelBtn) cancelBtn.addEventListener('click', function() { self.closeEditor(); });
        if (overlay) overlay.addEventListener('click', function(e) {
            if (e.target === overlay) self.closeEditor();
        });
        if (testBtn) testBtn.addEventListener('click', function() { self.runEditorTest(); });
        if (saveBtn) saveBtn.addEventListener('click', function() {
            var rule = self.readEditor();
            if (!rule) return;
            var idEl = document.getElementById('rule-editor-id');
            var result = idEl && idEl.value
                ? RuleSources.update(idEl.value, rule)
                : RuleSources.add(rule);
            if (!result.ok) {
                var msg = document.getElementById('rule-editor-message');
                if (msg) msg.textContent = result.errors.join('\n');
                return;
            }
            // Make the saved rule visible even when another kind tab is active.
            self._kindFilter = self.KIND_FILTERS.indexOf(rule.kind) !== -1 ? rule.kind : 'all';
            self.closeEditor();
            var container = document.getElementById('rule-sources-container');
            self.render(container);
            ErrorToast.show(self.t('rule_saved', 'Rule source saved'), 2000);
        });
    }
};

