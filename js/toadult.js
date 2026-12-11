// Source ID to URL mapping for Porn sources
// Native JavaScript (No jQuery)

var pornSources = {
    'slapibf': { url: 'https://slapibf.com/api.php/provide/vod/at/json', name: '森林资源站' },
    'lbapi9': { url: 'https://lbapi9.com/api.php/provide/vod/at/json', name: '乐播资源站' },
    '155api': { url: 'https://155api.com/api.php/provide/vod/at/json', name: '155资源站' },
    'apilsbzy2': { url: 'https://apilsbzy2.com/api.php/provide/vod/at/json', name: '老色逼' },
    'nxx': { url: 'https://naixxzy.com/api.php/provide/vod/at/json', name: '奶昔资源站' },
    'sk': { url: 'https://aosikazy.com/api.php/provide/vod/at/json', name: '艾欧资源站' },
    'ck': { url: 'https://ckzy.me/api.php/provide/vod/at/json', name: 'CK资源站' },
    'cj': { url: 'http://chujia.cc/api.php/provide/vod/at/json', name: '初见资源站' }
};

// CORS proxy + failover now live in ../js/apiproxy.js (fetchWithProxy)

var currentLink = '';
var currentCategory = '';
var pageNum = 1;
var isLoading = false;
var isSearchMode = false;
var reqToken = 0;
var noMoreData = false;

// Shared-dictionary accessor for dynamic UI copy. API/media values stay untouched.
function at(key) {
    return (typeof ewtvT === 'function') ? ewtvT(key) : key;
}

// Initialize source select from localStorage
function initSourceSelect() {
    var savedSources = localStorage.getItem('porn');
    var sourceSelect = document.getElementById('sourceSelect');
    
    // Clear existing options
    sourceSelect.innerHTML = '';

    // Built-in order follows the user's drag order in Settings > Source Control.
    var orderedIds = Object.keys(pornSources);
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getBuiltins) {
        var savedOrder = SourceConfig.getBuiltins('porn').map(function(s) { return s.id; });
        var aligned = savedOrder.filter(function(id) { return !!pornSources[id]; });
        Object.keys(pornSources).forEach(function(id) {
            if (aligned.indexOf(id) === -1) aligned.push(id);
        });
        if (aligned.length) orderedIds = aligned;
    }

    if (savedSources) {
        // Parse saved sources
        var sourceIds = savedSources.split(',');
        var hasValidSource = false;
        
        // Add only saved sources, in the configured built-in order
        orderedIds.forEach(function(id) {
            if (sourceIds.indexOf(id) !== -1 && pornSources[id]) {
                var option = document.createElement('option');
                option.value = pornSources[id].url;
                option.textContent = pornSources[id].name;
                sourceSelect.appendChild(option);
                hasValidSource = true;
            }
        });
        
        // If no valid sources found, add all sources
        if (!hasValidSource) {
            orderedIds.forEach(function(id) {
                var option = document.createElement('option');
                option.value = pornSources[id].url;
                option.textContent = pornSources[id].name;
                sourceSelect.appendChild(option);
            });
        }
    } else {
        // No saved settings, add all sources
        orderedIds.forEach(function(id) {
            var option = document.createElement('option');
            option.value = pornSources[id].url;
            option.textContent = pornSources[id].name;
            sourceSelect.appendChild(option);
        });
    }
    
    // Custom sources added in Settings > Source Control (Apple CMS vod APIs).
    if (typeof SourceConfig !== 'undefined' && SourceConfig.getEnabled) {
        SourceConfig.getEnabled('porn').forEach(function(src) {
            var option = document.createElement('option');
            option.value = src.url;
            option.textContent = src.name || at('adult_custom_source');
            sourceSelect.appendChild(option);
        });
    }

    // Rule-driven adult sources (Settings → Rule Sources, kind=adult).
    if (typeof RuleSources !== 'undefined' && RuleSources.getEnabled) {
        RuleSources.getEnabled('adult').forEach(function(rule) {
            var option = document.createElement('option');
            option.value = 'rule:' + rule.id;
            option.textContent = (rule.name || rule.id) + ' (Rule)';
            sourceSelect.appendChild(option);
        });
    }
}

document.addEventListener('DOMContentLoaded', function() {
    // Initialize source select from localStorage
    initSourceSelect();
    
    // Initialize
    selectSource(document.getElementById('sourceSelect').value);
    
    // Back button
    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../index.html';
    });
    
    // Toggle sidebar
    function toggleSidebar() {
        var sidebar = document.getElementById('sidebar');
        var mainContent = document.getElementById('mainContent');
        
        if (window.innerWidth <= 768) {
            sidebar.classList.toggle('show-mobile');
        } else {
            sidebar.classList.toggle('collapsed');
            if (mainContent) mainContent.classList.toggle('expanded');
        }
    }
    
    document.getElementById('toggleSidebar').addEventListener('click', toggleSidebar);
    document.getElementById('menuBtn').addEventListener('click', toggleSidebar);
    
    // Source select change
    document.getElementById('sourceSelect').addEventListener('change', function() {
        selectSource(this.value);
    });
    
    // Search
    document.getElementById('searchInput').addEventListener('keyup', function(e) {
        if (e.key === 'Enter') {
            var searchTerm = this.value.trim();
            
            if (searchTerm) {
                currentCategory = '';
                pageNum = 1;
                isSearchMode = true;
                // Clear category selection
                document.querySelectorAll('.category-item').forEach(function(el) {
                    el.classList.remove('active');
                });
                // Show loading state
                var mainContent = document.getElementById('mainContent');
                if (mainContent) {
                    var existingLoading = mainContent.querySelector('.loading-state');
                    if (existingLoading) existingLoading.remove();
                    document.getElementById('contentGrid').style.display = 'none';
                    var loadingDiv = document.createElement('div');
                    loadingDiv.className = 'loading-state search-loading';
                    loadingDiv.innerHTML = '<i class="fas fa-spinner"></i><span data-i18n="tc_searching">' + at('tc_searching') + '</span>';
                    mainContent.insertBefore(loadingDiv, mainContent.firstChild);
                }
                var token = beginContext();
                var rule = currentRuleSource();
                if (rule) {
                    loadRuleVideos(rule, '', 1, token);
                } else {
                    searchVideos(currentLink, searchTerm, 1, token);
                }
            } else {
                isSearchMode = false;
                var token = beginContext();
                var rule2 = currentRuleSource();
                if (rule2) {
                    loadRuleVideos(rule2, currentCategory, 1, token);
                } else {
                    loadVideos(currentLink, currentCategory, 1, token);
                }
            }
        }
    });
    
    // Infinite scroll on content area
    document.getElementById('contentArea').addEventListener('scroll', function() {
        var scrollTop = this.scrollTop;
        var scrollHeight = this.scrollHeight;
        var clientHeight = this.clientHeight;
        
        if (scrollTop + clientHeight >= scrollHeight - 100 && !isLoading && !noMoreData) {
            pageNum++;
            var rule = currentRuleSource();
            if (rule) {
                loadRuleVideos(rule, currentCategory, pageNum, reqToken);
            } else if (isSearchMode) {
                var searchTerm = document.getElementById('searchInput').value.trim();
                if (searchTerm) {
                    searchVideos(currentLink, searchTerm, pageNum, reqToken);
                }
            } else {
                loadVideos(currentLink, currentCategory, pageNum, reqToken);
            }
        }
    });
    
    // When the window is resized (e.g. wider screen), content that previously
    // filled the viewport may now fit entirely, so re-check auto load
    var resizeTimer = null;
    window.addEventListener('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(checkAutoLoad, 200);
    });
});

// Auto load more when content does not fill the visible area
// (e.g. very wide screens where the first page fits entirely without scrolling,
// so the scroll event never fires and infinite scroll would never trigger)
function checkAutoLoad() {
    if (noMoreData || isLoading) return;
    
    var contentArea = document.getElementById('contentArea');
    var contentGrid = document.getElementById('contentGrid');
    if (!contentArea || !contentGrid) return;
    
    // Skip while a search loading state is showing (grid is hidden)
    if (contentGrid.style.display === 'none') return;
    
    if (contentArea.scrollHeight <= contentArea.clientHeight + 100) {
        pageNum++;
        if (isSearchMode) {
            var searchTerm = document.getElementById('searchInput').value.trim();
            if (searchTerm) {
                searchVideos(currentLink, searchTerm, pageNum, reqToken);
            }
        } else {
            loadVideos(currentLink, currentCategory, pageNum, reqToken);
        }
    }
}

// Build API URL with proper format
function buildApiUrl(link, action, params) {
    // Handle URLs that already end with .php (no trailing slash needed)
    var baseUrl;
    if (link.endsWith('.php')) {
        baseUrl = link;
    } else {
        // Ensure URL ends with / before adding query params
        baseUrl = link.endsWith('/') ? link : link + '/';
    }
    var url = baseUrl + '?ac=' + action;
    
    if (params) {
        for (var key in params) {
            if (params[key]) {
                url += '&' + key + '=' + encodeURIComponent(params[key]);
            }
        }
    }
    
    // Return the raw API URL; proxy + failover handled by fetchWithProxy().
    return url;
}

// Rule source helpers: `rule:<id>` entries are config-driven HTML sources.
function currentRuleSource() {
    if (!currentLink || currentLink.indexOf('rule:') !== 0 || typeof RuleSources === 'undefined') return null;
    return RuleSources.get(currentLink.slice(5));
}

function ruleSourceUrl(rule, category) {
    var found = (rule.categories || []).find(function(item) { return item.id === category; });
    return (found && found.url) || (rule.pages && rule.pages.list && rule.pages.list.url) || '';
}

function renderRuleCategories(rule, token) {
    var categoryList = document.getElementById('categoryList');
    categoryList.innerHTML = '';

    var cats = Array.isArray(rule.categories) && rule.categories.length
        ? rule.categories
        : [{ id: '', name: at('tc_latest') || 'Latest' }];

    cats.forEach(function(cat, index) {
        var catItem = document.createElement('div');
        catItem.className = 'category-item' + (index === 0 ? ' active' : '');
        catItem.dataset.id = cat.id || '';
        catItem.innerHTML = '<i class="fas ' + (index === 0 ? 'fa-clock' : 'fa-folder') + '"></i><span>' + escapeHtml(String(cat.name || cat.id || '')) + '</span>';
        categoryList.appendChild(catItem);
    });

    document.querySelectorAll('.category-item').forEach(function(item) {
        item.addEventListener('click', function() {
            document.querySelectorAll('.category-item').forEach(function(el) { el.classList.remove('active'); });
            this.classList.add('active');
            var t = beginContext();
            currentCategory = this.dataset.id || '';
            pageNum = 1;
            isSearchMode = false;
            document.getElementById('searchInput').value = '';
            loadRuleVideos(rule, currentCategory, 1, t);
        });
    });
}

function loadRuleCategories(rule, token) {
    if (token !== reqToken) return;
    renderRuleCategories(rule, token);
}

function loadRuleVideos(rule, category, page, token) {
    if (isLoading) return;
    isLoading = true;
    if ((page || 1) === 1) noMoreData = false;

    if (page > 1) {
        document.getElementById('loadMoreIndicator').style.display = '';
    }

    if (page === 1) {
        document.getElementById('contentGrid').innerHTML = `
            <div class="loading-state">
                <i class="fas fa-spinner"></i>
                <span data-i18n="tc_loading_videos">${at('tc_loading_videos')}</span>
            </div>
        `;
        document.getElementById('contentGrid').style.display = '';
    }

    if (typeof RuleEngine === 'undefined') {
        document.getElementById('contentGrid').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Rule engine unavailable</p>
            </div>
        `;
        document.getElementById('loadMoreIndicator').style.display = 'none';
        isLoading = false;
        return;
    }

    var keyword = document.getElementById('searchInput').value || '';
    var request;
    if (keyword && rule.pages && rule.pages.search) {
        // Search is its own page rule: keep its url, fields and request headers.
        request = RuleEngine.search(rule, {
            page: page || 1,
            keyword: keyword,
            idCode: category || ''
        });
    } else {
        request = RuleEngine.list(rule, {
            sourceUrl: ruleSourceUrl(rule, category),
            page: page || 1,
            idCode: category || ''
        });
    }

    request.then(function(items) {
        if (token !== reqToken) return;
        if (page === 1) {
            document.getElementById('contentGrid').innerHTML = '';
        }

        if (!items || items.length === 0) {
            noMoreData = true;
        }

        if ((!items || items.length === 0) && page === 1) {
            document.getElementById('contentGrid').innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-video-slash"></i>
                    <p data-i18n="tc_no_videos">${at('tc_no_videos')}</p>
                </div>
            `;
        } else {
            renderRuleVideos(rule, items || [], page === 1);
        }

        document.getElementById('loadMoreIndicator').style.display = 'none';
        isLoading = false;
        checkAutoLoad();
    }).catch(function(err) {
        if (token !== reqToken) return;
        if (page === 1) {
            document.getElementById('contentGrid').innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p data-i18n="tc_fail_videos">${at('tc_fail_videos')}</p>
                </div>
            `;
        }
        document.getElementById('loadMoreIndicator').style.display = 'none';
        isLoading = false;
        console.error('[RuleSources] adult list failed', err);
    });
}

function renderRuleVideos(rule, videos, clear) {
    var contentGrid = document.getElementById('contentGrid');
    for (var i = 0; i < videos.length; i++) {
        var video = videos[i];
        var videoId = String(video.id || video.url || video.title || '');
        var videoName = video.title || video.name || videoId || 'Untitled';
        var videoPic = video.cover || video.image || '../images/noimage.jpeg';
        var videoType = rule.name || '';

        var playUrl = '../catalogues/adultplay.html?src=rule&id=' + encodeURIComponent(rule.id) +
            '&web=' + encodeURIComponent(videoId) +
            '&title=' + encodeURIComponent(videoName) +
            '&cover=' + encodeURIComponent(videoPic);

        var cardHtml = `
            <a href="${playUrl}" class="card-item">
                <img class="card-image" src="${escapeHtml(videoPic)}" alt="${escapeHtml(videoName)}" onerror="this.src='../images/noimage.jpeg'">
                <div class="card-overlay"></div>
                <div class="card-play-icon">
                    <i class="fas fa-play"></i>
                </div>
                <div class="card-info">
                    ${videoType ? `<span class="card-type">${escapeHtml(videoType)}</span>` : ''}
                    <h4 class="card-title">${escapeHtml(videoName)}</h4>
                </div>
            </a>
        `;
        contentGrid.insertAdjacentHTML('beforeend', cardHtml);
    }
}

// Begin a new UI context (source switch / category click / search):
// invalidate any in-flight requests and unblock the isLoading guard.
// The returned token must be threaded into loadCategories/loadVideos/searchVideos.
function beginContext() {
    reqToken++;
    isLoading = false;
    return reqToken;
}

// Switch data source atomically: category list + video list always reflect the same source.
function selectSource(link) {
    currentLink = link;
    currentCategory = '';
    pageNum = 1;
    isSearchMode = false;
    document.getElementById('searchInput').value = '';

    var token = beginContext();

    // Reset category list to a loading state so stale categories don't linger.
    document.getElementById('categoryList').innerHTML =
        '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p data-i18n="loading_text">' + at('loading_text') + '</p></div>';

    var rule = currentRuleSource();
    if (rule) {
        loadRuleCategories(rule, token);
        loadRuleVideos(rule, '', 1, token);
        return;
    }

    loadCategories(currentLink, token);
    loadVideos(currentLink, '', 1, token);
}

// Parse API response (handles both JSON and XML)
function parseApiResponse(data) {
    // If it's already an object, return it
    if (typeof data === 'object') {
        return data;
    }
    
    // Try to parse as JSON first
    try {
        return JSON.parse(data);
    } catch (e) {
        // Not JSON, try XML
    }
    
    // Try to parse as XML
    try {
        var parser = new DOMParser();
        var xmlDoc = parser.parseFromString(data, 'text/xml');
        var result = {};
        
        // Parse list page
        var listEl = xmlDoc.querySelector('list');
        result.page = parseInt(listEl ? listEl.getAttribute('page') || '1' : '1');
        result.pagecount = parseInt(listEl ? listEl.getAttribute('pagecount') || '0' : '0');
        result.recordcount = parseInt(listEl ? listEl.getAttribute('recordcount') || '0' : '0');
        
        // Parse class categories
        result.class = [];
        var classItems = xmlDoc.querySelectorAll('class > ty');
        classItems.forEach(function(item) {
            result.class.push({
                type_id: item.getAttribute('id'),
                type_name: item.textContent
            });
        });
        
        // Parse video list
        result.list = [];
        var videos = xmlDoc.querySelectorAll('video');
        videos.forEach(function(video) {
            var idEl = video.querySelector('id');
            var nameEl = video.querySelector('name');
            var picEl = video.querySelector('pic');
            var tidEl = video.querySelector('tid');
            var typeEl = video.querySelector('type');
            var noteEl = video.querySelector('note');
            
            result.list.push({
                vod_id: idEl ? idEl.textContent : '',
                vod_name: nameEl ? nameEl.textContent : '',
                vod_pic: picEl ? picEl.textContent : '../images/noimage.jpeg',
                type_id: tidEl ? tidEl.textContent : '',
                type_name: typeEl ? typeEl.textContent : '',
                vod_remarks: noteEl ? noteEl.textContent : ''
            });
        });
        
        return result;
    } catch (e) {
        console.error('Failed to parse response:', e);
        return null;
    }
}

// Load categories (use API class data if available, otherwise extract from video list)
function loadCategories(link, token) {
    var apiUrl = buildApiUrl(link, 'list', { pg: 1 });
    
    fetchWithProxy(apiUrl)
        .then(function(data) {
            if (token !== reqToken) return; // stale response from a previous source/context
            var parsedData = parseApiResponse(data);
            if (!parsedData) {
                document.getElementById('categoryList').innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p data-i18n="adult_parse_failed">${at('adult_parse_failed')}</p>
                    </div>
                `;
                return;
            }
            
            var categoryList = document.getElementById('categoryList');
            categoryList.innerHTML = '';
            
            // Add "Latest Update" category
            var latestCat = document.createElement('div');
            latestCat.className = 'category-item active';
            latestCat.dataset.id = '';
            latestCat.innerHTML = '<i class="fas fa-clock"></i><span data-i18n="tc_latest">' + at('tc_latest') + '</span>';
            categoryList.appendChild(latestCat);
            
            // Use class data from API if available
            var categories = parsedData.class || [];
            if (categories.length > 0) {
                // API returned class data
                for (var i = 0; i < categories.length; i++) {
                    var cat = categories[i];
                    var catId = cat.type_id;
                    var catName = cat.type_name;
                    if (catId && catName) {
                        var catItem = document.createElement('div');
                        catItem.className = 'category-item';
                        catItem.dataset.id = catId;
                        catItem.innerHTML = '<i class="fas fa-folder"></i><span>' + catName + '</span>';
                        categoryList.appendChild(catItem);
                    }
                }
            } else {
                // Fallback: extract unique categories from video list
                var categoryMap = {};
                var videos = parsedData.list || [];
                for (var i = 0; i < videos.length; i++) {
                    var video = videos[i];
                    var catId = video.type_id || video.tid;
                    var catName = video.type_name || video.type;
                    if (catId && catName && !categoryMap[catId]) {
                        categoryMap[catId] = catName;
                    }
                }
                
                // Add extracted categories
                for (var id in categoryMap) {
                    if (categoryMap.hasOwnProperty(id)) {
                        var catItem = document.createElement('div');
                        catItem.className = 'category-item';
                        catItem.dataset.id = id;
                        catItem.innerHTML = '<i class="fas fa-folder"></i><span>' + categoryMap[id] + '</span>';
                        categoryList.appendChild(catItem);
                    }
                }
            }
            
            // Click handler
            document.querySelectorAll('.category-item').forEach(function(item) {
                item.addEventListener('click', function() {
                    document.querySelectorAll('.category-item').forEach(function(el) {
                        el.classList.remove('active');
                    });
                    this.classList.add('active');
                    var token = beginContext();
                    currentCategory = this.dataset.id;
                    pageNum = 1;
                    isSearchMode = false;
                    document.getElementById('searchInput').value = '';
                    loadVideos(currentLink, currentCategory, 1, token);
                });
            });
        })
        .catch(function() {
            if (token !== reqToken) return; // stale response from a previous source/context
            document.getElementById('categoryList').innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p data-i18n="tc_fail_categories">${at('tc_fail_categories')}</p>
                </div>
            `;
        });
}

// Load videos
function loadVideos(link, category, page, token) {
    if (isLoading) return;
    isLoading = true;
    if ((page || 1) === 1) noMoreData = false;
    
    // Show load more indicator for pagination
    if (page > 1) {
        document.getElementById('loadMoreIndicator').style.display = '';
    }
    
    if (page === 1) {
        document.getElementById('contentGrid').innerHTML = `
            <div class="loading-state">
                <i class="fas fa-spinner"></i>
                <span data-i18n="tc_loading_videos">${at('tc_loading_videos')}</span>
            </div>
        `;
        document.getElementById('contentGrid').style.display = '';
    }
    
    var params = { pg: page };
    if (category) {
        params.t = category;
    }
    
    var apiUrl = buildApiUrl(link, 'videolist', params);
    
    fetchWithProxy(apiUrl)
        .then(function(data) {
            if (token !== reqToken) return; // stale response from a previous source/context
            var parsedData = parseApiResponse(data);
            if (!parsedData) {
                if (page === 1) {
                    document.getElementById('contentGrid').innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-exclamation-triangle"></i>
                            <p data-i18n="adult_parse_failed">${at('adult_parse_failed')}</p>
                        </div>
                    `;
                }
                document.getElementById('loadMoreIndicator').style.display = 'none';
                isLoading = false;
                return;
            }
            
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = '';
            }
            
            var videos = parsedData.list || [];
            
            if (videos.length === 0) {
                noMoreData = true;
            }
            
            if (videos.length === 0 && page === 1) {
                document.getElementById('contentGrid').innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-video-slash"></i>
                        <p data-i18n="tc_no_videos">${at('tc_no_videos')}</p>
                    </div>
                `;
            } else {
                renderVideos(videos, link, page === 1);
            }
            
            // Hide load more indicator
            document.getElementById('loadMoreIndicator').style.display = 'none';
            isLoading = false;
            checkAutoLoad();
        })
        .catch(function() {
            if (token !== reqToken) return; // stale response from a previous source/context
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p data-i18n="tc_fail_videos">${at('tc_fail_videos')}</p>
                    </div>
                `;
            }
            // Hide load more indicator
            document.getElementById('loadMoreIndicator').style.display = 'none';
            isLoading = false;
        });
}

// Search videos
function searchVideos(link, term, page, token) {
    if (isLoading && page === 1) return;
    if (page > 1 && isLoading) return;
    isLoading = true;
    if ((page || 1) === 1) noMoreData = false;
    
    // Show load more indicator for pagination
    if (page > 1) {
        document.getElementById('loadMoreIndicator').style.display = '';
    }
    
    var apiUrl = buildApiUrl(link, 'videolist', { wd: term, pg: page || 1 });
    
    fetchWithProxy(apiUrl)
        .then(function(data) {
            if (token !== reqToken) return; // stale response from a previous source/context
            // Remove loading state first
            var searchLoading = document.querySelector('.search-loading');
            if (searchLoading) searchLoading.remove();
            document.getElementById('contentGrid').style.display = '';
            
            var parsedData = parseApiResponse(data);
            if (!parsedData) {
                document.getElementById('contentGrid').innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p data-i18n="adult_parse_failed">${at('adult_parse_failed')}</p>
                    </div>
                `;
                document.getElementById('loadMoreIndicator').style.display = 'none';
                isLoading = false;
                return;
            }
            
            // Clear the grid for page 1
            if (page === 1) {
                var contentGrid = document.getElementById('contentGrid');
                contentGrid.classList.remove('has-results');
                contentGrid.innerHTML = '';
            }
            
            var videos = parsedData.list || [];
            
            if (videos.length === 0) {
                noMoreData = true;
            }
            
            if (videos.length === 0 && page === 1) {
                document.getElementById('contentGrid').innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-search"></i>
                        <p>No results found for "${term}"</p>
                    </div>
                `;
            } else if (videos.length > 0) {
                // Add has-results class to change positioning
                document.getElementById('contentGrid').classList.add('has-results');
                renderVideos(videos, link, page === 1);
            }
            
            // Hide load more indicator
            document.getElementById('loadMoreIndicator').style.display = 'none';
            isLoading = false;
            checkAutoLoad();
        })
        .catch(function() {
            if (token !== reqToken) return; // stale response from a previous source/context
            // Remove loading state on error too
            var searchLoading = document.querySelector('.search-loading');
            if (searchLoading) searchLoading.remove();
            document.getElementById('contentGrid').style.display = '';
            
            if (page === 1) {
                document.getElementById('contentGrid').innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p data-i18n="tc_search_failed">${at('tc_search_failed')}</p>
                    </div>
                `;
            }
            // Hide load more indicator
            document.getElementById('loadMoreIndicator').style.display = 'none';
            isLoading = false;
        });
}

// Filter ad text from category names
function filterTypeName(name) {
    if (!name) return name;
    return name.replace(/\\?">\* src=https?:\/\/[^\s<]+<\/script>/gi, '').trim();
}

// Render videos to grid
function renderVideos(videos, link, clear) {
    var contentGrid = document.getElementById('contentGrid');
    
    for (var i = 0; i < videos.length; i++) {
        var video = videos[i];
        var videoId = video.vod_id;
        var videoName = video.vod_name || '';
        var videoPic = video.vod_pic || '../images/noimage.jpeg';
        var videoType = filterTypeName(video.type_name) || '';
        
        var playUrl = '../catalogues/adultplay.html?web=' + encodeURIComponent(link) +
            '&tab=' + encodeURIComponent(videoId) +
            '&title=' + encodeURIComponent(videoName);
        
        var cardHtml = `
            <a href="${playUrl}" class="card-item">
                <img class="card-image" src="${escapeHtml(videoPic)}" alt="${escapeHtml(videoName)}" onerror="this.src='../images/noimage.jpeg'">
                <div class="card-overlay"></div>
                <div class="card-play-icon">
                    <i class="fas fa-play"></i>
                </div>
                <div class="card-info">
                    ${videoType ? `<span class="card-type">${escapeHtml(videoType)}</span>` : ''}
                    <h4 class="card-title">${escapeHtml(videoName)}</h4>
                </div>
            </a>
        `;
        contentGrid.insertAdjacentHTML('beforeend', cardHtml);
    }
}
