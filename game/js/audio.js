// Synthesised sound and a light marimba tune for each stage: nothing to download.
let ac = null, out = null, on = true, timer = null, beat = 0, song = 'sidr', tense = false;
try { on = localStorage.getItem('sgh-guardian-sound') !== 'off'; } catch (e) { /* private window */ }
export const isOn = () => on;
export function start() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); } catch (e) { return; } } if (ac.state !== 'running') ac.resume(); if (!timer) { timer = true; tick(); } }
export function toggle() { on = !on; try { localStorage.setItem('sgh-guardian-sound', on ? 'on' : 'off'); } catch (e) { /* private window */ } return on; }
export function music(id, boss = false) { song = id; tense = boss; }
function tone(f, len, type = 'triangle', vol = 0.12, slide = 0, delay = 0) {
  if (!ac || !on) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
function puff(freq, len, vol, delay = 0) { if (!ac || !on) return; const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(ac.currentTime + delay); }
// key, scale steps, melody (scale places, -1 is a rest) and beat length in ms
const SONG = {
  sidr: [262, [0, 2, 4, 7, 9, 12, 14, 16], [0, 2, 4, 2, 5, 4, 2, -1, 1, 3, 4, 3, 6, 5, 3, -1], 185],
  litchi: [294, [0, 2, 4, 7, 9, 12, 14, 16], [4, -1, 3, 4, 5, -1, 4, 2, 3, -1, 1, 3, 4, 2, 0, -1], 175],
  wild: [220, [0, 3, 5, 7, 10, 12, 15, 17], [0, 0, 3, -1, 4, 3, 2, 0, 1, 1, 4, -1, 5, 4, 2, 1], 170],
  amla: [330, [0, 2, 4, 7, 11, 12, 14, 16], [0, 4, 5, -1, 7, 5, 4, -1, 2, 4, 6, -1, 5, 4, 2, -1], 210],
  puttu: [196, [0, 2, 3, 7, 9, 12, 14, 15], [0, -1, 2, 4, 5, 4, 2, -1, 1, -1, 3, 5, 6, 5, 3, 1], 165],
  temple: [196, [0, 1, 4, 5, 7, 12, 13, 16], [0, 1, 2, -1, 4, 3, 2, 1, 0, 2, 4, -1, 5, 4, 2, 1], 175]
};
function tick() {
  const [key, sc, mel, ms] = SONG[song] || SONG.sidr; setTimeout(tick, tense ? ms * 0.8 : ms); if (document.hidden || !on) { return; }
  const n = mel[beat % 16], up = (beat >> 5) % 2 ? 2 : 1, f = i => key * 2 ** (sc[i] / 12); if (n >= 0) { tone(f(n) * 2, 0.26, 'sine', 0.05); tone(f(n) * 4 * (up > 1 ? 1.5 : 1), 0.09, 'sine', 0.016); }
  const bass = [0, 0, 3, 4][(beat >> 3) % 4]; if (beat % 4 === 0) tone(f(bass) / 2, 0.42, 'triangle', tense ? 0.11 : 0.075); if (beat % 4 === 2) puff(4200, 0.05, 0.03); if (tense && beat % 2 === 0) { tone(70, 0.13, 'sine', 0.16, -30); } else if (beat % 8 === 0) tone(80, 0.12, 'sine', 0.09, -30); beat++;
}
const S = [392, 440, 494, 587, 659, 784, 880]; let combo = 0, last = 0;
export const sfx = {
  step: () => puff(2400, 0.06, 0.06), tick: () => tone(1500, 0.05, 'sine', 0.05, -200), jump: () => tone(300, 0.18, 'square', 0.045, 300), jump2: () => tone(420, 0.2, 'square', 0.04, 420), land: () => { tone(110, 0.1, 'sine', 0.14, -50); puff(500, 0.08, 0.1); },
  drop: () => { const n = performance.now(); combo = n - last < 600 ? Math.min(combo + 1, 14) : 0; last = n; tone(700 * 1.06 ** combo, 0.1, 'sine', 0.09, 200); },
  punch: () => { puff(1400, 0.09, 0.12); tone(180, 0.1, 'square', 0.05, -100); }, hit: () => { tone(150, 0.12, 'square', 0.12, -90); puff(1800, 0.08, 0.3); }, dash: () => puff(900, 0.25, 0.3), blast: () => tone(520, 0.16, 'triangle', 0.09, -300),
  smash: () => { puff(900, 0.22, 0.4); tone(90, 0.22, 'square', 0.12, -40); tone(1400, 0.1, 'triangle', 0.05, -500, 0.03); }, block: () => { tone(330, 0.08, 'square', 0.08, 120); tone(784, 0.14, 'sine', 0.1, 200, 0.05); }, crack: () => puff(500, 0.3, 0.25), stomp: () => tone(260, 0.16, 'square', 0.09, 300), spring: () => tone(200, 0.35, 'sine', 0.2, 900), pop: () => tone(900, 0.1, 'sine', 0.14, 900),
  splash: () => { puff(700, 0.4, 0.4); tone(300, 0.3, 'sine', 0.1, -200); }, buzz: () => tone(210, 0.4, 'sawtooth', 0.05, 160), geyser: () => puff(380, 0.8, 0.4), reflect: () => { tone(880, 0.25, 'triangle', 0.14, 700); puff(2600, 0.1, 0.25); }, power: () => [0, 2, 4, 6].forEach((n, i) => tone(S[n], 0.2, 'square', 0.05, 0, i * 0.06)), check: () => [2, 4, 6].forEach((n, i) => tone(S[n] * 2, 0.3, 'sine', 0.08, 0, i * 0.09)),
  free: () => [0, 2, 4, 6].forEach((n, i) => tone(S[n] * 2, 0.16, 'sine', 0.1, 0, i * 0.07)), gem: () => [0, 3, 5, 6].forEach((n, i) => tone(S[n], 0.4, 'triangle', 0.12, 0, i * 0.1)), hurt: () => tone(220, 0.35, 'sawtooth', 0.1, -150), cast: () => tone(140, 0.5, 'sawtooth', 0.05, 240), roar: () => { tone(95, 0.9, 'sawtooth', 0.14, -40); puff(300, 0.9, 0.5); },
  slam: () => { puff(240, 0.5, 0.8); tone(60, 0.5, 'sine', 0.3, -25); }, win: () => [0, 2, 4, 5, 4, 6].forEach((n, i) => tone(S[n], 0.35, 'triangle', 0.14, 0, i * 0.13))
};
