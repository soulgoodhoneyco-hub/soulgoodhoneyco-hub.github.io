/* Tap-to-fill colouring. The line drawing is multiplied over a paint layer, so edges stay crisp. */
(function () {
  'use strict';
  var PICS = window.SGL_PICS, cv = document.getElementById('sheet'), ctx = cv.getContext('2d');
  var line = document.createElement('canvas'), paint = document.createElement('canvas');
  var W, H, ink, undo = [], colour, current;
  var COLOURS = ['#c8231b','#e8641e','#f4a11f','#f4d41f','#a7c23a','#2f8f4e','#0f4825','#38b2a3','#7db9ea','#2b6cc4','#23307a','#7a3f98','#d6457a','#f3c7a2','#8a5a32','#4a2f1d','#9a9a9a','#222222','#ffffff'];
  var sw = document.getElementById('swatches');
  COLOURS.forEach(function (c, i) {
    var b = document.createElement('button'); b.type = 'button'; b.style.background = c;
    b.setAttribute('aria-label', 'Colour ' + (i + 1)); b.setAttribute('aria-pressed', 'false');
    b.onclick = function () { pick(c, b); }; sw.appendChild(b);
  });
  function pick(c, b) {
    colour = [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); });
    sw.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
  }
  pick(COLOURS[2], sw.children[2]);
  function render() {
    ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(paint, 0, 0);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(line, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  function load(id) {
    var p = PICS.filter(function (x) { return x.id === id; })[0] || PICS[0]; current = p;
    var img = new Image();
    img.onload = function () {
      if (current !== p) return;
      W = cv.width = line.width = paint.width = img.naturalWidth; H = cv.height = line.height = paint.height = img.naturalHeight;
      var l = line.getContext('2d', { willReadFrequently: true }); l.drawImage(img, 0, 0);
      var d = l.getImageData(0, 0, W, H).data; ink = new Uint8Array(W * H);
      for (var i = 0; i < W * H; i++) ink[i] = d[i * 4] < 150 ? 1 : 0;
      var c = paint.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); undo = []; render();
    };
    img.src = 'img/' + p.id + '.png';
    cv.setAttribute('aria-label', p.name + ', colouring page');
    document.getElementById('picname').textContent = p.name;
    document.querySelectorAll('[data-pic]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.pic === p.id ? 'true' : 'false'); });
  }
  function fill(x, y) {
    if (!ink || ink[y * W + x]) return;
    var c = paint.getContext('2d', { willReadFrequently: true }), im = c.getImageData(0, 0, W, H), d = im.data;
    undo.push(c.getImageData(0, 0, W, H)); if (undo.length > 12) undo.shift();
    var seen = new Uint8Array(W * H), stack = [y * W + x]; seen[y * W + x] = 1;
    function set(p) { d[p * 4] = colour[0]; d[p * 4 + 1] = colour[1]; d[p * 4 + 2] = colour[2]; }
    function visit(q) { if (seen[q]) return; seen[q] = 1; if (ink[q]) set(q); else stack.push(q); }
    while (stack.length) {
      var p = stack.pop(), px = p % W; set(p);
      if (px > 0) visit(p - 1); if (px < W - 1) visit(p + 1);
      if (p >= W) visit(p - W); if (p < W * (H - 1)) visit(p + W);
    }
    c.putImageData(im, 0, 0); render();
  }
  cv.addEventListener('click', function (e) {
    var r = cv.getBoundingClientRect();
    fill(Math.min(W - 1, Math.max(0, Math.floor((e.clientX - r.left) * W / r.width))), Math.min(H - 1, Math.max(0, Math.floor((e.clientY - r.top) * H / r.height))));
  });
  document.getElementById('undo').onclick = function () { if (undo.length) { paint.getContext('2d').putImageData(undo.pop(), 0, 0); render(); } };
  document.getElementById('clear').onclick = function () { load(current.id); };
  document.getElementById('print').onclick = function () { window.print(); };
  document.getElementById('save').onclick = function () { SGL.save(cv, 'soul-good-life-' + current.id + '.png'); };
  document.querySelectorAll('[data-pic]').forEach(function (b) { b.onclick = function () { load(b.dataset.pic); cv.scrollIntoView({ block: 'start' }); }; });
  load((location.hash || '').slice(1));
  window.addEventListener('hashchange', function () { load(location.hash.slice(1)); });
})();
