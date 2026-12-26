// The land: one great cave, small enough to see across. The route drops from the entrance ledge, curves round the gardens, crosses the pool, climbs the far wall and slides down to the temple.
import * as THREE from '../vendor/three.min.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; // also works when b is smaller than a

// ---------------------------------------------------------------- noise
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += noise(x, y) * a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; };

// ---------------------------------------------------------------- the route: x, y, z, half width
const POINTS = [
  [-15, 10, 37.5, 5], [-15.5, 10, 33, 4.4], [-11.5, 9, 27.5, 3.8], [-1, 7.2, 24, 3.6], [13, 5.8, 25, 3.8], [25, 4.4, 23, 3.8], [32, 3.2, 14, 3.8], [31.5, 2.2, 3, 3.6], [24.5, 1.7, -4, 3],
  [15, 1.7, -7, 2.2], [3, 1.7, -4.5, 2.2], [-9, 1.7, -5, 2.2], [-18, 2, -3, 3.2], [-28, 4, -0.5, 3.6], [-35.5, 7.4, -7, 3.4], [-35, 11, -16.5, 3.4], [-27.5, 13, -22.5, 3.4],
  [-18, 12.2, -22.5, 3], [-7, 8, -21.5, 3], [2.5, 4.2, -24, 3.4], [4, 3, -31, 6], [2, 3, -43, 13.5], [2, 3, -51, 8]
];
const curve = new THREE.CatmullRomCurve3(POINTS.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
const LEN = Math.floor(curve.getLength());
export const S = []; // one sample per half metre
{
  curve.arcLengthDivisions = 2000; const n = LEN * 2;
  for (let i = 0; i <= n; i++) {
    const t = curve.getUtoTmapping(i / n), p = curve.getPoint(t), k = t * (POINTS.length - 1), a = Math.floor(Math.min(k, POINTS.length - 2));
    S.push({ x: p.x, y: p.y, z: p.z, w: lerp(POINTS[a][3], POINTS[a + 1][3], smoothstep(k - a, 0, 1)), s: i / 2, k });
  }
  S.forEach((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; });
}
export const length = S.length / 2 - 0.5;
const sAt = k => S.find(p => p.k >= k).s; // distance along the route at a control point
export const R = { garden: [sAt(3), sAt(6)], pool: [sAt(8.15), sAt(11.75)], climb: [sAt(12.6), sAt(15.6)], slide: [sAt(16.7), sAt(19.2)], arena: sAt(20.3), end: sAt(22) };
export const ARENA = { x: 2, y: 3, z: -43, r: 13.5 };
export const at = s => S[clamp(Math.round(s * 2), 0, S.length - 1)];
export const spot = (s, lat = 0) => { const p = at(s); return { x: p.x - p.tz * lat, z: p.z + p.tx * lat, y: p.y, p }; };
// Nearest place on the route. lat is the signed distance to the side (right is positive).
export function nearest(x, z, from = 0, to = S.length - 1) {
  let best = 1e9, bi = from;
  for (let i = from; i <= to; i += 6) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
  for (let i = Math.max(from, bi - 6); i <= Math.min(to, bi + 6); i++) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
  const p = S[bi], along = clamp((x - p.x) * p.tx + (z - p.z) * p.tz, -0.5, 0.5), q = S[clamp(bi + Math.sign(along), 0, S.length - 1)], f = Math.abs(along) * 2;
  return { i: bi, s: p.s + along, lat: -(x - p.x) * p.tz + (z - p.z) * p.tx, d: Math.sqrt(best), y: lerp(p.y, q.y, f), w: p.w };
}
const inside = (s, r, pad = 0) => s > r[0] - pad && s < r[1] + pad;

// ---------------------------------------------------------------- the cave shell
export const CX = 0, CZ = -8, RX = 45, RZ = 62, BASE = -3, TOP = 36, WATER = 0.45;
export const HOLES = [[-13, 20, 9.5], [15, -9, 11], [0, -40, 9], [29, 24, 6.5]]; // daylight falls through these
const wobble = a => 1 + noise(Math.cos(a) * 2.1 + 5, Math.sin(a) * 2.1 + 9) * 0.07;
export const rho = (x, z) => { const u = (x - CX) / RX, v = (z - CZ) / RZ; return Math.hypot(u, v) / wobble(Math.atan2(v, u)); }; // 0 in the middle, 1 at the wall
export const roof = (x, z) => { const p = Math.acos(Math.min(1, Math.pow(rho(x, z), 1 / 0.6))); return BASE + TOP * Math.pow(Math.sin(p), 0.9); };
export const WALL = 0.885; // how close to the wall anyone can get

// Stones in the pool and islands in the air, all six-sided.
export const stones = [];
for (let s = R.pool[0] + 1.6, i = 0; s < R.pool[1] - 0.6; s += 3.9, i++) { const p = S[Math.round(s * 2)]; stones.push({ x: p.x + p.tz * (i % 2 ? 0.7 : -0.7), z: p.z - p.tx * (i % 2 ? 0.7 : -0.7), y: 1.55 + (i % 3) * 0.22, r: 1.65, kind: 'stone' }); }
for (const [x, y, z, r] of [[8, 14, 10, 2.6], [-10, 17, 4, 2.4], [16, 19, -16, 2.6], [30, 12, -14, 2.2], [-24, 21, 12, 2.3]]) stones.push({ x, y, z, r, kind: 'island' });

// ---------------------------------------------------------------- the ground
const I = r => Math.round(r * 2);
const OPEN = [[0, I(R.pool[0])], [I(R.pool[1]), S.length - 1]];
export const pool = (x, z) => { const u = (x - 4) / 23.5, v = (z + 5) / 9.6; return Math.hypot(u, v) + noise(x * 0.16, z * 0.16) * 0.12; };
function land(x, z) {
  let near = null, sum = 0, tot = 0;
  for (const [a, b] of OPEN) { const n = nearest(x, z, a, b); if (!near || n.d < near.d) near = n; for (let i = a; i <= b; i += 5) { const q = S[i], w = 1 / Math.pow((q.x - x) ** 2 + (q.z - z) ** 2 + 6, 2); sum += q.y * w; tot += w; } }
  const e = rho(x, z); let h = sum / tot + (fbm(x / 9, z / 9) * 2.6 + 0.9) * step(0, 7, near.d - near.w) + step(0.8, 1, e) * 8;
  h = lerp(h, -0.75 + noise(x * 0.3, z * 0.3) * 0.3, step(1.06, 0.8, pool(x, z)));
  const lane = near.s > R.climb[0] && near.s < R.slide[1], t = step(near.w, near.w + (lane ? 4.5 : 6), near.d), floor = near.y + noise(x * 0.8, z * 0.8) * 0.07 + step(near.w * 0.5, near.w, near.d) * noise(x * 0.4, z * 0.4) * 0.22;
  return { h: lerp(floor, h, t), path: 1 - step(near.w * 0.35, near.w * 0.95, near.d + noise(x * 0.7, z * 0.7) * 0.9) };
}
export const CELL = 1, X0 = -50, Z0 = -74, NX = 101, NZ = 133;
export const H = new Float32Array(NX * NZ), PATHY = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; if (rho(x, z) > 1.12) { H[j * NX + i] = 9; continue; } const o = land(x, z); H[j * NX + i] = o.h; PATHY[j * NX + i] = o.path; }
export function ground(x, z) { // height of the drawn triangles
  const fx = clamp((x - X0) / CELL, 0, NX - 1.001), fz = clamp((z - Z0) / CELL, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * NX + i;
  const a = H[k], b = H[k + 1], c = H[k + NX], d = H[k + NX + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// What is underfoot: height and the kind of surface.
export function floor(x, z, y = 1e9, near = nearest(x, z)) {
  for (const p of stones) if (y > p.y - 0.75 && Math.hypot(x - p.x, z - p.z) < p.r) return { y: p.y, kind: 'stone', near };
  const h = ground(x, z), a = Math.abs(near.lat);
  if (inside(near.s, R.slide) && a < 3.1 && near.d < 3.6) return { y: Math.max(h, near.y + 0.12 + (a / 3) ** 4 * 0.5), wall: 2.75, kind: 'slide', near };
  return { y: h, kind: h < WATER - 0.12 ? 'water' : Math.hypot(x - ARENA.x, z - ARENA.z) < 9 ? 'stone' : 'land', near };
}
export function slope(x, z) { const e = 0.8, dx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), dz = (ground(x, z + e) - ground(x, z - e)) / (2 * e); return { dx, dz, steep: Math.hypot(dx, dz) }; }
// Keeps a point inside the shell. Returns true when it was moved.
export function contain(p, top = 2.4, max = WALL) {
  let hit = false; const e = rho(p.x, p.z); if (e > max) { p.x = CX + (p.x - CX) * max / e; p.z = CZ + (p.z - CZ) * max / e; hit = true; }
  const r = roof(p.x, p.z) - 2.2 - top; if (p.y > r) { p.y = Math.max(r, ground(p.x, p.z)); hit = true; } return hit;
}

// ---------------------------------------------------------------- meshes
export function terrainGeometry(rows = 4) { // several strips, so what is off screen is skipped
  const out = [], per = Math.ceil((NZ - 1) / rows), N = new Float32Array(NX * NZ * 3);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const g = (a, b) => H[clamp(b, 0, NZ - 1) * NX + clamp(a, 0, NX - 1)], dx = (g(i - 1, j) - g(i + 1, j)) / (2 * CELL), dz = (g(i, j - 1) - g(i, j + 1)) / (2 * CELL), l = Math.hypot(dx, 1, dz); N.set([dx / l, 1 / l, dz / l], (j * NX + i) * 3); }
  for (let r = 0; r < rows; r++) {
    const j0 = r * per, j1 = Math.min(NZ - 1, j0 + per), pos = [], nor = [], pat = [], idx = [];
    for (let j = j0; j <= j1; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; pos.push(X0 + i * CELL, H[k], Z0 + j * CELL); nor.push(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); pat.push(PATHY[k]); }
    for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < NX - 1; i++) { if (rho(X0 + (i + 0.5) * CELL, Z0 + (j0 + j + 0.5) * CELL) > 1.08) continue; const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aPath', new THREE.Float32BufferAttribute(pat, 1)); g.setIndex(idx); g.computeBoundingSphere(); out.push(g);
  }
  return out;
}
export function shellGeometry(around = 150, upward = 46) {
  const pos = [], idx = [], P = (i, k) => {
    const a = i / around * Math.PI * 2, t = k / upward * Math.PI / 2, w = wobble(a), c = Math.pow(Math.cos(t), 0.6), y = BASE + TOP * Math.pow(Math.sin(t), 0.9), ca = Math.cos(a), sa = Math.sin(a);
    const n = (fbm(ca * 5 + y * 0.11 + 30, sa * 5 + y * 0.16 + 7, 5) * 5.2 + Math.abs(noise(a * 19 + y * 0.05, y * 0.13)) * 1.4) * Math.min(1, k / 5) * Math.min(1, (upward - k) / 5); // buttresses and hollows
    return [CX + ca * (RX * w * c + n * c), y - n * (1 - c) * 0.8, CZ + sa * (RZ * w * c + n * c)];
  };
  for (let k = 0; k <= upward; k++) for (let i = 0; i <= around; i++) pos.push(...P(i % around, k));
  const row = around + 1; for (let k = 0; k < upward; k++) for (let i = 0; i < around; i++) { const A = k * row + i, B = A + 1, C = A + row, D = C + 1; if (k > 9) { const x = (pos[A * 3] + pos[D * 3]) / 2, z = (pos[A * 3 + 2] + pos[D * 3 + 2]) / 2; if (HOLES.some(h => Math.hypot(x - h[0], z - h[1]) < h[2] * (1 + noise(x * 0.5, z * 0.5) * 0.28))) continue; } idx.push(A, B, C, B, D, C); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let k = 0; k <= upward; k++) { const a = k * row, b = a + around, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
// A strip that follows the route, used for the honey slide.
export function ribbon(s0, s1, half, lift, cols = 8) {
  const pos = [], uv = [], idx = [], a = I(s0), b = I(s1);
  for (let i = a; i <= b; i++) { const p = S[i], end = Math.min(1, (i - a) / 4, (b - i) / 4); for (let k = 0; k <= cols; k++) { const u = k / cols * 2 - 1, lat = u * half; pos.push(p.x - p.tz * lat, p.y + (lift + u ** 4 * 0.5) * end - (1 - end) * 0.1, p.z + p.tx * lat); uv.push(u, p.s); } }
  for (let i = 0; i < b - a; i++) for (let k = 0; k < cols; k++) { const A = i * (cols + 1) + k, B = A + 1, C = A + cols + 1, D = C + 1; idx.push(A, B, C, B, D, C); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function heightTexture() { // for the tufts: height, how thick, steepness
  const d = new Float32Array(NX * NZ * 4);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = X0 + i * CELL, z = Z0 + j * CELL, st = slope(x, z).steep, h = H[k], ne = nearest(x, z), off = (inside(ne.s, R.slide, 1) && ne.d < 5) || Math.hypot(x - ARENA.x, z - ARENA.z) < 11.5 || rho(x, z) > 0.97;
    d[k * 4] = h; d[k * 4 + 1] = off ? 0 : clamp((1 - PATHY[k] * 1.5) * (1 - step(0.6, 1, st)) * step(0.7, 1.2, h) * (0.55 + fbm(x / 7, z / 7) * 1.1), 0, 1); d[k * 4 + 2] = st; d[k * 4 + 3] = 1;
  }
  const t = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
