// The Glacier golden (PLAN C0): written on the code before the map-3 work, compared by tests/glacierGolden.test.mjs after every step.
// With JJ_MAP=glacier: groundAt, snowAt and featureDistance at 20,000 fixed seeded points; SHA-256 of the JSON of RAILS, KICKERS, COLLIDERS, MANIFEST;
// the seed-1 'fall' ride of tests/glacierRide.mjs (finish time, stats).   node tools/realmap/glacier-golden.mjs   (prints JSON)
import crypto from 'node:crypto';
process.env.JJ_MAP = 'glacier';
const T = await import('../../src/park/terrain.js');
const L = await import('../../src/park/layout.js');
const C = await import('../../src/park/colliders.js');
const G = await import('../../src/park/layout/glacier/index.js');
const { ride } = await import('../../tests/glacierRide.mjs');

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = rng(20261206);
const N = 20000, buf = new Float64Array(N * 3);
for (let i = 0; i < N; i++) {
  const px = -768 + rnd() * 1136, pz = -160 + rnd() * 1936;
  buf[i * 3] = T.groundAt(px, pz); buf[i * 3 + 1] = T.snowAt(px, pz); buf[i * 3 + 2] = T.featureDistance(px, pz);
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const shaJ = (o) => sha(JSON.stringify(o, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)));
const out = {
  points: N, terrainHash: sha(Buffer.from(buf.buffer)), sample: [buf[0], buf[1], buf[2], buf[3 * 9999], buf[3 * 19999 + 2]],
  lists: { RAILS: shaJ(L.RAILS), KICKERS: shaJ(L.KICKERS), COLLIDERS: shaJ(C.COLLIDERS), MANIFEST: shaJ(G.MANIFEST) },
  counts: { RAILS: L.RAILS.length, KICKERS: L.KICKERS.length, COLLIDERS: C.COLLIDERS.length, MANIFEST: G.MANIFEST.length },
};
const r = ride(1, 'fall', { maxT: 300 });
out.fall = { time: r.time, x: r.x, y: r.y, z: r.z, minSpeed: r.minSpeed, maxSpeed: r.maxSpeed, nan: r.nan, elapsed: r.elapsed, landings: r.landings.length, takeoffs: r.takeoffs.length, respawns: r.respawns.length, stats: r.stats };
console.log(JSON.stringify(out, null, 1));
