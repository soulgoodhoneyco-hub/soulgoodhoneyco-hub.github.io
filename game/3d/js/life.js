// Life in the air: butterflies, birds, drifting petals, floating honey lanterns and shafts of daylight. Almost all of it moves on the graphics chip.
import * as THREE from '../vendor/three.min.js';
import * as L from './land.js';
import * as K from './look.js';

const { lerp } = THREE.MathUtils, rnd = K.rnd, mix = (a, b) => a + rnd() * (b - a);
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function flyers(scene, list) { // each: x, y, z, how wide it circles, size, colour, flap speed, bird or butterfly
  const g = new THREE.InstancedBufferGeometry(), pos = [], uv = [], idx = [];
  for (const s of [-1, 1]) { const o = pos.length / 3; for (const [x, z] of [[0, -1], [1, -1], [0, 1], [1, 1]]) { pos.push(x * s, 0, z); uv.push(x, z * 0.5 + 0.5); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const home = [], kind = [], col = [], c = new THREE.Color(); for (const f of list) { home.push(f.x, f.y, f.z, rnd() * 100); kind.push(f.roam, f.size, f.flap, f.bird ? 1 : 0); c.set(f.color).toArray(col, col.length); }
  g.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 4)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(col), 3)); g.instanceCount = list.length;
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: K.U.time, hero: K.U.hero }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 home, kind; attribute vec3 tint; uniform float uTime; uniform vec3 hero; varying vec2 vUv; varying vec3 vC; varying float vB, vL;
      vec3 where(float t){ float a = t * mix(.55, .32, kind.w) + home.w, r = kind.x; return home.xyz + vec3(sin(a) * r + sin(a * 2.7) * r * .3, sin(a * 1.9 + home.w) * r * mix(.35, .1, kind.w) + sin(t * 3. + home.w) * .12 * (1. - kind.w), cos(a * .83) * r + cos(a * 2.1) * r * .25); }
      void main(){ float t = uTime; vec3 p = where(t), q = where(t + .08), f = normalize(q - p); vec3 shy = p - hero; float d = length(shy); p += shy / max(d, .01) * smoothstep(3., .5, d) * 2. * (1. - kind.w);
        f.y *= .4; f = normalize(f); vec3 r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); float beat = kind.w > .5 ? sin(t * kind.z + home.w) * (.35 + .35 * step(.2, sin(t * .7 + home.w))) + .12 : sin(t * kind.z + home.w * 7.) * 1.05 + .35;
        float w = abs(position.x), s = sign(position.x + (position.x == 0. ? 0. : 0.)); vec3 v = r * s * w * cos(beat) + u * w * sin(beat) + f * position.z * mix(.8, .42, kind.w);
        vUv = uv; vC = tint; vB = kind.w; vL = .8 + .3 * sin(beat); gl_Position = projectionMatrix * viewMatrix * vec4(p + v * kind.y, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vC; varying float vB, vL; void main(){ vec2 p = vec2(vUv.x, vUv.y); vec3 c;
      if (vB > .5) { float w = .46 * (1. - p.x * .92) * (1. - .2 * p.x), mid = .5 + sin(p.x * 2.6) * .22; float body = step(p.x, .07) * step(.1, p.y) * step(p.y, .98); if (abs(p.y - mid) > w * .55 && body < .5) discard; c = mix(vC, vC * .35, smoothstep(.6, 1., p.x)); }
      else { float up = length((p - vec2(.48, .68)) * vec2(1., 1.45)) - .43, lo = length((p - vec2(.36, .28)) * vec2(1.05, 1.25)) - .31, d = min(up, lo); if (d > 0.) discard; float edge = smoothstep(-.09, -.03, d); c = mix(vC, vC * 1.2 + .03, smoothstep(.5, .1, length(p - vec2(.2, .5)))); c = mix(c, vec3(.05, .02, .04), edge); c = mix(c, vec3(1.), smoothstep(.045, .03, length(p - vec2(.74, .8)))); if (p.x < .045) c = vec3(.05, .03, .02); }
      gl_FragColor = vec4(c * c * vL * 1.15, 1.); ${END} }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); return mesh;
}
function petals(scene, n) { // blossom and seeds drifting on the air around the Guardian
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: K.U.time, hero: K.U.hero }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 hero; varying vec2 p; varying float k; void main(){ float t = uTime; vec3 b = vec3(38., 20., 38.), q = seed.xyz * b + vec3(t * .7 + sin(t * .8 + seed.w * 40.) * .8, -t * (.35 + seed.w * .5), sin(t * .6 + seed.x * 30.) * .9);
      vec3 o = hero + vec3(0., 5., 0.); q = o + mod(q - o + b * .5, b) - b * .5; float r = t * (1. + seed.w * 2.) + seed.y * 40.; vec3 x = vec3(cos(r), sin(r) * .6, sin(r * .7)), y = normalize(cross(x, vec3(.3, 1., sin(r * .5))));
      p = position.xy; k = seed.w; gl_Position = projectionMatrix * viewMatrix * vec4(q + (x * position.x * .6 + y * position.y) * (.045 + seed.z * .05), 1.); }`,
    fragmentShader: `varying vec2 p; varying float k; void main(){ if (length(vec2(p.x * (1.25 + p.y * .35), p.y)) > .95) discard; vec3 c = k < .4 ? vec3(1., .42, .62) : k < .7 ? vec3(1., .68, .74) : k < .88 ? vec3(1., .72, .22) : vec3(.82, .5, 1.); gl_FragColor = vec4(c * (.75 + .3 * p.y), 1.); ${END} }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); return mesh;
}
function shafts(scene) { // daylight falling through the holes in the roof
  const d = K.sunDir.clone().negate(), parts = [];
  for (const [x, z, r] of L.HOLES) { const top = new THREE.Vector3(x, L.roof(x, z) + 2, z), len = (top.y - 1) / -d.y, g = new THREE.CylinderGeometry(r * 0.72, r * 0.8, len, 28, 1, true); g.translate(0, -len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d)); g.translate(top.x, top.y, top.z); parts.push(g); }
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: K.U.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n, v, w; varying float y; void main(){ y = uv.y; w = position; vec4 q = modelViewMatrix * vec4(position, 1.); v = normalize(-q.xyz); n = normalMatrix * normal; gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 n, v, w; varying float y; uniform float uTime; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.6), a = atan(w.x, w.z); float ray = .72 + .28 * sin(w.x * 1.7 - w.z * 1.3 + uTime * .15) * sin(w.z * .9 + w.x * .4); gl_FragColor = vec4(vec3(1., .86, .6) * f * ray * mix(.05, .2, y) * smoothstep(0., .18, y), 1.); }` }); // added on top as it is
  const mesh = new THREE.Mesh(THREE.mergeGeometries(parts), m); mesh.renderOrder = 5; scene.add(mesh); return mesh;
}
function lanterns(scene, n) { // honey lanterns: soft glowing bells with trailing threads
  const bell = new THREE.LatheGeometry([[0, 0.62], [0.2, 0.6], [0.42, 0.46], [0.56, 0.22], [0.6, 0], [0.52, -0.06], [0.36, 0.06], [0, 0.18]].map(p => new THREE.Vector2(...p)), 24), threads = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 0.18 + (i % 3) * 0.13, l = 0.9 + (i * 7 % 5) * 0.22, t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map(j => new THREE.Vector3(Math.cos(a) * r + Math.sin(j * 1.7 + i) * 0.06, 0.05 - j * l / 4, Math.sin(a) * r + Math.cos(j * 1.4 + i) * 0.06))), 10, 0.014, 4); threads.push(t); }
  const g = THREE.mergeGeometries([bell, ...threads]), colors = [0xffa62b, 0xff6f91, 0xffc94a, 0xb57bff, 0x59e0d8];
  const m = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.86, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.75 });
  m.onBeforeCompile = s => { s.uniforms.uTime = K.U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = uTime * 2. + instanceMatrix[3].x; transformed.xz *= 1. + sin(ph) * .09 * step(-.1, position.y); transformed.x += sin(ph * .8 + position.y * 3.) * .13 * max(0., -position.y); transformed.z += cos(ph * .7 + position.y * 2.6) * .13 * max(0., -position.y);'); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;'); };
  const im = new THREE.InstancedMesh(g, m, n), D = new THREE.Object3D(), list = []; im.frustumCulled = false; scene.add(im);
  for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.6) / n) * 0.7, x = L.CX + Math.cos(a) * r * L.RX, z = L.CZ + Math.sin(a) * r * L.RZ; list.push({ x, z, y: Math.max(L.ground(x, z) + 8, lerp(11, 24, rnd())), t: rnd() * 20, s: mix(0.9, 2) }); im.setColorAt(i, new THREE.Color(colors[i % 5])); }
  return t => { list.forEach((l, i) => { D.position.set(l.x + Math.sin(t * 0.13 + l.t) * 3, l.y + Math.sin(t * 0.5 + l.t) * 1.1, l.z + Math.cos(t * 0.11 + l.t) * 3); D.rotation.set(Math.sin(t * 0.4 + l.t) * 0.12, l.t, 0); D.scale.setScalar(l.s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }); im.instanceMatrix.needsUpdate = true; };
}
export function wake(scene, phone) {
  const list = [], wings = [0xff7a1a, 0xffc21a, 0xff4f8b, 0x35c3e8, 0xb45cff, 0xffffff, 0xff5a3c];
  for (let i = 0; i < (phone ? 46 : 90); i++) { const p = L.spot(mix(2, L.length - 8), mix(-9, 9)); list.push({ x: p.x, y: L.ground(p.x, p.z) + mix(1, 4.5), z: p.z, roam: mix(1, 3.4), size: mix(0.18, 0.34), color: wings[i % 7], flap: mix(14, 22) }); }
  for (let i = 0; i < (phone ? 14 : 26); i++) list.push({ x: mix(-8, 10), y: mix(15, 23), z: mix(-32, 18), roam: mix(8, 15), size: mix(0.5, 0.85), color: [0xffffff, 0xff8a4a, 0xffd23f, 0xff6fa0][i % 4], flap: mix(7, 10), bird: true });
  flyers(scene, list); petals(scene, phone ? 150 : 380); const beams = shafts(scene), swim = lanterns(scene, phone ? 8 : 14);
  return { beams, tick: swim };
}
