// 540 INDY hop-on / ride audit with the game's real rider (src/sim/rider.js), no code changed: every rideable feature of the spec, from a sensible line.
// Usage: JJ_MAP=indy540 node tools/realmap/hop-audit.mjs <repo prototypes/junkyard dir> <out.json>
//   kickers (16 PK, AJ1, AJ2, JUMP1): ridden up their own heading line from 22 m back, no input (and one tap before the lip): PASS = takes off within 8 m of the lip and lands, no respawn.
//   surfaces (the snow bodies, bridges, roof pillows, ground pillows, quarter, boxes, stairs, panel, ball, big X, rocks): ridden toward the middle of the feature from 8 headings
//     (the 4 sides and the 4 diagonals), 3 lateral offsets (-2, 0, 2 m), 2 speeds (9 and 13 m/s), no input and a hop (a tap when the feature's top is a step ahead), from 20 m back:
//     PASS = on some line the rider stands on its top (feet within 0.12 m of the top, riding or grinding, the top at least 0.25 m over the terrain) for at least 0.25 s ("onto"), or crosses it.
//   rails: tools/realmap/rail-audit.mjs (lock and slide per rail); not repeated here.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [REPO, OUT] = process.argv.slice(2);
const U = (p) => pathToFileURL(`${REPO}/${p}`).href;
const { createRider } = await import(U('src/sim/rider.js'));
const T = await import(U('src/park/terrain.js'));
const { meshTopAt } = await import(U('src/park/meshSurface.js'));
const { hfAt } = await import(U('src/park/heightfield.js'));
const base = (x, z) => hfAt(x, z); // the raw terrain under a feature (snowAt also holds the ground mesh surfaces: the quarter and the ground pillows, which are features here)

const L = await import(U('src/park/layout.js'));
const { BUILT } = await import(U('src/park/layout/indy540/index.js'));
const DEG = Math.PI / 180, DT = 1 / 120;
const SHARD = process.env.HOP_SHARD ? process.env.HOP_SHARD.split('/').map(Number) : null; // HOP_SHARD=i/n: every n-th group from i (the test runs the shards side by side)

/** A line: start (x, z), heading, speed, hop mode. Returns what the rider did. */
function runLine({ x, z, h, v, tap, maxT = 8, watch = null, y = null, hold = false, aim = null, far = 35 }) {
  const rd = createRider({ spawn: { x, z, y: y ?? T.groundAt(x, z), heading: h } });
  rd.heading = h; rd.speed = v;
  if (y !== null) { rd.y = y; rd.vx = Math.sin(h) * v; rd.vz = Math.cos(h) * v; rd.vy = 0; } // (a start in the air or on a carrying floor: the air velocity is the line's)
  let lx = x, lz = z, t = 0, seen = 0, onT = 0, onMax = 0, railT = 0, railMax = 0, took = null, landed = null, respawn = null, tapped = false, topMax = 0;
  while (t < maxT) {
    let pop = false;
    if (tap && !tapped && rd.mode === 'RIDE' && watch) {
      const L0 = 0.35 * rd.speed + 0.6, lx = rd.x + Math.sin(h) * L0, lz = rd.z + Math.cos(h) * L0;
      for (const s of watch.tops) { const q = meshTopAt(s, lx, lz); if (q > -1e8 && q > rd.y + 0.3 && q < rd.y + 3) { pop = true; tapped = true; break; } }
    }
    let steer = 0;
    if (hold && rd.mode === 'RIDE') { let e = h - rd.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); steer = Math.max(-1, Math.min(1, 3 * e)); } // hold the line's heading (a line across the fall line)
    rd.step(DT, { steer, pop });
    t += DT;
    if (watch && (rd.mode === 'RIDE' || rd.mode === 'GRIND')) {
      let on = false, viaRail = false;
      const sn = base(rd.x, rd.z);
      for (const s of watch.tops) {
        let q = meshTopAt(s, rd.x, rd.z);
        if (rd.mode === 'GRIND' && q < -1e8) for (const [ox, oz] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) { q = Math.max(q, meshTopAt(s, rd.x + ox, rd.z + oz)); } // (a handrail runs beside the stair, not over it)
        if (q < -1e8 || q - sn < 0.15) continue;
        if (rd.mode === 'RIDE' && Math.abs(rd.y - q) < 0.15) { on = true; topMax = Math.max(topMax, q - sn); break; }
        if (rd.mode === 'GRIND' && rd.y - q > -0.05 && rd.y - q < 1.8) viaRail = true; // a rail that runs over this feature (a box or a stair carries its rail)
      }
      onT = on ? onT + DT : 0; onMax = Math.max(onMax, onT);
      railT = viaRail ? railT + DT : 0; railMax = Math.max(railMax, railT);
    }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'takeoff' && !took) took = { x: e.x, z: e.z, t };
      if (e.type === 'land' && took && !landed) landed = { grade: e.grade, surface: e.surface, t, air: e.airTime };
      if (e.type === 'respawn') respawn = { t, reason: e.reason };
    }
    if (respawn || (watch && (onMax >= 0.25 || railMax >= 0.4) && !watch.full) || (landed && !watch)) break;
    if (Math.floor(t * 120) % 180 === 0 && t > 0) { if (Math.hypot(rd.x - lx, rd.z - lz) < 1 && rd.mode === 'RIDE') break; lx = rd.x; lz = rd.z; } // stalled for 1.5 s (against a wall)
    if (aim && t > 1 && Math.hypot(rd.x - aim[0], rd.z - aim[2]) > far) break; // the line has left the feature behind
    if (!Number.isFinite(rd.x + rd.y + rd.z)) break;
  }
  return { took, landed, respawn, onMax, railMax, topMax, end: [rd.x, rd.z], moved: Math.hypot(rd.x - x, rd.z - z), t };
}

const out = { kickers: [], surfaces: [] };
// ---- kickers ----
for (const [ki, k] of (process.env.HOP_ONLY ? [] : L.KICKERS).entries()) {
  if (SHARD && ki % SHARD[1] !== SHARD[0]) continue;
  const h = k.rot * DEG, sx = Math.sin(h), sz = Math.cos(h);
  let best = null;
  for (const v of [13, 17]) for (const tap of [false, true]) {
    const x = k.c[0] - sx * 22, z = k.c[1] - sz * 22;
    // a hop (tap) 1.6 m before the lip
    const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: h } }); rd.heading = h; rd.speed = v;
    let t = 0, seen = 0, took = null, landed = null, respawn = null, tapped = false;
    while (t < 12 && !respawn && !landed) {
      const dl = (k.c[0] - rd.x) * sx + (k.c[1] - rd.z) * sz;
      const pop = tap && !tapped && rd.mode === 'RIDE' && dl < 0.1 * rd.speed + 0.5 && dl > 0; if (pop) tapped = true;
      rd.step(DT, { steer: 0, pop }); t += DT;
      for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'takeoff' && !took) took = { x: e.x, z: e.z }; if (e.type === 'land' && took && !landed) landed = { grade: e.grade, air: e.airTime, surface: e.surface }; if (e.type === 'respawn') respawn = e.reason; }
    }
    const near = took && Math.hypot(took.x - k.c[0], took.z - k.c[1]) < 8;
    const ok = !!(near && landed && !respawn);
    const r = { v, tap, ok, took: !!took, near: !!near, land: landed, respawn };
    if (!best || (ok && !best.ok)) best = r;
    if (ok) break;
  }
  out.kickers.push({ id: k.id, ok: best.ok, v: best.v, tap: best.tap, detail: best });
}
// ---- surfaces ----
const groups = new Map();
const add = (id, s, kind) => { const k = id.split('.')[0]; if (!groups.has(k)) groups.set(k, { id: k, tops: [], kind }); groups.get(k).tops.push(s); };
for (const r of BUILT.ROOFS) { if (/^(GATE|LIFT|PROP)/.test(r.id)) continue; if (/^(AJ)/.test(r.id)) continue; add(r.id, r.surface, r.solid ? 'solid' : 'snow'); }
for (const s of BUILT.MESH_SURFACES) { if (/^(PK|JUMP)/.test(s.id)) continue; add(s.id, s, 'ground'); }
const ONLY = process.env.HOP_ONLY ? new Set(process.env.HOP_ONLY.split(',')) : null; // (a re-run of some features)
const TALL_H = 4; // a top standing more than this over the terrain that no line reaches is a tall obstacle: ridden into cleanly, its top not reachable from the ground
const RAILOK = /^(BX|ST|PANEL)/; // the features that carry a rail (a box, a stair, the panel): a grind on that rail over the top counts as riding it
const MAXLINES = +(process.env.HOP_LINES || 120), HOP_STEP = 1.6; // a hop clears at most this much; a taller top is "tall" (an obstacle), not a hop-on
const all = [...BUILT.ROOFS.filter((r) => !/^(GATE|LIFT|PROP)/.test(r.id)).map((r) => ({ id: r.id.split('.')[0], s: r.surface })), ...BUILT.MESH_SURFACES.map((m) => ({ id: m.id.split('.')[0], s: m }))];
let gi = -1;
for (const g of groups.values()) {
  gi++;
  if (ONLY && !ONLY.has(g.id)) continue;
  if (SHARD && gi % SHARD[1] !== SHARD[0]) continue;
  const x0 = Math.min(...g.tops.map((s) => s.x0)), x1 = Math.max(...g.tops.map((s) => s.x1)), z0 = Math.min(...g.tops.map((s) => s.z0)), z1 = Math.max(...g.tops.map((s) => s.z1));
  // the floor that carries a line start: the terrain and the other features' tops (not this one's own) at most `maxY` high
  const others = all.filter((q) => q.id !== g.id).map((q) => q.s);
  const floorAt = (x, z, maxY) => { let f = hfAt(x, z); for (const q of others) { const t = meshTopAt(q, x, z); if (t > -1e8 && t <= maxY && t > f) f = t; } return f; };
  // targets: up-facing top triangles that stand at least 0.3 m over the terrain, largest first, 8 spread out (a sphere has tiny triangles: no size floor)
  const tg = [];
  for (const sf of g.tops) for (let i = 0; i + 8 < sf.tri.length; i += 9) {
    const t = sf.tri, ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], uz = t[i + 5] - t[i + 2], vx = t[i + 6] - t[i], vy = t[i + 7] - t[i + 1], vz = t[i + 8] - t[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
    const mx = (t[i] + t[i + 3] + t[i + 6]) / 3, my = (t[i + 1] + t[i + 4] + t[i + 7]) / 3, mz = (t[i + 2] + t[i + 5] + t[i + 8]) / 3;
    if (len > 1e-9 && Math.abs(ny) / len > 0.7 && my - base(mx, mz) > 0.3) tg.push([mx, my, mz, len, Math.abs(ny) / len]);
  }
  tg.sort((a, b) => (b[4] > 0.85) - (a[4] > 0.85) || (tg.length > 2000 ? b[1] - a[1] : b[3] - a[3])); // (a tessellated ball: highest first) flat tops first, then the tilted ones (a tilted arm of the big X), then by size
  const pick = [];
  for (const q of tg) if (pick.length < 8 && pick.every((p) => Math.hypot(p[0] - q[0], p[2] - q[2]) > 1.5)) pick.push(q);
  const big = [];
  for (const q of tg.slice().sort((a, b) => b[3] - a[3])) if (big.length < 3 && big.every((p) => Math.hypot(p[0] - q[0], p[2] - q[2]) > 1.5)) big.push(q); // (the largest triangles: the aims of the footprint lines)
  const EXT = Math.max(x1 - x0, z1 - z0); // (the abort distance of a line that has left the feature behind: 35 m past its extent)
  const cx = pick[0]?.[0] ?? (x0 + x1) / 2, cz = pick[0]?.[2] ?? (z0 + z1) / 2;
  // the long axis of the feature's tops (a thin box is ridden along its length): its heading, and the opposite
  let sxx = 0, szz = 0, sxz = 0, mx0 = 0, mz0 = 0;
  for (const q of tg) { mx0 += q[0]; mz0 += q[2]; }
  mx0 /= tg.length || 1; mz0 /= tg.length || 1;
  for (const q of tg) { const dx = q[0] - mx0, dz = q[2] - mz0; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
  const axisH = Math.PI / 2 - 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const heads = [0, 1, 2, 3, 4, 5, 6, 7].map((a) => a * Math.PI / 4).concat([axisH, axisH + Math.PI]);
  // every candidate line: (target, heading, start 6 / 12 / 20 m back, the floor under the start); the step = the target's top over that floor
  const cand = [];
  for (const q of pick) for (const h of heads) for (const back of [20, 12, 6]) {
    const sx = Math.sin(h), sz = Math.cos(h), x = q[0] - sx * back, z = q[2] - sz * back, f = floorAt(x, z, q[1] + 0.4), step = q[1] - f;
    cand.push({ q, h, back, x, z, f, step, carried: f > hfAt(x, z) + 0.3 });
  }
  const minStep = cand.length ? Math.min(...cand.map((c) => c.step)) : null;
  let res = null, tried = 0, hits = 0, how = 'none', railHits = 0;
  const t0 = Date.now(), budget = +(process.env.HOP_MS || 15000);
  // lines: the hop-able ones first (step <= HOP_STEP), spread over headings and targets; ground starts before carried ones
  const order = cand.filter((c) => c.step <= HOP_STEP).sort((a, b) => (a.carried - b.carried) || (a.back < b.back ? 1 : -1));
  const seenKey = new Set();
  outer: for (const c of order) for (const v of [9, 13]) for (const tap of [false, true]) {
    if (tried >= MAXLINES || Date.now() - t0 > budget) break outer;
    for (const off of c.carried ? [0] : [0, -2, 2]) {
      const sx = Math.sin(c.h), sz = Math.cos(c.h), x = c.x + sz * off, z = c.z - sx * off;
      const key = `${x.toFixed(1)},${z.toFixed(1)},${c.h.toFixed(2)},${v},${tap}`; if (seenKey.has(key)) continue; seenKey.add(key);
      tried++;
      const r = runLine({ x, z, h: c.h, v, tap, y: c.carried ? c.f : null, aim: c.q, far: 35 + EXT, watch: { tops: g.tops, full: false } });
      if (r.onMax >= 0.25 || (r.railMax >= 0.4 && RAILOK.test(g.id))) {
        const viaRail = r.onMax < 0.25; hits++; if (viaRail) railHits++;
        if (!res) { res = { heading: +(c.h / DEG).toFixed(0), back: c.back, off, v, tap, start: [+x.toFixed(1), +(c.f).toFixed(2), +z.toFixed(1)], step: +c.step.toFixed(2), topMax: +r.topMax.toFixed(2), viaRail }; how = viaRail ? (c.carried ? 'from the carrying floor, via the rail it carries' : 'ground line, via the rail it carries') : c.carried ? 'from the carrying floor' : 'ground line'; }
        break outer;
      }
    }
  }
  // ground lines at the feature's footprint (a ramp-like top: an arm of the big X climbs at 40 degrees from the snow): from 6, 12 and 20 m back on the terrain, in 10 headings, 3 offsets, 2 speeds, a hop or not, with the steer off and with the heading held (a line across the fall line)
  if (!hits) {
    const t1 = Date.now(), aims = [...big, ...pick.slice(0, 2), [(x0 + x1) / 2, 0, (z0 + z1) / 2]];
    let nA = 0;
    outerA: for (const tap of [false, true]) for (const v of [9, 13]) for (const back of [20, 12, 6]) for (const off of [0, -2, 2]) for (const q of aims) for (const h of heads) for (const hold of [true, false]) {
      if (nA++ >= MAXLINES * 3 || Date.now() - t1 > budget) break outerA;
      const sx = Math.sin(h), sz = Math.cos(h), x = q[0] - sx * back + sz * off, z = q[2] - sz * back - sx * off;
      tried++;
      const r = runLine({ x, z, h, v, tap, hold, aim: q, far: 35 + EXT, maxT: 9, watch: { tops: g.tops, full: false } });
      if (r.onMax >= 0.25 || (r.railMax >= 0.4 && RAILOK.test(g.id))) { hits++; const viaRail = r.onMax < 0.25; if (viaRail) railHits++; res = { heading: +(h / DEG).toFixed(0), back, off, v, tap, hold, start: [+x.toFixed(1), +T.groundAt(x, z).toFixed(2), +z.toFixed(1)], topMax: +r.topMax.toFixed(2), viaRail }; how = viaRail ? 'ground line at the footprint, via the rail it carries' : 'ground line at the footprint'; break outerA; }
    }
  }
  let ok = hits > 0, tall = null, drop = null;
  // pass C: a top that is below the approach terrain or on a cliff (a pillow on a drop) has no sensible ground approach: the rider arrives from the air (a hop or a kicker upslope),
  // 0.5 to 0.7 m above the target, in 8 headings x 2 speeds (4 and 8 m/s), and must land on the top and stay on it for 0.25 s (the top takes a landing)
  if (!ok && pick.length) {
    let n = 0, h2 = 0, first = null;
    dropLoop: for (const q of pick.slice(0, 4)) for (const h of heads.slice(0, 8)) for (const [v, back, up] of [[0.5, 0, 0.4], [4, 1.2, 0.5], [8, 2.2, 0.7]]) {
      const x = q[0] - Math.sin(h) * back, z = q[2] - Math.cos(h) * back;
      let y = Math.max(q[1] + up, T.snowAt(x, z) + up); // (in free air: above this feature's own top at the start, and above the others')
      for (const o of [...g.tops, ...others]) { const t = meshTopAt(o, x, z); if (t > -1e8 && t + up > y && t < q[1] + 6) y = t + up; }
      const r = runLine({ x, z, h, v, tap: false, y, watch: { tops: g.tops, full: false }, maxT: 6 });
      n++; if (r.onMax >= 0.25) { h2++; first = { heading: +(h / DEG).toFixed(0), target: [+q[0].toFixed(1), +q[1].toFixed(2), +q[2].toFixed(1)], v, up }; break dropLoop; }
    }
    drop = { lines: n, hits: h2, first };
    if (h2 > 0) { ok = true; how = 'drop-in from the air (no ground approach in hop range: the top is below the approach terrain or too high to hop)'; }
  }
  // a top higher than a hop over every approach is not a hop-on: it is an obstacle, and must be ridden into cleanly (8 headings x 2 speeds at the nearest target, 8 s): no respawn, no stall,
  // the rider is deflected or carried over and goes on
  let tallH = 0; for (const q of tg) tallH = Math.max(tallH, q[1] - base(q[0], q[2]));
  if (!ok && (tallH > TALL_H || (minStep !== null && minStep > HOP_STEP))) {
    let bad = 0, n = 0, bestMove = 0;
    for (const h of heads.slice(0, 8)) for (const v of [9, 13]) {
      const q = pick[0] || [(x0 + x1) / 2, 0, (z0 + z1) / 2], x = q[0] - Math.sin(h) * 14, z = q[2] - Math.cos(h) * 14, r = runLine({ x, z, h, v, tap: false, maxT: 8, watch: { tops: g.tops, full: true } });
      n++; if (r.respawn || !(r.moved > 4)) bad++; bestMove = Math.max(bestMove, r.moved);
    }
    tall = { minStep: minStep === null ? null : +minStep.toFixed(2), height: +tallH.toFixed(1), lines: n, bad };
    ok = bad === 0; how = ok ? `tall obstacle (${tallH.toFixed(0)} m over the terrain; no ground line or drop-in stays on its top): ridden into from 8 headings, no respawn, no stall` : 'tall: a line respawned or stalled';
  }
  out.surfaces.push({ id: g.id, kind: g.kind, parts: g.tops.length, ok,  hits, railHits, tried, how, first: res, drop, tall, minStep: minStep === null ? null : +minStep.toFixed(2), centre: [+cx.toFixed(1), +cz.toFixed(1)], ms: Date.now() - t0 });
}
out.summary = { kickers: [out.kickers.filter((k) => k.ok).length, out.kickers.length], surfaces: [out.surfaces.filter((s) => s.ok).length, out.surfaces.length], failedKickers: out.kickers.filter((k) => !k.ok).map((k) => k.id), failedSurfaces: out.surfaces.filter((s) => !s.ok).map((s) => s.id), tall: out.surfaces.filter((s) => s.tall).map((s) => s.id) };
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.summary));
