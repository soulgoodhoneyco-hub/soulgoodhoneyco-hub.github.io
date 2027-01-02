// The first-launch guide: a short practice run on safe ground. One button at a time lights up, the player presses it and
// watches the move, and only that button works until then. It uses the real game rules, so every move is the real one.
import { World } from './world.js';

const START = 4000;
// keys: what works in this step. lit: which button glows. set: crates to try the move on, as distances ahead of the Guardian.
const STEPS = [
  { keys: 'r', title: 'Run forward', touch: 'Hold ▶ to run.', desk: 'Hold → (or D) to run.', done: (h, s) => h.x - s.x > 170 },
  { keys: 'l', title: 'Run back', touch: 'Hold ◀ to run the other way.', desk: 'Hold ← (or A) to run the other way.', done: (h, s) => s.x - h.x > 170 },
  { keys: 'j', title: 'Jump', touch: 'Tap ▲ to jump.', desk: 'Press Space to jump.', done: h => !h.on && h.vy < -300 },
  { keys: 'j', title: 'Double jump', touch: 'Tap ▲, then tap it again in the air.', desk: 'Press Space, then press it again in the air.', done: h => h.jumps > 0 },
  { keys: 'j', title: 'Hover', touch: 'Jump and keep holding ▲ to float down slowly.', desk: 'Jump and keep holding Space to float down slowly.', done: h => h.hover > 0.3 },
  { keys: 'p', title: 'Punch', touch: 'Tap ✊ to punch the crate. Three taps in a row hit hardest.', desk: 'Press J to punch the crate. Three in a row hit hardest.', set: [[95, 0]], done: (h, s, w) => w.blocks.some(b => b.gone) },
  { keys: 'b', title: 'Throw honey', touch: 'Tap ✦ to hit things from far away.', desk: 'Press K to hit things from far away.', set: [[340, 0], [340, 56]], done: (h, s, w) => w.blocks.some(b => b.gone) },
  { keys: 's', title: 'Dash', touch: 'Tap » to burst forward and smash through.', desk: 'Press Shift to burst forward and smash through.', set: [[150, 0]], done: h => h.dash > 0 },
  { keys: 'jd', title: 'Slam', touch: 'Tap ▲ to jump, then ▼ in the air to slam down.', desk: 'Press Space to jump, then ↓ in the air to slam down.', set: [[-115, 0], [115, 0]], done: (h, s, w) => w.blocks.some(b => b.gone) },
  { keys: '', title: 'You are ready', touch: '❚❚ pauses and shows these moves again. Hearts, your goal and honey drops are at the top. With a green orb, hold ▲ to fly.', desk: 'P or ❚❚ pauses and shows these moves again. Hearts, your goal and honey drops are at the top. With a green orb, hold Space to fly.', last: true }
];
const KBD = { l: '←', r: '→', j: 'Space', p: 'J', b: 'K', s: 'Shift', d: '↓' };

export class Guide {
  constructor({ hud, pads, isTouch, hooks, finish }) {
    Object.assign(this, { hud, pads, isTouch, hooks, finish });
    const box = document.createElement('div'); box.id = 'guide'; box.hidden = true;
    box.innerHTML = '<small></small><b></b><p aria-live="polite"></p><div><button type="button" class="skip">Skip</button><button type="button" class="go" hidden>Start playing</button></div>';
    hud.append(box); this.box = box; for (const b of box.querySelectorAll('button')) b.onclick = () => this.end();
    for (const b of pads.querySelectorAll('button')) b.dataset.kbd = KBD[b.dataset.k];
  }
  start() {
    const w = new World('sidr', this.hooks);
    Object.assign(w, { segs: [{ x0: 0, x1: START * 2, y0: 0, y1: 0 }], gaps: [], plats: [], blocks: [], ents: [], all: [], drops: [], signs: [], zones: [], temple: 0, arena: null, bossDone: true, W: START * 2, gate: START * 4 });
    Object.assign(w.hero, { x: START, y: 0 }); this.world = w; this.i = 0;
    this.hud.classList.add('guiding'); this.box.hidden = false; this.pads.hidden = false; this.show();
    return w;
  }
  show() {
    const s = STEPS[this.i], w = this.world, h = w.hero, touch = this.isTouch(), box = this.box;
    if (s.set) h.face = 1;
    w.blocks = (s.set || []).map(([dx, up]) => ({ x: h.x + dx, y: -28 - up, kind: 'crate', bump: 0 }));
    this.from = { x: h.x }; this.won = 0;
    box.classList.remove('won'); box.querySelector('small').textContent = s.last ? 'How to play' : `How to play · ${this.i + 1} of ${STEPS.length - 1}`;
    box.querySelector('b').textContent = s.title; box.querySelector('p').textContent = touch ? s.touch : s.desk;
    box.querySelector('.skip').hidden = !!s.last; box.querySelector('.go').hidden = !s.last;
    this.hud.classList.toggle('ready', !!s.last); this.light();
  }
  light() {
    const s = STEPS[this.i], lit = this.won ? '' : s.keys === 'jd' ? (this.world.hero.on ? 'j' : 'd') : s.keys;
    for (const b of this.pads.querySelectorAll('button')) { b.classList.toggle('hint', b.dataset.k === lit); b.classList.toggle('off', !s.keys.includes(b.dataset.k)); }
    this.hud.querySelector('#pause').classList.toggle('hint', !!s.last);
  }
  // Only the buttons of this step get through.
  filter(inp) {
    const k = STEPS[this.i].keys, ok = c => k.includes(c);
    return { x: inp.x > 0 && ok('r') || inp.x < 0 && ok('l') ? inp.x : 0, jump: ok('j') && inp.jump, jumpP: ok('j') && inp.jumpP, down: ok('d') && inp.down, downP: ok('d') && inp.downP, punchP: ok('p') && inp.punchP, blast: ok('b') && inp.blast, dashP: ok('s') && inp.dashP };
  }
  tick(dt) {
    const s = STEPS[this.i], w = this.world; if (s.last) return;
    if (this.won) { this.won += dt; if (this.won > 1.2 && w.hero.on) { this.i++; this.show(); } return; }
    if (s.done(w.hero, this.from, w)) { this.won = dt; this.box.classList.add('won'); this.box.querySelector('b').textContent = `✓ ${s.title}`; this.hooks.sfx('check'); }
    this.light();
  }
  end() {
    this.box.hidden = true; this.hud.classList.remove('guiding', 'ready'); this.hud.querySelector('#pause').classList.remove('hint');
    for (const b of this.pads.querySelectorAll('button')) b.classList.remove('hint', 'off');
    this.finish();
  }
}
