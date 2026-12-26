import { SideScene, trail } from '../core/side-scene.js';

export default class Level3 extends SideScene {
  constructor() { super('level3'); }

  mission() {
    const nectar = (x, alt, key, extra = {}) => ({ x, alt, key, time: 0.6, sway: true, stem: true, wilted: true, label: 'Revive', say: 'Flower revived! Bees can sip nectar again', ...extra });
    const pollen = (x, alt, key, label, extra = {}) => ({ x, alt, key, time: 0.6, sway: true, stem: true, wilted: true, label, say: 'Pollen for the colony again', ...extra });
    return {
      n: 3, theme: 'garden', length: 6200, jobName: 'Garden saved', title: 'Save the Garden',
      brief: 'The Sorcerer has drained the colour from the garden. Revive the flowers, clear the water, and meet the neighbours. Then face him for the last time at the home hive.',
      drops: [...trail(320, 70, 5, 46, 90), ...trail(1100, 250, 5, 46, 60), ...trail(1900, 80, 6, 46, 180), ...trail(2850, 290, 5), ...trail(3900, 80, 6, 46, 120), ...trail(5000, 220, 6, 46, 100)],
      jobs: [
        nectar(720, 90, 'flowerRed', { card: 'nectar' }),
        pollen(1600, 230, 'puff', 'Thottavadi', { card: 'pollen' }),
        { x: 2450, alt: 24, key: 'drop', time: 0.6, wilted: true, label: 'Clear water', card: 'water', say: 'Clean water for a hot day' },
        nectar(3300, 260, 'flowerPurple'),
        { x: 3850, alt: 50, key: 'log', label: 'Neighbours', r: 100, card: 'resin', say: 'Stingless neighbours' },
        pollen(4500, 250, 'spadix', 'Coconut flowers'),
        nectar(5150, 90, 'flowerWhite')
      ],
      gems: [{ x: 1350, alt: 340, card: 'predators' }, { x: 2960, alt: 100, card: 'pollination' }, { x: 4850, alt: 350, card: 'hornet' }],
      blocks: [{ x: 1350, top: 130 }, { x: 2650, top: 100 }, { x: 4200, top: 140 }],
      ledges: [{ x: 1600, alt: 150 }, { x: 2150, alt: 200 }, { x: 3300, alt: 180, w: 220 }, { x: 4500, alt: 170, w: 210 }, { x: 4850, alt: 240 }],
      pools: [{ x: 1850, w: 140 }, { x: 3050, w: 130 }, { x: 4700, w: 130 }],
      foes: [{ type: 'mantis', x: 1000 }, { type: 'eater', x: 1980, alt: 380 }, { type: 'frog', x: 2800 }, { type: 'dfly', x: 3080, alt: 230, range: 120 }, { type: 'hornet', x: 4000, alt: 190 }, { type: 'ant', x: 4400, range: 70 }, { type: 'frog', x: 5000, height: 170 }, { type: 'hornet', x: 5450, alt: 130, range: 60 }],
      flags: [2050, 3600, 5300], endCards: ['stores'],
      boss: { hp: 8, every: 1.5, last: true, taunt: 'Enough! This garden is MINE!', beaten: 'The spell is broken! The hive is safe!' }
    };
  }
}
