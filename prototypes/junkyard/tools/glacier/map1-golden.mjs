// The map 1 golden (PLAN step 0): hashes of groundAt, snowAt and featureDistance at 20,000 fixed points, and of three seeded
// autopilot rides of 300 s, computed on map 1. Written once on the code before the glacier work, compared by
// tests/map1Golden.test.mjs after it: map 1 must not change by one bit.
//   node tools/glacier/map1-golden.mjs [srcRoot]   (prints JSON)
import crypto from 'node:crypto';
const root = process.argv[2] || new URL('../../src/', import.meta.url).href;
const T = await import(new URL('park/terrain.js', root + (root.endsWith('/') ? '' : '/')).href);
const R = await import(new URL('sim/rider.js', root + (root.endsWith('/') ? '' : '/')).href);
const A = await import(new URL('sim/autopilot.js', root + (root.endsWith('/') ? '' : '/')).href);

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = rng(20261205);
const N = 20000, buf = new Float64Array(N * 3);
for (let i = 0; i < N; i++) {
  const px = -180 + rnd() * 360, pz = -36 + rnd() * 2404;
  buf[i * 3] = T.groundAt(px, pz); buf[i * 3 + 1] = T.snowAt(px, pz); buf[i * 3 + 2] = T.featureDistance(px, pz);
}
const h = (b) => crypto.createHash('sha256').update(Buffer.from(b.buffer, b.byteOffset, b.byteLength)).digest('hex');
const out = { points: N, terrainHash: h(buf), sample: [buf[0], buf[1], buf[2], buf[3 * 9999], buf[3 * 19999 + 2]], rides: {} };

for (const line of ['main', 'yard', 'courts']) {
  const r = R.createRider(), ap = A.createAutopilot({ line }), DT = 1 / 120;
  const trace = [];
  let seen = 0, events = 0;
  for (let k = 0; k < 300 * 120; k++) {
    r.step(DT, ap.input(r));
    if (k % 12 === 0) trace.push(r.x, r.y, r.z, r.speed, r.heading);
    for (; seen < r.events.length; seen++) events = (events * 31 + r.events[seen].type.length) >>> 0;
  }
  out.rides[line] = { hash: h(Float64Array.from(trace)), events, z: r.z, respawns: r.stats.respawns, takeoffs: r.stats.takeoffs };
}
console.log(JSON.stringify(out, null, 1));
