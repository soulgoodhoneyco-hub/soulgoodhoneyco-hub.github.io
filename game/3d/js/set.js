// Puts the island together: ground, plants, stonework and the cave.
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
  const out = { lamps: [], flames: [], inside: [], outside: [], solids: [], drips: [] };
  const stone = K.stoneMaterial(0xfff0d8), dark = K.stoneMaterial(0xcfc0ae, 0.4), gold = new THREE.MeshStandardMaterial({ color: 0xffa21a, emissive: 0xff7a08, emissiveIntensity: 1.6, roughness: 0.2 });
  const cm = K.caveMaterial(), tm = K.terrainMaterial();
  for (const g of L.terrainGeometry(phone ? 6 : 8)) { const m = new THREE.Mesh(g, tm); m.receiveShadow = m.castShadow = true; scene.add(m); out.outside.push(m); }
  for (const g of L.caveGeometry()) { const m = new THREE.Mesh(g, cm); m.receiveShadow = m.castShadow = true; scene.add(m); out.inside.push(m); }
  out.sea = K.sea(scene); out.outside.push(out.sea);
  const put = (s, lat, sink = 0) => { const p = L.spot(s, lat), y = L.ground(p.x, p.z) - sink; return { x: p.x, y, z: p.z, s, lat }; };
  const face = s => { const p = L.at(s); return Math.atan2(p.tx, p.tz); };

  // ------------------------------------------------ trees, ferns, flowers, rocks
  const k = phone ? 0.6 : 1, trees = [[], []], ferns = [[], []], bloom = [[], [], [], [], []], rocks = [[], [], [], []], big = [], ledge = [];
  const near = (x, z) => L.nearest(x, z), okTree = q => q.y > 1.2 && L.slope(q.x, q.z).steep < 0.75 && Math.abs(L.nearest(q.x, q.z).d) > L.nearest(q.x, q.z).w + 1.6 && Math.hypot(q.x - 22, q.z + 332) > 19 && Math.hypot(q.x - 16, q.z + 364) > 10;
  const zone = [[0, R.bridge[0] - 2, 95 * k, 6, 46], [R.bridge[1] + 3, R.cave[0] - 4, 60 * k, 5, 34], [R.cave[1] + 3, R.slide[1], 60 * k, 5, 34], [R.arena - 8, R.end + 8, 46 * k, 20, 40]];
  for (const [a, b, n, l0, l1] of zone) for (let i = 0; i < n; i++) { const s = mix(a, b), side = rnd() < 0.5 ? -1 : 1, q = put(s, side * mix(l0, l1), 0.15); if (!okTree(q) || q.y > 34) continue; q.size = mix(1.25, 2.2); if (trees.flat().every(o => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 > 16)) trees[rnd() < 0.55 ? 0 : 1].push(q); }
  const lawn = (list, n, a, b, l0, l1, s0, s1) => { for (let i = 0; i < n * k; i++) { const s = mix(a, b), lat = (rnd() < 0.5 ? -1 : 1) * mix(l0, l1), q = put(s, lat); if (q.y < 1.2 || L.slope(q.x, q.z).steep > 0.8 || near(q.x, q.z).d < near(q.x, q.z).w * 0.8) continue; q.size = mix(s0, s1); list[Math.floor(rnd() * list.length)].push(q); } };
  lawn(ferns, 150, 0, R.bridge[0], 4.5, 26, 0.9, 1.9); lawn(ferns, 90, R.bridge[1], R.cave[0], 3.4, 12, 0.9, 1.8); lawn(ferns, 90, R.cave[1], R.slide[1], 3.6, 14, 0.9, 1.8); lawn(ferns, 60, R.arena, R.end, 16, 28, 1, 2);
  // flowers grow in drifts
  for (let c = 0; c < 46; c++) { const a = c < 30 ? mix(2, R.bridge[0] - 4) : c < 38 ? mix(R.cave[1] + 3, R.slide[0]) : mix(R.arena - 6, R.end), lat = (rnd() < 0.5 ? -1 : 1) * (c < 38 ? mix(4.6, 14) : mix(12, 19)), kind = Math.floor(rnd() * 2) * 3; for (let i = 0; i < 26 * k; i++) { const q = put(a + mix(-3, 3), lat + mix(-2.4, 2.4), 0.02); if (q.y < 1.2 || near(q.x, q.z).d < near(q.x, q.z).w * 0.85) continue; q.size = kind ? mix(2, 3) : mix(3.2, 5); bloom[kind ? 3 + (rnd() < 0.5 ? 1 : 0) : Math.floor(rnd() * 3)].push(q); } }
  const strew = (n, a, b, l0, l1, s0, s1) => { for (let i = 0; i < n * k; i++) { const s = mix(a, b), q = put(s, (rnd() < 0.5 ? -1 : 1) * mix(l0, l1), 0.25); q.size = mix(s0, s1); const sl = L.slope(q.x, q.z); q.y -= Math.min(1.1, sl.steep * 0.75) * q.size; q.tx = mix(-0.2, 0.2); q.tz = mix(-0.2, 0.2); q.lie = sl; rocks[Math.floor(rnd() * 4)].push(q); } };
  strew(46, 0, R.bridge[0], 6, 30, 0.35, 1.1); strew(60, R.bridge[1], R.cave[0], 3.8, 9, 0.4, 1.3); strew(60, R.cave[1], R.slide[1], 4.2, 12, 0.4, 1.4); strew(26, R.arena, R.end, 17.5, 26, 0.6, 1.7); strew(26, R.bridge[0] - 5, R.bridge[1] + 5, 4, 26, 0.6, 1.8);
  // cliffs frame the lane and both cave mouths
  for (let i = 0; i < 26 * k; i++) { const s = mix(R.lane[0] + 4, R.cave[0] - 8), side = rnd() < 0.5 ? -1 : 1, q = put(s, side * mix(9, 15), 1.6); if (near(q.x, q.z).d < 7.5) continue; q.size = mix(0.9, 1.7); big.push(q); }
  for (let i = 0; i < 18 * k; i++) { const q = put(mix(R.cave[1] + 6, R.slide[1] - 4), (rnd() < 0.5 ? -1 : 1) * mix(9, 16), 1.6); if (near(q.x, q.z).d < 7.5) continue; q.size = mix(0.9, 1.6); big.push(q); }
  for (const [s, dir] of [[R.cave[0], 1], [R.cave[1], -1]]) for (const [lat, y, sz, ry] of [[-6.6, -1.2, 1.25, 0.3], [6.6, -1.2, 1.3, 2.6], [-4.6, 5.4, 1.1, 1.2], [4.8, 5.2, 1.15, 4.2], [0, 7.1, 1.05, 3.1], [-9.6, 1, 1.4, 5.2], [9.8, 1, 1.4, 0.8]]) { const q = L.spot(s + dir * 1.2, lat); ledge.push({ x: q.x, y: L.at(s).y + y, z: q.z, s, size: sz, ry }); }
  const M = K.models, bark = [K.scan('tree1'), K.scan('tree2')], leaf = [K.leafMaterial('tree1_l'), K.leafMaterial('tree2_l')];
  trees.forEach((list, i) => K.plant(scene, [[M[`tree${i + 1}_t`], bark[i]], [M[`tree${i + 1}_l`], leaf[i]]], list, { range: 130 }));
  const fern = K.scan('fern', { side: THREE.DoubleSide, roughness: 0.6 }), gaz = K.scan('gaz', { side: THREE.DoubleSide, roughness: 0.7 }), peri = K.scan('peri', { side: THREE.DoubleSide, roughness: 0.7 });
  fern.color.set(0xd8ffb0); gaz.color.set(0xffffff).multiplyScalar(1.7);
  ['fern', 'fern2'].forEach((n, i) => K.plant(scene, [[M[n], fern]], ferns[i], { cast: false, range: 85 }));
  ['gaz1', 'gaz2', 'gaz3', 'peri1', 'peri2'].forEach((n, i) => K.plant(scene, [[M[n], i < 3 ? gaz : peri]], bloom[i], { cast: false, range: 70 }));
  const mossy = K.scan('moss'), rough = K.scan('rock1');
  ['moss1', 'moss2', 'moss3', 'rock1'].forEach((n, i) => K.plant(scene, [[M[n], i < 3 ? mossy : rough]], rocks[i], { range: 95 }));
  const cliff = K.scan('cliff', { side: THREE.DoubleSide }), facem = K.scan('face', { side: THREE.DoubleSide });
  K.plant(scene, [[M.cliff, cliff]], big.filter((_, i) => i % 2), { range: 130 }); K.plant(scene, [[M.face, facem]], [...big.filter((_, i) => !(i % 2)), ...ledge], { range: 130 });
  for (const t of trees.flat()) out.solids.push({ x: t.x, z: t.z, r: 0.4 * t.size, top: 99 });
  for (const t of rocks.flat()) if (t.size > 0.75) out.solids.push({ x: t.x, z: t.z, r: 0.95 * t.size, y: t.y, top: t.y + 1.1 * t.size });

  // ------------------------------------------------ stonework
  const flame = (x, y, z) => { out.flames.push(V(x, y, z)); };
  const lampTower = (x, y, z, h = 4.6) => { // a tiered stone lamp pillar, as at old Kerala temples
    const pts = [[0, 0], [0.95, 0], [0.95, 0.25], [0.7, 0.3], [0.66, 0.6], [0.4, 0.75]], tiers = Math.round(h / 0.85);
    for (let i = 0; i < tiers; i++) { const y0 = 0.9 + i * 0.78, r = 0.3 - i * 0.022, w = 0.78 - i * 0.085; pts.push([r, y0], [r, y0 + 0.4], [w, y0 + 0.52], [w, y0 + 0.62], [w - 0.09, y0 + 0.62], [w - 0.14, y0 + 0.55], [r, y0 + 0.62]); for (let a = 0; a < 6; a++) flame(x + Math.cos(a * 1.047) * (w - 0.06), y + y0 + 0.68, z + Math.sin(a * 1.047) * (w - 0.06)); }
    const top = 0.9 + tiers * 0.78; pts.push([0.2, top], [0.26, top + 0.2], [0.1, top + 0.45], [0, top + 0.55]);
    new Site().add(lathe(pts, 24), 0, 0, 0).build(scene, stone, x, y, z); out.solids.push({ x, z, r: 0.9, top: y + top }); out.lamps.push(V(x, y + 2.2, z));
  };
  const portal = (s, r) => {
    const p = L.at(s), site = new Site(), h = r * 0.866;
    site.add(hexRing(r, 0.75, 1.5), 0, h - 0.35, 0).add(hexRing(r + 0.35, 0.75, 0.7), 0, h - 0.35, 0);
    for (const e of [-1, 1]) { site.add(block(1.5, 0.9, 2.4), e * (r + 1.1), 0.1, 0).add(block(1.1, r * 1.5, 1.7), e * (r + 1.15), r * 0.75, 0).add(block(1.6, 0.4, 2.2), e * (r + 1.15), r * 1.5 + 0.2, 0).add(prism(0.62, 1.1, 0.1), e * (r + 1.15), r * 1.5 + 0.4, 0); }
    for (let i = -2; i <= 2; i++) site.add(hexRing(0.34, 0.14, 0.5, Math.PI / 6), i * 0.95, h * 2 + 0.55 - Math.abs(i) * 0.12, 0);
    site.build(scene, stone, p.x, p.y, p.z, face(s));
    const cells = new Site(); for (let i = -2; i <= 2; i++) cells.add(prism(0.33, 0.36), i * 0.95, h * 2 + 0.55 - Math.abs(i) * 0.12, -0.18, 0, Math.PI / 2); cells.build(scene, gold, p.x, p.y, p.z, face(s)).castShadow = false;
  };
  portal(R.cave[0] - 1, 4); portal(R.cave[1] + 1, 4);

  { // the river bridge
    const a = L.at(R.bridge[0] - 1.5), b = L.at(R.bridge[1] + 1.5), len = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z), site = new Site(), span = len / 3;
    const s = new THREE.Shape(); s.moveTo(-len / 2, -9).lineTo(len / 2, -9).lineTo(len / 2, -0.12).lineTo(-len / 2, -0.12).closePath();
    for (let i = 0; i < 3; i++) { const c = -len / 2 + span * (i + 0.5), w = span / 2 - 0.9, h = new THREE.Path(); h.moveTo(c - w, -8.9).lineTo(c - w, -4.4).absarc(c, -4.4, w, Math.PI, 0, true).lineTo(c + w, -8.9).closePath(); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 4.9, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1, curveSegments: 14 }); g.translate(0, 0, -2.45); site.add(g, 0, 0, 0, Math.PI / 2);
    for (let i = 0, n = Math.round(len / 1.02); i < n; i++) for (let j = 0; j < 4; j++) site.add(block(1.2, 0.2, 1.0, 0.04), (j - 1.5) * 1.23, -0.12 + mix(-0.015, 0.015), -len / 2 + (i + 0.5) * len / n);
    for (const e of [-1, 1]) { const n = Math.round(len / 1.6); for (let i = 0; i <= n; i++) { const z = -len / 2 + i * len / n; site.add(block(0.42, 1.1, 0.42), e * 2.38, 0.45, z); if (i < n && !(e > 0 && i === 6)) site.add(hexRing(0.34, 0.11, 0.22, Math.PI / 6), e * 2.38, 0.47, z + len / n / 2, Math.PI / 2).add(block(0.36, 0.2, len / n), e * 2.38, 0.98, z + len / n / 2); }
      for (let i = 0; i < 4; i++) site.add(prism(1.1, 8.4, 0.95), e * 2.7, -9, -len / 2 + i * span); }
    site.build(scene, stone, (a.x + b.x) / 2, a.y, (a.z + b.z) / 2, ry);
    for (const [q, e] of [[a, -1], [b, 1]]) for (const lat of [-3.4, 3.4]) lampTower(q.x - q.tz * lat + q.tx * e, L.ground(q.x - q.tz * lat + q.tx * e, q.z + q.tx * lat + q.tz * e) - 0.2, q.z + q.tx * lat + q.tz * e, 3);
  }
  { // old hive temple ruins beside the meadow road and on the ridge
    for (const [s, lat, n] of [[34, 9, 5], [62, -9.5, 5], [96, 9, 4], [R.cave[1] + 17, -8, 4], [R.cave[1] + 30, 8, 4]]) {
      const q = L.spot(s, lat), site = new Site(), y = L.ground(q.x, q.z);
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.5, wy = L.ground(q.x + x * L.at(s).tx, q.z + x * L.at(s).tz) - y - 0.3; column(site, x, wy, 0, 4.4, rnd() < 0.55); out.solids.push({ x: q.x + x * L.at(s).tx, z: q.z + x * L.at(s).tz, r: 0.85, top: y + 5 }); }
      for (let i = 0; i < 7; i++) { const x = mix(-6, 6), z = mix(-2.6, 2.6), gx = q.x + x * L.at(s).tx - z * L.at(s).tz, gz = q.z + x * L.at(s).tz + z * L.at(s).tx; site.add(rnd() < 0.5 ? block(mix(0.7, 1.4), 0.5, 0.8) : prism(0.5, 0.9), x, L.ground(gx, gz) - y + 0.1, z, mix(0, 3), mix(-0.4, 0.4)); }
      const m = site.build(scene, stone, q.x, y, q.z, face(s) - Math.PI / 2); m.userData.s = s;
    }
  }
  { // temple valley: a ring of pillars and the great hive temple
    const cx = 22, cz = -332, site = new Site(), y0 = 4;
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.22, x = Math.sin(a) * 18.4, z = Math.cos(a) * 18.4; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.35 || Math.abs(a - Math.PI) < 0.36) continue; column(site, x, L.ground(cx + x, cz + z) - y0 - 0.2, z, 5.5, i % 3 === 1); }
    for (let r = 0; r < 3; r++) for (let i = 0, n = 10 + r * 12; i < n; i++) { const a = i / n * Math.PI * 2; site.add(block(1.55, 0.16, 2.1, 0.05), Math.sin(a) * (2.6 + r * 2.4), -0.05 + mix(-0.015, 0.015), Math.cos(a) * (2.6 + r * 2.4), a); }
    site.add(prism(1.7, 0.18), 0, -0.08, 0); site.build(scene, stone, cx, y0, cz);
    const T = new Site(), G = new Site(), tx = 16, tz = -368, ty = 4;
    for (let i = 0; i < 6; i++) T.add(block(20 - i * 1.3, 0.42, 12 - i * 1.1), 0, 0.1 + i * 0.4, 0);
    const b = 2.4; T.add(hexRing(3.2, 1, 1.8), 0, b + 2.8, 4).add(hexRing(4.1, 0.6, 1), 0, b + 2.8, 4);
    for (const x of [-7.4, -5.4, 5.4, 7.4]) column(T, x, b, 4.2, 6.2);
    T.add(block(17.6, 0.7, 7.6), 0, b + 7.9, 1.4);
    for (let i = 0; i < 5; i++) T.add(block(17.2 - i * 3, 0.95, 7.2 - i * 1.1, 0.16), 0, b + 8.7 + i * 0.95, 1.2).add(block(17.9 - i * 3, 0.2, 7.9 - i * 1.1), 0, b + 8.35 + i * 0.95, 1.2); // stepped roof
    T.add(prism(0.7, 1.6, 0.2), 0, b + 13, 1.2); T.add(block(17, 7.6, 1), 0, b + 3.9, -2.6);
    for (let r = 0; r < 5; r++) for (let c = -5; c <= 5; c++) { const x = c * 1.4 + (r % 2) * 0.7, y = b + 1 + r * 1.22; if (Math.abs(x) > 7.8) continue; T.add(hexRing(0.62, 0.16, 0.7, Math.PI / 6), x, y, -1.9); G.add(prism(0.6, 0.3), x, y, -2, 0, Math.PI / 2); }
    T.build(scene, stone, tx, ty, tz, 0.06); G.build(scene, K.honeyMaterial([0, 0.02], 1.3), tx, ty, tz, 0.06).castShadow = false; out.lamps.push(V(tx, ty + 5, tz + 1));
    for (const [x, z] of [[10, -349], [26, -349], [33, -322], [11, -322]]) lampTower(x, L.ground(x, z) - 0.1, z, 5);
  }

  // ------------------------------------------------ inside the mountain
  const teeth = new Site(), lamps = [], cryst = new Site();
  for (let i = 0; i < 230 * k; i++) {
    const s = mix(R.cave[0] + 5, R.cave[1] - 5), r = L.caveR(s), h = L.caveH(s), wide = r > 8, lat = mix(-0.9, 0.9) * r, q = L.spot(s, lat), up = rnd() < 0.68, e = Math.sqrt(1 - (lat / r) ** 2);
    if (!up && (Math.abs(lat) < (wide ? 4.5 : r * 0.72))) continue;
    const len = up ? mix(0.6, wide ? 5 : 1.9) * e + 0.4 : mix(0.8, wide ? 4 : 1.7), g = new THREE.ConeGeometry(len * mix(0.11, 0.17) + 0.1, len, 8, 6), P = g.attributes.position;
    for (let j = 0; j < P.count; j++) { const n = 1 + L.noise(P.getY(j) * 4 + i, Math.atan2(P.getX(j), P.getZ(j)) * 1.5) * 0.35; P.setX(j, P.getX(j) * n); P.setZ(j, P.getZ(j) * n); } g.computeVertexNormals();
    teeth.add(g, q.x, up ? q.y + 1.1 + (h - 1) * Math.pow(e, 0.8) - len * 0.5 + 0.5 : L.floor(q.x, q.z, q.y).y + len / 2 - 0.2, q.z, rnd() * 6, up ? Math.PI : 0);
  }
  { const m = teeth.build(scene, cm); m.geometry.setAttribute('aPath', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count), 1)); out.inside.push(m); }
  for (let s = R.cave[0] + 9, side = 1; s < R.cave[1] - 6; s += mix(8, 11), side *= -1) { // glowing honey crystals light the way
    const r = L.caveR(s), lat = side * (r > 8 ? mix(0.7, 0.86) * r : r * 0.86), q = L.spot(s, lat), y = L.floor(q.x, q.z, q.y).y;
    for (let i = 0; i < 9; i++) { const h = mix(0.5, 1.9) * (r > 8 ? 1.7 : 1), w = h * mix(0.12, 0.2), g = THREE.mergeGeometries([prism(w, h * 0.75, w * 0.95), (() => { const t = prism(w * 0.95, h * 0.25, 0.01); t.translate(0, h * 0.75, 0); return t; })()]); cryst.add(g, q.x + mix(-0.7, 0.7), y - 0.15, q.z + mix(-0.7, 0.7), rnd() * 6, mix(-0.55, 0.55), mix(-0.55, 0.55)); }
    const p = V(L.spot(s, lat * 0.8).x, y + 1.5, L.spot(s, lat * 0.8).z); lamps.push(p); out.lamps.push(p);
  }
  { const m = cryst.build(scene, new THREE.MeshStandardMaterial({ color: 0xffa632, emissive: 0xff7d12, emissiveIntensity: 1.35, roughness: 0.12, metalness: 0.1 })); m.castShadow = false; out.inside.push(m); }
  const lakeAt = L.at((R.cavern[0] + R.cavern[1]) / 2), lake = new THREE.Mesh(new THREE.CircleGeometry(30, 40).rotateX(-Math.PI / 2), K.honeyMaterial([0.02, 0.012], 0.75)); lake.position.set(lakeAt.x, L.LAKE - 0.35, lakeAt.z); scene.add(lake); out.inside.push(lake);
  // honey falling from the cavern roof
  const fall = K.honeyMaterial([0, 0], 1.1); for (const [f, lat] of [[0.2, -9], [0.45, 10], [0.63, -10.5], [0.86, 8]]) { const q = L.spot(lerp(...R.cavern, f), lat), h = 11, g = new THREE.CylinderGeometry(0.22, 0.4, h, 12, 30); { const P = g.attributes.position; for (let j = 0; j < P.count; j++) { const y = P.getY(j), a = Math.atan2(P.getX(j), P.getZ(j)), n = 0.55 + L.noise(y * 0.55 + f * 40, 3) * 0.55 + Math.sin(a * 3 + y) * 0.12 + Math.max(0, -y - h / 2 + 1.2) * 0.9; P.setX(j, P.getX(j) * n + Math.sin(y * 0.5 + f * 9) * 0.12); P.setZ(j, P.getZ(j) * n); } g.computeVertexNormals(); } const m = new THREE.Mesh(g, fall); m.position.set(q.x, L.LAKE + h / 2 - 0.4, q.z); scene.add(m); out.inside.push(m); out.drips.push(V(q.x, L.LAKE - 0.2, q.z)); }

  // the honey slide
  const slide = new THREE.Mesh(L.ribbon(R.slide[0], R.slide[1], 3, 0.12), K.honeyMaterial([0, -0.12], 0.35)); slide.receiveShadow = true; scene.add(slide);
  out.stone = stone; out.dark = dark; out.gold = gold; return out;
}
