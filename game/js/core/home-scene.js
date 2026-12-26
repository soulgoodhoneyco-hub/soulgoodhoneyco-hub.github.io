// The living hive behind the menus: more comb, bees and flowers appear as levels are finished.
import { makeTextures } from '../art/textures.js';
import { makeScenery } from '../art/scenery.js';
import { save } from '../progress/save.js';

export default class HomeScene extends Phaser.Scene {
  constructor() { super('home'); }

  preload() {
    for (const k of ['guardian', 'sorcerer']) if (!this.textures.exists(k)) this.load.image(k, `img/${k}.webp`);
  }

  create() {
    makeTextures(this); makeScenery(this);
    const w = this.scale.width, h = this.scale.height, done = save.completedCount();
    const g = this.add.graphics(), shore = h * 0.47;
    g.fillGradientStyle(0x2fd6ee, 0x2fd6ee, 0xd7f3ff, 0xd7f3ff, 1).fillRect(0, 0, w, shore);
    g.fillStyle(0xfff2a6).fillCircle(w - 90, 110, 46);
    for (let x = 0, i = 0; x < w + 100; x += 115, i++) this.add.image(x, shore - 150 - (i % 3) * 18, 'cloud').setScale(0.8 + (i % 2) * 0.25);
    const sea = this.add.graphics();
    [[0x8bf6f3, 110], [0x4bf2fc, 98], [0x32d6f6, 72], [0x29bdf2, 40]].forEach(([col, up]) => sea.fillStyle(col).fillRect(0, shore - up, w, up));
    this.add.tileSprite(0, shore - 250, w, 260, 'jungle').setOrigin(0);
    this.add.graphics().fillStyle(0x915146).fillRect(0, shore, w, h - shore);
    this.add.tileSprite(0, shore, w, Math.min(256, h - shore), 'ground').setOrigin(0);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const foe = this.add.image(w * 0.76, h * 0.17, 'sorcerer').setScale(0.55);
    const hero = this.add.image(w * 0.36, shore + 20, 'guardian').setOrigin(0.5, 1).setScale(Math.min(0.82, (shore - 40) / 420));
    if (!still) {
      this.tweens.add({ targets: foe, y: foe.y + 26, angle: 4, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: hero, scaleY: hero.scaleY * 1.025, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const kinds = ['flowerRed', 'flowerWhite', 'flowerPurple', 'puff'];
    for (let i = 0; i < 3 + done * 3; i++) this.add.image(30 + (i * 97) % (w - 60), h * 0.42 + (i * 41) % 50, kinds[i % 4]).setScale(0.34 + (i % 3) * 0.06);
    this.bees = [];
    for (let i = 0; i < 3 + done * 3; i++) this.bees.push({ img: this.add.image(0, 0, 'bee0').setScale(0.36 + (i % 3) * 0.05), a: i * 1.7, r: 90 + (i * 37) % 130, s: 0.35 + (i % 4) * 0.08 });
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.place(0, 0);
    this.scale.on('resize', this.again, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.again, this));
  }

  again() { this.scene.restart(); }

  place(dt, time) {
    const cx = this.scale.width * 0.45;
    for (const b of this.bees) {
      b.a += dt * b.s;
      const x = cx + Math.cos(b.a) * b.r * 1.3, y = 250 + Math.sin(b.a * 1.4) * b.r * 0.75;
      b.img.setRotation(Math.atan2(Math.cos(b.a * 1.4) * 1.4 * 0.75, -Math.sin(b.a) * 1.3)).setPosition(x, y).setTexture('bee' + (Math.floor(time / 70) % 2));
    }
  }

  update(time, delta) { if (!this.still) this.place(Math.min(delta, 50) / 1000, time); }
}
