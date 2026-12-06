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
        return JSON.stringify({
            version: 1,
            id: '',
            name: '',
            kind: 'gallery',
            baseUrl: 'https://example.com',
            adult: false,
            enabled: true,
            pages: {
                list: {
                    url: 'https://example.com/list/{page:1}',
                    item: '.post',
                    fields: {
                        id: { selector: 'h2 a', function: 'attr', param: 'href', regex: '/(\\d+)\\.html', replacement: '$1' },
                        title: { selector: 'h2 a', function: 'text' },
                        url: { selector: 'h2 a', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', absoluteUrl: true }
                    }
                }
            }
        }, null, 2);
    },

    render: function(container) {
        if (!container || typeof RuleSources === 'undefined') return;
        var rules = RuleSources.list();
        var add = this.t('rule_add', 'Add rule source');
        var empty = this.t('rule_empty', 'No rule sources yet.');
        var test = this.t('settings_proxy_test', 'Test');
        var edit = this.t('rule_edit', 'Edit');
        var del = this.t('settings_proxy_delete', 'Delete');
        var enable = this.t('settings_proxy_enable', 'Enable');
        var disable = this.t('settings_proxy_disable', 'Disable');
        var html = '<div class="proxy-section-title proxy-subtitle">' +
            this.escape(this.t('rule_title', 'My rule sources')) + '</div>';
        html += '<div class="proxy-list" id="rule-source-list">';
        if (rules.length) {
            rules.forEach(function(rule) {
                var badge = rule.enabled ? '' : ' <span class="rule-disabled">' +
                    this.escape(this.t('rule_disabled', 'Disabled')) + '</span>';
                var adult = rule.adult ? ' <span class="rule-adult">🔞</span>' : '';
                html += '<div class="proxy-item rule-source-item" data-id="' + this.escape(rule.id) + '">' +
                    '<div class="proxy-item-body">' +
                        '<div class="proxy-item-name">' + this.escape(rule.name) + adult + badge + '</div>' +
                        '<div class="proxy-item-url">' + this.escape(rule.kind) + ' · ' +
                            this.escape(rule.id) + '</div>' +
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
        html += '<div class="proxy-form-actions">' +
            '<button type="button" class="settings-btn" data-act="add">' + this.escape(add) + '</button>' +
            '</div>';
        html += '<div id="rule-source-message" class="proxy-error" role="alert"></div>';
        container.innerHTML = html;
    },

    message: function(text, ok) {
        var el = document.getElementById('rule-source-message');
        if (!el) return;
        el.textContent = text || '';
        el.style.color = ok ? '#7ee787' : '';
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

