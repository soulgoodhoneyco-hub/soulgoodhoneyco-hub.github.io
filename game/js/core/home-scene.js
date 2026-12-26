// The living hive behind the menus: more comb, bees and flowers appear as levels are finished.
import { makeTextures } from '../art/textures.js';
import { save } from '../progress/save.js';

export default class HomeScene extends Phaser.Scene {
  constructor() { super('home'); }

  create() {
    makeTextures(this);
    const w = this.scale.width, h = this.scale.height, done = save.completedCount();
    const g = this.add.graphics();
    g.fillGradientStyle(0x7db9ea, 0x7db9ea, 0xfdeeb8, 0xfdeeb8, 1).fillRect(0, 0, w, h);
    g.fillStyle(0xfff3b0, 0.9).fillCircle(w - 90, 110, 46);
    g.fillStyle(0x2f7d38).fillEllipse(w * 0.2, h * 0.46, w * 1.1, 190).fillEllipse(w * 0.85, h * 0.47, w, 160);
    g.fillStyle(0x0f4825).fillRect(0, h * 0.47, w, h * 0.53);
    // hanging branch and comb
    g.lineStyle(16, 0x5a3a12).lineBetween(0, 70, w * 0.66, 112);
    const cells = [[0, 0], [-1, 0.5], [1, 0.5], [0, 1], [-1, 1.5], [1, 1.5], [0, 2], [-2, 1], [2, 1], [-2, 2], [2, 2], [-1, 2.5], [1, 2.5], [0, 3], [-2, 0], [2, 0]];
    const count = Math.min(cells.length, 6 + done * 3);
    const states = ['honey', 'capped', 'larva', 'pollen', 'capped', 'empty'];
    cells.slice(0, count).forEach(([cx, cy], i) => this.add.image(w * 0.42 + cx * 39, 140 + cy * 45, 'cell-' + states[i % states.length]).setScale(0.58));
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
