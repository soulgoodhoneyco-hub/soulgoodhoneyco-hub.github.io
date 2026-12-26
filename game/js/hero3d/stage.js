// The title screen's live 3D Guardian, drawn with three.js: real lights, reflections and shadows. Drag to turn it, tap for a punch.
import * as THREE from '../../vendor/three.min.js';
import * as K from './kit.js';
import { makeGuardian } from './guardian.js';

export async function showGuardian(screen, ground) { // ground: how far down the screen the game's floor is, from 0 to 1
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); // throws where there is no WebGL2
  await K.loadModel();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60), G = makeGuardian(); scene.add(G.root);
  // something for the glass and gold to reflect: a blue sky, a green ground and a bright sun
  const room = new THREE.Scene(), ball = new THREE.SphereGeometry(10, 32, 16), col = [], c = new THREE.Color(), p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; c.set(y > 0 ? 0xdcecff : 0x5f7a32).lerp(new THREE.Color(y > 0 ? 0x3f86d8 : 0x2c3d18), Math.abs(y)); col.push(c.r, c.g, c.b); }
  ball.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); room.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7) })); lamp.position.set(-5, 6, 5); room.add(lamp);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(room, 0.04).texture; scene.environmentIntensity = 0.85; pmrem.dispose();
  const sun = new THREE.DirectionalLight(0xfff4e4, 2.8); sun.position.set(-4, 7, 6); sun.castShadow = true; sun.shadow.mapSize.setScalar(1024); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -2, near: 1, far: 20 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xdfeaff, 1.8); rim.position.set(4, 3, -6); scene.add(sun, rim, new THREE.HemisphereLight(0xdde8f4, 0x6f7a48, 0.6));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.4 })); floor.receiveShadow = true; scene.add(floor);
  G.root.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  for (let i = 0; i < 30; i++) G.animate(1 / 60, i / 60, {}); G.root.updateMatrixWorld(true); const box = new THREE.Box3(), part = new THREE.Box3(); G.root.traverseVisible(o => { if (!o.isMesh) return; const g = o.isSkinnedMesh ? o : o.geometry; g.computeBoundingBox(); box.union(part.copy(g.boundingBox).applyMatrix4(o.matrixWorld)); }); /* each shape by itself: the unlit boosters must not count */ floor.position.y = box.min.y + 0.01; const tall = box.max.y - box.min.y;
  await renderer.compileAsync(scene, camera);

  const cv = renderer.domElement; cv.id = 'hero3d'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'The Mecha Guardian. Drag to turn, tap to punch.'); screen.prepend(cv);
  let yaw = -0.35, drag = null, punch = 0, combo = 0, wave = 2.6, t = 0, last = 0, moved = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cv.addEventListener('pointerdown', e => { drag = e.clientX; moved = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (drag === null) return; const d = e.clientX - drag; drag = e.clientX; moved += Math.abs(d); yaw += d * 0.012; });
  cv.addEventListener('pointerup', () => { if (drag !== null && moved < 8 && !punch) { punch = 0.001; combo = (combo + 1) % 3; } drag = null; }); cv.addEventListener('pointercancel', () => { drag = null; });
  const size = () => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h;
    const feet = Math.max(0.6, Math.min(0.95, (ground() * screen.clientHeight - cv.offsetTop) / h)), seen = Math.max(tall / (feet - 0.09), 2.3 / camera.aspect), far = seen / 2 / Math.tan(camera.fov * Math.PI / 360), mid = floor.position.y + (feet - 0.5) * seen; // head just below the top, feet on the floor
    camera.position.set(0, mid + far * 0.07, far); camera.lookAt(0, mid, 0); camera.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(cv); size();
  const frame = now => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    if (screen.hidden || document.hidden || !cv.clientWidth) return; t += dt; K.U.time.value = t; wave -= dt; if (punch) { punch += dt / 0.34; if (punch >= 1) punch = 0; }
    G.animate(dt, t, { punch, fist: combo === 1 ? -1 : 1, combo, wave: wave > 0 }); G.root.rotation.y = yaw + (calm ? 0 : Math.sin(t * 0.5) * 0.28); renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(frame);
  cv.addEventListener('webglcontextlost', () => { renderer.setAnimationLoop(null); cv.remove(); });
  return { canvas: cv, get ready() { return cv.isConnected; } };
}
