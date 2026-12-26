// The far world, painted by the graphics chip in one pass: sky, drifting clouds, three hill layers whose leaves move in the wind, mist, cloud shadows and sunbeams.
// If the device has no WebGL2 the View paints a simpler, still picture instead.
const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform vec2 size, sun; uniform float t, cam, rise; uniform sampler2D noise, l0, l1, l2; uniform vec4 lay[3]; // left edge, top, width, height
uniform vec3 top, mid, low, glow; uniform vec4 mood; // mist, sunbeams, clouds, warmth
float n(vec2 q){ return texture(noise, q).r; }
float cloud(vec2 q){ return n(q) * .55 + n(q * 2.3 + .31) * .28 + n(q * 5.1 + .73) * .17; }
vec4 layer(sampler2D s, vec4 b, vec2 q, float sway){
  vec2 u = vec2((q.x - b.x) / b.z, (q.y - b.y) / b.w); if (u.y < 0.) return vec4(0.); u.y = min(u.y, .995);
  vec4 m = textureLod(s, u, 4.); float green = smoothstep(.02, .16, m.g - max(m.r, m.b)), gust = .55 + .9 * n(vec2(q.x * .0006 - t * .035, .37));
  vec2 d = vec2(sin(t * 1.5 + q.x * .021) + .6 * sin(t * 3.9 + q.x * .083 + q.y * .06), .5 * sin(t * 3.1 + q.x * .07 - q.y * .05)) * green * gust * sway;
  return texture(s, u + d / b.zw);
}
void main(){
  vec2 q = vec2(v.x, 1. - v.y) * size; float h = q.y / size.y; vec2 s = q - sun; float r = length(s);
  vec3 c = mix(top, mid, smoothstep(0., .48, h)); c = mix(c, low, smoothstep(.34, .78, h));
  vec2 w = vec2(q.x + cam * .05, q.y + rise * .2) / 1500.; w.y *= 1.9; w.x += t * .004; float d = cloud(w), lit = cloud(w + vec2(.018, -.03)), cover = smoothstep(.56 - mood.z, .74 - mood.z * .7, d + .10 * smoothstep(.5, .0, abs(h - .24)) - .28 * smoothstep(.42, .75, h));
  vec3 puff = mix(vec3(.80, .88, .98), vec3(1., .995, .97), smoothstep(-.05, .10, d - lit + .035)); c = mix(c, puff, cover * .95);
  c += glow * (.40 * exp(-r / 130.) + .10 * exp(-r / 420.)) + vec3(1., .98, .9) * smoothstep(46., 34., r) * .8;
  float dim = 0.; c = min(c, vec3(1.)); vec3 fog = mix(low, glow, .25 + mood.w * .3);
  for (int i = 0; i < 3; i++) {
    float z = float(i); vec4 a = i == 0 ? layer(l0, lay[0], q, 1.1) : i == 1 ? layer(l1, lay[1], q, 2.4) : layer(l2, lay[2], q, 4.2); float y = (q.y - lay[i].y) / lay[i].w, x = q.x - lay[i].x;
    float shade = smoothstep(.46, .62, n(vec2(x / 2600. + t * .008, y * .22 + z * .3))); vec3 g = a.rgb * mix(.99, .66, shade * .9); g += a.rgb * glow * exp(-r / 480.) * .16; g = mix(g, g * vec3(1.06, 1., .90), mood.w);
    float veil = mood.x * (1. - z * .24) * smoothstep(.12, .95, y) * (.35 + .9 * n(vec2(x / 1500. - t * .006 * (z + 1.), y * .5 + z * .37))); g = mix(g, fog * a.a, clamp(veil + smoothstep(.93, 1.02, y) * (i == 2 ? .75 : 0.), 0., .94));
    c = c * (1. - a.a) + g; dim = max(dim, a.a * (.25 + z * .2));
  }
  float an = atan(s.x, s.y + 60.), ray = n(vec2(an * .55 + t * .004, .13)) * n(vec2(an * 1.7 - t * .007, .71)); ray = smoothstep(.20, .42, ray) * smoothstep(1250., 120., r) * smoothstep(-30., 160., s.y);
  c += glow * ray * mood.y * .62 * (1. - dim * .4); vec2 e = v - .5; c *= 1. - dot(e, e) * .22; o = vec4(c, 1.);
}`;
export const MOOD = { sidr: [0.30, 0.42, 0.05, 0.25], litchi: [0.34, 0.40, 0.02, 0.45], wild: [0.72, 0.62, 0.04, 0.15], amla: [0.42, 0.34, 0.10, 0.05], nuts: [0.56, 0.44, 0.06, 0.1], puttu: [0.50, 0.58, 0.04, 0.85] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export class Backdrop {
  constructor(under) {
    const cv = this.cv = document.createElement('canvas'), g = this.g = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); this.ok = false; if (!g) return;
    const make = (k, s) => { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); return q; }, p = g.createProgram(); g.attachShader(p, make(g.VERTEX_SHADER, VERT)); g.attachShader(p, make(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return;
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (o, k) => o[k] ||= g.getUniformLocation(p, k) }); this.tex = []; this.id = null; ['noise', 'l0', 'l1', 'l2'].forEach((n, i) => g.uniform1i(this.u[n], i)); this.grain(); this.ok = true;
    cv.id = 'far'; cv.setAttribute('aria-hidden', 'true'); under.before(cv); cv.addEventListener('webglcontextlost', () => { this.ok = false; cv.remove(); });
  }
  grain() { // soft noise that repeats without a seam
    const N = 256, a = new Float32Array(N * N); let amp = 1; for (let f = 4; f <= 32; f *= 2, amp *= 0.5) { const s = Array.from({ length: f * f }, () => Math.random()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0, p = u - i, q = v - j, e = p * p * (3 - 2 * p), k = q * q * (3 - 2 * q), at = (m, n) => s[(n % f) * f + m % f]; a[y * N + x] += amp * ((at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - k) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * k); } }
    let lo = 9, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const b = new Uint8Array(N * N); a.forEach((v, i) => { b[i] = (v - lo) / (hi - lo) * 255; }); const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, N, N, 0, g.RED, g.UNSIGNED_BYTE, b); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  }
  enter(id, images, th) {
    if (!this.ok || this.id === id) return; const g = this.g; this.id = id; this.tex.forEach(x => g.deleteTexture(x)); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.tex = images.map((im, i) => { const x = g.createTexture(); g.activeTexture(g.TEXTURE1 + i); g.bindTexture(g.TEXTURE_2D, x); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return x; });
    ['top', 'mid', 'low'].forEach((k, i) => g.uniform3fv(this.u[k], rgb(th.sky[i]))); g.uniform3fv(this.u.glow, th.sun.split(',').map(v => v / 255)); g.uniform4fv(this.u.mood, MOOD[id]);
  }
  draw(w, h, W, H, t, cam, rise, sun, layers) {
    const g = this.g, c = this.cv; w = Math.round(w); h = Math.round(h); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.viewport(0, 0, w, h); const u = this.u; g.uniform2f(u.size, W, H); g.uniform2f(u.sun, ...sun); g.uniform1f(u.t, t); g.uniform1f(u.cam, cam); g.uniform1f(u.rise, rise); g.uniform4fv(u['lay[0]'], layers.flat()); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
