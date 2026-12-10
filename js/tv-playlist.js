/**
 * Shared M3U helpers for the TV catalogue and TV player.
 *
 * Keeping one parser avoids drift between the channel groups shown on
 * routes/tv.html and the stream list played in catalogues/tvplay.html.
 */
(function (global) {
    'use strict';

    function parseM3U(text) {
        var out = [];
        var seen = {};
        var lines = String(text || '').split(/\r?\n/);
        var cur = null;
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line) continue;
            if (line.indexOf('#EXTM3U') === 0) continue;
            if (line.indexOf('#EXTINF:') === 0) {
                var attrText = line.substring(line.indexOf(':') + 1);
                var comma = attrText.indexOf(',');
                var attrPart = comma === -1 ? '' : attrText.substring(0, comma);
                var name = comma === -1 ? '' : attrText.substring(comma + 1).trim();
                var attrs = {};
                var re = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
                var m;
                while ((m = re.exec(attrPart)) !== null) {
                    var key = m[1].toLowerCase().replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
                    attrs[key] = m[2];
                }
                cur = {
                    name: name || attrs.tvgName || attrs.tvgId || 'Unknown channel',
                    tvgId: attrs.tvgId || '',
                    logo: attrs.tvgLogo || '',
                    group: attrs.groupTitle || '',
                    opts: []
                };
                continue;
            }
            if (line.indexOf('#EXTVLCOPT') === 0) {
                if (cur) cur.opts.push(line.substring(line.indexOf(':') + 1).trim());
                continue;
            }
            if (line.charAt(0) === '#') continue;
            var url = line;
            if (!/^https?:\/\//i.test(url)) continue;
            var key = (cur ? cur.tvgId : '') + '|' + url;
            if (seen[key]) continue;
            seen[key] = true;
            out.push({
                name: cur ? cur.name : 'Unknown channel',
                tvgId: cur ? cur.tvgId : '',
                logo: cur ? cur.logo : '',
                group: cur ? cur.group : '',
                opts: cur ? cur.opts : [],
                url: url
            });
        }
        return out;
    }

    function groups(channels) {
        var seen = {};
        var out = [];
        (channels || []).forEach(function (channel) {
            var name = String((channel && channel.group) || '').trim();
            if (!name || seen[name]) return;
            seen[name] = true;
            out.push(name);
        });
        return out.sort(function (a, b) { return a.localeCompare(b); });
    }

    var api = { parseM3U: parseM3U, groups: groups };
    if (typeof window !== 'undefined') window.TvPlaylist = api;
    if (typeof globalThis !== 'undefined') globalThis.TvPlaylist = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
