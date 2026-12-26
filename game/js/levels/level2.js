import { SideScene, trail } from '../core/side-scene.js';

export default class Level2 extends SideScene {
  constructor() { super('level2'); }

  mission() {
    const clean = (x, alt, extra = {}) => ({ x, alt, key: 'cell-dirty', after: 'cell-empty', wilted: true, time: 0.5, label: 'Clean', ...extra });
    const pantry = x => ({ x, alt: 60, key: 'cell-pollen', label: 'Pollen', gives: 'pollen', say: 'Pollen! Take it to a larva' });
    const feed = (x, alt, extra = {}) => ({ x, alt, key: 'cell-larva', needs: 'pollen', label: 'Hungry larva', say: 'Fed!', bob: true, ...extra });
    const patch = (x, alt, extra = {}) => ({ x, alt, key: 'cell-hole', after: 'cell-empty', time: 0.7, label: 'Help patch', ...extra });
    return {
      n: 2, theme: 'hive', length: 5200, jobName: 'Jobs done', title: 'Heal the Comb',
      brief: 'The dark spell has spoiled the comb. Scrub the dirty cells, carry pollen to hungry larvae and help the bees patch the holes with their own wax. The Sorcerer is waiting at the far end.',
      drops: [...trail(300, 70, 4), ...trail(930, 220, 5, 46, 80), ...trail(1700, 70, 5, 46, 150), ...trail(2640, 260, 5), ...trail(3450, 80, 5, 46, 100), ...trail(4300, 220, 5, 46, 90)],
      jobs: [
        clean(560, 80, { card: 'cleaning' }), clean(880, 210), clean(1220, 70),
        pantry(1500), feed(1980, 250, { card: 'nurse' }), pantry(2340), feed(2800, 90),
        patch(3350, 270, { card: 'wax' }), patch(3900, 70), patch(4300, 130)
      ],
      gems: [{ x: 1380, alt: 340, card: 'ages' }, { x: 3120, alt: 90, card: 'guards' }, { x: 4560, alt: 340, card: 'pests' }],
      blocks: [{ x: 1040, top: 100 }, { x: 2560, top: 130 }, { x: 4100, top: 120 }],
      ledges: [{ x: 880, alt: 140 }, { x: 1380, alt: 200 }, { x: 1980, alt: 170, w: 210 }, { x: 3350, alt: 190, w: 210 }, { x: 4560, alt: 200 }],
      pools: [{ x: 1750, w: 140 }, { x: 3000, w: 120 }, { x: 3650, w: 150 }],
      foes: [{ type: 'moth', x: 700 }, { type: 'ant', x: 1220, range: 60 }, { type: 'hornet', x: 1800, alt: 260 }, { type: 'ant', x: 2200, range: 90 }, { type: 'moth', x: 2950 }, { type: 'ant', x: 3500, range: 60 }, { type: 'dfly', x: 4450, alt: 110, range: 100 }],
      flags: [1450, 3150],
      boss: { hp: 5, every: 1.9, taunt: 'Your little bees will never clean my magic!', beaten: 'Curse those golden bolts!' }
    };
  }
}
