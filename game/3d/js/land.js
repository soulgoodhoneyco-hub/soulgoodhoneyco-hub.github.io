// The land: one continuous island that the route winds through. Fields, a river, a mountain lane, a cave, a honey slide and the temple valley.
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
const ridge = (x, y) => { let s = 0, a = 0.6; for (let i = 0; i < 4; i++) { s += (1 - Math.abs(noise(x, y))) * a; x = x * 2.1 + 3.3; y = y * 2.1 + 7.9; a *= 0.45; } return s; };

// ---------------------------------------------------------------- the route: x, y, z, half width
const POINTS = [
  [-6, 3, 26, 5], [-4, 3, 12, 5], [2, 3.2, 0, 4.5], [14, 4.6, -14, 4], [30, 7, -26, 4], [36, 7.6, -42, 4.2], [28, 5.6, -58, 4], [18, 5, -74, 3], [11, 5, -86, 2.6], [4, 5, -98, 2.6], [-4, 5.6, -109, 3.4],
  [-20, 9, -114, 3], [-37, 14, -122, 2.8], [-42, 18.5, -136, 2.8], [-31, 22.5, -147, 3], [-15, 25, -149, 3.2], [-3, 26, -155, 3.6],
  [4, 25, -166, 3.6], [6, 21, -178, 3.4], [-3, 16, -189, 3.4], [-15, 13, -197, 3], [-27, 12.4, -207, 2.4], [-35, 12.4, -219, 2.4], [-36, 14, -232, 3.2], [-27, 18, -243, 3.4], [-13, 20, -250, 3.6],
  [3, 20.6, -256, 3.4], [17, 20.4, -263, 3.2], [26, 18.6, -274, 3], [30, 12.6, -288, 3], [29, 6, -303, 3.2], [25, 4, -314, 5], [22, 4, -332, 17], [18, 4, -352, 7], [16, 4, -362, 7]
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
export const R = { bridge: [sAt(7.65), sAt(9.45)], lane: [sAt(10), sAt(16)], cave: [sAt(16), sAt(25)], cavern: [sAt(19.6), sAt(22.6)], slide: [sAt(27.6), sAt(30.7)], arena: sAt(31.4), end: sAt(33) };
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

// ---------------------------------------------------------------- the cave
export const LAKE = 11;
const swell = s => step(R.cavern[0] - 4, R.cavern[0] + 9, s) * (1 - step(R.cavern[1] - 9, R.cavern[1] + 4, s));
export const caveR = s => 4.3 + noise(s * 0.22, 3) * 0.7 + swell(s) * 9.5;
export const caveH = s => 6.2 + noise(s * 0.18, 9) * 0.9 + swell(s) * 8;
export const GAPS = [0.3, 0.52, 0.74].map(f => lerp(R.cavern[0], R.cavern[1], f)); // breaks in the causeway
function caveFloor(s, lat, y) {
  const q = Math.abs(lat) / caveR(s), k = swell(s);
  let drop = 0;
  if (k > 0.2) {
    const gap = GAPS.some(g => Math.abs(s - g + noise(lat, g) * 0.25) < 1.5) ? 1 : 0;
    drop = Math.max(step(2.5, 3.3, Math.abs(lat)) * step(0.2, 0.6, k), gap) * (4 * k) * (1 - step(0.86, 1, q));
  }
  return y + noise(s * 0.9, lat * 0.9) * 0.1 + 1.3 * step(0.72, 1, q) - drop;
}
export const deep = s => step(R.cave[0], R.cave[0] + 13, s) * (1 - step(R.cave[1] - 13, R.cave[1], s));

// ---------------------------------------------------------------- the open land
const I = r => Math.round(r * 2);
const OPEN = [[0, I(R.bridge[0])], [I(R.bridge[1]), I(R.cave[0])], [I(R.cave[1]), S.length - 1]];
const river = x => -93 - x * 0.1 + Math.sin(x / 17) * 5;
function wild(x, z) {
  const edge = Math.max(Math.abs(x + fbm(z / 40, 4) * 24) / 104, Math.abs(z + 168 + fbm(x / 40, 9) * 24) / 222);
  let h = 3.5 + fbm(x / 34, z / 34) * 6 + step(-30, 40, z) * 1.5;
  const far = Math.hypot(x - 14, z + 24); h += step(34, 70, far) * step(-88, -60, z) * (7 + ridge(x / 30, z / 30) * 7); // hills around the fields
  const cx = x + 8, cz = z + 192, dist = Math.hypot(cx, cz * (cz < 0 ? 0.72 : 1));
  const peak = 60 - dist * 0.66 + (ridge(x / 26, z / 26) - 0.75) * 20 * step(6, 40, dist) + fbm(x / 7, z / 7, 3) * 3.2;
  h = Math.max(h, lerp(h, peak, step(-8, 6, peak - h)));
  const rim = Math.hypot(x - 22, z + 334); h = lerp(h, 9 + ridge(x / 22, z / 22) * 15, step(21, 38, rim) * step(-300, -326, z)); if (rim < 24 && z < -312) h = Math.min(h, 4.4);
  h = lerp(-3.5, h, step(5, 17, Math.abs(z - river(x))));
  return lerp(h, -7, step(0.84, 1, edge));
}
function land(x, z) {
  let near = null;
  for (const [a, b] of OPEN) { const n = nearest(x, z, a, b); if (!near || n.d < near.d) near = n; }
  let h = wild(x, z);
  const c = nearest(x, z, I(R.cave[0]) + 4, I(R.cave[1]) - 4), r = caveR(c.s);
  if (c.d < r + 7) h = Math.max(h, lerp(c.y + caveH(c.s) + 2.6, h, step(r + 3, r + 7, c.d)));
  const mouth = Math.min(Math.abs(near.s - R.cave[0]), Math.abs(near.s - R.cave[1])), lane = near.s > R.lane[0] && near.s < R.slide[1];
  const fall = mouth < 6 ? 2.6 : lane ? 6 : 11, t = step(near.w, near.w + fall, near.d);
  const floor = near.y + noise(x * 0.8, z * 0.8) * 0.07 + step(near.w * 0.5, near.w, near.d) * noise(x * 0.4, z * 0.4) * 0.25;
  const bank = Math.min(Math.abs(near.s - R.bridge[0]), Math.abs(near.s - R.bridge[1])) < 2 ? 0.8 : 1;
  return { h: lerp(floor, h, Math.pow(t, bank)), path: 1 - step(near.w * 0.35, near.w * 0.95, near.d + noise(x * 0.7, z * 0.7) * 0.9), near };
}

export const CELL = 1.6, X0 = -112, Z0 = -396, NX = 141, NZ = 281;
export const H = new Float32Array(NX * NZ), PATHY = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const o = land(X0 + i * CELL, Z0 + j * CELL); H[j * NX + i] = o.h; PATHY[j * NX + i] = o.path; }
export function ground(x, z) { // height of the drawn triangles
  const fx = clamp((x - X0) / CELL, 0, NX - 1.001), fz = clamp((z - Z0) / CELL, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * NX + i;
  const a = H[k], b = H[k + 1], c = H[k + NX], d = H[k + NX + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
// What is underfoot. Returns height, a side limit where there are walls, and the kind of surface.
export function floor(x, z, y = 1e9, near = nearest(x, z)) {
  const { s, lat } = near, a = Math.abs(lat);
  if (inside(s, R.cave) && a < caveR(s) + 1.5 && y < near.y + caveH(s) + 2) return { y: caveFloor(s, clamp(lat, -caveR(s), caveR(s)), near.y), wall: caveR(s) - 1, kind: swell(s) > 0.5 ? 'cavern' : 'cave', near };
  if (inside(s, R.bridge) && a < 2.7 && y > near.y - 1.2) return { y: near.y, wall: 2.05, kind: 'bridge', near };
  const h = ground(x, z);
  if (inside(s, R.slide) && a < 3.1) return { y: Math.max(h, near.y + 0.12 + (a / 3) ** 4 * 0.5), wall: 2.75, kind: 'slide', near };
  return { y: h, kind: h < -0.15 ? 'water' : 'land', near };
}
export function slope(x, z) { const e = 0.8, dx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), dz = (ground(x, z + e) - ground(x, z - e)) / (2 * e); return { dx, dz, steep: Math.hypot(dx, dz) }; }

// ---------------------------------------------------------------- meshes
export function terrainGeometry(rows = 8) { // several strips, so what is off screen is skipped
  const out = [], per = Math.ceil((NZ - 1) / rows), cut = (x, z, h) => {
    const n = nearest(x, z, I(R.cave[0]) - 2, I(R.cave[1]) + 2), r = caveR(n.s);
    return n.i > I(R.cave[0]) - 1 && n.i < I(R.cave[1]) + 1 && Math.abs(n.lat) < r - 0.2 && n.d < r && h > n.y - 0.6 && h < n.y + caveH(n.s) * Math.sqrt(Math.max(0, 1 - (n.lat / r) ** 2)) + 0.4;
  };
  const N = new Float32Array(NX * NZ * 3);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const g = (a, b) => H[clamp(b, 0, NZ - 1) * NX + clamp(a, 0, NX - 1)], dx = (g(i - 1, j) - g(i + 1, j)) / (2 * CELL), dz = (g(i, j - 1) - g(i, j + 1)) / (2 * CELL), l = Math.hypot(dx, 1, dz); N.set([dx / l, 1 / l, dz / l], (j * NX + i) * 3); }
  for (let r = 0; r < rows; r++) {
    const j0 = r * per, j1 = Math.min(NZ - 1, j0 + per), pos = [], nor = [], pat = [], idx = [];
    for (let j = j0; j <= j1; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; pos.push(X0 + i * CELL, H[k], Z0 + j * CELL); nor.push(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); pat.push(PATHY[k]); }
    for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
      if (Math.max(H[j0 * NX + a], H[j0 * NX + b], H[j0 * NX + c], H[j0 * NX + d]) < -6.5) continue;
      for (const t of [[a, c, b], [b, c, d]]) {
        const P = t.map(q => [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]]); let gone = false;
        if (P[0][2] < -148 && P[0][2] > -258 && P[0][0] < 14 && P[0][0] > -52) for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.33, .33, .34], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.75, .25, 0], [0, .75, .25], [.25, 0, .75], [.25, .75, 0], [0, .25, .75], [.75, 0, .25]]) if (cut(...[0, 2, 1].map(q => P[0][q] * w[0] + P[1][q] * w[1] + P[2][q] * w[2]))) { gone = true; break; }
        if (!gone) idx.push(...t);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aPath', new THREE.Float32BufferAttribute(pat, 1)); g.setIndex(idx); g.computeBoundingSphere(); out.push(g);
  }
  return out;
}
export function caveGeometry(parts = 5) {
  const out = [], a = I(R.cave[0]) - 3, b = I(R.cave[1]) + 3, FL = 17, UP = 26, per = Math.ceil((b - a) / parts);
  for (let q = 0; q < parts; q++) {
    const pos = [], pat = [], idx = [], i0 = a + q * per, i1 = Math.min(b, i0 + per);
    for (let i = i0; i <= i1; i++) {
      const p = S[i], r = caveR(p.s), h = caveH(p.s), put = (lat, y, path) => { pos.push(p.x - p.tz * lat, y, p.z + p.tx * lat); pat.push(path); };
      const cav = swell(p.s) > 0.2;
      for (let k = 0; k < FL; k++) { const u = k / (FL - 1) * 2 - 1, lat = cav ? Math.sign(u) * (Math.abs(u) < 0.55 ? Math.abs(u) / 0.55 * 3.4 : 3.4 + (Math.abs(u) - 0.55) / 0.45 * (r - 3.4)) : u * r; put(lat, caveFloor(p.s, lat, p.y), 1 - step(0.45, 0.8, Math.abs(lat) / Math.min(r, 4.4))); }
      for (let k = 0; k <= UP; k++) {
        const t = k / UP * Math.PI, base = p.y + 1.3, n = 1 + fbm(p.s * 0.35 + 40, t * 2.6 + 11, 4) * 0.42 * Math.sin(Math.min(t, Math.PI - t) * 2 > 1 ? Math.PI / 2 : Math.min(t, Math.PI - t) * 2) , e = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 0.75);
        put(e * r * (0.5 + n * 0.5), base + Math.pow(Math.sin(t), 0.8) * (h - 1.3) * n, 0);
      }
    }
    const row = FL + UP + 1;
    for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < row; k++) { const A = i * row + k, B = i * row + (k + 1) % row, C = A + row, D = B + row; /* the last wall column closes onto the floor */ idx.push(A, B, C, B, D, C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPath', new THREE.Float32BufferAttribute(pat, 1)); g.setIndex(idx); g.computeVertexNormals(); out.push(g);
  }
  return out;
}
// A strip that follows the route, used for the honey slide.
export function ribbon(s0, s1, half, lift, cols = 8) {
  const pos = [], uv = [], idx = [], a = I(s0), b = I(s1);
  for (let i = a; i <= b; i++) { const p = S[i], end = Math.min(1, (i - a) / 4, (b - i) / 4); for (let k = 0; k <= cols; k++) { const u = k / cols * 2 - 1, lat = u * half; pos.push(p.x - p.tz * lat, p.y + (lift + u ** 4 * 0.5) * end - (1 - end) * 0.1, p.z + p.tx * lat); uv.push(u, p.s); } }
  for (let i = 0; i < b - a; i++) for (let k = 0; k < cols; k++) { const A = i * (cols + 1) + k, B = A + 1, C = A + cols + 1, D = C + 1; idx.push(A, B, C, B, D, C); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function heightTexture() { // for the grass: height, how grassy, steepness
  const d = new Float32Array(NX * NZ * 4);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = X0 + i * CELL, z = Z0 + j * CELL, st = slope(x, z).steep, h = H[k];
    const arena = Math.hypot(x - 22, z + 332) < 15 ? 0.25 : 1, ne = nearest(x, z), slide = ne.s > R.slide[0] - 1 && ne.s < R.slide[1] + 1 && ne.d < 5 ? 0 : 1;
    d[k * 4] = h; d[k * 4 + 1] = clamp((1 - PATHY[k] * 1.5) * (1 - step(0.55, 0.95, st)) * step(0.7, 1.8, h) * (1 - step(30, 42, h)) * (0.65 + fbm(x / 9, z / 9) * 0.9), 0, 1) * arena * slide; d[k * 4 + 2] = st; d[k * 4 + 3] = 1;
  }
  const t = new THREE.DataTexture(d, NX, NZ, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
