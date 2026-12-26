// The Mecha Guardian as a real 3D figure: honey jars in gold armour with a living honey orb for a head.
import * as THREE from '../../vendor/three.min.js';
import * as K from './kit.js';

const { lerp, clamp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.1, ...extra });
const M = {
  plate: std(0xf0b545, { metalness: 1, roughness: 0.24, side: THREE.DoubleSide }), gold: std(0xd99a34, { metalness: 0.95, roughness: 0.28 }), gun: std(0x494541, { metalness: 0.85, roughness: 0.42 }), lid: std(0x1c1b19, { metalness: 0.3, roughness: 0.4 }),
  honey: std(0xd9780c, { emissive: 0x9a4300, roughness: 0.08 }), glow: new THREE.MeshBasicMaterial({ color: 0xffc64a }), iron: std(0x5d4c40, { metalness: 0.85, roughness: 0.5 })
};
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; if (parent) parent.add(m); return m; }
const glowMaps = {};
function glowSprite(color = '255,190,60', size = 1) {
  if (!glowMaps[color]) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.4, `rgba(${color},.45)`); gr.addColorStop(1, `rgba(${color},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowMaps[color] = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMaps[color], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); return s;
}

// The living honey orb: swirling molten honey under a glassy skin.
function orbMaterial(hot = 1) {
  return new THREE.ShaderMaterial({ uniforms: { t: K.U.time, hot: { value: hot } }, vertexShader: 'varying vec3 p, n, v; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); v = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 p, n, v; uniform float t, hot; float h(vec3 q){ q = fract(q * .3183 + .1); q *= 17.; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
      float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ vec3 q = normalize(p) * 2.6; q += ns(q * 1.3 + t * .5) * 1.7; float a = ns(q * 1.7 - t * .35), f = abs(ns(q * 1.5 + t * .2) - .5), vein = smoothstep(.07, .0, f) * smoothstep(.45, .75, a); float rim = pow(clamp(1. - dot(normalize(n), normalize(v)), 0., 1.), 2.5);
        vec3 c = mix(vec3(.42, .08, .0), vec3(1.25, .42, .02), a); c += vec3(1.8, .95, .2) * vein * hot; c += vec3(1.6, .75, .15) * rim; vec3 r = reflect(-v, n); c += pow(max(dot(r, normalize(vec3(.4, .8, .5))), 0.), 60.) * 2.; gl_FragColor = vec4(min(c, vec3(4.)), 1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('1.); #inc', '1.);\n#inc') });
}
function wisps(n, r, color) { // thin splashes of honey light circling the orb
  return Array.from({ length: n }, (_, i) => { const pts = []; for (let k = 0; k <= 26; k++) { const a = k / 26 * Math.PI * 1.5, q = r * (1 + Math.sin(a * 2.3 + i * 2) * 0.16); pts.push(V(Math.cos(a) * q, Math.sin(a * 1.7 + i) * r * 0.22, Math.sin(a) * q)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.005 + (i % 2) * 0.004, 5), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false })); m.rotation.set(i * 1.1, i * 2, i * 0.6); return m; });
}

// Builds a skinned figure from packed geometry and a list of bones [name, parent, x, y, z].
function figure(name, bones, mat) {
  const root = new THREE.Group(), body = new THREE.Group(), B = {}, list = []; root.add(body);
  for (const [n, parent, x, y, z] of bones) { const b = new THREE.Bone(); b.userData.at = V(x, y, z); b.position.copy(b.userData.at); if (parent) { b.position.sub(B[parent].userData.at); B[parent].add(b); } B[n] = b; list.push(b); }
  const m = new THREE.SkinnedMesh(K.models[name], mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; body.add(m); m.add(list[0]); m.bind(new THREE.Skeleton(list)); return { root, body, B, mesh: m };
}
const skin = (name, o = {}) => { const map = K.leafTex(name + '_c'), glow = K.leafTex(name + '_e'); map.anisotropy = 8; if (!('normalMap' in o)) { o.normalMap = K.tex(name + '_n', false, false); o.normalMap.flipY = false; } return new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.42, metalness: 0.35, ...o }); };

const eyeGlow = (g, x, y, z, size, color = '255,130,20') => { const s = glowSprite(color, size); s.position.set(x, y, z); g.add(s); return s; };
const ease = (b, k, x, y, z) => { b.rotation.x = lerp(b.rotation.x, x, k); b.rotation.y = lerp(b.rotation.y, y, k); b.rotation.z = lerp(b.rotation.z, z, k); };
// ---------------------------------------------------------------- a real glass jar of honey with its printed label
// the honey in each jar, in the colour of that jar's own photo on the website
const HONEY = { sidr: 0x8c4a0c, litchi: 0x8c4a0c, wild: 0x46190f, amla: 0x6a1f08, puttu: 0x46190f };
const glassFor = n => new THREE.MeshPhysicalMaterial({ color: HONEY[n], emissive: HONEY[n], emissiveIntensity: 0.12, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.7 });
const capMat = new THREE.MeshPhysicalMaterial({ color: 0x15140f, roughness: 0.32, metalness: 0.5, clearcoat: 0.6 });
function jar(bone, at, top, bottom, rx, rz, z, prints) { // top and bottom are points in the figure's own space
  const a = V(top[0], top[1], z), b = V(bottom[0], bottom[1], z), L = a.distanceTo(b), g = new THREE.Group(); g.position.copy(b).sub(at); g.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize()); g.scale.set(rx, L, rz); bone.add(g);
  const ring = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 40);
  mesh(ring([[0, 0], [0.86, 0], [0.95, 0.02], [1, 0.06], [1, 0.72], [0.97, 0.77], [0.86, 0.81], [0.84, 0.88]]), glassFor(prints[0][0]), 0, 0, 0, g);
  const cap = [[0.8, 0.845], [0.93, 0.845]]; for (let i = 0; i < 5; i++) cap.push([0.95, 0.86 + i * 0.022], [0.925, 0.871 + i * 0.022]); cap.push([0.93, 0.985], [0.89, 1], [0, 1]); mesh(ring(cap), capMat, 0, 0, 0, g);
  for (const [name, from, arc, u0, u1] of prints) { const c = new THREE.CylinderGeometry(1.012, 1.012, 0.6, 40, 1, true, from, arc), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, lerp(u0, u1, uv.getX(i))); const map = K.tex('lab_' + name, true, false); map.anisotropy = 8; mesh(c, new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 }), 0, 0.385, 0, g); }
}
// ---------------------------------------------------------------- the Mecha Guardian: honey jars in gold armour, a living honey orb for a head
const Q = () => new THREE.Quaternion(), UPV = V(0, 1, 0);
export function makeGuardian() {
  const at = { hips: V(0.02, 0.15, 0), chest: V(0.02, 0.2, 0), uaL: V(-0.47, 0.8, 0), faL: V(-0.58, 0.45, 0), uaR: V(0.52, 0.8, 0), faR: V(0.6, 0.45, 0), thL: V(-0.24, 0.26, 0), shL: V(-0.3, -0.02, 0), ftL: V(-0.38, -0.57, 0), thR: V(0.28, 0.26, 0), shR: V(0.35, -0.02, 0), ftR: V(0.44, -0.57, 0) };
  const chain = { hips: null, chest: 'hips', uaL: 'chest', faL: 'uaL', uaR: 'chest', faR: 'uaR', thL: 'hips', shL: 'thL', ftL: 'shL', thR: 'hips', shR: 'thR', ftR: 'shR' };
  const mat = skin('guardian', { side: THREE.DoubleSide, emissiveIntensity: 1.6, metalness: 1, roughness: 1 }); mat.metalnessMap = mat.roughnessMap = K.tex('guardian_m', false, false); mat.metalnessMap.flipY = false;
  const { root, body, B } = figure('guardian', Object.keys(chain).map(n => [n, chain[n], at[n].x, at[n].y, at[n].z]), mat);
  const UP = 0.94, FULL = 2 * Math.PI, front = Math.PI;
  jar(B.uaL, at.uaL, [-0.457, 0.862], [-0.594, 0.465], 0.208, 0.214, -0.005, [['sidr', front, FULL, 0, 1]]); jar(B.uaR, at.uaR, [0.525, 0.862], [0.586, 0.465], 0.208, 0.214, -0.005, [['litchi', front, FULL, 0, 1]]);
  jar(B.shL, at.shL, [-0.314, 0.0], [-0.386, -0.565], 0.2, 0.222, 0.028, [['wild', front, FULL, 0, 1]]); jar(B.shR, at.shR, [0.344, 0.0], [0.439, -0.565], 0.2, 0.222, 0.028, [['puttu', front, FULL, 0, 1]]);
  jar(B.chest, at.chest, [0.012, 0.985], [0.018, 0.165], 0.245, 0.262, 0, [['amla', -1.15, 2.3, 0.325, 0.675], ['back', Math.PI - 1.15, 2.3, 0, 1]]);
  // clean gold plates frame the glass
  const plate = (bone, o, top, bottom, rx, rz, z, from, arc, lo, hi) => { const a = V(top[0], top[1], z), b = V(bottom[0], bottom[1], z), g = new THREE.Group(); g.position.copy(b).sub(o); g.quaternion.setFromUnitVectors(UPV, a.clone().sub(b).normalize()); bone.add(g); const pts = [[1.0, lo], [1.05, lo], [1.09, lo + 0.03], [1.09, hi - 0.03], [1.05, hi], [1.0, hi]].map(p => new THREE.Vector2(p[0], p[1] * a.distanceTo(b)));
    const s = mesh(new THREE.LatheGeometry(pts, 16, from, arc), M.plate, 0, 0, 0, g); s.scale.set(rx, 1, rz); const L = a.distanceTo(b); for (const e of [from, from + arc]) { const r = mesh(new THREE.CapsuleGeometry(0.014, (hi - lo) * L - 0.03, 4, 8), M.plate, Math.sin(e) * rx * 1.05, (lo + hi) / 2 * L, Math.cos(e) * rz * 1.05, g); r.castShadow = false; } for (const y of [lo + 0.08, hi - 0.08]) mesh(new THREE.SphereGeometry(0.016, 8, 6), M.gun, Math.sin(from + arc / 2) * rx * 1.09, y * L, Math.cos(from + arc / 2) * rz * 1.09, g); };
  for (const s of [1, -1]) { plate(B.chest, at.chest, [0.012, 0.985], [0.018, 0.165], 0.245, 0.262, 0, s * Math.PI / 2 - 0.56, 1.12, 0.05, 0.74); plate(B.shL, at.shL, [-0.317, -0.03], [-0.386, -0.565], 0.2, 0.222, 0.028, s * Math.PI / 2 - 0.3, 0.6, 0.02, 0.76); plate(B.shR, at.shR, [0.349, -0.03], [0.439, -0.565], 0.2, 0.222, 0.028, s * Math.PI / 2 - 0.3, 0.6, 0.02, 0.76); }
  // rails along the edge of the chest and shin glass
  for (const [n, o, top, bottom, w, zs] of [['chest', at.chest, [0.012, 0.985], [0.018, 0.165], 0.214, [0.2, -0.21]], ['shL', at.shL, [-0.317, -0.048], [-0.384, -0.555], 0.166, [0.19, -0.14]], ['shR', at.shR, [0.349, -0.048], [0.437, -0.555], 0.166, [0.19, -0.14]]]) for (const s of [1, -1]) for (const z of zs) {
    const a = V(top[0] + s * w, top[1], z), b = V(bottom[0] + s * w, bottom[1], z), L = a.distanceTo(b), r = mesh(new THREE.CapsuleGeometry(n === 'chest' ? 0.026 : 0.02, L * 0.76, 6, 12), M.plate, 0, 0, 0, B[n]); r.position.copy(a).add(b).multiplyScalar(0.5).sub(o).add(V(0, -L * 0.06, 0)); r.quaternion.setFromUnitVectors(UPV, a.sub(b).normalize()); }
  mesh(new THREE.LatheGeometry([[0, -0.13], [0.15, -0.13], [0.19, -0.1], [0.175, -0.07], [0.2, -0.04], [0.185, -0.01], [0.215, 0.02], [0, 0.03]].map(p => new THREE.Vector2(...p)), 28), M.gun, 0, -0.01, 0, B.chest);
  const head = new THREE.Group(); head.position.set(-0.01, 1.03, 0); B.chest.add(head);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 28), orbMaterial(1)); head.add(orb); const halo = glowSprite('255,120,10', 1.0); head.add(halo); const ring = wisps(4, 0.26, 0xff9a1c); ring.forEach(w => head.add(w));
  for (const [b, r, x, y] of [['uaL', 0.14, 0.09, -0.02], ['uaR', 0.14, -0.09, -0.02], ['faL', 0.125, 0.01, 0.02], ['faR', 0.125, -0.01, 0.02], ['thL', 0.14, 0, -0.03], ['thR', 0.14, 0, -0.03], ['shL', 0.13, 0, 0.02], ['shR', 0.13, 0, 0.02], ['ftL', 0.115, 0, 0.01], ['ftR', 0.115, 0, 0.01], ['chest', 0.17, 0, -0.02]]) mesh(new THREE.SphereGeometry(r, 20, 16), M.gun, x, y, 0, B[b]);
  const palm = [eyeGlow(B.faL, -0.22, -0.02, 0.42, 0.1), eyeGlow(B.faR, 0.24, -0.02, 0.42, 0.1)];
  const flames = [B.ftL, B.ftR].map(b => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 14, 1, true).rotateX(Math.PI).translate(0, -0.72, 0), new THREE.MeshBasicMaterial({ color: 0xffa02a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); b.add(m); const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.55, 12, 1, true).rotateX(Math.PI).translate(0, -0.56, 0), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.add(c); const g = eyeGlow(b, 0, -0.5, 0, 1); return [m, g]; });

  // Legs are solved from where the feet are: a planted foot stays planted while the body passes over it.
  const legs = ['L', 'R'].map((n, i) => { const H = at['th' + n], K0 = at['sh' + n], A = at['ft' + n]; return { n, side: i ? 1 : -1, H: H.clone().sub(at.hips), r1: K0.clone().sub(H), r2: A.clone().sub(K0), l1: K0.distanceTo(H), l2: A.distanceTo(K0), pos: V(A.x, A.y, 0), pitch: 0, want: V(), wp: 0, d1: K0.clone().sub(H).normalize(), d2: A.clone().sub(K0).normalize() }; });
  const h = V(), dir = V(), knee = V(), pole = V(), qt = Q(), qs = Q(), qf = Q(), inv = Q(), eu = new THREE.Euler(), one = V(1, 1, 1);
  function solve(l) {
    h.copy(l.H).applyQuaternion(B.hips.quaternion).add(B.hips.position); dir.copy(l.pos).sub(h); let d = clamp(dir.length(), 0.3, l.l1 + l.l2 - 0.004); dir.normalize();
    const a = (l.l1 * l.l1 - l.l2 * l.l2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, l.l1 * l.l1 - a * a)); pole.set(l.side * 0.12, 0.25, 1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    knee.copy(h).addScaledVector(dir, a).addScaledVector(pole, up); qt.setFromUnitVectors(l.d1, pole.copy(knee).sub(h).normalize()); qs.setFromUnitVectors(l.d2, pole.copy(h).addScaledVector(dir, d).sub(knee).normalize());
    qf.setFromEuler(eu.set(l.pitch, -l.side * 0.22, 0)); B['th' + l.n].quaternion.copy(inv.copy(B.hips.quaternion).invert()).multiply(qt); B['sh' + l.n].quaternion.copy(inv.copy(qt).invert()).multiply(qs); B['ft' + l.n].quaternion.copy(inv.copy(qs).invert()).multiply(qf);
  }
  let run = 0, turn = 0, phase = 0, drop = 0, tip = 0;
  const FLOOR = -0.57, smooth = x => x * x * (3 - 2 * x);
  function animate(dt, t, a) {
    const k = Math.min(1, dt * 14), speed = a.speed || 0, go = a.run ? clamp(speed / 1.6, 0, 1) : 0, quick = clamp((speed - 1.5) / 4.5, 0, 1); run = lerp(run, go, Math.min(1, dt * 11));
    const stride = lerp(1.0, 2.5, quick), duty = lerp(0.62, 0.38, quick), half = stride * duty / 2; phase = (phase + dt * speed / stride) % 1;
    const c2 = Math.cos((phase * 2 - duty) * FULL), s1 = Math.sin(phase * FULL + 0.5); let y = -0.05 - 0.035 * run * quick - 0.032 * run * c2 + (1 - run) * Math.sin(t * 1.8) * 0.006;
    let hip = [0.05 * run * quick, -s1 * 0.13 * run, Math.cos(phase * FULL) * 0.035 * run], chest = [0.02 + 0.13 * run * quick + Math.sin(t * 1.8) * 0.012, s1 * 0.3 * run, -Math.cos(phase * FULL) * 0.03 * run];
    for (const l of legs) {
      const p = (phase + (l.side > 0 ? 0.5 : 0)) % 1, wide = lerp(0.31, 0.2, run); let z, up = 0, pit = 0;
      if (p < duty) { const u = p / duty; z = half * (1 - 2 * u); const toe = smooth(clamp((u - 0.62) / 0.38, 0, 1)); pit = toe * 0.55 - (1 - clamp(u / 0.18, 0, 1)) * 0.22; up = toe * 0.09; }
      else { const u = (p - duty) / (1 - duty); z = -half * Math.cos(Math.PI * u); up = 0.09 * (1 - u) + Math.sin(Math.PI * Math.pow(u, 0.8)) * lerp(0.1, 0.33, quick); pit = 0.55 + Math.sin(Math.PI * u) * 0.5 * quick - smooth(u) * 0.77; }
      l.want.set(l.side * wide + 0.02, FLOOR + up * run, lerp(l.side * -0.05, z, run)); l.wp = pit * run;
    }
    let uL = [s1 * -0.62 * run, 0.06 * run, 0.1 + 0.05 * run], uR = [s1 * 0.62 * run, -0.06 * run, -0.1 - 0.05 * run], eL = [-0.15 * run, 0.4 * run, 0], eR = [-0.15 * run, -0.4 * run, 0], fast = k, planted = true, lay = 0;
    const [l0, l1] = legs, legsTo = (a1, a2, p1, p2) => { l0.want.set(...a1); l1.want.set(...a2); l0.wp = p1; l1.wp = p2; planted = false; };
    if (a.air && !a.slide) {
      const upw = a.vy > 1; if (upw) legsTo([-0.22, -0.28, 0.24], [0.26, -0.52, -0.2], 0.35, 0.8); else legsTo([-0.27, -0.46, 0.12], [0.31, -0.5, -0.1], 0.1, 0.35);
      uL = [-0.25, 0, upw ? -0.35 : -0.7]; uR = [-0.25, 0, upw ? 0.35 : 0.7]; eL = [-0.1, 0.3, 0]; eR = [-0.1, -0.3, 0]; hip = [upw ? 0.05 : 0.12, 0, 0]; chest = [0.05, 0, 0]; y = 0;
    }
    if (a.hover || a.fly) { const s = Math.sin(t * 5) * 0.03; legsTo([-0.22, -0.54, -0.1 + s], [0.26, -0.5, -0.2 - s], 0.6, 0.75); uL = [0.1, 0, -0.28 + s]; uR = [0.1, 0, 0.28 - s]; eL = [0.1, 0.25, 0]; eR = [0.1, -0.25, 0]; }
    if (a.fly) { lay = clamp(speed / 11, 0, 1); hip = [0.12, 0, 0]; chest = [-0.18 * lay, 0, (a.bank || 0) * 0.3]; uL = [0.75 * lay, 0, lerp(-0.28, 0.12, lay)]; uR = [lerp(0.1, -2.2, lay), 0, lerp(0.28, -0.05, lay)]; eR = [0.75 * lay, -0.3, 0]; }
    if (a.slide) { hip = [-0.42, 0, 0]; chest = [0.35, 0, Math.sin(t * 5) * 0.05]; legsTo([-0.28, -0.42, 0.42], [0.32, -0.36, 0.3], -0.35, -0.25); uL = [-0.3, 0, -0.75 + Math.sin(t * 5) * 0.15]; uR = [-0.3, 0, 0.75 + Math.sin(t * 5) * 0.15]; eL = eR = [0, 0, 0]; y = -0.2; }
    if (a.dash > 0) { chest = [0.35, 0, 0]; uL = [0.9, 0, 0]; uR = [0.9, 0, 0]; lay = Math.max(lay, 0.35); }
    if (a.wave) { uR = [0, 0, 0.55]; eR = [-1.05, 0, 0.05 + Math.sin(t * 8) * 0.35]; chest = [0, 0, -0.05]; }
    if (a.charge > 0.05) { const q = Math.min(1, a.charge * 1.6), sh = Math.sin(t * 60) * 0.03 * q; chest = [0.12 * q, 0.6 * q, 0]; uR = [0.7 * q + sh, 0, 0.35 * q]; eR = [-0.5 * q, 0, 0]; hip[0] += 0.08 * q; y -= 0.05 * q; }
    if (a.punch > 0) { // wind up, snap, follow through; every third blow is an uppercut
      const right = a.fist > 0, q = Math.pow(Math.sin(clamp(a.punch, 0, 1) * Math.PI), 0.6), sg = right ? 1 : -1, big = a.combo === 2; chest = [big ? -0.25 * q : 0.2 * q, -sg * (big ? 0.5 : 0.95) * q, 0]; hip = [0.05, -sg * 0.3 * q, 0];
      const u = big ? [-2.35 * q, 0, sg * 0.05] : [-1.4 * q, 0, sg * 0.1], e = big ? [0.7 * q, -sg * 0.5 * q, 0] : [1.1 * q, -sg * 0.45 * q, 0], gu = [0.35, 0, -sg * 0.15], ge = [-0.7, sg * 0.5, 0]; if (right) { uR = u; eR = e; uL = gu; eL = ge; } else { uL = u; eL = e; uR = gu; eR = ge; } y -= big ? -0.05 * q : 0.04 * q;
    }
    if (a.spin > 0) { turn += dt * 26; uL = [0, 0, -1.05]; uR = [0, 0, 1.05]; eL = eR = [0, 0, 0]; } else turn = 0;
    if (a.punch > 0 || a.spin > 0) fast = Math.min(1, dt * 38);
    ease(B.hips, k, ...hip); ease(B.chest, fast, ...chest); ease(B.uaL, fast, ...uL); ease(B.uaR, fast, ...uR); ease(B.faL, fast, ...eL); ease(B.faR, fast, ...eR);
    drop = lerp(drop, y, Math.min(1, dt * 24)); B.hips.position.y = at.hips.y + drop; const q = a.squash || 0; if (q > 0) B.hips.position.y -= q * 0.5;
    const kf = Math.min(1, dt * (planted ? 40 : 11)); for (const l of legs) { l.pos.lerp(l.want, kf); l.pitch = lerp(l.pitch, l.wp, kf); solve(l); }
    tip = lerp(tip, lay * 1.12, Math.min(1, dt * 6)); body.rotation.set(tip, turn, a.lean || 0); const s = Math.min(0, q); body.scale.set(1 + s * 0.3, 1 - s, 1 + s * 0.3); body.position.y = UP + tip * 0.15; head.rotation.x = -tip;
    head.position.y = 1.03 + Math.sin(t * 2.4) * 0.018; ring.forEach((o, i) => { o.rotation.y += dt * (1.1 + i * 0.35) * (1 + run); o.rotation.x += dt * 0.3 * (i % 2 ? 1 : -1); }); halo.material.opacity = 0.2 + Math.sin(t * 5) * 0.04 + (a.charge || 0) * 0.3;
    palm.forEach((o, i) => { const hot = (i ? a.charge || 0 : 0) + (a.punch > 0 && (a.fist > 0) === !!i ? 0.8 : 0) + (a.spin > 0 ? 0.5 : 0); o.scale.setScalar(0.12 + hot * 0.9 + Math.sin(t * 9 + i) * 0.02); o.material.opacity = 0.5 + hot * 0.5; });
    flames.forEach(([m, g], i) => { m.visible = g.visible = !!a.jets; const f = 0.8 + Math.sin(t * 50 + i * 2) * 0.2 + (a.fly ? speed * 0.05 : 0); m.scale.set(1, f, 1); g.scale.setScalar(0.7 + Math.sin(t * 40 + i) * 0.1); });
    return planted ? legs.findIndex(l => ((phase + (l.side > 0 ? 0.5 : 0)) % 1) < duty) : -1; // which foot is down
  }
  return { root, body, animate, B, legs };
}
