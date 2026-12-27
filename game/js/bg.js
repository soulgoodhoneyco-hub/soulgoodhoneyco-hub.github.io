// The far world, painted by the graphics chip in one pass: sky, drifting clouds, five steady layers of land, mist, cloud shadows and sunbeams.
// If the device has no WebGL2 the View paints a simpler, still picture instead.
export const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform vec2 size, sun; uniform float t, cam, rise, sea, wet, px, fine; uniform sampler2D noise, l0, l1, l2, l3, l4; uniform vec4 lay[5]; // left edge, top, width, height
uniform vec3 top, mid, low, glow; uniform vec4 mood; // mist, sunbeams, clouds, warmth
float n(vec2 q){ return texture(noise, q).r; }
float cloud(vec2 q){ float d = n(q) * .55 + n(q * 2.3 + .31) * .28 + n(q * 5.1 + .73) * .17; if (fine > 0.) d += (n(q * 11.7 + .17) - .5) * .13 + (n(q * 25.3 + .57) - .5) * .07; return d; } // fine: wisps at the edges, for the cinematic picture
vec4 layer(sampler2D s, vec4 b, vec2 q, float soft){ // the hills hold still; soft: the further ones are a little out of focus
  vec2 u = vec2((q.x - b.x) / b.z, (q.y - b.y) / b.w); if (u.y < 0.) return vec4(0.); u.y = min(u.y, .995); float k = px * exp2(soft);
  return textureGrad(s, u, vec2(k / b.z, 0.), vec2(0., k / b.w)); // the step size is given, because phones guess it wrongly along the top edge and draw a line there
}
// One layer of land: cloud shadow, a glow near the sun, and mist that thins as the layer comes nearer (z). Empty sky costs a single look-up.
void land(sampler2D s, vec4 b, vec2 q, float r, float soft, float z, float far, float foot, vec3 fog, inout vec3 c, inout float dim){
  vec4 a = layer(s, b, q, soft); if (a.a < .004) return; float y = (q.y - b.y) / b.w, x = q.x - b.x;
  float shade = smoothstep(.46, .62, n(vec2(x / 2600. + t * .002, y * .22 + z * .3))); vec3 g = a.rgb * mix(.99, .66, shade * .9); g += a.rgb * glow * exp(-r / 480.) * .05; g = mix(g, g * vec3(1.06, 1., .90), mood.w);
  float veil = mood.x * (1. - z * .24) * smoothstep(.12, .95, y) * (.35 + .9 * n(vec2(x / 1500., y * .5 + z * .37))); g = mix(g, fog * a.a, clamp(veil + smoothstep(.93, 1.02, y) * foot, 0., .94)); g = mix(g, fog * a.a, far);
  c = c * (1. - a.a) + g; dim = max(dim, a.a * (.25 + z * .2));
}
void main(){
  vec2 q = vec2(v.x, 1. - v.y) * size; float h = q.y / size.y; vec2 s = q - sun; float r = length(s);
  vec3 c = mix(top, mid, smoothstep(0., .48, h)); c = mix(c, low, smoothstep(.34, .78, h));
  vec2 w = vec2(q.x + cam * .05, q.y + rise * .2) / 1500.; w.y *= 1.9; w.x += t * .004; float d = cloud(w), lit = cloud(w + vec2(.018, -.03)), cover = smoothstep(.66 - mood.z, .82 - mood.z * .7, d + .10 * smoothstep(.5, .0, abs(h - .24)) - .28 * smoothstep(.42, .75, h));
  vec3 puff = mix(vec3(.80, .88, .98), vec3(1., .995, .97), smoothstep(-.05, .10, d - lit + .035)); if (fine > 0.) { float deep = cloud(w + vec2(.05, -.08)); puff = mix(vec3(.74, .80, .90), puff, smoothstep(.10, -.16, deep - .52 + (d - lit) * -.6)); } c = mix(c, puff, cover * .95);
  float bank = sea - min(size.y, 720.) * (-.02 + .42 * smoothstep(.25, .85, n(vec2(w.x * .75 + .2, .52))) + .10 * n(vec2(w.x * 2.4, .18))), e = cloud(w * vec2(2.6, 1.5) + vec2(0., .2)) - .5, el = cloud(w * vec2(2.6, 1.5) + vec2(.03, .165)) - .5, heap = smoothstep(-6., 26., q.y - bank + e * 150.); // towering clouds standing on the horizon
  vec3 pile = mix(vec3(.70, .85, .97), vec3(1., .995, .97), smoothstep(-.09, .11, e - el + .02 + (sea - q.y) / size.y * .12)); if (fine > 0.) { float deep = cloud(w * vec2(2.6, 1.5) + vec2(.08, .10)) - .5; pile *= mix(vec3(1.), vec3(.80, .85, .93), smoothstep(-.04, .16, deep) * .8); } c = mix(c, mix(pile, mix(low, vec3(.80, .88, .92), step(.9, wet)), smoothstep(-130., 0., q.y - sea) * .75), heap * .96 * step(.3, wet));
  if (q.y > sea && wet > .9) { // the sea: turquoise far off, deeper blue near, with glints that crawl
    float z = (q.y - sea) / (size.y * .5), f = 1. / (z + .035), x = (q.x + cam * .03 - size.x * .5) * f / 900.; c = mix(vec3(.30, .78, .80), vec3(.04, .36, .68), smoothstep(0., .42, z));
    float g1 = n(vec2(x * .22 + t * .006, f * .11 + t * .010)), g2 = n(vec2(x * .5 - t * .010, f * .23 - t * .016)); c += vec3(.40, .48, .48) * smoothstep(.54, .72, g1 * .6 + g2 * .5) * .55; c -= vec3(.05, .10, .06) * smoothstep(.5, .3, g1);
    float path = exp(-abs(q.x - sun.x) / 130.); c += glow * path * smoothstep(.45, .7, g2) * .22; c = mix(vec3(.86, .92, .94), c, smoothstep(0., .02, z));
  }
  c += glow * (.15 * exp(-r / 130.) + .04 * exp(-r / 420.)) + vec3(1., .99, .96) * smoothstep(46., 16., r) * .55 * step(q.y, sea);
  float dim = 0.; c = min(c, vec3(1.)); vec3 fog = mix(low, glow, .10 + mood.w * .2);
  land(l0, lay[0], q, r, 1., -.6, .06, 0., fog, c, dim); land(l1, lay[1], q, r, 1.3, 0., .10, 0., fog, c, dim); land(l2, lay[2], q, r, .7, 1., .04, 0., fog, c, dim); land(l3, lay[3], q, r, .5, 1.5, .03, .4, fog, c, dim); land(l4, lay[4], q, r, 0., 2., 0., .75, fog, c, dim);
  float an = atan(s.x, s.y + 60.), ray = n(vec2(an * .55 + t * .004, .13)) * n(vec2(an * 1.7 - t * .007, .71)); ray = smoothstep(.20, .42, ray) * smoothstep(1250., 120., r) * smoothstep(-30., 160., s.y);
  c += glow * ray * mood.y * .45 * (1. - dim * .4); vec2 rim = v - .5; c *= 1. - dot(rim, rim) * .22; o = vec4(c, 1.);
}`;
export const MOOD = { sidr: [0.24, 0.12, -0.02, 0.05], litchi: [0.24, 0.12, 0.01, 0], wild: [0.72, 0.55, -0.1, 0], amla: [0.30, 0.10, 0.05, 0], puttu: [0.24, 0.12, 0.05, 0.05], temple: [0.55, 0.30, 0.06, 0] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export class Backdrop {
  constructor(under) {
    const cv = this.cv = document.createElement('canvas'), g = this.g = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); this.ok = false; if (!g) return;
    const make = (k, s) => { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); return q; }, p = g.createProgram(); g.attachShader(p, make(g.VERTEX_SHADER, VERT)); g.attachShader(p, make(g.FRAGMENT_SHADER, FRAG)); g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); this.p = p; if (!g.getProgramParameter(p, g.LINK_STATUS)) return;
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (o, k) => o[k] ||= g.getUniformLocation(p, k) }); this.tex = []; this.id = null; ['noise', 'l0', 'l1', 'l2', 'l3', 'l4'].forEach((n, i) => g.uniform1i(this.u[n], i)); this.grain(); this.ok = true;
    cv.id = 'far'; cv.setAttribute('aria-hidden', 'true'); under.before(cv); cv.addEventListener('webglcontextlost', () => { this.ok = false; cv.remove(); });
  }
  grain() { // soft noise that repeats without a seam
    const N = 256, a = new Float32Array(N * N); let amp = 1; for (let f = 4; f <= 32; f *= 2, amp *= 0.5) { const s = Array.from({ length: f * f }, () => Math.random()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0, p = u - i, q = v - j, e = p * p * (3 - 2 * p), k = q * q * (3 - 2 * q), at = (m, n) => s[(n % f) * f + m % f]; a[y * N + x] += amp * ((at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - k) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * k); } }
    let lo = 9, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const b = new Uint8Array(N * N); a.forEach((v, i) => { b[i] = (v - lo) / (hi - lo) * 255; }); const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, N, N, 0, g.RED, g.UNSIGNED_BYTE, b); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  }
  enter(id, images, th) {
    if (!this.ok || this.id === id) return; const g = this.g; this.id = id; g.useProgram(this.p); this.tex.forEach(x => g.deleteTexture(x)); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.tex = images.map((im, i) => { const x = g.createTexture(); g.activeTexture(g.TEXTURE1 + i); g.bindTexture(g.TEXTURE_2D, x); if (im) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return x; });
    ['top', 'mid', 'low'].forEach((k, i) => g.uniform3fv(this.u[k], rgb(th.sky[i]))); g.uniform3fv(this.u.glow, th.sun.split(',').map(v => v / 255)); g.uniform4fv(this.u.mood, MOOD[id]); g.uniform1f(this.u.wet, th.wet);
  }
  draw(w, h, W, H, t, cam, rise, sea, sun, layers, film) { // film: paint into the cinematic picture's own store instead of onto the screen
    const g = this.g, c = this.cv; w = Math.round(w); h = Math.round(h); if (film) film.store('far', w, h); else { g.bindFramebuffer(g.FRAMEBUFFER, null); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } } g.useProgram(this.p); g.viewport(0, 0, w, h); const u = this.u; g.uniform2f(u.size, W, H); g.uniform1f(u.px, W / w); g.uniform2f(u.sun, ...sun); g.uniform1f(u.t, t); g.uniform1f(u.fine, film ? 1 : 0); g.uniform1f(u.cam, cam); g.uniform1f(u.rise, rise); g.uniform1f(u.sea, sea); g.uniform4fv(u['lay[0]'], layers.flat()); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
