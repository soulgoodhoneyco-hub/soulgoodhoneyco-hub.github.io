// Pictures: sprite sheets, layered backgrounds, glows and ground patterns.
const base = new URL('../img/', import.meta.url).href, cache = {};
export let META = null;
const load = name => cache[name] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => { (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => { IMG[name] = i; ok(i); }); }; i.onerror = () => { delete cache[name]; no(new Error('picture ' + name)); }; i.src = base + name + '.webp'; });
export const IMG = {};
export async function loadAll(names, on) { META ||= await fetch(base + 'atlas.json').then(r => r.json()); let n = 0; await Promise.all(names.map(k => load(k).then(() => on?.(++n / names.length)))); }
export const stageArt = id => ['set', 'turf', 'rock', 'far', 'mid', 'near'].map(k => `${id}_${k}`);
export const SHEET = { hero: 'hero', props: 'props', boss: 'boss' };

// Draws one frame with its feet (or middle) at x, y. Sizes are in world units.
export function sprite(c, sheet, key, x, y, { s = 1, flip = false, rot = 0, a = 1, sx = 1, sy = 1, skew = 0 } = {}) {
  const m = META[sheet]?.[key], img = IMG[sheet === 'hero' || sheet === 'props' || sheet === 'boss' || sheet === 'beasts' ? sheet : sheet + '_set']; if (!m || !img) return;
  const [u, v, w, h, ax, ay, ppu] = m, k = s / ppu; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (skew) c.transform(1, 0, skew, 1, 0, 0); c.scale((flip ? -k : k) * sx, k * sy); if (a < 1) c.globalAlpha *= a; c.drawImage(img, u, v, w, h, -ax, -ay, w, h); c.restore();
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
