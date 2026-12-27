// The rules of the game: movement, enemies, missions and bosses. No drawing here, so it can also run without a screen.
import { build, LIST } from './stages.js';
import { bossMake, bossStep } from './bosses.js';

const G = 2600, RUN = 430, HW = 26, HH = 126, BLOCK = 28;
export const PLAT = { big: 104, small: 56, lift: 86, crumble: 56 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), near = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
const ENEMY = { jar: [34, 88, 1], thorn: [34, 88, 1], cannon: [44, 108, 2], wasp: [30, 44, 1], nest: [56, 112, 4], bat: [32, 46, 1], bear: [66, 108, 4], ram: [44, 92, 2], boar: [48, 76, 2], langur: [32, 88, 2] };
// Animals under a spell: how far they see, how long they warn, how fast and how long they charge, how long they rest.
const BEAST = { bear: [440, 0.8, 410, 1.25, 1.2, 'bear'], ram: [430, 0.55, 520, 0.95, 1, 'ram'], boar: [470, 0.42, 570, 0.85, 0.9, 'boar'] };
const quiet = { sfx() {}, fx() {}, say() {}, on() {} };

export class World {
  constructor(id, hooks = {}) {
    this.id = id; this.info = LIST.find(s => s.id === id); Object.assign(this, build(id)); this.hooks = { ...quiet, ...hooks };
    this.t = 0; this.shake = 0; this.stop = 0; this.got = 0; this.gems = 0; this.count = 0; this.shots = []; this.boss = null; this.bossDone = !this.arena; this.ball = null; this.done = 0; this.orbTurn = 0; this.deaths = 0;
    this.drops = this.drops.map(([x, y]) => ({ x, y }));
    for (const p of this.plats) { p.w = PLAT[p.kind]; p.ox = p.x; p.oy = p.y; p.vx = 0; p.shakeT = 0; p.gone = 0; p.dip = 0; }
    for (const b of this.blocks) { if (b.kind === 'crate') b.y -= BLOCK; b.bump = 0; }
    for (const e of this.ents) this.arm(e); this.all = [...this.ents];
    this.hero = { x: 140, y: this.ground(140), vx: 0, vy: 0, face: 1, on: true, hp: 4, inv: 0, hurt: 0, coy: 0, buf: 0, jumps: 0, hover: 0, atk: 0, combo: 0, comboT: 0, struck: false, dash: 0, dashCd: 0, slam: false, cd: 0, dist: 0, land: 0, power: null, powerT: 0, shield: 0, jet: false, thrust: 0, plat: null, still: 0 };
    this.safe = { x: 140, y: this.hero.y }; this.check = { x: 140, y: this.hero.y };
  }
  arm(e) { e.x0 = e.x; e.y0 = e.y; e.t = (e.x * 0.013) % 3; const d = ENEMY[e.kind]; if (d) { [e.w, e.h, e.hp] = d; e.foe = true; e.dir = -1; e.vy = 0; e.flash = 0; e.st = 'walk'; } }
  // --- the land
  seg(x) { const s = this.segs; let a = 0, b = s.length - 1; while (a <= b) { const m = (a + b) >> 1; if (x < s[m].x0) b = m - 1; else if (x >= s[m].x1) a = m + 1; else return s[m]; } return null; }
  ground(x) { const s = this.seg(x); return s ? s.y0 + (s.y1 - s.y0) * (x - s.x0) / (s.x1 - s.x0) : Infinity; }
  jetAt(x) { return this.zones.some(z => x > z[0] && x < z[1]); }
  sfx(n) { this.hooks.sfx(n); } fx(...a) { this.hooks.fx(...a); }
  bang(s, stop = 0) { this.shake = Math.max(this.shake, s); this.stop = Math.max(this.stop, stop); }

  step(dt, inp) {
    if (this.stop > 0) { this.stop -= dt; if (inp.jumpP) this.hero.buf = 0.12; return; }
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 26);
    for (const p of this.plats) this.stepPlat(p, dt);
    for (const b of this.blocks) b.bump = Math.max(0, b.bump - dt * 5);
    if (this.done) { this.done += dt; inp = { x: 0 }; }
    this.stepHero(dt, inp); this.stepDrops(dt); this.stepShots(dt);
    const h = this.hero; for (const e of this.ents) if (e.calm) this.stepCalm(e, dt); else if (!e.dead && Math.abs(e.x - h.x) < 1500) this.stepEnt(e, dt);
    if (this.ball) this.stepBall(dt);
    if (this.arena && !this.boss && !this.bossDone && h.x > this.arena[0] + 260) { this.boss = bossMake(this, this.arena[2]); if (this.bossHp) this.boss.hp = this.bossHp; this.boss.low = 1 - this.boss.hp / this.boss.max; this.boss.ph = this.boss.low < 0.34 ? 1 : this.boss.low < 0.68 ? 2 : 3; this.hooks.on('boss', this.boss); }
    if (this.boss) bossStep(this, this.boss, dt);
    while (this.signs.length && h.x > this.signs[0][0]) this.hooks.say(this.signs.shift()[1]);
    this.ents = this.ents.filter(e => !e.gone); this.stepGate(dt); this.stepFerry(dt);
    const back = this.guide().behind; if (back && this.hero.x - back.x > 520 && !this.told2 && !this.ferry) { this.told2 = true; this.hooks.on('passed'); }
  }
  stepPlat(p, dt) {
    const px = p.x; if (p.t) { const a = (this.t / p.t + (p.ph || 0)) * Math.PI * 2 * 0.5; p.x = p.ox + (p.dx || 0) * Math.sin(a); p.y = p.oy + (p.dy || 0) * Math.sin(a); }
    p.vx = (p.x - px) / dt; const mine = this.hero.plat === p; p.dip += ((mine ? 7 : 0) - p.dip) * Math.min(1, dt * 9);
    if (p.kind === 'crumble') { if (mine && !p.shakeT) { p.shakeT = 0.01; this.sfx('crack'); } if (p.shakeT) { p.shakeT += dt; if (p.shakeT > 0.75 && !p.gone) { p.gone = 0.01; this.fx('rubble', p.x, p.y + 20); this.sfx('smash'); } } if (p.gone) { p.gone += dt; if (p.gone > 2.6) { p.gone = 0; p.shakeT = 0; } } }
  }

  // --- the Guardian
  stepHero(dt, inp) {
    const h = this.hero; let ix = inp.x || 0; h.t = this.t; h.inv = Math.max(0, h.inv - dt); h.hurt = Math.max(0, h.hurt - dt); h.cd -= dt; h.dashCd -= dt; h.comboT -= dt; h.buf -= dt; h.coy -= dt; h.land = Math.max(0, h.land - dt * 5); h.climb = Math.max(0, (h.climb || 0) - dt);
    if (h.powerT > 0 && (h.powerT -= dt) <= 0) { h.power = null; this.hooks.on('power'); }
    const zone = this.jetAt(h.x); h.jet = zone || h.power === 'jet'; if (h.hurt > 0) ix = 0; if (inp.jumpP) h.buf = 0.12;
    if (ix) { h.face = Math.sign(ix); h.still = 0; } else h.still += dt;
    if (inp.dashP && h.dashCd <= 0 && h.hurt <= 0) { h.dash = 0.2; h.dashCd = 0.65; h.slam = false; h.atk = 0; this.sfx('dash'); this.fx('puff', h.x, h.y - 50, 8); }
    if (h.dash > 0) { h.dash -= dt; h.vx = h.face * 1020; h.vy = 0; this.fx('trail', h.x, h.y); this.strike(h.x + h.face * 40, h.y - 60, 60, 60, 1, 'dash'); }
    else { const max = RUN * (h.jet && !h.on ? 1.1 : 1), a = ix ? (h.on ? 3300 : 2500) : (h.on ? 3600 : 1300); if (h.atk > 0 && h.on) h.vx = near(h.vx, ix * 190, a * dt); else h.vx = near(h.vx, ix * max, a * dt); }
    // jumping, hovering and flying
    if (h.buf > 0 && h.hurt <= 0) {
      if (h.coy > 0) { h.vy = -1070; h.on = false; h.coy = h.buf = 0; h.cut = true; h.hover = 0; h.plat = null; this.sfx('jump'); this.fx('dust', h.x, h.y, 6); }
      else if (!h.jet && h.jumps < 1) { h.vy = -860; h.jumps++; h.buf = 0; h.cut = true; h.slam = false; this.sfx('jump2'); this.fx('ringpuff', h.x, h.y); }
    }
    if (h.cut && !inp.jump && h.vy < -380) { h.vy *= 0.55; h.cut = false; } if (h.vy > -100) h.cut = false;
    h.thrust = Math.max(0, h.thrust - dt * 6);
    if (h.dash <= 0) {
      if (inp.downP && !h.on && !h.slam && !zone && h.hurt <= 0) { h.slam = true; h.vy = 1450; h.atk = 0; this.sfx('dash'); }
      if (h.jet && !h.on && !h.slam && !h.cut) {
        if (inp.jump) { h.vy -= 2300 * dt; h.thrust = 1; } else h.vy += (inp.down ? 2400 : 1050) * dt; h.vy = clamp(h.vy, -440, inp.down ? 620 : 380);
        if (h.y < this.safe.y - 820) h.vy = Math.max(h.vy, 60);
      } else if (inp.jump && h.vy > 0 && h.hover < 0.6 && !h.slam && !h.on) { h.hover += dt; h.vy = Math.min(h.vy + 500 * dt, 80); h.thrust = 1; }
      else h.vy += G * dt;
      h.vy = Math.min(h.vy, h.slam ? 1450 : 1250);
    }
    if (h.slam) h.vx *= 1 - 6 * dt;
    if (h.plat) h.x += h.plat.vx * dt;
    this.moveX(h, h.vx * dt); this.moveY(h, h.vy * dt);
    if (h.on && Math.abs(h.vx) > 40) { const d = h.dist; h.dist += Math.abs(h.vx) * dt; if ((d / 62 | 0) !== (h.dist / 62 | 0)) { this.sfx('step'); this.fx('dust', h.x - h.face * 14, h.y, 2); } }
    // attacks
    if (inp.punchP && h.hurt <= 0 && h.dash <= 0) h.want = 0.18; h.want = (h.want || 0) - dt;
    if (h.want > 0 && h.atk <= 0.05) { h.combo = h.comboT > 0 ? (h.combo + 1) % 3 : 0; h.atk = 0.29; h.comboT = 0.6; h.struck = false; h.want = 0; if (h.on) h.vx = h.face * 210; this.sfx('punch'); }
    if (h.atk > 0) { h.atk -= dt; if (!h.struck && h.atk < 0.2) { const up = h.combo === 2, hit = this.strike(h.x + h.face * 72, h.y - (up ? 95 : 72), 58, up ? 100 : 66, up ? 2 : 1, 'punch'); if (hit || h.atk < 0.1) h.struck = true; if (hit) { this.bang(up ? 9 : 5, up ? 0.075 : 0.045); this.fx('hit', h.x + h.face * 92, h.y - (up ? 120 : 78), up ? 1.5 : 1); } } }
    if (inp.blast && h.cd <= 0 && h.hurt <= 0 && h.dash <= 0) { h.cd = h.power === 'fire' ? 0.2 : 0.38; h.throwT = 0.18; const f = h.face, n = h.power === 'fire' ? [-0.16, 0, 0.16] : [0]; for (const a of n) this.shots.push({ kind: 'honey', x: h.x + f * 48, y: h.y - 76, vx: f * 820 * Math.cos(a) + h.vx * 0.3, vy: 820 * Math.sin(a), r: h.power === 'fire' ? 17 : 13, life: 0.85, own: true }); this.sfx('blast'); this.fx('spark', h.x + f * 56, h.y - 76, 4); } h.throwT = Math.max(0, (h.throwT || 0) - dt);
    // falling
    const gap = this.gaps.find(g => h.x > g.x0 - 20 && h.x < g.x1 + 20 && h.y > g.y + 34);
    if (gap || h.y > 4000) { this.fx('splash', h.x, gap ? gap.y : h.y); this.sfx('splash'); if (zone || h.power === 'jet') { this.damage(0, true); h.vy = -900; h.cut = false; h.y = Math.min(h.y, (gap ? gap.y : h.y) + 20); } else { this.damage(0, true); if (h.hp > 0) this.place(this.safe); } }
    if (this.boss || (this.arena && h.x > this.arena[0] && !this.bossDone)) h.x = clamp(h.x, this.arena[0] + 30, this.arena[1] - 30);
    h.x = clamp(h.x, 40, this.W - 60);
  }
  // His place in the stage, small enough to store, and the way back to it.
  snapshot() { const gone = k => this.all.filter(e => e.kind === k && (e.taken || e.gone)).map(e => e.x0); return { id: this.id, check: this.check, got: this.got, gems: this.gems, count: this.count, hp: this.hero.hp, bossDone: this.bossDone, goals: gone(this.info.goal), gold: gone('gem') }; }
  restore(s) {
    for (const e of this.ents) { if (e.kind === 'gem' && s.gold.includes(e.x0)) e.gone = true; if (e.kind === this.info.goal && s.goals.includes(e.x0)) { e.taken = true; if (e.kind === 'lamp') e.lit = 1; else if (e.kind === 'nest') e.dead = e.gone = true; else e.gone = true; } if (e.kind === 'check' && e.x <= s.check.x) e.on = 1; }
    this.ents = this.ents.filter(e => !e.gone); this.got = s.got; this.gems = s.gems; this.count = s.count; this.hero.hp = s.hp; this.bossDone = s.bossDone; this.check = s.check; this.safe = { ...s.check }; this.signs = this.signs.filter(q => q[0] > s.check.x); this.place(s.check);
  }
  place(s) { const h = this.hero; h.x = s.x; h.y = s.y - 6; h.vx = h.vy = 0; h.slam = false; h.dash = 0; h.on = false; h.plat = null; h.inv = 1.6; h.jumps = 0; this.fx('warp', h.x, h.y - 60); this.hooks.on('jump'); }
  moveX(h, dx) {
    const nx = h.x + dx, s = Math.sign(dx) || h.face, front = nx + s * HW, gy = this.ground(front);
    if (gy < h.y - 30 && dx && gy <= this.ground(h.x) - 30) { if (!h.on && h.vy > -260 && gy > h.y - 78 && dx) { h.vy = -430; h.cut = false; } h.vx = 0; if (h.dash > 0) h.dash = 0; const e = this.seg(front); h.x = s > 0 ? Math.min(h.x, e.x0 - HW - 0.1) : Math.max(h.x, e.x1 + HW + 0.1); } else h.x = nx;
    for (const b of this.blocks) if (!b.gone && Math.abs(b.x - h.x) < HW + BLOCK && h.y > b.y - BLOCK + 8 && h.y - HH < b.y + BLOCK - 4) { if (b.kind === 'crate' && h.dash > 0) { this.breakBlock(b); continue; }
      const top = b.y - BLOCK, s2 = Math.sign(b.x - h.x); // hands on the edge: pull himself up on top
      if (dx * s2 > 0 && !h.on && h.y - top < 74 && h.vy > -330 && !this.blocks.some(q => !q.gone && q !== b && Math.abs(q.x - b.x) < BLOCK && q.y < b.y && q.y > b.y - HH - BLOCK)) { h.vy = -Math.sqrt(2 * G * (h.y - top + 16)); h.cut = false; h.slam = false; h.climb = 0.22; h.jumps = 0; h.hover = 0; } h.x = h.x < b.x ? b.x - HW - BLOCK - 0.1 : b.x + HW + BLOCK + 0.1; h.vx = h.climb ? s * 120 : 0; }
  }
  moveY(h, dy) {
    const was = h.on, y0 = h.y, fall = h.vy, sg = this.seg(h.x); let gy = this.ground(h.x), land = null, plat = null; if (!sg) gy = Math.min(this.ground(h.x - 18), this.ground(h.x + 18)); h.y += dy; h.on = false;
    if (gy < Infinity && h.vy >= 0 && y0 <= gy + 34 && (h.y >= gy || (was && !h.plat && gy - y0 < 24))) { land = gy; }
    if (gy < y0 - 0.01 && y0 - gy < 34 && h.vy >= -1 && land === null) land = gy;
    if (h.vy >= 0) for (const p of this.plats) if (!p.gone && Math.abs(p.x - h.x) < p.w + 14) { const top = p.y; if (y0 <= top + 14 + (h.plat === p ? 20 : 0) && (h.y >= top || h.plat === p) && (land === null || top < land)) { land = top; plat = p; } }
    for (const b of this.blocks) if (!b.gone && Math.abs(b.x - h.x) < HW + BLOCK - 4) {
      if (h.vy >= 0 && y0 <= b.y - BLOCK + 10 && h.y >= b.y - BLOCK && (land === null || b.y - BLOCK < land)) { land = b.y - BLOCK; plat = null; if (h.slam) { this.useBlock(b); } }
      else if (h.vy < 0 && y0 - HH >= b.y + BLOCK - 14 && h.y - HH < b.y + BLOCK) { h.y = b.y + BLOCK + HH; h.vy = 60; h.cut = false; this.useBlock(b); }
    }
    if (land !== null) {
      h.y = land; h.on = true; h.plat = plat; h.vy = 0; h.jumps = 0; h.hover = 0; h.coy = 0.1;
      if (!was) { if (fall > 300) { h.land = Math.min(1, fall / 1000); this.sfx('land'); this.fx('dust', h.x, h.y, 7); } if (h.slam) { h.slam = false; h.coy = 0; this.bang(14, 0.05); this.sfx('slam'); this.fx('slam', h.x, h.y); this.strike(h.x, h.y - 40, 165, 70, 2, 'slam'); } }
      const s = this.seg(h.x); if (!plat && s && land === gy && this.ground(h.x - 70) < Infinity && this.ground(h.x + 70) < Infinity && !this.ents.some(e => (e.kind === 'spike' || e.kind === 'saw' || e.kind === 'crush') && Math.abs(e.x0 - h.x) < 130 + (e.dx || 0))) this.safe = { x: h.x, y: h.y };
    } else h.plat = null;
  }
  // power: how hard; spike hits ignore the shield only when falling
  damage(from, fell) {
    const h = this.hero; if (this.done || (!fell && (h.inv > 0 || h.dash > 0))) return false; if (h.shield && !fell) { h.shield = 0; h.inv = 1; this.sfx('smash'); this.fx('ringpuff', h.x, h.y - 60); this.hooks.on('power'); return true; }
    h.hp--; h.inv = 1.4; h.hurt = 0.32; h.atk = 0; h.slam = false; if (!fell) { h.vx = (h.x < from ? -1 : 1) * 380; h.vy = -470; h.on = false; h.plat = null; } this.sfx('hurt'); this.bang(8, 0.06); this.hooks.on('hp');
    if (h.hp <= 0) { this.deaths++; h.hp = 4; h.power = null; h.powerT = 0; this.ball = null; for (const e of this.ents) if (e.kind === 'rollstart') e.used = false; if (this.boss) { this.bossHp = Math.min(this.boss.max, this.boss.hp + this.boss.max * 0.2); this.boss = null; this.shots = []; this.ents = this.ents.filter(e => !e.minion); this.hooks.on('boss', null); } this.place(this.check); this.hooks.on('down'); }
    return true;
  }
  give(power) { const h = this.hero; if (power === 'shield') h.shield = 1; else { h.power = power; h.powerT = 18; } this.sfx('power'); this.fx('power', h.x, h.y - 60, power); this.hooks.on('power', power); }

  // --- blocks and drops
  useBlock(b) { if (b.kind === 'crate') return this.breakBlock(b); b.bump = 1; if (b.used) return this.sfx('tick'); b.used = true; this.sfx('block'); this.fx('spark', b.x, b.y - 30, 8); if (b.item === 'orb') this.ents.push({ kind: 'orb', x: b.x, y: b.y - 62, x0: b.x, y0: b.y - 62, t: 0, power: ['fire', 'shield', 'jet'][this.orbTurn++ % 3] }); else if (b.item === 'heart') this.ents.push({ kind: 'heart', x: b.x, y: b.y - 60, x0: b.x, y0: b.y - 60, t: 0 }); else this.spill(b.x, b.y - 40, 4); }
  breakBlock(b) { b.gone = true; this.sfx('smash'); this.fx('wood', b.x, b.y); this.spill(b.x, b.y, 2); }
  spill(x, y, n) { for (let i = 0; i < n; i++) this.drops.push({ x, y, vx: (i - (n - 1) / 2) * 110 + 20, vy: -420 - (i % 2) * 110, loose: 0.01 }); }
  stepDrops(dt) {
    const h = this.hero; let any = false;
    for (const d of this.drops) { const dx = h.x - d.x, dy = h.y - 62 - d.y, q = dx * dx + dy * dy; if (q > 640000 && !d.loose) continue; if (d.loose) { d.loose += dt; d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; const g = this.ground(d.x) - 24; if (d.y > g) { d.y = g; d.vy *= -0.4; d.vx *= 0.7; } }
      if (q < 21000 && (!d.loose || d.loose > 0.3)) { const s = Math.min(1, dt * 11); d.x += dx * s; d.y += dy * s; } if (q < 3400 && (!d.loose || d.loose > 0.25)) { d.gone = any = true; this.count++; this.sfx('drop'); this.fx('spark', d.x, d.y, 3); if (this.count % 50 === 0 && h.hp < 4) { h.hp++; this.sfx('power'); this.hooks.on('hp'); } this.hooks.on('drops'); } }
    if (any) this.drops = this.drops.filter(d => !d.gone);
  }

  // --- hits
  strike(x, y, w, r, dmg, how) { // everything the Guardian's blow touches
    let hit = false; const h = this.hero;
    for (const e of this.ents) if (e.foe && !e.dead && Math.abs(e.x - x) < w + e.w && Math.abs(e.y - e.h / 2 - y) < r + e.h / 2 && !(how === 'dash' && e.dashT > this.t)) { e.dashT = this.t + 0.3; this.hit(e, dmg, Math.sign(e.x - h.x) || h.face); hit = true; }
    for (const e of this.ents) if (e.kind === 'bunch' && !e.used && Math.abs(e.x - x) < w + 34 && Math.abs(e.y + 40 - y) < r + 40) { this.shakeBunch(e, h.face); hit = true; }
    const b = this.boss; if (b && b.hp > 0 && Math.abs(b.x - x) < w + b.w && Math.abs(b.y - b.h / 2 - y) < r + b.h / 2 && !(how === 'dash' && b.dashT > this.t)) { b.dashT = this.t + 0.3; hit = this.hitBoss(dmg) || hit; }
    for (const s of this.shots) if (!s.own && s.kind !== 'wave' && Math.abs(s.x - x) < w + s.r + 14 && Math.abs(s.y - y) < r + s.r + 14 && how !== 'dash') { const t = this.boss || s.from, d = t && !t.dead ? Math.atan2(t.y - t.h / 2 - s.y, t.x - s.x) : (h.face > 0 ? 0 : Math.PI); s.own = true; s.back = true; s.vx = Math.cos(d) * 900; s.vy = Math.sin(d) * 900; s.g = 0; s.life = 1.6; this.sfx('reflect'); hit = true; }
    for (const q of this.blocks) if (!q.gone && Math.abs(q.x - x) < w + 10 && Math.abs(q.y - y) < r) { if (q.kind === 'crate') { this.breakBlock(q); hit = true; } else if (how === 'punch' && !q.used) { this.useBlock(q); hit = true; } }
    return hit;
  }
  hit(e, dmg, dir) {
    e.hp -= dmg; e.flash = 1; this.sfx('hit'); this.fx('spark', e.x, e.y - e.h / 2, 7); if (e.hp > 0) { if (e.kind !== 'nest') { e.vx = dir * (e.kind === 'bear' ? 60 : 200); } return; }
    if (BEAST[e.kind] || e.kind === 'langur' || e.kind === 'bat') { // the spell breaks and the animal runs home unharmed
      e.dead = true; e.calm = 0.01; e.dir = dir; e.vy = -260; this.bang(6, 0.05); this.sfx('free'); this.fx('dark', e.x, e.y - e.h / 2); this.fx('unspell', e.x, e.y - e.h); this.spill(e.x, e.y - 50, e.kind === 'bear' ? 6 : 3); if (!this.told) { this.told = true; this.hooks.say('The spell is broken. It runs home, free!'); } return;
    }
    e.dead = true; e.dieT = 0; e.vx = dir * 420; e.vy = -560; this.bang(6, 0.05); this.sfx('smash');
    if (e.kind === 'nest') { e.gone = true; this.fx('boom', e.x, e.y - 60); this.spill(e.x, e.y - 70, 8); this.goal(e); } else { this.spill(e.x, e.y - 50, 2); this.fx(e.kind === 'wasp' ? 'pop' : 'glass', e.x, e.y - e.h / 2); }
  }
  hitBoss(dmg) { const b = this.boss; if (b.safe) { this.sfx('tick'); return false; } if (b.inv > 0) return false; b.hp -= dmg; b.inv = 0.16; b.flash = 1; b.combo = (b.combo || 0) + 1; this.sfx('hit'); this.fx('spark', b.x, b.y - b.h / 2, 12); this.hooks.on('bosshp', b); if (b.hp <= 0) { b.hp = 0; b.st = 'die'; b.t = 0; this.shots = []; this.ents.forEach(e => { if (e.minion && !e.dead) this.hit(e, 9, 1); }); this.bang(18, 0.25); this.sfx('slam'); } return true; }
  bossDown() { this.boss = null; for (const e of this.ents) if (e.once) e.gone = true; this.bossDone = true; this.bossX = this.hero.x; this.spill((this.arena[0] + this.arena[1]) / 2, this.ground(this.arena[1] - 300) - 160, 14); this.sfx('win'); this.hooks.on('boss', null); if (this.info.goal === 'boss') this.goal({ x: this.hero.x, y: this.hero.y }); else this.hooks.say('The way to the gate is open!'); }
  // Goals still to do, nearest first on each side. The one behind matters only when too few are left ahead.
  todo() { return this.ents.filter(e => e.kind === this.info.goal && !e.taken && !e.dead && e.kind !== 'boss'); }
  guide() { const left = this.info.need - this.got; if (left <= 0 || this.done) return {}; const x = this.hero.x, all = this.todo(), on = all.filter(e => e.x >= x), by = (p, q) => Math.abs(p.x - x) - Math.abs(q.x - x); return { ahead: on.sort(by)[0], behind: on.length < left ? all.filter(e => e.x < x).sort(by)[0] : undefined }; }
  goal(e) { this.got++; e.taken = true; this.sfx('free'); this.fx('goal', e.x, e.y - 50); this.hooks.on('goal', this.got); }
  stepShots(dt) {
    const h = this.hero;
    for (const s of this.shots) {
      s.life -= dt; if (s.g) s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.life <= 0) { s.gone = true; continue; }
      if (s.kind === 'wave') { const g = this.ground(s.x); if (g === Infinity) { s.gone = true; continue; } s.y = g; this.fx('wave', s.x, g); if (Math.abs(s.x - h.x) < 34 && h.y > g - 42) this.damage(s.x); continue; }
      if (s.y > this.ground(s.x) - (s.kind === 'jar' ? 40 : 4)) { s.gone = true; if (s.kind === 'jar') { this.fx('glass', s.x, s.y); this.sfx('smash'); this.bang(5); } else this.fx(s.own ? 'splat' : s.kind === 'amla' ? 'juice' : 'dark', s.x, s.y); continue; }
      if (s.own) {
        for (const e of this.ents) if (e.foe && !e.dead && Math.abs(e.x - s.x) < e.w + s.r && Math.abs(e.y - e.h / 2 - s.y) < e.h / 2 + s.r) { this.hit(e, s.back ? 3 : 1, Math.sign(s.vx)); s.gone = true; break; }
        for (const e of this.ents) if (!s.gone && e.kind === 'bunch' && !e.used && Math.abs(e.x - s.x) < 40 + s.r && Math.abs(e.y + 40 - s.y) < 44) { this.shakeBunch(e, Math.sign(s.vx)); s.gone = true; }
        const b = this.boss; if (!s.gone && b && b.hp > 0 && Math.abs(b.x - s.x) < b.w + s.r && Math.abs(b.y - b.h / 2 - s.y) < b.h / 2 + s.r) { if (s.back) b.safe = false; this.hitBoss(s.back ? 3 : 0.5); s.gone = true; }
        for (const q of this.blocks) if (!s.gone && !q.gone && Math.abs(q.x - s.x) < BLOCK + s.r && Math.abs(q.y - s.y) < BLOCK + s.r) { s.gone = true; if (q.kind === 'crate') this.breakBlock(q); else if (!q.used) this.useBlock(q); }
        if (s.gone) this.fx('splat', s.x, s.y);
      } else if (Math.abs(s.x - h.x) < HW + s.r - 4 && s.y > h.y - HH - s.r + 6 && s.y < h.y + s.r - 4) { if (this.damage(s.x)) { s.gone = true; this.fx('dark', s.x, s.y); } }
    }
    this.shots = this.shots.filter(s => !s.gone);
  }

  // --- everything placed in the stage
  stepEnt(e, dt) {
    const h = this.hero, dx = h.x - e.x, ax = Math.abs(dx), cy = h.y - 62; e.t += dt; if (e.flash) e.flash = Math.max(0, e.flash - dt * 7);
    const touch = (w, y0, y1) => ax < w + HW && h.y > y0 && h.y - HH < y1;
    switch (e.kind) {
      case 'jar': case 'thorn': case 'cannon': {
        const mad = ax < 330 && Math.abs(h.y - e.y) < 170; e.mad = mad;
        if (e.kind === 'cannon') { e.dir = Math.sign(dx) || 1; e.vx = (e.vx || 0) * (1 - 6 * dt); if (ax < 760) { e.fire = (e.fire || 1) - dt; if (e.fire < 0) { e.fire = 2.3; const a = Math.atan2(cy - (e.y - 70), dx); this.shots.push({ kind: 'orb', x: e.x + e.dir * 50, y: e.y - 74, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, r: 20, life: 3.2, from: e }); this.sfx('cast'); } } }
        else { if (mad) e.dir = Math.sign(dx) || e.dir; else if (Math.abs(e.x - e.x0) > 120) e.dir = Math.sign(e.x0 - e.x); const want = e.dir * (mad ? 150 : 65); e.vx = near(e.vx || 0, want, 900 * dt); }
        const nx = e.x + e.vx * dt, g = this.ground(nx + Math.sign(e.vx) * 34); if (Math.abs(g - e.y) < 34 && !this.blocks.some(b => !b.gone && Math.abs(b.x - nx) < 62 && b.y > e.y - 80)) e.x = nx; else { e.dir *= -1; e.vx = 0; }
        const gy = this.ground(e.x); if (gy < Infinity) e.y = gy; this.bump(e, touch(e.w - 6, e.y - e.h, e.y)); break;
      }
      case 'wasp': case 'bat': {
        if (e.st === 'dive') { if (e.kind === 'bat') e.vy -= 760 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.t > (e.kind === 'bat' ? 1.05 : 0.75)) { e.st = 'back'; e.t = 0; } }
        else if (e.st === 'aim') { e.dir = Math.sign(dx) || 1; if (e.t > 0.45) { const a = Math.atan2(cy + 10 - e.y, dx); e.vx = Math.cos(a) * 470; e.vy = Math.sin(a) * 470; e.st = 'dive'; e.t = 0; this.sfx('buzz'); } }
        else { const s = Math.min(1, dt * 2.4), hx = e.x0 + Math.sin(e.t * 1.2) * 60, hy = e.y0 + Math.sin(e.t * 2.6) * 20; if (e.minion) { e.x0 += clamp(dx, -120, 120) * dt; } e.x += (hx - e.x) * s; e.y += (hy - e.y) * s; e.dir = Math.sign(dx) || 1; if (ax < 380 && Math.abs(cy - e.y) < 330 && e.t > 1.5) { e.st = 'aim'; e.t = 0; } }
        this.bump(e, touch(e.w - 6, e.y - e.h, e.y)); break;
      }
      case 'bear': case 'ram': case 'boar': {
        const [see, warn, speed, run, rest] = BEAST[e.kind], near2 = Math.abs(h.y - e.y) < 190, go = st => { e.st = st; e.t = 0; }; let want = 0;
        if (e.st === 'walk') { if (Math.abs(e.x - e.x0) > 130) e.dir = Math.sign(e.x0 - e.x); want = e.dir * 58; if (ax < see && near2 && e.t > 0.6 && !this.done) { e.dir = Math.sign(dx) || e.dir; go('warn'); this.sfx(e.kind === 'bear' ? 'roar' : 'cast'); if (e.kind === 'bear') this.bang(4); } }
        else if (e.st === 'warn') { if (e.t < warn * 0.7) e.dir = Math.sign(dx) || e.dir; if (e.t > warn) { go(e.kind === 'bear' && ax < 165 ? 'swipe' : 'charge'); if (e.st === 'swipe') this.sfx('punch'); } }
        else if (e.st === 'swipe') { if (e.t > 0.12 && e.t < 0.3 && dx * e.dir > -20 && ax < 150 && h.y > e.y - 150) this.damage(e.x); if (e.t > 0.42) go('tired'); }
        else if (e.st === 'charge') { want = e.dir * speed; e.dust = (e.dust || 0) + dt; if (e.dust > 0.07) { e.dust = 0; this.fx('dust', e.x - e.dir * e.w * 0.7, e.y, 2); } if (e.t > run) go('tired'); }
        else if (e.t > rest) go('walk');
        e.vx = near(e.vx || 0, want, (e.st === 'charge' ? 1800 : 1100) * dt); const nx = e.x + e.vx * dt, g = this.ground(nx + Math.sign(e.vx) * (e.w - 12)); for (const b of this.blocks) if (!b.gone && b.kind === 'crate' && e.st === 'charge' && Math.abs(b.x - nx) < e.w + BLOCK && b.y > e.y - 130) this.breakBlock(b);
        if (Math.abs(g - e.y) < 40) e.x = nx; else { e.vx = 0; if (e.st === 'charge') go('tired'); else e.dir *= -1; }
        const gy = this.ground(e.x); if (gy < Infinity) e.y = gy; this.bump(e, e.st !== 'swipe' && touch(e.w - 12, e.y - e.h, e.y)); break;
      }
      case 'langur': {
        e.dir = Math.sign(dx) || 1; if (ax < 680 && !this.done) { e.fire = (e.fire ?? 1) - dt; e.st = e.fire < 0.5 ? 'aim' : e.fire > 1.9 ? 'thrown' : 'sit'; if (e.fire < 0) { e.fire = 2.2; const T = 0.85, sy = e.y - 100; this.shots.push({ kind: 'amla', x: e.x + e.dir * 24, y: sy, vx: clamp(dx / T, -640, 640), vy: (cy - sy - 0.5 * 900 * T * T) / T, g: 900, r: 17, life: 2.4, from: e }); this.sfx('blast'); } } else e.st = 'sit';
        e.vx = (e.vx || 0) * (1 - 6 * dt); this.bump(e, touch(e.w - 6, e.y - e.h, e.y)); break;
      }
      case 'bunch': { e.sw = (e.sw || 0) * (1 - 1.6 * dt); if (e.used) break; const by = e.y + 40; if (ax < 58 && h.y - HH < by + 34 && h.y > by - 40) this.shakeBunch(e, Math.sign(-dx) || 1); break; }
      case 'nest': { const n = this.ents.filter(q => q.nest === e && !q.dead).length; if (ax < 620 && n < 2 && (e.spawn = (e.spawn || 2) - dt) < 0) { e.spawn = 4.2; const j = { kind: 'jar', x: e.x + Math.sign(dx) * 70, y: e.y, nest: e }; if (this.ground(j.x) < Infinity) { this.arm(j); this.ents.push(j); this.fx('dark', j.x, j.y - 50); } } if (touch(e.w - 26, e.y - e.h + 8, e.y)) this.damage(e.x); break; }
      case 'saw': e.x = e.x0 + (e.dx || 0) * Math.sin(this.t / (e.per || 2.6) * Math.PI * 2 * 0.5); e.y = e.y0 + (e.dy || 0) * Math.sin(this.t / 3 * Math.PI); if ((h.x - e.x) ** 2 + (clamp(e.y, h.y - HH + 8, h.y) - e.y) ** 2 < 62 ** 2) this.damage(e.x); break;
      case 'spike': if (touch(30, e.y - 30, e.y)) this.damage(e.x - h.face); break;
      case 'crush': { const c = (this.t + e.x0 * 0.0023) % 3, floor = this.ground(e.x0) - 116; e.warn = c > 0.7 && c < 1.2; if (c < 1.2) e.y = e.y0; else if (c < 1.36) { e.y = e.y0 + (floor - e.y0) * ((c - 1.2) / 0.16) ** 2; e.hitG = false; } else if (c < 2) { e.y = floor; if (!e.hitG) { e.hitG = true; if (ax < 700) { this.bang(8); this.sfx('slam'); } this.fx('dust', e.x, floor + 116, 12); } } else e.y = floor + (e.y0 - floor) * (c - 2); if (c > 1.2 && c < 2.1 && touch(50, e.y - 100, e.y + 116)) this.damage(e.x); break; }
      case 'geyser': { const c = (this.t / 3.1 + (e.ph || 0)) % 1, H = e.tall ? 520 : 330; e.warn = c < 0.28; e.up = c < 0.28 ? 0 : c < 0.36 ? (c - 0.28) / 0.08 : c < 0.66 ? 1 : c < 0.76 ? 1 - (c - 0.66) / 0.1 : 0; e.top = e.y - H * e.up; if (e.up > 0.1) { if (!e.loud) { e.loud = true; if (ax < 700) this.sfx('geyser'); } if (touch(26, e.top + 12, e.y + 60)) this.damage(e.x); } else e.loud = false; break; }
      case 'spring': e.sq = Math.max(0, (e.sq || 0) - dt * 3); if (ax < 62 && h.vy >= 0 && Math.abs(h.y - (e.y - 10)) < 40 && !(e.sq > 0.4)) { h.vy = -1500; h.y = e.y - 40; h.on = false; h.plat = null; h.coy = 0; h.jumps = 0; h.hover = 0; h.slam = false; h.cut = false; e.sq = 1; this.sfx('spring'); this.fx('petals', e.x, e.y - 40); } break;
      case 'bee': if (e.taken) break; e.y = e.y0 + Math.sin(e.t * 2) * 8; if ((dx) ** 2 + (cy - e.y) ** 2 < 92 ** 2) { this.goal(e); e.free = 0.01; this.sfx('pop'); this.fx('bubble', e.x, e.y); } break;
      case 'fruit': if ((dx) ** 2 + (cy - e.y) ** 2 < 80 ** 2) { this.goal(e); e.gone = true; } break;
      case 'ring': if (!e.taken && ax < 40 && Math.abs(cy - e.y) < 96) { this.goal(e); e.pop = 0.01; } if (e.pop) e.pop += dt; break;
      case 'lamp': if (!e.taken && ax < 60 && h.y > e.y - 170 && h.y < e.y + 60) { this.goal(e); e.lit = 0.01; } if (e.lit) e.lit = Math.min(1, e.lit + dt * 1.6); break;
      case 'gem': if ((dx) ** 2 + (cy - e.y) ** 2 < 82 ** 2) { e.gone = true; this.gems++; this.sfx('gem'); this.fx('gem', e.x, e.y); this.hooks.on('gem', this.gems); } break;
      case 'heart': if (ax < 52 && Math.abs(cy - e.y) < 90 && e.t > 0.3) { e.gone = true; h.hp = Math.min(4, h.hp + 1); this.sfx('power'); this.fx('power', e.x, e.y, 'heart'); this.hooks.on('hp'); } break;
      case 'orb': if (ax < 56 && Math.abs(cy - e.y) < 96 && e.t > 0.3) { e.gone = true; this.give(e.power); } break;
      case 'check': if (!e.on && h.x > e.x - 30 && ax < 400) { e.on = 0.01; if (e.x > this.check.x) this.check = { x: e.x, y: this.ground(e.x) }; this.sfx('check'); this.fx('gem', e.x, e.y - 150); this.hooks.say('Checkpoint!'); this.hooks.on('check', this.ents.filter(q => q.kind === 'check' && q.x < e.x).length); } if (e.on) e.on = Math.min(1, e.on + dt * 2); break;
      case 'rollstart': if (!e.used && h.x > e.x && h.x < e.x + 300) { e.used = true; this.ball = { x: e.x - 760, y: this.ground(e.x) - 520, vy: 0, r: 104, rot: 0 }; this.sfx('slam'); this.bang(14); this.hooks.say('RUN! A great ball of earth is rolling down!'); } break;
    }
  }
  stepCalm(e, dt) { // set free: off into the trees
    e.calm += dt; e.t += dt; if (e.kind === 'bat') { e.x += e.dir * 210 * dt; e.y -= 190 * dt; } else { e.x += e.dir * Math.min(1, e.calm * 1.6) * 330 * dt; const g = this.ground(e.x); e.vy += 2200 * dt; e.y += e.vy * dt; if (g < Infinity && e.y > g) { e.y = g; e.vy = e.kind === 'langur' ? -430 : 0; } }
    if (e.calm > 2.2) e.gone = true;
  }
  shakeBunch(e, dir) { e.used = true; e.sw = dir; this.sfx('leaf'); this.sfx('drop'); this.fx('leaves', e.x, e.y + 30, 8); this.spill(e.x, e.y + 50, 4); }
  bump(e, touching) { const h = this.hero; if (!touching) return; if (h.vy > 60 && h.y < e.y - e.h * 0.4 && e.kind !== 'thorn') { h.vy = -640; h.jumps = 0; h.hover = 0; h.slam = false; h.cut = false; h.on = false; this.hit(e, e.kind === 'cannon' ? 1 : 2, h.face); this.sfx('stomp'); } else if (h.dash <= 0) this.damage(e.x); }
  stepBall(dt) {
    const n = this.ball, h = this.hero, d = h.x - n.x, v = d > 700 ? 560 : d > 420 ? 418 : 372; n.x += v * dt; n.rot += v * dt / n.r; n.vy += 2200 * dt; n.y += n.vy * dt; const g = this.ground(n.x) - n.r + 8; if (n.y > g) { if (n.vy > 500) { this.bang(8); this.sfx('slam'); this.fx('dust', n.x, g + n.r, 10); } n.y = g; n.vy = 0; } else if (g === Infinity && n.y > (this.safe.y - 40)) n.vy = -420;
    this.shake = Math.max(this.shake, d < 600 ? 4 : 2); this.fx('roll', n.x - 40, n.y + n.r);
    for (const b of this.blocks) if (!b.gone && Math.abs(b.x - n.x) < n.r && b.kind === 'crate') this.breakBlock(b); for (const e of this.ents) if (e.foe && !e.dead && Math.abs(e.x - n.x) < n.r) this.hit(e, 9, 1);
    if (Math.hypot(h.x - n.x, h.y - 60 - n.y) < n.r + 34) { if (this.damage(n.x - 40)) { n.x -= 460; n.y -= 200; } }
    const end = this.ents.find(e => e.kind === 'rollstop'); if (end && n.x > end.x) { this.ball = null; this.fx('boom', n.x, n.y); this.sfx('smash'); this.bang(16); this.spill(n.x - 60, n.y, 10); }
  }
  // --- the goal gate
  stepGate(dt) {
    const h = this.hero; if (this.done || Math.abs(h.x - this.gate) > 46 || h.y < this.ground(this.gate) - 160) { if (!this.done) this.waitT = 0; return; }
    if (this.got >= this.info.need) { this.done = 0.01; h.power = null; h.vx = 0; this.sfx('win'); this.fx('goal', this.gate, h.y - 140); this.hooks.on('clear'); return; }
    if (!this.waitT) this.hooks.on('missing', this.info.need - this.got); this.waitT = (this.waitT || 0) + dt;
    if (this.waitT > 1.8) { this.waitT = 0; this.ferry = 0.01; this.carry(); }
  }
  // a bee carries him to the last goal he missed, and that spot is where he starts again if he falls
  carry() {
    const left = this.todo().sort((a, b) => b.x - a.x)[0]; if (!left) return; let best = null; for (const s of this.segs) { const x = clamp(left.x - 160, s.x0 + 60, s.x1 - 60), d = Math.abs(x - left.x + 160); if (s.x1 - s.x0 > 130 && (!best || d < best.d)) best = { d, x }; }
    this.check = { x: best.x, y: this.ground(best.x) }; this.place(this.check);
  }
  // once he has been carried back, the bee also takes him on to the next one, and to the gate at the end
  stepFerry(dt) {
    if (!this.ferry || this.done) return; const all = this.got >= this.info.need, h = this.hero, close = !all && this.todo().some(e => Math.abs(e.x - h.x) < 900); if (close) { this.ferry = 0.01; return; }
    if (this.ferry < 0.02) this.hooks.on('ferry', all ? 0 : 1); this.ferry += dt; if (this.ferry < 1.6) return; this.ferry = all ? 0 : 0.01;
    if (all) { this.check = { x: this.gate - 230, y: this.ground(this.gate - 230) }; this.place(this.check); } else this.carry();
  }
}
