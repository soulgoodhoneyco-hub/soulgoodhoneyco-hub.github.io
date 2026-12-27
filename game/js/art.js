// Pictures: sprite sheets, layered backgrounds, glows and ground patterns.
const base = new URL('../img/', import.meta.url).href, cache = {};
export let META = null;
const load = name => cache[name] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => { (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => { IMG[name] = finish(name, i); ok(IMG[name]); }); }; i.onerror = () => { delete cache[name]; no(new Error('picture ' + name)); }; i.src = base + name + '.webp' + (name === 'props' ? '?v=2' : ''); });
export const IMG = {};
// Two touches added once, as a picture loads: a rim of sunlight on the upper left of characters and objects, and moss in the cracks of the ground.
const RIM = { hero: 0.55, beasts: 0.45, boss: 0.4, props: 0.3 };
const MOSS = { sidr: 0.3, litchi: 0.6, wild: 0.95, amla: 0.5, puttu: 0.12, temple: 0.7 };
const blank = (w, h, o) => { const q = document.createElement('canvas'); q.width = w; q.height = h; return [q, q.getContext('2d', o)]; };
function finish(name, i) {
  if (RIM[name]) {
    const [q, d] = blank(i.width, i.height), [rim, r] = blank(i.width, i.height);
    r.drawImage(i, 0, 0); r.globalCompositeOperation = 'destination-out'; r.drawImage(i, 3, 4); r.clearRect(0, 0, i.width, 4); r.clearRect(0, 0, 3, i.height); r.globalCompositeOperation = 'source-in'; r.fillStyle = '#fff1cf'; r.fillRect(0, 0, i.width, i.height);
    d.drawImage(i, 0, 0); d.globalCompositeOperation = 'source-atop'; d.globalAlpha = RIM[name]; d.drawImage(rim, 0, 0); return q;
  }
  const [id, part] = name.split('_');
  if (part === 'set') { // trees sit a step darker than the things hanging in front of them
    const [q, d] = blank(i.width, i.height); d.drawImage(i, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(4,34,40,.2)'; for (const k of ['tree0', 'tree1']) { const m = META[id]?.[k]; if (m) d.fillRect(m[0], m[1], m[2], m[3]); } return q;
  }
  if (part !== 'rock') return i;
  const W = i.width, H = i.height, [q, d] = blank(W, H, { willReadFrequently: true }); d.drawImage(i, 0, 0); const img = d.getImageData(0, 0, W, H), a = img.data;
  let mean = 0; for (let p = 0; p < a.length; p += 4) mean += a[p] * 0.3 + a[p + 1] * 0.55 + a[p + 2] * 0.15; mean /= W * H;
  const wave = (n, at) => Float32Array.from({ length: n }, (_, k) => Math.sin(Math.PI * 2 * k / n * at)), x1 = wave(W, 3), x2 = wave(W, 7), y1 = wave(H, 2), y2 = wave(H, 5); // whole numbers of waves, so the tile still joins up
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p += 4) {
    const l = a[p] * 0.3 + a[p + 1] * 0.55 + a[p + 2] * 0.15, patch = 0.55 + 0.45 * (x1[x] * y1[y] + 0.6 * x2[(x + y) % W] * y2[y]); if (patch <= 0) continue;
    const m = Math.min(1, Math.max(0, (mean * 0.98 - l) / (mean * 0.35))) * Math.min(1, patch) * MOSS[id]; if (!m) continue; const v = l / mean * 0.8 + 0.35;
    a[p] += (74 * v - a[p]) * m; a[p + 1] += (128 * v - a[p + 1]) * m; a[p + 2] += (30 * v - a[p + 2]) * m;
  }
  d.putImageData(img, 0, 0); return q;
}
export async function loadAll(names, on) { META ||= await fetch(base + 'atlas.json?v=2').then(r => r.json()); let n = 0; await Promise.all(names.map(k => load(k).then(() => on?.(++n / names.length)))); }
export const stageArt = id => ['set', 'turf', 'rock', 'far', 'mid', 'deep', 'near', ...(id === 'wild' || id === 'amla' ? [] : ['peak'])].map(k => `${id}_${k}`);
export const SHEET = { hero: 'hero', props: 'props', boss: 'boss' };

// Draws one frame with its feet (or middle) at x, y. Sizes are in world units.
export function sprite(c, sheet, key, x, y, { s = 1, flip = false, rot = 0, a = 1, sx = 1, sy = 1, skew = 0, low = 1 } = {}) {
  const m = META[sheet]?.[key], img = IMG[sheet === 'hero' || sheet === 'props' || sheet === 'boss' || sheet === 'beasts' ? sheet : sheet + '_set']; if (!m || !img) return;
  const [u, v, w, h, ax, ay, ppu] = m, k = s / ppu; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (skew) c.transform(1, 0, skew, 1, 0, 0); c.scale((flip ? -k : k) * sx, k * sy); if (a < 1) c.globalAlpha *= a; c.drawImage(img, u, v + h * (1 - low), w, h * low, -ax, -ay + h * (1 - low), w, h * low); c.restore();
}
// The same, for things the player should notice: a soft dark edge lifts them off whatever is behind, and fruit that is as green as its tree is ripened.
const cuts = {}, RIPE = { amla: ['#f0d020', 0.5] };
export function standout(c, sheet, key, x, y, { s = 1, sx = 1, sy = 1, skew = 0, a = 1 } = {}) {
  const m = META[sheet]?.[key], img = IMG[sheet === 'props' ? sheet : sheet + '_set']; if (!m || !img) return; const [u, v, w, h, ax, ay, ppu] = m, P = 18;
  const q = cuts[sheet + key] ||= (() => {
    const [one, d] = blank(w, h), [out, o] = blank(w + P * 2, h + P * 2); d.drawImage(img, u, v, w, h, 0, 0, w, h);
    if (key === 'bunch' && RIPE[sheet]) { d.globalCompositeOperation = 'color'; d.globalAlpha = RIPE[sheet][1]; d.fillStyle = RIPE[sheet][0]; d.fillRect(0, 0, w, h); d.globalAlpha = 1; d.globalCompositeOperation = 'destination-in'; d.drawImage(img, u, v, w, h, 0, 0, w, h); }
    o.shadowColor = 'rgba(6,20,26,.9)'; for (const r of [14, 5]) { o.shadowBlur = r; o.drawImage(one, P, P); } o.shadowColor = 'transparent'; o.drawImage(one, P, P); return out;
  })(), k = s / ppu; c.save(); c.translate(x, y); if (skew) c.transform(1, 0, skew, 1, 0, 0); c.scale(k * sx, k * sy); if (a < 1) c.globalAlpha *= a; c.drawImage(q, -ax - P, -ay - P); c.restore();
}
export const has = (sheet, key) => !!META[sheet]?.[key];

const glows = {};
export function glow(c, x, y, r, rgb, a = 1) { // a soft light, added on top
  const g = glows[rgb] ||= (() => { const q = document.createElement('canvas'); q.width = q.height = 128; const d = q.getContext('2d'), t = d.createRadialGradient(64, 64, 0, 64, 64, 64); t.addColorStop(0, `rgba(${rgb},1)`); t.addColorStop(0.25, `rgba(${rgb},.55)`); t.addColorStop(0.6, `rgba(${rgb},.14)`); t.addColorStop(1, `rgba(${rgb},0)`); d.fillStyle = t; d.fillRect(0, 0, 128, 128); return q; })();
  const op = c.globalCompositeOperation, al = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.max(0, Math.min(1, a)); c.drawImage(g, x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = op; c.globalAlpha = al;
}
const balls = {};
export function ball(c, x, y, r, light, dark, spin = 0) { // a glossy ball of honey
  const g = balls[light + dark] ||= (() => { const q = document.createElement('canvas'); q.width = q.height = 128; const d = q.getContext('2d'), t = d.createRadialGradient(46, 42, 4, 64, 64, 62); t.addColorStop(0, '#fff'); t.addColorStop(0.16, light); t.addColorStop(0.75, dark); t.addColorStop(1, light); d.fillStyle = t; d.beginPath(); d.arc(64, 64, 62, 0, 7); d.fill(); d.strokeStyle = 'rgba(255,255,255,.35)'; d.lineWidth = 5; d.beginPath(); d.arc(64, 64, 50, 0.4, 1.7); d.stroke(); return q; })();
  c.save(); c.translate(x, y); c.rotate(spin); c.drawImage(g, -r, -r, r * 2, r * 2); c.restore();
}
