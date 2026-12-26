// All art is drawn here with the 2D canvas API: no image downloads and no bought assets.
const TAU = Math.PI * 2;
export const C = { honey: '#e3a82b', deep: '#b9770e', meadow: '#0f4825', sky: '#7db9ea', cream: '#fbf6ea', ink: '#17160f', wax: '#f2c75c', brown: '#5a3a12' };

function ell(g, x, y, rx, ry, fill, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); }
function line(g, pts, w, col) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.stroke(); }
export function hex(g, x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const px = x + r * Math.cos(a), py = y + r * Math.sin(a); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); }

// A bee seen from above, head to the right, in a 120 x 120 box. Six legs, four wings, banded abdomen.
export function drawBee(g, o = {}) {
  const kind = o.kind || 'worker', flap = o.flap || 0;
  const long = kind === 'queen' ? 1.35 : 1, fat = kind === 'drone' ? 1.18 : 1;
  g.save(); g.translate(60, 60);
  // legs
  [[-6, -1], [6, 0], [16, 1]].forEach(([x, k]) => [-1, 1].forEach(s => line(g, [x, s * 8, x + k * 7 - 3, s * 24, x + k * 12 - 5, s * 30], 3.2, '#2b1d0b')));
  // abdomen
  const ax = -20 - (long - 1) * 14, rx = 23 * long, ry = 16 * fat;
  ell(g, ax, 0, rx, ry, kind === 'drone' ? '#8a5a14' : '#e8a524');
  g.save(); g.beginPath(); g.ellipse(ax, 0, rx, ry, 0, 0, TAU); g.clip();
  g.fillStyle = '#2b1d0b';
  for (let i = 0; i < 4; i++) g.fillRect(ax - rx + 4 + i * rx * 0.46, -ry, rx * 0.2, ry * 2);
  g.restore();
  ell(g, ax + 2, -ry * 0.45, rx * 0.6, ry * 0.22, 'rgba(255,255,255,.25)');
  // thorax and head
  ell(g, 8, 0, 14, 13 * fat, '#6b4a16'); ell(g, 8, 0, 10, 9 * fat, '#c98f22');
  ell(g, 29, 0, 12, 13, '#3a2a10');
  const er = kind === 'drone' ? 9 : 6, ey = kind === 'drone' ? 6 : 9;
  [-1, 1].forEach(s => { ell(g, 31, s * ey, er * 0.85, er, '#120d06'); ell(g, 33, s * ey - 2, 2, 2, '#fff'); });
  [-1, 1].forEach(s => line(g, [38, s * 4, 47, s * 10, 54, s * (12 + flap * 2)], 2.6, '#2b1d0b'));
  // pollen baskets when loaded
  if (o.pollen) [-1, 1].forEach(s => ell(g, -3, s * 24, 6, 5, '#ffd21f'));
  // wings: fore pair and hind pair
  const spread = flap ? 0.55 : 1.05;
  [-1, 1].forEach(s => {
    g.save(); g.translate(8, s * 7); g.rotate(s * (Math.PI - spread));
    ell(g, 23 * fat, 0, 24 * fat, 10, 'rgba(220,240,255,.72)');
    ell(g, 15, s * 8, 15, 7, 'rgba(220,240,255,.6)', s * 0.35);
    line(g, [2, 0, 40 * fat, -s * 2], 1, 'rgba(70,90,110,.55)');
    g.restore();
  });
  if (kind === 'queen') { g.fillStyle = '#ffd94a'; g.beginPath(); g.moveTo(22, -16); g.lineTo(24, -27); g.lineTo(29, -20); g.lineTo(33, -29); g.lineTo(37, -20); g.lineTo(42, -26); g.lineTo(40, -15); g.closePath(); g.fill(); }
  g.restore();
}

export function drawFlower(g, petal, core, n = 5, r = 56) {
  const c = r + 4;
  for (let i = 0; i < n; i++) { const a = i * TAU / n; ell(g, c + Math.cos(a) * r * 0.52, c + Math.sin(a) * r * 0.52, r * 0.48, r * 0.33, petal, a); }
  for (let i = 0; i < n; i++) { const a = i * TAU / n; line(g, [c, c, c + Math.cos(a) * r * 0.6, c + Math.sin(a) * r * 0.6], 2, 'rgba(120,0,40,.28)'); }
  ell(g, c, c, r * 0.24, r * 0.24, core);
}
function drawPuff(g) { // Mimosa pudica (thottavadi)
  for (let i = 0; i < 70; i++) { const a = i * 2.4, d = 18 + (i % 7) * 4; line(g, [60, 60, 60 + Math.cos(a) * d, 60 + Math.sin(a) * d], 2, '#e58ac0'); ell(g, 60 + Math.cos(a) * d, 60 + Math.sin(a) * d, 2.4, 2.4, '#ffe36b'); }
}
function drawSpadix(g) { // coconut flower spray
  for (let i = -4; i <= 4; i++) { line(g, [60, 108, 60 + i * 8, 60, 60 + i * 13, 18 + Math.abs(i) * 6], 4, '#c9a43a'); for (let k = 0; k < 5; k++) ell(g, 60 + i * (6 + k * 1.6), 70 - k * 11 + Math.abs(i) * 3, 4, 5, '#f7e7a1'); }
}

export function drawCell(g, r, state) {
  const c = r + 2;
  hex(g, c, c, r); g.fillStyle = '#e9b53f'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#a9710f'; g.stroke();
  hex(g, c, c, r * 0.74); g.fillStyle = { empty: '#b87d14', dirty: '#a96f12', honey: '#d98e04', capped: '#f6d98a', pollen: '#b87d14', egg: '#b87d14', larva: '#b87d14', hole: '#2a1a06' }[state]; g.fill();
  if (state === 'honey') ell(g, c - r * 0.2, c - r * 0.22, r * 0.22, r * 0.12, 'rgba(255,255,255,.55)', -0.5);
  if (state === 'capped') { ell(g, c, c, r * 0.4, r * 0.34, '#f0cd74'); ell(g, c - 6, c - 6, r * 0.16, r * 0.1, '#fbe6ab'); }
  if (state === 'pollen') [[-.22, .1, '#e0651d'], [.2, -.1, '#f4c21f'], [.05, .26, '#d8a012'], [-.1, -.24, '#ef9b1c'], [.24, .22, '#c95a19']].forEach(p => ell(g, c + p[0] * r, c + p[1] * r, r * 0.2, r * 0.2, p[2]));
  if (state === 'egg') ell(g, c, c, r * 0.07, r * 0.24, '#fffdf4', 0.5);
  if (state === 'larva') {
    for (let i = 0; i < 9; i++) { const a = 0.55 + i * 0.6, s = r * (0.12 + 0.075 * Math.sin((i + 0.6) / 9 * Math.PI)); const x = c + Math.cos(a) * r * 0.3, y = c + Math.sin(a) * r * 0.3; ell(g, x, y, s + 2, s + 2, '#d9bd8c'); ell(g, x, y, s, s, '#fff6e2'); }
    ell(g, c + Math.cos(0.55) * r * 0.3, c + Math.sin(0.55) * r * 0.3, 3, 3, '#7a5a2c');
  }
  if (state === 'dirty') for (let i = 0; i < 9; i++) ell(g, c + Math.cos(i * 2.4) * r * 0.42 * ((i % 3 + 1) / 3), c + Math.sin(i * 2.4) * r * 0.42 * ((i % 3 + 1) / 3), 4 + i % 3, 3, '#4c3a1e');
  if (state === 'hole') line(g, [c - r * .5, c - r * .2, c - r * .1, c + r * .1, c + r * .15, c - r * .15, c + r * .5, c + r * .2], 3, '#7a5512');
}

function combBg(g, w, h) {
  g.fillStyle = '#5a3908'; g.fillRect(0, 0, w, h);
  const r = 34, dx = r * 1.5, dy = r * Math.sqrt(3);
  for (let i = 0; i * dx < w + r; i++) for (let j = 0; j * dy < h + dy; j++) {
    const x = i * dx, y = j * dy + (i % 2) * dy / 2;
    // the tile is 6 columns by 6 rows, so shading repeats on the same period
    hex(g, x, y, r - 2); g.fillStyle = ((i % 6) * 5 + (j % 6) * 3) % 6 === 0 ? '#8d5e10' : '#80540d'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#9d7119'; g.stroke();
    hex(g, x, y, r * 0.62); g.fillStyle = 'rgba(90,55,5,.35)'; g.fill();
  }
}

const SPEC = {
  bee0: [120, 120, g => drawBee(g)], bee1: [120, 120, g => drawBee(g, { flap: 1 })],
  beeP0: [120, 120, g => drawBee(g, { pollen: true })], beeP1: [120, 120, g => drawBee(g, { flap: 1, pollen: true })],
  queen: [120, 120, g => drawBee(g, { kind: 'queen' })], drone: [120, 120, g => drawBee(g, { kind: 'drone' })],
  'cell-empty': [92, 92, g => drawCell(g, 44, 'empty')], 'cell-dirty': [92, 92, g => drawCell(g, 44, 'dirty')],
  'cell-honey': [92, 92, g => drawCell(g, 44, 'honey')], 'cell-capped': [92, 92, g => drawCell(g, 44, 'capped')],
  'cell-pollen': [92, 92, g => drawCell(g, 44, 'pollen')], 'cell-egg': [92, 92, g => drawCell(g, 44, 'egg')],
  'cell-larva': [92, 92, g => drawCell(g, 44, 'larva')], 'cell-hole': [92, 92, g => drawCell(g, 44, 'hole')],
  comb: [306, 353.4, combBg],
  flowerRed: [120, 120, g => drawFlower(g, '#e0344a', '#ffd21f')], flowerPurple: [120, 120, g => drawFlower(g, '#9a5bd0', '#fff1a8', 6)],
  flowerWhite: [120, 120, g => drawFlower(g, '#fff8ee', '#f2a81d', 8)], puff: [120, 120, drawPuff], spadix: [120, 120, drawSpadix],
  drop: [80, 80, g => { g.beginPath(); g.moveTo(40, 6); g.bezierCurveTo(52, 30, 66, 40, 66, 52); g.arc(40, 52, 26, 0, Math.PI); g.bezierCurveTo(14, 40, 28, 30, 40, 6); g.fillStyle = '#6fc3f2'; g.fill(); ell(g, 31, 50, 6, 10, 'rgba(255,255,255,.6)', 0.4); }],
  stingless: [60, 60, g => { g.scale(0.5, 0.5); drawBee(g); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(15,10,5,.72)'; g.fillRect(0, 0, 120, 120); }],
  log: [180, 150, g => { g.fillStyle = '#6b4523'; g.beginPath(); g.roundRect(20, 20, 140, 110, 34); g.fill(); for (let i = 0; i < 6; i++) line(g, [34 + i * 22, 34, 30 + i * 22, 116], 4, '#52341a'); ell(g, 90, 82, 15, 12, '#c99a4a'); ell(g, 90, 84, 8, 6, '#1d1206'); }],
  wax: [80, 80, g => { [[30, 34], [52, 40], [38, 56]].forEach(p => { hex(g, p[0], p[1], 14); g.fillStyle = '#fff0b8'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#d9a536'; g.stroke(); }); }],
  bubble: [70, 70, g => { ell(g, 35, 30, 28, 26, '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(28, 52); g.lineTo(36, 66); g.lineTo(44, 52); g.fill(); g.fillStyle = '#c8231b'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 35, 31); }],
  ring: [130, 130, g => { g.beginPath(); g.arc(65, 65, 56, 0, TAU); g.setLineDash([14, 12]); g.lineWidth = 6; g.strokeStyle = '#fff7cf'; g.stroke(); }]
};

export function makeTextures(scene) {
  for (const [key, [w, h, draw]] of Object.entries(SPEC)) {
    if (scene.textures.exists(key)) continue;
    const t = scene.textures.createCanvas(key, w, h);
    draw(t.getContext(), w, h); t.refresh();
  }
}

// A small canvas for HTML cards and lists.
export function icon(name, size = 96, flap = 0) {
  const map = { bee: 'bee0', queen: 'queen', drone: 'drone', comb: 'cell-capped', egg: 'cell-egg', larva: 'cell-larva', wax: 'wax', flower: 'flowerRed', pollen: 'puff', drop: 'drop', resin: 'log', honey: 'cell-honey' };
  const [w, h, draw] = SPEC[flap ? 'bee1' : map[name] || 'bee0'];
  const c = document.createElement('canvas'), k = size / Math.max(w, h), dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = w * k * dpr; c.height = h * k * dpr; c.style.width = w * k + 'px'; c.style.height = h * k + 'px';
  const g = c.getContext('2d'); g.scale(k * dpr, k * dpr); draw(g, w, h); c.setAttribute('aria-hidden', 'true');
  return c;
}
