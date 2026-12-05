// How much the chase camera shows, portrait against landscape, over one autopilot lap of the Garden's centre line
// on a 390 x 844 phone. For each orientation: the lens (vertical and horizontal degrees), the width of snow
// visible across the screen at the rider and 20 m past the rider, and a standing 1.7 m figure as a share of the
// screen height and in CSS px. Run: node tools/camera-view.mjs
import * as THREE from 'three';
import { createAutopilot } from '../src/sim/autopilot.js';
import { createChaseCamera } from '../src/render/camera.js';
import { gardenRider, LAP } from '../tests/garden.mjs';
import { CAMERA } from '../src/config.js';

const DT = 1 / 120;
const view = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };

export function measure(portrait) {
  const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
  const r = gardenRider();
  const ap = createAutopilot({ line: LAP.centre, railPops: true, tricks: true });
  const cam = new THREE.PerspectiveCamera(portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
  const chase = createChaseCamera(cam);
  chase.reset(view(r));
  const S = { ride: { stand: [], wNear: [], wFar: [], v: [], h: [] }, air: { stand: [], wNear: [], wFar: [], v: [], h: [] } };
  const fwd = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let t = 0;
  while (t < 70 && r.stats.laps < 1) {
    r.step(DT, ap.input(r)); t += DT;
    for (const e of r.events.splice(0)) if (e.type === 'land') chase.onLand(e.drop || 0);
    if (Math.round(t / DT) % 2) continue;
    chase.update(view(r), 1 / 60, { portrait });
    if (r.mode === 'GRIND') continue;
    cam.updateMatrixWorld();
    const k = r.mode === 'AIR' ? S.air : S.ride;
    a.set(r.x, r.y, -r.z).project(cam); b.set(r.x, r.y + 1.7, -r.z).project(cam);
    k.stand.push(Math.abs(a.y - b.y) / 2);
    cam.getWorldDirection(fwd);
    const depth = a.set(r.x, r.y, -r.z).sub(cam.position).dot(fwd);
    const tH = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
    k.wNear.push(2 * depth * tH); k.wFar.push(2 * (depth + 20) * tH);
    k.v.push(cam.fov); k.h.push((2 * Math.atan(tH) * 180) / Math.PI);
  }
  const out = {};
  for (const m of ['ride', 'air']) {
    const k = S[m];
    out[m] = { vfov: med(k.v), hfov: med(k.h), wNear: med(k.wNear), wFar: med(k.wFar), stand: med(k.stand) * 100, standMin: Math.min(...k.stand) * 100, px: med(k.stand) * H };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('| screen | pose | lens v / h (deg) | width at rider (m) | width 20 m on (m) | figure, median (% height; px) | figure, min (%) |');
  console.log('|---|---|---|---|---|---|---|');
  for (const portrait of [false, true]) {
    const o = measure(portrait);
    for (const m of ['ride', 'air']) {
      const x = o[m];
      console.log(`| ${portrait ? 'portrait 390x844' : 'landscape 844x390'} | ${m} | ${x.vfov.toFixed(0)} / ${x.hfov.toFixed(0)} | ${x.wNear.toFixed(1)} | ${x.wFar.toFixed(1)} | ${x.stand.toFixed(1)}; ${x.px.toFixed(0)} | ${x.standMin.toFixed(1)} |`);
    }
  }
}
