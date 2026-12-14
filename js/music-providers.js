/**
 * Normalized online music providers for Music and Musicplay.
 * Load after js/proxy-config.js, js/source-config.js and js/apiproxy.js.
 */
window.MusicProviders = (function () {
    'use strict';

    var IDS = ['netease', 'jamendo', 'audius'];
    var AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1';
    var JAMENDO_BASE = 'https://api.jamendo.com/v3.0';
    var PAGE_SIZE = 50;

    function isRuleProvider(id) {
        return String(id || '').indexOf('rule:') === 0;
    }

    function ruleFromProvider(id) {
        if (!isRuleProvider(id) || typeof RuleSources === 'undefined') return null;
        var rule = RuleSources.get(String(id).slice(5));
        return (rule && rule.kind === 'music' && rule.enabled) ? rule : null;
    }

    function ruleProviderIds() {
        if (typeof RuleSources === 'undefined') return [];
        return RuleSources.getEnabled('music').map(function(rule) {
            return 'rule:' + rule.id;
        });
    }

    function qs(params) {
        return Object.keys(params || {}).map(function (key) {
            return encodeURIComponent(key) + '=' + encodeURIComponent(params[key]);
        }).join('&');
    }

    function activeIds() {
        var builtins = (typeof SourceConfig === 'undefined')
            ? [{ id: 'netease' }]
            : SourceConfig.getBuiltins('music');
        var all = builtins.map(function (item) { return item.id; })
            .filter(function (id) { return IDS.indexOf(id) !== -1; });
        var rules = ruleProviderIds();
        all = all.concat(rules.filter(function (id) { return all.indexOf(id) === -1; }));
        var saved = window.localStorage.getItem('music');
        if (saved === null) return all;
        var enabled = saved.split(',');
        // Rule sources are controlled in Settings > Rule Sources, not by the
        // built-in checkbox list, so they stay visible when explicitly enabled.
        var selected = all.filter(function (id) {
            return rules.indexOf(id) !== -1 || enabled.indexOf(id) !== -1;
        });
        return selected.length ? selected : all;
    }

    function jamendoClientId() {
        try {
            return String(window.localStorage.getItem('jamendo-client-id') || '').trim();
        } catch (e) {
            return '';
        }
    }

    function jamendoConfigured() {
        return jamendoClientId().length > 0;
    }

    function neteaseConfigured() {
        try {
            if (typeof SourceConfig !== 'undefined' && SourceConfig.getNeteaseApiBase) {
                return !!SourceConfig.getNeteaseApiBase();
            }
            return !!String(window.localStorage.getItem('netease-api-base') || '').trim();
        } catch (e) {
            return false;
        }
    }

    function unavailableReason() {
        var ids = activeIds();
        if (ids.length === 1 && ids[0] === 'jamendo' && !jamendoConfigured()) {
            return 'jamendo-missing-key';
        }
        if (ids.length === 1 && ids[0] === 'netease' && !neteaseConfigured()) {
            return 'netease-missing-url';
        }
        return 'no-provider';
    }

    function audiusApi(path, params) {
        var query = Object.assign({}, params || {}, { app_name: 'easy-web-tv' });
        return fetchJSONWithProxy(AUDIUS_BASE + path + '?' + qs(query));
    }

    function jamendoApi(method, params) {
        var clientId = jamendoClientId();
        if (!clientId) return Promise.reject(new Error('Jamendo client ID is not configured'));
        var query = Object.assign({}, params || {}, { client_id: clientId, format: 'json' });
        return fetchJSONWithProxy(JAMENDO_BASE + '/' + method + '/?' + qs(query)).then(function (data) {
            var headers = (data && data.headers) || {};
            if (headers.status !== 'success') {
                throw new Error(headers.error_message || 'Jamendo API error');
            }
            return (data && data.results) || [];
        });
    }

    function normalizeNeteaseArtist(item) {
        return {
            id: String(item.id),
            name: item.name || '',
            image: item.picUrl || item.img1v1Url || '../images/noimage.jpeg',
            provider: 'netease'
        };
    }

    function normalizeNeteaseTrack(item) {
        var artists = (item.artists || item.ar || []).map(function (a) { return a.name; }).join(', ');
        var cover = (item.al && item.al.picUrl) || (item.album && item.album.picUrl) || '../images/noimage.jpeg';
        return {
            id: String(item.id),
            name: item.name || '',
            artistName: artists,
            cover: cover,
            provider: 'netease',
            playableUrl: ''
        };
    }

    function normalizeAudiusArtist(user) {
        var image = '../images/noimage.jpeg';
        if (user.profile_picture && user.profile_picture['150x150']) image = user.profile_picture['150x150'];
        else if (user.cover_photo && user.cover_photo['640x']) image = user.cover_photo['640x'];
        return {
            id: String(user.id),
            name: user.name || user.handle || 'Unknown artist',
            image: image,
            provider: 'audius'
        };
    }

    function audiusStreamUrls(item) {
        var urls = [];
        var stream = (item && item.stream) || {};
        if (stream.url) urls.push(stream.url);
        (stream.mirrors || []).forEach(function (mirror) {
            var url = typeof mirror === 'string' ? mirror : (mirror && mirror.url);
            if (url && urls.indexOf(url) === -1) urls.push(url);
        });
        return urls;
    }

    function normalizeAudiusTrack(item) {
        var artwork = item.artwork || {};
        var streamUrl = (item.stream && item.stream.url) || '';
        if (!streamUrl && item.id) {
            streamUrl = AUDIUS_BASE + '/tracks/' + encodeURIComponent(item.id) +
                '/stream?app_name=easy-web-tv';
        }
        return {
            id: String(item.id),
            name: item.title || '',
            artistName: (item.user && (item.user.name || item.user.handle)) || '',
            cover: artwork['480x480'] || artwork['150x150'] || '../images/noimage.jpeg',
            provider: 'audius',
            playableUrl: streamUrl,
            streamUrls: audiusStreamUrls(item)
        };
    }

    function normalizeJamendoArtist(item) {
        return {
            id: String(item.id),
            name: item.name || '',
            image: item.image || '../images/noimage.jpeg',
            provider: 'jamendo'
        };
    }

    function jamendoLicense(item) {
        var licenses = ((item && item.licenses) || []);
        if (Array.isArray(licenses)) {
            return licenses.map(function (license) {
                return license.license_name || license.name || license.license || '';
            }).filter(Boolean).join(', ');
        }
        // Real Jamendo /tracks responses use an object of boolean flags here
        // (ccnc, ccnd, ccsa, ...). Treating it as an array threw and killed
        // the whole Jamendo track list.
        var labels = {
            ccnc: 'CC BY-NC', ccnd: 'CC BY-ND', ccsa: 'CC BY-SA',
            prolicensing: 'Jamendo Pro', probackground: 'Pro background'
        };
        return Object.keys(licenses).filter(function (key) {
            return licenses[key] === true || licenses[key] === 'true' || licenses[key] === 1;
        }).map(function (key) { return labels[key] || key; }).join(', ');
    }

    function normalizeJamendoTrack(item) {
        return {
            id: String(item.id),
            name: item.name || '',
            artistName: item.artist_name || '',
            cover: item.image || '../images/noimage.jpeg',
            provider: 'jamendo',
            playableUrl: item.audio || '',
            license: jamendoLicense(item)
        };
    }

    function firstWorkingUrl(urls) {
        var list = (urls || []).filter(Boolean);
        if (!list.length) return Promise.resolve('');
        if (typeof fetch === 'undefined') return Promise.resolve(list[0]);
        var index = 0;
        function next() {
            if (index >= list.length) return Promise.resolve(list[0]);
            var url = list[index++];
            return fetch(url, { method: 'GET', headers: { Range: 'bytes=0-0' } }).then(function (response) {
                return (response.ok || response.status === 206) ? url : next();
            }).catch(next);
        }
        return next();
    }

    function normalizeRuleArtist(item, provider) {
        return {
            id: String(item.id || item.url || item.title || item.name || ''),
            name: String(item.title || item.name || item.id || ''),
            image: String(item.cover || item.image || '../images/noimage.jpeg'),
            provider: provider
        };
    }

    function normalizeRuleTrack(item, provider, artistId, sourceKind) {
        // A rule's `url` field points at the source page, not necessarily an
        // audio file. Chapters/books must be resolved through the content page;
        // only explicit audio fields may be used as direct streams.
        var direct = item.playableUrl || item.payload || item.audioUrl || item.audio || '';
        return {
            id: String(item.id || item.url || item.title || ''),
            name: String(item.title || item.name || ''),
            artistName: String(item.artistName || item.author || ''),
            cover: String(item.cover || item.image || '../images/noimage.jpeg'),
            provider: provider,
            playableUrl: /^https?:\/\//i.test(String(direct)) ? String(direct) : '',
            artistId: String(artistId || ''),
            sourceKind: sourceKind || 'chapter',
            license: String(item.license || '')
        };
    }

    function ruleCategoryUrl(provider, filter) {
        if (!filter || filter.type !== 'rule' || !filter.value) return '';
        var rule = ruleFromProvider(provider);
        var cats = (rule && Array.isArray(rule.categories)) ? rule.categories : [];
        for (var i = 0; i < cats.length; i++) {
            if (String(cats[i].id) === String(filter.value)) return String(cats[i].url || '');
        }
        return '';
    }

    function ruleStreamUrl(items) {
        var first = (items || [])[0] || {};
        var raw = first.playableUrl || first.payload || first.url ||
            first.href || first.text || first.content || first.id || '';
        var match = String(raw).match(/https?:\/\/[^\s"'<>]+/);
        return match ? match[0] : String(raw || '');
    }

    function ruleAudioUrl(raw) {
        var value = String(raw || '').trim();
        if (!/^http:\/\//i.test(value)) return value;
        // A plain HTTP page can load the HTTP media stream directly.
        if (typeof window !== 'undefined' && window.location &&
            window.location.protocol === 'http:') return value;
        // HTTPS pages need a binary-safe proxy. Take the first enabled custom
        // proxy if present, then the built-ins tagged `binary`; Jina's text
        // wrapper is excluded by the capability filter. With no proxy available
        // return the direct URL and let the browser decide (HTTP pages only).
        var prefix = '';
        if (typeof ProxyConfig !== 'undefined' &&
            typeof ProxyConfig.getProxies === 'function') {
            var pool = ProxyConfig.getProxies({ kind: 'binary' }) || [];
            prefix = String(pool[0] || '');
        }
        if (!prefix) return value;
        if (typeof ProxyConfig !== 'undefined' && typeof ProxyConfig.buildUrl === 'function') {
            return ProxyConfig.buildUrl(prefix, value);
        }
        return prefix + encodeURIComponent(value);
    }

    function ruleContentUrl(provider, idCode, cidCode) {
        return rulePage('content', provider, {
            idCode: String(idCode || ''),
            cidCode: String(cidCode || ''),
            page: 1
        }).then(function (items) {
            return ruleAudioUrl(ruleStreamUrl(items));
        });
    }

    function rulePage(name, provider, ctx) {
        var rule = ruleFromProvider(provider);
        if (!rule || typeof RuleEngine === 'undefined') {
            return Promise.reject(new Error('Music rule source is unavailable'));
        }
        if (!rule.pages || !rule.pages[name]) {
            return Promise.reject(new Error('Music rule has no ' + name + ' page'));
        }
        return RuleEngine.page(rule, name, ctx);
    }

    function ruleProvider(provider) {
        return {
            listArtists: function (opts) {
                var ctx = { page: opts.page || 1 };
                var categoryUrl = ruleCategoryUrl(provider, opts.filter);
                if (categoryUrl) ctx.sourceUrl = categoryUrl;
                return rulePage('list', provider, ctx).then(function (items) {
                    return (items || []).map(function (item) { return normalizeRuleArtist(item, provider); });
                });
            },
            searchTracks: function (opts) {
                return rulePage('search', provider, {
                    page: opts.page || 1,
                    keyword: opts.query || ''
                }).then(function (items) {
                    return (items || []).map(function (item) {
                        return normalizeRuleTrack(item, provider, item.id, 'book');
                    });
                });
            },
            listTracks: function (opts) {
                return rulePage('detail', provider, {
                    page: opts.page || 1,
                    idCode: opts.artistId || ''
                }).then(function (items) {
                    return (items || []).map(function (item) {
                        return normalizeRuleTrack(item, provider, opts.artistId, 'chapter');
                    });
                });
            },
            resolvePlayableUrl: function (track) {
                var direct = String(track && track.playableUrl || '');
                if (/^https?:\/\//i.test(direct)) return Promise.resolve(ruleAudioUrl(direct));
                var bookId = String((track && (track.artistId || track.id)) || '');
                if (track && track.sourceKind === 'book') {
                    var rule = ruleFromProvider(provider);
                    if (!rule || !rule.pages || !rule.pages.detail || !bookId) {
                        return Promise.resolve('');
                    }
                    return rulePage('detail', provider, { idCode: bookId, page: 1 })
                        .then(function (chapters) {
                            var first = (chapters || [])[0];
                            if (!first) return '';
                            // A book may expose the audio stream directly on its
                            // chapter rows (e.g. static HTML with data-audiopath).
                            // Use it before falling back to a content page, which
                            // not every rule needs or defines.
                            var chapterAudio = String(first.playableUrl || first.payload ||
                                first.audioUrl || first.audio || '');
                            if (/^https?:\/\//i.test(chapterAudio)) return ruleAudioUrl(chapterAudio);
                            return ruleContentUrl(provider, bookId,
                                first.cidCode || first.id || '');
                        });
                }
                return ruleContentUrl(provider,
                    String(track && track.artistId || ''),
                    String(track && track.id || ''));
            }
        };
    }

    var providers = {
        netease: {
            listArtists: function (opts) {
                var filter = opts.filter || {};
                var params = [];
                if (filter.type === 'area') {
                    params.push('area=' + encodeURIComponent(filter.value));
                    params.push('type=-1');
                } else if (filter.type === 'type') {
                    params.push('type=' + encodeURIComponent(filter.value));
                    params.push('area=-1');
                } else {
                    params.push('type=-1');
                    params.push('area=-1');
                }
                params.push('limit=' + PAGE_SIZE);
                params.push('offset=' + (PAGE_SIZE * ((opts.page || 1) - 1)));
                return fetchMusicJSON('/artist/list?' + params.join('&')).then(function (data) {
                    return ((data && data.artists) || []).map(normalizeNeteaseArtist);
                });
            },
            searchTracks: function (opts) {
                return fetchMusicJSON('/search?keywords=' + encodeURIComponent(opts.query || '') +
                    '&limit=' + PAGE_SIZE).then(function (data) {
                    var songs = (data && data.result && data.result.songs) ||
                        (data && data.data && data.data.songs) || (data && data.songs) || [];
                    return songs.map(normalizeNeteaseTrack);
                });
            },
            listTracks: function (opts) {
                return fetchMusicJSON('/artist/songs?id=' + encodeURIComponent(opts.artistId) +
                    '&limit=' + PAGE_SIZE +
                    '&offset=' + (PAGE_SIZE * ((opts.page || 1) - 1))).then(function (data) {
                    return (((data && data.songs) || [])).map(normalizeNeteaseTrack);
                });
            },
            resolvePlayableUrl: function (track) {
                return fetchMusicJSON('/song/url?id=' + encodeURIComponent(track.id)).then(function (data) {
                    return (data && data.data && data.data[0] && data.data[0].url) || '';
                });
            }
        },

        jamendo: {
            listArtists: function (opts) {
                return jamendoApi('artists', {
                    hasimage: 'true',
                    order: 'popularity_month_desc',
                    limit: PAGE_SIZE,
                    offset: PAGE_SIZE * ((opts.page || 1) - 1)
                }).then(function (list) { return list.map(normalizeJamendoArtist); });
            },
            searchTracks: function (opts) {
                return jamendoApi('tracks', {
                    search: opts.query || '',
                    include: 'licenses',
                    order: 'relevance',
                    limit: PAGE_SIZE
                }).then(function (list) { return list.map(normalizeJamendoTrack); });
            },
            listTracks: function (opts) {
                return jamendoApi('tracks', {
                    artist_id: opts.artistId,
                    include: 'licenses',
                    order: 'popularity_month_desc',
                    limit: PAGE_SIZE,
                    offset: PAGE_SIZE * ((opts.page || 1) - 1)
                }).then(function (list) { return list.map(normalizeJamendoTrack); });
            },
            resolvePlayableUrl: function (track) {
                return Promise.resolve(track.playableUrl || '');
            }
        },


        audius: {
            listArtists: function (opts) {
                return audiusApi('/tracks/trending', {
                    time: 'week',
                    limit: PAGE_SIZE,
                    offset: PAGE_SIZE * ((opts.page || 1) - 1)
                }).then(function (data) {
                    var byId = {};
                    ((data && data.data) || []).forEach(function (track) {
                        var user = track && track.user;
                        if (!user || !user.id || byId[user.id]) return;
                        byId[user.id] = normalizeAudiusArtist(user);
                    });
                    return Object.keys(byId).map(function (id) { return byId[id]; });
                });
            },
            searchTracks: function (opts) {
                return audiusApi('/tracks/search', {
                    query: opts.query || '',
                    limit: PAGE_SIZE
                }).then(function (data) {
                    return ((data && data.data) || []).map(normalizeAudiusTrack);
                });
            },
            listTracks: function (opts) {
                return audiusApi('/users/' + encodeURIComponent(opts.artistId) + '/tracks', {
                    limit: PAGE_SIZE,
                    offset: PAGE_SIZE * ((opts.page || 1) - 1)
                }).then(function (data) {
                    return ((data && data.data) || []).map(normalizeAudiusTrack);
                });
            },
            resolvePlayableUrl: function (track) {
                var urls = track.streamUrls && track.streamUrls.length
                    ? track.streamUrls
                    : [track.playableUrl];
                if (urls.filter(Boolean).length) return firstWorkingUrl(urls);
                return Promise.resolve(AUDIUS_BASE + '/tracks/' + encodeURIComponent(track.id) +
                    '/stream?app_name=easy-web-tv');
            }
        }
    };

    function getProvider(id) {
        return isRuleProvider(id) ? ruleProvider(id) : providers[id];
    }

    function first(ids, fn) {
        var list = ids && ids.length ? ids : activeIds();
        var index = 0;
        function next() {
            if (index >= list.length) return Promise.reject(new Error('No enabled music provider'));
            var provider = getProvider(list[index++]);
            if (!provider) return next();
            return Promise.resolve().then(function () { return fn(provider); }).catch(next);
        }
        return next();
    }

    return {
        IDS: IDS,
        isRuleProvider: isRuleProvider,
        isKnownProvider: function (id) {
            return IDS.indexOf(id) !== -1 || (isRuleProvider(id) && !!ruleFromProvider(id));
        },
        activeIds: activeIds,
        jamendoConfigured: jamendoConfigured,
        neteaseConfigured: neteaseConfigured,
        unavailableReason: unavailableReason,
        listArtists: function (opts) {
            return first(opts.provider ? [opts.provider] : null, function (p) { return p.listArtists(opts); });
        },
        searchTracks: function (opts) {
            return first(opts.provider ? [opts.provider] : null, function (p) { return p.searchTracks(opts); });
        },
        listTracks: function (opts) {
            return first(opts.provider ? [opts.provider] : null, function (p) { return p.listTracks(opts); });
        },
        resolvePlayableUrl: function (track) {
            var provider = getProvider(track && track.provider);
            if (!provider) return Promise.reject(new Error('Unknown music provider'));
            return provider.resolvePlayableUrl(track);
        }
    };
})();
