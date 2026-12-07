// Golden for a real map other than the Glacier (PLAN C0): the Glacier's golden form, per map. With JJ_MAP=<map> (set by --map):
// groundAt, snowAt and featureDistance at 20,000 fixed seeded points inside the map's FIELD_RANGE; SHA-256 of the JSON of RAILS, KICKERS, COLLIDERS and the MANIFEST;
// a seed-1 autopilot ride of the 'main' line (60 s). node tools/realmap/golden.mjs --map indy540   (prints JSON)
import crypto from 'node:crypto';
const map = process.argv[process.argv.indexOf('--map') + 1];
process.env.JJ_MAP = map;
const T = await import('../../src/park/terrain.js');
const L = await import('../../src/park/layout.js');
const C = await import('../../src/park/colliders.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const LI = await import('../../src/park/layout/index.js');

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = rng(20261207);
const [x0, z0, x1, z1] = L.FIELD_RANGE || [-100, -100, 100, 100];
const N = 20000, buf = new Float64Array(N * 3);
for (let i = 0; i < N; i++) {
  const px = x0 + rnd() * (x1 - x0), pz = z0 + rnd() * (z1 - z0);
  buf[i * 3] = T.groundAt(px, pz); buf[i * 3 + 1] = T.snowAt(px, pz); buf[i * 3 + 2] = T.featureDistance(px, pz);
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const shaJ = (o) => sha(JSON.stringify(o, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)));
const out = {
  map, points: N, terrainHash: sha(Buffer.from(buf.buffer)), sample: [buf[0], buf[1], buf[2], buf[3 * 9999], buf[3 * 19999 + 2]],
  lists: { RAILS: shaJ(L.RAILS), KICKERS: shaJ(L.KICKERS), COLLIDERS: shaJ(C.COLLIDERS), MANIFEST: shaJ(LI.MANIFEST) },
  counts: { RAILS: L.RAILS.length, KICKERS: L.KICKERS.length, COLLIDERS: C.COLLIDERS.length, MANIFEST: LI.MANIFEST.length },
};
const r = createRider(), ap = createAutopilot({ line: 'main' });
const tr = []; let seen = 0, ev = 0;
for (let k = 0; k < 60 * 120; k++) {
  r.step(1 / 120, ap.input(r));
  if (k % 12 === 0) tr.push(r.x, r.y, r.z, r.speed, r.heading);
  for (; seen < r.events.length; seen++) ev = (ev * 31 + r.events[seen].type.length) >>> 0;
}
out.ride = { hash: sha(Buffer.from(Float64Array.from(tr).buffer)), events: ev, x: r.x, y: r.y, z: r.z, respawns: r.stats.respawns, takeoffs: r.stats.takeoffs };
console.log(JSON.stringify(out, null, 1));
