// One movement vector from touch, mouse or keyboard. Hold or drag to fly towards the finger.
export function makeControls(scene) {
  const keys = scene.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false);
  return function direction(bee) {
    let x = (keys.D.isDown || keys.RIGHT.isDown ? 1 : 0) - (keys.A.isDown || keys.LEFT.isDown ? 1 : 0);
    let y = (keys.S.isDown || keys.DOWN.isDown ? 1 : 0) - (keys.W.isDown || keys.UP.isDown ? 1 : 0);
    if (x || y) { const d = Math.hypot(x, y); return { x: x / d, y: y / d }; }
    const p = scene.input.activePointer;
    if (p.isDown) {
      const w = p.positionToCamera(scene.cameras.main);
      const dx = w.x - bee.x, dy = w.y - bee.y, d = Math.hypot(dx, dy);
      if (d > 12) { const k = Math.min(1, d / 90); return { x: dx / d * k, y: dy / d * k }; }
    }
    return { x: 0, y: 0 };
  };
}
