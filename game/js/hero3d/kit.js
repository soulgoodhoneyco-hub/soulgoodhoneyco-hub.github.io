// Loads the pictures and the shape of the 3D Guardian.
import * as THREE from '../../vendor/three.min.js';

const base = new URL('../../img/3d/', import.meta.url).href;
export const U = { time: { value: 0 } };
export const models = {};
export const manager = new THREE.LoadingManager();
const images = new THREE.TextureLoader(manager), cache = {};
export function tex(name, color = false, tile = true) {
  if (cache[name]) return cache[name];
  const t = images.load(base + name + '.webp'); if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; return cache[name] = t;
}
export const leafTex = name => { const t = tex(name, true, false); t.flipY = false; return t; };

const get = async name => { const r = await fetch(base + name); if (!r.ok) throw new Error(name); return r; };
export async function loadModel() {
  const [m, bin] = await Promise.all([get('guardian.json').then(r => r.json()), get('guardian.bin').then(r => r.arrayBuffer())]);
  const g = new THREE.BufferGeometry(), un = (off, n, lo, hi) => { const q = new Uint16Array(bin, off, m.v * n), o = new Float32Array(m.v * n); for (let i = 0; i < o.length; i++) o[i] = lo[i % n] + q[i] / 65535 * (hi[i % n] - lo[i % n]); return o; };
  g.setAttribute('position', new THREE.BufferAttribute(un(m.p, 3, m.lo, m.hi), 3)); g.setAttribute('uv', new THREE.BufferAttribute(un(m.u, 2, m.ul, m.uh), 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, m.n, m.v * 3).slice(), 3, true));
  g.setIndex(new THREE.BufferAttribute(m.w ? new Uint32Array(bin, m.i, m.t).slice() : new Uint16Array(bin, m.i, m.t).slice(), 1));
  if (m.j !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bin, m.j, m.v * 4).slice(), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bin, m.k, m.v * 4).slice(), 4, true)); }
  models.guardian = g;
}
