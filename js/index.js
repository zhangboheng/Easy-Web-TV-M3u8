/**
 * Easy Web TV - Main Application
 * Native JavaScript (No jQuery)
 * @version 8.7.5
 */

// Keep the visible version badge in sync with js/version.js (v8.7.5).
document.addEventListener('DOMContentLoaded', function () {
    var el = document.getElementById('app-version');
    if (el && window.EWTV_VERSION) el.textContent = window.EWTV_VERSION;
});

// Adult card copy comes from the shared dictionary (button / mobile_p7).
const ConfirmDialog = {
    hasModal: function() {
        return false;
    },

    show: function(title, message, onConfirm, confirmLabel, cancelLabel, danger) {
        // The themed ConfirmModal is attached to window by the app shell.
        if (typeof window.ConfirmModal !== 'undefined' && typeof window.ConfirmModal.show === 'function') {
            window.ConfirmModal.show(title, message, onConfirm, confirmLabel, cancelLabel, danger);
        } else if (onConfirm) {
            onConfirm();
        }
    }
};

// Keep Tab inside a dialog. Without this, focus walks out to the page behind the
// overlay, which keyboard and screen-reader users cannot see. Shared by the
// settings panel and the themed confirm dialog, because either one can be the
// topmost layer.
function trapFocusWithin(container, e) {
    if (!container || !e || e.key !== 'Tab') return;
    var nodes = Array.prototype.filter.call(
        container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
        function(el) { return el.getClientRects().length > 0; }
    );
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    // Clicking a non-focusable part of an overlay leaves focus on the document,
    // and Tab would then restart from behind the dialog. Pull it back in, but
    // only when focus was lost: a different dialog on top must keep its own ring.
    var active = document.activeElement;
    if (!active || active === document.body || active === document.documentElement) {
        e.preventDefault();
        first.focus();
        return;
    }
    if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
    } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
    }
}

// Themed confirmation modal - replaces browser-native confirm/alert dialogs.
const ConfirmModal = {
    onConfirm: null,
    lastFocused: null,

    init: function() {
        DOM.on('#confirm-modal-ok', 'click', function() {
            var callback = ConfirmModal.onConfirm;
            ConfirmModal.hide();
            if (callback) callback();
        });
        DOM.on('#confirm-modal-cancel', 'click', function() {
            ConfirmModal.hide();
        });
        DOM.on('#confirm-modal-overlay', 'click', function() {
            ConfirmModal.hide();
        });
        document.addEventListener('keydown', function(e) {
            if (!DOM.hasClass('#confirm-modal', 'show')) return;
            // Escape belongs to this dialog alone. The settings panel also
            // listens for Escape and must not close underneath it.
            if (e.key === 'Escape') {
                e.preventDefault();
                ConfirmModal.hide();
                return;
            }
            // It can stack on top of the settings panel, so it owns Tab while
            // visible; otherwise both traps fight over the focus ring.
            if (e.key === 'Tab') {
                trapFocusWithin(DOM.$('#confirm-modal'), e);
            }
        });
    },

    show: function(title, message, onConfirm, confirmLabel, cancelLabel, danger) {
        var modal = DOM.$('#confirm-modal');
        var overlay = DOM.$('#confirm-modal-overlay');
        if (!modal || !overlay) {
            // Should never happen in the app shell, but keep behavior sane.
            if (onConfirm) onConfirm();
            return;
        }
        this.onConfirm = onConfirm || null;
        var titleEl = DOM.$('#confirm-modal-title');
        var messageEl = DOM.$('#confirm-modal-message');
        var okBtn = DOM.$('#confirm-modal-ok');
        var cancelBtn = DOM.$('#confirm-modal-cancel');
        if (titleEl) titleEl.textContent = title || ProxySettings.t('dialog_confirm', 'Confirm');
        if (messageEl) messageEl.textContent = message || '';
        if (okBtn) okBtn.textContent = confirmLabel || ProxySettings.t('dialog_confirm', 'Confirm');
        if (cancelBtn) cancelBtn.textContent = cancelLabel || ProxySettings.t('dialog_cancel', 'Cancel');
        DOM.toggleClass(okBtn, 'danger', Boolean(danger));
        DOM.toggleClass(modal, 'danger', Boolean(danger));
        DOM.addClass(overlay, 'show');
        DOM.addClass(modal, 'show');
        modal.setAttribute('aria-hidden', 'false');
        overlay.setAttribute('aria-hidden', 'false');
        // Remember the opener so cancelling returns focus to the button that
        // started the action instead of dropping it on <body>.
        this.lastFocused = document.activeElement;
        if (okBtn) okBtn.focus();
    },

    hide: function() {
        var modal = DOM.$('#confirm-modal');
        var overlay = DOM.$('#confirm-modal-overlay');
        var restore = this.lastFocused;
        this.onConfirm = null;
        this.lastFocused = null;
        DOM.removeClass(modal, 'show');
        DOM.removeClass(overlay, 'show');
        if (modal) modal.setAttribute('aria-hidden', 'true');
        if (overlay) overlay.setAttribute('aria-hidden', 'true');
        if (restore && typeof restore.focus === 'function' && document.contains(restore)) {
            restore.focus();
        }
    }
};

// Expose for catalogues (novel/music) that do not load the app shell.
window.ConfirmModal = ConfirmModal;

// Catalogues include this file without style.css; keep the shared modal themed.
if (!DOM.$('#confirm-modal-styles')) {
    var modalStyle = document.createElement('style');
    modalStyle.id = 'confirm-modal-styles';
    modalStyle.textContent = [
        '.confirm-modal-overlay{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.8);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);z-index:11000;display:none}',
        '.confirm-modal-overlay.show{display:block}',
        '.confirm-modal{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(.95);width:calc(100% - 40px);max-width:420px;padding:28px 24px 24px;border-radius:20px;background:linear-gradient(180deg,#1f1f1f,#1a1a1a);border:1px solid rgba(255,255,255,.08);box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 0 1px rgba(163,0,27,.25);color:#fff;text-align:center;z-index:11001;display:none;opacity:0;transition:opacity .2s ease,transform .2s ease}',
        '.confirm-modal.show{display:block;opacity:1;transform:translate(-50%,-50%) scale(1)}',
        '.confirm-modal-icon{display:flex;align-items:center;justify-content:center;width:56px;height:56px;margin:0 auto 16px;border-radius:50%;background:rgba(163,0,27,.16);color:#ff4d5e}',
        '.confirm-modal h3{margin:0 0 12px;font-size:20px}',
        '.confirm-modal p{margin:0 0 24px;color:rgba(255,255,255,.7);font-size:14px;line-height:1.6}',
        '.confirm-modal-actions{display:flex;gap:12px;justify-content:center}',
        '.confirm-modal-btn{min-width:110px;padding:10px 18px;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:rgba(255,255,255,.06);color:#fff;font-size:14px;cursor:pointer}',
        '.confirm-modal-btn:hover{background:rgba(255,255,255,.12)}',
        '.confirm-modal-btn.primary{background:#a3001b;border-color:#a3001b}',
        '.confirm-modal-btn.primary:hover{background:#c40022}',
        '[data-theme="dark"] .confirm-modal{background:linear-gradient(180deg,#2a2a2a,#202020)}'
    ].join('');
    (document.head || document.documentElement).appendChild(modalStyle);
}
if (!DOM.$('#confirm-modal')) {
    var modalOverlay = document.createElement('div');
    modalOverlay.id = 'confirm-modal-overlay';
    modalOverlay.className = 'confirm-modal-overlay';
    modalOverlay.setAttribute('aria-hidden', 'true');
    var modal = document.createElement('div');
    modal.id = 'confirm-modal';
    modal.className = 'confirm-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('aria-labelledby', 'confirm-modal-title');
    modal.innerHTML = '<div class="confirm-modal-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg></div><h3 id="confirm-modal-title">Confirm</h3><p id="confirm-modal-message"></p><div class="confirm-modal-actions"><button id="confirm-modal-cancel" class="confirm-modal-btn">Cancel</button><button id="confirm-modal-ok" class="confirm-modal-btn primary">Confirm</button></div>';
    if (document.body) {
        document.body.appendChild(modalOverlay);
        document.body.appendChild(modal);
    }
}
// Loading and Error handling utilities
const LoadingManager = {
    show: function() {
        DOM.addClass('#loading-overlay', 'active');
    },
    hide: function() {
        DOM.removeClass('#loading-overlay', 'active');
    }
};

const ErrorToast = {
    show: function(message, duration) {
        duration = duration || 3000;
        var toast = DOM.$('#error-toast');
        var errorMsg = DOM.find(toast, '.error-message');
        if (errorMsg) {
            errorMsg.textContent = message;
        }
        DOM.addClass(toast, 'show');
        setTimeout(function() {
            DOM.removeClass(toast, 'show');
        }, duration);
    },
    hide: function() {
        DOM.removeClass('#error-toast', 'show');
    }
};

// Keyboard Navigation Manager
const KeyboardManager = {
    modalVisible: false,
    
    // Category routes for quick navigation
    categoryRoutes: {
        1: 'routes/tv.html',              // TV Channels
        2: 'routes/comprehensive.html',   // Movies & Series
        3: 'routes/radio.html?t=1',       // Radio Stations
        4: 'routes/novel.html',           // Novels
        5: 'routes/manga.html',           // Manga
        6: 'routes/music.html',           // Music
        7: 'routes/game.html'             // Games
    },
    
    init: function() {
        this.bindEvents();
        this.checkFirstVisit();
    },
    
    bindEvents: function() {
        // Keyboard shortcuts
        document.addEventListener('keydown', function(e) {
            // Ignore shortcuts when typing in input fields.
            // e.target may be a Document/Window when the event is dispatched
            // programmatically, and those do not implement matches().
            var target = e.target;
            if (target instanceof Element && target.matches('input, textarea, select')) {
                return;
            }
            
            // Close modal/menu with ESC
            if (e.key === 'Escape') {
                KeyboardManager.closeAll();
                return;
            }

            // "Toggle Menu" is allowed to close the Settings panel even though
            // it is a dialog; other dialogs must keep their own shortcuts.
            if ((e.key === 'm' || e.key === 'M') &&
                DOM.hasClass('#settings-modal', 'show') &&
                !document.querySelector('#confirm-modal.show, #keyboard-modal.show, ' +
                    '#version-history-modal.show, #age-confirm-modal.show')) {
                SettingsModal.hide();
                e.preventDefault();
                return;
            }

            // While a dialog owns the screen, the navigation/theme/share
            // shortcuts must not act behind it: "t" would flip the theme under
            // an open Settings panel, "3" would navigate away from it. Escape
            // stays above this gate so every dialog is still keyboard-closable.
            if (document.querySelector('#settings-modal.show, #confirm-modal.show, ' +
                    '#keyboard-modal.show, #version-history-modal.show, #age-confirm-modal.show')) {
                return;
            }

            // Number keys 1-7 for quick navigation
            if (e.key >= '1' && e.key <= '7') {
                KeyboardManager.navigateToCategory(parseInt(e.key));
                e.preventDefault();
                return;
            }
            
            // Show keyboard help with ?
            if (e.key === '?' && !KeyboardManager.modalVisible) {
                KeyboardManager.showModal();
                e.preventDefault();
                return;
            }
            
            // Toggle menu with M
            if (e.key === 'm' || e.key === 'M') {
                KeyboardManager.toggleMenu();
                e.preventDefault();
                return;
            }
            
            // Toggle theme with T
            if (e.key === 't' || e.key === 'T') {
                ThemeManager.toggleTheme();
                e.preventDefault();
                return;
            }
            
            // Share with S
            if (e.key === 's' || e.key === 'S') {
                ShareManager.share();
                e.preventDefault();
                return;
            }
        });
        
        // Close modal on overlay click
        DOM.on('#keyboard-modal-overlay', 'click', function() {
            KeyboardManager.hideModal();
        });
        
        // Close modal on close button click
        DOM.on('#keyboard-modal .close-btn', 'click', function() {
            KeyboardManager.hideModal();
        });
        
        // Close guide tooltip
        DOM.on('#guide-tooltip .close-guide', 'click', function() {
            KeyboardManager.hideGuide();
            localStorage.setItem('guideShown', 'true');
        });
        
        // Keyboard help button in header
        DOM.on('#keyboard-help-btn', 'click', function(e) {
            e.stopPropagation();
            KeyboardManager.showModal();
        });
    },
    
    navigateToCategory: function(index) {
        var route = this.categoryRoutes[index];
        if (route) {
            // Show loading indicator
            LoadingManager.show();
            // Navigate to the category
            window.location.href = route;
        }
    },
    
    showModal: function() {
        DOM.addClass('#keyboard-modal', 'show');
        DOM.addClass('#keyboard-modal-overlay', 'show');
        this.modalVisible = true;
    },
    
    hideModal: function() {
        DOM.removeClass('#keyboard-modal', 'show');
        DOM.removeClass('#keyboard-modal-overlay', 'show');
        this.modalVisible = false;
    },
    
    closeAll: function() {
        // Close keyboard modal
        this.hideModal();
        
        // Close side navigation
        var sidenav = DOM.$('#mySidenav');
        var main = DOM.$('#main');
        var btn = DOM.$('#menu-toggle-btn');
        
        if (DOM.isVisible(sidenav)) {
            main.style.marginRight = '0';
            DOM.hide(sidenav);
            btn.setAttribute('aria-expanded', 'false');
        }
        
        // Close any open dialogs
        var logbox = DOM.$('#logbox');
        var infobox = DOM.$('#infobox');
        
        if (logbox && DOM.isVisible(logbox)) {
            window.location.href = '#';
        }
        if (infobox && DOM.isVisible(infobox)) {
            window.location.href = '#';
        }
        
        // Close age confirmation modal
        var ageModal = DOM.$('#age-confirm-modal');
        var ageOverlay = DOM.$('#age-confirm-overlay');
        if (DOM.hasClass(ageModal, 'show')) {
            DOM.removeClass(ageModal, 'show');
            DOM.removeClass(ageOverlay, 'show');
        }
    },
    
    toggleMenu: function() {
        // The header menu button opens Settings; the old #mySidenav is gone.
        // Keep the documented M shortcut on the same open/close path so it
        // cannot silently toggle a hidden legacy element.
        if (typeof SettingsModal !== 'undefined') {
            if (SettingsModal.isOpen) {
                SettingsModal.hide();
            } else {
                SettingsModal.show();
            }
            return;
        }
    },
    
    checkFirstVisit: function() {
        // Show guide tooltip on first visit
        if (!localStorage.getItem('guideShown')) {
            setTimeout(function() {
                DOM.addClass('#guide-tooltip', 'show');
                // Auto hide after 8 seconds (longer for better visibility)
                setTimeout(function() {
                    KeyboardManager.hideGuide();
                    localStorage.setItem('guideShown', 'true');
                }, 8000);
            }, 1500);
        }
    },
    
    hideGuide: function() {
        DOM.removeClass('#guide-tooltip', 'show');
    }
};

// Theme Manager - Dark/Light mode toggle
const ThemeManager = {
    init: function() {
        this.loadSavedTheme();
        this.bindEvents();
    },
    
    // The stored mode, migrating installs that predate themeMode: their only
    // signal is theme=dark, and defaulting to "light" flipped a dark-theme user
    // back to light (and rewrote the key) on the first load after the upgrade.
    readMode: function() {
        var mode = localStorage.getItem('themeMode');
        if (mode === 'light' || mode === 'dark' || mode === 'system') return mode;
        return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
    },

    loadSavedTheme: function() {
        // 导入/导出分享的是 themeMode 这个独立键：theme 继续只保存 light/dark
        // 的实际取值，避免其他页面读到 "system" 后误判成暗色。
        var savedMode = this.readMode();
        var mql = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)')) || null;
        var resolved = savedMode === 'system'
            ? ((mql && mql.matches) ? 'dark' : 'light')
            : savedMode;
        var themeSetting = DOM.$('#theme-mode-select');
        if (themeSetting && themeSetting.value !== savedMode) themeSetting.value = savedMode;
        this.applyTheme(resolved);
        this.syncControls(resolved);
    },

    // Keep writing theme=light/dark (other pages rely on it). 'system' is
    // persisted separately as themeMode and resolved through matchMedia.
    applyTheme: function(theme) {
        if (theme === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
        localStorage.setItem('theme', theme);
    },

    // Explicit mode selection: light / dark / system.
    setMode: function(mode) {
        var chosen = ['light', 'dark', 'system'].indexOf(mode) !== -1 ? mode : 'light';
        var mql = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)')) || null;
        var effective = chosen === 'system'
            ? ((mql && mql.matches) ? 'dark' : 'light')
            : chosen;
        localStorage.setItem('themeMode', chosen);
        this.applyTheme(effective);
        var select = DOM.$('#theme-mode-select');
        if (select && select.value !== chosen) select.value = chosen;
        this.syncControls(effective);
    },

    toggleTheme: function() {
        // The quick toggle always produces a concrete mode, even in system mode.
        var current = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
        this.setMode(current === 'light' ? 'dark' : 'light');
    },

    syncControls: function(effective) {
        var toggle = DOM.$('#settings-theme-toggle');
        if (toggle) toggle.checked = effective === 'dark';
        var btn = DOM.$('#theme-toggle');
        if (btn) {
            // Resolved per language: a hardcoded English label would be
            // announced on top of a translated UI.
            btn.setAttribute('aria-label', effective === 'dark'
                ? ProxySettings.t('aria_switch_to_light', 'Switch to light mode')
                : ProxySettings.t('aria_switch_to_dark', 'Switch to dark mode'));
        }
    },

    bindEvents: function() {
        // Theme toggle button in menu
        DOM.on('#theme-toggle-menu', 'click', function() {
            ThemeManager.toggleTheme();
        });
        
        // Theme toggle button in header
        DOM.on('#theme-toggle', 'click', function(e) {
            e.stopPropagation();
            ThemeManager.toggleTheme();
        });

        // Appearance page: explicit mode select.
        DOM.on('#theme-mode-select', 'change', function() {
            ThemeManager.setMode(this.value);
        });

        // Live OS changes only matter in system mode.
        if (window.matchMedia) {
            var mql = window.matchMedia('(prefers-color-scheme: dark)');
            var handler = function() {
                if (localStorage.getItem('themeMode') !== 'system') return;
                ThemeManager.applyTheme(mql.matches ? 'dark' : 'light');
                ThemeManager.syncControls(mql.matches ? 'dark' : 'light');
            };
            if (mql.addEventListener) mql.addEventListener('change', handler);
            else if (mql.addListener) mql.addListener(handler);
        }
    }
};

// Share Manager - Web Share API
const ShareManager = {
    init: function() {
        this.bindEvents();
    },
    
    bindEvents: function() {
        // Share button in menu
        DOM.on('#share-btn-menu', 'click', function() {
            ShareManager.share();
        });
        
        // Share button in header
        DOM.on('#share-btn', 'click', function(e) {
            e.stopPropagation();
            ShareManager.share();
        });
    },
    
    share: function() {
        var shareData = {
            title: 'Easy Web TV - Online SmartTV',
            text: 'Watch 6000+ TV channels, movies, series, anime, listen to 28000+ radio stations, read novels, manga, and play games!',
            url: window.location.href
        };
        
        if (navigator.share) {
            navigator.share(shareData)
                .then(function() {
                    console.log('Shared successfully');
                })
                .catch(function(err) {
                    console.error('Share failed:', err);
                    ShareManager.fallbackShare();
                });
        } else {
            ShareManager.fallbackShare();
        }
    },
    
    fallbackShare: function() {
        // Fallback: copy URL to clipboard
        var url = window.location.href;
        
        if (navigator.clipboard) {
            navigator.clipboard.writeText(url)
                .then(function() {
                    ErrorToast.show(ProxySettings.t('app_link_copied', 'Link copied to clipboard!'), 2000);
                })
                .catch(function(err) {
                    console.error('Clipboard write failed:', err);
                    ShareManager.legacyCopy(url);
                });
        } else {
            ShareManager.legacyCopy(url);
        }
    },
    
    legacyCopy: function(text) {
        var textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
            document.execCommand('copy');
            ErrorToast.show(ProxySettings.t('app_link_copied', 'Link copied to clipboard!'), 2000);
        } catch (err) {
            console.error('Legacy copy failed:', err);
            ErrorToast.show(ProxySettings.t('app_share_unsupported', 'Sharing is not supported on this device'), 3000);
        }
        
        document.body.removeChild(textArea);
    }
};

// PWA Install Manager
const InstallManager = {
    deferredPrompt: null,
    
    init: function() {
        this.bindEvents();
        this.listenForPrompt();
    },
    
    listenForPrompt: function() {
        window.addEventListener('beforeinstallprompt', function(e) {
            e.preventDefault();
            InstallManager.deferredPrompt = e;
            
            // Show install prompt after a delay
            setTimeout(function() {
                if (!localStorage.getItem('pwaInstallDismissed')) {
                    DOM.addClass('#install-prompt', 'show');
                }
            }, 3000);
        });
        
        // Listen for successful installation
        window.addEventListener('appinstalled', function() {
            InstallManager.deferredPrompt = null;
            DOM.removeClass('#install-prompt', 'show');
            ErrorToast.show(ProxySettings.t('app_installed', 'App installed successfully!'), 3000);
        });
    },
    
    bindEvents: function() {
        DOM.on('#install-accept', 'click', function() {
            InstallManager.install();
        });
        
        DOM.on('#install-dismiss', 'click', function() {
            InstallManager.dismiss();
        });
    },
    
    install: function() {
        if (this.deferredPrompt) {
            this.deferredPrompt.prompt();
            this.deferredPrompt.userChoice
                .then(function(choiceResult) {
                    if (choiceResult.outcome === 'accepted') {
                        console.log('User accepted the install prompt');
                    } else {
                        console.log('User dismissed the install prompt');
                    }
                    InstallManager.deferredPrompt = null;
                    DOM.removeClass('#install-prompt', 'show');
                });
        }
    },
    
    dismiss: function() {
        DOM.removeClass('#install-prompt', 'show');
        localStorage.setItem('pwaInstallDismissed', 'true');
    }
};

// Scroll Animation Manager
const ScrollAnimationManager = {
    init: function() {
        this.observeElements();
    },
    
    observeElements: function() {
        // Use Intersection Observer for fade-in animations
        if ('IntersectionObserver' in window) {
            var observer = new IntersectionObserver(function(entries) {
                entries.forEach(function(entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('visible');
                    }
                });
            }, {
                threshold: 0.1,
                rootMargin: '0px 0px -50px 0px'
            });
            
            DOM.$$('.fade-in').forEach(function(el) {
                observer.observe(el);
            });
        } else {
            // Fallback for browsers without Intersection Observer
            DOM.$$('.fade-in').forEach(function(el) {
                el.classList.add('visible');
            });
        }
    }
};

// Update Adult Content Item text when language changes. The values live in the
// shared dictionary; this only repaints the dynamically appended card.
function updateAdultContentItem() {
    var adultItem = document.querySelector('li[data-adult="true"]');
    if (!adultItem) return;
    var button = adultItem.querySelector('button.stylebtn');
    if (button && typeof ewtvT === 'function') button.textContent = ewtvT('button');
    var desc = adultItem.querySelector('p');
    if (desc && typeof ewtvT === 'function') desc.textContent = ewtvT('mobile_p7');
}

// Expose function globally for translator.js to call
window.updateAdultContentItem = updateAdultContentItem;

// Age Confirmation Modal Manager
const AgeConfirmModal = {
    pendingCheckbox: null,
    
    init: function() {
        this.bindEvents();
    },
    
    bindEvents: function() {
        // Yes button click
        DOM.on('#age-confirm-yes', 'click', function() {
            AgeConfirmModal.confirmYes();
        });
        
        // No button click
        DOM.on('#age-confirm-no', 'click', function() {
            AgeConfirmModal.confirmNo();
        });
        
        // Close on overlay click
        DOM.on('#age-confirm-overlay', 'click', function() {
            AgeConfirmModal.confirmNo();
        });
        
        // Close on ESC key
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && DOM.hasClass('#age-confirm-modal', 'show')) {
                AgeConfirmModal.confirmNo();
            }
        });
    },
    
    show: function(checkbox) {
        this.pendingCheckbox = checkbox;
        DOM.addClass('#age-confirm-modal', 'show');
        DOM.addClass('#age-confirm-overlay', 'show');
        var modal = DOM.$('#age-confirm-modal');
        var overlay = DOM.$('#age-confirm-overlay');
        if (modal) modal.setAttribute('aria-hidden', 'false');
        if (overlay) overlay.setAttribute('aria-hidden', 'false');
    },
    
    hide: function() {
        DOM.removeClass('#age-confirm-modal', 'show');
        DOM.removeClass('#age-confirm-overlay', 'show');
        var modal = DOM.$('#age-confirm-modal');
        var overlay = DOM.$('#age-confirm-overlay');
        if (modal) modal.setAttribute('aria-hidden', 'true');
        if (overlay) overlay.setAttribute('aria-hidden', 'true');
        this.pendingCheckbox = null;
    },
    
    confirmYes: function() {
        if (this.pendingCheckbox) {
            this.pendingCheckbox.checked = true;
            var buttonText = (typeof ewtvT === 'function') ? ewtvT('button') : 'Enter';
            var descText = (typeof ewtvT === 'function') ? ewtvT('mobile_p7') : 'Porn Videos...';
            var mobile = DOM.$('.mobile');
            if (mobile) {
                DOM.append(mobile, `<li data-adult="true"><img src="images/sex.svg" /><dd><a href="routes/adult.html"><button class="stylebtn" data-i18n="button">${buttonText}</button></a></dd><p data-i18n="mobile_p7">${descText}</p></li>`);
            }
            window.localStorage.setItem('adult', 'open');
            SettingsModal.syncPornVisibility();
        }
        this.hide();
    },
    
    confirmNo: function() {
        if (this.pendingCheckbox) {
            this.pendingCheckbox.checked = false;
        }
        // Remove the adult content item by its unique identifier
        var mobile = DOM.$('.mobile');

        if (mobile) {
            var adultItem = mobile.querySelector('li[data-adult="true"]');
            if (adultItem) adultItem.remove();
        }
        localStorage.removeItem('adult');
        this.hide();
    }
};

// Version history modal: shows the update log when the version badge in
// Settings > About is clicked. The log entries live in .scrollidbar and are
// filled on DOMContentLoaded, so this module only handles presentation.
const VersionHistoryModal = {
    isOpen: false,
    lastFocused: null,

    show: function() {
        var modal = DOM.$('#version-history-modal');
        var overlay = DOM.$('#version-history-overlay');
        var content = DOM.$('#version-history-content');
        var source = DOM.$('#logbox .scrollidbar') || DOM.$('.scrollidbar');
        if (!modal || !overlay || !content) return;

        if (source && !content.innerHTML.trim()) {
            content.innerHTML = source.innerHTML;
        }
        // Localize the close button's accessible label using the active language.
        var closeBtn = modal.querySelector('.version-history-close');
        if (closeBtn && typeof translations !== 'undefined') {
            var lang = window.localStorage.getItem('preferredLanguage') ||
                       window.localStorage.getItem('languages') || 'en';
            var dict = translations[lang] || translations['en'];
            if (dict && dict.version_history_close) {
                closeBtn.setAttribute('aria-label', dict.version_history_close);
            }
        }
        DOM.addClass(overlay, 'show');
        DOM.addClass(modal, 'show');
        this.isOpen = true;

        // Return focus to the version row on close, not to <body>.
        this.lastFocused = document.activeElement;
        if (closeBtn) closeBtn.focus();
    },

    hide: function() {
        var modal = DOM.$('#version-history-modal');
        var overlay = DOM.$('#version-history-overlay');
        if (!modal || !overlay) return;
        var restore = this.lastFocused;
        this.lastFocused = null;
        DOM.removeClass(overlay, 'show');
        DOM.removeClass(modal, 'show');
        this.isOpen = false;
        if (restore && typeof restore.focus === 'function' && document.contains(restore)) {
            restore.focus();
        }
    },

    bindEvents: function() {
        var btn = DOM.$('#version-history-btn');
        if (btn) {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                VersionHistoryModal.show();
            });
        }
        DOM.on('#version-history-overlay', 'click', function() {
            VersionHistoryModal.hide();
        });
        DOM.on('#version-history-modal .version-history-close', 'click', function() {
            VersionHistoryModal.hide();
        });
        document.addEventListener('keydown', function(e) {
            if (!VersionHistoryModal.isOpen) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                VersionHistoryModal.hide();
                return;
            }
            // This dialog sits on top of the settings panel, so it owns Tab.
            if (e.key === 'Tab') {
                e.stopPropagation();
                trapFocusWithin(DOM.$('#version-history-modal'), e);
            }
        }, true);
    }
};

// Proxy settings UI: manage user-defined CORS proxies in localStorage.
// Built-in proxies are shown read-only from ProxyConfig.getBuiltins().
const ProxySettings = {
    // In-memory probe results, keyed by custom proxy id. Rendered as badges;
    // deliberately not persisted so a fresh visit re-checks live status.
    _testResults: {},

    t: function(key, fallback) {
        try {
            if (typeof translations !== 'undefined') {
                var lang = window.localStorage.getItem('preferredLanguage') ||
                           window.localStorage.getItem('languages') || 'en';
                // Resolve aliases (e.g. 'zh' -> 'zh-CN') the same way
                // applyTranslation() does, otherwise inline-rendered settings
                // texts fall back to the English fallback under alias codes.
                if (typeof getNormalizedLanguage === 'function') {
                    lang = getNormalizedLanguage(lang);
                }
                var dict = translations[lang] || translations['en'];
                if (dict && dict[key]) return dict[key];
            }
        } catch (e) { /* ignore */ }
        return fallback;
    },

    escapeHtml: function(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    showError: function(key, fallback) {
        var el = DOM.$('#proxy-error');
        if (el) el.textContent = this.t(key, fallback);
    },

    clearError: function() {
        var el = DOM.$('#proxy-error');
        if (el) el.textContent = '';
    },

    render: function() {
        var self = this;
        var builtinEl = DOM.$('#proxy-builtin-list');
        var customEl = DOM.$('#proxy-custom-list');
        if (!builtinEl || !customEl || typeof ProxyConfig === 'undefined') return;

        // Read the health cache once per render (not once per row): getHealth()
        // parses localStorage, and the list can hold several built-ins.
        var health = (typeof ProxyConfig.getHealth === 'function') ? ProxyConfig.getHealth() : [];

        var dragHint = self.escapeHtml(self.t('settings_drag_hint', 'Drag to reorder'));
        var builtinHandleTitle = self.escapeHtml(self.t('settings_drag_handle', 'Drag handle'));
        var builtinNames = ProxyConfig.getBuiltins();
        builtinEl.innerHTML = builtinNames.map(function(item, index) {
            // "Built-in 1/2/3" is a name the user reads, so it follows the UI
            // language ("内置 {n}"); {n} keeps the position stable.
            var displayName = self.t('settings_proxy_builtin_n', 'Built-in {n}')
                .replace('{n}', String(index + 1));
            // Show the cooldown state so the user can tell why a proxy is being
            // skipped (see ProxyConfig.getHealth()).
            var rec = null;
            for (var i = 0; i < health.length; i++) {
                if (health[i].url === item.url) { rec = health[i]; break; }
            }
            var badge = '';
            if (rec && rec.coolingDown) {
                var mins = Math.max(1, Math.ceil(rec.remainingMs / 60000));
                badge = '<span class="proxy-badge proxy-badge-cooldown" title="' +
                    self.escapeHtml(self.t('settings_proxy_cooldown', 'Temporarily skipped after a failure')) +
                    '">⏳ ' + mins + ' min</span>';
            }
            return '<div class="proxy-item proxy-item-builtin proxy-item-draggable" data-id="' + self.escapeHtml(item.id) + '" draggable="true" title="' + dragHint + '">' +
                '<span class="proxy-drag-handle" title="' + builtinHandleTitle + '">⠿</span>' +
                '<span class="proxy-lock" title="' + self.escapeHtml(self.t('settings_proxy_builtin', 'Built-in (read-only)')) + '">🔒</span>' +
                '<div class="proxy-item-body">' +
                    '<div class="proxy-item-name">' + self.escapeHtml(displayName) + badge + '</div>' +
                    '<div class="proxy-item-url">' + self.escapeHtml(item.url) + '</div>' +
                '</div>' +
            '</div>';
        }).join('');

        var custom = ProxyConfig.getCustom();
        customEl.innerHTML = custom.map(function(item) {
            var toggleLabel = item.enabled ? self.t('settings_proxy_disable', 'Disable') : self.t('settings_proxy_enable', 'Enable');
            var result = self._testResults[item.id];
            var testBadge = '';
            if (result) {
                var cls = result.ok ? 'ok' : 'fail';
                var label = result.ok
                    ? self.t('settings_proxy_test_ok', 'OK')
                    : self.t('settings_proxy_test_fail', 'Failed');
                testBadge = '<span class="proxy-test-badge ' + cls + '" title="' +
                    (result.via ? self.escapeHtml(result.via) : '') + '">' +
                    (result.ok ? '✓ ' : '✗ ') + self.escapeHtml(label) + ' · ' + result.ms + 'ms</span>';
            }
            var dragHint = self.escapeHtml(self.t('settings_drag_hint', 'Drag to reorder'));
            return '<div class="proxy-item proxy-item-draggable" data-id="' + self.escapeHtml(item.id) + '" draggable="true" title="' + dragHint + '">' +
                '<span class="proxy-drag-handle" title="' + self.escapeHtml(self.t('settings_drag_handle', 'Drag handle')) + '">⠿</span>' +
                '<div class="proxy-item-body">' +
                    '<div class="proxy-item-name">' + self.escapeHtml(item.name) + testBadge + '</div>' +
                    '<div class="proxy-item-url">' + self.escapeHtml(item.url) + '</div>' +
                '</div>' +
                '<div class="proxy-item-actions">' +
                    '<button type="button" class="proxy-mini-btn" data-act="test" title="' + self.escapeHtml(self.t('settings_proxy_test', 'Test')) + '">⚡</button>' +
                    '<button type="button" class="proxy-mini-btn" data-act="toggle" title="' + self.escapeHtml(toggleLabel) + '">' + (item.enabled ? '⏸' : '▶') + '</button>' +
                    '<button type="button" class="proxy-mini-btn" data-act="edit" title="' + self.escapeHtml(self.t('settings_proxy_edit', 'Edit')) + '">✎</button>' +
                    '<button type="button" class="proxy-mini-btn danger" data-act="delete" title="' + self.escapeHtml(self.t('settings_proxy_delete', 'Delete')) + '">✕</button>' +
                '</div>' +
            '</div>';
        }).join('');
        if (!custom.length) {
            customEl.innerHTML = '<div class="proxy-empty">' + self.escapeHtml(self.t('settings_proxy_empty', 'No custom proxies yet.')) + '</div>';
        }
        self.renderHealthSummary();
    },

    // Aggregate health view: each row only shows its own ⏳ badge, so nothing
    // explained why every request was slow. Also exposes the two ProxyConfig
    // health operations that had no UI at all (clearHealth / bulk re-probe).
    renderHealthSummary: function() {
        var el = DOM.$('#proxy-health-summary');
        if (!el || typeof ProxyConfig === 'undefined' || !ProxyConfig.getHealth) return;
        var cooling = ProxyConfig.getHealth().filter(function(rec) { return rec.coolingDown; });
        if (!cooling.length) {
            el.textContent = this.t('settings_proxy_health_none', 'All proxies are healthy.');
            return;
        }
        var soonest = Math.min.apply(null, cooling.map(function(rec) {
            return rec.remainingMs || 0;
        }));
        var summaryKey = cooling.length === 1
            ? 'settings_proxy_health_summary_one'
            : 'settings_proxy_health_summary';
        el.textContent = this.t(summaryKey, '{n} proxy(ies) cooling down · next retry in ~{m} min')
            .replace('{n}', cooling.length)
            .replace('{m}', Math.max(1, Math.ceil(soonest / 60000)));
    },

    resetHealth: function() {
        var self = this;
        if (typeof ProxyConfig === 'undefined' || !ProxyConfig.clearHealth) return;
        ConfirmDialog.show(
            this.t('settings_proxy_health_reset_title', 'Reset proxy health'),
            this.t('settings_proxy_health_reset_msg', 'Forget the recorded failures so every proxy is retried immediately.'),
            function() {
                ProxyConfig.clearHealth();
                self.render();
                ErrorToast.show(self.t('settings_proxy_health_reset_done', 'Proxy health reset'), 2000);
            }
        );
    },

    // Rank built-ins so failing proxies move to the end: healthy first, then by
    // failure count, with cooling-down proxies (currently skipped entirely) last.
    // Only URLs present in BUILTIN_PROXIES are persisted (reorderBuiltins filters them).
    reorderByHealth: function() {
        var health = {};
        ProxyConfig.getHealth().forEach(function(rec) { health[rec.url] = rec; });
        var builtins = ProxyConfig.getBuiltins();
        var ranked = builtins.slice().sort(function(a, b) {
            var ha = health[a.url], hb = health[b.url];
            var fa = ha && ha.coolingDown ? 1 : 0;
            var fb = hb && hb.coolingDown ? 1 : 0;
            // `fails` lives on the health record, not on the builtin descriptor.
            var na = ha && ha.fails ? ha.fails : 0;
            var nb = hb && hb.fails ? hb.fails : 0;
            return fa - fb || na - nb ||
                builtins.indexOf(a) - builtins.indexOf(b);
        });
        ProxyConfig.reorderBuiltins(ranked.map(function(item) { return item.id; }));
        this.render();
        ErrorToast.show(this.t('settings_proxy_health_reordered', 'Proxies reordered by health'), 2000);
    },

    // Probe every proxy in the pool once, sequentially: parallel probes would
    // trip the very rate limits that produce cooldowns.
    testAll: function() {
        var self = this;
        if (typeof SettingsProbe === 'undefined' || !SettingsProbe.testProxy) {
            ErrorToast.show(this.t('settings_proxy_test_unavailable', 'Connectivity test is unavailable'), 3000);
            return;
        }
        var pool = ProxyConfig.getBuiltins().concat(
            ProxyConfig.getCustom().filter(function(item) { return item.enabled; })
        );
        if (!pool.length) return;
        var summary = DOM.$('#proxy-health-summary');
        var done = 0;
        var ok = 0;
        var next = function(i) {
            if (i >= pool.length) {
                ErrorToast.show(self.t('settings_proxy_test_done', '{ok}/{n} proxies answered')
                    .replace('{ok}', ok).replace('{n}', pool.length), 3000);
                self.render();
                return;
            }
            if (summary) {
                summary.textContent = self.t('settings_proxy_test_progress', 'Testing proxies… {d}/{n}')
                    .replace('{d}', done).replace('{n}', pool.length);
            }
            SettingsProbe.testProxy(pool[i].url).then(function(res) {
                // testProxy never rejects: it reports failures as {ok:false}.
                if (res && res.ok) ok++;
                if (pool[i].id) self._testResults[pool[i].id] = res;
                done++;
                next(i + 1);
            });
        };
        next(0);
    },


    applyPlaceholders: function() {
        DOM.$$('[data-i18n-placeholder]').forEach(function(el) {
            var key = el.getAttribute('data-i18n-placeholder');
            var val = ProxySettings.t(key, el.getAttribute('placeholder') || '');
            el.setAttribute('placeholder', val);
        });
    },

    bindEvents: function() {
        var self = this;
        this.applyPlaceholders();
        this.render();

        var addBtn = DOM.$('#proxy-add-btn');
        function commit(mode) {
            var nameEl = DOM.$('#proxy-name-input');
            var urlEl = DOM.$('#proxy-url-input');
            var url = (urlEl && urlEl.value || '').trim();
            if (!ProxyConfig.isValidUrl(url)) {
                self.showError('settings_proxy_invalid', 'Please enter a valid http(s) proxy URL.');
                return;
            }
            if (mode === 'edit') {
                ProxyConfig.update(addBtn.getAttribute('data-id'), {
                    name: (nameEl && nameEl.value || '').trim(), url: url
                });
                addBtn.removeAttribute('data-mode');
                addBtn.removeAttribute('data-id');
                addBtn.textContent = self.t('settings_proxy_add', 'Add proxy');
            } else {
                ProxyConfig.add((nameEl && nameEl.value || '').trim(), url);
            }
            if (nameEl) nameEl.value = '';
            if (urlEl) urlEl.value = '';
            self.clearError();
            self.render();
        }

        if (addBtn) {
            addBtn.addEventListener('click', function() {
                commit(addBtn.getAttribute('data-mode') === 'edit' ? 'edit' : 'add');
            });
        }

        DOM.on('#proxy-custom-list', 'click', function(e) {
            var btn = e.target.closest('.proxy-mini-btn');
            if (!btn) return;
            var itemEl = btn.closest('.proxy-item');
            var id = itemEl && itemEl.getAttribute('data-id');
            var act = btn.getAttribute('data-act');
            if (!id || !act) return;
            if (act === 'test') {
                var target = ProxyConfig.getCustom().filter(function(x) { return x.id === id; })[0];
                if (!target) return;
                btn.disabled = true;
                var nameElForBadge = itemEl.querySelector('.proxy-item-name');
                var testingBadge = null;
                if (nameElForBadge) {
                    testingBadge = document.createElement('span');
                    testingBadge.className = 'proxy-test-badge testing';
                    testingBadge.textContent = self.t('settings_proxy_testing', 'Testing...');
                    nameElForBadge.appendChild(testingBadge);
                }
                if (typeof SettingsProbe === 'undefined') { btn.disabled = false; return; }
                SettingsProbe.testProxy(target.url).then(function(res) {
                    self._testResults[id] = res;
                    self.render(); // re-render restores badge from _testResults and refreshes cooldown badges
                });
                return;
            }
            if (act === 'delete') {
                ProxyConfig.remove(id);
                self.render();
            } else if (act === 'toggle') {
                var item = ProxyConfig.getCustom().filter(function(x) { return x.id === id; })[0];
                if (item) { ProxyConfig.update(id, { enabled: !item.enabled }); self.render(); }
            } else if (act === 'edit') {
                var current = ProxyConfig.getCustom().filter(function(x) { return x.id === id; })[0];
                if (!current) return;
                var nameEl = DOM.$('#proxy-name-input');
                var urlEl = DOM.$('#proxy-url-input');
                if (nameEl) nameEl.value = current.name;
                if (urlEl) urlEl.value = current.url;
                if (addBtn) {
                    addBtn.textContent = self.t('settings_proxy_save', 'Save changes');
                    addBtn.setAttribute('data-mode', 'edit');
                    addBtn.setAttribute('data-id', id);
                }
                // The edit form lives on this same Advanced page - scroll to it.
                var form = DOM.$('.proxy-form');
                if (form && form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });

        // Drag-to-reorder for both built-in and custom proxies. Bind on the
        // shared parent so it survives re-renders of either inner list; each
        // dragend persists into the matching order (builtin vs custom).
        var proxyWrap = DOM.$('.proxy-settings-lists') || DOM.$('#proxy-builtin-list').parentNode;
        if (proxyWrap) {
            var draggedId = null;
            var draggedBuiltin = false;
            proxyWrap.addEventListener('dragstart', function(e) {
                var row = e.target.closest('.proxy-item-draggable');
                if (!row) { e.preventDefault(); return; }
                draggedId = row.getAttribute('data-id');
                draggedBuiltin = !!(row.closest('#proxy-builtin-list'));
                row.classList.add('dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', draggedId);
                }
            });
            proxyWrap.addEventListener('dragover', function(e) {
                if (!draggedId) return;
                var row = e.target.closest('.proxy-item-draggable');
                if (!row || row.getAttribute('data-id') === draggedId) return;
                var rowBuiltin = !!(row.closest('#proxy-builtin-list'));
                if (rowBuiltin !== draggedBuiltin) return; // never mix built-in/custom groups
                e.preventDefault();
                var box = row.getBoundingClientRect();
                var before = (e.clientY - box.top) < box.height / 2;
                var listEl = draggedBuiltin ? DOM.$('#proxy-builtin-list') : DOM.$('#proxy-custom-list');
                var draggedRow = listEl.querySelector('.proxy-item[data-id="' + draggedId + '"]');
                if (draggedRow) listEl.insertBefore(draggedRow, before ? row : row.nextSibling);
            });
            proxyWrap.addEventListener('dragend', function() {
                if (!draggedId) return;
                var listEl = draggedBuiltin ? DOM.$('#proxy-builtin-list') : DOM.$('#proxy-custom-list');
                var ids = [].map.call(listEl.querySelectorAll('.proxy-item[data-id]'), function(el) {
                    return el.getAttribute('data-id');
                });
                if (draggedBuiltin) ProxyConfig.reorderBuiltins(ids);
                else ProxyConfig.reorder(ids);
                draggedId = null;
                self.render();
            });
        }
    }
};


// Source Control UI: renders the read-only built-in catalogue per tab
// (SourceConfig.getBuiltins) with an enable checkbox, and manages the user's
// custom collection-API sources for the movie and porn tabs, mirroring the
// ProxySettings pattern.
const SourceSettings = {
    PODCAST_COUNTRIES: ['', 'us', 'cn', 'tw', 'hk', 'jp', 'kr', 'gb', 'de', 'fr', 'es', 'it', 'pt', 'ru', 'ca', 'au', 'in', 'id', 'th', 'vn', 'sg', 'my', 'ph'],
    PODCAST_LIMITS: [10, 25, 50, 100, 200],
    // In-memory probe results per type -> id. Not persisted; re-checked on visit.
    _testResults: {},
    _importResults: {},

    render: function() {
        if (typeof SourceConfig === 'undefined') return;
        var builtinTitle = ProxySettings.t('source_builtin_title', 'Built-in sources (read-only)');
        var lockTitle = ProxySettings.t('source_builtin_title', 'Built-in (read-only)');
        var customTitle = ProxySettings.t('source_custom_title', 'My custom sources');
        var emptyText = ProxySettings.t('source_custom_empty', 'No custom sources yet.');
        var deleteTitle = ProxySettings.t('settings_proxy_delete', 'Delete');
        var namePh = ProxySettings.t('source_custom_name_ph', 'Name (e.g. My source)');
        var ytUrlPh = 'https://www.youtube.com/feeds/videos.xml?channel_id=UC...';

        var self = SourceSettings;
        ['tv', 'movie', 'novel', 'manga', 'music', 'podcast', 'youtube', 'porn'].forEach(function(type) {
            var container = DOM.$('.source-options[data-source-type="' + type + '"]');
            if (!container) return;

            var html = '<div class="proxy-section-title proxy-subtitle">' + self.escape(builtinTitle) + '</div>';
            html += '<div class="proxy-list" data-builtin-list="' + type + '">';
            var builtinDragHint = self.escape(ProxySettings.t('settings_drag_hint', 'Drag to reorder'));
            var builtinHandleTitle = self.escape(ProxySettings.t('settings_drag_handle', 'Drag handle'));
            var testTitle = self.escape(ProxySettings.t('settings_proxy_test', 'Test'));
            var builtinResults = self._testResults[type] || {};
            SourceConfig.getBuiltins(type).forEach(function(src) {
                var urlRow = src.url ? '<div class="proxy-item-url">' + self.escape(src.url) + '</div>' : '';
                var builtinBadge = builtinResults['builtin:' + src.id]
                    ? self.testBadge(builtinResults['builtin:' + src.id]) : '';
                html += '<label class="proxy-item source-item-builtin proxy-item-draggable" data-id="' + self.escape(src.id) + '" draggable="true" title="' + builtinDragHint + '">' +
                    '<span class="proxy-drag-handle" title="' + builtinHandleTitle + '">⠿</span>' +
                    '<input type="checkbox" name="settings-' + type + '" value="' + self.escape(src.id) + '" checked>' +
                    '<div class="proxy-item-body">' +
                        '<div class="proxy-item-name">' + self.escape(src.name) + builtinBadge +
                            ' <span class="proxy-lock" title="' + self.escape(lockTitle) + '">🔒</span></div>' +
                        urlRow +
                    '</div>' +
                    '<div class="proxy-item-actions">' +
                        '<button type="button" class="proxy-mini-btn" data-act="builtin-test" title="' + testTitle + '">⚡</button>' +
                        '<button type="button" class="proxy-mini-btn" data-act="builtin-toggle" title="' + self.escape(ProxySettings.t('settings_proxy_disable', 'Disable')) + '">⏸</button>' +
                    '</div>' +
                '</label>';
            });
            html += '</div>';

            if (type === 'podcast') {
                var countryOpts = self.PODCAST_COUNTRIES.map(function(code) {
                    var label = code
                        ? code.toUpperCase()
                        : self.escape(ProxySettings.t('settings_podcast_country_auto', 'Auto (follow app language)'));
                    return '<option value="' + code + '">' + label + '</option>';
                }).join('');
                var limitOpts = self.PODCAST_LIMITS.map(function(n) {
                    return '<option value="' + n + '">' + n + '</option>';
                }).join('');

                html += '<div class="proxy-section-title proxy-subtitle">' +
                    self.escape(ProxySettings.t('settings_podcast_options_title', 'Apple Podcasts search')) + '</div>';
                html += '<div class="podcast-settings">';
                html += '<div class="settings-item podcast-setting podcast-setting-country">' +
                    '<label class="item-label" for="podcast-country-select">' +
                        self.escape(ProxySettings.t('settings_podcast_country', 'Search region')) +
                    '</label>' +
                    '<div class="item-control"><select id="podcast-country-select" class="settings-select podcast-select">' + countryOpts + '</select></div>' +
                '</div>';
                html += '<div class="settings-item podcast-setting podcast-setting-limit">' +
                    '<label class="item-label" for="podcast-limit-select">' +
                        self.escape(ProxySettings.t('settings_podcast_limit', 'Results per search')) +
                    '</label>' +
                    '<div class="item-control"><select id="podcast-limit-select" class="settings-select podcast-select">' + limitOpts + '</select></div>' +
                '</div>';
                html += '</div>';

                html += '<div class="proxy-section-title proxy-subtitle">' + self.escape(customTitle) + '</div>';
                html += '<div class="proxy-list" id="podcast-subscription-list-' + type + '"></div>';
            }

            if (type === 'music') {
                var neteaseBase = (typeof SourceConfig.getNeteaseApiBase === 'function')
                    ? SourceConfig.getNeteaseApiBase()
                    : (window.localStorage.getItem('netease-api-base') || '');
                var neteaseBadge = self.testBadge((self._testResults.music || {})['builtin:netease']);
                html += '<div class="proxy-section-title proxy-subtitle">' +
                    self.escape(ProxySettings.t('settings_music_options_title', 'Online music sources')) + '</div>';
                html += '<div class="music-settings">';
                html += '<div class="settings-item music-setting">' +
                    '<label class="item-label" for="netease-api-base-input">' +
                        self.escape(ProxySettings.t('settings_netease_api_base', 'NetEase API base URL')) +
                        neteaseBadge +
                    '</label>' +
                    '<div class="item-control">' +
                        '<input type="url" id="netease-api-base-input" class="settings-input" spellcheck="false" ' +
                        'placeholder="https://your-netease-api.example.com" maxlength="300" value="' +
                        self.escape(neteaseBase) + '">' +
                    '</div>' +
                    '<div class="setting-description">' +
                        self.escape(ProxySettings.t('settings_netease_api_base_hint',
                            'Leave empty to disable NetEase Cloud Music. Use your own HTTPS endpoint exposing /artist/list, /search, /artist/songs and /song/url; it is stored only in this browser.')) +
                    '</div>' +
                '</div>';
                html += '<div class="settings-item music-setting">' +
                    '<label class="item-label" for="jamendo-client-id-input">' +
                        self.escape(ProxySettings.t('settings_jamendo_client_id', 'Jamendo client ID')) +
                    '</label>' +
                    '<div class="item-control">' +
                        '<input type="text" id="jamendo-client-id-input" class="settings-input" spellcheck="false" ' +
                        'placeholder="devportal.jamendo.com client_id" maxlength="120">' +
                    '</div>' +
                    '<div class="setting-description">' +
                        self.escape(ProxySettings.t('settings_jamendo_client_id_hint',
                            'Leave empty to disable Jamendo. The client ID is yours and is stored only in this browser.')) +
                    '</div>' +
                '</div>';
                html += '</div>';
            }

            if (SourceConfig.TYPES.indexOf(type) !== -1) {
                var custom = SourceConfig.get(type);
                html += '<div class="proxy-section-title proxy-subtitle">' + self.escape(customTitle) + '</div>';
                html += '<div class="proxy-list" id="custom-source-list-' + type + '">';
                if (custom.length) {
                    custom.forEach(function(item) {
                        var toggleLabel = item.enabled
                            ? ProxySettings.t('settings_proxy_disable', 'Disable')
                            : ProxySettings.t('settings_proxy_enable', 'Enable');
                        var results = self._testResults[type] || {};
                        var testBadge = self.testBadge(results[item.id]);
                        var dragHint = self.escape(ProxySettings.t('settings_drag_hint', 'Drag to reorder'));
                        html += '<div class="proxy-item proxy-item-draggable" data-id="' + self.escape(item.id) + '" draggable="true" title="' + dragHint + '">' +
                            '<span class="proxy-drag-handle" title="' + self.escape(ProxySettings.t('settings_drag_handle', 'Drag handle')) + '">⠿</span>' +
                            '<div class="proxy-item-body">' +
                                '<div class="proxy-item-name">' + self.escape(item.name) + testBadge + '</div>' +
                                '<div class="proxy-item-url">' + self.escape(item.url) + '</div>' +
                            '</div>' +
                            '<div class="proxy-item-actions">' +
                                '<button type="button" class="proxy-mini-btn" data-act="test" title="' + self.escape(ProxySettings.t('settings_proxy_test', 'Test')) + '">⚡</button>' +
                                '<button type="button" class="proxy-mini-btn" data-act="toggle" title="' + self.escape(toggleLabel) + '">' + (item.enabled ? '⏸' : '▶') + '</button>' +
                                '<button type="button" class="proxy-mini-btn" data-act="edit" title="' + self.escape(ProxySettings.t('settings_proxy_edit', 'Edit')) + '">✎</button>' +
                                '<button type="button" class="proxy-mini-btn danger" data-act="delete" title="' + self.escape(deleteTitle) + '">✕</button>' +
                            '</div>' +
                        '</div>';
                    });
                } else {
                    html += '<div class="proxy-empty">' + self.escape(emptyText) + '</div>';
                }
                html += '</div>';
                html += '<div class="proxy-form">' +
                    '<div class="proxy-form-row">' +
                        '<input type="text" id="custom-source-name-' + type + '" class="settings-input" placeholder="' + self.escape(namePh) + '" maxlength="40">' +
                        '<input type="url" id="custom-source-url-' + type + '" class="settings-input" placeholder="' + self.escape(type === 'youtube' ? ytUrlPh : (type === 'tv' ? 'https://example.com/playlist.m3u8' : 'https://host/api.php/provide/vod/at/json')) + '" spellcheck="false">' +
                    '</div>' +
                    '<div class="proxy-form-actions">' +
                        '<button type="button" class="settings-btn" id="custom-source-add-' + type + '">' + self.escape(ProxySettings.t('source_custom_add', 'Add source')) + '</button>' +
                    '</div>' +
                    '<div id="custom-source-error-' + type + '" class="proxy-error" role="alert"></div>' +
                '</div>';
                if (type === 'movie' || type === 'porn' || type === 'tv') {
                    var t = function(key, fallback) { return self.escape(ProxySettings.t(key, fallback)); };
                    html += '<div class="source-import-form">' +
                        '<div class="proxy-section-title proxy-subtitle">' + t('source_import_title', 'Import TVBox / ZY subscription') + '</div>' +
                        '<input type="url" id="source-import-url-' + type + '" class="settings-input" placeholder="' + t('source_import_url', 'Subscription URL (optional)') + '" spellcheck="false">' +
                        '<div class="proxy-form-actions">' +
                            '<button type="button" class="settings-btn" id="source-import-preview-' + type + '">' + t('source_import_preview', 'Preview') + '</button>' +
                            '<button type="button" class="settings-btn" id="source-import-load-' + type + '">' + t('source_import_file', 'Load JSON file') + '</button>' +
                            '<input type="file" id="source-import-file-' + type + '" accept=".json,application/json" hidden>' +
                        '</div>' +
                        '<textarea id="source-import-json-' + type + '" class="settings-textarea" rows="3" placeholder="' + t('source_import_paste', 'Or paste subscription JSON here') + '" spellcheck="false"></textarea>' +
                        '<div id="source-import-list-' + type + '" class="source-import-list" hidden></div>' +
                        '<div class="proxy-form-actions">' +
                            '<button type="button" class="settings-btn" id="source-import-confirm-' + type + '" hidden>' + t('source_import_confirm', 'Add selected') + '</button>' +
                        '</div>' +
                    '</div>';
                }
            }
            if (type === 'youtube' || type === 'podcast') {
                var t = function(key, fallback) { return self.escape(ProxySettings.t(key, fallback)); };
                html += '<div class="source-import-form">' +
                    '<div class="proxy-section-title proxy-subtitle">' + t('source_import_opml_title', 'Import OPML') + '</div>' +
                    '<div class="setting-description">' +
                        t(type === 'youtube' ? 'source_import_opml_youtube_hint' : 'source_import_opml_podcast_hint', '') +
                    '</div>' +
                    '<input type="url" id="source-import-url-' + type + '" class="settings-input" placeholder="' + t('source_import_opml_url', 'OPML URL (optional)') + '" spellcheck="false">' +
                    '<div class="proxy-form-actions">' +
                        '<button type="button" class="settings-btn" id="source-import-preview-' + type + '">' + t('source_import_preview', 'Preview') + '</button>' +
                        '<button type="button" class="settings-btn" id="source-import-load-' + type + '">' + t('source_import_opml_file', 'Load OPML file') + '</button>' +
                        '<input type="file" id="source-import-file-' + type + '" accept=".opml,.xml,text/xml,application/xml" hidden>' +
                    '</div>' +
                    '<textarea id="source-import-json-' + type + '" class="settings-textarea" rows="3" placeholder="' + t('source_import_opml_paste', 'Or paste OPML XML here') + '" spellcheck="false"></textarea>' +
                    '<div id="source-import-list-' + type + '" class="source-import-list" hidden></div>' +
                    '<div class="proxy-form-actions">' +
                        '<button type="button" class="settings-btn" id="source-import-confirm-' + type + '" hidden>' + t('source_import_confirm', 'Add selected') + '</button>' +
                    '</div>' +
                '</div>';
            }
            container.innerHTML = html;
            if (type === 'podcast') self.renderPodcastSubscriptions();
        });
    },

    // Show the shared podcast_subscriptions list from routes/music.html so
    // OPML/RSS imports made on either page stay visible in Source Control.
    renderPodcastSubscriptions: function() {
        var listEl = DOM.$('#podcast-subscription-list-podcast');
        if (!listEl || typeof SourceConfig === 'undefined' ||
            typeof SourceConfig.getPodcastSubscriptions !== 'function') return;
        var self = this;
        var list = SourceConfig.getPodcastSubscriptions();
        if (!list.length) {
            listEl.innerHTML = '<div class="proxy-empty">' +
                self.escape(ProxySettings.t('source_custom_empty', 'No custom sources yet.')) + '</div>';
            return;
        }
        var deleteTitle = self.escape(ProxySettings.t('settings_proxy_delete', 'Delete'));
        listEl.innerHTML = list.map(function(p) {
            return '<div class="proxy-item" data-id="' + self.escape(p.feedUrl) + '">' +
                '<div class="proxy-item-body">' +
                    '<div class="proxy-item-name">' + self.escape(p.name || p.feedUrl) + '</div>' +
                    '<div class="proxy-item-url">' + self.escape(p.feedUrl) + '</div>' +
                '</div>' +
                '<div class="proxy-item-actions">' +
                    '<button type="button" class="proxy-mini-btn danger" data-act="podcast-delete" title="' + deleteTitle + '">✕</button>' +
                '</div>' +
            '</div>';
        }).join('');
    },

    importReason: function(reason, type) {
        if (reason === 'empty-subscription') return ProxySettings.t('source_custom_empty', 'No custom sources yet.');
        if (reason === 'invalid-url' || reason === 'invalid-json') {
            if (type === 'youtube' || type === 'podcast') {
                return ProxySettings.t('source_import_opml_invalid', 'Invalid OPML or failed to fetch URL');
            }
            return ProxySettings.t('source_import_invalid', 'Invalid URL or JSON');
        }
        if (reason === 'invalid-opml' || reason === 'unsupported-opml') {
            return ProxySettings.t('source_import_opml_invalid', 'Invalid OPML or failed to fetch URL');
        }
        if (reason === 'unsupported-feed' || reason === 'unsupported-api') {
            return ProxySettings.t('source_import_unsupported', 'Unsupported feed');
        }
        if (reason === 'limit-exceeded') return ProxySettings.t('source_import_limit', 'Limit reached');
        if (reason === 'duplicate') return ProxySettings.t('source_import_duplicate', 'Duplicate site');
        return ProxySettings.t('source_import_unsupported', 'Unsupported site (JS spider / non Apple CMS)');
    },

    renderImportPreview: function(type, text, sourceUrl) {
        var self = this;
        var listEl = DOM.$('#source-import-list-' + type);
        var confirmBtn = DOM.$('#source-import-confirm-' + type);
        if (!listEl || typeof SourceImporter === 'undefined') return;
        var parsed;
        if (type === 'youtube' || type === 'podcast') {
            var existingUrls = type === 'youtube'
                ? SourceConfig.get('youtube').map(function(s) {
                    return SourceConfig.normalizeYouTubeFeedUrl(s.url) || String(s.url || '').trim();
                }).concat(SourceConfig.getBuiltins('youtube').map(function(s) { return s.url; }))
                : SourceConfig.getPodcastSubscriptions().map(function(p) { return p.feedUrl; });
            parsed = SourceImporter.parseOpml(text, type, { existingUrls: existingUrls });
        } else {
            parsed = type === 'tv'
                ? SourceImporter.parseTvSubscription(text, sourceUrl)
                : SourceImporter.parseSubscription(text);
        }
        this._importResults[type] = parsed;
        var html = '';
        parsed.sites.forEach(function(site, i) {
            html += '<label class="source-import-row">' +
                '<input type="checkbox" data-import-index="' + i + '" checked>' +
                '<span class="source-import-name">' + self.escape(site.name) + '</span>' +
                '<span class="source-import-url">' + self.escape(site.url) + '</span></label>';
        });
        parsed.skipped.forEach(function(item) {
            html += '<div class="source-import-row skipped">' +
                '<span class="source-import-name">' + self.escape(item.name || '-') + '</span>' +
                '<span class="source-import-url">' + self.escape(String(item.api || '').slice(0, 120)) + '</span>' +
                '<span class="source-import-reason">' + self.escape(self.importReason(item.reason, type)) + '</span></div>';
        });
        if (!html) html = '<div class="source-import-empty">' +
            self.escape(this.importReason('empty-subscription')) + '</div>';
        listEl.innerHTML = html;
        listEl.hidden = false;
        if (confirmBtn) confirmBtn.hidden = parsed.sites.length === 0;
    },



    escape: function(text) {
        return ProxySettings.escapeHtml(text);
    },

    // One badge renderer for built-in and custom sources so every row reports
    // reachability + latency in exactly the same way.
    testBadge: function(result) {
        if (!result) return '';
        var cls = result.ok ? 'ok' : 'fail';
        var label = result.ok
            ? ProxySettings.t('settings_proxy_test_ok', 'OK')
            : ProxySettings.t('settings_proxy_test_fail', 'Failed');
        var title = result.via ? ' title="' + this.escape(result.via) + '"' : '';
        return '<span class="proxy-test-badge ' + cls + '"' + title + '>' +
            (result.ok ? '✓ ' : '✗ ') + this.escape(label) + ' · ' + result.ms + 'ms</span>';
    },

    clearError: function(type) {
        var el = DOM.$('#custom-source-error-' + type);
        if (el) el.textContent = '';
    },

    bindEvents: function() {
        var self = this;
        // Delegate on the static .source-options containers: render() replaces
        // their innerHTML (and every button inside), so per-element listeners
        // would die on the first re-render.
        // Render() builds built-in rows (now draggable) for ALL eight tabs; bind
        // on each static container so novel/manga/music/podcast/tv built-ins are
        // sortable too. Custom-source form/button logic only exists for
        // SourceConfig.TYPES; OPML import is wired for youtube and podcast.
        ['tv', 'movie', 'novel', 'manga', 'music', 'podcast', 'youtube', 'porn'].forEach(function(type) {
            var container = DOM.$('.source-options[data-source-type="' + type + '"]');
            if (!container) return;
            container.addEventListener('click', function(e) {
                var isOpmlImport = (type === 'youtube' || type === 'podcast');
                if (isOpmlImport) {
                    var loadOpmlBtn = e.target.closest('#source-import-load-' + type);
                    if (loadOpmlBtn) {
                        var opmlFileEl = DOM.$('#source-import-file-' + type);
                        if (opmlFileEl) opmlFileEl.click();
                        return;
                    }
                    var previewOpmlBtn = e.target.closest('#source-import-preview-' + type);
                    if (previewOpmlBtn) {
                        var urlOpmlEl = DOM.$('#source-import-url-' + type);
                        var textOpmlEl = DOM.$('#source-import-json-' + type);
                        var opmlUrl = String(urlOpmlEl && urlOpmlEl.value || '').trim();
                        if (opmlUrl) {
                            previewOpmlBtn.disabled = true;
                            SettingsProbe.fetchSubscription(opmlUrl).then(function(opmlText) {
                                if (textOpmlEl) textOpmlEl.value = opmlText;
                                self.renderImportPreview(type, opmlText, opmlUrl);
                            }).catch(function() {
                                ErrorToast.show(ProxySettings.t('source_import_opml_invalid', 'Invalid OPML or failed to fetch URL'));
                            }).then(function() { previewOpmlBtn.disabled = false; });
                        } else {
                            self.renderImportPreview(type, textOpmlEl && textOpmlEl.value || '');
                        }
                        return;
                    }
                    var confirmOpmlBtn = e.target.closest('#source-import-confirm-' + type);
                    if (confirmOpmlBtn) {
                        var parsedOpml = self._importResults[type];
                        var listOpmlEl = DOM.$('#source-import-list-' + type);
                        if (!parsedOpml || !listOpmlEl) return;
                        var checkedOpml = [].map.call(
                            listOpmlEl.querySelectorAll('input[data-import-index]:checked'),
                            function(el) { return Number(el.getAttribute('data-import-index')); }
                        );
                        var candidatesOpml = checkedOpml.map(function(i) { return parsedOpml.sites[i]; })
                            .filter(function(x) { return !!x; });
                        var skippedOpml = parsedOpml.skipped.length + (parsedOpml.sites.length - candidatesOpml.length);
                        var resultOpml = type === 'youtube'
                            ? SourceConfig.addMany(type, candidatesOpml)
                            : SourceConfig.importPodcasts(candidatesOpml);
                        var msgOpml = ProxySettings.t('source_import_done', 'Imported {n} sources; skipped {m}.')
                            .replace('{n}', resultOpml.added + resultOpml.updated)
                            .replace('{m}', skippedOpml);
                        ErrorToast.show(msgOpml);
                        self.render();
                        SettingsModal.loadSavedSources();
                        return;
                    }
                }
                if (type === 'movie' || type === 'porn' || type === 'tv') {
                    var loadBtn = e.target.closest('#source-import-load-' + type);
                    if (loadBtn) {
                        var fileEl = DOM.$('#source-import-file-' + type);
                        if (fileEl) fileEl.click();
                        return;
                    }
                    var previewBtn = e.target.closest('#source-import-preview-' + type);
                    if (previewBtn) {
                        var urlElForImport = DOM.$('#source-import-url-' + type);
                        var jsonEl = DOM.$('#source-import-json-' + type);
                        var subUrl = String(urlElForImport && urlElForImport.value || '').trim();
                        if (subUrl) {
                            previewBtn.disabled = true;
                            SettingsProbe.fetchSubscription(subUrl).then(function(text) {
                                if (jsonEl) jsonEl.value = text;
                                self.renderImportPreview(type, text, subUrl);
                            }).catch(function() {
                                ErrorToast.show(ProxySettings.t('source_import_invalid', 'Invalid URL or JSON'));
                            }).then(function() { previewBtn.disabled = false; });
                        } else {
                            self.renderImportPreview(type, jsonEl && jsonEl.value || '');
                        }
                        return;
                    }
                    var confirmBtn = e.target.closest('#source-import-confirm-' + type);
                    if (confirmBtn) {
                        var parsed = self._importResults[type];
                        var listEl = DOM.$('#source-import-list-' + type);
                        if (!parsed || !listEl) return;
                        var checked = [].map.call(
                            listEl.querySelectorAll('input[data-import-index]:checked'),
                            function(el) { return Number(el.getAttribute('data-import-index')); }
                        );
                        var candidates = checked.map(function(i) { return parsed.sites[i]; })
                            .filter(function(x) { return !!x; });
                        var skipped = parsed.skipped.length + (parsed.sites.length - candidates.length);
                        var result = SourceConfig.addMany(type, candidates);
                        var msg = ProxySettings.t('source_import_done', 'Imported {n} sources; skipped {m}.')
                            .replace('{n}', result.added + result.updated)
                            .replace('{m}', skipped);
                        ErrorToast.show(msg);
                        self.render();
                        SettingsModal.loadSavedSources();
                        return;
                    }
                }

                var addBtn = e.target.closest('#custom-source-add-' + type);
                if (addBtn) {
                    var nameEl = DOM.$('#custom-source-name-' + type);
                    var urlEl = DOM.$('#custom-source-url-' + type);
                    var url = (urlEl && urlEl.value || '').trim();
                    var valid = type === 'youtube'
                        ? SourceConfig.isValidYouTubeFeedUrl(url)
                        : SourceConfig.isValidUrl(url);
                    if (!valid) {
                        // Reuse the translated "invalid URL" text and append the
                        // YouTube RSS format (a URL needs no translation).
                        var baseMsg = ProxySettings.t('source_custom_invalid', 'Please enter a valid http(s) source URL.');
                        var msg = type === 'youtube'
                            ? baseMsg + ': https://www.youtube.com/feeds/videos.xml?channel_id=UC...'
                            : baseMsg;
                        var errEl = DOM.$('#custom-source-error-' + type);
                        if (errEl) errEl.textContent = msg;
                        return;
                    }
                    var mode = addBtn.getAttribute('data-mode');
                    var editId = addBtn.getAttribute('data-id');
                    if (mode === 'edit' && editId) {
                        SourceConfig.update(type, editId, { name: nameEl && nameEl.value || '', url: url });
                        if (self._testResults[type]) delete self._testResults[type][editId];
                    } else {
                        SourceConfig.add(type, nameEl && nameEl.value || '', url);
                    }
                    if (nameEl) nameEl.value = '';
                    if (urlEl) urlEl.value = '';
                    addBtn.removeAttribute('data-mode');
                    addBtn.removeAttribute('data-id');
                    addBtn.textContent = ProxySettings.t('source_custom_add', 'Add source');
                    self.clearError(type);
                    self.render();
                    SettingsModal.loadSavedSources();
                    return;
                }
                var btn = e.target.closest('.proxy-mini-btn');
                if (!btn) return;
                var itemEl = btn.closest('.proxy-item');
                var id = itemEl && itemEl.getAttribute('data-id');
                var act = btn.getAttribute('data-act');
                if (!id || !act) return;
                if (type === 'podcast' && act === 'podcast-delete') {
                    if (SourceConfig.removePodcastSubscription(id)) {
                        self.renderPodcastSubscriptions();
                    }
                    return;
                }
                if (e.target.closest('.source-item-builtin')) {
                    // Buttons inside the <label> must not toggle the checkbox.
                    e.preventDefault();
                    var builtin = SourceConfig.getBuiltins(type).filter(function(x) { return x.id === id; })[0];
                    if (!builtin) return;
                    if (act === 'builtin-toggle') {
                        var cb = itemEl.querySelector('input[type="checkbox"]');
                        if (!cb) return;
                        cb.checked = !cb.checked;
                        var toggleBtn = itemEl.querySelector('[data-act="builtin-toggle"]');
                        if (toggleBtn) {
                            toggleBtn.textContent = cb.checked ? '⏸' : '▶';
                            toggleBtn.title = cb.checked
                                ? ProxySettings.t('settings_proxy_disable', 'Disable')
                                : ProxySettings.t('settings_proxy_enable', 'Enable');
                        }
                        var checkedIds = [].map.call(
                            document.querySelectorAll('input[name="settings-' + type + '"]:checked'),
                            function(el) { return el.value; }
                        );
                        try { window.localStorage.setItem(type, checkedIds.join(',')); } catch (err) { /* best effort */ }
                        return;
                    }
                    if (act !== 'builtin-test') return;
                    var testUrl = builtin.url;
                    if (type === 'music' && id === 'netease') {
                        var neteaseInputEl = DOM.$('#netease-api-base-input');
                        testUrl = (typeof SourceConfig.normalizeNeteaseApiBase === 'function')
                            ? SourceConfig.normalizeNeteaseApiBase(neteaseInputEl && neteaseInputEl.value)
                            : String(neteaseInputEl && neteaseInputEl.value || '').trim().replace(/\/+$/, '');
                        if (!testUrl) {
                            self._testResults[type] = self._testResults[type] || {};
                            self._testResults[type]['builtin:' + id] = { ok: false, ms: 0 };
                            self.render();
                            SettingsModal.loadSavedSources();
                            return;
                        }
                    }
                    if (!testUrl) return;
                    btn.disabled = true;
                    var builtinNameEl = itemEl.querySelector('.proxy-item-name');
                    if (builtinNameEl) {
                        var buildingBadge = document.createElement('span');
                        buildingBadge.className = 'proxy-test-badge testing';
                        buildingBadge.textContent = ProxySettings.t('settings_proxy_testing', 'Testing...');
                        builtinNameEl.appendChild(buildingBadge);
                    }
                    if (typeof SettingsProbe === 'undefined') { btn.disabled = false; return; }
                    var probe = (type === 'music' && id === 'netease')
                        ? SettingsProbe.testSource(type, testUrl + '/search?keywords=test&limit=1', 'netease')
                        : SettingsProbe.testSource(type, testUrl, 'generic');
                    probe.then(function(res) {
                        self._testResults[type] = self._testResults[type] || {};
                        self._testResults[type]['builtin:' + id] = res;
                        self.render();
                        SettingsModal.loadSavedSources();
                    });
                    return;
                }
                if (act === 'edit') {
                    var current = SourceConfig.get(type).filter(function(x) { return x.id === id; })[0];
                    if (!current) return;
                    var nameElForEdit = DOM.$('#custom-source-name-' + type);
                    var urlElForEdit = DOM.$('#custom-source-url-' + type);
                    if (nameElForEdit) nameElForEdit.value = current.name;
                    if (urlElForEdit) urlElForEdit.value = current.url;
                    var addBtnForEdit = DOM.$('#custom-source-add-' + type);
                    if (addBtnForEdit) {
                        addBtnForEdit.textContent = ProxySettings.t('settings_proxy_save', 'Save changes');
                        addBtnForEdit.setAttribute('data-mode', 'edit');
                        addBtnForEdit.setAttribute('data-id', id);
                    }
                    self.clearError(type);
                    if (nameElForEdit) nameElForEdit.focus();
                    return;
                }
                if (act === 'test') {
                    var source = SourceConfig.get(type).filter(function(x) { return x.id === id; })[0];
                    if (!source) return;
                    btn.disabled = true;
                    var nameElForBadge = itemEl.querySelector('.proxy-item-name');
                    if (nameElForBadge) {
                        var testingBadge = document.createElement('span');
                        testingBadge.className = 'proxy-test-badge testing';
                        testingBadge.textContent = ProxySettings.t('settings_proxy_testing', 'Testing...');
                        nameElForBadge.appendChild(testingBadge);
                    }
                    if (typeof SettingsProbe === 'undefined') { btn.disabled = false; return; }
                    var probeMode = (type === 'movie' || type === 'porn') ? 'applecms' : undefined;
                    SettingsProbe.testSource(type, source.url, probeMode).then(function(res) {
                        self._testResults[type] = self._testResults[type] || {};
                        self._testResults[type][id] = res;
                        self.render();
                        SettingsModal.loadSavedSources();
                    });
                    return;
                }
                if (act === 'delete') {
                    SourceConfig.remove(type, id);
                    if (self._testResults[type]) delete self._testResults[type][id];
                } else if (act === 'toggle') {
                    var item = SourceConfig.get(type).filter(function(x) { return x.id === id; })[0];
                    if (item) SourceConfig.update(type, id, { enabled: !item.enabled });
                } else {
                    return;
                }
                self.render();
                SettingsModal.loadSavedSources();
            });

            if (type === 'movie' || type === 'porn' || type === 'tv') {
                container.addEventListener('change', function(e) {
                    if (!e.target.matches('#source-import-file-' + type)) return;
                    var file = e.target.files && e.target.files[0];
                    if (!file) return;
                    // Clear the picker so selecting the same file again still
                    // fires `change` and refreshes the preview.
                    e.target.value = '';
                    function useText(text) {
                        var jsonEl = DOM.$('#source-import-json-' + type);
                        if (jsonEl) jsonEl.value = text;
                        self.renderImportPreview(type, text);
                    }
                    if (typeof file.text === 'function') file.text().then(useText);
                    else {
                        var reader = new FileReader();
                        reader.onload = function() { useText(String(reader.result || '')); };
                        reader.readAsText(file);
                    }
                });
            }

            if (type === 'youtube' || type === 'podcast') {
                container.addEventListener('change', function(e) {
                    if (!e.target.matches('#source-import-file-' + type)) return;
                    var file = e.target.files && e.target.files[0];
                    if (!file) return;
                    e.target.value = '';
                    if (file.size > 2 * 1024 * 1024) {
                        ErrorToast.show(ProxySettings.t('source_import_limit', 'Limit reached'));
                        return;
                    }
                    function useOpmlText(text) {
                        var xmlEl = DOM.$('#source-import-json-' + type);
                        if (xmlEl) xmlEl.value = text;
                        self.renderImportPreview(type, text);
                    }
                    function onOpmlReadError() {
                        ErrorToast.show(ProxySettings.t('source_import_opml_invalid', 'Invalid OPML or failed to fetch URL'));
                    }
                    if (typeof file.text === 'function') file.text().then(useOpmlText).catch(onOpmlReadError);
                    else {
                        var reader = new FileReader();
                        reader.onload = function() { useOpmlText(String(reader.result || '')); };
                        reader.onerror = onOpmlReadError;
                        reader.readAsText(file);
                    }
                });
            }


            // Drag-to-reorder for both built-in and custom sources of this tab.
            // Bind on the STATIC .source-options container: render() rebuilds the
            // inner lists each time, so listeners on them would die.
            var draggedId = null;
            var draggedBuiltin = false;
            container.addEventListener('dragstart', function(e) {
                var row = e.target.closest('.proxy-item-draggable');
                if (!row) { e.preventDefault(); return; }
                var builtinList = container.querySelector('.proxy-list[data-builtin-list="' + type + '"]');
                var customList = DOM.$('#custom-source-list-' + type);
                draggedBuiltin = !!(builtinList && builtinList.contains(row));
                if (!draggedBuiltin && !(customList && customList.contains(row))) { e.preventDefault(); return; }
                draggedId = row.getAttribute('data-id');
                row.classList.add('dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', draggedId);
                }
            });
            container.addEventListener('dragover', function(e) {
                if (!draggedId) return;
                var row = e.target.closest('.proxy-item-draggable');
                if (!row || row.getAttribute('data-id') === draggedId) return;
                var builtinList = container.querySelector('.proxy-list[data-builtin-list="' + type + '"]');
                var customList = DOM.$('#custom-source-list-' + type);
                var rowBuiltin = !!(builtinList && builtinList.contains(row));
                if (rowBuiltin !== draggedBuiltin) return; // never mix built-in/custom groups
                e.preventDefault();
                var box = row.getBoundingClientRect();
                var before = (e.clientY - box.top) < box.height / 2;
                var listEl = draggedBuiltin ? builtinList : customList;
                var draggedRow = listEl.querySelector('.proxy-item[data-id="' + draggedId + '"]');
                if (draggedRow) listEl.insertBefore(draggedRow, before ? row : row.nextSibling);
            });
            container.addEventListener('dragend', function() {
                if (!draggedId) return;
                var builtinList = container.querySelector('.proxy-list[data-builtin-list="' + type + '"]');
                var customList = DOM.$('#custom-source-list-' + type);
                var listEl = draggedBuiltin ? builtinList : customList;
                if (listEl) {
                    var ids = [].map.call(listEl.querySelectorAll('.proxy-item[data-id]'), function(el) {
                        return el.getAttribute('data-id');
                    });
                    if (draggedBuiltin) SourceConfig.reorderBuiltins(type, ids);
                    else SourceConfig.reorder(type, ids);
                }
                draggedId = null;
                self.render();
                SettingsModal.loadSavedSources();
            });
        });
    }
};

// Settings Modal Manager - Paginated Settings
const SettingsModal = {
    currentPage: 'main',
    isOpen: false,
    
    init: function() {
        this.bindEvents();
        this.syncLanguageSelect();
        this.syncAIConfig();
        this.syncThemeToggle();
        this.syncBackground();
        this.updateNavBadges();
        var self = this;
        window.addEventListener('storage', function(e) {
            var backgroundKey = window.EwtvBackground && window.EwtvBackground.STORAGE_KEY;
            if (self.isOpen && e && (e.key === null || e.key === backgroundKey)) {
                self.syncBackground(true);
            }
            // OPML/RSS subscriptions are shared with routes/music.html through
            // podcast_subscriptions; refresh Source Control when the other tab
            // imports or removes a feed.
            if (e && typeof SourceConfig !== 'undefined') {
                if (e.key === SourceConfig.PODCAST_KEY || e.key === null) {
                    SourceSettings.renderPodcastSubscriptions();
                }
                if (e.key === SourceConfig.KEY || e.key === null) {
                    SourceSettings.render();
                    self.loadSavedSources();
                }
            }
        });
    },
    
    bindEvents: function() {
        // Open settings modal via menu toggle button
        var menuToggleBtn = DOM.$('#menu-toggle-btn');
        if (menuToggleBtn) {
            menuToggleBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                e.preventDefault();
                if (SettingsModal.isOpen) {
                    SettingsModal.hide();
                } else {
                    SettingsModal.show();
                }
            });
        }
        
        // Close settings modal on overlay click
        DOM.on('#settings-modal-overlay', 'click', function() {
            SettingsModal.hide();
        });
        
        // Close button
        DOM.on('#settings-modal .close-btn', 'click', function() {
            SettingsModal.hide();
        });

        // Navigation items
        DOM.$$('.settings-nav-item').forEach(function(item) {
            item.addEventListener('click', function() {
                var target = this.getAttribute('data-target');
                if (target) {
                    SettingsModal.showPage(target);
                }
            });
        });
        
        // v8.6.4 hotfix: the single "Clear Cache" button ran localStorage.clear(),
        // so it deleted favorites, language, sources and proxies while never
        // touching the real caches (CacheStorage + the local-media IndexedDB).
        // Three explicit actions replace it.
        DOM.on('#clear-network-cache-btn', 'click', function() {
            SettingsModal.clearNetworkCache();
        });
        DOM.on('#clear-userdata-btn', 'click', function() {
            SettingsModal.clearUserData();
        });
        DOM.on('#reset-all-btn', 'click', function() {
            SettingsModal.resetAllData();
        });

        // Proxy health: the aggregate state + the two operations that had no UI.
        DOM.on('#proxy-test-all-btn', 'click', function() {
            ProxySettings.testAll();
        });
        DOM.on('#proxy-health-reset-btn', 'click', function() {
            ProxySettings.resetHealth();
        });
        DOM.on('#proxy-health-reorder-btn', 'click', function() {
            ProxySettings.reorderByHealth();
        });

        // AI assistant (Basic settings): save on switch toggle, explicit save
        // for the endpoint fields, and a real API probe. Model discovery runs
        // automatically shortly after the endpoint/key fields change.
        var aiBaseUrl = DOM.$('#ai-config-base-url');
        var aiKeyInput = DOM.$('#ai-config-api-key');
        var aiModelsTimer = null;
        var scheduleAIModels = function() {
            if (aiModelsTimer) clearTimeout(aiModelsTimer);
            aiModelsTimer = setTimeout(function() {
                SettingsModal.fetchAIModels();
            }, 600);
        };
        if (aiBaseUrl) {
            aiBaseUrl.addEventListener('input', scheduleAIModels);
            aiBaseUrl.addEventListener('change', scheduleAIModels);
        }
        var aiProvider = DOM.$('#ai-config-provider');
        if (aiProvider) aiProvider.addEventListener('change', scheduleAIModels);
        if (aiKeyInput) aiKeyInput.addEventListener('change', scheduleAIModels);
        DOM.on('#ai-config-test', 'click', function() {
            SettingsModal.testAIConnection();
        });
        DOM.on('#ai-config-save', 'click', function() {
            SettingsModal.saveAIConfig();
        });
        var aiEnabled = DOM.$('#ai-config-enabled');
        if (aiEnabled) {
            aiEnabled.addEventListener('change', function() {
                // Only the enable flag changes here: half-typed endpoint fields
                // must be neither validated nor silently saved.
                SettingsModal.saveAIEnabled(aiEnabled.checked);
            });
        }

        // About: SW update check (sw.js installs with skipWaiting(), the page
        // still runs the old scripts until it reloads).
        DOM.on('#check-update-btn', 'click', function() {
            AppUpdate.check();
        });
        
        // v8.5.0: data backup / restore
        DOM.on('#export-data-btn', 'click', function() {
            SettingsModal.exportData();
        });
        DOM.on('#import-data-btn', 'click', function() {
            var input = DOM.$('#import-data-input');
            if (input) input.click();
        });
        DOM.on('#import-data-input', 'change', function() {
            if (this.files && this.files[0]) {
                SettingsModal.importData(this.files[0]);
                this.value = '';
            }
        });
        
        // Theme toggle in settings
        DOM.on('#settings-theme-toggle', 'change', function() {
            ThemeManager.setMode(this.checked ? 'dark' : 'light');
        });
        
        // Appearance: custom background stays on this device. The hidden file
        // input is triggered by the visible button so its label can be i18n.
        DOM.on('#settings-bg-upload-btn', 'click', function() {
            var input = DOM.$('#settings-bg-file');
            if (input) input.click();
        });
        DOM.on('#settings-bg-file', 'change', function() {
            var file = this.files && this.files[0];
            var input = this;
            if (!file || !window.EwtvBackground) return;
            Promise.resolve(window.EwtvBackground.saveFile(file)).then(function() {
                SettingsModal.syncBackground();
                ErrorToast.show(ProxySettings.t('settings_bg_saved', 'Custom background applied'), 2000);
            }).catch(function(e) {
                var message = String(e && e.message || '');
                var key = (message === 'too large' || message === 'storage blocked')
                    ? 'settings_bg_too_large'
                    : 'settings_bg_invalid';
                var fallback = key === 'settings_bg_too_large'
                    ? 'Image is too large. Try a smaller file.'
                    : 'Unsupported image. Use PNG, JPEG or WebP.';
                ErrorToast.show(ProxySettings.t(key, fallback), 3000);
            }).then(function() {
                input.value = '';
            });
        });
        DOM.on('#settings-bg-reset-btn', 'click', function() {
            if (window.EwtvBackground) window.EwtvBackground.clear();
            SettingsModal.syncBackground(true);
            ErrorToast.show(ProxySettings.t('settings_bg_reset_done', 'Default background restored'), 2000);
        });

        // Language change in settings - use direct event binding for reliability
        var settingsLangSelect = DOM.$('#settings-languages');
        if (settingsLangSelect) {
            settingsLangSelect.addEventListener('change', function(e) {
                var selectedLang = this.value;
                // Use window.setLanguage to ensure proper language switching
                if (window.setLanguage) {
                    window.setLanguage(selectedLang);
                } else {
                    // Fallback: save to both keys for compatibility
                    window.localStorage.setItem('preferredLanguage', selectedLang);
                    window.localStorage.setItem('languages', selectedLang);
                    // Locale dictionaries are lazy now, so applying straight
                    // away would paint English for a not-yet-loaded language.
                    var apply = function() {
                        if (typeof applyTranslation === 'function') {
                            applyTranslation(selectedLang);
                        }
                    };
                    if (typeof ensureLocale === 'function') {
                        ensureLocale(selectedLang).then(apply);
                    } else {
                        apply();
                    }
                }
                // Sync with main language selector
                var mainLangSelect = DOM.$('#languages');
                if (mainLangSelect) {
                    mainLangSelect.value = selectedLang;
                }
            });
        }
        
        // Adult content toggle in settings
        var adultbanToggle = DOM.$('#adultban');
        if (adultbanToggle) {
            // Initialize state from localStorage
            if (window.localStorage.getItem('adult') === 'open') {
                adultbanToggle.checked = true;
            }
            
            adultbanToggle.addEventListener('change', function() {
                if (this.checked) {
                    // Prevent the checkbox from being checked immediately
                    this.checked = false;
                    // Show custom modal
                    AgeConfirmModal.show(this);
                } else {
                    var mobile = DOM.$('.mobile');
                    if (mobile) {
                        // Remove the adult content item by its unique identifier
                        var adultItem = mobile.querySelector('li[data-adult="true"]');
                        if (adultItem) adultItem.remove();
                    }
                    localStorage.removeItem('adult');
                    SettingsModal.syncPornVisibility();
                }
            });
        }
        
        // ESC key to close
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && SettingsModal.isOpen) {
                // A stacked dialog (confirm, version history) owns Escape while
                // it is visible; closing the whole panel under it loses context.
                if (DOM.hasClass('#confirm-modal', 'show')) return;
                SettingsModal.hide();
            }
        });

        // Keep Tab inside the open dialog.
        document.addEventListener('keydown', function(e) {
            SettingsModal.trapFocus(e);
        });

        // Labels this panel owns outside the static markup table are re-applied
        // whenever the language changes, so they never stay in the old locale.
        document.addEventListener('ewtv:language-applied', function() {
            SettingsModal.syncMenuAria();
            // The theme button names what it will switch *to*, so its label
            // depends on the effective theme as well as on the language.
            ThemeManager.syncControls(window.localStorage.getItem('theme') === 'dark' ? 'dark' : 'light');
            if (!SettingsModal.isOpen) return;
            // Strings composed in JS (storage counters, proxy health, cached
            // version) are not in the markup table, so they are rebuilt here.
            SettingsModal.refreshStorageStats();
            if (typeof ProxySettings !== 'undefined' && ProxySettings.renderHealthSummary) {
                ProxySettings.renderHealthSummary();
            }
            // Only re-render when About already read sw.js: this must not start
            // a network request just because the language changed.
            if (typeof AppUpdate !== 'undefined' && AppUpdate.versionPromise) {
                AppUpdate.showCachedVersion();
            }
        });

        // Settings search: filters rows across every page.
        DOM.on('#settings-search', 'input', function() {
            SettingsModal.filterSettings(this.value);
        });
        DOM.on('#settings-search', 'keydown', function(e) {
            if (e.key === 'Escape') {
                // Clear the query first; don't also close the whole panel.
                e.stopPropagation();
                SettingsModal.clearSearch();
            }
        });
    },
    
    show: function() {
        var overlay = DOM.$('#settings-modal-overlay');
        var modal = DOM.$('#settings-modal');
        
        if (overlay && modal) {
            // Use only CSS classes for proper transition handling
            DOM.addClass(overlay, 'show');
            DOM.addClass(modal, 'show');
            
            this.isOpen = true;
            this.syncPornVisibility();
            this.syncThemeToggle();
            this.syncBackground();
            // Reopen on the page the user left last (Basic on a first visit).
            // The stats rows are recomputed every open because a wipe or a new
            // favorite changes what they report.
            this.showPage(this.lastPage());
            this.refreshStorageStats();
            if (typeof SourceSettings !== 'undefined' && SourceSettings.renderPodcastSubscriptions) {
                SourceSettings.renderPodcastSubscriptions();
            }
            if (typeof ProxySettings !== 'undefined' && ProxySettings.render) {
                ProxySettings.render();
            }
            this.updateNavBadges();
            // Move focus into the dialog so Tab starts inside the trap.
            var settingsCloseBtn = modal.querySelector('.close-btn');
            if (settingsCloseBtn) settingsCloseBtn.focus();

            // Reflect the open state on the button that opened the panel.
            this.syncMenuAria();
        }
    },

    // Hide/show the Porn source category based on Sensitive Content toggle state
    syncPornVisibility: function() {
        var self = this;
        var adultEnabled = window.localStorage.getItem('adult') === 'open';
        var pornBtn = DOM.$('#porn-source-btn');
        var pornPanel = DOM.$('.source-options[data-source-type="porn"]');
        if (pornBtn) {
            pornBtn.style.display = '';
            self.setLockedHidden(pornBtn, !adultEnabled);
        }
        if (pornPanel) {
            pornPanel.style.display = '';
            self.setLockedHidden(pornPanel, !adultEnabled);
            // If adult is disabled and porn panel was active, switch back to the default TV tab
            if (!adultEnabled && pornPanel.classList.contains('hidden') === false) {
                DOM.addClass(pornPanel, 'hidden');
                var tvBtn = DOM.$('.source-type-btn[data-source-type="tv"]');
                var tvPanel = DOM.$('.source-options[data-source-type="tv"]');
                if (tvBtn) { DOM.$$('.source-type-btn').forEach(function(b) { DOM.removeClass(b, 'active'); }); DOM.addClass(tvBtn, 'active'); }
                if (tvPanel) DOM.removeClass(tvPanel, 'hidden');
            }
        }
        // Row visibility can change with this toggle (porn rows live on the Source
        // page), so the badges are recomputed rather than assumed static.
        this.updateNavBadges();
        // Rule Sources exposes its own adult filter and badge; keep both in
        // lockstep with the same Sensitive Content gate.
        if (typeof RuleSettingsUI !== 'undefined' && RuleSettingsUI.refreshAdultVisibility) {
            RuleSettingsUI.refreshAdultVisibility();
        }
    },

    // Reflect the locally stored custom background in the Appearance preview.
    syncBackground: function(resetStatus) {
        var preview = DOM.$('#settings-bg-preview');
        var status = DOM.$('#settings-bg-status');
        var record = window.EwtvBackground && window.EwtvBackground.getStored
            ? window.EwtvBackground.getStored()
            : null;
        if (preview) {
            if (record && record.dataUrl) {
                if (preview.getAttribute('src') !== record.dataUrl) preview.src = record.dataUrl;
                DOM.removeClass(preview, 'hidden');
            } else {
                preview.removeAttribute('src');
                DOM.addClass(preview, 'hidden');
            }
        }
        if (status && record && record.name) {
            // A filename is user data, not a translatable UI string. Drop the
            // i18n hook so applyTranslation() cannot replace it on switch.
            status.removeAttribute('data-i18n');
            status.textContent = String(record.name);
        } else if (status && resetStatus) {
            status.setAttribute('data-i18n', 'settings_bg_none');
            status.textContent = ProxySettings.t('settings_bg_none', 'No custom background is set');
        }
    },

    hide: function() {
        var overlay = DOM.$('#settings-modal-overlay');
        var modal = DOM.$('#settings-modal');
        
        if (overlay && modal) {
            // Use only CSS classes for proper transition handling
            DOM.removeClass(overlay, 'show');
            DOM.removeClass(modal, 'show');
            
            this.isOpen = false;
            if (typeof VersionHistoryModal !== 'undefined' && VersionHistoryModal.isOpen) {
                VersionHistoryModal.hide();
            }
            // A filtered panel must not reopen half-empty next time.
            this.clearSearch();

            // Reflect the closed state on the button that reopens the panel.
            this.syncMenuAria();
        }
    },
    
    SETTINGS_PAGES: ['basic', 'advanced', 'appearance', 'source', 'rule', 'about'],

    // Settings used to reopen on the Basic page, which buried the Advanced rows
    // people actually revisit (proxies, data management). Remember the last one.
    lastPage: function() {
        var saved = window.localStorage.getItem('settings_last_page');
        return this.SETTINGS_PAGES.indexOf(saved) !== -1 ? saved : 'basic';
    },

    showPage: function(pageName, options) {
        var currentPageEl = DOM.$('.settings-page.active');
        var targetPage = DOM.$('.settings-page[data-page="' + pageName + '"]');
        var persist = !(options && options.persist === false);
        
        // If no current page is active, just activate the target
        if (!currentPageEl) {
            if (targetPage) {
                DOM.addClass(targetPage, 'active');
                this.currentPage = pageName;
                this.highlightNav(pageName);
                this.afterShowPage(pageName, persist);
            }
            return;
        }
        
        if (targetPage && currentPageEl !== targetPage) {
            DOM.removeClass(currentPageEl, 'active');
            DOM.addClass(targetPage, 'active');
        }
        // Keep the navigation highlight in sync even when the target page is
        // already active in the DOM (e.g. the default page on first open).
        if (targetPage) {
            this.currentPage = pageName;
            this.highlightNav(pageName);
            this.afterShowPage(pageName, persist);
        }
    },

    // Per-page side effects: remember the page, refresh the data stats, and read
    // the values that are only known at runtime (the SW cache version).
    // `persist` is false when the switch came from the settings search: jumping
    // to the first matching page must not become the page the panel reopens on.
    afterShowPage: function(pageName, persist) {
        if (persist !== false) {
            try {
                window.localStorage.setItem('settings_last_page', pageName);
            } catch (e) { /* private mode / quota */ }
        }
        if (pageName === 'advanced') this.refreshStorageStats();
        if (pageName === 'rule' && typeof RuleSettingsUI !== 'undefined') {
            RuleSettingsUI.render(DOM.$('#rule-sources-container'));
        }
        if (pageName === 'about' && typeof AppUpdate !== 'undefined') {
            AppUpdate.showCachedVersion();
        }
    },

    highlightNav: function(pageName) {
        DOM.$$('.settings-nav-item').forEach(function(item) {
            DOM.removeClass(item, 'active');
        });
        var target = DOM.$('.settings-nav-item[data-target="' + pageName + '"]');
        if (target) {
            DOM.addClass(target, 'active');
        }
    },

    // Badges used to be hand-maintained numbers in index.html ("2", "6", "2"), so
    // every new row silently made them wrong. Count the real rows instead: the
    // badge appears/disappears with the content and shrinks to the match count
    // while searching. Re-run on open, after the sensitive toggle and per keystroke.
    // "Locked hidden" is policy state (for example the Sensitive Content toggle
    // in banned countries). Search must never clear it; it uses its own class.
    isLockedHidden: function(element) {
        return !!(element && element.getAttribute &&
            element.getAttribute('data-locked-hidden') === 'true');
    },

    setLockedHidden: function(element, hidden) {
        if (!element || !element.setAttribute) return;
        if (hidden) element.setAttribute('data-locked-hidden', 'true');
        else element.removeAttribute('data-locked-hidden');
    },


    _visibleItemCount: function(page) {
        var self = this;
        var count = 0;
        if (!page) return 0;
        // Source Control's nav badge counts content categories, not the
        // per-category rows (e.g. the two Podcast search dropdowns). A hidden
        // Porn tab does not count while Sensitive Content is off.
        if (page.getAttribute && page.getAttribute('data-page') === 'source') {
            page.querySelectorAll('.source-type-btn').forEach(function(btn) {
                if (!self.isLockedHidden(btn) && btn.style.display !== 'none') count++;
            });
            return count;
        }
        page.querySelectorAll('.settings-item:not([data-subitem])').forEach(function(item) {
            if (self.isLockedHidden(item) || item.classList.contains('settings-search-hidden')) return;
            if (item.style.display !== 'none') count++;
        });
        return count;
    },

    updateNavBadges: function() {
        var self = this;
        DOM.$$('.settings-nav-item[data-target]').forEach(function(nav) {
            var page = DOM.$('.settings-page[data-page="' + nav.getAttribute('data-target') + '"]');
            if (!page) return;
            var count = self._visibleItemCount(page);
            var badge = nav.querySelector('.nav-badge');
            if (!count) {
                if (badge) badge.remove();
                return;
            }
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'nav-badge';
                nav.insertBefore(badge, nav.querySelector('.nav-arrow'));
            }
            var text = String(count);
            if (badge.textContent !== text) badge.textContent = text;
        });
    },

    // Search every page at once: hide non-matching rows, jump to the first page
    // that still has one, and say so when nothing matches.
    filterSettings: function(query) {
        var self = this;
        var q = String(query || '').trim().toLowerCase();
        var firstMatchPage = null;
        DOM.$$('.settings-page').forEach(function(page) {
            page.querySelectorAll('.settings-item').forEach(function(item) {
                if (self.isLockedHidden(item)) return;
                var match = !q || (item.textContent || '').toLowerCase().indexOf(q) !== -1;
                DOM.toggleClass(item, 'settings-search-hidden', !match);
                if (match && !firstMatchPage) {
                    firstMatchPage = page.getAttribute('data-page');
                }
            });
        });
        var empty = DOM.$('#settings-search-empty');
        if (empty) empty.hidden = !q || !!firstMatchPage;
        if (q && firstMatchPage && self._visibleItemCount(DOM.$('.settings-page.active')) === 0) {
            // persist:false - searching must not change the remembered page.
            self.showPage(firstMatchPage, { persist: false });
        }
        self.updateNavBadges();
    },

    clearSearch: function() {
        var input = DOM.$('#settings-search');
        if (input) input.value = '';
        this.filterSettings('');
    },

    // Keep Tab inside the dialog: otherwise focus walks out to the page behind
    // the modal, which keyboard and screen-reader users cannot see.
    trapFocus: function(e) {
        if (!this.isOpen) return;
        // A stacked dialog (confirm, version history) can sit on top of this
        // panel; whichever layer is on top owns Tab, otherwise the two traps
        // contradict each other.
        if (DOM.hasClass('#confirm-modal', 'show') ||
            DOM.hasClass('#version-history-modal', 'show')) return;
        trapFocusWithin(DOM.$('#settings-modal'), e);
    },

    // The menu button both opens this panel and names its state. Its label is
    // resolved per language, so it is refreshed here instead of the markup.
    syncMenuAria: function() {
        var btn = DOM.$('#menu-toggle-btn');
        if (!btn) return;
        btn.setAttribute('aria-expanded', this.isOpen ? 'true' : 'false');
        btn.setAttribute('aria-label', this.isOpen
            ? ProxySettings.t('aria_close_settings', 'Close settings')
            : ProxySettings.t('aria_open_menu', 'Open menu'));
    },

    syncLanguageSelect: function() {
        var settingsLang = DOM.$('#settings-languages');
        var mainLang = DOM.$('#languages');
        
        // Get saved language from both keys for compatibility
        var savedLang = window.localStorage.getItem('preferredLanguage') || 
                        window.localStorage.getItem('languages') || 'en';
        
        // Sync both selectors with the same value
        if (settingsLang) {
            settingsLang.value = savedLang;
        }
        if (mainLang) {
            mainLang.value = savedLang;
        }
    },
    
    syncThemeToggle: function() {
        var themeToggle = DOM.$('#settings-theme-toggle');
        var effective = localStorage.getItem('theme') || 'light';
        if (themeToggle) {
            themeToggle.checked = effective === 'dark';
        }
        var select = DOM.$('#theme-mode-select');
        if (select) {
            var savedMode = ThemeManager.readMode();
            if (select.value !== savedMode) select.value = savedMode;
        }
    },
    
    initSourceControl: function() {
        // Source type button click handler
        DOM.$$('.source-type-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                var sourceType = this.getAttribute('data-source-type');
                // Guard: do not allow Porn category when Sensitive Content is off
                if (sourceType === 'porn' && window.localStorage.getItem('adult') !== 'open') {
                    return;
                }
                // Remove active class from all buttons
                DOM.$$('.source-type-btn').forEach(function(b) {
                    DOM.removeClass(b, 'active');
                });
                // Add active class to clicked button
                DOM.addClass(this, 'active');
                
                // Hide all source options
                DOM.$$('.source-options').forEach(function(opt) {
                    DOM.addClass(opt, 'hidden');
                });
                
                // Show selected source options
                var targetOptions = DOM.$('.source-options[data-source-type="' + sourceType + '"]');
                if (targetOptions) {
                    DOM.removeClass(targetOptions, 'hidden');
                }
            });
        });
        
        // Render the per-tab lists (built-ins + custom forms), bind the
        // custom-source handlers, then re-apply the saved checkbox state.
        SourceSettings.render();
        SourceSettings.bindEvents();
        if (typeof RuleSettingsUI !== 'undefined') {
            RuleSettingsUI.bindEditor();
            var ruleContainer = DOM.$('#rule-sources-container');
            if (ruleContainer && !ruleContainer.dataset.bound) {
                ruleContainer.dataset.bound = '1';
                ruleContainer.addEventListener('click', function(e) {
                    RuleSettingsUI.handleClick(e, ruleContainer);
                });
                RuleSettingsUI.render(ruleContainer);
            }
        }
        this.loadSavedSources();
        
        // Save button click handler
        DOM.on('#save-source-btn', 'click', function() {
            SettingsModal.saveSources();
        });
    },
    
    loadSavedSources: function() {
        var sourceTypes = ['tv', 'movie', 'novel', 'manga', 'music', 'podcast', 'youtube', 'porn'];
        sourceTypes.forEach(function(type) {
            var saved = window.localStorage.getItem(type);
            if (saved !== null || type === 'podcast' || type === 'tv') {
                var savedArr = saved !== null
                    ? saved.split(',')
                    : (type === 'podcast' ? ['apple'] : (type === 'tv' ? ['iptv_org'] : []));
                var checkboxes = document.querySelectorAll('input[name="settings-' + type + '"]');
                checkboxes.forEach(function(cb) {
                    cb.checked = savedArr.includes(cb.value);
                    var row = cb.closest('.proxy-item');
                    var toggleBtn = row && row.querySelector('[data-act="builtin-toggle"]');
                    if (toggleBtn) {
                        toggleBtn.textContent = cb.checked ? '⏸' : '▶';
                        toggleBtn.title = cb.checked
                            ? ProxySettings.t('settings_proxy_disable', 'Disable')
                            : ProxySettings.t('settings_proxy_enable', 'Enable');
                    }
                });
                if (type === 'podcast') {
                    var countryEl = DOM.$('#podcast-country-select');
                    var limitEl = DOM.$('#podcast-limit-select');
                    if (countryEl) countryEl.value = window.localStorage.getItem('podcast-country') || '';
                    if (limitEl) limitEl.value = window.localStorage.getItem('podcast-limit') || '50';
                }
            }
        });
        // Music credentials are independent of which built-in providers are
        // checked, so restore them even when no provider selection was saved.
        if (typeof SourceConfig !== 'undefined' && SourceConfig.getNeteaseApiBase) {
            var neteaseEl = DOM.$('#netease-api-base-input');
            if (neteaseEl) neteaseEl.value = SourceConfig.getNeteaseApiBase();
        } else {
            var neteaseElFallback = DOM.$('#netease-api-base-input');
            if (neteaseElFallback) neteaseElFallback.value = window.localStorage.getItem('netease-api-base') || '';
        }
        var jamendoEl = DOM.$('#jamendo-client-id-input');
        if (jamendoEl) jamendoEl.value = window.localStorage.getItem('jamendo-client-id') || '';
    },
    
    saveSources: function() {
        var sourceTypes = ['tv', 'movie', 'novel', 'manga', 'music', 'podcast', 'youtube', 'porn'];
        var hasError = false;
        
        sourceTypes.forEach(function(type) {
            // YouTube built-ins are informational (Theater always exposes
            // them); podcast discovery and TV sources may be deliberately
            // turned off because local/preset browsing still works.
            var allowEmpty = (type === 'youtube' || type === 'podcast' || type === 'tv');
            var checked = [];
            document.querySelectorAll('input[name="settings-' + type + '"]:checked').forEach(function(cb) {
                checked.push(cb.value);
            });
            
            if (checked.length === 0 && !allowEmpty) {
                hasError = true;
            } else if (checked.length > 0 || type === 'podcast' || type === 'tv') {
                // Podcast discovery and TV built-ins can be deliberately empty;
                // persist the empty string so the previous selection is not restored.
                window.localStorage.setItem(type, checked.join(','));
            }
        });
        
        var podcastCountry = DOM.$('#podcast-country-select');
        var podcastLimit = DOM.$('#podcast-limit-select');
        if (podcastCountry) window.localStorage.setItem('podcast-country', podcastCountry.value || '');
        if (podcastLimit) window.localStorage.setItem('podcast-limit', podcastLimit.value || '50');

        var jamendoInput = DOM.$('#jamendo-client-id-input');
        if (jamendoInput) window.localStorage.setItem('jamendo-client-id', (jamendoInput.value || '').trim());

        var neteaseInput = DOM.$('#netease-api-base-input');
        var invalidNetease = false;
        if (neteaseInput) {
            var neteaseValue = (neteaseInput.value || '').trim();
            if (neteaseValue && typeof SourceConfig !== 'undefined' &&
                SourceConfig.isValidNeteaseApiBase &&
                !SourceConfig.isValidNeteaseApiBase(neteaseValue)) {
                invalidNetease = true;
                hasError = true;
                // Reject the bad input without overwriting the saved value: put
                // the previous valid base back immediately after the warning.
                neteaseInput.value = (typeof SourceConfig !== 'undefined' &&
                    SourceConfig.getNeteaseApiBase)
                    ? SourceConfig.getNeteaseApiBase()
                    : (window.localStorage.getItem('netease-api-base') || '');
            } else if (typeof SourceConfig !== 'undefined' && SourceConfig.saveNeteaseApiBase) {
                SourceConfig.saveNeteaseApiBase(neteaseValue);
            } else {
                window.localStorage.setItem('netease-api-base', neteaseValue.replace(/\/+$/, ''));
            }
        }

        if (invalidNetease) {
            ErrorToast.show(ProxySettings.t('source_netease_invalid_url',
                'Please enter a valid http(s) NetEase API base URL.'), 3000);
        } else if (hasError) {
            ErrorToast.show(ProxySettings.t('source_save_need_one', 'Please select at least one source for each category'), 3000);
        } else {
            ErrorToast.show(ProxySettings.t('source_saved', 'Sources saved successfully!'), 2000);
        }
    },
    
    // --- Data management (v8.6.4 hotfix) -----------------------------------
    // Favorites are stored under several prefixes (fav_novel_, fav_music_,
    // fav_adult_, fav_comprehensive_, fav_podcast_, fav_tvplay_, radio_fav_)
    // plus the Games keys, so match by prefix instead of enumerating modules.
    userDataKeys: function() {
        var exact = { ewtv_game_favs: 1, ewtv_game_recent: 1, ewtv_media_history: 1 };
        var keys = [];
        for (var i = 0; i < localStorage.length; i++) {
            var key = localStorage.key(i);
            if (!key) continue;
            if (exact[key] || key.indexOf('fav_') === 0 || key.indexOf('radio_fav_') === 0) {
                keys.push(key);
            }
        }
        return keys;
    },

    formatBytes: function(bytes) {
        if (!bytes) return '0 B';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    },

    // The local media library (folder grants + reading positions) lives in
    // IndexedDB, which no amount of localStorage.clear() could ever reach.
    deleteLocalMediaDb: function() {
        // No IndexedDB means there is nothing to drop: report success so a reset
        // is not blocked by a capability the browser never had.
        if (!window.indexedDB) return Promise.resolve(true);
        // Read the name from the core so a rename cannot silently leave the
        // library behind (deleting a missing database still "succeeds").
        var dbName = (window.LocalMediaCore && window.LocalMediaCore.DB_NAME) || 'easy-web-tv-local-media';
        return new Promise(function(resolve) {
            var req;
            try {
                req = indexedDB.deleteDatabase(dbName);
            } catch (e) {
                resolve(false);
                return;
            }
            // onblocked = another tab still holds the database open, onerror =
            // the delete failed. Both mean the library is still there, so the
            // caller must not report success and reload into a half-wiped state.
            req.onsuccess = function() { resolve(true); };
            req.onerror = function() { resolve(false); };
            req.onblocked = function() { resolve(false); };
        });
    },

    // Cache Storage total: the shell precache plus the hot-linked game images.
    cacheStats: function() {
        if (!window.caches || !caches.keys) return Promise.resolve({ count: 0, entries: 0, bytes: 0 });
        return caches.keys().then(function(names) {
            return Promise.all(names.map(function(name) {
                return caches.open(name).then(function(cache) {
                    return cache.keys().then(function(reqs) {
                        return Promise.all(reqs.map(function(req) {
                            return cache.match(req).then(function(res) {
                                if (!res) return 0;
                                // Content-Length is free; reading every body as a
                                // Blob on each open is not (game images add up).
                                var len = parseInt(res.headers.get('content-length') || '', 10);
                                if (!isNaN(len)) return len;
                                return res.clone().blob().then(function(blob) {
                                    return blob.size;
                                }).catch(function() { return 0; });
                            }).catch(function() { return 0; });
                        })).then(function(sizes) {
                            return {
                                entries: reqs.length,
                                bytes: sizes.reduce(function(a, b) { return a + b; }, 0)
                            };
                        });
                    });
                }).catch(function() { return { entries: 0, bytes: 0 }; });
            })).then(function(perCache) {
                return {
                    count: names.length,
                    entries: perCache.reduce(function(sum, item) { return sum + item.entries; }, 0),
                    bytes: perCache.reduce(function(sum, item) { return sum + item.bytes; }, 0)
                };
            });
        }).catch(function() { return { count: 0, entries: 0, bytes: 0 }; });
    },

    // One stats line per row, refreshed whenever a page is shown or a wipe runs.
    refreshStorageStats: function() {
        var self = this;
        var keys = this.userDataKeys();
        var userBytes = keys.reduce(function(sum, k) {
            return sum + k.length * 2 + String(localStorage.getItem(k) || '').length * 2;
        }, 0);
        var userEl = DOM.$('#userdata-size');
        if (userEl) {
            userEl.textContent = keys.length
                ? ProxySettings.t(keys.length === 1 ? 'settings_userdata_stat_one' : 'settings_userdata_stat', '{n} entries · {size}')
                    .replace('{n}', keys.length)
                    .replace('{size}', this.formatBytes(userBytes))
                : ProxySettings.t('settings_userdata_stat_empty', 'Nothing saved yet');
        }
        this.cacheStats().then(function(stats) {
            var cacheEl = DOM.$('#cache-network-size');
            if (cacheEl) {
                // "files" (not "caches") so the number is comparable with the
                // total-usage line below, which also counts files.
                var statKey = stats.entries === 1 ? 'settings_cache_stat_one' : 'settings_cache_stat';
                cacheEl.textContent = ProxySettings.t(statKey, 'Cache Storage: {n} files · {size}')
                    .replace('{n}', stats.entries)
                    .replace('{size}', self.formatBytes(stats.bytes));
            }
        });
        if (navigator.storage && navigator.storage.estimate) {
            navigator.storage.estimate().then(function(est) {
                var el = DOM.$('#site-total-size');
                if (el) {
                    // estimate().usage covers the whole origin (caches + IndexedDB
                    // + localStorage), so it is labelled as a total on purpose.
                    el.textContent = ProxySettings.t('settings_reset_stat', 'This site uses {size} in total')
                        .replace('{size}', self.formatBytes(est.usage || 0));
                }
            }).catch(function() { /* estimate is best-effort */ });
        }
    },

    // Action 1: the real network cache. Touches nothing the user typed.
    clearNetworkCache: function() {
        var self = this;
        ConfirmDialog.show(
            ProxySettings.t('settings_cache_confirm_title', 'Clear network cache'),
            ProxySettings.t('settings_cache_confirm_msg', 'Cached pages, scripts and game images will be downloaded again on the next visit. Favorites and settings are kept.'),
            function() {
                if (!window.caches || !caches.keys) {
                    ErrorToast.show(ProxySettings.t('settings_cache_unsupported', 'This browser cannot clear cache storage'), 3000);
                    return;
                }
                caches.keys().then(function(names) {
                    return Promise.all(names.map(function(name) { return caches.delete(name); }));
                }).then(function() {
                    ErrorToast.show(ProxySettings.t('settings_cache_done', 'Network cache cleared'), 2000);
                    self.refreshStorageStats();
                }).catch(function() {
                    ErrorToast.show(ProxySettings.t('settings_cache_failed', 'Could not clear the network cache'), 3000);
                });
            }
        );
    },

    // Action 2: playback history + favorites. Keeps sources, proxies, language,
    // theme and every other preference.
    clearUserData: function() {
        var self = this;
        var keys = this.userDataKeys();
        // Singular form for one entry: "This deletes 1 saved entries" reads as
        // a bug in every language that inflects.
        var msgKey = keys.length === 1 ? 'settings_userdata_confirm_msg_one' : 'settings_userdata_confirm_msg';
        ConfirmDialog.show(
            ProxySettings.t('settings_userdata_confirm_title', 'Clear history and favorites'),
            ProxySettings.t(msgKey, 'This deletes {n} saved entries plus the local-media reading positions. Sources, proxies and settings are kept.')
                .replace('{n}', keys.length),
            function() {
                keys.forEach(function(k) { localStorage.removeItem(k); });
                // Only the reading positions: the folder grants and the staged
                // file list are the local-media library, so wiping the whole
                // database here would silently make the user re-pick folders.
                var cleared = (window.LocalMediaCore && window.LocalMediaCore.clearProgress)
                    ? window.LocalMediaCore.clearProgress()
                    : Promise.resolve(false);
                cleared.then(function() {
                    self.refreshStorageStats();
                    ErrorToast.show(ProxySettings.t('settings_userdata_done', 'History and favorites cleared'), 2000);
                });
            },
            undefined, undefined, true
        );
    },

    // Action 3: the old behaviour, done properly: localStorage + CacheStorage +
    // the local-media IndexedDB, then a reload so no stale state survives.
    resetAllData: function() {
        var self = this;
        ConfirmDialog.show(
            ProxySettings.t('settings_reset_confirm_title', 'Reset everything'),
            ProxySettings.t('settings_reset_confirm_msg', 'All local data will be erased: favorites, history, settings, sources, proxies and cached files. The app will reload.'),
            function() {
                var db = self.deleteLocalMediaDb();
                var cache = (window.caches && caches.keys)
                    ? caches.keys().then(function(names) {
                        return Promise.all(names.map(function(name) { return caches.delete(name); }));
                    }).catch(function() {})
                    : Promise.resolve();
                Promise.all([db, cache]).then(function(results) {
                    // `false` means another tab still holds the media database, so
                    // the delete is only pending. Stop before clearing anything:
                    // a reload here would land in a half-reset state and claim
                    // success for a library that is still on disk.
                    if (results[0] === false) {
                        ErrorToast.show(ProxySettings.t('settings_reset_blocked',
                            'Another tab is still using the local media library. Close it and try again.'), 4000);
                        self.refreshStorageStats();
                        return;
                    }
                    localStorage.clear();
                    self.syncLanguageSelect();
                    window.location.reload();
                });
            },
            undefined, undefined, true
        );
    },
    
    // --- AI assistant configuration ----------------------------------------
    // The saved key is never written back into the password field: it is shown
    // masked as a placeholder, and an empty field means "keep the saved key".
    aiConfigMessage: function(text, ok, rebuild) {
        var el = DOM.$('#ai-config-message');
        if (!el) return;
        el.textContent = text || '';
        el.style.color = ok ? '#7ee787' : '';
        // applyTranslation() only walks static data-i18n attributes, so a
        // dynamic status line needs its recipe to follow a language switch.
        // An empty message drops the recipe.
        if (rebuild) this._aiMessageRebuild = rebuild;
        else if (!text) this._aiMessageRebuild = null;
    },

    setAIMessage: function(builder, ok) {
        var self = this;
        var apply = function() { self.aiConfigMessage(builder(), ok, apply); };
        apply();
    },

    retranslateAIMessage: function() {
        if (typeof this._aiMessageRebuild === 'function') this._aiMessageRebuild();
        if (typeof RuleSettingsUI !== 'undefined' && RuleSettingsUI.retranslateMessage) {
            RuleSettingsUI.retranslateMessage();
        }
    },

    aiInvalidMessage: function(result) {
        return ProxySettings.t('settings_ai_invalid', 'Invalid settings') + ': ' + this.aiErrorText(result);
    },

    // AIConfig keeps readable English errors for logs/checks; the visible
    // message uses the stable key so it follows the selected UI language.
    aiErrorText: function(result) {
        var keys = (result && result.errorKeys) || [];
        if (!keys.length) return ((result && result.errors) || []).join('; ');
        return keys.map(function(k) { return ProxySettings.t(k, k); }).join('; ');
    },

    readAIConfigForm: function() {
        var enabled = DOM.$('#ai-config-enabled');
        var provider = DOM.$('#ai-config-provider');
        var baseUrl = DOM.$('#ai-config-base-url');
        var key = DOM.$('#ai-config-api-key');
        var model = DOM.$('#ai-config-model');
        if (!enabled || !provider || !baseUrl || !key || !model) return null;
        var patch = {
            enabled: !!enabled.checked,
            provider: provider.value,
            baseUrl: baseUrl.value,
            model: model.value
        };
        var typed = String(key.value || '').trim();
        if (typed) patch.apiKey = typed;
        return patch;
    },

    syncAIConfig: function(keepMessage) {
        var cfg = (typeof AIConfig !== 'undefined') ? AIConfig.get() : null;
        if (!cfg || !this.readAIConfigForm()) return;
        DOM.$('#ai-config-enabled').checked = !!cfg.enabled;
        var fields = DOM.$('#ai-config-fields');
        if (fields) fields.hidden = !cfg.enabled;
        DOM.$('#ai-config-provider').value = cfg.provider;
        DOM.$('#ai-config-base-url').value = cfg.baseUrl;
        DOM.$('#ai-config-model').value = cfg.model;
        var key = DOM.$('#ai-config-api-key');
        key.value = '';
        key.placeholder = cfg.apiKey ? AIConfig.maskKey(cfg.apiKey) : '';
        if (!keepMessage) this.aiConfigMessage('', true);
    },

    // Toggling the switch only changes the enable flag. It must not validate
    // or persist half-typed endpoint fields, and it must not wipe what the
    // user is currently typing when the saved state is restored.
    syncAIConfigEnabled: function() {
        var cfg = (typeof AIConfig !== 'undefined') ? AIConfig.get() : null;
        if (!cfg || !this.readAIConfigForm()) return;
        DOM.$('#ai-config-enabled').checked = !!cfg.enabled;
        var fields = DOM.$('#ai-config-fields');
        if (fields) fields.hidden = !cfg.enabled;
    },

    saveAIEnabled: function(enabled) {
        if (typeof AIConfig === 'undefined') return;
        var result = AIConfig.save({ enabled: !!enabled });
        if (!result.ok) {
            var self = this;
            this.setAIMessage(function() { return self.aiInvalidMessage(result); }, false);
            this.syncAIConfigEnabled();
            return;
        }
        this.syncAIConfigEnabled();
        this.aiConfigMessage('', true);
    },

    saveAIConfig: function() {
        if (typeof AIConfig === 'undefined') return;
        var patch = this.readAIConfigForm();
        if (!patch) return;
        var result = AIConfig.save(patch);
        if (!result.ok) {
            var self = this;
            this.setAIMessage(function() { return self.aiInvalidMessage(result); }, false);
            return;
        }
        this.setAIMessage(function() {
            return ProxySettings.t('settings_ai_saved', 'AI settings saved.');
        }, true);
        this.syncAIConfig(true);
    },

    testAIConnection: function() {
        var self = this;
        // A second Test click must win: a slow first probe must not repaint
        // the status line after the newer one has finished.
        var seq = (this._aiTestSeq || 0) + 1;
        this._aiTestSeq = seq;
        if (typeof AIConfig === 'undefined') return;
        var patch = this.readAIConfigForm();
        if (!patch) return;
        // A probe is read-only: reuse the saved key when the password field is
        // empty, but never persist a key the user only typed to test with.
        var savedCfg = AIConfig.get();
        if (!patch.apiKey) patch.apiKey = savedCfg.apiKey;
        var saved = AIConfig.prepare(patch);
        if (!saved.ok) {
            this.setAIMessage(function() { return self.aiInvalidMessage(saved); }, false);
            return;
        }
        var cfg = saved.config;
        // A local gateway needs no key; only the endpoint and model are required.
        if (!cfg.baseUrl || !cfg.model) {
            this.setAIMessage(function() {
                return ProxySettings.t('settings_ai_missing',
                    'Base URL and Model are required.');
            }, false);
            return;
        }
        this.setAIMessage(function() {
            return ProxySettings.t('settings_ai_testing', 'Testing connection...');
        }, true);
        var req = AIConfig.buildRequest(cfg.provider, cfg.baseUrl, cfg.apiKey, cfg.model);
        AIConfig.fetch({
            url: req.url,
            method: 'POST',
            headers: req.headers,
            body: req.body
        }, function(resp) { return resp.text(); }).then(function() {
            if (seq !== self._aiTestSeq) return;
            self.setAIMessage(function() {
                return ProxySettings.t('settings_ai_test_ok',
                    'Connected: {model}').replace('{model}', cfg.model);
            }, true);
        }).catch(function(err) {
            if (seq !== self._aiTestSeq) return;
            self.setAIMessage(function() {
                var msg = err && err.message ? err.message : String(err);
                var text = ProxySettings.t('settings_ai_test_fail',
                    'Connection failed: {msg}').replace('{msg}', msg);
                // fetch() surfaces CORS/preflight rejection as a bare TypeError.
                // Give the user an actionable hint instead of "Failed to fetch".
                if (err instanceof TypeError) {
                    text += ' ' + ProxySettings.t('settings_ai_cors_note',
                        'Direct browser calls to official AI services may be blocked by CORS. Use a self-hosted gateway.');
                }
                return text;
            }, false);
        });
    },

    // Best-effort model discovery, triggered when the endpoint fields change.
    // No storage writes and no toasts: a gateway without /models (or without
    // CORS headers) simply leaves the Model field editable by hand.
    fetchAIModels: function() {
        if (typeof AIConfig === 'undefined') return;
        var baseEl = DOM.$('#ai-config-base-url');
        var providerEl = DOM.$('#ai-config-provider');
        var keyEl = DOM.$('#ai-config-api-key');
        if (!baseEl || !providerEl || !keyEl) return;
        // Invalidate any in-flight discovery first, including when the new URL
        // is invalid: a stale response must never repopulate the model list.
        this._aiModelsSeq = (this._aiModelsSeq || 0) + 1;
        var seq = this._aiModelsSeq;
        // Never keep suggestions from a different gateway: if the new endpoint
        // has no /models, the Model field stays editable but the stale list is
        // no longer offered as a shortcut.
        var oldList = DOM.$('#ai-config-model-list');
        if (oldList) oldList.innerHTML = '';
        var url = String(baseEl.value || '').trim();
        if (!AIConfig.isValidUrl(url)) return;
        // The password field is intentionally cleared on sync; fall back to the
        // saved key so model discovery still works after reopening settings.
        var savedCfg = AIConfig.get();
        var key = String(keyEl.value || '').trim() || savedCfg.apiKey || '';
        var req = AIConfig.buildModelsRequest(providerEl.value, url, key);
        var self = this;
        AIConfig.fetch({
            url: req.url,
            method: req.method,
            headers: req.headers
        }, function(resp) { return resp.json(); }).then(function(data) {
            if (seq !== self._aiModelsSeq) return; // ignore stale responses
            var rows = (data && Array.isArray(data.data)) ? data.data : [];
            var ids = rows.map(function(row) {
                return row && (row.id || row.name);
            }).filter(function(v) {
                return typeof v === 'string' && !!v.trim();
            });
            if (!ids.length) return;
            function esc(s) {
                return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
                    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
            }
            var list = DOM.$('#ai-config-model-list');
            if (list) {
                list.innerHTML = ids.map(function(id) {
                    return '<option value="' + esc(id) + '"></option>';
                }).join('');
            }
            var modelInput = DOM.$('#ai-config-model');
            if (modelInput && !String(modelInput.value).trim()) modelInput.value = ids[0];
        }).catch(function() {
            // Silent by design - the Model field stays fully editable.
        });
    },


    // v8.5.0: export a full localStorage snapshot as a JSON backup file.
    // P1: also include the local-media IndexedDB metadata (progress, folder
    // handles, staged-file metadata). File bodies and live permission grants
    // stay on disk and must be re-picked after a restore.
    exportData: function() {
        var self = this;
        var data = {};
        try {
            for (var i = 0; i < localStorage.length; i++) {
                var key = localStorage.key(i);
                data[key] = localStorage.getItem(key);
            }
            // The AI API key is a credential, not a preference: blank it before
            // the snapshot becomes a downloadable file. The rest of the config
            // stays so a restore still rebuilds the endpoint.
            if (typeof AIConfig !== 'undefined' && AIConfig.sanitizeForBackup) {
                data = AIConfig.sanitizeForBackup(data);
            }
        } catch (e) {
            console.error('Backup export failed:', e);
            ErrorToast.show(ProxySettings.t('settings_data_export_failed', 'Backup failed: {msg}')
                .replace('{msg}', e && e.message ? e.message : String(e)), 3000);
            return;
        }
        var write = function(localMedia) {
            try {
                var payload = {
                    app: 'easy-web-tv',
                    version: (window.EWTV_VERSION || '8.7.5'),
                    exportedAt: new Date().toISOString(),
                    data: data,
                    localMedia: localMedia
                };
                var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                var url = URL.createObjectURL(blob);
                var a = document.createElement('a');
                var d = new Date();
                var stamp = d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
                a.href = url;
                a.download = 'easy-web-tv-backup-' + stamp + '.json';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
                ErrorToast.show(ProxySettings.t('settings_data_export_done', 'Backup exported successfully!'), 2000);
            } catch (e) {
                console.error('Export failed:', e);
                ErrorToast.show(ProxySettings.t('settings_data_export_failed', 'Backup failed: {msg}')
                    .replace('{msg}', e && e.message ? e.message : String(e)), 3000);
            }
        };
        if (typeof window.LocalMediaCore !== 'undefined' && window.LocalMediaCore.exportSnapshot) {
            window.LocalMediaCore.exportSnapshot().then(write).catch(function() { write(null); });
        } else {
            write(null);
        }
    },
    
    // v8.5.0: import a backup file and merge it into localStorage
    importData: function(file) {
        var self = this;
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function() {
            try {
                var payload = JSON.parse(reader.result);
                if (!payload || payload.app !== 'easy-web-tv' || typeof payload.data !== 'object' || payload.data === null) {
                    ErrorToast.show(ProxySettings.t('settings_data_import_invalid', 'Invalid backup file'), 3000);
                    return;
                }
                var keys = Object.keys(payload.data);
                if (!keys.length) {
                    ErrorToast.show(ProxySettings.t('settings_data_import_empty', 'Backup file is empty'), 3000);
                    return;
                }
                var msgKey = keys.length === 1 ? 'settings_data_import_msg_one' : 'settings_data_import_msg';
                ConfirmDialog.show(
                    ProxySettings.t('settings_data_import_title', 'Import data'),
                    ProxySettings.t(msgKey, 'Import {n} entries? Existing entries with the same name will be overwritten.')
                        .replace('{n}', keys.length),
                    function() {
                        keys.forEach(function(k) {
                            localStorage.setItem(k, payload.data[k]);
                        });
                        var restore = function() {
                            self.syncLanguageSelect();
                            self.syncThemeToggle();
                            if (typeof ThemeManager !== 'undefined') ThemeManager.loadSavedTheme();
                            ErrorToast.show(ProxySettings.t('settings_data_import_done', 'Data imported successfully!'), 2000);
                            setTimeout(function() { window.location.reload(); }, 1200);
                        };
                        if (payload.localMedia &&
                            typeof window.LocalMediaCore !== 'undefined' &&
                            window.LocalMediaCore.importSnapshot) {
                            window.LocalMediaCore.importSnapshot(payload.localMedia)
                                .then(restore).catch(restore);
                        } else {
                            restore();
                        }
                    }
                );
            } catch (e) {
                console.error('Import failed:', e);
                ErrorToast.show(ProxySettings.t('settings_data_import_bad_json', 'Import failed: invalid JSON'), 3000);
            }
        };
        reader.onerror = function() {
            ErrorToast.show(ProxySettings.t('settings_data_import_read_error', 'Import failed: cannot read file'), 3000);
        };
        reader.readAsText(file);
    }
};

// App update helper (v8.6.4 hotfix).
// sw.js installs with skipWaiting(), so a new worker activates on its own, but
// the open page keeps running the previous scripts until it reloads - and
// Settings had no way to trigger that reload. Also surfaces the cache version
// that is actually installed, which the About page could not show before.
const AppUpdate = {
    SW_PATTERN: /easy-web-tv-v(\d+\.\d+\.\d+)/,
    versionPromise: null,

    // The CACHE_NAME in sw.js is the only place that knows which asset set the
    // active worker holds. Relative URL, so it also works on a project subpath.
    readCachedVersion: function() {
        return fetch('sw.js', { cache: 'no-store' })
            .then(function(res) { return res.ok ? res.text() : ''; })
            .then(function(text) {
                var match = text.match(AppUpdate.SW_PATTERN);
                return match ? match[1] : null;
            })
            .catch(function() { return null; });
    },

    showCachedVersion: function() {
        var el = DOM.$('#sw-version-value');
        if (!el) return;
        // Read sw.js once per page load: the settings search re-enters the About
        // page on every keystroke that matches one of its rows.
        if (!this.versionPromise) this.versionPromise = this.readCachedVersion();
        this.versionPromise.then(function(version) {
            el.textContent = version || '—';
        });
    },

    // update() re-fetches sw.js. Because the worker calls skipWaiting(), the
    // new one activates without waiting for every tab to close; the only step
    // left is reloading this page so it picks up the new scripts. When the check
    // finds nothing new nothing is reloaded: forcing a reload that claims an
    // update is worse than saying "already up to date".
    check: function() {
        var btn = DOM.$('#check-update-btn');
        var originalLabel = btn ? btn.textContent : '';
        var resetButton = function() {
            if (!btn) return;
            btn.disabled = false;
            // Re-translate instead of restoring the captured text: the language
            // may have been switched while this check was running.
            btn.textContent = ProxySettings.t('settings_update_btn', originalLabel || 'Check update');
        };
        var notify = function(key, fallback, timeout) {
            ErrorToast.show(ProxySettings.t(key, fallback), timeout || 2500);
        };
        var reloadSoon = function(key, fallback) {
            notify(key, fallback);
            setTimeout(function() { window.location.reload(); }, 900);
        };
        if (btn) {
            btn.disabled = true;
            btn.textContent = ProxySettings.t('settings_update_checking', 'Checking…');
        }
        if (!('serviceWorker' in navigator)) {
            // No service worker: reloading is the only "update" available.
            reloadSoon('settings_update_reloading', 'Reloading…');
            return;
        }
        navigator.serviceWorker.getRegistration().then(function(reg) {
            if (!reg) {
                // Nothing is cached yet, so the reload installs the worker itself.
                reloadSoon('settings_update_reloading', 'Reloading…');
                return null;
            }
            return reg.update().then(function() {
                var pending = reg.installing || reg.waiting;
                if (!pending) {
                    notify('settings_update_current', "You're on the latest version");
                    resetButton();
                    return null;
                }
                // Give the new worker a moment to activate so the reload lands
                // on the new cache instead of racing it.
                return new Promise(function(resolve) {
                    var settle = function() {
                        pending.removeEventListener('statechange', onState);
                        resolve();
                    };
                    var onState = function() {
                        if (pending.state === 'activated' || pending.state === 'redundant') settle();
                    };
                    pending.addEventListener('statechange', onState);
                    setTimeout(settle, 2500);
                }).then(function() {
                    reloadSoon('settings_update_reloading', 'Updating and reloading…');
                });
            });
        }).catch(function() {
            // A failed check must not reload: the page still works, and offline
            // the reload would fail in exactly the same way.
            notify('settings_update_failed', 'Update check failed. Try again later.', 3000);
            resetButton();
        });
    }
};

// Initialize application
DOM.ready(function() {
    // Initialize Settings Modal FIRST (to properly bind menu button)
    SettingsModal.init();
    VersionHistoryModal.bindEvents();
    if (typeof ProxySettings !== 'undefined') ProxySettings.bindEvents();
    
    // Initialize keyboard navigation (will use SettingsModal for menu toggle)
    KeyboardManager.init();
    
    ConfirmModal.init();
    // Initialize scroll animations
    ScrollAnimationManager.init();
    
    // Initialize theme manager
    ThemeManager.init();
    
    // Initialize share manager
    ShareManager.init();
    
    // Initialize PWA install manager
    InstallManager.init();
    
    // Initialize Age Confirmation Modal
    AgeConfirmModal.init();
    
    // Initialize Source Control in Settings Modal
    SettingsModal.initSourceControl();
    
    // Check user IP belongs to if in China, Hong Kong, Macau, North Korea
    if (window.localStorage.getItem('bannedcountries') == 'true') {
        // Previously detected as a banned country - hide sensitive content immediately
        hideSensitiveContent();
    } else {
        getUserIp();
    }
    
    // Append select language options - Grouped and optimized
    var languages = DOM.$('#languages');
    var settingsLanguages = DOM.$('#settings-languages');
    var languagesHtml = `
            <option value="selectbox">==Select==</option>
            <optgroup label="🌍 Common">
                <option value="en">English</option>
                <option value="zh-CN">Chinese (Simplified) - 中文（简体）</option>
                <option value="zh-TW">Chinese (Traditional) - 中文（繁體）</option>
                <option value="ja">Japanese - 日本語</option>
                <option value="ko">Korean - 한국어</option>
                <option value="es">Spanish - español</option>
                <option value="fr">French - français</option>
                <option value="de">German - Deutsch</option>
                <option value="pt">Portuguese - português</option>
                <option value="ru">Russian - русский</option>
                <option value="ar">Arabic - العربية</option>
                <option value="hi">Hindi - हिन्दी</option>
            </optgroup>
            <optgroup label="🇪🇺 European">
                <option value="sq">Albanian - shqip</option>
                <option value="hy">Armenian - հայերեն</option>
                <option value="az">Azerbaijani - azərbaycan dili</option>
                <option value="be">Belarusian - беларуская</option>
                <option value="bs">Bosnian - bosanski</option>
                <option value="bg">Bulgarian - български</option>
                <option value="ca">Catalan - català</option>
                <option value="co">Corsican - corsu</option>
                <option value="hr">Croatian - hrvatski</option>
                <option value="cs">Czech - čeština</option>
                <option value="da">Danish - dansk</option>
                <option value="nl">Dutch - Nederlands</option>
                <option value="et">Estonian - eesti</option>
                <option value="fi">Finnish - suomi</option>
                <option value="fy">Frisian - Frysk</option>
                <option value="gl">Galician - galego</option>
                <option value="el">Greek - Ελληνικά</option>
                <option value="hu">Hungarian - magyar</option>
                <option value="is">Icelandic - íslenska</option>
                <option value="ga">Irish - Gaeilge</option>
                <option value="it">Italian - italiano</option>
                <option value="la">Latin - Latina</option>
                <option value="lv">Latvian - latviešu</option>
                <option value="lt">Lithuanian - lietuvių</option>
                <option value="mk">Macedonian - македонски</option>
                <option value="mt">Maltese - Malti</option>
                <option value="no">Norwegian - norsk</option>
                <option value="pl">Polish - polski</option>
                <option value="ro">Romanian - română</option>
                <option value="gd">Scottish Gaelic - Gàidhlig</option>
                <option value="sr">Serbian - српски</option>
                <option value="sk">Slovak - slovenčina</option>
                <option value="sl">Slovenian - slovenščina</option>
                <option value="sv">Swedish - svenska</option>
                <option value="tr">Turkish - Türkçe</option>
                <option value="uk">Ukrainian - українська</option>
                <option value="cy">Welsh - Cymraeg</option>
            </optgroup>
            <optgroup label="🌏 Asian">
                <option value="bn">Bangla - বাংলা</option>
                <option value="ka">Georgian - ქართული</option>
                <option value="gu">Gujarati - ગુજરાતી</option>
                <option value="he">Hebrew - עברית</option>
                <option value="id">Indonesian - Bahasa Indonesia</option>
                <option value="kk">Kazakh - қазақ тілі</option>
                <option value="km">Khmer - ខ្មែរ</option>
                <option value="ku">Kurdish - kurdî</option>
                <option value="ky">Kyrgyz - кыргызча</option>
                <option value="lo">Lao - ລາວ</option>
                <option value="ms">Malay - Bahasa Melayu</option>
                <option value="mr">Marathi - मराठी</option>
                <option value="mn">Mongolian - монгол</option>
                <option value="ne">Nepali - नेपाली</option>
                <option value="ps">Pashto - پښتو</option>
                <option value="pa">Punjabi - ਪੰਜਾਬੀ</option>
                <option value="sd">Sindhi - سنڌي</option>
                <option value="si">Sinhala - සිංහල</option>
                <option value="tg">Tajik - тоҷикӣ</option>
                <option value="ta">Tamil - தமிழ்</option>
                <option value="tt">Tatar - татарча</option>
                <option value="te">Telugu - తెలుగు</option>
                <option value="th">Thai - ไทย</option>
                <option value="tk">Turkmen - türkmençe</option>
                <option value="ur">Urdu - اردو</option>
                <option value="ug">Uyghur - ئۇيغۇرچە</option>
                <option value="uz">Uzbek - o'zbek</option>
                <option value="vi">Vietnamese - Tiếng Việt</option>
            </optgroup>
            <optgroup label="🌍 Other">
                <option value="af">Afrikaans</option>
                <option value="am">Amharic - አማርኛ</option>
                <option value="eu">Basque - euskara</option>
                <option value="fil">Filipino</option>
                <option value="ha">Hausa</option>
                <option value="haw">Hawaiian - ʻŌlelo Hawaiʻi</option>
                <option value="kn">Kannada - ಕನ್ನಡ</option>
                <option value="ml">Malayalam - മലയാളം</option>
                <option value="od">Odia - ଓଡ଼ିଆ</option>
                <option value="fa">Persian - فارسی</option>
                <option value="sn">Shona - chiShona</option>
                <option value="so">Somali - Soomaali</option>
                <option value="st">Sotho - Sesotho</option>
                <option value="su">Sundanese - Basa Sunda</option>
                <option value="sw">Swahili - Kiswahili</option>
                <option value="xh">Xhosa - isiXhosa</option>
                <option value="yi">Yiddish - ייִדיש</option>
                <option value="yo">Yoruba - Èdè Yorùbá</option>
                <option value="zu">Zulu - isiZulu</option>
            </optgroup>
        `;
    
    if (languages) {
        languages.innerHTML = languagesHtml;
    }
    
    if (settingsLanguages) {
        settingsLanguages.innerHTML = languagesHtml;
        // Sync selected value
        var savedLang = window.localStorage.getItem('languages') || 'en';
        settingsLanguages.value = savedLang;
    }
    
    // Note: Menu toggle event is handled by SettingsModal.bindEvents()
    
    // Set adult content default
    if (window.localStorage.getItem('bannedcountries') != 'true' && window.localStorage.getItem('adult') == 'open') {
        var adultban = DOM.$('#adultban');
        if (adultban) adultban.checked = true;
        
        var buttonText = (typeof ewtvT === 'function') ? ewtvT('button') : 'Enter';
        var descText = (typeof ewtvT === 'function') ? ewtvT('mobile_p7') : 'Porn Videos...';
        var mobile = DOM.$('.mobile');
        if (mobile) {
            DOM.append(mobile, `<li data-adult="true"><img src="images/sex.svg" /><dd><a href="routes/adult.html"><button class="stylebtn" data-i18n="button">${buttonText}</button></a></dd><p data-i18n="mobile_p7">${descText}</p></li>`);
        }
    }
    
    // Check sensitive content if or not - updated to use custom modal
    var adultban = DOM.$('#adultban');
    if (adultban) {
            adultban.addEventListener('change', function() {
            if (this.checked) {
                // Prevent the checkbox from being checked immediately
                this.checked = false;
                // Show custom modal
                AgeConfirmModal.show(this);
            } else {
                var mobile = DOM.$('.mobile');
                if (mobile) {
                    // Remove the adult content item by its unique identifier
                    var adultItem = mobile.querySelector('li[data-adult="true"]');
                    if (adultItem) adultItem.remove();
                }
                localStorage.removeItem('adult');
            }
        });
    }
    
    // Append log history (data lives in js/changelog.js)
    var scrollidbar = DOM.$('.scrollidbar');
    if (scrollidbar) {
        scrollidbar.innerHTML = (window.EWTV_CHANGELOG || []).map(function(entry) {
            return '<p>' + entry + '</p>';
        }).join('');
    }
    
    // Show QRcode
    var circlesconLis = DOM.$$('.circlescon li');
    if (circlesconLis.length > 3) {
        circlesconLis[3].addEventListener('click', function() {
            var qrcode = DOM.$('.qrcode');
            if (qrcode) {
                qrcode.style.display = qrcode.style.display === 'block' ? 'none' : 'block';
            }
        });
        circlesconLis[3].addEventListener('mouseleave', function() {
            var qrcode = DOM.$('.qrcode');
            if (qrcode) {
                qrcode.style.display = 'none';
            }
        });
    }
});

// Go to source nextpage
// Hide the Sensitive Content toggle in settings for banned countries
function hideSensitiveContent() {
    var sensitiveSetting = DOM.$('#sensitive-setting');
    if (sensitiveSetting && typeof SettingsModal !== 'undefined' && SettingsModal.setLockedHidden) {
        SettingsModal.setLockedHidden(sensitiveSetting, true);
        sensitiveSetting.style.display = '';
    } else if (sensitiveSetting) {
        sensitiveSetting.style.display = 'none';
    }
    // Keep the Basic Settings badge in sync with the number of visible items.
    var basicPage = DOM.$('.settings-page[data-page="basic"]');
    var basicNav = DOM.$('.settings-nav-item[data-target="basic"]');
    if (basicPage && basicNav) {
        var badge = basicNav.querySelector('.nav-badge');
        var visibleItems = Array.prototype.filter.call(
            basicPage.querySelectorAll('.settings-item:not([data-subitem])'),
            function (item) {
                if (typeof SettingsModal !== 'undefined' && SettingsModal.isLockedHidden &&
                    SettingsModal.isLockedHidden(item)) return false;
                return !item.classList.contains('settings-search-hidden') && item.style.display !== 'none';
            }
        ).length;
        if (badge) badge.textContent = String(visibleItems);
    }
    // Sensitive Content is unavailable here, so do not leave Porn sources
    // reachable from a previously saved "adult=open" state.
    window.localStorage.removeItem('adult');
    if (typeof SettingsModal !== 'undefined' && SettingsModal.syncPornVisibility) {
        SettingsModal.syncPornVisibility();
    }
}

// Get User IP
function getUserIp() {
    LoadingManager.show();
    
    var ipdataKey = (typeof window !== 'undefined' && window.IPDATA_API_KEY) || '';
    if (!ipdataKey) {
        LoadingManager.hide();
        getCoordintes();
        return;
    }
    fetch('https://api.ipdata.co/?api-key=' + encodeURIComponent(ipdataKey), {
        method: 'GET',
        headers: {
            'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(10000)
    })
    .then(function(response) {
        LoadingManager.hide();
        if (response.ok) {
            return response.json();
        }
        throw new Error('IP API request failed');
    })
    .then(function(data) {
        if (data && data.country_code) {
            var country = data.country_code.toLowerCase();
            if (['cn', 'hk', 'mo', 'kp'].indexOf(country) !== -1) {
                window.localStorage.setItem('bannedcountries', 'true');
                hideSensitiveContent();
            }
        }
    })
    .catch(function(error) {
        LoadingManager.hide();
        console.warn('IP API request failed, trying geolocation');
        getCoordintes();
    });
}

// Step 1: Get user coordinates
function getCoordintes() {
    LoadingManager.show();
    
    var options = {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
    };

    function success(pos) {
        var crd = pos.coords;
        var lat = crd.latitude.toString();
        var lng = crd.longitude.toString();
        
        var locationiqKey = (typeof window !== 'undefined' && window.LOCATIONIQ_API_KEY) || '';
        fetch("https://us1.locationiq.com/v1/reverse.php?key=" + encodeURIComponent(locationiqKey) + "&lat=" + lat + "&lon=" + lng + "&format=json", {
            signal: AbortSignal.timeout(8000)
        })
        .then(function(response) {
            LoadingManager.hide();
            if (response.ok) {
                return response.json();
            }
            throw new Error('Geolocation API request failed');
        })
        .then(function(data) {
            if (data && data.address && data.address.country_code) {
                var country = data.address.country_code.toLowerCase();
                if (['cn', 'hk', 'mo', 'kp'].indexOf(country) !== -1) {
                    window.localStorage.setItem('bannedcountries', 'true');
                    hideSensitiveContent();
                }
            }
        })
        .catch(function(error) {
            LoadingManager.hide();
            console.warn('Geolocation API request failed');
        });
    }

    function error(err) {
        LoadingManager.hide();
        console.warn('Geolocation error:', err.message);
    }

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(success, error, options);
    } else {
        LoadingManager.hide();
        console.warn('Geolocation is not supported by this browser');
    }
}
