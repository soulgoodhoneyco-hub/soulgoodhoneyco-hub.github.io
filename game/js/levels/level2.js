import { SideScene, trail } from '../core/side-scene.js';

export default class Level2 extends SideScene {
  constructor() { super('level2'); }

  mission() {
    const clean = (x, alt, extra = {}) => ({ x, alt, key: 'cell-dirty', after: 'cell-empty', time: 0.6, label: 'Clean', ...extra });
    const pantry = x => ({ x, alt: 90, key: 'cell-pollen', label: 'Pollen', gives: 'pollen', say: 'Pollen! Take it to a larva' });
    const feed = (x, alt, extra = {}) => ({ x, alt, key: 'cell-larva', needs: 'pollen', label: 'Hungry larva', say: 'Fed!', bob: true, ...extra });
    const patch = (x, alt, extra = {}) => ({ x, alt, key: 'cell-hole', after: 'cell-empty', time: 0.8, label: 'Patch', ...extra });
    return {
      n: 2, theme: 'hive', length: 5000, jobName: 'Jobs done', title: 'The Young Worker',
      brief: 'Time to work! Hover by a dirty cell to clean it. Carry pollen to hungry larvae. Then patch the broken comb with your own wax.',
      drops: [...trail(300, 120, 4), ...trail(930, 230, 5, 46, 80), ...trail(1740, 90, 5, 46, 150), ...trail(2620, 280, 6), ...trail(3400, 120, 5, 46, 100), ...trail(4350, 200, 6, 46, 90)],
      jobs: [
        clean(540, 130, { card: 'cleaning' }), clean(800, 300), clean(1180, 70),
        pantry(1500), feed(1960, 210, { card: 'nurse' }), pantry(2340), feed(2760, 120),
        patch(3300, 300, { card: 'wax' }), patch(3900, 60), patch(4300, 340)
      ],
      gems: [{ x: 1350, alt: 380, card: 'ages' }, { x: 3120, alt: 60, card: 'guards' }, { x: 4620, alt: 370, card: 'pests' }],
      blocks: [{ x: 1020, top: 180 }, { x: 1750, gap: 260, w: 100 }, { x: 2560, top: 250 }, { x: 3120, gap: 120, w: 100 }, { x: 4100, top: 240 }],
      foes: [{ type: 'ant', x: 1150, range: 70 }, { type: 'moth', x: 1750, height: 130 }, { type: 'ant', x: 2150, range: 110 }, { type: 'moth', x: 2950 }, { type: 'ant', x: 3600, range: 140 }, { type: 'moth', x: 4480, height: 180 }],
      flags: [1400, 3000], endCards: []
    };
  }
}
