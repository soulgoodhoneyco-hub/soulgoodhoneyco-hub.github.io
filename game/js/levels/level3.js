import { LevelScene } from '../core/level-scene.js';
import { ui } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';

// The whole garden fits on one screen, so every source is always in sight.
const ZOOM = 0.72, W = 540 / ZOOM;
const GOAL = 8;
const NAMES = { nectar: 'Nectar', pollen: 'Pollen', water: 'Water' };
const DRAIN = 1.25; // store units per second

export default class Level3 extends LevelScene {
  constructor() { super('level3'); }

  create() {
    const H = Math.round(this.scale.height / ZOOM), top = 260, bottom = H - 130, mid = Math.round((top + bottom) / 2);
    this.setup(W, H, W / 2, mid + 190);
    this.background();
    this.speed = 330;
    this.cameras.main.setZoom(ZOOM);
    this.stores = { nectar: 75, pollen: 75, water: 75 };
    this.carry = null; this.delivered = 0; this.wrong = 0; this.ranOut = false; this.busy = 0; this.seen = {}; this.phase = 'wait';

    this.hive = { x: W / 2, y: mid };
    this.drawHive();
    this.sources = [
      this.source(120, top + 100, 'flowerRed', ['nectar']), this.source(630, top + 130, 'flowerPurple', ['nectar']),
      this.source(600, bottom - 20, 'flowerWhite', ['nectar']), this.source(150, bottom - 40, 'puff', ['pollen'], 'thottavadi'),
      this.source(W / 2, top + 20, 'spadix', ['pollen'], 'coconut flowers'), this.source(105, mid, 'drop', ['water'])
    ];
    this.neighbour = { x: 650, y: mid + 40 };
    this.add.image(650, mid + 40, 'log').setDepth(3).setScale(0.9);
    this.add.text(650, mid + 122, 'Neighbours', { fontFamily: 'Geist, sans-serif', fontSize: '24px', color: '#fff', stroke: '#17160f', strokeThickness: 4 }).setOrigin(0.5).setDepth(4);
    this.little = [0, 1, 2].map(i => this.add.image(650, this.neighbour.y, 'stingless').setDepth(4).setScale(0.8).setData('a', i * 2.1));
    ui.story('The hive is asking', 'The colony needs nectar, pollen and water. Watch the three stores. Fly to the right place, collect, and bring it home. Visit the tiny neighbours too.')
      .then(() => { this.phase = 'play'; this.status(); });
  }

  background() {
    const H = this.world.h, mid = this.world.h / 2 + 65;
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x3f8f3a).fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      const x = (i * 367) % W, y = (i * 613) % H;
      g.fillStyle(i % 3 ? 0x377f33 : 0x52a344).fillEllipse(x, y, 60 + (i % 5) * 14, 30 + (i % 4) * 8);
    }
    // coconut palms
    [[20, 60], [W - 20, 80], [W - 10, H - 30], [10, H - 20]].forEach(([x, y]) => {
      for (let k = 0; k < 7; k++) { const a = k * 0.9; g.lineStyle(18, 0x1f6a2c).lineBetween(x, y, x + Math.cos(a) * 110, y + Math.sin(a) * 110); g.lineStyle(3, 0x8fce6a).lineBetween(x, y, x + Math.cos(a) * 110, y + Math.sin(a) * 110); }
      g.fillStyle(0x7a5523).fillCircle(x, y, 24);
    });
    g.fillStyle(0x3a86bd).fillEllipse(105, mid + 14, 170, 120);
    g.fillStyle(0x8fd0f0, 0.6).fillEllipse(84, mid - 10, 80, 28);
  }

  drawHive() {
    const g = this.add.graphics().setDepth(2), { x, y } = this.hive;
    g.fillStyle(0x4a2e12).fillRect(x - 70, y + 62, 14, 60).fillRect(x + 56, y + 62, 14, 60);
    g.fillStyle(0xb07c3c).fillRoundedRect(x - 90, y - 55, 180, 120, 8);
    g.fillStyle(0x8a5c28).fillRect(x - 100, y - 72, 200, 24).fillRect(x - 90, y + 4, 180, 5);
    g.fillStyle(0x1d1206).fillRoundedRect(x - 30, y + 40, 60, 12, 5);
  }

  source(x, y, key, gives, label) {
    const img = this.add.image(x, y, key).setDepth(3).setScale(key === 'drop' ? 1 : 1.25);
    if (label) this.add.text(x, y + 82, label, { fontFamily: 'Geist, sans-serif', fontSize: '26px', color: '#fff', stroke: '#17160f', strokeThickness: 4 }).setOrigin(0.5).setDepth(4);
    return { x, y, gives, img };
  }

  status() {
    ui.status(`Delivered ${this.delivered} of ${GOAL}`, this.carry ? `Carrying ${NAMES[this.carry].toLowerCase()}` : 'Carrying nothing');
    ui.meters(Object.entries(this.stores).map(([k, v]) => ({ id: k, label: NAMES[k], value: v })));
  }

  tick(dt) {
    this.little.forEach(b => { const a = b.getData('a') + dt * 2; b.setData('a', a); b.setPosition(this.neighbour.x + Math.cos(a) * 62, this.neighbour.y - 20 + Math.sin(a * 1.3) * 45).setRotation(a + 1.57); });
    if (this.phase !== 'play') return;
    for (const k in this.stores) {
      this.stores[k] = Math.max(0, this.stores[k] - DRAIN * dt);
      if (!this.stores[k] && !this.ranOut) { this.ranOut = true; sfx.bad(); this.pop(this.bee.x, this.bee.y - 60, `${NAMES[k]} ran out!`, '#ffd0c8'); }
    }
    ui.meters(Object.entries(this.stores).map(([k, v]) => ({ id: k, label: NAMES[k], value: v })));

    if (this.near(this.neighbour, 130) && !this.seen.resin) {
      this.seen.resin = true; this.phase = 'wait'; this.offer(null);
      ui.story('A stingless neighbour', '“We collect sticky plant resin to build and guard our home. You hive bees build with your own wax instead.”')
        .then(() => this.card('resin')).then(() => { this.phase = 'play'; });
      return;
    }

    if (this.near(this.hive, 110)) {
      if (this.carry) this.deliver();
      this.offer(null);
      return;
    }

    const s = this.sources.find(o => this.near(o, 80));
    if (s && !this.carry) {
      this.busy += dt;
      const k = s.gives[0];
      this.offer([{ label: k === 'pollen' ? 'Gather pollen' : k === 'water' ? 'Sip water' : 'Sip nectar', run: () => this.collect(k) }]);
      if (this.busy > 0.8) this.collect(k);
    } else { this.busy = 0; this.offer(null); }
  }

  collect(k) {
    if (this.carry || this.phase !== 'play') return;
    this.carry = k; this.busy = 0; this.pollen = k === 'pollen'; sfx.tap(); this.offer(null); this.status();
    this.pop(this.bee.x, this.bee.y - 60, k === 'pollen' ? 'Pollen packed on hind legs' : `${NAMES[k]} in the honey crop`);
    this.teach(k);
  }

  teach(k) {
    if (this.seen[k]) return;
    this.seen[k] = true; this.phase = 'wait';
    this.card(k).then(() => { this.phase = 'play'; });
  }

  deliver() {
    const k = this.carry;
    const lowest = Math.min(...Object.values(this.stores));
    // Bringing something the hive already has plenty of counts as a wrong delivery.
    const wrong = this.stores[k] > 80 && this.stores[k] - lowest > 25;
    this.carry = null; this.pollen = false;
    if (wrong) { this.wrong++; sfx.bad(); this.pop(this.hive.x, this.hive.y - 120, `We have plenty of ${NAMES[k].toLowerCase()}. Check the stores.`, '#ffd0c8'); }
    else { this.delivered++; this.stores[k] = Math.min(100, this.stores[k] + 42); sfx.good(); this.pop(this.hive.x, this.hive.y - 120, `${NAMES[k]} delivered`); }
    this.status();
    if (this.delivered >= GOAL) {
      this.phase = 'wait'; this.offer(null);
      const last = ['resin', 'stores'].filter(c => c !== 'resin' || !this.seen.resin);
      last.reduce((p, c) => p.then(() => this.card(c)), Promise.resolve())
        .then(() => this.finish(3, [true, this.wrong <= 1, !this.ranOut], `${this.wrong} wrong deliver${this.wrong === 1 ? 'y' : 'ies'}. ${this.ranOut ? 'A store ran empty.' : 'No store ran empty.'}`));
    }
  }
}
