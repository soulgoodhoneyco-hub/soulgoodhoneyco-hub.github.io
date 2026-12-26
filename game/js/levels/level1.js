import { SideScene, trail } from '../core/side-scene.js';
import { ui } from '../ui/ui.js';

const QUIZ = [
  { q: 'Who lays the eggs in a colony?', options: ['Drone', 'Queen', 'Worker'], answer: 1 },
  { q: 'Who builds comb, feeds the young and forages?', options: ['Worker', 'Queen', 'Drone'], answer: 0 },
  { q: 'Who has very large eyes and flies out to mate?', options: ['Queen', 'Worker', 'Drone'], answer: 2 },
  { q: 'Where do bees store honey and raise young?', options: ['In comb cells', 'In mud nests', 'In leaves'], answer: 0 }
];

export default class Level1 extends SideScene {
  constructor() { super('level1'); }

  mission() {
    const free = (x, alt, key, label, card, extra = {}) => ({ x, alt, key, label, card, trapped: true, bob: true, say: 'Free!', ...extra });
    return {
      n: 1, theme: 'hive', length: 4600, jobName: 'Bees freed', title: 'Free the Colony',
      brief: 'The Sorcerer has trapped the colony in dark amber. Run, jump and blast your way through. Free the queen, a worker, a drone and a new egg. Stomp or blast anything under his spell.',
      drops: [...trail(330, 70, 5, 46, 60), ...trail(980, 230, 4), ...trail(1500, 90, 5, 50, 140), ...trail(2320, 300, 5), ...trail(2850, 90, 5, 46, 120), ...trail(3450, 250, 5, 50, 60)],
      jobs: [
        free(760, 90, 'queen', 'Queen', 'queen', { scale: 1.1 }),
        free(1760, 250, 'bee0', 'Worker', 'workers', { scale: 0.9 }),
        free(2700, 100, 'drone', 'Drone', 'drones', { scale: 1.05 }),
        free(3700, 80, 'cell-egg', 'New egg', 'egg')
      ],
      gems: [{ x: 1180, alt: 320, card: 'thenu' }, { x: 2180, alt: 90, card: 'comb' }, { x: 3200, alt: 350, card: 'eyes' }],
      blocks: [{ x: 1100, top: 110 }, { x: 2500, top: 130, w: 150 }, { x: 3050, top: 100 }],
      ledges: [{ x: 1760, alt: 150, w: 200 }, { x: 2350, alt: 210 }, { x: 3200, alt: 190, w: 200 }],
      pools: [{ x: 1400, w: 130 }, { x: 3420, w: 150 }],
      foes: [{ type: 'ant', x: 970, range: 50 }, { type: 'moth', x: 1900 }, { type: 'ant', x: 2180, range: 100 }, { type: 'hornet', x: 2950, alt: 220 }, { type: 'ant', x: 3600, range: 60 }],
      flags: [1550, 2820],
      boss: { hp: 4, every: 2.2, taunt: 'So, a walking pile of jars! Take this!', beaten: 'This is not over, Guardian!' }
    };
  }

  finale() { return ui.quiz(QUIZ); }
}
