// Six stages, one for each honey label colour. Distances are in world units; the Guardian is about 150 tall.
const DAY = ['#2378d4', '#74bdf0', '#dbeefb'], RIVER = ['#37a8d6', '#0b5ca0'], SUN = '255,251,240';
// One natural world. Each stage only borrows its honey label's colours for small things: flags, petals and flowers.
export const THEMES = {
  sidr: { name: 'Sidr Valley', jar: 'Sidr Honey', sky: ['#2a7ccc', '#80c2ee', '#f4ead2'], wet: 0.5, trees: [620, 700], marks: 900, ink: '#f5dd06', flag: ['#f5dd06', '#d51f2d'], soil: '#d8a462', petal: ['#ffd400', '#ffffff', '#ffb0c8'] },
  litchi: { name: 'Litchi Orchard', jar: 'Litchi Honey', wet: 0.5, trees: [430, 40], marks: 1000, hang: 620, ink: '#d51f2d', flag: ['#d51f2d', '#ffffff'], soil: '#b86a42', petal: ['#e8283a', '#ffffff', '#ffd23a'] },
  wild: { name: 'Wild Forest', jar: 'Wild Honey', sky: ['#2c8a86', '#80c0a2', '#d6ecbc'], wet: 0, trees: [170, 230], marks: 800, hang: 380, shade: 0.34, ink: '#15803a', flag: ['#0f4925', '#ffffff'], soil: '#9c6a3c', petal: ['#8fdc4a', '#ffd23a', '#c9a0ff'] },
  amla: { name: 'Amla Hills', jar: 'Amla Honey', wet: 1, trees: [430, 640], marks: 1200, ink: '#d9a520', flag: ['#ffffff', '#d9a520'], soil: '#d8cdb4', petal: ['#ffffff', '#ffe28a', '#c8e84a'], high: true },
  puttu: { name: 'Earth Mound Meadow', jar: 'Puttu Honey', sky: ['#2c80cc', '#84c2ee', '#ece8d8'], wet: 0, trees: [1000, 900], marks: 330, hang: 1500, leaf: ['#84a836', '#4c8028'], ink: '#d9a520', flag: ['#15100c', '#f0c04a'], soil: '#8c5a3c', petal: ['#f0cf4a', '#ffffff', '#b89ad8'] },
  temple: { name: 'Sorcerer’s Temple', jar: 'Puttu Honey', sky: ['#2e70b4', '#7cb0d8', '#d6e0e4'], wet: 0.5, trees: [330, 420], marks: 760, hang: 760, shade: 0.16, ink: '#d9a520', flag: ['#15100c', '#f0c04a'], soil: '#7a5a4a', petal: ['#ffd23a', '#ff8a3a', '#ffffff'] }
};
for (const t of Object.values(THEMES)) { t.sky ||= DAY; t.hang ||= 980; t.leaf ||= ['#66a82e', '#378024']; t.water = RIVER; t.sun = SUN; };
export const HONEYS = ['sidr', 'litchi', 'wild', 'amla', 'puttu'];
export const LIST = [
  { id: 'sidr', goal: 'bee', need: 5, brief: 'Free the 5 trapped bees in the dry valley.', tip: 'Run and jump. Touch a bubble to free the bee.', card: 'thenu' },
  { id: 'litchi', goal: 'fruit', need: 15, brief: 'Gather 15 litchis for the bees. Watch out for fruit bats.', tip: 'Punch the hanging bunches: honey drops fall out.', card: 'pollination' },
  { id: 'wild', goal: 'nest', need: 4, brief: 'Smash the 4 spiked jar traps in the deep forest, then face Big Jar.', tip: 'When a bear stands up it is about to charge. Jump!', card: 'comb' },
  { id: 'amla', goal: 'ring', need: 9, brief: 'Fly through 9 golden rings above the amla trees.', tip: 'Pick up a green orb and hold jump to fly.', card: 'eyes' },
  { id: 'puttu', goal: 'lamp', need: 5, brief: 'Light the 5 lamps between the earth mounds and outrun the great ball of earth.', tip: 'When the ground shakes, run!', card: 'workers' },
  { id: 'temple', goal: 'boss', need: 1, brief: 'Cross the dark forest, reach the temple and break the Sorcerer’s spell.', tip: 'Punch his dark orbs back at him.', card: 'queen' }
];

class Builder {
  constructor() { Object.assign(this, { x: 0, y: 0, segs: [], gaps: [], plats: [], blocks: [], ents: [], drops: [], deco: [], signs: [], zones: [] }); }
  g(w, dy = 0) { this.segs.push({ x0: this.x, x1: this.x + w, y0: this.y, y1: this.y + dy }); this.x += w; this.y += dy; return this; }
  step(dy) { this.y += dy; return this; }
  gap(w, dy = 0) { this.gaps.push({ x0: this.x, x1: this.x + w, y: Math.max(this.y, this.y + dy) + 74 }); this.x += w; this.y += dy; return this; }
  h(x) { for (const s of this.segs) if (x >= s.x0 && x <= s.x1) return s.y0 + (s.y1 - s.y0) * (x - s.x0) / (s.x1 - s.x0); return this.y; }
  row(x, n, up = 50, dx = 46) { for (let i = 0; i < n; i++) this.drops.push([x + i * dx, this.h(x + i * dx) - up]); return this; }
  arc(x, w, y, h, n = 7) { for (let i = 0; i < n; i++) { const t = i / (n - 1); this.drops.push([x + w * t, y - Math.sin(t * Math.PI) * h]); } return this; }
  air(x, y, n, dx = 46) { for (let i = 0; i < n; i++) this.drops.push([x + i * dx, y]); return this; }
  ent(kind, x, up = 0, o = {}) { this.ents.push({ kind, x, y: this.h(x) - up, ...o }); return this; }
  p(x, up, kind = 'big', o = {}) { this.plats.push({ x, y: this.y - up, kind, ...o }); return this; }
  b(x, up, kinds) { [...kinds].forEach((k, i) => { if (k === '.') return; this.blocks.push({ x: x + i * 58, y: this.h(x + i * 58) - up, kind: k === 'c' ? 'crate' : 'comb', item: { d: 'drops', o: 'orb', h: 'heart' }[k] || 'drops' }); }); return this; }
  orb(x, up, power) { return this.ent('orb', x, up, { power }); }
  // ready-made stretches, mixed differently in each stage
  hills(foes = ['jar', 'wasp']) { const x = this.x; this.g(380, -110).g(260).g(380, 130).g(240).g(340, -80).g(300); this.row(x + 30, 7).row(x + 700, 6); foes.forEach((k, i) => this.ent(k, x + 480 + i * 480, k === 'wasp' ? 200 : 0)); return x; }
  hops(n = 3, foe = 'wasp') { const x = this.x, w = n * 270 + 90; this.gap(w); for (let i = 0; i < n; i++) { this.p(x + 170 + i * 270, i % 2 ? 130 : 50, i % 2 ? 'small' : 'big'); this.air(x + 124 + i * 270, this.y - (i % 2 ? 190 : 110), 3); } if (foe) this.ent(foe, x + 170 + 270, 0, { y: this.y - 300 }); this.g(320); return x; }
  tower(goal, o = {}) { const x = this.x; this.g(1000); this.p(x + 330, 150).p(x + 600, 290).p(x + 330, 430, 'small').air(x + 280, this.y - 210, 3).air(x + 550, this.y - 350, 3).ent('jar', x + 480).ent('jar', x + 760); if (goal) this.ent(goal, x + 330, 0, { y: this.y - 430 - (o.up ?? 80) }); return x; }
  terrace(foe = 'cannon') { const x = this.x; this.step(-90).g(330).step(-90).g(330).step(-90).g(620).step(110).g(300).step(160).g(260); this.ent('jar', x + 210).ent(foe, x + 1080).b(x + 800, 175, 'dhd').row(x + 380, 5).row(x + 1340, 5); return x; }
  say(x, text) { this.signs.push([x, text]); return this; }
}
const stages = {
  sidr() {
    const b = new Builder(); let x;
    b.g(900); b.row(420, 6).say(200, 'Arrow keys or WASD to run, Space to jump. Jump again in the air!'); b.b(760, 170, 'dod');
    x = b.x; b.g(420, -70).g(500); b.ent('jar', x + 560).row(x + 60, 7).ent('bee', x + 760, 90).say(x + 480, 'Touch the bubble to free the bee!');
    x = b.x; b.gap(210); b.arc(x - 60, 330, b.y - 90, 110); b.g(620); b.ent('jar', x + 520).b(x + 420, 170, 'd.d').ent('spring', x + 760).ent('gem', x + 760, 480).say(x + 640, 'The blossom throws you high.');
    x = b.x; b.g(360, 110).g(420); b.row(x + 40, 6).b(x + 520, 0, 'c').b(x + 578, 0, 'c').b(x + 549, 56, 'c').say(x + 380, 'J to punch, K to throw honey, Shift to dash.').ent('jar', x + 700);
    b.hills(['jar', 'jar']); x = b.x; b.gap(620); b.p(x + 130, 40).p(x + 390, 120, 'small').arc(x + 60, 200, b.y - 110, 40, 4).ent('bee', x + 390, 0, { y: b.y - 220 }); b.g(700); b.ent('jar', x + 900).ent('jar', x + 1080).ent('check', x + 700);
    x = b.x; b.step(-90).g(420).step(-90).g(520); b.b(x + 130, 170, 'dhd').ent('wasp', x + 520, 190).row(x + 480, 7).ent('bee', x + 820, 90);
    b.hops(3); b.terrace('jar'); x = b.x; b.g(500, 180); b.row(x + 60, 8).ent('jar', x + 420); b.gap(230); b.arc(x + 460, 330, b.y - 90, 120); b.g(480); b.ent('thorn', x + 980).say(x + 700, 'Do not jump on spikes. Punch that one!');
    x = b.x; b.gap(760); b.p(x + 120, 60, 'lift', { dx: 170, t: 3.4 }).p(x + 560, 150, 'big').ent('bee', x + 560, 0, { y: b.y - 250 }).air(x + 470, b.y - 200, 4); b.g(640); b.ent('check', x + 850).ent('jar', x + 980).ent('wasp', x + 1160, 170).b(x + 1010, 175, 'ddd').ent('gem', x + 1070, 330);
    b.tower(); x = b.x; b.g(300, -120).g(700); b.ent('jar', x + 420).ent('jar', x + 520).ent('jar', x + 620).row(x + 340, 8).ent('bee', x + 860, 90); b.ent('gem', x + 60, 330);
    x = b.x; b.g(300, 80).g(800); b.row(x + 40, 8); b.gate = x + 800; return b;
  },
  litchi() {
    const b = new Builder(); let x; const f = (px, up) => b.ent('fruit', px, up);
    b.g(800); f(300, 60); f(660, 60); f(730, 60); b.b(400, 180, 'ddodd'); b.say(150, 'Gather the litchis. You need 15 to open the gate.');
    x = b.x; b.step(-60).g(260).step(-60).g(260).step(-60).g(300); f(x + 130, 60); f(x + 390, 60); f(x + 660, 60); b.ent('jar', x + 700).ent('thorn', x + 420);
    x = b.x; b.gap(540); b.p(x + 130, 60, 'crumble').p(x + 300, 120, 'crumble').p(x + 460, 60, 'crumble').say(x - 220, 'Those slabs crumble. Keep moving!'); f(x + 130, 0); b.ents.at(-1).y = b.y - 130; f(x + 300, 0); b.ents.at(-1).y = b.y - 190; b.g(600); b.ent('spike', x + 760).ent('spike', x + 850).arc(x + 660, 290, b.y - 90, 130).ent('jar', x + 1040);
    x = b.x; b.ent('check', x + 60); b.g(760); b.p(x + 220, 150, 'big').p(x + 470, 290, 'big').p(x + 220, 430, 'small'); f(x + 180, 210); f(x + 260, 210); f(x + 430, 350); f(x + 510, 350); b.ent('gem', x + 220, 520).ent('jar', x + 350).ent('jar', x + 560).ent('wasp', x + 640, 230);
    x = b.hills(['thorn', 'wasp']); f(x + 200, 60); f(x + 1200, 60); x = b.x; b.g(420, 160).g(300); b.row(x + 40, 8).ent('saw', x + 560, 70, { dx: 130, per: 2.6 }).say(x + 300, 'Time your jump over the wheel.'); f(x + 560, 230);
    x = b.x; b.gap(300); b.p(x + 150, 20, 'lift', { dy: 130, t: 3 }); b.step(-200).g(560); b.b(x + 450, 170, 'dhdod').ent('cannon', x + 800).say(x + 330, 'Punch his dark orbs back at him.'); f(x + 420, 300); f(x + 540, 300);
    x = b.hops(4); f(x + 440, 270); b.terrace(); x = b.x; b.g(280, 120).g(300).step(80).g(340); f(x + 420, 60); f(x + 740, 60); b.ent('jar', x + 460).ent('jar', x + 760).ent('wasp', x + 640, 210).row(x + 40, 5);
    x = b.x; b.gap(860); b.p(x + 130, 50).p(x + 400, 90, 'lift', { dx: 120, t: 3 }).p(x + 720, 150).air(x + 80, b.y - 110, 3).air(x + 670, b.y - 210, 3); f(x + 400, 0); b.ents.at(-1).y = b.y - 250; f(x + 720, 0); b.ents.at(-1).y = b.y - 280; b.g(700); b.ent('check', x + 940).ent('cannon', x + 1340).ent('thorn', x + 1140).b(x + 1100, 180, 'd.d');
    x = b.tower('fruit'); f(x + 250, 510); f(x + 410, 510); x = b.x; b.g(300, -140).g(500); b.ent('spring', x + 380).ent('gem', x + 380, 470); f(x + 380, 300); f(x + 600, 60); f(x + 700, 60); b.ent('jar', x + 640);
    x = b.x; b.g(900); b.row(x + 60, 7); b.gate = x + 560; b.ent('gem', x + 220, 250); return b;
  },
  wild() {
    const b = new Builder(); let x;
    b.g(760); b.ent('jar', 520).b(420, 175, 'dod').say(150, 'Four spiked jar traps keep making jars. Hit each one four times.');
    x = b.x; b.g(340, -130).g(620); b.ent('nest', x + 660).row(x + 40, 7).ent('jar', x + 480);
    x = b.x; b.gap(700); b.p(x + 120, 10, 'lift', { dx: 80, t: 2.8, log: 1 }).p(x + 350, 30, 'lift', { dy: 70, t: 2.4 }).p(x + 580, 10, 'lift', { dx: 70, t: 2.6 }).arc(x + 60, 580, b.y - 130, 60, 9); b.g(460); b.ent('check', x + 760).ent('wasp', x + 1000, 200);
    x = b.x; b.step(-110).g(230).step(-110).g(230).step(-110).g(520); b.b(x + 560, 175, 'd.d').ent('thorn', x + 330).ent('nest', x + 760).ent('jar', x + 620).ent('gem', x + 860, 260);
    b.hills(['jar', 'thorn']); x = b.x; b.g(620, 330); b.row(x + 50, 11).ent('jar', x + 300).say(x - 60, 'Press down in the air to slam.'); b.g(300); b.ent('saw', x + 780, 60, { dx: 100, per: 2.2 });
    x = b.x; b.gap(240); b.arc(x - 40, 320, b.y - 90, 120); b.g(820); b.ent('crush', x + 440, 420).ent('crush', x + 640, 420).ent('crush', x + 840, 420).say(x + 260, 'Watch the pillars. Dash through!').row(x + 320, 12);
    b.hops(4); b.tower(); x = b.x; b.ent('check', x + 60); b.g(760); b.p(x + 260, 160).p(x + 520, 290, 'small').ent('nest', x + 260, 0, { y: b.y - 160 }).ent('gem', x + 520, 380).ent('cannon', x + 660).b(x + 600, 190, 'h');
    x = b.x; b.gap(980); b.p(x + 120, 60, 'crumble').p(x + 300, 130, 'big').p(x + 560, 60, 'lift', { dx: 130, t: 3 }).p(x + 850, 130, 'big').ent('wasp', x + 420, 0, { y: b.y - 260 }).ent('wasp', x + 720, 0, { y: b.y - 220 }).air(x + 250, b.y - 190, 3).air(x + 800, b.y - 190, 3); b.g(700); b.ent('nest', x + 1440).ent('jar', x + 1280).ent('spring', x + 1100).ent('gem', x + 1100, 500);
    x = b.x; b.g(300, -90).g(420); b.ent('check', x + 380).b(x + 460, 175, 'dhd');
    x = b.x; b.arena = [x + 60, x + 1260, 'bigjar']; b.g(1300); b.say(x + 40, 'BIG JAR! Jump his shock waves, punch when he lands.');
    x = b.x; b.g(800); b.gate = x + 360; return b;
  },
  amla() {
    const b = new Builder(); let x; const ring = (px, y) => b.ents.push({ kind: 'ring', x: px, y });
    b.g(780); b.row(300, 7).ent('jar', 600).say(140, 'Fly through 9 golden rings.'); b.orb(700, 120, 'jet');
    x = b.x; b.zones.push([x - 60, x + 3300, 'jet']); b.say(x - 90, 'Endless boosters! Hold jump to rise, let go to sink.'); b.gap(3300, -240);
    for (const [dx, y, k] of [[260, -120, 'small'], [900, -40, 'big'], [1500, -260, 'small'], [2050, -60, 'big'], [2650, -300, 'small']]) b.plats.push({ x: x + dx, y, kind: k });
    for (const [dx, y] of [[420, -280], [760, -430], [1120, -230], [1380, -420], [1760, -520], [2050, -300], [2400, -420], [2760, -520], [3060, -400]]) { ring(x + dx, y); }
    b.arc(x + 460, 280, -360, 60, 5).arc(x + 1160, 220, -330, 40, 4).arc(x + 1800, 230, -430, -40, 5).air(x + 2450, -440, 6);
    for (const [dx, y] of [[620, -300], [960, -330], [1560, -340], [1900, -420], [2250, -360], [2600, -480], [2900, -330]]) b.ents.push({ kind: 'wasp', x: x + dx, y });
    b.ents.push({ kind: 'saw', x: x + 1250, y: -330, dy: 150, per: 3 }, { kind: 'saw', x: x + 2220, y: -330, dy: 190, per: 3.2 }, { kind: 'gem', x: x + 900, y: -110 }, { kind: 'gem', x: x + 1760, y: -700 }, { kind: 'orb', x: x + 1500, y: -350, power: 'shield' });
    b.g(620); b.ent('check', x + 3400).ent('cannon', x + 3760).b(x + 3520, 175, 'dhd');
    x = b.x; b.step(-90).g(260).step(-90).g(260).step(-90).g(360); b.ent('thorn', x + 130).ent('jar', x + 390).ent('cannon', x + 760).row(x + 560, 5);
    x = b.hills(['thorn', 'cannon']); ring(x + 1700, b.y - 260); x = b.hops(4); ring(x + 440, b.y - 280); ring(x + 980, b.y - 280); x = b.x; b.gap(820); b.p(x + 140, 40, 'crumble').p(x + 320, 110, 'crumble').p(x + 520, 170, 'big').p(x + 730, 90, 'lift', { dy: 80, t: 2.4 }); ring(x + 320, b.y - 270); ring(x + 730, b.y - 300); b.g(560); b.ent('jar', x + 1040).ent('jar', x + 1140).ent('check', x + 900);
    b.terrace(); x = b.x; b.g(620, 260); b.row(x + 40, 11).ent('thorn', x + 330).ent('wasp', x + 480, 200); b.g(420); b.ent('spring', x + 760); ring(x + 760, b.y - 380); b.ent('gem', x + 960, 120);
    x = b.x; b.g(900); b.row(x + 100, 6); b.gate = x + 520; return b;
  },
  puttu() {
    const b = new Builder(); let x;
    b.g(780); b.ent('lamp', 560).b(320, 175, 'ddd').say(140, 'Tall earth mounds, raised by termites! Touch a lamp to light it. There are five.');
    x = b.x; b.step(-100).g(300).step(100).g(240).step(-160).g(380); b.ent('jar', x + 160).ent('spike', x + 400).ent('spike', x + 490).ent('cannon', x + 820).row(x + 30, 5).ent('gem', x + 440, 300);
    x = b.x; b.gap(640); b.p(x + 130, 40, 'lift', { dy: 90, t: 2.4 }).p(x + 330, 90, 'lift', { dy: 100, t: 2.4, ph: 0.5 }).p(x + 520, 60, 'lift', { dy: 90, t: 2.4 }).air(x + 290, b.y - 230, 3); b.g(560); b.ent('lamp', x + 860).ent('wasp', x + 1020, 200).ent('thorn', x + 1060);
    b.terrace(); x = b.x; b.ent('check', x + 80); b.g(400, 60); b.say(x + 260, 'The ground is shaking. RUN!'); b.ent('rollstart', x + 420, 0, { len: 3000 }); b.g(700, 80); b.row(x + 440, 12);
    b.gap(180); b.g(420, -60); b.ent('spike', x + 1560).g(300, 80); b.gap(200); b.g(520); b.row(x + 2020, 8).b(x + 2340, 0, 'c').b(x + 2340, 56, 'c'); b.step(-80).g(360).gap(190).g(460); b.ent('rollstop', b.x - 60);
    x = b.x; b.gap(420); b.p(x + 210, 40, 'big').say(x - 260, 'Keep running and jump clear!'); b.g(760); b.ent('lamp', x + 700).ent('check', x + 560).b(x + 840, 175, 'dhod').ent('jar', x + 1000);
    x = b.x; b.g(700); b.p(x + 180, 150).p(x + 430, 290).p(x + 180, 430, 'small').ent('lamp', x + 430, 0, { y: b.y - 290 }).ent('gem', x + 180, 520).ent('saw', x + 330, 60, { dx: 180, per: 2.8 }).ent('wasp', x + 600, 330);
    b.hills(['thorn', 'wasp']); x = b.x; b.gap(760); b.p(x + 130, 60, 'crumble').p(x + 300, 60, 'crumble').p(x + 470, 60, 'crumble').p(x + 640, 60, 'crumble').air(x + 110, b.y - 130, 12); b.g(600); b.ent('crush', x + 960, 420).ent('crush', x + 1150, 420).ent('lamp', x + 1290).ent('gem', x + 1055, 60);
    x = b.x; b.g(260, -80).g(400); b.ent('check', x + 340).b(x + 420, 175, 'dhd').orb(x + 580, 90, 'fire');
    x = b.x; b.arena = [x + 60, x + 1260, 'queen']; b.g(1300); b.say(x + 40, 'THE DARK WASP! Hit her after she dives.');
    x = b.x; b.g(800); b.gate = x + 360; return b;
  },
  temple() {
    const b = new Builder(); let x;
    b.g(700); b.ent('jar', 480).ent('jar', 580).b(400, 175, 'dod').say(120, 'The temple is close. Watch out for the hot honey fountains!');
    x = b.x; b.gap(520); b.p(x + 130, 50, 'crumble').p(x + 300, 110, 'crumble').p(x + 440, 50, 'crumble').arc(x + 90, 380, b.y - 130, 70, 7); b.g(480); b.ent('geyser', x + 300, 0, { y: b.y + 70, ph: 0.4 }).ent('thorn', x + 700).ent('cannon', x + 900);
    x = b.x; b.step(-100).g(240).step(-100).g(240).step(-100).g(420); b.ent('check', x + 180).ent('saw', x + 360, 60, { dx: 80, per: 2 }).ent('jar', x + 120).ent('crush', x + 700, 420).row(x + 520, 7).ent('gem', x + 860, 260);
    b.hills(['thorn', 'cannon']); x = b.x; b.ent('check', x + 60); b.g(260); b.gap(900); b.p(x + 420, 40, 'lift', { dx: 110, t: 2.6 }).p(x + 740, 130, 'big').p(x + 1010, 60, 'lift', { dy: 110, t: 2.4 }).ent('geyser', x + 580, 0, { y: b.y + 70 }).ent('geyser', x + 880, 0, { y: b.y + 70, ph: 0.5 }).ent('wasp', x + 740, 0, { y: b.y - 280 }).air(x + 690, b.y - 190, 3); b.g(520); b.b(x + 1300, 175, 'dhd').ent('cannon', x + 1560).ent('thorn', x + 1420);
    x = b.x; b.g(760, 260); b.row(x + 40, 13).ent('jar', x + 260).ent('jar', x + 380).ent('wasp', x + 560, 210); b.g(700); b.ent('crush', x + 880, 420).ent('crush', x + 1060, 420).ent('crush', x + 1240, 420).ent('gem', x + 1150, 60).row(x + 820, 10);
    b.hops(4); b.tower(); b.terrace(); x = b.x; b.ent('check', x + 60); b.g(200); b.zones.push([x + 160, x + 1500, 'jet']); b.orb(x + 150, 110, 'jet').say(x + 60, 'Boosters on! Hold jump and dodge the fountains.'); b.gap(1300);
    for (const [d, p] of [[380, 0], [680, 0.35], [980, 0.7], [1260, 0.15]]) b.ents.push({ kind: 'geyser', x: x + d, y: b.y + 70, ph: p, tall: 1 }); b.air(x + 420, b.y - 330, 5).air(x + 860, b.y - 260, 5); b.ents.push({ kind: 'gem', x: x + 830, y: b.y - 460 }, { kind: 'wasp', x: x + 1120, y: b.y - 330 });
    b.g(560); b.b(x + 1700, 175, 'hoh').ent('check', x + 1640);
    x = b.x; b.step(-60).g(240).step(-60).g(300); b.row(x + 40, 8);
    x = b.x; b.arena = [x + 40, x + 1440, 'sorcerer']; b.g(1500); b.temple = x + 760;
    x = b.x; b.g(700); b.gate = x + 330; return b;
  }
};
// Each place has its own animal under the Sorcerer's spell. They take the place of some of the jars.
const HOME = {
  sidr: ['ram', 1, 3, 'A wild ram! When it scrapes the ground it will charge. Jump over it.'], litchi: ['bat', 0, 1, 'Fruit bats! They swoop down and fly up again.'], wild: ['bear', 1, 2, 'A bear under a dark spell! When it stands up, get ready to jump.'],
  amla: ['langur', 0, 2, 'A langur! Punch the fruit back at it.'], puttu: ['boar', 0, 2, 'Wild boar! They dig around the mounds. It charges fast. Jump, then punch.'], temple: ['bear', 1, 3, 'Bears guard this path. Break the spell to set them free.']
};
function settle(b, id) {
  const [kind, from, every, text] = HOME[id], near = (x, list, d) => b.ents.some(e => list.includes(e.kind) && Math.abs(e.x - x) < d); let n = 0, first = 0; b.ents.sort((p, q) => p.x - q.x);
  for (const e of b.ents) {
    if (kind === 'bat' || id === 'temple') if (e.kind === 'wasp') { e.kind = 'bat'; if (kind === 'bat') first ||= e.x; continue; }
    if (kind === 'bat' || !['jar', 'thorn', 'cannon'].includes(e.kind) || (b.arena && e.x > b.arena[0] - 200)) continue; const s = b.segs.find(q => e.x >= q.x0 && e.x <= q.x1); if (!s || Math.abs(e.y - b.h(e.x)) > 4 || e.x < 700) continue;
    if (kind !== 'langur' && (s.x1 - s.x0 < 300 || near(e.x, ['spike', 'saw', 'crush', 'geyser', 'nest', 'lamp'], 230))) continue;
    if (n++ % every === from % every) { e.kind = kind; first ||= e.x; }
  }
  if (first) b.signs.push([first - 620, text]); b.signs.sort((p, q) => p[0] - q[0]);
  // bunches that hang down over the path; a blow brings the honey drops down
  for (const s of b.segs) for (let x = s.x0 + 150; x < s.x1 - 90; x += id === 'litchi' ? 300 : 760) { const y = b.h(x); if (b.arena && x > b.arena[0] && x < b.arena[1]) continue; if (b.blocks.some(q => Math.abs(q.x - x) < 90) || b.plats.some(p => Math.abs(p.x - x) < 210 && p.y < y) || b.ents.some(e => Math.abs(e.x - x) < 95 && (e.y < y - 20 || !['jar', 'thorn'].includes(e.kind))) || Math.abs(x - b.gate) < 330) continue; b.ents.push({ kind: 'bunch', x, y: y - 215 - (x * 7 % 40) }); }
}
export function build(id) { const b = stages[id](); b.W = b.x; settle(b, id); return b; }
