// TV Channels Page JavaScript
document.addEventListener('DOMContentLoaded', function() {
    // Configured TV sources: IPTV-org keeps its three preset tabs; custom M3U
    // sources render channel groups from the playlist instead.
    var tvSources = (typeof SourceConfig !== 'undefined' && SourceConfig.getActiveTvSources)
        ? SourceConfig.getActiveTvSources()
        : [];
    var currentTvSource = null;
    var sourceChannels = [];
    var sourceChannelCache = {};

    function setPresetTabsVisible(visible) {
        var nav = document.querySelector('.tab-nav');
        if (nav) nav.style.display = visible ? '' : 'none';
        ['countries', 'languages', 'category'].forEach(function(id) {
            var tab = document.getElementById(id);
            if (tab) tab.style.display = visible ? '' : 'none';
        });
        var source = document.getElementById('source');
        if (source) source.style.display = visible ? 'none' : '';
    }

    function updateSourceGroupArrows() {
        var nav = document.getElementById('sourceTabs');
        var prev = document.getElementById('sourceGroupPrev');
        var next = document.getElementById('sourceGroupNext');
        if (!nav || !prev || !next) return;
        var max = Math.max(0, nav.scrollWidth - nav.clientWidth);
        var overflowing = max > 1;
        prev.hidden = !overflowing || nav.scrollLeft <= 1;
        next.hidden = !overflowing || nav.scrollLeft >= max - 1;
    }

    function scrollSourceGroups(direction) {
        var nav = document.getElementById('sourceTabs');
        if (!nav) return;
        var amount = Math.max(120, Math.round(nav.clientWidth * 0.8));
        if (typeof nav.scrollBy === 'function') {
            try {
                nav.scrollBy({ left: direction * amount, behavior: 'smooth' });
                return;
            } catch (e) { /* older browsers: fall back to scrollLeft */ }
        }
        nav.scrollLeft += direction * amount;
        updateSourceGroupArrows();
    }

    function initSourceGroupStrip() {
        var nav = document.getElementById('sourceTabs');
        var prev = document.getElementById('sourceGroupPrev');
        var next = document.getElementById('sourceGroupNext');
        if (!nav || !prev || !next) return;
        nav.addEventListener('scroll', updateSourceGroupArrows, { passive: true });
        prev.addEventListener('click', function() { scrollSourceGroups(-1); });
        next.addEventListener('click', function() { scrollSourceGroups(1); });
        window.addEventListener('resize', updateSourceGroupArrows);
    }

    function renderSourceGroups(groups) {
        var nav = document.getElementById('sourceTabs');
        if (!nav) return;
        var labels = [''].concat(groups || []);
        nav.innerHTML = labels.map(function(group, index) {
            var label = group || (typeof ewtvT === 'function' ? ewtvT('tv_source_all') : 'All channels');
            var playParams = new URLSearchParams({
                type: 'source', key: currentTvSource.id, title: currentTvSource.name
            });
            if (group) playParams.set('group', group);
            var playHref = '../catalogues/tvplay.html?' + playParams.toString();
            var playAll = typeof ewtvT === 'function' ? ewtvT('tv_play_all') : 'Play all channels';
            var playGroup = typeof ewtvT === 'function' ? ewtvT('tv_play_group') : 'Play all channels in {group}';
            playGroup = playGroup.replace('{group}', group || currentTvSource.name);
            return '<button type="button" class="source-group-btn' + (index === 0 ? ' active' : '') +
                '" data-group="' + escapeHtml(group) + '">' + escapeHtml(label) + '</button>' +
                '<a class="source-group-play" href="' + escapeHtml(playHref) +
                '" title="' + escapeHtml(playGroup) +
                '" aria-label="' + escapeHtml(playAll) + '"><i class="fas fa-play"></i></a>';
        }).join('');
        nav.querySelectorAll('.source-group-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                nav.querySelectorAll('.source-group-btn').forEach(function(b) { b.classList.remove('active'); });
                btn.classList.add('active');
                renderSourceChannels(btn.getAttribute('data-group') || '');
            });
        });
        nav.scrollLeft = 0;
        updateSourceGroupArrows();
    }

    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
            var targetTab = this.getAttribute('data-tab');
            
            // Toggle tab button state
            document.querySelectorAll('.tab-btn').forEach(function(b) {
                b.classList.remove('active');
            });
            this.classList.add('active');
            
            // Switch the content area
            document.querySelectorAll('.tab-content').forEach(function(content) {
                content.classList.remove('active');
            });
            document.getElementById(targetTab).classList.add('active');
            
            // Re-apply the current search term to the newly shown tab
            var activeSearch = document.getElementById('searchInput');
            if (activeSearch && activeSearch.value.trim()) {
                activeSearch.dispatchEvent(new Event('input'));
            }
        });
    });
    
    // Search
    var searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            var searchTerm = this.value.toLowerCase();
            var activeTab = document.querySelector('.tab-content.active');
            
            if (activeTab) {
                activeTab.querySelectorAll('.item-card').forEach(function(card) {
                    var text = card.querySelector('a').textContent.toLowerCase();
                    if (text.indexOf(searchTerm) > -1) {
                        card.style.display = '';
                    } else {
                        card.style.display = 'none';
                    }
                });
            }
        });
    }
    
    // Back button
    var backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }
    
    // Card click navigation - using event delegation
    document.addEventListener('click', function(e) {
        var card = e.target.closest('.item-card');
        if (card) {
            // If the clicked element is the <a> tag itself, let it navigate naturally
            if (e.target.tagName === 'A') {
                return;
            }
            var link = card.querySelector('a');
            if (link && link.getAttribute('href')) {
                window.location.href = link.getAttribute('href');
            }
        }
    });
    
    // Dynamically load the Countries list
    function loadCountries() {
        fetch('https://iptv-org.github.io/api/countries.json')
            .then(function(response) {
                return response.json();
            })
            .then(function(data) {
                var grid = document.getElementById('countries-grid');
                grid.innerHTML = '';
                // Sort by name
                data.sort(function(a, b) {
                    return a.name.localeCompare(b.name);
                });
                data.forEach(function(country) {
                    var code = country.code.toLowerCase();
                    var name = country.name;
                    var flag = country.flag;
                    var link = '../catalogues/tvplay.html?type=countries&key=' + code + '&title=' + encodeURIComponent(name);
                    var card = document.createElement('div');
                    card.className = 'item-card';
                    card.innerHTML = '<span class="flag-icon">' + escapeHtml(flag) + '</span><a href="' + link + '">' + escapeHtml(name) + '</a>';
                    grid.appendChild(card);
                });
            })
            .catch(function() {
                document.getElementById('countries-grid').innerHTML = '<div class="no-results"><i class="fas fa-exclamation-triangle"></i><p>Failed to load countries list</p></div>';
            });
    }
    
    // Dynamically load the Languages list
    function loadLanguages() {
        fetch('https://iptv-org.github.io/api/languages.json')
            .then(function(response) {
                return response.json();
            })
            .then(function(data) {
                var grid = document.getElementById('languages-grid');
                grid.innerHTML = '';
                // Sort by name
                data.sort(function(a, b) {
                    return a.name.localeCompare(b.name);
                });
                data.forEach(function(lang) {
                    var code = lang.code;
                    var name = lang.name;
                    var link = '../catalogues/tvplay.html?type=languages&key=' + code + '&title=' + encodeURIComponent(name);
                    var card = document.createElement('div');
                    card.className = 'item-card';
                    card.innerHTML = '<i class="fas fa-comments card-icon"></i><a href="' + link + '">' + escapeHtml(name) + '</a>';
                    grid.appendChild(card);
                });
            })
            .catch(function() {
                document.getElementById('languages-grid').innerHTML = '<div class="no-results"><i class="fas fa-exclamation-triangle"></i><p>Failed to load languages list</p></div>';
            });
    }
    
    // Dynamically load the Categories list
    function loadCategories() {
        fetch('https://iptv-org.github.io/api/categories.json')
            .then(function(response) {
                return response.json();
            })
            .then(function(data) {
                var grid = document.getElementById('category-grid');
                grid.innerHTML = '';
                // Sort by name
                data.sort(function(a, b) {
                    return a.name.localeCompare(b.name);
                });
                // Category icon mapping
                var iconMap = {
                    'animation': 'fa-film',
                    'auto': 'fa-car',
                    'business': 'fa-briefcase',
                    'classic': 'fa-clock',
                    'comedy': 'fa-laugh',
                    'cooking': 'fa-utensils',
                    'culture': 'fa-palette',
                    'documentary': 'fa-book',
                    'education': 'fa-graduation-cap',
                    'entertainment': 'fa-theater-masks',
                    'family': 'fa-users',
                    'general': 'fa-tv',
                    'interactive': 'fa-gamepad',
                    'kids': 'fa-child',
                    'legislative': 'fa-landmark',
                    'lifestyle': 'fa-heart',
                    'movies': 'fa-film',
                    'music': 'fa-music',
                    'news': 'fa-newspaper',
                    'outdoor': 'fa-tree',
                    'relax': 'fa-spa',
                    'religious': 'fa-church',
                    'science': 'fa-flask',
                    'series': 'fa-play-circle',
                    'shopping': 'fa-shopping-cart',
                    'sports': 'fa-futbol',
                    'tech': 'fa-microchip',
                    'travel': 'fa-plane',
                    'weather': 'fa-cloud-sun',
                    'undefined': 'fa-ellipsis-h'
                };
                data.forEach(function(cat) {
                    var id = cat.id;
                    var name = cat.name;
                    var icon = iconMap[id] || 'fa-folder';
                    var link = '../catalogues/tvplay.html?type=categories&key=' + id + '&title=' + encodeURIComponent(name);
                    var card = document.createElement('div');
                    card.className = 'item-card';
                    card.setAttribute('data-category', id);
                    card.innerHTML = '<i class="fas ' + icon + ' card-icon"></i><a href="' + link + '">' + escapeHtml(name) + '</a>';
                    grid.appendChild(card);
                });
            })
            .catch(function() {
                document.getElementById('category-grid').innerHTML = '<div class="no-results"><i class="fas fa-exclamation-triangle"></i><p>Failed to load categories list</p></div>';
            });
    }
    
    function renderSourceChannels(group) {
        var grid = document.getElementById('source-grid');
        if (!grid) return;
        var list = sourceChannels.filter(function(channel) {
            return !group || String(channel.group || '') === group;
        });
        if (!list.length) {
            grid.innerHTML = '<div class="no-results"><i class="fas fa-exclamation-triangle"></i><p>No channels found</p></div>';
            return;
        }
        grid.innerHTML = list.map(function(channel) {
            var params = new URLSearchParams({
                type: 'source', key: currentTvSource.id, group: group || '',
                channel: channel.url, title: currentTvSource.name
            });
            var href = '../catalogues/tvplay.html?' + params.toString();
            var icon = channel.logo
                ? '<img src="' + escapeHtml(channel.logo) + '" alt="" onerror="this.style.display=\'none\'">'
                : '<i class="fas fa-tv card-icon"></i>';
            return '<div class="item-card">' + icon +
                '<a href="' + href + '">' + escapeHtml(channel.name) + '</a></div>';
        }).join('');
        var search = document.getElementById('searchInput');
        if (search && search.value.trim()) search.dispatchEvent(new Event('input'));
    }

    function applySourceChannels(channels) {
        sourceChannels = channels;
        var groups = (typeof TvPlaylist !== 'undefined' && TvPlaylist.groups)
            ? TvPlaylist.groups(channels) : [];
        renderSourceGroups(groups);
        renderSourceChannels('');
    }

    function loadSourceChannels(source) {
        var grid = document.getElementById('source-grid');
        if (sourceChannelCache[source.id]) {
            applySourceChannels(sourceChannelCache[source.id]);
            return;
        }
        if (grid) grid.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner"></i></div>';
        var fetchText = (typeof fetchWithProxy === 'function')
            ? function(u) { return fetchWithProxy(u); }
            : function(u) { return fetch(u).then(function(r) { return r.text(); }); };
        fetchText(source.url).then(function(text) {
            var parsed = (typeof TvPlaylist !== 'undefined' && TvPlaylist.parseM3U)
                ? TvPlaylist.parseM3U(text) : [];
            sourceChannelCache[source.id] = parsed;
            applySourceChannels(parsed);
        }).catch(function() {
            if (grid) grid.innerHTML = '<div class="no-results"><i class="fas fa-exclamation-triangle"></i><p>Failed to load TV source</p></div>';
        });
    }

    function selectTvSource(id) {
        var source = tvSources.filter(function(s) { return String(s.id) === String(id); })[0] || tvSources[0];
        if (!source) return;
        currentTvSource = source;
        try { window.localStorage.setItem('tv-source', String(source.id)); } catch (e) { /* best effort */ }
        ['countries', 'languages', 'category', 'source'].forEach(function(name) {
            var el = document.getElementById(name);
            if (el) el.classList.remove('active');
        });
        if (source.custom) {
            setPresetTabsVisible(false);
            var sourceTab = document.getElementById('source');
            if (sourceTab) sourceTab.classList.add('active');
            loadSourceChannels(source);
        } else {
            setPresetTabsVisible(true);
            var countries = document.getElementById('countries');
            if (countries) countries.classList.add('active');
        }
    }

    function initTvSourceSelect() {
        var select = document.getElementById('tvSourceSelect');
        if (!select) return;
        select.innerHTML = tvSources.length
            ? tvSources.map(function(source) {
                return '<option value="' + escapeHtml(source.id) + '">' + escapeHtml(source.name) + '</option>';
              }).join('')
            : '<option value="">No TV sources configured</option>';
        var saved = null;
        try { saved = window.localStorage.getItem('tv-source'); } catch (e) { /* default below */ }
        var initial = tvSources.filter(function(s) { return String(s.id) === String(saved); })[0];
        select.value = initial ? initial.id : (tvSources[0] ? tvSources[0].id : '');
        select.addEventListener('change', function() { selectTvSource(this.value); });
        if (tvSources.length) selectTvSource(select.value);
        else setPresetTabsVisible(false);
    }

    initSourceGroupStrip();
    initTvSourceSelect();


    // Fetch data on page load
    loadCountries();
    loadLanguages();
    loadCategories();
});
