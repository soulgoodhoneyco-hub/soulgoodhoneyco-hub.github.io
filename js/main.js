/* Soul Good Honey — page choreography.
 * Intro: scroll progress (lerped) → scene canvas + real jar cut-outs placed on the shore.
 * Chapters: GSAP ScrollTrigger pinned timelines (rise → lid lifts → pour → settle → info).
 * Lenis gives the smooth scroll. Everything degrades to still, settled frames for
 * prefers-reduced-motion, or if the CDN scripts fail to load.
 */
(function () {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  if (reduced) root.classList.add('reduced');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hasGsap = !!(window.gsap && window.ScrollTrigger);

  /* ---------- smooth scroll ---------- */
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    if (hasGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(time => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = time => { lenis.raf(time); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    }
  }
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); const el = id.length > 1 && document.querySelector(id);
    if (!el && id !== '#top') return;
    e.preventDefault();
    const target = id === '#top' ? 0 : el;
    if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 }); else (id === '#top' ? window.scrollTo(0, 0) : el.scrollIntoView());
  }));

  /* ---------- nav: glass over the sky, solid over cream ---------- */
  const nav = document.querySelector('[data-nav]');
  const intro = document.getElementById('intro');

  /* ---------- 1. intro: the lake scene ---------- */
  const canvas = document.querySelector('[data-scene]');
  const headline = document.querySelector('[data-headline]');
  const cue = document.querySelector('[data-scrollcue]');
  const arrive = document.querySelector('[data-arrive]');
  let scene = null;
  if (!reduced) {
    try { scene = window.LakeScene && window.LakeScene(canvas, { onFirstFrame: () => intro.classList.add('is-live') }); }
    catch (e) { console.warn('WebGL scene unavailable, showing the still', e); scene = null; }
  }
  if (!scene) {
    intro.classList.add('is-still');
    const still = document.querySelector('[data-still]');
    still.querySelectorAll('[data-srcset]').forEach(s => { s.srcset = s.dataset.srcset; });
    still.querySelectorAll('img[data-src]').forEach(i => { i.src = i.dataset.src; });
  }

  let target = 0, shown = 0, t0 = performance.now();
  let introVisible = true;

  function introProgress() {
    const r = intro.getBoundingClientRect();
    const total = intro.offsetHeight - intro.firstElementChild.offsetHeight;
    return total > 0 ? clamp(-r.top / total) : 1;
  }

  function introFrame(now) {
    if (!scene) return;
    const t = (now - t0) / 1000;
    target = introProgress();
    shown += (target - shown) * 0.085;                 // buttery: lerp toward the scroll position
    if (Math.abs(target - shown) < 0.0002) shown = target;
    const p = shown;
    scene.render(p, t);
    const out = smooth(0.04, 0.15, p);
    headline.style.opacity = 1 - out;
    headline.style.visibility = out === 1 ? 'hidden' : '';   // its button must not catch taps once it has faded
    headline.style.transform = `translate3d(0, ${-60 * out}px, 0)`;  // fades up and away
    cue.style.opacity = 1 - smooth(0.01, 0.05, p);
    arrive.classList.toggle('is-on', p > 0.93);
  }

  function onResize() { if (scene) { scene.resize(); introFrame(performance.now()); } pours.forEach(p => p.pour.resize()); }

  /* ---------- 2. chapters ---------- */
  const pours = [];
  document.querySelectorAll('[data-chapter]').forEach(ch => {
    const canvas = ch.querySelector('[data-pour]');
    pours.push({ ch, pour: window.HoneyPour(canvas), state: { pour: 0 }, jar: ch.querySelector('[data-jarwrap]'), body: ch.querySelector('[data-body]'), stage: ch.querySelector('.chapter__stage'), active: false });
  });

  function drawPours(now) {
    const t = (now - t0) / 1000;
    for (const P of pours) {
      if (!P.active && P.state.pour <= 0 && !(P.state.ripple > 0)) continue;
      const s = P.stage.getBoundingClientRect(), j = P.body.getBoundingClientRect();
      const mouthAt = parseFloat(P.jar.dataset.mouthAt || '12') / 100;
      const mouth = j.top - s.top + j.height * mouthAt + j.width * 0.012;   // the honey surface at the open rim
      P.pour.draw(P.state.pour, t, { x: j.left - s.left + j.width / 2, top: -30, mouth, w: Math.max(26, j.width * 0.22), mouthW: j.width * 0.42 }, P.state.ripple || 0);
    }
  }

  /* ---------- desktop: the jar leans a few degrees toward the cursor, light slides over the glass ---------- */
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && !reduced) {
    pours.forEach(P => {
      const tilt = P.ch.querySelector('[data-tilt]'), glint = P.ch.querySelector('[data-glint]');
      const st = { tx: 0, ty: 0, x: 0, y: 0 };
      P.stage.addEventListener('pointermove', e => {
        const r = P.stage.getBoundingClientRect();
        st.tx = (e.clientX - r.left) / r.width * 2 - 1; st.ty = (e.clientY - r.top) / r.height * 2 - 1;
      });
      P.stage.addEventListener('pointerleave', () => { st.tx = 0; st.ty = 0; });
      P.tiltTick = () => {
        st.x += (st.tx - st.x) * 0.08; st.y += (st.ty - st.y) * 0.08;
        tilt.style.transform = `rotateY(${st.x * 5}deg) rotateX(${-st.y * 3}deg)`;
        glint.style.setProperty('--gx', `${28 + st.x * 22}%`); glint.style.setProperty('--gy', `${16 + st.y * 10}%`);
      };
    });
  }

  function loop(now) {
    if (introVisible) introFrame(now);
    drawPours(now);
    for (const P of pours) if (P.tiltTick && P.active) P.tiltTick();
    requestAnimationFrame(loop);
  }

  // intro visibility (pause painting when off-screen)
  new IntersectionObserver(es => es.forEach(e => { introVisible = e.isIntersecting; }), { rootMargin: '100px' }).observe(intro);
  // nav colour
  new IntersectionObserver(es => es.forEach(e => nav.classList.toggle('is-solid', !e.isIntersecting)), { rootMargin: '-80px 0px 0px 0px' }).observe(intro.querySelector('.intro__stage'));
  const navObs = () => nav.classList.toggle('is-solid', intro.getBoundingClientRect().bottom < 80);
  window.addEventListener('scroll', navObs, { passive: true });

  // snap the eased intro to the current scroll (used for screenshots / anchor jumps)
  window.soulSettle = () => { target = shown = introProgress(); introFrame(performance.now()); };
  // dev helper: grab the exact frame + camera rectangle (call right after soulSettle)
  window.soulGrab = () => { introFrame(performance.now()); return { png: canvas.toDataURL('image/png'), view: scene && scene.view(shown), size: [canvas.width, canvas.height] }; };

  window.addEventListener('resize', () => { clearTimeout(onResize._t); onResize._t = setTimeout(onResize, 120); });
  onResize();
  requestAnimationFrame(loop);

  /* ---------- one scroll = one move: the intro jumps in a single smooth glide to the settled lake scene (and back) ---------- */
  if (lenis && scene) {
    const DURATION = 3, ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let moving = false, swallow = false, lastWheel = 0, ty0 = null, tdone = false;
    const geo = () => { const r = intro.getBoundingClientRect(); const top = window.scrollY + r.top; return { top, end: top + Math.max(0, intro.offsetHeight - intro.firstElementChild.offsetHeight) }; };
    const glide = y => {
      moving = true;
      lenis.scrollTo(y, { duration: DURATION, easing: ease, lock: true, force: true, onComplete: () => { moving = false; swallow = true; } });
    };
    // returns true when the gesture was handled by the glide
    const handle = dir => {                                    // dir: +1 down, -1 up
      if (moving) return true;
      const g = geo(), y = window.scrollY;
      if (g.end - g.top < 50 || y < g.top - 2 || y > g.end + 2) return false;   // not inside the intro
      if (dir > 0 && y < g.end - 4) { glide(g.end); return true; }
      if (dir < 0 && y > g.top + 4) { glide(g.top); return true; }
      return false;
    };
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaY) < 1) return;
      const now = performance.now(), gap = now - lastWheel; lastWheel = now;
      if (moving || (swallow && gap < 140)) { e.preventDefault(); e.stopImmediatePropagation(); return; }   // ignore the rest of the same swipe
      swallow = false;
      if (handle(e.deltaY > 0 ? 1 : -1)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, { passive: false, capture: true });
    window.addEventListener('touchstart', e => { ty0 = e.touches[0].clientY; tdone = false; }, { passive: true });
    window.addEventListener('touchmove', e => {
      if (ty0 === null) return;
      const d = ty0 - e.touches[0].clientY;
      if (moving || tdone) { if (e.cancelable) e.preventDefault(); return; }
      if (Math.abs(d) > 14 && handle(d > 0 ? 1 : -1)) { tdone = true; if (e.cancelable) e.preventDefault(); }
    }, { passive: false });
    window.addEventListener('touchend', () => { ty0 = null; }, { passive: true });
    window.addEventListener('keydown', e => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const down = ['ArrowDown', 'PageDown', ' ', 'Spacebar'].includes(e.key) && !e.shiftKey, up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
      if ((down || up) && handle(down ? 1 : -1)) e.preventDefault();
    });

    // autoplay: on a fresh load at the top, play the same glide by itself as soon as the sky is on screen (the other layers keep arriving during the glide)
    // (waits at most ~7s so a slow connection never leaves the sky frozen); scrolling is free afterwards
    const t00 = performance.now();
    const auto = () => {
      if (moving || window.scrollY > geo().top + 4) return;               // already scrolled / restored position / anchor link
      if (intro.classList.contains("is-live") || performance.now() - t00 > 7000) handle(1);
      else setTimeout(auto, 150);
    };
    auto();
  }

  // autoplay fallback when the smooth-scroll library did not load (slow or blocked CDN): same glide, hand-rolled
  if (!lenis && scene) {
    const t00 = performance.now(), D = 3000, ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const go = () => {
      const top = window.scrollY + intro.getBoundingClientRect().top, end = top + Math.max(0, intro.offsetHeight - intro.firstElementChild.offsetHeight);
      if (window.scrollY > top + 4 || end - top < 50) return;
      const st = performance.now(), de = document.documentElement;
      de.style.overflow = 'hidden';                                      // no fighting the glide for 3s
      const step = now => { const k = clamp((now - st) / D); window.scrollTo(0, top + (end - top) * ease(k)); if (k < 1) requestAnimationFrame(step); else de.style.overflow = ''; };
      requestAnimationFrame(step);
    };
    const wait = () => { if (intro.classList.contains("is-live") || performance.now() - t00 > 7000) go(); else setTimeout(wait, 150); };
    wait();
  }

  if (!hasGsap || reduced) return; // settled CSS layout is the fallback

  gsap.registerPlugin(ScrollTrigger);
  // chapters are 4+ screens down: build their timelines just after first paint, not during it
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 200));
  let built = false;
  const build = () => { if (built) return; built = true; initChapters(); ScrollTrigger.refresh(); };
  idle(build, { timeout: 1500 });
  window.addEventListener('scroll', build, { once: true, passive: true });

  /* ---------- Sidr: "the Assembly" ----------
   * 1 the lid-off jar glides in from the LEFT and settles in front of SIDR
   * 2 honey falls from the top of the screen into the open jar, thins, stops; a ripple spreads at the mouth
   * 3 the real lid flies in from the RIGHT, turns flat, drops on (tiny settle) and twists a quarter turn
   * 4 a soft light sweep crosses the glass, then the info appears
   * Scroll-scrubbed: it plays forward and reverses with the scroll. Slight motion blur only at speed. */
  function buildAssembly(P, mob) {
    const { ch, jar, state } = P;
    const word = ch.querySelector('[data-word]'), lid = ch.querySelector('[data-lid]'), mouth = ch.querySelector('[data-mouth]');
    const info = ch.querySelector('[data-info]'), sweep = ch.querySelector('[data-sweep]'), sheen = ch.querySelector('[data-lidsheen]');
    const shadow = ch.querySelector('.chapter__shadow');
    const blurJar = document.querySelector('#mb-jar feGaussianBlur'), blurLid = document.querySelector('#mb-lid feGaussianBlur');
    const vw = () => window.innerWidth, vh = () => window.innerHeight;
    state.ripple = 0;
    // motion blur follows the real on-screen speed of the jar and the lid
    let last = null;
    const blur = () => {
      const now = performance.now();
      const jx = gsap.getProperty(jar, 'x'), lx = gsap.getProperty(lid, 'x'), ly = gsap.getProperty(lid, 'y');
      if (last) {
        const dt = Math.max(16, now - last.t) / 1000;
        const vj = Math.abs(jx - last.jx) / dt, vl = Math.hypot(lx - last.lx, ly - last.ly) / dt;
        const bj = Math.min(9, vj / 260), bl = Math.min(9, vl / 260);
        blurJar.setAttribute('stdDeviation', `${bj.toFixed(2)} ${(bj * 0.12).toFixed(2)}`);
        blurLid.setAttribute('stdDeviation', `${bl.toFixed(2)} ${(bl * 0.3).toFixed(2)}`);
        jar.style.filter = bj > 0.35 ? 'url(#mb-jar)' : '';
        lid.style.filter = bl > 0.35 ? 'url(#mb-lid)' : '';
      }
      last = { t: now, jx, lx, ly };
    };
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate: blur,
      scrollTrigger: {
        trigger: ch, start: 'top top', end: () => '+=' + vh() * 3.4, pin: ch.querySelector('.chapter__stage'), scrub: 0.6,
        invalidateOnRefresh: true,
        onToggle: self => { P.active = self.isActive; if (!self.isActive) { jar.style.filter = ''; lid.style.filter = ''; } },
      },
    });
    tl.set(mouth, { opacity: 1 }, 0)
      .set(jar, { left: '50%' }, 0)
      .fromTo(word, { scale: 1.12, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.6, ease: 'power2.out' }, 0)
      // 1 jar glides in from the left (a little tilt that straightens), tiny settle
      .fromTo(jar, { x: () => -vw() * 0.72, rotation: -5, opacity: 1 }, { x: 0, rotation: 0, duration: 2.2, ease: 'back.out(1.15)' }, 0.2)
      .fromTo(shadow, { opacity: 0 }, { opacity: 1, duration: 0.8 }, 1.6)
      .set(lid, { x: () => vw() * 0.75, y: () => -vh() * 0.32, rotation: 34 }, 0)   // lid waits off-screen right
      // 2 honey from the top of the screen into the open jar; ripple at the mouth as it thins and stops
      .fromTo(state, { pour: 0 }, { pour: 1, duration: 3.2 }, 2.5)
      .fromTo(state, { ripple: 0 }, { ripple: 0.999, duration: 1.8 }, 4.6)
      // 3 lid flies in from the right, turns flat and hovers, drops on, tiny settle bounce
      .to(lid, { x: 0, y: () => -vh() * 0.09, rotation: 0, duration: 1.6, ease: 'power3.out' }, 5.8)
      .to(lid, { y: 0, duration: 0.42, ease: 'power2.in' }, 7.4)
      .set(mouth, { opacity: 0 }, 7.8)
      .to(lid, { y: () => -vh() * 0.006, duration: 0.14, ease: 'power1.out' }, 7.82)
      .to(lid, { y: 0, duration: 0.14, ease: 'power1.in' }, 7.96)
      //   quarter twist: a slight wobble while a light slides round the lid
      .to(lid, { rotation: -1.6, duration: 0.25, ease: 'power1.inOut' }, 8.1)
      .to(lid, { rotation: 0, duration: 0.3, ease: 'power1.inOut' }, 8.35)
      .fromTo(sheen, { opacity: 0, '--sx': '100%' }, { opacity: 1, '--sx': '0%', duration: 0.6, ease: 'power1.inOut' }, 8.1)
      .to(sheen, { opacity: 0, duration: 0.2 }, 8.7)
      // 4 one soft light sweep across the glass
      .fromTo(sweep, { '--sw': '80%' }, { '--sw': '20%', duration: 1.0, ease: 'power1.inOut' }, 8.9)
      .fromTo(sweep, { opacity: 0 }, { opacity: 1, duration: 0.18 }, 8.9)
      .to(sweep, { opacity: 0, duration: 0.2 }, 9.7)
      //   then the jar steps aside and the info appears
      .to(jar, mob ? { y: () => -vh() * 0.115, scale: 0.97, duration: 1.3, ease: 'power2.inOut' } : { left: '70%', duration: 1.5, ease: 'power2.inOut' }, 9.9)
      .to(word, mob ? { opacity: 0.5, duration: 1.3 } : { x: () => vw() * 0.16, opacity: 0.5, duration: 1.5, ease: 'power2.inOut' }, 9.9)
      .fromTo(info, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.3, ease: 'power2.out' }, 10.1)
      .to({}, { duration: 0.8 });
  }

  function initChapters() {
  const mm = gsap.matchMedia();

  mm.add({ desk: '(min-aspect-ratio: 9/10)', mob: '(max-aspect-ratio: 9/10)' }, ctx => {
    const { mob } = ctx.conditions;
    pours.forEach(P => {
      const { ch, jar, state } = P;
      const word = ch.querySelector('[data-word]'), lid = ch.querySelector('[data-lid]'), mouth = ch.querySelector('[data-mouth]');
      const info = ch.querySelector('[data-info]');
      const vh = () => window.innerHeight;
      gsap.set(jar, { xPercent: -50, x: 0 });
      gsap.set(word, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
      if (!mob) gsap.set(info, { yPercent: -50, y: 0 });
      if (ch.hasAttribute('data-assembly')) { buildAssembly(P, mob); return; }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: ch, start: 'top top', end: () => '+=' + vh() * 2.8, pin: ch.querySelector('.chapter__stage'), scrub: 0.6,
          invalidateOnRefresh: true,
          onToggle: self => { P.active = self.isActive; },
        },
      });
      // 1 the jar rises into frame in front of its word
      tl.fromTo(jar, { left: '50%', y: () => vh() * 0.75, opacity: 0 }, { left: '50%', y: 0, opacity: 1, duration: 2.2, ease: 'power3.out' }, 0)
        .fromTo(word, { scale: 1.16, opacity: 0 }, { scale: 1, opacity: 1, duration: 2, ease: 'power2.out' }, 0)
      // 2 the real lid lifts off, floats up, tilting; the open mouth shows
        .to(lid, { y: () => -vh() * (mob ? 0.07 : 0.17), xPercent: mob ? -26 : -40, rotation: -13, duration: 1.6, ease: 'power2.out' }, 2.2)
        .to(mouth, { opacity: 1, duration: 0.35 }, 2.35)
      // 3 the golden pour
        .fromTo(state, { pour: 0 }, { pour: 1, duration: 4.4 }, 2.9)
      // 4 the lid settles back
        .to(lid, { y: 0, xPercent: 0, rotation: 0, duration: 1.15, ease: 'power2.inOut' }, 7.35)
        .to(mouth, { opacity: 0, duration: 0.2 }, 8.3)
      // 5 the jar moves aside and the info slides in
        .to(jar, mob ? { y: () => -vh() * 0.11, scale: 0.86, duration: 1.4, ease: 'power2.inOut' } : { left: '70%', duration: 1.6, ease: 'power2.inOut' }, 8.4)
        .to(word, mob ? { opacity: 0.5, duration: 1.4 } : { x: () => window.innerWidth * 0.16, opacity: 0.5, duration: 1.6, ease: 'power2.inOut' }, 8.4)
        .fromTo(info, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.4, ease: 'power2.out' }, 8.6)
        .to({}, { duration: 0.8 });
    });

    // trio: the three real jars slide in together from the centre, fan out and land on the stone;
    // once settled, the approved hero composite (same pixels + light + shadows) fades in on top
    const frame = document.querySelector('[data-trio-frame]');
    const tj = gsap.utils.toArray('[data-trio-jar]');
    const fx = el => parseFloat(getComputedStyle(el).getPropertyValue('--x'));
    gsap.set(tj, { xPercent: -50 });
    gsap.timeline({ scrollTrigger: { trigger: '#trio', start: 'top 75%', end: 'center center', scrub: 0.6, invalidateOnRefresh: true } })
      .fromTo('[data-trio-word]', { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1, duration: 1 }, 0)
      .fromTo(tj, {
        x: (i, el) => (50 - fx(el)) / 100 * frame.offsetWidth, y: () => -frame.offsetHeight * 0.55, opacity: 0, rotation: 0,
      }, {
        x: 0, y: 0, opacity: 1, rotation: 0, duration: 1.3, ease: 'power3.out', stagger: { each: 0.06, from: 'center' },
      }, 0.1)
      .fromTo('[data-trio-final]', { opacity: 0 }, { opacity: 1, duration: 0.35 }, 1.35)
      .fromTo('[data-trio-info]', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.8 }, 0.9);

    gsap.utils.toArray('.steps__list li').forEach((li, i) => gsap.from(li, { opacity: 0, y: 30, duration: 0.8, delay: i * 0.08, ease: 'power2.out', scrollTrigger: { trigger: li, start: 'top 88%' } }));
  });
  }

  window.addEventListener('load', () => built && ScrollTrigger.refresh());
})();
