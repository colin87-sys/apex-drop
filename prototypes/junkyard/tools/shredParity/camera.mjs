// Shredders parity C1: our chase camera on the Peak Park top line (the line bot), against the developer ghost's camera (tests/shredParity/data/ghostPeak.json,
// tools/shredParity/ghost_fixture.py). Same reductions as the ghost's: relative to the board's controller (0.95 m over the snow), riding frames over 4 m/s
// real, distance by speed band, the distance behind along the travel, the height over the rider, and the yaw lag (the delay that best lines the camera's
// heading up with the travel's). Render time is real time: each 1/60 s frame advances the simulation WORLD_RATE / 60 s.
import * as THREE from 'three';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const { createChaseCamera } = await import('../../src/render/camera.js');
const C = await import('../../src/config.js');
const { ADAPT } = await import('../../src/park/layout/threelines/index.js');
const SF = ADAPT.SPEED_FACTOR, DT = 1 / 120, FR = 1 / 60, CTRL = 0.95;
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };

export function cameraOnLine({ portrait = false, secs = 50 } = {}) {
  const sp = L.SPAWNS.find((q) => q.line === 'peak');
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line: 'peak' });
  const cam = new THREE.PerspectiveCamera(60, portrait ? 390 / 844 : 16 / 9, 0.1, 5000);
  const chase = createChaseCamera(cam);
  const view = (q) => ({ ...q, heading: q.mode === 'AIR' ? Math.atan2(q.vx, q.vz) : q.heading });
  chase.reset(view(r));
  const rows = [], air = [], trav = [], camH = [], ts = [];
  let simAcc = 0, t = 0;
  const fwd = new THREE.Vector3();
  while (t < secs) {
    simAcc += FR * C.SIM.WORLD_RATE;
    while (simAcc >= DT) { r.step(DT, ap.input(r)); simAcc -= DT; for (const e of r.events.splice(0)) if (e.type === 'land') chase.onLand(0, { portrait }); }
    chase.update(view(r), FR, { portrait }); t += FR;
    const px = cam.position.x, py = cam.position.y, pz = -cam.position.z; // park axes (x, up, z)
    const hd = r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading, hx = Math.sin(hd), hz = Math.cos(hd);
    const rx = px - r.x, ry = py - (r.y + CTRL), rz = pz - r.z;
    const dist3 = Math.hypot(rx, ry, rz), behind = -(rx * hx + rz * hz), v = (r.mode === 'RIDE' ? r.speed : Math.hypot(r.vx, r.vz)) / SF;
    cam.getWorldDirection(fwd); const ch = Math.atan2(fwd.x, -fwd.z);
    if (r.mode === 'RIDE' && v > 4) { rows.push({ dist3, behind, over: ry, v }); trav.push(hd); camH.push(ch); ts.push(t); }
    if (r.mode === 'AIR') air.push({ behind, over: ry });
  }
  // yaw lag on the snow: the delay (0 to 1.5 s) that best lines the camera's unwrapped heading up with the travel's
  const unwrap = (a) => { const o = [a[0]]; for (let i = 1; i < a.length; i++) { let d = a[i] - a[i - 1]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; o.push(o[i - 1] + d); } return o; };
  const A = unwrap(trav), B = unwrap(camH);
  let best = [Infinity, 0];
  for (let k = 0; k <= 90; k++) { let s = 0, n = 0; for (let i = k; i < A.length; i++) { if (ts[i] - ts[i - k] > k * FR + 1e-6) continue; s += (A[i - k] - B[i]) ** 2; n++; } if (n > 100 && s / n < best[0]) best = [s / n, k * FR]; }
  const bands = [];
  for (const lo of [8, 12, 16, 20, 24]) { const b = rows.filter((q) => q.v >= lo && q.v < lo + 4); if (b.length > 20) bands.push({ vFrom: lo, dist3: med(b.map((q) => q.dist3)), behind: med(b.map((q) => q.behind)) }); }
  return { dist3: med(rows.map((q) => q.dist3)), behind: med(rows.map((q) => q.behind)), over: med(rows.map((q) => q.over)), airBehind: med(air.map((q) => q.behind)),
    airOver: med(air.map((q) => q.over)), yawLag: best[1], bands, n: rows.length };
}

if (process.argv[1] && process.argv[1].endsWith('camera.mjs')) for (const portrait of [false, true]) console.log(portrait ? 'portrait' : 'landscape', JSON.stringify(cameraOnLine({ portrait }), (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
