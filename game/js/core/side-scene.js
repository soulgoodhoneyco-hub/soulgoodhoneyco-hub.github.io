// The side-scrolling mission engine: the Mecha Guardian runs, jumps and blasts through lively scenery,
// collecting honey drops and golden knowledge gems, doing jobs, and facing the Corrupted Honey Sorcerer.
import { makeTextures } from '../art/textures.js';
import { makeScenery } from '../art/scenery.js';
import { save } from '../progress/save.js';
import { ui } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEARTS = 5;
const SIZE = 0.42; // Guardian art is 360 px tall
const CORRUPT = 0xc79bff; // tint for creatures under the Sorcerer's spell
// Portrait phones keep a 540-wide view; wide screens see further ahead.
export const viewSize = () => {
  const a = window.innerWidth / window.innerHeight;
  return a < 540 / 800
    ? { w: 540, h: Math.round(Math.min(1170, 540 / a)) }
    : { w: Math.round(Math.min(1422, 800 * a)), h: 800 };
};

const B_alive = s => s.boss && !s.boss.gone && s.boss.awake;

export class SideScene extends Phaser.Scene {
  // Levels supply mission(): { length, drops, gems, jobs, foes, blocks, ledges, pools, flags, boss }. alt = height above the ground.
  preload() {
    for (const k of ['torso', 'legl', 'legr', 'sorcerer']) if (!this.textures.exists(k)) this.load.image(k, `img/${k}.webp`);
  }

  create() {
    makeTextures(this); makeScenery(this);
    const s = viewSize(); this.scale.setGameSize(s.w, s.h); this.scale.refresh();
    this.game.events.emit('fit');
    const m = this.m = this.mission();
    this.ground = s.h - (s.w <= 540 ? 200 : 125);
    this.vx = 0; this.vy = 0; this.hearts = HEARTS; this.hits = 0; this.safe = 0; this.t = 0; this.score = 0;
    this.over = false; this.phase = 'wait'; this.pollen = false; this.checkpoint = 140; this.gateMsg = 0;
    this.dir = 1; this.airJumps = 1; this.grounded = true; this.cool = 0; this.step = 0; this.jumpWas = false; this.blastAsk = false;
    this.keys = this.input.keyboard.addKeys('W,A,D,UP,LEFT,RIGHT,SPACE,J,X,K', false);
    this.touch = { left: false, right: false, up: false, blast: false };
    this.cameras.main.setBounds(0, 0, m.length, s.h);

    this.backdrop(m.theme);
    this.blocks = (m.blocks || []).map(b => this.block(b));
    this.ledges = (m.ledges || []).map(l => this.ledge(l));
    this.pools = (m.pools || []).map(o => { const img = this.add.image(o.x, this.ground + 8, 'goo').setDisplaySize(o.w, 34).setDepth(13); if (!still) this.tweens.add({ targets: img, scaleY: img.scaleY * 1.2, duration: 600, yoyo: true, repeat: -1 }); return o; });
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
    this.drawGoal();

    this.hero = this.buildHero(140, this.ground);
    this.bolts = []; this.orbs = [];
    this.boss = this.buildBoss(m.boss);
    this.cameras.main.startFollow(this.hero, true, still ? 1 : 0.14, 1, -Math.round(s.w * 0.18), 0);
    this.cameras.main.setFollowOffset(-Math.round(s.w * 0.18), this.ground - s.h / 2);
    this.arrow = this.add.text(20, s.h / 2, '', { fontFamily: 'Geist, sans-serif', fontSize: '26px', fontStyle: '600', color: '#fff', stroke: '#17160f', strokeThickness: 6 }).setScrollFactor(0).setDepth(30);
    ui.hud(this.touch);
    this.status();

    // A rotated phone or resized window rebuilds the mission layout.
    const resized = () => { const n = viewSize(); if (this.phase === 'play' && !ui.blocked() && (Math.abs(n.w - this.scale.width) > 90 || Math.abs(n.h - this.scale.height) > 140)) this.scene.restart(); };
    window.addEventListener('resize', resized);
    this.events.once('shutdown', () => window.removeEventListener('resize', resized));
    ui.story(m.title, m.brief).then(() => { this.phase = 'play'; });
  }

  y(alt) { return this.ground - alt; }

  sway(obj, deg, ms, delay = 0) { if (!still) { obj.setAngle(-deg); this.tweens.add({ targets: obj, angle: deg, duration: ms, delay, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); } return obj; }

  backdrop(theme) {
    const w = this.scale.width, h = this.scale.height, L = this.m.length, gy = this.ground;
    const hive = theme === 'hive';
    // One bright daylight world: turquoise sky, sea, teal jungle and warm earth.
    const sky = this.add.graphics().setScrollFactor(0).setDepth(-10);
    sky.fillGradientStyle(0x2fd6ee, 0x2fd6ee, 0xd7f3ff, 0xd7f3ff, 1).fillRect(0, 0, w, gy - 160);
    this.add.circle(w - 80, 190, 52, 0xfff2a6).setScrollFactor(0).setDepth(-9.5);
    this.drift = [];
    this.clouds = [0, 1, 2, 3].map(i => ({ img: this.add.image((i * 260) % (w + 200), 170 + (i * 83) % 190, 'cloud').setScrollFactor(0).setDepth(-9).setScale(0.6 + (i % 3) * 0.25).setAlpha(0.95), speed: 7 + i * 4 }));
    // a bank of cloud resting on the horizon
    for (let x = 0, i = 0; x < w + 120; x += 120, i++) this.add.image(x, gy - 195 - (i % 3) * 16, 'cloud').setScrollFactor(0).setDepth(-8.8).setScale(0.8 + (i % 2) * 0.25).setAlpha(0.85);
    [[0x8bf6f3, 170], [0x4bf2fc, 156], [0x32d6f6, 126], [0x29bdf2, 84]].forEach(([col, up]) => this.add.rectangle(0, gy - up, w, up, col).setOrigin(0).setScrollFactor(0).setDepth(-8.5));
    for (let i = 0; i < 24; i++) { const s = this.add.rectangle((i * 137) % w, gy - 162 + (i * 29) % 120, 24 + i % 3 * 10, 3, 0xe9fbff).setScrollFactor(0).setDepth(-8.4); if (!still) this.tweens.add({ targets: s, alpha: 0.1, x: s.x + 22, duration: 900 + i * 70, yoyo: true, repeat: -1 }); }
    this.far = this.add.tileSprite(0, gy - 290, w, 300, 'jungle').setOrigin(0).setScrollFactor(0).setDepth(-8);
    for (let x = 90, i = 0; x < L; x += 400 + (i % 3) * 90, i++) {
      const tall = 200 + (i * 53) % 130, sf = 0.75;
      this.add.image(x, gy, 'trunk').setOrigin(0.5, 1).setDisplaySize(48, tall).setScrollFactor(sf, 1).setDepth(-6);
      this.sway(this.add.image(x, gy - tall, 'crown').setScrollFactor(sf, 1).setDepth(-5.5), 4, 1700 + (i % 4) * 260, i * 130);
    }
    if (hive) {
      // Home: open comb hanging in the sun, with sisters busy around it.
      for (let x = 220, i = 0; x < L; x += 430, i++) {
        const c = this.add.container(x, 110).setDepth(-4).setScrollFactor(0.8, 1);
        const n = 2 + i % 3;
        c.add(this.add.rectangle(0, 8, 190, 20, 0x9a5f45));
        for (let k = 0; k < n * 3; k++) c.add(this.add.image((k % 3 - 1) * 46, 40 + Math.floor(k / 3) * 54 + (k % 3 === 1 ? 27 : 0), 'cell-' + ['honey', 'capped', 'pollen', 'empty', 'larva'][(k + i) % 5]).setScale(0.6));
        this.sway(c, 2.5, 2200 + (i % 3) * 300, i * 120);
      }
      for (let x = 200, i = 0; x < L * 0.85; x += 260, i++) this.drift.push({ img: this.add.image(x, gy - 90 - (i * 71) % 300, 'bee0').setScale(0.3).setScrollFactor(0.85, 1).setDepth(-3.5), x, y: gy - 90 - (i * 71) % 300, a: i });
    }
    for (let x = 40, i = 0; x < L; x += 210 + (i % 4) * 40, i++) {
      this.sway(this.add.image(x, gy + 6, 'bush').setOrigin(0.5, 0.95).setDepth(-3).setScale(0.6 + (i % 3) * 0.2), 2.5, 1300 + (i % 5) * 180, i * 90);
      this.sway(this.add.image(x + 90, -14, 'vine').setOrigin(0.5, 0).setDepth(14).setScale(0.8 + (i % 3) * 0.3), 7, 1500 + (i % 4) * 230, i * 110);
    }
    this.add.tileSprite(0, gy - 6, L, h - gy + 6, 'ground').setOrigin(0).setDepth(2);
    for (let x = 20, i = 0; x < L; x += 64 + (i % 5) * 17, i++) this.sway(this.add.image(x, gy, 'tuft').setOrigin(0.5, 0.95).setDepth(12).setScale(0.55 + (i % 3) * 0.2), 9, 800 + (i % 6) * 110, i * 40);
    // falling leaves
    this.motes = [];
    for (let i = 0; i < (still ? 0 : 16); i++) this.motes.push({ img: this.add.image((i * 137) % w, (i * 211) % h, 'leaf').setScrollFactor(0).setDepth(15).setAlpha(0.95).setScale(0.6 + (i % 3) * 0.3), a: i, v: 30 + i % 5 * 11 });
  }

  // A raised step of earth to jump onto.
  block(b) {
    const w = b.w || 120, r = new Phaser.Geom.Rectangle(b.x - w / 2, this.y(b.top), w, b.top + 10);
    this.add.tileSprite(r.x, r.y, w, r.height, 'earth').setOrigin(0).setDepth(4);
    this.add.tileSprite(r.x - 5, r.y - 4, w + 10, 36, 'cap').setOrigin(0).setDepth(4.2);
    return r;
  }

  // A floating ledge: land on it from above, jump up through it from below.
  ledge(l) {
    const w = l.w || 170, r = new Phaser.Geom.Rectangle(l.x - w / 2, this.y(l.alt), w, 20);
    this.add.tileSprite(r.x, r.y - 4, w, 36, 'cap').setOrigin(0).setDepth(4.2);
    this.sway(this.add.image(l.x, r.y + 20, 'vine').setOrigin(0.5, 0).setScale(0.35).setDepth(4), 8, 1300);
    return r;
  }

  // The Guardian is cut into a body and two legs so it can stride. It is never mirrored: the jar labels must read correctly.
  buildHero(x, y) {
    const part = (key, px, py, w, h, hx, hy) => this.add.image(hx - 180, hy - 360, key).setOrigin((hx - px) / w, (hy - py) / h);
    this.legL = part('legl', 55, 181, 111, 179, 132, 196);
    this.legR = part('legr', 169, 181, 133, 178, 214, 196);
    this.torso = this.add.image(-180, -360, 'torso').setOrigin(0);
    this.glow = this.add.circle(-6, -325, 46, 0xffc94a, 0.3);
    this.jets = [-62, 62].map(dx => this.add.image(dx, -12, 'flame').setOrigin(0.5, 0).setScale(1.6).setVisible(false));
    if (!still) this.tweens.add({ targets: this.glow, scale: 1.35, alpha: 0.12, duration: 520, yoyo: true, repeat: -1 });
    return this.add.container(x, y, [...this.jets, this.legL, this.legR, this.glow, this.torso]).setScale(SIZE).setDepth(20);
  }

  buildBoss(b) {
    if (!b) return null;
    const x = this.m.length - 150, img = this.add.image(x, this.y(150), 'sorcerer').setScale(0.6).setDepth(11);
    const bar = this.add.rectangle(x - 60, this.y(285), 120, 12, 0xff4d63).setOrigin(0, 0.5).setDepth(30);
    const back = this.add.rectangle(x, this.y(285), 128, 20, 0x21303e).setDepth(29);
    return { ...b, x, img, bar, back, max: b.hp, wait: 1.5, awake: false, gone: false };
  }

  job(j) {
    const y = this.y(j.alt);
    const img = this.add.image(j.x, y, j.key).setDepth(6).setScale(j.scale || 1);
    if (j.bob && !still) this.tweens.add({ targets: img, y: y - 14, duration: 1000 + j.x % 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    else if (j.sway) this.sway(img, 6, 1100 + j.x % 500);
    if (j.stem) this.add.rectangle(j.x, (y + this.ground) / 2 + 20, 8, Math.max(0, this.ground - y - 40), 0x3f8a2a).setDepth(5);
    const ring = this.add.image(j.x, y, 'ring').setDepth(5.5);
    const trap = j.trapped ? this.add.image(j.x, y, 'trap').setDepth(7).setScale(1.05) : null;
    if (trap && !still) this.tweens.add({ targets: trap, scale: 1.18, duration: 700, yoyo: true, repeat: -1 });
    if (j.wilted) img.setTint(0x6e5a78);
    if (!still) this.tweens.add({ targets: ring, angle: 360, duration: 5000, repeat: -1 });
    const label = j.label ? this.add.text(j.x, y - 84, j.label, { fontFamily: 'Geist, sans-serif', fontSize: '22px', fontStyle: '600', color: '#fff', stroke: '#17160f', strokeThickness: 5 }).setOrigin(0.5).setDepth(9) : null;
    return { ...j, y, img, ring, trap, label, done: false, work: 0, bar: this.add.rectangle(j.x - 40, y + 70, 0, 10, 0xffe066).setOrigin(0, 0.5).setDepth(9) };
  }

  foe(f) {
    const key = { ant: 'ant', moth: 'moth', hornet: 'hornet', eater: 'eater', dfly: 'dfly', mantis: 'mantis', frog: 'frog' }[f.type];
    const alt = f.alt ?? { ant: 16, moth: -50, frog: 30, mantis: 50 }[f.type] ?? 200;
    const img = this.add.image(f.x, this.y(alt), key + '0').setDepth(11);
    if (f.type === 'ant') img.setScale(1.1);
    img.setTint(CORRUPT);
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
      const k = (t % 3) / 3, out = k > 0.65 ? Math.sin((k - 0.65) / 0.35 * Math.PI) : 0, len = out * (f.height || 170);
      f.tongue.setSize(10, len); f.tongue.setDisplayOrigin(5, len);
      img.setTexture(f.key + (out ? 1 : 0)).setPosition(x, y);
      return out ? { x, y: this.y(40) - len, r: 14, x2: x, y2: y, r2: 34 } : { x, y, r: 34 };
    }
    return this.place(img, f.key + frame, x, y, x, y, r);
  }
  place(img, key, x, y, hx, hy, r) { img.setTexture(key).setPosition(x, y); return { x: hx, y: hy, r }; }

  drawGoal() {
    const x = this.goalX + 40;
    this.add.image(x + 90, this.ground, 'trunk').setOrigin(0.5, 1).setDisplaySize(150, this.ground).setDepth(3);
    this.add.ellipse(x + 70, this.y(190), 90, 140, 0x2a1604).setDepth(4);
    this.guards = [0, 1, 2, 3, 4].map(i => ({ img: this.add.image(x + 30, this.y(170), 'guard').setDepth(9).setScale(0.34), a: i * 1.26 }));
    this.add.text(x + 30, this.y(380), 'Home hive', { fontFamily: 'Playfair Display, serif', fontSize: '34px', color: '#fff', stroke: '#17160f', strokeThickness: 6 }).setOrigin(0.5).setDepth(9);
  }

  status() {
    const left = this.jobs.filter(j => !j.done).length;
    ui.status({ hearts: this.hearts, max: HEARTS, drops: this.score, gems: this.gems.filter(g => g.got).length, total: this.gems.length,
      jobs: `${this.m.jobName} ${this.jobs.length - left}/${this.jobs.length}`, progress: this.hero ? Math.min(1, this.hero.x / this.goalX) : 0 });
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
    this.touch.left = this.touch.right = this.touch.up = this.touch.blast = false;
    this.input.keyboard.resetKeys();
    return ui.card(card);
  }

  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.ambient(time, dt);
    if (this.over || this.phase !== 'play' || ui.blocked()) return;
    this.t += dt; this.safe = Math.max(0, this.safe - dt); this.gateMsg -= dt; this.cool -= dt;
    this.move(dt);
    this.collect(dt);
    if (ui.blocked()) return;
    this.fight(dt);
    for (const f of this.flags) if (!f.got && this.hero.x > f.x) { f.got = true; this.checkpoint = f.x; f.img.clearTint(); sfx.good(); this.burst(f.x, f.img.y - 50); this.pop(f.x, f.img.y - 90, 'Checkpoint'); }
    const behind = this.jobs.find(j => !j.done && j.x < this.hero.x - this.scale.width * 0.5);
    this.arrow.setText(behind ? '◀ Job left behind' : '');
    if (B_alive(this) && this.hero.x > this.goalX - 130 && this.gateMsg <= 0) { this.gateMsg = 4; this.pop(this.hero.x, this.y(300), 'The Sorcerer blocks the way. Blast him!', '#ffd0c8'); }
    if (this.hero.x > this.goalX) this.arrive();
    this.status();
  }

  // The Guardian's middle, used for touching things.
  body() { return { x: this.hero.x, top: this.hero.y - 140, bottom: this.hero.y }; }
  touches(x, y, r) { const b = this.body(); return Math.hypot(Math.max(0, Math.abs(x - b.x) - 38), y - Phaser.Math.Clamp(y, b.top, b.bottom)) < r; }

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

  move(dt) {
    const k = this.keys, t = this.touch, h = this.hero;
    const dir = (k.D.isDown || k.RIGHT.isDown || t.right ? 1 : 0) - (k.A.isDown || k.LEFT.isDown || t.left ? 1 : 0);
    const jump = k.W.isDown || k.UP.isDown || k.SPACE.isDown || t.up;
    if (dir) this.dir = dir;
    this.vx += (dir * 320 - this.vx) * Math.min(1, dt * 9);
    if (jump && !this.jumpWas) {
      if (this.grounded) { this.vy = -830; sfx.tap(); }
      else if (this.airJumps > 0) { this.airJumps--; this.vy = -720; sfx.tap(); this.burst(h.x, h.y, 'mote', 8); }
    }
    if (!jump && this.jumpWas && this.vy < -300) this.vy = -300; // a short tap gives a short hop
    this.jumpWas = jump;
    this.vy = Math.min(900, this.vy + 2000 * dt);
    const W = 34, H = 140;
    const wall = () => this.blocks.find(r => h.x + W > r.x && h.x - W < r.right && h.y > r.y + 1 && h.y - H < r.bottom);
    h.x = Phaser.Math.Clamp(h.x + this.vx * dt, 60, this.boss && !this.boss.gone ? this.goalX - 110 : this.m.length - 60);
    let r = wall(); if (r) { h.x = h.x < r.centerX ? r.x - W : r.right + W; this.vx = 0; }
    const was = h.y;
    h.y += this.vy * dt;
    this.grounded = false;
    let floor = this.ground;
    for (const p of [...this.blocks, ...this.ledges]) if (h.x + W - 8 > p.x && h.x - W + 8 < p.right && was <= p.y + 2) floor = Math.min(floor, p.y);
    if (this.vy >= 0 && h.y >= floor) { h.y = floor; this.vy = 0; this.grounded = true; this.airJumps = 1; }
    if (h.y >= this.ground - 1 && !this.safe && this.pools.some(o => Math.abs(h.x - o.x) < o.w / 2)) { this.hurt(h.x + this.dir); this.vy = -700; }
    this.pose(dt, dir);
    if ((t.blast || k.J.isDown || k.X.isDown || k.K.isDown || this.blastAsk) && this.cool <= 0) { this.cool = 0.32; this.shoot(); }
    this.blastAsk = false;
    h.setAlpha(this.safe && Math.floor(this.safe * 10) % 2 ? 0.4 : 1);
  }

  pose(dt, dir) {
    const run = this.grounded && Math.abs(this.vx) > 40;
    this.step = run ? this.step + dt * 13 : 0;
    const a = still ? 0 : Math.sin(this.step), air = !this.grounded;
    this.legL.angle = run ? a * 16 : air ? 14 : 0;
    this.legR.angle = run ? a * 16 : air ? -14 : 0;
    this.legL.y = -164 - (run ? Math.max(0, a) * 26 : air ? 14 : 0);
    this.legR.y = -164 - (run ? Math.max(0, -a) * 26 : air ? 14 : 0);
    const bob = still ? 0 : run ? -Math.abs(Math.cos(this.step)) * 10 : Math.sin(this.t * 3) * 3;
    this.torso.y = -360 + bob; this.glow.y = -325 + bob;
    this.hero.angle = still ? 0 : Phaser.Math.Linear(this.hero.angle, run || air ? this.vx / 60 : 0, 0.2);
    for (const j of this.jets) j.setVisible(air && this.vy < 0).setScale(1.3 + Math.random() * 0.6);
  }

  // Golden bolts from the Guardian's hands, gently aimed at whatever is in front.
  shoot() {
    const x = this.hero.x + this.dir * 58, y = this.hero.y - 85;
    const marks = [...this.foes.filter(f => !f.dead).map(f => f.img), ...(this.boss && this.boss.awake && !this.boss.gone ? [this.boss.img] : [])]
      .filter(o => { const dx = (o.x - x) * this.dir; return dx > 0 && dx < 560 && Math.abs(o.y - y) < dx + 90; })
      .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const at = marks[0], a = at ? Math.atan2(at.y - y, at.x - x) : this.dir > 0 ? 0 : Math.PI;
    const img = this.add.image(x, y, 'bolt').setDepth(22).setRotation(a);
    this.bolts.push({ img, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, life: 0.75 });
    sfx.tap();
  }

  zap(f) {
    f.dead = true; sfx.good(); this.burst(f.img.x, f.img.y, 'mote', 12);
    this.tweens.add({ targets: f.img, scale: 0, angle: 180, duration: 260, onComplete: () => f.img.setVisible(false) });
    if (f.tongue) f.tongue.setVisible(false);
  }

  // Foes, bolts and the Sorcerer.
  fight(dt) {
    const h = this.hero, B = this.boss;
    for (const f of this.foes) {
      if (f.dead) continue;
      const c = this.moveFoe(f, dt);
      f.hit = c;
      if (this.vy > 120 && Math.abs(h.x - c.x) < c.r + 36 && h.y > c.y - c.r - 14 && h.y < c.y + 10) { this.zap(f); this.vy = -620; this.airJumps = 1; continue; }
      if (!this.safe && (this.touches(c.x, c.y, c.r - 4) || (c.r2 && this.touches(c.x2, c.y2, c.r2 - 6)))) this.hurt(c.x);
    }
    for (const b of this.bolts) {
      b.life -= dt; b.img.x += b.vx * dt; b.img.y += b.vy * dt;
      const f = this.foes.find(o => !o.dead && o.hit && Math.hypot(b.img.x - o.img.x, b.img.y - o.img.y) < 46);
      if (f) { this.zap(f); b.life = 0; }
      const orb = this.orbs.find(o => o.life > 0 && Math.hypot(b.img.x - o.img.x, b.img.y - o.img.y) < 40);
      if (orb) { orb.life = 0; b.life = 0; this.burst(orb.img.x, orb.img.y, 'mote', 6); }
      if (B && !B.gone && B.awake && b.life > 0 && Math.abs(b.img.x - B.img.x) < 55 && Math.abs(b.img.y - B.img.y) < 95) { b.life = 0; this.wound(); }
    }
    if (B && !B.gone) {
      if (!B.awake && h.x > B.x - 560) { B.awake = true; this.pop(B.x - 120, this.y(330), B.taunt, '#ffb3c1'); }
      B.img.y = this.y(150) + Math.sin(this.t * 1.6) * 70;
      B.img.x = B.x + Math.sin(this.t * 0.8) * 34;
      B.img.angle = Math.sin(this.t * 2.1) * 3;
      B.bar.width = 120 * B.hp / B.max;
      B.wait -= dt;
      if (B.awake && B.wait <= 0) {
        B.wait = B.every || 1.9;
        const ox = B.img.x - 60, oy = B.img.y - 40, a = Math.atan2(h.y - 70 - oy, h.x - ox);
        this.orbs.push({ img: this.add.image(ox, oy, 'dorb').setDepth(21), vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, life: 3.2 });
      }
      if (!this.safe && this.touches(B.img.x, B.img.y, 60)) this.hurt(B.img.x);
    }
    for (const o of this.orbs) {
      o.life -= dt; o.img.x += o.vx * dt; o.img.y += o.vy * dt; o.img.angle += 240 * dt;
      if (o.img.y > this.ground) o.life = 0;
      if (o.life > 0 && !this.safe && this.touches(o.img.x, o.img.y, 16)) { o.life = 0; this.hurt(o.img.x); }
    }
    for (const list of [this.bolts, this.orbs]) for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) { list[i].img.destroy(); list.splice(i, 1); }
  }

  wound() {
    const B = this.boss;
    B.hp--; sfx.good(); this.burst(B.img.x, B.img.y, 'mote', 8);
    B.img.setTintFill(0xfff2a6); this.time.delayedCall(90, () => B.img.clearTint());
    if (B.hp > 0) return;
    B.gone = true; B.bar.destroy(); B.back.destroy(); sfx.win();
    for (const o of this.orbs) o.life = 0;
    if (!still) this.cameras.main.shake(350, 0.01);
    this.burst(B.img.x, B.img.y, 'mote', 22);
    this.tweens.add({ targets: B.img, y: B.img.y - (B.last ? 0 : 500), scale: B.last ? 0 : 0.3, angle: B.last ? 360 : 20, alpha: 0, duration: 1400 });
    this.pop(this.hero.x + 80, this.y(320), B.beaten, '#ffe36b');
  }

  collect(dt) {
    for (const d of this.drops) if (!d.got && this.touches(d.x, d.y, 22)) { d.got = true; this.score++; sfx.tap(); this.tweens.add({ targets: d.img, y: d.y - 50, alpha: 0, scale: 1.6, duration: 300, onComplete: () => d.img.destroy() }); }
    for (const g of this.gems) if (!g.got && this.touches(g.x, g.y, 34)) {
      g.got = true; g.img.destroy(); g.glow.destroy(); sfx.good(); this.burst(g.x, g.y, 'mote', 14);
      this.pop(g.x, g.y - 60, 'Golden gem!', '#ffe36b'); this.status(); this.reveal(g.card);
      return;
    }
    for (const j of this.jobs) {
      if (j.done) continue;
      const near = this.touches(j.x, j.y, (j.r || 62) - 26);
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
    j.img.clearTint();
    if (j.trap) { this.burst(j.x, j.y, 'mote', 14); j.trap.destroy(); this.tweens.killTweensOf(j.img); this.tweens.add({ targets: j.img, x: j.x + 120, y: j.y - 420, alpha: 0, duration: 1600, delay: 250 }); }
    if (j.needs === 'pollen') this.pollen = false;
    if (j.gives === 'pollen') this.pollen = true;
    if (j.say) this.pop(j.x, j.y - 80, j.say);
    this.status();
    if (j.card) this.reveal(j.card);
  }

  hurt(fromX) {
    this.hearts--; this.hits++; this.safe = 1.6; sfx.bad();
    if (!still) this.cameras.main.shake(180, 0.008);
    this.vx = this.hero.x < fromX ? -460 : 460; this.vy = -420;
    if (this.hearts <= 0) {
      this.hearts = HEARTS; this.hero.setPosition(this.checkpoint, this.ground); this.vx = this.vy = 0; this.safe = 2.5;
      for (const o of this.orbs) o.life = 0;
      this.pop(this.hero.x + 120, this.y(260), 'Back to the last flag. Try again!', '#ffd0c8');
    }
    this.status();
  }

  arrive() {
    const left = this.jobs.filter(j => !j.done).length;
    if (left) { this.hero.x = this.goalX; this.vx = 0; if (this.gateMsg <= 0) { this.gateMsg = 3; this.pop(this.hero.x - 100, this.y(300), `Not yet: ${left} job${left > 1 ? 's' : ''} still to do. Go back!`, '#ffd0c8'); } return; }
    this.phase = 'wait'; this.over = true;
    const got = this.gems.filter(g => g.got).length;
    save.set('drops', (save.data.drops || 0) + this.score);
    sfx.win();
    this.finale().then(() => ui.results(this.m.n, [true, got === this.gems.length, this.hits <= 2],
      `${this.score} of ${this.drops.length} honey drops. ${got} of ${this.gems.length} golden gems. Hit ${this.hits} time${this.hits === 1 ? '' : 's'}.`));
  }

  // Levels can add a closing card or quiz.
  finale() { return (this.m.endCards || []).reduce((p, c) => p.then(() => this.reveal(c)), Promise.resolve()); }
}

// A trail of honey drops: n drops from x, stepping dx, arching by lift.
export const trail = (x, alt, n = 5, dx = 46, lift = 0) => Array.from({ length: n }, (_, i) => [x + i * dx, alt + Math.sin(i / Math.max(1, n - 1) * Math.PI) * lift]);
