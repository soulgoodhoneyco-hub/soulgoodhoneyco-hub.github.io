// Shared by every level: the player bee, movement, camera, action button, HUD and finishing.
import { makeControls } from '../input/controls.js';
import { makeTextures } from '../art/textures.js';
import { ui } from '../ui/ui.js';
import { sfx } from '../audio/sfx.js';

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class LevelScene extends Phaser.Scene {
  setup(worldW, worldH, x, y) {
    makeTextures(this);
    this.world = { w: worldW, h: worldH };
    this.steer = makeControls(this);
    this.bee = this.add.image(x, y, 'bee0').setDepth(20).setScale(0.9);
    this.pollen = false; this.over = false; this.action = null; this.sig = ''; this.t = 0; this.speed = 270;
    this.cameras.main.setBounds(0, 0, worldW, worldH).startFollow(this.bee, true, still ? 1 : 0.12, still ? 1 : 0.12);
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.layout, this); this.input.keyboard.off('keydown-SPACE', this.press, this); this.input.keyboard.off('keydown-ENTER', this.press, this); });
    this.input.keyboard.on('keydown-SPACE', this.press, this);
    this.input.keyboard.on('keydown-ENTER', this.press, this);
    ui.hud();
  }

  layout() {
    // Keep the bee clear of the header and the action buttons on every screen height.
    this.cameras.main.setSize(this.scale.width, this.scale.height);
  }

  press(e) { if (e && e.target && e.target.tagName === 'BUTTON') return; if (!ui.blocked() && this.action && this.action[0]) this.action[0].run(); }

  // Offer up to two buttons at the bottom of the screen. Pass null to clear.
  offer(list) {
    const sig = list ? list.map(a => a.label).join('|') : '';
    this.action = list;
    if (sig !== this.sig) { this.sig = sig; ui.actions(list); }
  }

  card(id) { return ui.card(id); }

  near(o, r = 70) { return Phaser.Math.Distance.Between(this.bee.x, this.bee.y, o.x, o.y) < r; }

  glide(dt) {
    const d = this.steer(this.bee);
    this.bee.x = Phaser.Math.Clamp(this.bee.x + d.x * this.speed * dt, 40, this.world.w - 40);
    this.bee.y = Phaser.Math.Clamp(this.bee.y + d.y * this.speed * dt, 40, this.world.h - 40);
    if (d.x || d.y) this.bee.rotation = Phaser.Math.Angle.RotateTo(this.bee.rotation, Math.atan2(d.y, d.x), 12 * dt);
  }

  update(time, delta) {
    if (this.over || ui.blocked()) return;
    const dt = Math.min(delta, 50) / 1000;
    this.t += dt;
    this.glide(dt);
    const f = Math.floor(time / 70) % 2;
    this.bee.setTexture((this.pollen ? 'beeP' : 'bee') + (still ? 0 : f));
    this.tick(dt);
  }

  marker(x, y) {
    const m = this.add.image(x, y, 'ring').setDepth(5);
    if (!still) this.tweens.add({ targets: m, angle: 360, duration: 6000, repeat: -1 });
    return m;
  }

  pop(x, y, text, color = '#ffffff') {
    // Keep messages on screen, clear of the header.
    const v = this.cameras.main.worldView;
    if (v.width) { x = Phaser.Math.Clamp(x, v.x + 200, v.right - 200); y = Phaser.Math.Clamp(y, v.y + 230, v.bottom - 90); }
    const t = this.add.text(x, y, text, { fontFamily: 'Geist, sans-serif', fontSize: `${Math.round(24 / this.cameras.main.zoom)}px`, fontStyle: '600', color, stroke: '#17160f', strokeThickness: 5, align: 'center', wordWrap: { width: 380 / this.cameras.main.zoom } }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 50, alpha: { from: 1, to: 0 }, ease: 'Cubic.easeIn', duration: 1500, onComplete: () => t.destroy() });
  }

  finish(n, flags, notes) {
    if (this.over) return;
    this.over = true; this.offer(null); sfx.win();
    ui.results(n, flags, notes);
  }
}
