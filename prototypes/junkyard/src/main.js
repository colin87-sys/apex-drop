// Junkyard Jam: boot, asset loading, the fixed-step loop and the frame counter.
import * as THREE from 'three';
import { SIM, PALETTE } from './config.js';
import { createFixedStep } from './sim/loop.js';

const canvas = document.getElementById('game');
const fpsEl = document.getElementById('fps');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.skyMid);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 2600);
camera.position.set(0, 2.3, 5.2);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let simTime = 0;
const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => { simTime += dt; } });

let last = performance.now(), frames = 0, fpsT = 0, fps = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  loop.advance(dt);
  renderer.render(scene, camera);
  frames++; fpsT += dt;
  if (fpsT >= 0.5) {
    fps = frames / fpsT; frames = 0; fpsT = 0;
    fpsEl.textContent = `${fps.toFixed(0)} fps  ${renderer.info.render.calls} dc`;
  }
  window.__jj = { fps, simTime, steps: loop.steps, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Vendored-code check (?vendor=1): load the board clip pack and the board rig through the copied modules.
if (params.has('vendor')) {
  import('./debug/vendorCheck.js').then((m) => m.vendorCheck(scene)).then((r) => { window.__vendor = r; });
}
window.__ready = true;
