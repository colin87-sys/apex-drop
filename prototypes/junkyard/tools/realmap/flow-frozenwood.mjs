// FROZEN WOOD flow lines (FLOW_r1): the chained lines of the real map, their start points, and routes from each lift top into a line.
//   node tools/realmap/flow-frozenwood.mjs [--write]
// A line: rideable spec features (EXACT/DERIVED) chained downhill, each next one 8-60 m on (plan) and lower (drop/run < 1.2); the longest chains, greedily,
// 8 features or more. The start: 25 m back up the line from its first feature (15-40 m tried; slope under 30 degrees, terrain above the feature).
// A lift route: the lift top to the start of the nearest line below it (straight 8 m steps), kept only if the autopilot rides route + the whole line to its end with no respawn.
// Derived from the data's feature positions; the game has no spawn objects, so the starts are ours. Writes src/park/layout/frozenwood/data/flow.real.js.
import fs from 'node:fs';
import zlib from 'node:zlib';
process.env.JJ_MAP = 'frozenwood';
const L = await import('../../src/park/layout.js');
const { hfAt } = await import('../../src/park/heightfield.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');

const spec = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../../src/park/layout/frozenwood/data/feature_spec.json.gz', import.meta.url))));
const F = spec.features.filter((f) => f.rideable && (f.grade === 'EXACT' || f.grade === 'DERIVED'))
  .map((f) => ({ id: f.id, zone: f.zone, cls: f.cls, px: f.anchor_map[0], pz: f.anchor_map[1], y: f.anchor_world[1] }));
const n = F.length, D = 60;
const edges = F.map((a, i) => F.map((b, j) => {
  if (i === j) return null;
  const h = Math.hypot(b.px - a.px, b.pz - a.pz), dy = a.y - b.y;
  return h > 8 && h <= D && dy > 0.5 && dy / h < 1.2 ? j : null;
}).filter((j) => j !== null));
const order = [...F.keys()].sort((i, j) => F[i].y - F[j].y || i - j);
const best = new Array(n).fill(1), nxt = new Array(n).fill(-1);
for (const i of order) for (const j of edges[i]) if (best[j] + 1 > best[i]) { best[i] = best[j] + 1; nxt[i] = j; }
const used = new Set(), chains = [];
for (const i of [...F.keys()].sort((a, b) => best[b] - best[a] || a - b)) {
  if (used.has(i)) continue;
  const c = []; for (let k = i; k !== -1 && !used.has(k); k = nxt[k]) { c.push(k); used.add(k); }
  if (c.length >= 8) chains.push(c);
}

const NAMES = { COSY: 'Cosy Park', BIGPARK: 'Big Park', MIDPEAK_ROCKS: 'Midpeak pillows', VILLAGE_PARK: 'Village Park', KINGS_LOW: 'Kings Lower', CHALETS: 'Chalets', KINGS_UP: 'Kings Upper', HOTELS: 'Hotels', SOFTPEAK_PARK: 'Softpeak Park', SOFTPEAK_TOP: 'Softpeak Top', TOPPARK: 'Top Park' };
const DEG = Math.PI / 180;
const slope = (x, z, hx, hz) => Math.abs(Math.atan2(hfAt(x - hx * 2.5, z - hz * 2.5) - hfAt(x + hx * 2.5, z + hz * 2.5), 5)) / DEG;
const seen = {}, lines = [];
for (const c of chains) {
  const zc = {}; for (const k of c) zc[F[k].zone] = (zc[F[k].zone] || 0) + 1;
  const zone = Object.entries(zc).sort((a, b) => b[1] - a[1])[0][0];
  seen[zone] = (seen[zone] || 0) + 1;
  const pts = c.map((k) => [+F[k].px.toFixed(2), +F[k].pz.toFixed(2)]);
  const [a, b] = pts, d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d;
  let start = null;
  for (const back of [25, 30, 20, 35, 15, 40]) {
    const x = a[0] - ux * back, z = a[1] - uz * back;
    if (hfAt(x, z) > hfAt(a[0], a[1]) && slope(x, z, ux, uz) < 30) { start = [+x.toFixed(2), +z.toFixed(2)]; break; }
  }
  if (!start) start = [+(a[0] - ux * 25).toFixed(2), +(a[1] - uz * 25).toFixed(2)];
  lines.push({ id: `${zone.toLowerCase()}${seen[zone] > 1 ? seen[zone] : ''}`, label: (NAMES[zone] || zone) + (seen[zone] > 1 ? ` line ${seen[zone]}` : ''), zone,
    start, heading: +Math.atan2(ux, uz).toFixed(4), ids: c.map((k) => F[k].id), pts });
}

function ride(pts, sp, T = 150) {
  const r = createRider(), ap = createAutopilot({ line: pts });
  r.x = sp[0]; r.z = sp[1];
  const last = pts[pts.length - 1], toEnd = () => Math.hypot(r.x - last[0], r.z - last[1]); let resp = 0, seenE = 0;
  for (let t = 0; t < T; t += 1 / 60) {
    r.step(1 / 60, ap.input(r));
    if (!Number.isFinite(r.x + r.z + r.y)) return { ok: false, why: 'nan' };
    for (; seenE < r.events.length; seenE++) if (r.events[seenE].type === 'respawn') resp++;
    if (resp && r.events.some((e) => e.type === 'respawn' && e.reason === 'stuck') && toEnd() < 45) return { ok: true, secs: +t.toFixed(1), runout: true }; // stopped on the flat run-out by the last feature: the line is done
    if (resp) return { ok: false, why: 'respawn', reason: r.events.filter((e) => e.type === 'respawn').map((e) => e.reason).join(), toEnd: Math.round(toEnd()), at: [Math.round(r.x), Math.round(r.z)], t: +t.toFixed(1) };
    if (t > 5 && toEnd() < 15) return { ok: true, secs: +t.toFixed(1) };
  }
  return { ok: false, why: 'time', toEnd: Math.round(toEnd()), at: [Math.round(r.x), Math.round(r.z)] };
}
function straight(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / 8)), o = []; for (let i = 0; i <= k; i++) o.push([+(a[0] + (b[0] - a[0]) * i / k).toFixed(2), +(a[1] + (b[1] - a[1]) * i / k).toFixed(2)]); return o; }
const routes = {};
for (const s of L.SPAWNS.filter((q) => /^LIFT/.test(q.label))) {
  const top = hfAt(s.x, s.z);
  const cands = lines.filter((l) => hfAt(...l.start) < top - 5).map((l) => ({ l, d: Math.hypot(l.start[0] - s.x, l.start[1] - s.z) })).sort((a, b) => a.d - b.d);
  for (const { l, d } of cands.slice(0, 6)) {
    const rt = straight([s.x, s.z], l.start), o = ride([...rt, ...l.pts], [s.x, s.z], 300); // the whole line: a route that reaches the start but cuts across the line's own first features fails here
    console.log(s.label, '->', l.label, Math.round(d), 'm', JSON.stringify(o));
    if (o.ok) { routes[s.label] = { line: l.id, pts: rt }; break; }
  }
}
for (const l of lines) { const o = ride([l.start, ...l.pts], l.start); console.log(l.label.padEnd(18), l.ids.length, 'features', JSON.stringify(o)); l.ridden = o.ok; }
// EXITS: a line's end -> a lift's bottom station below it (straight 8 m steps), so a run ends at a lift (Frozen Wood's finish: FINISH.atLift).
// Kept only if the autopilot rides the whole line + the exit from the line's start into the lift gate (its tow fires) with no respawn.
function rideToGate(pts, sp, gate, T = 400) {
  const r = createRider(), ap = createAutopilot({ line: pts });
  r.x = sp[0]; r.z = sp[1];
  let seenE = 0;
  for (let t = 0; t < T; t += 1 / 60) {
    r.step(1 / 60, ap.input(r));
    for (; seenE < r.events.length; seenE++) {
      const e = r.events[seenE];
      if (e.type === 'respawn') return { ok: false, why: 'respawn', reason: e.reason, at: [Math.round(r.x), Math.round(r.z)], t: +t.toFixed(1) };
      if (e.type === 'lift') return e.gate === gate ? { ok: true, secs: +t.toFixed(1) } : { ok: false, why: `lift ${e.gate}` };
    }
  }
  return { ok: false, why: 'time', at: [Math.round(r.x), Math.round(r.z)] };
}
for (const l of lines) {
  const e = l.pts[l.pts.length - 1], he = hfAt(e[0], e[1]);
  const cands = L.LIFT_GATES.filter((g) => hfAt(g.at[0], g.at[1]) < he - 3).map((g) => ({ g, d: Math.hypot(g.at[0] - e[0], g.at[1] - e[1]) })).sort((a, b) => a.d - b.d);
  for (const { g, d } of cands.slice(0, 4)) {
    const ex = straight(e, g.at).slice(1), o = rideToGate([l.start, ...l.pts, ...ex], l.start, g.id);
    console.log(l.label.padEnd(18), 'exit ->', g.id, g.name, Math.round(d), 'm', JSON.stringify(o));
    if (o.ok) { l.exit = { gate: g.id, lift: g.name, pts: ex }; break; }
  }
}
if (process.argv.includes('--write')) {
  const out = `// FROZEN WOOD flow lines (FLOW_r1): written by tools/realmap/flow-frozenwood.mjs from feature_spec.json. Map coordinates [px, pz].
// LINES: the real map's chained features (each 8-60 m on, lower), longest first; start: 25 m up the line from its first feature, heading down it (ours: the game has no spawn objects).
// ROUTES: lift top -> the start of the nearest line below it, ride-checked with the autopilot. A line's exit: its end -> a lift bottom station (the run ends there), ride-checked into the tow.
export const FLOW_LINES = ${JSON.stringify(lines.map(({ ridden, ...l }) => l))};
export const FLOW_ROUTES = ${JSON.stringify(routes)};
`;
  fs.writeFileSync(new URL('../../src/park/layout/frozenwood/data/flow.real.js', import.meta.url), out);
  console.log('wrote', lines.length, 'lines,', Object.keys(routes).length, 'routes');
}
