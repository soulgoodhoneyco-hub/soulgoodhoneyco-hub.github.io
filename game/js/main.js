// Screens, saving, and the loop that ties the world to the picture.
import { World } from './world.js';
import { View } from './draw.js?v=6';
import { LIST, THEMES, HONEYS } from './stages.js';
import { loadAll, stageArt, META, IMG } from './art.js';
import { listen, read, release, mode } from './input.js';
import { sfx, start as startAudio, music, toggle, isOn } from './audio.js';
import { CARDS, GEM_FACTS, CHECK_FACTS } from './cards.js';
import { SOURCES } from './sources.js';
import { Guide } from './guide.js?v=7';

const $ = id => document.getElementById(id), KEY = 'sgh-guardian-2d', OPEN = document.documentElement.dataset.open === 'all';
let save = { done: {}, seen: {} }; try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* private window */ }
if (save.done.nuts) { save.done.temple = save.done.puttu; save.done.puttu = save.done.nuts; delete save.done.nuts; if (!save.done.temple) delete save.done.temple; } // an earlier preview had another fifth stage
const recall = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private window */ } };
const view = new View($('view')); view.rays.on = save.rays !== false; let world = null, state = 'title', last = 0, toastT = 0;
const TOUCHSAY = { 'Arrow keys or WASD to run, Space to jump. Jump again in the air!': 'Run with ◀ ▶ and jump with ▲. Tap ▲ again in the air!', 'J to punch, K to throw honey, Shift to dash.': '✊ punches, ✦ throws honey, » dashes.', 'Press down in the air to slam.': 'Press ▼ in the air to slam.', 'Endless boosters! Hold jump to rise, let go to sink.': 'Endless boosters! Hold ▲ to rise, let go to sink.', 'Boosters on! Hold jump and dodge the fountains.': 'Boosters on! Hold ▲ and dodge the fountains.' };
const NOUN = { bee: ['bee', 'bees'], fruit: ['litchi', 'litchis'], nest: ['trap', 'traps'], ring: ['ring', 'rings'], lamp: ['lamp', 'lamps'], boss: ['Sorcerer', 'Sorcerer'] };

let factEnd = 0, waiting = 0;
function say(text, fact, who) { // who: the source of a checkpoint lesson
  const now = performance.now(); clearTimeout(waiting); if (!fact && now < factEnd) { waiting = setTimeout(() => state === 'play' && say(text), factEnd - now); return; } const stay = who ? 6000 : 1900 + text.length * 38; if (fact) factEnd = now + (who ? 5600 : 3600); const t = $('toast'); t.classList.toggle('beefact', !!fact); t.classList.toggle('atcheck', !!who); t.textContent = mode.touch ? TOUCHSAY[text] || text : text; if (who) { const by = document.createElement('small'); by.textContent = 'Source: ' + who; t.append(by); } t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), stay); }
function hexes(n) { return [0, 1, 2].map(i => `<i class="${i < n ? '' : 'off'}"></i>`).join(''); }
function pop(id) { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
function hud(what) {
  const w = world, g = w.info; if (!what || what === 'hp') $('hearts').innerHTML = [0, 1, 2, 3].map(i => `<b class="${i < w.hero.hp ? '' : 'off'}">♥</b>`).join('');
  if (!what || what === 'goal') $('goal').textContent = g.goal === 'boss' ? 'Sorcerer' : `${NOUN[g.goal][1][0].toUpperCase() + NOUN[g.goal][1].slice(1)} ${Math.min(w.got, g.need)}/${g.need}`;
  if (!what || what === 'goal') marks();
  if (!what || what === 'drops') $('drops').innerHTML = `<i class="dr"></i>${w.count}`; if (!what || what === 'gem') $('gems').innerHTML = hexes(w.gems); if (what) pop({ hp: 'hearts', goal: 'goal', drops: 'drops', gem: 'gems' }[what]);
}
// Small marks on the progress bar: where each goal of this stage waits, gold until it is done.
function marks() { const w = world, way = $('way'); way.querySelectorAll('s').forEach(m => m.remove()); if (!['bee', 'nest', 'lamp'].includes(w.info.goal)) return; w.marks ||= w.ents.filter(e => e.kind === w.info.goal); for (const e of w.marks) { const m = document.createElement('s'); m.className = e.taken ? 'done' : ''; m.style.left = 100 * e.x0 / w.gate + '%'; way.append(m); } }
// A message must not hide the Guardian: it turns see-through while he is behind it.
function clearView() { const t = $('toast'); if (!t.classList.contains('show')) return; const h = world.hero, r = t.getBoundingClientRect(), u = innerWidth / view.W, x = (h.x - view.L) * u, y = (h.y - view.T) * u; t.classList.toggle('thin', x + 26 > r.left && x - 26 < r.right && y > r.top && y - 126 * u < r.bottom); }
const hooks = {
  sfx: n => sfx[n]?.(), fx: (...a) => view.fx(...a), say: text => say(text),
  on(k, v) {
    if (['hp', 'goal', 'drops', 'gem'].includes(k)) { hud(k); if (k === 'gem') say(GEM_FACTS[world.id][(v - 1) % 3], true); } else if (k === 'check') { const f = CHECK_FACTS[world.id]?.[v]; if (f) say(f[0], true, f[1]); } else if (k === 'jump') view.jump(); else if (k === 'power' && v) say({ fire: 'Triple honey!', jet: mode.touch ? 'Boosters! Hold ▲ to fly.' : 'Boosters! Hold jump to fly.', shield: 'Honey shield!' }[v]);
    else if (k === 'missing') say(`${v} ${NOUN[world.info.goal][v > 1 ? 1 : 0]} still to find. A bee will carry you there.`); else if (k === 'ferry') say(v > 0 ? 'A bee carries you to the next one.' : 'You found them all! Off to the gate.'); else if (k === 'passed') say(`You passed a ${NOUN[world.info.goal][0]}. Follow the gold arrow back.`); else if (k === 'down') { hud(); say('Back to the lamp. You can do this!'); }
    else if (k === 'boss') { $('boss').hidden = !v; music(world.id, !!v); if (v) { $('boss').firstElementChild.textContent = v.name; $('boss').querySelector('i').style.width = 100 * v.hp / v.max + '%'; say(v.name + '!'); } }
    else if (k === 'bosshp') $('boss').querySelector('i').style.width = 100 * Math.max(0, v.hp) / v.max + '%'; else if (k === 'clear') setTimeout(cleared, 2300);
  }
};
function show(id) { for (const s of ['title', 'map', 'card']) $(s).hidden = s !== id; $('hud').hidden = id === 'title' || id === 'map'; release(); }

function spritePic(sheet, key, cls) { const m = META[sheet][key], c = document.createElement('canvas'); c.width = m[2]; c.height = m[3]; c.className = cls; c.setAttribute('aria-hidden', 'true'); if (IMG[sheet]) c.getContext('2d').drawImage(IMG[sheet], m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]); return c; }
function jarPic(id, cls = 'jar') { const c = spritePic('props', 'jar_' + id, cls); c.removeAttribute('aria-hidden'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', id === 'temple' ? 'The Honey Sorcerer' : THEMES[id].jar + ' jar'); return c; }
// On the cards the jar is the website's own photo, sharp at any size.
function jarPhoto(id) { if (id === 'temple') return jarPic(id); const i = new Image(593, 800); i.className = 'jar photo'; i.alt = THEMES[id].jar + ' jar'; i.src = new URL(`../../assets/img/jars/${id}-jar-800.webp`, import.meta.url).href; return i; }
// One world, two drawings of it: wide for desktop, tall for phones. Stops are places on the drawing, in percent.
const STOPS = { wide: [[12.4, 67.2], [26.6, 51.4], [40.3, 57.2], [52.8, 40.8], [64.8, 49.9], [85.9, 47.9]], tall: [[34.1, 14.5], [60.9, 27.1], [39.1, 40.6], [74.8, 54.1], [53.2, 67.9], [69.5, 81.8]] };
// The land is drawn from the outline of Kerala: north is up on the tall drawing and to the left on the wide one.
const PLACES = { wide: [['Arabian Sea', 37, 91, 'big'], ['Western Ghats', 36, 14, 'big'], ['Bekal', 10, 87], ['Kozhikode', 34.5, 79], ['Kochi', 57, 76], ['Vembanad Lake', 68, 68.5], ['Munnar', 60, 18], ['Varkala', 88.6, 69], ['Kovalam', 96, 63]], tall: [['Arabian Sea', 24, 50, 'big'], ['Western Ghats', 70, 41.5, 'big'], ['Bekal', 19, 15.5], ['Kozhikode', 24, 34], ['Kochi', 28, 61.5], ['Vembanad Lake', 28, 70], ['Munnar', 77, 66], ['Varkala', 35, 86], ['Kovalam', 40, 92]] };
const drawing = () => innerWidth / innerHeight > 1.15 ? 'wide' : 'tall'; let drawn = '';
async function openMap() {
  state = 'map'; await loadAll(['map_' + drawing()]).catch(() => {}); if (state !== 'map') return; show('map'); $('sound').textContent = isOn() ? '🔊' : '🔇'; drawn = drawing(); const w = $('world'), left = LIST.findIndex(s => !save.done[s.id]), next = left < 0 ? LIST.length - 1 : left;
  w.className = drawn; w.style.backgroundImage = `url(${new URL('../img/map_' + drawn + '.webp', import.meta.url).href})`; w.textContent = '';
  for (const [name, x, y, big] of PLACES[drawn]) { const p = document.createElement('span'); p.className = 'place' + (big ? ' big' : ''); p.textContent = name; p.style.cssText = `left:${x}%;top:${y}%`; w.append(p); } const rose = document.createElement('span'); rose.className = 'rose'; rose.innerHTML = '<b>N</b>'; rose.setAttribute('aria-hidden', 'true'); w.append(rose);
  for (let i = 0; i < 3; i++) { const c = spritePic('props', 'cloud' + i, 'cloud'); c.style.cssText = `top:${[4, 38, 74][i]}%;animation-duration:${[70, 95, 82][i]}s;animation-delay:${[-20, -60, -44][i]}s`; w.append(c); }
  LIST.forEach((s, i) => { const T = THEMES[s.id], b = document.createElement('button'), open = OPEN || i === 0 || save.done[LIST[i - 1].id], [x, y] = STOPS[drawn][i]; b.type = 'button'; b.disabled = !open; b.className = 'stop' + (i === next ? ' now' : ''); b.style.cssText = `left:${x}%;top:${y}%;--c:${T.flag[0]};--d:${-i * 0.4}s`;
    b.innerHTML = `<span class="name"><i>${open ? i + 1 : '🔒'}</i>${T.name}</span>${save.done[s.id] ? `<span class="gems">${hexes(save.done[s.id].gems)}</span>` : ''}`; b.prepend(jarPic(s.id)); b.onclick = () => { startAudio(); enter(s.id); }; w.append(b); });
  const [hx, hy] = STOPS[drawn][next], hero = spritePic('hero', 'idle00_r', 'hero'); hero.style.cssText = `left:${hx}%;top:${hy}%`; w.append(hero); for (let i = 0; i < 4; i++) { const bee = spritePic('props', 'bee0' + i, 'bee'); bee.style.cssText = `left:${[20, 52, 70, 36][i]}%;top:${[58, 30, 60, 24][i]}%;animation-delay:${-i * 1.7}s`; w.append(bee); }
  const m = $('map'); m.classList.toggle('fixed', drawn === 'tall'); m.scrollLeft = drawn === 'tall' ? 0 : w.offsetWidth * hx / 100 - innerWidth / 2; m.scrollTop = w.offsetHeight * hy / 100 - innerHeight / 2;
}
async function enter(id) {
  const T = THEMES[id], s = LIST.find(q => q.id === id); state = 'load'; show('card'); $('hud').hidden = true; panel(id, `<h2>${T.name}</h2><p><b>${s.brief}</b></p><p>${s.tip}</p><p class="wait">Loading…</p>`, id);
  try { await loadAll([...stageArt(id), 'hero', 'props', 'beasts', ...(id === 'temple' ? ['boss'] : [])], f => { const w = document.querySelector('.wait'); if (w) w.textContent = `Loading ${Math.round(f * 100)}%`; }); } catch (e) { panel(id, `<h2>${T.name}</h2><p>The pictures did not load. Check your connection.</p>`); return buttons([['Try again', () => enter(id)], ['Back to the map', openMap, 'plain']]); }
  document.querySelector('.wait')?.remove(); buttons([['Go!', () => begin(id)]]);
}
function begin(id) { view.zoom = 1; view.size(); world = new World(id, hooks); const back = trip(); if (back?.id === id) world.restore(back); trip(null); view.enter(world); music(id); state = 'play'; show(''); $('hud').hidden = false; $('boss').hidden = true; $('pads').hidden = !mode.touch; factEnd = 0; hud(); $('view').focus?.(); last = 0; }
function panel(id, html, jar) { const p = $('panel'); p.style.setProperty('--c', THEMES[id].ink); p.innerHTML = html; if (jar) p.prepend(jarPhoto(jar)); p.scrollTop = 0; }
function buttons(list) { const r = document.createElement('div'); r.className = 'row'; for (const [t, f, c] of list) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (c || ''); b.textContent = t; b.onclick = f; r.append(b); } $('panel').append(r); r.firstChild.focus({ preventScroll: true }); }
// The shop on the end cards. Names, sizes and prices come from the website's own list (js/products.js), so they can never differ from the shop.
const product = id => (window.SG_PRODUCTS || []).find(p => p.id === id), rupees = v => '₹' + v.toLocaleString('en-IN');
// Where an order began: "game", or "game-instagram" when the player came to the game from there.
const origin = () => { const r = window.SG_REF; return !r || r === 'website' || r === 'game' ? 'game' : ('game-' + r).slice(0, 24); };
const orderLink = p => `https://wa.me/${window.SG_WHATSAPP}?text=` + encodeURIComponent(`Hi Soul Good! I'd like to order 1 × ${p.name} (${p.weight}, ${rupees(p.price)}) + ₹80 delivery charge.\nName:\nAddress:\nPincode:\nRef: ${origin()}`);
function shop(id) { // one honey, beside its price and order button
  const p = product(id), r = document.createElement('div'); r.className = 'shop'; r.append(jarPhoto(id)); if (!p) return r;
  const d = document.createElement('div'); d.innerHTML = `<b>${p.name}, ${p.weight}</b><span class="price">${rupees(p.price)}</span><small>+ ₹80 delivery per order</small><a class="btn" href="${orderLink(p)}" target="_blank" rel="noopener">Order on WhatsApp</a>`; r.append(d); return r;
}
function shelf() { // all five at the very end, each one a link to order it
  const r = document.createElement('div'); r.className = 'shelf'; for (const id of HONEYS) { const p = product(id); if (!p) { r.append(jarPhoto(id)); continue; } const a = document.createElement('a'); a.href = orderLink(p); a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', `Order ${p.name}, ${p.weight}, ${rupees(p.price)}, on WhatsApp`); a.append(jarPhoto(id), rupees(p.price)); r.append(a); } return r;
}
function cleared() {
  const id = world.id, i = LIST.findIndex(s => s.id === id), old = save.done[id], C = CARDS[LIST[i].card], end = i === LIST.length - 1; save.done[id] = { gems: Math.max(old?.gems || 0, world.gems) }; keep(); state = 'card'; show('card'); $('hud').hidden = true;
  const src = (C.sources || []).map(k => SOURCES[k]).filter(Boolean).map(s => `<a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a>`).join('; ');
  panel(id, `<h2>${end ? 'The spell is broken!' : THEMES[id].jar + ' saved!'}</h2><div class="gems">${hexes(world.gems)}</div><p>${end ? 'All five honeys are home and the bees are free. Thank you, Guardian.' : `${world.count} drops gathered.`}</p><div class="fact"><h3>${C.title}</h3><p>${C.text}</p><p><b>${C.fact}</b></p>${src ? `<small>Source: ${src}</small>` : ''}</div>`); const fact = $('panel').querySelector('.fact'); if (end) { $('panel').prepend(shelf()); if (window.SG_PRODUCTS) { const n = document.createElement('p'); n.className = 'tap'; n.textContent = 'Tap a jar to order it on WhatsApp. Delivery is ₹80 per order.'; $('panel').firstChild.after(n); } } else fact.before(shop(id));
  buttons(end ? [['See the map', openMap], ['Play again', () => enter(id), 'plain']] : [['Next world', () => enter(LIST[i + 1].id)], ['Map', openMap, 'plain']]);
}
// A trip to the shop and back: the place in the stage is kept for this visit, in case the browser reuses the game's own tab.
const TRIP = KEY + '-trip';
function trip(v) { try { if (v) sessionStorage.setItem(TRIP, JSON.stringify(v)); else if (v === null) sessionStorage.removeItem(TRIP); else return JSON.parse(sessionStorage.getItem(TRIP)); } catch (e) { /* private window */ } }
function website() {
  if (state === 'play') pause(); if (state !== 'pause') return; panel(world.id, '<h2>Go to the website?</h2><p>Your game is paused. We keep your place at the last checkpoint.</p>');
  const w = world, a = document.createElement('a'); a.className = 'btn'; a.href = '../'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Go to website'; a.onclick = () => trip(w.snapshot());
  buttons([['Carry on', pause, 'plain']]); $('panel').lastChild.prepend(a);
}
function pause() {
  if (state === 'pause') { trip(null); state = 'play'; show(''); $('hud').hidden = false; return; } if (state !== 'play' || world.done) return; state = 'pause'; show('card');
  panel(world.id, `<h2>Paused</h2><p>${world.info.brief}</p>${mode.touch ? '<div class="keys"><b>▲</b><span>Jump, twice in the air, hold to hover</span><b>✊</b><span>Punch, three in a row</span><b>✦</b><span>Throw honey</span><b>»</b><span>Dash</span><b>▼</b><span>Slam from the air</span></div>' : '<div class="keys"><b>← →</b><span>Run</span><b>Space</b><span>Jump, twice in the air, hold to hover</span><b>J</b><span>Punch, three in a row</span><b>K</b><span>Throw honey</span><b>Shift</b><span>Dash</span><b>↓</b><span>Slam from the air</span></div>'}`);
  buttons([['Carry on', pause], ['Go to website', website, 'plain'], ['Map', openMap, 'plain'], ...(view.far.ok ? [['Graphics: ' + (LOOKS.find(l => l[0] === save.look) || LOOKS[0])[1].toLowerCase(), e => { const i = LOOKS.findIndex(l => l[0] === (save.look || 'auto')), l = LOOKS[(i + 1) % LOOKS.length]; save.look = l[0]; keep(); if (l[0] === 'auto') { try { localStorage.removeItem(PACE); } catch (x) { /* private window */ } } pace(forced[l[0]] || first()); e.target.textContent = 'Graphics: ' + l[1].toLowerCase(); view.draw(world, 0); }, 'plain']] : []), ...(view.rays.ok ? [[view.rays.on ? 'Ray tracing: on' : 'Ray tracing: off', e => { view.rays.on = save.rays = !view.rays.on; keep(); e.target.textContent = view.rays.on ? 'Ray tracing: on' : 'Ray tracing: off'; view.draw(world, 0); }, 'plain']] : []), [isOn() ? 'Sound off' : 'Sound on', e => { e.target.textContent = toggle() ? 'Sound off' : 'Sound on'; }, 'plain']]);
}
// The how-to-play guide: shown once, before the first world, and again from the ? button on the map.
const guide = new Guide({ hud: $('hud'), pads: $('pads'), isTouch: () => mode.touch, hooks: { sfx: hooks.sfx, fx: hooks.fx }, finish: () => { save.guided = true; keep(); release(); openMap(); } });
function teach() { view.zoom = 1; view.size(); world = guide.start(); view.enter(world); music('sidr'); state = 'guide'; show(''); $('hud').hidden = false; $('boss').hidden = true; $('toast').classList.remove('show'); hud(); last = 0; }
const idle = { x: 0 }; let slow = 0, frames = 0, span = 0, asked = false, guardian3d = null;
// The 3D Guardian is fetched once the title has run smoothly for a second, and skipped on slow computers and when the device asks to save data or cannot draw it.
function bringGuardian() { if (navigator.connection?.saveData) return; import('./hero3d/stage.js').then(m => m.showGuardian($('title'), () => view.line)).then(g => { guardian3d = g; }).catch(() => {}); }
// Slow computers: the picture gets lighter within a couple of seconds, step by step, and the next visit starts one step above where this one ended.
// The number runs from 2 (cinematic) through 1.4 (cinematic, lighter) to 1 (the ordinary picture) and below. The player can also choose in the pause menu.
const PACE = KEY + '-pace', LOOKS = [['auto', 'Automatic'], ['film', 'Cinematic'], ['plain', 'Standard'], ['light', 'Light']]; let level = 1;
const steps = [2, 1.4, 1, 0.7, 0.49, 0.343, 0.24], forced = { film: 2, plain: 1, light: 0.49 };
function pace(q) { level = q; view.quality = Math.min(1, q); if (!view.setCine(q >= 2 ? 2 : q > 1 ? 1 : 0)) level = view.quality; document.documentElement.classList.toggle('lite', view.quality <= 0.5); view.size(); view.pen = null; }
function first() { // where to begin on this device
  const kept = +recall(PACE), weak = navigator.hardwareConcurrency <= 4 && navigator.deviceMemory <= 4; if (kept) { const up = steps.filter(v => v > kept + 0.01).pop() || 2; return weak ? Math.min(up, 0.7) : up; }
  return weak ? 0.7 : view.film.soft || navigator.connection?.saveData ? 1 : mode.touch || matchMedia('(pointer: coarse)').matches || !(navigator.hardwareConcurrency >= 8) ? 1.4 : 2; // phones and modest laptops begin with the lighter one
}
function tune(raw) {
  if (raw > 1) return; frames++; span += raw; slow += raw > 0.024 ? 1 : 0; if (frames < 60 && span < 2) return;
  if (!forced[save.look] && slow > frames * 0.55 && level > 0.3) { pace(steps.find(v => v < level - 0.01) || 0.24); try { localStorage.setItem(PACE, level); } catch (e) { /* private window */ } } else if (state === 'title' && !asked && view.quality > 0.6) { asked = true; bringGuardian(); }
  frames = slow = span = 0;
}
function step(dt, inp) { const n = Math.max(1, Math.ceil(dt * 90)); for (let i = 0; i < n; i++) world.step(dt / n, i ? { ...inp, jumpP: false, punchP: false, dashP: false, downP: false } : inp); }
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(raw, 0.05); last = now; if (!world || state === 'map' || state === 'load') return;
  if (state === 'play') { step(dt, read()); $('way').firstElementChild.style.width = `${Math.min(100, 100 * world.hero.x / world.gate)}%`; tune(raw); } else if (state === 'guide') { step(dt, guide.filter(read())); guide.tick(dt); tune(raw); } else if (state === 'title') { world.t += dt; tune(raw); }
  if (state !== 'pause') view.draw(world, dt, state === 'title' ? { x: world.hero.x - (view.tall ? 0 : view.W * 0.22), hideHero: guardian3d?.ready } : {}); if (state === 'play') clearView();
}
addEventListener('resize', () => { view.size(); view.pen = null; if (state === 'map' && drawn !== drawing()) openMap(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="../"]'); if (a) a.href = '../?src=' + origin(); }, true);
listen($('pads'), pause); $('pause').onclick = pause; $('site').onclick = website; $('play').onclick = () => { startAudio(); music('sidr'); if (save.guided) openMap(); else teach(); }; $('how').onclick = () => { startAudio(); teach(); }; $('sound').onclick = () => { startAudio(); $('sound').textContent = toggle() ? '🔊' : '🔇'; };
show('title'); loadAll([...stageArt('sidr'), 'hero', 'props'], f => { $('play').textContent = `Loading ${Math.round(f * 100)}%`; }).then(() => { world = new World('sidr'); world.hero.x = 3150; world.hero.y = world.ground(3150); world.hero.t = 0; view.zoom = 1.75; pace(forced[save.look] || first()); view.enter(world); view.cam.x = world.hero.x - (view.tall ? 0 : view.W * 0.22); $('play').disabled = false; $('play').textContent = 'Play'; requestAnimationFrame(loop); }).catch(() => { $('play').textContent = 'Could not load. Reload the page.'; });
if (location.hash === '#test') window.__guardian = { get world() { return world; }, view, begin, enter, step, openMap, cleared, get state() { return state; }, set state(s) { state = s; } };
