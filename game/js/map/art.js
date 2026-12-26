// Hand-drawn SVG pieces for the adventure map. Everything is generated here; no image files.
export const svg = (w, h, body, vb) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb || `0 0 ${w} ${h}`}" aria-hidden="true">${body}</svg>`;
const g = (x, y, body, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
const INK = '#4a2c10';
const el = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, col, w, extra = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const hexd = (x, y, r) => 'M' + [0, 1, 2, 3, 4, 5].map(i => `${(x + r * Math.cos(i * Math.PI / 3)).toFixed(1)} ${(y + r * Math.sin(i * Math.PI / 3)).toFixed(1)}`).join('L') + 'Z';
const hex = (x, y, r, fill, stroke = '#a9710f', sw = 3) => path(hexd(x, y, r), fill, `stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"`);

export const flower = (x, y, k, petal, core = '#ffd21f', n = 5) => g(x, y, Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n})">${el(0, -13, 9, 14, petal, `stroke="rgba(0,0,0,.18)" stroke-width="1.5"`)}</g>`).join('') + el(0, 0, 7, 7, core), k);
export const tuft = (x, y, col = '#2f7d32', k = 1) => g(x, y, line('M0 0q-3-14-10-20M0 0q0-18 2-24M0 0q4-12 11-17', col, 4), k);
export const bush = (x, y, k = 1, c = '#3f9a45') => g(x, y, el(0, 0, 46, 28, '#2b7436') + el(-24, -10, 26, 22, c) + el(8, -18, 30, 26, c) + el(30, -4, 24, 19, c) + el(-2, -24, 14, 10, '#6cbb5a'), k);
export const rock = (x, y, k = 1) => g(x, y, el(0, 6, 30, 12, 'rgba(0,0,0,.15)') + path('M-28 6q2-30 26-28q26 2 30 28z', '#b9ab93', `stroke="#8f8069" stroke-width="3"`) + line('M-12-10q8-9 18-6', '#d9cfbd', 4), k);

export const trunk = () => path('M-42 190q22-60 14-150q-30-20-52-62q34 14 58 26q-4-40 6-84q16 40 14 74q22-30 62-42q-24 34-46 56q-6 96 22 182q-20-12-38-6q-20-6-40 6z', '#8a5a2b', `stroke="${INK}" stroke-width="4"`) + line('M-8 170q10-60 2-130M14 160q-6-50 0-100', '#6d431c', 4);
export const palm = () => svg(220, 260, line('M112 256q-18-90 4-176', '#8a5a2b', 18) + line('M106 220h18M102 185h18M104 150h18M108 118h16', '#6d431c', 3) +
  ['M116 80q-50-52-108-10q56-8 108 10', 'M116 80q-20-72-86-66q50 18 86 66', 'M116 80q24-78 76-66q-48 14-76 66', 'M116 80q64-42 102 8q-52-18-102-8', 'M116 80q-58-8-90 48q36-36 90-48', 'M116 80q54 0 78 56q-30-40-78-56'].map((d, i) => path(d, i % 2 ? '#2f8a3b' : '#47a84a', `stroke="#1f6a2c" stroke-width="3" stroke-linejoin="round"`)).join('') +
  el(106, 90, 11, 13, '#a9712f') + el(126, 92, 11, 13, '#8f5b22') + el(117, 100, 10, 12, '#b77d38'));
export const cloud = () => svg(150, 70, path('M24 62q-24-2-20-22q4-16 24-14q4-24 34-22q24 2 28 20q26-10 40 8q22-2 18 18q-4 14-24 12z', '#fff', 'opacity=".92"'));
export const butterfly = (a, b) => svg(44, 36, `<g class="wing wing--l">${el(13, 12, 12, 10, a)}${el(15, 26, 9, 8, b)}</g><g class="wing wing--r">${el(31, 12, 12, 10, a)}${el(29, 26, 9, 8, b)}</g>` + line('M22 8v22M22 8l-5-6M22 8l5-6', INK, 3));
export const sun = () => svg(200, 200, `<g class="rays">${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30} 100 100)">${path('M92 34L100 4l8 30z', '#ffd75a')}</g>`).join('')}</g>` + el(100, 100, 56, 56, '#ffd23f') + el(100, 100, 44, 44, '#ffe68a') + line('M78 92q6-7 12 0M110 92q6-7 12 0M82 114q18 16 36 0', '#b9770e', 5));
export const sparkle = () => svg(24, 24, path('M12 0l3 9l9 3l-9 3l-3 9l-3-9l-9-3l9-3z', '#fff3a6'));
export const petal = () => svg(16, 16, el(8, 8, 7, 4, '#ff9fc0', 'transform="rotate(35 8 8)"'));
export const smoke = () => svg(30, 30, el(15, 15, 13, 12, '#fff', 'opacity=".75"'));
export const ripple = () => svg(70, 26, el(35, 13, 32, 10, 'none', 'stroke="#d9f4ff" stroke-width="3"'));
export const tinyBee = () => svg(34, 26, `<g class="flap">${el(13, 6, 7, 6, '#e8f6ff')}${el(21, 6, 6, 5, '#e8f6ff')}</g>` + el(17, 15, 12, 8, '#f2b124', `stroke="${INK}" stroke-width="1.5"`) + line('M13 8v14M19 8v14', INK, 3) + el(29, 14, 5, 5, INK));

// a curled, segmented grub
const grub = (x, y, r) => Array.from({ length: 9 }, (_, i) => { const a = .55 + i * .6, s = r * (.12 + .075 * Math.sin((i + .6) / 9 * Math.PI)); return el(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3, s + 1, s + 1, '#fff6e2', 'stroke="#c9a46a" stroke-width="1.5"'); }).join('') + el(x + Math.cos(.55) * r * .3, y + Math.sin(.55) * r * .3, 2.5, 2.5, '#7a5a2c');
const comb = (x, y, r, cells) => cells.map(([cx, cy, f]) => hex(x + cx * r * 1.55, y + cy * r * 1.75, r, f)).join('');
const Y = '#f6c84c', H = '#e39a12', CAP = '#fbe3a0';
export const hangingComb = () => svg(170, 190, line('M0 14q80-18 170 4', INK, 12) + path('M32 20q-20 100 52 160q76-60 54-160z', '#f0b53a', 'stroke="#a9710f" stroke-width="5"') + comb(64, 46, 17, [[0, 0, Y], [1, .5, H], [0, 1, CAP], [1, 1.5, Y], [0, 2, H], [1, 2.5, CAP], [0, 3, Y]]));

const jar = (x, y, k = 1) => g(x, y, el(0, 40, 34, 8, 'rgba(0,0,0,.2)') + path('M-28-26q-8 6-8 18v38q0 12 14 12h44q14 0 14-12v-38q0-12-8-18z', '#f0a81c', `stroke="${INK}" stroke-width="3.5"`) + path('M-30-20h60v10h-60z', '#ffd56a', 'opacity=".6"') + `<rect x="-28" y="-40" width="56" height="15" rx="5" fill="#8a5a2b" stroke="${INK}" stroke-width="3"/>` + hex(0, 14, 15, '#fbf6ea', '#b9770e') + line('M-22-10v34', '#fff0bf', 6, 'opacity=".8"'), k);
const box = (x, y, k = 1) => g(x, y, line('M-30 26v26M30 26v26', INK, 7) + `<rect x="-40" y="-22" width="80" height="50" rx="4" fill="#c58a46" stroke="${INK}" stroke-width="3.5"/><rect x="-46" y="-36" width="92" height="16" rx="3" fill="#8a5a2b" stroke="${INK}" stroke-width="3.5"/><rect x="-14" y="16" width="28" height="7" rx="3" fill="#2a1a08"/>` + line('M-40 2h80', '#8a5a2b', 3), k);
export const house = () => path('M-78 0h156v66h-156z', '#fbe7c2', `stroke="${INK}" stroke-width="4"`) + path('M-104 6l44-62h120l44 62z', '#c4492f', `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`) + line('M-86-12h172M-72-32h144M-40-54l-14 60M0-54v60M40-54l14 60', '#9c3522', 3) + `<rect x="36" y="-76" width="18" height="30" fill="#a63c27" stroke="${INK}" stroke-width="3"/><rect x="-18" y="24" width="36" height="42" rx="16" fill="#7a4a22" stroke="${INK}" stroke-width="3"/><rect x="-62" y="18" width="28" height="24" fill="#8fd0f0" stroke="${INK}" stroke-width="3"/><rect x="34" y="18" width="28" height="24" fill="#8fd0f0" stroke="${INK}" stroke-width="3"/>` + line('M-48 18v24M48 18v24', INK, 2) + line('M-96 8v58M96 8v58', '#8a5a2b', 8) + line('M-108 68h216', INK, 6);

// One little picture beside each stop, centred on 0,0 and about 130 wide.
export const landmarks = {
  1: g(-85, -95, path('M32 20q-20 100 52 160q76-60 54-160z', '#f0b53a', 'stroke="#a9710f" stroke-width="5"') + comb(64, 46, 17, [[0, 0, Y], [1, .5, H], [0, 1, CAP], [1, 1.5, Y], [0, 2, H], [1, 2.5, CAP], [0, 3, Y]]) + line('M0 18q80-18 170 4', INK, 12)),
  2: comb(-28, -28, 27, [[0, 0, Y], [1, .5, Y], [0, 1, Y]]) + grub(-28, -28, 27) + grub(14, -4, 27) + el(-28, 19, 6, 6, '#e0651d') + el(-20, 25, 6, 6, '#f4c21f'),
  3: flower(-28, -12, 1.7, '#e0344a') + path('M30-44q28 36 28 52a28 24 0 0 1-56 0q0-16 28-52z', '#6fc3f2', 'stroke="#2f86bd" stroke-width="4"') + el(20, 6, 6, 10, '#d9f4ff') + el(-4, 34, 17, 13, '#ffd21f', 'stroke="#b9770e" stroke-width="3"'),
  4: line('M-4-4c-40-60-84 16-30 30c26 8 44-44 70-44c44 0 30 62-6 48c-20-8-24-30-34-34', '#fff', 6, 'stroke-dasharray="2 13"') + flower(46, 34, 1.3, '#fff', '#f2a81d', 8) + el(-4, -4, 13, 9, '#f2b124', `stroke="${INK}" stroke-width="3"`),
  5: line('M0 62q-8-30 0-52', '#2f7d32', 8) + el(-22, 46, 22, 9, '#47a84a', 'transform="rotate(25 -22 46)"') + flower(0, -10, 2.9, '#ff5a7a', '#ffd21f', 6) + line('M0-10l26-40', '#ffd21f', 5) + el(28, -52, 7, 7, '#e0651d'),
  6: flower(-36, 18, 1.5, '#9a5bd0', '#fff1a8', 6) + flower(34, -20, 1.7, '#ff8a3d') + line('M-30 0q20-56 52-36', '#fff3a6', 6, 'stroke-dasharray="1 12"') + el(-4, -30, 6, 6, '#ffd21f') + el(8, -40, 4, 4, '#ffd21f') + bush(0, 52, .8),
  7: line('M-60-20q34-22 62 0q18 14 34 0M-52 6q30-16 52 2M-20 34q34-18 64 0', '#fff', 7) + el(8, -40, 16, 11, '#f2b124', `stroke="${INK}" stroke-width="3"`) + el(2, -54, 10, 8, '#e8f6ff') + path('M20-24q10 14 10 20a10 9 0 0 1-20 0q0-6 10-20z', '#ffc52e', 'stroke="#b9770e" stroke-width="2.5"'),
  8: [[-38, 0, 1], [38, 0, -1]].map(([x, y, s]) => g(x, y, `<g transform="scale(${s} 1)">` + el(-6, -20, 15, 10, '#e8f6ff') + el(-8, 2, 26, 17, '#f2b124', `stroke="${INK}" stroke-width="3"`) + line('M-18-12v28M-6-15v34', INK, 6) + el(20, 0, 12, 12, INK) + el(24, -4, 3, 3, '#fff') + '</g>')).join('') + el(0, 3, 9, 11, '#ffc52e', 'stroke="#b9770e" stroke-width="2.5"'),
  9: comb(-42, -36, 21, [[0, 0, CAP], [1, .5, Y], [2, 0, H], [0, 1, H], [1, 1.5, CAP], [2, 1, Y], [1, -.5, Y]]) + line('M38 40l18-14', '#fff', 5),
  10: el(20, -30, 30, 30, '#ffd23f') + line('M20-72v-12M56-48l12-8M58-12l13 6M-14-56l-10-9', '#ffd23f', 6) + comb(-34, 4, 25, [[0, 0, H], [1, .5, CAP]]) + line('M-64 48q16-12 32 0t32 0t32 0', '#fff', 5),
  11: box(8, 0, 1.15) + path('M-70 6h30v40h-30z', '#aab4bb', `stroke="${INK}" stroke-width="3"`) + path('M-70 6l8-18h14l8 18z', '#c9d1d6', `stroke="${INK}" stroke-width="3"`) + line('M-52-20q-12-10 0-20t0-20', '#fff', 6, 'opacity=".8"'),
  12: jar(-34, 4, 1) + jar(30, -12, 1.15) + jar(8, 28, .8)
};

export const finale = () => svg(360, 250, g(180, 110, house()) + g(62, 180, box(0, 0, .8)) + g(304, 186, jar(0, 0, 1.05)) + flower(30, 226, 1.1, '#e0344a') + flower(120, 214, .9, '#fff', '#f2a81d', 8) + flower(250, 224, 1, '#ff8a3d') + flower(336, 232, .8, '#9a5bd0'));
