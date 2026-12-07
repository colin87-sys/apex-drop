// S4 N2: a seeded ride, hashed (rider x, y, z, speed, heading every step). usage: node tools/glacier/ride-hash.mjs [A | V] [steps]   (JJ_GLACIER_BC=0, JJ_GLACIER_NAT=0 read by the map)
//   A: the autopilot on line A of the glacier from the spawn (2,000 steps). V: the line-V follower (tests/glacierVideoLine.mjs) from point 3 at 22 m/s, 3,600 steps (the shelf, the cornice, the bowl).
process.env.JJ_MAP = 'glacier';
import crypto from 'node:crypto';
const line = process.argv[2] || 'A', n = +(process.argv[3] || (line === 'V' ? 3600 : 2000));
const buf = new Float64Array(n * 5);
let k = 0, last;
if (line === 'V') {
  const { rideLine } = await import('../../tests/glacierVideoLine.mjs');
  rideLine({ inputs: 'none', from: 3, speed: 22, maxT: n / 120, onStep: (r) => { if (k < n) buf.set([r.x, r.y, r.z, r.speed, r.heading], k++ * 5); last = r; } });
} else {
  const { createRider } = await import('../../src/sim/rider.js');
  const { createAutopilot } = await import('../../src/sim/autopilot.js');
  const r = createRider(), ap = createAutopilot({ line });
  for (; k < n; k++) { r.step(1 / 120, ap.input(r)); buf.set([r.x, r.y, r.z, r.speed, r.heading], k * 5); }
  last = r;
}
console.log(JSON.stringify({ hash: crypto.createHash('sha256').update(Buffer.from(buf.buffer)).digest('hex'), steps: k, z: +last.z.toFixed(3), speed: +last.speed.toFixed(3) }));
