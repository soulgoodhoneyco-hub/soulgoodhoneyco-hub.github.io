// Ray-traced light. Rays are marched on the graphics chip through the shapes already on screen: toward the sun for shadows, sunlit edges
// and a glow in the sky, and toward glowing things for coloured light. It is drawn as a small, soft layer over the picture.
// Turned off without WebGL2, on slow devices, or from the pause menu.
export const MAX = 10;
// The cinematic picture (film.js) runs this same program, but does the bumps itself at full sharpness, so it sets RELIEF to 0.
export const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
export const FRAG = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D scene; uniform vec2 size, sun, cell; uniform int count; uniform vec4 lamp[${MAX}]; uniform vec3 tint[${MAX}]; // sizes and places in pixels of this layer
const float RELIEF = 1.;
float solid(vec2 p){ if (p.x < 0. || p.y < 0. || p.x > size.x || p.y > size.y) return 0.; return smoothstep(.45, .8, textureLod(scene, p / size, 0.).a); }
float tone(vec2 p){ vec4 m = textureLod(scene, p / size, 0.); return dot(m.rgb, vec3(.3, .55, .15)) / max(m.a, .01); }
void main(){
  vec2 p = v * size; vec2 nm = vec2(0.); float here = solid(p), jit = fract(52.9829189 * fract(dot(floor(p) + cell, vec2(.06711056, .00583715))));
  vec2 to = sun - p; float far = length(to); vec2 dir = to / max(far, 1.), unit = vec2(size.y / 360.);
  // one ray to the sun: leave the thing this pixel belongs to, and see whether something else stands in the way
  float t = 1.5 + jit * 2., step = 2.2, shadow = 0., blocked = 0., n = 0.; bool out_ = here < .5; float reach = min(far, size.y * .62);
  for (int i = 0; i < 26; i++) {
    if (t > reach) break;
    float a = solid(p + dir * t); n += 1.; blocked += a;
    if (!out_) { if (a < .5) out_ = true; else if (t > 46. * unit.y) break; }
    else if (a > .5) { shadow = min(1., shadow + a * (1. - .7 * t / reach) * min(step, 9. * unit.y) / (15. * unit.y)); if (shadow >= 1.) break; } // thin and small things only cast a faint shade
    t += step; step *= 1.09;
  }
  vec3 add = vec3(0.); float dark = 0.;
  if (here > .5) {
    dark = shadow * .52;
    float edge = 1. - solid(p + dir * 3.2 * unit.y), edge2 = 1. - solid(p + dir * 8. * unit.y);
    add += vec3(1., .96, .88) * (edge * .19 + edge2 * .07) * (1. - shadow);
    // one bounce: short rays all round pick up the colour of nearby surfaces, and crowded corners get less sky
    vec3 bounce = vec3(0.); float hits = 0.;
    for (int i = 0; i < 6; i++) { float an = (float(i) + jit) * 1.0472; vec2 u = vec2(cos(an), sin(an)); bool air = false;
      for (int k = 1; k <= 6; k++) { float d = float(k * k) * 1.5 * unit.y + 1.; vec4 m = textureLod(scene, (p + u * d) / size, 0.);
        if (!air) { if (m.a < .5) air = true; } else if (m.a > .8) { float f = 1. - d / (60. * unit.y); bounce += m.rgb / max(m.a, .01) * f; hits += f; break; } } }
    add += bounce / 6. * .20; dark = max(dark, smoothstep(.1, .6, hits / 6.) * .22);
    vec3 own = textureLod(scene, v, 0.).rgb;
    // relief: the light and dark of the picture stand in for a normal map, so bumps and folds catch the sun
    float e = 1.4 * unit.y;
    if (solid(p + vec2(e, 0.)) * solid(p - vec2(e, 0.)) * solid(p + vec2(0., e)) * solid(p - vec2(0., e)) > .5) nm = -vec2(tone(p + vec2(e, 0.)) - tone(p - vec2(e, 0.)), tone(p + vec2(0., e)) - tone(p - vec2(0., e))) * 1.7 * RELIEF;
    // richer colour where there is colour already (greys are left alone), warm light on the sunny side
    add += max(own - vec3(dot(own, vec3(.3, .55, .15))), 0.) * .13;
    vec3 sunward = normalize(vec3(dir * .75, .66)); float relief = dot(normalize(vec3(nm, 1.)), sunward) - sunward.z;
    add += own * vec3(1., .97, .9) * max(relief, 0.) * .26 * (1. - shadow); dark += max(-relief, 0.) * .13;
    dark *= 1. - .85 * smoothstep(.58, .78, dot(own, vec3(.5, .4, .1))); // honey and other bright things stay clean
  } else { // in open air: a soft brightness round the sun, broken by whatever hides it. No shade on the sky, so it stays clean and still
    float hid = n > 0. ? blocked / n : 0.;
    add += vec3(1., .97, .9) * (1. - smoothstep(0., .25, hid)) * exp(-far / (size.y * .42)) * .07;
  }
  vec3 halo = vec3(0.); // bloom: very bright things spill a little light around them
  for (int i = 0; i < 8; i++) { float an = (float(i) + jit) * .7854; vec4 m = textureLod(scene, (p + vec2(cos(an), sin(an)) * (3. + 4. * mod(float(i), 2.)) * unit.y) / size, 0.); halo += max(m.rgb - vec3(.72, .62, .42), 0.) * m.a * clamp((max(m.r, max(m.g, m.b)) - min(m.r, min(m.g, m.b))) * 2.5, 0., 1.); } // white things, like labels, stay crisp
  add += halo * .075;
  for (int i = 0; i < count; i++) { // coloured light from glowing things, stopped by what is in the way
    vec2 l = lamp[i].xy - p; float d = length(l), r = lamp[i].z; if (d >= r) continue;
    vec2 u = l / max(d, 1.); float seen = 1.; bool air = here < .5;
    for (int k = 1; k <= 9; k++) { float s = d * (float(k) - jit * .8) / 10.; float a = solid(p + u * s); if (!air) { if (a < .5) air = true; else if (s > 14. * unit.y) { seen = 0.; break; } } else if (a > .5 && s < d - 10. * unit.y) { seen *= .25; break; } }
    float f = 1. - d / r; add += tint[i] * lamp[i].w * f * f * seen * (here > .5 ? clamp(1. + dot(nm, u) * 1.3, .4, 1.6) : .22);
  }
  o = vec4(add * (1. - dark) + vec3(.015, .035, .09) * dark, dark);
}`;

export class Rays {
  constructor(over) {
    const cv = this.cv = document.createElement('canvas'), g = this.g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); this.ok = false; this.on = true; if (!g) return;
    const make = (k, s) => { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); return q; }, p = g.createProgram(); g.attachShader(p, make(g.VERTEX_SHADER, VERT)); g.attachShader(p, make(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return;
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    this.u = {}; for (const k of ['size', 'sun', 'cell', 'count', 'lamp', 'tint']) this.u[k] = g.getUniformLocation(p, k === 'lamp' || k === 'tint' ? k + '[0]' : k);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    this.small = document.createElement('canvas'); this.pen = this.small.getContext('2d'); this.ok = true;
    cv.id = 'rays'; cv.setAttribute('aria-hidden', 'true'); over.after(cv); cv.addEventListener('webglcontextlost', () => { this.ok = false; cv.remove(); });
  }
  // source: the picture with a see-through sky. lights: [x, y, radius, strength, [r, g, b]] as parts of the picture's width and height.
  frame(source, sun, lights, quality, corner) { // corner: where the picture's top left is in the world, in its own pixels
    if (!this.ok) return; const live = this.on && quality > 0.6; this.cv.hidden = !live; if (!live) return;
    const k = Math.min(1, (quality < 0.8 ? 420 : 640) / Math.max(source.width, source.height)), W = Math.max(2, Math.round(source.width * k)), H = Math.max(2, Math.round(source.height * k)), w = W + 2, h = H + 2, g = this.g;
    // the coarse light grid is pinned to the world, not to the screen, so light on grass and rock does not shimmer as the camera moves
    const ox = corner[0] * W / source.width, oy = corner[1] * H / source.height, cx = Math.floor(ox), cy = Math.floor(oy), fx = ox - cx, fy = oy - cy;
    if (this.small.width !== w || this.small.height !== h) { this.small.width = this.cv.width = w; this.small.height = this.cv.height = h; this.cv.style.width = 100 * w / W + '%'; this.cv.style.height = 100 * h / H + '%'; this.pen.imageSmoothingQuality = 'high'; }
    this.cv.style.transform = `translate(${-100 * fx / w}%,${-100 * fy / h}%)`; this.pen.clearRect(0, 0, w, h); this.pen.drawImage(source, fx, fy, W, H);
    g.viewport(0, 0, w, h); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.small);
    const n = Math.min(MAX, lights.length), at = new Float32Array(MAX * 4), col = new Float32Array(MAX * 3); for (let i = 0; i < n; i++) { const [x, y, r, s, c] = lights[i]; at.set([x * W + fx, y * H + fy, r * H, s], i * 4); col.set(c, i * 3); }
    g.uniform2f(this.u.size, w, h); g.uniform2f(this.u.sun, sun[0] * W + fx, sun[1] * H + fy); g.uniform2f(this.u.cell, ((cx % 512) + 512) % 512, ((cy % 512) + 512) % 512); g.uniform1i(this.u.count, n); g.uniform4fv(this.u.lamp, at); g.uniform3fv(this.u.tint, col); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
