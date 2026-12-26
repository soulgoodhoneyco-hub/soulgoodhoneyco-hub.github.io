// The cast, built from simple 3D shapes. The Mecha Guardian and Corrupted Honey Sorcerer follow the
// brand's character sheets; the jar labels are the flat label art, used as it is.
import * as THREE from '../vendor/three.min.js';

export const COL = { gold: 0xc8913f, gun: 0x494541, lid: 0x1c1b19, amber: 0xc4620d, orb: 0xf8b823, plum: 0x3a2b30, crimson: 0x5e2230 };
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.1, ...extra });
export const M = {
  gold: std(0xd9902a, { metalness: 0.88, roughness: 0.24, emissive: 0x2a1200 }), gun: std(COL.gun, { metalness: 0.7, roughness: 0.4 }), lid: std(COL.lid, { metalness: 0.4, roughness: 0.35 }),
  honey: std(0xd9780c, { emissive: 0x7a3300, roughness: 0.12, metalness: 0.15 }), glow: new THREE.MeshBasicMaterial({ color: 0xffd45a }),
  plum: std(COL.plum, { roughness: 0.85, side: THREE.DoubleSide }), crimson: std(COL.crimson, { roughness: 0.8, side: THREE.DoubleSide }),
  iron: std(0x6b5546, { metalness: 0.8, roughness: 0.45 }), white: std(0xffffff, { roughness: 0.5 }), black: std(0x17160f), yellow: std(0xffc21f, { roughness: 0.45 })
};

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; if (parent) parent.add(m); return m;
}
const ball = (r, mat, x, y, z, p) => mesh(new THREE.SphereGeometry(r, 16, 12), mat, x, y, z, p);
const cyl = (rt, rb, h, mat, x, y, z, p, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, p);
const box = (w, h, d, mat, x, y, z, p) => {
  const r = Math.min(w, h, d) * 0.28, s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, d - r * 2), bevelThickness: r, bevelSize: r * 0.5, bevelSegments: 3, curveSegments: 5 });
  g.center(); return mesh(g, mat, x, y, z, p);
};

export function glowSprite(color = '255,190,60', size = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.4, `rgba(${color},.45)`); gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); return s;
}

const loader = new THREE.TextureLoader();
const label = name => { const t = loader.load(`img/lab_${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// A honey jar with its black lid and wrap-round label. The label's middle faces forward.
function jar(r, h, tex, parent) {
  const g = new THREE.Group(); parent.add(g);
  cyl(r * 0.94, r * 0.94, h, M.honey, 0, 0, 0, g);
  const lab = cyl(r, r, h * 0.66, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), 0, -h * 0.04, 0, g, 32);
  lab.rotation.y = Math.PI;
  cyl(r * 0.82, r * 0.94, h * 0.1, M.honey, 0, h * 0.54, 0, g);
  cyl(r * 0.86, r * 0.86, h * 0.13, M.lid, 0, h * 0.64, 0, g);
  cyl(r * 0.94, r * 0.8, h * 0.1, M.honey, 0, -h * 0.54, 0, g);
  return g;
}

export function makeGuardian() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // torso: the Amla jar, front panel to the front, plain ivory with the emblem behind
  const torso = new THREE.Group(); torso.position.y = 1.5; body.add(torso);
  cyl(0.5, 0.5, 0.9, M.honey, 0, 0, 0, torso, 28);
  const front = label('amla'); front.repeat.set(0.335, 1); front.offset.set(0.333, 0);
  mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.72, 32, 1, true, -1.15, 2.3), new THREE.MeshStandardMaterial({ map: front, roughness: 0.55 }), 0, -0.02, 0, torso);
  mesh(new THREE.CylinderGeometry(0.525, 0.525, 0.72, 32, 1, true, 1.15, Math.PI * 2 - 2.3), std(0xf1e7d2, { roughness: 0.6 }), 0, -0.02, 0, torso);
  const hex = cyl(0.2, 0.2, 0.05, std(0xd51f2c), 0, 0.02, -0.535, torso, 6); hex.rotation.x = Math.PI / 2;
  const drop = ball(0.075, std(0xd5a831, { metalness: 0.6, roughness: 0.3 }), 0, 0, -0.57, torso); drop.scale.set(1, 1.35, 0.4);
  cyl(0.4, 0.42, 0.16, M.lid, 0, 0.55, 0, torso);
  box(1.06, 0.2, 0.82, M.gold, 0, -0.52, 0, torso);
  box(0.42, 0.34, 0.3, M.gun, 0, -0.72, 0, torso);
  const core = ball(0.11, M.glow, 0, -0.66, 0.2, torso);
  [-1, 1].forEach(s => { box(0.14, 0.86, 0.34, M.gold, s * 0.56, 0.02, 0, torso); box(0.5, 0.3, 0.66, M.gold, s * 0.62, 0.45, 0, torso).rotation.z = -s * 0.35; });
  // head: a swirling orb of light
  const head = new THREE.Group(); head.position.y = 2.42; body.add(head);
  ball(0.27, std(0xffa31a, { emissive: 0xff7a00, emissiveIntensity: 1.1, roughness: 0.2 }), 0, 0, 0, head);
  const rings = [0.38, 0.44, 0.5].map((r, i) => { const t = mesh(new THREE.TorusGeometry(r, 0.014, 6, 48, 4.6), M.glow, 0, 0, 0, head); t.rotation.set(1.2 + i * 0.7, i, 0); t.castShadow = false; return t; });
  const halo = glowSprite('255,170,40', 1.7); head.add(halo);
  const eyes = [-1, 1].map(s => { const e = ball(0.05, M.white, s * 0.1, 0.03, 0.255, head); e.scale.set(0.8, 1.5, 0.5); e.material = new THREE.MeshBasicMaterial({ color: 0xfffbe6 }); return e; });
  // arms
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.74, 1.93, 0); body.add(sh);
    ball(0.17, M.gun, 0, 0, 0, sh);
    const up = jar(0.27, 0.46, label(s < 0 ? 'sidr' : 'litchi'), sh); up.position.set(s * 0.14, -0.3, 0); up.rotation.z = s * 0.28;
    const fore = new THREE.Group(); fore.position.set(s * 0.25, -0.66, 0); sh.add(fore);
    ball(0.14, M.gun, 0, 0, 0, fore); box(0.3, 0.42, 0.3, M.gold, s * 0.03, -0.22, 0.02, fore);
    const fist = new THREE.Group(); fist.position.set(s * 0.05, -0.56, 0.04); fore.add(fist);
    box(0.4, 0.36, 0.4, M.gun, 0, 0, 0, fist); box(0.44, 0.13, 0.44, M.gold, 0, 0.14, 0, fist);
    [-0.12, 0, 0.12].forEach(x => box(0.09, 0.16, 0.12, M.gold, x, -0.14, 0.18, fist));
    const flare = glowSprite('255,180,50', 0.01); flare.position.y = -0.05; fist.add(flare);
    sh.rotation.z = s * 0.12;
    return { sh, fore, fist, flare };
  });
  // legs
  const legs = [-1, 1].map(s => {
    const hip = new THREE.Group(); hip.position.set(s * 0.28, 0.92, 0); body.add(hip);
    ball(0.16, M.gun, 0, 0, 0, hip); box(0.26, 0.3, 0.3, M.gold, s * 0.04, -0.14, 0, hip);
    const shin = jar(0.26, 0.4, label(s < 0 ? 'wild' : 'puttu'), hip); shin.position.set(s * 0.09, -0.48, 0);
    box(0.48, 0.24, 0.66, M.gold, s * 0.11, -0.8, 0.08, hip); box(0.5, 0.1, 0.7, M.gun, s * 0.11, -0.9, 0.08, hip);
    const jet = mesh(new THREE.ConeGeometry(0.17, 0.8, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb028, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), s * 0.11, -1.34, 0, hip);
    jet.rotation.x = Math.PI; jet.visible = false; jet.castShadow = false;
    return { hip, jet };
  });
  root.scale.setScalar(0.82);
  return { root, body, torso, head, rings, halo, eyes, arms, legs, core };
}

export function makeSorcerer() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skirt = (r, h, mat, y, jag) => {
    const g = new THREE.CylinderGeometry(0.5, r, h, 28, 4, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -h / 2 + 0.01) p.setY(i, -h / 2 + ((i * 7) % 5) * jag);
    g.computeVertexNormals(); return mesh(g, mat, 0, y, 0, body);
  };
  skirt(1.15, 1.7, M.crimson, 0.9, 0.09); skirt(0.98, 1.6, M.plum, 1.0, 0.13);
  const trim = box(0.22, 1.35, 0.06, M.iron, 0, 0.95, 0.83, body); trim.rotation.x = -0.29;
  // the jar with a face
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#8a3208'); gr.addColorStop(0.6, '#d9610a'); gr.addColorStop(1, '#7a2806'); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#ffe36b'; g.shadowColor = '#ffb300'; g.shadowBlur = 22;
  [[-1], [1]].forEach(([s]) => { g.beginPath(); g.moveTo(256 + s * 22, 118); g.lineTo(256 + s * 74, 76); g.quadraticCurveTo(256 + s * 66, 128, 256 + s * 22, 118); g.fill(); });
  g.beginPath(); g.moveTo(206, 186); g.quadraticCurveTo(256, 146, 306, 186); g.lineTo(286, 182); g.lineTo(272, 194); g.lineTo(256, 172); g.lineTo(240, 194); g.lineTo(226, 182); g.closePath(); g.fill();
  const face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace;
  const jarMat = new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.55, roughness: 0.15 });
  const head = new THREE.Group(); head.position.y = 2.28; body.add(head);
  cyl(0.52, 0.55, 0.9, jarMat, 0, 0, 0, head, 32).rotation.y = Math.PI;
  cyl(0.46, 0.46, 0.14, M.lid, 0, 0.54, 0, head);
  mesh(new THREE.SphereGeometry(0.72, 28, 18, Math.PI * 0.74, Math.PI * 1.52, 0, Math.PI * 0.62), M.plum, 0, 0.22, -0.04, head);
  mesh(new THREE.ConeGeometry(0.3, 0.62, 16), M.plum, 0, 0.98, -0.18, head).rotation.x = -0.45;
  const belt = mesh(new THREE.TorusGeometry(0.57, 0.08, 8, 32), M.iron, 0, 1.74, 0, body); belt.rotation.x = Math.PI / 2;
  const clasp = cyl(0.2, 0.2, 0.1, M.gold, 0, 1.74, 0.62, body, 6); clasp.rotation.x = Math.PI / 2;
  ball(0.09, M.glow, 0, 1.74, 0.69, body);
  for (let i = 0; i < 9; i++) { const l = mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12), M.iron, -0.55 + i * 0.138, 2.06 - Math.sin(i / 8 * Math.PI) * 0.34, 0.56, body); l.rotation.y = i % 2 ? 1.1 : 0; }
  const hands = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * 0.62, 2.0, 0); body.add(a);
    mesh(new THREE.ConeGeometry(0.34, 1.0, 14, 1, true), M.plum, s * 0.32, -0.08, 0.04, a).rotation.z = s * 1.95;
    box(0.34, 0.2, 0.34, M.gold, s * 0.02, 0.16, 0, a);
    const h = new THREE.Group(); h.position.set(s * 0.86, 0.14, 0.12); a.add(h);
    ball(0.15, M.iron, 0, 0, 0, h);
    for (let k = -1; k <= 2; k++) { const f = mesh(new THREE.ConeGeometry(0.045, 0.34, 8), M.iron, k * 0.09 - 0.04, 0.22, 0.04, h); f.rotation.z = -k * 0.22; }
    return { a, h };
  });
  const orb = new THREE.Group(); hands[1].h.add(orb); orb.position.y = 0.55;
  ball(0.22, M.honey, 0, 0, 0, orb); orb.add(glowSprite('255,140,20', 1.2));
  return { root, body, head, hands, orb, jarMat };
}

// A friendly worker bee.
export function makeBee() {
  const g = new THREE.Group();
  const ab = ball(0.2, M.yellow, 0, 0, -0.14, g); ab.scale.set(1, 0.95, 1.3);
  [-0.06, -0.2].forEach(z => { const t = mesh(new THREE.TorusGeometry(z < -0.1 ? 0.175 : 0.198, 0.033, 6, 20), M.black, 0, 0, z, g); t.scale.y = 0.95; });
  ball(0.15, M.black, 0, 0.03, 0.14, g);
  [-1, 1].forEach(s => { ball(0.052, M.white, s * 0.07, 0.07, 0.26, g); ball(0.028, M.black, s * 0.07, 0.07, 0.305, g); });
  const wm = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  g.userData.wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.07, 0.17, 0); g.add(p); const w = mesh(new THREE.CircleGeometry(0.17, 16), wm, s * 0.16, 0, 0, p); w.rotation.x = -Math.PI / 2; w.scale.y = 0.55; w.castShadow = false; return p; });
  return g;
}

// The Sorcerer's minion: a grumpy little jar on stubby legs.
export function makeMinion() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  cyl(0.38, 0.34, 0.6, std(0x7a2450, { emissive: 0x33061c, roughness: 0.2 }), 0, 0.55, 0, b);
  cyl(0.33, 0.33, 0.14, M.lid, 0, 0.92, 0, b);
  [-1, 1].forEach(s => { const e = box(0.17, 0.08, 0.05, M.glow, s * 0.13, 0.64, 0.37, b); e.rotation.z = s * 0.45; });
  mesh(new THREE.ConeGeometry(0.1, 0.34, 8), M.plum, 0, 1.14, 0, b);
  g.userData = { body: b, feet: [-1, 1].map(s => ball(0.15, M.iron, s * 0.2, 0.13, 0.06, g)) };
  return g;
}
