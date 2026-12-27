// The cinematic picture. The 2D game is still drawn exactly as before; this takes that drawing and lights it like a scene, on the graphics chip:
//   far    the sky and hills (bg.js), also used, very blurred, as the light that comes from all round
//   small  a small copy of the near world, for the marched sunlight and shadows (light.js), then softened
//   soft   the glow round bright things, shafts of light from the sun, and where the shiny things are
//   screen bumps, wet and glossy surfaces, contact shade, water with reflections, haze, film tone curve and colour
// It is a 2D picture lit to look deep, not a 3D scene. Phones and computers that cannot keep up drop back to the ordinary picture (see tune in main.js).
import { VERT as LV, FRAG as LF, MAX } from './light.js?v=6';
import { VERT } from './bg.js?v=6';

const TOP = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const COPY = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D near; uniform vec2 scale, slide; uniform float lod;
void main(){ o = textureLod(near, v * scale - slide, lod); }`; // the first row is the top, as in the drawing itself
const BLUR = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D light; uniform vec2 texel;
void main(){ vec4 a = texture(light, v) * .25; for (int i = 0; i < 4; i++) { vec2 d = i == 0 ? vec2(1.4, .6) : i == 1 ? vec2(-.6, 1.4) : i == 2 ? vec2(-1.4, -.6) : vec2(.6, -1.4); a += texture(light, v + d * texel) * .1875; } o = a; }`;
const SOFT = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D near, far; uniform vec2 size, sun; uniform float lod, shafts, t; uniform vec4 shine[8]; uniform int shiny;
vec3 bright(vec2 u, float l){ vec4 n = textureLod(near, vec2(u.x, 1. - u.y), l); vec3 f = textureLod(far, u, l * .6).rgb; float sat = max(n.r, max(n.g, n.b)) - min(n.r, min(n.g, n.b));
  return max(n.rgb - vec3(.70, .60, .42) * max(n.a, .2), 0.) * clamp(sat * 2.4, .06, 1.) + max(f - .93, 0.) * (1. - n.a) * 2.; } // white things, like labels, stay crisp
void main(){
  vec3 c = vec3(0.); float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < 12; i++) { float a = (float(i) + jit) * 2.39996, r = sqrt((float(i) + .5) / 12.); c += bright(v + vec2(cos(a), sin(a)) * r * vec2(size.y / size.x, 1.) * .045, lod + r * 2.) * (1.25 - r); }
  c /= 9.;
  vec2 to = vec2(sun.x, 1. - sun.y) - v; float open = 0.; vec2 s = to / 14.; vec2 q = v + s * jit; // light let through between leaves, smeared away from the sun
  for (int i = 0; i < 14; i++) { open += (1. - smoothstep(.2, .8, textureLod(near, vec2(q.x, 1. - q.y), lod + 1.).a)) * (1. - float(i) / 20.); q += s; }
  float d = length(to * vec2(size.x / size.y, 1.)); c += vec3(1., .95, .82) * pow(open / 9.5, 2.) * shafts * exp(-d * 1.5);
  float gloss = 0.; vec2 w = vec2(v.x, 1. - v.y) * size; for (int i = 0; i < shiny; i++) { vec4 z = shine[i]; gloss = max(gloss, z.w * smoothstep(1., .82, length((w - z.xy) / z.z))); }
  o = vec4(c, gloss);
}`;
const FINAL = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D near, far, light, soft, rock, noise, front, under; // under: height of the ground along the width of the picture
uniform vec2 pic, view, corner, sun, blur, me, lightAt, lightBy, rockBy, frontAt; uniform vec4 pool[4]; uniform int pools; uniform float t, mist, damp, moss, hurt, frontHigh; uniform vec3 deep, shallow, sunCol, lift, gain; uniform float warm;
// pic: pixels. view: world units across and down. corner: the world place of the top left.
float n(vec2 q){ return texture(noise, q).r; }
float lum(vec3 c){ return dot(c, vec3(.3, .55, .15)); }
vec4 nearAt(vec2 u){ return textureLod(near, u, 0.); }
vec3 farAt(vec2 u, float l){ return textureLod(far, vec2(u.x, 1. - u.y), l).rgb; }
vec3 lin(vec3 c){ return c * c; }
vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); } // the ACES curve, as fitted by K. Narkowicz
// The world above the water, for its mirror image.
vec3 above(vec2 u){ vec4 a = textureLod(near, u, 1.2); return farAt(u, 1.) * (1. - a.a) + a.rgb; }

void main(){
  vec2 u = vec2(v.x, 1. - v.y), px = 1. / pic, w = corner + u * view; float gy = texture(under, vec2(u.x, .5)).r, down = w.y - gy; // down: how far below the turf line
  // --- water: which pool is this pixel in, and how far below its surface
  float dip = -1e4, wave = 0., side = 1e4;
  for (int i = 0; i < pools; i++) { vec4 g = pool[i]; if (w.x > g.x && w.x < g.y) { wave = sin(w.x * .018 + t * 2.2) * 3. + sin(w.x * .041 - t * 1.7) * 1.6 + (n(vec2(w.x * .0021 + t * .02, t * .031)) - .5) * 9.; dip = w.y - g.z - wave; side = min(w.x - g.x, g.y - w.x); } }
  bool wet = dip > 0.; vec2 bend = vec2(0.); if (wet) { float a = n(vec2(w.x * .004 + t * .03, w.y * .011 - t * .05)) - .5, b = n(vec2(w.x * .009 - t * .04, w.y * .023 + t * .03)) - .5; bend = vec2(a * 9. + b * 6., b * 5.) * smoothstep(0., 30., dip) / view; }
  vec2 su = u + bend;
  // --- the near drawing, smeared along the camera's movement when it is fast, but never the Guardian
  vec4 a = nearAt(su); vec3 back = farAt(u, 0.);
  if (abs(blur.x) + abs(blur.y) > .0005) { float keep = smoothstep(60., 150., length(w - me)); if (keep > 0.) { vec4 m = a; vec3 f = back; for (int i = 1; i <= 3; i++) { vec2 d = blur * keep * float(i) / 3.; m += nearAt(su + d) + nearAt(su - d); f += farAt(u + d * .4, 0.) + farAt(u - d * .4, 0.); } a = m / 7.; back = f / 7.; } }
  vec4 li = texture(light, vec2(0., 1.) + vec2(1., -1.) * (u * lightBy + lightAt)), so = texture(soft, vec2(u.x, 1. - u.y));
  vec2 aspect = vec2(view.x / view.y, 1.), dir = normalize((sun - u) * aspect); vec3 L = normalize(vec3(dir * .8, .62));
  // --- behind: soft shade cast by the near world, and ground mist that drifts
  float veil = textureLod(near, u + dir * .02 / aspect, 5.).a; back *= 1. - .16 * veil * (1. - .6 * mist);
  float bank = mist * exp(-max(corner.y + view.y * .74 - w.y, 0.) / 150.) * smoothstep(.25, .75, n(vec2(w.x * .00045 + t * .006, w.y * .0011)) * .6 + n(vec2(w.x * .0013 - t * .009, w.y * .003 + .4)) * .4);
  vec3 air = lin(farAt(vec2(u.x, .42), 6.)); vec3 c = lin(back); c = mix(c, air * 1.15, bank * .5);
  if (a.a > .004) {
    vec3 own = a.rgb / a.a, alb = lin(own); float solid = smoothstep(.5, .95, a.a), l0 = lum(own), green = smoothstep(.03, .20, own.g - max(own.r, own.b)), white = smoothstep(.62, .85, min(own.r, min(own.g, own.b)));
    // the slope of the surface: fine bumps from the drawing's own light and dark, broad roundness from its outline
    vec2 e = px * 1.3, f = px * 5.; vec2 g1 = vec2(lum(nearAt(su + vec2(e.x, 0.)).rgb) - lum(nearAt(su - vec2(e.x, 0.)).rgb), lum(nearAt(su + vec2(0., e.y)).rgb) - lum(nearAt(su - vec2(0., e.y)).rgb));
    vec4 r1 = textureLod(near, su + vec2(f.x, 0.), 2.6), r2 = textureLod(near, su - vec2(f.x, 0.), 2.6), r3 = textureLod(near, su + vec2(0., f.y), 2.6), r4 = textureLod(near, su - vec2(0., f.y), 2.6);
    vec2 g2 = vec2(lum(r1.rgb) - lum(r2.rgb), lum(r3.rgb) - lum(r4.rgb)), round_ = vec2(r1.a - r2.a, r3.a - r4.a);
    float earth = solid * smoothstep(12., 34., down) * (1. - green) * step(down, 5000.), gloss = so.a * solid, rough = mix(.62, .30, gloss);
    vec2 slope = (g1 * 1.1 + g2 * .9) * solid + round_ * (.75 + gloss * .8);
    if (earth > .01) { // cut earth and rock: a normal map worked out from the rock picture itself, broken up by larger noise so the tile never shows
      vec2 k = w / rockBy, d = vec2(.0024, 0.); float h0 = lum(texture(rock, k).rgb); vec2 big = vec2(lum(textureLod(rock, k + d.xy * 2., 1.).rgb) - lum(textureLod(rock, k - d.xy * 2., 1.).rgb), lum(textureLod(rock, k + d.yx * 2., 1.).rgb) - lum(textureLod(rock, k - d.yx * 2., 1.).rgb));
      vec2 k2 = k * 3.1 + .37; float hf = lum(texture(rock, k2).rgb); vec2 fine = vec2(lum(texture(rock, k2 + d.xy).rgb) - hf, lum(texture(rock, k2 + d.yx).rgb) - hf);
      float m1 = n(w * .00072 + .2), m2 = n(w * .0031 + .6), m3 = n(w * .013), seam = smoothstep(.47, .5, m2) * smoothstep(.55, .5, m2);
      slope = mix(slope, big * 1.5 + fine * .55 + (vec2(n(w * .013 + vec2(.012, 0.)), n(w * .013 + vec2(0., .012))) - m3) * .55, earth);
      vec3 var = alb * mix(.62, 1.30, smoothstep(.25, .75, m1 * .5 + m2 * .5)) * mix(.86, 1.12, hf) * (.9 + .2 * m3); var = mix(var, var * vec3(1.10, .97, .84), smoothstep(.4, .75, m2)); var *= 1. - seam * .16;
      var = mix(var, lum(var) * vec3(.50, .92, .28) * 1.15, moss * smoothstep(.52, .72, m3 * .4 + m2 * .6) * smoothstep(190., 20., down) * .75); // moss creeping down from the turf
      float soak = clamp(damp * smoothstep(.42, .66, m2 * .55 + m1 * .45) + smoothstep(60., 0., side < 1e4 ? side : 1e3), 0., 1.); // damp patches are darker and shinier
      var *= mix(1., .66, soak); rough = mix(rough, mix(.8, .34, soak), earth);
      var *= 1. - .58 * exp(-max(down - 26., 0.) / 26.); var *= mix(1., .68, smoothstep(140., 700., down)); // shade under the overhanging grass, and less sky further down
      alb = mix(alb, var, earth);
    }
    vec3 N = normalize(vec3(-slope * vec2(1., 1.) * 2.1, 1.)); float nl = max(dot(N, L), 0.), open = 1. - li.a;
    float relief = (nl - L.z); vec3 lit = alb * (1. + relief * mix(1.0, 1.1, earth) * open);
    vec3 env = lin(farAt(clamp(u + N.xy * .22 - vec2(0., .10), .02, .98), 5.)); lit += alb * (env - lin(farAt(vec2(.5, .5), 9.))) * .32; // light from all round: blue from above, green from the meadow
    // light coming through leaves and grass on the side of the sun
    float through = green * smoothstep(.02, .5, max(dot(round_, -dir), 0.) + max(relief, 0.) * .8); lit += alb * vec3(1.05, 1.0, .25) * through * .55 * open;
    // shine: broad on rough things, small and bright on wet, metal and glass, with a thin clear coat on the glossy ones
    vec3 H = normalize(L + vec3(0., 0., 1.)); float nh = max(dot(N, H), 0.), hard = 2. / (rough * rough * rough * rough) + 2.; float spec = pow(nh, hard) * (hard + 6.) / 60.;
    lit += sunCol * min(spec, 3.) * mix(.035, .16, smoothstep(.6, .3, rough)) * open * solid * (1. - white * .85) * (1. - green * .5);
    if (gloss > .01) { float fr = .04 + .5 * pow(1. - N.z, 2.); vec3 mir = lin(farAt(clamp(u + N.xy * .5 - vec2(0., .18), .02, .98), 2.5)); lit += mir * fr * gloss * (1. - white * .9) * .9 + sunCol * pow(nh, 160.) * gloss * .8 * (1. - white); lit *= 1. + .34 * gloss * smoothstep(.5, .05, l0) * 2.2; }
    float near_ = exp(-abs(down) / 13.); lit *= 1. - .30 * near_ * smoothstep(.55, .95, textureLod(near, su - vec2(0., 26. / view.y), 3.5).a) * solid; // contact shade where things meet the ground
    c = mix(c, lit, a.a);
    c += alb * a.a * smoothstep(.62, 1., max(own.r, own.g)) * smoothstep(.35, .8, max(own.r, own.g) - own.b) * .12; // honey, lamps and gold give a little light of their own
  }
  c = c * (1. - li.a) + li.rgb * li.rgb * .55 + c * li.rgb * 1.5; // marched sun, shade and coloured lamps
  if (dip > -3.) { // --- water: a mirror that breaks up toward the viewer, clear and deep where it is looked into
    float cover = smoothstep(-1.2, 1.2, dip), z = dip / 190.; vec2 k = vec2(w.x * .0030, 1.6 / (z + .16) - z * 1.1); float r1 = n(vec2(k.x * (1. + .4 / (min(z, 1.) + .3)) + t * .010, k.y * .30 + t * .045)) - .5, r2 = n(vec2(k.x * 3.1 - t * .022, k.y * .85 - t * .06)) - .5, r3 = n(vec2(k.x * 7.3 + t * .03, k.y * 2.1 + t * .09)) - .5;
    vec2 rip = vec2(r1 * .9 + r2 * .8 + r3 * .4, r1 * .7 + r2 * .9 + r3 * .7); vec2 m = vec2(u.x + rip.x * .030 * (.25 + z), (w.y - dip * 1.95 - 3. - corner.y) / view.y + rip.y * .055 * (.2 + min(z, 1.))); m = clamp(m, vec2(.002), vec2(.998, .97));
    float fres = clamp(.30 + .62 * exp(-z * 1.7) - .22 * smoothstep(.6, 2., z) + rip.y * .35 / (1. + z), .05, .95); vec3 body = mix(lin(shallow) * .75, lin(deep) * .55, smoothstep(0., 1.1, z)); float caus = pow(1. - abs(r2 + r3 * .5) * 2., 7.); body += lin(shallow) * caus * .22 * exp(-z * 1.8);
    vec3 seen = mix(c, body, clamp(.42 + z * .8, 0., .96) ); if (a.a < .3) seen = body; vec3 mir = lin(above(m)); vec3 wat = mix(seen, mir * vec3(.90, .97, 1.) + .01, fres); wat *= mix(1., .62, smoothstep(.6, 3., z));
    float glit = smoothstep(.20, .34, r2 * .6 + r3 * .75) * exp(-abs(u.x - sun.x) * aspect.x * 2.6) * exp(-z * 1.5); wat += sunCol * glit * 1.3 + sunCol * smoothstep(.25, .48, r2 * .5 + r3 * .8) * .22 * exp(-z * 2.2);
    float foam = smoothstep(.50, .68, n(vec2(w.x * .011 - t * .02, w.y * .02 + t * .03)) + .26 * exp(-dip / 2.5) + .30 * exp(-side / 16.) - .06) * (exp(-dip / 4.) * .7 + exp(-side / 14.) * exp(-z * 4.) * .8); wat = mix(wat, vec3(.86, .92, .94), clamp(foam, 0., .8)); wat += vec3(.5, .6, .62) * exp(-abs(dip - 1.) / 1.1) * .45;
    c = mix(c, wat, cover);
  }
  // --- plants just in front of the lens, out of focus
  vec2 fu = vec2((u.x * view.x + frontAt.x) / frontAt.y, (w.y - corner.y - view.y + frontHigh - 10.) / frontHigh); if (fu.y > 0. && fu.y < 1.) { vec4 fr = texture(front, fu); c = c * (1. - fr.a) + lin(fr.rgb / max(fr.a, .01)) * fr.a * .8; }
  // --- the lens and the film
  c += lin(so.rgb) * .42 + so.rgb * .055; c = mix(c, vec3(.9, .02, .02), hurt);
  vec2 rim = (v - .5) * vec2(1., .9); c *= 1. - dot(rim, rim) * .42;
  c = max(c, 0.); float y0 = max(lum(c), .0001); c = mix(film(c * .90), c / y0 * film(vec3(y0 * .90)), .55) * 1.13; float y = lum(c); c = mix(vec3(y), c, 1.10); // the film curve; a little colour is given back, because the curve takes some away
  c = max(c * gain + lift * (1. - y) * (1. - y), 0.); c = mix(c, c * vec3(1.045, 1.0, .945), warm);
  c = sqrt(clamp(c, 0., 1.)); float gr = fract(sin(dot(floor(gl_FragCoord.xy) + fract(t * 7.) * 91., vec2(12.9898, 78.233))) * 43758.5453) - .5; o = vec4(c + gr * (.004 + .020 * (1. - y)), 1.);
}`;

// How each place is lit: mist, damp rock, moss, sun shafts, warmth, colour in the shadows, colour in the lights.
const LOOK = {
  sidr: [0.16, 0.05, 0.15, 0.30, 0.55, [0.000, 0.004, 0.012], [1.03, 1.0, 0.97]], litchi: [0.18, 0.15, 0.4, 0.28, 0.25, [0.000, 0.005, 0.010], [1.02, 1.01, 0.98]],
  wild: [0.55, 0.6, 0.9, 0.7, 0.2, [0.004, 0.014, 0.010], [1.14, 1.15, 1.06]], amla: [0.2, 0.3, 0.3, 0.24, 0, [0.000, 0.005, 0.014], [1.0, 1.0, 1.0]],
  puttu: [0.16, 0.08, 0.05, 0.30, 0.5, [0.003, 0.003, 0.010], [1.03, 1.0, 0.97]], temple: [0.5, 0.5, 0.7, 0.45, 0.2, [0.004, 0.003, 0.012], [1.02, 1.0, 0.98]]
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), COLS = 1024;

export class Film {
  constructor(far) { // shares the far world's drawing surface
    this.ok = false; if (!far.ok) return; const g = this.g = far.g; this.far = far; this.boxes = {}; this.lights = new Float32Array(MAX * 4); this.tints = new Float32Array(MAX * 3); this.floor = new Float32Array(COLS); this.unit = {}; this.shine = new Float32Array(32); this.pool = new Float32Array(16);
    const info = g.getExtension('WEBGL_debug_renderer_info'); this.soft = /swiftshader|llvmpipe|software|basic render/i.test(info ? g.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''); // no graphics chip: the ordinary picture is the right one
  }
  build() { // made only when it is first wanted, so other devices never pay for it
    if (this.made) return this.ok; this.made = true; const g = this.g, make = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) console.warn('film', g.getShaderInfoLog(q)); g.attachShader(p, q); } g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; const at = {}; return { p, at: k => at[k] ||= g.getUniformLocation(p, k) }; };
    this.copy = make(TOP, COPY); this.march = make(LV, LF.replace('RELIEF = 1.', 'RELIEF = 0.')); this.blur = make(TOP, BLUR); this.glow = make(TOP, SOFT); this.last = make(VERT, FINAL); if (!this.copy || !this.march || !this.blur || !this.glow || !this.last) return false;
    ['near', 'small', 'grainy', 'light', 'soft', 'far', 'rock', 'front', 'under', 'noise'].forEach((k, i) => { this.unit[k] = k === 'noise' ? 0 : 6 + i; }); // units 0 to 5 belong to the far world
    const set = (q, m) => { g.useProgram(q.p); for (const [k, v] of Object.entries(m)) g.uniform1i(q.at(k), this.unit[v]); }; set(this.copy, { near: 'near' }); set(this.march, { scene: 'small' }); set(this.blur, { light: 'grainy' }); set(this.glow, { near: 'near', far: 'far' }); set(this.last, { near: 'near', far: 'far', light: 'light', soft: 'soft', rock: 'rock', noise: 'noise', front: 'front', under: 'under' });
    this.tex = {}; for (const k of ['near', 'rock', 'front', 'under']) this.fresh(k); g.texImage2D(g.TEXTURE_2D, 0, g.R16F, COLS, 1, 0, g.RED, g.FLOAT, this.floor); return this.ok = true;
  }
  fresh(k) { const g = this.g; if (this.tex[k]) g.deleteTexture(this.tex[k]); const x = this.tex[k] = g.createTexture(); g.activeTexture(g.TEXTURE0 + this.unit[k]); g.bindTexture(g.TEXTURE_2D, x); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, k === 'near' || k === 'rock' || k === 'far' ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); const wrap = k === 'rock' ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, k === 'front' ? g.REPEAT : wrap); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wrap); }
  store(k, w, h) { // a picture kept on the graphics chip, painted into from here on
    const g = this.g; let b = this.boxes[k]; if (!b) b = this.boxes[k] = { f: g.createFramebuffer(), w: 0, h: 0 }; g.bindFramebuffer(g.FRAMEBUFFER, b.f);
    if (b.w !== w || b.h !== h) { b.w = w; b.h = h; this.fresh(k); g.texStorage2D(g.TEXTURE_2D, k === 'far' ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1, g.RGBA8, w, h); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tex[k], 0); }
    g.viewport(0, 0, w, h); return b;
  }
  put(k, source, mips) { const g = this.g; g.activeTexture(g.TEXTURE0 + this.unit[k]); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, source); if (mips) g.generateMipmap(g.TEXTURE_2D); }
  enter(id, rock, front, th) { this.id = id; if (!this.ok) return; this.put('rock', rock, true); this.put('front', front); this.size = [rock.width * 0.62, rock.height * 0.62]; this.th = th; }
  // s: everything about this moment. near: the drawing. The far world has already been painted into its store.
  frame(near, s) {
    const g = this.g, W = near.width, H = near.height, cv = this.far.cv; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.activeTexture(g.TEXTURE0 + this.unit.far); g.generateMipmap(g.TEXTURE_2D); this.put('near', near, true); const go = () => g.drawArrays(g.TRIANGLES, 0, 3); let q = this.copy;
    // small, sunlight and shade, softened
    const k = Math.min(1, s.rays / Math.max(W, H)), sw = Math.max(2, Math.round(W * k)), sh = Math.max(2, Math.round(H * k)), w = sw + 2, h = sh + 2, ox = s.corner[0] * sw / s.view[0], oy = s.corner[1] * sh / s.view[1], cx = Math.floor(ox), cy = Math.floor(oy), fx = ox - cx, fy = oy - cy, wrap = v => ((v % 512) + 512) % 512; // pinned to the world, so light does not shimmer
    if (s.lit) {
      this.store('small', w, h); g.useProgram(q.p); g.uniform2f(q.at('scale'), w / sw, h / sh); g.uniform2f(q.at('slide'), fx / sw, fy / sh); g.uniform1f(q.at('lod'), Math.max(0, Math.log2(W / sw))); go();
      q = this.march; const n = Math.min(MAX, s.lamps.length); for (let i = 0; i < n; i++) { const [x, y, r, a, c] = s.lamps[i]; this.lights.set([x * sw + fx, y * sh + fy, r * sh, a], i * 4); this.tints.set(c, i * 3); }
      this.store('grainy', w, h); g.useProgram(q.p); g.uniform2f(q.at('size'), w, h); g.uniform2f(q.at('sun'), s.sun[0] * sw + fx, s.sun[1] * sh + fy); g.uniform2f(q.at('cell'), wrap(cx), wrap(cy)); g.uniform1i(q.at('count'), n); g.uniform4fv(q.at('lamp[0]'), this.lights); g.uniform3fv(q.at('tint[0]'), this.tints); go();
      q = this.blur; this.store('light', w, h); g.useProgram(q.p); g.uniform2f(q.at('texel'), 1 / w, 1 / h); go();
    } else { this.store('light', w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }
    // glow, shafts and shine
    const look = LOOK[this.id], qw = Math.max(2, W >> 2), qh = Math.max(2, H >> 2), n = Math.min(8, s.shine.length); for (let i = 0; i < n; i++) this.shine.set(s.shine[i], i * 4);
    q = this.glow; this.store('soft', qw, qh); g.useProgram(q.p); g.uniform2f(q.at('size'), ...s.view); g.uniform2f(q.at('sun'), ...s.sun); g.uniform1f(q.at('lod'), 2); g.uniform1f(q.at('shafts'), look[3]); g.uniform4fv(q.at('shine[0]'), this.shine); g.uniform1i(q.at('shiny'), n); go();
    // the ground's outline, then the whole picture
    for (let i = 0; i < COLS; i++) this.floor[i] = Math.min(9000, s.ground(s.corner[0] + (i + 0.5) / COLS * s.view[0])); g.activeTexture(g.TEXTURE0 + this.unit.under); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, COLS, 1, g.RED, g.FLOAT, this.floor);
    q = this.last; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.useProgram(q.p); const two = (k, v) => g.uniform2f(q.at(k), v[0], v[1]), one = (k, v) => g.uniform1f(q.at(k), v), three = (k, v) => g.uniform3f(q.at(k), ...v);
    two('pic', [W, H]); two('view', s.view); two('corner', s.corner); two('sun', s.sun); two('blur', s.blur); two('me', s.me); two('lightAt', [fx / w, fy / h]); two('lightBy', [sw / w, sh / h]); two('rockBy', this.size); two('frontAt', s.front); one('frontHigh', s.front[2]); one('t', s.t % 3600); one('hurt', s.hurt);
    one('mist', look[0]); one('damp', look[1]); one('moss', look[2]); one('warm', look[4]); three('lift', look[5]); three('gain', look[6]); three('shallow', rgb(this.th.water[0])); three('deep', rgb(this.th.water[1])); three('sunCol', this.th.sun.split(',').map(v => v / 255));
    const m = Math.min(4, s.pools.length); for (let i = 0; i < m; i++) this.pool.set([...s.pools[i], 0], i * 4); g.uniform4fv(q.at('pool[0]'), this.pool); g.uniform1i(q.at('pools'), m); go();
  }
}
