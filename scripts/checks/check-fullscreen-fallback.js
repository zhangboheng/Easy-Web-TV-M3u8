// iOS fullscreen fallback check (run with node)
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failed = 0;
function check(cond, msg) { if (!cond) { failed++; console.log('FAIL ' + msg); } }

const helper = read('js/fullscreen-fallback.js');
check(/iPhone|iPod/.test(helper) && /Element\.prototype\[name\]/.test(helper) &&
      /document\[name\] = function/.test(helper) &&
      /fullscreenElement/.test(helper) && /ewtv-fs-target/.test(helper) &&
      /100dvh/.test(helper) && /ewtv-fs-exit/.test(helper),
    'fullscreen-fallback.js must patch element fullscreen on iPhone and provide an immersive target');

const modules = {
    toandroid: 'routes/android.html', tobrowserport: 'routes/browserport.html',
    tocasa: 'routes/casa.html', tochip8: 'routes/chip8.html',
    todiablo: 'routes/diablo.html', toesty: 'routes/esty.html',
    tofelt: 'routes/feltworld.html', togameplay: 'catalogues/gameplay.html',
    toj2me: 'routes/j2me.html', tomac: 'routes/mac.html',
    tomsx: 'routes/msx.html', ton64recomp: 'routes/n64recomp.html',
    tonova: 'routes/nova.html', topalm: 'routes/palm.html',
    topico8: 'routes/pico8.html', tops2: 'routes/ps2.html',
    tora2: 'routes/ra2.html', tork86: 'routes/rk86.html',
    torustpal: 'routes/rustpal.html', totamaweb: 'routes/tamaweb.html',
    tov86: 'routes/v86.html', tovectrex: 'routes/vectrex.html',
    tovita: 'routes/vita.html', towebgame: 'routes/webgame.html',
    towipi: 'routes/wipi.html', toz2rs: 'routes/z2rs.html'
};

Object.keys(modules).forEach((mod) => {
    const html = read(modules[mod]);
    const helperAt = html.indexOf('fullscreen-fallback.js');
    const moduleAt = html.indexOf('../js/' + mod + '.js');
    check(helperAt !== -1 && moduleAt !== -1 && helperAt < moduleAt,
        modules[mod] + ' must load fullscreen-fallback.js before ' + mod + '.js');
});

['adultplay', 'complay', 'musicplay', 'radioplay', 'tvplay', 'novelplay', 'podcastplay', 'mangaplay'].forEach((name) => {
    const html = read('catalogues/' + name + '.html');
    check(html.indexOf('fullscreen-fallback.js') === -1,
        'video/reader page ' + name + '.html must keep native/video fullscreen');
});

console.log('fullscreen fallback check: ' + (failed ? 'FAIL' : 'ALL OK'));
process.exit(failed ? 1 : 0);
