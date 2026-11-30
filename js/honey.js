/* Soul Good Honey — the golden pour (WebGL2).
 * A thick, glossy, viscous honey ribbon rendered per pixel as a round column of honey:
 * light passes through it (golden at the thin edges, deep amber in the core), a specular highlight
 * from the upper-left sun, a soft fresnel rim, slow sway, gravity thinning, and soft folds that pile up
 * just above the honey surface. Driven by scroll progress (0 -> 1):
 *   0.00–0.16  the first drop falls from above into the open jar
 *   0.16–0.80  a steady ribbon
 *   0.80–1.00  it thins, lets go at the top and falls in
 */
(function () {
  'use strict';
  const VS = `#version 300 es
  in vec2 aPos; out vec2 vUv;
  void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 vUv; out vec4 o;
  uniform vec2 uSize;      // css px
  uniform float uT, uHead, uTail, uThin, uX, uTop, uMouth, uW, uRipple, uMouthW;

  // glossy rings spreading on the honey surface at the jar's mouth (flattened ellipse, seen from the side)
  vec4 ripple(vec2 p) {
    if (uRipple <= 0.0 || uRipple >= 1.0) return vec4(0.0);
    vec2 d = p - vec2(uX, uMouth);
    float e = length(vec2(d.x / uMouthW, d.y / (uMouthW * 0.11)));
    if (e > 1.0) return vec4(0.0);
    float a = 0.0;
    for (int k = 0; k < 3; k++) {
      float r = clamp(uRipple * 1.7 - float(k) * 0.33, 0.0, 1.0);
      a += smoothstep(0.07, 0.0, abs(e - r)) * (1.0 - r) * step(0.001, r);
    }
    a = clamp(a, 0.0, 1.0) * 0.6 * smoothstep(1.0, 0.85, e);
    return vec4(vec3(1.0, 0.86, 0.52) * a, a);
  }

  float cx(float y) {      // centre line: slow sway, a little more toward the bottom
    float f = clamp((y - uTop) / (uMouth - uTop), 0.0, 1.0);
    return uX + sin(y * 0.012 - uT * 0.9) * (1.5 + 5.0 * f) + sin(uT * 0.45) * 3.0 * f;
  }
  float hw(float y) {      // half width: thins as it falls (gravity), soft folds near the surface
    float f = clamp((y - uTop) / (uMouth - uTop), 0.0, 1.0);
    float w = uW * 0.5 * uThin * (1.0 - 0.28 * sqrt(f));
    float fold = smoothstep(0.82, 1.0, f) * (0.35 + 0.25 * sin(y * 0.09 - uT * 2.4));
    return w * (1.0 + fold);
  }
  vec4 stream(vec2 p);
  void main() {
    vec2 p = vUv * uSize;
    vec4 s = stream(p);
    vec4 r = ripple(p);
    o = s + r * (1.0 - s.a);                                      // premultiplied over
  }
  vec4 stream(vec2 p) {
    if (p.y < uTail || p.y > uHead + uW || p.y > uMouth) { return vec4(0.0); }
    float c = cx(p.y), w = hw(p.y);
    // rounded falling head
    float headR = hw(uHead) * 1.15;
    float inHead = 0.0;
    if (p.y > uHead) {
      float d = length(vec2(p.x - cx(uHead), (p.y - uHead) * 1.25));
      if (d > headR) return vec4(0.0);
      w = sqrt(max(headR * headR - pow((p.y - uHead) * 1.25, 2.0), 0.0));
      inHead = 1.0;
    }
    float u = (p.x - c) / max(w, 0.5);
    float edge = 1.0 - smoothstep(0.92, 1.04, abs(u));
    if (edge <= 0.0) return vec4(0.0);
    float th = sqrt(max(1.0 - u * u, 0.0));                       // column thickness
    vec3 n = normalize(vec3(u, -0.12 * inHead, th));
    vec3 L = normalize(vec3(-0.55, -0.55, 0.62));                 // sun: upper left, in front
    vec3 V = vec3(0.0, 0.0, 1.0);
    // backlit honey: the edges bend light away (deep amber), the middle glows golden where light passes through
    vec3 edgeC = vec3(0.52, 0.24, 0.035);
    vec3 midC = vec3(0.86, 0.5, 0.1);
    vec3 coreC = vec3(1.0, 0.8, 0.36);
    vec3 col = mix(edgeC, midC, smoothstep(0.0, 0.55, th));
    col = mix(col, coreC, smoothstep(0.55, 1.0, th) * 0.85);
    // flowing streaks: slow lighter bands sliding down the stream (it moves, it is liquid)
    float streak = 0.5 + 0.5 * sin(u * 7.0 + p.y * 0.018 - uT * 2.2);
    col *= 0.93 + 0.1 * streak;
    // gloss: a crisp white-gold highlight on the sun side + a softer one on the far side
    float hl = smoothstep(0.11, 0.0, abs(u + 0.36)) * (0.75 + 0.25 * sin(p.y * 0.05 - uT * 2.6));
    col += vec3(1.0, 0.97, 0.88) * hl * 0.55;
    col += vec3(1.0, 0.9, 0.7) * smoothstep(0.1, 0.0, abs(u - 0.56)) * 0.16;
    // specular from the sun + a thin warm rim where the column turns away
    float spec = pow(max(dot(reflect(-L, n), V), 0.0), 40.0);
    col += vec3(1.0, 0.98, 0.92) * spec * 0.7;
    col += vec3(1.0, 0.75, 0.35) * pow(1.0 - th, 4.0) * 0.18;
    float a = edge * mix(0.82, 0.97, th);                          // edges slightly translucent
    return vec4(col * a, a);                                       // premultiplied
  }`;

  function make(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeIn = t => t * t;

  window.HoneyPour = function (canvas) {
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return { resize() {}, draw() {} };
    const pr = gl.createProgram();
    gl.attachShader(pr, make(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(pr, make(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uSize', 'uT', 'uHead', 'uTail', 'uThin', 'uX', 'uTop', 'uMouth', 'uW', 'uRipple', 'uMouthW'].forEach(n => U[n] = gl.getUniformLocation(pr, n));
    let W = 1, H = 1, clean = true;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    function clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); clean = true; }
    // geom: { x, top, mouth, w, mouthW } in css px of the canvas; ripple 0..1 (optional)
    function draw(prog, t, geom, ripple = 0) {
      const pouring = prog > 0 && prog < 1, rippling = ripple > 0 && ripple < 1;
      if (!geom || (!pouring && !rippling)) { if (!clean) clear(); return; }
      const span = geom.mouth - geom.top;
      let head = geom.top + span * easeIn(clamp(prog / 0.16));
      let tail = geom.top + span * easeIn(clamp((prog - 0.8) / 0.2));
      if (!pouring) { head = tail = -1e4; }                        // stream gone, only the ripple
      gl.uniform1f(U.uRipple, ripple); gl.uniform1f(U.uMouthW, geom.mouthW || geom.w * 2);
      const thin = 1 - 0.45 * clamp((prog - 0.72) / 0.1);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uSize, W, H); gl.uniform1f(U.uT, t);
      gl.uniform1f(U.uHead, Math.min(head, geom.mouth)); gl.uniform1f(U.uTail, tail);
      gl.uniform1f(U.uThin, thin); gl.uniform1f(U.uX, geom.x); gl.uniform1f(U.uTop, geom.top);
      gl.uniform1f(U.uMouth, geom.mouth); gl.uniform1f(U.uW, geom.w);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      clean = false;
    }
    resize();
    return { resize, draw };
  };
})();
