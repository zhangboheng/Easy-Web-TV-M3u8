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
        return String(template || '')
            .replace(/\{page(?::(\d+))?\}/g, function(_, num) {
                return encodeURIComponent(String(c.page || num || 1));
            })
            .replace(/\{idCode:?\}/g, encodeURIComponent(String(c.idCode || '')))
            .replace(/\{cidCode:?\}/g, encodeURIComponent(String(c.cidCode || '')))
            .replace(/\{keyword:?\}/g, encodeURIComponent(String(c.keyword || '')));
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
        if (!field.regex) return value;
        try {
            var parts = this.regexParts(field.regex);
            var re = new RegExp(parts.pattern, parts.flags);
            var match = re.exec(String(value));
            if (!match) return String(value);
            var replacement = field.replacement === undefined ? '$1' : String(field.replacement);
            return replacement.replace(/\$(\d+)/g, function(_, index) {
                return match[Number(index)] || '';
            });
        } catch (e) {
            return value;
        }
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
        var template = (ctx && ctx.sourceUrl) ? ctx.sourceUrl : pageRule.url;
        var url = this.fill(template, ctx);
        var headers = rule && rule.request && rule.request.headers;
        var options = headers ? { headers: headers } : undefined;
        if (typeof fetchWithProxy === 'function') return fetchWithProxy(url, options);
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
    parseJson: function(text, pageRule, rule) {
        var data;
        try { data = JSON.parse(String(text || '')); }
        catch (e) { throw new Error('invalid JSON response'); }
        var node = data;
        String(pageRule.item || '').split('.').forEach(function(key) {
            if (key) node = (node && typeof node === 'object') ? node[key] : undefined;
        });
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
                String(spec.path || '').split('.').forEach(function(key) {
                    if (key) value = (value && typeof value === 'object') ? value[key] : undefined;
                });
                value = (value === null || value === undefined) ? '' : value;
                value = self.applyRegex(String(value), spec);
                if (spec.trim) value = String(value).trim();
                if (spec.absoluteUrl) value = self.absolute(value, rule && rule.baseUrl);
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

    list: function(rule, ctx) {
        return this.page(rule, 'list', ctx);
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

if (typeof module !== 'undefined' && module.exports) module.exports = RuleEngine;
