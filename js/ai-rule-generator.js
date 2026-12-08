// AI-assisted rule generation for Rule Sources.
// Every AI response is untrusted data: it is parsed, locally validated with
// RuleSources.validate() and exercised with RuleEngine.test() before a rule
// is ever handed back to the UI. No generated code is executed.
const AIRuleGenerator = {
    MAX_SAMPLE: 16000,
    MAX_ATTEMPTS: 2,
    CODES: ['ai_not_configured', 'invalid_url', 'fetch_failed', 'http_error',
        'empty_page', 'cors_blocked', 'invalid_json', 'invalid_rule',
        'no_items', 'partial_steps', 'unsupported_site', 'ai_timeout',
        'generation_failed', 'cancelled'],

    normalizeUrl: function(input) {
        try {
            var u = new URL(String(input == null ? '' : input).trim());
            if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname) return '';
            u.hash = '';
            return u.toString();
        } catch (e) { return ''; }
    },

    systemPrompt: function() {
        return [
            'You generate rules for Easy Web TV, a browser extension that reads manga, comic, novel and video catalogs.',
            'Return ONE JSON object only. No Markdown fences, no commentary outside the JSON.',
            'Success: {"ok":true,"rule":{...},"diagnostic":"optional short note"}',
            'Failure: {"ok":false,"code":"<stable code>","diagnostic":"short note in the user language"}',
            'Stable failure codes: ai_not_configured, invalid_url, fetch_failed, http_error, empty_page, cors_blocked, invalid_json, invalid_rule, no_items, partial_steps, unsupported_site, ai_timeout, generation_failed, cancelled.',
            'Rule schema (only these keys are accepted):',
            '{"name":"string","kind":"comic|novel|video","baseUrl":"https://...","adult":false,',
            '"pages":{"list":{"url":"absolute URL","item":"CSS selector","fields":{...}},',
            '"detail":{"url":"...","fields":{...}},"content":{"url":"...","fields":{...}},',
            '"search":{"url":"...","item":"CSS selector","fields":{...}}},',
            '"categories":[{"name":"...","url":"..."}],"request":{"headers":{"Referer":"https://..."}}}',
            'Field value: {"selector":"CSS selector","function":"text|html|attr","param":"attribute name for attr"}',
            'or {"regex":"pattern","index":0} for a regex match. Fields may use {idCode}, {cidCode} and {keyword};',
            'pagination uses {page:1}. Placeholders must be resolvable on the page where they appear.',
            'Rules must use absolute http(s) URLs and real CSS selectors observed in the page sample.',
            'Never use relative paths for baseUrl, page urls or category urls.',
            'Generate pages.list always; only add detail, content or search pages when their',
            'structure is visible in the samples you were given. If the request includes a detail',
            'page sample, write the detail and content pages from it and keep the verified list section.',
            'Only page names list, detail, content and search are accepted; no other page names.',
            'Never emit an empty categories array - omit the key entirely when there are no categories.',
            'function must be exactly text, html or attr, and attr requires param.',
            'Never include JavaScript, eval, credentials, API keys or unknown fields. If the page needs login,',
            'an interstitial, has no readable list or is not supported, return ok:false with a failure code.',
            'Write the diagnostic string in the user language named in the request.'
        ].join('\n');
    },

    buildMessages: function(url, kind, lang, sample, feedback) {
        var messages = [
            { role: 'system', content: this.systemPrompt() },
            { role: 'user', content: 'Target URL: ' + url + '\nRequested kind: ' + kind +
                '\nUser language: ' + lang + '\nPage sample (may be truncated):\n' + sample }
        ];
        if (feedback) {
            messages.push({ role: 'user', content:
                'The previous rule failed local validation or a real read test: ' + feedback +
                '\nReturn a corrected rule or a failure code. Do not repeat the same selectors.' });
        }
        return messages;
    },

    // Second-stage prompt: the list section of the rule is verified against the
    // live site, and the AI now sees a real detail-page sample.
    buildRefineMessages: function(rule, kind, lang, detailUrl, sample) {
        return [
            { role: 'system', content: this.systemPrompt() },
            { role: 'user', content: 'Target URL: ' + (rule.baseUrl || '') +
                '\nRequested kind: ' + kind + '\nUser language: ' + lang +
                '\nA rule whose list page is verified working. Keep its list section unless it is wrong:\n' +
                JSON.stringify(rule) +
                '\n\nDetail page URL: ' + detailUrl +
                '\nDetail page sample (may be truncated):\n' + sample }
        ];
    },

    // Resolve the first list item into an absolute detail-page URL.
    detailUrlFrom: function(items, baseUrl) {
        var first = items && items[0];
        if (!first) return '';
        var value = String(first.url || first.id || '').trim();
        if (!value) return '';
        if (!/^https?:\/\//i.test(value) && typeof RuleEngine !== 'undefined' && RuleEngine.absolute) {
            value = RuleEngine.absolute(value, baseUrl);
        }
        return this.normalizeUrl(value);
    },

    // Read a real detail-page sample and ask the AI to refine the detail and
    // content pages of the rule. Any failure keeps the list-only rule: the
    // result is never worse than the first stage.
    refineDetail: function(url, kind, lang, rule, detailUrl) {
        var self = this;
        return Promise.resolve()
            .then(function() {
                if (typeof fetchWithProxy !== 'function') throw new Error('fetch failed');
                self._stage = 'page';
                return fetchWithProxy(detailUrl);
            })
            .then(function(resp) {
                var t = (resp && typeof resp.text === 'function') ? resp.text() : resp;
                return Promise.resolve(t).then(function(v) {
                    var sample = String(v == null ? '' : v).slice(0, self.MAX_SAMPLE);
                    if (!sample.trim()) throw new Error('empty detail page');
                    return sample;
                });
            })
            .then(function(sample) {
                self._stage = 'ai';
                return self.callAI(self.buildRefineMessages(rule, kind, lang, detailUrl, sample));
            })
            .then(function(text) {
                var out = self.extractJSON(text);
                if (!out || out.ok !== true || !out.rule) return null;
                var candidate = self.normalizeCandidate(out.rule, url);
                var valid = RuleSources.validate(candidate);
                if (!valid || valid.ok !== true || !valid.rule) return null;
                self._stage = 'test';
                return RuleEngine.test(valid.rule).then(function(res) {
                    var steps = (res && res.steps) || [];
                    var refined = steps.filter(function(s) {
                        return s.name === 'detail' || s.name === 'content';
                    });
                    if (!res || !res.ok || !refined.length ||
                        refined.some(function(s) { return !s.ok || !s.count; })) return null;
                    return { ok: true, rule: valid.rule, count: res.count,
                        steps: steps, diagnostic: 'detail pages refined from a real page read' };
                }, function() { return null; });
            }, function() { return null; });
    },

    extractJSON: function(text) {
        var s = String(text == null ? '' : text).trim();
        // Strip every fence marker: some gateways wrap the JSON in prose or
        // return more than one fenced block.
        s = s.replace(/```[A-Za-z0-9_+-]*/g, '').trim();
        var a = s.indexOf('{');
        var b = s.lastIndexOf('}');
        if (a === -1 || b <= a) return null;
        try {
            var out = JSON.parse(s.slice(a, b + 1));
            return (out && typeof out === 'object') ? out : null;
        } catch (e) { return null; }
    },

    // Gateways return the generated text in different envelopes. Parse the
    // wire response once and pass only the model's text to extractJSON().
    responseText: function(provider, raw) {
        var text = String(raw == null ? '' : raw);
        if (/^\s*data:\s*\{/m.test(text)) {
            var streamed = [];
            text.split(/\r?\n/).forEach(function(line) {
                if (!/^\s*data:/.test(line) || /\[DONE\]/.test(line)) return;
                var obj;
                try { obj = JSON.parse(line.replace(/^\s*data:\s*/, '').trim()); }
                catch (e) { return; }
                if (typeof obj.delta === 'string') streamed.push(obj.delta);
                var choices = obj.choices;
                if (Array.isArray(choices) && choices.length && choices[0].delta &&
                    typeof choices[0].delta.content === 'string') streamed.push(choices[0].delta.content);
            });
            if (streamed.length) return streamed.join('');
        }
        var data;
        try { data = JSON.parse(text); } catch (e) { return text; }
        if (!data || typeof data !== 'object') return text;
        var p = (typeof AIConfig !== 'undefined' && AIConfig.PROVIDERS.indexOf(provider) !== -1)
            ? provider : 'openai-compatible';
        var parts = [];
        if (p === 'anthropic') {
            if (Array.isArray(data.content)) data.content.forEach(function(c) {
                if (c && c.type === 'text' && c.text) parts.push(String(c.text));
            });
        } else if (p === 'openai-responses') {
            if (typeof data.output_text === 'string' && data.output_text) return data.output_text;
            if (Array.isArray(data.output)) data.output.forEach(function(o) {
                if (o && Array.isArray(o.content)) o.content.forEach(function(c) {
                    if (c && typeof c.text === 'string') parts.push(c.text);
                });
            });
        } else if (Array.isArray(data.choices) && data.choices.length) {
            var msg = data.choices[0].message || data.choices[0].delta || {};
            if (typeof msg.content === 'string') parts.push(msg.content);
            else if (Array.isArray(msg.content)) msg.content.forEach(function(c) {
                if (c && typeof c.text === 'string') parts.push(c.text);
            });
        }
        return parts.length ? parts.join('\n') : text;
    },

    callAI: function(messages) {
        var self = this;
        this._stage = 'ai';
        var cfg = AIConfig.get();
        var req = AIConfig.buildGenerationRequest(cfg.provider || 'openai-compatible',
            cfg.baseUrl || '', cfg.apiKey || '', cfg.model || '', messages, { maxTokens: 4096 });
        // Free-tier models routinely take 30-90s on a full generation prompt;
        // the 15s default would abort the direct attempt and hand the request
        // to proxies, which strip Authorization and fail anyway.
        req.timeoutMs = 120000;
        return AIConfig.fetch(req, function(resp) {
            return (resp && typeof resp.text === 'function') ? resp.text() : String(resp == null ? '' : resp);
        }).then(function(raw) { return self.responseText(cfg.provider, raw); });
    },

    failureCode: function(result) {
        var steps = (result && result.steps) || [];
        var text = steps.map(function(s) {
            return String((s && s.error) || (s && s.name) || '');
        }).join(' ') + ' ' + String((result && result.error) || '');
        if (/cors|preflight/i.test(text)) return 'cors_blocked';
        if (/failed to fetch|networkerror|all proxies failed/i.test(text)) return 'fetch_failed';
        if (/http\s+\d{3}|status\s+\d{3}/i.test(text)) return 'http_error';
        if (!result || !result.count) return 'no_items';
        return 'partial_steps';
    },

    // Apply only unambiguous local fixes before validation: resolve relative
    // URLs against the requested site and drop structures the schema rejects
    // outright. Ambiguous fields are left for validate() to report.
    normalizeCandidate: function(candidate, targetUrl) {
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return candidate;
        var out = JSON.parse(JSON.stringify(candidate));
        var base = this.normalizeUrl(targetUrl);
        var resolve = function(value) {
            if (typeof value !== 'string' || !value.trim()) return value;
            var marks = [];
            var masked = value.replace(/\{[^{}]*\}/g, function(m) {
                marks.push(m); return '__EWTV' + (marks.length - 1) + '__';
            });
            var resolved = (typeof RuleEngine !== 'undefined' && RuleEngine.absolute)
                ? RuleEngine.absolute(masked, base) : masked;
            if (!resolved) return value;
            marks.forEach(function(m, i) { resolved = resolved.replace('__EWTV' + i + '__', m); });
            return resolved;
        };
        if (out.baseUrl) out.baseUrl = resolve(out.baseUrl) || out.baseUrl;
        if (out.pages && typeof out.pages === 'object' && !Array.isArray(out.pages)) {
            Object.keys(out.pages).forEach(function(name) {
                if (['list', 'detail', 'content', 'search'].indexOf(name) === -1) {
                    delete out.pages[name];
                    return;
                }
                var page = out.pages[name];
                if (page && typeof page === 'object' && page.url) page.url = resolve(page.url) || page.url;
            });
        }
        if (Array.isArray(out.categories) && !out.categories.length) delete out.categories;
        if (Array.isArray(out.categories)) out.categories.forEach(function(cat) {
            if (cat && typeof cat === 'object' && cat.url) cat.url = resolve(cat.url) || cat.url;
        });
        return out;
    },

    askAndValidate: function(url, kind, lang, sample, feedback, attempt) {
        var self = this;
        return this.callAI(this.buildMessages(url, kind, lang, sample, feedback))
            .then(function(text) {
                var out = self.extractJSON(text);
                if (!out) return { ok: false, code: 'invalid_json',
                    detail: String(text || '').slice(0, 240) };
                if (out.ok === false) {
                    return { ok: false,
                        code: self.CODES.indexOf(out.code) !== -1 ? out.code : 'generation_failed',
                        diagnostic: String(out.diagnostic || '') };
                }
                var candidate = self.normalizeCandidate(out.rule || out, url);
                var valid = RuleSources.validate(candidate);
                if (!valid || valid.ok !== true || !valid.rule) {
                    var why = ((valid && valid.errors) || ['rule failed schema validation']).join('; ');
                    if (attempt < self.MAX_ATTEMPTS) {
                        return self.askAndValidate(url, kind, lang, sample,
                            'Schema validation failed: ' + why, attempt + 1);
                    }
                    return { ok: false, code: 'invalid_rule', detail: why };
                }
                self._stage = 'test';
                return RuleEngine.test(valid.rule).then(function(res) {
                    if (res && res.ok) {
                        var rule = valid.rule;
                        var wantsDetail = !!(rule.pages &&
                            (rule.pages.detail || rule.pages.content));
                        var detailSteps = (res.steps || []).filter(function(s) {
                            return s.name === 'detail' || s.name === 'content';
                        });
                        var detailBroken = !detailSteps.length ||
                            detailSteps.some(function(s) { return !s.ok || !s.count; });
                        if (wantsDetail && detailBroken) {
                            var detailUrl = self.detailUrlFrom(res.items, rule.baseUrl || url);
                            if (detailUrl) {
                                return self.refineDetail(url, kind, lang, rule, detailUrl)
                                    .then(function(refined) {
                                        return refined || { ok: true, rule: rule,
                                            count: res.count, steps: res.steps || [],
                                            diagnostic: String(out.diagnostic || '') };
                                    });
                            }
                        }
                        return { ok: true, rule: rule, count: res.count,
                            steps: res.steps || [], diagnostic: String(out.diagnostic || '') };
                    }
                    if (attempt < self.MAX_ATTEMPTS) {
                        var note = JSON.stringify({ error: (res && res.error) || '',
                            steps: (res && res.steps) || [] });
                        return self.askAndValidate(url, kind, lang, sample, note, attempt + 1);
                    }
                    var detail = 'rule test: ' + String((res && res.error) || '');
                    return { ok: false, code: self.failureCode(res),
                        steps: (res && res.steps) || [], detail: detail };
                }, function(err) {
                    self._stage = 'test';
                    var msg = 'rule test: ' + String((err && err.message) || err || 'test failed');
                    if (attempt < self.MAX_ATTEMPTS) {
                        return self.askAndValidate(url, kind, lang, sample, msg, attempt + 1);
                    }
                    return { ok: false, code: self.failureCode({ error: msg }), detail: msg };
                });
            })
            .catch(function(e) {
                var msg = String((e && e.message) || e || '');
                var stage = self._stage || 'ai';
                var net = /cors|failed to fetch|networkerror|load failed|preflight/i.test(msg);
                var code = /timeout|abort/i.test(msg) ? 'ai_timeout'
                    : net && stage !== 'ai' ? 'fetch_failed'
                    : net ? 'cors_blocked'
                    : 'generation_failed';
                return { ok: false, code: code, detail: (stage === 'ai' ? '' : stage + ': ') + msg };
            });
    },

    generate: function(siteUrl, kind, lang) {
        var self = this;
        var cfg = (typeof AIConfig !== 'undefined') ? AIConfig.get() : null;
        if (!cfg || !cfg.enabled || !AIConfig.isConfigured()) return Promise.resolve({ ok: false, code: 'ai_not_configured' });
        var url = this.normalizeUrl(siteUrl);
        if (!url) return Promise.resolve({ ok: false, code: 'invalid_url' });
        var uiLang = String(lang || (typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'en'));
        var sample = '';
        var fetchError = null;
        var fetchCode = null;
        return Promise.resolve()
            .then(function() {
                self._stage = 'page';
                if (typeof fetchWithProxy !== 'function') throw new Error('fetch failed');
                return fetchWithProxy(url);
            })
            .then(function(resp) {
                if (resp && typeof resp.status === 'number' && resp.status >= 400) {
                    fetchError = 'HTTP ' + resp.status;
                    fetchCode = 'http_error';
                    return '';
                }
                var t = (resp && typeof resp.text === 'function') ? resp.text() : resp;
                return Promise.resolve(t).then(function(v) {
                    sample = String(v == null ? '' : v).slice(0, self.MAX_SAMPLE);
                });
            })
            .catch(function(e) {
                fetchError = String((e && e.message) || e || 'fetch failed');
                fetchCode = /cors/i.test(fetchError) ? 'cors_blocked' : 'fetch_failed';
            })
            .then(function() {
                if (fetchError) return { ok: false, code: fetchCode || 'fetch_failed', detail: fetchError };
                if (!sample.trim()) return { ok: false, code: 'empty_page' };
                return self.askAndValidate(url, kind || 'comic', uiLang, sample, null, 1);
            });
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = AIRuleGenerator;
