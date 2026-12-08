// TRAIL T-trail-1 helper: rides one line top to bottom with the autopilot at the fixed 1/120 s step and prints a SHA-256 of the rider's state at every step (position,
// heading, mode, bit for bit) and of every physics list. JJ_TRAIL=0 builds no trail; otherwise the trail is built first (data and render lists) before the ride.
//   JJ_TRAIL=0|1 node tools/trail/ride-hash.mjs <map> <line>   ->  one JSON line { steps, ride, lists, trail }
import crypto from 'node:crypto';
import { loadMap } from './maps.mjs';
const [map = 'threelines', line = 'peak'] = process.argv.slice(2);
const M = await loadMap(map);
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const { trailOn } = await import('../../src/park/trail/params.js');
const lists = () => {
  const h = crypto.createHash('sha256');
  const names = ['KICKERS', 'RAILS', 'ROOFS', 'SOLIDS3D', 'SOFTS', 'MESH_SURFACES', 'OBSTACLES', 'COPING', 'BONKS', 'BOXES', 'STAIRS', 'GAPS', 'FENCES', 'GATES', 'POLES', 'PROPS'];
  for (const n of names) h.update(n + JSON.stringify(L[n] ?? null, (k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : typeof v === 'function' ? 'fn' : v)));
  return h.digest('hex');
};
const before = lists();
let trail = null;
if (trailOn()) { const T = M.adapter.getTrail(); trail = Object.keys(T.graph.lines).join(','); }
const after = lists();
const sp = L.SPAWNS.find((q) => q.line === line), r = createRider({ spawn: sp }), ap = createAutopilot({ line });
const h = crypto.createHash('sha256'), f = new Float64Array(5), u = new Uint8Array(f.buffer);
let steps = 0, lift = false;
for (let t = 0; t < 120 * 80 && !lift; t++) {
  r.step(1 / 120, ap.input(r)); steps++;
  f[0] = r.x; f[1] = r.y; f[2] = r.z; f[3] = r.heading; f[4] = r.mode === 'RIDE' ? 1 : r.mode === 'AIR' ? 2 : 3;
  h.update(u);
  for (const e of r.events) if (e.type === 'lift') lift = true;
  if (r.events.length > 2000) r.events.length = 0;
}
console.log(JSON.stringify({ steps, lift, ride: h.digest('hex'), listsBefore: before, lists: after, trail }));
