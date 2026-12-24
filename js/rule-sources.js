/**
 * User-defined rule sources, stored independently from SourceConfig.
 *
 * SourceConfig describes simple {id,name,url} endpoints (Apple CMS APIs,
 * YouTube RSS). A rule source is a small scraping configuration: page URLs,
 * item selectors and extractors. Keeping the two models separate avoids
 * breaking Save Sources / loadSavedSources, which still work on simple types.
 *
 * Plain global, matching the rest of the codebase. Node-friendly export for
 * scripts/checks/check-rule-sources.js.
 */
const RuleSources = {
    KEY: 'ewtv-rule-sources',
    KINDS: ['comic', 'novel', 'video', 'music', 'adult'],
    VERSION: 1,
    // Shipped rules. They show up in Settings → Rule Sources. Most stay
    // disabled until the user enables them; a built-in can opt into enabled
    // while the Sensitive Content gate still controls adult availability.
    BUILTIN_RULES: [
        {
            version: 1,
            id: 'ikunzy',
            name: 'ikun资源站',
            kind: 'video',
            baseUrl: 'https://kkzycdn.com:65',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&pg={page:1}',
                    item: 'body',
                    decode: 'applecms-vod',
                    fields: {
                        payload: { selector: 'this', function: 'text', trim: true }
                    }
                },
                detail: {
                    url: 'https://ikunzyapi.com/voddetail/{idCode}.html',
                    item: '.play-item.copy_text',
                    fields: {
                        title: { selector: 'this', function: 'text', regex: '^\\s*([^$\\r\\n]+)', replacement: '$1', trim: true },
                        id: { selector: 'span.hidden-xs', function: 'text', regex: 'bfikuncdn\\.com([^\\s]+\\.m3u8)', replacement: '$1', trim: true }
                    }
                },
                content: {
                    url: 'https://kkzycdn.com:65/{cidCode}',
                    item: 'body',
                    fields: {
                        url: { selector: 'this', function: 'text', regex: '\\/?\\/?([0-9]{8}\\/[^\\s]+\\.m3u8)', replacement: '$1', absoluteUrl: true, trim: true }
                    }
                },
                search: {
                    url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&wd={keyword}&pg={page:1}',
                    item: 'body',
                    decode: 'applecms-vod',
                    fields: {
                        payload: { selector: 'this', function: 'text', trim: true }
                    }
                }
            },
            categories: [
                { id: '11', name: '剧情片', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=11&pg={page:1}' },
                { id: '23', name: '国产剧', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=23&pg={page:1}' },
                { id: '26', name: '欧美剧', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=26&pg={page:1}' },
                { id: '28', name: '日本剧', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=28&pg={page:1}' },
                { id: '30', name: '泰国剧', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=30&pg={page:1}' },
                { id: '31', name: '大陆综艺', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=31&pg={page:1}' },
                { id: '33', name: '日韩综艺', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=33&pg={page:1}' },
                { id: '35', name: '国产动漫', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=35&pg={page:1}' },
                { id: '37', name: '日本动漫', url: 'https://ikunzyapi.com/api.php/provide/vod/?ac=videolist&t=37&pg={page:1}' }
            ]
        },
        {
            version: 1,
            id: 'vivytv',
            name: 'vivyTV',
            kind: 'video',
            baseUrl: 'https://vivyv.com',
            adult: false,
            enabled: false,
            // CYC's own API rejects cross-site browser requests. Jina's raw
            // text mode returns the JSON unchanged and is already in the
            // text proxy pool.
            request: {
                kind: 'text',
                proxy: 'https://r.jina.ai/',
                headers: { 'x-respond-with': 'text' }
            },
            pages: {
                list: {
                    url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Fvideos%3Fzone_id%3D1%26page%3D{page:1}%26limit%3D24',
                    item: 'data.list',
                    decode: 'json',
                    fields: {
                        id: 'video_id',
                        title: 'title',
                        cover: 'cover_url'
                    },
                    jsonCheck: { path: 'code', equals: 0 }
                },
                detail: {
                    url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Fvideos%2F{idCode}%2Fsections%3Fplayer_code%3Dcychub%26page%3D1%26page_size%3D50',
                    item: 'data.list',
                    decode: 'json',
                    fields: {
                        id: 'id',
                        title: 'title'
                    },
                    jsonCheck: { path: 'code', equals: 0 }
                },
                content: {
                    url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Fv2%2Fsections%2F{cidCode}%2Fplay-url',
                    item: 'data',
                    decode: 'json',
                    asObject: true,
                    fields: {
                        url: 'url'
                    },
                    jsonCheck: { path: 'code', equals: 0 },
                    request: { cacheBust: true }
                },
                search: {
                    url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Fvideos%2Fsearch%3Fq%3D{keyword}%26page%3D{page:1}%26page_size%3D20',
                    item: 'data.list',
                    decode: 'json',
                    fields: {
                        id: 'video_id',
                        title: 'title',
                        cover: 'cover_url'
                    },
                    jsonCheck: { path: 'code', equals: 0 }
                }
            },
            categories: [
                { id: '1', name: 'TV番组', url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Fvideos%3Fzone_id%3D1%26page%3D{page:1}%26limit%3D24' },
                { id: '2', name: '剧场番组', url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Fvideos%3Fzone_id%3D2%26page%3D{page:1}%26limit%3D24' },
                { id: 'rank1', name: 'TV排行榜', url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Frankings%2F1%2Fvideos%3Fpage%3D{page:1}%26page_size%3D24' },
                { id: 'rank2', name: '剧场排行榜', url: 'https://vivyv.com/cyc-proxy?path=%2Fapi%2Frankings%2F2%2Fvideos%3Fpage%3D{page:1}%26page_size%3D24' }
            ]
        },
        {
            version: 1,
            id: 'baozimh',
            name: '包子漫画',
            kind: 'comic',
            baseUrl: 'https://baozimh.org',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://baozimh.org/manga/page/{page:1}',
                    item: 'a[href^="/manga/"]',
                    fields: {
                        id: { selector: 'this', function: 'attr', param: 'href', regex: '^\\/manga\\/(.+)$', replacement: '$1' },
                        title: { selector: 'h3.cardtitle', function: 'text', trim: true },
                        cover: { selector: 'img', function: 'attr', param: 'src,data-src', absoluteUrl: true }
                    }
                },
                detail: {
                    url: 'https://baozimh.org/manga/{idCode}',
                    item: 'body',
                    decode: 'baozimh-chapters',
                    fields: {
                        mid: { selector: 'this', function: 'html', regex: 'data-mid="([0-9]+)"', replacement: '$1' }
                    }
                },
                content: {
                    url: 'https://baozimh.org/manga/{idCode}/{cidCode}',
                    item: 'body',
                    decode: 'baozimh-images',
                    fields: {
                        mid: { selector: 'this', function: 'html', regex: 'data-ms="([0-9]+)"', replacement: '$1' },
                        cs: { selector: 'this', function: 'html', regex: 'data-cs="([0-9]+)"', replacement: '$1' }
                    }
                },
                search: {
                    url: 'https://baozimh.org/s/{keyword}?page={page:1}',
                    item: 'a[href^="/manga/"]',
                    fields: {
                        id: { selector: 'this', function: 'attr', param: 'href', regex: '^\\/manga\\/(.+)$', replacement: '$1' },
                        title: { selector: 'h3.cardtitle', function: 'text', trim: true },
                        cover: { selector: 'img', function: 'attr', param: 'src,data-src', absoluteUrl: true }
                    }
                }
            },
            categories: [
                { id: 'cn', name: '国漫', url: 'https://baozimh.org/manga-genre/cn/page/{page:1}' },
                { id: 'jp', name: '日漫', url: 'https://baozimh.org/manga-genre/jp/page/{page:1}' },
                { id: 'kr', name: '韩漫', url: 'https://baozimh.org/manga-genre/kr/page/{page:1}' }
            ]
        },
        {
            version: 1,
            id: 'pica177',
            name: '177pica',
            kind: 'comic',
            baseUrl: 'https://www.177pica.com/',
            adult: true,
            enabled: false,
            pages: {
                list: {
                    url: 'https://www.177pica.com/',
                    item: 'article.post',
                    fields: {
                        id: { selector: 'h3.entry-title a, h2.entry-title a', function: 'attr', param: 'href', regex: '^https:\\/\\/www\\.177pica\\.com\\/(.+)$', replacement: '$1' },
                        title: { selector: 'h3.entry-title a, h2.entry-title a', function: 'text', trim: true },
                        cover: { selector: 'a.gp-grid-cover img, figure.picture-img img', function: 'attr', param: 'src,data-src' }
                    }
                },
                search: {
                    url: 'https://www.177pica.com/?s={keyword}&cat=0',
                    item: 'article.post',
                    fields: {
                        id: { selector: 'h3.entry-title a, h2.entry-title a', function: 'attr', param: 'href', regex: '^https:\\/\\/www\\.177pica\\.com\\/(.+)$', replacement: '$1' },
                        title: { selector: 'h3.entry-title a, h2.entry-title a', function: 'text', trim: true },
                        cover: { selector: 'a.gp-grid-cover img, figure.picture-img img', function: 'attr', param: 'src,data-src' }
                    }
                },
                detail: {
                    url: 'https://www.177pica.com/{idCode}',
                    item: 'article.post',
                    fields: {
                        title: { selector: 'h1', function: 'text', trim: true }
                    }
                },
                content: {
                    url: 'https://www.177pica.com/{idCode}/{page:1}',
                    item: '.entry-content img',
                    fields: {
                        cover: { selector: 'this', function: 'attr', param: 'src' }
                    }
                }
            },
            categories: [
                { id: 'tt', name: '中文成人H漫畫', url: 'https://www.177pica.com/html/category/tt/page/{page:1}/' },
                { id: 'jj', name: '日文成人H漫畫', url: 'https://www.177pica.com/html/category/jj/page/{page:1}/' },
                { id: 'cg-cn', name: '全彩CG(中文)', url: 'https://www.177pica.com/html/category/cg/cg-cn/page/{page:1}/' },
                { id: 'cg-jp', name: '全彩CG(日文)', url: 'https://www.177pica.com/html/category/cg/cg-jp/page/{page:1}/' },
                { id: 'cg-no', name: '全彩CG(純圖)', url: 'https://www.177pica.com/html/category/cg/cg-no/page/{page:1}/' }
            ]
        },
        {
            version: 1,
            id: 'xvideos',
            name: 'XVideos',
            kind: 'adult',
            baseUrl: 'https://www.xvideos.com',
            adult: true,
            enabled: true,
            pages: {
                list: {
                    url: 'https://www.xvideos.com/new/{page:1}',
                    item: '.thumb-block',
                    fields: {
                        id: {
                            selector: '.thumb-under p a',
                            function: 'attr',
                            param: 'href',
                            regex: 'video\\.([A-Za-z0-9]+)',
                            replacement: '$1'
                        },
                        title: {
                            selector: '.thumb-under p a',
                            function: 'attr',
                            param: 'title',
                            trim: true
                        },
                        url: {
                            selector: '.thumb-under p a',
                            function: 'attr',
                            param: 'href',
                            absoluteUrl: true
                        },
                        cover: {
                            selector: '.thumb img',
                            function: 'attr',
                            param: 'data-src,src',
                            absoluteUrl: true
                        }
                    }
                },
                search: {
                    url: 'https://www.xvideos.com/?k={keyword}&p={page:1}',
                    item: '.thumb-block',
                    fields: {
                        id: {
                            selector: '.thumb-under p a',
                            function: 'attr',
                            param: 'href',
                            regex: 'video\\.([A-Za-z0-9]+)',
                            replacement: '$1'
                        },
                        title: {
                            selector: '.thumb-under p a',
                            function: 'attr',
                            param: 'title',
                            trim: true
                        },
                        url: {
                            selector: '.thumb-under p a',
                            function: 'attr',
                            param: 'href',
                            absoluteUrl: true
                        },
                        cover: {
                            selector: '.thumb img',
                            function: 'attr',
                            param: 'data-src,src',
                            absoluteUrl: true
                        }
                    }
                },
                detail: {
                    url: 'https://www.xvideos.com/video.{idCode}/_',
                    item: 'html',
                    fields: {
                        id: {
                            selector: 'meta[property="og:url"]',
                            function: 'attr',
                            param: 'content',
                            regex: 'video\\.([A-Za-z0-9]+)',
                            replacement: '$1'
                        },
                        title: {
                            selector: 'meta[property="og:title"]',
                            function: 'attr',
                            param: 'content',
                            trim: true
                        }
                    }
                },
                content: {
                    url: 'https://www.xvideos.com/video.{idCode}/_',
                    item: 'html',
                    fields: {
                        url: {
                            selector: 'this',
                            function: 'html',
                            regex: "setVideoUrlHigh\\('([^']+)'\\)",
                            replacement: '$1'
                        }
                    }
                }
            },
            categories: [
                { id: 'new', name: 'New', url: 'https://www.xvideos.com/new/{page:1}' },
                { id: 'best', name: 'Best', url: 'https://www.xvideos.com/best/{page:1}' },
                { id: 'hot', name: 'Hot', url: 'https://www.xvideos.com/hot/{page:1}' }
            ],
            request: {
                headers: {
                    Referer: 'https://www.xvideos.com/',
                    'User-Agent': 'Mozilla/5.0'
                }
            }
        },
        {
            version: 1,
            id: 'missav',
            name: 'MissAV',
            kind: 'adult',
            baseUrl: 'https://missav.app',
            adult: true,
            enabled: false,
            pages: {
                list: {
                    url: 'https://missav.app/vodtype/28/page/{page:1}/',
                    item: '.thumbnail.group',
                    fields: {
                        id: {
                            selector: 'a[href*="/vodplay/"]',
                            function: 'attr',
                            param: 'href',
                            regex: '/vodplay/([0-9]+)-/',
                            replacement: '$1'
                        },
                        title: {
                            selector: 'img',
                            function: 'attr',
                            param: 'alt',
                            trim: true
                        },
                        url: {
                            selector: 'a[href*="/vodplay/"]',
                            function: 'attr',
                            param: 'href',
                            absoluteUrl: true
                        },
                        cover: {
                            selector: 'img',
                            function: 'attr',
                            param: 'data-src,src',
                            absoluteUrl: true
                        }
                    }
                },
                search: {
                    url: 'https://missav.app/vodsearch/-------------/?wd={keyword}&page={page:1}',
                    item: '.thumbnail.group',
                    fields: {
                        id: {
                            selector: 'a[href*="/vodplay/"]',
                            function: 'attr',
                            param: 'href',
                            regex: '/vodplay/([0-9]+)-/',
                            replacement: '$1'
                        },
                        title: {
                            selector: 'img',
                            function: 'attr',
                            param: 'alt',
                            trim: true
                        },
                        url: {
                            selector: 'a[href*="/vodplay/"]',
                            function: 'attr',
                            param: 'href',
                            absoluteUrl: true
                        },
                        cover: {
                            selector: 'img',
                            function: 'attr',
                            param: 'data-src,src',
                            absoluteUrl: true
                        }
                    }
                },
                detail: {
                    url: 'https://missav.app/vodplay/{idCode}-1-1/',
                    item: 'html',
                    fields: {
                        id: {
                            selector: 'meta[property="og:url"]',
                            function: 'attr',
                            param: 'content',
                            regex: '/vodplay/([0-9]+)-/',
                            replacement: '$1'
                        },
                        title: {
                            selector: 'meta[property="og:title"]',
                            function: 'attr',
                            param: 'content',
                            trim: true
                        }
                    }
                },
                content: {
                    url: 'https://missav.app/vodplay/{idCode}-1-1/',
                    item: 'html',
                    fields: {
                        url: {
                            selector: 'this',
                            function: 'html',
                            regex: '/"url":"([^"]*?m3u8[^"]*)"/',
                            replacement: '$1',
                            unescapeSlashes: true
                        }
                    }
                }
            },
            categories: [
                { id: 'zh-sub', name: '中文字幕', url: 'https://missav.app/vodtype/28/page/{page:1}/' },
                { id: 'cn', name: '国产', url: 'https://missav.app/vodtype/20/page/{page:1}/' },
                { id: 'jp-censored', name: '日本有码', url: 'https://missav.app/vodtype/21/page/{page:1}/' },
                { id: 'jp-uncensored', name: '日本无码', url: 'https://missav.app/vodtype/22/page/{page:1}/' },
                { id: 'wife', name: '人妻', url: 'https://missav.app/vodtype/31/page/{page:1}/' },
                { id: 'western', name: '欧美', url: 'https://missav.app/vodtype/23/page/{page:1}/' },
                { id: 'anime', name: '动漫', url: 'https://missav.app/vodtype/24/page/{page:1}/' }
            ],
            request: {
                headers: {
                    Referer: 'https://missav.app/',
                    'User-Agent': 'Mozilla/5.0'
                }
            }
        },
        {
            version: 1,
            id: 'mangatown',
            name: 'MangaTown',
            kind: 'comic',
            baseUrl: 'https://www.mangatown.com',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://www.mangatown.com/latest/{page:1}.html',
                    item: 'ul.manga_pic_list > li',
                    fields: {
                        id: { selector: 'a.manga_cover', function: 'attr', param: 'href', regex: '^/manga/([^/]+)/', replacement: '$1' },
                        title: { selector: 'a.manga_cover', function: 'attr', param: 'title', trim: true },
                        url: { selector: 'a.manga_cover', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'src,data-src', absoluteUrl: true }
                    }
                },
                detail: {
                    url: 'https://www.mangatown.com/manga/{idCode}/',
                    item: 'ul.chapter_list > li',
                    fields: {
                        id: { selector: 'a', function: 'attr', param: 'href', regex: '(c\\d+)', replacement: '$1' },
                        title: { selector: 'a', function: 'text', trim: true },
                        url: { selector: 'a', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                content: {
                    url: 'https://www.mangatown.com/manga/{idCode}/{cidCode}/{page:1}.html',
                    item: 'img#image, img.image',
                    fields: {
                    // The reader's <img> uses referrerpolicy=no-referrer, so the
                    // page's zjcdn.mangahere.org URL is rejected (403 hotlink
                    // protection). The sibling CDN host serves the same files
                    // without a Referer, so rewrite it at extraction time.
                    url: {
                        selector: 'this', function: 'attr', param: 'src',
                        regex: '^\\/\\/zjcdn\\.mangahere\\.org\\/(.*)$',
                        replacement: 'https://zjcdn.mangatown.com/$1',
                        absoluteUrl: true
                    },
                        title: { selector: 'this', function: 'attr', param: 'alt', trim: true }
                    }
                },
                search: {
                    url: 'https://www.mangatown.com/search.php?q={keyword}&page={page:1}',
                    item: 'ul.manga_pic_list > li',
                    fields: {
                        id: { selector: 'a.manga_cover', function: 'attr', param: 'href', regex: '^/manga/([^/]+)/', replacement: '$1' },
                        title: { selector: 'a.manga_cover', function: 'attr', param: 'title', trim: true },
                        url: { selector: 'a.manga_cover', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'src,data-src', absoluteUrl: true }
                    }
                }
            },
            categories: [
                { id: 'all', name: 'Latest', url: 'https://www.mangatown.com/latest/{page:1}.html' },
                { id: 'hot', name: 'Hot', url: 'https://www.mangatown.com/hot/{page:1}.html' },
                { id: 'completed', name: 'Completed', url: 'https://www.mangatown.com/completed/{page:1}.html' }
            ]
        },
        {
            version: 1,
            id: 'jumpplus',
            name: '少年ジャンプ＋',
            kind: 'comic',
            baseUrl: 'https://shonenjumpplus.com',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://shonenjumpplus.com/series',
                    item: 'ul.series-list > li.series-list-item',
                    fields: {
                        // The series id is not a link; it is embedded in the
                        // percent-encoded GigaViewer thumbnail URL.
                        id: {
                            selector: 'img[data-src]',
                            function: 'attr',
                            param: 'data-src',
                            regex: '/series-thumbnail%2F([0-9]+)-/',
                            replacement: '$1'
                        },
                        title: { selector: 'h2.series-list-title', function: 'text', trim: true },
                        url: { selector: 'a[href*="/episode/"]', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img[data-src]', function: 'attr', param: 'data-src', absoluteUrl: true }
                    }
                },
                detail: {
                    // The official Atom feed is a stable chapter list. Only free
                    // public episodes are exposed; paid ones require a login.
                    // The feed is newest-first, so the decoder sorts it into
                    // ascending chapter order for the reader.
                    url: 'https://shonenjumpplus.com/atom/series/{idCode}?free_only=1',
                    item: 'entry',
                    decode: 'gigaviewer-atom',
                    fields: {
                        id: {
                            selector: 'link',
                            function: 'attr',
                            param: 'href',
                            regex: '/episode/([0-9]+)/',
                            replacement: '$1'
                        },
                        title: { selector: 'title', function: 'text', trim: true },
                        url: { selector: 'link', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                content: {
                    url: 'https://shonenjumpplus.com/episode/{cidCode}',
                    item: 'html',
                    decode: 'gigaviewer-pages',
                    // Pages are drawn as 4x4 tiles in a shuffled order; the
                    // reader unscrambles them before display (see manga.js).
                    unscramble: 'gigaviewer-tile-4x4',
                    fields: {
                        url: { selector: 'this', function: 'html' }
                    }
                }
            },
            categories: [
                { id: 'all', name: '連載一覧', url: 'https://shonenjumpplus.com/series' },
                { id: 'oneshot', name: '読切', url: 'https://shonenjumpplus.com/series/oneshot' },
                { id: 'finished', name: '連載終了', url: 'https://shonenjumpplus.com/series/finished' }
            ],
            request: {
                headers: {
                    Referer: 'https://shonenjumpplus.com/',
                    'User-Agent': 'Mozilla/5.0'
                }
            }
        },
        {
            version: 1,
            id: 'mangakakalot',
            name: 'MangaKakalot',
            kind: 'comic',
            baseUrl: 'https://mangakakalot.fun',
            adult: false,
            enabled: false,
            request: {
                headers: { 'User-Agent': 'Mozilla/5.0' }
            },
            pages: {
                list: {
                    url: 'https://mangakakalot.fun/search?q=&order=POPULAR&genre=all',
                    item: 'div.media-manga',
                    decode: 'mangakakalot-list',
                    fields: {
                        id: { selector: 'h4.media-heading a', function: 'attr', param: 'href', regex: 'manga/([^/?]+)', replacement: '$1' },
                        title: { selector: 'h4.media-heading a', function: 'text', trim: true },
                        cover: { selector: 'img.manga-thumb', function: 'attr', param: 'src,data-src', absoluteUrl: true },
                        url: { selector: 'h4.media-heading a', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                detail: {
                    url: 'https://mangakakalot.fun/manga/{idCode}',
                    item: 'li.list-group-item a[href*="/chapter/"]',
                    fields: {
                        id: { selector: 'this', function: 'attr', param: 'href', regex: 'chapter/([^/?]+/[^/?]+)', replacement: '$1' },
                        title: { selector: 'this', function: 'text', trim: true },
                        url: { selector: 'this', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                content: {
                    url: 'https://mangakakalot.fun/chapter/{cidCodeRaw}',
                    item: 'img[src^="https://imgx.mghcdn.com/"]',
                    fields: {
                        url: { selector: 'this', function: 'attr', param: 'src', absoluteUrl: true },
                        title: { selector: 'this', function: 'attr', param: 'alt', trim: true }
                    }
                },
                search: {
                    url: 'https://mangakakalot.fun/search?q={keyword}&order=POPULAR&genre=all',
                    item: 'div.media-manga',
                    decode: 'mangakakalot-list',
                    fields: {
                        id: { selector: 'h4.media-heading a', function: 'attr', param: 'href', regex: 'manga/([^/?]+)', replacement: '$1' },
                        title: { selector: 'h4.media-heading a', function: 'text', trim: true },
                        cover: { selector: 'img.manga-thumb', function: 'attr', param: 'src,data-src', absoluteUrl: true },
                        url: { selector: 'h4.media-heading a', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                }
            },
            categories: [
                { id: 'popular', name: 'Popular', url: 'https://mangakakalot.fun/search?q=&order=POPULAR&genre=all' },
                { id: 'latest', name: 'Latest', url: 'https://mangakakalot.fun/search?q=&order=LATEST&genre=all' },
                { id: 'new', name: 'New', url: 'https://mangakakalot.fun/search?q=&order=NEW&genre=all' },
                { id: 'completed', name: 'Completed', url: 'https://mangakakalot.fun/search?q=&order=COMPLETED&genre=all' }
            ]
        },
        {
            version: 1,
            id: 'fasynovel',
            name: 'FasyNovel',
            kind: 'novel',
            baseUrl: 'https://www.fasynovel.com/',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    // The homepage cards are not paginated; the genre API is.
                    url: 'https://www.fasynovel.com/getthirdinfobysecondid.do',
                    item: 'data',
                    decode: 'json',
                    jsonCheck: { path: 'status', equals: 1 },
                    request: {
                        method: 'POST',
                        body: 'pagenum={page:1}&pagesize=20&id={idCodeNum}&is_lz=0&order=host',
                        headers: { 'X-Requested-With': 'XMLHttpRequest' }
                    },
                    fields: {
                        id: { template: '{@bid}/{@catename:slug}' },
                        title: { path: 'catename', trim: true },
                        url: { template: 'https://www.fasynovel.com/books/{@bid}/{@catename:slug}/' },
                        cover: { path: 'cover.small' },
                        author: { path: 'author', trim: true }
                    }
                },
                detail: {
                    // The chapter index is returned by a POST JSON endpoint; the
                    // HTML chapters page only contains an empty JS template.
                    url: 'https://www.fasynovel.com/getchapters.do',
                    item: 'list',
                    decode: 'json',
                    // A cached "not found" body can still return 200; checking
                    // status lets apiproxy fail over to the next POST-capable proxy.
                    jsonCheck: { path: 'status', equals: 1 },
                    request: {
                        method: 'POST',
                        body: 'bid={idCodeNum}&pagenum={page:1}&pagesize=200&sortby=ASC',
                        headers: { 'X-Requested-With': 'XMLHttpRequest' }
                    },
                    fields: {
                        id: { path: 'chapterid' },
                        title: { path: 'title', trim: true },
                        url: { path: 'chapterid', regex: '^(.*)$', replacement: 'chapters/$1.html', absoluteUrl: true }
                    }
                },
                content: {
                    url: 'https://www.fasynovel.com/books/{idCodeRaw}/chapters/{cidCode}.html',
                    item: '.read',
                    fields: {
                        payload: { selector: 'this', function: 'html' }
                    }
                },
                search: {
                    url: 'https://www.fasynovel.com/search.html?keyword={keyword}',
                    item: 'a.tuijian_05_book',
                    fields: {
                        id: { selector: 'this', function: 'attr', param: 'href', regex: '^/books/([^/]+/[^/]+)/$', replacement: '$1' },
                        title: { selector: 'this', function: 'text', trim: true },
                        url: { selector: 'this', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'data-src,src', absoluteUrl: true }
                    }
                }
            },
            categories: [
                { id: '0', name: 'All Books', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '6', name: 'Contemporary Romance', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '7', name: 'Historical Romance', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '8', name: 'Fantasy Romance', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '9', name: 'Xuanhuan', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '10', name: 'LGBT', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '23', name: 'Werewolf & Vampire', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '24', name: 'Others', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '25', name: 'Original', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' },
                { id: '26', name: 'Werewolf', url: 'https://www.fasynovel.com/getthirdinfobysecondid.do' }
            ]
        },
        {
            version: 1,
            id: '69story',
            name: '69 成人小說網',
            kind: 'novel',
            baseUrl: 'https://69story.com/',
            adult: true,
            enabled: false,
            pages: {
                list: {
                    url: 'https://69story.com/page/{page:1}',
                    // Each story row links its article from a td.entry-content
                    // cell; rel=bookmark is the stable marker (sponsored rows
                    // in the same table have no bookmark link).
                    item: 'a[rel="bookmark"]',
                    fields: {
                        id: { selector: 'this', function: 'attr', param: 'href', absoluteUrl: true },
                        title: { selector: 'this', function: 'text', regex: '^\\s*([^/]+)', replacement: '$1', trim: true },
                        url: { selector: 'this', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                content: {
                    // Every article page carries the whole story in a single
                    // entry-content block: there is no chapter list, so this is
                    // a content-only rule addressed by the absolute list href.
                    url: '{idCodeRaw}',
                    item: 'div.entry-content',
                    fields: {
                        payload: { selector: 'this', function: 'html' }
                    }
                }
            },
            categories: [
                { id: 'wife', name: '人妻熟女', url: 'https://69story.com/wife/page/{page:1}' },
                { id: 'school', name: '學生校園', url: 'https://69story.com/school/page/{page:1}' },
                { id: 'family', name: '家庭亂倫', url: 'https://69story.com/family/page/{page:1}' },
                { id: 'bdsm-abuse', name: '強暴虐待', url: 'https://69story.com/bdsm-abuse/page/{page:1}' },
                { id: 'sex-in-the-city', name: '都市生活', url: 'https://69story.com/sex-in-the-city/page/{page:1}' }
            ]
        },
        {
            version: 1,
            id: 'yuetingba',
            name: '悦听吧有声小说',
            kind: 'music',
            baseUrl: 'https://www.yuetingba.cn/',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://www.yuetingba.cn/top/latest/{page:1}',
                    item: '.section-box-list-item',
                    fields: {
                        id: { selector: '.box-list-item-img a', function: 'attr', param: 'href', regex: '/book/detail/([0-9a-f-]+)/', replacement: '$1' },
                        title: { selector: '.box-list-item-text-title a', function: 'text', trim: true },
                        url: { selector: '.box-list-item-img a', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', absoluteUrl: true }
                    }
                },
                detail: {
                    url: 'https://www.yuetingba.cn/book/detail/{idCode}/{pageOffset:200}',
                    item: '.ting-list-content-item',
                    fields: {
                        id: { selector: 'a[href*="/book/ting/"]', function: 'attr', param: 'href', regex: '/([0-9a-f-]{36})/', replacement: '$1' },
                        title: { selector: '.col-md-10 a', function: 'text', trim: true },
                        url: { selector: 'a[href*="/book/ting/"]', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                search: {
                    // Search returns books, not chapters. Open a result to pick
                    // a chapter; only chapter ids resolve through content below.
                    url: 'https://www.yuetingba.cn/Search?type=1&name={keyword}&pageIndex={page:1}',
                    item: '.section-box-list-item',
                    fields: {
                        id: { selector: '.box-list-item-img a', function: 'attr', param: 'href', regex: '/book/detail/([0-9a-f-]+)/', replacement: '$1' },
                        title: { selector: '.box-list-item-text-title a', function: 'text', trim: true },
                        url: { selector: '.box-list-item-img a', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', absoluteUrl: true }
                    }
                },
                content: {
                    // Plain-text audio URL. HTTP-only media is wrapped by the
                    // music provider (custom proxy first, corsfix fallback) so
                    // HTTPS pages do not get mixed-content blocked.
                    url: 'https://www.yuetingba.cn/api/app/docs-listen/{cidCode}/audio-url',
                    item: 'body',
                    fields: {
                        playableUrl: { selector: 'this', function: 'text', regex: '/(https?:\\/\\/[^\\s"<>]+)/', replacement: '$1' }
                    }
                }
            },
            categories: [
                { id: 'latest', name: '最新', url: 'https://www.yuetingba.cn/top/latest/{page:1}' },
                { id: 'recommend', name: '推荐', url: 'https://www.yuetingba.cn/top/recommend/{page:1}' },
                { id: '1', name: '玄幻', url: 'https://www.yuetingba.cn/book/1/{page:1}' },
                { id: '4', name: '都市', url: 'https://www.yuetingba.cn/book/4/{page:1}' },
                { id: '2', name: '历史', url: 'https://www.yuetingba.cn/book/2/{page:1}' },
                { id: '6', name: '名著', url: 'https://www.yuetingba.cn/book/6/{page:1}' },
                { id: '7', name: '女频', url: 'https://www.yuetingba.cn/book/7/{page:1}' },
                { id: '5', name: '科幻', url: 'https://www.yuetingba.cn/book/5/{page:1}' },
                { id: '3', name: '武侠', url: 'https://www.yuetingba.cn/book/3/{page:1}' },
                { id: 'a', name: '评书', url: 'https://www.yuetingba.cn/book/a/{page:1}' },
                { id: '8', name: '社科', url: 'https://www.yuetingba.cn/book/8/{page:1}' }
            ]
        },
        {
            version: 1,
            id: 'loyalbooks',
            name: 'Loyal Books',
            kind: 'music',
            baseUrl: 'https://www.loyalbooks.com/',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://www.loyalbooks.com/Top_100?page={page:1}',
                    item: 'td[width="25%"]',
                    fields: {
                        id: { selector: 'a[href^="/book/"]', function: 'attr', param: 'href', regex: '/^\\/book\\/([^"?]+)$/', replacement: '$1' },
                        title: { selector: 'b', function: 'text', trim: true },
                        url: { selector: 'a[href^="/book/"]', function: 'attr', param: 'href', absoluteUrl: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', absoluteUrl: true }
                    }
                },
                detail: {
                    // The full chapter playlist is a JavaScript object array in
                    // the page; the playlist-js decoder splits it into tracks.
                    url: 'https://www.loyalbooks.com/book/{idCode}',
                    item: 'body',
                    decode: 'playlist-js',
                    fields: {
                        id: { path: 'mp3' },
                        title: { path: 'name', trim: true },
                        artistName: { path: 'bookTitle', trim: true },
                        cover: { path: 'bookCover', absoluteUrl: true },
                        playableUrl: { path: 'mp3', regex: '/^http:\\/\\/(.+)$/', replacement: 'https://$1' }
                    }
                }
            },
            categories: [
                { id: 'top', name: 'Top 100', url: 'https://www.loyalbooks.com/Top_100?page={page:1}' },
                { id: 'adventure', name: 'Adventure', url: 'https://www.loyalbooks.com/genre/Adventure?page={page:1}' },
                { id: 'children', name: 'Children', url: 'https://www.loyalbooks.com/genre/Children?page={page:1}' },
                { id: 'comedy', name: 'Comedy', url: 'https://www.loyalbooks.com/genre/Comedy?page={page:1}' },
                { id: 'fairy-tales', name: 'Fairy Tales', url: 'https://www.loyalbooks.com/genre/Fairy_tales?page={page:1}' },
                { id: 'fantasy', name: 'Fantasy', url: 'https://www.loyalbooks.com/genre/Fantasy?page={page:1}' },
                { id: 'fiction', name: 'Fiction', url: 'https://www.loyalbooks.com/genre/Fiction?page={page:1}' },
                { id: 'historical-fiction', name: 'Historical Fiction', url: 'https://www.loyalbooks.com/genre/Historical_Fiction?page={page:1}' },
                { id: 'history', name: 'History', url: 'https://www.loyalbooks.com/genre/History?page={page:1}' },
                { id: 'humor', name: 'Humor', url: 'https://www.loyalbooks.com/genre/Humor?page={page:1}' },
                { id: 'literature', name: 'Literature', url: 'https://www.loyalbooks.com/genre/Literature?page={page:1}' },
                { id: 'mystery', name: 'Mystery', url: 'https://www.loyalbooks.com/genre/Mystery?page={page:1}' },
                { id: 'non-fiction', name: 'Non-fiction', url: 'https://www.loyalbooks.com/genre/Non-fiction?page={page:1}' },
                { id: 'philosophy', name: 'Philosophy', url: 'https://www.loyalbooks.com/genre/Philosophy?page={page:1}' },
                { id: 'poetry', name: 'Poetry', url: 'https://www.loyalbooks.com/genre/Poetry?page={page:1}' },
                { id: 'religion', name: 'Religion', url: 'https://www.loyalbooks.com/genre/Religion?page={page:1}' },
                { id: 'romance', name: 'Romance', url: 'https://www.loyalbooks.com/genre/Romance?page={page:1}' },
                { id: 'science-fiction', name: 'Science Fiction', url: 'https://www.loyalbooks.com/genre/Science_fiction?page={page:1}' },
                { id: 'short-stories', name: 'Short Stories', url: 'https://www.loyalbooks.com/genre/Short_stories?page={page:1}' },
                { id: 'teen', name: 'Teen / Young Adult', url: 'https://www.loyalbooks.com/genre/Teen_Young_adult?page={page:1}' },
                { id: 'chinese', name: 'Chinese', url: 'https://www.loyalbooks.com/language/Chinese?page={page:1}' },
                { id: 'french', name: 'French', url: 'https://www.loyalbooks.com/language/French?page={page:1}' },
                { id: 'german', name: 'German', url: 'https://www.loyalbooks.com/language/German?page={page:1}' },
                { id: 'italian', name: 'Italian', url: 'https://www.loyalbooks.com/language/Italian?page={page:1}' },
                { id: 'japanese', name: 'Japanese', url: 'https://www.loyalbooks.com/language/Japanese?page={page:1}' },
                { id: 'spanish', name: 'Spanish', url: 'https://www.loyalbooks.com/language/Spanish?page={page:1}' }
            ]
        },
        {
            version: 1,
            id: 'audiobooksfree',
            name: 'Audiobooks.free',
            kind: 'music',
            baseUrl: 'https://audiobooks.free/',
            adult: false,
            enabled: false,
            pages: {
                list: {
                    url: 'https://audiobooks.free/library/?library_page={page:1}',
                    item: 'article.ab-card',
                    fields: {
                        id: { selector: 'a.ab-cover', function: 'attr', param: 'href', regex: '/^https?:\\/\\/audiobooks\\.free\\/([^\\/?#]+)\\/?$/', replacement: '$1' },
                        title: { selector: 'h3 a', function: 'text', trim: true },
                        artistName: { selector: '.ab-author a', function: 'text', trim: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', absoluteUrl: true },
                        url: { selector: 'a.ab-cover', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                search: {
                    url: 'https://audiobooks.free/library/?library_search={keyword}&library_page={page:1}',
                    item: 'article.ab-card',
                    fields: {
                        id: { selector: 'a.ab-cover', function: 'attr', param: 'href', regex: '/^https?:\\/\\/audiobooks\\.free\\/([^\\/?#]+)\\/?$/', replacement: '$1' },
                        title: { selector: 'h3 a', function: 'text', trim: true },
                        artistName: { selector: '.ab-author a', function: 'text', trim: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', absoluteUrl: true },
                        url: { selector: 'a.ab-cover', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                detail: {
                    // Each chapter is a static <li> with a direct HTTPS MP3 URL.
                    url: 'https://audiobooks.free/{idCode}',
                    item: 'li.sr-playlist-item',
                    fields: {
                        id: { selector: 'this', function: 'attr', param: 'data-audiopath' },
                        title: { selector: 'this', function: 'attr', param: 'data-trackTitle', trim: true },
                        artistName: { selector: 'this', function: 'attr', param: 'data-albumTitle', trim: true },
                        cover: { selector: 'this', function: 'attr', param: 'data-albumArt', absoluteUrl: true },
                        playableUrl: { selector: 'this', function: 'attr', param: 'data-audiopath' }
                    }
                }
            },
            categories: [
                { id: 'all', name: 'All Audiobooks', url: 'https://audiobooks.free/library/?library_page={page:1}' },
                { id: 'author-abbie-farwell-brown', name: 'Abbie Farwell Brown', url: 'https://audiobooks.free/library/?library_author=Abbie%20Farwell%20Brown&library_page={page:1}' },
                { id: 'author-algernon-blackwood', name: 'Algernon Blackwood', url: 'https://audiobooks.free/library/?library_author=Algernon%20Blackwood&library_page={page:1}' },
                { id: 'author-anthony-trollope', name: 'Anthony Trollope', url: 'https://audiobooks.free/library/?library_author=Anthony%20Trollope&library_page={page:1}' },
                { id: 'author-arthur-conan-doyle', name: 'Arthur Conan Doyle', url: 'https://audiobooks.free/library/?library_author=Arthur%20Conan%20Doyle&library_page={page:1}' },
                { id: 'author-arthur-machen', name: 'Arthur Machen', url: 'https://audiobooks.free/library/?library_author=Arthur%20Machen&library_page={page:1}' },
                { id: 'author-bram-stoker', name: 'Bram Stoker', url: 'https://audiobooks.free/library/?library_author=Bram%20Stoker&library_page={page:1}' },
                { id: 'author-charles-dickens', name: 'Charles Dickens', url: 'https://audiobooks.free/library/?library_author=Charles%20Dickens&library_page={page:1}' },
                { id: 'author-d-h-lawrence', name: 'D. H. Lawrence', url: 'https://audiobooks.free/library/?library_author=D.%20H.%20Lawrence&library_page={page:1}' },
                { id: 'author-edgar-wallace', name: 'Edgar Wallace', url: 'https://audiobooks.free/library/?library_author=Edgar%20Wallace&library_page={page:1}' },
                { id: 'author-edith-wharton', name: 'Edith Wharton', url: 'https://audiobooks.free/library/?library_author=Edith%20Wharton&library_page={page:1}' },
                { id: 'author-edwin-abbott-abbott', name: 'Edwin Abbott Abbott', url: 'https://audiobooks.free/library/?library_author=Edwin%20Abbott%20Abbott&library_page={page:1}' },
                { id: 'author-elizabeth-gaskell', name: 'Elizabeth Gaskell', url: 'https://audiobooks.free/library/?library_author=Elizabeth%20Gaskell&library_page={page:1}' },
                { id: 'author-f-scott-fitzgerald', name: 'F. Scott Fitzgerald', url: 'https://audiobooks.free/library/?library_author=F.%20Scott%20Fitzgerald&library_page={page:1}' },
                { id: 'author-fitz-james-o-brien', name: 'Fitz-James O’Brien', url: 'https://audiobooks.free/library/?library_author=Fitz-James%20O%E2%80%99Brien&library_page={page:1}' },
                { id: 'author-g-k-chesterton', name: 'G. K. Chesterton', url: 'https://audiobooks.free/library/?library_author=G.%20K.%20Chesterton&library_page={page:1}' },
                { id: 'author-george-macdonald', name: 'George MacDonald', url: 'https://audiobooks.free/library/?library_author=George%20MacDonald&library_page={page:1}' },
                { id: 'author-h-g-wells', name: 'H. G. Wells', url: 'https://audiobooks.free/library/?library_author=H.%20G.%20Wells&library_page={page:1}' },
                { id: 'author-h-p-lovecraft', name: 'H. P. Lovecraft', url: 'https://audiobooks.free/library/?library_author=H.%20P.%20Lovecraft&library_page={page:1}' },
                { id: 'author-henry-james', name: 'Henry James', url: 'https://audiobooks.free/library/?library_author=Henry%20James&library_page={page:1}' },
                { id: 'author-hesba-stretton', name: 'Hesba Stretton', url: 'https://audiobooks.free/library/?library_author=Hesba%20Stretton&library_page={page:1}' },
                { id: 'author-horace-walpole', name: 'Horace Walpole', url: 'https://audiobooks.free/library/?library_author=Horace%20Walpole&library_page={page:1}' },
                { id: 'author-jack-london', name: 'Jack London', url: 'https://audiobooks.free/library/?library_author=Jack%20London&library_page={page:1}' },
                { id: 'author-jane-austen', name: 'Jane Austen', url: 'https://audiobooks.free/library/?library_author=Jane%20Austen&library_page={page:1}' },
                { id: 'author-john-buchan', name: 'John Buchan', url: 'https://audiobooks.free/library/?library_author=John%20Buchan&library_page={page:1}' },
                { id: 'author-joseph-conrad', name: 'Joseph Conrad', url: 'https://audiobooks.free/library/?library_author=Joseph%20Conrad&library_page={page:1}' },
                { id: 'author-joseph-sheridan-le-fanu', name: 'Joseph Sheridan Le Fanu', url: 'https://audiobooks.free/library/?library_author=Joseph%20Sheridan%20Le%20Fanu&library_page={page:1}' },
                { id: 'author-katherine-mansfield', name: 'Katherine Mansfield', url: 'https://audiobooks.free/library/?library_author=Katherine%20Mansfield&library_page={page:1}' },
                { id: 'author-l-frank-baum', name: 'L. Frank Baum', url: 'https://audiobooks.free/library/?library_author=L.%20Frank%20Baum&library_page={page:1}' },
                { id: 'author-lewis-carroll', name: 'Lewis Carroll', url: 'https://audiobooks.free/library/?library_author=Lewis%20Carroll&library_page={page:1}' },
                { id: 'author-m-e-braddon', name: 'M. E. Braddon', url: 'https://audiobooks.free/library/?library_author=M.%20E.%20Braddon&library_page={page:1}' },
                { id: 'author-mark-twain', name: 'Mark Twain', url: 'https://audiobooks.free/library/?library_author=Mark%20Twain&library_page={page:1}' },
                { id: 'author-oscar-wilde', name: 'Oscar Wilde', url: 'https://audiobooks.free/library/?library_author=Oscar%20Wilde&library_page={page:1}' },
                { id: 'author-rafael-sabatini', name: 'Rafael Sabatini', url: 'https://audiobooks.free/library/?library_author=Rafael%20Sabatini&library_page={page:1}' },
                { id: 'author-robert-e-howard', name: 'Robert E. Howard', url: 'https://audiobooks.free/library/?library_author=Robert%20E.%20Howard&library_page={page:1}' },
                { id: 'author-robert-w-chambers', name: 'Robert W. Chambers', url: 'https://audiobooks.free/library/?library_author=Robert%20W.%20Chambers&library_page={page:1}' },
                { id: 'author-virginia-woolf', name: 'Virginia Woolf', url: 'https://audiobooks.free/library/?library_author=Virginia%20Woolf&library_page={page:1}' },
                { id: 'author-voltaire', name: 'Voltaire', url: 'https://audiobooks.free/library/?library_author=Voltaire&library_page={page:1}' },
                { id: 'author-wilkie-collins', name: 'Wilkie Collins', url: 'https://audiobooks.free/library/?library_author=Wilkie%20Collins&library_page={page:1}' },
                { id: 'author-willa-cather', name: 'Willa Cather', url: 'https://audiobooks.free/library/?library_author=Willa%20Cather&library_page={page:1}' },
                { id: 'author-william-makepeace-thackeray', name: 'William Makepeace Thackeray', url: 'https://audiobooks.free/library/?library_author=William%20Makepeace%20Thackeray&library_page={page:1}' }
            ]
        },

        {
            version: 1,
            id: 'peertube',
            name: 'PeerTube',
            kind: 'video',
            baseUrl: 'https://tilvids.com',
            adult: false,
            enabled: false,
            // Public PeerTube REST API. Every request is a plain GET and the
            // instance sends Access-Control-Allow-Origin: *, so no Jina/JSON
            // proxy is needed. `pageOffset` maps the UI page number to the
            // API's zero-based item offset.
            pages: {
                list: {
                    url: 'https://tilvids.com/api/v1/videos?count=24&offset={pageOffset:24}&sort=-createdAt',
                    item: 'data',
                    decode: 'json',
                    fields: {
                        id: 'uuid',
                        title: 'name',
                        cover: { path: 'thumbnailPath', absoluteUrl: true },
                        url: { path: 'url', absoluteUrl: true }
                    }
                },
                detail: {
                    url: 'https://tilvids.com/api/v1/videos/{idCode}',
                    item: 'body',
                    decode: 'peertube-video',
                    fields: {
                        id: { path: 'uuid' },
                        title: { path: 'name' },
                        url: { path: 'url' }
                    }
                },
                content: {
                    url: 'https://tilvids.com/api/v1/videos/{idCode}',
                    item: 'body',
                    decode: 'peertube-video-content',
                    fields: { url: { path: 'url' } }
                },
                search: {
                    url: 'https://tilvids.com/api/v1/search/videos?search={keyword}&count=24&offset={pageOffset:24}',
                    item: 'data',
                    decode: 'json',
                    fields: {
                        id: 'uuid',
                        title: 'name',
                        cover: { path: 'thumbnailPath', absoluteUrl: true },
                        url: { path: 'url', absoluteUrl: true }
                    }
                }
            },
            categories: [
                { id: 'latest', name: 'Latest', url: 'https://tilvids.com/api/v1/videos?count=24&offset={pageOffset:24}&sort=-createdAt' },
                { id: 'popular', name: 'Most viewed', url: 'https://tilvids.com/api/v1/videos?count=24&offset={pageOffset:24}&sort=-views' },
                { id: 'liked', name: 'Most liked', url: 'https://tilvids.com/api/v1/videos?count=24&offset={pageOffset:24}&sort=-likes' }
            ]
        },

        {
            version: 1,
            id: 'wikimedia-commons',
            name: 'Wikimedia Commons',
            kind: 'video',
            baseUrl: 'https://commons.wikimedia.org',
            adult: false,
            enabled: false,
            // MediaWiki's Action API returns both the search list and the
            // direct upload.wikimedia.org file URL in one CORS-enabled GET.
            // `origin=*` is required for browser calls from GitHub Pages.
            pages: {
                list: {
                    url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*',
                    item: 'query.pages',
                    decode: 'wikimedia-video',
                    fields: {
                        id: { path: 'pageid' },
                        title: { path: 'title' },
                        cover: { path: 'thumburl' },
                        url: { path: 'descriptionurl' }
                    }
                },
                detail: {
                    url: 'https://commons.wikimedia.org/w/api.php?action=query&pageids={idCode}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*',
                    item: 'query.pages',
                    decode: 'wikimedia-video-content',
                    fields: {
                        id: { path: 'pageid' },
                        title: { path: 'title' },
                        url: { path: 'url' }
                    }
                },
                content: {
                    url: 'https://commons.wikimedia.org/w/api.php?action=query&pageids={cidCode}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*',
                    item: 'query.pages',
                    decode: 'wikimedia-video-content',
                    fields: { url: { path: 'url' } }
                },
                search: {
                    url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo%20{keyword}&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*',
                    item: 'query.pages',
                    decode: 'wikimedia-video',
                    fields: {
                        id: { path: 'pageid' },
                        title: { path: 'title' },
                        cover: { path: 'thumburl' },
                        url: { path: 'descriptionurl' }
                    }
                }
            },
            categories: [
                { id: 'all', name: 'All videos', url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*' },
                { id: 'nature', name: 'Nature', url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo%20nature&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*' },
                { id: 'science', name: 'Science', url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo%20science&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*' },
                { id: 'animation', name: 'Animation', url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo%20animation&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*' },
                { id: 'space', name: 'Space', url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo%20NASA&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*' },
                { id: 'music', name: 'Music', url: 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=filetype%3Avideo%20music&gsrnamespace=6&gsrlimit=24&gsroffset={pageOffset:24}&prop=imageinfo%7Cvideoinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=480&viprop=url%7Cderivatives%7Cmime%7Csize&format=json&origin=*' }
            ]
        },

        {
            version: 1,
            id: 'tmdb-trailers',
            name: 'TMDB Trailers',
            kind: 'video',
            baseUrl: 'https://db.insidethisplaceiswarm.cc',
            adult: false,
            enabled: false,
            // Trailers, teasers, featurettes and clips come from TMDB's videos
            // list. The decoder keeps only YouTube entries and hands back
            // `youtube:<key>`, so the player switches to the official YouTube
            // embed (no stream URL exists for these). The mirror is a TMDB v3
            // clone with Access-Control-Allow-Origin: *.
            pages: {
                list: {
                    url: 'https://db.insidethisplaceiswarm.cc/3/movie/popular?language=en-US&page={page:1}',
                    item: 'results',
                    decode: 'json',
                    fields: {
                        id: 'id',
                        title: 'title',
                        cover: { path: 'poster_path', template: 'https://image.tmdb.org/t/p/w500{@poster_path}' }
                    }
                },
                detail: {
                    url: 'https://db.insidethisplaceiswarm.cc/3/movie/{idCode}?language=en-US&append_to_response=videos',
                    item: 'videos.results',
                    decode: 'tmdb-youtube-videos',
                    request: { kind: 'json' },
                    fields: {}
                },
                content: {
                    url: 'https://db.insidethisplaceiswarm.cc/3/movie/{idCode}?language=en-US&append_to_response=videos',
                    item: 'videos.results',
                    decode: 'tmdb-youtube-videos',
                    request: { kind: 'json' },
                    fields: {}
                },
                search: {
                    url: 'https://db.insidethisplaceiswarm.cc/3/search/movie?language=en-US&include_adult=false&query={keyword}&page={page:1}',
                    item: 'results',
                    decode: 'json',
                    fields: {
                        id: 'id',
                        title: 'title',
                        cover: { path: 'poster_path', template: 'https://image.tmdb.org/t/p/w500{@poster_path}' }
                    }
                }
            },
            categories: [
                { id: 'popular', name: 'Popular', url: 'https://db.insidethisplaceiswarm.cc/3/movie/popular?language=en-US&page={page:1}' },
                { id: 'top-rated', name: 'Top rated', url: 'https://db.insidethisplaceiswarm.cc/3/movie/top_rated?language=en-US&page={page:1}' },
                { id: 'now-playing', name: 'Now playing', url: 'https://db.insidethisplaceiswarm.cc/3/movie/now_playing?language=en-US&page={page:1}' },
                { id: 'upcoming', name: 'Upcoming', url: 'https://db.insidethisplaceiswarm.cc/3/movie/upcoming?language=en-US&page={page:1}' }
            ]
        },
        {
            version: 1,
            id: 'pixiv',
            name: 'Pixiv',
            kind: 'comic',
            baseUrl: 'https://www.pixiv.net',
            adult: false,
            enabled: false,
            // Pixiv sends neither CORS headers nor a Referer-free image CDN.
            // Add a JSON-capable proxy in Settings > Proxy Settings; the
            // content page rewrites i.pximg.net to a Referer-free image host
            // (change the replacement to your own relay if the default mirror
            // stops working). Covers use Pixiv's official OGP endpoint.
            // Keep kind unpinned at the rule level: the HTML ranking pages need
            // the text-capable proxy pool (Jina), while decode:'json' pages
            // automatically pin kind:'json' in RuleEngine.fetchPage.
            request: {
                headers: {
                    'User-Agent': 'Mozilla/5.0',
                    Referer: 'https://www.pixiv.net/'
                }
            },
            pages: {
                list: {
                    url: 'https://www.pixiv.net/ranking.php?mode=daily&p={page:1}',
                    item: 'body',
                    decode: 'pixiv-ranking',
                    fields: {}
                },
                search: {
                    url: 'https://www.pixiv.net/ajax/search/artworks/{keyword}?p={page:1}',
                    item: 'body.illustManga.data',
                    decode: 'json',
                    fields: {
                        id: 'id',
                        title: { path: 'title', trim: true },
                        cover: { template: 'https://embed.pixiv.net/decorate.php?illust_id={@id}' },
                        url: { template: 'https://www.pixiv.net/artworks/{@id}' }
                    }
                },
                detail: {
                    url: 'https://www.pixiv.net/ajax/illust/{idCode}',
                    item: 'body',
                    decode: 'json',
                    asObject: true,
                    fields: {
                        id: { template: 'read' },
                        title: { path: 'illustTitle', trim: true },
                        url: { template: 'https://www.pixiv.net/artworks/{@illustId}' }
                    }
                },
                content: {
                    url: 'https://www.pixiv.net/ajax/illust/{idCode}/pages',
                    item: 'body',
                    decode: 'json',
                    fields: {
                        url: {
                            path: 'urls.regular',
                            regex: 'i\\.pximg\\.net\\/(.*)$',
                            replacement: 'https://i.pixiv.re/$1'
                        }
                    }
                }
            },
            categories: [
                { id: 'daily', name: 'Daily Ranking', url: 'https://www.pixiv.net/ranking.php?mode=daily&p={page:1}' },
                { id: 'weekly', name: 'Weekly Ranking', url: 'https://www.pixiv.net/ranking.php?mode=weekly&p={page:1}' },
                { id: 'monthly', name: 'Monthly Ranking', url: 'https://www.pixiv.net/ranking.php?mode=monthly&p={page:1}' },
                { id: 'daily-manga', name: 'Daily Manga', url: 'https://www.pixiv.net/ranking.php?mode=daily&content=manga&p={page:1}' }
            ]
        },
        {
            version: 1,
            id: 'doramichi',
            name: 'Doramichi (Short Drama)',
            kind: 'video',
            baseUrl: 'https://doramichi.com',
            adult: false,
            enabled: false,
            // Experimental rule: Doramichi sends no CORS headers and hides signed
            // HLS URLs behind an AES-GCM encrypted /api/episode-source response.
            // Add a JSON-capable proxy in Settings > Proxy Settings. The
            // client-side key may rotate (update pages.content.key if streams
            // stop decrypting) and Cloudflare/anti-devtools checks can block
            // playback, so this source is disabled by default.
            // HTML pages go through the full proxy pool (both built-ins work);
            // only the encrypted /api/episode-source JSON needs raw JSON; the
            // decoder adds cacheBust to that API call directly (putting it on a
            // page breaks HTML fetches through path-style proxies).
            request: {
                headers: {
                    'User-Agent': 'Mozilla/5.0',
                    Referer: 'https://doramichi.com/'
                }
            },
            pages: {
                list: {
                    url: 'https://doramichi.com/',
                    item: 'article',
                    fields: {
                        id: { selector: 'a[aria-label]', function: 'attr', param: 'href', regex: '/^\\/dorama\\/([^/?#]+)/', replacement: '$1' },
                        title: { selector: 'h3 a', function: 'text', trim: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', regex: '^(.*)\\?w=\\d+(.*)$', replacement: '$1?w=640$2', replacements: [{ regex: '^(.*)w_\\d+(.*)$', replacement: '$1w_640$2' }] },
                        url: { selector: 'a[aria-label]', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                search: {
                    url: 'https://doramichi.com/search?q={keyword}&page={page:1}',
                    item: 'article',
                    fields: {
                        id: { selector: 'a[aria-label]', function: 'attr', param: 'href', regex: '/^\\/dorama\\/([^/?#]+)/', replacement: '$1' },
                        title: { selector: 'h3 a', function: 'text', trim: true },
                        cover: { selector: 'img', function: 'attr', param: 'src', regex: '^(.*)\\?w=\\d+(.*)$', replacement: '$1?w=640$2', replacements: [{ regex: '^(.*)w_\\d+(.*)$', replacement: '$1w_640$2' }] },
                        url: { selector: 'a[aria-label]', function: 'attr', param: 'href', absoluteUrl: true }
                    }
                },
                detail: {
                    url: 'https://doramichi.com/dorama/{idCode}',
                    item: 'body',
                    decode: 'doramichi-episodes',
                    fields: {}
                },
                content: {
                    url: 'https://doramichi.com/dorama/{idCode}/ep-{cidCode}',
                    item: 'body',
                    decode: 'doramichi-stream',
                    fields: {},
                    // No kind:'json' here: the episode page is HTML and needs
                    // the full proxy pool (including text-only Jina); the
                    // decoder pins kind:'json' only for the API fallback.
                    // Base64 AES-256-GCM key shipped in Doramichi's player bundle.
                    key: 'QC6Ir2trghxRAyyyWZEOEFR4GgLhnfQ4A19I3QBlQkc='
                }
            },
            categories: [
                { id: 'popular', name: '人気ランキング', url: 'https://doramichi.com/janru/populer/page/{page:1}' },
                { id: 'newly-added', name: '新着作品', url: 'https://doramichi.com/janru/newly-added/page/{page:1}' },
                { id: 'hidden-identity', name: '隠された正体', url: 'https://doramichi.com/janru/gizli-kimlik/page/{page:1}' },
                { id: 'revenge', name: '復讐', url: 'https://doramichi.com/janru/revenge/page/{page:1}' },
                { id: 'romance', name: 'ロマンスと甘い恋', url: 'https://doramichi.com/janru/romantik/page/{page:1}' },
                { id: 'second-chance', name: '二度目のチャンス', url: 'https://doramichi.com/janru/second-chance/page/{page:1}' },
                { id: 'rich-ceo', name: '富豪一族とCEO', url: 'https://doramichi.com/janru/rich-ceo/page/{page:1}' },
                { id: 'mafia', name: 'マフィア', url: 'https://doramichi.com/janru/mafya/page/{page:1}' }
            ]
        }
    ],
    BUILTIN_DELETED_KEY: 'ewtv-rule-builtin-deleted',
    BUILTIN_ENABLED_KEY: 'ewtv-rule-builtin-enabled',

    all: function() {
        try {
            var raw = window.localStorage.getItem(this.KEY);
            var data = raw ? JSON.parse(raw) : null;
            return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
        } catch (e) {
            return {};
        }
    },

    storedList: function() {
        var all = this.all();
        return Object.keys(all).map(function(id) {
            var rule = all[id];
            // Migrate local rules saved before gallery was merged into comic.
            if (rule && rule.kind === 'gallery') rule.kind = 'comic';
            // Adult video rules belong to the Porn/Adult module, not Theater.
            if (rule && rule.kind === 'video' && rule.adult === true) rule.kind = 'adult';
            return rule;
        });
    },

    builtinDeleted: function() {
        try {
            var raw = window.localStorage.getItem(this.BUILTIN_DELETED_KEY);
            var list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) { return []; }
    },

    builtinEnabled: function() {
        try {
            var raw = window.localStorage.getItem(this.BUILTIN_ENABLED_KEY);
            var map = raw ? JSON.parse(raw) : {};
            return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
        } catch (e) { return {}; }
    },

    // Shipped rules minus the ones the user deleted, with an explicit user
    // toggle overriding the rule's built-in default.
    builtinList: function() {
        var deleted = this.builtinDeleted();
        var enabled = this.builtinEnabled();
        return this.BUILTIN_RULES
            .filter(function(rule) { return deleted.indexOf(rule.id) === -1; })
            .map(function(rule) {
                var override = enabled[rule.id];
                return Object.assign({}, rule, {
                    enabled: override === undefined ? !!rule.enabled : !!override
                });
            });
    },

    // Saved copies of the shipped rule keep their old HTTP URLs forever. The
    // site supports HTTPS, so upgrade them at read time and on validation to
    // avoid mixed-content blocking on GitHub Pages/HTTPS deployments.
    upgradeYuetingbaHttps: function(rule) {
        if (!rule || rule.id !== 'yuetingba') return rule;
        var upgrade = function(value) {
            return typeof value === 'string'
                ? value.replace(/^http:\/\/www\.yuetingba\.cn\//i, 'https://www.yuetingba.cn/')
                : value;
        };
        rule.baseUrl = upgrade(rule.baseUrl);
        Object.keys(rule.pages || {}).forEach(function(name) {
            var page = rule.pages[name];
            if (page && typeof page.url === 'string') page.url = upgrade(page.url);
        });
        (rule.categories || []).forEach(function(category) { category.url = upgrade(category.url); });
        return rule;
    },

    list: function() {
        var stored = {};
        this.storedList().forEach(function(rule) { if (rule && rule.id) stored[rule.id] = rule; });
        var merged = [];
        this.builtinList().forEach(function(rule) {
            var source = stored[rule.id] || rule;
            merged.push(source.id === 'yuetingba'
                ? this.upgradeYuetingbaHttps(JSON.parse(JSON.stringify(source)))
                : source);
            delete stored[rule.id];
        }, this);
        var rest = Object.keys(stored).map(function(id) { return stored[id]; });
        return merged.concat(rest);
    },

    get: function(id) {
        var found = null;
        this.list().some(function(rule) { if (rule.id === id) { found = rule; return true; } return false; });
        return found;
    },

    save: function(list) {
        var all = {};
        (list || []).forEach(function(rule) {
            if (rule && rule.id) all[rule.id] = rule;
        });
        try {
            window.localStorage.setItem(this.KEY, JSON.stringify(all));
            return true;
        } catch (e) {
            return false;
        }
    },

    uid: function() {
        return 'rule-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    },

    // Placeholders such as {page:1} must not make URL parsing fail. Page rules
    // may also use a whole-URL placeholder ({idCodeRaw}/{cidCodeRaw}) when the
    // list/chapter id is already an absolute URL; baseUrl and categories cannot.
    urlForCheck: function(url, allowWholePlaceholder) {
        var text = String(url == null ? '' : url).trim();
        if (allowWholePlaceholder && /^\{[^{}]+\}$/.test(text)) return 'https://example.com/';
        return text.replace(/\{[^{}]*\}/g, '1');
    },

    isValidUrl: function(url, allowWholePlaceholder) {
        try {
            var u = new URL(this.urlForCheck(url, allowWholePlaceholder));
            return u.protocol === 'https:' || u.protocol === 'http:';
        } catch (e) {
            return false;
        }
    },

    isValidSelector: function(value) {
        return typeof value === 'string' && value.trim().length > 0 && value.length <= 300;
    },

    validateExtractor: function(field, label, errors) {
        if (!field || typeof field !== 'object' || Array.isArray(field)) {
            errors.push(label + ': must be an object');
            return;
        }
        var path = String(field.path || '').trim();
        var template = String(field.template || '').trim();
        if (!this.isValidSelector(field.selector) && !path && !template) {
            errors.push(label + ': selector or path is required');
        }
        var fn = field.function || 'text';
        if (['text', 'html', 'attr'].indexOf(fn) === -1) {
            errors.push(label + ': unsupported function "' + fn + '"');
        }
        if (fn === 'attr' && !String(field.param || '').trim()) {
            errors.push(label + ': attr requires param');
        }
        if (field.regex !== undefined) {
            if (typeof field.regex !== 'string' || !field.regex) {
                errors.push(label + ': regex must be a non-empty string');
            } else {
                try { new RegExp(field.regex); }
                catch (e) { errors.push(label + ': invalid regex'); }
            }
        }
    },

    validatePage: function(page, name, errors) {
        if (!page || typeof page !== 'object' || Array.isArray(page)) {
            errors.push('pages.' + name + ': must be an object');
            return;
        }
        if (!this.isValidUrl(page.url, true)) {
            errors.push('pages.' + name + '.url: must be an absolute http(s) URL');
        }
        if (!this.isValidSelector(page.item)) {
            errors.push('pages.' + name + '.item: selector is required');
        }
        var fields = page.fields || {};
        if (typeof fields !== 'object' || Array.isArray(fields)) {
            errors.push('pages.' + name + '.fields: must be an object');
            return;
        }
        Object.keys(fields).forEach(function(key) {
            if (page.decode === 'json' && typeof fields[key] === 'string') {
                if (!fields[key].trim()) errors.push('pages.' + name + '.fields.' + key + ': path is required');
                return;
            }
            this.validateExtractor(fields[key], 'pages.' + name + '.fields.' + key, errors);
        }, this);
        if (page.jsonCheck !== undefined) {
            if (!page.jsonCheck || typeof page.jsonCheck !== 'object' || Array.isArray(page.jsonCheck) ||
                !this.isValidSelector(page.jsonCheck.path)) {
                errors.push('pages.' + name + '.jsonCheck: object with a path is required');
            }
        }
        if (page.asObject !== undefined && typeof page.asObject !== 'boolean') {
            errors.push('pages.' + name + '.asObject: must be a boolean');
        }
        if (page.request !== undefined) {
            if (!page.request || typeof page.request !== 'object' || Array.isArray(page.request)) {
                errors.push('pages.' + name + '.request: must be an object');
            } else {
                var method = String(page.request.method || 'GET').toUpperCase();
                if (['GET', 'POST'].indexOf(method) === -1) {
                    errors.push('pages.' + name + '.request.method must be GET or POST');
                }
                if (page.request.body !== undefined && typeof page.request.body !== 'string') {
                    errors.push('pages.' + name + '.request.body must be a string');
                }
                if (page.request.contentType !== undefined && typeof page.request.contentType !== 'string') {
                    errors.push('pages.' + name + '.request.contentType must be a string');
                }
                if (page.request.proxy !== undefined && typeof page.request.proxy !== 'string') {
                    errors.push('pages.' + name + '.request.proxy must be a string');
                }
                if (page.request.kind !== undefined &&
                    ['text', 'json', 'post'].indexOf(String(page.request.kind)) === -1) {
                    errors.push('pages.' + name + '.request.kind must be text, json or post');
                }
                if (page.request.cacheBust !== undefined && typeof page.request.cacheBust !== 'boolean') {
                    errors.push('pages.' + name + '.request.cacheBust must be a boolean');
                }
                if (page.request.headers !== undefined) {
                    var headers = page.request.headers;
                    if (!headers || typeof headers !== 'object' || Array.isArray(headers)) {
                        errors.push('pages.' + name + '.request.headers must be an object');
                    } else {
                        Object.keys(headers).forEach(function(key) {
                            if (!/^[A-Za-z0-9-]+$/.test(key) || typeof headers[key] !== 'string') {
                                errors.push('pages.' + name + '.request.headers.' + key +
                                    ': header names and string values are required');
                            }
                        });
                    }
                }
            }
        }
    },

    validate: function(input) {
        var errors = [];
        if (!input || typeof input !== 'object' || Array.isArray(input)) {
            return { ok: false, errors: ['rule must be an object'] };
        }
        var rule = JSON.parse(JSON.stringify(input));
        if (rule.id === 'yuetingba') this.upgradeYuetingbaHttps(rule);
        rule.version = this.VERSION;
        rule.id = String(rule.id || this.uid()).trim();
        rule.name = String(rule.name || '').trim();
        rule.kind = String(rule.kind || 'comic').toLowerCase();
        // Local rules created before the kind merge used gallery; migrate them silently.
        if (rule.kind === 'gallery') rule.kind = 'comic';
        rule.baseUrl = String(rule.baseUrl || '').trim();
        rule.adult = !!rule.adult;
        // Adult video rules belong to the Porn/Adult module.
        if (rule.kind === 'video' && rule.adult === true) rule.kind = 'adult';
        rule.enabled = rule.enabled !== false;
        if (!rule.name) errors.push('name is required');
        if (this.KINDS.indexOf(rule.kind) === -1) {
            errors.push('kind must be one of: ' + this.KINDS.join(', '));
        }
        if (rule.baseUrl && !this.isValidUrl(rule.baseUrl)) {
            errors.push('baseUrl must be an absolute http(s) URL');
        }
        if (!rule.pages || typeof rule.pages !== 'object' || Array.isArray(rule.pages)) {
            errors.push('pages is required');
        } else {
            var names = Object.keys(rule.pages);
            if (!names.length) errors.push('pages must define at least one page');
            names.forEach(function(name) {
                if (['list', 'detail', 'content', 'search'].indexOf(name) === -1) {
                    errors.push('unknown page "' + name + '"');
                }
                this.validatePage(rule.pages[name], name, errors);
            }, this);
            if (!rule.pages.list) errors.push('pages.list is required for browsing');
        }
        if (rule.categories !== undefined) {
            if (!Array.isArray(rule.categories) || !rule.categories.length) {
                errors.push('categories must be a non-empty array when provided');
            } else {
                rule.categories.forEach(function(cat, i) {
                    if (!cat || typeof cat !== 'object' ||
                        !String(cat.id || '').trim() || !String(cat.name || '').trim() ||
                        !this.isValidUrl(cat.url)) {
                        errors.push('categories[' + i + ']: id, name and absolute http(s) url are required');
                    }
                }, this);
            }
        }
        if (rule.request !== undefined) {
            if (!rule.request || typeof rule.request !== 'object' || Array.isArray(rule.request)) {
                errors.push('request must be an object');
            } else {
                var method = String(rule.request.method || 'GET').toUpperCase();
                if (['GET', 'POST'].indexOf(method) === -1) {
                    errors.push('request.method must be GET or POST');
                }
                if (rule.request.body !== undefined && typeof rule.request.body !== 'string') {
                    errors.push('request.body must be a string');
                }
                if (rule.request.contentType !== undefined && typeof rule.request.contentType !== 'string') {
                    errors.push('request.contentType must be a string');
                }
                if (rule.request.proxy !== undefined && typeof rule.request.proxy !== 'string') {
                    errors.push('request.proxy must be a string');
                }
                if (rule.request.kind !== undefined &&
                    ['text', 'json', 'post'].indexOf(String(rule.request.kind)) === -1) {
                    errors.push('request.kind must be text, json or post');
                }
                if (rule.request.cacheBust !== undefined && typeof rule.request.cacheBust !== 'boolean') {
                    errors.push('request.cacheBust must be a boolean');
                }
                if (rule.request.headers !== undefined) {
                    var headers = rule.request.headers;
                    if (!headers || typeof headers !== 'object' || Array.isArray(headers)) {
                        errors.push('request.headers must be an object');
                    } else {
                        Object.keys(headers).forEach(function(key) {
                            if (!/^[A-Za-z0-9-]+$/.test(key) || typeof headers[key] !== 'string') {
                                errors.push('request.headers.' + key + ': header names and string values are required');
                            }
                        });
                    }
                }
            }
        }
        return { ok: errors.length === 0, errors: errors, rule: rule };
    },

    add: function(input) {
        var result = this.validate(input);
        if (!result.ok) return result;
        if (this.list().some(function(r) { return r.id === result.rule.id; })) {
            result.rule.id = this.uid();
        }
        var stored = this.storedList();
        stored.push(result.rule);
        if (!this.save(stored)) return { ok: false, errors: ['storage unavailable'] };
        return { ok: true, rule: result.rule };
    },

    update: function(id, input) {
        var result = this.validate(input);
        if (!result.ok) return result;
        result.rule.id = id;
        var stored = this.storedList();
        var replaced = false;
        stored = stored.map(function(r) {
            if (r.id !== id) return r;
            replaced = true;
            return result.rule;
        });
        // Editing an unmodified built-in copies it into the store so the edited
        // version wins over the shipped definition (list() dedupes by id).
        if (!replaced && this.builtinList().some(function(r) { return r.id === id; })) {
            stored.push(result.rule);
        } else if (!replaced && !this.builtinList().some(function(r) { return r.id === id; })) {
            return { ok: false, errors: ['unknown rule id'] };
        }
        if (!this.save(stored)) return { ok: false, errors: ['storage unavailable'] };
        return { ok: true, rule: result.rule };
    },

    remove: function(id) {
        if (this.BUILTIN_RULES.some(function(r) { return r.id === id; })) {
            var deleted = this.builtinDeleted();
            if (deleted.indexOf(id) === -1) deleted.push(id);
            try { window.localStorage.setItem(this.BUILTIN_DELETED_KEY, JSON.stringify(deleted)); } catch (e) { /* ignore */ }
        }
        this.save(this.storedList().filter(function(r) { return r.id !== id; }));
    },

    // Back to the shipped state: drop user-defined and edited rules plus the
    // enable/delete overrides that shadow the built-in defaults.
    restoreDefaults: function() {
        try {
            window.localStorage.removeItem(this.KEY);
            window.localStorage.removeItem(this.BUILTIN_ENABLED_KEY);
            window.localStorage.removeItem(this.BUILTIN_DELETED_KEY);
            return true;
        } catch (e) {
            return false;
        }
    },

    setEnabled: function(id, enabled) {
        var rule = this.get(id);
        if (!rule) return;
        if (this.BUILTIN_RULES.some(function(r) { return r.id === id; })) {
            var map = this.builtinEnabled();
            map[id] = !!enabled;
            try { window.localStorage.setItem(this.BUILTIN_ENABLED_KEY, JSON.stringify(map)); } catch (e) { /* ignore */ }
            // An edited built-in is stored explicitly and wins in list(), so
            // the stored copy's enabled flag must follow the toggle as well.
            var stored = this.storedList();
            var changed = false;
            stored = stored.map(function(r) {
                if (r.id !== id || r.enabled === !!enabled) return r;
                changed = true;
                return Object.assign({}, r, { enabled: !!enabled });
            });
            if (changed) this.save(stored);
            return;
        }
        this.update(id, Object.assign({}, rule, { enabled: !!enabled }));
    },

    importJSON: function(text) {
        var data;
        try { data = JSON.parse(String(text || '')); }
        catch (e) { return { ok: false, errors: ['invalid JSON'] }; }
        var rules = Array.isArray(data) ? data : [data];
        var result = { ok: true, errors: [], added: [] };
        rules.forEach(function(item) {
            var added = this.add(item);
            if (added.ok) result.added.push(added.rule);
            else { result.ok = false; result.errors = result.errors.concat(added.errors); }
        }, this);
        return result;
    },

    exportJSON: function(id) {
        return JSON.stringify(id ? this.get(id) : this.list(), null, 2);
    },

    // Shared with the Settings UI so the adult filter/badge follows exactly
    // the same gate as module source dropdowns.
    adultVisible: function() {
        try {
            return window.localStorage.getItem('adult') === 'open' &&
                window.localStorage.getItem('bannedcountries') !== 'true';
        } catch (e) { return false; }
    },

    // Consumers filter by kind, enabled state and the existing adult gate.
    getEnabled: function(kind) {
        var adultOpen = this.adultVisible();
        return this.list().filter(function(rule) {
            if (!rule.enabled) return false;
            if (kind && rule.kind !== kind) return false;
            if (rule.adult && !adultOpen) return false;
            return true;
        });
    }
};

if (typeof module !== 'undefined' && module.exports) module.exports = RuleSources;

