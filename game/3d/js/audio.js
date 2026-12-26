// Synthesised sound and a light marimba tune: nothing to download.
let ac = null, on = true, timer = null, beat = 0;
export function start() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
  ac.resume();
  if (!timer) timer = setInterval(tune, 210);
}
export function toggle() { on = !on; return on; }
function tone(f, len, type = 'triangle', vol = 0.12, slide = 0, delay = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
const SCALE = [392, 440, 494, 587, 659, 784, 880];
const MELODY = [0, 2, 4, 2, 5, 4, 2, -1, 1, 3, 4, 3, 6, 4, 3, -1];
function tune() {
  if (document.hidden) return;
  const n = MELODY[beat % MELODY.length];
  if (n >= 0) tone(SCALE[n], 0.22, 'sine', 0.035);
  if (beat % 4 === 0) tone(beat % 16 < 8 ? 196 : 220, 0.5, 'triangle', 0.045);
  beat++;
}
let combo = 0, last = 0;
export const sfx = {
  jump: () => tone(300, 0.18, 'square', 0.05, 280),
  hover: () => tone(150, 0.12, 'sawtooth', 0.02, 40),
  land: () => tone(110, 0.1, 'sine', 0.14, -50),
  drop: () => { const n = performance.now(); combo = n - last < 600 ? Math.min(combo + 1, 12) : 0; last = n; tone(700 * Math.pow(1.06, combo), 0.1, 'sine', 0.09, 200); },
  punch: () => tone(180, 0.12, 'square', 0.09, -100),
  spin: () => tone(220, 0.45, 'sawtooth', 0.05, 600),
  blast: () => tone(520, 0.16, 'triangle', 0.09, -300),
  smash: () => { tone(90, 0.22, 'square', 0.13, -40); tone(400, 0.12, 'triangle', 0.08, -200, 0.03); },
  free: () => [0, 2, 4, 6].forEach((n, i) => tone(SCALE[n] * 2, 0.16, 'sine', 0.1, 0, i * 0.07)),
  gem: () => [0, 3, 5, 6].forEach((n, i) => tone(SCALE[n], 0.4, 'triangle', 0.12, 0, i * 0.1)),
  hurt: () => tone(220, 0.35, 'sawtooth', 0.11, -150),
  slam: () => { tone(60, 0.5, 'sine', 0.3, -25); tone(120, 0.3, 'square', 0.08, -60); },
  cast: () => tone(140, 0.5, 'sawtooth', 0.06, 240),
  win: () => [0, 2, 4, 5, 4, 6].forEach((n, i) => tone(SCALE[n], 0.35, 'triangle', 0.14, 0, i * 0.13))
};
