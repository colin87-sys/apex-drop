// node tools/trace.mjs line z0 z1 : the line's rider every 4 m and its events between z0 and z1
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
const [line, z0 = -30, z1 = 3000] = process.argv.slice(2);
const r = createRider(); const ap = createAutopilot({ line });
let seen = 0, lastZ = -1e9, t = 0;
for (; t < 260 && r.z < +z1; t += 1 / 120) {
  r.step(1 / 120, ap.input(r));
  if (r.z >= +z0 && r.z - lastZ >= 4) { lastZ = r.z; console.log(`t ${t.toFixed(2)} ${r.mode} x ${r.x.toFixed(1)} z ${r.z.toFixed(1)} y ${r.y.toFixed(1)} v ${(r.speed * 3.6).toFixed(0)} h ${(r.heading * 57.3).toFixed(0)}`); }
  for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (r.z >= +z0 && !['pump', 'grind-style'].includes(e.type)) console.log('   ', e.type, e.from || e.rail || e.solid || e.id || e.tow || '', e.kind || '', e.surface || '', e.air ? e.air.toFixed?.(2) : '', e.airTime ? e.airTime.toFixed(2) : ''); }
}
