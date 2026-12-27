/* Pookkalam: tap a petal to colour its whole ring. Kolam: draw on a dot grid with eight-way symmetry. */
(function () {
  'use strict';
  var cv = document.getElementById('sheet'), g = cv.getContext('2d'), S = 1000, C = 500;
  cv.width = S; cv.height = 1080;
  var mode = 'poo', sw = document.getElementById('swatches');
  var FLOWERS = [['#f4a11f','Orange marigold'],['#f4d41f','Yellow marigold'],['#c8231b','Red hibiscus'],['#ffffff','White thumba'],['#d6457a','Pink'],['#7a3f98','Violet'],['#2f8f4e','Green leaves'],['#f6efe0','Empty']];
  var colour = FLOWERS[0][0];
  var RINGS = [{ r0: 0, r1: 70, n: 1 }, { r0: 70, r1: 150, n: 8 }, { r0: 150, r1: 230, n: 16 }, { r0: 230, r1: 300, n: 12 }, { r0: 300, r1: 380, n: 24 }, { r0: 380, r1: 455, n: 32 }];
  var fills, strokes;
  function reset() { fills = RINGS.map(function () { return ['#f6efe0', '#f6efe0']; }); strokes = []; }
  function sign() {
    g.fillStyle = '#17160f'; g.textAlign = 'center';
    g.font = 'italic 34px "Playfair Display", Georgia, serif'; g.fillText('Soul Good Life', C, 1032);
    g.font = '22px Geist, sans-serif'; g.fillText('thesoulgoodlife.in', C, 1062);
  }
  function petal(i, k, a0, a1) {
    var R = RINGS[i], m = (a0 + a1) / 2;
    function pt(r, a) { return [C + r * Math.cos(a), C + r * Math.sin(a)]; }
    var p = new Path2D();
    if (R.n === 1) { p.arc(C, C, R.r1, 0, Math.PI * 2); return p; }
    var s = pt(R.r0, a0), tip = pt(R.r1 + 18, m), e = pt(R.r0, a1), c1 = pt(R.r1, a0), c2 = pt(R.r1, a1);
    p.moveTo(s[0], s[1]); p.quadraticCurveTo(c1[0], c1[1], tip[0], tip[1]); p.quadraticCurveTo(c2[0], c2[1], e[0], e[1]); p.arc(C, C, R.r0, a1, a0, true);
    return p;
  }
  var shapes = [];
  RINGS.forEach(function (R, i) {
    for (var k = 0; k < R.n; k++) { var a = k / R.n * Math.PI * 2 - Math.PI / 2; shapes.push({ ring: i, alt: k % 2, path: petal(i, k, a, a + Math.PI * 2 / R.n) }); }
  });
  function draw() {
    g.fillStyle = mode === 'poo' ? '#fff' : '#3a2418'; g.fillRect(0, 0, S, 1080);
    if (mode === 'poo') {
      g.lineWidth = 3; g.strokeStyle = '#4a2f1d';
      shapes.slice().reverse().forEach(function (s) { g.fillStyle = fills[s.ring][s.alt]; g.fill(s.path); g.stroke(s.path); });
    } else {
      g.fillStyle = '#d9c9b0';
      for (var y = -5; y <= 5; y++) for (var x = -5; x <= 5; x++) { g.beginPath(); g.arc(C + x * 80, C + y * 80, 4, 0, 7); g.fill(); }
      g.strokeStyle = '#fdf8ee'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
      strokes.forEach(function (st) {
        for (var k = 0; k < 8; k++) {
          g.save(); g.translate(C, C); g.rotate(Math.floor(k / 2) * Math.PI / 2); if (k % 2) g.scale(-1, 1);
          g.beginPath(); g.moveTo(st[0][0], st[0][1]); st.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.stroke(); g.restore();
        }
      });
      g.fillStyle = '#fbf6ea'; g.fillRect(0, 1000, S, 80);
    }
    sign();
  }
  function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * 1080 / r.height]; }
  var active = null;
  cv.addEventListener('pointerdown', function (e) {
    var p = pos(e);
    if (mode === 'poo') {
      var hit = shapes.filter(function (s) { return g.isPointInPath(s.path, p[0], p[1]); })[0];
      if (!hit) {
        // a tap in a gap between petals still counts for the petal at that angle
        var r = Math.hypot(p[0] - C, p[1] - C), turn = (Math.atan2(p[1] - C, p[0] - C) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
        RINGS.forEach(function (R, i) { if (!hit && r >= R.r0 && r < R.r1) hit = { ring: i, alt: Math.floor(turn / (Math.PI * 2) * R.n) % 2 }; });
      }
      if (hit) { fills[hit.ring][hit.alt] = colour; draw(); }
    } else { cv.setPointerCapture(e.pointerId); active = [[p[0] - C, p[1] - C]]; strokes.push(active); }
  });
  cv.addEventListener('pointermove', function (e) { if (mode === 'kol' && active) { var p = pos(e); active.push([p[0] - C, p[1] - C]); draw(); } });
  ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { active = null; }); });
  FLOWERS.forEach(function (f, i) {
    var b = document.createElement('button'); b.type = 'button'; b.style.background = f[0]; b.title = f[1]; b.setAttribute('aria-label', f[1]); b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.onclick = function () { colour = f[0]; sw.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); };
    sw.appendChild(b);
  });
  function setMode(m) {
    mode = m; sw.hidden = m !== 'poo'; document.getElementById('undo').hidden = m !== 'kol';
    cv.style.touchAction = m === 'kol' ? 'none' : 'manipulation';
    ['poo', 'kol'].forEach(function (x) { document.getElementById(x).className = 'btn ' + (x === m ? 'btn--honey' : 'btn--ghost'); });
    document.getElementById('how').textContent = m === 'poo' ? 'Pick a flower colour, then tap a petal. The matching petals in that ring fill together.' : 'Draw with your finger between the dots. Each line is repeated eight ways.';
    draw();
  }
  document.getElementById('poo').onclick = function () { setMode('poo'); };
  document.getElementById('kol').onclick = function () { setMode('kol'); };
  document.getElementById('undo').onclick = function () { strokes.pop(); draw(); };
  document.getElementById('clear').onclick = function () { reset(); draw(); };
  document.getElementById('save').onclick = function () { SGL.save(cv, mode === 'poo' ? 'my-pookkalam.png' : 'my-kolam.png'); };
  reset(); setMode('poo');
  if (document.fonts) document.fonts.ready.then(draw);
})();
