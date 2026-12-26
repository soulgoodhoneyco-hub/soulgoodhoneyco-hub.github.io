// Puts the cave together: shell, ground, pool, blossom trees, crystals, stonework and the hive temple.
import * as THREE from '../vendor/three.min.js';
import * as L from './land.js';
import * as K from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { lerp } = THREE.MathUtils, R = L.R, rnd = K.rnd;
const mix = (a, b) => a + rnd() * (b - a);

// Stone pieces are gathered per site and drawn as one mesh.
class Site {
  constructor() { this.parts = []; }
  add(g, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (!/position|normal/.test(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s))); this.parts.push(g); return this;
  }
  build(scene, mat, x = 0, y = 0, z = 0, ry = 0) { const g = THREE.mergeGeometries(this.parts), m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; }
}
function block(w, h, d, b = 0.07) { // a cut stone with worn edges
  const s = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; s.moveTo(-a, -c).lineTo(a, -c).lineTo(a, c).lineTo(-a, c).closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 }); g.translate(0, 0, -(d / 2 - b)); return g;
}
const hexPath = (C, r, turn = 0) => { const p = new C(); for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + turn; p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return p; };
function hexRing(r, t, d, turn = 0) { const s = hexPath(THREE.Shape, r + t, turn); s.holes.push(hexPath(THREE.Path, r, turn)); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g; }
function prism(r, h, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, h, 6).toNonIndexed(); g.translate(0, h / 2, 0); g.computeVertexNormals(); return g; }
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);

function column(site, x, y, z, h, broken = false) {
  site.add(prism(0.95, 0.35), x, y - 0.1, z).add(prism(0.75, 0.3, 0.68), x, y + 0.25, z);
  const drums = Math.max(1, Math.round((h - 1) / 1.1)), n = broken ? Math.max(1, Math.floor(drums * mix(0.35, 0.8))) : drums;
  for (let i = 0; i < n; i++) site.add(prism(0.56 - i * 0.012, 1.08, 0.55 - i * 0.012), x + mix(-0.02, 0.02), y + 0.55 + i * 1.1, z + mix(-0.02, 0.02), mix(-0.05, 0.05));
  if (!broken) site.add(prism(0.6, 0.3, 0.85), x, y + 0.55 + n * 1.1, z).add(block(1.9, 0.35, 1.9), x, y + 1.02 + n * 1.1, z);
  else site.add(prism(0.55, 0.45, 0.4), x + 0.03, y + 0.5 + n * 1.1, z, 0.4, 0.12);
  return y + 1.2 + n * 1.1;
}

export function build(scene, phone) {
  const out = { lamps: [], flames: [], solids: [], drips: [], splash: [] }, k = phone ? 0.6 : 1, A = L.ARENA;
  const stone = K.stoneMaterial(0xffe2b8), cm = K.caveMaterial(), tm = K.terrainMaterial(), M = K.models;
  for (const g of L.terrainGeometry(4)) { const m = new THREE.Mesh(g, tm); m.receiveShadow = true; scene.add(m); }
  { const m = new THREE.Mesh(L.shellGeometry(phone ? 110 : 150, phone ? 34 : 46), cm); m.castShadow = true; scene.add(m); out.shell = m; }
  out.water = K.water(scene);
  const flame = (x, y, z) => out.flames.push(V(x, y, z));
  const inRing = (x, z, pad = 0) => Math.hypot(x - A.x, z - A.z) < A.r + pad;
  const clear = (x, z, pad) => { const n = L.nearest(x, z); return n.d > n.w + pad && !inRing(x, z, pad) && L.rho(x, z) < 0.93; };
  const wet = (x, z) => L.ground(x, z) < L.WATER + 0.25;
  const anywhere = (pad, max = 0.9) => { for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * max, x = L.CX + Math.cos(a) * r * L.RX, z = L.CZ + Math.sin(a) * r * L.RZ; if (clear(x, z, pad) && !wet(x, z)) return { x, y: L.ground(x, z), z }; } return null; };

  // ------------------------------------------------ blossom trees, flowers, spiky succulents
  const trees = [[], [], [], [], []];
  for (let i = 0, all = []; i < 900 && all.length < (phone ? 22 : 34); i++) { const q = anywhere(1.7, 0.88); if (!q || L.slope(q.x, q.z).steep > 0.9 || all.some(o => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 42)) continue; q.y -= 0.2; q.size = mix(0.95, 1.7); all.push(q); trees[all.length % 5].push(q); out.solids.push({ x: q.x, z: q.z, r: 0.32 * q.size, top: q.y + 3 * q.size }); }
  const bark = [K.scan('tree1'), K.scan('tree2')]; bark.forEach(b => b.color.set(0xffd9c0));
  [0xff5f9a, 0xffa21c, 0xb05cf0, 0xff5a48, 0xffc93a].forEach((c, i) => { const n = i % 2 + 1; K.plant(scene, [[M[`tree${n}_t`], bark[n - 1]], [M[`tree${n}_l`], K.leafMaterial(`tree${n}_l`, c)]], trees[i]); });
  const sets = [['urs1', 'urs', 3.4, 5.4], ['urs2', 'urs', 3.6, 5.6], ['gaz1', 'gaz', 3.2, 5], ['gaz2', 'gaz', 3.2, 5], ['peri1', 'peri', 1.9, 2.9], ['peri2', 'peri', 2.2, 3.2]], bloom = sets.map(() => []);
  for (let d = 0; d < 74 * k; d++) { // flowers grow in drifts, thickest beside the path
    const c = d % 4 ? (() => { const s = mix(1, R.end - 6), p = L.at(s), side = rnd() < 0.5 ? -1 : 1; return L.spot(s, side * (p.w + mix(0.8, 4.5))); })() : anywhere(1); if (!c) continue;
    const kind = Math.floor(rnd() * sets.length), [, , a, b] = sets[kind]; for (let i = 0; i < 11; i++) { const x = c.x + mix(-1.9, 1.9), z = c.z + mix(-1.9, 1.9); if (!clear(x, z, -0.3) || wet(x, z)) continue; bloom[kind].push({ x, y: L.ground(x, z) - 0.02, z, size: mix(a, b) }); }
  }
  const petal = Object.fromEntries(['urs', 'gaz', 'peri'].map(n => { const m = K.scan(n, { side: THREE.DoubleSide, roughness: 0.65 }); m.color.setScalar(1.7); return [n, m]; }));
  sets.forEach(([n, m], i) => K.plant(scene, [[M[n], petal[m]]], bloom[i], { cast: false, range: 34 }));
  const quiv = K.scan('quiv', { roughness: 0.7 }), spiky = []; quiv.color.set(0xffd0b0).multiplyScalar(1.6); for (let i = 0; i < 12 * k; i++) { const q = anywhere(1.2); if (q) { q.size = mix(1.1, 2); spiky.push(q); out.solids.push({ x: q.x, z: q.z, r: 0.35 * q.size, top: q.y + 1.3 * q.size }); } } K.plant(scene, [[M.quiv, quiv]], spiky, { range: 60 });

  // ------------------------------------------------ boulders
  const rocks = [[], [], [], []];
  for (let i = 0; i < 90 * k; i++) { let q = i % 3 ? (() => { const s = mix(0, R.end), p = L.at(s), c = L.spot(s, (rnd() < 0.5 ? -1 : 1) * (p.w + mix(0.9, 4))); return clear(c.x, c.z, 0.6) ? { x: c.x, y: L.ground(c.x, c.z), z: c.z } : null; })() : anywhere(1); if (!q || L.slope(q.x, q.z).steep > 0.7) continue; q.size = mix(0.3, 1.15); q.y -= 0.3 * q.size; q.tx = mix(-0.2, 0.2); q.tz = mix(-0.2, 0.2); rocks[i % 4].push(q); if (q.size > 0.6 && q.y > 0) out.solids.push({ x: q.x, z: q.z, r: 0.85 * q.size, top: q.y + 1.1 * q.size }); }
  const warmRock = (n, c, o) => { const m = K.scan(n, o); m.color.set(c).multiplyScalar(1.9); return m; };
  const r1 = warmRock('rock1', 0xffb48c), r2 = warmRock('moss', 0xffb092); ['moss1', 'moss2', 'moss3', 'rock1'].forEach((n, i) => K.plant(scene, [[M[n], i < 3 ? r2 : r1]], rocks[i], { range: 60 }));

  // ------------------------------------------------ arches over the path, hanging stone and pillars
  const carve = (g, amp, f, seed) => { const P = g.attributes.position; for (let j = 0; j < P.count; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j), n = L.noise(x * f + seed, y * f + z * f * 0.7) * amp, m = L.noise(z * f + seed * 2, y * f * 0.8 - x * f) * amp; P.setXYZ(j, x + n, y + n * 0.5, z + m); } g.computeVertexNormals(); return g; };
  const rockwork = new Site();
  for (const [s, r, up] of [[13, 5.4, 6.2], [47, 5.6, 7], [R.climb[0] + 14, 5.2, 7.2], [R.slide[1] + 3, 5.6, 7]]) {
    const p = L.at(s), pts = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8, lat = Math.cos(a) * r * (1 + 0.12 * Math.sin(i * 2 + s)); pts.push(V(p.x - p.tz * lat, i % 8 ? p.y - 1 + Math.pow(Math.sin(a), 0.7) * up : L.ground(p.x - p.tz * lat, p.z + p.tx * lat) - 1.2, p.z + p.tx * lat)); }
    const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 34, 1.15, 12), P = g.attributes.position; for (let i = 0; i <= 34; i++) { const o = c.getPointAt(i / 34), f = 0.75 + Math.abs(i / 17 - 1) ** 2 * 0.8; for (let j = 0; j <= 12; j++) { const q = i * 13 + j; P.setXYZ(q, o.x + (P.getX(q) - o.x) * f, o.y + (P.getY(q) - o.y) * f, o.z + (P.getZ(q) - o.z) * f); } }
    rockwork.add(carve(g, 0.75, 0.55, s), 0, 0, 0); for (const q of [pts[0], pts[8]]) out.solids.push({ x: q.x, z: q.z, r: 1.6, top: p.y + 4 });
  }
  const tooth = (len, w, seed) => { const g = new THREE.CylinderGeometry(w, 0.03, len, 9, 9, true), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const y = P.getY(j) / len, n = 1 + L.noise(P.getY(j) * 1.4 + seed, Math.atan2(P.getX(j), P.getZ(j))) * 0.4 + Math.max(0, y - 0.3) * 1.5; P.setX(j, P.getX(j) * n); P.setZ(j, P.getZ(j) * n); } g.computeVertexNormals(); return g; };
  for (let i = 0; i < 74 * k; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.9, x = L.CX + Math.cos(a) * r * L.RX, z = L.CZ + Math.sin(a) * r * L.RZ; if (L.HOLES.some(h => Math.hypot(x - h[0], z - h[1]) < h[2] * 1.25)) continue; const len = mix(1.5, 6.5); rockwork.add(tooth(len, len * mix(0.1, 0.17), i), x, L.roof(x, z) - len / 2 + 1.4, z, rnd() * 6); }
  for (let i = 0; i < 26 * k; i++) { const q = anywhere(1.6, 0.93); if (!q) continue; const len = mix(1.2, 4.2), w = len * mix(0.13, 0.2); rockwork.add(tooth(len, w, i + 90), q.x, q.y + len / 2 - 0.25, q.z, rnd() * 6, Math.PI); out.solids.push({ x: q.x, z: q.z, r: w * 1.6, top: q.y + len * 0.8 }); }
  rockwork.build(scene, cm);

  // ------------------------------------------------ glowing crystals in five colours
  const glow = [[0xff9a1f, 0xff6a08], [0xff5fa8, 0xe0206e], [0x43dcea, 0x0aa6c4], [0xb780ff, 0x7a30e8], [0xffd84a, 0xff9a10]], gems = glow.map(() => new Site());
  for (let i = 0; i < 30 * k; i++) {
    const q = i % 2 ? anywhere(1.4, 0.93) : (() => { const s = R.end * i / (30 * k), p = L.at(s), c = L.spot(s, (i % 4 ? 1 : -1) * (p.w + 1.9)); return { x: c.x, y: L.ground(c.x, c.z), z: c.z }; })(); if (!q || inRing(q.x, q.z, 1) || wet(q.x, q.z)) continue; const big = mix(0.8, 1.9);
    for (let j = 0; j < 8; j++) { const h = big * mix(0.5, 1.6), w = h * mix(0.11, 0.18), a = j * 0.85, tip = prism(w * 0.95, h * 0.26, 0.01); tip.translate(0, h * 0.74, 0); gems[i % 5].add(THREE.mergeGeometries([prism(w, h * 0.74, w * 0.95), tip]), q.x + Math.sin(a) * 0.35 * big, q.y - 0.18, q.z + Math.cos(a) * 0.35 * big, a, mix(0.15, 0.6), 0); }
    out.lamps.push({ p: V(q.x, q.y + 1.5, q.z), c: glow[i % 5][0] }); out.solids.push({ x: q.x, z: q.z, r: 0.5 * big, top: q.y + big });
  }
  gems.forEach((g, i) => { if (g.parts.length) g.build(scene, new THREE.MeshPhysicalMaterial({ color: glow[i][0], emissive: glow[i][1], emissiveIntensity: 0.75, roughness: 0.08, clearcoat: 1, flatShading: true })).castShadow = false; });

  // ------------------------------------------------ honeycomb stepping stones and floating islands
  const slab = new Site(), rim = new Site(), under = new Site();
  for (const p of L.stones) {
    const isle = p.kind === 'island', t = rnd() * 3; slab.add(prism(p.r * 1.04, 0.42), p.x, p.y - 0.44, p.z, t); rim.add(hexRing(p.r * 0.9, 0.1, 0.1), p.x, p.y - 0.03, p.z, t, Math.PI / 2);
    if (isle) { const g = new THREE.CylinderGeometry(p.r * 0.98, 0.25, p.r * 1.7, 9, 6); under.add(carve(g, 0.6, 0.8, p.x), p.x, p.y - 0.4 - p.r * 0.85, p.z); } else under.add(carve(new THREE.CylinderGeometry(p.r * 0.75, p.r * 1.1, 3.2, 9, 4), 0.3, 0.8, p.x), p.x, p.y - 2, p.z);
  }
  slab.build(scene, stone); rim.build(scene, new THREE.MeshStandardMaterial({ color: 0xffb326, emissive: 0xff8a10, emissiveIntensity: 1.1, roughness: 0.25 })).castShadow = false; under.build(scene, cm);

  // ------------------------------------------------ falling water and honey
  const stream = (x, z, w, mat, bottom) => { const top = L.roof(x, z) + 1, h = top - bottom, g = new THREE.CylinderGeometry(w * 0.8, w * 1.15, h, 14, 30, true), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const y = P.getY(j), n = 0.8 + L.noise(y * 0.35 + x, 3) * 0.35 + Math.sin(Math.atan2(P.getX(j), P.getZ(j)) * 3 + y * 0.6) * 0.1; P.setX(j, P.getX(j) * n); P.setZ(j, P.getZ(j) * n); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(x, bottom + h / 2, z); scene.add(m); };
  const fall = new THREE.ShaderMaterial({ uniforms: { uTime: K.U.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 p; varying float e; void main(){ p = position; vec4 q = modelViewMatrix * vec4(position, 1.); e = abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))); gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 p; varying float e; uniform float uTime; float h(vec2 q){ q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); } float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float a = atan(p.x, p.z) * 4., s = n(vec2(a * 2., p.y * .35 + uTime * 5.)) * .6 + n(vec2(a * 5., p.y * .8 + uTime * 8.)) * .4; gl_FragColor = vec4(mix(vec3(.25, .72, .82), vec3(1.), smoothstep(.35, .75, s)), (.28 + s * .6) * smoothstep(.0, .5, e)); #include <colorspace_fragment>\n }`.replace('#include', '\n#include') });
  for (const [x, z, w] of [[-15, -8, 1.5], [22.5, -11.5, 1.1]]) { stream(x, z, w, fall, L.WATER - 0.2); out.splash.push(V(x, L.WATER + 0.1, z)); }
  const honey = K.honeyMaterial([0, 0], 0.8); for (const [x, z] of [[-27, 12], [25, -30], [-22, -38], [12, 40]]) { stream(x, z, 0.3, honey, L.ground(x, z) - 0.2); out.drips.push(V(x, L.ground(x, z) + 0.2, z)); const m = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 8), honey); m.scale.y = 0.14; m.position.set(x, L.ground(x, z) + 0.02, z); scene.add(m); }
  const slide = new THREE.Mesh(L.ribbon(R.slide[0], R.slide[1], 3, 0.12), K.honeyMaterial([0, -0.12], 0.35)); slide.receiveShadow = true; scene.add(slide);

  // ------------------------------------------------ stonework
  const lampTower = (x, y, z, h = 4.6) => { // a tiered stone lamp pillar, as at old Kerala temples
    const pts = [[0, 0], [0.95, 0], [0.95, 0.25], [0.7, 0.3], [0.66, 0.6], [0.4, 0.75]], tiers = Math.round(h / 0.85);
    for (let i = 0; i < tiers; i++) { const y0 = 0.9 + i * 0.78, r = 0.3 - i * 0.022, w = 0.78 - i * 0.085; pts.push([r, y0], [r, y0 + 0.4], [w, y0 + 0.52], [w, y0 + 0.62], [w - 0.09, y0 + 0.62], [w - 0.14, y0 + 0.55], [r, y0 + 0.62]); for (let a = 0; a < 6; a++) flame(x + Math.cos(a * 1.047) * (w - 0.06), y + y0 + 0.68, z + Math.sin(a * 1.047) * (w - 0.06)); }
    const top = 0.9 + tiers * 0.78; pts.push([0.2, top], [0.26, top + 0.2], [0.1, top + 0.45], [0, top + 0.55]);
    new Site().add(lathe(pts, 24), 0, 0, 0).build(scene, stone, x, y, z); out.solids.push({ x, z, r: 0.9, top: y + top }); out.lamps.push({ p: V(x, y + 2.2, z), c: 0xff9a3c });
  };
  { // the arena floor, its pillars and the great hive temple against the back wall
    const site = new Site(), y0 = A.y;
    for (let r = 0; r < 4; r++) for (let i = 0, n = 10 + r * 12; i < n; i++) { const a = i / n * Math.PI * 2; site.add(block(1.5, 0.18, 2.1, 0.05), Math.sin(a) * (2.6 + r * 2.4), 0.02 + mix(-0.015, 0.015), Math.cos(a) * (2.6 + r * 2.4), a); }
    site.add(prism(1.7, 0.2), 0, -0.05, 0);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2, x = Math.sin(a) * (A.r + 1.6), z = Math.cos(a) * (A.r + 1.6); if (Math.cos(a) > 0.9 || Math.cos(a) < -0.9) continue; const y = L.ground(A.x + x, A.z + z) - y0 - 0.3; column(site, x, y, z, 5.6, i % 3 === 1); out.solids.push({ x: A.x + x, z: A.z + z, r: 0.85, top: y0 + 5 }); }
    site.build(scene, stone, A.x, y0, A.z);
    const T = new Site(), G = new Site(), tx = 2, tz = -61.5, ty = A.y - 0.2, b = 2.4;
    for (let i = 0; i < 6; i++) T.add(block(20 - i * 1.3, 0.42, 12 - i * 1.1), 0, 0.1 + i * 0.4, 0);
    T.add(hexRing(3.2, 1, 1.8), 0, b + 2.8, 4).add(hexRing(4.1, 0.6, 1), 0, b + 2.8, 4);
    for (const x of [-7.4, -5.4, 5.4, 7.4]) column(T, x, b, 4.2, 6.2);
    T.add(block(17.6, 0.7, 7.6), 0, b + 7.9, 1.4);
    for (let i = 0; i < 5; i++) T.add(block(17.2 - i * 3, 0.95, 7.2 - i * 1.1, 0.16), 0, b + 8.7 + i * 0.95, 1.2).add(block(17.9 - i * 3, 0.2, 7.9 - i * 1.1), 0, b + 8.35 + i * 0.95, 1.2);
    T.add(prism(0.7, 1.6, 0.2), 0, b + 13, 1.2); T.add(block(17, 7.6, 1), 0, b + 3.9, -2.6);
    for (let r = 0; r < 5; r++) for (let c = -5; c <= 5; c++) { const x = c * 1.4 + (r % 2) * 0.7, y = b + 1 + r * 1.22; if (Math.abs(x) > 7.8) continue; T.add(hexRing(0.62, 0.16, 0.7, Math.PI / 6), x, y, -1.9); G.add(prism(0.6, 0.3), x, y, -2, 0, Math.PI / 2); }
    T.build(scene, stone, tx, ty, tz); G.build(scene, K.honeyMaterial([0, 0.02], 1.3), tx, ty, tz).castShadow = false; out.lamps.push({ p: V(tx, ty + 5, tz + 2), c: 0xffa030 });
    for (const [x, z] of [[-6, -28], [10.5, -28.5], [-14, -52], [18, -52]]) lampTower(x, L.ground(x, z) - 0.1, z, 4);
    for (const s of [4, 62, R.pool[0] - 2, R.pool[1] + 2, R.climb[1]]) for (const e of [-1, 1]) { const p = L.at(s), q = L.spot(s, e * (p.w + 0.7)); lampTower(q.x, L.ground(q.x, q.z) - 0.15, q.z, 2); }
  }
  return out;
}
