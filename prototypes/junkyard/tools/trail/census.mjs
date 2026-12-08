// TRAIL census (plan, PR 1): ride each line with the real rider code and find where a rider who lets go ends up.
//   node tools/trail/census.mjs <map> [line ...] [--out dir] [--write]
// The autopilot rides the line from the start. After every line feature (when the rider is on the ground past the feature's exit) it lets go of the controls
// for 6 s, three times: no steer, steer held 30 percent right, steer held 30 percent left. A run that ends more than 15 m from the line marks a leave zone: its side
// (left or right as the rider faces down the line), its end point and the heading it was travelling. Also records where each line kicker is actually landed
// (the landing box follows the ridden landing). --out: census.json (every run, with its track) and the top-down picture's data; --write: the committed
// data (src/park/layout/<map>/data/trail_census.js: landings and zones only). Deterministic: the same code gives the same file.
import fs from 'node:fs';
import { loadMap } from './maps.mjs';
const args = process.argv.slice(2), arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const map = args[0] || 'threelines', out = arg('--out', null), write = args.includes('--write');
const M = await loadMap(map);
const { getTrail } = M.adapter;
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const L = await import('../../src/park/layout.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const { nearestS, lateral } = await import('../../src/park/trail/geom.js');
const T = getTrail(); // (with the committed census: only its geometry is used here)
const P = T.P.census, DT = 1 / 120;
const lines = args.slice(1).filter((a) => M.lines.includes(a)); if (!lines.length) lines.push(...M.lines);
const r2 = (v) => Math.round(v * 100) / 100;


/** From the let-go end: steer for the line (a point RET.ahead m further down it) for up to RET.secs s, recording the path every 0.25 s, until the rider is within RET.rejoin m of the line on the ground. */
const RET = { secs: 14, ahead: 22, rejoin: 3, gain: 1.6, sign: Number(process.env.RET_SIGN || 1) };
function rideBack(r, R, from) {
  const path = [[r2(r.x), r2(r.z)]]; let bi = from, ok = false, ended = null;
  for (let step = 0; step < RET.secs * 120; step++) {
    let bd = Infinity, bj = bi; for (let i = Math.max(0, bi - 60); i < Math.min(R.n, bi + 200); i++) { const d = (R.x[i] - r.x) ** 2 + (R.z[i] - r.z) ** 2; if (d < bd) { bd = d; bj = i; } } bi = bj;
    if (Math.sqrt(bd) < RET.rejoin && r.mode === 'RIDE') { ok = true; ended = bi; break; }
    const t = Math.min(R.n - 1, bi + RET.ahead), want = Math.atan2(R.x[t] - r.x, R.z[t] - r.z), h = r.mode === 'RIDE' ? r.heading : Math.atan2(r.vx, r.vz);
    const err = Math.atan2(Math.sin(want - h), Math.cos(want - h));
    r.step(DT, { steer: Math.max(-1, Math.min(1, RET.sign * RET.gain * err)) });
    if (r.events.some((e) => e.type === 'respawn')) break;
    if (step % 30 === 29) path.push([r2(r.x), r2(r.z)]);
  }
  path.push([r2(r.x), r2(r.z)]);
  return { ok, s: ended === null ? null : r2(ended * R.step), path };
}

function simulate(line, G, upTo, steer, track, ret = false) {
  const sp = L.SPAWNS.find((q) => q.line === line);
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line });
  const R = G.R, kickers = new Set(G.features.filter((f) => f.kind === 'kicker').map((f) => f.id)); let bi = 0, seen = 0, step = 0, lastTake = null, free = null, respawned = false;
  const landings = {}, trig = {}, last = { x: r.x, z: r.z };
  const maxSteps = 90 * 120;
  while (step < maxSteps) {
    const letGo = free !== null;
    const inp = letGo ? { steer } : ap.input(r);
    r.step(DT, inp); step++;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && e.from) lastTake = e.from;
      if (e.type === 'land' && !e.rail && lastTake && kickers.has(lastTake) && !landings[lastTake]) landings[lastTake] = [r2(e.x), r2(e.z)];
      if (e.type === 'respawn') respawned = true;
      if (e.type === 'lift') return { done: true, landings, trig, step, respawned, end: [r.x, r.z] };
    }
    if (respawned) return { landings, trig, step, respawned, end: [last.x, last.z], heading: r.heading, free };
    last.x = r.x; last.z = r.z;
    if (free === null) {
      let bd = Infinity, bj = bi; for (let i = bi; i < Math.min(R.n, bi + 40); i++) { const d = (R.x[i] - r.x) ** 2 + (R.z[i] - r.z) ** 2; if (d < bd) { bd = d; bj = i; } } bi = bj;
      for (const f of G.features) if (trig[f.id] === undefined && r.mode === 'RIDE' && bi >= f.sExit + 2 && bi > f.sEntry) trig[f.id] = step;
      if (upTo && step >= upTo) free = step;
    } else {
      if (track && (step - free) % 30 === 0) track.push([r2(r.x), r2(r.z)]);
      if (step - free >= P.letGo * 120) {
        const o = { landings, trig, step, respawned, end: [r.x, r.z], heading: Math.atan2(r.vx, r.vz), free, mode: r.mode };
        if (ret) o.ret = rideBack(r, R, bi); // (the way back, ridden: the rider steers for a point on the line and the path it takes is drawn)
        return o;
      }
    }
  }
  return { landings, trig, step, respawned, end: [r.x, r.z], free };
}

const result = { map, rules: P, lines: {} };
for (const line of lines) {
  const G = T.graph.lines[line], whole = simulate(line, G, 0, 0);
  const runs = [], zones = [];
  for (const f of G.features) {
    const at = whole.trig[f.id]; if (at === undefined) { runs.push({ feature: f.id, skipped: 'the rider is not on the ground past it' }); continue; }
    const ends = [];
    for (const steer of [0, P.steer, -P.steer]) {
      const track = [], o = simulate(line, G, at, steer, track, true);
      const n = nearestS(G.R, o.end[0], o.end[1]), lat = lateral(G.R, n.s, o.end[0], o.end[1]);
      const run = { feature: f.id, steer, end: [r2(o.end[0]), r2(o.end[1])], dist: r2(n.d), s: r2(n.s), side: lat >= 0 ? 'right' : 'left', heading: r2(o.heading ?? 0), respawned: !!o.respawned, track, ret: o.ret };
      runs.push(run); if (n.d > P.leaveDist) ends.push(run);
    }
    if (ends.length) {
      const far = ends.reduce((a, b) => (b.dist > a.dist ? b : a));
      const z = { features: [f.id], side: far.side, sFeature: r2(f.sExit), dist: far.dist, ends: ends.map(({ steer, end, dist, s, side, heading, respawned, ret }) => ({ steer, end, dist, s, side, heading, respawned, ret: ret && ret.ok ? { s: ret.s, path: ret.path } : null })) };
      // features close together on the same side share one zone (one fence, one return path): the zone keeps the farthest end of each side
      const prev = zones[zones.length - 1];
      if (prev && prev.side === z.side && z.sFeature - prev.sFeature < P.mergeWithin) { prev.features.push(f.id); prev.ends.push(...z.ends); prev.dist = Math.max(prev.dist, z.dist); } else zones.push(z);
    }
  }
  result.lines[line] = { landings: whole.landings, features: G.features.map((f) => f.id), runs, zones, lift: !!whole.done };
  console.log(line, 'landings', Object.keys(whole.landings).length, '/', G.features.filter((f) => f.kind === 'kicker').length, 'zones', zones.map((z) => `${z.features.map((q) => q.split('-')[1]).join('+')} ${z.side} ${z.dist}m`).join(', ') || 'none', whole.done ? '(lift reached)' : '(no lift)');
}
if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/census.json`, JSON.stringify(result)); console.log('wrote', `${out}/census.json`); }
if (write) {
  const data = { landings: {}, zones: {} };
  for (const [line, c] of Object.entries(result.lines)) { Object.assign(data.landings, c.landings); data.zones[line] = c.zones; }
  fs.writeFileSync(M.data, `// The ridden census (tools/trail/census.mjs ${map}): where each line kicker is landed, and the leave zones (a rider who lets go for 6 s ends over 15 m from the line). Generated.\nexport default ${JSON.stringify(data)};\n`);
  console.log('wrote', M.data);
}
void ADAPT;
