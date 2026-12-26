import { LevelScene } from '../core/level-scene.js';
import { ui } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';

const W = 720, H = 1200;
const PATIENCE = 14; // seconds a hungry larva waits before it counts as left waiting

export default class Level2 extends LevelScene {
  constructor() { super('level2'); }

  create() {
    this.setup(W, H, 360, 960);
    this.add.tileSprite(0, 0, W, H, 'comb').setOrigin(0).setDepth(0);
    this.add.rectangle(0, 0, W, H, 0x2a1700, 0.28).setOrigin(0).setDepth(1);
    this.slips = 0; this.waited = false; this.phase = 'wait';
    ui.story('Your first jobs', 'A young worker starts inside the hive. There are three jobs today: clean some cells, nurse the larvae, then patch a hole in the comb.')
      .then(() => this.startClean());
  }

  spots(n) {
    const all = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) all.push([150 + i * 140, 300 + j * 150 + (i % 2) * 60]);
    // Nothing appears underneath the player.
    return Phaser.Utils.Array.Shuffle(all.filter(p => Phaser.Math.Distance.Between(p[0], p[1], this.bee.x, this.bee.y) > 150)).slice(0, n);
  }

  startClean() {
    this.phase = 'clean';
    this.dirty = this.spots(7).map(([x, y]) => ({ x, y, img: this.add.image(x, y, 'cell-dirty').setDepth(3).setScale(1.1), work: 0 }));
    ui.status('Job 1 of 3: clean cells', `0 of ${this.dirty.length}`);
  }

  startFeed() {
    this.phase = 'feed'; this.dirty.forEach(d => d.img.destroy());
    this.food = 0; this.fed = 0; this.goal = 7;
    this.pantry = [[120, 1000], [600, 1000]].map(([x, y]) => { this.add.image(x, y, 'cell-pollen').setScale(1.3).setDepth(3); return { x, y }; });
    this.larvae = this.spots(5).map(([x, y]) => ({ x, y, img: this.add.image(x, y - 30, 'cell-larva').setDepth(3).setScale(1.1), bubble: this.add.image(x + 34, y - 82, 'bubble').setDepth(30).setVisible(false), hungry: false, wait: 0, next: 0 }));
    this.larvae.forEach(l => { l.y -= 30; });
    this.larvae[0].next = 0; this.larvae.slice(1).forEach((l, i) => { l.next = 4 + i * 4; });
    this.feedT = 0; this.feedStatus();
    this.pop(360, 860, 'Eat pollen first, then feed the hungry larvae', '#fff7cf');
  }

  feedStatus() { ui.status('Job 2 of 3: nurse the larvae', `Fed ${this.fed} of ${this.goal} · Food ${'●'.repeat(this.food)}${'○'.repeat(3 - this.food)}`); }

  startWax() {
    this.phase = 'wax'; this.offer(null);
    this.larvae.forEach(l => { l.img.destroy(); l.bubble.destroy(); });
    this.flakes = 0; this.patched = 0;
    this.holes = this.spots(5).map(([x, y]) => ({ x, y, img: this.add.image(x, y, 'cell-hole').setDepth(3).setScale(1.15), done: false }));
    this.waxStatus();
    this.pop(this.bee.x, this.bee.y - 80, 'Make wax, then carry it to a hole', '#fff7cf');
  }

  waxStatus() { ui.status('Job 3 of 3: patch the comb', `Patched ${this.patched} of 5 · Wax ${this.flakes}`); }

  tick(dt) {
    if (this.phase === 'clean') this.tickClean(dt);
    else if (this.phase === 'feed') this.tickFeed(dt);
    else if (this.phase === 'wax') this.tickWax(dt);
  }

  tickClean(dt) {
    let left = 0;
    for (const d of this.dirty) {
      if (d.work < 1 && this.near(d, 55)) {
        d.work += dt / 0.7;
        d.img.setAlpha(0.7 + 0.3 * Math.abs(Math.sin(this.t * 14)));
        if (d.work >= 1) { d.img.setTexture('cell-empty').setAlpha(1); sfx.good(); this.pop(d.x, d.y - 40, 'Clean'); ui.status('Job 1 of 3: clean cells', `${this.dirty.filter(c => c.work >= 1).length} of ${this.dirty.length}`); }
      }
      if (d.work < 1) left++;
    }
    if (!left) { this.phase = 'wait'; this.card('cleaning').then(() => this.startFeed()); }
  }

  tickFeed(dt) {
    this.feedT += dt;
    if (this.food < 3 && this.pantry.some(p => this.near(p, 70))) {
      this.food = 3; sfx.good(); this.pop(this.bee.x, this.bee.y - 50, 'Nurse glands ready'); this.feedStatus();
    }
    for (const l of this.larvae) {
      if (!l.hungry && this.feedT >= l.next) { l.hungry = true; l.wait = 0; l.bubble.setVisible(true); }
      if (!l.hungry) continue;
      l.wait += dt;
      l.bubble.setScale(1 + (l.wait > PATIENCE * 0.6 ? 0.15 * Math.sin(this.t * 10) : 0));
      if (l.wait > PATIENCE && !this.waited) { this.waited = true; this.pop(l.x, l.y - 60, 'This larva waited a long time', '#ffd0c8'); }
      if (this.near(l, 62)) {
        if (this.food > 0) {
          this.food--; this.fed++; l.hungry = false; l.bubble.setVisible(false); l.next = this.feedT + Phaser.Math.Between(6, 10);
          sfx.good(); this.pop(l.x, l.y - 40, 'Fed'); this.feedStatus();
          if (this.fed >= this.goal) { this.phase = 'wait'; this.card('nurse').then(() => this.startWax()); return; }
        } else if (!l.warned && (l.linger = (l.linger || 0) + dt) > 0.6) { l.warned = true; this.slips++; sfx.bad(); this.pop(l.x, l.y - 40, 'Eat some pollen first', '#ffd0c8'); }
      } else { l.warned = false; l.linger = 0; }
    }
  }

  tickWax(dt) {
    const hole = this.holes.find(h => !h.done && this.near(h, 62));
    if (hole && this.flakes > 0) {
      hole.done = true; this.flakes--; this.patched++; hole.img.setTexture('cell-empty'); sfx.good(); this.pop(hole.x, hole.y - 40, 'Patched'); this.waxStatus();
      if (this.patched === 5) {
        this.phase = 'wait'; this.offer(null);
        this.card('wax').then(() => this.card('ages')).then(() => this.finish(2, [true, this.slips <= 2, !this.waited], `${this.slips} slip${this.slips === 1 ? '' : 's'}. ${this.waited ? 'One larva waited too long.' : 'No larva was left waiting.'}`));
      }
      return;
    }
    if (hole && !this.flakes) { if (!hole.warned && (hole.linger = (hole.linger || 0) + dt) > 0.6) { hole.warned = true; this.slips++; this.pop(hole.x, hole.y - 40, 'Make some wax first', '#ffd0c8'); sfx.bad(); } }
    else this.holes.forEach(h => { h.warned = false; h.linger = 0; });
    if (this.flakes < 2) this.offer([{ label: 'Make a wax flake', run: () => { if (this.flakes < 2) { this.flakes++; sfx.tap(); const w = this.add.image(this.bee.x, this.bee.y, 'wax').setDepth(25); this.tweens.add({ targets: w, alpha: 0, y: w.y + 30, duration: 700, onComplete: () => w.destroy() }); this.waxStatus(); } } }]);
    else this.offer(null);
  }
}
