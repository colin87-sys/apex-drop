// Feel pass R2 (fun-research/FEEL_PASS_PLAN.md R2), port of feel-pass-tools/railcam.mjs: for every rail, a centred
// approach from 30 m back in line with its first point (no input), the real chase camera fed the game's view object
// (with the rail ahead, src/sim/railAhead.js), and whether the rail's first 3 m are on screen, clear of the rider's
// figure and of the ground, at 2.0, 1.5, 1.0 and 0.5 s before the lock. A rail counts as seen when 2 of its 3 points
// (0, 1.5 and 3 m) are. Left out of the share: approaches with no sample that long before the lock ('na': the 30 m
// start is nearer in time) and rails whose first point is under the ground the camera clips against ('buried': a
// Glacier rail inside a pipe or under the heightfield; no camera shows it).
//   node tools/rail-camera.mjs            (JJ_MAP=glacier for Glacier)
import * as THREE from 'three';
import { createRider, MODE } from '../src/sim/rider.js';
import { createChaseCamera } from '../src/render/camera.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';
import { railAhead } from '../src/sim/railAhead.js';
import { CAMERA } from '../src/config.js';
import * as T from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';

const DT = 1 / 120;
export const TS = [2.0, 1.5, 1.0, 0.5];
const RA = () => CAMERA.RAIL_APPROACH?.TIME ?? 2;
/** The view object as game.js builds it (heading: the travel; the rail ahead for the rail approach). */
export const viewOf = (r) => ({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading, speedNow: r.speedNow ?? r.speed, railAhead: railAhead(r, RA()) });

export function railCamera({ portrait }) {
  const W = portrait ? 390 : 844, H = portrait ? 844 : 390;
  const rows = [];
  const p = new THREE.Vector3(), f1 = new THREE.Vector3(), f2 = new THREE.Vector3();
  for (const q of RAILS_Q) {
    const a = railAt(q, 0), th = Math.hypot(a.tx, a.tz), ux = a.tx / th, uz = a.tz / th, back = 30;
    const sx = a.x - ux * back, sz = a.z - uz * back;
    let r;
    try { r = createRider({ spawn: { x: sx, z: sz, y: T.groundAt(sx, sz), heading: Math.atan2(ux, uz) } }); } catch { continue; }
    const cam = new THREE.PerspectiveCamera(portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE, W / H, CAMERA.NEAR, CAMERA.FAR);
    const chase = createChaseCamera(cam);
    chase.reset(viewOf(r));
    const hist = [];
    let t = 0, n = 0, lockT = null, got = null;
    while (t < 6 && lockT === null) {
      r.step(DT, {}); t += DT; n++;
      for (const ev of r.events.splice(0)) if (ev.type === 'land') chase.onLand(ev.drop || 0);
      if (r.mode === MODE.GRIND && r.grind?.q) { lockT = t; got = r.grind.q.id; break; }
      if ((r.x - a.x) * ux + (r.z - a.z) * uz > 1.5 && r.mode !== MODE.AIR) { lockT = t; break; }
      if (n % 2) continue;
      chase.update(viewOf(r), 1 / 60, { portrait }); cam.updateMatrixWorld();
      let vis = 0, hid = '';
      for (const s of [0, 1.5, 3]) {
        const b = railAt(q, Math.min(s, q.length)), bx = b.x, by = b.y, bz = b.z;
        p.set(bx, by, -bz).project(cam);
        const on = p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95;
        // behind the rider's figure: its box 0.7 m wide, 1.75 m tall
        f1.set(r.x, r.y, -r.z).project(cam); f2.set(r.x, r.y + 1.75, -r.z).project(cam);
        const halfW = Math.abs(f2.y - f1.y) * (0.35 / 1.75) * (H / W);
        const behind = Math.abs(p.x - f1.x) < halfW && p.y > Math.min(f1.y, f2.y) && p.y < Math.max(f1.y, f2.y);
        // the ground between the camera and the point
        let blocked = false;
        const cx = cam.position.x, cy = cam.position.y, cz = -cam.position.z, d = Math.hypot(bx - cx, by - cy, bz - cz);
        for (let k = 1; k < d - 0.5; k += 1) { const u = k / d; if (T.groundAt(cx + (bx - cx) * u, cz + (bz - cz) * u) > cy + (by - cy) * u + 0.05) { blocked = true; break; } }
        if (on && !behind && !blocked) vis++; else hid = !on ? 'off' : behind ? 'rider' : 'ground';
      }
      hist.push({ t, vis, hid });
    }
    const row = { id: q.id, locked: got === q.id, got, buried: a.y < T.groundAt(a.x, a.z) - 0.3 };
    for (const ts of TS) { const h = hist.filter((x) => x.t <= lockT - ts).pop(); row[ts] = h ? (h.vis >= 2 ? 'ok' : h.hid || 'part') : 'na'; }
    rows.push(row);
  }
  const lk = rows.filter((x) => x.locked);
  const seen = Object.fromEntries(TS.map((ts) => [ts, lk.filter((x) => x[ts] === 'ok').length]));
  const counted = Object.fromEntries(TS.map((ts) => [ts, lk.filter((x) => !x.buried && x[ts] !== 'na').length]));
  const share = Object.fromEntries(TS.map((ts) => [ts, lk.filter((x) => !x.buried && x[ts] === 'ok').length / Math.max(1, counted[ts])]));
  const why = Object.fromEntries(TS.map((ts) => { const c = {}; lk.forEach((x) => { c[x[ts]] = (c[x[ts]] || 0) + 1; }); return [ts, c]; }));
  return { map: L.MAP_ID, portrait, rails: rows.length, locked: lk.length, seen, counted, share, why, rows };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--json')) {
    process.stdout.write(JSON.stringify([true, false].map((portrait) => { const { rows, ...o } = railCamera({ portrait }); return o; })));
    process.exit(0);
  }
  for (const portrait of [true, false]) {
    const o = railCamera({ portrait });
    console.log(`${o.map} ${portrait ? 'portrait 390x844' : 'landscape 844x390'}: ${o.rails} rails, ${o.locked} lock their own`);
    for (const ts of TS) console.log(`  ${ts} s before: seen ${o.seen[ts]} of ${o.locked} (${Math.round((100 * o.seen[ts]) / o.locked)}%); counted ${Math.round(100 * o.share[ts])}% of ${o.counted[ts]}  ${JSON.stringify(o.why[ts])}`);
  }
}
