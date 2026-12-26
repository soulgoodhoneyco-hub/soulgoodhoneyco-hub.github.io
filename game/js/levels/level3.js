import { SideScene, trail } from '../core/side-scene.js';

export default class Level3 extends SideScene {
  constructor() { super('level3'); }

  mission() {
    const nectar = (x, alt, key, extra = {}) => ({ x, alt, key, time: 0.8, sway: true, stem: true, label: 'Sip nectar', say: 'Nectar in the honey crop', ...extra });
    const pollen = (x, alt, key, label, extra = {}) => ({ x, alt, key, time: 0.8, sway: true, stem: true, label, gives: 'pollen', say: 'Pollen packed on hind legs', ...extra });
    return {
      n: 3, theme: 'garden', length: 6200, jobName: 'Hive needs', title: 'The Hive’s Needs',
      brief: 'Your first trip outside! Hover at flowers for nectar, find pollen and sip water, then fly home. Bee-eaters, hornets, dragonflies, mantids and frogs hunt honeybees. Stay sharp!',
      drops: [...trail(320, 120, 5, 46, 90), ...trail(1100, 260, 5, 46, 60), ...trail(2000, 100, 6, 46, 180), ...trail(2900, 330, 5), ...trail(3900, 110, 6, 46, 120), ...trail(5050, 240, 7, 46, 100)],
      jobs: [
        nectar(720, 150, 'flowerRed', { card: 'nectar' }),
        pollen(1600, 190, 'puff', 'Thottavadi', { card: 'pollen' }),
        { x: 2500, alt: 24, key: 'drop', time: 0.8, label: 'Sip water', card: 'water', say: 'Water for a hot day' },
        nectar(3300, 260, 'flowerPurple'),
        { x: 3820, alt: 40, key: 'log', label: 'Neighbours', r: 100, card: 'resin', say: 'Stingless neighbours' },
        pollen(4500, 280, 'spadix', 'Coconut flowers'),
        nectar(5200, 120, 'flowerWhite')
      ],
      gems: [{ x: 1350, alt: 390, card: 'predators' }, { x: 2960, alt: 80, card: 'pollination' }, { x: 4850, alt: 400, card: 'hornet' }],
      blocks: [{ x: 1350, top: 250 }, { x: 2250, gap: 200, w: 90 }, { x: 2960, gap: 150, w: 90 }, { x: 4150, top: 230 }],
      foes: [{ type: 'mantis', x: 1000 }, { type: 'eater', x: 1900, alt: 420 }, { type: 'frog', x: 2700 }, { type: 'dfly', x: 3060, alt: 240, range: 120 }, { type: 'hornet', x: 4000, alt: 210 }, { type: 'eater', x: 4680, alt: 430 }, { type: 'frog', x: 5000, height: 190 }, { type: 'hornet', x: 5600, alt: 180, range: 70 }],
      flags: [2100, 3600, 5300], endCards: ['stores']
    };
  }
}
