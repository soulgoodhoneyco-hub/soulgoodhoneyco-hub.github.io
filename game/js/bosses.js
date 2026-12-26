// Three bosses: Big Jar, the Dark Wasp and the Corrupted Honey Sorcerer.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), D = { bigjar: ['Big Jar', 12, 84, 215], queen: ['The Dark Wasp', 12, 78, 110], sorcerer: ['Corrupted Honey Sorcerer', 26, 62, 200] };
export function bossMake(w, kind) { const [name, hp, bw, bh] = D[kind], x = w.arena[1] - 260, g = w.ground(x); w.sfx('roar'); w.bang(10); return { kind, name, hp, max: hp, w: bw, h: bh, x, y: kind === 'bigjar' ? g - 700 : g - 260, g, st: 'enter', t: 0, vx: 0, vy: 0, dir: -1, inv: 0, flash: 0, n: 0, pose: 'idle' }; }
const go = (b, st) => { b.st = st; b.t = 0; b.n0 = 0; };
const waves = (w, b, v) => { for (const d of [-1, 1]) w.shots.push({ kind: 'wave', x: b.x + d * 60, y: b.g, vx: d * v, vy: 0, r: 20, life: 2.2 }); w.bang(15, 0.03); w.sfx('slam'); w.fx('slam', b.x, b.g); };
const orb = (w, b, a, v, r = 22) => w.shots.push({ kind: 'orb', x: b.x + b.dir * 50, y: b.y - b.h * 0.62, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, life: 4, from: b });
const minion = (w, kind, x, y, n = 2) => { if (w.ents.filter(e => e.minion && !e.dead).length >= n) return; const e = { kind, x, y, minion: true }; w.arm(e); w.ents.push(e); w.fx('dark', x, y - 40); };

export function bossStep(w, b, dt) {
  const h = w.hero, dx = h.x - b.x, L = w.arena[0] + 110, R = w.arena[1] - 110; b.t += dt; b.inv -= dt; b.flash = Math.max(0, b.flash - dt * 7); b.low = 1 - b.hp / b.max; const fast = 1 + b.low * 0.5;
  if (b.st === 'die') { b.pose = 'tired'; b.y = Math.min(b.g, b.y + 160 * dt); w.shake = Math.max(w.shake, 5); if ((b.n += dt) > 0.13) { b.n = 0; w.fx('boom', b.x + (Math.random() - 0.5) * 160, b.y - Math.random() * b.h); w.sfx('smash'); } if (b.t > 2.2) { w.fx('goal', b.x, b.y - 90); w.fx('free', b.x, b.y - 100); w.bang(20, 0.12); w.bossDown(); } return; }
  if (!['charge', 'dive', 'hop', 'slam'].includes(b.st)) b.dir = Math.sign(dx) || b.dir;
  ({ bigjar, queen, sorcerer })[b.kind](w, b, dt, { h, dx, L, R, fast }); b.x = clamp(b.x, L, R);
  if (b.touch !== false && Math.abs(dx) < b.w + 18 && h.y > b.y - b.h + 14 && h.y - 118 < b.y && b.st !== 'enter') { if (h.vy > 60 && h.y < b.y - b.h * 0.55 && !b.safe) { h.vy = -760; h.jumps = 0; h.slam = false; h.cut = false; w.hitBoss(1); w.sfx('stomp'); } else if (!['tired', 'stuck'].includes(b.st)) w.damage(b.x); }
}
function bigjar(w, b, dt, { h, dx, L, R, fast }) {
  if (b.st === 'enter') { b.vy += 2000 * dt; b.y += b.vy * dt; if (b.y >= b.g) { b.y = b.g; waves(w, b, 330); go(b, 'rest'); } }
  else if (b.st === 'rest') { b.mad = b.t > 0.9; if (b.t > 1.25 / fast) { if (b.n++ % 3 === 2) { go(b, 'charge'); w.sfx('roar'); } else { go(b, 'hop'); b.vy = -1250; b.vx = clamp(dx, -620, 620) / 1.05; w.sfx('jump'); } } }
  else if (b.st === 'hop') { b.vy += 2380 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y >= b.g && b.vy > 0) { b.y = b.g; waves(w, b, 330 + b.low * 130); if (b.low > 0.5) minion(w, 'jar', b.x - b.dir * 150, b.g, 1); go(b, 'rest'); } }
  else if (b.st === 'charge') { if (b.t > 0.55) { b.x += b.dir * 560 * fast * dt; w.fx('dust', b.x, b.g, 2); w.shake = Math.max(w.shake, 4); if (b.x <= L || b.x >= R || b.t > 2) { w.bang(12); w.sfx('slam'); go(b, 'tired'); } } }
  else if (b.st === 'tired' && b.t > 1.7) go(b, 'rest');
}
function queen(w, b, dt, { h, dx, L, R, fast }) {
  const top = b.g - 330 + Math.sin(b.t * 3) * 18;
  if (b.st === 'enter') { b.y += (top - b.y) * dt * 3; if (b.t > 1) go(b, 'fly'); }
  else if (b.st === 'fly') { const s = Math.min(1, dt * 2.6); b.x += clamp(dx * 0.9, -330, 330) * dt * fast; b.y += (top - b.y) * s; if (b.t > 1.5 / fast) go(b, ['sting', 'aim', 'aim', 'call'][b.n++ % 4]); }
  else if (b.st === 'sting') { for (; b.n0 < 3 && b.t > 0.35 + b.n0 * 0.28; b.n0++) { const a = Math.atan2(h.y - 60 - b.y + 60, dx); for (const o of b.low > 0.5 ? [-0.22, 0.22] : [0]) orb(w, b, a + o, 420, 17); w.sfx('cast'); } if (b.t > 1.6) go(b, 'fly'); }
  else if (b.st === 'call') { if (!b.n0) { b.n0 = 1; minion(w, 'wasp', b.x - 160, b.g - 260); minion(w, 'wasp', b.x + 160, b.g - 260); w.sfx('roar'); } if (b.t > 0.7) go(b, 'fly'); }
  else if (b.st === 'aim') { b.y -= 70 * dt; if (b.t < 0.4) b.tx = h.x + h.vx * 0.15; if (b.t > 0.65) { const a = Math.atan2(b.g - 6 - b.y, b.tx - b.x); b.vx = Math.cos(a) * 980; b.vy = Math.sin(a) * 980; b.dir = Math.sign(b.vx) || 1; go(b, 'dive'); w.sfx('buzz'); } }
  else if (b.st === 'dive') { b.x += b.vx * dt; b.y += b.vy * dt; if (b.y >= b.g) { b.y = b.g; w.bang(12); w.sfx('slam'); w.fx('dust', b.x, b.g, 14); if (b.low > 0.4) waves(w, b, 360); go(b, 'stuck'); } }
  else if (b.st === 'stuck' && b.t > 1.7) go(b, 'fly');
}
function sorcerer(w, b, dt, { h, dx, L, R, fast }) {
  const ph = b.low < 0.34 ? 1 : b.low < 0.68 ? 2 : 3, air = b.g - 70 + Math.sin(b.t * 2.4) * 16;
  if (ph !== (b.ph || 1)) { b.ph = ph; go(b, 'roar'); const m = (L + R) / 2; w.ents.push({ kind: 'heart', x: m, y: b.g - 64, x0: m, y0: b.g - 64, t: 0, minion: true, dead: false }); b.combo = 0; w.sfx('roar'); w.bang(16, 0.1); w.fx('dark', b.x, b.y - 100); w.hooks.say(ph === 2 ? 'He is calling jars from the sky!' : 'His spell is cracking. Finish it!'); }
  if (b.combo >= 5 && b.st !== 'roar') { b.combo = 0; w.fx('dark', b.x, b.y - 100); b.x = dx > 0 ? Math.min(R, h.x + 420) : Math.max(L, h.x - 420); if (Math.abs(b.x - h.x) < 200) b.x = h.x > (L + R) / 2 ? L : R; b.y = b.g - 240; w.fx('dark', b.x, b.y - 100); go(b, 'float'); }
  if (b.st === 'enter') { b.pose = b.t < 1.4 ? 'roar' : 'idle'; b.y += (air - b.y) * dt * 2; if (b.t > 1.9) go(b, 'float'); }
  else if (b.st === 'roar') { b.pose = 'roar'; b.safe = true; if (b.t > 1.2) { b.safe = false; go(b, 'float'); } }
  else if (b.st === 'float') { b.pose = 'idle'; b.x += clamp(dx - Math.sign(dx) * 330, -170, 170) * dt * 1.4; b.y += (air - b.y) * Math.min(1, dt * 3); if (b.t > 1.15 / fast) { const plan = [['orbs', 'rise'], ['orbs', 'rise', 'rain', 'charge'], ['fan', 'pillars', 'rise', 'charge', 'rain']][ph - 1]; go(b, plan[b.n++ % plan.length]); } }
  else if (b.st === 'orbs') { b.pose = 'cast'; b.y += (air - b.y) * dt * 3; const n = ph + 2; for (; b.n0 < n && b.t > 0.45 + b.n0 * 0.5; b.n0++) { orb(w, b, Math.atan2(h.y - 62 - (b.y - b.h * 0.62), h.x - b.x), 360 + ph * 40, 25); w.sfx('cast'); } if (b.t > 0.8 + n * 0.5) go(b, 'float'); }
  else if (b.st === 'fan') { b.pose = 'cast'; for (; b.n0 < 2 && b.t > 0.6 + b.n0 * 0.8; b.n0++) { const a = Math.atan2(h.y - 62 - (b.y - b.h * 0.62), h.x - b.x); for (const o of [-0.35, 0, 0.35]) orb(w, b, a + o, 400, 23); w.sfx('cast'); } if (b.t > 2) go(b, 'float'); }
  else if (b.st === 'rise') { b.pose = 'cast'; b.y += (b.g - 370 - b.y) * Math.min(1, dt * 5); b.x += clamp(dx * 5, -640, 640) * dt; if (b.t > 1.05 / fast + 0.2) { go(b, 'slam'); b.vy = 0; b.hold = 0.28; w.sfx('cast'); } }
  else if (b.st === 'slam') { b.pose = 'slam'; if ((b.hold -= dt) < 0) { b.vy += 6500 * dt; b.y += b.vy * dt; if (b.y >= b.g) { b.y = b.g; waves(w, b, 380 + ph * 30); go(b, 'tired'); } } }
  else if (b.st === 'tired') { b.pose = 'tired'; if (b.t > 1.9 - ph * 0.2) go(b, 'float'); }
  else if (b.st === 'rain') { b.pose = 'roar'; b.y += (b.g - 150 - b.y) * dt * 3; for (; b.n0 < 6 && b.t > 0.4 + b.n0 * 0.28; b.n0++) { const x = b.n0 % 2 ? h.x + h.vx * 0.3 : L + (R - L) * ((b.n0 * 0.37 + b.n * 0.21) % 1); w.shots.push({ kind: 'jar', x, y: b.g - 760, vx: 0, vy: 60, g: 900, r: 30, life: 4, from: b }); } if (b.t > 2.6) go(b, 'float'); }
  else if (b.st === 'charge') { b.pose = b.t < 0.6 ? 'roar' : 'slam'; b.y += (b.g - 12 - b.y) * Math.min(1, dt * 7); if (b.t > 0.6) { if (!b.n0) { b.n0 = 1; w.sfx('dash'); } b.x += b.dir * 780 * dt; w.fx('trail2', b.x, b.y); if (b.x <= L + 2 || b.x >= R - 2 || b.t > 2) { w.bang(9); go(b, 'tired'); } } }
  else if (b.st === 'pillars') { b.pose = 'cast'; for (; b.n0 < 4 && b.t > 0.3 + b.n0 * 0.55; b.n0++) { const x = clamp(h.x + h.vx * 0.25, L - 60, R + 60); w.ents.push({ kind: 'geyser', x, y: b.g, x0: x, y0: b.g, t: 0, ph: ((1 - (w.t / 3.1) % 1) + 0.08) % 1, once: w.t + 2.2, minion: true, dead: false }); } if (b.t > 2.9) go(b, 'float'); }
  w.ents.forEach(e => { if (e.once && w.t > e.once) e.gone = true; });
}
