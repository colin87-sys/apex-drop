// Perimeter-only check for the Glacier (thread: keep the border on the outer perimeter only).
//   node tools/glacier/perimeter-check.mjs [--json out.json]     (set JJ_GLACIER_OPEN=0 / JJ_GLACIER_HARD=0 for the old behaviour)
// 1. Reachability: a 1 m grid over the play region; a cell is blocked if a solid ground collider is on it (colliders.wallAt) or within `clear` m of one. Flood fill from the
//    start; reports the components, and whether every run line (lift, fall, A to E, sbx, V), every spawn and the lift stations lie in the start's component.
// 2. Crossings: 400 straight crossings between random pairs of line points of different lines (a free path of width 2 m on the grid, BFS) vs the same without colliders.
// 3. Leaks: a rider steering hard outward from every 50 m of both edges (heading 60 degrees outward, 18 m/s, 12 s) and one launched into the air: the worst distance outside.
process.env.JJ_MAP = 'glacier';
import fs from 'node:fs';
const { regionAt } = await import('../../src/park/layout/glacier/play.js');
const { wallAt } = await import('../../src/park/colliders.js');
const { RUN_LINES } = await import('../../src/park/layout/glacier/data/lines.real.js');
const { GLACIER_SPAWNS } = await import('../../src/park/layout/glacier/spawns.js');
const L = await import('../../src/park/layout.js');
const { groundTopAt } = await import('../../src/park/terrain.js');
const { createRider } = await import('../../src/sim/rider.js');

const e = [0, 0];
const Z0 = -130, Z1 = 1740, X0 = -760, X1 = 360;
const W = X1 - X0 + 1, H = Z1 - Z0 + 1;
const blocked = new Uint8Array(W * H), inside = new Uint8Array(W * H);
const idx = (x, z) => (Math.round(z) - Z0) * W + (Math.round(x) - X0);
let nBlocked = 0, nInside = 0;
for (let z = Z0; z <= Z1; z++) { regionAt(z, e); for (let x = Math.ceil(e[0]); x <= Math.floor(e[1]); x++) {
  const i = idx(x, z); inside[i] = 1; nInside++;
  if (wallAt(x, z, groundTopAt(x, z))) { blocked[i] = 1; nBlocked++; }
} }
// grow the blocked cells by 1 m (a rider is not a point)
const grown = new Uint8Array(blocked);
for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) if (blocked[idx(x, z)]) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, zz = z + dz; if (xx >= X0 && xx <= X1 && zz >= Z0 && zz <= Z1) grown[idx(xx, zz)] = 1; }
const free = (x, z) => { x = Math.round(x); z = Math.round(z); return x >= X0 && x <= X1 && z >= Z0 && z <= Z1 && inside[idx(x, z)] && !grown[idx(x, z)]; };
// components
const comp = new Int32Array(W * H).fill(-1); const sizes = [];
for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
  if (!free(x, z) || comp[idx(x, z)] >= 0) continue;
  const c = sizes.length; let n = 0; const st = [[x, z]]; comp[idx(x, z)] = c;
  while (st.length) { const [a, b] = st.pop(); n++; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = a + dx, zz = b + dz; if (free(xx, zz) && comp[idx(xx, zz)] < 0) { comp[idx(xx, zz)] = c; st.push([xx, zz]); } } }
  sizes.push(n);
}
const big = sizes.indexOf(Math.max(...sizes));
const nearestFree = (x, z) => { for (let r = 0; r <= 12; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && free(x + dx, z + dz)) return comp[idx(x + dx, z + dz)]; return -1; };
const out = { region: { cells: nInside, blockedCells: nBlocked, components: sizes.length, mainShare: +(sizes[big] / (sizes.reduce((a, b) => a + b, 0))).toFixed(5), smallComponents: sizes.map((s, i) => [i, s]).filter(([i]) => i !== big).sort((a, b) => b[1] - a[1]).slice(0, 8) }, fences: L.FENCES.length, lines: {}, spawns: {}, lift: {}, crossings: {}, leaks: {} };
for (const [id, ln] of Object.entries(RUN_LINES)) {
  let off = 0, cut = 0, n = 0; for (const [x, z] of ln.pts) { n++; regionAt(z, e); if (x < e[0] - 0.5 || x > e[1] + 0.5) { off++; continue; } const c = nearestFree(x, z); if (c !== big) cut++; }
  out.lines[id] = { points: n, outsideRegion: off, notInMainComponent: cut };
}
for (const s of GLACIER_SPAWNS) { regionAt(s.pz, e); out.spawns[s.id] = { inside: s.px >= e[0] && s.px <= e[1], main: nearestFree(Math.min(Math.max(s.px, e[0] + 1), e[1] - 1), s.pz) === big }; }
for (const s of (L.LIFT?.stations || [])) { const x = s.px ?? s.x, z = s.pz ?? s.z; if (x == null) continue; regionAt(z, e); out.lift[s.id || `${Math.round(x)},${Math.round(z)}`] = { inside: x >= e[0] && x <= e[1], main: nearestFree(x, z) === big }; }
// crossings: BFS reachability between random line points of different lines, within the main component (cheap: same component = reachable)
const ids = Object.keys(RUN_LINES); let rnd = 12345; const R = () => (rnd = (rnd * 1664525 + 1013904223) >>> 0) / 2 ** 32;
let ok = 0, tried = 0; const bad = [];
for (let k = 0; k < 400; k++) { const a = ids[Math.floor(R() * ids.length)], b = ids[Math.floor(R() * ids.length)]; if (a === b) continue; const pa = RUN_LINES[a].pts[Math.floor(R() * RUN_LINES[a].pts.length)], pb = RUN_LINES[b].pts[Math.floor(R() * RUN_LINES[b].pts.length)]; tried++; const ca = nearestFree(pa[0], pa[1]), cb = nearestFree(pb[0], pb[1]); if (ca >= 0 && ca === cb) ok++; else if (bad.length < 6) bad.push([a, pa, b, pb]); }
out.crossings = { tried, connected: ok, examplesNotConnected: bad };
// leaks
let worst = -99; const rows = [];
for (const side of [0, 1]) for (let z0 = -100; z0 <= 1700; z0 += 50) {
  regionAt(z0, e); const edge = side ? e[1] : e[0], dir = side ? 1 : -1; const rd = createRider(); rd.x = edge - dir * 10; rd.z = z0; rd.y = groundTopAt(rd.x, rd.z); rd.heading = dir * 60 * Math.PI / 180; rd.speed = 18;
  let w = -99; for (let i = 0; i < 1440; i++) { rd.step(1 / 120, { steer: dir }); const q = regionAt(rd.z, [0, 0]); w = Math.max(w, side ? rd.x - q[1] : q[0] - rd.x); }
  if (w > worst) worst = w; if (w > 0.5) rows.push([side ? 'R' : 'L', z0, +w.toFixed(1)]);
}
out.leaks = { worstMetresOutside: +worst.toFixed(2), over0_5m: rows };
const s = JSON.stringify(out, null, 1); const j = process.argv.indexOf('--json'); if (j > 0) fs.writeFileSync(process.argv[j + 1], s); console.log(s);
