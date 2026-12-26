// Keyboard, touch buttons and game controllers, all turned into the same few moves.
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd', ArrowUp: 'j', KeyW: 'j', Space: 'j', KeyJ: 'p', KeyX: 'p', KeyK: 'b', KeyC: 'b', ShiftLeft: 's', ShiftRight: 's', KeyL: 's' };
const held = {}, tap = {}, touch = {}; let pad = {}; export const mode = { touch: matchMedia('(pointer: coarse)').matches };
export function listen(pads, onPause) {
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') return onPause(); const k = KEYS[e.code]; if (!k || document.querySelector('.sheet:not([hidden])')) return; e.preventDefault(); if (!held[k]) tap[k] = true; held[k] = true; if (mode.touch) { mode.touch = false; pads.hidden = true; } });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) held[k] = false; }); addEventListener('blur', release);
  const btns = [...pads.querySelectorAll('button')], fingers = new Map();
  const at = (x, y) => { let best = null, bd = 1e9; for (const b of btns) { const r = b.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy) + Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) * 0.01; if (d < bd) { bd = d; best = b; } } return bd < 26 ? best.dataset.k : null; };
  const sync = () => { const now = {}; for (const k of fingers.values()) if (k) now[k] = true; for (const b of btns) { const k = b.dataset.k; if (now[k] && !touch[k]) tap[k] = true; touch[k] = !!now[k]; b.classList.toggle('on', !!now[k]); } };
  const down = e => { if (e.pointerType === 'mouse' && !e.target.closest('#pads button')) return; e.preventDefault(); fingers.set(e.pointerId, at(e.clientX, e.clientY)); sync(); };
  pads.addEventListener('pointerdown', down); addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, at(e.clientX, e.clientY)); sync(); } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (fingers.delete(e.pointerId)) sync(); });
  document.addEventListener('contextmenu', e => { if (e.target.closest('#game')) e.preventDefault(); });
}
export function release() { for (const o of [held, tap, touch]) for (const k in o) o[k] = false; }
export function read() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean), was = pad; pad = {}; let gx = 0; if (g) { const b = i => g.buttons[i]?.pressed; gx = Math.abs(g.axes[0]) > 0.25 ? g.axes[0] : b(14) ? -1 : b(15) ? 1 : 0; pad = { j: b(0), p: b(2), b: b(1) || b(7), s: b(5) || b(3), d: b(13) || g.axes[1] > 0.6 }; for (const k in pad) if (pad[k] && !was[k]) tap[k] = true; }
  const is = k => held[k] || touch[k] || pad[k], out = { x: Math.max(-1, Math.min(1, (is('r') ? 1 : 0) - (is('l') ? 1 : 0) + gx)), jump: !!is('j'), down: !!is('d'), blast: !!(is('b') || tap.b), jumpP: !!tap.j, punchP: !!tap.p, dashP: !!tap.s, downP: !!tap.d }; for (const k in tap) tap[k] = false; return out;
}
