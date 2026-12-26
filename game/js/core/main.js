import { ui } from '../ui/ui.js';
import { save } from '../progress/save.js';
import HomeScene from './home-scene.js';

const WIDTH = 540;
const height = () => Math.round(Phaser.Math.Clamp(WIDTH * window.innerHeight / window.innerWidth, 800, 1170));
const inMission = game => game.scene.getScenes(true).some(s => s.scene.key.startsWith('level'));
const loaders = { 1: () => import('../levels/level1.js'), 2: () => import('../levels/level2.js'), 3: () => import('../levels/level3.js') };

function fitOverlay(game) {
  const r = game.canvas.getBoundingClientRect(), o = document.getElementById('ui').style;
  o.left = r.left + 'px'; o.top = r.top + 'px'; o.width = r.width + 'px'; o.height = r.height + 'px';
}

async function boot() {
  // Canvas text should use the site fonts, but never hold the game up for them.
  await Promise.race([document.fonts.load('600 20px Geist'), new Promise(r => setTimeout(r, 1200))]).catch(() => {});
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'stage', backgroundColor: '#0f4825', banner: false, disableContextMenu: true,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: WIDTH, height: height() },
    scene: [HomeScene]
  });

  // Menus are laid out for the portrait size; missions choose their own.
  const stopAll = () => { game.scene.getScenes(true).forEach(s => game.scene.stop(s.scene.key)); game.scale.setGameSize(WIDTH, height()); game.scale.refresh(); fitOverlay(game); };
  const nav = {
    home() { stopAll(); game.scene.start('home'); },
    map() { stopAll(); ui.map(); }, // the map is its own HTML layer, so the game canvas can rest
    async play(n) {
      let Level;
      try { Level = (await loaders[n]()).default; }
      catch (e) { ui.story('Connection problem', 'This level could not load. Check your connection and try again.'); return; }
      const key = 'level' + n;
      if (!game.scene.getScene(key)) game.scene.add(key, Level, false);
      stopAll(); game.scene.start(key);
    }
  };
  ui.init(nav);

  game.events.once('ready', () => {
    fitOverlay(game);
    game.scale.on('resize', () => requestAnimationFrame(() => fitOverlay(game)));
    window.addEventListener('resize', () => { if (!inMission(game)) game.scale.setGameSize(WIDTH, height()); game.scale.refresh(); fitOverlay(game); });
    game.events.on('fit', () => requestAnimationFrame(() => fitOverlay(game)));
    document.getElementById('loading').remove();
    ui.title();
    if (new URLSearchParams(location.search).has('test')) window.__sgh = { game, save, nav };
  });
}
boot();
