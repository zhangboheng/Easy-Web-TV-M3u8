/**
 * Settings UI for user-defined rule sources.
 *
 * Rendered in the dedicated Settings → Rule Sources category, so it reuses
 * the existing settings shell without touching SourceConfig's simple
 * {id,name,url} model.
 */
const RuleSettingsUI = {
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
        var add = this.t('rule_add', 'Add rule source');
        var empty = this.t('rule_empty', 'No rule sources yet.');
        var test = this.t('settings_proxy_test', 'Test');
        var edit = this.t('rule_edit', 'Edit');
        var del = this.t('settings_proxy_delete', 'Delete');
        var enable = this.t('settings_proxy_enable', 'Enable');
        var disable = this.t('settings_proxy_disable', 'Disable');
        var aiCfg = (typeof AIConfig !== 'undefined') ? AIConfig.get() : null;
        var aiReady = !!(aiCfg && aiCfg.enabled && AIConfig.isConfigured());
        var kinds = ['comic', 'novel', 'video'].map(function(kind) {
            var label = self.t('settings_ai_rule_kind_' + kind, kind);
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
        '</section>';
        html += '<section class="rule-panel rule-panel-list">';
        html += '<div class="rule-panel-head">' +
            '<span class="rule-panel-icon" aria-hidden="true">▤</span>' +
            '<div class="rule-panel-heading">' +
                '<div class="rule-panel-title">' +
                    this.escape(this.t('rule_title', 'My rule sources')) + '</div>' +
            '</div>' +
            '<span class="rule-count" aria-label="' + rules.length + '">' + rules.length + '</span>' +
        '</div>';
        html += '<div class="proxy-list" id="rule-source-list">';
        if (rules.length) {
            rules.forEach(function(rule) {
                var badge = rule.enabled ? '' : ' <span class="rule-disabled">' +
                    this.escape(this.t('rule_disabled', 'Disabled')) + '</span>';
                var adult = rule.adult ? ' <span class="rule-adult">🔞</span>' : '';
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
            html += '<div class="proxy-empty">' + this.escape(empty) + '</div>';
        }
        html += '</div>';
        html += '<div class="rule-actions">' +
            '<button type="button" class="settings-btn" data-act="add">' + this.escape(add) + '</button>' +
            '</div>';
        html += '<div id="rule-source-message" class="rule-status" role="alert"></div>';
        html += '</section>';
        container.innerHTML = html;
        if (!aiReady) {
            var aiHint = document.getElementById('rule-ai-status');
            if (aiHint) aiHint.textContent = this.t('settings_ai_rule_fail_ai_not_configured', 'Configure AI Assistant first.');
        } else if (this._aiMessage) {
            this.retranslateMessage();
        }
    },

    message: function(text, ok) {
        var el = document.getElementById('rule-source-message');
        if (!el) return;
        el.textContent = text || '';
        el.classList.toggle('ok', !!ok);
    },

    aiStatus: function(text, ok) {
        var el = document.getElementById('rule-ai-status');
        if (!el) return;
        el.textContent = text || '';
        el.classList.toggle('ok', !!ok);
    },

    aiStatusKey: function(key, detail, ok) {
        var msg = this.t(key, key);
        var d = String(detail == null ? '' : detail).slice(0, 240);
        if (d) msg = /\{msg\}/.test(msg) ? msg.replace('{msg}', d) : msg + ' (' + d + ')';
        this._aiMessage = { key: key, detail: d, ok: !!ok };
        this.aiStatus(msg, ok);
    },

    aiFailure: function(code, detail) {
        this.aiStatusKey('settings_ai_rule_fail_' + code, detail, false);
    },

    retranslateMessage: function() {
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
            this.aiFailure('generation_failed', 'generator unavailable');
            return;
        }
        if (btn) btn.disabled = true;
        this.aiStatus(this.t('settings_ai_rule_generating', 'Generating rule...'), false);
        var lang = (typeof getCurrentLanguage === 'function') ? getCurrentLanguage() : 'en';
        AIRuleGenerator.generate(url, kind, lang).then(function(result) {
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
            : this.t('rule_test_fail', 'Test failed') + ': ' + result.error;
        var details = (result.steps || [])
            .filter(function(step) { return step.name !== 'list'; })
            .map(function(step) {
                return step.name + (step.ok ? ' ' + step.count : ' !' + step.error);
            });
        return details.length ? base + ' · ' + details.join(' · ') : base;
    },

    handleClick: function(e, container) {
        var btn = e.target.closest('[data-act]');
        if (!btn || !container.contains(btn)) return;
        var act = btn.getAttribute('data-act');
        if (act === 'ai-generate') { this.generate(container, btn); return; }
        var row = btn.closest('.rule-source-item');
        var id = row && row.getAttribute('data-id');
        if (act === 'add') { this.openEditor(null); return; }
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
            var self2 = this;
            btn.disabled = true;
            RuleEngine.test(rule).then(function(result) {
                btn.disabled = false;
                if (result.ok) {
                    self2.message(self2.formatTestResult(result), true);
                } else {
                    self2.message(self2.formatTestResult(result), false);
                }
            }).catch(function(error) {
                btn.disabled = false;
                self2.message('Test failed: ' + (error && error.message ? error.message : String(error)), false);
            });
        }
    },

    openEditor: function(rule) {
        var overlay = document.getElementById('rule-editor-overlay');
        var textarea = document.getElementById('rule-editor-json');
        var idEl = document.getElementById('rule-editor-id');
        var msg = document.getElementById('rule-editor-message');
        if (!overlay || !textarea || !idEl) return;
        idEl.value = rule ? rule.id : '';
        textarea.value = rule ? JSON.stringify(rule, null, 2) : this.template();
        if (msg) msg.textContent = '';
        overlay.classList.add('show');
        textarea.focus();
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
        if (testBtn) testBtn.addEventListener('click', function() {
            var rule = self.readEditor();
            var msg = document.getElementById('rule-editor-message');
            if (!rule || !msg) return;
            msg.textContent = self.t('settings_proxy_testing', 'Testing...');
            RuleEngine.test(rule).then(function(result) {
                msg.textContent = self.formatTestResult(result);
            });
        });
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
            self.closeEditor();
            var container = document.getElementById('rule-sources-container');
            self.render(container);
            self.message(self.t('rule_saved', 'Rule source saved'), true);
        });
    }
};

