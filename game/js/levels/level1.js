import { LevelScene } from '../core/level-scene.js';
import { ui } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';

const W = 1080, H = 1700;

export default class Level1 extends LevelScene {
  constructor() { super('level1'); }

  create() {
    this.setup(W, H, 540, 1450);
    this.add.tileSprite(0, 0, W, H, 'comb').setOrigin(0).setDepth(0);
    this.cluster(540, 250, ['capped', 'honey', 'capped', 'honey', 'capped', 'honey', 'capped']);
    this.cluster(190, 560, ['pollen', 'pollen', 'pollen', 'pollen', 'empty', 'pollen', 'pollen']);
    this.cluster(850, 1080, ['larva', 'larva', 'capped', 'larva', 'capped', 'larva', 'larva']);
    this.cluster(330, 830, ['empty', 'larva', 'empty', 'empty', 'larva', 'empty', 'empty']);
    this.targets = [
      this.target(780, 620, 'queen', 1.25, 'the queen', ['queen']),
      this.target(300, 1270, 'bee0', 0.9, 'a worker', ['workers']),
      this.target(880, 360, 'drone', 1, 'a drone', ['drones']),
      this.target(850, 1080, null, 1, 'the nursery', ['comb']),
      this.target(540, 250, null, 1, 'the honey store', [])
    ];
    // Attendants face the queen.
    [[700, 560], [860, 570], [720, 700], [868, 690]].forEach(([x, y]) => this.add.image(x, y, 'bee0').setScale(0.55).setRotation(Math.atan2(620 - y, 780 - x)).setDepth(8));
    // The freshly laid egg hides among empty cells.
    const eggAt = Phaser.Utils.Array.GetRandom([[120, 1050], [960, 790], [560, 1580], [130, 200]]);
    this.egg = this.add.image(eggAt[0], eggAt[1], 'cell-egg').setDepth(3);
    this.foundEgg = false; this.met = 0; this.phase = 'explore';
    this.status();
    ui.story('Welcome to the hive', 'You are Thenu, a worker bee who has just come out of her cell. Hold or drag to move, or use the arrow keys. Visit the five glowing circles. Keep an eye out for one tiny, freshly laid egg.')
      .then(() => this.card('thenu'));
  }

  cluster(x, y, states) {
    const at = [[0, 0], [0, -77], [66, -38], [66, 38], [0, 77], [-66, 38], [-66, -38]];
    at.forEach((p, i) => this.add.image(x + p[0], y + p[1], 'cell-' + states[i]).setDepth(2));
  }

  target(x, y, key, scale, name, cards) {
    const ring = this.marker(x, y);
    if (key) this.add.image(x, y, key).setScale(scale).setDepth(9).setRotation(Phaser.Math.FloatBetween(-0.6, 0.6));
    return { x, y, name, cards, ring, done: false };
  }

  status() {
    ui.status(`Met ${this.met} of 5`, this.foundEgg ? 'Egg found ★' : 'Egg: not found');
  }

  tick() {
    if (this.phase !== 'explore') return;
    const t = this.targets.find(o => !o.done && this.near(o, 90));
    if (!this.foundEgg && this.near(this.egg, 62)) {
      this.offer([{ label: 'Look in this cell', run: () => this.findEgg() }]);
    } else if (t) {
      this.offer([{ label: `Meet ${t.name}`, run: () => this.meet(t) }]);
    } else this.offer(null);
  }

  findEgg() {
    this.foundEgg = true; sfx.good(); this.offer(null); this.status();
    this.marker(this.egg.x, this.egg.y).setTint(0x8cffb0);
    this.card('egg');
  }

  async meet(t) {
    t.done = true; t.ring.setTint(0x8cffb0).setAlpha(0.6); this.met++; this.offer(null); this.status(); sfx.good();
    if (!t.cards.length) this.pop(t.x, t.y - 90, 'Honey: the colony’s food store');
    for (const c of t.cards) await this.card(c);
    if (this.met === 5) this.startQuiz();
  }

  async startQuiz() {
    this.phase = 'quiz'; this.offer(null);
    await ui.story('Who does what?', 'You have met everyone. Now match each job to the right bee or place.');
    const mistakes = await ui.quiz([
      { q: 'Who lays the eggs?', options: ['Queen', 'Worker', 'Drone'], answer: 0 },
      { q: 'Who gathers nectar from flowers?', options: ['Drone', 'Worker', 'Queen'], answer: 1 },
      { q: 'Who flies out to mate with queens from other colonies?', options: ['Worker', 'Queen', 'Drone'], answer: 2 },
      { q: 'Where do eggs and larvae grow?', options: ['In comb cells', 'In pollen baskets', 'Inside flowers'], answer: 0 }
    ]);
    this.finish(1, [true, mistakes <= 1, this.foundEgg], `${mistakes} wrong answer${mistakes === 1 ? '' : 's'}. ${this.foundEgg ? 'You found the egg.' : 'The egg is still hiding.'}`);
  }
}
