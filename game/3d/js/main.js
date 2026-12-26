// The Honey Guardian: a 3D adventure inside one great cave. Free eight bees, break the shield, beat the Sorcerer on the ground and in the air.
import * as THREE from '../vendor/three.min.js';
import * as L from './land.js';
import * as K from './look.js';
import { build } from './set.js';
import { wake } from './life.js';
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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
K.setSharp(Math.min(touchy ? 4 : 8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene(), HAZE = new THREE.Color(0xd98fa6);
scene.fog = new THREE.FogExp2(HAZE.getHex(), 0.0048);
const camera = new THREE.PerspectiveCamera(52, 1, 0.12, 900);
let post = null, bloom = null;
if (!touchy) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  post = new THREE.EffectComposer(renderer, target); post.addPass(new THREE.RenderPass(scene, camera));
  bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.26, 0.6, 1.15); post.addPass(bloom); post.addPass(new THREE.OutputPass());
}
function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); post?.setPixelRatio(ratio); post?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 66 : 54; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const dome = K.sky(scene, renderer); dome.material.uniforms.fog.value.copy(HAZE); scene.environmentIntensity = 0.42;
const hemi = new THREE.HemisphereLight(0xe8d8ff, 0xffa878, 1.4); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffdb9c, 5); sun.castShadow = true; sun.shadow.mapSize.setScalar(touchy ? 1024 : 2048);
sun.shadow.intensity = 0.68; const SH = touchy ? 20 : 28; Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 190 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);

K.progress.on = p => { const n = $('loading'); if (n) n.textContent = `Lighting the cave… ${Math.round(p * 100)}%`; };
await K.loadModels();
await new Promise(r => setTimeout(r));
const land = build(scene, touchy), life = wake(scene, touchy);
const blades = K.grass(scene, touchy ? 4600 : 12000, touchy ? 17 : 25);

// Lamps: a few real lights that jump to whichever crystals or flames are closest.
const lights = Array.from({ length: touchy ? 2 : 4 }, () => { const l = new THREE.PointLight(0xff9a3c, 0, 13, 1.6); scene.add(l); return l; });
const rim = new THREE.PointLight(0xff6ab0, 0, 14, 1.4); scene.add(rim); // picks the Sorcerer out of the shade
const glowTex = glowSprite('255,170,60', 1).material;
{ // flames on the stone lamps, drawn in one go
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(land.flames.flatMap(p => [p.x, p.y + 0.06, p.z]), 3));
  land.flamePts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex.map, size: 0.42, color: 0xffb050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); scene.add(land.flamePts);
}
// Glowing pollen.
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
let shake = 0, freeze = 0, slowmo = 0, kick = 0, time = 0; // camera shake, hit-stop, slow motion, zoom kick, game clock
function buzz(ms, power = 0.6) {
  navigator.vibrate?.(ms);
  const pad = navigator.getGamepads?.()[0];
  pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power }).catch(() => {});
}

// ---------------------------------------------------------------- the cast
const R = L.R, START = 3, OX = L.ARENA.x, OY = L.ARENA.y + 0.1, OZ = L.ARENA.z, RING = L.ARENA.r; // the arena
const place = (s, lat = 0, up = 0) => { const p = L.spot(s, lat), f = L.floor(p.x, p.z, p.y + 1); return V(p.x, f.y + up, p.z); };
const G = makeGuardian(); scene.add(G.root);
const p0 = L.at(START);
const hero = { pos: place(START), v: V(), face: Math.atan2(p0.tx, p0.tz), ground: true, coyote: 0, buffer: 0, hover: 0, safe: 0, hearts: 5, idle: 0, fly: false, bank: 0, dash: 0, rest: 0, combo: 0, chain: 0, tap: 0, rush: 0, punch: 0, charge: 0, spin: 0, cool: 0, squash: 0, walk: 0, fist: 1, check: place(START), good: place(START), s: START, lat: 0, kind: 'land', lean: 0, foot: 0 };

const dropGeo = new THREE.SphereGeometry(0.17, 14, 12); { const p = dropGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { const k = 1 - (y / 0.17) * 0.45; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.75); } } dropGeo.computeVertexNormals(); }
const dropMat = new THREE.MeshStandardMaterial({ color: 0xffa51c, emissive: 0xb85c00, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.15 });
const drops = [];
function addDrop(p, v) { const m = mesh(dropGeo, dropMat, p.x, p.y, p.z, scene); m.castShadow = false; drops.push({ m, v, t: Math.random() * 6 }); }
const row = (s, n, lat = 0, ds = 1.6, arc = 0, dlat = 0) => { for (let i = 0; i < n; i++) addDrop(place(s + ds * i, lat + dlat * i, 0.75 + Math.sin(i / Math.max(1, n - 1) * Math.PI) * arc)); };
row(8, 6); row(26, 7, -1.5, 1.6, 0, 0.5); row(50, 8, 0, 1.6); row(72, 6, 1.4); row(R.pool[0] + 1.6, 10, 0, 3.9, 0.4); row(R.climb[0] + 3, 9, 0, 2.6); row(R.slide[0] + 2, 11, -1.8, 2.3, 0, 0.36);
// Rings of comb in the air: fly through one for a rush of speed and a ring of drops.
const hoops = [[3, 8, 16, 0.4], [12, 12, 4, 1.2], [-3, 14, -5, 0], [-18, 12, 6, 2.2], [20, 13, -14, 0.9], [-6, 17, -22, 0.2]].map(([x, y, z, ry]) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  const m = mesh(new THREE.TorusGeometry(2, 0.2, 10, 6), M.gold, 0, 0, 0, g), e = mesh(new THREE.TorusGeometry(1.78, 0.06, 8, 6), M.glow, 0, 0, 0, g); m.rotation.z = e.rotation.z = Math.PI / 6; e.castShadow = false;
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; addDrop(V(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0).applyAxisAngle(V(0, 1, 0), ry).add(g.position)); }
  return { g, m, e, n: V(0, 0, 1).applyAxisAngle(V(0, 1, 0), ry), cool: 0 };
});
const total = drops.length;

const crates = [], crateGeo = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
const crateMat = new THREE.MeshStandardMaterial({ map: K.tex('crate', true), roughness: 0.75 });
const addCrate = (s, lat, up = 0) => { const p = place(s, lat); const m = mesh(crateGeo, crateMat, p.x, p.y + 0.5 + up, p.z, scene); m.rotation.y = Math.atan2(L.at(s).tx, L.at(s).tz) + (Math.random() - 0.5) * 0.3; crates.push({ m }); };
for (const [s, l, u] of [[18, 2.6], [19.1, 2.7], [18.5, 2.6, 1], [40, -2.6], [41.1, -2.4], [66, 2.4], [R.pool[1] + 4, -2.2], [R.climb[0] + 10, 2.2], [R.climb[1] - 2, -2.2]]) addCrate(s, l, u);

// A soft pillar of light stands over every trapped bee, so the next one is easy to spot.
const beamGeo = new THREE.CylinderGeometry(0.35, 0.6, 18, 16, 1, true), beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float y, e; void main(){ y = uv.y; vec4 q = modelViewMatrix * vec4(position, 1.); e = abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying float y, e; void main(){ gl_FragColor = vec4(vec3(1., .62, .16) * e * e * (1. - y) * .5, 1.); }' });
const bees = [], trapMat = new THREE.MeshPhysicalMaterial({ color: 0xc2501a, emissive: 0x6a1530, transparent: true, opacity: 0.45, roughness: 0.03, clearcoat: 1, depthWrite: false });
const isles = L.stones.filter(p => p.kind === 'island');
for (const at of [[15, 1.4], [37, -1.6], [58, 1.6], [R.pool[0] + 17.2, 0], [R.climb[0] + 18, 1.2], [R.climb[1] + 3, -1.2], isles[0], isles[2]]) {
  const p = Array.isArray(at) ? place(at[0], at[1], 1.1) : V(at.x, at.y + 1.1, at.z), m = makeBee(); m.position.copy(p); m.scale.setScalar(1.3); scene.add(m);
  const trap = mesh(new THREE.IcosahedronGeometry(0.78, 3), trapMat, p.x, p.y, p.z, scene); trap.castShadow = false;
  const beam = mesh(beamGeo, beamMat, p.x, p.y + 9, p.z, scene); beam.castShadow = false;
  bees.push({ m, trap, beam, home: p.clone(), free: false, t: Math.random() * 6 });
}
// Bounce blossoms and the gems they reach.
const pads = [[32, 2.4], [R.pool[1] + 7, 2]].map(([s, lat]) => { const p = place(s, lat), g = new THREE.Group(); g.position.copy(p); scene.add(g); const head = new THREE.Group(); head.position.y = 0.35; g.add(head);
  const petal = new THREE.SphereGeometry(0.62, 14, 8); petal.scale(1, 0.16, 0.55); petal.translate(0.72, 0, 0); const pm = new THREE.MeshPhysicalMaterial({ color: 0xff6fa4, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(0xffd0e0) });
  for (let i = 0; i < 9; i++) { const q = mesh(petal, pm, 0, 0, 0, head); q.rotation.set(0, i * 0.698, 0.28); } const mid = mesh(new THREE.SphereGeometry(0.5, 20, 12), new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.8 }), 0, 0.05, 0, head); mid.scale.y = 0.45;
  mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x9a4a6a }), 0, 0.12, 0, g); return { p, head, squash: 0, s }; });
const gems = [['eyes', place(32, 2.4, 8.4)], ['pollination', place(R.pool[1] + 7, 2, 8.6)], ['wax', V(-24, 23.2, 12)]].map(([card, p]) => {
  const g = new THREE.Group(); g.position.copy(p); scene.add(g);
  const c = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 6), new THREE.MeshPhysicalMaterial({ color: 0xffc21f, emissive: 0xc87400, emissiveIntensity: 0.8, roughness: 0.05, clearcoat: 1 }), 0, 0, 0, g); c.rotation.x = Math.PI / 2; const spin = new THREE.Group(); g.add(spin); spin.add(c);
  g.add(glowSprite('255,150,30', 2.2)); return { card, g, c: spin, got: false };
});
const flags = [R.pool[0] - 4, R.pool[1] + 3, R.climb[1] + 6, R.slide[1] + 3].map(s => {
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
for (const [s, l, k] of [[24, 0.5], [45, 1], [52, -1, 'wasp'], [70, 0], [R.pool[1] + 6, 0], [R.climb[0] + 8, 0], [R.climb[0] + 24, 0, 'wasp'], [R.climb[1] + 5, 0.6], [R.slide[1] + 5, 0]]) addFoe(s, l, k);

// A shield of dark honey guards the arena until every bee is free.
const shield = (() => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(RING + 0.6, 48, 24, 0, 6.2832, 0, 1.75), new THREE.ShaderMaterial({ uniforms: { uTime: K.U.time, fade: { value: 1 }, hit: { value: V(0, -99, 0) }, ring: { value: 9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 p; varying float e; void main(){ p = position; vec4 q = modelViewMatrix * vec4(position, 1.); e = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))); gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 p; varying float e; uniform float uTime, fade, ring; uniform vec3 hit;
      float hex(vec2 q){ vec2 r = vec2(1., 1.732), a = mod(q, r) - r * .5, b = mod(q - r * .5, r) - r * .5, g = abs(dot(a, a) < dot(b, b) ? a : b); return .5 - max(g.x, dot(g, r * .5)); }
      void main(){ float c = smoothstep(.07, .01, hex(vec2(atan(p.x, p.z) * 7.64, p.y * .55))), w = smoothstep(1.4, .0, abs(length(p - hit) - ring * 9.)) * max(0., 1. - ring); vec3 col = mix(vec3(.85, .06, .36), vec3(1., .42, .12), .5 + .5 * sin(p.y * .5 + uTime)); gl_FragColor = vec4(col * (1. + w * 3.), (.07 + e * e * .45 + c * .28 + w * .6) * fade); }` }));
  m.position.set(OX, OY - 0.6, OZ); scene.add(m); return { m, open: false, t: 0, u: m.material.uniforms };
})();
// Loose honey marbles: something to run through and kick about.
const BALLS = touchy ? 40 : 70, ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ roughness: 0.12, metalness: 0.1, clearcoat: 1 }), BALLS), balls = [];
ballMesh.castShadow = true; ballMesh.receiveShadow = true; ballMesh.frustumCulled = false; scene.add(ballMesh);
for (let i = 0; i < BALLS; i++) { const [s, lat] = [[28, -1.6], [62, 0]][i % 2], r = 0.16 + Math.random() * 0.16, p = place(s, lat, r + Math.floor(i / 24) * 0.4); p.x += (Math.random() - 0.5) * 2.4; p.z += (Math.random() - 0.5) * 2.4; balls.push({ p, v: V(), r, s, q: new THREE.Quaternion(), rest: 0 }); ballMesh.setColorAt(i, tint.set([0xffa81c, 0xe0730c, 0xffd35a, 0xb63a12, 0xf3e3bd][i % 5])); }

// The Sorcerer
const BS = 1.75, S = makeSorcerer(); S.root.scale.setScalar(BS); S.root.position.set(OX, OY + 0.3, OZ - 6); scene.add(S.root);
const boss = { hp: 45, max: 45, phase: 1, state: 'wait', t: 0, turn: 0, gone: false, flash: 0, recoil: 0, wait: 0, v: V(), every: 0, runs: 0 };
const orbs = [], waves = [], shots = [], guards = [], jars = [];
const orbGeo = new THREE.SphereGeometry(0.42, 24, 18), darkMat = K.honeyMaterial([0.2, 0.3], 1.4); darkMat.emissive.set(0xff2a10);

// ---------------------------------------------------------------- input
const keys = {}, btn = {}, pressed = {}, stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
const press = k => { pressed[k] = true; btn[k] = true; };
const release = k => { btn[k] = false; };
const KEYMAP = { Space: 'jump', KeyJ: 'punch', Enter: 'punch', KeyK: 'blast', KeyE: 'blast', KeyF: 'fly', ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash', KeyQ: 'down', KeyC: 'down' };
addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && e.code === 'Space') e.preventDefault(); keys[e.code] = true; if (KEYMAP[e.code] && !e.repeat) press(KEYMAP[e.code]); if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; if (KEYMAP[e.code]) release(KEYMAP[e.code]); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in btn) btn[k] = false; stick.x = stick.y = 0; stick.id = null; });
const zone = $('stick'), knob = $('knob'), base = $('base');
zone.addEventListener('pointerdown', e => { e.preventDefault(); stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on'); });
zone.addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; let x = (e.clientX - stick.ox) / 55, y = (e.clientY - stick.oy) / 55; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`; });
for (const ev of ['pointerup', 'pointercancel']) zone.addEventListener(ev, e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; base.classList.remove('on'); knob.style.transform = ''; });
for (const k of ['jump', 'punch', 'blast', 'fly', 'dash', 'down']) {
  const b = $('b-' + k);
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } press(k); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => release(k));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
const padWas = {};
function gamepad() {
  const p = navigator.getGamepads?.()[0]; if (!p) return null;
  for (const [k, ids] of [['jump', [0]], ['punch', [2]], ['blast', [3, 7]], ['dash', [1, 5]], ['fly', [4, 12]], ['down', [6]]]) {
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
  $('hearts').textContent = '♥'.repeat(Math.max(0, hero.hearts)) + '♡'.repeat(5 - Math.max(0, hero.hearts));
  $('bees').textContent = `🐝 ${bees.filter(b => b.free).length}/${bees.length}`;
  $('drops').textContent = String(total - drops.filter(d => !d.loose).length);
  $('gems').textContent = gems.map(g => g.got ? '◆' : '◇').join('');
  $('boss').hidden = !fighting(); $('pads').classList.toggle('air', hero.fly); keyHint(); $('next').textContent = goalText(); $('bossbar').style.width = Math.max(0, boss.hp / boss.max * 100) + '%';
}
const HINTS = { air: [['Space', 'up'], ['Q', 'down'], ['F', 'stop flying'], ['Shift', 'dash'], ['J', 'punch'], ['K', 'blast']], land: [['Space', 'jump'], ['F', 'fly'], ['Shift', 'dash'], ['J', 'punch'], ['K', 'blast']] };
let hinted = '';
function keyHint() { // the keys that work right now, along the bottom of the screen
  const now = hero.fly ? 'air' : 'land'; if (touchy || now === hinted) return; hinted = now; $('keys').hidden = false;
  $('keys').replaceChildren(...HINTS[now].map(([k, what]) => { const s = el('span'); s.append(el('kbd', k), what); return s; }));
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
  toast(touchy ? 'Drag on the left to run. Touch a bubble to free the bee inside!' : 'WASD to run · Space jump, hold to rise · F fly · Shift dash · J punch · K blast', 6);
}
$('play').addEventListener('click', begin);
$('sound').addEventListener('click', () => { $('sound').textContent = toggleAudio() ? '🔊' : '🔇'; });

// ---------------------------------------------------------------- rules
const fwd = () => V(Math.sin(hero.face), 0, Math.cos(hero.face));
function hurt(from) {
  if (hero.safe > 0 || hero.dash > 0 || mode !== 'play' || slowmo > 0) return;
  hero.hearts--; hero.safe = 1.6; sfx.hurt(); buzz(120, 1); shake = 0.3; freeze = 0.06; $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on');
  if (from) { const k = hero.pos.clone().sub(from).setY(0).normalize(); hero.v.set(k.x * 8, hero.fly ? 1 : 6, k.z * 8); }
  if (hero.hearts <= 0) respawn('Guardian recharged at the last flag.', true);
}
function respawn(text, full) {
  if (full) { hero.hearts = 5; hero.pos.copy(hero.check); hero.fly = false; orbs.splice(0).forEach(o => scene.remove(o.m)); } else hero.pos.copy(hero.good);
  hero.pos.y += 0.3; hero.v.set(0, 0, 0); hero.safe = 2; toast(text); const n = L.nearest(hero.pos.x, hero.pos.z); hero.s = n.s; snap = true;
}
function scatter(pos, n) { for (let i = 0; i < n; i++) { addDrop(pos.clone().add(V(0, 0.6, 0)), V((Math.random() - 0.5) * 5, 5 + Math.random() * 3, (Math.random() - 0.5) * 5)); drops.at(-1).loose = true; } }
function smash(c) { c.dead = true; scene.remove(c.m); burst(c.m.position, 0xa06a34, 22, 7, 6, 2.2); dust(c.m.position, 1.6); scatter(c.m.position, 4); sfx.smash(); buzz(40); shake = 0.12; }
function freeBee(b) { b.free = true; scene.remove(b.trap, b.beam); b.shot = 2 + Math.random() * 2; burst(b.trap.position, 0xff9a30, 26, 6, 5, 1.3); burst(b.trap.position, 0xff8ac0, 12, 4, 4, 1); impact(b.trap.position, 1.6, 0xffc65a); hero.hearts = Math.min(5, hero.hearts + 1); sfx.free(); buzz(60, 0.4); const n = bees.filter(o => o.free).length; if (n === bees.length) { toast('All the bees are free. The shield is breaking!', 4); openShield(); } else toast(`Bee freed! ${n} of ${bees.length}`); }
function killFoe(f) { f.dead = true; scene.remove(f.m); burst(f.m.position.clone().add(V(0, 0.5, 0)), 0xff7a1c, 24, 6, 6, 1.6); dust(f.m.position, 1.2, 0x5a2a40); scatter(f.m.position, 3); sfx.smash(); buzz(40); shake = 0.1; }
function openShield() { if (shield.open) return; shield.open = true; shield.t = 0; sfx.slam(); shake = 0.4; buzz(200, 1); }
const shieldHolds = () => toast(`The shield holds. Free every bee first: ${bees.filter(b => b.free).length} of ${bees.length}`);
// Blows that land: a flash, a ring of light, a held breath and a kick of the camera.
const rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), f = glowSprite('255,220,150', 1); m.visible = f.visible = false; scene.add(m, f); return { m, f, life: 0, size: 1 }; }); let ringAt = 0;
function impact(pos, size = 2, color = 0xffc65a) { const r = rings[ringAt++ % rings.length]; r.m.position.copy(pos); r.f.position.copy(pos); r.m.material.color.set(color); r.m.visible = r.f.visible = true; r.life = 0.32; r.size = size; }
function hitBoss(dmg, from = hero.pos) {
  if (boss.gone || boss.state === 'wait' || boss.state === 'rage') return;
  const c = S.root.position.clone().add(V(0, 2.6, 0)), heavy = dmg >= 1; boss.hp -= dmg; boss.flash = 0.14; sfx.smash(); burst(c, 0xffc04b, heavy ? 16 : 4, 7, 5, 1.6);
  if (heavy) { boss.recoil = 1; boss.v.copy(S.root.position).sub(from).setY(0).normalize().multiplyScalar(dmg * 2.6); freeze = dmg >= 2 ? 0.1 : 0.055; shake = 0.12 + dmg * 0.06; kick = dmg * 2.2; impact(c.clone().lerp(from, 0.18), 1.4 + dmg, 0xffd27a); buzz(50, 0.8); }
  if (boss.hp > 0) {
    const phase = boss.hp <= 15 ? 3 : boss.hp <= 30 ? 2 : 1; if (phase <= boss.phase) return;
    boss.phase = phase; boss.state = 'rage'; boss.t = 1.5; clearFight(); sfx.cast(); shake = 0.5;
    toast(phase === 2 ? (touchy ? '“Catch me up here!” Tap Fly and smash his four orbs!' : '“Catch me up here!” Press F to fly and smash his four orbs!') : '“ENOUGH!” Dodge the charge. He gets dizzy when he runs out of floor!', 5); return;
  }
  boss.gone = true; boss.t = 0; sfx.win(); buzz(400, 1); shake = 0.6; slowmo = 1.5; impact(c, 9, 0xffe6a0); clearFight(); hero.fly = false;
  toast('The Sorcerer’s spell is broken!', 4);
}
function clearFight() { for (const list of [orbs, waves, guards, jars]) list.splice(0).forEach(o => { burst(o.m.position, 0xff5a20, 6, 4, 3); scene.remove(o.m); if (o.ring) scene.remove(o.ring); }); }
// Everything an attack can reach.
function strike(centre, radius, power = 1) {
  for (const c of crates) if (!c.dead && c.m.position.distanceTo(centre) < radius + 0.5) smash(c);
  for (const b of bees) if (!b.free && b.trap.position.distanceTo(centre) < radius + 0.7) freeBee(b);
  for (const f of foes) if (!f.dead && f.m.position.clone().add(V(0, 0.5, 0)).distanceTo(centre) < radius + 0.5) killFoe(f);
  for (const o of orbs) if (!o.back && o.m.position.distanceTo(centre) < radius + 0.7) reflect(o);
  for (const g of [...guards]) if (g.wait <= 0 && g.m.position.distanceTo(centre) < radius + 1) hitGuard(g, power >= 1 ? 2 : 1);
  for (const b of balls) { const d = b.p.distanceTo(centre); if (d < radius + 0.6) { b.v.add(b.p.clone().sub(centre).setY(0).normalize().multiplyScalar(9)); b.v.y += 4; b.rest = 0; } }
  if (!shield.open && Math.abs(centre.distanceTo(shield.m.position) - RING - 0.6) < radius + 0.6) { shield.u.hit.value.copy(centre).sub(shield.m.position); shield.u.ring.value = 0; sfx.tick(); shieldHolds(); }
  if (!fighting() || boss.wait > 0) return; const c = S.root.position.clone().add(V(0, 2.2, 0));
  if (Math.hypot(c.x - centre.x, c.z - centre.z) > radius + 1.4 || Math.abs(centre.y - c.y) > 2.9) return;
  if (boss.state === 'tired') { boss.wait = 0.12; hitBoss(power); } else if (power >= 1) { boss.wait = 0.4; impact(centre, 1.2, 0xff5a8a); sfx.tick(); hero.v.addScaledVector(hero.pos.clone().sub(S.root.position).setY(0).normalize(), 9); } // his guard is up
}
function hitGuard(g, n) { g.hp -= n; g.wait = 0.2; impact(g.m.position, 1.8, 0xff7ab0); freeze = 0.05; shake = 0.15; sfx.smash(); buzz(50, 0.7); g.m.scale.setScalar(0.8); if (g.hp > 0) return; burst(g.m.position, 0xff5a8a, 24, 8, 6, 2); scene.remove(g.m); guards.splice(guards.indexOf(g), 1); }
function reflect(o) { impact(o.m.position, 1.8, 0xffe36b); freeze = 0.05; kick = 2; o.back = true; o.life = 4; o.m.material = M.glow; sfx.punch(); buzz(30); burst(o.m.position, 0xffe36b, 10, 5, 3); }
function blast() {
  const from = hero.pos.clone().add(V(0, 1.3, 0)).addScaledVector(fwd(), 0.9), reach = fighting() ? 26 : 16;
  const marks = [...foes.filter(f => !f.dead).map(f => f.m.position.clone().add(V(0, 0.6, 0))), ...bees.filter(b => !b.free).map(b => b.trap.position), ...crates.filter(c => !c.dead).map(c => c.m.position), ...orbs.filter(o => !o.back).map(o => o.m.position), ...guards.map(g => g.m.position)];
  if (!boss.gone && boss.state !== 'wait') marks.push(S.root.position.clone().add(V(0, 2.4, 0)));
  const at = marks.filter(p => { const d = p.clone().sub(from); return d.length() < reach && d.setY(d.y * 0.5).normalize().dot(fwd()) > 0.5; }).sort((a, b) => a.distanceTo(from) - b.distanceTo(from))[0];
  const level = fwd(); level.y = clamp((L.floor(from.x + level.x * 4, from.z + level.z * 4, from.y).y - hero.pos.y) / 4, -0.5, 0.6);
  const dir = at ? at.clone().sub(from).normalize() : level.normalize();
  const m = glowSprite('255,190,40', 1); m.position.copy(from); scene.add(m);
  shots.push({ m, v: dir.multiplyScalar(30), life: 1 }); sfx.blast(); buzz(20, 0.3);
}

// ---------------------------------------------------------------- the Guardian moves
let yaw = Math.atan2(p0.tx, p0.tz), swing = 0, snap = true; // yaw: where the camera looks, as an angle
function moveHero(dt) {
  const h = hero, d = direction(), moving = Math.hypot(d.x, d.y) > 0.08, slide = h.kind === 'slide' && h.ground;
  // the stick is read relative to the camera, so "up" always means "along the road ahead"
  const cy = Math.cos(yaw), sy = Math.sin(yaw), wx = -d.y * sy - d.x * cy, wz = -d.y * cy + d.x * sy;
  let speed = h.spin > 0 ? 6 : h.charge > 0.25 ? 3.2 : 6.6;
  if (pressed.jump) { if (time - h.tap < 0.32 && !h.ground) toggleFly(); h.tap = time; } if (pressed.fly) toggleFly();
  if (pressed.dash && h.rest <= 0) { const q = moving ? V(wx, 0, wz).normalize() : fwd(); h.dash = 0.24; h.rest = 0.7; h.face = Math.atan2(q.x, q.z); h.v.x = q.x * 20; h.v.z = q.z * 20; h.v.y = Math.max(h.v.y, 0); sfx.spin(); buzz(40, 0.5); kick = 5; dust(h.pos, 1); }
  h.dash -= dt; h.rest -= dt;
  if (h.dash > 0) { if (Math.random() < 0.8) burst(h.pos.clone().add(V(0, 1, 0)), 0xffc24a, 2, 2, 1.5, 1.1); }
  else if (h.fly) { // free flight: no gravity and no fuel to run out
    const top = h.rush > 0 ? 17 : 11, k = Math.min(1, dt * 4.2), rise = (btn.jump ? 1 : 0) - (btn.down ? 1 : 0); h.rush -= dt; h.v.x = lerp(h.v.x, wx * top, k); h.v.z = lerp(h.v.z, wz * top, k); h.v.y = lerp(h.v.y, rise * 8, Math.min(1, dt * 6));
    if (moving) { const a = turn(h.face, Math.atan2(wx, wz)); h.face += a * Math.min(1, dt * 7); h.bank = lerp(h.bank, clamp(-a * 1.1, -0.7, 0.7), Math.min(1, dt * 5)); } else h.bank = lerp(h.bank, 0, Math.min(1, dt * 5));
    if (Math.random() < 0.6) burst(h.pos.clone().add(V((Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4)), 0xffb52e, 1, 1, -3, 0.9); if (Math.random() < 0.1) sfx.hover();
  } else if (slide) { // ride the honey
    const p = L.at(h.s), along = h.v.x * p.tx + h.v.z * p.tz, go = lerp(along, 13, Math.min(1, dt * 1.6)), side = d.x * 6;
    h.v.x = lerp(h.v.x, p.tx * go - p.tz * side, Math.min(1, dt * 6)); h.v.z = lerp(h.v.z, p.tz * go + p.tx * side, Math.min(1, dt * 6)); h.face += turn(h.face, Math.atan2(p.tx, p.tz) - d.x * 0.5) * Math.min(1, dt * 10);
    if (Math.random() < 0.6) burst(h.pos, 0xffa51c, 1, 3, 3, 1.4); if (Math.random() < 0.2) sfx.hover();
  } else {
    if (h.ground && moving) { const g = (L.floor(h.pos.x + wx * 0.7, h.pos.z + wz * 0.7, h.pos.y + 1).y - h.pos.y) / 0.7; speed *= clamp(1 - g * 0.32, 0.6, 1.18); } // slower uphill, quicker downhill
    const grip = h.ground ? 13 : 6; h.v.x = lerp(h.v.x, wx * speed, Math.min(1, dt * grip)); h.v.z = lerp(h.v.z, wz * speed, Math.min(1, dt * grip));
    if (moving) { const a = turn(h.face, Math.atan2(wx, wz)); h.face += a * Math.min(1, dt * 13); h.lean = lerp(h.lean, clamp(-a * 0.5, -0.3, 0.3), Math.min(1, dt * 8)); } else h.lean = lerp(h.lean, 0, Math.min(1, dt * 8));
  }
  // jump, then rise on honey jets for as long as the button is held
  h.coyote = h.ground ? 0.12 : h.coyote - dt; h.buffer = pressed.jump ? 0.14 : h.buffer - dt;
  if (h.buffer > 0 && h.coyote > 0) { h.v.y = 10.4; h.ground = false; h.coyote = h.buffer = 0; h.squash = -0.25; sfx.jump(); dust(h.pos); }
  const hovering = !h.fly && !h.ground && btn.jump && !h.flung && (h.v.y < 5.6 || h.hover); h.hover = hovering;
  if (!h.fly && h.dash <= 0) h.v.y -= 26 * dt;
  if (!btn.jump && h.v.y > 4 && !h.flung && !h.fly) h.v.y = 4;
  if (hovering) {
    h.v.y = lerp(Math.max(h.v.y, -4), 6, Math.min(1, dt * 7));
    if (Math.random() < 0.5) { sfx.hover(); burst(h.pos.clone().add(V(0, 0.2, 0)), 0xffb52e, 2, 1.2, -2); }
    for (const f of foes) if (!f.dead && Math.hypot(f.m.position.x - h.pos.x, f.m.position.z - h.pos.z) < 0.9 && h.pos.y - f.m.position.y < 2.4 && h.pos.y > f.m.position.y + 0.6) killFoe(f);
  }
  const was = h.pos.y, fall = h.v.y, ox = h.pos.x, oz = h.pos.z;
  h.pos.addScaledVector(h.v, dt);
  // solid trees, rocks, pillars
  for (const o of land.solids) { const dx = h.pos.x - o.x, dz = h.pos.z - o.z, r = o.r + 0.4, q = dx * dx + dz * dz; if (q < r * r && h.pos.y < o.top && h.pos.y > (o.y ?? -99) - 1) { const l = Math.sqrt(q) || 1; h.pos.x = o.x + dx / l * r; h.pos.z = o.z + dz / l * r; } }
  let near = L.nearest(h.pos.x, h.pos.z), f = L.floor(h.pos.x, h.pos.z, h.pos.y, near);
  if (f.wall && Math.abs(near.lat) > f.wall && h.pos.y < f.y + 1.1 && !h.fly) { const p = L.S[near.i], k = near.lat - Math.sign(near.lat) * f.wall; h.pos.x += p.tz * k; h.pos.z -= p.tx * k; near = L.nearest(h.pos.x, h.pos.z); f = L.floor(h.pos.x, h.pos.z, h.pos.y, near); }
  // the shield, the ring of pillars and the cave itself keep everyone in
  if (!shield.open) { const q = h.pos.clone().add(V(0, 1, 0)).sub(shield.m.position), l = q.length(), r = RING + 1.3; if (l < r) { q.multiplyScalar(r / l); h.pos.x = shield.m.position.x + q.x; h.pos.z = shield.m.position.z + q.z; h.pos.y = Math.max(h.pos.y, shield.m.position.y + q.y - 1); if (shield.u.ring.value > 0.6) { shield.u.hit.value.copy(q); shield.u.ring.value = 0; shieldHolds(); } } }
  if (fighting()) { const q = Math.hypot(h.pos.x - OX, h.pos.z - OZ), r = RING + 4; if (q > r) { h.pos.x = OX + (h.pos.x - OX) * r / q; h.pos.z = OZ + (h.pos.z - OZ) * r / q; } }
  const high = h.pos.y; if (L.contain(h.pos, 2.4 + 6 * clamp((L.rho(h.pos.x, h.pos.z) - 0.35) / 0.35, 0, 1))) { if (h.pos.y < high) h.v.y = Math.min(0, h.v.y); near = L.nearest(h.pos.x, h.pos.z); f = L.floor(h.pos.x, h.pos.z, h.pos.y, near); }
  // too steep to climb: slide back along the face
  if (f.kind === 'land' && f.y > was + 0.02) { const dx = h.pos.x - ox, dz = h.pos.z - oz, l = Math.hypot(dx, dz); if (l > 0.001 && (f.y - Math.max(was, L.floor(ox, oz, was).y)) / l > 1.15 && h.pos.y < f.y) { const q = L.slope(h.pos.x, h.pos.z), n = q.steep || 1, push = (dx * q.dx + dz * q.dz) / n; h.pos.x -= q.dx / n * push * 1.05; h.pos.z -= q.dz / n * push * 1.05; near = L.nearest(h.pos.x, h.pos.z); f = L.floor(h.pos.x, h.pos.z, h.pos.y, near); } }
  // stay on the ground when running downhill, land when falling
  let landed = false;
  if (h.fly) {
    if (f.kind === 'water') { if (h.pos.y < L.WATER + 0.4) { h.pos.y = L.WATER + 0.4; h.v.y = Math.max(0, h.v.y); } if (h.pos.y < 2 && Math.random() < 0.5) burst(V(h.pos.x, L.WATER, h.pos.z), 0xdffaff, 1, 3, 4, 1); }
    else if (h.pos.y <= f.y + 0.05) { h.pos.y = f.y + 0.02; if (btn.down) { h.fly = false; landed = true; h.v.y = 0; } else h.v.y = Math.max(0, h.v.y); }
  } else if (h.pos.y <= f.y || (h.ground && h.v.y <= 0 && h.pos.y - f.y < 0.42)) { h.pos.y = f.y; if (h.v.y < 0) h.v.y = 0; landed = h.v.y <= 0.1; }
  for (const c of crates) {
    if (c.dead) continue;
    const q = c.m.position, dx = h.pos.x - q.x, dz = h.pos.z - q.z, top = q.y + 0.5;
    if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.95 || h.pos.y > top || h.pos.y < q.y - 2) continue;
    if (was >= top - 0.2) { smash(c); h.v.y = 8; landed = false; } else if (Math.abs(dx) > Math.abs(dz)) h.pos.x = q.x + Math.sign(dx) * 0.95; else h.pos.z = q.z + Math.sign(dz) * 0.95;
  }
  if (landed && !h.ground) { if (fall < -5) { h.squash = Math.min(0.35, -fall / 50); sfx.land(); for (let i = 0; i < 4; i++) dust(h.pos.clone().add(V(Math.random() - 0.5, 0, Math.random() - 0.5)), 0.9); buzz(15, 0.3); } }
  h.ground = landed; h.kind = f.kind; h.s = near.s; h.lat = near.lat; if (landed) { h.flung = false; if (f.kind !== 'slide' && f.kind !== 'water' && L.slope(h.pos.x, h.pos.z).steep < 1.4) h.good.copy(h.pos); }
  for (const p of pads) {
    if (Math.hypot(h.pos.x - p.p.x, h.pos.z - p.p.z) < 1.3 && h.pos.y < p.p.y + 0.9 && h.v.y <= 0.1) { h.v.set(0, 21, 0); h.flung = true; h.ground = false; h.coyote = 0; p.squash = 1; sfx.jump(); sfx.free(); buzz(80, 0.8); burst(p.p.clone().add(V(0, 0.6, 0)), 0xff8ab4, 24, 7, 5, 1.4); }
  }
  if (!h.fly && f.kind === 'water' && h.pos.y < L.WATER - 0.45) { burst(h.pos.clone().add(V(0, 0.7, 0)), 0xdffaff, 30, 5, 8, 1.6); sfx.hurt(); respawn('Splash! Back to dry land.'); }

  // punch, charged spin, blast
  if (btn.punch) h.charge += dt;
  h.chain -= dt;
  if (pressed.punch && h.spin <= 0 && h.punch < 0.1) { // left, right, uppercut; each one closes in on the target
    h.combo = h.chain > 0 ? (h.combo + 1) % 3 : 0; h.chain = 0.75; h.punch = 0.3; h.fist ^= 1; h.blow = { t: 0.07, big: h.combo === 2 }; sfx.punch();
    const body = h.pos.clone().add(V(0, 1.1, 0)), reach = fighting() ? 7 : 4, mark = [...foes.filter(o => !o.dead).map(o => o.m.position), ...guards.map(g => g.m.position), ...(fighting() ? [S.root.position.clone().add(V(0, 1.6, 0))] : [])].filter(p => p.distanceTo(body) < reach).sort((a, b) => a.distanceTo(body) - b.distanceTo(body))[0];
    if (mark) { const q = mark.clone().sub(body), gap = Math.max(0, q.length() - 1.7), rush = Math.min(16, gap * 7 + 1); h.face = Math.atan2(q.x, q.z); q.normalize(); h.v.x = q.x * rush; h.v.z = q.z * rush; if (h.fly) h.v.y = q.y * gap * 6; bodyYaw += turn(bodyYaw, h.face) * 0.7; } else h.v.addScaledVector(fwd(), 4);
  }
  if (h.blow && (h.blow.t -= dt) <= 0) { const big = h.blow.big; h.blow = null; strike(h.pos.clone().add(V(0, big ? 1.5 : 1.1, 0)).addScaledVector(fwd(), 1.2), big ? 1.5 : 1.15, big ? 2 : 1); if (big && !h.fly && h.ground) { h.v.y = 5; h.ground = false; } }
  if (!btn.punch) { if (h.charge > 0.55) { h.spin = 0.75; sfx.spin(); buzz(200, 0.7); } h.charge = 0; }
  if (h.spin > 0) { h.spin -= dt; strike(h.pos.clone().add(V(0, 1.1, 0)), 2.3); if (Math.random() < 0.7) burst(h.pos.clone().add(V(Math.cos(h.spin * 30) * 1.8, 1.3, Math.sin(h.spin * 30) * 1.8)), 0xffd45a, 2, 1, 1); }
  h.punch -= dt; h.cool -= dt; h.safe -= dt;
  if (btn.blast && h.cool <= 0) { h.cool = 0.42; h.punch = 0.2; blast(); }

  h.idle = moving || btn.punch || btn.blast || btn.jump || !h.ground ? 0 : h.idle + dt;
  return { moving, hovering, slide };
}
function toggleFly() {
  const h = hero; h.fly = !h.fly; h.ground = h.flung = false; if (!h.fly) { h.v.y = Math.min(h.v.y, 0); return; }
  h.v.y = 5; h.rush = 0; sfx.jump(); sfx.spin(); buzz(80, 0.7); for (let i = 0; i < 5; i++) dust(h.pos.clone().add(V(Math.random() - 0.5, 0, Math.random() - 0.5)), 1); toast(touchy ? 'Fly mode! ▲ up, ▼ down.' : 'Fly mode! Space up, Q down, F to drop.', 2);
}

const up = V(0, 1, 0), nrm = V(0, 1, 0), tiltQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion(); let bodyYaw = hero.face;
function pose(dt, t, state) {
  const h = hero, speed = Math.hypot(h.v.x, h.v.z);
  const wave = h.idle > 3; G.root.position.copy(h.pos);
  bodyYaw += turn(bodyYaw, wave || mode === 'title' ? yaw + Math.PI : h.face) * Math.min(1, dt * 12);
  // lean with the hill
  if (h.ground) { const e = 0.5, f = (x, z) => L.floor(h.pos.x + x, h.pos.z + z, h.pos.y + 0.8).y, k = h.kind === 'stone' ? 0 : 1; nrm.set(clamp((f(-e, 0) - f(e, 0)) * k, -0.7, 0.7), 1, clamp((f(0, -e) - f(0, e)) * k, -0.7, 0.7)).normalize(); } else nrm.copy(up);
  tiltQ.slerp(yawQ.setFromUnitVectors(up, nrm.lerp(up, 0.45).normalize()), Math.min(1, dt * 9)); G.root.quaternion.copy(tiltQ).multiply(yawQ.setFromAxisAngle(up, bodyYaw));
  h.squash = lerp(h.squash, 0, Math.min(1, dt * 12));
  const foot = G.animate(dt, t, { run: h.ground && !state.slide && speed > 0.25, speed: h.fly ? Math.hypot(speed, h.v.y * 0.5) : speed, air: !h.ground && !h.fly, vy: h.v.y, hover: state.hovering, fly: h.fly, jets: h.fly || state.hovering || (!h.ground && h.v.y > 8), charge: h.charge > 0.2 ? h.charge : 0, punch: h.punch > 0 ? 1 - h.punch / 0.3 : 0, fist: h.fist, combo: h.combo, spin: h.spin, wave, slide: state.slide, dash: h.dash, bank: h.bank, lean: h.lean, squash: h.squash });
  if (foot >= 0 && foot !== h.foot && h.ground && speed > 0.6 && !state.slide) { const n = L.nearest(h.pos.x, h.pos.z); sfx.step(h.kind === 'stone' ? 'stone' : n.d < n.w * 0.8 ? 'dirt' : 'grass', 0.4); if (h.kind !== 'stone' && speed > 4.5) dust(h.pos, 0.5, 0xf0b27a); } h.foot = foot; // a step sounds when a foot comes down
  G.root.visible = h.safe <= 0 || Math.floor(h.safe * 12) % 2 === 0;
}

function world(dt, t) {
  const h = hero, calm = still ? 0 : t; K.U.time.value = calm; K.U.hero.value.copy(h.pos); mood(0.25); life.tick(calm);
  K.cull(camera.position, touchy ? 0.75 : 1, touchy ? 26 : 40);
  const closest = land.lamps.map(l => [l.p.distanceToSquared(h.pos), l]).sort((a, b) => a[0] - b[0]);
  lights.forEach((l, i) => { const [d, p] = closest[i] || [1e9]; if (d > 500) { l.intensity = 0; return; } l.position.copy(p.p); l.color.set(p.c); l.intensity = 13 * clamp(1.6 - Math.sqrt(d) / 14, 0, 1) * (0.92 + Math.sin(t * 7 + i * 2) * 0.05); });
  if (shield.open && shield.m.visible) { shield.t += dt; shield.u.fade.value = Math.max(0, 1 - shield.t / 1.5) * (0.6 + Math.sin(t * 40) * 0.4); shield.m.scale.setScalar(1 + shield.t * 0.12); if (shield.t >= 1.6) shield.m.visible = false; } shield.u.ring.value += dt * 1.1;
  for (const r of rings) if (r.life > 0) { r.life -= dt; const k = 1 - r.life / 0.32, e = 1 - (1 - k) ** 3; r.m.quaternion.copy(camera.quaternion); r.m.scale.setScalar(r.size * (0.25 + e)); r.m.material.opacity = 1 - k; r.f.scale.setScalar(r.size * 1.7 * (1 - k * 0.5)); r.f.material.opacity = Math.max(0, 1 - k) ** 2; if (r.life <= 0) r.m.visible = r.f.visible = false; }
  for (const o of hoops) {
    o.m.rotation.z += dt * 0.25; o.e.rotation.z = o.m.rotation.z; o.cool -= dt; const q = h.pos.clone().add(V(0, 1, 0)).sub(o.g.position); o.g.scale.setScalar(1 + Math.max(0, o.cool - 2) * 0.5);
    if (o.cool <= 0 && q.length() < 1.9 && Math.abs(q.dot(o.n)) < 0.7) { o.cool = 2.5; h.rush = 1.1; const l = Math.hypot(h.v.x, h.v.z) || 1; h.v.x *= 17 / l; h.v.z *= 17 / l; sfx.free(); buzz(60, 0.6); kick = 7; impact(o.g.position, 3, 0xffd76a); burst(o.g.position, 0xffc83a, 24, 8, 5, 1.4); }
  }
  if (Math.random() < 0.7) { const p = land.splash[Math.floor(Math.random() * land.splash.length)]; burst(V(p.x + (Math.random() - 0.5) * 2, p.y, p.z + (Math.random() - 0.5) * 2), 0xe8fbff, 1, 2.4, 4, 0.8); if (Math.random() < 0.3) dust(p, 2.2, 0xe0f8ff); }
  for (const p of pads) { p.squash = Math.max(0, p.squash - dt * 2.5); p.head.position.y = 0.35 - Math.sin(p.squash * 14) * p.squash * 0.25; p.head.rotation.y += dt * 0.15; }
  for (const f of flags) { if (Math.abs(f.s - h.s) > 60) continue; const q = f.cloth.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 5 - t * 7 + q.getY(i)) * 0.1 * (q.getX(i) + 0.6)); q.needsUpdate = true; f.cloth.geometry.computeVertexNormals(); }
  bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt); D.position.copy(b.p); D.rotation.set(b.r + t * 7, t * 5 + b.r, 0); D.scale.setScalar(Math.max(0, Math.min(1, b.life * 3)) * b.size); } else D.scale.setScalar(0); D.updateMatrix(); bitMesh.setMatrixAt(i, D.matrix); }); bitMesh.instanceMatrix.needsUpdate = true;
  for (const p of puffs) if (p.life > 0) { p.life -= dt; const k = 1 - p.life / 0.6; p.s.scale.setScalar(p.size * (0.6 + k * 1.6)); p.s.material.opacity = (1 - k) * 0.5; p.s.position.y += dt * 0.6; if (p.life <= 0) p.s.visible = false; }
  { const a = motes.a, w = 24, c = [camera.position.x, camera.position.y, camera.position.z]; for (let i = 0; i < a.length; i++) { const k = i % 3, drift = motes.seed[i] + (k === 1 ? Math.sin(t * 0.7 + i) * 0.6 + t * 0.15 : Math.sin(t * 0.3 + i) * 1.5 + t * 0.35); a[i] = c[k] - w / 2 + ((drift - c[k] + w / 2) % w + w) % w; } motes.p.geometry.attributes.position.needsUpdate = true; }
  if (Math.random() < 0.1) burst(land.drips[Math.floor(Math.random() * land.drips.length)], 0xffa51c, 2, 2.4, 3, 1.2);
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
function things(dt, t) {
  const h = hero, mid = h.pos.clone().add(V(0, 1.1, 0));
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t += dt;
    if (d.v) { d.v.y -= 18 * dt; d.m.position.addScaledVector(d.v, dt); d.age = (d.age || 0) + dt; if (d.age > 0.6) d.m.position.lerp(mid, Math.min(1, dt * (d.age - 0.5) * 9)); }
    else { d.m.visible = Math.abs(d.m.position.x - h.pos.x) + Math.abs(d.m.position.z - h.pos.z) < 60; d.m.position.y += Math.sin(d.t * 3) * 0.003; }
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
    if (!b.free) { b.m.position.y = b.home.y + Math.sin(b.t * 2) * 0.06; b.m.rotation.y = b.t * 0.6; b.trap.rotation.y += dt * 0.5; b.trap.scale.setScalar(1 + Math.sin(b.t * 3) * 0.04); b.trap.position.copy(b.m.position); if (b.m.position.distanceTo(mid) < 1.75) freeBee(b); continue; }
    if (fighting() && boss.state !== 'rage' && (b.shot -= dt) <= 0) { b.shot = 3.4 + Math.random() * 2.6; const q = S.root.position.clone().add(V(0, 2.4, 0)).sub(b.m.position).normalize(), m = glowSprite('255,214,90', 0.45); m.position.copy(b.m.position); scene.add(m); shots.push({ m, v: q.multiplyScalar(20), life: 1.4, bee: true }); sfx.tick(); } // freed bees join the fight
    const a = b.t * 1.4 + k * 0.9, far = fighting() ? 3.6 : 1.5, want = V(h.pos.x + Math.cos(a) * (far + k % 3 * 0.4), h.pos.y + (fighting() ? 3.6 : 2.3) + Math.sin(a * 1.7) * 0.4 + k % 2 * 0.3, h.pos.z + Math.sin(a) * (far + k % 3 * 0.4));
    const step = want.sub(b.m.position); b.m.position.addScaledVector(step, Math.min(1, dt * 3.5)); b.m.scale.setScalar(0.85);
    if (step.lengthSq() > 0.01) b.m.rotation.y = Math.atan2(step.x, step.z); k++;
  }
  for (const f of flags) if (!f.got && h.s > f.s - 0.5 && h.s < f.s + 9 && Math.hypot(h.pos.x - f.at.x, h.pos.z - f.at.z) < 9) { f.got = true; h.check.copy(f.at); h.hearts = 5; f.cloth.material.color.set(0xffb31a); sfx.free(); burst(f.g.position.clone().add(V(0, 2.6, 0)), 0xffd45a, 20, 5, 4); toast('Checkpoint! Hearts restored.'); }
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
    const hit = crates.some(c => !c.dead && c.m.position.distanceTo(p) < 1) || bees.some(b => !b.free && b.trap.position.distanceTo(p) < 1.1) || foes.some(f => !f.dead && f.m.position.clone().add(V(0, 0.6, 0)).distanceTo(p) < 1) || orbs.some(o => !o.back && o.m.position.distanceTo(p) < 1) || guards.some(g => g.m.position.distanceTo(p) < 1.1) || (!shield.open && Math.abs(p.distanceTo(shield.m.position) - RING - 0.6) < 0.7);
    const onBoss = !boss.gone && boss.state !== 'wait' && S.root.position.clone().add(V(0, 2.4, 0)).distanceTo(p) < 1.7;
    if (hit && !s.bee) strike(p.clone(), 0.5, 0.5);
    if (onBoss) { if (guards.length) impact(p, 1, 0xff5a8a); else hitBoss(s.bee ? 0.12 : boss.state === 'tired' ? 0.5 : 0.25); }
    if (hit || onBoss || s.life <= 0 || p.y < L.floor(p.x, p.z, p.y + 0.5).y) { scene.remove(s.m); shots.splice(i, 1); }
  }
}
const signs = [[9, 'Something is glowing ahead. Run into the bubble to free the bee!'], [26, 'Jump on the pink blossom to reach the golden gem.'], [R.pool[0] - 7, touchy ? 'Hop the stones, or tap Fly and go where you like.' : 'Hop the stones, or press F and fly where you like.'], [R.slide[0] - 5, 'Honey slide! Steer left and right.']];
const fighting = () => !boss.gone && boss.state !== 'wait';
function goalText() {
  const left = bees.filter(b => !b.free); if (boss.gone) return 'The hive is safe';
  if (left.length) { const d = Math.min(...left.map(b => b.m.position.distanceTo(hero.pos))); return `Next bee: ${Math.round(d)} m`; }
  if (boss.state === 'wait') return 'Go to the hive temple';
  return boss.state === 'tired' ? 'Dizzy! Punch him!' : guards.length ? `Smash the orbs: ${guards.length} left` : boss.phase === 3 ? 'Dodge his charge' : 'Punch his orbs back';
}
// A golden arrow above the Guardian always points to the next thing to do.
const arrow = (() => { const s = new THREE.Shape(); s.moveTo(0, 0.42).lineTo(0.3, -0.2).lineTo(0, -0.06).lineTo(-0.3, -0.2).closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }); g.translate(0, 0, -0.04); g.rotateX(Math.PI / 2); const m = mesh(g, M.glow, 0, 0, 0, scene); m.castShadow = false; m.visible = false; return m; })();
function guide(dt, t) {
  const left = bees.filter(b => !b.free).map(b => b.m.position).sort((a, b) => a.distanceTo(hero.pos) - b.distanceTo(hero.pos)), goal = left[0] || (boss.state === 'wait' ? S.root.position : null); arrow.visible = !!goal && goal.distanceTo(hero.pos) > 5; if (!arrow.visible) return;
  arrow.position.set(hero.pos.x, hero.pos.y + 3.15 + Math.sin(t * 4) * 0.06, hero.pos.z); arrow.lookAt(goal); arrow.rotateX(0.7);
}

const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), laneGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
const warn = (geo, color = 0xff3a1a) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); scene.add(m); return m; };
const lane = warn(laneGeo); lane.visible = false;
function throwOrb(from, dir, speed) { const m = mesh(orbGeo, darkMat, from.x, from.y, from.z, scene); m.add(glowSprite('255,70,30', 1.9)); orbs.push({ m, v: dir.clone().normalize().multiplyScalar(speed), life: 5 }); }
function shock(pos, size = 17) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.2, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0.9 })); m.rotation.x = Math.PI / 2; m.position.set(pos.x, OY + 0.3, pos.z); scene.add(m); waves.push({ m, r: 1, size }); }
function thud(pos) { sfx.slam(); buzz(160, 1); shake = 0.45; kick = 4; impact(V(pos.x, OY + 0.6, pos.z), 5, 0xff8a3a); burst(pos, 0xd98a55, 30, 12, 5, 2); for (let i = 0; i < 10; i++) dust(V(pos.x + (Math.random() - 0.5) * 4, OY, pos.z + (Math.random() - 0.5) * 4), 2.2, 0xf0b27a); }
function dropJar() { const a = Math.random() * 6.283, r = Math.random() * 3.5, near = Math.random() < 0.6, x = near ? hero.pos.x + Math.cos(a) * r : OX + Math.cos(a) * r * 3, z = near ? hero.pos.z + Math.sin(a) * r : OZ + Math.sin(a) * r * 3; const m = makeMinion(); m.position.set(x, OY + 22, z); m.scale.setScalar(1.7); scene.add(m); const ring = warn(ringGeo); ring.position.set(x, OY + 0.14, z); ring.scale.setScalar(1.8); jars.push({ m, ring, t: 1.25 }); }

function sorcerer(dt, t) {
  const h = hero, root = S.root, chest = root.position.clone().add(V(0, 2.6, 0));
  boss.flash -= dt; boss.wait = (boss.wait || 0) - dt; boss.recoil = Math.max(0, boss.recoil - dt * 4.5);
  if (boss.gone) { // hangs in the air, cracks with light, bursts into petals and honey
    boss.t += dt; const k = clamp((boss.t - 0.9) / 0.7, 0, 1); lane.visible = false; root.position.y = lerp(root.position.y, OY + 2.4, dt * 3); root.rotation.y += dt * (3 + boss.t * 9); root.rotation.x = -0.25; root.scale.setScalar(BS * (1 - k) + 0.0001); S.animate(dt, t, { up: 1.8, flash: Math.sin(t * 40) > 0 ? 1 : 0, tired: false });
    if (k < 1 && Math.random() < 0.9) burst(chest, [0xffe36b, 0xff8ab4, 0xffa51c][Math.floor(Math.random() * 3)], 5, 9, 8, 1.6);
    if (k >= 1 && !boss.popped) { boss.popped = true; impact(chest, 14, 0xfff0c0); shake = 0.7; kick = 9; sfx.slam(); sfx.free(); for (let i = 0; i < 5; i++) burst(chest, [0xffe36b, 0xff8ab4, 0xffa51c, 0xffffff, 0xb780ff][i], 40, 16, 12, 2.2); scatter(root.position, 14); }
    if (boss.t > 4.6 && mode === 'play') results();
    return;
  }
  rim.position.set(root.position.x + (h.pos.x - root.position.x) * 0.25, root.position.y + 5, root.position.z + (h.pos.z - root.position.z) * 0.25); rim.intensity = boss.state === 'wait' ? 14 : 34;
  const charging = boss.state === 'charge' || boss.state === 'aim';
  if (!charging && boss.state !== 'tired') root.rotation.y += turn(root.rotation.y, Math.atan2(h.pos.x - root.position.x, h.pos.z - root.position.z)) * Math.min(1, dt * 9);
  root.rotation.x = lerp(root.rotation.x, boss.state === 'charge' ? 0.5 : boss.state === 'tired' ? 0.12 : 0, Math.min(1, dt * 10)) - boss.recoil * 0.1;
  root.position.addScaledVector(boss.v, dt); boss.v.multiplyScalar(Math.max(0, 1 - dt * 6)); // pushed back by heavy blows
  if (boss.state === 'wait') {
    root.position.y = OY + 0.3 + Math.sin(t * 2) * 0.2; S.animate(dt, t, { up: 0, flash: 0, tired: false });
    if (shield.open && Math.hypot(h.pos.x - OX, h.pos.z - OZ) < RING - 1) { boss.state = 'cast'; boss.t = 4.2; boss.every = 1; toast('“Walking jars! This hive is MINE!” Punch his dark orbs back at him!', 4); sfx.cast(); shake = 0.3; }
    return;
  }
  boss.t -= dt; let arms = 0.4; lane.visible = false;
  const home = (x, z, y, k) => { root.position.x = lerp(root.position.x, OX + x, Math.min(1, dt * k)); root.position.z = lerp(root.position.z, OZ + z, Math.min(1, dt * k)); root.position.y = lerp(root.position.y, OY + y, Math.min(1, dt * k * 1.4)); };
  const to = h.pos.clone().add(V(0, 1.1, 0)).sub(chest);
  if (boss.state === 'rage') { // a roar between phases that throws the Guardian back
    home(0, -5, boss.phase === 2 ? 9 : 1, 2.4); arms = 2; if (Math.random() < 0.5) burst(chest, 0xff3a6a, 2, 6, 5, 1.4); shake = Math.max(shake, still ? 0 : 0.05);
    if (boss.t <= 0) { if (boss.phase === 2) raiseGuards(); else { boss.state = 'rain'; boss.t = 3; } boss.every = 0.4; }
  } else if (boss.state === 'cast') { // on the ground: strafes and throws orbs that can be punched back
    home(Math.sin(t * 0.8) * 6, -5 + Math.cos(t * 0.6) * 2, 0.5, 2.4); arms = 0.9;
    if ((boss.every -= dt) <= 0 && boss.t > 0) { boss.every = 1.05; throwOrb(chest, to, 8.5); sfx.cast(); }
    if (boss.t <= 0) { boss.state = 'rise'; boss.t = 0.85; boss.turn++; }
  } else if (boss.state === 'rise') { // leaps over the Guardian, then slams
    root.position.x = lerp(root.position.x, clamp(h.pos.x, OX - 8, OX + 8), dt * 2.6); root.position.z = lerp(root.position.z, clamp(h.pos.z, OZ - 8, OZ + 8), dt * 2.6); root.position.y = lerp(root.position.y, OY + 5.5, dt * 5); arms = 1.8;
    if (boss.t <= 0) { boss.state = 'slam'; boss.t = 1; }
  } else if (boss.state === 'slam') {
    root.position.y -= dt * 30; arms = -0.4;
    if (root.position.y <= OY) { root.position.y = OY; thud(root.position); shock(root.position); if (boss.turn % 2 === 0) dizzy(4.2); else { boss.state = 'cast'; boss.t = 3.4; } }
  } else if (boss.state === 'sky') { // high in the cave behind four orbiting orbs
    const r = 8; home(Math.sin(t * 0.45) * r * 0.7, Math.cos(t * 0.35) * r * 0.5, 8.5 + Math.sin(t * 0.9) * 1.6, 1.6); arms = 1.2;
    if ((boss.every -= dt) <= 0) { boss.every = 1.7; sfx.cast(); const side = V(to.z, 0, -to.x).normalize().multiplyScalar(to.length() * 0.24); for (const k of [-1, 0, 1]) throwOrb(chest, to.clone().addScaledVector(side, k), 10); }
    if (!guards.length) { boss.state = 'fall'; boss.t = 2; toast('His shield is gone! Get him!', 3); sfx.smash(); kick = 5; }
  } else if (boss.state === 'fall') {
    root.position.y -= dt * 26; arms = -1; root.rotation.z += dt * 9; if (root.position.y <= OY) { root.position.y = OY; root.rotation.z = 0; thud(root.position); dizzy(5.5); }
  } else if (boss.state === 'rain') { // jars fall from the roof, each one marked on the floor first
    home(0, -6, 3.2, 2); arms = 1.9; if ((boss.every -= dt) <= 0) { boss.every = 0.34; dropJar(); }
    if (boss.t <= 0) { boss.state = 'aim'; boss.t = 1; boss.runs = 3; }
  } else if (boss.state === 'aim') { // a red lane shows where he is about to charge
    root.position.y = lerp(root.position.y, OY, dt * 9); arms = 0.2; if (boss.t > 0.3) root.rotation.y += turn(root.rotation.y, Math.atan2(h.pos.x - root.position.x, h.pos.z - root.position.z)) * Math.min(1, dt * 12);
    lane.visible = true; lane.position.set(root.position.x, OY + 0.15, root.position.z); lane.rotation.y = root.rotation.y; lane.scale.set(2.6, 1, 26 * clamp((1 - boss.t) * 2.5, 0.05, 1)); lane.material.opacity = 0.35 + Math.sin(t * 24) * 0.15;
    if (boss.t <= 0) { boss.state = 'charge'; boss.t = 2; boss.dir = V(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)); sfx.spin(); }
  } else if (boss.state === 'charge') {
    root.position.addScaledVector(boss.dir, dt * 25); root.position.y = OY; arms = -1.2; if (Math.random() < 0.8) dust(root.position, 1.8, 0xf0b27a);
    if (Math.hypot(root.position.x - OX, root.position.z - OZ) > RING - 0.6 || boss.t <= 0) { const q = Math.hypot(root.position.x - OX, root.position.z - OZ), k = Math.min(1, (RING - 0.8) / q); root.position.x = OX + (root.position.x - OX) * k; root.position.z = OZ + (root.position.z - OZ) * k; thud(root.position); if (--boss.runs > 0) { boss.state = 'aim'; boss.t = 0.85; } else dizzy(4.6); }
  } else if (boss.state === 'tired') {
    root.position.y = OY; arms = -0.9;
    if (Math.random() < 0.25) burst(root.position.clone().add(V(Math.sin(t * 5), 4.6, Math.cos(t * 5))), 0xffe36b, 1, 0.5, 0.5);
    if (boss.t <= 0) { if (boss.phase === 1) { boss.state = 'cast'; boss.t = 3.4; } else if (boss.phase === 2) { boss.state = 'rage'; boss.t = 1.1; } else { boss.state = 'rain'; boss.t = 2.4; } }
  }
  const out = Math.hypot(root.position.x - OX, root.position.z - OZ); if (out > RING) { root.position.x = OX + (root.position.x - OX) * RING / out; root.position.z = OZ + (root.position.z - OZ) * RING / out; }
  S.animate(dt, t, { up: arms, flash: boss.flash > 0 ? 1 : 0, tired: boss.state === 'tired' });
  if (boss.state !== 'tired' && boss.state !== 'rage' && Math.hypot(h.pos.x - root.position.x, h.pos.z - root.position.z) < 1.6 && Math.abs(h.pos.y - root.position.y) < 2.4) hurt(root.position);
  guards.forEach(g => { g.wait -= dt; g.a += dt * 1.5; const r = 3.4 + Math.sin(t * 1.3) * 0.5; g.m.position.set(chest.x + Math.cos(g.a) * r, chest.y - 0.4 + Math.sin(g.a * 2) * 0.8, chest.z + Math.sin(g.a) * r); g.m.rotation.y += dt * 4; g.m.scale.setScalar(lerp(g.m.scale.x, 1.9, Math.min(1, dt * 8))); });
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i]; o.life -= dt;
    if (o.back) o.v.copy(guards[0]?.m.position || chest).sub(o.m.position).normalize().multiplyScalar(22);
    o.m.position.addScaledVector(o.v, dt); o.m.rotation.y += dt * 6; if (o.back && Math.random() < 0.7) burst(o.m.position, 0xffd45a, 1, 1, 1, 1);
    if (o.back && guards.length && o.m.position.distanceTo(guards[0].m.position) < 1.3) { o.life = 0; hitGuard(guards[0], 2); }
    else if (o.back && !guards.length && o.m.position.distanceTo(chest) < 1.2) { o.life = 0; hitBoss(1.6, o.m.position.clone()); }
    if (!o.back && o.m.position.distanceTo(h.pos.clone().add(V(0, 1.2, 0))) < 0.9) { o.life = 0; hurt(o.m.position); }
    if (o.m.position.y < OY + 0.3 && !o.back) { o.v.y = Math.abs(o.v.y) * 0.3; o.m.position.y = OY + 0.3; }
    if (o.life <= 0) { burst(o.m.position, 0xff5a20, 8, 4, 3); scene.remove(o.m); const j = orbs.indexOf(o); if (j >= 0) orbs.splice(j, 1); }
  }
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.r += dt * 11; w.m.scale.set(w.r, w.r, 1); w.m.material.opacity = Math.max(0, 1 - w.r / w.size);
    if (Math.abs(Math.hypot(h.pos.x - w.m.position.x, h.pos.z - w.m.position.z) - w.r) < 0.5 && h.pos.y < OY + 0.6) hurt(w.m.position);
    if (w.r > w.size) { scene.remove(w.m); waves.splice(i, 1); }
  }
  for (let i = jars.length - 1; i >= 0; i--) {
    const j = jars[i]; j.t -= dt; j.m.position.y = OY + Math.max(0, j.t / 1.25) ** 0.6 * 22 * Math.min(1, j.t * 3 + 0.02); j.m.rotation.x += dt * 5; j.m.rotation.z += dt * 3; j.ring.scale.setScalar(1.8 * (0.35 + Math.max(0, j.t) * 0.55)); j.ring.material.opacity = 0.5 + Math.sin(t * 30) * 0.3;
    if (j.t <= 0) { const p = j.ring.position; burst(p, 0xff7a1c, 18, 8, 6, 1.8); impact(V(p.x, OY + 0.6, p.z), 2.6, 0xff7a3a); sfx.smash(); shake = Math.max(shake, 0.14); if (Math.hypot(h.pos.x - p.x, h.pos.z - p.z) < 1.9 && h.pos.y < OY + 1.6) hurt(p); scene.remove(j.m, j.ring); jars.splice(i, 1); }
  }
}
function dizzy(secs) { boss.state = 'tired'; boss.t = secs; toast('He is dizzy! Punch, punch, uppercut!', 2.4); }
function raiseGuards() { boss.state = 'sky'; for (let i = 0; i < 4; i++) { const m = mesh(orbGeo, darkMat, 0, 0, 0, scene); m.add(glowSprite('255,60,140', 1.15)); m.scale.setScalar(0.1); guards.push({ m, hp: 2, a: i * Math.PI / 2, wait: 0 }); } sfx.gem(); }

// ---------------------------------------------------------------- the camera
const look = V(), want = V(), aim = V(); let dolly = 8;
$('view').addEventListener('pointermove', e => { if (e.buttons && mode === 'play') swing = clamp(swing - e.movementX * 0.005, -1.4, 1.4); });
function follow(dt, t) {
  const h = hero, tall = camera.aspect < 0.8;
  if (mode === 'title') { // a slow turn around the Guardian with the cave behind
    const a = yaw + Math.PI + Math.sin(t * 0.22) * 0.35 + 0.25, r = tall ? 6.4 : 5; camera.position.set(h.pos.x + Math.sin(a) * r, h.pos.y + 1.5, h.pos.z + Math.cos(a) * r); L.contain(camera.position, 0, 0.95); camera.position.y = Math.max(camera.position.y, L.ground(camera.position.x, camera.position.z) + 0.5);
    camera.lookAt(h.pos.x, h.pos.y + (tall ? 0.7 : 1.15), h.pos.z); return;
  }
  const arena = fighting(), a = L.at(h.s + 3), b = L.at(h.s + 9), n = L.nearest(h.pos.x, h.pos.z), road = !h.fly && n.d < n.w + 2.5 && h.pos.y < n.y + 9, end = boss.gone && boss.t < 4, foe = S.root.position, moving = Math.hypot(h.v.x, h.v.z) > 2;
  let to = yaw - swing, rate = 2.6;
  if (end) { to = Math.atan2(foe.x - h.pos.x, foe.z - h.pos.z) + boss.t * 0.55; rate = 4; }
  else if (arena) { const d = Math.hypot(foe.x - h.pos.x, foe.z - h.pos.z); to = Math.atan2(foe.x - h.pos.x, foe.z - h.pos.z); rate = d < 2.5 ? 0.6 : 3; }
  else if (road) to = h.s > R.arena - 4 ? Math.PI : Math.atan2(a.tx + b.tx, a.tz + b.tz);
  else if (moving) { to = h.face; rate = Math.abs(turn(yaw, h.face)) > 2.3 ? 0 : 1.5; }
  const pad = navigator.getGamepads?.()[0], rx = pad ? pad.axes[2] || 0 : 0; if (Math.abs(rx) > 0.2) swing = clamp(swing - rx * dt * 2.4, -1.4, 1.4); else if (moving) swing *= 1 - Math.min(1, dt * 0.9);
  to += swing; yaw += turn(yaw, to) * (snap ? 1 : Math.min(1, dt * rate));
  const apart = arena ? Math.hypot(foe.x - h.pos.x, foe.z - h.pos.z) : 0, dist = end ? 9 : arena ? 7.6 + Math.min(4, apart * 0.16) : h.fly ? 8.8 : h.kind === 'slide' ? 7.2 : 7.6, rise = end ? 2.6 : arena ? (h.pos.y > OY + 3 ? 2.4 : 3.4) : h.fly ? 2.9 : 3.3; dolly = lerp(dolly, dist + (tall ? 1.6 : 0), snap ? 1 : Math.min(1, dt * 2.5));
  const focus = end ? foe : h.pos; want.set(focus.x - Math.sin(yaw) * dolly, focus.y + rise, focus.z - Math.cos(yaw) * dolly);
  if (arena) { want.x -= Math.cos(yaw) * 1.9; want.z += Math.sin(yaw) * 1.9; } // over the shoulder, so both fighters are in view
  for (let i = 0; i < 6 && L.roof(want.x, want.z) - 1.4 < focus.y + 0.6; i++) { want.x = lerp(want.x, focus.x, 0.08); want.z = lerp(want.z, focus.z, 0.08); } // under a low roof, come closer instead of sinking and looking up
  L.contain(want, -0.8, 0.93); want.y = Math.max(want.y, L.ground(want.x, want.z) + 1.1); // never inside rock
  for (const o of land.solids) if (o.r > 1.2 && want.y < o.top + 2) { const x = want.x - o.x, z = want.z - o.z, l = Math.hypot(x, z) || 1, r = o.r + 1.2; if (l < r) { want.x = o.x + x / l * r; want.z = o.z + z / l * r; } }
  for (const p of isles) if (Math.abs(want.y - p.y + 1) < 2.2 && Math.hypot(want.x - p.x, want.z - p.z) < p.r + 0.6) want.y = p.y + 1.6;
  aim.set(focus.x + Math.sin(yaw) * 2.2, focus.y + 1.35 + (h.fly && !end ? h.v.y * 0.08 : 0), focus.z + Math.cos(yaw) * 2.2); if (end) aim.y += 1.2; else if (arena) aim.lerp(foe.clone().add(V(0, 2, 0)), 0.42);
  kick = lerp(kick, 0, Math.min(1, dt * 7)); const fov = (tall ? 66 : 54) + (still ? 0 : kick + (h.fly ? Math.min(7, Math.hypot(h.v.x, h.v.z) * 0.45) : 0)); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 14)); camera.updateProjectionMatrix(); }
  if (snap) { camera.position.copy(want); look.copy(aim); snap = false; }
  camera.position.lerp(want, Math.min(1, dt * 5.5)); look.lerp(aim, Math.min(1, dt * 9)); camera.lookAt(look);
  if (shake > 0 && !still) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  shake = Math.max(0, shake - dt * 1.5);
}

let last = performance.now(), slow = 0, frames = 0, spent = 0;
function step(dt) {
  if (freeze > 0) { freeze -= dt; dt *= 0.06; } else if (slowmo > 0) { slowmo -= dt; dt *= 0.25; }
  time += dt;
  if (mode === 'play') {
    const state = moveHero(dt); things(dt, time); toys(dt); guide(dt, time); sorcerer(dt, time); pose(dt, time, state); hud();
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
if (test) window.__g = { hero, boss, foes, bees, gems, crates, drops, flags, balls, shield, guards, orbs, hoops, btn, keys, stick, press, release, renderer, begin, L, K, land, lights, get mode() { return mode; }, get yaw() { return yaw; }, hitBoss, freeBee, toggleFly, go(s, lat = 0) { hero.pos.copy(place(s, lat, 0.05)); hero.v.set(0, 0, 0); hero.s = s; hero.fly = false; snap = true; }, step, draw, camera, scene, S, G };
if (!test || !new URLSearchParams(location.search).has('hold')) requestAnimationFrame(loop); else { step(1 / 60); }
