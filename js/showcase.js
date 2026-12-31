/* Soul Good Honey — product showcase.
 * Browse: every honey from js/products.js sits in one carousel. Swipe / drag / arrows / keys move it; the jars
 *   turn a little as they travel (3D), the centre jar is biggest. One spring drives the position, so a drag
 *   follows the finger and lets go with momentum.
 * Focus: tap a jar → the others fly out, the chosen jar floats in the middle (slow bob + sway, follows the
 *   cursor a touch), its details slide in on the left and its pictures drift in from the back on the right.
 *   On phones the details are a bottom sheet under the floating jar. "All honeys" / Esc reverses it.
 * Jars are the approved Blender renders (real label artwork). Pictures open in a lightbox.
 */
(function () {
  'use strict';
  const root = document.querySelector('[data-showcase]');
  const P = window.SG_PRODUCTS, G = window.SG_GALLERY || {};
  if (!root || !P || !P.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGsap = !!window.gsap;
  const $ = s => root.querySelector(s);
  const stage = $('[data-sc-stage]'), track = $('[data-sc-track]'), caption = $('[data-sc-caption]');
  const head = $('[data-sc-head]'), nav = $('[data-sc-nav]'), dots = $('[data-sc-dots]');
  const word = $('[data-sc-word]'), detail = $('[data-sc-detail]'), sheet = $('[data-sc-sheet]');
  const info = $('[data-sc-info]'), gallery = $('[data-sc-gallery]'), closeBtn = $('[data-sc-close]');
  const n = P.length;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (a, m) => ((a % m) + m) % m;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // cubic in-out
  const rupee = v => '₹' + v.toLocaleString('en-IN');
  const wa = p => `https://wa.me/${window.SG_WHATSAPP}?text=` + encodeURIComponent(
    `Hi Soul Good! I'd like to order 1 × ${p.name} (${p.weight}, ${rupee(p.price)}) + ₹80 delivery charge.\nName:\nAddress:\nPincode:` + (window.SG_REF ? `\nRef: ${window.SG_REF}` : ''));
  const hexA = (hex, a) => { const v = parseInt(hex.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };

  /* ---------- build the jars ---------- */
  const items = P.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sc-item'; b.dataset.i = i;
    b.setAttribute('aria-label', `${p.name}, ${rupee(p.price)}, ${p.weight}. Open details`);
    b.innerHTML = `<span class="sc-item__shadow" aria-hidden="true"></span>` +
      `<img src="assets/img/jars/${p.id}-jar-1200.webp" srcset="assets/img/jars/${p.id}-jar-800.webp 593w, assets/img/jars/${p.id}-jar-1200.webp 890w, assets/img/jars/${p.id}-jar-1800.webp 1334w" ` +
      `sizes="(max-aspect-ratio: 9/10) 60vw, 46vh" width="${p.jar.w}" height="${p.jar.h}" alt="${p.alt}" draggable="false" decoding="async">`;
    track.appendChild(b);
    return { el: b, shadow: b.firstChild, p };
  });
  P.forEach((p, i) => {
    const d = document.createElement('button');
    d.type = 'button'; d.setAttribute('aria-label', `Show ${p.name}`);
    d.addEventListener('click', () => goTo(i));
    dots.appendChild(d);
  });

  /* ---------- layout (recomputed on resize) ---------- */
  let L = {};
  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight;
    const mob = W <= 860 || W / H < 0.9;
    const asp = P[0].jar.w / P[0].jar.h;
    let L2;
    if (mob) {
      const h0 = Math.min(H * 0.4, (W * 0.56) / asp);
      const hd = Math.min(H * 0.27, 300);
      const cyd = 140 + hd / 2;
      L2 = { mob, W, H, h0, hd, cy0: H * 0.53, cyd, xd: 0, spacing: W * 0.52, sheetTop: cyd + hd / 2 + 26 };
    } else {
      const h0 = Math.min(H * 0.44, 470);
      const hd = Math.min(H * 0.54, 540, (W - 2 * 120) * 0.31 / asp);   // fits the middle column, clear of the pictures
      L2 = { mob, W, H, h0, hd, cy0: H * 0.57, cyd: H * 0.56, xd: -W * 0.02, spacing: clamp(W * 0.25, 250, 380) };
    }
    // fit the jar between the heading and the name/price line, which must stay clear of the arrows
    // (measured, so short laptop windows and zoomed browsers work too)
    const headB = head.offsetTop + head.offsetHeight + 14;
    const navT = nav.offsetTop || (H - 90);
    const capH = Math.max(58, caption.offsetHeight || 0), gap = 18;
    const room = navT - 12 - capH - gap - headB;          // vertical space left for the centre jar
    L2.h0 = Math.max(120, Math.min(L2.h0, room));
    L2.cy0 = headB + Math.max(0, room - L2.h0) * 0.45 + L2.h0 / 2;
    L2.capTop = L2.cy0 + L2.h0 / 2 + gap;
    L2.el = Math.max(L2.h0, L2.hd);            // the element is laid out at its biggest size, scaled down from there
    L = L2;
    items.forEach(it => { it.el.style.height = L.el + 'px'; it.el.style.width = L.el * asp + 'px'; });
    stage.style.setProperty('--cap-top', `${L.capTop}px`);
    stage.style.setProperty('--sheet-top', `${L.sheetTop || 0}px`);
    if (L.mob) sheet.setAttribute('data-lenis-prevent', ''); else sheet.removeAttribute('data-lenis-prevent');
  }

  /* ---------- state ---------- */
  const S = { pos: 0, target: 0, f: 0, open: -1, mx: 0, my: 0, tmx: 0, tmy: 0 };
  let active = -1;
  const t0 = performance.now();

  function setActive(i) {
    if (i === active) return;
    active = i;
    const p = P[i];
    caption.innerHTML = `<h3>${p.name}</h3><p><span class="price">${rupee(p.price)}</span>${p.weight}${p.category ? ` · ${p.category}` : ''}</p>` +
      `<button type="button" class="btn btn--honey btn--sm showcase__buy" data-sc-buy aria-label="Buy ${p.name}">Buy</button>`;
    [...dots.children].forEach((d, k) => d.setAttribute('aria-current', k === i ? 'true' : 'false'));
    stage.style.setProperty('--glow', hexA(p.colour, 0.42));
    stage.style.setProperty('--word', p.word_colour);
    if (word.textContent !== p.word) {
      if (hasGsap && !reduced && word.textContent) {
        gsap.fromTo(word, { opacity: 0, y: 24 }, { opacity: 0.14, y: 0, duration: 0.7, ease: 'power3.out', overwrite: true,
          onStart: () => { word.textContent = p.word; } });
      } else word.textContent = p.word;
    }
  }

  /* ---------- render: one function places every jar for the current position and focus amount ---------- */
  function render(now) {
    const t = (now - t0) / 1000;
    const f = ease(clamp(S.f, 0, 1));
    S.mx += (S.tmx - S.mx) * 0.06; S.my += (S.tmy - S.my) * 0.06;
    const float = reduced ? 0 : 1;
    items.forEach((it, i) => {
      let o = mod(i - S.pos + n / 2, n) - n / 2;         // offset from the centre, wrapping round
      if (n === 2 && Math.abs(o) === 1) o = i === Math.round(mod(S.pos, n)) ? 0 : 1;
      const a = Math.abs(o);
      // carousel pose
      let x = o * L.spacing * (1 - 0.08 * Math.min(a, 2));
      let y = L.cy0 + a * a * L.h0 * 0.04 + Math.sin(t * 1.2 + i * 1.7) * 4 * float;
      let s = (L.h0 / L.el) * (1 - 0.24 * Math.min(a, 2));
      let ry = clamp(-o * 26, -42, 42), rz = o * 2.4;
      let op = a < 1.5 ? 1 - 0.1 * a : Math.max(0, 0.85 - (a - 1.5) * 1.7);
      // focus pose
      if (S.open >= 0) {
        if (i === S.open) {
          const bob = Math.sin(t * 1.1) * L.hd * 0.012 * float;
          x = lerp(x, L.xd + S.mx * 14, f);
          y = lerp(y, L.cyd + bob + S.my * 8, f);
          s = lerp(s, L.hd / L.el, f);
          ry = lerp(ry, Math.sin(t * 0.55) * 9 * float + S.mx * 10, f);
          rz = lerp(rz, Math.sin(t * 0.8) * 1.2 * float, f);
          op = lerp(op, 1, f);
        } else {
          const dir = o === 0 ? 1 : Math.sign(o);
          x = lerp(x, x + dir * L.W * 0.7, f);
          ry = lerp(ry, -dir * 50, f);
          op = op * (1 - f);
        }
      }
      it.el.style.transform = `translate3d(${(x - (L.el * P[i].jar.w / P[i].jar.h) / 2).toFixed(1)}px, ${(y - L.el / 2).toFixed(1)}px, 0) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      it.el.style.opacity = op.toFixed(3);
      it.el.style.zIndex = String(100 - Math.round(a * 10));
      it.el.style.visibility = op < 0.01 ? 'hidden' : 'visible';
      it.el.tabIndex = op < 0.2 || (S.open >= 0 && i !== S.open) ? -1 : 0;
      // the shadow stays on the "floor" while the jar bobs
      const lift = (S.open === i ? f : 0);
      it.shadow.style.setProperty('--shs', (1 - lift * 0.25).toFixed(3));
      it.shadow.style.setProperty('--sho', (1 - lift * 0.45).toFixed(3));
      it.shadow.style.setProperty('--sh', `${(lift * L.el * 0.06).toFixed(1)}px`);
    });
    setActive(mod(Math.round(S.pos), n));
  }

  /* ---------- motion loop (only while the section is on screen) ---------- */
  let visible = false, raf = 0;
  function loop(now) {
    raf = 0;
    if (!dragging) S.pos += (S.target - S.pos) * (reduced ? 1 : 0.11);
    if (Math.abs(S.target - S.pos) < 0.0005) S.pos = S.target;
    render(now);
    if (visible) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) kick(); }), { rootMargin: '120px' }).observe(stage);

  function goTo(i) {             // nearest copy of index i to the current position (wraps round)
    const base = Math.round(S.target);
    let d = mod(i - mod(base, n), n); if (d > n / 2) d -= n;
    S.target = base + d; kick();
  }
  const step = d => { if (S.open < 0) { S.target = Math.round(S.target) + d; kick(); } };
  $('[data-sc-prev]').addEventListener('click', () => step(-1));
  $('[data-sc-next]').addEventListener('click', () => step(1));
  track.addEventListener('keydown', e => {
    if (S.open >= 0) return;
    if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
  });
  items.forEach((it, i) => it.el.addEventListener('focus', () => { if (S.open < 0) goTo(i); }));

  /* ---------- drag / swipe ---------- */
  let dragging = false, down = null, moved = 0, last = null, vel = 0;
  track.addEventListener('pointerdown', e => {
    if (S.open >= 0 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    down = { x: e.clientX, y: e.clientY, pos: S.pos, item: e.target.closest('.sc-item'), id: e.pointerId, axis: null };
    moved = 0; vel = 0; last = { x: e.clientX, t: performance.now() };
  });
  track.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.axis && Math.hypot(dx, dy) > 6) {
      down.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (down.axis === 'x') { dragging = true; track.setPointerCapture(e.pointerId); track.classList.add('is-dragging'); }
    }
    moved = Math.max(moved, Math.hypot(dx, dy));
    if (!dragging) return;
    const now = performance.now();
    vel = 0.8 * vel + 0.2 * ((e.clientX - last.x) / Math.max(1, now - last.t));
    last = { x: e.clientX, t: now };
    S.pos = S.target = down.pos - dx / L.spacing;
    kick();
  });
  const release = e => {
    if (!down || (e && e.pointerId !== down.id)) return;
    const wasDrag = dragging, item = down.item;
    dragging = false; track.classList.remove('is-dragging');
    if (wasDrag) {
      // one jar per swipe (two at most when there are many products); a short, quick flick still moves one
      const start = Math.round(down.pos), maxStep = n <= 4 ? 1 : 2;
      const fling = clamp(-vel * 120 / L.spacing, -0.6, 0.6);
      let k = clamp(Math.round(S.pos + fling - start), -maxStep, maxStep);
      const dxTot = last.x - down.x;
      if (k === 0 && Math.abs(dxTot) > 40) k = dxTot < 0 ? 1 : -1;
      S.target = start + k; kick();
    } else if (item && moved < 8) {
      open(+item.dataset.i);
    }
    down = null;
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', () => { dragging = false; down = null; track.classList.remove('is-dragging'); S.target = Math.round(S.pos); kick(); });
  // keyboard / screen-reader "click" on a jar (no pointer events)
  items.forEach((it, i) => it.el.addEventListener('click', e => { if (e.detail === 0) open(i); }));
  // cursor parallax in the focus view
  if (fine && !reduced) stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    S.tmx = ((e.clientX - r.left) / r.width) * 2 - 1; S.tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
  });

  /* ---------- focus view ---------- */
  let tl = null, opener = null;
  function fillDetail(p) {
    info.innerHTML =
      `<p class="chapter__num">${String(P.indexOf(p) + 1).padStart(2, '0')} — ${p.name}</p>` +
      `<h2 tabindex="-1" data-sc-title>${p.name}</h2>` +
      (p.inside ? `<p class="showcase__inside">${p.inside}</p>` : '') +
      (p.category ? `<p class="showcase__cat">${p.category}</p>` : '') +
      `<p class="chapter__copy">${p.copy}</p>` +
      (p.confirm ? `<p class="confirm">${p.confirm}</p>` : '') +
      `<ul class="showcase__facts">${p.facts.map(f => `<li>${f}</li>`).join('')}</ul>` +
      `<p class="chapter__meta"><span class="price">${rupee(p.price)}</span><span>${p.weight}</span></p>` +
      // with a Razorpay link: "Pay online" is the main button and WhatsApp the second (outside Kerala / questions);
      // without one the card is exactly as before
      (p.pay
        ? `<div class="chapter__ctas"><a class="btn btn--honey" href="${p.pay}" target="_blank" rel="noopener" data-pay="${p.id}">Pay online</a>` +
          `<a class="btn btn--ghost" href="${wa(p)}" target="_blank" rel="noopener">Order on WhatsApp</a></div>` +
          `<p class="chapter__note">Secure payment by Razorpay. Delivery charge: ₹80 per order, added at checkout.</p>`
        : `<div class="chapter__ctas"><a class="btn btn--honey" href="${wa(p)}" target="_blank" rel="noopener">Order on WhatsApp</a>` +
          `<a class="btn btn--ghost" href="https://wa.me/c/${window.SG_WHATSAPP}" target="_blank" rel="noopener">View catalogue</a></div>` +
          `<p class="chapter__note">+ ₹80 delivery charge per order</p>`);
    const pics = p.gallery.filter(id => G[id]).slice(0, 4);
    // the wide picture takes the wide spot; portrait ones fill spots 0, 1, 2
    let spot = 0;
    gallery.innerHTML = pics.map((id, k) => {
      const g = G[id], wide = g.w / g.h > 1.6, square = Math.abs(g.w / g.h - 1) < 0.1;
      const sp = wide ? 3 : spot++;
      return `<button type="button" class="sc-card${wide ? ' is-wide' : square ? ' is-square' : ''}" data-spot="${sp}" data-k="${k}" aria-label="Enlarge picture: ${g.alt}">` +
        `<img src="assets/img/gallery/${id}-640.webp" srcset="assets/img/gallery/${id}-640.webp 640w, assets/img/gallery/${id}-1280.webp ${Math.min(1280, g.w)}w" ` +
        `sizes="(max-width: 860px) 62vw, 20vw" width="${g.w}" height="${g.h}" alt="${g.alt}" decoding="async"></button>`;
    }).join('');
    gallery.querySelectorAll('.sc-card').forEach(c => c.addEventListener('click', () => lightbox(pics, +c.dataset.k)));
    return pics;
  }
  const tilt = [3.5, -4, 2.2, -1.6];

  function open(i) {
    if (S.open >= 0 || tl) return;
    opener = items[i].el;
    goTo(i);
    S.open = i;
    const p = P[i];
    fillDetail(p);
    detail.hidden = false;
    detail.setAttribute('aria-label', `${p.name} details`);
    root.classList.add('is-open');
    // short screens: if the details card is taller than the section, the section grows so the order buttons
    // are never cut off (the page just scrolls a little further)
    fitDetail();
    kick();
    const cards = gallery.querySelectorAll('.sc-card');
    if (!hasGsap || reduced) {
      S.f = 1; [head, caption, nav].forEach(el => { el.style.opacity = 0; el.style.visibility = 'hidden'; });
      cards.forEach((c, k) => { c.style.transform = L.mob ? '' : `rotate(${tilt[+c.dataset.spot] || 0}deg)`; });
      info.querySelector('[data-sc-title]').focus({ preventScroll: true });
      return;
    }
    tl = gsap.timeline({ onComplete: () => { tl = null; }, onUpdate: kick });
    tl.to([head, caption, nav], { opacity: 0, y: -16, duration: 0.4, ease: 'power2.in', stagger: 0.04 }, 0)
      .set([head, caption, nav], { visibility: 'hidden' })
      .to(S, { f: 1, duration: 1.05, ease: 'none' }, 0.05)
      .fromTo(closeBtn, { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' }, 0.55)
      .fromTo(L.mob ? sheet : info, L.mob ? { yPercent: 100 } : { opacity: 0, x: -50 },
        L.mob ? { yPercent: 0, duration: 0.8, ease: 'power3.out' } : { opacity: 1, x: 0, duration: 0.8, ease: 'power3.out' }, 0.45)
      .fromTo(info.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.045 }, 0.6)
      // pictures drift in from behind (small, soft, turned) and settle into the collage
      .fromTo(cards, {
        opacity: 0, scale: 0.6, y: 60, z: -200, rotation: (k, c) => (L.mob ? 0 : (tilt[+c.dataset.spot] || 0) * 3), filter: 'blur(10px)',
      }, {
        opacity: 1, scale: 1, y: 0, z: 0, rotation: (k, c) => (L.mob ? 0 : tilt[+c.dataset.spot] || 0), filter: 'blur(0px)',
        duration: 1.0, ease: 'power3.out', stagger: 0.09, clearProps: 'filter',
      }, 0.55)
      .add(() => info.querySelector('[data-sc-title]').focus({ preventScroll: true }), 0.9);
    // gentle drift of the pictures with the cursor
    if (fine && !L.mob) startDrift(cards);
  }

  // desktop: grow the section when the details card is taller than the screen so no button is ever cut off;
  // runs when a honey opens and again whenever the window is resized while one is open
  function fitDetail() {
    stage.style.height = ''; root.classList.remove('is-tall');
    if (L.mob || S.open < 0) return;
    const padTop = parseFloat(getComputedStyle(sheet).paddingTop) || 160;
    const need = Math.ceil(padTop + info.offsetHeight + 40);
    if (need > stage.clientHeight) { stage.style.height = need + 'px'; root.classList.add('is-tall'); }
  }

  let driftRaf = 0;
  function startDrift(cards) {
    cancelAnimationFrame(driftRaf);
    const depth = [16, 26, 12, 20];
    const tick = () => {
      if (S.open < 0) return;
      cards.forEach((c, k) => {
        const d = depth[+c.dataset.spot] || 14;
        if (!tl) gsap.set(c, { x: -S.mx * d, y: -S.my * d * 0.6 });
      });
      driftRaf = requestAnimationFrame(tick);
    };
    driftRaf = requestAnimationFrame(tick);
  }

  function close() {
    if (S.open < 0 || tl) return;
    const done = () => {
      S.open = -1; S.f = 0; detail.hidden = true; root.classList.remove('is-open', 'is-tall'); stage.style.height = ''; tl = null; kick();
      if (hasGsap) gsap.set([closeBtn, info, sheet], { clearProps: 'opacity,transform' });
      if (opener) opener.focus({ preventScroll: true });
    };
    cancelAnimationFrame(driftRaf);
    if (!hasGsap || reduced) {
      [head, caption, nav].forEach(el => { el.style.opacity = ''; el.style.visibility = ''; });
      done(); return;
    }
    const cards = gallery.querySelectorAll('.sc-card');
    tl = gsap.timeline({ onUpdate: kick, onComplete: done });
    tl.to(cards, { opacity: 0, scale: 0.75, y: 40, duration: 0.4, ease: 'power2.in', stagger: 0.04 }, 0)
      .to(L.mob ? sheet : info, L.mob ? { yPercent: 100, duration: 0.5, ease: 'power2.in' } : { opacity: 0, x: -40, duration: 0.4, ease: 'power2.in' }, 0)
      .to(closeBtn, { opacity: 0, duration: 0.25 }, 0)
      .to(S, { f: 0, duration: 0.9, ease: 'none' }, 0.15)
      .set([head, caption, nav], { visibility: 'visible' }, 0.6)
      .to([head, caption, nav], { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.05 }, 0.6);
  }
  closeBtn.addEventListener('click', close);
  // "Buy" under the jar opens the same view as tapping it (price, Pay online, WhatsApp)
  caption.addEventListener('click', e => { if (e.target.closest('[data-sc-buy]')) open(active); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.open >= 0 && !lb.open) close(); });
  // swipe down on the sheet (phones) closes it, when it is scrolled to the top
  let sy = null;
  sheet.addEventListener('touchstart', e => { sy = sheet.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (sy !== null && e.changedTouches[0].clientY - sy > 90) close(); sy = null; }, { passive: true });

  /* ---------- lightbox ---------- */
  const lb = document.querySelector('[data-lightbox]');
  const lbImg = lb.querySelector('[data-lb-img]');
  let lbList = [], lbK = 0;
  function lbShow(k) {
    lbK = mod(k, lbList.length);
    const id = lbList[lbK], g = G[id];
    lbImg.src = `assets/img/gallery/${id}-1280.webp`; lbImg.alt = g.alt; lbImg.width = g.w; lbImg.height = g.h;
    lb.querySelectorAll('.lightbox__arrow').forEach(a => { a.hidden = lbList.length < 2; });
  }
  function lightbox(list, k) { lbList = list; lbShow(k); if (typeof lb.showModal === 'function') lb.showModal(); else lb.setAttribute('open', ''); }
  lb.querySelector('[data-lb-close]').addEventListener('click', () => lb.close());
  lb.querySelector('[data-lb-prev]').addEventListener('click', () => lbShow(lbK - 1));
  lb.querySelector('[data-lb-next]').addEventListener('click', () => lbShow(lbK + 1));
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
  lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') lbShow(lbK - 1); if (e.key === 'ArrowRight') lbShow(lbK + 1); });

  /* ---------- Trio: show "Pay online" only when a Razorpay link is set in products.js ---------- */
  const trioPay = document.querySelector('[data-trio-pay]');
  if (trioPay && window.SG_TRIO_PAY) { trioPay.href = window.SG_TRIO_PAY; trioPay.hidden = false; }

  /* ---------- go ---------- */
  layout();
  render(performance.now());
  layout();                                   // again, now the name/price line has its real height
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); kick(); });
  window.addEventListener('resize', () => { clearTimeout(layout._t); layout._t = setTimeout(() => { layout(); fitDetail(); kick(); }, 100); });
  window.soulShowcase = { open, close, goTo, state: S };   // dev helper for checks
})();
