// AI-assisted rule generation for Rule Sources.
// Every AI response is untrusted data: it is parsed, locally validated with
// RuleSources.validate() and exercised with RuleEngine.test() before a rule
// is ever handed back to the UI. No generated code is executed.
const AIRuleGenerator = {
    MAX_SAMPLE: 16000,
    MAX_ATTEMPTS: 2,
    // Optional progress sink for the Rule Sources UI. It never receives the
    // API key, the full page sample, or executable model text.
    log: function(onLog, step, key, params, text) {
        if (typeof onLog !== 'function') return;
        try {
            var p = {};
            if (params && typeof params === 'object') Object.keys(params).forEach(function(k) {
                var v = params[k];
                p[k] = Array.isArray(v) ? v.slice(0, 12) : String(v == null ? '' : v).slice(0, 400);
            });
            onLog({ step: step, key: key, params: p,
                text: String(text == null ? '' : text).slice(0, 400) });
        } catch (e) { /* a broken UI logger must never break generation */ }
    },
    stepText: function(steps) {
        return (steps || []).map(function(s) {
            return s.name + (s.ok ? ' ' + s.count : ' !' + String(s.error || ''));
        }).join(', ');
    },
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
            'You generate rules for Easy Web TV, a browser extension that reads manga, comic, novel, video, adult-video and music catalogs.',
            'Return ONE JSON object only. No Markdown fences, no commentary outside the JSON.',
            'Success: {"ok":true,"rule":{...},"diagnostic":"optional short note"}',
            'Failure: {"ok":false,"code":"<stable code>","diagnostic":"short note in the user language"}',
            'Stable failure codes: ai_not_configured, invalid_url, fetch_failed, http_error, empty_page, cors_blocked, invalid_json, invalid_rule, no_items, partial_steps, unsupported_site, ai_timeout, generation_failed, cancelled.',
            'Rule schema (only these keys are accepted):',
            'The rule object must contain a name and a pages object with a list page; never return an empty rule object.',
            'Every page must have an absolute http(s) url, a non-empty item and a fields object.',
            'For HTML, item is a CSS selector matching repeated records. For decode:"json", item is a dot path to a JSON array (for example "data.list") and fields use path strings.',
            '{"name":"string","kind":"comic|novel|video|music|adult","baseUrl":"https://...","adult":false,',
            '"pages":{"list":{"url":"absolute URL","item":"CSS selector","fields":{"id":{"selector":"a","function":"attr","param":"href"},"title":{"selector":"h2","function":"text"}}},',
            '"detail":{"url":"...","item":"CSS selector","fields":{"title":{"selector":"h1","function":"text"}}},',
            '"content":{"url":"...","item":"CSS selector","fields":{"playableUrl":{"selector":"a","function":"attr","param":"href"}}},',
            '"search":{"url":"...","item":"CSS selector","fields":{"id":{"selector":"a","function":"attr","param":"href"},"title":{"selector":"h2","function":"text"}}}},',
            '"categories":[{"id":"stable-slug","name":"...","url":"https://absolute/..."}],"request":{"headers":{"Referer":"https://..."}}}',
            'In fields, the key is a logical field name such as id, title, url, cover, playableUrl or artistName; never use selector, function, param, regex or index as a key.',
            'Field value: {"selector":"CSS selector","function":"text|html|attr","param":"attribute name for attr"}',
            'or {"path":"data.title","trim":true} for decode:"json". Optional {"regex":"non-empty JS regex","index":0} is allowed only inside a field value; omit regex entirely when unused.',
            'regex must be a non-empty string when present; never an array, object or empty string.',
            'Use {idCode} and {cidCode} only for simple slugs or numbers; they are URL-encoded.',
            'Use {idCodeRaw} or {cidCodeRaw} as the whole page url when the list id or chapter id is already an absolute http(s) URL.',
            'Fields may use {idCode}, {cidCode} and {keyword};',
            'pagination uses {page:1}; offset-based APIs use {pageOffset:200} (0, 200, 400...). ',
            'Placeholders must be resolvable on the page where they appear.',
            'Rules must use absolute http(s) URLs and real CSS selectors observed in the page sample.',
            'For kind=music, map pages.list to artists (id,title,cover), pages.detail/search to tracks',
            '(id,title,artistName,cover,playableUrl) and pages.content to a playable audio URL (playableUrl).',
            'For kind=adult, treat as an adult video source: pages.list/search list videos (id,title,url,cover), pages.detail lists episodes/parts, pages.content returns a playable .m3u8/.mp4 URL; set adult=true and the rule will appear in the Adult/Porn module.',
            'Never use relative paths for baseUrl, page urls or category urls.',
            'A rule with only pages.list is a valid success. Missing detail, content or search',
            'samples is NOT a failure: never return ok:false just because those samples are absent.',
            'Add detail, content or search pages only when their structure is visible in the samples.',
            'If the request includes a detail page sample, keep the verified list section.',
            'For chapter/catalog sites, write detail and content from it.',
            'For a single-article full-text page with no chapter list, omit pages.detail and write pages.content only (extract the readable body/images); do not invent chapters.',
            'Never invent a search page unless a real search endpoint and result structure are visible.',
            'Only page names list, detail, content and search are accepted; no other page names.',
            'Never emit an empty categories array - omit the key entirely when there are no categories.',
            'function must be exactly text, html or attr, and attr requires param.',
            'Never include JavaScript, eval, credentials, API keys or unknown fields. Use ok:false',
            'only for a login wall, interstitial, no readable list or an unsupported site - never',
            'for an incomplete page sample.',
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
                '\nThat URL came from the first list item. The real read test passes that item as idCode, ' +
                'and {idCode} is URL-encoded. If the item id is already an absolute URL, use "{idCodeRaw}" ' +
                'for detail/content page URLs instead of hardcoding this one sample URL. Chapter URLs may use "{cidCodeRaw}" ' +
                'when a chapter id is already an absolute URL.' +
                '\nIf this detail page is a full article body with NO chapter list, return a content-only rule: ' +
                'omit pages.detail and set pages.content.url to "{idCodeRaw}" (or the real content URL pattern) ' +
                'with fields that extract readable text/body (for novel/comic text use selector "body" or the main text container and function "text"/"html" as appropriate).' +
                '\nIf this page contains a chapter list, return detail+content as usual.' +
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
    refineDetail: function(url, kind, lang, rule, detailUrl, onLog) {
        var self = this;
        var refineStage = 'refine-page';
        return Promise.resolve()
            .then(function() {
                if (typeof fetchWithProxy !== 'function') throw new Error('fetch failed');
                refineStage = 'refine-page';
                self._stage = 'refine-page';
                return fetchWithProxy(detailUrl);
            })
            .then(function(resp) {
                var t = (resp && typeof resp.text === 'function') ? resp.text() : resp;
                return Promise.resolve(t).then(function(v) {
                    var sample = String(v == null ? '' : v).slice(0, self.MAX_SAMPLE);
                    if (!sample.trim()) throw new Error('empty detail page');
                    self.log(onLog, 'refine', 'refine_detail_read',
                        { url: detailUrl, count: sample.length },
                        'detail page read: ' + detailUrl + ' (' + sample.length + ' chars)');
                    return sample;
                });
            })
            .then(function(sample) {
                refineStage = 'refine-ai';
                self._stage = 'refine-ai';
                self.log(onLog, 'ai', 'ai_refine_request', {}, 'refinement request');
                return self.callAI(self.buildRefineMessages(rule, kind, lang, detailUrl, sample));
            })
            .then(function(text) {
                var out = self.extractJSON(text);
                self.log(onLog, 'parse', out && out.ok ? 'parse_refine' : 'parse_no_refine', {},
                    out && out.ok ? 'refined rule candidate received' : 'no usable refined rule');
                if (!out || out.ok !== true || !out.rule) return null;
                var candidate = self.normalizeCandidate(out.rule, url);
                var valid = RuleSources.validate(candidate);
                var errors = (valid && valid.errors || []).join('; ');
                self.log(onLog, 'validate', valid && valid.ok ? 'validate_refine_ok' : 'validate_refine_failed',
                    { errors: errors }, valid && valid.ok ? 'refined rule passed'
                        : 'refined rule rejected: ' + errors);
                if (!valid || valid.ok !== true || !valid.rule) return null;
                refineStage = 'refine-test';
                self._stage = 'refine-test';
                return RuleEngine.test(valid.rule).then(function(res) {
                    var steps = (res && res.steps) || [];
                    var refined = steps.filter(function(s) {
                        return s.name === 'detail' || s.name === 'content';
                    });
                    self.log(onLog, 'test', 'test_refine', { steps: refined },
                        'refined read: ' + self.stepText(refined));
                    // Accept a genuinely improved rule. Single-article sites may
                    // return content-only (no chapter detail); chapter sites should
                    // return working content (and usually detail). Prefer content
                    // success; allow detail-only only when no content page exists.
                    var contentStep = refined.filter(function(s) { return s.name === 'content'; })[0];
                    var detailStep = refined.filter(function(s) { return s.name === 'detail'; })[0];
                    var contentOk = !!(contentStep && contentStep.ok && contentStep.count > 0);
                    var detailOk = !!(detailStep && detailStep.ok && detailStep.count > 0);
                    var hasContentPage = !!(valid.rule && valid.rule.pages && valid.rule.pages.content);
                    var improved = contentOk || (detailOk && !hasContentPage);
                    if (!res || !res.ok || !refined.length || !improved) return null;
                    return { ok: true, rule: valid.rule, count: res.count,
                        steps: steps, diagnostic: 'detail pages refined from a real page read' };
                }, function(err) {
                    var terr = err && err.message ? err.message : String(err);
                    self.log(onLog, 'fail', 'refine_test_failed', { error: terr },
                        'refined rule test failed: ' + terr);
                    return null;
                });
            })
            .catch(function(err) {
                var error = err && err.message ? err.message : String(err);
                // callAI() resets _stage to "ai"; use local refineStage for classification.
                var stage = refineStage || self._stage || 'refine';
                var key = stage === 'refine-page' ? 'refine_page_failed'
                    : stage === 'refine-ai' ? 'refine_ai_failed'
                    : stage === 'refine-test' ? 'refine_test_failed'
                    : 'refine_failed';
                var prefix = stage === 'refine-page' ? 'detail page unreadable: '
                    : stage === 'refine-ai' ? 'refinement AI failed: '
                    : stage === 'refine-test' ? 'refined rule test failed: '
                    : 'refinement failed: ';
                self.log(onLog, 'fail', key, { error: error, stage: stage }, prefix + error);
                return null;
            });
    },

    extractJSON: function(text) {
        var s = String(text == null ? '' : text).trim();
        // Strip every fence marker: some gateways wrap the JSON in prose or
        // return more than one fenced block.
        s = s.replace(/```[A-Za-z0-9_+-]*/g, '').trim();
        // Some gateways return the whole JSON as a quoted string.
        if (s.charAt(0) === '"') {
            try {
                var quoted = JSON.parse(s);
                if (typeof quoted === 'string' && quoted !== s) return this.extractJSON(quoted);
            } catch (e) { /* fall through */ }
        }
        var acceptable = function(out) {
            if (!out || typeof out !== 'object' || Array.isArray(out)) return false;
            // A provider envelope (or unrelated JSON) must never be mistaken
            // for a rule: validate() would report name/pages as missing.
            if (out.choices || out.usage || out.error || out.object === 'chat.completion') return false;
            return ('ok' in out) || !!out.rule || !!out.name || !!out.pages;
        };
        // Try the raw segment, a trailing-comma fix, then a bounded number of
        // missing closing braces. Repaired data still has to pass validate()
        // and the live read test, so this cannot smuggle in a broken rule.
        var parseSeg = function(seg, extraClosers) {
            var fixed = seg.replace(/,\s*$/, '');
            var tries = [seg, fixed];
            for (var k = 1; k <= extraClosers; k++) tries.push(fixed + new Array(k + 1).join('}'));
            for (var i = 0; i < tries.length; i++) {
                try {
                    var out = JSON.parse(tries[i]);
                    if (acceptable(out)) return out;
                } catch (e) { /* try the next repair */ }
            }
            return null;
        };
        // Balanced scanning beats first-{/last-}: a model may append prose or
        // a second JSON object after the rule.
        for (var start = s.indexOf('{'); start !== -1; start = s.indexOf('{', start + 1)) {
            var depth = 0, inStr = false, esc = false, end = -1;
            for (var i = start; i < s.length; i++) {
                var c = s.charAt(i);
                if (inStr) {
                    if (esc) esc = false;
                    else if (c === '\\') esc = true;
                    else if (c === '"') inStr = false;
                    continue;
                }
                if (c === '"') inStr = true;
                else if (c === '{') depth++;
                else if (c === '}') { depth--; if (depth === 0) { end = i; break; } }
            }
            var seg = end === -1 ? s.slice(start) : s.slice(start, end + 1);
            var extra = end === -1 ? Math.min(Math.max(depth, 1) + 2, 12) : 0;
            var result = parseSeg(seg, extra);
            if (result) return result;
            if (end !== -1) start = end;
        }
        return null;
    },

    // Gateways return the generated text in different envelopes. Parse the
    // wire response once and pass only the model's text to extractJSON().
    responseText: function(provider, raw) {
        var text = String(raw == null ? '' : raw);
        var recognizedEnvelope = false;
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
            return '';
        }
        var data;
        try { data = JSON.parse(text); } catch (e) { return text; }
        if (!data || typeof data !== 'object') return text;
        var p = (typeof AIConfig !== 'undefined' && AIConfig.PROVIDERS.indexOf(provider) !== -1)
            ? provider : 'openai-compatible';
        var parts = [];
        if (p === 'anthropic') {
            recognizedEnvelope = true;
            if (Array.isArray(data.content)) data.content.forEach(function(c) {
                if (c && c.type === 'text' && c.text) parts.push(String(c.text));
            });
        } else if (p === 'openai-responses') {
            recognizedEnvelope = true;
            if (typeof data.output_text === 'string' && data.output_text) return data.output_text;
            if (Array.isArray(data.output)) data.output.forEach(function(o) {
                if (o && Array.isArray(o.content)) o.content.forEach(function(c) {
                    if (c && typeof c.text === 'string') parts.push(c.text);
                });
            });
        } else if (Array.isArray(data.choices) && data.choices.length) {
            recognizedEnvelope = true;
            var msg = data.choices[0].message || data.choices[0].delta || {};
            if (typeof msg.content === 'string') parts.push(msg.content);
            else if (Array.isArray(msg.content)) msg.content.forEach(function(c) {
                if (c && typeof c.text === 'string') parts.push(c.text);
            });
        }
        // A recognized transport envelope with no message text must NOT be
        // returned as "the AI response": extractJSON would parse the envelope
        // and validate() would report the meaningless "name/pages required".
        return parts.length ? parts.join('\n') : (recognizedEnvelope ? '' : text);
    },

    callAI: function(messages, options) {
        var self = this;
        var opts = options || {};
        this._stage = 'ai';
        var cfg = AIConfig.get();
        var req = AIConfig.buildGenerationRequest(cfg.provider || 'openai-compatible',
            cfg.baseUrl || '', cfg.apiKey || '', cfg.model || '', messages,
            { maxTokens: 8192, reasoning: opts.lowReasoning ? { effort: 'low' } : undefined });
        // Free-tier models routinely take 30-90s on a full generation prompt;
        // the 15s default would abort the direct attempt and hand the request
        // to proxies, which strip Authorization and fail anyway.
        req.timeoutMs = 120000;
        return AIConfig.fetch(req, function(resp) {
            return (resp && typeof resp.text === 'function') ? resp.text() : String(resp == null ? '' : resp);
        }).then(function(raw) {
            var text = self.responseText(cfg.provider, raw);
            // Reasoning models can spend the whole token budget on hidden
            // reasoning and return content:null. Ask once more with low effort
            // instead of feeding the transport envelope into the validator.
            if (!text.trim() && !opts.lowReasoning &&
                (cfg.provider || 'openai-compatible') === 'openai-compatible') {
                return self.callAI(messages, { lowReasoning: true });
            }
            return text;
        });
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
    // URLs against the requested site, fill missing category ids, drop unusable
    // regex filters and remove structures the schema rejects outright.
    // Ambiguous fields are left for validate() to report.
    normalizeCandidate: function(candidate, targetUrl) {
        if (typeof candidate === 'string') {
            try { candidate = JSON.parse(candidate); } catch (e) { return candidate; }
        }
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return candidate;
        var out = JSON.parse(JSON.stringify(candidate));
        var base = this.normalizeUrl(targetUrl);
        var resolve = function(value) {
            if (typeof value !== 'string' || !value.trim()) return value;
            // A whole-URL placeholder is filled at runtime; cannot be made
            // absolute by resolving it against the site base.
            if (/^\{[^{}]+\}$/.test(value.trim())) return value;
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
        var categoryId = function(cat, index) {
            var slug = String((cat && cat.name) || '').toLowerCase()
                .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
            return (slug || 'category') + '-' + (index + 1);
        };
        if (out.baseUrl) out.baseUrl = resolve(out.baseUrl) || out.baseUrl;
        if (out.pages && typeof out.pages === 'object' && !Array.isArray(out.pages)) {
            Object.keys(out.pages).forEach(function(name) {
                if (['list', 'detail', 'content', 'search'].indexOf(name) === -1) {
                    delete out.pages[name];
                    return;
                }
                var page = out.pages[name];
                if (!page || typeof page !== 'object' || Array.isArray(page)) return;
                if (page.url) page.url = resolve(page.url) || page.url;
                if (!page.fields || typeof page.fields !== 'object' || Array.isArray(page.fields)) return;
                Object.keys(page.fields).forEach(function(key) {
                    var field = page.fields[key];
                    if (!field || typeof field !== 'object' || Array.isArray(field)) return;
                    if (field.regex !== undefined &&
                        (typeof field.regex !== 'string' || !field.regex.trim())) delete field.regex;
                });
            });
        }
        if (Array.isArray(out.categories) && !out.categories.length) delete out.categories;
        if (Array.isArray(out.categories)) out.categories.forEach(function(cat, index) {
            if (!cat || typeof cat !== 'object' || Array.isArray(cat)) return;
            if (!String(cat.id || '').trim()) cat.id = categoryId(cat, index);
            if (cat.url) cat.url = resolve(cat.url) || cat.url;
        });
        return out;
    },

    askAndValidate: function(url, kind, lang, sample, feedback, attempt, onLog) {
        var self = this;
        var started = Date.now();
        self.log(onLog, 'ai', feedback ? 'ai_retry' : 'ai_request', { n: attempt },
            'request #' + attempt + (feedback ? ' (retry with feedback)' : ''));
        return this.callAI(this.buildMessages(url, kind, lang, sample, feedback))
            .then(function(text) {
                var seconds = ((Date.now() - started) / 1000).toFixed(1);
                self.log(onLog, 'ai', 'ai_response', { seconds: seconds },
                    'response in ' + seconds + 's');
                var out = self.extractJSON(text);
                if (!out) {
                    var snippet = String(text || '').slice(0, 160);
                    self.log(onLog, 'parse', 'parse_invalid', { text: snippet },
                        'invalid JSON: ' + snippet);
                    return { ok: false, code: 'invalid_json',
                        detail: String(text || '').slice(0, 240) || 'AI returned no text' };
                }
                var pages = Object.keys(((out.rule || out).pages) || {}).join(', ');
                self.log(onLog, 'parse', 'parse_rule', { pages: pages },
                    'rule object received: ' + pages);
                if (out.ok === false) {
                    var failureCode = self.CODES.indexOf(out.code) !== -1 ? out.code : 'generation_failed';
                    // "invalid_rule" from the model means it did not produce a
                    // rule at all; report it as an unsupported site instead of
                    // pretending local schema validation failed.
                    if (failureCode === 'invalid_rule') failureCode = 'unsupported_site';
                    var diagnostic = String(out.diagnostic || '');
                    self.log(onLog, 'parse', 'parse_model_failure',
                        { code: failureCode, diagnostic: diagnostic },
                        'model failure ' + failureCode + ': ' + diagnostic);
                    // Free models intermittently refuse a perfectly readable
                    // list because the sample lacks detail/content/search
                    // pages. Give one corrected attempt before showing a
                    // failure the user cannot act on.
                    if (attempt < self.MAX_ATTEMPTS &&
                        (failureCode === 'unsupported_site' || failureCode === 'generation_failed')) {
                        return self.askAndValidate(url, kind, lang, sample,
                            'The model declined with ' + failureCode + ': ' + String(out.diagnostic || '') +
                            '. A list-only rule is valid; do not fail because detail, content or search samples are missing.',
                            attempt + 1, onLog);
                    }
                    return { ok: false, code: failureCode,
                        diagnostic: String(out.diagnostic || '') };
                }
                var candidate = self.normalizeCandidate(out.rule || out, url);
                var valid = RuleSources.validate(candidate);
                if (!valid || valid.ok !== true || !valid.rule) {
                    var why = ((valid && valid.errors) || ['rule failed schema validation']).join('; ');
                    self.log(onLog, 'validate', 'validate_failed', { errors: why },
                        'failed: ' + why);
                    if (attempt < self.MAX_ATTEMPTS) {
                        return self.askAndValidate(url, kind, lang, sample,
                            'Schema validation failed: ' + why, attempt + 1, onLog);
                    }
                    return { ok: false, code: 'invalid_rule', detail: why };
                }
                self._stage = 'test';
                self.log(onLog, 'validate', 'validate_ok', {}, 'validation passed');
                return RuleEngine.test(valid.rule).then(function(res) {
                    var steps = (res && res.steps) || [];
                    self.log(onLog, 'test', res && res.ok ? 'test_ok' : 'test_failed',
                        res && res.ok ? { count: res.count, steps: steps }
                            : { error: String((res && res.error) || '') },
                        res && res.ok ? 'read ' + res.count + ' items · ' + self.stepText(steps)
                            : 'failed: ' + String((res && res.error) || ''));
                    if (res && res.ok) {
                        var rule = valid.rule;
                        var hasDetail = !!(rule.pages && (rule.pages.detail || rule.pages.content));
                        var hasContent = !!(rule.pages && rule.pages.content);
                        var detailSteps = steps.filter(function(s) {
                            return s.name === 'detail' || s.name === 'content';
                        });
                        var detailBroken = !detailSteps.length ||
                            detailSteps.some(function(s) { return !s.ok || !s.count; });
                        // Manga/novel catalogs usually need a real item page:
                        // chapter sites need detail+content, while single-article
                        // sites need content-only. Refine when detail/content is
                        // missing or broken. Video list items are often playable
                        // directly, so they are skipped.
                        var wantsRefine = (kind === 'comic' || kind === 'novel') &&
                            (!hasDetail || !hasContent || detailBroken);
                        if (wantsRefine) {
                            var detailUrl = self.detailUrlFrom(res.items, rule.baseUrl || url);
                            if (detailUrl) {
                                return self.refineDetail(url, kind, lang, rule, detailUrl, onLog)
                                    .then(function(refined) {
                                        self.log(onLog, 'refine', refined ? 'refine_done' : 'refine_kept', {},
                                            refined ? 'detail/content added from the real page'
                                                : 'kept the verified list-only rule');
                                        return refined || { ok: true, rule: rule,
                                            count: res.count, steps: steps,
                                            diagnostic: String(out.diagnostic || '') };
                                    });
                            }
                        }
                        return { ok: true, rule: rule, count: res.count,
                            steps: steps, diagnostic: String(out.diagnostic || '') };
                    }
                    if (attempt < self.MAX_ATTEMPTS) {
                        var note = JSON.stringify({ error: (res && res.error) || '', steps: steps });
                        return self.askAndValidate(url, kind, lang, sample, note, attempt + 1, onLog);
                    }
                    var detail = 'rule test: ' + String((res && res.error) || '');
                    return { ok: false, code: self.failureCode(res),
                        steps: steps, detail: detail };
                }, function(err) {
                    self._stage = 'test';
                    var msg = 'rule test: ' + String((err && err.message) || err || 'test failed');
                    self.log(onLog, 'fail', 'fail_rule_test',
                        { error: String((err && err.message) || err || 'test failed') }, msg);
                    if (attempt < self.MAX_ATTEMPTS) {
                        return self.askAndValidate(url, kind, lang, sample, msg, attempt + 1, onLog);
                    }
                    return { ok: false, code: self.failureCode({ error: msg }), detail: msg };
                });
            })
            .catch(function(e) {
                var msg = String((e && e.message) || e || '');
                var stage = self._stage || 'ai';
                self.log(onLog, 'fail', 'fail_stage', { stage: stage, error: msg },
                    stage + ': ' + msg);
                var net = /cors|failed to fetch|networkerror|load failed|preflight/i.test(msg);
                var code = /timeout|abort/i.test(msg) ? 'ai_timeout'
                    : net && stage !== 'ai' ? 'fetch_failed'
                    : net ? 'cors_blocked'
                    : 'generation_failed';
                return { ok: false, code: code, detail: (stage === 'ai' ? '' : stage + ': ') + msg };
            });
    },

    generate: function(siteUrl, kind, lang, onLog) {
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
                self.log(onLog, 'page', 'page_fetch', { url: url }, 'fetching ' + url);
                if (typeof fetchWithProxy !== 'function') throw new Error('fetch failed');
                return fetchWithProxy(url);
            })
            .then(function(resp) {
                if (resp && typeof resp.status === 'number' && resp.status >= 400) {
                    fetchError = 'HTTP ' + resp.status;
                    fetchCode = 'http_error';
                    self.log(onLog, 'fail', 'page_http', { status: resp.status }, fetchError);
                    return '';
                }
                var t = (resp && typeof resp.text === 'function') ? resp.text() : resp;
                return Promise.resolve(t).then(function(v) {
                    sample = String(v == null ? '' : v).slice(0, self.MAX_SAMPLE);
                    self.log(onLog, 'page', 'page_sample',
                        { count: sample.length, max: self.MAX_SAMPLE },
                        'sample ready: ' + sample.length + ' chars (capped at ' + self.MAX_SAMPLE + ')');
                });
            })
            .catch(function(e) {
                fetchError = String((e && e.message) || e || 'fetch failed');
                fetchCode = /cors/i.test(fetchError) ? 'cors_blocked' : 'fetch_failed';
                self.log(onLog, 'fail', 'page_error', { error: fetchError },
                    'page fetch: ' + fetchError);
            })
            .then(function() {
                if (fetchError) return { ok: false, code: fetchCode || 'fetch_failed', detail: fetchError };
                if (!sample.trim()) {
                    self.log(onLog, 'fail', 'page_empty', {}, 'empty page');
                    return { ok: false, code: 'empty_page' };
                }
                return self.askAndValidate(url, kind || 'comic', uiLang, sample, null, 1, onLog);
            })
            .then(function(result) {
                var pages = Object.keys((result.rule && result.rule.pages) || {}).join(', ');
                self.log(onLog, result.ok ? 'done' : 'fail', result.ok ? 'done_ok' : 'done_fail',
                    result.ok ? { pages: pages }
                        : { code: result.code,
                            detail: String(result.detail || result.diagnostic || '') },
                    result.ok ? 'rule ready: ' + pages
                        : (result.code + ': ' + String(result.detail || result.diagnostic || '')));
                return result;
            });
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = AIRuleGenerator;
