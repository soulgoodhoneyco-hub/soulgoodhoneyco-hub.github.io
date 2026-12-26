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
    return {
      n: 1, theme: 'hive', length: 4200, jobName: 'Meet the colony', title: 'Welcome to the Hive',
      brief: 'You have just hatched! Fly through the hive and meet the queen, a worker, a drone and a new egg. Golden gems hold secrets. Watch out for ants and wax moth grubs.',
      drops: [...trail(330, 130, 5, 46, 60), ...trail(860, 290, 4), ...trail(1330, 110, 5, 46, 140), ...trail(2050, 250, 6, 46, 60), ...trail(2760, 120, 5), ...trail(3350, 170, 6, 46, 130)],
      jobs: [
        { x: 720, alt: 200, key: 'queen', scale: 1.1, bob: true, label: 'Queen', card: 'queen' },
        { x: 1720, alt: 150, key: 'bee0', scale: 0.9, bob: true, label: 'Worker', card: 'workers' },
        { x: 2520, alt: 300, key: 'drone', scale: 1.05, bob: true, label: 'Drone', card: 'drones' },
        { x: 3650, alt: 90, key: 'cell-egg', label: 'New egg', card: 'egg' }
      ],
      gems: [{ x: 1180, alt: 340, card: 'thenu' }, { x: 2200, alt: 60, card: 'comb' }, { x: 3180, alt: 390, card: 'eyes' }],
      blocks: [{ x: 1180, top: 230 }, { x: 2200, gap: 130, w: 110 }, { x: 2950, top: 190 }, { x: 3180, gap: 440 }],
      foes: [{ type: 'ant', x: 960 }, { type: 'moth', x: 1500 }, { type: 'ant', x: 1980, range: 110 }, { type: 'moth', x: 2720, height: 170 }, { type: 'ant', x: 3420, range: 130 }],
      flags: [1400, 2650]
    };
  }

  finale() { return ui.quiz(QUIZ); }
}
