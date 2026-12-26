// Scenery and creatures for the side-scrolling missions, all drawn with the canvas API.
import { drawBee } from './textures.js';

const TAU = Math.PI * 2;
function ell(g, x, y, rx, ry, fill, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); }
function line(g, pts, w, col) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.stroke(); }
function poly(g, pts, fill) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); }
function leaf(g, x, y, len, wid, a, fill) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -wid, len, 0); g.quadraticCurveTo(len * 0.5, wid, 0, 0); g.fillStyle = fill; g.fill(); line(g, [3, 0, len * 0.82, 0], 1.5, 'rgba(255,255,255,.22)'); g.restore(); }

function crown(g) { // coconut palm head, pivot at the centre
  const c = 130;
  [-3.05, -2.5, -1.9, -1.25, -0.6, -0.05, 0.55, 2.6].forEach((a, i) => {
    const ex = c + Math.cos(a) * 122, ey = c + Math.sin(a) * 90 + 34, mx = c + Math.cos(a) * 68, my = c + Math.sin(a) * 80 - 20;
    g.beginPath(); g.moveTo(c, c); g.quadraticCurveTo(mx, my, ex, ey); g.lineWidth = 4; g.strokeStyle = '#1f5a4a'; g.stroke();
    for (let k = 1; k < 13; k++) {
      const t = k / 13, u = 1 - t, x = u * u * c + 2 * u * t * mx + t * t * ex, y = u * u * c + 2 * u * t * my + t * t * ey;
      const dir = Math.atan2(2 * u * (my - c) + 2 * t * (ey - my), 2 * u * (mx - c) + 2 * t * (ex - mx));
      [-1, 1].forEach(s => leaf(g, x, y, 34 * (1 - t * 0.55), 6, dir + s * 1.05, i % 2 ? '#2f8a62' : '#48ad6e'));
    }
  });
  [[-12, 6], [8, 12], [2, -2]].forEach(([x, y]) => ell(g, c + x, c + y, 11, 12, '#8a6a22'));
}
function trunk(g, w, h) { poly(g, [14, h, 26, 0, 38, 0, 52, h], '#9a5f45'); for (let y = 14; y < h; y += 22) line(g, [18, y, 46, y + 4], 3, '#6e3f33'); }
function bush(g) {
  for (let i = 0; i < 46; i++) { const a = i * 2.399, d = 8 + (i % 9) * 7; leaf(g, 90 + Math.cos(a) * d, 70 + Math.sin(a) * d * 0.6, 30, 11, a, ['#4f9a2c', '#8cc63f', '#2f7d33'][i % 3]); }
}
function vine(g, w) {
  g.beginPath(); g.moveTo(w / 2, 0); g.bezierCurveTo(w / 2 - 20, 60, w / 2 + 22, 120, w / 2, 190); g.lineWidth = 4; g.strokeStyle = '#3d6a24'; g.stroke();
  for (let i = 0; i < 12; i++) { const y = 14 + i * 15, s = i % 2 ? 1 : -1; leaf(g, w / 2, y, 30 - i, 11, s > 0 ? 0.6 : Math.PI - 0.6, i % 3 ? '#4ea83f' : '#7cc44a'); }
}
function tuft(g) { for (let i = 0; i < 11; i++) line(g, [40 + (i - 5) * 3, 46, 40 + (i - 5) * 7, 8 + Math.abs(i - 5) * 4], 4, i % 2 ? '#5fb63c' : '#3f9a32'); }
function cloud(g) { [[60, 70, 42], [105, 52, 48], [160, 62, 40], [200, 78, 28], [30, 84, 26]].forEach(p => ell(g, p[0], p[1], p[2], p[2] * 0.8, '#fff')); g.fillStyle = '#fff'; g.fillRect(30, 76, 172, 34); ell(g, 115, 108, 100, 8, '#e3f4ff'); }
// Teal jungle mounds with palm silhouettes, tileable, with gaps where the sea shows through.
function jungle(g, w, h) {
  const at = fn => [-w, 0, w].forEach(o => fn(o));
  const mound = (cx, top, rx, base, leafA, leafB) => at(o => {
    for (let y = top; y < h; y += 13) {
      const half = rx * Math.min(1, 0.35 + (y - top) / (h - top));
      for (let x = -half; x <= half; x += 15) { const j = Math.abs(Math.round(x * 7 + y * 3 + cx)); ell(g, cx + o + x + j % 9 - 4, y + j % 11, 13, 11, j % 4 ? base : j % 8 ? leafA : leafB); }
    }
  });
  const palm = (x, y, col) => at(o => {
    line(g, [x + o - 8, y + 80, x + o, y], 7, col);
    [-2.9, -2.3, -1.2, -0.3, 0.35, 2.7].forEach(a => leaf(g, x + o, y, 44, 9, a, col));
  });
  palm(96, 62, '#3f7f7c'); palm(372, 92, '#3f7f7c');
  mound(60, 100, 92, '#4f9a94', '#62b0a4', '#3f8a86'); mound(350, 130, 104, '#4f9a94', '#62b0a4', '#3f8a86');
  palm(208, 104, '#2c4c57');
  mound(170, 168, 100, '#36716b', '#4eb09e', '#2c4c57'); mound(468, 160, 82, '#36716b', '#4eb09e', '#2c4c57');
  mound(276, 232, 90, '#2c4c57', '#36716b', '#314e5c'); mound(40, 236, 80, '#2c4c57', '#36716b', '#314e5c');
}
function ground(g, w, h) { // warm terracotta earth with a bright grass lip
  g.fillStyle = '#b46b52'; g.fillRect(0, 0, w, h);
  for (let y = 46; y < h; y += 16) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * TAU * 8 + y) * 2.5); g.lineWidth = 3; g.strokeStyle = y > 150 ? '#915146' : '#aa644f'; g.stroke(); }
  for (let i = 0; i < 26; i++) ell(g, (i * 73) % w, 46 + (i * 131) % (h - 52), 3 + i % 3, 2 + i % 2, i % 2 ? '#915146' : '#c98064');
  grassCap(g, w);
}
function grassCap(g, w) {
  g.fillStyle = '#76a21f'; g.fillRect(0, 0, w, 24);
  for (let x = 0; x < w; x += 16) { ell(g, x + 8, 23, 9, 9, '#76a21f'); g.beginPath(); g.arc(x + 8, 24, 9, 0, Math.PI); g.lineWidth = 3; g.strokeStyle = '#23720f'; g.stroke(); }
  g.fillStyle = '#a8d63a'; g.fillRect(0, 0, w, 8); g.fillStyle = '#d3f26a'; for (let x = 4; x < w; x += 24) g.fillRect(x, 2, 10, 3);
}
function stump(g, w, h) { g.fillStyle = '#7a5130'; g.fillRect(8, 16, w - 16, h - 16); for (let x = 18; x < w - 12; x += 16) line(g, [x, 24, x + 3, h], 3, '#5d3b20'); ell(g, w / 2, 16, w / 2 - 8, 14, '#c99a5b'); ell(g, w / 2, 16, w / 4, 7, '#a97c42'); }

function hornet(g, f) { // head faces left
  [-1, 1].forEach(s => ell(g, 62 + s * 10, 22 + f * 12, 26, 10, 'rgba(235,245,255,.75)', s * 0.5));
  [-10, 6, 20].forEach(x => line(g, [56 + x, 56, 50 + x, 76], 3, '#5a3a00'));
  ell(g, 80, 48, 32, 20, '#f2b51d', 0.18); [70, 86, 102].forEach(x => line(g, [x, 32, x - 4, 66], 6, '#3a2400'));
  poly(g, [110, 52, 122, 60, 108, 60], '#2b1d0b');
  ell(g, 45, 42, 17, 16, '#6b3b10'); ell(g, 24, 42, 15, 17, '#f2a51d'); ell(g, 18, 37, 6, 8, '#1d1206'); poly(g, [13, 52, 24, 56, 12, 62], '#4a2a00');
  line(g, [22, 27, 10, 14, 2, 14], 2.5, '#2b1d0b');
}
function beeEater(g, f) { // faces left
  poly(g, [96, 56, 150, 62, 118, 70], '#1f7a46'); line(g, [118, 64, 158, 66], 3, '#14512f');
  ell(g, 76, 54, 34, 20, '#2fae5c');
  g.save(); g.translate(72, 46); g.rotate(f ? 0.5 : -0.85); ell(g, 28, 0, 34, 11, '#27904d'); poly(g, [40, -8, 72, -2, 40, 8], '#c8702a'); g.restore();
  ell(g, 45, 42, 19, 17, '#3cc36a'); ell(g, 46, 34, 15, 8, '#d98a2b'); line(g, [26, 46, 64, 38], 6, '#1d1206'); ell(g, 38, 42, 5, 5, '#d5262b'); ell(g, 37, 41, 1.5, 1.5, '#fff');
  poly(g, [28, 42, 0, 54, 30, 50], '#241a10'); ell(g, 52, 56, 12, 8, '#7fd0e8');
}
function dragonfly(g, f) {
  [[60, -0.25], [84, 0.25]].forEach(([x, a]) => [-1, 1].forEach(s => ell(g, x + (s < 0 ? 0 : 4), 35 + s * (f ? 14 : 22), 8, f ? 16 : 24, 'rgba(220,245,255,.7)', a * s)));
  line(g, [60, 36, 134, 40], 7, '#1f9bb4'); for (let x = 76; x < 134; x += 13) line(g, [x, 33, x, 43], 2, '#0d4d5c');
  ell(g, 52, 36, 16, 10, '#2bb7a0'); ell(g, 32, 35, 11, 11, '#86d83a'); ell(g, 27, 31, 6, 7, '#1d3b12');
}
function mantis(g, f) {
  line(g, [70, 70, 58, 96], 4, '#3f7f22'); line(g, [90, 70, 104, 96], 4, '#3f7f22');
  ell(g, 86, 66, 30, 12, '#6fbf3a', 0.25); line(g, [68, 66, 46, 34], 11, '#7fcf44');
  poly(g, [30, 24, 56, 20, 46, 40], '#8fdc50'); ell(g, 33, 24, 5, 6, '#2a4a10'); line(g, [44, 22, 36, 4], 2, '#2a4a10');
  if (f) line(g, [52, 46, 24, 56, 4, 36], 6, '#5aa82e'); else line(g, [52, 46, 34, 62, 40, 42], 6, '#5aa82e');
}
function frog(g, f) {
  [-1, 1].forEach(s => ell(g, 55 + s * 34, 62, 20, 12, '#3f8f2c', s * 0.4)); ell(g, 55, 50, 40, 28, '#55ad38'); ell(g, 55, 60, 28, 16, '#d8ee9a');
  [-1, 1].forEach(s => { ell(g, 55 + s * 20, 24, 13, 13, '#55ad38'); ell(g, 55 + s * 20, 22, 7, 8, '#fff'); ell(g, 55 + s * 20, 20, 4, 5, '#17160f'); });
  if (f) ell(g, 55, 46, 12, 9, '#7a1f1f'); else line(g, [36, 46, 55, 52, 74, 46], 3, '#245215');
}
function ant(g, f) { // faces left
  [[24, -1], [34, 0], [44, 1]].forEach(([x, k]) => { line(g, [x, 24, x + k * 8 + (f ? 4 : -4), 40], 2.5, '#2b0f06'); });
  ell(g, 50, 22, 15, 11, '#8a2b12'); ell(g, 33, 23, 9, 7, '#6e1f0c'); ell(g, 18, 20, 11, 10, '#8a2b12'); ell(g, 13, 17, 3, 3, '#000'); line(g, [16, 12, 6, 2, 1, 6], 2, '#2b0f06');
}
function moth(g, f) { // wax moth caterpillar in a silk tube
  ell(g, 40, 96, 32, 9, 'rgba(255,255,255,.7)'); for (let i = 0; i < 7; i++) line(g, [40, 40 + i * 9, 10 + (i * 37) % 60, 100], 1.2, 'rgba(255,255,255,.55)');
  for (let i = 5; i >= 0; i--) ell(g, 40 + Math.sin(i + f) * 5, 30 + i * 13, 13, 11, i % 2 ? '#d9d2c3' : '#eee8da');
  ell(g, 40 + Math.sin(f) * 5, 22, 13, 12, '#8a5a2a'); [-1, 1].forEach(s => ell(g, 40 + s * 5, 19, 2.5, 2.5, '#160c03'));
}
function honeyDrop(g) { g.beginPath(); g.moveTo(22, 2); g.bezierCurveTo(30, 16, 40, 22, 40, 30); g.arc(22, 30, 18, 0, Math.PI); g.bezierCurveTo(4, 22, 14, 16, 22, 2); g.fillStyle = '#ffb81c'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#a86400'; g.stroke(); ell(g, 15, 29, 4, 7, 'rgba(255,255,255,.75)', 0.4); }
function gem(g) {
  const pts = []; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - TAU / 4; pts.push(36 + Math.cos(a) * 33, 36 + Math.sin(a) * 33); }
  poly(g, pts, '#ffcb2f'); for (let i = 0; i < 6; i++) poly(g, [36, 36, pts[i * 2], pts[i * 2 + 1], pts[(i * 2 + 2) % 12], pts[(i * 2 + 3) % 12]], ['#fff0a8', '#ffd84a', '#f0a80c', '#d98a00', '#eea914', '#ffe57a'][i]);
  g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(pts[i * 2], pts[i * 2 + 1]); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#8a5200'; g.stroke();
  ell(g, 27, 24, 7, 4, '#fff', -0.6);
}

const SPEC = {
  crown: [260, 260, crown], trunk: [66, 260, trunk], bush: [180, 140, bush], vine: [80, 200, vine], tuft: [80, 48, tuft], cloud: [230, 120, cloud],
  jungle: [512, 300, jungle], ground: [256, 256, ground], stump: [90, 300, stump], earth: [96, 256, (g, w, h) => ground(g, w, h)], cap: [96, 36, (g, w) => grassCap(g, w)],
  hornet0: [124, 84, g => hornet(g, 0)], hornet1: [124, 84, g => hornet(g, 1)], eater0: [160, 90, g => beeEater(g, 0)], eater1: [160, 90, g => beeEater(g, 1)],
  dfly0: [140, 70, g => dragonfly(g, 0)], dfly1: [140, 70, g => dragonfly(g, 1)], mantis0: [124, 100, g => mantis(g, 0)], mantis1: [124, 100, g => mantis(g, 1)],
  frog0: [110, 76, g => frog(g, 0)], frog1: [110, 76, g => frog(g, 1)], ant0: [68, 44, g => ant(g, 0)], ant1: [68, 44, g => ant(g, 1)],
  moth0: [80, 108, g => moth(g, 0)], moth1: [80, 108, g => moth(g, 2)],
  honeydrop: [44, 50, honeyDrop], gem: [72, 72, gem],
  bolt: [56, 36, g => { ell(g, 20, 18, 20, 8, 'rgba(255,170,20,.55)'); ell(g, 34, 18, 18, 14, '#ffb81c'); ell(g, 37, 18, 10, 8, '#fff6c2'); }],
  dorb: [56, 56, g => { ell(g, 28, 28, 27, 27, 'rgba(110,30,70,.45)'); ell(g, 28, 28, 19, 19, '#5b1030'); ell(g, 28, 28, 12, 12, '#d25a0a'); ell(g, 23, 22, 5, 4, '#ffd36a'); }],
  trap: [130, 130, g => { ell(g, 65, 65, 62, 62, 'rgba(150,60,20,.38)'); g.beginPath(); g.arc(65, 65, 60, 0, TAU); g.lineWidth = 5; g.strokeStyle = '#7a1f3a'; g.stroke(); ell(g, 42, 36, 14, 8, 'rgba(255,230,180,.7)', -0.6); }],
  goo: [128, 34, g => { g.fillStyle = '#5b1030'; g.beginPath(); g.roundRect(0, 8, 128, 26, 12); g.fill(); ell(g, 64, 14, 62, 10, '#8a2440'); [[24, 10, 8], [70, 7, 6], [101, 11, 9]].forEach(([x, y, r]) => { ell(g, x, y, r, r, '#b8491c'); ell(g, x - 2, y - 3, 2.5, 2, '#ffc27a'); }); }],
  flame: [30, 56, g => { poly(g, [2, 6, 28, 6, 15, 54], '#ff8a1c'); poly(g, [8, 6, 22, 6, 15, 36], '#ffe36b'); }],
  leaf: [30, 18, g => leaf(g, 1, 9, 28, 10, 0, '#8fd14a')], mote: [12, 12, g => ell(g, 6, 6, 5, 5, '#ffe58a')],
  flagpole: [60, 130, g => { line(g, [12, 126, 12, 8], 6, '#8a5f33'); poly(g, [15, 10, 56, 24, 15, 44], '#fff'); }],
  guard: [120, 120, g => drawBee(g)]
};

export function makeScenery(scene) {
  for (const [key, [w, h, draw]] of Object.entries(SPEC)) {
    if (scene.textures.exists(key)) continue;
    const t = scene.textures.createCanvas(key, w, h);
    draw(t.getContext(), w, h); t.refresh();
  }
}
export const SCENERY = SPEC;
