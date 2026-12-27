/* Soul Good Honey — opening scene (WebGL2).
 *
 * Five real photo layers (sky, far valley mist, near hills, lake, foreground stone) + the jars overlay
 * (real cut-outs already composited onto the stone in Phase 1). Each layer moves at its own speed
 * (true depth parallax). Clouds are procedural (layered fbm noise, lit from the upper left).
 * Water ripples and sun sparkles are confined to the water mask. At rest every layer lines up exactly
 * with the approved hero-final frame.
 *
 * All image files are derived and pre-cropped to a safe frame that excludes the AI watermark.
 */
(function () {
  'use strict';

  const ASSET = 'assets/img/scene/';
  // per kind: frame size (safe crop), far waterline (y px), jar box, jar bases — from tools/compose.py
  const KINDS = {
    // 2026-11-30 Gemini lake (old lakeshore values in backup-old-lake-2026-11-30/js/scene.js)
    wide: { W: 2752, H: 1367, water: 716, jarsBox: [1183, 722, 1615, 968], sidr: [1370, 856], restVH: 840, baseAt: 0.72 },
    tall: { W: 1536, H: 2573, water: 1266, jarsBox: [449, 1340, 1153, 1719], sidr: [740, 1547], restVH: 1500, baseAt: 0.66 },
  };
  // which file size to use for each layer (phones get half-size versions for the soft, far layers)
  const FILES = {
    wide: { sky: 'full', far: 'full', near: 'full', lake: 'full', fore: 'full', jars: 'full' },
    tall: { sky: 'm', far: 'm', near: 'm', lake: 'full', fore: 'full', jars: 'full' },
  };
  const LAYERS = ['sky', 'far', 'near', 'lake', 'fore', 'jars'];
  const DEPTH = { sky: 0.62, far: 0.45, near: 0.28, lake: 0.1, fore: 0, jars: 0 }; // 1 = infinitely far

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const elerp = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));

  const VS = `#version 300 es
  in vec2 aPos; out vec2 vUv;
  void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = `#version 300 es
  precision highp float;
  in vec2 vUv; out vec4 outColor;
  uniform sampler2D uSky, uFar, uNear, uLake, uFore, uJars, uWater, uClouds, uJarLight;
  uniform float uHasLight;
  uniform sampler2D uFlat;    // the finished photo (stone + jars) in one small file
  uniform float uMix;         // 0 = finished photo, 1 = the depth layers
  uniform vec4 uXf[6];        // per layer: texture uv = xy + screenUv * zw
  uniform float uHas[6];
  uniform vec4 uJarRect;      // jars texture placed in fore-uv space (x0, y0, w, h)
  uniform vec2 uImg;          // frame size in px
  uniform vec2 uRes;
  uniform float uT, uP, uDof, uCloud, uRise, uPart, uVeil, uSide, uWaterY, uGrain;

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
    return s;
  }
  bool inside(vec2 uv) { return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0; }
  // premultiplied sample, zero outside the image
  vec4 layer(sampler2D s, vec2 uv, float bias) { return inside(uv) ? texture(s, uv, bias) : vec4(0.0); }

  // Real cumulus (keyed out of the lake photo's own sky) on 7 "cards" that billow up from the
  // bottom and in from the sides, cover the view, then grow and part as the camera passes through.
  vec3 clouds(vec2 uv, vec3 col) {
    float asp = uRes.x / uRes.y;
    vec2 p = vec2(uv.x * asp, uv.y);
    const float TA = 1.07;                       // cloud texture aspect (w/h)
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float bx = fract(0.13 + fi * 0.381);       // spread across the width
      float sz = (0.85 + 0.55 * fract(fi * 0.618 + 0.2)) * mix(0.72, 1.0, clamp(asp, 0.0, 1.0));
      float side = (bx < 0.5 ? -1.0 : 1.0);
      // rise from below the frame; side cards also slide in from the edges
      float lag = fi / 7.0 * 0.35;
      float r = clamp((uRise - lag * 0.6) / (1.0 - lag * 0.6), 0.0, 1.0);
      float cy = mix(1.25 + sz * 0.5, 0.18 + 0.64 * fract(fi * 0.47 + 0.1), r);
      float cx = (bx + side * (1.0 - uSide) * 0.35) * asp + sin(uT * 0.03 + fi) * 0.02 * asp;
      // part: grow and push outward / upward
      float grow = 1.0 + 2.4 * uPart * uPart;
      float s = sz * grow;
      // push each card fully past the screen edge, whatever the screen shape
      cx += side * uPart * (0.55 * asp + 0.6 * s * TA);
      cy -= uPart * (0.35 + 0.25 * fract(fi * 0.33));
      vec2 lp = (p - vec2(cx, cy)) / vec2(s * TA, s) + 0.5;
      if (mod(fi, 2.0) > 0.5) lp.x = 1.0 - lp.x;   // mirror every other card for variety
      if (lp.x < 0.0 || lp.x > 1.0 || lp.y < 0.0 || lp.y > 1.0) continue;
      vec4 c = texture(uClouds, lp);                 // premultiplied
      float a = c.a * uCloud * (1.0 - smoothstep(0.4, 0.95, uPart));
      vec3 cc = c.rgb / max(c.a, 1e-3);
      cc *= vec3(1.0, 0.99, 0.965);                  // touch of warm sun on the cloud tops
      col = mix(col, cc, a);
    }
    col = mix(col, vec3(0.955, 0.965, 0.975), uVeil);  // inside the cloud
    return col;
  }

  void main() {
    vec2 uv = vUv;
    // gentle sky drift
    vec2 su = uXf[0].xy + uv * uXf[0].zw + vec2(sin(uT * 0.035) * 0.004, 0.0);
    vec3 col = layer(uSky, su, uDof * 1.1).rgb;

    // far valley + mist breathing (brightness only, never a colour shift)
    vec4 c = layer(uFar, uXf[1].xy + uv * uXf[1].zw, uDof * 1.2) * uHas[1];
    c.rgb *= 1.0 + 0.018 * sin(uT * 0.22);
    col = c.rgb + col * (1.0 - c.a);

    c = layer(uNear, uXf[2].xy + uv * uXf[2].zw, uDof * 1.0) * uHas[2];
    col = c.rgb + col * (1.0 - c.a);

    // lake: ripples inside the water mask, stronger toward the camera
    vec2 fu = uXf[4].xy + uv * uXf[4].zw;           // fore/image-aligned uv
    float water = inside(fu) ? texture(uWater, fu).r : 0.0;
    vec2 lu = uXf[3].xy + uv * uXf[3].zw;
    vec2 px = lu * uImg;
    float nearW = smoothstep(uWaterY, uImg.y, px.y);
    vec2 rip = vec2(sin(px.y * 0.11 + uT * 1.3) * 0.9 + sin(px.x * 0.013 + px.y * 0.05 - uT * 0.9) * 0.7,
                    sin(px.x * 0.021 + uT * 0.7) * 0.5) * (0.35 + 1.4 * nearW) * water * uHas[3];
    c = layer(uLake, lu + rip / uImg, uDof * 0.25) * uHas[3];
    // sun sparkles on the water: tiny glints where the water is already bright
    float n = vnoise(vec2(px.x * 0.09, px.y * 0.32 + uT * 0.9)) * vnoise(vec2(px.x * 0.031 - uT * 0.4, px.y * 0.11));
    float tw = 0.5 + 0.5 * sin(uT * 3.1 + px.x * 0.05);
    float lum = dot(c.rgb, vec3(0.3, 0.59, 0.11));
    float spark = smoothstep(0.62, 0.8, n) * tw * water * smoothstep(0.45, 0.85, lum) * c.a;
    c.rgb += vec3(1.0, 0.96, 0.86) * spark * 0.55;
    col = c.rgb + col * (1.0 - c.a);

    c = layer(uFore, fu, 0.0) * uHas[4];
    col = c.rgb + col * (1.0 - c.a);
    vec2 ju = (fu - uJarRect.xy) / uJarRect.zw;
    c = layer(uJars, ju, 0.0) * uHas[5];
    col = c.rgb + col * (1.0 - c.a);
    // separate jar light layer (glass/lid/honey only): A = shade (multiply), RGB = sunlight (screen)
    vec4 lj = inside(ju) ? texture(uJarLight, ju) : vec4(0.0);
    lj *= uHasLight;
    col *= 1.0 - lj.a;
    col += lj.rgb * (1.0 - col);

    // until every layer has arrived, show the finished photo, so the jars are never missing
    if (uMix < 1.0) col = mix(inside(fu) ? texture(uFlat, fu).rgb : col, col, uMix);

    if (uCloud > 0.001 || uVeil > 0.001) col = clouds(uv, col);

    // no grade, no vignette, no grain: the photo's own colour and light are the look
    outColor = vec4(col, 1.0);
  }`;

  function compile(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  window.LakeScene = function (canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: !!opts.capture });
    if (!gl) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const uni = {};
    ['uXf', 'uHas', 'uJarRect', 'uImg', 'uRes', 'uMix', 'uT', 'uP', 'uDof', 'uCloud', 'uRise', 'uPart', 'uVeil', 'uSide', 'uWaterY', 'uGrain']
      .forEach(n => { uni[n] = U(n); });
    const samplers = ['uSky', 'uFar', 'uNear', 'uLake', 'uFore', 'uJars', 'uWater', 'uClouds', 'uJarLight', 'uFlat'];
    uni.uHasLight = U('uHasLight');
    samplers.forEach((n, i) => gl.uniform1i(U(n), i));

    let kind = null, K = null, W = 1, H = 1;
    const has = new Float32Array(6);
    let hasLight = 0, hasFlat = false, readyAt = 0;
    const tex = {};
    let onFirst = opts.onFirstFrame || (() => {});

    function upload(name, unit, img, mip, premult = true) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premult);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      tex[name] = t;
    }

    // one retry: a dropped request on a weak phone connection must not leave a layer missing
    function load(src, retries = 1) {
      return new Promise((res, rej) => {
        const im = new Image(); im.decoding = 'async'; im.onload = () => res(im);
        im.onerror = e => (retries ? setTimeout(() => load(src, retries - 1).then(res, rej), 800) : rej(e));
        im.src = src;
      });
    }

    function setKind(k) {
      if (k === kind) return;
      kind = k; K = KINDS[k]; W = K.W; H = K.H;
      has.fill(0); hasLight = 0; hasFlat = false; readyAt = 0;
      const f = FILES[k];
      let first = false;
      const shown = () => { if (!first) { first = true; onFirst(); } };
      const get = (src, use) => load(src).then(img => { if (kind === k) use(img); }).catch(() => console.warn('scene asset failed', src));
      // 1. the finished photo with the jars in it (preloaded by index.html): the first thing on screen
      get(`${ASSET}hero-final-${k}-m.webp`, img => { upload('flat', 9, img, false); hasFlat = true; shown(); }).then(() => {
        if (kind !== k) return;
        // 2. everything else, all at once; the layers take over only when the set is complete
        get(`${ASSET}clouds.webp`, img => upload('clouds', 7, img, true));
        get(`${ASSET}${k}-mask-water.webp`, img => upload('mask', 6, img, false));
        get(`${ASSET}${k}-jarlight.png`, img => { upload('jarlight', 8, img, false, false); hasLight = 1; });
        LAYERS.forEach((name, i) => get(`${ASSET}${k}-${name}-${f[name]}.webp`, img => {
          upload(name, i, img, i <= 3); has[i] = 1;
          if (name === 'sky' && !hasFlat) shown();
        }));
      });
    }

    let cssW = 1, cssH = 1;
    function resize() {
      cssW = canvas.clientWidth || 1; cssH = canvas.clientHeight || 1;
      const portrait = cssW / cssH < 0.9;
      const cap = portrait ? 1.6 : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, cap);
      canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      setKind(portrait ? 'tall' : 'wide');
    }

    // ---- camera: view rect in frame pixels (centre x/y + view height) ----
    function views() {
      const asp = cssW / cssH;
      const fit = vh => { let w = vh * asp, h = vh; if (w > W) { w = W; h = W / asp; } if (h > H) { h = H; w = H * asp; } return [w, h]; };
      const place = (cx, cy, vw, vh) => [clamp(cx, vw / 2, W - vw / 2), clamp(cy, vh / 2, H - vh / 2), vh];
      // start: top of the photo, slightly zoomed into the sky
      let [w0, h0] = fit(H * (kind === 'tall' ? 0.42 : 0.4));
      const start = place(W * 0.52, h0 / 2, w0, h0);
      const tilt = place(W * 0.52, h0 / 2 + h0 * 0.22, w0, h0);
      // mid: the whole lake revealed as the clouds part
      let [wm, hm] = fit(Math.min(H, W / asp) * 0.98);
      const mid = place(K.sidr[0], K.water + 0.06 * hm, wm, hm);
      // rest: settled on the stone, matching the approved hero-final framing
      let [wr, hr] = fit(K.restVH);
      const rest = place(K.sidr[0], K.sidr[1] - (K.baseAt - 0.5) * hr, wr, hr);
      return { start, tilt, mid, rest, asp };
    }

    function camAt(p, V) {
      // 0-0.3 tilt down through the sky; 0.3-0.38 hidden inside the cloud; 0.38-1 glide to the stone
      if (p < 0.3) { const e = smooth(0, 0.3, p); return { cam: mixV(V.start, V.tilt, e), ref: V.start }; }
      if (p < 0.38) return { cam: V.mid, ref: V.rest };
      const e = smooth(0.38, 1, p);
      return { cam: mixV(V.mid, V.rest, e), ref: V.rest };
    }
    function mixV(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), elerp(a[2], b[2], t)]; }

    function xf(cam, ref, depth, asp) {
      // farther layers lag behind the camera (move less) and zoom less
      const cx = lerp(cam[0], ref[0], depth), cy = lerp(cam[1], ref[1], depth);
      const vh = elerp(cam[2], ref[2], depth), vw = vh * asp;
      return [(cx - vw / 2) / W, (cy - vh / 2) / H, vw / W, vh / H];
    }

    function render(p, t) {
      if (!kind) return;
      const V = views();
      const { cam, ref } = camAt(p, V);
      const xfs = LAYERS.map(n => xf(cam, ref, DEPTH[n], V.asp));
      gl.uniform4fv(uni.uXf, new Float32Array(xfs.flat()));
      gl.uniform1fv(uni.uHas, has);
      // cross-fade from the finished photo to the layers over half a second once all six are in
      if (!readyAt && has.every(Boolean)) readyAt = performance.now();
      gl.uniform1f(uni.uMix, !hasFlat ? 1 : readyAt ? clamp((performance.now() - readyAt) / 500) : 0);
      const b = K.jarsBox;
      gl.uniform4f(uni.uJarRect, b[0] / W, b[1] / H, (b[2] - b[0]) / W, (b[3] - b[1]) / H);
      gl.uniform2f(uni.uImg, W, H);
      gl.uniform2f(uni.uRes, canvas.width, canvas.height);
      gl.uniform1f(uni.uT, t);
      gl.uniform1f(uni.uP, p);
      gl.uniform1f(uni.uWaterY, K.water);
      // depth of field on the far layers as the camera gets close to the stone
      gl.uniform1f(uni.uDof, smooth(0.6, 1, p) * 0.45);   // gentle: keep the photo's colour and detail
      gl.uniform1f(uni.uHasLight, hasLight);
      // clouds: billow 0.08-0.3, white-out 0.28-0.38, part 0.36-0.56
      gl.uniform1f(uni.uCloud, tex.clouds ? smooth(0.06, 0.14, p) * (1 - smooth(0.52, 0.6, p)) : 0);
      gl.uniform1f(uni.uRise, smooth(0.08, 0.31, p));
      gl.uniform1f(uni.uSide, smooth(0.1, 0.24, p));
      gl.uniform1f(uni.uPart, smooth(0.36, 0.56, p));
      gl.uniform1f(uni.uVeil, smooth(0.26, 0.31, p) * (1 - smooth(0.36, 0.42, p)) * 0.9);
      gl.uniform1f(uni.uGrain, 0.028);
      for (let i = 0; i < 6; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[LAYERS[i]] || null); }
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex.mask || null);
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex.clouds || null);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, tex.jarlight || null);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, tex.flat || null);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    resize();
    // camera rectangle of the stone/jar layer in frame pixels [x0, y0, w, h] (used for colour checks)
    function view(p) { const V = views(); const { cam } = camAt(p, V); const vh = cam[2], vw = vh * V.asp; return [cam[0] - vw / 2, cam[1] - vh / 2, vw, vh]; }
    return { resize, render, view, get kind() { return kind; }, loaded: () => has.reduce((a, b) => a + b, 0) === 6 };
  };
})();
