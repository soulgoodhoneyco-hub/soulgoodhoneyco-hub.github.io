// The floating honey islands: sky, sea, land, wind-blown grass, palms and everything that sways.
import * as THREE from '../vendor/three.min.js';
import { mesh, glowSprite, M } from './chars.js';

export const uniforms = { time: { value: 0 }, hero: { value: new THREE.Vector3() } };
const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const rand = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(7);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

export function makeSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6+0.06,0.0,1.0); gl_FragColor = vec4(mix(vec3(0.85,0.96,1.0), vec3(0.11,0.73,0.89), h),1.0); }' }));
  scene.add(sky);
  const cloud = canvasTex(256, 128, g => { g.fillStyle = 'rgba(255,255,255,.95)'; [[60, 84, 36], [100, 60, 44], [150, 70, 40], [196, 86, 30], [126, 90, 40]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); });
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false, fog: false, opacity: 0.9 }));
    const near = i < 10;
    s.position.set((rand() - 0.5) * (near ? 90 : 320), near ? -7 - rand() * 3 : 4 + rand() * 30, near ? -rand() * 150 : -130 - rand() * 100);
    const k = near ? 10 + rand() * 8 : 34 + rand() * 30; s.scale.set(k, k / 2, 1); scene.add(s); clouds.push(s);
  }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShaderMaterial({ uniforms: { time: uniforms.time },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.0); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform float time; varying vec3 w; void main(){
      float a = sin(w.x*0.35 + sin(w.z*0.21+time*0.6)*2.0 + time*0.7) * sin(w.z*0.55 - time*1.1);
      vec3 c = mix(vec3(0.10,0.68,0.90), vec3(0.20,0.84,0.95), smoothstep(-0.4,0.6,a));
      c = mix(c, vec3(0.92,1.0,1.0), smoothstep(0.86,0.98,a));
      float d = smoothstep(60.0, 260.0, length(w.xz - cameraPosition.xz));
      gl_FragColor = vec4(mix(c, vec3(0.62,0.93,0.97), d),1.0); }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -11; scene.add(sea);
  return { sky, clouds };
}

const side = canvasTex(128, 256, g => {
  g.fillStyle = '#b46b52'; g.fillRect(0, 0, 128, 256);
  for (let y = 40; y < 256; y += 30) { g.beginPath(); for (let x = 0; x <= 128; x += 4) g.lineTo(x, y + Math.sin(x / 128 * Math.PI * 4 + y) * 5); g.strokeStyle = y > 130 ? '#8a4a3c' : '#9d5845'; g.lineWidth = 8; g.stroke(); }
  g.fillStyle = '#4f9a2c'; g.fillRect(0, 0, 128, 14); for (let x = 0; x < 128; x += 16) { g.beginPath(); g.arc(x + 8, 14, 8, 0, Math.PI); g.fill(); }
}, true);
const turf = canvasTex(128, 128, g => {
  g.fillStyle = '#74b82c'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#82c634', '#67a826', '#94d43e'][i % 3]; g.beginPath(); g.arc(rand() * 128, rand() * 128, 2 + rand() * 4, 0, 7); g.fill(); }
}, true);
const comb = canvasTex(256, 222, g => {
  g.fillStyle = '#d99a1c'; g.fillRect(0, 0, 256, 222);
  for (let j = -1; j < 6; j++) for (let i = -1; i < 7; i++) { const x = i * 42.7, y = j * 49.3 + (i % 2 ? 24.6 : 0); g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * Math.PI / 3) * 25, y + Math.sin(k * Math.PI / 3) * 25); g.closePath(); g.fillStyle = (i + j * 2) % 3 ? '#f0ae27' : '#ffc43d'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#ffe08a'; g.stroke(); }
}, true);

// A solid platform. Returns its collision box.
export function island(scene, { x = 0, y = 0, z, w, d, h = 7, kind = 'grass' }) {
  const g = new THREE.Group(); scene.add(g); g.position.set(x, y, z);
  const rep = (t, a, b) => { const c = t.clone(); c.repeat.set(a, b); c.needsUpdate = true; return c; };
  const sideMat = n => lambert(0xffffff, { map: rep(kind === 'comb' ? comb : side, n / 4, kind === 'comb' ? h / 3 : 1) });
  const top = lambert(0xffffff, { map: rep(kind === 'comb' ? comb : turf, w / 4, d / 4) });
  const under = lambert(0x8a4a3c);
  const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sideMat(d), sideMat(d), top, under, sideMat(w), sideMat(w)]);
  block.position.y = -h / 2; block.receiveShadow = true; g.add(block);
  if (kind === 'grass') { // soft rounded lip
    const lip = lambert(0x8fd03a);
    for (const [lx, lz, len, turn] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, 1], [-w / 2, 0, d, 1]]) {
      const m = mesh(new THREE.CapsuleGeometry(0.16, len, 3, 8), lip, lx, -0.13, lz, g); m.rotation.z = turn ? 0 : Math.PI / 2; m.rotation.x = turn ? Math.PI / 2 : 0; m.castShadow = false;
    }
  }
  return { group: g, x, y, z, w, d, h };
}

// Thousands of blades that ripple in the wind and part around the Guardian.
export function grass(scene, boxes, per) {
  const blade = new THREE.PlaneGeometry(0.11, 0.55, 1, 3); blade.translate(0, 0.27, 0);
  const p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) / 0.6));
  const mat = lambert(0xffffff, { side: THREE.DoubleSide, emissive: 0x2c4a0a });
  mat.onBeforeCompile = s => {
    s.uniforms.time = uniforms.time; s.uniforms.hero = uniforms.hero;
    s.vertexShader = 'uniform float time; uniform vec3 hero;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
      float tip = clamp(position.y / 0.55, 0.0, 1.0);
      wp.x += sin(time * 2.1 + wp.x * 0.7 + wp.z * 0.5) * 0.13 * tip * tip;
      wp.z += cos(time * 1.6 + wp.x * 0.4) * 0.07 * tip * tip;
      vec2 away = wp.xz - hero.xz; float dist = length(away);
      float push = (1.0 - smoothstep(0.3, 1.5, dist)) * step(abs(wp.y - hero.y), 1.4);
      wp.xz += normalize(away + 0.0001) * push * tip * 0.7; wp.y -= push * tip * 0.25;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
  };
  const cols = [0x8fd03a, 0x6fb52a, 0xb2e44a, 0x58a322].map(c => new THREE.Color(c));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const b of boxes) {
    const n = Math.floor(b.w * b.d * per), inst = new THREE.InstancedMesh(blade, mat, n);
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      if (i % 9 === 0) { cx = (rand() - 0.5) * (b.w - 1); cz = (rand() - 0.5) * (b.d - 1); }
      v.set(b.x + cx + (rand() - 0.5) * 0.7, b.y, b.z + cz + (rand() - 0.5) * 0.7);
      const h = 0.55 + rand() * 0.8 + (Math.abs(cx) > b.w / 2 - 2.5 ? 0.5 : -0.1);
      inst.setMatrixAt(i, m4.compose(v, q.setFromAxisAngle(up, rand() * 6.28), sc.set(1, h, 1))); inst.setColorAt(i, cols[i % 4]);
    }
    inst.receiveShadow = false; scene.add(inst);
  }
}

export function flowers(scene, boxes) {
  const petal = new THREE.CircleGeometry(0.13, 10); petal.rotateX(-Math.PI / 2); petal.translate(0.13, 0, 0);
  const cols = [0xff4d63, 0x9a5bd0, 0xffffff, 0xffd21f, 0xff8a3d];
  const spots = [];
  for (const b of boxes) for (let i = 0; i < b.w * b.d / 16; i++) spots.push([b.x + (rand() - 0.5) * (b.w - 1.5), b.y + 0.35 + rand() * 0.25, b.z + (rand() - 0.5) * (b.d - 1.5)]);
  const petals = new THREE.InstancedMesh(petal, lambert(0xffffff, { side: THREE.DoubleSide, emissive: 0x333333 }), spots.length * 5);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), lambert(0xffc21f, { emissive: 0x553300 }), spots.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  spots.forEach(([x, y, z], i) => {
    hearts.setMatrixAt(i, m4.makeTranslation(x, y + 0.03, z)); col.set(cols[i % cols.length]);
    for (let k = 0; k < 5; k++) { petals.setMatrixAt(i * 5 + k, m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, k * Math.PI * 0.4), one)); petals.setColorAt(i * 5 + k, col); }
  });
  scene.add(petals, hearts);
}

export function palm(scene, x, y, z, tall = 5, lean = 0.6) {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, tall * 0.6, 0), new THREE.Vector3(lean, tall, 0));
  mesh(new THREE.TubeGeometry(curve, 10, 0.2, 7), lambert(0x9a6a45), 0, 0, 0, g);
  const top = new THREE.Group(); top.position.set(lean, tall, 0); g.add(top);
  const leaf = new THREE.PlaneGeometry(3, 0.85, 8, 2); leaf.translate(1.5, 0, 0);
  const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getX(i) / 3; p.setY(i, p.getY(i) * Math.sin(Math.PI * (0.1 + t * 0.88))); p.setZ(i, Math.abs(p.getY(i)) * 0.5 - t * t * 1.5); }
  leaf.rotateX(-Math.PI / 2); leaf.computeVertexNormals();
  const mats = [lambert(0x2f9a55, { side: THREE.DoubleSide }), lambert(0x4cbc5c, { side: THREE.DoubleSide })];
  for (let i = 0; i < 8; i++) { const m = mesh(leaf, mats[i % 2], 0, 0, 0, top); m.rotation.y = i * Math.PI / 4; m.rotation.z = 0.15 + (i % 3) * 0.12; }
  [-0.2, 0.2].forEach(o => mesh(new THREE.SphereGeometry(0.19, 10, 8), lambert(0x8a6a22), o, -0.22, 0.12, top));
  return { top, phase: x + z };
}

export function bush(scene, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
  [[0, 0.5, 0, 0.75, 0x48a53c], [0.6, 0.35, 0.2, 0.5, 0x8cc63f], [-0.6, 0.35, 0.1, 0.55, 0x2f8a46]].forEach(([a, b, c, r, col]) => mesh(new THREE.IcosahedronGeometry(r, 1), lambert(col, { flatShading: true }), a, b, c, g));
  return { top: g, phase: x * 2 + z, bush: true };
}

export function goal(scene, x, y, z) { // the home hive tree
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(1.1, 1.7, 7, 14), lambert(0x8a5a38), 0, 3.5, 0, g);
  [[0, 8, 0, 3], [2.4, 6.8, 0.4, 2], [-2.4, 7, 0.2, 2.2]].forEach(([a, b, c, r]) => mesh(new THREE.IcosahedronGeometry(r, 2), lambert(0x3f9a45, { flatShading: true }), a, b, c, g));
  const hole = mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ color: 0x2a1604 }), 0, 2.4, 1.52, g); hole.scale.y = 1.4;
  const light = glowSprite('255,210,90', 4); light.position.set(0, 2.4, 1.8); g.add(light);
  return g;
}

export function bouncePad(scene, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  mesh(new THREE.CylinderGeometry(0.3, 0.45, 0.4, 12), lambert(0x3f8a2a), 0, 0.2, 0, g);
  const head = new THREE.Group(); head.position.y = 0.48; g.add(head);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, p = mesh(new THREE.SphereGeometry(0.55, 12, 8), lambert(0xff4d8a), Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, head); p.scale.set(1, 0.28, 0.7); p.rotation.y = -a; }
  mesh(new THREE.SphereGeometry(0.75, 20, 10), M.yellow, 0, 0.03, 0, head).scale.y = 0.35;
  return { x, y, z, head, squash: 0 };
}
