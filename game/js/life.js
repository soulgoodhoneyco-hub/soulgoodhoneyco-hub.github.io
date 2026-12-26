// Living things that react: every tuft and flower is a little spring pushed by the wind and by whoever walks through it. Butterflies and birds scatter.
import { sprite } from './art.js';
const TAU = Math.PI * 2, hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export class Meadow {
  constructor(view) { this.v = view; this.plants = []; this.flies = []; this.birds = []; }
  enter(w) {
    this.plants = []; this.flies = []; this.birds = []; const clear = w.ents.filter(e => ['spike', 'spring', 'check', 'lamp', 'geyser'].includes(e.kind)).map(e => e.x);
    for (const s of w.segs) for (let x = s.x0 + 12; x < s.x1 - 10; x += 13 + hash(x) * 20) {
      if (clear.some(c => Math.abs(c - x) < 52) || Math.abs(x - w.gate) < 70) continue; const a = hash(x * 3), wild = 0.5 + 0.5 * Math.sin(x * 0.004 + s.x0), front = hash(x * 5) < 0.36, flower = a > 0.97 - wild * 0.24, fern = !flower && !front && a < 0.035;
      this.plants.push({ x, y: w.ground(x) + (front ? 9 : 3), k: fern ? 'fern' : flower ? 'flower' + (hash(x * 7) * 5 | 0) : 'tuft' + (hash(x * 7) * 5 | 0), s: (flower ? 0.85 : fern ? 0.8 : 0.95) * (0.7 + hash(x * 11) * 0.55) * (front ? 0.62 : 1), flip: hash(x * 13) < 0.5, ph: hash(x * 17) * 6, soft: flower ? 1.25 : fern ? 0.6 : 1, front, b: 0, vb: 0 });
    }
    this.plants.sort((a, b) => a.x - b.x); const P = this.v.th.petal; for (const p of this.plants) { const q = hash(p.x * 19); if (p.k[1] === 'l' && q < 0.22) this.flies.push({ hx: p.x, hy: p.y - 74, x: p.x, y: p.y - 74, ph: q * 90, col: P[(q * 100 | 0) % 3], away: 0 }); }
    for (const s of w.segs) for (let x = s.x0 + 260; x < s.x1 - 120; x += 1100 + hash(x) * 900) if (hash(x * 23) < 0.7) for (let i = 0; i < 3; i++) this.birds.push({ x: x + i * 34 + hash(x + i) * 14, y: w.ground(x + i * 34), st: 0, t: hash(x + i) * 5, face: hash(x * 3 + i) < 0.5 ? -1 : 1, s: 0.85 + hash(i + x) * 0.3 });
  }
  gust(x, t) { return Math.max(0, 0.45 + 0.4 * Math.sin(t * 0.9 - x * 0.0032) + 0.3 * Math.sin(t * 0.37 - x * 0.0011 + 2)); } // waves of wind crossing the field
  feel(kind, x, y, v) { // blows and landings press the grass flat for a moment
    const f = kind === 'slam' ? [330, 17] : kind === 'boom' ? [280, 14] : kind === 'dust' && v > 5 ? [110, 6] : kind === 'puff' && v > 6 ? [120, 5] : null; if (!f) return;
    for (const p of this.plants) { const d = p.x - x; if (Math.abs(d) < f[0] && Math.abs(p.y - y) < 160) p.vb += Math.sign(d || 1) * f[1] * (1 - Math.abs(d) / f[0]); } if (kind === 'slam') { for (const q of this.v.trees) if (Math.abs(q.x - x) < 360) { q.hit = 1; this.v.fx('leaves', q.x, this.v.w.ground(q.x) - 230 * q.s, 9); } this.scare(x, 520); }
  }
  scare(x, r) { for (const b of this.birds) if (!b.st && Math.abs(b.x - x) < r) { b.st = 1; b.t = -Math.random() * 0.25; b.dir = Math.sign(b.x - x) || 1; } }
  range(L, R) { const p = this.plants; let a = 0, b = p.length; while (a < b) { const m = (a + b) >> 1; if (p[m].x < L) a = m + 1; else b = m; } let e = a; while (e < p.length && p[e].x < R) e++; return [a, e]; }
  step(w, dt, t) {
    const v = this.v, h = w.hero, [a, b] = this.range(v.L - 60, v.L + v.W + 60); this.a = a; this.b = b; const push = [[h.x, h.y, h.vx, 54]]; for (const e of w.ents) if (e.foe && !e.dead && e.h < 130 && Math.abs(e.x - h.x) < v.W) push.push([e.x, e.y, e.vx || 0, 48]); if (w.ball) push.push([w.ball.x, w.ball.y + w.ball.r, 500, 130]); if (w.boss) push.push([w.boss.x, w.boss.y, w.boss.vx || 0, w.boss.w + 40]);
    for (let i = a; i < b; i++) { const p = this.plants[i]; let want = 0; for (const [x, y, vx, r] of push) { const d = p.x - x; if (Math.abs(d) < r && y > p.y - 60 && y < p.y + 40) { const k = 1 - Math.abs(d) / r; want += (Math.sign(d || 1) * 0.75 + Math.max(-0.5, Math.min(0.5, vx * 0.0012))) * k; } } p.vb += ((want - p.b) * 120 - p.vb * 7.5) * dt; p.b = Math.max(-1.3, Math.min(1.3, p.b + p.vb * dt)); }
    this.scare(h.x, 210);
  }
  draw(c, w, t, front) {
    for (let i = this.a; i < this.b; i++) { const p = this.plants[i]; if (p.front !== front) continue; const g = this.gust(p.x, t), wind = (0.05 + g * 0.2 + Math.sin(t * 2.6 + p.ph) * (0.035 + g * 0.045)) * p.soft, k = wind + p.b; sprite(c, this.v.id, p.k, p.x, p.y, { s: p.s, flip: p.flip, skew: -k, sy: 1 - Math.min(0.55, k * k * 0.42) }); }
    if (front) { this.butterflies(c, w, t); return; } this.flock(c, w, t);
  }
  butterflies(c, w, t) {
    const v = this.v, h = w.hero; for (const f of this.flies) { if (f.x < v.L - 200 || f.x > v.L + v.W + 200) continue; const d = Math.hypot(f.x - h.x, f.y - h.y + 60); if (d < 120) f.away = 1; f.away = Math.max(0, f.away - 0.006); const r = 34 + f.away * 90, tx = f.hx + Math.sin(t * 0.9 + f.ph) * r + Math.sin(t * 2.3 + f.ph * 2) * 14, ty = f.hy - f.away * 130 + Math.sin(t * 1.7 + f.ph * 3) * 20; const px = f.x; f.x += (tx - f.x) * 0.05; f.y += (ty - f.y) * 0.05;
      const open = 0.25 + 0.75 * Math.abs(Math.sin((f.beat = (f.beat || f.ph) + 0.17 + f.away * 0.15))), dir = f.x > px ? 1 : -1; c.save(); c.translate(f.x, f.y); c.scale(dir * 0.85, 0.85); c.rotate(-0.25 + Math.sin(t * 3 + f.ph) * 0.12);
      for (const far of [true, false]) { c.save(); c.transform(1, 0, far ? 0.35 : -0.2, -open, 0, 0); c.beginPath(); c.moveTo(2, 0); c.bezierCurveTo(4, 12, 14, 24, 19, 19); c.bezierCurveTo(22, 12, 10, 3, 2, 0); c.moveTo(1, 0); c.bezierCurveTo(-14, 2, -19, 10, -13, 15); c.bezierCurveTo(-7, 19, -1, 9, 1, 0); c.fillStyle = f.col; c.fill(); if (far) { c.fillStyle = 'rgba(40,10,50,.35)'; c.fill(); } c.strokeStyle = '#2a1620'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(16, 17, 1.6, 0, TAU); c.arc(-12, 12, 1.4, 0, TAU); c.fill(); c.restore(); }
      c.strokeStyle = '#2a1a14'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-7, 1); c.lineTo(6, -1); c.stroke(); c.lineWidth = 0.8; c.beginPath(); c.moveTo(6, -1); c.lineTo(12, -7); c.moveTo(6, -1); c.lineTo(13, -4); c.stroke(); c.restore(); }
  }
  flock(c, w, t) { // small birds pecking in the grass
    const v = this.v; for (const b of this.birds) { b.t += 1 / 60; if (b.st === 1 && b.t > 0) { b.x += b.dir * (190 + b.t * 130) / 60; b.y -= (150 + b.t * 170) / 60; b.face = b.dir; if (b.t > 4) b.st = 2; } if (b.st === 2 || b.x < v.L - 60 || b.x > v.L + v.W + 60) continue; const fly = b.st && b.t > 0, peck = !b.st && Math.sin(b.t * 1.3) > 0.55 ? Math.abs(Math.sin(b.t * 9)) : 0;
      c.save(); c.translate(b.x, b.y - (fly ? 0 : 9)); c.scale(b.face * b.s, b.s); c.rotate(fly ? -0.3 : peck * 0.75); if (!fly) { c.strokeStyle = '#7a4a24'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-1, 4); c.lineTo(-2, 10); c.moveTo(2, 4); c.lineTo(2, 10); c.stroke(); } const g = c.createLinearGradient(0, -9, 0, 7); g.addColorStop(0, '#3f77c8'); g.addColorStop(0.55, '#5b98e4'); g.addColorStop(0.62, '#ffb35a'); g.addColorStop(1, '#ffe6c4'); c.fillStyle = g; c.beginPath(); c.moveTo(-19, -4); c.lineTo(-8, -3); c.bezierCurveTo(-4, -10, 3, -8, 5, -10); c.bezierCurveTo(8, -15, 15, -12, 14, -7); c.lineTo(19, -5); c.lineTo(13, -4); c.bezierCurveTo(11, 5, 2, 8, -5, 4); c.lineTo(-18, 0); c.closePath(); c.fill(); c.fillStyle = '#15120f'; c.beginPath(); c.arc(11, -8.5, 1.4, 0, TAU); c.fill(); const wg = fly ? Math.sin(b.t * 34) : 0; c.fillStyle = '#2c5da8'; c.beginPath(); if (fly) { c.moveTo(4, -3); c.quadraticCurveTo(-4, -26 * wg - 4, -15, -22 * wg); c.quadraticCurveTo(-9, -2, -6, -1); } else { c.ellipse(-3, -2, 9, 4, 0.15, 0, TAU); } c.fill(); c.restore(); }
  }
}
