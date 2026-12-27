// Paints the world: layered scenery, ground, characters, light and particles.
import { sprite, standout, glow, ball, IMG } from './art.js';
import { THEMES, HONEYS } from './stages.js';
import { Backdrop } from './bg.js?v=6';
import { Meadow } from './life.js';
import { Rays } from './light.js?v=6';
import { Film } from './film.js?v=6';
const TAU = Math.PI * 2, mod = (a, b) => ((a % b) + b) % b, lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const BACK = 1.13; // the camera stands this much further back from the action; the scenery behind is scaled up by the same amount, so only the characters and objects look smaller
// Every layer of land, furthest first: picture, how fast it passes, width, where its foot stands, how much it lifts with the camera.
const LAYERS = [['_peak', 0.035, 2300, -20, 0.2], ['_far', 0.08, 2050, 60, 0.35], ['_mid', 0.2, 2048, 90, 0.7], ['_deep', 0.3, 2048, 120, 0.9], ['_near', 0.42, 2100, 150, 1.15]];
const POWER = { fire: ['255,170,20', '#ffd23a', '#ff7a00'], jet: ['110,240,90', '#b8ff6a', '#1f9a2a'], shield: ['80,170,255', '#9fdcff', '#1550d0'], heart: ['255,60,70', '#ff8a90', '#d51f2d'] };

// A faint vignette and film grain over the finished picture.
function finishLayer(over) {
  const grade = document.createElement('div'), grain = document.createElement('div'), q = document.createElement('canvas'), d = q.getContext('2d'); q.width = q.height = 128;
  const img = d.createImageData(128, 128); for (let p = 0; p < img.data.length; p += 4) { img.data[p] = img.data[p + 1] = img.data[p + 2] = Math.random() * 255; img.data[p + 3] = 255; } d.putImageData(img, 0, 0);
  grade.id = 'grade'; grain.id = 'grain'; grade.setAttribute('aria-hidden', 'true'); grain.style.backgroundImage = `url(${q.toDataURL()})`; grade.append(grain); over.after(grade);
}

// A cloud of dust or smoke with some body to it: many soft lumps, lit from the upper left. Two shapes for each colour, made once.
const clouds = {};
function smoke(col) {
  return clouds[col] ||= [3, 11].map(seed => {
    const q = document.createElement('canvas'), d = q.getContext('2d'); q.width = q.height = 96; const rgb = col.split(',').map(Number), n = i => hash(seed * 31 + i);
    for (let i = 0; i < 26; i++) { const a = n(i) * TAU, m = Math.sqrt(n(i + 50)) * 27, x = 48 + Math.cos(a) * m, y = 48 + Math.sin(a) * m, s = 9 + n(i + 90) * 11, k = 0.62 + 0.38 * (1 - (x + y) / 150), tone = f => rgb.map(v => v * Math.min(1, f) | 0).join(), l = d.createRadialGradient(x - s * 0.25, y - s * 0.3, 0, x, y, s); l.addColorStop(0, `rgba(${tone(k + 0.12)},.34)`); l.addColorStop(1, `rgba(${tone(k)},0)`); d.fillStyle = l; d.fillRect(x - s, y - s, s * 2, s * 2); }
    return q;
  });
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class View {
  constructor(canvas) { this.cv = canvas; this.far = new Backdrop(canvas); this.c = canvas.getContext('2d', { alpha: this.far.ok }); this.rays = new Rays(canvas); this.film = new Film(this.far); this.cine = 0; this.far.cv.addEventListener('webglcontextlost', () => { this.film.ok = false; this.setCine(0); }); this.life = new Meadow(this); finishLayer(canvas); this.parts = []; this.cam = { x: 0, y: 0, look: 0 }; this.time = 0; this.slow = 0; this.quality = 1; this.size(); }
  // The cinematic picture: 0 off, 1 lighter, 2 full. The ordinary drawing then goes to film.js to be lit instead of straight to the screen.
  setCine(n) { if (n && !(this.far.ok && this.film.build())) n = 0; const was = !!this.cine; this.cine = n; document.documentElement.classList.toggle('cine', !!n); if (n && !was) this.rays.cv.hidden = true; if (this.w) this.film.enter(this.id, IMG[this.id + '_rock'], this.plants(), this.th); this.size(); return n; }
  get fine() { return this.cine ? (this.cine > 1 ? 0.7 : 0.55) : this.quality > 0.5 ? 0.8 : 0.5; } // the scenery behind is soft anyway, so slow computers paint it smaller
  size() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), cap = Math.sqrt((this.cine === 2 ? 2.1e6 : this.cine ? 1.05e6 : 2.3e6 * this.quality) / (w * h)), r = Math.min(dpr, Math.max(0.6, cap)); this.cv.width = Math.round(w * r); this.cv.height = Math.round(h * r);
    this.tall = h > w; let units = BACK * (this.tall ? 600 / this.cv.width : (h < 520 ? 540 : 620) / this.cv.height); units /= this.zoom || 1; this.k = 1 / units; this.W = this.cv.width * units; this.H = this.cv.height * units; this.line = this.tall ? 0.56 : h < 520 ? 0.72 : 0.755;
  }
  enter(w) { this.w = w; this.th = THEMES[w.id]; this.id = w.id; this.parts = []; const h = w.hero; this.cam = { x: h.x + 200, y: h.y, look: 0 }; this.scenery(w); this.life.enter(w); this.far.enter(w.id, LAYERS.map(l => l[0]).map(k => IMG[w.id + k]), this.th); const p = this.c.createPattern(IMG[w.id + '_rock'], 'repeat'); p.setTransform(new DOMMatrix().scale(0.62)); this.rock = p; this.pen = null; this.tilt = 0; if (this.cine) this.film.enter(w.id, IMG[w.id + '_rock'], this.plants(), this.th); this.was = null; }
  scenery(w) { // trees along the way, always in the same place
    const t = []; for (const s of w.segs) for (let x = s.x0 + 90; x < s.x1 - 70; x += this.th.trees[0] + hash(x) * this.th.trees[1]) { if (Math.abs(x - w.gate) < 330 || (w.arena && x > w.arena[0] && x < w.arena[1])) continue; t.push({ x, k: hash(x * 3) < 0.55 ? 'tree0' : 'tree1', s: 0.85 + hash(x * 7) * 0.5, flip: hash(x * 5) < 0.5, ph: hash(x) * 6 }); } this.trees = t.sort((a, b) => a.s - b.s); this.marks = []; const busy = w.ents.filter(e => ['spike', 'spring', 'check', 'lamp', 'crush', 'nest', 'geyser'].includes(e.kind)).map(e => e.x);
    for (const s of w.segs) for (let x = s.x0 + 170; x < s.x1 - 160; x += this.th.marks * (0.7 + hash(x) * 0.7)) if (!busy.some(b => Math.abs(b - x) < 190) && Math.abs(x - w.gate) > 380 && !(w.arena && x > w.arena[0] && x < w.arena[1]) && !w.blocks.some(b => Math.abs(b.x - x) < 170)) this.marks.push({ x, k: w.id === 'wild' || hash(x * 9) < 0.5 ? 'mark1' : 'mark0', s: 0.8 + hash(x * 4) * 0.25, flip: hash(x * 6) < 0.5 }); this.flags = []; for (let x = 620; x < w.W - 200; x += 1500) { const s = w.seg(x); if (s && x - s.x0 > 40 && s.x1 - x > 40 && Math.abs(x - w.gate) > 300) this.flags.push(x); }
  }
  // --- particles
  add(p) { if (this.parts.length < 420) this.parts.push({ vx: 0, vy: 0, g: 0, life: 0.6, age: 0, r: 5, rot: rnd(0, 6), vr: 0, drag: 0, ...p }); }
  burst(n, x, y, sp, o) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(0.35, 1) * sp; this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...o, life: (o.life || 0.6) * rnd(0.6, 1.2), r: (o.r || 5) * rnd(0.6, 1.3) }); } }
  fx(kind, x, y, v) {
    const P = this.th?.petal || ['#fff'], gold = { k: 'spark', col: '255,205,60' };
    this.life.feel(kind, x, y, v);
    switch (kind) {
      case 'spark': this.burst(v, x, y, 340, { ...gold, life: 0.4, r: 9 }); break;
      case 'hit': this.add({ k: 'star', x, y, life: 0.2, r: 70 * v }); this.burst(9, x, y, 640, { ...gold, life: 0.32, r: 11 }); this.add({ k: 'ring', x, y, life: 0.28, r: 95 * v, col: '255,240,180' }); break;
      case 'dust': for (let i = 0; i < v; i++) this.add({ k: 'puff', x: x + rnd(-14, 14), y: y - 4, vx: rnd(-110, 110), vy: rnd(-70, -10), life: rnd(0.3, 0.6), r: rnd(9, 20), col: '255,244,214' }); if (v > 4) this.burst(4, x, y - 4, 200, { k: 'petal', col: P[0], g: 500, life: 0.8, r: 7 }); break;
      case 'puff': this.burst(v, x, y, 160, { k: 'puff', col: '255,255,255', life: 0.45, r: 16 }); break;
      case 'ringpuff': this.add({ k: 'ring', x, y, life: 0.35, r: 80, col: '255,235,150' }); this.burst(7, x, y, 190, { k: 'puff', col: '255,250,225', life: 0.4, r: 14 }); break;
      case 'trail': { const h = this.w.hero; this.add({ k: 'ghost', x, y, life: 0.26, r: 1, face: h.face }); break; }
      case 'trail2': this.add({ k: 'puff', x, y: y - rnd(20, 160), life: 0.5, r: 34, col: '90,20,40' }); break;
      case 'slam': this.add({ k: 'ring', x, y, life: 0.45, r: 230, flat: true, col: '255,225,120' }); this.fx('dust', x, y, 16); this.burst(12, x, y - 10, 560, { k: 'shard', col: this.th.soil, g: 1500, life: 0.8, r: 10 }); break;
      case 'splat': this.burst(8, x, y, 300, { k: 'blob', col: '#ffb400', g: 1100, life: 0.5, r: 8 }); break;
      case 'splash': this.burst(20, x, y, 620, { k: 'blob', col: this.th.water[0], g: 1700, life: 0.9, r: 12 }); this.add({ k: 'ring', x, y, life: 0.5, r: 130, flat: true, col: '255,255,255' }); break;
      case 'glass': this.burst(13, x, y, 560, { k: 'shard', col: '#ff9a4a', g: 1500, life: 0.8, r: 12, vr: 9 }); this.burst(10, x, y, 380, { k: 'blob', col: '#ff5a1a', g: 1300, life: 0.7, r: 12 }); this.add({ k: 'ring', x, y, life: 0.3, r: 100, col: '255,190,90' }); break;
      case 'pop': this.burst(9, x, y, 380, { k: 'shard', col: '#d51f2d', g: 1200, life: 0.6, r: 8, vr: 9 }); this.burst(6, x, y, 160, { k: 'puff', col: '255,230,230', r: 18 }); break;
      case 'leaves': this.burst(v, x, y, 150, { k: 'leaf', col: this.th.leaf[Math.random() * 2 | 0], g: 60, life: 2.6, r: 8, vr: 2.5 }); break;
      case 'wood': this.burst(12, x, y, 480, { k: 'shard', col: '#b0622a', g: 1500, life: 0.8, r: 14, vr: 9 }); this.fx('puff', x, y, 5); break;
      case 'rubble': this.burst(12, x, y, 260, { k: 'shard', col: this.th.soil, g: 1500, life: 0.9, r: 15, vr: 6 }); break;
      case 'juice': this.burst(9, x, y, 320, { k: 'blob', col: '#cfe85a', g: 1100, life: 0.5, r: 8 }); break;
      case 'unspell': this.add({ k: 'ring', x, y: y + 40, life: 0.5, r: 130, col: '190,255,170' }); this.burst(14, x, y + 30, 260, { k: 'spark', col: '190,255,150', life: 0.9, r: 11 }); for (let i = 0; i < 3; i++) this.add({ k: 'heart', x: x + rnd(-30, 30), y: y + rnd(-10, 20), vy: -90 - i * 25, life: 1.3, r: 13 + i * 3 }); break;
      case 'dark': this.burst(12, x, y, 260, { k: 'puff', col: '70,10,50', life: 0.6, r: 24 }); this.burst(6, x, y, 330, { k: 'spark', col: '255,60,120', r: 9 }); break;
      case 'boom': this.add({ k: 'flash', x, y, life: 0.35, r: 260, col: '255,200,90' }); this.fx('glass', x, y); this.fx('dust', x, y, 10); break;
      case 'warp': case 'bubble': this.add({ k: 'ring', x, y, life: 0.4, r: 110, col: '190,240,255' }); this.burst(12, x, y, 300, { k: 'spark', col: '170,235,255', life: 0.5, r: 9 }); break;
      case 'power': { const p = POWER[v]; this.add({ k: 'flash', x, y, life: 0.5, r: 240, col: p[0] }); for (let i = 0; i < 3; i++) this.add({ k: 'ring', x, y, life: 0.4 + i * 0.13, r: 130 + i * 40, col: p[0] }); this.burst(18, x, y, 420, { k: 'spark', col: p[0], r: 12 }); break; }
      case 'gem': case 'goal': this.add({ k: 'flash', x, y, life: 0.45, r: 210, col: '255,225,120' }); this.burst(20, x, y, 460, { k: 'petal', col: P[0], g: 420, life: 1.2, r: 9, vr: 5 }); this.burst(10, x, y, 420, { ...gold, r: 12 }); break;
      case 'free': for (let i = 0; i < 16; i++) this.add({ k: 'bee', x: x + rnd(-60, 60), y: y + rnd(-60, 60), vx: rnd(-260, 260), vy: rnd(-420, -120), life: rnd(2, 3.4), r: rnd(0.5, 0.9) }); break;
      case 'petals': this.burst(18, x, y, 420, { k: 'petal', col: '#ff8fa8', g: 500, life: 1.1, r: 9, vr: 5 }); break;
      case 'wave': this.add({ k: 'puff', x, y: y - 8, vy: -90, life: 0.4, r: 20, col: '255,170,60' }); if (Math.random() < 0.5) this.add({ k: 'spark', x, y: y - 12, vx: rnd(-60, 60), vy: rnd(-300, -120), g: 700, life: 0.4, r: 10, col: '255,190,70' }); break;
      case 'roll': if (Math.random() < 0.6) this.fx('dust', x, y, 2); break;
    }
  }
  // --- one picture
  draw(w, dt, over = {}) {
    const c = this.c, h = w.hero, th = this.th; this.time += dt; const t = this.time; this.follow(w, dt, over);
    // the camera rolls with a blow and gives a little on a landing
    const sh = still ? 0 : w.shake, sx = sh * (Math.sin(t * 47) * 0.6 + Math.sin(t * 31 + 1.7) * 0.4), sy = sh * 0.7 * (Math.sin(t * 53 + 0.6) * 0.6 + Math.sin(t * 37 + 2.9) * 0.4); this.give = (this.give || 0) + ((still ? 0 : (h.land || 0) * 5) - (this.give || 0)) * Math.min(1, dt * 14); this.L = this.cam.x - this.W / 2 + sx; this.T = this.cam.y - this.H * this.line + sy - this.give; const L = this.L, T = this.T, R = L + this.W, B = T + this.H;
    c.setTransform(this.k, 0, 0, this.k, 0, 0); if (this.far.ok) c.clearRect(0, 0, this.W, this.H); this.sky(c, t); this.life.step(w, dt, t); c.setTransform(this.k, 0, 0, this.k, -L * this.k, -T * this.k);
    const see = (x, m = 200) => x > L - m && x < R + m;
    const wet = this.cine ? [] : w.gaps; for (const g of wet) if (g.x1 > L - 20 && g.x0 < R + 20) this.water(c, g, t, B, true);
    if (w.temple) sprite(c, 'boss', 'temple', w.temple, w.ground(w.temple) + 8, { s: 1.35 });
    for (const q of this.trees) if (see(q.x, 420)) { const y = w.ground(q.x); const g = this.life.gust(q.x, t); sprite(c, this.id, q.k, q.x, y + 14, { s: q.s, flip: q.flip, skew: -(0.012 + g * 0.034 + Math.sin(t * 2.3 + q.ph) * 0.007 + (q.hit || 0) * Math.sin(t * 10) * 0.03), sy: 1 + Math.sin(t * 1.7 + q.ph) * 0.006 }); q.hit = Math.max(0, (q.hit || 0) - dt * 2); if (Math.random() < dt * 0.22 * (0.4 + g)) this.add({ k: 'leaf', x: q.x + rnd(-110, 110) * q.s, y: y - rnd(180, 300) * q.s, vx: 30 + g * 60, vy: 20, g: 14, life: rnd(3, 5), r: rnd(5, 8), vr: rnd(-2, 2), col: th.leaf[hash(q.x) < 0.5 ? 0 : 1] }); }
    for (const m of this.marks) if (see(m.x, 260)) sprite(c, this.id, m.k, m.x, w.ground(m.x) + 10, { s: m.s, flip: m.flip });
    for (const x of this.flags) if (see(x)) this.flag(c, x, w.ground(x), t);
    this.gate(c, w, t, false);
    for (const s of w.segs) if (s.x1 > L - 20 && s.x0 < R + 20) this.land(c, w, s, L, R, B);
    for (const p of w.plats) if (see(p.x) && !p.gone) this.plat(c, p, t);
    for (const s of w.segs) if (s.x1 > L - 20 && s.x0 < R + 20) this.turf(c, s, L, R);
    for (const q of this.trees) if (see(q.x, 420)) this.shade(c, q.x, w.ground(q.x), 95 * q.s, 0.24);
    for (const m of this.marks) if (see(m.x, 260)) this.shade(c, m.x, w.ground(m.x) + 4, 105 * m.s, 0.3);
    this.life.draw(c, w, t, false);
    for (const b of w.blocks) if (!b.gone && see(b.x)) { const y = b.y - Math.sin(b.bump * Math.PI) * 16; sprite(c, 'props', b.kind === 'crate' ? 'p_crate' : b.used ? 'p_combx' : 'p_comb', b.x, y); if (b.kind !== 'crate' && !b.used) glow(c, b.x, y, 62, '255,226,150', 0.06 + 0.05 * Math.sin(t * 3 + b.x)); }
    for (const e of w.ents) if (see(e.x, 300)) this.ent(c, w, e, t);
    for (const d of w.drops) if (see(d.x, 40)) { const y = d.y + (d.loose ? 0 : Math.sin(t * 3 + d.x * 0.02) * 4); sprite(c, 'props', 'p_drop', d.x, y, { sx: d.loose ? 1 : 0.55 + 0.45 * Math.abs(Math.cos(t * 2 + d.x * 0.01)) }); glow(c, d.x, y, 26, '255,205,90', 0.14); }
    if (w.boss) this.boss(c, w, w.boss, t);
    if (w.ball) { const n = w.ball; this.shade(c, n.x, w.ground(n.x), 100); sprite(c, 'props', 'p_nut', n.x, n.y, { s: n.r / 54, rot: n.rot }); }
    for (const s of w.shots) this.shot(c, s, t);
    this.gate(c, w, t, true); if (!over.hideHero) this.hero(c, w, h, t, dt); this.life.draw(c, w, t, true);
    for (const g of wet) if (g.x1 > L - 20 && g.x0 < R + 20) this.water(c, g, t, B, false);
    this.particles(c, dt, t); this.light(c, t);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    if (!this.cine) this.foreground(c); this.canopy(c, w, t); if (this.far.ok && !this.cine) this.rays.frame(this.cv, [0.24, Math.min(this.H / BACK * 0.2, 190) * BACK / this.H], this.lights(w, t), this.quality, [this.L * this.k, this.T * this.k]); this.ambient(c, dt, t); if (!over.hideHero && !w.boss && over.x === undefined) this.guide(c, w, t); if (this.cine) this.develop(w, dt, t); else if (h.hurt > 0) { c.fillStyle = `rgba(255,30,30,${h.hurt * 0.7})`; c.fillRect(0, 0, this.W, this.H); }
  }
  develop(w, dt, t) { // hand the finished drawing over to be lit
    const h = w.hero, W = this.W, H = this.H, L = this.L, T = this.T, was = this.was || this.cam, f = dt > 0.004 ? 1 / dt : 0, vx = (this.cam.x - was.x) * f, vy = (this.cam.y - was.y) * f, v = Math.hypot(vx, vy); this.was = { x: this.cam.x, y: this.cam.y };
    const s = Math.min(1, Math.max(0, (v - 520) / 700)) * 0.011, k = this.H < 560 * BACK ? 0.6 : 0.85, w2 = 2200 * k; // running stays sharp; only dashes, dives and boosters smear
    this.film.frame(this.cv, { view: [W, H], corner: [L, T], sun: [0.24, Math.min(H / BACK * 0.2, 190) * BACK / H], t, me: [h.x, h.y - 60], blur: v > 1 && v < 6000 ? [vx * s / W, vy * s / H] : [0, 0], hurt: h.hurt > 0 ? h.hurt * 0.55 : 0, rays: this.cine > 1 ? 640 : 420, lit: this.rays.on, lamps: this.lights(w, t), shine: this.shiny(w), ground: x => w.ground(x), pools: w.gaps.filter(g => g.x1 > L && g.x0 < L + W).map(g => [g.x0, g.x1, g.y]), front: [mod(this.cam.x * 1.35, w2), w2, 190 * k] });
  }
  shiny(w) { // the few things made of metal, glass or honey: middle, radius, how glossy
    const h = w.hero, out = [[h.x, h.y - 62, 84, 0.75]], see = x => x > this.L - 120 && x < this.L + this.W + 120, b = w.boss; if (b) out.push([b.x, b.y - b.h / 2, Math.max(b.w, b.h) * 0.8, b.kind === 'bigjar' ? 1 : 0.6]);
    for (const e of w.ents) { if (out.length > 7) break; if (e.dead || e.taken || !see(e.x)) continue; if (['jar', 'cannon', 'thorn'].includes(e.kind)) out.push([e.x, e.y - 48, 62, 1]); else if (e.kind === 'gem' || e.kind === 'orb') out.push([e.x, e.y, 48, 1]); else if (e.kind === 'saw') out.push([e.x, e.y, 60, 0.9]); }
    return out;
  }
  // Gold arrows: over the goal when it is on screen, at the edge of the screen when it is not.
  guide(c, w, t) {
    if (!w.guide) return; const g = w.guide(), u = this.tall ? 1 : 0.9, arrow = (x, y, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(u, u); c.beginPath(); c.moveTo(30, 0); c.lineTo(-12, -27); c.lineTo(-4, 0); c.lineTo(-12, 27); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(40,20,4,.8)'; c.stroke(); c.fillStyle = '#ffd23a'; c.fill(); c.restore(); };
    for (const e of [g.ahead, g.behind]) { if (!e) continue; const x = e.x - this.L, tall = { nest: 190, lamp: 300, bee: 96, ring: 130, fruit: 96 }[e.kind] || 120, y = e.y - this.T - tall, beat = Math.sin(t * 5) * 9; if (x > 20 && x < this.W - 20) { if (e.kind === 'nest' || e.kind === 'lamp') arrow(x, y + beat, Math.PI / 2); } else { const s = x < 0 ? -1 : 1; arrow(s < 0 ? 44 + beat * 0.6 : this.W - 44 - beat * 0.6, this.H * (this.tall ? 0.36 : 0.45), s < 0 ? Math.PI : 0); } }
  }
  lights(w, t) { // the glowing things on screen, strongest first, for the rays
    const out = [], h = w.hero, rgb = s => s.split(',').map(v => v / 255), add = (x, y, r, s, col, rank = 1) => { const u = (x - this.L) / this.W, v = (y - this.T) / this.H; if (u > -0.15 && u < 1.15 && v > -0.2 && v < 1.2) out.push([u, v, r / this.H, s, rgb(col), rank - Math.abs(x - h.x) / 4000]); };
    if (h.power) add(h.x, h.y - 66, 300, 0.42, POWER[h.power][0], 4); if (h.thrust > 0.1 || (h.jet && !h.on)) add(h.x, h.y + 10, 230, 0.4, '255,180,80', 4);
    for (const s of w.shots) add(s.x, s.y, 210, 0.4, s.kind === 'honey' || s.own ? '255,190,60' : s.kind === 'wave' ? '255,150,50' : '200,70,255', 3);
    for (const e of w.ents) {
      if (e.kind === 'lamp' || e.kind === 'check') { if (e.lit || e.on) add(e.x, e.y - (e.kind === 'lamp' ? 216 : 170), 330, 0.45, e.kind === 'lamp' ? '130,215,255' : '255,200,90', 3); }
      else if (e.kind === 'geyser') { if (e.up > 0 || e.warn) add(e.x, e.up > 0 ? e.top + 40 : e.y, 300, 0.45, '255,140,30', 3); }
      else if (e.kind === 'orb' || e.kind === 'heart') add(e.x, e.y, 210, 0.42, POWER[e.power || 'heart'][0], 2); else if (e.kind === 'gem') add(e.x, e.y, 200, 0.3, '255,210,90', 2);
      else if (e.kind === 'nest' && !e.dead) add(e.x, e.y - 62, 240, 0.4, '160,40,210', 2); else if (e.kind === 'cannon' && !e.dead) add(e.x, e.y - 66, 170, 0.3, '180,50,255', 1.5);
    }
    for (const d of w.drops) add(d.x, d.y, 90, 0.2, '255,190,50', 0);
    return out.sort((a, b) => b[5] - a[5]);
  }
  follow(w, dt, o) {
    const m = this.cam, h = w.hero, s = Math.min(1, dt * 60); m.look += ((h.face * 90 + h.vx * 0.22) * (this.tall ? 0.55 : 1) - m.look) * 0.035 * s; let tx = h.x + m.look, ty = m.y; const lo = this.W / 2, hi = w.W - this.W / 2;
    if (o.x !== undefined) { tx = o.x; } if (w.boss) { const mid = (w.arena[0] + w.arena[1]) / 2, half = Math.max(0, (w.arena[1] - w.arena[0]) / 2 - this.W / 2 + 40); tx = Math.max(mid - half, Math.min(mid + half, h.x * 0.6 + w.boss.x * 0.4)); }
    const flying = h.jet && !h.on, up = this.H * (this.tall ? 0.28 : 0.34); if (h.on) ty = h.y; else if (flying) ty = h.y + this.H * 0.2; else if (h.y < m.y - up) ty = h.y + up; else if (h.y > m.y + 30) ty = h.y; if (w.boss) ty = w.boss.g;
    m.x += (Math.max(lo, Math.min(hi, tx)) - m.x) * (1 - Math.pow(w.boss ? 0.95 : 0.86, s)); m.y += (ty - m.y) * (1 - Math.pow(h.y > m.y + 30 ? 0.86 : 0.93, s));
  }
  jump() { const h = this.w.hero; if (Math.abs(this.cam.x - h.x) > this.W * 0.8) { this.cam.x = h.x; this.cam.y = h.y; } }
  sky(c, t) {
    const { th, id } = this, W = this.W / BACK, H = this.H / BACK, cx = this.cam.x / BACK, base = H * this.line + (th.high ? 110 : 0), rise = Math.max(-90, Math.min(140, -this.cam.y * 0.05));
    if (this.far.ok) { const at = (name, f, w, y, lift) => { const im = IMG[id + name]; if (!im) return [0, 1e5, 1, 1]; const hh = im.height * w / im.width; return [-mod(cx * f, w), base + y - hh + rise * lift, w, hh]; }; this.far.draw(this.cv.width * this.fine, this.cv.height * this.fine, W, H, t, cx, rise, base - 182 + rise * 0.3, [W * 0.24, Math.min(H * 0.2, 190)], LAYERS.map(l => at(...l)), this.cine ? this.film : null); return; }
    if (!this.pen || this.pen.H !== H) { const g = c.createLinearGradient(0, 0, 0, base + 40); g.addColorStop(0, th.sky[0]); g.addColorStop(0.55, th.sky[1]); g.addColorStop(1, th.sky[2]); this.pen = { H, g }; }
    c.save(); c.scale(BACK, BACK); c.fillStyle = this.pen.g; c.fillRect(0, 0, W, H); const sunx = W * 0.24, suny = Math.min(H * 0.2, 190); glow(c, sunx, suny, 300, th.sun, 0.35); glow(c, sunx, suny, 80, '255,255,250', 0.8);
    for (let i = 0; i < 6; i++) { const f = 0.05 + (i % 3) * 0.03, sp = W + 700, x = mod(i * 397 - cx * f - t * (6 + i * 2), sp) - 350; sprite(c, 'props', 'cloud' + i % 3, x, 80 + (i * 97 % 5) * 36 + rise * 0.3 + (this.tall ? 90 : 0), { s: 0.55 + (i % 3) * 0.3, a: 0.95 }); }
    const strip = (name, f, w, y, lift) => { const im = IMG[id + name]; if (!im) return 0; const hh = im.height * w / im.width, yy = Math.round(base + y - hh + rise * lift); for (let x = -mod(cx * f, w); x < W; x += w) c.drawImage(im, x, yy, w + 1, hh); return yy + hh; };
    let b = 0; for (const l of LAYERS) b = strip(...l); if (b < H) { const g = c.createLinearGradient(0, b - 60, 0, H); g.addColorStop(0, th.sky[2] + '00'); g.addColorStop(0.3, th.sky[2]); g.addColorStop(1, th.sky[1]); c.fillStyle = g; c.fillRect(0, b - 60, W, H - b + 60); }
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const a = 0.02 + 0.012 * Math.sin(t * 0.6 + i * 2); c.fillStyle = `rgba(${th.sun},${a})`; const x = sunx + i * 60, d = 240 + i * 150; c.beginPath(); c.moveTo(x, suny); c.lineTo(x + d + 90, H); c.lineTo(x + d - 60 - i * 20, H); c.fill(); } c.globalCompositeOperation = 'source-over'; c.restore();
  }
  land(c, w, s, L, R, B) {
    const a = Math.max(s.x0, L - 10), b = Math.min(s.x1, R + 10), f = x => s.y0 + (s.y1 - s.y0) * (x - s.x0) / (s.x1 - s.x0), ya = f(a), yb = f(b), top = Math.min(ya, yb), end = Math.max(B, Math.max(ya, yb) + 40); c.beginPath(); c.moveTo(a, ya); c.lineTo(b, yb); c.lineTo(b, end); c.lineTo(a, end); c.closePath(); c.fillStyle = this.rock; c.fill();
    const g = c.createLinearGradient(0, top, 0, top + 620); g.addColorStop(0, 'rgba(24,18,12,.34)'); g.addColorStop(0.09, 'rgba(235,238,230,.06)'); g.addColorStop(0.4, 'rgba(30,24,20,.08)'); g.addColorStop(1, 'rgba(16,14,18,.46)'); c.fillStyle = g; c.fill();
    const edge = (x, y, dir) => { const e = c.createLinearGradient(x, 0, x + dir * 70, 0); e.addColorStop(0, dir > 0 ? 'rgba(20,5,10,.5)' : 'rgba(236,240,236,.30)'); e.addColorStop(0.2, dir > 0 ? 'rgba(20,5,10,.25)' : 'rgba(236,240,236,.10)'); e.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = e; c.fillRect(Math.min(x, x + dir * 70), y, 70, end - y); };
    if (w.ground(s.x0 - 2) > s.y0 + 20 && s.x0 > L - 80) edge(s.x0, s.y0, 1); if (w.ground(s.x1 + 2) > s.y1 + 20 && s.x1 < R + 80) edge(s.x1, s.y1, -1);
  }
  turf(c, s, L, R) { const im = IMG[this.id + '_turf'], tw = 512, k = im.width / tw, m = (s.y1 - s.y0) / (s.x1 - s.x0), h = im.height / k, a = Math.max(s.x0 - 5, L - 10), b = Math.min(s.x1 + 5, R + 10); c.save(); c.transform(1, m, 0, 1, 0, s.y0 - m * s.x0); for (let x = Math.floor(a / tw) * tw; x < b; x += tw) { const p = Math.max(a, x), q = Math.min(b, x + tw); if (q - p > 0.5) c.drawImage(im, (p - x) * k, 0, (q - p) * k, im.height, p, -47, q - p + 0.6, h); } c.restore(); }
  plat(c, p, t) { const j = p.shakeT ? rnd(-3, 3) : 0; if (p.kind === 'lift') { sprite(c, 'props', 'p_lift', p.x, p.y + 24 + p.dip); glow(c, p.x, p.y + 52 + p.dip, 90, '255,190,60', 0.3 + 0.08 * Math.sin(t * 6)); } else sprite(c, this.id, p.kind === 'big' ? 'plat_big' : 'plat_small', p.x + j, p.y + 6 + p.dip + (p.t ? 0 : Math.sin(t * 1.3 + p.x) * 2), { a: p.shakeT ? 0.95 : 1 }); }
  water(c, g, t, B, back) {
    const th = this.th, y0 = g.y, L = Math.max(g.x0 - 4, this.L - 20), R = Math.min(g.x1 + 4, this.L + this.W + 20), wy = (x, o) => y0 + Math.sin(x * 0.018 + t * 2.2 + o) * 5 + Math.sin(x * 0.041 - t * 1.7 + o) * 2.5; if (y0 > B || R - L < 2) return;
    const o = back ? 0 : 2; c.save(); c.beginPath(); c.moveTo(L, wy(L, o)); for (let x = L; x < R; x += 14) c.lineTo(x, wy(x, o)); c.lineTo(R, wy(R, o)); c.lineTo(R, B); c.lineTo(L, B); c.closePath(); const q = c.createLinearGradient(0, y0 - 10, 0, y0 + 240); q.addColorStop(0, th.water[0]); q.addColorStop(1, th.water[1]); c.fillStyle = q;
    if (back) { c.fill(); c.restore(); return; }
    c.clip(); c.globalAlpha = 0.5; c.fillRect(L, y0 - 20, R - L, B - y0 + 20); c.globalAlpha = 1; this.mirror(c, L, R, y0, t);
    const d = c.createLinearGradient(0, y0, 0, y0 + 260); d.addColorStop(0, 'rgba(200,225,232,.26)'); d.addColorStop(0.12, 'rgba(100,160,185,.12)'); d.addColorStop(1, 'rgba(8,42,66,.62)'); c.fillStyle = d; c.fillRect(L, y0 - 20, R - L, B - y0 + 20);
    c.globalCompositeOperation = 'lighter'; for (let x = Math.floor(L / 46) * 46; x < R; x += 46) { const a = Math.max(0, Math.sin(t * 2.6 + hash(x) * 40)), y = y0 + 14 + hash(x * 3) * 90; c.fillStyle = `rgba(255,255,240,${a * a * 0.6})`; c.beginPath(); c.ellipse(x + Math.sin(t + x) * 9, y, 13 * (0.5 + a), 1.7, 0, 0, TAU); c.fill(); } c.restore();
    c.lineCap = 'round'; for (const [w, a, k] of [[9, 0.25, 5], [3.5, 0.95, 0]]) { c.beginPath(); for (let x = L; x <= R + 13; x += 14) c.lineTo(Math.min(x, R), wy(Math.min(x, R), o) + k); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w; c.stroke(); }
    for (const [x, s] of [[g.x0, 1], [g.x1, -1]]) if (x > L - 6 && x < R + 6) for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(255,255,255,${0.75 - i * 0.12})`; c.beginPath(); c.ellipse(x + s * (4 + i * 12), y0 + Math.sin(t * 3 + i * 1.7) * 3, 11 - i * 1.4, 5 - i * 0.6, 0, 0, TAU); c.fill(); }
  }
  mirror(c, L, R, y0, t) { // what stands above the water, upside down and rippling
    const h = 150, k = this.k * 0.5, m = this.pool ||= document.createElement('canvas'), w = Math.min(Math.ceil((R - L) * k), 1400), hh = Math.ceil(h * k); if (m.width < w || m.height !== hh) { m.width = w; m.height = hh; } const d = m.getContext('2d'); d.clearRect(0, 0, m.width, hh); d.save(); d.translate(0, hh); d.scale(1, -1);
    const sx = (L - this.L) * this.k, sy = (y0 - h - this.T) * this.k, sw = (R - L) * this.k, sh = h * this.k; for (const [im, z] of [[this.far.ok && this.far.cv, this.fine], [this.cv, 1]]) if (im) d.drawImage(im, sx * z, sy * z, sw * z, sh * z, 0, 0, w, hh); d.restore();
    const N = 20; for (let i = 0; i < N; i++) { const a = i / N, y = Math.floor(a * hh), st = Math.ceil(hh / N) + 1; c.globalAlpha = 0.62 * (1 - a); c.drawImage(m, 0, y, w, Math.min(st, hh - y), L + Math.sin(t * 2.4 + i * 0.7) * (1 + i * 0.35), Math.round((y0 + a * h * 0.9) * this.k) / this.k, R - L, Math.round(h * 0.9 / N * this.k) / this.k); } c.globalAlpha = 1;
  }
  light(c, t) { // cloud shadows and patches of sun sliding over everything near
    if (!this.far.ok || this.quality <= 0.5) return; const s = this.dapple ||= (() => { const q = document.createElement('canvas'); q.width = q.height = 128; const d = q.getContext('2d'), g = d.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(12,24,70,1)'); g.addColorStop(0.5, 'rgba(12,24,70,.6)'); g.addColorStop(1, 'rgba(12,24,70,0)'); d.fillStyle = g; d.fillRect(0, 0, 128, 128); return q; })(); c.save(); c.globalCompositeOperation = 'source-atop';
    const step = 1500; for (let i = Math.floor((this.L - 700 - t * 10) / step); i <= (this.L + this.W + 700 - t * 10) / step; i++) { const x = i * step + t * 10 + hash(i) * 500, w = 420 + hash(i * 3) * 320; c.globalAlpha = 0.24; c.drawImage(s, x - w, this.T - 200, w * 2, this.H + 400); }
    if (this.th.shade) { const d = c.createLinearGradient(0, this.T, 0, this.T + this.H); d.addColorStop(0, `rgba(4,34,30,${this.th.shade + 0.12})`); d.addColorStop(0.55, `rgba(6,40,34,${this.th.shade * 0.45})`); d.addColorStop(1, `rgba(4,26,30,${this.th.shade})`); c.globalAlpha = 1; c.fillStyle = d; c.fillRect(this.L, this.T, this.W, this.H); }
    const g = c.createLinearGradient(this.L + this.W * 0.76, this.T, this.L + this.W * 0.3, this.T + this.H); g.addColorStop(0, 'rgba(255,250,232,.05)'); g.addColorStop(0.45, 'rgba(255,250,238,.0)'); g.addColorStop(1, 'rgba(20,30,90,.10)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(this.L, this.T, this.W, this.H); c.restore();
  }
  vine(c, x, y, sw, t) { // a leafy stem from high above down to a bunch
    const top = this.T - 20, n = Math.ceil((y - top) / 26), at = k => [x + Math.sin(k * 0.55 + x) * 7 * Math.min(1, k / 3) - sw * k * 9, y - k * 26], col = this.th.leaf; if (n < 1) return; c.lineCap = 'round'; for (const [w, s] of [[4.5, '#4a3420'], [2, '#8a9a4a']]) { c.beginPath(); for (let k = 0; k <= n; k++) c.lineTo(...at(k)); c.strokeStyle = s; c.lineWidth = w; c.stroke(); }
    for (let k = 1; k <= n; k++) { const [a, b] = at(k), d = k % 2 ? 1 : -1, r = d * (0.5 + 0.25 * Math.sin(t * 2 + k + x)), l = 15 + hash(k + x) * 9; c.save(); c.translate(a, b); c.rotate(r); c.scale(d, 1); c.fillStyle = col[k * 7 % 3 ? 1 : 0]; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -l * 0.42, l, l * 0.12); c.quadraticCurveTo(l * 0.45, l * 0.36, 0, 0); c.fill(); c.strokeStyle = 'rgba(240,255,190,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(1, 0); c.lineTo(l * 0.85, l * 0.1); c.stroke(); c.restore(); }
  }
  canopy(c, w, t) { // boughs close to the eye, hanging in from above; they swing in the wind and when something heavy lands
    c.save(); c.scale(BACK, BACK); const W = this.W / BACK, gap = this.th.hang, cx = this.cam.x / BACK * 1.28, s0 = this.tall ? 0.9 : this.H < 560 * BACK ? 0.72 : 1; for (let i = Math.floor((cx - 260) / gap); i <= (cx + W + 260) / gap; i++) { const h = hash(i * 5 + 3), x = i * gap + h * gap * 0.55 - cx; if (gap > 700 && hash(i * 7) < 0.25) continue; const g = this.life.gust(x + this.cam.x, t), k = 0.02 * Math.sin(t * 1.4 + i * 2) + g * 0.07 + Math.sin(t * 17 + i) * Math.min(0.05, w.shake * 0.004), y = -86 * s0 * (0.6 + hash(i * 3) * 0.8) - Math.max(0, this.cam.y - w.hero.y) * 0.1; sprite(c, this.id, 'hang' + (hash(i * 11) * 3 | 0), x, y, { s: s0 * (0.95 + h * 0.3), skew: -k, flip: hash(i * 13) < 0.5 }); if (Math.random() < 0.004 + w.shake * 0.004) this.add({ k: 'leaf', x: this.L + x * BACK + rnd(-90, 90), y: this.T + 60, vx: 30, vy: 20, g: 14, life: 4, r: rnd(6, 9), vr: rnd(-2, 2), col: this.th.leaf[i & 1] }); } c.restore();
  }
  shade(c, x, y, r, a = 0.35) { // contact shadow: a soft cast falling away from the sun, and a darker patch right underneath
    if (!isFinite(y)) return; const g = this.blot ||= (() => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(30,5,20,1)'); g.addColorStop(1, 'rgba(30,5,20,0)'); return g; })();
    for (const [dx, size, k] of [[r * 0.22, r * 1.12, a * 0.85], [0, r * 0.55, a * 1.1]]) { c.save(); c.translate(x + dx, y + 2); c.scale(size, size * 0.17); c.globalAlpha *= Math.min(1, k); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore(); }
  }
  gate(c, w, t, front) {
    const x = w.gate, y = w.ground(x); if (x < this.L - 300 || x > this.L + this.W + 300) return; const open = w.got >= w.info.need; if (front) { return; }
    sprite(c, 'props', 'p_gate', x, y + 10, { s: 1.2 }); this.flag(c, x - 205, y, t, 250, 1.1); this.flag(c, x + 190, y, t, 250, 1.1); glow(c, x, y - 140, 190, open ? '255,226,150' : '120,90,140', open ? 0.45 + 0.1 * Math.sin(t * 4) : 0.35); if (!w.done && w.id === 'temple') HONEYS.forEach((k, i) => standout(c, 'props', 'jar_' + k, x + Math.cos(t * 0.7 + i * TAU / 5) * 62, y - 150 + Math.sin(t * 0.7 + i * TAU / 5) * 62, { s: 0.5 })); else if (!w.done) standout(c, 'props', 'jar_' + w.id, x, y - 150 + Math.sin(t * 2) * 8, { s: 1.15 }); if (open) for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * TAU / 6; glow(c, x + Math.cos(a) * 95, y - 150 + Math.sin(a) * 95, 22, '255,240,170', 0.9); }
  }
  hero(c, w, h, t, dt) {
    let k, flip = h.face > 0 ? 'r' : 'l', rot = 0, sx = 1, sy = 1; const n = (a, i) => a + String(i).padStart(2, '0'), v = Math.abs(h.vx); this.tilt += ((h.jet && !h.on ? h.vx * 0.00022 : 0) - this.tilt) * Math.min(1, dt * 8);
    if (w.done > 0.5) { k = n('wave', (t * 9 | 0) % 10); }
    else if (h.atk > 0) k = n(['pa', 'pb', 'pc'][h.combo], Math.min(5, (0.29 - h.atk) / 0.29 * 6 | 0)); else if (h.throwT > 0) k = 'pa03'; else if (h.dash > 0) k = 'dash00'; else if (h.slam) { k = 'down00'; sy = 1.12; sx = 0.92; }
    else if (h.jet && !h.on) k = v > 170 ? n('fly', (t * 10 | 0) % 4) : n('hover', (t * 8 | 0) % 4); else if (!h.on) { k = h.thrust > 0.3 && h.vy >= 0 ? n('hover', (t * 10 | 0) % 4) : h.vy < 60 ? 'up00' : 'down00'; const q = Math.max(-0.08, Math.min(0.08, -h.vy / 9000)); sy = 1 + Math.abs(q); sx = 1 - Math.abs(q) * 0.7; }
    else if (v > 50) k = n('run', mod(h.dist / 13, 16) | 0); else k = n('idle', (t * 8 | 0) % 10); if (h.land > 0) { sy *= 1 - 0.13 * h.land; sx *= 1 + 0.1 * h.land; } rot = this.tilt;
    glow(c, h.x, h.y - 70, 185, '255,232,180', 0.1); // a little light of its own, so the eye finds the Guardian
    this.shade(c, h.x, h.on ? h.y : this.below(w, h), h.on ? 62 : 46); if (h.thrust > 0.1 || (h.jet && !h.on)) { const f = h.thrust * (0.8 + Math.random() * 0.4) + 0.25; for (const o of [-13, 11]) { glow(c, h.x + o - h.face * 8, h.y + 2, 30 * f + 10, '120,220,255', 0.9); glow(c, h.x + o - h.face * 12, h.y + 24 * f, 24 * f, '255,190,70', 0.9); } if (Math.random() < 0.4) this.add({ k: 'puff', x: h.x - h.face * 10, y: h.y + 16, vx: -h.vx * 0.1, vy: 160, life: 0.35, r: 10, col: '255,250,230' }); }
    if (h.power) { const p = POWER[h.power]; glow(c, h.x, h.y - 66, 120, p[0], (h.powerT < 4 ? 0.25 + 0.25 * Math.sin(t * 16) : 0.5)); if (Math.random() < 0.35) this.add({ k: 'spark', x: h.x + rnd(-34, 34), y: h.y - rnd(0, 110), vy: -110, life: 0.5, r: 8, col: p[0] }); }
    const foot = mod(h.dist / 13, 16) / 8 | 0; if (h.on && v > 230 && foot !== this.foot) { this.foot = foot; const col = this.id === 'wild' || this.id === 'litchi' ? '168,150,112' : '226,206,168'; for (let i = 0; i < 3; i++) this.add({ k: 'puff', x: h.x - h.face * 14 + rnd(-6, 6), y: h.y - 2, vx: -h.vx * 0.12 + rnd(-24, 24), vy: rnd(-46, -12), drag: 2, life: rnd(0.35, 0.7), r: rnd(4, 9), col }); } // dust from the boots
    if (h.on && v > 230 && k.startsWith('run')) for (const [back, a] of [[1, 0.3], [2, 0.14]]) sprite(c, 'hero', n('run', mod((h.dist / 13 | 0) - back, 16)) + '_' + flip, h.x - h.face * back * 7, h.y + 3, { rot, sx, sy, a, low: 0.3 }); // motion blur on the boots
    sprite(c, 'hero', k + '_' + flip, h.x, h.y + 3, { rot, sx, sy, a: h.inv > 0 && !w.done && (t * 16 | 0) % 2 ? 0.4 : 1 });
    if (h.atk > 0.05 && h.atk < 0.22) { const u = h.combo === 2, a = h.atk / 0.22; c.save(); c.translate(h.x + h.face * (u ? 40 : 34), h.y - (u ? 90 : 76)); c.scale(h.face, 1); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(255,225,130,${a})`; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.lineWidth = 15 - i * 4; c.beginPath(); c.arc(0, 0, 66 + i * 11, u ? -1.5 : -0.75, u ? 0.5 : 0.6 - a * 0.5); c.stroke(); } c.restore(); }
    if (h.shield) { const r = 88 + Math.sin(t * 5) * 3; this.bubble(c, h.x, h.y - 66, r, '120,200,255', t); }
  }
  below(w, h) { let y = w.ground(h.x); for (const p of w.plats) if (!p.gone && Math.abs(p.x - h.x) < p.w && p.y >= h.y - 4 && p.y < y) y = p.y; return y; }
  bubble(c, x, y, r, rgb, t) { const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r); g.addColorStop(0, `rgba(${rgb},.05)`); g.addColorStop(0.75, `rgba(${rgb},.16)`); g.addColorStop(1, `rgba(255,255,255,.75)`); c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2 + x) * 0.2); c.scale(1 + Math.sin(t * 4 + x) * 0.03, 1 - Math.sin(t * 4 + x) * 0.03); c.translate(-x, -y); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * 0.8, 3.6, 4.5); c.stroke(); c.beginPath(); c.arc(x, y, r * 0.8, 0.5, 0.9); c.stroke(); c.restore(); }
  ent(c, w, e, t) {
    const fl = e.flash > 0.1, n = (a, i, m) => a + String((i | 0) % m).padStart(2, '0'); let rot = 0;
    if (e.dead && e.dieT !== undefined) { e.dieT += 1 / 60; e.vy += 2000 / 60; e.x += e.vx / 60; e.y += e.vy / 60; rot = e.dieT * 9 * Math.sign(e.vx); if (e.dieT > 0.75) { e.gone = true; return; } }
    const lit = f => { f(); if (fl) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = e.flash; f(); c.restore(); } };
    switch (e.kind) {
      case 'jar': case 'thorn': case 'cannon': { const big = e.kind === 'cannon', s = big ? 1.28 : 1.12, wait = big && e.fire < 0.5; if (!e.dead) this.shade(c, e.x, e.y, 46 * s); const key = e.mad || big ? n('m_mad', e.t * (e.mad ? 14 : 6), 6) : n('m_walk', e.t * 9, 8); if (big) glow(c, e.x, e.y - 66, 100, '190,40,255', wait ? 0.8 : 0.35); if (e.mad && !big) glow(c, e.x, e.y - 44, 80, '255,70,20', 0.4); lit(() => { if (e.kind === 'thorn') sprite(c, 'props', 'p_spike', e.x, e.y - 76 * s, { s: 0.66, rot: rot }); sprite(c, 'props', key, e.x, e.y + 4, { s, flip: e.dir > 0, rot, sy: 1 + Math.sin(e.t * 9) * 0.02 }); }); if (wait) ball(c, e.x + e.dir * 44, e.y - 78, 8 + (0.5 - e.fire) * 26, '#ff4fd8', '#3a0350', t * 5); break; }
      case 'wasp': { const aim = e.st === 'aim'; if (!e.dead) this.shade(c, e.x, w.ground(e.x), 34, 0.22); if (aim) glow(c, e.x, e.y - 22, 80, '255,40,40', 0.8); lit(() => sprite(c, 'props', n('wasp', e.t * 30, 4), e.x + (aim ? rnd(-3, 3) : 0), e.y - 20, { s: 1.35, flip: e.dir > 0, rot: rot || (e.st === 'dive' ? 0.35 * e.dir : 0) })); break; }
      case 'bear': case 'ram': case 'boar': {
        const p = { bear: 'b', ram: 'r', boar: 'o' }[e.kind], calm = e.calm, run = e.st === 'charge' || calm, up = p === 'b' && !calm && (e.st === 'warn' || e.st === 'swipe'), S = p === 'b' ? 1.12 : 1.08; this.shade(c, e.x, e.y, e.w * 1.25, 0.4); let key, x = e.x, rt = 0, dy = 0;
        if (up) { key = e.st === 'swipe' ? n('b_rear', e.t * 12, 4) : n('b_rear', e.t * 5, 4); x += e.t < 0.6 ? rnd(-2, 2) : 0; if (e.st === 'swipe') { x += e.dir * Math.sin(Math.min(1, e.t / 0.3) * Math.PI) * 34; rt = e.dir * 0.12; } } else if (run) { key = n(p + '_run', e.t * 14, 4); dy = -Math.abs(Math.sin(e.t * 22)) * 7; rt = Math.sin(e.t * 22) * 0.035; } else if (e.st === 'warn') { key = p + '_run00'; x += Math.sin(e.t * 34) * 4; } else key = n(p + '_walk', e.st === 'tired' ? e.t * 2 : e.t * 8, 6);
        const a = calm ? Math.max(0, Math.min(1, (2.2 - calm) * 1.6)) : 1; if (!calm) { glow(c, e.x + e.dir * e.w * 0.9, e.y - e.h * (up ? 1.35 : 0.85), up || run ? 64 : 34, '255,40,40', up || run ? 0.75 : 0.4); if (e.st === 'warn') this.star(c, e.x, e.y - e.h - (up ? 78 : 34) - Math.sin(e.t * 12) * 5, 15, '#ff4a3a', e.t * 2); }
        lit(() => sprite(c, 'beasts', key, x, e.y + 5 + dy, { s: S, flip: e.dir > 0, a, rot: rt, sy: e.st === 'tired' ? 0.95 + Math.sin(e.t * 9) * 0.02 : 1 })); if (e.st === 'tired' && !calm) for (let i = 0; i < 3; i++) { const q = t * 4 + i * TAU / 3; this.star(c, e.x + e.dir * e.w * 0.6 + Math.cos(q) * 30, e.y - e.h - 22 + Math.sin(q) * 8, 7, '#ffe14a'); } if (!calm && e.hp < (p === 'b' ? 4 : 2)) for (let i = 0; i < (p === 'b' ? 4 : 2); i++) { c.fillStyle = i < e.hp ? '#ff3a5a' : 'rgba(0,0,0,.4)'; c.fillRect(e.x - 38 + i * 20, e.y - e.h - 40, 16, 6); } break;
      }
      case 'langur': { const a = e.calm ? Math.max(0, Math.min(1, (2.2 - e.calm) * 1.6)) : 1; this.shade(c, e.x, w.ground(e.x), 46); if (e.st === 'aim' && !e.calm) glow(c, e.x, e.y - 100, 46, '200,255,80', 0.7); lit(() => sprite(c, 'beasts', e.calm ? n('l_sit', 0, 4) : e.st === 'aim' ? 'l_throw00' : e.st === 'thrown' ? 'l_throw01' : n('l_sit', e.t * 4, 4), e.x, e.y + 5, { s: 1.12, flip: e.dir > 0, a, rot: e.calm ? e.dir * 0.25 : 0 })); break; }
      case 'bat': { const aim = e.st === 'aim', a = e.calm ? Math.max(0, Math.min(1, (2.2 - e.calm) * 1.6)) : 1, glide = e.st === 'dive' && e.vy < 0; this.shade(c, e.x, w.ground(e.x), 40, 0.22); if (aim) glow(c, e.x, e.y - 22, 80, '255,40,40', 0.7); lit(() => sprite(c, 'beasts', n('f_bat', glide ? 1 : e.t * (e.st === 'dive' ? 16 : 10), 4), e.x + (aim ? rnd(-3, 3) : 0), e.y - 20, { s: 1.15, flip: e.dir > 0, a, rot: e.st === 'dive' ? Math.max(-0.5, Math.min(0.6, e.vy / 700)) * e.dir : 0 })); break; }
      case 'bunch': { const g = this.life.gust(e.x, t), sw = 0.035 * Math.sin(t * 1.8 + e.x) + g * 0.05 + (e.sw || 0) * Math.sin(t * 13) * 0.4, wild = this.id === 'wild'; if (e.used && !(Math.abs(e.sw) > 0.02)) e.sw = 0; for (const o of wild ? [-44, 44] : [0]) this.vine(c, e.x + o, e.y + 4, sw, t); (wild ? sprite : standout)(c, this.id, wild ? 'mark0' : 'bunch', e.x, e.y + (wild ? 92 : 0), { s: wild ? 0.46 : 1, skew: sw, a: e.used ? 0.55 : 1 }); if (!e.used) glow(c, e.x, e.y + 44, 60, '255,215,110', 0.16 + 0.08 * Math.sin(t * 3 + e.x)); break; }
      case 'nest': { this.shade(c, e.x, e.y, 90); glow(c, e.x, e.y - 62, 150, '150,20,200', 0.55 + 0.2 * Math.sin(t * 4)); const p = 1 + Math.sin(t * 4) * 0.02; lit(() => { sprite(c, 'props', 'p_combx', e.x - 34, e.y - 30, { s: 1.15, rot: -0.2 }); sprite(c, 'props', 'p_combx', e.x + 34, e.y - 30, { s: 1.15, rot: 0.25 }); sprite(c, 'props', 'm_mad00', e.x, e.y - 18, { s: 1.15 * p }); sprite(c, 'props', 'p_spike', e.x, e.y + 4, { s: 1.45 }); }); for (let i = 0; i < 4; i++) { c.fillStyle = i < e.hp ? '#ff3a5a' : 'rgba(0,0,0,.4)'; c.fillRect(e.x - 38 + i * 20, e.y - 140, 16, 7); } break; }
      case 'saw': glow(c, e.x, e.y, 90, '255,90,30', 0.35); if (e.dx) { c.strokeStyle = 'rgba(30,8,10,.35)'; c.lineWidth = 6; c.beginPath(); c.moveTo(e.x0 - e.dx, e.y0 + 2); c.lineTo(e.x0 + e.dx, e.y0 + 2); c.stroke(); } sprite(c, 'props', 'p_saw', e.x, e.y, { s: 1.05, rot: t * 7 }); break;
      case 'spike': sprite(c, 'props', 'p_spike', e.x, e.y + 6, { s: 1.05 }); break;
      case 'crush': { this.shade(c, e.x, w.ground(e.x), 80, 0.4); c.strokeStyle = '#8a6420'; c.lineWidth = 9; c.beginPath(); for (const o of [-34, 34]) { c.moveTo(e.x + o, e.y - 100); c.lineTo(e.x + o, this.T - 20); } c.stroke(); c.strokeStyle = '#ffd86a'; c.lineWidth = 4; c.setLineDash([14, 10]); c.stroke(); c.setLineDash([]); sprite(c, 'props', 'p_crush', e.x + (e.warn ? rnd(-3, 3) : 0), e.y); if (e.warn) glow(c, e.x, e.y + 100, 110, '255,60,30', 0.7); break; }
      case 'geyser': { if (e.warn) { glow(c, e.x, e.y, 80, '255,170,40', 0.6 + 0.3 * Math.sin(t * 30)); if (Math.random() < 0.5) this.add({ k: 'blob', x: e.x + rnd(-24, 24), y: e.y, vy: rnd(-300, -120), vx: rnd(-60, 60), g: 900, life: 0.5, r: 9, col: '#ffb41a' }); } if (e.up > 0) { const y = e.top, W = 40; glow(c, e.x, y + 30, 150, '255,150,30', 0.7); const g = c.createLinearGradient(e.x - W, 0, e.x + W, 0); g.addColorStop(0, '#ff7a00'); g.addColorStop(0.3, '#ffe27a'); g.addColorStop(0.55, '#ffb41a'); g.addColorStop(1, '#d84a00'); c.fillStyle = g; c.beginPath(); c.moveTo(e.x - W * 0.8, e.y + 120); for (let q = e.y + 120; q > y; q -= 26) c.lineTo(e.x - W * 0.8 + Math.sin(q * 0.05 + t * 22) * 5, q); c.quadraticCurveTo(e.x, y - 50, e.x + W * 0.8, y + 4); for (let q = y; q < e.y + 120; q += 26) c.lineTo(e.x + W * 0.8 + Math.sin(q * 0.05 + t * 22 + 2) * 5, q); c.fill(); for (let i = 0; i < 5; i++) ball(c, e.x + Math.sin(t * 9 + i * 1.9) * 40, y + Math.cos(t * 11 + i * 2.3) * 16, 17 + (i % 3) * 4, '#ffd24a', '#e86a00', t * 3); if (Math.random() < 0.7) this.add({ k: 'blob', x: e.x, y, vx: rnd(-220, 220), vy: rnd(-330, -60), g: 1100, life: 0.7, r: 11, col: '#ffb41a' }); } break; }
      case 'spring': sprite(c, 'props', 'p_spring', e.x, e.y + 4, { sy: 1 - (e.sq || 0) * 0.4 + Math.sin(t * 3) * 0.02, sx: 1 + (e.sq || 0) * 0.2 }); break;
      case 'bee': { if (e.free) { e.free += 1 / 60; const f = e.free; e.gone = f > 2.5; sprite(c, 'props', n('bee', t * 40, 4), e.x + Math.sin(f * 5) * 60 * f, e.y - f * f * 130, { s: 1.25, flip: Math.cos(f * 5) > 0 }); glow(c, e.x, e.y, 120, '255,230,120', Math.max(0, 0.8 - f)); break; } const near = Math.hypot(w.hero.x - e.x, w.hero.y - 62 - e.y) < 230; glow(c, e.x, e.y, 110, '255,225,110', 0.45); sprite(c, 'props', n('bee', t * (near ? 40 : 18), 4), e.x + (near ? rnd(-2, 2) : 0), e.y, { s: 1.15, flip: w.hero.x > e.x }); this.bubble(c, e.x, e.y, 62 + (near ? Math.sin(t * 20) * 3 : 0), '190,235,255', t); break; }
      case 'fruit': { const y = e.y + Math.sin(t * 2.4 + e.x) * 6; glow(c, e.x, y, 74, '255,190,110', 0.55); standout(c, 'litchi', 'bunch', e.x, y - 40, { s: 0.8, skew: Math.sin(t * 2 + e.x) * 0.08 }); if (Math.random() < 0.03) this.add({ k: 'spark', x: e.x + rnd(-24, 24), y: y + rnd(-24, 24), life: 0.6, r: 8, col: '255,240,180' }); break; }
      case 'ring': { const k = e.pop ? 1 + e.pop * 2 : 1, a = e.pop ? Math.max(0, 1 - e.pop * 2.2) : 1; if (!a) break; const sq = 0.42; glow(c, e.x, e.y, 130, '255,215,90', 0.5 * a); for (const [r, wd, col] of [[88, 17, '#a86a00'], [88, 12, '#ffcf2a'], [90, 4, '#fff6cc']]) { c.save(); c.translate(e.x, e.y); c.scale(sq * k, k); c.globalAlpha = a; c.beginPath(); for (let i = 0; i <= 6; i++) { const q = i * TAU / 6 + Math.PI / 6; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.strokeStyle = col; c.lineWidth = wd; c.lineJoin = 'round'; c.stroke(); c.restore(); } break; }
      case 'lamp': case 'check': { const on = e.lit || e.on || 0; sprite(c, 'props', 'p_lamp', e.x, e.y + 4, { s: e.kind === 'lamp' ? 0.95 : 0.74 }); const y = e.y - (e.kind === 'lamp' ? 216 : 170); if (on) { glow(c, e.x, y, 170 * on, e.kind === 'lamp' ? '130,225,255' : '255,205,80', 0.9); glow(c, e.x, y, 46, '255,255,255', 0.9); if (Math.random() < 0.25) this.add({ k: 'spark', x: e.x, y, vx: rnd(-40, 40), vy: rnd(-120, -40), life: 0.8, r: 8, col: e.kind === 'lamp' ? '150,230,255' : '255,210,90' }); } else glow(c, e.x, y, 34, '255,255,255', 0.25 + 0.15 * Math.sin(t * 4)); break; }
      case 'gem': { const y = e.y + Math.sin(t * 2.2) * 8, q = Math.cos(t * 1.8); glow(c, e.x, y, 95, '255,215,90', 0.65); standout(c, 'props', 'p_gem', e.x, y, { s: 1.12, sx: 0.35 + 0.65 * Math.abs(q) }); break; }
      case 'orb': case 'heart': { const p = POWER[e.power || 'heart'], y = e.y + Math.sin(t * 3) * 6; glow(c, e.x, y, 100, p[0], 0.8); ball(c, e.x, y, 30, p[1], p[2], Math.sin(t) * 0.3); c.fillStyle = '#fff'; c.font = '700 26px Geist, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText({ fire: '✦', jet: '▲', shield: '◆' }[e.power] || '♥', e.x, y + 2); break; }
    }
  }
  boss(c, w, b, t) {
    const n = (a, i, m) => a + String((i | 0) % m).padStart(2, '0'), blink = b.flash > 0.1; let f; if (b.y > b.g - 600) this.shade(c, b.x, b.g, b.w * 1.4, 0.4);
    if (b.kind === 'bigjar') { const sq = b.st === 'rest' ? 1 + Math.sin(b.t * 16) * (b.mad ? 0.05 : 0.02) : b.st === 'hop' ? 1.06 : 1; glow(c, b.x, b.y - 100, 240, '255,80,20', 0.4 + (b.st === 'charge' ? 0.4 : 0)); f = () => sprite(c, 'props', b.st === 'tired' ? 'm_mad00' : n(b.st === 'charge' || b.mad ? 'm_mad' : 'm_walk', t * (b.st === 'charge' ? 22 : 9), b.st === 'charge' || b.mad ? 6 : 8), b.x + (b.st === 'charge' && b.t < 0.55 ? rnd(-6, 6) : 0), b.y + 8, { s: 2.7, flip: b.dir > 0, sy: sq, sx: 2 - sq, rot: b.st === 'tired' ? Math.sin(t * 5) * 0.09 : 0 }); }
    else if (b.kind === 'queen') { const aim = b.st === 'aim'; glow(c, b.x, b.y - 50, 220, aim ? '255,40,40' : '255,120,40', aim ? 0.85 : 0.4); f = () => sprite(c, 'props', n('wasp', b.st === 'stuck' ? 0 : t * 34, 4), b.x + (aim ? rnd(-5, 5) : 0), b.y - 48 + (b.st === 'stuck' ? 4 : 0), { s: 3.5, flip: b.dir > 0, rot: b.st === 'dive' ? 0.7 * b.dir : b.st === 'stuck' ? (0.5 + Math.sin(t * 24) * 0.05) * b.dir : 0 }); }
    else { const cast = b.pose === 'cast', len = { idle: 8, cast: 4, roar: 4, slam: 2, tired: 6 }[b.pose]; glow(c, b.x, b.y - 120, 300, b.ph === 3 ? '255,60,30' : '170,40,255', 0.42 + (cast ? 0.25 : 0) + 0.06 * Math.sin(t * 7)); if (b.pose !== 'tired') for (let i = 0; i < 3; i++) { const a = t * 1.7 + i * TAU / 3; ball(c, b.x + Math.cos(a) * 125, b.y - 120 + Math.sin(a) * 34, 13, '#ff8ae8', '#3a0350', t * 3); } f = () => sprite(c, 'boss', 's_' + n(b.pose, t * (b.pose === 'idle' ? 7 : 9), len), b.x, b.y + 6, { s: 1.22, flip: b.dir > 0, rot: b.st === 'charge' ? 0.12 * b.dir : 0 }); }
    f(); if (blink) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = b.flash * 0.8; f(); c.restore(); } if (b.safe) this.bubble(c, b.x, b.y - b.h / 2, 150, '200,60,255', t); if (['tired', 'stuck'].includes(b.st)) for (let i = 0; i < 4; i++) { const a = t * 4 + i * TAU / 4; this.star(c, b.x + Math.cos(a) * 64, b.y - b.h - 34 + Math.sin(a) * 14, 12, '#ffe14a'); }
  }
  star(c, x, y, r, col, rot = 0) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); }
  shot(c, s, t) {
    if (s.kind === 'wave') { glow(c, s.x, s.y - 18, 74, '255,150,40', 0.85); c.fillStyle = '#ffc93a'; c.beginPath(); c.moveTo(s.x - 34, s.y + 6); c.quadraticCurveTo(s.x + Math.sign(s.vx) * 8, s.y - 96, s.x + Math.sign(s.vx) * 34, s.y - 48); c.quadraticCurveTo(s.x + Math.sign(s.vx) * 14, s.y - 24, s.x + 34, s.y + 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(s.x, s.y - 14, 12, 8, 0, 0, TAU); c.fill(); }
    else if (s.kind === 'honey') { glow(c, s.x, s.y, 52, '255,190,40', 0.8); const a = Math.atan2(s.vy, s.vx); c.save(); c.translate(s.x, s.y); c.rotate(a); c.scale(1.35, 0.95); ball(c, 0, 0, s.r, '#ffe27a', '#f08a00'); c.restore(); if (Math.random() < 0.6) this.add({ k: 'blob', x: s.x, y: s.y, vx: s.vx * 0.2, vy: rnd(-30, 60), g: 500, life: 0.3, r: 6, col: '#ffc21a' }); }
    else if (s.kind === 'amla' && !s.own) { glow(c, s.x, s.y, 44, '210,255,90', 0.5); ball(c, s.x, s.y, s.r, '#eef9a0', '#9cbc2a', t * 6); }
    else if (s.kind === 'jar') { this.shade(c, s.x, this.w.ground(s.x), 60, 0.5); sprite(c, 'props', 'm_mad00', s.x, s.y + 44, { s: 1.05, rot: t * 5 }); }
    else { const own = s.own; glow(c, s.x, s.y, s.r * 3.4, own ? '255,215,80' : '220,40,255', 0.85); ball(c, s.x, s.y, s.r, own ? '#fff0a0' : '#ff6ae0', own ? '#ff9a00' : '#2c0240', t * 7); if (Math.random() < 0.6) this.add({ k: 'spark', x: s.x, y: s.y, vx: rnd(-50, 50), vy: rnd(-50, 50), life: 0.4, r: 9, col: own ? '255,215,80' : '220,60,255' }); }
  }
  particles(c, dt, t) {
    for (const p of this.parts) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.drag) p.vx *= Math.max(0, 1 - p.drag * dt); if (p.k === 'shard' && p.vy > 0) { const y = this.w.ground(p.x); if (p.y > y - 2 && p.y < y + 40) { p.y = y - 2; p.vy *= -0.38; p.vx *= 0.6; p.vr *= 0.5; } } const q = 1 - p.age / p.life; if (q <= 0) { p.gone = true; continue; }
      switch (p.k) {
        case 'spark': { glow(c, p.x, p.y, p.r * (0.6 + q), p.col, q); const v = Math.hypot(p.vx, p.vy); if (v > 150) { const l = Math.min(26, v * 0.05) * q / v; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = q; c.lineCap = 'round'; c.strokeStyle = `rgb(${p.col})`; c.lineWidth = Math.max(1, p.r * 0.22); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * l, p.y - p.vy * l); c.stroke(); c.restore(); } break; } case 'flash': glow(c, p.x, p.y, p.r * (1.2 - q * 0.4), p.col, q); break;
        case 'puff': { const m = smoke(p.col), r = p.r * (2.5 - q * 1.2); c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.age * (p.r % 2 < 1 ? 1 : -1) * 0.8); c.globalAlpha = Math.min(1, q * 1.5) * 0.62; c.drawImage(m[p.r * 7 & 1], -r, -r, r * 2, r * 2); c.restore(); break; }
        case 'blob': c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r * q, 0, TAU); c.fill(); break;
        case 'petal': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.35 + 0.5 * Math.abs(Math.sin(p.rot * 2))); c.globalAlpha = Math.min(1, q * 2); c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.62, 0, 0, TAU); c.fill(); c.restore(); break;
        case 'leaf': c.save(); p.vx += Math.sin(this.time * 2.4 + p.rot) * 60 * dt; p.vy = Math.min(p.vy, 70); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, 0.25 + 0.7 * Math.abs(Math.sin(this.time * 2 + p.r * 3))); c.globalAlpha = Math.min(1, q * 3); c.fillStyle = p.col; c.beginPath(); c.moveTo(-p.r, 0); c.quadraticCurveTo(0, -p.r * 0.75, p.r, 0); c.quadraticCurveTo(0, p.r * 0.75, -p.r, 0); c.fill(); c.strokeStyle = 'rgba(235,255,190,.7)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-p.r, 0); c.lineTo(p.r * 0.9, 0); c.stroke(); c.restore(); break;
        case 'heart': c.save(); c.translate(p.x + Math.sin(p.age * 5 + p.r) * 6, p.y); c.scale(p.r / 12, p.r / 12); c.globalAlpha = Math.min(1, q * 2); c.fillStyle = '#ff5a7a'; c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-16, -3, -8, -14, 0, -6); c.bezierCurveTo(8, -14, 16, -3, 0, 9); c.fill(); c.restore(); break;
        case 'shard': c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, q * 2); c.fillStyle = p.col; c.beginPath(); c.moveTo(-p.r, p.r * 0.5); c.lineTo(p.r * 0.3, -p.r * 0.7); c.lineTo(p.r, p.r * 0.4); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(-p.r, p.r * 0.5); c.lineTo(p.r * 0.3, -p.r * 0.7); c.lineTo(0, 0); c.fill(); c.restore(); break;
        case 'ring': c.save(); c.translate(p.x, p.y); if (p.flat) c.scale(1, 0.22); c.strokeStyle = `rgba(${p.col},${q})`; c.lineWidth = 3 + 15 * q; c.beginPath(); c.arc(0, 0, p.r * (1 - q * q) + 6, 0, TAU); c.stroke(); c.restore(); break;
        case 'star': this.star(c, p.x, p.y, p.r * (0.7 + (1 - q) * 0.5), `rgba(255,248,200,${q})`, p.rot); break;
        case 'ghost': sprite(c, 'hero', 'dash00_' + (p.face > 0 ? 'r' : 'l'), p.x, p.y, { a: q * 0.35 }); break;
        case 'bee': sprite(c, 'props', 'bee0' + ((t * 40 | 0) % 4), p.x + Math.sin(t * 6 + p.rot) * 14, p.y, { s: p.r, flip: p.vx > 0, a: Math.min(1, q * 3) }); break;
      } }
    this.parts = this.parts.filter(p => !p.gone);
  }
  plants() { // plants right in front of the eye, a little out of focus, passing faster than the ground: the cheapest kind of depth
    const id = this.id, span = 2200, high = 190;
    if (this.front?.id !== id) {
      const q = document.createElement('canvas'); q.width = span; q.height = high; const d = q.getContext('2d'); if ('filter' in d) d.filter = 'blur(2.5px)'; // where there is no canvas blur they stay sharp
      for (let i = 0; i < 6; i++) { const x = 180 + i * (span - 360) / 5 + (hash(i * 17) - 0.5) * 130; sprite(d, id, 'fern', x, high + 22, { s: 1.05 + hash(i) * 0.45, flip: hash(i * 3) < 0.5 }); for (let k = 0; k < 4; k++) sprite(d, id, (k === 3 ? 'flower' : 'tuft') + (hash(i * 7 + k) * 5 | 0), x + (hash(i * 11 + k) - 0.5) * 190, high + 8, { s: 1.2 + hash(i + k * 5) * 0.6 }); }
      d.filter = 'none'; d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(8,26,18,.32)'; d.fillRect(0, 0, span, high); this.front = { id, q };
    }
    return this.front.q;
  }
  foreground(c) {
    const span = 2200, high = 190, q = this.plants();
    const k = this.H < 560 * BACK ? 0.6 : 0.85, w = span * k, y = this.H - high * k + 10;
    for (let x = -mod(this.cam.x * 1.35, w); x < this.W; x += w) c.drawImage(q, x, y, w, high * k);
  }
  ambient(c, dt, t) { // petals and lit pollen drifting past
    const night = this.id === 'wild' || this.id === 'temple';
    for (let i = 0; i < 16; i++) { const z = 0.4 + hash(i * 19), x = mod(hash(i * 29) * 2600 - this.cam.x * z * 0.5 + Math.sin(t * 0.5 + i) * 60, this.W + 60) - 30, y = this.H * (0.2 + hash(i * 31) * 0.62) + Math.sin(t * (0.7 + z * 0.5) + i * 2) * 34, a = night ? Math.max(0, Math.sin(t * 2.2 + i * 1.9)) * 0.85 : 0.22 + 0.18 * Math.sin(t * 1.7 + i); glow(c, x, y, (night ? 15 : 9) * z, night ? '200,255,120' : '255,244,190', a); }
    if (this.id === 'temple' && this.cine) for (let i = 0; i < 14; i++) { const z = 0.5 + hash(i * 23), x = mod(hash(i * 37) * 2600 - this.cam.x * z * 0.6 + t * 26 * z + Math.sin(t * 1.3 + i) * 34, this.W + 40) - 20, y = this.H - mod(hash(i * 41) * 1400 + t * 58 * z, this.H * 0.9); glow(c, x, y, 7 * z, '255,140,50', 0.5 + 0.4 * Math.sin(t * 7 + i * 3)); } // embers
    const P = this.th.petal, n = this.tall ? 7 : 12; for (let i = 0; i < n; i++) { const z = 0.5 + hash(i) * 0.9, x = mod(hash(i * 3) * 3000 - this.cam.x * z * 0.6 - t * 46 * z + Math.sin(t + i) * 30, this.W + 80) - 40, y = mod(hash(i * 7) * 1200 + t * 40 * z, this.H + 60) - 30; c.save(); c.translate(x, y); c.rotate(t * (0.6 + z) + i); c.scale(1, 0.3 + 0.6 * Math.abs(Math.sin(t * 1.4 + i))); c.globalAlpha = 0.85; c.fillStyle = P[i % 3]; c.beginPath(); c.ellipse(0, 0, 8 * z, 4.5 * z, 0, 0, TAU); c.fill(); c.restore(); }
    for (let i = 0; i < n * 2; i++) { const z = 0.4 + hash(i * 11) * 1.1, x = mod(hash(i * 13) * 2600 - this.cam.x * z * 0.5 + Math.sin(t * 0.5 + i) * 50, this.W + 40) - 20, y = mod(hash(i * 17) * 900 - t * 9 * z + Math.sin(t * 0.8 + i * 2) * 22, this.H * 0.95); glow(c, x, y, 5 + 7 * z, '255,244,180', 0.25 + 0.45 * Math.max(0, Math.sin(t * 1.3 + i * 1.9))); }
  }
  flag(c, x, y, t, h = 210, s = 1) { // a pennant in the honey label's colours
    const [a, b] = this.th.flag, top = y - h, w = 74 * s, d = 40 * s; c.lineCap = 'round'; c.strokeStyle = '#6b4526'; c.lineWidth = 8 * s; c.beginPath(); c.moveTo(x, y + 14); c.lineTo(x, top); c.stroke(); c.strokeStyle = '#a5743f'; c.lineWidth = 3 * s; c.stroke();
    const wv = u => Math.sin(t * 4.2 - u * 3.4 + x) * 6 * u * s; c.beginPath(); c.moveTo(x, top + 4); for (let u = 0; u <= 1.001; u += 0.125) c.lineTo(x + u * w, top + 4 + wv(u) + u * 5 * s); c.lineTo(x + w * 0.8, top + 4 + d / 2 + wv(0.8)); for (let u = 1; u >= -0.001; u -= 0.125) c.lineTo(x + u * w, top + 4 + d + wv(u) - u * 5 * s); c.closePath(); c.fillStyle = a; c.fill(); c.strokeStyle = 'rgba(60,30,10,.35)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = b; c.beginPath(); for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + Math.PI / 6; c.lineTo(x + w * 0.4 + Math.cos(q) * 11 * s, top + 4 + d / 2 + wv(0.4) + Math.sin(q) * 11 * s); } c.fill(); c.fillStyle = '#f0c04a'; c.beginPath(); c.arc(x, top - 2, 6 * s, 0, TAU); c.fill();
  }
}
