// THREE LINES playtest audit: does every feature work for a player, not only for the autopilot on its guide?
//   node tools/threelines/audit.mjs [line ...] [--json out.json]
// 1. The whole line from the hub with the autopilot (the line as built): which features are met, and how (air, rail, on a roof or a wall).
// 2. Each feature on its own, as a player would come at it: from 30 m up the line at the speed the whole line has there, started 0, 1 and 2 m to
//    either side of the guide, and ridden three ways: 'guide' (the autopilot: the line's own lead-ins), 'aim' (a finger steering straight at the
//    feature's entry, no lead-in) and 'aim+tap' (the same with a tap 1.5 m before a kicker's lip or 3 m before a rail's entry).
//    A hit: a kicker taken off and landed with no respawn; a rail ground; a stairs, box, ledge or wall ridden on (feet 0.4 m above the snow inside its
//    footprint, or on a wall). The rate is hits out of the five starts.
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const { groundAt, snowAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const B = await import('../../src/park/layout/threelines/build.js');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR;
const args = process.argv.slice(2), jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const base = (id) => String(id).split('.')[0];

function footprints(line) {
  const P = line.toUpperCase() + '-', m = {};
  for (const q of L.ROOFS || []) {
    if (!String(q.id).startsWith(P)) continue;
    const id = base(q.id), b = m[id] || (m[id] = [1e9, 1e9, -1e9, -1e9]);
    for (let i = 0; i < q.tri.length; i += 3) { b[0] = Math.min(b[0], q.tri[i]); b[1] = Math.min(b[1], q.tri[i + 2]); b[2] = Math.max(b[2], q.tri[i]); b[3] = Math.max(b[3], q.tri[i + 2]); }
  }
  return m;
}
const inBox = (b, x, z, pad = 0) => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad;

/** what the rider is doing on feature `id` this step (kicker / rail ids come from events; roofs by footprint) */
function watcher(boxes) {
  const met = new Map();
  const RANK = { on: 1, wall: 2, air: 3, rail: 3, respawn: 9 };
  const note = (id, how, t, v) => { const k = base(id); if (!met.has(k) || RANK[how] > RANK[met.get(k).how]) met.set(k, { how, t, v }); };
  let seen = 0, lastTake = null;
  return {
    met,
    step(r, t) {
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'grind') note(e.rail, 'rail', t, r.speedNow / SF);
        if (e.type === 'takeoff' && e.from && e.kind !== 'rail-end') lastTake = { id: e.from, t, v: Math.hypot(r.vx, r.vy, r.vz) / SF };
        if (e.type === 'land' && lastTake) { note(lastTake.id, 'air', lastTake.t, lastTake.v); lastTake = null; }
        if (e.type === 'respawn') note('respawn@' + t.toFixed(1), 'respawn', t, 0);
      }
      if (r.mode !== 'RIDE') return;
      for (const [id, b] of Object.entries(boxes)) {
        if (!inBox(b, r.x, r.z)) continue;
        const up = r.y - snowAt(r.x, r.z);
        if (Math.abs(r.wallTheta || 0) > 0.35) note(id, 'wall', t, r.speedNow / SF);
        else if (up > 0.4) note(id, 'on', t, r.speedNow / SF);
      }
    },
  };
}

function wholeLine(line, maxT = 140) {
  const sp = L.SPAWNS.find((q) => q.line === line);
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line }), w = watcher(footprints(line));
  const trace = [];
  let t = 0, lift = null, seen = 0;
  while (t < maxT && !lift) {
    r.step(DT, ap.input(r)); t += DT; w.step(r, t * SF);
    for (; seen < r.events.length; seen++) if (r.events[seen].type === 'lift') lift = t * SF;
    if (Math.round(t / DT) % 12 === 0) trace.push([r.x, r.z, r.mode === 'RIDE' ? r.speedNow : Math.hypot(r.vx, r.vz)]);
  }
  return { met: w.met, trace, lift, end: { x: r.x, z: r.z, t: t * SF } };
}

function features(line) {
  const recs = B.builtRecords().filter((r) => r.line === line);
  const boxes = footprints(line);
  const out = [];
  for (const rec of recs) {
    const k = L.KICKERS.find((q) => q.id === rec.id), rl = L.RAILS.find((q) => q.id === rec.id);
    let entry = null, kind = null, dir = null;
    if (k) { kind = 'kicker'; entry = k.c; dir = k.rot * Math.PI / 180; }
    else if (rl) { kind = 'rail'; entry = [rl.pts[0][0], rl.pts[0][1]]; dir = Math.atan2(rl.pts[1][0] - rl.pts[0][0], rl.pts[1][1] - rl.pts[0][1]); }
    else if (boxes[rec.id]) { const b = boxes[rec.id]; kind = 'surface'; entry = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
    if (!entry) { out.push({ id: rec.id, name: rec.name, role: rec.role, kind: 'missing' }); continue; }
    out.push({ id: rec.id, name: rec.name, role: rec.role, order: rec.order, kind, entry, dir, box: boxes[rec.id] || null });
  }
  return out;
}

function probe(line, f, trace, mode, side) {
  const pts = L.LINES[line];
  // the guide point nearest the entry, then 30 m back along the guide
  let bi = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - f.entry[0], p[1] - f.entry[1]); if (d < bd) { bd = d; bi = i; } });
  let si = bi, acc = 0; while (si > 0 && acc < 30) { acc += Math.hypot(pts[si][0] - pts[si - 1][0], pts[si][1] - pts[si - 1][1]); si--; }
  const p0 = pts[si], p1 = pts[Math.min(si + 1, pts.length - 1)];
  const h = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
  const x0 = p0[0] + Math.cos(h) * side, z0 = p0[1] - Math.sin(h) * side;
  let tv = 10 * SF, td = 1e9; for (const q of trace) { const d = Math.hypot(q[0] - x0, q[1] - z0); if (d < td) { td = d; tv = q[2]; } }
  const heading = mode === 'guide' ? h : Math.atan2(f.entry[0] - x0, f.entry[1] - z0);
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading } });
  r.speed = Math.max(tv, 4 * SF);
  const ap = mode === 'guide' ? createAutopilot({ line }) : null;
  const w = watcher(f.box ? { [f.id]: f.box } : {});
  let t = 0, tapped = false, passed = false, close = 1e9;
  while (t < 12) {
    let inp;
    if (ap) inp = ap.input(r);
    else {
      // a finger: steer at the entry (then along the feature's own direction once within 6 m), no more than full lock
      const d = Math.hypot(f.entry[0] - r.x, f.entry[1] - r.z);
      const want = d > 6 || f.dir == null ? Math.atan2(f.entry[0] - r.x, f.entry[1] - r.z) : f.dir;
      inp = { steer: r.mode === 'RIDE' ? Math.max(-1, Math.min(1, wrap(want - r.heading) * 2.2)) : 0 };
      if (mode === 'aim+tap' && !tapped && r.mode === 'RIDE' && d < (f.kind === 'kicker' ? 1.5 : f.kind === 'rail' ? 3 : 2)) { inp.pop = true; tapped = true; }
    }
    r.step(DT, inp); t += DT; w.step(r, t * SF);
    if (process.env.AUDIT_DEBUG === f.id + ':' + mode + ':' + side) for (const e of r.events.splice(0)) console.log(t.toFixed(2), e.type, e.from || e.rail || '', e.kind || '', e.reason || '', (r.speedNow / SF).toFixed(1), r.x.toFixed(1), r.z.toFixed(1), r.y.toFixed(1));
    if (w.met.has(base(f.id)) && !passed) passed = t;
    close = Math.min(close, Math.hypot(r.x - f.entry[0], r.z - f.entry[1]));
    if (passed && t - passed > 3) break;
    // well past the entry along the line and not on it: a miss
    if (!passed && r.mode === "RIDE" && Math.hypot(r.x - f.entry[0], r.z - f.entry[1]) > 40 && t > 4) break;
  }
  const m = w.met.get(base(f.id));
  const respawn = [...w.met.keys()].some((k) => k.startsWith('respawn'));
  const other = [...w.met.keys()].filter((k) => k !== base(f.id) && !k.startsWith('respawn'));
  return { hit: !!m && !respawn, how: m?.how || null, respawn, v0: r.speed / SF, close, other, side, mode };
}

const report = {};
for (const line of LINESEL.length ? LINESEL : ['petrov', 'peak', 'maple']) {
  const run = wholeLine(line);
  const F = features(line);
  const rows = [];
  for (const f of F) {
    if (f.kind === 'missing') { rows.push({ ...f, whole: null }); continue; }
    const m = run.met.get(base(f.id));
    const res = {};
    for (const mode of ['guide', 'aim', 'aim+tap']) {
      const sides = [-2, -1, 0, 1, 2].map((s) => probe(line, f, run.trace, mode, s));
      res[mode + '_miss'] = sides.filter((q) => !q.hit).map((q) => ({ side: q.side, close: +q.close.toFixed(1), respawn: q.respawn, how: q.how }));
      res[mode] = { rate: sides.filter((q) => q.hit).length, how: [...new Set(sides.map((q) => q.how).filter(Boolean))].join('/'), respawns: sides.filter((q) => q.respawn).length };
    }
    rows.push({ id: f.id, name: f.name, role: f.role, order: f.order, kind: f.kind, whole: m ? `${m.how} @${m.t.toFixed(1)}s ${m.v.toFixed(1)}m/s` : '-', misses: Object.fromEntries(Object.entries(res).filter(([k]) => k.endsWith('_miss'))), ...Object.fromEntries(Object.entries(res).filter(([k]) => !k.endsWith('_miss')).map(([k, v]) => [k, `${v.rate}/5${v.how ? ' ' + v.how : ''}${v.respawns ? ' R' + v.respawns : ''}`])) });
  }
  const resp = [...run.met.keys()].filter((k) => k.startsWith('respawn'));
  report[line] = { lift: run.lift, end: run.end, respawns: resp, rows };
  console.log(`\n== ${line}: lift ${run.lift ? run.lift.toFixed(1) + ' s' : 'NOT reached'}${resp.length ? ', respawns ' + resp.join(' ') : ''}`);
  console.table(rows.map((q) => ({ id: q.id.replace(/^[A-Z]+-/, ''), name: String(q.name).slice(0, 24), role: q.role, kind: q.kind, whole: q.whole, guide: q.guide, aim: q.aim, 'aim+tap': q['aim+tap'] })));
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(report, null, 1));
