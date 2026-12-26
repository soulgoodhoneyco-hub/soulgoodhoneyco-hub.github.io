// The Honey Guardian: a 3D adventure across one island. Meadow, river bridge, mountain lane, honey cave, ridge, slide and temple valley.
import * as THREE from '../vendor/three.min.js';
import * as L from './land.js';
import * as K from './look.js';
import { build } from './set.js';
import { makeGuardian, makeSorcerer, makeBee, makeMinion, glowSprite, mesh, M } from './chars.js';
import { sfx, start as startAudio, toggle as toggleAudio, mood } from './audio.js';
import { CARDS } from '../../js/content/cards.js';
import { SOURCES } from '../../js/content/sources.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp } = THREE.MathUtils;
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchy = matchMedia('(pointer: coarse)').matches;
const test = new URLSearchParams(location.search).has('test');

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('loading').textContent = 'This device cannot show 3D graphics.'; throw e; }
let ratio = Math.min(devicePixelRatio || 1, touchy ? 1.35 : 1.5);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
K.setSharp(Math.min(touchy ? 4 : 8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene(), DAY = new THREE.Color(0xb4d3e4), GLOOM = new THREE.Color(0x140a06);
scene.fog = new THREE.FogExp2(DAY.getHex(), 0.0052);
const camera = new THREE.PerspectiveCamera(52, 1, 0.12, 900);
let post = null, bloom = null;
if (!touchy) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  post = new THREE.EffectComposer(renderer, target); post.addPass(new THREE.RenderPass(scene, camera));
  bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.6, 1.0); post.addPass(bloom); post.addPass(new THREE.OutputPass());
}
function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); post?.setPixelRatio(ratio); post?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 66 : 54; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const dome = K.sky(scene, renderer); dome.material.uniforms.fog.value.copy(DAY);
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x6d7a35, 0.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b4, 4.2); sun.castShadow = true; sun.shadow.mapSize.setScalar(touchy ? 1024 : 2048);
const SH = touchy ? 20 : 30; Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 190 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);

K.progress.on = p => { const n = $('loading'); if (n) n.textContent = `Building the island… ${Math.round(p * 100)}%`; };
await K.loadModels();
await new Promise(r => setTimeout(r));
const land = build(scene, touchy);
const blades = K.grass(scene, touchy ? 5200 : 15000, touchy ? 20 : 30);

// Lamps: a few real lights that jump to whichever crystals or flames are closest.
const lights = Array.from({ length: touchy ? 2 : 4 }, () => { const l = new THREE.PointLight(0xff9a3c, 0, 17, 1.6); scene.add(l); return l; });
const glowTex = glowSprite('255,170,60', 1).material;
{ // flames on the stone lamps, drawn in one go
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(land.flames.flatMap(p => [p.x, p.y + 0.06, p.z]), 3));
  land.flamePts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex.map, size: 0.42, color: 0xffb050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); scene.add(land.flamePts);
}
// Pollen by day, sparks in the cave.
const motes = (() => { const n = touchy ? 90 : 220, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 24; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex.map, size: 0.13, color: 0xffd98a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); p.frustumCulled = false; scene.add(p); return { p, a, seed: a.slice() }; })();

// ---------------------------------------------------------------- particles: one instanced batch
const BITS = 260, bitMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ roughness: 0.25, emissiveIntensity: 0.5 }), BITS), bits = [];
bitMesh.frustumCulled = false; bitMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 3).fill(1), 3); scene.add(bitMesh);
for (let i = 0; i < BITS; i++) bits.push({ p: V(0, -99, 0), v: V(), life: 0, size: 1, r: Math.random() * 6 });
let bitAt = 0; const tint = new THREE.Color(), D = new THREE.Object3D();
function burst(pos, color, n = 10, speed = 4, up = 3, size = 1) {
  for (let i = 0; i < n; i++) { const k = bitAt++ % BITS, b = bits[k]; b.p.copy(pos); b.v.set((Math.random() - 0.5) * speed, Math.random() * up, (Math.random() - 0.5) * speed); b.life = 0.45 + Math.random() * 0.5; b.size = size * (0.6 + Math.random() * 0.8); bitMesh.setColorAt(k, tint.set(color)); }
  bitMesh.instanceColor.needsUpdate = true;
}
const puffs = Array.from({ length: 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex.map, color: 0xcbb591, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return { s, life: 0 }; }); let puffAt = 0;
function dust(pos, size = 0.7, color = 0xcbb591) { const p = puffs[puffAt++ % puffs.length]; p.s.position.copy(pos); p.s.position.y += 0.15; p.s.material.color.set(color); p.s.visible = true; p.life = 0.6; p.size = size; }
let shake = 0;
function buzz(ms, power = 0.6) {
  navigator.vibrate?.(ms);
  const pad = navigator.getGamepads?.()[0];
  pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power }).catch(() => {});
}

// ---------------------------------------------------------------- the cast
const R = L.R, START = 14, OX = 22, OY = 4, OZ = -332; // centre of the temple valley
const place = (s, lat = 0, up = 0) => { const p = L.spot(s, lat), f = L.floor(p.x, p.z, p.y + 1); return V(p.x, f.y + up, p.z); };
const G = makeGuardian(); scene.add(G.root);
const p0 = L.at(START);
const hero = { pos: place(START), v: V(), face: Math.atan2(p0.tx, p0.tz), ground: true, coyote: 0, buffer: 0, hover: 0, safe: 0, hearts: 4, idle: 0, punch: 0, charge: 0, spin: 0, cool: 0, squash: 0, walk: 0, fist: 1, check: place(START), good: place(START), s: START, lat: 0, kind: 'land', lean: 0, foot: 0 };

const dropGeo = new THREE.SphereGeometry(0.17, 14, 12); { const p = dropGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - (y / 0.17) * 0.45; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.75); } } dropGeo.computeVertexNormals(); }
const dropMat = new THREE.MeshStandardMaterial({ color: 0xffa51c, emissive: 0xb85c00, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.15 });
const drops = [];
function addDrop(p, v) { const m = mesh(dropGeo, dropMat, p.x, p.y, p.z, scene); m.castShadow = false; drops.push({ m, v, t: Math.random() * 6 }); }
const row = (s, n, lat = 0, ds = 1.6, arc = 0, dlat = 0) => { for (let i = 0; i < n; i++) addDrop(place(s + ds * i, lat + dlat * i, 0.75 + Math.sin(i / Math.max(1, n - 1) * Math.PI) * arc)); };
row(20, 6); row(44, 8, -2, 1.6, 0, 0.55); row(74, 6, 2.5); row(100, 7, 0, 1.6, 1.4); row(R.bridge[0] + 2, 10, 0, 2.1); row(R.lane[0] + 8, 8, 0.6); row(R.lane[0] + 36, 8, -0.8); row(R.lane[0] + 66, 8, 0.8);
row(R.cave[0] + 10, 9, 0, 2); for (const g of L.GAPS) row(g - 2.4, 4, 0, 1.6, 1.5); row(R.cavern[1] + 3, 8, 0, 2); row(R.cave[1] + 8, 8, 0, 1.6); row(R.slide[0] + 3, 18, -2, 2.4, 0, 0.23);
const total = drops.length;

const crates = [], crateGeo = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
const crateMat = new THREE.MeshStandardMaterial({ map: K.tex('crate', true), roughness: 0.75 });
const addCrate = (s, lat, up = 0) => { const p = place(s, lat); const m = mesh(crateGeo, crateMat, p.x, p.y + 0.5 + up, p.z, scene); m.rotation.y = Math.atan2(L.at(s).tx, L.at(s).tz) + (Math.random() - 0.5) * 0.3; crates.push({ m }); };
for (const [s, l, u] of [[30, 3.4], [31.1, 3.5], [30.5, 3.4, 1], [58, -3.4], [59.1, -3.2], [90, 3], [R.lane[0] + 20, 1.8], [R.lane[0] + 52, -1.8], [R.cave[0] + 26, 2.6], [R.cave[0] + 27.1, 2.7], [R.cave[1] - 20, -2.5], [R.cave[1] + 22, 2.5], [R.cave[1] + 23, 2.6]]) addCrate(s, l, u);

const bees = [], trapMat = new THREE.MeshPhysicalMaterial({ color: 0xc2501a, emissive: 0x6a1530, transparent: true, opacity: 0.45, roughness: 0.03, clearcoat: 1, depthWrite: false });
for (const [s, lat] of [[38, -4], [70, 5], [108, -4], [R.lane[0] + 30, 1.6], [R.lane[0] + 74, -1.8], [R.cave[0] + 34, -2.6], [R.cavern[1] + 12, 2.2], [R.cave[1] + 26, -3]]) {
  const p = place(s, lat, 1.1), m = makeBee(); m.position.copy(p); m.scale.setScalar(1.3); scene.add(m);
  const trap = mesh(new THREE.IcosahedronGeometry(0.78, 3), trapMat, p.x, p.y, p.z, scene); trap.castShadow = false;
  bees.push({ m, trap, home: p.clone(), free: false, t: Math.random() * 6 });
}
// Bounce blossoms and the gems they reach.
const pads = [[84, 4.6], [R.lane[0] + 44, 2.6]].map(([s, lat]) => { const p = place(s, lat), g = new THREE.Group(); g.position.copy(p); scene.add(g); const head = new THREE.Group(); head.position.y = 0.35; g.add(head);
  const petal = new THREE.SphereGeometry(0.62, 14, 8); petal.scale(1, 0.16, 0.55); petal.translate(0.72, 0, 0); const pm = new THREE.MeshPhysicalMaterial({ color: 0xff6fa4, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(0xffd0e0) });
  for (let i = 0; i < 9; i++) { const q = mesh(petal, pm, 0, 0, 0, head); q.rotation.set(0, i * 0.698, 0.28); } const mid = mesh(new THREE.SphereGeometry(0.5, 20, 12), new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.8 }), 0, 0.05, 0, head); mid.scale.y = 0.45;
  mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x3f6b1c }), 0, 0.12, 0, g); return { p, head, squash: 0, s }; });
const gems = [['eyes', place(84, 4.6, 8.4)], ['pollination', place(R.lane[0] + 44, 2.6, 8.6)], ['wax', place(L.GAPS[1], 0, 0)]].map(([card, p], i) => {
  if (i === 2) p.y = L.at(L.GAPS[1]).y + 2.7;
  const g = new THREE.Group(); g.position.copy(p); scene.add(g);
  const c = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 6), new THREE.MeshPhysicalMaterial({ color: 0xffc21f, emissive: 0xc87400, emissiveIntensity: 0.8, roughness: 0.05, clearcoat: 1 }), 0, 0, 0, g); c.rotation.x = Math.PI / 2; const spin = new THREE.Group(); g.add(spin); spin.add(c);
  g.add(glowSprite('255,150,30', 2.2)); return { card, g, c: spin, got: false };
});
const flags = [R.bridge[1] + 3, R.lane[1] - 6, R.cavern[0] - 6, R.cave[1] + 6, R.arena - 7].map(s => {
  const at = place(s), side = place(s, -Math.min(L.at(s).w - 0.4, 2.6)), g = new THREE.Group(); g.position.copy(side); g.rotation.y = Math.atan2(-L.at(s).tx, -L.at(s).tz); scene.add(g);
  mesh(new THREE.CylinderGeometry(0.05, 0.07, 3, 10), M.gun, 0, 1.5, 0, g); mesh(new THREE.SphereGeometry(0.12, 14, 10), M.gold, 0, 3.05, 0, g);
  const cloth = mesh(new THREE.PlaneGeometry(1.2, 0.8, 12, 4), new THREE.MeshStandardMaterial({ color: 0x9a9a92, side: THREE.DoubleSide, roughness: 0.9 }), 0.64, 2.5, 0, g);
  return { g, cloth, at, s, got: false };
});

const foes = [];
function addFoe(s, lat, kind = 'jar', at) {
  const m = kind === 'jar' ? makeMinion() : makeBee(true), p = at || place(s, lat); if (kind === 'wasp') { m.scale.setScalar(1.8); p.y += 1.5; }
  m.position.copy(p); scene.add(m); foes.push({ m, kind, home: p.clone(), t: Math.random() * 6, dead: false, arena: !!at });
}
for (const [s, l, k] of [[52, 1.5], [66, -2], [104, 1], [112, -2, 'wasp'], [R.bridge[1] + 9, 1], [R.lane[0] + 26, 0], [R.lane[0] + 60, 1], [R.cave[0] + 20, 0], [R.cave[0] + 40, 1], [R.cavern[1] + 8, -1, 'wasp'], [R.cavern[1] + 22, 0], [R.cave[1] + 18, 1], [R.cave[1] + 32, -1, 'wasp']]) addFoe(s, l, k);

// Boulders tumble down the mountain lane.
const boulders = [], boulderMat = K.scan('rock1'); let nextBoulder = 2;
// A honey seal blocks the cave until it is punched open.
const seal = (() => { const s = R.cave[0] + 1.5, p = L.at(s), g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(p.tx, p.tz); scene.add(g); const cells = [], geo = new THREE.CylinderGeometry(0.62, 0.62, 0.4, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), rim = new THREE.CylinderGeometry(0.72, 0.72, 0.3, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), wax = new THREE.MeshStandardMaterial({ color: 0xd98a1e, roughness: 0.4 }), hon = new THREE.MeshPhysicalMaterial({ color: 0xff9a14, emissive: 0xff6a00, emissiveIntensity: 0.5, roughness: 0.04, clearcoat: 1 });
  for (let r = -1; r < 6; r++) for (let c = -4; c <= 4; c++) { const x = c * 1.26 + (r & 1) * 0.63, y = 0.7 + r * 1.09; if (Math.abs(x) > 4.6) continue; const m = mesh(rim, wax, x, y, 0, g); mesh(geo, hon, 0, 0, 0.02, m); cells.push(m); }
  return { g, cells, s, hp: 3, open: false, pos: V(p.x, p.y + 1.4, p.z) }; })();
// Loose honey marbles: something to run through and kick about.
const BALLS = touchy ? 70 : 130, ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ roughness: 0.12, metalness: 0.1, clearcoat: 1 }), BALLS), balls = [];
ballMesh.castShadow = true; ballMesh.receiveShadow = true; ballMesh.frustumCulled = false; scene.add(ballMesh);
for (let i = 0; i < BALLS; i++) { const [s, lat] = [[46, 2.6], [97, -2], [R.cave[0] + 47, 0], [R.cave[1] + 12, 1.5]][i % 4], r = 0.16 + Math.random() * 0.16, p = place(s, lat, r + Math.floor(i / 40) * 0.4); p.x += (Math.random() - 0.5) * 2.4; p.z += (Math.random() - 0.5) * 2.4; balls.push({ p, v: V(), r, s, q: new THREE.Quaternion(), rest: 0 }); ballMesh.setColorAt(i, tint.set([0xffa81c, 0xe0730c, 0xffd35a, 0xb63a12, 0xf3e3bd][i % 5])); }

// The Sorcerer
const BS = 1.75, S = makeSorcerer(); S.root.scale.setScalar(BS); S.root.position.set(OX, OY + 0.3, OZ - 8); scene.add(S.root);
const boss = { hp: 22, max: 14, state: 'wait', t: 0, turn: 0, gone: false, summoned: false, flash: 0 };
const orbs = [], waves = [], shots = [];
const orbGeo = new THREE.SphereGeometry(0.42, 24, 18), darkMat = K.honeyMaterial([0.2, 0.3], 1.4); darkMat.emissive.set(0xff2a10);

// ---------------------------------------------------------------- input
const keys = {}, btn = {}, pressed = {}, stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
const press = k => { pressed[k] = true; btn[k] = true; };
const release = k => { btn[k] = false; };
const KEYMAP = { Space: 'jump', KeyJ: 'punch', KeyF: 'punch', KeyK: 'blast', KeyE: 'blast' };
addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && e.code === 'Space') e.preventDefault(); keys[e.code] = true; if (KEYMAP[e.code] && !e.repeat) press(KEYMAP[e.code]); if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; if (KEYMAP[e.code]) release(KEYMAP[e.code]); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in btn) btn[k] = false; stick.x = stick.y = 0; stick.id = null; });
const zone = $('stick'), knob = $('knob'), base = $('base');
zone.addEventListener('pointerdown', e => { e.preventDefault(); stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on'); });
zone.addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; let x = (e.clientX - stick.ox) / 55, y = (e.clientY - stick.oy) / 55; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`; });
for (const ev of ['pointerup', 'pointercancel']) zone.addEventListener(ev, e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; base.classList.remove('on'); knob.style.transform = ''; });
for (const k of ['jump', 'punch', 'blast']) {
  const b = $('b-' + k);
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } press(k); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => release(k));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
const padWas = {};
function gamepad() {
  const p = navigator.getGamepads?.()[0]; if (!p) return null;
  for (const [k, ids] of [['jump', [0]], ['punch', [2, 1]], ['blast', [3, 5, 7]]]) {
    const down = ids.some(i => p.buttons[i]?.pressed);
    if (down !== !!padWas[k]) { padWas[k] = down; down ? press(k) : release(k); }
  }
  const x = p.axes[0] || 0, y = p.axes[1] || 0;
  return Math.hypot(x, y) > 0.18 ? { x, y } : null;
}
function direction() {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (stick.x || stick.y) { x = stick.x; y = stick.y; }
  const g = gamepad(); if (g) { x = g.x; y = g.y; }
  const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
}

// ---------------------------------------------------------------- screens
let mode = 'title';
let toastT = 0;
function toast(text, secs = 2.6) { $('toast').textContent = text; $('toast').classList.add('on'); toastT = secs; }
function hud() {
  $('hearts').textContent = '♥'.repeat(Math.max(0, hero.hearts)) + '♡'.repeat(4 - Math.max(0, hero.hearts));
  $('bees').textContent = `🐝 ${bees.filter(b => b.free).length}/${bees.length}`;
  $('drops').textContent = String(total - drops.filter(d => !d.loose).length);
  $('gems').textContent = gems.map(g => g.got ? '◆' : '◇').join('');
  const fighting = !boss.gone && boss.state !== 'wait';
  $('boss').hidden = !fighting; $('bossbar').style.width = Math.max(0, boss.hp / boss.max * 100) + '%';
}
let collected = 0;
function panel(nodes) {
  mode = mode === 'play' ? 'card' : mode;
  for (const k in btn) btn[k] = false;
  const box = document.createElement('div'); box.className = 'box';
  box.append(...nodes); $('modal').replaceChildren(box); $('modal').hidden = false;
  box.querySelector('button')?.focus({ preventScroll: true });
}
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const button = (text, run, cls = 'btn') => { const b = el('button', text, cls); b.type = 'button'; b.addEventListener('click', run); return b; };
function close() { $('modal').hidden = true; $('modal').replaceChildren(); if (mode === 'card') mode = 'play'; }
function card(id) {
  const c = CARDS[id], more = el('details'), list = el('ul');
  for (const s of c.sources) { const li = el('li'), a = el('a', SOURCES[s][0]); a.href = SOURCES[s][1]; a.target = '_blank'; a.rel = 'noopener'; li.append(a); list.append(li); }
  more.append(el('summary', 'Learn more'), el('p', c.more), list);
  panel([el('p', 'Golden knowledge gem', 'eyebrow'), el('h2', c.title), el('p', c.text), el('p', 'Did you know? ' + c.fact, 'fact'), more, button('Keep going', close)]);
}
function results() {
  mode = 'done'; sfx.win();
  const freed = bees.filter(b => b.free).length, got = gems.filter(g => g.got).length;
  const stars = 1 + (freed === bees.length ? 1 : 0) + (got === 3 ? 1 : 0);
  panel([el('p', 'The spell is broken', 'eyebrow'), el('h2', 'The hive is safe!'), el('p', '★'.repeat(stars) + '☆'.repeat(3 - stars), 'stars'),
    el('p', `${freed} of ${bees.length} bees freed. ${got} of 3 golden gems. ${total - drops.filter(d => !d.loose).length} honey drops.`),
    button('Play again', () => location.reload()), el('p', 'Honey is not for babies under 12 months.', 'small')]);
}
function begin() {
  startAudio(); mode = 'play'; $('title').hidden = true; $('hud').hidden = false; $('pads').hidden = !touchy;
  toast(touchy ? 'Drag on the left to run. Free the trapped bees!' : 'WASD to run · Space jump, hold to hover · J punch, hold to spin · K blast', 5);
}
$('play').addEventListener('click', begin);
$('sound').addEventListener('click', () => { $('sound').textContent = toggleAudio() ? '🔊' : '🔇'; });

// ---------------------------------------------------------------- rules
const fwd = () => V(Math.sin(hero.face), 0, Math.cos(hero.face));
function hurt(from) {
  if (hero.safe > 0 || mode !== 'play') return;
  hero.hearts--; hero.safe = 1.6; sfx.hurt(); buzz(120, 1); shake = 0.3;
  if (from) { const k = hero.pos.clone().sub(from).setY(0).normalize(); hero.v.set(k.x * 8, 6, k.z * 8); }
  if (hero.hearts <= 0) respawn('Guardian recharged at the last flag.', true);
}
function respawn(text, full) {
  if (full) { hero.hearts = 4; hero.pos.copy(hero.check); orbs.splice(0).forEach(o => scene.remove(o.m)); } else hero.pos.copy(hero.good);
  hero.pos.y += 0.3; hero.v.set(0, 0, 0); hero.safe = 2; toast(text); const n = L.nearest(hero.pos.x, hero.pos.z); hero.s = n.s; snap = true;
}
function scatter(pos, n) { for (let i = 0; i < n; i++) { addDrop(pos.clone().add(V(0, 0.6, 0)), V((Math.random() - 0.5) * 5, 5 + Math.random() * 3, (Math.random() - 0.5) * 5)); drops.at(-1).loose = true; } }
function smash(c) { c.dead = true; scene.remove(c.m); burst(c.m.position, 0xa06a34, 22, 7, 6, 2.2); dust(c.m.position, 1.6); scatter(c.m.position, 4); sfx.smash(); buzz(40); shake = 0.12; }
function freeBee(b) { b.free = true; scene.remove(b.trap); burst(b.trap.position, 0xff9a30, 26, 6, 5, 1.3); sfx.free(); buzz(60, 0.4); const n = bees.filter(o => o.free).length; toast(n === bees.length ? 'All the bees are free!' : `Bee freed! ${n} of ${bees.length}`); }
function killFoe(f) { f.dead = true; scene.remove(f.m); burst(f.m.position.clone().add(V(0, 0.5, 0)), 0xff7a1c, 24, 6, 6, 1.6); dust(f.m.position, 1.2, 0x5a2a40); scatter(f.m.position, 3); sfx.smash(); buzz(40); shake = 0.1; }
function crack() {
  if (seal.open || seal.wait > 0) return; seal.hp--; seal.wait = 0.3; shake = 0.25; buzz(70, 0.8); sfx.smash(); burst(seal.pos, 0xffa51c, 26, 7, 5, 1.8);
  if (seal.hp > 0) { seal.cells.forEach((c, i) => { if (i % 3 === seal.hp) { c.rotation.z += 0.2; c.position.z -= 0.25; } }); return; }
  seal.open = true; seal.t = 0; seal.cells.forEach(c => { c.userData.v = V((Math.random() - 0.5) * 5, 2 + Math.random() * 5, 4 + Math.random() * 5); }); sfx.slam(); shake = 0.5; buzz(250, 1); toast('The honey seal breaks. The mountain is open!', 3.5);
}
function hitBoss(dmg) {
  if (boss.gone || boss.state === 'wait') return;
  boss.hp -= dmg; boss.flash = 0.16; sfx.smash(); burst(S.root.position.clone().add(V(0, 2.6, 0)), 0xffc04b, 14, 7, 5, 1.6); shake = 0.15;
  if (boss.hp > 0) return;
  boss.gone = true; boss.t = 0; sfx.win(); buzz(400, 1); shake = 0.6;
  orbs.splice(0).forEach(o => scene.remove(o.m)); waves.splice(0).forEach(w => scene.remove(w.m));
  foes.filter(f => !f.dead && f.arena).forEach(killFoe);
  toast('The Sorcerer’s spell is broken!', 4);
}
function breakBoulder(b) { b.life = 0; burst(b.m.position, 0x9a7a55, 26, 7, 6, 2.6); dust(b.m.position, 2.4); scatter(b.m.position, 2); sfx.slam(); buzz(60, 0.8); shake = 0.2; }
// Everything an attack can reach.
function strike(centre, radius) {
  for (const c of crates) if (!c.dead && c.m.position.distanceTo(centre) < radius + 0.5) smash(c);
  for (const b of bees) if (!b.free && b.trap.position.distanceTo(centre) < radius + 0.7) freeBee(b);
  for (const f of foes) if (!f.dead && f.m.position.clone().add(V(0, 0.5, 0)).distanceTo(centre) < radius + 0.5) killFoe(f);
  for (const o of orbs) if (!o.back && o.m.position.distanceTo(centre) < radius + 0.7) reflect(o);
  for (const b of boulders) if (b.life > 0 && b.m.position.distanceTo(centre) < radius + b.r) breakBoulder(b);
  for (const b of balls) { const d = b.p.distanceTo(centre); if (d < radius + 0.6) { b.v.add(b.p.clone().sub(centre).setY(0).normalize().multiplyScalar(9)); b.v.y += 4; b.rest = 0; } }
  if (!seal.open && Math.abs(L.nearest(centre.x, centre.z).s - seal.s) < radius + 0.6) crack();
  if (!boss.gone && Math.hypot(S.root.position.x - centre.x, S.root.position.z - centre.z) < radius + 1.3 && Math.abs(centre.y - S.root.position.y - 1) < 3 && boss.state === 'tired') hitBoss(1.4);
}
function reflect(o) { o.back = true; o.life = 4; o.m.material = M.glow; sfx.punch(); buzz(30); burst(o.m.position, 0xffe36b, 10, 5, 3); }
function blast() {
  const from = hero.pos.clone().add(V(0, 1.3, 0)).addScaledVector(fwd(), 0.9);
  const marks = [...foes.filter(f => !f.dead).map(f => f.m.position.clone().add(V(0, 0.6, 0))), ...bees.filter(b => !b.free).map(b => b.trap.position), ...crates.filter(c => !c.dead).map(c => c.m.position), ...orbs.filter(o => !o.back).map(o => o.m.position), ...boulders.map(b => b.m.position)];
  if (!boss.gone && boss.state !== 'wait') marks.push(S.root.position.clone().add(V(0, 2.4, 0)));
  const at = marks.filter(p => { const d = p.clone().sub(from); return d.length() < 16 && d.normalize().dot(fwd()) > 0.6; }).sort((a, b) => a.distanceTo(from) - b.distanceTo(from))[0];
  const level = fwd(); level.y = clamp((L.floor(from.x + level.x * 4, from.z + level.z * 4, from.y).y - hero.pos.y) / 4, -0.5, 0.6);
  const dir = at ? at.clone().sub(from).normalize() : level.normalize();
  const m = glowSprite('255,190,40', 1); m.position.copy(from); scene.add(m);
  shots.push({ m, v: dir.multiplyScalar(22), life: 0.8 }); sfx.blast(); buzz(20, 0.3);
}

// ---------------------------------------------------------------- the Guardian moves
let yaw = Math.atan2(p0.tx, p0.tz), swing = 0, snap = true; // yaw: where the camera looks, as an angle
function moveHero(dt) {
  const h = hero, d = direction(), moving = Math.hypot(d.x, d.y) > 0.08, slide = h.kind === 'slide' && h.ground;
  // the stick is read relative to the camera, so "up" always means "along the road ahead"
  const cy = Math.cos(yaw), sy = Math.sin(yaw), wx = -d.y * sy - d.x * cy, wz = -d.y * cy + d.x * sy;
  let speed = h.spin > 0 ? 6.5 : h.charge > 0.25 ? 3.5 : 7.4;
  if (slide) { // ride the honey
    const p = L.at(h.s), along = h.v.x * p.tx + h.v.z * p.tz, go = lerp(along, 14.5, Math.min(1, dt * 1.6)), side = d.x * 6;
    h.v.x = lerp(h.v.x, p.tx * go - p.tz * side, Math.min(1, dt * 6)); h.v.z = lerp(h.v.z, p.tz * go + p.tx * side, Math.min(1, dt * 6)); h.face += turn(h.face, Math.atan2(p.tx, p.tz) - d.x * 0.5) * Math.min(1, dt * 10);
    if (Math.random() < 0.6) burst(h.pos, 0xffa51c, 1, 3, 3, 1.4); if (Math.random() < 0.2) sfx.hover();
  } else {
    if (h.ground && moving) { const g = (L.floor(h.pos.x + wx * 0.7, h.pos.z + wz * 0.7, h.pos.y + 1).y - h.pos.y) / 0.7; speed *= clamp(1 - g * 0.32, 0.6, 1.18); } // slower uphill, quicker downhill
    const grip = h.ground ? 13 : 6; h.v.x = lerp(h.v.x, wx * speed, Math.min(1, dt * grip)); h.v.z = lerp(h.v.z, wz * speed, Math.min(1, dt * grip));
    if (moving) { const a = turn(h.face, Math.atan2(wx, wz)); h.face += a * Math.min(1, dt * 13); h.lean = lerp(h.lean, clamp(-a * 0.5, -0.3, 0.3), Math.min(1, dt * 8)); } else h.lean = lerp(h.lean, 0, Math.min(1, dt * 8));
  }
  // jump, then hover on honey jets
  h.coyote = h.ground ? 0.12 : h.coyote - dt; h.buffer = pressed.jump ? 0.14 : h.buffer - dt;
  if (h.buffer > 0 && h.coyote > 0) { h.v.y = 10.4; h.ground = false; h.coyote = h.buffer = 0; h.squash = -0.25; sfx.jump(); dust(h.pos); }
  const hovering = !h.ground && btn.jump && h.v.y < 0.5 && h.hover > 0;
  h.v.y -= 26 * dt;
  if (!btn.jump && h.v.y > 4 && !h.flung) h.v.y = 4;
  if (hovering) {
    h.v.y = Math.max(h.v.y, -0.9); h.hover -= dt;
    if (Math.random() < 0.5) { sfx.hover(); burst(h.pos.clone().add(V(0, 0.2, 0)), 0xffb52e, 2, 1.2, -2); }
    for (const f of foes) if (!f.dead && Math.hypot(f.m.position.x - h.pos.x, f.m.position.z - h.pos.z) < 0.9 && h.pos.y - f.m.position.y < 2.4 && h.pos.y > f.m.position.y + 0.6) killFoe(f);
  }
  const was = h.pos.y, fall = h.v.y, ox = h.pos.x, oz = h.pos.z;
  h.pos.addScaledVector(h.v, dt);
  // solid trees, rocks, pillars
  for (const o of land.solids) { const dx = h.pos.x - o.x, dz = h.pos.z - o.z, r = o.r + 0.4, q = dx * dx + dz * dz; if (q < r * r && h.pos.y < o.top && h.pos.y > (o.y ?? -99) - 1) { const l = Math.sqrt(q) || 1; h.pos.x = o.x + dx / l * r; h.pos.z = o.z + dz / l * r; } }
  let near = L.nearest(h.pos.x, h.pos.z), f = L.floor(h.pos.x, h.pos.z, h.pos.y, near);
  // walls: cave sides, bridge rails, and the sealed door
  if (f.wall && Math.abs(near.lat) > f.wall && (f.kind !== 'bridge' || h.pos.y < f.y + 1.1)) { const p = L.S[near.i], k = near.lat - Math.sign(near.lat) * f.wall; h.pos.x += p.tz * k; h.pos.z -= p.tx * k; near = L.nearest(h.pos.x, h.pos.z); f = L.floor(h.pos.x, h.pos.z, h.pos.y, near); }
  if (!seal.open && near.s > seal.s - 1 && near.s < seal.s + 6) { const p = L.at(seal.s - 1), k = near.s - (seal.s - 1); h.pos.x -= p.tx * k; h.pos.z -= p.tz * k; near = L.nearest(h.pos.x, h.pos.z); f = L.floor(h.pos.x, h.pos.z, h.pos.y, near); }
  if (/^cav/.test(f.kind)) { const roof = near.y + L.caveH(near.s) * 0.8; if (h.pos.y + 2.1 > roof) { h.pos.y = roof - 2.1; h.v.y = Math.min(h.v.y, 0); } }
  // too steep to climb: slide back along the face
  if (f.kind === 'land' && f.y > was + 0.02) { const dx = h.pos.x - ox, dz = h.pos.z - oz, l = Math.hypot(dx, dz); if (l > 0.001 && (f.y - Math.max(was, L.floor(ox, oz, was).y)) / l > 1.15 && h.pos.y < f.y) { const q = L.slope(h.pos.x, h.pos.z), n = q.steep || 1, push = (dx * q.dx + dz * q.dz) / n; h.pos.x -= q.dx / n * push * 1.05; h.pos.z -= q.dz / n * push * 1.05; near = L.nearest(h.pos.x, h.pos.z); f = L.floor(h.pos.x, h.pos.z, h.pos.y, near); } }
  // stay on the ground when running downhill, land when falling
  let landed = false;
  if (h.pos.y <= f.y || (h.ground && h.v.y <= 0 && h.pos.y - f.y < 0.42)) { h.pos.y = f.y; if (h.v.y < 0) h.v.y = 0; landed = h.v.y <= 0.1; }
  for (const c of crates) {
    if (c.dead) continue;
    const q = c.m.position, dx = h.pos.x - q.x, dz = h.pos.z - q.z, top = q.y + 0.5;
    if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.95 || h.pos.y > top || h.pos.y < q.y - 2) continue;
    if (was >= top - 0.2) { smash(c); h.v.y = 8; landed = false; } else if (Math.abs(dx) > Math.abs(dz)) h.pos.x = q.x + Math.sign(dx) * 0.95; else h.pos.z = q.z + Math.sign(dz) * 0.95;
  }
  if (landed && !h.ground) { if (fall < -5) { h.squash = Math.min(0.35, -fall / 50); sfx.land(); for (let i = 0; i < 4; i++) dust(h.pos.clone().add(V(Math.random() - 0.5, 0, Math.random() - 0.5)), 0.9); buzz(15, 0.3); } }
  h.ground = landed; h.kind = f.kind; h.s = near.s; h.lat = near.lat; if (landed) { h.hover = 0.9; h.flung = false; if (f.kind !== 'slide' && f.kind !== 'water' && L.slope(h.pos.x, h.pos.z).steep < 1.4 && (f.kind !== 'cavern' || (h.pos.y > near.y - 0.4 && L.GAPS.every(g => Math.abs(g - h.s) > 2.4)))) h.good.copy(h.pos); }
  for (const p of pads) {
    if (Math.hypot(h.pos.x - p.p.x, h.pos.z - p.p.z) < 1.3 && h.pos.y < p.p.y + 0.9 && h.v.y <= 0.1) { h.v.set(0, 21, 0); h.flung = true; h.ground = false; h.coyote = 0; p.squash = 1; h.hover = 0.9; sfx.jump(); sfx.free(); buzz(80, 0.8); burst(p.p.clone().add(V(0, 0.6, 0)), 0xff8ab4, 24, 7, 5, 1.4); }
  }
  const sunk = (f.kind === 'cavern' && h.pos.y < L.LAKE - 0.1) || (f.kind === 'water' && h.pos.y < -0.7);
  if (sunk) { burst(h.pos.clone().add(V(0, 0.7, 0)), f.kind === 'water' ? 0xe8f6fa : 0xffa51c, 30, 5, 8, 1.6); h.hearts--; sfx.hurt(); respawn(h.hearts > 0 ? (f.kind === 'water' ? 'Splash! Back to dry land.' : 'Too sticky! Jump the gaps.') : 'Guardian recharged at the last flag.', h.hearts <= 0); }

  // punch, charged spin, blast
  if (btn.punch) h.charge += dt;
  if (pressed.punch && h.spin <= 0) { h.punch = 0.26; h.fist ^= 1; sfx.punch(); const q = fwd(); h.v.addScaledVector(q, 4); strike(h.pos.clone().add(V(0, 1.1, 0)).addScaledVector(q, 1.2), 1.1); }
  if (!btn.punch) { if (h.charge > 0.55) { h.spin = 0.75; sfx.spin(); buzz(200, 0.7); } h.charge = 0; }
  if (h.spin > 0) { h.spin -= dt; strike(h.pos.clone().add(V(0, 1.1, 0)), 2.3); if (Math.random() < 0.7) burst(h.pos.clone().add(V(Math.cos(h.spin * 30) * 1.8, 1.3, Math.sin(h.spin * 30) * 1.8)), 0xffd45a, 2, 1, 1); }
  h.punch -= dt; h.cool -= dt; h.safe -= dt; if (seal.wait > 0) seal.wait -= dt;
  if (btn.blast && h.cool <= 0) { h.cool = 0.42; h.punch = 0.2; blast(); }

  // footsteps sound and feel different on every surface
  const pace = Math.hypot(h.v.x, h.v.z); if (h.ground && h.kind !== 'slide') { h.foot += pace * dt; if (h.foot > 1.55) { h.foot = 0; const stone = /cav|bridge/.test(h.kind); sfx.step(stone ? 'stone' : L.PATHY && near.d < near.w * 0.8 ? 'dirt' : 'grass', L.deep(h.s)); if (!stone && pace > 5) dust(h.pos, 0.5, near.d < near.w ? 0xc9ac80 : 0x9fb06a); } }
  h.idle = moving || btn.punch || btn.blast || btn.jump || !h.ground ? 0 : h.idle + dt;
  return { moving, hovering, slide };
}

const up = V(0, 1, 0), nrm = V(0, 1, 0), tiltQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion(); let bodyYaw = hero.face;
function pose(dt, t, state) {
  const h = hero, pace = Math.hypot(h.v.x, h.v.z) / 7.4; h.walk += dt * 12.5 * Math.min(1.25, pace);
  const wave = h.idle > 3; G.root.position.copy(h.pos);
  bodyYaw += turn(bodyYaw, wave || mode === 'title' ? yaw + Math.PI : h.face) * Math.min(1, dt * 12);
  // lean with the hill
  if (h.ground) { const e = 0.5, f = (x, z) => L.floor(h.pos.x + x, h.pos.z + z, h.pos.y + 0.8).y, k = h.kind === 'cavern' ? 0 : 1; nrm.set(clamp((f(-e, 0) - f(e, 0)) * k, -0.7, 0.7), 1, clamp((f(0, -e) - f(0, e)) * k, -0.7, 0.7)).normalize(); } else nrm.copy(up);
  tiltQ.slerp(yawQ.setFromUnitVectors(up, nrm.lerp(up, 0.45).normalize()), Math.min(1, dt * 9)); G.root.quaternion.copy(tiltQ).multiply(yawQ.setFromAxisAngle(up, bodyYaw));
  h.squash = lerp(h.squash, 0, Math.min(1, dt * 12));
  G.animate(dt, t, { run: h.ground && !state.slide && pace > 0.12, pace, phase: h.walk, air: !h.ground, vy: h.v.y, hover: state.hovering, jets: state.hovering || (!h.ground && h.v.y > 8), charge: h.charge, punch: h.punch, fist: h.fist, spin: h.spin, wave, slide: state.slide, lean: h.lean, squash: h.squash });
  G.root.visible = h.safe <= 0 || Math.floor(h.safe * 12) % 2 === 0;
}

let gloom = 0;
function world(dt, t) {
  const h = hero; K.U.time.value = still ? 0 : t; K.U.hero.value.copy(h.pos);
  const deep = L.deep(h.s) * (h.pos.y < L.at(h.s).y + 14 ? 1 : 0); gloom = lerp(gloom, deep, Math.min(1, dt * 2.5)); K.U.dark.value = gloom; mood(gloom);
  scene.fog.color.copy(DAY).lerp(GLOOM, gloom); dome.material.uniforms.fog.value.copy(scene.fog.color); const hall = clamp(Math.min(h.s - R.cavern[0] + 6, R.cavern[1] + 6 - h.s) / 8, 0, 1); scene.fog.density = lerp(0.0052, 0.024 - 0.011 * hall, gloom); scene.environmentIntensity = lerp(0.85, 0.16, gloom); hemi.intensity = lerp(0.35, 0.35 + 1.5 * hall, gloom); hemi.color.set(gloom > 0.5 ? 0x8a7fb0 : 0xcfe6ff); hemi.groundColor.set(gloom > 0.5 ? 0xff8a2a : 0x6d7a35);
  sun.intensity = 4.2 * (1 - gloom); const inCave = h.s > R.cave[0] - 40 && h.s < R.cave[1] + 40;
  for (const m of land.inside) m.visible = inCave; for (const m of land.outside) m.visible = gloom < 0.97; blades.visible = gloom < 0.9; dome.visible = gloom < 0.98; K.cull(h.s, touchy ? 0.72 : 1, touchy ? 45 : 62);
  const closest = land.lamps.map(p => [p.distanceToSquared(h.pos), p]).sort((a, b) => a[0] - b[0]);
  lights.forEach((l, i) => { const [d, p] = closest[i] || [1e9]; if (d > 900) { l.intensity = 0; return; } l.position.copy(p); l.intensity = (10 + gloom * 34) * clamp(1.6 - Math.sqrt(d) / 19, 0, 1) * (0.9 + Math.sin(t * 9 + i * 2) * 0.06 + Math.sin(t * 5.3 + i) * 0.04); });
  for (const p of pads) { p.squash = Math.max(0, p.squash - dt * 2.5); p.head.position.y = 0.35 - Math.sin(p.squash * 14) * p.squash * 0.25; p.head.rotation.y += dt * 0.15; }
  for (const f of flags) { if (Math.abs(f.s - h.s) > 60) continue; const q = f.cloth.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 5 - t * 7 + q.getY(i)) * 0.1 * (q.getX(i) + 0.6)); q.needsUpdate = true; f.cloth.geometry.computeVertexNormals(); }
  bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt); D.position.copy(b.p); D.rotation.set(b.r + t * 7, t * 5 + b.r, 0); D.scale.setScalar(Math.max(0, Math.min(1, b.life * 3)) * b.size); } else D.scale.setScalar(0); D.updateMatrix(); bitMesh.setMatrixAt(i, D.matrix); }); bitMesh.instanceMatrix.needsUpdate = true;
  for (const p of puffs) if (p.life > 0) { p.life -= dt; const k = 1 - p.life / 0.6; p.s.scale.setScalar(p.size * (0.6 + k * 1.6)); p.s.material.opacity = (1 - k) * 0.5; p.s.position.y += dt * 0.6; if (p.life <= 0) p.s.visible = false; }
  { const a = motes.a, w = 24, c = [camera.position.x, camera.position.y, camera.position.z]; for (let i = 0; i < a.length; i++) { const k = i % 3, drift = motes.seed[i] + (k === 1 ? Math.sin(t * 0.7 + i) * 0.6 + t * (0.1 + gloom * 0.3) : Math.sin(t * 0.3 + i) * 1.5 + t * 0.35); a[i] = c[k] - w / 2 + ((drift - c[k] + w / 2) % w + w) % w; } motes.p.geometry.attributes.position.needsUpdate = true; }
  if (seal.open && seal.t < 3) { seal.t += dt; for (const c of seal.cells) { c.userData.v.y -= 14 * dt; c.position.addScaledVector(c.userData.v, dt); c.rotation.x += dt * 4; c.rotation.z += dt * 3; if (c.position.y < 0.3) { c.position.y = 0.3; c.userData.v.multiplyScalar(0.6); c.userData.v.y *= -0.5; } c.scale.setScalar(clamp(3 - seal.t, 0, 1)); } if (seal.t >= 3) scene.remove(seal.g); }
  if (inCave && Math.random() < 0.25) { const p = land.drips[Math.floor(Math.random() * land.drips.length)]; burst(p, 0xffa51c, 2, 2.4, 3, 1.2); }
}

const axis = V(), spinQ = new THREE.Quaternion();
function toys(dt) { // honey marbles
  const live = [];
  balls.forEach((b, i) => {
    const near = b.p.distanceToSquared(hero.pos) < 900; if (near && b.rest < 1.2) {
      live.push(b); b.v.y -= 20 * dt; const push = V(b.p.x - hero.pos.x, 0, b.p.z - hero.pos.z), d = push.length(); if (d < 0.62 + b.r && Math.abs(b.p.y - hero.pos.y - 0.5) < 1) { push.normalize(); const k = Math.max(0, hero.v.x * push.x + hero.v.z * push.z); b.v.addScaledVector(push, k * 0.9 + 0.8); b.v.y += k * 0.25; b.p.x = hero.pos.x + push.x * (0.62 + b.r); b.p.z = hero.pos.z + push.z * (0.62 + b.r); b.rest = 0; if (k > 3 && Math.random() < 0.25) sfx.tick(); }
      b.p.addScaledVector(b.v, dt); const f = L.floor(b.p.x, b.p.z, b.p.y, L.nearest(b.p.x, b.p.z)); if (b.p.y < f.y + b.r) { b.p.y = f.y + b.r; if (b.v.y < 0) b.v.y *= -0.45; const e = 0.3, gx = L.floor(b.p.x + e, b.p.z, b.p.y).y - f.y, gz = L.floor(b.p.x, b.p.z + e, b.p.y).y - f.y; if (Math.hypot(gx, gz) > 0.045) { b.v.x -= gx / e * 9 * dt; b.v.z -= gz / e * 9 * dt; } b.v.x *= 1 - 1.5 * dt; b.v.z *= 1 - 1.5 * dt; }
      if (f.wall && Math.abs(f.near.lat) > f.wall) { b.v.x *= -0.4; b.v.z *= -0.4; const p = L.S[f.near.i], k = f.near.lat - Math.sign(f.near.lat) * f.wall; b.p.x += p.tz * k; b.p.z -= p.tx * k; }
      const sp = Math.hypot(b.v.x, b.v.z); if (sp > 0.02) { axis.set(b.v.z / sp, 0, -b.v.x / sp); b.q.premultiply(spinQ.setFromAxisAngle(axis, sp * dt / b.r)); } b.rest = sp < 0.12 && Math.abs(b.v.y) < 0.5 ? b.rest + dt : 0; if (b.p.y < -4) b.rest = 9;
    } else if (near && Math.hypot(b.p.x - hero.pos.x, b.p.z - hero.pos.z) < 1.1) b.rest = 0;
    D.position.copy(b.p); D.quaternion.copy(b.q); D.scale.setScalar(b.r); D.updateMatrix(); ballMesh.setMatrixAt(i, D.matrix);
  });
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j], x = b.p.x - a.p.x, y = b.p.y - a.p.y, z = b.p.z - a.p.z, r = a.r + b.r, q = x * x + y * y + z * z; if (q < r * r && q > 1e-6) { const l = Math.sqrt(q), k = (r - l) / l / 2; a.p.x -= x * k; a.p.y -= y * k; a.p.z -= z * k; b.p.x += x * k; b.p.y += y * k; b.p.z += z * k; const im = ((b.v.x - a.v.x) * x + (b.v.y - a.v.y) * y + (b.v.z - a.v.z) * z) / l; if (im < 0) { const m = im * 0.7 / l; a.v.x += x * m; a.v.y += y * m; a.v.z += z * m; b.v.x -= x * m; b.v.y -= y * m; b.v.z -= z * m; a.rest = b.rest = 0; } } }
  ballMesh.instanceMatrix.needsUpdate = true;
}
function rockfall(dt) {
  const h = hero, on = h.s > R.lane[0] + 12 && h.s < R.lane[1] - 26; nextBoulder -= dt;
  if (on && nextBoulder <= 0 && boulders.length < 3) { nextBoulder = 4.2; const s = Math.min(R.lane[1] - 8, h.s + 42), lat = (Math.random() - 0.5) * 3.4, r = 0.95, m = mesh(K.models.moss2, boulderMat, 0, 0, 0, scene); m.geometry = boulderGeo; m.scale.setScalar(r); boulders.push({ m, s, lat, r, life: 14, w: Math.random() * 6 }); }
  for (let i = boulders.length - 1; i >= 0; i--) {
    const b = boulders[i]; b.life -= dt; b.s -= dt * 7.2; b.w += dt; const p = L.spot(b.s, b.lat + Math.sin(b.w * 1.3) * 0.8), y = L.floor(p.x, p.z, p.y + 1).y + b.r * 0.9 + Math.abs(Math.sin(b.w * 5)) * 0.25; b.m.position.set(p.x, y, p.z); axis.set(p.p.tz, 0, -p.p.tx); b.m.quaternion.premultiply(spinQ.setFromAxisAngle(axis, -dt * 7.2 / b.r));
    if (Math.random() < 0.4) dust(V(p.x, y - b.r, p.z), 1.4); const d = b.m.position.distanceTo(h.pos.clone().add(V(0, 0.8, 0))); if (d < 12 && !still) shake = Math.max(shake, 0.06 * (1 - d / 12)); if (d < b.r + 0.6 && b.life > 0) { hurt(b.m.position); breakBoulder(b); }
    if (b.life <= 0 || b.s < R.lane[0] + 2) { if (b.life > 0) breakBoulder(b); scene.remove(b.m); boulders.splice(i, 1); }
  }
}
const boulderGeo = K.models.moss2.clone(); boulderGeo.computeBoundingBox(); { const c = boulderGeo.boundingBox.getCenter(V()), z = boulderGeo.boundingBox.getSize(V()); boulderGeo.translate(-c.x, -c.y, -c.z); boulderGeo.scale(2 / z.x, 2 / z.y, 2 / z.z); }

function things(dt, t) {
  const h = hero, mid = h.pos.clone().add(V(0, 1.1, 0));
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t += dt;
    if (d.v) { d.v.y -= 18 * dt; d.m.position.addScaledVector(d.v, dt); d.age = (d.age || 0) + dt; if (d.age > 0.6) d.m.position.lerp(mid, Math.min(1, dt * (d.age - 0.5) * 9)); }
    else { d.m.visible = Math.abs(d.m.position.x - h.pos.x) + Math.abs(d.m.position.z - h.pos.z) < 90; d.m.position.y += Math.sin(d.t * 3) * 0.003; }
    const near = d.m.position.distanceTo(mid);
    if (near < 3 && (!d.v || d.age > 0.6)) d.m.position.lerp(mid, Math.min(1, dt * (8 - near * 2)));
    if (near < 1.1 && (!d.v || d.age > 0.45)) { scene.remove(d.m); drops.splice(i, 1); sfx.drop(); burst(mid, 0xffd45a, 3, 2, 2); }
  }
  for (const g of gems) {
    if (g.got) continue;
    g.c.rotation.y += dt * 2; g.g.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
    if (g.g.position.distanceTo(mid) < 1.6) { g.got = true; scene.remove(g.g); sfx.gem(); buzz(100, 0.5); burst(g.g.position, 0xffe36b, 30, 8, 7); card(g.card); }
  }
  let k = 0;
  for (const b of bees) {
    b.t += dt; b.m.userData.flap(t);
    if (!b.free) { b.m.position.y = b.home.y + Math.sin(b.t * 2) * 0.06; b.m.rotation.y = b.t * 0.6; b.trap.rotation.y += dt * 0.5; b.trap.scale.setScalar(1 + Math.sin(b.t * 3) * 0.04); b.trap.position.copy(b.m.position); continue; }
    const a = b.t * 1.4 + k * 0.9, want = V(h.pos.x + Math.cos(a) * (1.5 + k % 3 * 0.4), h.pos.y + 2.3 + Math.sin(a * 1.7) * 0.4 + k % 2 * 0.3, h.pos.z + Math.sin(a) * (1.5 + k % 3 * 0.4));
    const step = want.sub(b.m.position); b.m.position.addScaledVector(step, Math.min(1, dt * 3.5)); b.m.scale.setScalar(0.85);
    if (step.lengthSq() > 0.01) b.m.rotation.y = Math.atan2(step.x, step.z); k++;
  }
  for (const f of flags) if (!f.got && h.s > f.s - 0.5 && h.s < f.s + 12 && h.ground) { f.got = true; h.check.copy(f.at); h.hearts = 4; f.cloth.material.color.set(0xffb31a); sfx.free(); burst(f.g.position.clone().add(V(0, 2.6, 0)), 0xffd45a, 20, 5, 4); toast('Checkpoint! Hearts restored.'); }
  for (const [s, text] of signs) if (h.s > s) { signs.shift(); toast(text, 4); break; }
  for (const f of foes) {
    if (f.dead) continue;
    const to = h.pos.clone().sub(f.m.position), flat = Math.hypot(to.x, to.z); f.m.visible = flat < 90; if (flat > 60) continue;
    f.t += dt; const chase = flat < 9 && Math.abs(to.y) < 4 && Math.hypot(f.m.position.x - f.home.x, f.m.position.z - f.home.z) < 11, q = f.m.position;
    if (chase && flat > 0.4) { const v = f.kind === 'wasp' ? 3.2 : 2.5; q.x += to.x / flat * v * dt; q.z += to.z / flat * v * dt; f.m.rotation.y = Math.atan2(to.x, to.z); }
    else { const gx = f.home.x + Math.sin(f.t * 0.7) * 1.4, gz = f.home.z + Math.cos(f.t * 0.7) * 1.4, dx = gx - q.x, dz = gz - q.z; q.x += clamp(dx, -2 * dt, 2 * dt); q.z += clamp(dz, -2 * dt, 2 * dt); f.m.rotation.y += turn(f.m.rotation.y, Math.atan2(dx, dz)) * dt * 5; }
    const g = L.floor(q.x, q.z, q.y + 1.2).y;
    if (f.kind === 'jar') { q.y = g; f.m.userData.walk(f.t, chase); } else { q.y = lerp(q.y, g + 1.5 + Math.sin(f.t * 3) * 0.35, dt * 4); f.m.userData.flap(t); }
    const dy = h.pos.y - q.y;
    if (flat < 0.95 && dy > 0.5 && dy < 1.6 && h.v.y < -1) { killFoe(f); h.v.y = 9; }
    else if (flat < 0.85 && dy < 0.9 && dy > -1.8) hurt(q);
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.life -= dt; s.m.position.addScaledVector(s.v, dt);
    if (Math.random() < 0.6) burst(s.m.position, 0xffb52e, 1, 1, 1, 0.8);
    const p = s.m.position;
    const hit = crates.some(c => !c.dead && c.m.position.distanceTo(p) < 1) || bees.some(b => !b.free && b.trap.position.distanceTo(p) < 1.1) || foes.some(f => !f.dead && f.m.position.clone().add(V(0, 0.6, 0)).distanceTo(p) < 1) || orbs.some(o => !o.back && o.m.position.distanceTo(p) < 1) || boulders.some(b => b.m.position.distanceTo(p) < b.r + 0.4) || (!seal.open && seal.pos.distanceTo(p) < 2);
    const onBoss = !boss.gone && boss.state !== 'wait' && S.root.position.clone().add(V(0, 2.4, 0)).distanceTo(p) < 1.7;
    if (hit) strike(p.clone(), 0.5);
    if (onBoss) hitBoss(0.4);
    if (hit || onBoss || s.life <= 0 || p.y < L.floor(p.x, p.z, p.y + 0.5).y) { scene.remove(s.m); shots.splice(i, 1); }
  }
}
const signs = [[24, 'Kick the honey marbles, smash the crates, free the bees!'], [80, 'Jump on the pink blossom to reach the golden gem.'], [R.lane[0] + 10, 'Watch out: boulders! Jump them or punch them.'], [R.cave[0] - 12, 'The Sorcerer sealed the cave with honey. Punch it open!'], [R.cavern[0], 'Stay on the causeway and jump the gaps.'], [R.slide[0] - 6, 'Honey slide! Steer left and right.']];

function sorcerer(dt, t) {
  const h = hero, root = S.root, chest = root.position.clone().add(V(0, 2.6, 0));
  root.visible = h.s > R.cave[1] || boss.gone; if (!root.visible) return;
  boss.flash -= dt;
  if (boss.gone) {
    boss.t += dt; root.rotation.y += dt * 9; const k = Math.max(0, 1 - boss.t / 1.8); root.scale.setScalar(BS * k + 0.0001); S.animate(dt, t, { up: 1.6, flash: 1, tired: false });
    if (k > 0 && Math.random() < 0.8) burst(chest, [0xffe36b, 0xff8ab4, 0xffa51c][Math.floor(Math.random() * 3)], 4, 9, 8, 1.6);
    if (boss.t > 4 && mode === 'play') results();
    return;
  }
  let arms = 0.4; root.rotation.y = Math.atan2(h.pos.x - root.position.x, h.pos.z - root.position.z);
  if (boss.state === 'wait') {
    root.position.y = OY + 0.3 + Math.sin(t * 2) * 0.2; S.animate(dt, t, { up: 0, flash: 0, tired: false });
    if (Math.hypot(h.pos.x - OX, h.pos.z - OZ) < 15) { boss.state = 'cast'; boss.t = 1.6; toast('“Walking jars! This hive is MINE!” Punch his dark orbs back at him!', 4); sfx.cast(); }
    return;
  }
  boss.t -= dt;
  if (boss.state === 'cast') { // float and throw orbs
    root.position.y = lerp(root.position.y, OY + 0.5, dt * 3); root.position.x = OX + Math.sin(t * 0.7) * 6; root.position.z = lerp(root.position.z, OZ - 7, dt * 2); arms = 0.9;
    boss.every = (boss.every || 0) - dt;
    if (boss.every <= 0 && boss.t > 0) {
      boss.every = boss.hp < 11 ? 0.8 : 1.15;
      const m = mesh(orbGeo, darkMat, chest.x, chest.y, chest.z, scene); m.add(glowSprite('255,70,30', 1.9));
      const v = h.pos.clone().add(V(0, 1.1, 0)).sub(chest).normalize().multiplyScalar(boss.hp < 11 ? 9.5 : 8);
      orbs.push({ m, v, life: 5 }); sfx.cast();
    }
    if (boss.t <= 0) { boss.state = 'rise'; boss.t = 0.9; boss.turn++; }
  } else if (boss.state === 'rise') { // leap, then slam
    root.position.y = lerp(root.position.y, OY + 4, dt * 5); arms = 1.8;
    if (boss.t <= 0) { boss.state = 'slam'; boss.t = 0.22; }
  } else if (boss.state === 'slam') {
    root.position.y = Math.max(OY, root.position.y - dt * 22); arms = -0.4;
    if (boss.t <= 0) {
      root.position.y = OY; sfx.slam(); buzz(160, 1); shake = 0.45; burst(root.position, 0x9a7a55, 30, 12, 4, 2); for (let i = 0; i < 10; i++) dust(root.position.clone().add(V((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)), 2.2);
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.2, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0.9 })); m.rotation.x = Math.PI / 2; m.position.set(root.position.x, OY + 0.3, root.position.z); scene.add(m);
      waves.push({ m, r: 1 });
      if (boss.turn % 2 === 0 || boss.hp < 8) { boss.state = 'tired'; boss.t = 3.8; toast('He is dizzy! Run in and punch!'); }
      else { boss.state = 'cast'; boss.t = 2.6; }
      if (!boss.summoned && boss.hp < 13) { boss.summoned = true; [[-7, 4], [7, 4]].forEach(([x, z]) => addFoe(0, 0, 'jar', V(OX + x, OY, OZ + z))); toast('“Rise, my little jars!”'); }
    }
  } else if (boss.state === 'tired') {
    root.position.y = OY; root.position.z = lerp(root.position.z, OZ - 1, dt * 1.5); arms = -0.9;
    if (Math.random() < 0.15) burst(root.position.clone().add(V(Math.sin(t * 5), 4.6, Math.cos(t * 5))), 0xffe36b, 1, 0.5, 0.5);
    if (boss.t <= 0) { boss.state = 'cast'; boss.t = 2.8; }
  }
  S.animate(dt, t, { up: arms, flash: boss.flash > 0 ? 1 : 0, tired: boss.state === 'tired' });
  if (boss.state !== 'tired' && Math.hypot(h.pos.x - root.position.x, h.pos.z - root.position.z) < 1.7 && Math.abs(h.pos.y - root.position.y) < 2) hurt(root.position);
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i]; o.life -= dt;
    if (o.back) o.v.copy(chest).sub(o.m.position).normalize().multiplyScalar(18);
    o.m.position.addScaledVector(o.v, dt); o.m.rotation.y += dt * 6;
    if (o.back && o.m.position.distanceTo(chest) < 1.2) { o.life = 0; hitBoss(2); }
    if (!o.back && o.m.position.distanceTo(h.pos.clone().add(V(0, 1.2, 0))) < 0.9) { o.life = 0; hurt(o.m.position); }
    if (o.m.position.y < OY + 0.2 && !o.back) { o.v.y = Math.abs(o.v.y) * 0.3; o.m.position.y = OY + 0.2; }
    if (o.life <= 0) { burst(o.m.position, 0xff5a20, 8, 4, 3); scene.remove(o.m); const j = orbs.indexOf(o); if (j >= 0) orbs.splice(j, 1); }
  }
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.r += dt * 10; w.m.scale.set(w.r, w.r, 1); w.m.material.opacity = Math.max(0, 1 - w.r / 17);
    const d = Math.hypot(h.pos.x - w.m.position.x, h.pos.z - w.m.position.z);
    if (Math.abs(d - w.r) < 0.5 && h.pos.y < OY + 0.6) hurt(w.m.position);
    if (w.r > 17) { scene.remove(w.m); waves.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- the camera travels the road with him
const look = V(), want = V(), aim = V(); let dolly = 8;
$('view').addEventListener('pointermove', e => { if (e.buttons && mode === 'play') swing = clamp(swing - e.movementX * 0.005, -1.4, 1.4); });
function follow(dt, t) {
  const h = hero, tall = camera.aspect < 0.8;
  if (mode === 'title') { // a slow turn around the Guardian with the mountain behind him
    const a = yaw + Math.PI + Math.sin(t * 0.22) * 0.35 + 0.25, r = tall ? 6.4 : 5; camera.position.set(h.pos.x + Math.sin(a) * r, h.pos.y + 1.5, h.pos.z + Math.cos(a) * r); camera.position.y = Math.max(camera.position.y, L.ground(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(h.pos.x, h.pos.y + (tall ? 0.7 : 1.15), h.pos.z); return;
  }
  const arena = !boss.gone && boss.state !== 'wait', cave = L.deep(h.s) > 0.02 && h.s > R.cave[0] && h.s < R.cave[1], a = L.at(h.s + 3), b = L.at(h.s + 9);
  let to = arena || h.s > R.arena - 2 ? Math.PI : Math.atan2(a.tx + b.tx, a.tz + b.tz);
  const pad = navigator.getGamepads?.()[0], rx = pad ? pad.axes[2] || 0 : 0; if (Math.abs(rx) > 0.2) swing = clamp(swing - rx * dt * 2.4, -1.4, 1.4); else if (Math.hypot(h.v.x, h.v.z) > 2) swing *= 1 - Math.min(1, dt * 0.9);
  to += swing; yaw += turn(yaw, to) * (snap ? 1 : Math.min(1, dt * 2.6));
  const wide = cave && L.caveR(h.s) > 8, dist = arena ? 13 : cave && !wide ? 6 : h.kind === 'slide' ? 7.4 : 8.6, rise = arena ? 6.6 : cave && !wide ? 2.7 : h.kind === 'slide' ? 3.8 : 3.9; dolly = lerp(dolly, dist + (tall ? 1.4 : 0), snap ? 1 : Math.min(1, dt * 2.5));
  want.set(h.pos.x - Math.sin(yaw) * dolly, h.pos.y + rise, h.pos.z - Math.cos(yaw) * dolly);
  const n = L.nearest(want.x, want.z); // never inside rock
  if (n.s > R.cave[0] + 1 && n.s < R.cave[1] - 1 && h.s > R.cave[0] - 3 && h.s < R.cave[1] + 6) { const r = L.caveR(n.s) * 0.74, p = L.S[n.i]; if (Math.abs(n.lat) > r) { const k = n.lat - Math.sign(n.lat) * r; want.x += p.tz * k; want.z -= p.tx * k; } want.y = clamp(want.y, n.y + 1.2, n.y + L.caveH(n.s) * 0.66); }
  else { want.y = Math.max(want.y, L.ground(want.x, want.z) + 1.3); if (Math.abs(n.s - R.cave[1]) < 14 && n.s > R.cave[1] - 2 && h.s < R.cave[1] + 12) want.y = Math.min(want.y, n.y + 3.4); }
  aim.set(h.pos.x + Math.sin(yaw) * 2.2, h.pos.y + 1.35, h.pos.z + Math.cos(yaw) * 2.2); if (arena) aim.lerp(S.root.position, 0.35).add(V(0, 0.6, 0));
  if (snap) { camera.position.copy(want); look.copy(aim); snap = false; }
  camera.position.lerp(want, Math.min(1, dt * 5.5)); look.lerp(aim, Math.min(1, dt * 9)); camera.lookAt(look);
  if (shake > 0 && !still) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  shake = Math.max(0, shake - dt * 1.5);
}

let last = performance.now(), time = 0, slow = 0, frames = 0, spent = 0;
function step(dt) {
  time += dt;
  if (mode === 'play') {
    const state = moveHero(dt); things(dt, time); toys(dt); rockfall(dt); sorcerer(dt, time); pose(dt, time, state); hud();
  } else {
    hero.idle = mode === 'title' ? 4 : hero.idle; if (mode === 'title') toys(dt);
    pose(dt, time, { hovering: false });
    if (boss.gone) sorcerer(dt, time);
  }
  for (const k in pressed) pressed[k] = false;
  if (mode !== 'card') world(dt, time);
  follow(dt, time);
  const tx = SH * 2 / sun.shadow.mapSize.x, c = fwdShadow(); sun.target.position.set(Math.round(c.x / tx) * tx, Math.round(c.y / tx) * tx, Math.round(c.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(K.sunDir, 95);
  dome.position.copy(camera.position);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
}
const fwdShadow = () => aim.set(hero.pos.x + Math.sin(yaw) * SH * 0.55, hero.pos.y, hero.pos.z + Math.cos(yaw) * SH * 0.55);
const draw = () => post ? post.render() : renderer.render(scene, camera);
function loop(now) {
  const raw = (now - last) / 1000; last = now;
  step(Math.min(raw, 1 / 30)); draw();
  // ease the load on slower devices, one notch at a time
  frames++; spent += raw;
  if (spent > 2.5) { if (frames / spent < 42 && slow < 5 && !document.hidden) { slow++; if (slow === 1) { ratio = Math.min(ratio, 1); resize(); } else if (slow === 2) { blades.geometry.instanceCount = blades.geometry.instanceCount * 0.45 | 0; } else if (slow === 3) { post = null; } else if (slow === 4) { ratio = 0.75; resize(); } else sun.castShadow = false; } frames = spent = 0; }
  requestAnimationFrame(loop);
}
$('loading').remove(); $('title').hidden = false;
if (test) window.__g = { hero, boss, foes, bees, gems, crates, drops, flags, balls, boulders, seal, btn, keys, stick, press, release, renderer, begin, L, K, land, lights, get mode() { return mode; }, get yaw() { return yaw; }, go(s, lat = 0) { hero.pos.copy(place(s, lat, 0.05)); hero.v.set(0, 0, 0); hero.s = s; snap = true; }, step, draw, camera, scene, S, G };
if (!test || !new URLSearchParams(location.search).has('hold')) requestAnimationFrame(loop); else { step(1 / 60); }
