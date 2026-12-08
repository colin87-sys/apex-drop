// TRAIL (map-neutral): the line graph. A map's adapter hands in each line's path and its features (see index.js for the contract); this turns them into one record
// per line: the path resampled every metre, each line feature projected onto it (entry, lip, landing, exit), the stretches that are plain snow (where the
// groomed lane and the paint go), the bends, the side options, and a node/edge graph (hub, each feature, finish; the ground between them). Pure, seeded by
// nothing: the same input always gives the same graph. No map names.
import { DEG, wrap, resample, sampleAt, nearestS, lateral, r2 } from './geom.js';

/** keepOut list [{ id, a, b, r, centre } or { id, bbox, r }] -> fn(x, z, exceptId) the distance to the nearest keep-out (negative inside). */
export function makeKeepOut(list) {
  const cell = 48, grid = new Map(), key = (i, j) => i * 100003 + j;
  const ext = (q) => q.centre ? Math.max(q.r, 1) : q.r + Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
  const items = list.map((q) => q.bbox ? { ...q, box: [q.bbox[0] - q.r, q.bbox[1] - q.r, q.bbox[2] + q.r, q.bbox[3] + q.r] } : { ...q, box: [Math.min(q.a[0], q.b[0]) - q.r, Math.min(q.a[1], q.b[1]) - q.r, Math.max(q.a[0], q.b[0]) + q.r, Math.max(q.a[1], q.b[1]) + q.r] });
  for (const q of items) { const b = q.box; for (let i = Math.floor(b[0] / cell); i <= Math.floor(b[2] / cell); i++) for (let j = Math.floor(b[1] / cell); j <= Math.floor(b[3] / cell); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(q); } }
  void ext;
  return (px, pz, except = null) => {
    let m = Infinity; const seen = new Set();
    // a feature's keep-out can be large (a roof's centre-radius): look it up by the cell and its neighbours
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(key(Math.floor(px / cell) + i, Math.floor(pz / cell) + j)) || []) {
      if (seen.has(q) || (except && q.id === except)) continue; seen.add(q);
      const d = q.bbox ? Math.hypot(Math.max(q.bbox[0] - px, 0, px - q.bbox[2]), Math.max(q.bbox[1] - pz, 0, pz - q.bbox[3])) - q.r : q.centre ? Math.hypot(px - (q.a[0] + q.b[0]) / 2, pz - (q.a[1] + q.b[1]) / 2) - q.r : segD(px, pz, q.a, q.b) - q.r;
      if (d < m) m = d;
    }
    return m;
  };
}
const segD = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)); return Math.hypot(px - a[0] - dx * u, pz - a[1] - dz * u); };

/** Is (x, z) over a solid top (a deck, a stair set, a roof) more than `lift` m above the snow? solids: [{ bbox, tri: [x, y, z, ...] in the map frame }]. */
export function makeOnSolid(solids, snowAt, lift = 0.3) {
  const cell = 64, grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const q of solids) { const b = q.bbox; for (let i = Math.floor(b[0] / cell); i <= Math.floor(b[2] / cell); i++) for (let j = Math.floor(b[1] / cell); j <= Math.floor(b[3] / cell); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(q); } }
  return (px, pz) => {
    for (const q of grid.get(key(Math.floor(px / cell), Math.floor(pz / cell))) || []) {
      const b = q.bbox; if (px < b[0] || px > b[2] || pz < b[1] || pz > b[3]) continue;
      const t = q.tri;
      for (let i = 0; i + 8 < t.length; i += 9) {
        const x0 = t[i], z0 = t[i + 2], x1 = t[i + 3], z1 = t[i + 5], x2 = t[i + 6], z2 = t[i + 8];
        const d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2); if (Math.abs(d) < 1e-9) continue;
        const a = ((z1 - z2) * (px - x2) + (x2 - x1) * (pz - z2)) / d, c = ((z2 - z0) * (px - x2) + (x0 - x2) * (pz - z2)) / d, e = 1 - a - c;
        if (a < 0 || c < 0 || e < 0) continue;
        if (a * t[i + 1] + c * t[i + 4] + e * t[i + 7] > snowAt(px, pz) + lift) return true;
      }
    }
    return false;
  };
}

const merge = (iv, gap = 0) => { iv.sort((a, b) => a[0] - b[0]); const out = []; for (const v of iv) { const l = out[out.length - 1]; if (l && v[0] <= l[1] + gap) l[1] = Math.max(l[1], v[1]); else out.push([v[0], v[1]]); } return out; };

/**
 * buildGraph(input, P): { lines: { key: { key, R, len, hex, name, features (line features in order), options, noLane [[s0, s1]], ground [[s0, s1]], bends, nodes, edges } } }.
 *   P: the trail's parameters (params.js): landingRun (m of lane left off after a landing), bendDeg, bendWindow.
 */
export function buildGraph(input, P, onSolid) {
  const lines = {};
  for (const key of Object.keys(input.lines)) {
    const L = input.lines[key], R = resample(L.pts, 1), len = R.len;
    const feats = input.features.filter((f) => f.line === key).map((f) => {
      const e = nearestS(R, f.entry[0], f.entry[1]), x = nearestS(R, f.exit[0], f.exit[1]), lip = f.lip ? nearestS(R, f.lip[0], f.lip[1]) : null;
      let sEntry = e.s, sExit = x.s;
      if (f.kind === 'rail' && sExit < sEntry) [sEntry, sExit] = [sExit, sEntry];
      const sLip = lip ? Math.max(lip.s, sEntry) : sEntry;
      const offLine = lateral(R, sEntry, f.entry[0], f.entry[1]);
      return { id: f.id, kind: f.kind, role: f.role, width: f.width || 6, reach: f.reach ?? 1, heading: f.heading, entry: f.entry, lip: f.lip, exit: f.exit, land: f.land || null, sEntry, sLip, sExit: Math.max(sExit, sLip), off: r2(offLine), distToLine: r2(e.d), src: f };
    });
    const line = feats.filter((f) => f.role === 'line').sort((a, b) => a.sEntry - b.sEntry);
    const options = feats.filter((f) => f.role !== 'line').sort((a, b) => a.sEntry - b.sEntry);
    // the stretches a rider is not on plain snow: a kicker from its foot to its landing (and a few metres of the landing), a rail from its entry to its exit, a deck
    const iv = [];
    for (const f of line) {
      if (f.kind === 'kicker') iv.push([f.sEntry - 1, f.sExit + P.landingRun]);
      else iv.push([f.sEntry - 2, f.sExit + 2]);
    }
    if (onSolid) { // (decks, stairs and roofs the line runs over)
      let a = null;
      for (let i = 0; i < R.n; i++) { const on = onSolid(R.x[i], R.z[i]); if (on && a === null) a = i; if ((!on || i === R.n - 1) && a !== null) { iv.push([a - 2, i + 2]); a = null; } }
    }
    const noLane = merge(iv, 3).map(([a, b]) => [Math.max(0, a), Math.min(len, b)]);
    const ground = []; let c = 0; for (const [a, b] of noLane) { if (a > c + 1) ground.push([c, a]); c = Math.max(c, b); } if (len > c + 1) ground.push([c, len]);
    // the bends: runs where the heading changes by bendDeg or more within a window; the run's total turn and its midpoint
    const W = Math.round(P.bendWindow / 2), turn = new Float64Array(R.n);
    for (let i = 0; i < R.n; i++) turn[i] = wrap(R.h[Math.min(R.n - 1, i + W)] - R.h[Math.max(0, i - W)]);
    const bends = []; let b0 = -1;
    for (let i = 0; i <= R.n; i++) {
      const hot = i < R.n && Math.abs(turn[i]) >= P.bendDeg * DEG;
      if (hot && b0 < 0) b0 = i;
      if (!hot && b0 >= 0) {
        const prev = bends[bends.length - 1];
        let pk = b0; for (let k = b0; k < i; k++) if (Math.abs(turn[k]) > Math.abs(turn[pk])) pk = k;
        const total = wrap(R.h[Math.min(R.n - 1, i - 1 + W)] - R.h[Math.max(0, b0 - W)]);
        const bend = { s0: b0, s1: i - 1, sPeak: pk, turn: total, peak: turn[pk] };
        if (prev && b0 - prev.s1 < 15) { prev.s1 = bend.s1; prev.turn = wrap(R.h[Math.min(R.n - 1, bend.s1 + W)] - R.h[Math.max(0, prev.s0 - W)]); if (Math.abs(bend.peak) > Math.abs(prev.peak)) { prev.peak = bend.peak; prev.sPeak = bend.sPeak; } } else bends.push(bend);
        b0 = -1;
      }
    }
    // the graph: nodes are the hub, each line feature, the finish; edges the plain ground between them
    const nodes = [{ id: 'hub', s: 0 }, ...line.map((f) => ({ id: f.id, s: f.sEntry, exit: f.sExit })), { id: 'finish', s: len }];
    const edges = []; for (let i = 0; i + 1 < nodes.length; i++) { const a = i ? nodes[i].exit : 0, b = nodes[i + 1].s; edges.push({ from: nodes[i].id, to: nodes[i + 1].id, s0: r2(a), s1: r2(b), len: r2(Math.max(0, b - a)) }); }
    lines[key] = { key, R, len: r2(len), hex: L.hex, name: L.name, features: line, options, noLane, ground, bends, nodes, edges, turnAt: (s) => turn[Math.min(R.n - 1, Math.max(0, Math.round(s)))] };
  }
  return { lines };
}
/** The graph without its arrays, as plain JSON (for the trail map, the census and the tests: the same on every run). */
export function graphJSON(G) {
  const o = {};
  for (const [k, g] of Object.entries(G.lines)) {
    const f = (q) => ({ id: q.id, kind: q.kind, role: q.role, sEntry: r2(q.sEntry), sLip: r2(q.sLip), sExit: r2(q.sExit), width: r2(q.width), reach: q.reach, off: q.off, distToLine: q.distToLine });
    o[k] = { len: g.len, features: g.features.map(f), options: g.options.map(f), noLane: g.noLane.map((v) => v.map(r2)), ground: g.ground.map((v) => v.map(r2)), bends: g.bends.map((b) => ({ s0: b.s0, s1: b.s1, sPeak: b.sPeak, turnDeg: r2(b.turn / DEG) })), nodes: g.nodes.map((n) => ({ ...n, s: r2(n.s), ...(n.exit !== undefined ? { exit: r2(n.exit) } : {}) })), edges: g.edges };
  }
  return o;
}
export { sampleAt };
