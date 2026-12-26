// Small synthesised sounds. Nothing to download; starts only after the player touches the game.
import { save } from '../progress/save.js';
let ctx = null;
function ac() {
  if (!save.data.sound) return null;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  if (!ctx) ctx = new C();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, when, dur, type = 'sine', vol = 0.12) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + when;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  tap() { tone(520, 0, 0.08, 'triangle'); },
  good() { tone(660, 0, 0.12); tone(880, 0.08, 0.16); },
  bad() { tone(200, 0, 0.18, 'sawtooth', 0.06); },
  card() { tone(523, 0, 0.14); tone(659, 0.1, 0.14); tone(784, 0.2, 0.25); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle')); }
};
