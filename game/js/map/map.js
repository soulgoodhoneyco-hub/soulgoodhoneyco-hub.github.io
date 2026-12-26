// The adventure map: a painted trail through four lands, climbed from the hive at the bottom to home at the top.
import * as A from './art.js';
import { LEVELS, BUILT } from '../content/levels.js';
import { save } from '../progress/save.js';
import { icon } from '../art/textures.js';
import { sfx } from '../audio/sfx.js';

const W = 1600, H = 3200, L = 530; // world size, and where the 540 wide middle column starts
const STOPS = [[170, 2930], [375, 2745], [180, 2545], [370, 2270], [165, 2070], [375, 1870], [180, 1600], [370, 1415], [165, 1225], [365, 950], [170, 750], [360, 555]].map(([x, y]) => [x + L, y]);
const LANDS = [
  { name: 'The Hive Tree', y: 3075 }, { name: 'The Flower Gardens', y: 2430 },
  { name: 'The Golden Comb Hills', y: 1750 }, { name: 'The Village Home', y: 1085 }
];
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A repeatable scatter so the map looks the same every visit.
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function segment(i) { // the curve from stop i to stop i + 1
  const [ax, ay] = STOPS[i], [bx, by] = STOPS[i + 1], m = (ay + by) / 2;
  return `C${ax} ${m} ${bx} ${m} ${bx} ${by}`;
}
const trail = (from, to) => `M${STOPS[from][0]} ${STOPS[from][1]}` + Array.from({ length: to - from }, (_, i) => segment(from + i)).join('');

function hill(y, col, edge, amp, phase) {
  let d = `M0 ${y}`;
  for (let x = 0; x <= W; x += 200) d += ` Q${x + 100} ${y - amp * (1 + 0.6 * Math.sin((x + phase) / 170))} ${x + 200} ${y}`;
  return `<path d="${d}V${H}H0Z" fill="${col}" stroke="${edge}" stroke-width="6"/>`;
}

function background() {
  const r = rng(77), out = [];
  out.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fd6ee"/><stop offset=".6" stop-color="#8bf6f3"/><stop offset="1" stop-color="#d7f3ff"/></linearGradient></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  // far mountains, then the four lands from top to bottom
  out.push('<path d="M0 520L190 300L330 430L560 190L760 420L930 270L1130 450L1360 240L1600 470V700H0Z" fill="#4eb09e"/><path d="M0 560L240 400L450 520L700 350L980 540L1240 390L1600 560V700H0Z" fill="#36716b"/>');
  out.push(hill(560, '#a8d63a', '#76a21f', 46, 0));
  out.push(hill(1120, '#ffc94a', '#e0962a', 70, 260));
  out.push(hill(1780, '#8cc63f', '#5f9a22', 56, 90));
  out.push(hill(2470, '#5cab34', '#23720f', 74, 400));
  // honeycomb patterns on the golden hills
  for (let i = 0; i < 60; i++) {
    const cx = r() * W, cy = 1180 + r() * 520, s = 16 + r() * 18;
    out.push(`<path d="M${cx + s} ${cy}L${cx + s / 2} ${cy + s * .87}L${cx - s / 2} ${cy + s * .87}L${cx - s} ${cy}L${cx - s / 2} ${cy - s * .87}L${cx + s / 2} ${cy - s * .87}Z" fill="${r() > .5 ? '#f8d273' : '#e9b03f'}" stroke="#d99f2e" stroke-width="3"/>`);
  }
  // water: a garden pond and a village backwater with a canoe
  out.push('<path d="M560 2185q70-58 190-30q70 30 10 70q-90 40-190 8q-50-22-10-48z" fill="#32d6f6" stroke="#c98064" stroke-width="12"/>');
  out.push('<path d="M-20 850q260-90 470 10q120 80 80 190q-60 80-280 40q-160-30-270 10z" fill="#29bdf2" stroke="#c98064" stroke-width="14"/><path d="M1200 660q190-40 420 30v180q-200-70-360-20q-120-70-60-190z" fill="#29bdf2" stroke="#c98064" stroke-width="14"/>');
  out.push('<path d="M300 960q70 38 190 0q-12 40-92 42q-74 0-98-42z" fill="#8a5a2b" stroke="#4a2c10" stroke-width="4"/>');
  // grass, flowers, bushes and rocks everywhere the trail is not
  const colours = ['#e0344a', '#ff8a3d', '#fff', '#9a5bd0', '#ff5a9a'];
  for (let i = 0; i < 520; i++) {
    const x = r() * W, y = 600 + r() * (H - 620);
    const nearTrail = x > L + 60 && x < L + 480 && y > 450 && y < 3010;
    const k = r();
    if (nearTrail && k < .8) { out.push(A.tuft(x, y, '#2f7d32', .7)); continue; }
    if (y > 1140 && y < 1740) { out.push(k < .5 ? A.tuft(x, y, '#b9770e') : A.flower(x, y, .55, '#fff', '#e39a12', 8)); continue; }
    if (k < .45) out.push(A.tuft(x, y));
    else if (k < .82) out.push(A.flower(x, y, .5 + r() * .6, colours[Math.floor(r() * colours.length)], '#ffd21f', 5 + Math.floor(r() * 3)));
    else if (k < .95) out.push(A.bush(x, y, .7 + r() * .7));
    else out.push(A.rock(x, y, .8));
  }
  // the great hive tree at the start
  out.push(`<g transform="translate(${L + 505} 2975) scale(1.2)">${A.trunk()}<g fill="#2b7436"><circle cx="-60" cy="-70" r="62"/><circle cx="20" cy="-104" r="74"/><circle cx="84" cy="-48" r="54"/></g><g fill="#47a84a"><circle cx="-44" cy="-92" r="40"/><circle cx="34" cy="-128" r="46"/></g></g>`);
  // beside each stop, its own little scene
  STOPS.forEach(([x, y], i) => {
    const side = x < L + 270 ? 1 : -1;
    out.push(`<g transform="translate(${x + side * 178} ${y - 14})"><ellipse cy="52" rx="86" ry="22" fill="rgba(40,70,20,.22)"/>${A.landmarks[i + 1]}</g>`);
  });
  return A.svg(W, H, out.join(''));
}

function piece(cls, x, y, html, vars = {}) {
  const d = document.createElement('div');
  d.className = 'mp ' + cls; d.style.left = x + 'px'; d.style.top = y + 'px';
  for (const k in vars) d.style.setProperty('--' + k, vars[k]);
  d.innerHTML = html;
  return d;
}

function decor() {
  const r = rng(12), list = [];
  list.push(piece('sun', L + 390, 40, A.sun()));
  [[L - 200, 40, 90], [L + 40, 130, 120], [L + 520, 210, 105], [L - 420, 250, 140], [L + 700, 60, 130]].forEach(([x, y, s], i) => list.push(piece('cloud', x, y, A.cloud(), { s: s + 's', d: -i * 17 + 's' })));
  list.push(piece('', L + 90, 160, A.finale()));
  [0, 1, 2].forEach(i => list.push(piece('smoke', L + 312, 180, A.smoke(), { d: -i * 1.3 + 's' })));
  [[L - 190, 2000], [L + 520, 2120], [L - 120, 1780], [L + 560, 1760], [L - 160, 560], [L + 560, 620], [L + 590, 2900], [L - 330, 2500], [L + 820, 1000], [L - 360, 1000]].forEach(([x, y], i) => list.push(piece('palm', x, y, A.palm(), { d: -i * .7 + 's' })));
  list.push(piece('swing', L - 175, 2690, A.hangingComb()), piece('swing', L + 565, 2560, A.hangingComb()));
  [[L + 40, 2180, '#ff8a3d', '#ffd21f'], [L + 470, 1960, '#4fb4ff', '#b8e4ff'], [L + 60, 1880, '#ff5a9a', '#ffc0d8'], [L + 440, 2380, '#ffd21f', '#fff3a6'], [L + 40, 640, '#9a5bd0', '#d8b8f5'], [L + 480, 1060, '#ff8a3d', '#ffd21f']].forEach(([x, y, a, b], i) => list.push(piece('flit', x, y, A.butterfly(a, b), { d: -i * 1.9 + 's', s: 9 + i + 's' })));
  [[L - 10, 2880], [L + 450, 2700], [L + 500, 2500], [L + 30, 2330], [L + 450, 1720], [L + 40, 1350], [L + 460, 880]].forEach(([x, y], i) => list.push(piece('buzz', x, y, A.tinyBee(), { d: -i * .9 + 's', s: 5 + i % 3 + 's' })));
  [[620, 2180], [690, 2200], [120, 900], [260, 980], [1330, 760]].forEach(([x, y], i) => list.push(piece('ripple', x, y, A.ripple(), { d: -i * .8 + 's' })));
  for (let i = 0; i < 26; i++) list.push(piece('twinkle', L + r() * 540, 1150 + r() * 560, A.sparkle(), { d: -r() * 3 + 's' }));
  for (let i = 0; i < 14; i++) list.push(piece('petal', L + r() * 540, 1900 + r() * 900, A.petal(), { d: -r() * 8 + 's', s: 6 + r() * 5 + 's' }));
  return list;
}

// Builds the map inside `layer`. onPick(level) is called when an open stop is chosen.
export function buildMap(layer, onPick, onReset) {
  const scroller = document.createElement('div'); scroller.className = 'world'; scroller.tabIndex = -1;
  const sizer = document.createElement('div'); sizer.className = 'world__size';
  const world = document.createElement('div'); world.className = 'world__art';
  const frontier = Math.max(0, LEVELS.findIndex(l => !save.done(l.n))); // first stop not yet finished

  world.append(piece('ground', 0, 0, background()));
  const road = d => `<path d="${d}" fill="none" stroke="#8a5a2b" stroke-width="50" stroke-linecap="round" opacity=".55"/><path d="${d}" fill="none" stroke="#f6dfa4" stroke-width="38" stroke-linecap="round"/>`;
  const all = trail(0, STOPS.length - 1) + `C${STOPS[11][0]} 470 ${L + 270} 470 ${L + 270} 390`;
  const walked = frontier > 0 ? `<path d="${trail(0, frontier)}" fill="none" stroke="#f0a81c" stroke-width="20" stroke-linecap="round"/>` : '';
  world.append(piece('road', 0, 0, A.svg(W, H, road(all) + walked + `<path d="${all}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 24"/>`)));
  world.append(...decor());

  LANDS.forEach(l => { const s = piece('sign', L + 270, l.y, ''); const h = document.createElement('h3'); h.textContent = l.name; s.append(h); world.append(s); });

  LEVELS.forEach((l, i) => {
    const [x, y] = STOPS[i], built = l.n <= BUILT, open = built && save.unlocked(l.n), stars = save.stars(l.n);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'stop' + (save.done(l.n) ? ' stop--done' : '') + (open ? '' : ' stop--shut') + (i === frontier && open ? ' stop--next' : '');
    b.style.left = x + 'px'; b.style.top = y + 'px';
    b.dataset.level = l.n; b.disabled = !open;
    const note = !built ? 'Coming soon' : !open ? 'Locked' : save.done(l.n) ? '' : 'Play';
    b.setAttribute('aria-label', `Level ${l.n}, ${l.title}. ${save.done(l.n) ? stars + ' of 3 stars' : note}`);
    b.innerHTML = `<span class="stop__gem">${l.n}</span>${save.done(l.n) ? `<span class="stop__stars">${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i></span>` : ''}<span class="stop__name"></span>`;
    const name = b.querySelector('.stop__name'); name.textContent = l.title;
    if (note) { const s = document.createElement('small'); s.textContent = note; name.append(s); }
    b.addEventListener('click', () => { sfx.tap(); onPick(l); });
    world.append(b);
  });

  const reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'restart'; reset.textContent = 'Start again from the beginning';
  reset.style.left = L + 270 + 'px'; reset.style.top = '3160px';
  reset.addEventListener('click', onReset);
  world.append(reset);

  // Thenu waits at the next stop, and flies there along the trail after a level.
  const bee = piece('hero', 0, 0, '');
  const body = document.createElement('div'); body.className = 'hero__body';
  const a = icon('bee', 84), c = icon('bee', 84, 1); a.className = 'hero__a'; c.className = 'hero__b';
  body.append(a, c); bee.append(body); world.append(bee);

  sizer.append(world); scroller.append(sizer); layer.replaceChildren(scroller);

  let scale = 1;
  const fit = () => {
    const vw = scroller.clientWidth, keep = scroller.scrollTop / scale;
    scale = Math.max(Math.min(vw / 540, 1.25), vw / W);
    world.style.transform = `translateX(${vw / 2 - (L + 270) * scale}px) scale(${scale})`;
    sizer.style.height = H * scale + 'px';
    scroller.scrollTop = keep * scale;
  };
  fit();

  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const put = (x, y, angle) => { bee.style.transform = `translate(${x}px, ${y}px)`; body.style.transform = `rotate(${angle}deg)`; };
  // Thenu hovers just above the stop, on the side away from its picture.
  const perch = i => [STOPS[i][0] + (STOPS[i][0] < L + 270 ? -62 : 62), STOPS[i][1] - 58];
  const centre = y => { scroller.scrollTop = y * scale - scroller.clientHeight * .55; };
  const from = Math.min(save.data.mapAt || 0, frontier);
  const facing = i => (STOPS[i][0] < L + 270 ? -25 : 205);

  if (from === frontier || still) { put(...perch(frontier), facing(frontier)); centre(STOPS[frontier][1]); }
  else {
    probe.setAttribute('d', trail(from, frontier));
    const len = probe.getTotalLength(), t0 = performance.now() + 500, dur = 2200;
    put(...perch(from), facing(from)); centre(STOPS[from][1]);
    const fly = now => {
      if (!scroller.isConnected) return;
      const k = Math.min(1, Math.max(0, (now - t0) / dur)), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      if (k >= 1) { put(...perch(frontier), facing(frontier)); sfx.good(); return; }
      const p = probe.getPointAtLength(len * e), q = probe.getPointAtLength(Math.min(len, len * e + 8));
      if (k > 0) { put(p.x, p.y - 40, Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI); centre(p.y); }
      requestAnimationFrame(fly);
    };
    requestAnimationFrame(fly);
  }
  if (from !== frontier) save.set('mapAt', frontier);

  const onResize = () => { if (!scroller.isConnected) window.removeEventListener('resize', onResize); else fit(); };
  window.addEventListener('resize', onResize);
  return scroller;
}
