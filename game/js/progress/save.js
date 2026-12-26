// Progress lives only in this browser. Versioned so a cloud save can be added later.
const KEY = 'sgh-honeybee';
const fresh = () => ({ v: 1, levels: {}, cards: [], xp: 0, sound: true, introSeen: false });
let data = fresh();
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s && s.v === 1) data = Object.assign(fresh(), s);
} catch (e) { /* storage blocked or damaged: start fresh */ }

function write() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* play on without saving */ } }

export const save = {
  get data() { return data; },
  stars(n) { return data.levels[n] ? data.levels[n].stars : 0; },
  done(n) { return !!data.levels[n]; },
  unlocked(n) { return n === 1 || !!data.levels[n - 1]; },
  completedCount() { return Object.keys(data.levels).length; },
  totalStars() { return Object.values(data.levels).reduce((a, l) => a + l.stars, 0); },
  addCard(id) {
    if (data.cards.includes(id)) return false;
    data.cards.push(id); data.xp += 10; write(); return true;
  },
  // Replays keep the best result and only pay XP for improvement.
  finish(n, stars) {
    const before = data.levels[n];
    const best = Math.max(stars, before ? before.stars : 0);
    const gained = (before ? 0 : 50) + (best - (before ? before.stars : 0)) * 20;
    data.levels[n] = { stars: best };
    data.xp += gained; write(); return gained;
  },
  set(k, v) { data[k] = v; write(); },
  reset() { const sound = data.sound; data = fresh(); data.sound = sound; write(); }
};

export const RANKS = [[0, 'Cleaner'], [120, 'Nurse'], [280, 'Builder'], [480, 'Guard'], [800, 'Forager']];
export const rank = xp => RANKS.filter(r => xp >= r[0]).pop()[1];
