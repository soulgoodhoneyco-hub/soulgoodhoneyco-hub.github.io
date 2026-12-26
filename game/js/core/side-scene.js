// The side-scrolling mission engine: flight, lively scenery, honey drops, golden knowledge gems,
// jobs to do along the way, hearts, checkpoints and the things that hunt or trouble honeybees.
import { makeTextures } from '../art/textures.js';
import { makeScenery } from '../art/scenery.js';
import { save } from '../progress/save.js';
import { ui } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEARTS = 3;
// Portrait phones keep a 540-wide view; wide screens see further ahead.
export const viewSize = () => {
  const a = window.innerWidth / window.innerHeight;
  return a < 540 / 800
    ? { w: 540, h: Math.round(Math.min(1170, 540 / a)) }
    : { w: Math.round(Math.min(1422, 800 * a)), h: 800 };
};

export class SideScene extends Phaser.Scene {
  // Levels supply mission(): { theme, length, drops, gems, jobs, foes, blocks, flags }. alt = height above the ground.
  create() {
    makeTextures(this); makeScenery(this);
    const s = viewSize(); this.scale.setGameSize(s.w, s.h); this.scale.refresh();
    this.game.events.emit('fit');
    const m = this.m = this.mission();
    this.ground = s.h - (s.w <= 540 ? 200 : 125);
    // Stretch heights so the flying space fills tall phone screens too.
    this.k = Math.max(0.95, Math.min(1.35, (this.ground - 150) / 500));
    this.vx = 0; this.vy = 0; this.hearts = HEARTS; this.hits = 0; this.safe = 0; this.t = 0; this.score = 0;
    this.over = false; this.phase = 'wait'; this.pollen = false; this.checkpoint = 140; this.gateMsg = 0;
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE', false);
    this.touch = { left: false, right: false, up: false };
    this.cameras.main.setBounds(0, 0, m.length, s.h);

    this.backdrop(m.theme);
    this.blocks = (m.blocks || []).map(b => this.block(b));
    const open = ([x, alt]) => !this.blocks.some(r => Phaser.Geom.Rectangle.Contains(Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(r), 14, 14), x, this.y(alt)));
    this.drops = m.drops.filter(open).map(([x, alt]) => ({ img: this.add.image(x, this.y(alt), 'honeydrop').setDepth(8), x, y: this.y(alt) }));
    this.gems = m.gems.map(g => {
      const y = this.y(g.alt), glow = this.add.circle(g.x, y, 46, 0xfff3a0, 0.45).setDepth(7);
      const img = this.add.image(g.x, y, 'gem').setDepth(9);
      if (!still) { this.tweens.add({ targets: glow, scale: 1.4, alpha: 0.1, duration: 700, yoyo: true, repeat: -1 }); this.tweens.add({ targets: img, y: y - 12, scaleX: 0.7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
      return { ...g, y, img, glow };
    });
    this.jobs = m.jobs.map(j => this.job(j));
    this.foes = (m.foes || []).map(f => this.foe(f));
    this.flags = (m.flags || []).map(x => ({ x, img: this.add.image(x, this.ground - 60, 'flagpole').setDepth(5).setTint(0x999999) }));
    this.goalX = m.length - 190;
    this.drawGoal(m.theme);

    this.bee = this.add.image(140, this.y(150), 'bee0').setDepth(20).setScale(0.75);
    this.cameras.main.startFollow(this.bee, true, still ? 1 : 0.14, 1, -Math.round(s.w * 0.16), 0);
    this.arrow = this.add.text(20, s.h / 2, '', { fontFamily: 'Geist, sans-serif', fontSize: '26px', fontStyle: '600', color: '#fff', stroke: '#17160f', strokeThickness: 6 }).setScrollFactor(0).setDepth(30);
    ui.hud(this.touch);
    this.status();

    // A rotated phone or resized window rebuilds the mission layout.
    const resized = () => { const n = viewSize(); if (this.phase === 'play' && !ui.blocked() && (Math.abs(n.w - this.scale.width) > 90 || Math.abs(n.h - this.scale.height) > 140)) this.scene.restart(); };
    window.addEventListener('resize', resized);
    this.events.once('shutdown', () => window.removeEventListener('resize', resized));
    ui.story(m.title, m.brief).then(() => { this.phase = 'play'; });
  }

  y(alt) { return this.ground - alt * this.k; }

  sway(obj, deg, ms, delay = 0) { if (!still) { obj.setAngle(-deg); this.tweens.add({ targets: obj, angle: deg, duration: ms, delay, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); } return obj; }

  backdrop(theme) {
    const w = this.scale.width, h = this.scale.height, L = this.m.length, gy = this.ground;
    const hive = theme === 'hive';
    const sky = this.add.graphics().setScrollFactor(0).setDepth(-10);
    if (hive) sky.fillGradientStyle(0x2a1604, 0x2a1604, 0x8a560f, 0x8a560f, 1).fillRect(0, 0, w, h);
    else sky.fillGradientStyle(0x49c6f2, 0x49c6f2, 0xd9f6ff, 0xd9f6ff, 1).fillRect(0, 0, w, h);
    this.drift = [];
    if (hive) {
      this.far = this.add.tileSprite(0, 0, w, h, 'comb').setOrigin(0).setScrollFactor(0).setDepth(-9).setAlpha(0.3);
      for (let x = 120, i = 0; x < L; x += 250, i++) {
        const c = this.add.container(x, -10).setDepth(-6).setScrollFactor(0.7, 1);
        const n = 2 + i % 3;
        for (let k = 0; k < n * 3; k++) c.add(this.add.image((k % 3 - 1) * 46, 30 + Math.floor(k / 3) * 54 + (k % 3 === 1 ? 27 : 0), 'cell-' + ['honey', 'capped', 'pollen', 'empty', 'larva'][(k + i) % 5]).setScale(0.6));
        this.sway(c, 2.5, 2200 + (i % 3) * 300, i * 120);
      }
      // sisters busy in the background
      for (let x = 200, i = 0; x < L * 0.8; x += 170, i++) this.drift.push({ img: this.add.image(x, gy - 90 - (i * 71) % 300, 'bee0').setScale(0.3).setAlpha(0.65).setScrollFactor(0.8, 1).setDepth(-5), x, y: gy - 90 - (i * 71) % 300, a: i });
    } else {
      this.add.circle(w - 80, 190, 52, 0xfff2a6).setScrollFactor(0).setDepth(-9.5);
      this.clouds = [0, 1, 2, 3].map(i => ({ img: this.add.image((i * 260) % (w + 200), 170 + (i * 83) % 190, 'cloud').setScrollFactor(0).setDepth(-9).setScale(0.6 + (i % 3) * 0.25).setAlpha(0.95), speed: 7 + i * 4 }));
      this.add.rectangle(0, gy - 130, w, 140, 0x2fb3d9).setOrigin(0).setScrollFactor(0).setDepth(-8.5);
      for (let i = 0; i < 16; i++) { const g = this.add.rectangle((i * 137) % w, gy - 120 + (i * 29) % 100, 26, 3, 0xe9fbff).setScrollFactor(0).setDepth(-8.4); if (!still) this.tweens.add({ targets: g, alpha: 0.1, x: g.x + 20, duration: 900 + i * 90, yoyo: true, repeat: -1 }); }
      this.far = this.add.tileSprite(0, gy - 250, w, 260, 'hills').setOrigin(0).setScrollFactor(0).setDepth(-8);
      for (let x = 90, i = 0; x < L; x += 260 + (i % 3) * 70, i++) {
        const tall = 190 + (i * 53) % 130, sf = 0.75;
        this.add.image(x, gy, 'trunk').setOrigin(0.5, 1).setDisplaySize(52, tall).setScrollFactor(sf, 1).setDepth(-6);
        this.sway(this.add.image(x, gy - tall, 'crown').setScrollFactor(sf, 1).setDepth(-5.5), 4, 1700 + (i % 4) * 260, i * 130);
      }
    }
    for (let x = 40, i = 0; x < L; x += 210 + (i % 4) * 40, i++) {
      if (!hive) this.sway(this.add.image(x, gy + 6, 'bush').setOrigin(0.5, 0.95).setDepth(-3).setScale(0.6 + (i % 3) * 0.2), 2.5, 1300 + (i % 5) * 180, i * 90);
      this.sway(this.add.image(x + 90, -14, 'vine').setOrigin(0.5, 0).setDepth(14).setScale(0.8 + (i % 3) * 0.3).setAlpha(hive ? 0.55 : 1), 7, 1500 + (i % 4) * 230, i * 110);
    }
    this.add.tileSprite(0, gy - 6, L, h - gy + 6, hive ? 'waxfloor' : 'ground').setOrigin(0).setDepth(2);
    if (!hive) for (let x = 20, i = 0; x < L; x += 64 + (i % 5) * 17, i++) this.sway(this.add.image(x, gy, 'tuft').setOrigin(0.5, 0.95).setDepth(12).setScale(0.55 + (i % 3) * 0.2), 9, 800 + (i % 6) * 110, i * 40);
    // falling leaves or drifting wax light
    this.motes = [];
    for (let i = 0; i < (still ? 0 : 16); i++) this.motes.push({ img: this.add.image((i * 137) % w, (i * 211) % h, hive ? 'mote' : 'leaf').setScrollFactor(0).setDepth(15).setAlpha(hive ? 0.6 : 0.95).setScale(0.6 + (i % 3) * 0.3), a: i, v: hive ? -16 - i % 5 * 5 : 30 + i % 5 * 11 });
  }

  // Obstacles: a stump or comb wall from the ground (top = its height) or hanging from above (gap = clearance under it).
  block(b) {
    const hive = this.m.theme === 'hive', w = b.w || 80;
    const r = b.gap !== undefined
      ? new Phaser.Geom.Rectangle(b.x - w / 2, -40, w, this.y(b.gap) + 40)
      : new Phaser.Geom.Rectangle(b.x - w / 2, this.y(b.top), w, b.top * this.k + 10);
    this.add.tileSprite(r.x, r.y, w, r.height, hive ? 'wall' : 'stump').setOrigin(0).setDepth(4);
    if (b.gap !== undefined) this.sway(this.add.image(b.x, r.bottom - 8, hive ? 'cell-honey' : 'bush').setDepth(5).setScale(hive ? 0.9 : 0.75), 3, 1400);
    return r;
  }

  job(j) {
    const y = this.y(j.alt);
    const img = this.add.image(j.x, y, j.key).setDepth(6).setScale(j.scale || 1);
    if (j.bob && !still) this.tweens.add({ targets: img, y: y - 14, duration: 1000 + j.x % 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    else if (j.sway) this.sway(img, 6, 1100 + j.x % 500);
    if (j.stem) this.add.rectangle(j.x, (y + this.ground) / 2 + 20, 8, Math.max(0, this.ground - y - 40), 0x3f8a2a).setDepth(5);
    const ring = this.add.image(j.x, y, 'ring').setDepth(5.5);
    if (!still) this.tweens.add({ targets: ring, angle: 360, duration: 5000, repeat: -1 });
    const label = j.label ? this.add.text(j.x, y - 84, j.label, { fontFamily: 'Geist, sans-serif', fontSize: '22px', fontStyle: '600', color: '#fff', stroke: '#17160f', strokeThickness: 5 }).setOrigin(0.5).setDepth(9) : null;
    return { ...j, y, img, ring, label, done: false, work: 0, bar: this.add.rectangle(j.x - 40, y + 70, 0, 10, 0xffe066).setOrigin(0, 0.5).setDepth(9) };
  }

  foe(f) {
    const key = { ant: 'ant', moth: 'moth', hornet: 'hornet', eater: 'eater', dfly: 'dfly', mantis: 'mantis', frog: 'frog' }[f.type];
    const alt = f.alt ?? { ant: 16, moth: -50, frog: 30, mantis: 50 }[f.type] ?? 200;
    const img = this.add.image(f.x, this.y(alt), key + '0').setDepth(11);
    if (f.type === 'ant') img.setScale(1.1);
    const tongue = f.type === 'frog' ? this.add.rectangle(f.x, this.y(40), 10, 0, 0xe0527a).setOrigin(0.5, 1).setDepth(10) : null;
    return { ...f, key, alt, img, tongue, phase: (f.x % 628) / 100 };
  }

  // Moves a foe and returns the circle that hurts.
  moveFoe(f, dt) {
    const t = this.t + f.phase, img = f.img, range = f.range || 90;
    let frame = Math.floor(t * 9) % 2, r = 26, x = f.x, y = this.y(f.alt);
    if (f.type === 'ant') { x = f.x + Math.sin(t * 0.9) * range; img.setFlipX(Math.cos(t * 0.9) > 0); r = 18; }
    else if (f.type === 'moth') { const up = Math.max(0, Math.sin(t * 1.5)); y = this.y(-55 + up * (f.height || 120)); frame = Math.floor(t * 4) % 2; r = 18; return this.place(img, f.key + frame, x, y, x, y - 30, r); }
    else if (f.type === 'hornet') { x = f.x + Math.sin(t * 0.8) * range * 1.3; y += Math.sin(t * 2.4) * 45; img.setFlipX(Math.cos(t * 0.8) > 0); frame = Math.floor(t * 18) % 2; }
    else if (f.type === 'eater') { // perches high, then swoops
      const k = (t % 3.6) / 3.6, dive = k > 0.55 ? Math.sin((k - 0.55) / 0.45 * Math.PI) : 0;
      x = f.x - (k > 0.55 ? Math.sin((k - 0.55) / 0.45 * Math.PI * 2) * 130 : 0); y = this.y(f.alt - dive * (f.alt - 70));
      img.setRotation(dive * -0.25); frame = dive ? Math.floor(t * 12) % 2 : Math.floor(t * 2) % 2; r = 28;
    } else if (f.type === 'dfly') { // hovers, then darts
      const k = (t % 3.2) / 3.2, at = k < 0.35 ? 0 : k < 0.5 ? (k - 0.35) / 0.15 : k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15;
      x = f.x - range + at * range * 2; y += Math.sin(t * 5) * 8; img.setFlipX(k > 0.6); frame = Math.floor(t * 20) % 2; r = 20;
    } else if (f.type === 'mantis') { frame = t % 2.6 > 1.9 ? 1 : 0; return this.place(img, f.key + frame, x, y, x - (frame ? 45 : 0), y - (frame ? 14 : 0), frame ? 30 : 22); }
    else if (f.type === 'frog') {
      const k = (t % 3) / 3, out = k > 0.65 ? Math.sin((k - 0.65) / 0.35 * Math.PI) : 0, len = out * (f.height || 170) * this.k;
      f.tongue.setSize(10, len); f.tongue.setDisplayOrigin(5, len);
      img.setTexture(f.key + (out ? 1 : 0)).setPosition(x, y);
      return out ? { x, y: this.y(40) - len, r: 14, x2: x, y2: y, r2: 34 } : { x, y, r: 34 };
    }
    return this.place(img, f.key + frame, x, y, x, y, r);
  }
  place(img, key, x, y, hx, hy, r) { img.setTexture(key).setPosition(x, y); return { x: hx, y: hy, r }; }

  drawGoal(theme) {
    const x = this.goalX + 40;
    if (theme === 'hive') {
      this.add.ellipse(x + 30, this.y(170), 210, 340, 0xfff0b0, 0.55).setDepth(3);
      this.add.ellipse(x + 30, this.y(170), 150, 280, 0xbfe9ff, 0.9).setDepth(3.1);
    } else {
      this.add.image(x + 90, this.ground, 'trunk').setOrigin(0.5, 1).setDisplaySize(150, this.ground).setDepth(3);
      this.add.ellipse(x + 70, this.y(190), 90, 140, 0x2a1604).setDepth(4);
    }
    this.guards = [0, 1, 2, 3, 4].map(i => ({ img: this.add.image(x + 30, this.y(170), 'guard').setDepth(12).setScale(0.34), a: i * 1.26 }));
    this.add.text(x + 30, this.y(380), theme === 'hive' ? 'Way out' : 'Home hive', { fontFamily: 'Playfair Display, serif', fontSize: '34px', color: '#fff', stroke: '#17160f', strokeThickness: 6 }).setOrigin(0.5).setDepth(9);
  }

  status() {
    const left = this.jobs.filter(j => !j.done).length;
    ui.status({ hearts: this.hearts, max: HEARTS, drops: this.score, gems: this.gems.filter(g => g.got).length, total: this.gems.length,
      jobs: `${this.m.jobName} ${this.jobs.length - left}/${this.jobs.length}`, progress: this.bee ? Math.min(1, this.bee.x / this.goalX) : 0 });
  }

  pop(x, y, text, color = '#ffffff') {
    const v = this.cameras.main.worldView;
    if (v.width) { x = Phaser.Math.Clamp(x, v.x + 190, v.right - 190); y = Phaser.Math.Clamp(y, 260, this.ground - 40); }
    const t = this.add.text(x, y, text, { fontFamily: 'Geist, sans-serif', fontSize: '25px', fontStyle: '600', color, stroke: '#17160f', strokeThickness: 6, align: 'center', wordWrap: { width: 360 } }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, ease: 'Cubic.easeIn', duration: 1600, onComplete: () => t.destroy() });
  }

  burst(x, y, key = 'mote', n = 8) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, p = this.add.image(x, y, key).setDepth(25).setScale(key === 'mote' ? 1.4 : 0.7);
      this.tweens.add({ targets: p, x: x + Math.cos(a) * 70, y: y + Math.sin(a) * 70, alpha: 0, angle: 180, duration: 500, onComplete: () => p.destroy() });
    }
  }

  // Releases held buttons and freezes the mission while a card is on screen.
  reveal(card) {
    this.touch.left = this.touch.right = this.touch.up = false;
    this.input.keyboard.resetKeys();
    return ui.card(card);
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.ambient(time, dt);
    if (this.over || this.phase !== 'play' || ui.blocked()) return;
    this.t += dt; this.safe = Math.max(0, this.safe - dt); this.gateMsg -= dt;
    this.fly(dt, time);
    this.collect(dt);
    for (const f of this.foes) {
      const h = this.moveFoe(f, dt), bx = this.bee.x, by = this.bee.y;
      if (!this.safe && (Math.hypot(bx - h.x, by - h.y) < h.r + 18 || (h.r2 && Math.hypot(bx - h.x2, by - h.y2) < h.r2 + 14))) this.hurt(h.x);
    }
    for (const f of this.flags) if (!f.got && this.bee.x > f.x) { f.got = true; this.checkpoint = f.x; f.img.clearTint(); sfx.good(); this.burst(f.x, f.img.y - 50); this.pop(f.x, f.img.y - 90, 'Checkpoint'); }
    const behind = this.jobs.find(j => !j.done && j.x < this.bee.x - this.scale.width * 0.55);
    this.arrow.setText(behind ? '◀ Job left behind' : '');
    if (this.bee.x > this.goalX) this.arrive();
    this.status();
  }

  // Scenery keeps moving even while a card is open.
  ambient(time, dt) {
    const w = this.scale.width, h = this.scale.height, sx = this.cameras.main.scrollX;
    if (this.far) this.far.tilePositionX = sx * 0.25;
    if (still) return;
    for (const c of this.clouds || []) { c.img.x -= c.speed * dt; if (c.img.x < -140) c.img.x = w + 140; }
    for (const m of this.motes) { m.a += dt * 2; m.img.y += m.v * dt; m.img.x += (Math.sin(m.a) * 30 - 18) * dt; m.img.angle += 50 * dt; if (m.img.y > h + 20) m.img.y = -20; if (m.img.y < -20) m.img.y = h + 20; if (m.img.x < -20) m.img.x = w + 20; }
    for (const d of this.drift) { d.a += dt; d.img.setPosition(d.x + Math.sin(d.a * 0.8) * 60, d.y + Math.cos(d.a * 1.3) * 26).setFlipX(Math.cos(d.a * 0.8) < 0).setTexture('bee' + Math.floor(time / 80) % 2); }
    for (const g of this.guards || []) { g.a += dt * 1.7; g.img.setPosition(this.goalX + 70 + Math.cos(g.a) * 66, this.y(170) + Math.sin(g.a * 1.6) * 100).setFlipX(Math.sin(g.a) > 0).setTexture('bee' + Math.floor(time / 60) % 2); }
  }

  fly(dt, time) {
    const k = this.keys, t = this.touch, b = this.bee;
    const dir = (k.D.isDown || k.RIGHT.isDown || t.right ? 1 : 0) - (k.A.isDown || k.LEFT.isDown || t.left ? 1 : 0);
    const up = k.W.isDown || k.UP.isDown || k.SPACE.isDown || t.up, down = k.S.isDown || k.DOWN.isDown;
    this.vx += (dir * 270 - this.vx) * Math.min(1, dt * 8);
    this.vy += ((up ? -310 : down ? 330 : 120) - this.vy) * Math.min(1, dt * 7);
    const R = 22, clamp = Phaser.Math.Clamp;
    const hits = () => this.blocks.find(r => b.x + R > r.x && b.x - R < r.right && b.y + R > r.y && b.y - R < r.bottom);
    b.x = clamp(b.x + this.vx * dt, 40, this.m.length - 40);
    let r = hits(); if (r) { b.x = this.vx > 0 ? r.x - R : r.right + R; this.vx = 0; }
    b.y = clamp(b.y + this.vy * dt, Math.max(120, this.y(470)), this.ground - R);
    r = hits(); if (r) { b.y = this.vy > 0 ? r.y - R : r.bottom + R; this.vy = 0; }
    if (dir) b.setFlipX(dir < 0);
    const resting = b.y >= this.ground - R - 1 && !up;
    b.rotation = Phaser.Math.Linear(b.rotation, resting ? 0 : clamp(this.vy / 900, -0.35, 0.35) * (b.flipX ? -1 : 1), 0.2);
    b.setTexture((this.pollen ? 'beeP' : 'bee') + (still || resting ? 0 : Math.floor(time / 55) % 2));
    b.setAlpha(this.safe && Math.floor(this.safe * 10) % 2 ? 0.35 : 1);
  }

  collect(dt) {
    const b = this.bee;
    for (const d of this.drops) if (!d.got && Math.hypot(b.x - d.x, b.y - d.y) < 40) { d.got = true; this.score++; sfx.tap(); this.tweens.add({ targets: d.img, y: d.y - 50, alpha: 0, scale: 1.6, duration: 300, onComplete: () => d.img.destroy() }); }
    for (const g of this.gems) if (!g.got && Math.hypot(b.x - g.x, b.y - g.y) < 52) {
      g.got = true; g.img.destroy(); g.glow.destroy(); sfx.good(); this.burst(g.x, g.y, 'mote', 14);
      this.pop(g.x, g.y - 60, 'Golden gem!', '#ffe36b'); this.status(); this.reveal(g.card);
      return;
    }
    for (const j of this.jobs) {
      if (j.done) continue;
      const near = Math.hypot(b.x - j.x, b.y - j.y) < (j.r || 62);
      if (near && j.needs === 'pollen' && !this.pollen) { if (this.gateMsg <= 0) { this.gateMsg = 2.5; this.pop(j.x, j.y - 90, 'Fetch pollen from a pantry cell first', '#ffd0c8'); } continue; }
      j.work = near ? j.work + dt : Math.max(0, j.work - dt);
      const need = j.time || 0;
      j.bar.width = need ? 80 * Math.min(1, j.work / need) : 0;
      if (near && j.work >= need) this.finishJob(j);
    }
  }

  finishJob(j) {
    j.done = true; j.bar.destroy(); j.ring.destroy(); if (j.label) j.label.destroy();
    sfx.good(); this.burst(j.x, j.y);
    if (j.after) j.img.setTexture(j.after);
    if (j.needs === 'pollen') this.pollen = false;
    if (j.gives === 'pollen') this.pollen = true;
    if (j.say) this.pop(j.x, j.y - 80, j.say);
    this.status();
    if (j.card) this.reveal(j.card);
  }

  hurt(fromX) {
    this.hearts--; this.hits++; this.safe = 1.8; sfx.bad();
    if (!still) this.cameras.main.shake(180, 0.008);
    this.vx = this.bee.x < fromX ? -420 : 420; this.vy = -260;
    if (this.hearts <= 0) {
      this.hearts = HEARTS; this.bee.setPosition(this.checkpoint, this.y(150)); this.vx = this.vy = 0; this.safe = 2.5;
      this.pop(this.bee.x + 120, this.y(260), 'Back to the last flag. Try again!', '#ffd0c8');
    }
    this.status();
  }

  arrive() {
    const left = this.jobs.filter(j => !j.done).length;
    if (left) { this.bee.x = this.goalX; this.vx = 0; if (this.gateMsg <= 0) { this.gateMsg = 3; this.pop(this.bee.x - 100, this.y(300), `Not yet: ${left} job${left > 1 ? 's' : ''} still to do. Fly back!`, '#ffd0c8'); } return; }
    this.phase = 'wait'; this.over = true;
    const got = this.gems.filter(g => g.got).length;
    save.set('drops', (save.data.drops || 0) + this.score);
    sfx.win();
    this.finale().then(() => ui.results(this.m.n, [true, got === this.gems.length, this.hits <= 1],
      `${this.score} of ${this.drops.length} honey drops. ${got} of ${this.gems.length} golden gems. Hit ${this.hits} time${this.hits === 1 ? '' : 's'}.`));
  }

  // Levels can add a closing card or quiz.
  finale() { return (this.m.endCards || []).reduce((p, c) => p.then(() => this.reveal(c)), Promise.resolve()); }
}

// A trail of honey drops: n drops from x, stepping dx, arching by lift.
export const trail = (x, alt, n = 5, dx = 46, lift = 0) => Array.from({ length: n }, (_, i) => [x + i * dx, alt + Math.sin(i / Math.max(1, n - 1) * Math.PI) * lift]);
