// Junkyard Jam: boot, asset loading, the fixed-step loop and the frame counter.
//
// Views (query string): ?view=look (the default) plays: the look scene with the live rider (src/game.js).
// Adding &cam=<name> shows a fixed camera instead (src/render/shotCams.js). ?view=grey is the step 2 grey-box
// park, ?view=map the top-down map and ?view=rider the rider contact sheet. M toggles the map overlay in any view.
import * as THREE from 'three';
import { SIM, PALETTE, CAMERA } from './config.js';
import { createFixedStep } from './sim/loop.js';
import { resolveShotCam } from './render/shotCams.js';
import { createMapOverlay, MAP_W, MAP_H, drawParkMap } from './debug/mapView.js';

const canvas = document.getElementById('game');
const fpsEl = document.getElementById('fps');
const params = new URLSearchParams(location.search);
const view = params.get('view') || 'look';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.skyMid);
const camera = new THREE.PerspectiveCamera(CAMERA.FOV_LANDSCAPE, 1, CAMERA.NEAR, CAMERA.FAR);
let shotFov = null;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = shotFov || (w >= h ? CAMERA.FOV_LANDSCAPE : CAMERA.FOV_PORTRAIT);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function placeCamera(name) {
  const c = resolveShotCam(name);
  camera.position.fromArray(c.pos);
  camera.lookAt(new THREE.Vector3().fromArray(c.look));
  shotFov = c.fov;
  resize();
  return c;
}

async function buildView() {
  if (view === 'rider') {
    const { buildRiderSheet } = await import('./debug/riderSheet.js');
    sheet = buildRiderSheet(scene, params);
    return {};
  }
  if (view === 'map') {
    canvas.style.display = 'none';
    fpsEl.style.display = 'none';
    const c = document.createElement('canvas');
    c.width = MAP_W; c.height = MAP_H;
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#fff;';
    document.body.appendChild(c);
    drawParkMap(c.getContext('2d'));
    return { static: true };
  }
  const play = view === 'look' && !params.has('cam');
  const cam = placeCamera(params.get('cam') || 'start');
  if (play) {
    const { buildLookScene } = await import('./render/lookScene.js');
    await buildLookScene(scene, renderer, camera, { ...cam, rider: null });
    const { createGame } = await import('./game.js');
    game = createGame({ scene, camera, canvas, params, renderer });
    window.__game = game;
  } else if (view === 'grey') {
    const { buildGreyScene } = await import('./debug/greyScene.js');
    buildGreyScene(scene, cam);
  } else if (view === 'look') {
    const { buildLookScene } = await import('./render/lookScene.js');
    await buildLookScene(scene, renderer, camera, cam);
  }
  return {};
}

let simTime = 0, game = null, sheet = null;
const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => { simTime += dt; } });
const mapOverlay = createMapOverlay();
window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') mapOverlay.toggle(); });

let last = performance.now(), frames = 0, fpsT = 0, fps = 0, rendered = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  loop.advance(dt);
  if (game) game.frame(dt, window.innerHeight > window.innerWidth);
  scene.userData.update?.(dt, simTime, camera);
  if (sheet) sheet.render(renderer); else renderer.render(scene, camera);
  rendered++;
  const info = renderer.info.render;
  frames++; fpsT += dt;
  if (fpsT >= 0.5) {
    fps = frames / fpsT; frames = 0; fpsT = 0;
    fpsEl.textContent = `${fps.toFixed(0)} fps  ${info.calls} dc  ${(info.triangles / 1000).toFixed(0)}k tri`;
  }
  window.__jj = { fps, simTime, steps: loop.steps, calls: info.calls, triangles: info.triangles };
  if (game) {
    const r = game.rider;
    window.__jj.rider = { mode: r.mode, x: r.x, y: r.y, z: r.z, speed: r.speedNow, time: r.time, stats: r.stats };
  }
  if (rendered === 3) {
    window.__shotStats = { calls: info.calls, triangles: info.triangles, pixelRatio: renderer.getPixelRatio() };
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

resize();
buildView().then((r) => {
  if (r.static) { window.__shotReady = true; return; }
  requestAnimationFrame(frame);
}).catch((e) => { console.error(e); fpsEl.textContent = String(e); });

// Vendored-code check (?vendor=1): decode the embedded board clip pack through the copied modules.
if (params.has('vendor')) {
  import('./debug/vendorCheck.js').then((m) => m.vendorCheck(scene)).then((r) => { window.__vendor = r; });
}
window.__scene = scene;
window.__ready = true;
