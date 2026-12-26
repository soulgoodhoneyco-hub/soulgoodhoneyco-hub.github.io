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
  if (n >= 0) tone(SCALE[n] * (depth > 0.5 ? 0.5 : 1), 0.22, 'sine', 0.035);
  if (beat % 4 === 0) tone(beat % 16 < 8 ? 196 : 220, 0.5, 'triangle', 0.045);
  beat++;
}
// Wind outside, a low hum and drips in the cave.
let wind = null, depth = 0;
export function mood(d) {
  if (!ac) return; depth = d;
  if (!wind) { const len = ac.sampleRate * 3, b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0); let v = 0; for (let i = 0; i < len; i++) { v = v * 0.985 + (Math.random() * 2 - 1) * 0.015; x[i] = v * 6 * Math.min(1, i / 8000, (len - i) / 8000); } const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; const g = ac.createGain(); s.connect(f).connect(g).connect(ac.destination); s.start(); wind = { f, g }; }
  wind.f.frequency.value = 700 - d * 560; wind.g.gain.value = on ? 0.05 + d * 0.05 : 0;
  if (d > 0.7 && Math.random() < 0.008) tone(900 + Math.random() * 700, 0.09, 'sine', 0.05, -300);
}
function puff(freq, len, vol) { // a short burst of filtered noise, for feet and rock
  if (!ac || !on) return; const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
}
let combo = 0, last = 0;
export const sfx = {
  step: (kind, d) => { kind === 'stone' ? (tone(520 + Math.random() * 60, 0.05, 'triangle', 0.05, -260), puff(1800, 0.05, 0.12)) : puff(kind === 'dirt' ? 800 : 2600, 0.09, kind === 'dirt' ? 0.16 : 0.09); if (d > 0.5) puff(1500, 0.05, 0.03); },
  tick: () => tone(1500 + Math.random() * 900, 0.05, 'sine', 0.05, -200),
  jump: () => tone(300, 0.18, 'square', 0.05, 280),
  hover: () => tone(150, 0.12, 'sawtooth', 0.02, 40),
  land: () => tone(110, 0.1, 'sine', 0.14, -50),
  drop: () => { const n = performance.now(); combo = n - last < 600 ? Math.min(combo + 1, 12) : 0; last = n; tone(700 * Math.pow(1.06, combo), 0.1, 'sine', 0.09, 200); },
  punch: () => tone(180, 0.12, 'square', 0.09, -100),
  spin: () => tone(220, 0.45, 'sawtooth', 0.05, 600),
  blast: () => tone(520, 0.16, 'triangle', 0.09, -300),
  smash: () => { puff(900, 0.22, 0.4); tone(90, 0.22, 'square', 0.13, -40); tone(400, 0.12, 'triangle', 0.08, -200, 0.03); },
  free: () => [0, 2, 4, 6].forEach((n, i) => tone(SCALE[n] * 2, 0.16, 'sine', 0.1, 0, i * 0.07)),
  gem: () => [0, 3, 5, 6].forEach((n, i) => tone(SCALE[n], 0.4, 'triangle', 0.12, 0, i * 0.1)),
  hurt: () => tone(220, 0.35, 'sawtooth', 0.11, -150),
  slam: () => { puff(240, 0.5, 0.8); tone(60, 0.5, 'sine', 0.3, -25); tone(120, 0.3, 'square', 0.08, -60); },
  cast: () => tone(140, 0.5, 'sawtooth', 0.06, 240),
  win: () => [0, 2, 4, 5, 4, 6].forEach((n, i) => tone(SCALE[n], 0.35, 'triangle', 0.14, 0, i * 0.13))
};
