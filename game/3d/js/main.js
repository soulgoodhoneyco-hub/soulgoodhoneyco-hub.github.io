// The Honey Guardian: a 3D platform adventure. One world: the Honeycomb Isles.
import * as THREE from '../vendor/three.min.js';
import { makeGuardian, makeSorcerer, makeBee, makeMinion, glowSprite, mesh, M } from './chars.js';
import * as W from './world.js';
import { sfx, start as startAudio, toggle as toggleAudio } from './audio.js';
import { CARDS } from '../../js/content/cards.js';
import { SOURCES } from '../../js/content/sources.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchy = matchMedia('(pointer: coarse)').matches;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('loading').textContent = 'This device cannot show 3D graphics.'; throw e; }
let ratio = Math.min(devicePixelRatio || 1, 1.6);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xaeeaf5, 55, 170);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 66 : 50; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// Light: warm sun, sky fill, and a soft studio reflection so the gold armour gleams.
scene.add(new THREE.HemisphereLight(0xd8f6ff, 0x7a9a3a, 1.25));
const sun = new THREE.DirectionalLight(0xfff0cf, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
{
  const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  room.background = new THREE.Color(0x6fb9c9);
  [[0xfff2c8, 0, 6, 0, 8], [0xffb347, -7, 1, 3, 4], [0xffffff, 7, 3, 2, 3], [0xc98a4a, 0, -7, 0, 9]].forEach(([c, x, y, z, s]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s / 2, 12, 8), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); room.add(m); });
  const env = pm.fromScene(room, 0.04).texture;
  for (const k of ['gold', 'gun', 'lid', 'honey', 'iron']) { M[k].envMap = env; M[k].envMapIntensity = 1.5; }
}

// ---------------------------------------------------------------- the world
const sky = W.makeSky(scene);
const P = [
  W.island(scene, { z: 4, w: 14, d: 20 }),
  W.island(scene, { z: -10, y: 0.4, w: 4.4, d: 3.2, h: 1.2, kind: 'comb' }),
  W.island(scene, { x: 1.5, z: -15, y: 1, w: 4.4, d: 3.2, h: 1.2, kind: 'comb' }),
  W.island(scene, { x: -0.5, z: -20, y: 1.5, w: 4.4, d: 3.2, h: 1.2, kind: 'comb' }),
  W.island(scene, { z: -33, y: 1.5, w: 16, d: 18 }),
  W.island(scene, { z: -55, y: 6, w: 12, d: 14 }),
  W.island(scene, { z: -66, y: 5.6, w: 4.4, d: 3.4, h: 1, kind: 'comb' }),
  W.island(scene, { z: -72, y: 5, w: 4.4, d: 3.4, h: 1, kind: 'comb' }),
  W.island(scene, { z: -78, y: 4.4, w: 4.4, d: 3.4, h: 1, kind: 'comb' }),
  W.island(scene, { z: -92, y: 4, w: 16, d: 18 }),
  W.island(scene, { z: -118, y: 4, w: 26, d: 26 }),
  W.island(scene, { z: -137, y: 4, w: 12, d: 10 })
];
const movers = [{ p: P[6], amp: 3.2, speed: 0.9, phase: 0 }, { p: P[7], amp: 3.4, speed: 1.05, phase: 2 }, { p: P[8], amp: 3.2, speed: 0.95, phase: 4 }];
const lands = [P[0], P[4], P[5], P[9], P[10], P[11]];
const density = touchy ? 7 : 12;
W.grass(scene, [P[0], P[4], P[5], P[9], P[11]], density);
W.grass(scene, [P[10]], density * 0.45);
W.flowers(scene, lands);
const sway = [];
for (const [x, y, z, t] of [[-6, 0, 12, 5], [6, 0, 6, 4.2], [-6.2, 0, -3, 4.6], [7, 1.5, -27, 5.5], [-7, 1.5, -38, 4.8], [-5, 6, -59, 4], [5, 6, -51, 3.6], [-7, 4, -86, 5], [7, 4, -99, 5.6], [-12, 4, -108, 6], [12, 4, -108, 5.4], [-12, 4, -129, 6.4], [12, 4, -129, 6]]) sway.push(W.palm(scene, x, y, z, t, x < 0 ? 0.9 : -0.9));
for (const [x, y, z, s] of [[5.5, 0, 12, 1.2], [-5.8, 0, 3, 1], [6, 0, -4, 0.9], [-6.8, 1.5, -26, 1.3], [7, 1.5, -40, 1], [4.8, 6, -60, 1], [-7, 4, -98, 1.2], [6.8, 4, -85, 1], [11.5, 4, -118, 1.5], [-11.5, 4, -120, 1.4], [3.5, 4, -139, 1.3]]) sway.push(W.bush(scene, x, y, z, s));
W.goal(scene, 0, 4, -138);
const pads = [W.bouncePad(scene, 0, 1.5, -39.5)];

// ---------------------------------------------------------------- particles
const bitGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13), bits = [], mats = new Map();
const bitMat = c => mats.get(c) || mats.set(c, new THREE.MeshBasicMaterial({ color: c })).get(c);
for (let i = 0; i < 220; i++) { const m = new THREE.Mesh(bitGeo, bitMat(0xffffff)); m.visible = false; scene.add(m); bits.push({ m, v: V(), life: 0 }); }
let bitAt = 0;
function burst(pos, color, n = 10, speed = 4, up = 3, size = 1) {
  for (let i = 0; i < n; i++) {
    const b = bits[bitAt++ % bits.length]; b.m.material = bitMat(color); b.m.visible = true; b.m.position.copy(pos);
    b.v.set((Math.random() - 0.5) * speed, Math.random() * up, (Math.random() - 0.5) * speed); b.life = 0.45 + Math.random() * 0.45; b.size = size;
  }
}
let shake = 0;
function buzz(ms, power = 0.6) {
  navigator.vibrate?.(ms);
  const pad = navigator.getGamepads?.()[0];
  pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power }).catch(() => {});
}

// ---------------------------------------------------------------- the cast
const G = makeGuardian(); scene.add(G.root);
const hero = { pos: V(0, 0, 10), v: V(), face: Math.PI, ground: true, coyote: 0, buffer: 0, hover: 0, safe: 0, hearts: 4, idle: 0, punch: 0, charge: 0, spin: 0, cool: 0, squash: 0, walk: 0, fist: 1, check: V(0, 0, 10) };

const dropGeo = new THREE.OctahedronGeometry(0.2, 1); dropGeo.scale(1, 1.3, 1);
const dropMat = new THREE.MeshStandardMaterial({ color: 0xffb81c, emissive: 0x9a5200, roughness: 0.15, metalness: 0.3 });
const drops = [];
function addDrop(x, y, z, v) { const m = mesh(dropGeo, dropMat, x, y, z, scene); m.castShadow = false; drops.push({ m, v, t: Math.random() * 6 }); }
const row = (x, y, z, n, dz = -1.6, arc = 0, dx = 0) => { for (let i = 0; i < n; i++) addDrop(x + dx * i, y + Math.sin(i / Math.max(1, n - 1) * Math.PI) * arc, z + dz * i); };
row(0, 0.8, 6, 6); row(0, 1.4, -6.5, 3, -1.6, 1); row(1.2, 2.2, -13.5, 3); row(-4, 2.3, -28, 6, -1.6); row(0, 3.5, -40.5, 7, -1.3, 4);
row(-3, 6.8, -50, 6, -1.8); row(0, 6.6, -63.5, 8, -2.4, 0.6); row(3, 4.8, -86, 6, -2); row(-6, 4.8, -110, 8, 0, 0, 1.7);
const total = drops.length;

const crates = [];
const crateGeo = new THREE.BoxGeometry(1, 1, 1);
const crateMat = new THREE.MeshLambertMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e9a522'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#8a5200'; g.lineWidth = 12; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#ffd35a'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(64 + Math.cos(i * Math.PI / 3) * 34, 64 + Math.sin(i * Math.PI / 3) * 34); g.fill(); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() });
for (const [x, y, z] of [[3, 0, 3], [4.1, 0, 3.2], [3.5, 1, 3.1], [-3.5, 0, -2], [3, 1.5, -30], [4.1, 1.5, -30], [-4.5, 6, -53], [4, 4, -94], [5.1, 4, -94.4], [4.5, 5, -94.2]]) crates.push({ m: mesh(crateGeo, crateMat, x, y + 0.5, z, scene) });

const bees = [];
const trapMat = new THREE.MeshStandardMaterial({ color: 0xc2501a, emissive: 0x8a2440, transparent: true, opacity: 0.6, roughness: 0.05, depthWrite: false });
for (const [x, y, z] of [[-3.5, 0, 4], [4.5, 0, -2], [1.5, 1, -15], [-5, 1.5, -31], [5, 1.5, -36], [3.5, 6, -57], [-4, 4, -90], [5, 4, -98]]) {
  const m = makeBee(); m.position.set(x, y + 1, z); m.scale.setScalar(1.3); scene.add(m);
  const trap = mesh(new THREE.IcosahedronGeometry(0.75, 2), trapMat, x, y + 1, z, scene); trap.castShadow = false;
  bees.push({ m, trap, home: V(x, y + 1, z), free: false, t: Math.random() * 6 });
}

const gems = [['eyes', -5, 1.2, -4], ['pollination', 0, 12.2, -44], ['wax', -6, 5.2, -96]].map(([card, x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const c = mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0xb87400, roughness: 0.1, metalness: 0.5 }), 0, 0, 0, g);
  g.add(glowSprite('255,230,120', 2.6));
  return { card, g, c, got: false };
});

const flags = [[0, 1.5, -27], [0, 6, -50], [0, 4, -86], [0, 4, -106]].map(([x, y, z]) => {
  const g = new THREE.Group(); g.position.set(x - 3.4, y, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 8), M.gun, 0, 1.3, 0, g);
  const cloth = mesh(new THREE.PlaneGeometry(1.1, 0.7, 6, 1), new THREE.MeshLambertMaterial({ color: 0xbbbbbb, side: THREE.DoubleSide }), 0.58, 2.2, 0, g);
  return { g, cloth, at: V(x, y, z), got: false };
});

const foes = [];
function addFoe(x, z, land, kind = 'jar') {
  const m = kind === 'jar' ? makeMinion() : makeBee();
  if (kind === 'wasp') { m.scale.setScalar(1.8); const tint = new THREE.MeshStandardMaterial({ color: 0x8a3fd0, emissive: 0x2a0a40 }); m.children.forEach(c => { if (c.material === M.yellow) c.material = tint; }); }
  const y = land.y + (kind === 'wasp' ? 1.5 : 0); m.position.set(x, y, z); scene.add(m);
  foes.push({ m, kind, land, home: V(x, y, z), t: Math.random() * 6, dead: false });
}
[[2, -29], [-3, -35], [2, -37]].forEach(([x, z]) => addFoe(x, z, P[4])); addFoe(1, -57, P[5]);
[[-2, -89], [3, -95], [0, -98]].forEach(([x, z]) => addFoe(x, z, P[9])); [[3, -91], [-4, -97]].forEach(([x, z]) => addFoe(x, z, P[9], 'wasp'));

// The Sorcerer
const S = makeSorcerer(); S.root.scale.setScalar(1.55); S.root.position.set(0, 4.3, -126); scene.add(S.root);
const boss = { hp: 14, max: 14, state: 'wait', t: 0, turn: 0, gone: false, summoned: false, flash: 0 };
const orbs = [], waves = [], shots = [];
const orbGeo = new THREE.SphereGeometry(0.42, 14, 10), darkMat = new THREE.MeshStandardMaterial({ color: 0x4a0d30, emissive: 0x8a2a08, roughness: 0.1 });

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
  if (from) { const k = hero.pos.clone().sub(from).setY(0).normalize(); hero.v.set(k.x * 9, 6, k.z * 9); }
  if (hero.hearts <= 0) respawn('Guardian recharged at the last flag.', true);
}
function respawn(text, full) {
  if (full) hero.hearts = 4;
  hero.pos.copy(hero.check); hero.pos.y += 0.2; hero.v.set(0, 0, 0); hero.safe = 2; toast(text);
  orbs.splice(0).forEach(o => scene.remove(o.m));
}
function scatter(pos, n) { for (let i = 0; i < n; i++) { addDrop(pos.x, pos.y + 0.6, pos.z, V((Math.random() - 0.5) * 5, 5 + Math.random() * 3, (Math.random() - 0.5) * 5)); drops.at(-1).loose = true; } }
function smash(c) { c.dead = true; scene.remove(c.m); burst(c.m.position, 0xffc43d, 16, 7, 6, 1.7); scatter(c.m.position, 4); sfx.smash(); buzz(40); shake = 0.12; }
function freeBee(b) { b.free = true; scene.remove(b.trap); burst(b.trap.position, 0xffb347, 22, 6, 5); sfx.free(); buzz(60, 0.4); const n = bees.filter(o => o.free).length; toast(n === bees.length ? 'All the bees are free!' : `Bee freed! ${n} of ${bees.length}`); }
function killFoe(f) { f.dead = true; scene.remove(f.m); burst(f.m.position.clone().add(V(0, 0.5, 0)), 0xc04a9a, 18, 6, 6, 1.4); scatter(f.m.position, 3); sfx.smash(); buzz(40); shake = 0.1; }
function hitBoss(dmg) {
  if (boss.gone || boss.state === 'wait') return;
  boss.hp -= dmg; boss.flash = 0.16; sfx.smash(); burst(S.root.position.clone().add(V(0, 2.6, 0)), 0xffe36b, 12, 7, 5, 1.4); shake = 0.15;
  if (boss.hp > 0) return;
  boss.gone = true; boss.t = 0; sfx.win(); buzz(400, 1); shake = 0.6;
  orbs.splice(0).forEach(o => scene.remove(o.m)); waves.splice(0).forEach(w => scene.remove(w.m));
  foes.filter(f => !f.dead && f.land === P[10]).forEach(killFoe);
  toast('The Sorcerer’s spell is broken!', 4);
}
// Everything an attack can reach.
function strike(centre, radius) {
  for (const c of crates) if (!c.dead && c.m.position.distanceTo(centre) < radius + 0.5) smash(c);
  for (const b of bees) if (!b.free && b.trap.position.distanceTo(centre) < radius + 0.7) freeBee(b);
  for (const f of foes) if (!f.dead && f.m.position.clone().add(V(0, 0.5, 0)).distanceTo(centre) < radius + 0.5) killFoe(f);
  for (const o of orbs) if (!o.back && o.m.position.distanceTo(centre) < radius + 0.7) reflect(o);
  if (!boss.gone && Math.hypot(S.root.position.x - centre.x, S.root.position.z - centre.z) < radius + 1.3 && Math.abs(centre.y - S.root.position.y - 1) < 3 && boss.state === 'tired') hitBoss(1.4);
}
function reflect(o) { o.back = true; o.life = 4; o.m.material = M.glow; sfx.punch(); buzz(30); burst(o.m.position, 0xffe36b, 10, 5, 3); }
function blast() {
  const from = hero.pos.clone().add(V(0, 1.45, 0)).addScaledVector(fwd(), 0.9);
  const marks = [...foes.filter(f => !f.dead).map(f => f.m.position.clone().add(V(0, 0.6, 0))), ...bees.filter(b => !b.free).map(b => b.trap.position), ...crates.filter(c => !c.dead).map(c => c.m.position), ...orbs.filter(o => !o.back).map(o => o.m.position)];
  if (!boss.gone && boss.state !== 'wait') marks.push(S.root.position.clone().add(V(0, 2.4, 0)));
  const at = marks.filter(p => { const d = p.clone().sub(from); return d.length() < 16 && d.normalize().dot(fwd()) > 0.6; }).sort((a, b) => a.distanceTo(from) - b.distanceTo(from))[0];
  const dir = at ? at.clone().sub(from).normalize() : fwd();
  const m = glowSprite('255,190,40', 1); m.position.copy(from); scene.add(m);
  shots.push({ m, v: dir.multiplyScalar(22), life: 0.8 }); sfx.blast(); buzz(20, 0.3);
}

// ---------------------------------------------------------------- update
function moveHero(dt) {
  const h = hero, d = direction(), moving = Math.hypot(d.x, d.y) > 0.08;
  const speed = h.spin > 0 ? 6.5 : h.charge > 0.25 ? 3.5 : 7.2;
  const grip = h.ground ? 14 : 7;
  h.v.x = lerp(h.v.x, d.x * speed, Math.min(1, dt * grip)); h.v.z = lerp(h.v.z, d.y * speed, Math.min(1, dt * grip));
  if (moving) { const want = Math.atan2(d.x, d.y); h.face += Math.atan2(Math.sin(want - h.face), Math.cos(want - h.face)) * Math.min(1, dt * 14); }
  // jump, then hover on honey jets
  h.coyote = h.ground ? 0.12 : h.coyote - dt; h.buffer = pressed.jump ? 0.14 : h.buffer - dt;
  if (h.buffer > 0 && h.coyote > 0) { h.v.y = 10.4; h.ground = false; h.coyote = h.buffer = 0; h.squash = -0.25; sfx.jump(); burst(h.pos, 0xd9f59a, 6, 3, 1.5); }
  const hovering = !h.ground && btn.jump && h.v.y < 0.5 && h.hover > 0;
  h.v.y -= 26 * dt;
  if (!btn.jump && h.v.y > 4 && !h.flung) h.v.y = 4;
  if (hovering) {
    h.v.y = Math.max(h.v.y, -0.9); h.hover -= dt;
    if (Math.random() < 0.4) { sfx.hover(); burst(h.pos.clone().add(V(0, 0.2, 0)), 0xffc43d, 2, 1.2, -2); }
    // the jets burn anything underneath
    for (const f of foes) if (!f.dead && Math.hypot(f.m.position.x - h.pos.x, f.m.position.z - h.pos.z) < 0.9 && h.pos.y - f.m.position.y < 2.4 && h.pos.y > f.m.position.y + 0.6) killFoe(f);
  }
  const was = h.pos.y, fall = h.v.y;
  h.pos.addScaledVector(h.v, dt);
  let landed = false;
  for (const p of P) {
    const dx = h.pos.x - p.group.position.x, dz = h.pos.z - p.z, inX = Math.abs(dx), inZ = Math.abs(dz);
    if (inX > p.w / 2 + 0.45 || inZ > p.d / 2 + 0.45) continue;
    if (was >= p.y - 0.4 && h.pos.y <= p.y && h.v.y <= 0 && inX < p.w / 2 + 0.3 && inZ < p.d / 2 + 0.3) { h.pos.y = p.y; h.v.y = 0; landed = true; if (p.dx) h.pos.x += p.dx; }
    else if (h.pos.y < p.y - 0.4 && h.pos.y + 2 > p.y - p.h) {
      if (p.w / 2 + 0.45 - inX < p.d / 2 + 0.45 - inZ) h.pos.x = p.group.position.x + Math.sign(dx) * (p.w / 2 + 0.45); else h.pos.z = p.z + Math.sign(dz) * (p.d / 2 + 0.45);
    }
  }
  for (const c of crates) {
    if (c.dead) continue;
    const q = c.m.position, dx = h.pos.x - q.x, dz = h.pos.z - q.z, top = q.y + 0.5;
    if (Math.abs(dx) > 0.95 || Math.abs(dz) > 0.95 || h.pos.y > top || h.pos.y < q.y - 2) continue;
    if (was >= top - 0.2) { smash(c); h.v.y = 8; } else if (Math.abs(dx) > Math.abs(dz)) h.pos.x = q.x + Math.sign(dx) * 0.95; else h.pos.z = q.z + Math.sign(dz) * 0.95;
  }
  if (landed && !h.ground) { if (fall < -5) { h.squash = Math.min(0.35, -fall / 50); sfx.land(); burst(h.pos, 0xc7f07a, 10, 5, 2); buzz(15, 0.3); } }
  h.ground = landed; if (landed) { h.hover = 0.9; h.flung = false; }
  for (const p of pads) {
    if (Math.hypot(h.pos.x - p.x, h.pos.z - p.z) < 1.4 && h.pos.y < p.y + 0.8 && h.pos.y > p.y - 0.4 && h.v.y <= 0.1) { h.v.y = 21; h.v.z = -7; h.flung = true; h.ground = false; h.coyote = 0; p.squash = 1; h.hover = 0.9; sfx.jump(); sfx.free(); buzz(80, 0.8); burst(h.pos, 0xff8ab4, 20, 7, 4); }
  }
  if (h.pos.y < -9) { h.hearts--; sfx.hurt(); respawn(h.hearts > 0 ? 'Splash! Back to the flag.' : 'Guardian recharged at the last flag.', h.hearts <= 0); }

  // punch, charged spin, blast
  if (btn.punch) h.charge += dt;
  if (pressed.punch && h.spin <= 0) { h.punch = 0.26; h.fist ^= 1; sfx.punch(); const f = fwd(); h.v.addScaledVector(f, 4); strike(h.pos.clone().add(V(0, 1.1, 0)).addScaledVector(f, 1.2), 1.1); }
  if (!btn.punch) { if (h.charge > 0.55) { h.spin = 0.75; sfx.spin(); buzz(200, 0.7); } h.charge = 0; }
  if (h.spin > 0) { h.spin -= dt; strike(h.pos.clone().add(V(0, 1.1, 0)), 2.3); if (Math.random() < 0.7) burst(h.pos.clone().add(V(Math.cos(h.spin * 30) * 1.8, 1.3, Math.sin(h.spin * 30) * 1.8)), 0xffd45a, 2, 1, 1); }
  h.punch -= dt; h.cool -= dt; h.safe -= dt;
  if (btn.blast && h.cool <= 0) { h.cool = 0.42; h.punch = 0.2; blast(); }

  h.idle = moving || btn.punch || btn.blast || btn.jump || !h.ground ? 0 : h.idle + dt;
  return { moving, hovering };
}

function pose(dt, t, state) {
  const h = hero, pace = Math.hypot(h.v.x, h.v.z) / 7.2;
  h.walk += dt * 13 * pace;
  const wave = h.idle > 3, faceNow = wave ? 0 : h.face;
  G.root.position.copy(h.pos);
  const spinAngle = h.spin > 0 ? h.spin * 28 : 0;
  G.root.rotation.y += Math.atan2(Math.sin(faceNow - G.root.rotation.y), Math.cos(faceNow - G.root.rotation.y)) * Math.min(1, dt * 12);
  G.body.rotation.y = spinAngle;
  h.squash = lerp(h.squash, 0, Math.min(1, dt * 12));
  G.body.scale.set(1 + h.squash * 0.6, 1 - h.squash, 1 + h.squash * 0.6);
  const run = h.ground && pace > 0.15, s = Math.sin(h.walk);
  G.body.position.y = run ? Math.abs(Math.cos(h.walk)) * 0.14 : Math.sin(t * 2.4) * 0.03;
  G.body.rotation.x = lerp(G.body.rotation.x, h.ground ? pace * 0.16 : h.v.y > 0 ? -0.08 : 0.1, dt * 10);
  G.legs.forEach((l, i) => {
    const side = i ? -1 : 1;
    l.hip.rotation.x = lerp(l.hip.rotation.x, run ? s * side * 0.8 : h.ground ? 0 : side * 0.3 - 0.2, Math.min(1, dt * 20));
    l.jet.visible = state.hovering || (!h.ground && h.v.y > 8); l.jet.scale.set(1, 0.8 + Math.random() * 0.5, 1);
  });
  G.arms.forEach((a, i) => {
    const side = i ? 1 : -1;
    let x = run ? s * side * 0.7 : 0, z = side * 0.12, bend = run ? -0.5 : -0.15;
    if (!h.ground) { z = side * 0.9; bend = -0.4; }
    if (h.charge > 0.25) { x = 0.7; bend = -1.4; a.flare.scale.setScalar(Math.min(1.6, h.charge * 1.8)); } else a.flare.scale.setScalar(h.punch > 0 && i === h.fist ? 1.5 : 0.01);
    if (h.punch > 0 && i === h.fist) { x = -1.55; bend = -0.05; }
    if (h.spin > 0) { z = side * 1.55; x = 0; bend = 0; }
    if (wave && i === 1) { z = 2.5 + Math.sin(t * 9) * 0.25; bend = -0.2; }
    a.sh.rotation.x = lerp(a.sh.rotation.x, x, Math.min(1, dt * 22)); a.sh.rotation.z = lerp(a.sh.rotation.z, z, Math.min(1, dt * 16)); a.fore.rotation.x = lerp(a.fore.rotation.x, bend, Math.min(1, dt * 22));
  });
  G.rings.forEach((r, i) => { r.rotation.y += dt * (2 + i); r.rotation.x += dt * (0.6 + i * 0.4); });
  G.halo.scale.setScalar(1.6 + Math.sin(t * 7) * 0.15 + h.charge * 0.8);
  G.eyes.forEach(e => { e.scale.y = t % 3.5 < 0.12 ? 0.2 : 1.5; });
  G.root.visible = h.safe <= 0 || Math.floor(h.safe * 12) % 2 === 0;
}

function world(dt, t) {
  W.uniforms.time.value = t; W.uniforms.hero.value.copy(hero.pos);
  if (!still) {
    for (const s of sway) { if (s.bush) s.top.rotation.z = Math.sin(t * 1.6 + s.phase) * 0.04; else { s.top.rotation.z = Math.sin(t * 1.3 + s.phase) * 0.08; s.top.rotation.x = Math.cos(t * 1.1 + s.phase) * 0.05; } }
    for (const c of sky.clouds) { c.position.x += dt * 0.6; if (c.position.x > 165) c.position.x = -165; }
  }
  for (const m of movers) { const x = Math.sin(t * m.speed + m.phase) * m.amp; m.p.dx = x - m.p.group.position.x; m.p.group.position.x = x; }
  for (const p of pads) { p.squash = Math.max(0, p.squash - dt * 2.5); p.head.position.y = 0.48 - Math.sin(p.squash * 14) * p.squash * 0.35; }
  for (const f of flags) { const q = f.cloth.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 5 - t * 7) * 0.09 * (q.getX(i) + 0.55)); q.needsUpdate = true; }
  for (const b of bits) { if (b.life <= 0) continue; b.life -= dt; b.v.y -= 12 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 9; b.m.rotation.y += dt * 7; b.m.scale.setScalar(Math.max(0, Math.min(1, b.life * 3)) * b.size); if (b.life <= 0) b.m.visible = false; }
}

function things(dt, t) {
  const h = hero, mid = h.pos.clone().add(V(0, 1.2, 0));
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.t += dt; d.m.rotation.y += dt * 2.5;
    if (d.v) { // flung out of a crate
      d.v.y -= 18 * dt; d.m.position.addScaledVector(d.v, dt); d.age = (d.age || 0) + dt;
      if (d.age > 0.6) d.m.position.lerp(mid, Math.min(1, dt * (d.age - 0.5) * 9));
    } else d.m.position.y += Math.sin(d.t * 3) * 0.003;
    const near = d.m.position.distanceTo(mid);
    if (near < 3 && (!d.v || d.age > 0.6)) d.m.position.lerp(mid, Math.min(1, dt * (8 - near * 2)));
    if (near < 1.1 && (!d.v || d.age > 0.45)) { scene.remove(d.m); drops.splice(i, 1); collected++; sfx.drop(); burst(mid, 0xffd45a, 3, 2, 2); }
  }
  for (const g of gems) {
    if (g.got) continue;
    g.c.rotation.y += dt * 2; g.g.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
    if (g.g.position.distanceTo(mid) < 1.5) { g.got = true; scene.remove(g.g); sfx.gem(); buzz(100, 0.5); burst(g.g.position, 0xffe36b, 30, 8, 7); card(g.card); }
  }
  let k = 0;
  for (const b of bees) {
    b.t += dt; const w = b.m.userData.wings; w.forEach((p, i) => { p.rotation.z = (i ? -1 : 1) * Math.sin(t * 60) * 0.7; });
    if (!b.free) { b.m.position.y = b.home.y + Math.sin(b.t * 2) * 0.06; b.m.rotation.y = b.t * 0.6; b.trap.rotation.y += dt * 0.5; b.trap.scale.setScalar(1 + Math.sin(b.t * 3) * 0.04); b.trap.position.copy(b.m.position); continue; }
    // freed bees swarm along behind the Guardian
    const a = b.t * 1.4 + k * 0.9, want = V(h.pos.x + Math.cos(a) * (1.5 + k % 3 * 0.4), h.pos.y + 2.4 + Math.sin(a * 1.7) * 0.4 + k % 2 * 0.3, h.pos.z + Math.sin(a) * (1.5 + k % 3 * 0.4));
    const step = want.sub(b.m.position); b.m.position.addScaledVector(step, Math.min(1, dt * 3.5)); b.m.scale.setScalar(0.85);
    if (step.lengthSq() > 0.01) b.m.rotation.y = Math.atan2(step.x, step.z); k++;
  }
  for (const f of flags) if (!f.got && h.pos.z < f.at.z + 0.5 && Math.abs(h.pos.y - f.at.y) < 4 && h.ground) { f.got = true; h.check.copy(f.at); h.hearts = 4; f.cloth.material.color.set(0xffc21f); sfx.free(); burst(f.g.position.clone().add(V(0.5, 2.2, 0)), 0xffd45a, 20, 5, 4); toast('Checkpoint! Hearts restored.'); }
  for (const f of foes) {
    if (f.dead) continue;
    f.t += dt;
    const to = h.pos.clone().sub(f.m.position), flat = Math.hypot(to.x, to.z), L = f.land;
    const chase = flat < 8 && Math.abs(h.pos.y - L.y) < 3.5;
    if (chase && flat > 0.4) { const v = f.kind === 'wasp' ? 3.2 : 2.4; f.m.position.x += to.x / flat * v * dt; f.m.position.z += to.z / flat * v * dt; f.m.rotation.y = Math.atan2(to.x, to.z); }
    else { f.m.position.x = f.home.x + Math.sin(f.t * 0.8) * 1.6; f.m.rotation.y = Math.cos(f.t * 0.8) > 0 ? 1.57 : -1.57; }
    f.m.position.x = clamp(f.m.position.x, -L.w / 2 + 0.8, L.w / 2 - 0.8); f.m.position.z = clamp(f.m.position.z, L.z - L.d / 2 + 0.8, L.z + L.d / 2 - 0.8);
    if (f.kind === 'jar') { const u = f.m.userData; u.body.position.y = Math.abs(Math.sin(f.t * 8)) * 0.14; u.body.rotation.z = Math.sin(f.t * 8) * 0.14; u.feet.forEach((o, i) => { o.position.y = 0.13 + Math.max(0, Math.sin(f.t * 8 + i * Math.PI)) * 0.2; }); }
    else { f.m.position.y = f.home.y + Math.sin(f.t * 3) * 0.4; f.m.userData.wings.forEach((p, i) => { p.rotation.z = (i ? -1 : 1) * Math.sin(t * 70) * 0.7; }); }
    const dy = h.pos.y - f.m.position.y;
    if (flat < 0.95 && dy > 0.5 && dy < 1.6 && h.v.y < -1) { killFoe(f); h.v.y = 9; }
    else if (flat < 0.85 && dy < 0.9 && dy > -1.8) hurt(f.m.position);
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.life -= dt; s.m.position.addScaledVector(s.v, dt);
    if (Math.random() < 0.6) burst(s.m.position, 0xffc43d, 1, 1, 1, 0.8);
    const p = s.m.position;
    const hit = crates.some(c => !c.dead && c.m.position.distanceTo(p) < 1) || bees.some(b => !b.free && b.trap.position.distanceTo(p) < 1.1) || foes.some(f => !f.dead && f.m.position.clone().add(V(0, 0.6, 0)).distanceTo(p) < 1) || orbs.some(o => !o.back && o.m.position.distanceTo(p) < 1);
    const onBoss = !boss.gone && boss.state !== 'wait' && S.root.position.clone().add(V(0, 2.4, 0)).distanceTo(p) < 1.7;
    if (hit) strike(p.clone(), 0.5);
    if (onBoss) hitBoss(0.4);
    if (hit || onBoss || s.life <= 0) { scene.remove(s.m); shots.splice(i, 1); }
  }
}

function sorcerer(dt, t) {
  const h = hero, root = S.root, chest = root.position.clone().add(V(0, 2.6, 0));
  S.orb.rotation.y += dt * 3; S.orb.position.y = 0.55 + Math.sin(t * 4) * 0.08;
  S.body.rotation.z = Math.sin(t * 1.7) * 0.04;
  boss.flash -= dt; S.jarMat.emissiveIntensity = boss.flash > 0 ? 2.2 : 0.55 + Math.sin(t * 3) * 0.12;
  if (boss.gone) {
    boss.t += dt; root.rotation.y += dt * 9; const k = Math.max(0, 1 - boss.t / 1.8); root.scale.setScalar(1.55 * k);
    if (k > 0 && Math.random() < 0.8) burst(chest, [0xffe36b, 0xff8ab4, 0x8fd03a][Math.floor(Math.random() * 3)], 4, 9, 8, 1.3);
    if (boss.t > 4 && mode === 'play') results();
    return;
  }
  const face = Math.atan2(h.pos.x - root.position.x, h.pos.z - root.position.z); root.rotation.y = face;
  if (boss.state === 'wait') {
    root.position.y = 4.3 + Math.sin(t * 2) * 0.2;
    if (h.pos.z < -108 && h.pos.y > 3.5) { boss.state = 'cast'; boss.t = 1.6; toast('“Walking jars! This hive is MINE!” Punch his dark orbs back at him!', 4); sfx.cast(); }
    return;
  }
  boss.t -= dt;
  const arms = up => S.hands.forEach((o, i) => { o.a.rotation.z = lerp(o.a.rotation.z, (i ? 1 : -1) * up, dt * 8); });
  if (boss.state === 'cast') { // float and throw three orbs
    root.position.y = lerp(root.position.y, 4.5, dt * 3); root.position.x = Math.sin(t * 0.7) * 6; root.position.z = lerp(root.position.z, -125, dt * 2); arms(0.5);
    boss.every = (boss.every || 0) - dt;
    if (boss.every <= 0 && boss.t > 0) {
      boss.every = boss.hp < 7 ? 0.8 : 1.15;
      const m = mesh(orbGeo, darkMat, chest.x, chest.y, chest.z, scene); m.add(glowSprite('200,60,120', 1.9));
      const v = h.pos.clone().add(V(0, 1.1, 0)).sub(chest).normalize().multiplyScalar(boss.hp < 7 ? 9.5 : 8);
      orbs.push({ m, v, life: 5 }); sfx.cast();
    }
    if (boss.t <= 0) { boss.state = 'rise'; boss.t = 0.9; boss.turn++; }
  } else if (boss.state === 'rise') { // leap, then slam
    root.position.y = lerp(root.position.y, 8, dt * 5); arms(2.2);
    if (boss.t <= 0) { boss.state = 'slam'; boss.t = 0.22; }
  } else if (boss.state === 'slam') {
    root.position.y = Math.max(4, root.position.y - dt * 22);
    if (boss.t <= 0) {
      root.position.y = 4; sfx.slam(); buzz(160, 1); shake = 0.45; burst(root.position, 0xc04a9a, 30, 12, 4, 1.5);
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.22, 8, 64), new THREE.MeshBasicMaterial({ color: 0xb02468, transparent: true, opacity: 0.9 })); m.rotation.x = Math.PI / 2; m.position.set(root.position.x, 4.3, root.position.z); scene.add(m);
      waves.push({ m, r: 1 });
      if (boss.turn % 2 === 0 || boss.hp < 5) { boss.state = 'tired'; boss.t = 3.8; toast('He is dizzy! Run in and punch!'); }
      else { boss.state = 'cast'; boss.t = 2.6; }
      if (!boss.summoned && boss.hp < 8) { boss.summoned = true; [[-7, -114], [7, -114]].forEach(([x, z]) => addFoe(x, z, P[10])); toast('“Rise, my little jars!”'); }
    }
  } else if (boss.state === 'tired') {
    root.position.y = 4; root.position.z = lerp(root.position.z, -119, dt * 1.5); arms(-0.5); S.body.rotation.z = Math.sin(t * 6) * 0.12;
    if (Math.random() < 0.15) burst(root.position.clone().add(V(Math.sin(t * 5), 4.6, Math.cos(t * 5))), 0xffe36b, 1, 0.5, 0.5);
    if (boss.t <= 0) { boss.state = 'cast'; boss.t = 2.8; }
  }
  if (boss.state !== 'tired' && Math.hypot(h.pos.x - root.position.x, h.pos.z - root.position.z) < 1.7 && Math.abs(h.pos.y - root.position.y) < 2) hurt(root.position);
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i]; o.life -= dt;
    if (o.back) o.v.copy(chest).sub(o.m.position).normalize().multiplyScalar(18);
    o.m.position.addScaledVector(o.v, dt); o.m.rotation.y += dt * 6;
    if (o.back && o.m.position.distanceTo(chest) < 1.2) { o.life = 0; hitBoss(2); }
    if (!o.back && o.m.position.distanceTo(h.pos.clone().add(V(0, 1.2, 0))) < 0.9) { o.life = 0; hurt(o.m.position); }
    if (o.m.position.y < 4.2 && !o.back) { o.v.y = Math.abs(o.v.y) * 0.3; o.m.position.y = 4.2; }
    if (o.life <= 0) { burst(o.m.position, 0xc04a9a, 8, 4, 3); scene.remove(o.m); const j = orbs.indexOf(o); if (j >= 0) orbs.splice(j, 1); }
  }
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.r += dt * 10; w.m.scale.set(w.r, w.r, 1); w.m.material.opacity = Math.max(0, 1 - w.r / 17);
    const d = Math.hypot(h.pos.x - w.m.position.x, h.pos.z - w.m.position.z);
    if (Math.abs(d - w.r) < 0.5 && h.pos.y < 4.55) hurt(w.m.position);
    if (w.r > 17) { scene.remove(w.m); waves.splice(i, 1); }
  }
}

const look = V(0, 1.4, 6);
function follow(dt, t) {
  if (mode === 'title') { // a slow turn around the Guardian
    const a = Math.sin(t * 0.25) * 0.55, tall = camera.aspect < 0.8;
    camera.position.set(hero.pos.x + Math.sin(a) * 7.5, hero.pos.y + (tall ? 2.4 : 2.6), hero.pos.z + Math.cos(a) * (tall ? 8.5 : 7));
    camera.lookAt(hero.pos.x, hero.pos.y + (tall ? 0.6 : 1.2), hero.pos.z); return;
  }
  const arena = !boss.gone && boss.state !== 'wait', tall = camera.aspect < 0.8;
  const want = V(hero.pos.x * 0.8, hero.pos.y + (arena ? 7.5 : 4.8), hero.pos.z + (arena ? 13 : 9) + (tall ? 1.5 : 0));
  const at = arena ? hero.pos.clone().lerp(S.root.position, 0.35).add(V(0, 1.5, 0)) : V(hero.pos.x, hero.pos.y + 1.4, hero.pos.z - 2.5);
  camera.position.lerp(want, Math.min(1, dt * 4.5)); look.lerp(at, Math.min(1, dt * 7));
  camera.lookAt(look);
  if (shake > 0 && !still) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  shake = Math.max(0, shake - dt * 1.5);
}

let last = performance.now(), time = 0, slow = 0, frames = 0, spent = 0;
function step(dt) {
  time += dt;
  if (mode === 'play') {
    const state = moveHero(dt); things(dt, time); sorcerer(dt, time); pose(dt, time, state); hud();
  } else {
    hero.idle = mode === 'title' ? 4 : hero.idle;
    pose(dt, time, { hovering: false });
    if (boss.gone) sorcerer(dt, time);
  }
  for (const k in pressed) pressed[k] = false;
  if (mode !== 'card') world(dt, time);
  follow(dt, time);
  sun.position.set(hero.pos.x + 7, hero.pos.y + 16, hero.pos.z + 8); sun.target.position.copy(hero.pos);
  sky.sky.position.copy(camera.position);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
}
function loop(now) {
  const raw = (now - last) / 1000; last = now;
  step(Math.min(raw, 1 / 30));
  renderer.render(scene, camera);
  // ease the load on slower phones
  frames++; spent += raw;
  if (spent > 3) { if (frames / spent < 40 && slow < 2) { slow++; if (slow === 1) { ratio = 1; resize(); } else { sun.castShadow = false; } } frames = spent = 0; }
  requestAnimationFrame(loop);
}
$('loading').remove(); $('title').hidden = false;
requestAnimationFrame(loop);
if (new URLSearchParams(location.search).has('test')) window.__g = { hero, boss, foes, bees, gems, crates, drops, btn, keys, stick, press, release, renderer, begin, get mode() { return mode; }, step, camera, scene, S };
