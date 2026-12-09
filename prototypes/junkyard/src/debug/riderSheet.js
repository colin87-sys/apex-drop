// The rider contact sheet (?view=rider): twelve poses from the real animator, fed made-up rider states, on a
// flat snow floor in a 4 x 3 grid, each cell with its own three-quarter camera. Used to judge proportions,
// colour and silhouette. &cam=chase shows every cell from behind at the chase camera's distance instead.
import * as THREE from 'three';
import { createRiderView } from '../render/riderView.js';
import { createRiderAnim } from '../render/riderAnim.js';
import { createCarveLean } from '../render/carveLean.js';
import { buildRiderGeometry } from '../render/riderModel.js';
import { PALETTE } from '../config.js';
import { SHARED } from '../render/shaderLib.js';
import { loadRigged } from '../render/riggedRider.js';
import { createPoseAnim } from '../render/poseAnim/index.js';
import { POSEANIM } from '../config.js';

const BASE = { mode: 'RIDE', speed: 12, steer: 0, switch: false, grind: null, zone: false, press: false, airLeft: 0, paused: false };
const TRICK0 = { yaw: 0, pitch: 0, tilt: 0, shifty: 0, grab: null, grabBlend: 0, grabT: 0, active: null, sign: 0 };

/** The twelve cells: a label, how long to run the animator, the state, and the view's trick rotation. */
const CELLS = [
  { label: 'ride', s: {} },
  { label: 'carve toe', s: { steer: 0.8 } },
  { label: 'carve heel', s: { steer: -0.8 } },
  { label: 'pop', s: { mode: 'AIR' }, ev: { type: 'takeoff', kind: 'pop' }, t: 0.14 },
  { label: 'spin', s: { mode: 'AIR' }, trick: { active: 'spin', sign: -1, spin: -4.0 }, view: { yaw: 1.1 } },
  { label: 'flip', s: { mode: 'AIR' }, trick: { active: 'flip', sign: -1 }, view: { pitch: -0.9 } },
  { label: 'indy', s: { mode: 'AIR' }, trick: { grab: 'indy', grabBlend: 1 } },
  { label: 'method', s: { mode: 'AIR' }, trick: { grab: 'method', grabBlend: 1 } },
  { label: 'tail', s: { mode: 'AIR' }, trick: { grab: 'tail', grabBlend: 1 } },
  { label: 'mute', s: { mode: 'AIR' }, trick: { grab: 'mute', grabBlend: 1 } },
  { label: 'stalefish', s: { mode: 'AIR' }, trick: { grab: 'stalefish', grabBlend: 1 } },
  { label: 'boardslide', s: { mode: 'GRIND', grind: { kind: 'rail', style: 'boardslide' } } },
];
// &set=moves: the six moves the video retarget pass judges (riding, pop, spin, landing, rail, wall), two frames each
const MOVES = [
  { label: 'riding', s: {}, t: 1.0 },
  { label: 'riding, carve', s: { steer: 0.7, speed: 14 }, t: 1.3 },
  { label: 'pop: load', s: {}, ev: { type: 'takeoff', kind: 'pop' }, t: 0.06 },
  { label: 'pop: extend', s: { mode: 'AIR' }, ev: { type: 'takeoff', kind: 'pop' }, t: 0.2 },
  { label: 'spin: wind', s: { mode: 'AIR' }, trick: { active: 'spin', sign: -1, spin: -6.0 }, view: { yaw: 0.6 }, t: 0.25 },
  { label: 'spin: mid', s: { mode: 'AIR' }, trick: { active: 'spin', sign: -1, spin: -6.0 }, view: { yaw: 2.4 }, t: 0.6 },
  { label: 'landing: impact', s: {}, pre: { mode: 'AIR' }, ev: { type: 'land', grade: 'CLEAN', drop: 2 }, t: 0.08 },
  { label: 'landing: absorb', s: {}, pre: { mode: 'AIR' }, ev: { type: 'land', grade: 'CLEAN', drop: 2 }, t: 0.3 },
  { label: 'rail 50-50', s: { mode: 'GRIND', grind: { kind: 'rail', style: '5050' } }, t: 1.0 },
  { label: 'rail boardslide', s: { mode: 'GRIND', grind: { kind: 'rail', style: 'boardslide' } }, t: 1.0 },
  { label: 'wall ride', s: { mode: 'GRIND', grind: { kind: 'rail', style: '5050', shape: 'wall' } }, t: 1.0 },
  { label: 'wall ride: exit', s: { mode: 'AIR' }, pre: { mode: 'GRIND', grind: { kind: 'rail', style: '5050', shape: 'wall' } }, ev: { type: 'grind-end', how: 'end' }, t: 0.25 },
];

// &set=rails: the nine rail stances of the pad (src/sim/jib.js STANCES), and the wall ride
const RAILS = ['5050', 'boardslide', 'lipslide', 'nosepress', 'tailpress', 'noseslide', 'tailslide', 'noseblunt', 'bluntslide'].map((style) => (
  { label: `rail ${style}`, s: { mode: 'GRIND', grind: { kind: 'rail', style } }, t: 1.0 }));

// &set=knock (collisions stage C8): the knockback from the impact to the ridden-out stand-up (a 0.45 s knock: the
// sim's knock-exit at KX), and the lighter hits for scale. `then` is a second event at its time.
const KX = 0.45, KNOCK = { type: 'smack', knockback: true }, EXIT = { at: KX, ev: { type: 'knock-exit' } };
const KNOCKS = [
  { label: 'riding (for scale)', s: {}, t: 1.0 },
  { label: 'knockback: impact 0.05 s', s: {}, ev: KNOCK, t: 0.05 },
  { label: 'knockback: thrown back 0.12 s', s: {}, ev: KNOCK, t: 0.12 },
  { label: 'knockback: slide 0.3 s', s: {}, ev: KNOCK, t: 0.3 },
  { label: 'knockback: low ride 0.45 s', s: {}, ev: KNOCK, t: 0.45 },
  { label: 'stand-up +0.15 s', s: {}, ev: KNOCK, then: EXIT, t: KX + 0.15 },
  { label: 'stand-up +0.35 s', s: {}, ev: KNOCK, then: EXIT, t: KX + 0.35 },
  { label: 'ridden out +0.9 s', s: {}, ev: KNOCK, then: EXIT, t: KX + 0.9 },
  { label: 'smack 0.2 s', s: {}, ev: { type: 'smack' }, t: 0.2 },
  { label: 'bump 0.1 s', s: {}, ev: { type: 'wall', sev: 'bump' }, t: 0.1 },
  { label: 'clip (flinch) 0.08 s', s: {}, ev: { type: 'wall', sev: 'clip' }, t: 0.08 },
];

// &set=crouch (head fix): the head through the crouches on the game's own pose animator (poseAnim), from behind with
// &cam=chase; &head=0 shows the typed head on the chest (before the head look)
const CROUCH = [
  { label: 'ride', s: {}, t: 1.2 },
  { label: 'crouch (duck)', s: { duck: true }, t: 1.2 },
  { label: 'crouch, half pull', s: { pull: 0.5 }, t: 1.2 },
  { label: 'gold zone crouch', s: { zone: true }, t: 1.2 },
  { label: 'carve toe', s: { steer: 0.8 }, t: 1.2 },
  { label: 'carve heel', s: { steer: -0.8 }, t: 1.2 },
  { label: 'landing absorb', s: {}, pre: { mode: 'AIR' }, ev: { type: 'land', grade: 'CLEAN', drop: 2 }, t: 0.15 },
  { label: 'landing deep', s: {}, pre: { mode: 'AIR' }, ev: { type: 'land', grade: 'STOMP', drop: 3 }, t: 0.12 },
  { label: 'air', s: { mode: 'AIR', airLeft: 1.2 }, ev: { type: 'takeoff', kind: 'pop' }, t: 0.5 },
  { label: 'indy', s: { mode: 'AIR', airLeft: 1.2 }, trick: { grab: 'indy', grabBlend: 1 } },
  { label: 'rail 50-50', s: { mode: 'GRIND', grind: { kind: 'rail', style: '5050' } }, t: 1.0 },
  { label: 'rail boardslide', s: { mode: 'GRIND', grind: { kind: 'rail', style: 'boardslide' } }, t: 1.0 },
];

export function buildRiderSheet(scene, params) {
  if (params.get('set') === 'strip') return buildStrip(scene);
  const chase = params.get('cam') === 'chase', face = params.get('cam') === 'face', back = params.get('cam') === 'back', heel = params.get('cam') === 'heel';
  scene.background = new THREE.Color(PALETTE.skyMid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: PALETTE.snowSun }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const { geometry } = buildRiderGeometry();
  const poseSet = params.get('set') === 'crouch';
  if (params.get('head') === '0') POSEANIM.HEAD_LOOK = false;
  const list = poseSet ? CROUCH : params.get('set') === 'moves' ? MOVES : params.get('set') === 'rails' ? RAILS : params.get('set') === 'knock' ? KNOCKS : CELLS;
  const cells = list.map((c, i) => {
    const x = (i % 4) * 40, z = Math.floor(i / 4) * 40;
    const view = createRiderView(scene, { geometry });
    const anim = poseSet ? createPoseAnim() : createRiderAnim();
    const dt = 1 / 60;
    const total = c.t ?? 1.2;
    let yaw = 0;
    // the drawn carve (carveLean.js) as riderFrame runs it: the view's roll and the animator's counter-lean
    const carve = createCarveLean();
    const run = (s) => anim.update(dt, { ...s, carve: carve.update(dt, s) });
    // a second of the state before (a landing comes out of the air), so the blend weights are where they would be
    if (c.pre) for (let t = 0; t < 1; t += dt) run({ ...BASE, ...c.pre, trick: { ...TRICK0 } });
    for (let t = 0; t < total; t += dt) {
      if (c.ev && t === 0) anim.event(c.ev);
      if (c.then && t < c.then.at && t + dt >= c.then.at) anim.event(c.then.ev);
      const tr = { ...TRICK0, ...(c.trick || {}) };
      if (tr.spin) { yaw += tr.spin * dt; tr.yaw = yaw; }
      if (tr.grab) tr.grabT = t;
      run({ ...BASE, ...c.s, trick: tr });
    }
    view.applyPose(anim.pose);
    view.update({ x, y: 0, z, yaw: 0, roll: carve.out.roll, trick: { ...TRICK0, ...(c.view || {}) }, switch: false, speed: 0, ground: { y: 0 } }, 0);
    const cam = new THREE.PerspectiveCamera(chase ? 50 : 30, 1, 0.1, 100);
    // three-quarter front on the toe side (the rider faces +X in the park's axes, the board runs down the hill)
    if (face) { cam.fov = 18; cam.position.set(x + 2.2, 1.6, -(z + 1.2)); cam.lookAt(x, 1.2, -z); }
    else if (heel) { cam.fov = 24; cam.position.set(x - 3.4, 1.5, -z); cam.lookAt(x, 0.95, -z); } // (the rider's back: from the heel side)
    else if (back) { cam.fov = 26; cam.position.set(x - 0.6, 1.9, -(z - 3.6)); cam.lookAt(x, 0.95, -z); } // (close behind and a little to the heel side, the chase camera's line)
    else if (chase) { cam.position.set(x, 2.3, -(z - 5.2)); cam.lookAt(x, 0.9, -(z + 1)); }
    else { cam.position.set(x + 3.6, 1.7, -(z - 2.2)); cam.lookAt(x, 0.72, -z); }
    return { ...c, cam, view };
  });
  // labels
  const grid = document.createElement('div');
  grid.style.cssText = 'position:fixed;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,1fr);pointer-events:none;font:600 12px system-ui;color:#24324a;';
  for (const c of cells) { const d = document.createElement('div'); d.textContent = c.label; d.style.cssText = 'padding:6px 8px;border:1px solid rgba(36,50,74,0.15);'; grid.appendChild(d); }
  document.body.appendChild(grid);
  const size = new THREE.Vector2();
  let frames = 0;
  // &rigged=<rider id>: every cell as that rider's rigged model (src/render/riggedRider.js) on the same poses
  const rid = params.get('rigged');
  if (rid) {
    window.__sheetRigged = false;
    Promise.all(cells.map((c) => loadRigged(`assets/riders/${rid}_rigged.glb`).then((g) => c.view.setRigged(g))))
      .then(() => { frames = 0; window.__sheetRigged = true; }, (e) => { console.error('rigged sheet', e); window.__sheetRigged = 'failed'; });
  }
  return {
    // a still picture: draw a few frames (shaders compile on the first), then leave the canvas alone
    render(renderer) {
      if (frames++ > 3) return;
      renderer.getSize(size);
      const w = size.x / 4, h = size.y / 3;
      renderer.setScissorTest(true);
      cells.forEach((c, i) => {
        const x = (i % 4) * w, y = size.y - (Math.floor(i / 4) + 1) * h;
        renderer.setViewport(x, y, w, h);
        renderer.setScissor(x, y, w, h);
        SHARED.uResolution.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
        SHARED.uPixelRatio.value = renderer.getPixelRatio();
        c.cam.aspect = w / h;
        c.cam.updateProjectionMatrix();
        renderer.render(scene, c.cam);
      });
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
    },
  };
}

// &set=strip (tools/rider-jank.mjs --strip): frames from the jank harness, pushed with window.__strip({ cols, cell,
// frames }), each drawn as the game draws it (the view's transform chain, the chase camera's pose and lens) and
// cropped on the rider: a cell is the camera's picture at `zoom` (default 3, rider-jank.mjs passes 1.6: the whole rider, legs and board in frame) times a phone's CSS size, cell x cell pixels around the hips.
function buildStrip(scene) {
  scene.background = new THREE.Color(PALETTE.skyMid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: PALETTE.snowSun }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const view = createRiderView(scene, { shadowKind: 'ellipse' });
  const POSE_LAYOUT = createRiderAnim().pose.L;
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  let job = null;
  window.__strip = (j) => { job = j; window.__stripDone = false; };
  const size = new THREE.Vector2();
  return {
    render(renderer) {
      if (!job) return;
      const { cols, cell, frames, zoom = 3 } = job;
      job = null;
      renderer.getSize(size);
      const pr = renderer.getPixelRatio();
      renderer.setScissorTest(true);
      frames.forEach((f, i) => {
        const x = (i % cols) * cell, y = size.y - (Math.floor(i / cols) + 1) * cell;
        renderer.setViewport(x, y, cell, cell);
        renderer.setScissor(x, y, cell, cell);
        SHARED.uResolution.value.set(cell * pr, cell * pr);
        SHARED.uPixelRatio.value = pr;
        const v = f.view;
        view.applyPose({ q: f.q, t: v.t, L: POSE_LAYOUT });
        view.update({ ...v, speed: 14, ground: { y: f.ground } }, 1 / 60);
        floor.position.set(v.x, f.ground, -v.z);
        const c = f.cam, k = zoom;
        cam.position.fromArray(c.pos); cam.quaternion.fromArray(c.quat);
        cam.fov = c.fov; cam.aspect = c.aspect;
        cam.setViewOffset(c.W * k, c.H * k, c.hips[0] * k - cell / 2, c.hips[1] * k - cell / 2 + (zoom < 3 ? 0.14 * cell : 0), cell, cell);
        cam.updateMatrixWorld();
        renderer.render(scene, cam);
      });
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, size.x, size.y);
      window.__stripDone = true;
    },
  };
}
