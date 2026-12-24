/**
 * Generic rule-driven HTML source engine.
 *
 * A rule describes page URLs, an item selector and a few extractors. The engine
 * deliberately supports a small, auditable subset rather than Yealico's full
 * rule language: CSS selectors, text/html/attr, regex + replacement, relative
 * URL resolution and the four placeholders used by the settings UI.
 *
 * Node-friendly export for scripts/checks/check-rule-sources.js.
 */
const RuleEngine = {
    fill: function(template, ctx) {
        var c = ctx || {};
        var filled = String(template || '')
            .replace(/\{page(?::(\d+))?\}/g, function(_, num) {
                return encodeURIComponent(String(c.page || num || 1));
            })
            .replace(/\{pageOffset:(\d+)\}/g, function(_, step) {
                var n = Number(step) || 1;
                return encodeURIComponent(String((Math.max(1, Number(c.page) || 1) - 1) * n));
            })
            .replace(/\{idCode:?\}/g, encodeURIComponent(String(c.idCode || '')))
            .replace(/\{idCodeRaw\}/g, String(c.idCode || ''))
            .replace(/\{idCodeNum\}/g, encodeURIComponent(String(c.idCode || '').split('/')[0]))
            .replace(/\{cidCode:?\}/g, encodeURIComponent(String(c.cidCode || '')))
            .replace(/\{cidCodeRaw\}/g, String(c.cidCode || ''))
            .replace(/\{keyword:?\}/g, encodeURIComponent(String(c.keyword || '')));
        return this.recoverEmbeddedUrl(filled);
    },

    recoverEmbeddedUrl: function(url) {
        // When a full absolute URL is URL-encoded into an {idCode}/{cidCode}
        // slot, the result looks like https://host/path/https%3A%2F%2F... or a
        // fully-encoded absolute URL. Recover the embedded URL so bad rules
        // (full-URL id used with {idCode} instead of {idCodeRaw}) still work.
        var s = String(url || '');
        var m = s.match(/^(https?:\/\/[^/]+\/[^?#]*?)(https?%3A%2F%2F[^?#]+)(.*)$/i);
        if (m) {
            try {
                var inner = decodeURIComponent(m[2]);
                if (/^https?:\/\//i.test(inner)) return inner + (m[3] || '');
            } catch (e) { /* keep original */ }
        }
        // Fully encoded absolute URL (e.g. "{idCode}" filled with an absolute URL).
        if (/^https?%3A%2F%2F/i.test(s)) {
            try {
                var decoded = decodeURIComponent(s);
                if (/^https?:\/\//i.test(decoded)) return decoded;
            } catch (e2) { /* keep original */ }
        }
        return s;
    },

    absolute: function(raw, base) {
        var value = String(raw || '').trim();
        if (!value) return '';
        try {
            var u = new URL(value, base || undefined);
            return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
        } catch (e) {
            return '';
        }
    },

    regexParts: function(source) {
        var text = String(source || '');
        if (text.length > 2 && text.charAt(0) === '/' && text.lastIndexOf('/') > 0) {
            var end = text.lastIndexOf('/');
            return { pattern: text.slice(1, end), flags: text.slice(end + 1) };
        }
        return { pattern: text, flags: '' };
    },

    applyRegex: function(value, field) {
        if (!field) return value;
        var steps = [];
        if (field.regex) steps.push({ regex: field.regex, replacement: field.replacement });
        if (Array.isArray(field.replacements)) steps = steps.concat(field.replacements);
        if (!steps.length) return value;
        var out = String(value);
        for (var i = 0; i < steps.length; i++) {
            var step = steps[i];
            if (!step || !step.regex) continue;
            try {
                var parts = this.regexParts(step.regex);
                var re = new RegExp(parts.pattern, parts.flags);
                var match = re.exec(out);
                if (!match) continue;
                var replacement = step.replacement === undefined ? '$1' : String(step.replacement);
                out = replacement.replace(/\$(\d+)/g, function(_, index) {
                    return match[Number(index)] || '';
                });
            } catch (e) { /* keep current value */ }
        }
        return out;
    },

    extract: function(node, field, rule) {
        if (!field || !node) return '';
        var selector = String(field.selector || 'this').trim();
        var target = selector === 'this' ? node : node.querySelector(selector);
        if (!target) return '';
        var fn = field.function || 'text';
        var value = '';
        if (fn === 'html') {
            value = typeof target.innerHTML === 'string' ? target.innerHTML : '';
        } else if (fn === 'attr') {
            var names = String(field.param || '').split(',');
            for (var i = 0; i < names.length; i++) {
                var name = names[i].trim();
                var attr = target.getAttribute && target.getAttribute(name);
                if (attr) { value = attr; break; }
            }
        } else {
            value = typeof target.textContent === 'string' ? target.textContent : '';
        }
        value = this.applyRegex(value, field);
        if (field.trim) value = String(value).trim();
        if (field.unescapeSlashes) {
            value = String(value).replace(/\\\//g, '/').replace(/\\u002F/ig, '/');
        }
        if (field.absoluteUrl) {
            value = this.absolute(value, rule && rule.baseUrl);
        }
        return String(value || '');
    },

    parse: function(html, pageRule, rule, ctx) {
        if (typeof DOMParser === 'undefined') {
            throw new Error('DOMParser is unavailable');
        }
        var doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
        var nodes = doc.querySelectorAll(pageRule.item);
        var seen = {};
        var items = [];
        for (var i = 0; i < nodes.length; i++) {
            var item = {};
            var fields = pageRule.fields || {};
            Object.keys(fields).forEach(function(name) {
                item[name] = this.extract(nodes[i], fields[name], rule);
            }, this);
            if (!item.title && item.name) item.title = item.name;
            if (!item.url && item.href) item.url = item.href;
            if (!item.cover && item.image) item.cover = item.image;
            if (!item.url && item.link) item.url = item.link;
            var key = item.id || item.url || item.title || ('item-' + i);
            if (seen[key]) continue;
            seen[key] = true;
            item.id = key;
            item.title = item.title || item.id;
            items.push(item);
        }
        return items;
    },

    fetchPage: function(rule, pageName, ctx) {
        var pageRule = rule.pages && rule.pages[pageName];
        if (!pageRule || !pageRule.url) return Promise.reject(new Error('missing page: ' + pageName));
        // Category links supply a replacement LIST url. Detail/content pages
        // must keep their configured url (e.g. a JSON endpoint) and may carry
        // sourceUrl only as a base for absoluteUrl extraction.
        var configuredUrl = this.fill(pageRule.url, ctx);
        var filledSource = (ctx && ctx.sourceUrl) ? this.fill(ctx.sourceUrl, ctx) : '';
        var usesSourceOverride = (pageName === 'list' || pageName === 'search') &&
            !!filledSource && filledSource !== configuredUrl;
        var url = this.fill(usesSourceOverride ? filledSource : configuredUrl, ctx);
        // Rule-wide request settings can be overridden per page. A JSON chapter
        // index, for example, needs a POST body while list/content stay GET.
        // A sourceUrl override for search must not inherit the list page body.
        // Category/search URL overrides replace the page URL, not the rule's
        // proxy/header policy. Only a page-level POST body or method must be
        // dropped so the replacement URL stays a plain GET.
        var request = Object.assign({}, (rule && rule.request) || {});
        if (usesSourceOverride) {
            delete request.body;
            delete request.method;
            delete request.contentType;
        } else {
            Object.assign(request, pageRule.request || {});
        }
        var options = request.headers ? { headers: Object.assign({}, request.headers) } : undefined;
        // POST rules must only use proxies that relay the body. A legacy rule
        // can still prefer a prefix via request.proxy; capability filtering
        // applies to the rest of the failover chain.
        if (request.proxy) {
            options = options || {};
            options.proxy = String(request.proxy);
        }
        var method = String(request.method || 'GET').toUpperCase();
        // A GET page must not inherit a rule-wide POST body: fetch() rejects a
        // GET request with a body, which would make the page-level override fail.
        var body = method === 'GET' ? '' : (request.body ? this.fill(request.body, ctx) : '');
        if (method !== 'GET' || body) {
            options = options || {};
            options.kind = 'post';
            if (method !== 'GET') options.method = method;
        }
        // A rule can pin a proxy capability. CYC-style APIs are only readable
        // through Jina's raw text mode, which lives in the text pool; POST is
        // still forced to the body-capable pool above.
        if (method === 'GET' && request.kind && ['text', 'json', 'post'].indexOf(String(request.kind)) !== -1) {
            options = options || {};
            options.kind = String(request.kind);
        }
        // GET JSON rule pages must not fall back to the text-only Jina reader:
        // it wraps JSON in Markdown and the decoder only accepts raw JSON.
        if (!options || !options.kind) {
            var decode = pageRule.decode || (rule && rule.decode);
            if (decode === 'json' || decode === 'applecms-vod') {
                options = options || {};
                options.kind = 'json';
            }
        }
        // Signed play URLs must not be served from a proxy cache. Browsers
        // cannot add a timestamp to the target itself, so let the proxy layer
        // vary its outer URL instead.
        if (method === 'GET' && request.cacheBust === true) {
            options = options || {};
            options.cacheBust = Date.now();
        }
        if (body) {
            var headers = Object.assign({}, options.headers || {});
            var hasContentType = Object.keys(headers).some(function(key) {
                return key.toLowerCase() === 'content-type';
            });
            if (!hasContentType) headers['Content-Type'] = request.contentType || 'application/x-www-form-urlencoded';
            options.headers = headers;
            options.body = body;
            // Free CORS proxies often cache by target URL only and ignore POST
            // bodies. Vary the outer proxy URL so category/page requests cannot
            // reuse another request's cached payload.
            options.cacheBust = body;
        }
        var validator = null;
        if (pageRule.jsonCheck && typeof pageRule.jsonCheck.path === 'string') {
            validator = function(text) {
                try {
                    var obj = JSON.parse(String(text || ''));
                    String(pageRule.jsonCheck.path).split('.').forEach(function(key) {
                        if (key) obj = (obj && typeof obj === 'object') ? obj[key] : undefined;
                    });
                    return obj === pageRule.jsonCheck.equals;
                } catch (e) { return false; }
            };
        }
        if (!validator) {
            // Next.js sites (including Doramichi) can return a soft 404 fallback
            // page with HTTP 200 through some proxies; reject it so failover
            // reaches a proxy that serves the real page.
            validator = function(text) {
                return !/NEXT_HTTP_ERROR_FALLBACK;404/.test(String(text || ''));
            };
        }
        if (typeof fetchWithProxy === 'function') return fetchWithProxy(url, options, validator);
        if (typeof fetch !== 'function') return Promise.reject(new Error('fetch is unavailable'));
        return fetch(url, options).then(function(r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.text();
        });
    },

    page: function(rule, name, ctx) {
        var self = this;
        return this.fetchPage(rule, name, ctx).then(function(text) {
            var pageRule = rule.pages && rule.pages[name];
            if (!pageRule) throw new Error('missing page: ' + name);
            var decoder = pageRule.decode && self.decoders[pageRule.decode];
            if (decoder) return decoder.call(self, text, pageRule, rule, ctx);
            return self.parse(text, pageRule, rule, ctx);
        });
    },

    // Built-in decoders for pages that are not HTML. Rules opt in with
    // `decode: '<name>'`; unknown names fall back to the HTML parser.
    decoders: {},

    parseAppleCmsVod: function(text) {
        var data;
        try {
            data = JSON.parse(String(text || ''));
        } catch (e) {
            throw new Error('invalid applecms-vod JSON response');
        }
        var list = data && Array.isArray(data.list) ? data.list : [];
        return list.map(function(vod) {
            return {
                id: String(vod.vod_id || ''),
                title: String(vod.vod_name || ''),
                cover: String(vod.vod_pic || '')
            };
        }).filter(function(item) { return item.id && item.title; });
    },

    // Generic JSON array decoder. `item` is a dot path to the array (e.g.
    // "data.results"), and each field is either a dot path string or an
    // extractor object with {path, regex, replacement, trim, absoluteUrl}.
    parseJson: function(text, pageRule, rule, ctx) {
        var data;
        try { data = JSON.parse(String(text || '')); }
        catch (e) { throw new Error('invalid JSON response'); }
        var node = data;
        String(pageRule.item || '').split('.').forEach(function(key) {
            if (key) node = (node && typeof node === 'object') ? node[key] : undefined;
        });
        // Some JSON endpoints return a single object (e.g. a signed play URL)
        // instead of an array. `asObject` wraps that object without breaking
        // the shared field extractors.
        if (pageRule.asObject && node && typeof node === 'object' && !Array.isArray(node)) node = [node];
        if (!Array.isArray(node)) return [];
        var fields = pageRule.fields || {};
        var self = this;
        var seen = {};
        var items = [];
        node.forEach(function(entry, index) {
            var item = {};
            Object.keys(fields).forEach(function(name) {
                var spec = typeof fields[name] === 'string' ? { path: fields[name] } : fields[name];
                if (!spec || typeof spec !== 'object') return;
                var value = entry;
                if (typeof spec.template === 'string') {
                    value = String(spec.template).replace(/\{@([^{}]+)\}/g, function(_, token) {
                        var parts = token.split(':');
                        var fieldValue = entry[parts[0]];
                        fieldValue = (fieldValue === null || fieldValue === undefined) ? '' : String(fieldValue);
                        if (parts[1] === 'slug') {
                            fieldValue = fieldValue.replace(/[^a-zA-Z0-9]+/g, '_').replace(/_+$/g, '');
                        }
                        return fieldValue;
                    });
                } else {
                    String(spec.path || '').split('.').forEach(function(key) {
                        if (key) value = (value && typeof value === 'object') ? value[key] : undefined;
                    });
                    value = (value === null || value === undefined) ? '' : value;
                    value = self.applyRegex(String(value), spec);
                    if (spec.trim) value = String(value).trim();
                }
                if (spec.absoluteUrl) value = self.absolute(value, (ctx && ctx.sourceUrl) || (rule && rule.baseUrl));
                item[name] = String(value || '');
            });
            if (!item.title && item.name) item.title = item.name;
            if (!item.url && item.href) item.url = item.href;
            if (!item.cover && item.image) item.cover = item.image;
            var key = item.id || item.url || item.title || ('item-' + index);
            if (seen[key]) return;
            seen[key] = true;
            item.id = key;
            item.title = item.title || item.id;
            items.push(item);
        });
        return items;
    },

    parsePlaylistJs: function(text, pageRule, rule, ctx) {
        // Some legacy sites keep their whole audio playlist in a script array
        // instead of static DOM nodes. Decode `{name, free, mp3}` entries into
        // the same item shape the HTML/JSON decoders produce.
        var source = String(text || '');
        var titleMatch = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(source);
        var coverMatch = /<img[^>]*class="cover"[^>]*src="([^"]+)"/i.exec(source) ||
            /<img[^>]*src="([^"]+)"[^>]*class="cover"/i.exec(source);
        var plain = function(raw) {
            return String(raw || '')
                .replace(/<[^>]+>/g, '')
                .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
                .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
                .replace(/&#(\d+);/g, function(_, code) { return String.fromCharCode(Number(code)); })
                .replace(/\s+/g, ' ').trim();
        };
        var jsString = function(raw) {
            try { return JSON.parse('"' + String(raw) + '"'); }
            catch (e) {
                return String(raw).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
            }
        };
        var bookTitle = titleMatch ? plain(titleMatch[1]) : '';
        var bookCover = coverMatch ? coverMatch[1] : '';
        var objectRe = /\{\s*name\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*free\s*:\s*(true|false)\s*,\s*mp3\s*:\s*"((?:\\.|[^"\\])*)"\s*\}/g;
        var fields = pageRule.fields || {};
        var self = this;
        var items = [];
        var seen = {};
        var match;
        while ((match = objectRe.exec(source)) !== null) {
            if (match[2] !== 'true') continue;
            var entry = {
                name: jsString(match[1]), free: true, mp3: jsString(match[3]),
                bookTitle: bookTitle, bookCover: bookCover
            };
            var item = {};
            Object.keys(fields).forEach(function(name) {
                var spec = typeof fields[name] === 'string' ? { path: fields[name] } : fields[name];
                if (!spec || typeof spec !== 'object') return;
                var value = entry;
                if (typeof spec.template === 'string') {
                    value = String(spec.template).replace(/\{@([^{}]+)\}/g, function(_, token) {
                        return entry[token] || '';
                    });
                } else {
                    String(spec.path || '').split('.').forEach(function(key) {
                        if (key) value = (value && typeof value === 'object') ? value[key] : undefined;
                    });
                    value = (value === null || value === undefined) ? '' : value;
                    value = self.applyRegex(String(value), spec);
                    if (spec.trim) value = String(value).trim();
                }
                if (spec.absoluteUrl) {
                    value = self.absolute(value, (ctx && ctx.sourceUrl) || (rule && rule.baseUrl));
                }
                item[name] = String(value || '');
            }, self);
            if (!item.title && item.name) item.title = item.name;
            if (!item.url && item.mp3) item.url = item.mp3;
            var key = item.id || item.url || item.title || ('track-' + items.length);
            if (seen[key]) continue;
            seen[key] = true;
            item.id = key;
            item.title = item.title || item.id;
            items.push(item);
        }
        return items;
    },

    list: function(rule, ctx) {
        return this.page(rule, 'list', ctx);
    },

    search: function(rule, ctx) {
        return this.page(rule, 'search', ctx);
    },

    detail: function(rule, ctx) {
        return this.page(rule, 'detail', ctx);
    },

    content: function(rule, ctx) {
        return this.page(rule, 'content', ctx);
    },

    step: function(name, promise) {
        return promise.then(function(items) { return { name: name, ok: true, count: items.length }; },
                            function(error) {
                                return { name: name, ok: false,
                                    error: error && error.message ? error.message : String(error) };
                            });
    },

    test: function(rule) {
        var validated = typeof RuleSources !== 'undefined'
            ? RuleSources.validate(rule)
            : { ok: true, rule: rule, errors: [] };
        if (!validated.ok) {
            return Promise.resolve({ ok: false, error: validated.errors.join('; '), items: [], count: 0, steps: [] });
        }
        var normalized = validated.rule;
        var self = this;
        return this.list(normalized, { page: 1 }).then(function(items) {
            var pages = normalized.pages || {};
            var tasks = [];
            if (pages.search) {
                tasks.push(self.step('search', self.page(normalized, 'search', { page: 1, keyword: 'test' })));
            }
            if (Array.isArray(normalized.categories) && normalized.categories.length) {
                tasks.push(self.step('category', self.page(normalized, 'list', {
                    page: 1, sourceUrl: normalized.categories[0].url
                })));
            }
            if (pages.detail && items.length) {
                var id = String(items[0].id || '');
                tasks.push(self.page(normalized, 'detail', { idCode: id, page: 1 }).then(function(detailItems) {
                    var step = { name: 'detail', ok: true, count: detailItems.length };
                    if (!pages.content || !detailItems.length) return [step];
                    var first = detailItems[0];
                    return self.step('content', self.page(normalized, 'content', {
                        idCode: id,
                        cidCode: String(first.cidCode || first.id || ''),
                        mid: String(first.mid || ''),
                        cs: String(first.cs || ''),
                        page: 1
                    })).then(function(contentStep) { return [step, contentStep]; });
                }, function(error) {
                    return [{ name: 'detail', ok: false,
                        error: error && error.message ? error.message : String(error) }];
                }));
            } else if (pages.content && items.length) {
                // Single-article/content-only rules have no chapter detail page;
                // test content directly from the first list item.
                var cid = String(items[0].id || items[0].url || '');
                tasks.push(self.step('content', self.page(normalized, 'content', {
                    idCode: cid,
                    cidCode: cid,
                    mid: '',
                    cs: '',
                    page: 1
                })));
            }
            return Promise.all(tasks).then(function(results) {
                var steps = [{ name: 'list', ok: true, count: items.length }];
                results.forEach(function(result) { steps = steps.concat(result); });
                var failed = steps.filter(function(step) { return !step.ok; });
                return {
                    ok: items.length > 0,
                    error: failed.map(function(step) { return step.name + ': ' + step.error; }).join('; '),
                    count: items.length,
                    steps: steps,
                    items: items.slice(0, 10)
                };
            });
        }).catch(function(error) {
            var message = error && error.message ? error.message : String(error);
            return { ok: false, error: message, count: 0, steps: [{ name: 'list', ok: false, error: message }], items: [] };
        });
    }
};

RuleEngine.decoders['applecms-vod'] = function(text) {
    return this.parseAppleCmsVod(text);
};
RuleEngine.decoders['json'] = function(text, pageRule, rule) {
    return this.parseJson(text, pageRule, rule);
};
RuleEngine.decoders['playlist-js'] = function(text, pageRule, rule, ctx) {
    return this.parsePlaylistJs(text, pageRule, rule, ctx);
};
// GigaViewer readers (Shonen Jump+, Sunday Webry) keep their page list in an
// inline JSON blob rather than static <img> nodes. Pull every page CDN URL out
// of the raw HTML so these chapters work with the static rule engine.
RuleEngine.decoders['gigaviewer-pages'] = function(text) {
    var source = String(text || '');
    var re = /https:\/\/(?:cdn-ak-img\.shonenjumpplus\.com|cdn-img\.www\.sunday-webry\.com)\/public\/page\/[0-9]+\/[0-9]+-[0-9a-f]+/g;
    var seen = {};
    var items = [];
    var match;
    while ((match = re.exec(source)) !== null) {
        if (seen[match[0]]) continue;
        seen[match[0]] = true;
        items.push({ id: match[0], url: match[0], title: '' });
    }
    // Page ids are sequential per chapter; sort by them so a duplicate or a
    // differently ordered JSON blob can never scramble the reading order.
    var pageId = function(item) {
        var m = /\/page\/[0-9]+\/([0-9]+)-/.exec(item.url);
        return m ? m[1] : '';
    };
    items.sort(function(a, b) {
        var x = pageId(a), y = pageId(b);
        if (x.length !== y.length) return x.length - y.length;
        return x < y ? -1 : (x > y ? 1 : 0);
    });
    return items;
};
// GigaViewer draws each 822x1200 page as a full image, then overwrites it with
// 4x4 tiles of 200x296 whose destination is the transpose of the source tile
// (source col c, row r -> destination col r, row c). Leftover strips outside
// the 800x1184 tile grid keep the raw pixels. Returns null for any other size
// so an unexpected layout is shown as-is instead of being mangled.
RuleEngine.gigaviewerTilePlan = function(width, height) {
    if (width !== 822 || height !== 1200) return null;
    var TW = 200, TH = 296, N = 4;
    var plan = [];
    for (var c = 0; c < N; c++) {
        for (var r = 0; r < N; r++) {
            plan.push({
                sx: c * TW, sy: r * TH, sw: TW, sh: TH,
                dx: r * TW, dy: c * TH, dw: TW, dh: TH
            });
        }
    }
    return plan;
};
// The Atom feed lists the newest episode first. Readers expect chapters in
// ascending order, so sort entries by the "第N話" number in their titles.
RuleEngine.decoders['gigaviewer-atom'] = function(text) {
    var source = String(text || '');
    var entryRe = /<entry>([\s\S]*?)<\/entry>/gi;
    var plain = function(raw) {
        return String(raw || '')
            .replace(/<[^>]+>/g, '')
            .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
            .replace(/\s+/g, ' ').trim();
    };
    var items = [];
    var match;
    while ((match = entryRe.exec(source)) !== null) {
        var block = match[1];
        var titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(block);
        var linkMatch = /<link[^>]*href="([^"]+)"/i.exec(block);
        if (!linkMatch) continue;
        var url = linkMatch[1];
        var idMatch = /\/episode\/([0-9]+)/.exec(url);
        if (!idMatch) continue;
        items.push({
            id: idMatch[1],
            title: plain(titleMatch && titleMatch[1]),
            url: url,
            order: items.length
        });
    }
    var chapterNo = function(item) {
        var m = /第\s*([0-9]+)\s*[話话]/.exec(item.title);
        return m ? Number(m[1]) : null;
    };
    items.sort(function(a, b) {
        var x = chapterNo(a), y = chapterNo(b);
        var xHas = x !== null, yHas = y !== null;
        if (xHas && !yHas) return -1;
        if (!xHas && yHas) return 1;
        if (xHas && yHas && x !== y) return x - y;
        return a.order - b.order;
    });
    items.forEach(function(item) { delete item.order; });
    return items;
};

// The MangaKakalot directory renders the first server-side page for every
// `page=` value. Return an empty second page instead of showing duplicates.
RuleEngine.decoders['mangakakalot-list'] = function(text, pageRule, rule, ctx) {
    if (ctx && Number(ctx.page) > 1) return [];
    return this.parse(text, pageRule, rule, ctx);
};

// Pixiv's server-rendered ranking page ships its 50-item catalogue inside
// __NEXT_DATA__ -> props.pageProps.assign.contents. Keep static illustrations
// and manga (illust_type 0/1): ugoira animations (type 2) have no image-page
// list, and R18 rankings require a logged-in session. The official OGP
// endpoint is used for covers because i.pximg.net rejects no-referrer <img>.
RuleEngine.decoders['pixiv-ranking'] = function(text) {
    var match = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(String(text || ''));
    if (!match) return [];
    var data;
    try { data = JSON.parse(match[1]); }
    catch (e) { throw new Error('invalid Pixiv ranking __NEXT_DATA__'); }
    var contents = (data && data.props && data.props.pageProps &&
        data.props.pageProps.assign && data.props.pageProps.assign.contents) || [];
    var items = [];
    contents.forEach(function(entry) {
        if (!entry || (String(entry.illust_type) !== '0' && String(entry.illust_type) !== '1')) return;
        var id = String(entry.illust_id || '');
        if (!id || items.some(function(item) { return item.id === id; })) return;
        items.push({
            id: id,
            title: String(entry.title || '').trim() || id,
            cover: 'https://embed.pixiv.net/decorate.php?illust_id=' + id,
            url: 'https://www.pixiv.net/artworks/' + id
        });
    });
    return items;
};

// PeerTube's video detail response can expose progressive mp4 files and/or
// an HLS master playlist. Prefer the highest-resolution video file, ignore
// audio-only derivatives, and fall back to the master playlist when the
// instance has no direct file.
RuleEngine.peertubePlayable = function(data, rule) {
    var self = this;
    var candidates = [];
    ((data && data.files) || []).forEach(function(file) {
        var label = String((file.resolution && file.resolution.label) || '');
        if (!file.fileUrl || /audio\s*only/i.test(label)) return;
        var rank = parseInt(String(label).replace(/[^0-9]/g, ''), 10);
        if (!isFinite(rank)) rank = Number(file.height) || 0;
        var url = self.absolute(file.fileUrl, rule && rule.baseUrl);
        if (url) candidates.push({ url: url, label: label, rank: rank });
    });
    candidates.sort(function(a, b) { return b.rank - a.rank; });
    if (candidates.length) return { url: candidates[0].url, label: candidates[0].label };

    var playlists = ((data && data.streamingPlaylists) || []).filter(function(p) {
        return p && p.playlistUrl;
    });
    var playlistUrl = this.absolute(playlists.length ? playlists[0].playlistUrl : '', rule && rule.baseUrl);
    return playlistUrl ? { url: playlistUrl, label: 'HLS' } : null;
};

RuleEngine.decoders['peertube-video'] = function(text, pageRule, rule) {
    var data;
    try { data = JSON.parse(String(text || '')); }
    catch (e) { throw new Error('invalid PeerTube JSON response'); }
    var playable = this.peertubePlayable(data, rule);
    if (!playable) return [];
    return [{
        id: String(data.uuid || data.id || ''),
        title: String(playable.label || 'Play'),
        url: playable.url
    }];
};

RuleEngine.decoders['peertube-video-content'] = function(text, pageRule, rule) {
    return this.decoders['peertube-video'].call(this, text, pageRule, rule);
};

// MediaWiki returns pages as an object keyed by page id, while the generic
// JSON decoder only iterates arrays. Flatten the object and keep only video
// MIME types with a playable upload.wikimedia.org URL.
RuleEngine.wikimediaVideoPages = function(text) {
    var data;
    try { data = JSON.parse(String(text || '')); }
    catch (e) { throw new Error('invalid Wikimedia JSON response'); }
    var pages = (data && data.query && data.query.pages) || {};
    return Object.keys(pages).map(function(key) { return pages[key]; })
        .filter(function(page) { return page && !page.missing; });
};

RuleEngine.wikimediaVideoInfo = function(page) {
    // videoinfo carries duration/derivatives; imageinfo is the fallback for
    // APIs that do not expose the TimedMediaHandler module.
    var video = page && Array.isArray(page.videoinfo) ? page.videoinfo[0] : null;
    var info = video || (page && Array.isArray(page.imageinfo) ? page.imageinfo[0] : null);
    if (!info) return null;
    var mime = String(info.mime || '').toLowerCase();
    if (!/^(video\/(webm|mp4|ogg|quicktime)|application\/ogg)$/.test(mime)) return null;
    var cover = (page && Array.isArray(page.imageinfo) && page.imageinfo[0])
        ? page.imageinfo[0].thumburl : '';
    return {
        id: String(page.pageid || ''),
        title: String(page.title || '').replace(/^File:/i, ''),
        mime: mime,
        size: Number(info.size || 0),
        duration: Number(info.duration || 0),
        cover: String(cover || ''),
        url: String(info.descriptionurl || ''),
        playableUrl: String(info.url || ''),
        derivatives: Array.isArray(info.derivatives) ? info.derivatives : []
    };
};

// Wikimedia transcodes most videos into small WebM derivatives. Prefer a
// VP9 WebM up to 720p over the original file: it starts faster and avoids the
// large OGV/4K originals that made some playback pages look stuck on loading.
RuleEngine.wikimediaPlayableUrl = function(info, rule) {
    var self = this;
    var transcoded = info.derivatives.filter(function(item) {
        var type = String(item.type || '').toLowerCase();
        var key = String(item.transcodekey || '').toLowerCase();
        var height = Number(item.height) || 0;
        var bandwidth = Number(item.bandwidth) || 0;
        return /webm/.test(type) && /webm$/.test(key) &&
            height > 0 && height <= 720 && bandwidth <= 2500000;
    }).sort(function(a, b) {
        return (Number(b.height) || 0) - (Number(a.height) || 0) ||
            (Number(a.bandwidth) || 0) - (Number(b.bandwidth) || 0);
    });
    for (var i = 0; i < transcoded.length; i++) {
        var url = self.absolute(transcoded[i].src, rule && rule.baseUrl);
        if (url) return url;
    }
    return self.absolute(info.playableUrl, rule && rule.baseUrl);
};

RuleEngine.wikimediaVideoItems = function(text, rule, skipLarge) {
    var self = this;
    return this.wikimediaVideoPages(text).map(function(page) {
        var info = self.wikimediaVideoInfo(page);
        if (!info || !info.id || !info.playableUrl) return null;
        // The search grid must not offer multi-gigabyte originals. A video
        // opened by id can still play regardless of size.
        if (skipLarge && info.size > 800 * 1024 * 1024) return null;
        var playableUrl = self.wikimediaPlayableUrl(info, rule);
        if (!playableUrl) return null;
        return {
            id: info.id,
            title: info.title,
            mime: info.mime,
            duration: info.duration,
            cover: self.absolute(info.cover, rule && rule.baseUrl),
            url: self.absolute(info.url, rule && rule.baseUrl),
            playableUrl: playableUrl
        };
    }).filter(Boolean);
};

RuleEngine.decoders['wikimedia-video'] = function(text, pageRule, rule) {
    return this.wikimediaVideoItems(text, rule, true);
};

RuleEngine.decoders['wikimedia-video-content'] = function(text, pageRule, rule) {
    return this.wikimediaVideoItems(text, rule, false).map(function(item) {
        var format = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(item.playableUrl);
        return {
            id: item.id,
            title: (format && format[1].toUpperCase()) ||
                String(item.mime || '').split('/').pop().toUpperCase() || 'Video',
            url: item.playableUrl
        };
    });
};

// TMDB's videos list can include Vimeo or other non-YouTube providers. Only
// YouTube keys have a legal embed via youtube-nocookie.com, so filter them out
// before the player ever sees a `youtube:<key>` marker.
RuleEngine.decoders['tmdb-youtube-videos'] = function(text) {
    var data;
    try { data = JSON.parse(String(text || '')); }
    catch (e) { throw new Error('invalid TMDB videos JSON response'); }
    var results = (data && data.videos && Array.isArray(data.videos.results)) ? data.videos.results : [];
    var seen = Object.create(null);
    var items = [];
    results.forEach(function(entry) {
        if (!entry || entry.site !== 'YouTube') return;
        var key = String(entry.key || '').trim();
        if (!/^[A-Za-z0-9_-]{6,}$/.test(key) || seen[key]) return;
        seen[key] = true;
        items.push({
            id: key,
            title: String(entry.type || 'Video') + ': ' + String(entry.name || key),
            cover: 'https://img.youtube.com/vi/' + key + '/mqdefault.jpg',
            url: 'youtube:' + key
        });
    });
    return items;
};

// Doramichi (vertical short-drama aggregator) keeps its episode metadata in a
// Next.js RSC stream (`self.__next_f.push` chunks with escaped JSON) and hides
// signed HLS URLs behind an AES-GCM encrypted `/api/episode-source` response.
// `doramichiMeta` reads the book id and serial numbers from either the series
// page or an episode page without relying on fragile Tailwind class names.
RuleEngine.doramichiMeta = function(text) {
    var source = String(text || '');
    var book = /\\*"bookId\\*":\\*"(\d+)\\*"/.exec(source);
    var serials = [];
    var re = /\\*"serial_number\\*":(\d+)/g;
    var m;
    while ((m = re.exec(source)) !== null) {
        var num = Number(m[1]);
        if (num > 0 && serials.indexOf(num) === -1) serials.push(num);
    }
    serials.sort(function(a, b) { return a - b; });
    if (!serials.length) {
        // Fall back to episode links when the RSC payload is unavailable.
        var epRe = /\/ep-(\d+)(?:["'\s?#]|$)/g;
        while ((m = epRe.exec(source)) !== null) {
            var ep = Number(m[1]);
            if (ep > 0 && serials.indexOf(ep) === -1) serials.push(ep);
        }
        serials.sort(function(a, b) { return a - b; });
    }
    var cover = /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(source) ||
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(source);
    return {
        bookId: book ? book[1] : '',
        serials: serials,
        cover: cover ? cover[1] : ''
    };
};

// The response `enc` is base64(iv[12] || ciphertext || tag[16]); the key is
// shipped in Doramichi's own player chunk and can be overridden in the rule so
// a key rotation does not require a code change.
RuleEngine.doramichiDecryptGcm = function(enc, keyB64) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
    var decodeBase64 = function(value) {
        var norm = String(value || '').replace(/-/g, '+').replace(/_/g, '/').trim();
        while (norm.length % 4) norm += '=';
        var raw = atob(norm);
        var bytes = new Uint8Array(raw.length);
        for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        return bytes;
    };
    if (!subtle) return Promise.reject(new Error('WebCrypto AES-GCM is unavailable'));
    return Promise.resolve().then(function() {
        return subtle.importKey('raw', decodeBase64(keyB64), { name: 'AES-GCM' }, false, ['decrypt']);
    }).then(function(key) {
        var raw = decodeBase64(enc);
        return subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
    }).then(function(buf) { return new TextDecoder().decode(buf); });
};

RuleEngine.decoders['doramichi-episodes'] = function(text) {
    var meta = this.doramichiMeta(text);
    return meta.serials.map(function(num) {
        return {
            id: String(num),
            title: 'Episode ' + num,
            url: 'https://doramichi.com/dorama/ep-' + num,
            cover: meta.cover || ''
        };
    });
};

RuleEngine.decoders['doramichi-stream'] = function(text, pageRule, rule, ctx) {
    var self = this;
    var state = ctx || {};
    var meta = this.doramichiMeta(text);
    var serial = String(state.cidCode || '').replace(/^ep-/i, '') || (meta.serials[0] ? String(meta.serials[0]) : '');
    if (!meta.bookId || !/^\d+$/.test(serial)) return Promise.resolve([]);
    var key = String(pageRule && pageRule.key || 'QC6Ir2trghxRAyyyWZEOEFR4GgLhnfQ4A19I3QBlQkc=');
    // The episode page's RSC payload often embeds the encrypted descriptor
    // (sourceFirst / sources) for this serial already. Try that first so public
    // proxies do not need access to /api/episode-source, which Cloudflare blocks
    // for most shared proxy IPs.
    var embedded = [];
    var encRe = /enc\\+":\\+"([A-Za-z0-9+/=_-]{40,})/g;
    var match;
    while ((match = encRe.exec(String(text || ''))) !== null && embedded.length < 12) {
        embedded.push(match[1]);
    }
    var resolveChain = function(chain) {
        return Promise.all(chain.map(function(entry) {
            var enc = typeof entry === 'string' ? entry : entry && entry.enc;
            return enc ? self.doramichiDecryptGcm(enc, key).catch(function() { return ''; }) : Promise.resolve('');
        })).then(function(plain) {
            return plain.find(function(value) { return /^https?:\/\//i.test(value); }) || '';
        });
    };
    if (embedded.length) {
        return resolveChain(embedded).then(function(url) {
            if (url) return [{ id: serial, title: 'Episode ' + serial, url: url }];
            return fetchApi();
        });
    }
    return fetchApi();
    function fetchApi() {
        var apiUrl = 'https://doramichi.com/api/episode-source/' + meta.bookId + '/' + serial + '?lang=ja';
        var fetcher = (typeof fetchWithProxy === 'function')
            ? function() {
                return fetchWithProxy(apiUrl, {
                    kind: 'json',
                    cacheBust: Date.now(),
                    headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://doramichi.com/' }
                });
            }
            : (typeof fetch === 'function' ? function() {
                return fetch(apiUrl).then(function(response) {
                    if (!response.ok) throw new Error('HTTP ' + response.status);
                    return response.text();
                });
            } : null);
        if (!fetcher) return Promise.reject(new Error('proxy fetch is unavailable'));
        return Promise.resolve().then(fetcher).then(function(body) {
            var data;
            try { data = (typeof body === 'string') ? JSON.parse(body) : body; }
            catch (e) {
                throw new Error('Doramichi episode-source returned invalid JSON (proxy may be blocked)');
            }
            var chain = ((data && data.descriptor && data.descriptor.chain) || []).filter(function(entry) {
                return entry && entry.enc;
            });
            if (!chain.length) throw new Error('Doramichi episode-source returned no encrypted stream');
            return resolveChain(chain).then(function(url) {
                if (!url) {
                    throw new Error('Doramichi stream could not be decrypted (key may have rotated; update pages.content.key)');
                }
                return [{ id: serial, title: 'Episode ' + serial, url: url }];
            });
        });
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = RuleEngine;
