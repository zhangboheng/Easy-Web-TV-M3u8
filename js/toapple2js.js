// Apple II Page JavaScript - embeds the official apple2js deployment
// (https://www.scullinsteel.com/apple2/, MIT by Will Scullin).
// The official host serves the emulator plus its ROM set; we embed it read-only.

var EMBED_URL = 'https://www.scullinsteel.com/apple2/';

// Internationalization (same language set as todos.js)

// Get current language (same mechanism as todos.js)
// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== Apple II (apple2js) Page Loaded ===');
    applyTranslations();

    document.getElementById('backBtn').addEventListener('click', function() {
        window.location.href = '../routes/game.html?category=retropc';
    });

    // Instructions toggle
    var instrHeader = document.getElementById('instructionsHeader');
    var instrToggle = document.getElementById('instructionsToggle');
    var instrContent = document.getElementById('instructionsContent');
    if (instrHeader && instrToggle && instrContent) {
        instrHeader.addEventListener('click', function() {
            var collapsed = instrContent.style.display === 'none';
            instrContent.style.display = collapsed ? '' : 'none';
            instrToggle.classList.toggle('collapsed', !collapsed);
        });
    }

    // Load the official deployment only when the user asks for it.
    // The shared helper owns the spinner, slow hint and stalled-upstream UI.
    var player = HotlinkPlayer.createPlayer({
        frameId: 'embedFrame', overlayId: 'embedLoading',
        url: EMBED_URL, newTabUrl: EMBED_URL, hideDelay: 800
    });
    document.getElementById('startBtn').addEventListener('click', function() {
        var introSection = document.getElementById('introSection');
        if (introSection) introSection.classList.add('hidden');
        var embedSection = document.getElementById('embedSection');
        if (embedSection) embedSection.classList.add('active');
        player.start();
        window.scrollTo(0, 0);
    });
});
