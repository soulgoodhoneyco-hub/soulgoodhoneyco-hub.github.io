// Surfaces, sky, water, plants and stonework.
import * as THREE from '../vendor/three.min.js';
import * as L from './land.js';

const { clamp, lerp } = THREE.MathUtils;
export const U = { time: { value: 0 }, hero: { value: new THREE.Vector3() }, dark: { value: 0 } };
const base = new URL('../assets/', import.meta.url).href;
const manager = new THREE.LoadingManager(); let total = 1, loaded = 0;
export const progress = { on: null };
manager.onProgress = (u, a, b) => { loaded = a; total = b; progress.on?.(loaded / total); };
const images = new THREE.TextureLoader(manager), cache = {};
let sharp = 4; export const setSharp = n => { sharp = n; };
export function tex(name, color = false, tile = true) {
  if (cache[name]) return cache[name];
  const t = images.load(base + name + '.webp'); if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sharp; if (color) t.colorSpace = THREE.SRGBColorSpace; return cache[name] = t;
}
export const leafTex = name => { const t = tex(name, true, false); t.flipY = false; return t; };

// ---------------------------------------------------------------- packed models
export const models = {};
export async function loadModels() {
  const [meta, bin] = await Promise.all([fetch(base + 'pack.json').then(r => r.json()), fetch(base + 'pack.bin').then(r => r.arrayBuffer())]);
  for (const [name, m] of Object.entries(meta)) {
    const g = new THREE.BufferGeometry(), un = (off, n, lo, hi) => { const q = new Uint16Array(bin, off, m.v * n), o = new Float32Array(m.v * n); for (let i = 0; i < o.length; i++) o[i] = lo[i % n] + q[i] / 65535 * (hi[i % n] - lo[i % n]); return o; };
    g.setAttribute('position', new THREE.BufferAttribute(un(m.p, 3, m.lo, m.hi), 3)); g.setAttribute('uv', new THREE.BufferAttribute(un(m.u, 2, m.ul, m.uh), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, m.n, m.v * 3).slice(), 3, true));
    g.setIndex(new THREE.BufferAttribute(m.w ? new Uint32Array(bin, m.i, m.t).slice() : new Uint16Array(bin, m.i, m.t).slice(), 1));
    if (m.j !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bin, m.j, m.v * 4).slice(), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bin, m.k, m.v * 4).slice(), 4, true)); }
    models[name] = g;
  }
}
const flat = t => { t.flipY = false; return t; };
export const scan = (name, o = {}) => new THREE.MeshStandardMaterial({ map: flat(tex(name + '_c', true)), normalMap: flat(tex(name + '_n')), roughness: 0.9, ...o });

// ---------------------------------------------------------------- world-mapped surfaces
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
function worldMapped(mat, uniforms, head, body, skinny = '') {
  mat.customProgramCacheKey = () => body; // each surface needs its own shader
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms, { uTime: U.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 wP; varying vec3 wN;\n${skinny ? 'attribute float aPath; varying float vPath;' : ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        wP = (modelMatrix * wq).xyz; wN = normalize(mat3(modelMatrix) * wn); ${skinny ? 'vPath = aPath;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP; varying vec3 wN; uniform float uTime; ${skinny ? 'varying float vPath;' : ''}\n${NOISE}\n${head}\nvec3 gN; float gR;`)
      .replace('#include <map_fragment>', body).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);');
  };
  return mat;
}
const TOP = `vec3 topN(sampler2D t, vec2 uv, vec3 n, float k){ vec3 m = texture2D(t, uv).xyz * 2. - 1.; return normalize(vec3(n.x + m.x * k, n.y, n.z - m.y * k)); }
vec3 sideC(sampler2D t, vec3 p, vec3 n, float s){ vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; return texture2D(t, p.zy * s).rgb * w.x + texture2D(t, p.xz * s).rgb * w.y + texture2D(t, p.xy * s).rgb * w.z; }
vec3 sideN(sampler2D t, vec3 p, vec3 n, float s, float k){ vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; vec3 a = texture2D(t, p.zy * s).xyz * 2. - 1., b = texture2D(t, p.xz * s).xyz * 2. - 1., c = texture2D(t, p.xy * s).xyz * 2. - 1.;
  return normalize(n + k * (vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., -b.y) * w.y + vec3(c.x, c.y, 0.) * w.z)); }`;
const T = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));

export const terrainMaterial = () => worldMapped(new THREE.MeshStandardMaterial(), T({ gC: tex('grass_c', true), gT: tex('grass_n'), pC: tex('path_c', true), pT: tex('path_n'), rC: tex('rock_c', true), rT: tex('rock_n'), sC: tex('sand_c', true) }),
  `uniform sampler2D gC, gT, pC, pT, rC, rT, sC;${TOP}`, `
  vec3 n0 = normalize(wN); float mac = vn(wP.xz * .045), mid = vn(wP.xz * .35);
  float rock = smoothstep(.80, .62, n0.y + (mid - .5) * .16) , path = smoothstep(.25, .62, vPath + (mid - .5) * .35), sand = smoothstep(1.5, .5, wP.y + (mid - .5) * .8);
  float high = smoothstep(26., 44., wP.y + mid * 10.); rock = max(rock, high * .75);
  vec3 c = texture2D(gC, wP.xz * .2).rgb; c = mix(c, texture2D(gC, wP.zx * .047 + .3).rgb, .4); c *= mix(vec3(.62, .86, .42), vec3(1.16, 1.2, .62), mac) * 1.12;
  c = mix(c, texture2D(pC, wP.xz * .24).rgb * vec3(1.12, 1., .86), path); c = mix(c, texture2D(sC, wP.xz * .2).rgb * vec3(1.15, 1.04, .84), sand * (1. - path * .5));
  gN = normalize(mix(topN(gT, wP.xz * .2, n0, .9), topN(pT, wP.xz * .24, n0, 1.1), max(path, sand)));
  if (rock > .01) { c = mix(c, sideC(rC, wP, n0, .11) * mix(vec3(1.05, .95, .8), vec3(.95, 1., .98), mac), rock); gN = normalize(mix(gN, sideN(rT, wP, n0, .11, 1.3), rock)); }
  float wet = smoothstep(.55, .1, wP.y); c *= 1. - wet * .45; gR = mix(.95, .35, wet);
  diffuseColor.rgb = c;`, 'path');

export const caveMaterial = () => worldMapped(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), T({ rC: tex('cave_c', true), rT: tex('cave_n'), pC: tex('path_c', true), pT: tex('path_n') }),
  `uniform sampler2D rC, rT, pC, pT;${TOP}`, `
  vec3 n0 = normalize(wN); if (!gl_FrontFacing) n0 = -n0;
  float path = vPath * smoothstep(.5, .85, n0.y), mid = vn(wP.xz * .4 + wP.y * .3);
  vec3 c = sideC(rC, wP, n0, .17) * mix(vec3(.75, .72, .8), vec3(1.25, 1.02, .8), vn(wP.xz * .12 + wP.y * .1)); gN = sideN(rT, wP, n0, .17, 1.4);
  c = mix(c, texture2D(pC, wP.xz * .24).rgb, path); gN = normalize(mix(gN, topN(pT, wP.xz * .24, n0, 1.1), path));
  float wv = vn(wP.xy * .7) * .5; vec2 runs = vec2(vn(vec2(wP.z * 1.5 + wv, wP.y * .13)), vn(vec2(wP.x * 1.5 + wv + 31., wP.y * .13))); float run = mix(runs.y, runs.x, smoothstep(.35, .65, abs(n0.x) / (abs(n0.x) + abs(n0.z) + .001))); // honey seeping down the walls
  float seam = smoothstep(.72, .80, run) * (1. - path) * smoothstep(.42, .62, vn(wP.zx * .11 + wP.y * .06)) * smoothstep(.75, .45, abs(n0.y));
  gR = mix(.82, .18, max(seam, smoothstep(.6, .9, mid) * .5)); c = mix(c, vec3(.75, .3, .02), seam * .85); totalEmissiveRadiance += vec3(1., .33, .02) * seam * .35;
  diffuseColor.rgb = c;`, 'path');

export const stoneMaterial = (tint = 0xffffff, scale = 0.3) => worldMapped(new THREE.MeshStandardMaterial({ color: tint }), T({ rC: tex('stone_c', true), rT: tex('stone_n'), uS: scale }),
  `uniform sampler2D rC, rT; uniform float uS;${TOP}`, `
  vec3 n0 = normalize(wN); vec3 c = sideC(rC, wP, n0, uS); gN = sideN(rT, wP, n0, uS, 1.2);
  float moss = smoothstep(.55, .85, n0.y) * smoothstep(.5, .8, vn(wP.xz * 1.7) * .55 + vn(wP.xz * 5.) * .45); c = mix(c, vec3(.2, .3, .06) * (.25 + dot(c, vec3(1.3))), moss * .8);
  float drip = smoothstep(.62, .8, vn(vec2(wP.x * 1.3 + wP.z * 1.3, wP.y * .18))); c *= 1. - drip * .35;
  gR = .9; diffuseColor.rgb *= c * 1.15;`);

// ---------------------------------------------------------------- sky and light
export const sunDir = new THREE.Vector3();
export function sky(scene, renderer) {
  // The photographed sky is turned so its sun sits ahead and to the right of the first meadow.
  const turn = 0.52, az = (0.6 - 0.5) * Math.PI * 2 + turn, el = 0.75; sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  const map = tex('sky', true, false); map.wrapS = THREE.RepeatWrapping; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 24), new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sun: { value: sunDir }, turn: { value: turn }, fog: { value: new THREE.Color() }, dark: U.dark }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec3 sun, fog; uniform float turn, dark; void main(){ vec3 n = normalize(d); float az = atan(n.x, n.z) - turn, v = acos(clamp(n.y, -1., 1.)) / 3.14159265;
      vec2 uv = vec2(fract(az / 6.2831853 + .5), 1. - min(v * 1024. / 600., .84)); vec3 c = textureLod(map, uv, 0.).rgb; c = mix(c, fog, smoothstep(.10, -.02, n.y)); c += vec3(1., .8, .5) * pow(max(dot(n, normalize(sun)), 0.), 90.) * .6;
      gl_FragColor = vec4(c * (1. - dark * .96), 1.); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }`.replace('#include <tone', '\n#include <tone')
  })); m.frustumCulled = false; m.renderOrder = -1; scene.add(m);
  new THREE.HDRLoader(manager).load(base + 'env.hdr', t => { t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(renderer), e = p.fromEquirectangular(t).texture; scene.environment = e; scene.environmentRotation.y = -turn - Math.PI; t.dispose(); p.dispose(); });
  return m;
}
export function sea(scene) {
  const n = tex('ripple'), g = new THREE.PlaneGeometry(900, 900, 1, 1); g.rotateX(-Math.PI / 2); const ht = L.heightTexture(); ht.dispose();
  const depth = new THREE.DataTexture(Uint8Array.from(L.H, h => clamp((h + 7) / 8 * 255, 0, 255)), L.NX, L.NZ, THREE.RedFormat); depth.magFilter = depth.minFilter = THREE.LinearFilter; depth.unpackAlignment = 1; depth.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ color: 0x0b4a5c, roughness: 0.06, metalness: 0.1, transparent: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, nM: { value: n }, dM: { value: depth } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP; uniform float uTime; uniform sampler2D nM, dM;${NOISE}`)
      .replace('#include <map_fragment>', `vec2 duv = vec2((wP.x - ${L.X0.toFixed(1)}) / ${((L.NX - 1) * L.CELL).toFixed(1)}, (wP.z - ${L.Z0.toFixed(1)}) / ${((L.NZ - 1) * L.CELL).toFixed(1)});
        float dep = duv.x < 0. || duv.x > 1. || duv.y < 0. || duv.y > 1. ? 6. : max(0., 6.95 - texture2D(dM, duv).r * 8.); float k = 1. - exp(-dep * .55);
        diffuseColor.rgb = mix(vec3(.13, .46, .42), vec3(.012, .1, .17), k); diffuseColor.a = mix(.35, .97, k);
        float w = sin(dep * 7. - uTime * 1.6 + vn(wP.xz * .6) * 5.) * .5 + .5, foam = smoothstep(.75, .0, dep) * smoothstep(.45, .75, w * .55 + vn(wP.xz * 3. + uTime * .3) * .6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95), foam); diffuseColor.a = max(diffuseColor.a, foam * .9);`)
      .replace('#include <normal_fragment_maps>', `vec3 a = texture2D(nM, wP.xz * .06 + uTime * vec2(.012, .02)).xyz * 2. - 1., b = texture2D(nM, wP.zx * .021 - uTime * vec2(.009, .006)).xyz * 2. - 1., e = texture2D(nM, wP.xz * .23 - uTime * vec2(.03, .01)).xyz * 2. - 1.;
        vec2 q = a.xy * .5 + b.xy * .6 + e.xy * .25; float far = 1. / (1. + length(vViewPosition) * .02); normal = normalize((viewMatrix * vec4(q.x * .5 * far, 1., q.y * .5 * far, 0.)).xyz);`);
  };
  const w = new THREE.Mesh(g, m); w.position.set(0, 0, -160); w.receiveShadow = true; scene.add(w); return w;
}
// Glowing honey: cave lake, slide and drips.
export function honeyMaterial(flow = [0.05, 0.02], glow = 0.5) {
  const m = new THREE.MeshStandardMaterial({ color: 0xc86a08, roughness: 0.2, metalness: 0.05, emissive: 0xff7a10, emissiveIntensity: glow });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, fl: { value: new THREE.Vector2(...flow) }, nM: { value: tex('ripple') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP; uniform float uTime; uniform vec2 fl; uniform sampler2D nM;${NOISE}`)
      .replace('#include <map_fragment>', 'vec2 fp = wP.xz + uTime * fl * 20.; float sw = vn(fp * .55 + vn(fp * .3) * 3.); diffuseColor.rgb = mix(vec3(.26, .065, .002), vec3(.68, .25, .012), sw);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= .1 + pow(sw, 2.5) * 1.1;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= .38;')
      .replace('#include <normal_fragment_maps>', 'vec3 a = texture2D(nM, fp * .07).xyz * 2. - 1., b = texture2D(nM, fp.yx * .16).xyz * 2. - 1.; normal = normalize(normal + (viewMatrix * vec4(a.x + b.x, 0., a.y + b.y, 0.)).xyz * .22);');
  };
  return m;
}

// ---------------------------------------------------------------- grass that follows the Guardian and bends around his feet
export function grass(scene, count, reach) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [], BL = 5;
  for (let b = 0; b < BL; b++) { const a = b / BL * Math.PI * 2 + 0.4, r = 0.1 + (b % 2) * 0.08, h = 0.75 + (b * 37 % 10) / 22, ox = Math.cos(a) * r, oz = Math.sin(a) * r, dx = Math.cos(a + 1.2), dz = Math.sin(a + 1.2), o = pos.length / 3;
    for (const [t, w] of [[0, 1], [0.45, 0.8], [0.8, 0.45], [1, 0]]) { const lean = t * t * 0.34; for (const s of w ? [-1, 1] : [0]) pos.push(ox + Math.cos(a) * lean + dx * s * w * 0.028, t * h, oz + Math.sin(a) * lean + dz * s * w * 0.028); }
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4, o + 4, o + 5, o + 6); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
  const off = new Float32Array(count * 4), side = Math.ceil(Math.sqrt(count)), size = reach * 2;
  for (let i = 0; i < count; i++) { off[i * 4] = ((i % side) + Math.random()) / side * size; off[i * 4 + 1] = (Math.floor(i / side) + Math.random()) / side * size; off[i * 4 + 2] = Math.random(); off[i * 4 + 3] = Math.random(); }
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = count;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, hero: U.hero, hM: { value: L.heightTexture() }, rch: { value: reach } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 off; uniform float uTime, rch; uniform vec3 hero; uniform sampler2D hM; varying float vT; varying vec3 vTint; ${NOISE}
      vec4 cellAt(vec2 p){ vec2 q = clamp((p - vec2(${L.X0.toFixed(1)}, ${L.Z0.toFixed(1)})) / ${L.CELL.toFixed(2)}, vec2(0.), vec2(${L.NX - 1.01}, ${L.NZ - 1.01})); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i);
        vec4 a = texelFetch(hM, i, 0), b = texelFetch(hM, i + ivec2(1, 0), 0), c = texelFetch(hM, i + ivec2(0, 1), 0), d = texelFetch(hM, i + ivec2(1, 1), 0); return f.x + f.y < 1. ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1. - f.x) + (b - d) * (1. - f.y); }`)
      .replace('#include <begin_vertex>', `
      vec2 ctr = hero.xz, p2 = off.xy + floor((ctr - rch - off.xy) / (2. * rch) + 1.) * 2. * rch; vec4 cl = cellAt(p2);
      float edge = smoothstep(rch, rch * .72, length(p2 - ctr)), big = cl.y * edge * step(off.z * .55, cl.y); float a = off.w * 6.283; mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
      vec3 transformed = position; transformed.xz = rot * transformed.xz * 1.5; vT = position.y; float hgt = (.42 + off.z * .5) * big * (.75 + vn(p2 * .12) * .7); transformed.y *= hgt;
      float gust = vn(p2 * .09 + uTime * vec2(.9, .5)) - .35; transformed.xz += vec2(.75, .4) * gust * vT * vT * hgt + sin(uTime * 3.4 + p2.x * 2. + off.w * 9.) * .03 * vT;
      vec2 away = p2 - hero.xz; float push = smoothstep(1.5, .2, length(away)) * step(abs(hero.y - cl.x), 1.4); transformed.xz += normalize(away + .001) * push * .55 * vT; transformed.y *= 1. - push * .72;
      transformed.xz *= step(.02, big); transformed += vec3(p2.x, cl.x - .03, p2.y);
      vTint = mix(vec3(.055, .15, .012), vec3(.17, .25, .03), vn(p2 * .045)) * (.75 + off.z * .5); if (off.w > .95) vTint = vec3(.34, .27, .09);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; varying vec3 vTint;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vTint * mix(.28, 1.25, vT);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz + normal * .35);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTint * vT * .10;');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}

// ---------------------------------------------------------------- scattering scanned plants and rocks, in groups that switch off when far away
const groups = [];
const dummy = new THREE.Object3D(), rnd = (() => { let s = 7; return () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296); })();
export { rnd };
const ZONE = 45;
export function plant(scene, parts, spots, { cast = true, range = 120, up = 1 } = {}) { // parts: [geometry, material][]; spots: {x,y,z,s,ry,size,tilt}
  const by = {}; for (const p of spots) (by[Math.floor(p.s / ZONE)] ||= []).push(p);
  for (const [k, list] of Object.entries(by)) {
    const meshes = parts.map(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, list.length); im.castShadow = cast; im.receiveShadow = true;
      list.forEach((p, i) => { dummy.position.set(p.x, p.y, p.z); dummy.rotation.set((p.tx || 0) * up, p.ry ?? rnd() * 6.3, (p.tz || 0) * up); if (p.sx) dummy.scale.set(p.sx, p.sy, p.sz); else dummy.scale.setScalar(p.size); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      im.computeBoundingSphere(); scene.add(im); return im;
    });
    groups.push({ meshes, s: (Number(k) + 0.5) * ZONE, range, cast });
  }
}
export function cull(s, far = 1, shade = 62) { for (const g of groups) { const d = Math.abs(g.s - s), on = d < g.range * far; for (const m of g.meshes) { m.visible = on; m.castShadow = g.cast && d < shade; } } }
export function leafMaterial(name) {
  const m = new THREE.MeshStandardMaterial({ map: leafTex(name), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.62 });
  m.onBeforeCompile = s => { s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = vec3(instanceMatrix[3]); float sw = sin(uTime * 1.3 + ip.x + position.y * .9) * .035 + sin(uTime * 3.1 + position.x * 3. + position.z * 2. + ip.z) * .022; transformed += vec3(sw, sin(uTime * 2.3 + position.x * 4.) * .015, sw * .6) * smoothstep(.4, 3., position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * vec3(1.15, 1.3, .8);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.05, .07, .01);'); };
  return m;
}
