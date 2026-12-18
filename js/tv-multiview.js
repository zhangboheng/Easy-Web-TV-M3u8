// TV Multi-view grid controller.
// Each tile owns its Video.js instance; an error or EOF on one tile never
// touches the single-channel player or the global failover state.

(function () {
    'use strict';

    const LAYOUTS = {
        '1': [1, 1],
        '2': [1, 2],
        '3': [1, 3],
        '4': [2, 2],
        '6': [2, 3],
        '9': [3, 3]
    };

    let grid = null;
    let tiles = [];
    let channels = [];
    let sourceLabel = '';
    let activeIndex = -1;

    function hostContainer() {
        return document.querySelector('.video-container');
    }

    function ensureGrid() {
        if (grid && grid.parentNode) return grid;
        const host = hostContainer();
        if (!host) return null;
        grid = document.getElementById('videoGrid');
        if (!grid) {
            grid = document.createElement('div');
            grid.id = 'videoGrid';
            grid.style.cssText = 'position:absolute;inset:80px 20px 20px 20px;display:grid;gap:3px;background:#000;z-index:10;';
            host.appendChild(grid);
        }
        return grid;
    }

    function tr(key) {
        return (typeof window.pt === 'function') ? window.pt(key) : key;
    }

    function showStatus(index, key) {
        const tile = tiles[index];
        if (!tile || !tile.status) return;
        tile.statusKey = key || '';
        const text = key ? tr(key) : '';
        tile.status.textContent = text;
        tile.status.style.display = text ? 'block' : 'none';
    }

    function updateLabel(index) {
        const tile = tiles[index];
        if (!tile || !tile.label) return;
        const ch = channels[tile.channelIndex];
        tile.label.textContent = ch
            ? (sourceLabel ? sourceLabel + ' · ' : '') + (ch.name || tr('mv_channel'))
            : ((sourceLabel ? sourceLabel + ' · ' : '') + tr('mv_empty_tile'));
    }

    function playTile(index) {
        const tile = tiles[index];
        if (!tile || !tile.player) return;
        const ch = channels[tile.channelIndex];
        if (!ch || !ch.url) {
            showStatus(index, 'mv_no_channel');
            return;
        }
        showStatus(index, '');
        tile.player.muted(true);
        tile.player.src(ch.url);
        const attempt = tile.player.play();
        if (attempt && typeof attempt.catch === 'function') {
            attempt.catch(function () { /* muted autoplay is allowed; unmuted may need a tap */ });
        }
        updateLabel(index);
    }

    function createTile(index) {
        const wrap = document.createElement('div');
        wrap.className = 'mv-tile';
        wrap.setAttribute('data-mv-index', String(index));

        const video = document.createElement('video-js');
        video.id = 'mvVideo' + index;
        video.className = 'video-js vjs-default-skin';
        video.setAttribute('playsinline', '');
        wrap.appendChild(video);

        const label = document.createElement('button');
        label.type = 'button';
        label.className = 'mv-tile-label';
        wrap.appendChild(label);

        const status = document.createElement('div');
        status.className = 'mv-tile-status';
        status.style.display = 'none';
        wrap.appendChild(status);

        wrap.addEventListener('click', function () { selectTile(index, true); });

        const player = videojs(video, {
            controls: false,
            autoplay: true,
            muted: true,
            preload: 'auto',
            fluid: false,
            responsive: false
        });

        player.on('error', function () {
            // Isolated: only this tile reports the failure. No global
            // markChannelFailed() / tryNextChannel() call from here.
            showStatus(index, 'mv_stream_error');
        });
        player.on('ended', function () {
            showStatus(index, 'mv_stream_ended');
        });

        return { el: wrap, player: player, label: label, status: status,
                 channelIndex: -1, statusKey: '' };
    }

    function clearGrid() {
        tiles.forEach(function (tile) {
            if (!tile) return;
            try { if (tile.player) tile.player.dispose(); } catch (e) { /* already gone */ }
            if (tile.el && tile.el.parentNode) tile.el.parentNode.removeChild(tile.el);
        });
        tiles = [];
    }

    function setLayout(value, list, label) {
        const key = String(value);
        if (!LAYOUTS[key]) return false;
        const host = ensureGrid();
        if (!host) return false;

        clearGrid();
        channels = Array.isArray(list) ? list : [];
        sourceLabel = label || '';

        const dims = LAYOUTS[key];
        const rows = dims[0];
        const cols = dims[1];
        host.style.gridTemplateRows = 'repeat(' + rows + ', 1fr)';
        host.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
        host.style.display = 'grid';

        for (let i = 0; i < rows * cols; i++) {
            const tile = createTile(i);
            tiles.push(tile);
            tile.channelIndex = i < channels.length ? i : -1;
            host.appendChild(tile.el);
            updateLabel(i);
        }

        activeIndex = 0;
        tiles.forEach(function (tile, i) { if (tile.channelIndex >= 0) playTile(i); });
        selectTile(0, false);
        return true;
    }

    function selectTile(index, unmute) {
        if (!tiles[index]) return false;
        activeIndex = index;
        tiles.forEach(function (tile, i) {
            if (!tile || !tile.player) return;
            tile.player.muted(unmute ? i !== index : true);
            tile.el.classList.toggle('mv-active', i === index);
        });
        return true;
    }

    function activeTile() {
        const tile = tiles[activeIndex];
        if (!tile) return null;
        return { tileIndex: activeIndex, channelIndex: tile.channelIndex };
    }

    function replaceTileChannel(tileIndex, channelIndex) {
        const tile = tiles[tileIndex];
        if (!tile || channelIndex < 0 || channelIndex >= channels.length) return false;
        tile.channelIndex = channelIndex;
        playTile(tileIndex);
        return true;
    }

    function refreshLabels() {
        const labelEl = document.getElementById('categoryTitle');
        if (labelEl) sourceLabel = labelEl.textContent || '';
        tiles.forEach(function (tile, i) {
            updateLabel(i);
            if (tile && tile.statusKey) showStatus(i, tile.statusKey);
        });
    }

    // Background M3U refresh updates the channel list without rebuilding tiles
    // (which would interrupt the stream currently playing in each tile).
    function updateChannels(list) {
        if (!Array.isArray(list)) return false;
        channels = list;
        tiles.forEach(function (tile, i) {
            if (tile && tile.channelIndex >= list.length) tile.channelIndex = -1;
            updateLabel(i);
        });
        return true;
    }

    window.addEventListener('ewtv-languagechange', refreshLabels);

    function dispose() {
        clearGrid();
        channels = [];
        sourceLabel = '';
        activeIndex = -1;
        if (grid && grid.parentNode) grid.parentNode.removeChild(grid);
        grid = null;
    }

    window.TvMultiview = {
        setLayout: setLayout,
        selectTile: selectTile,
        activeTile: activeTile,
        replaceTileChannel: replaceTileChannel,
        updateChannels: updateChannels,
        dispose: dispose
    };
})();
