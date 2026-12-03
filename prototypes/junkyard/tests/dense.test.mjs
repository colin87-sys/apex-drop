// Dense park (docs-plan/V2-CHANGES.md, "Dense park"): every beat of every line stands in a field of alternatives.
// - The counts: a floor of usable features per zone (kickers, rails and wall rides, quarters and banks, spines,
//   rideable boxes, bonk targets), and at least 6 of them in view ahead from every point of the main line.
// - The alt lines: EVERY alternative feature is ridden from its line. The rider starts on the line, where (and as
//   fast as) the line's own autopilot rides it, steers to the feature with one line of points and at most one
//   gesture (a pop for a bonk), uses it, comes down without a respawn and rides on for 3 s.
// - The fields keep off the lines: no alternative within 4 m of any suggested line (so the line's autopilots ride
//   exactly as before: tests/lines.test.mjs is unchanged).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRider, MODE } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { RAIL_Q_BY_ID, railAt } from '../src/sim/railQuery.js';
import * as L from '../src/park/layout.js';
import { kickerSpan } from '../src/park/layout.js';
import { solidAt } from '../src/park/solids.js';
import { snowAt, shapeInfo } from '../src/park/terrain.js';
import { FOOTPRINTS, distanceTo, toWorldFrame, rotFrame, quarterExtent } from '../src/park/footprints.js';

const DT = 1 / 120;
const DEG = Math.PI / 180;
const zoneOf = (x, z) => (L.ZONES.find((q) => x >= q.px[0] && x < q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;

/** Every usable feature: [id, px, pz, kind, alt]. A funbox's bar and its box are one feature (the box). */
export function usable() {
  const out = [];
  for (const k of L.KICKERS) out.push([k.id, k.c[0], k.c[1], 'kicker', !!k.alt]);
  for (const r of L.RAILS) if (!(r.group && L.BOXES.some((b) => b.id === r.group && b.kind === 'funbox'))) out.push([r.id, r.pts[0][0], r.pts[0][1], r.shape === 'wall' ? 'wall' : 'rail', !!r.alt]);
  for (const q of L.QUARTERS) out.push([q.id, q.c ? q.c[0] : q.lipPx, q.c ? q.c[1] : (q.pz0 + q.pz1) / 2, 'quarter', !!q.alt]);
  for (const s of L.SPINES) out.push([s.id, s.px, s.pzPeak, 'spine', !!s.alt]);
  for (const b of L.BOXES) if (b.roofRide || b.kind === 'box' || b.kind === 'funbox') out.push([b.id, b.c[0], b.c[1], 'box', !!b.alt]);
  for (const b of L.BONKS) out.push([b.id, b.at[0], b.at[1], 'bonk', !!b.alt]);
  return out;
}

// The floor per zone (the zone table's names). Before the dense park: Windlip 2, Three Sisters 3, Crossroads 5,
// Blocktown 20, The Fork 4, Proving Line 21, Scrap Garden 35, Last Send 2, Flume 2, Backcountry 3, Crane Yard 11,
// The Courts 17, The Trough 7, The Luge 1 (V2-CHANGES, "Dense park", has the after counts).
// (built in stages: a zone is listed once its fields are in)
const FLOOR = {
  'WINDLIP RIDGE': 14, 'THREE SISTERS': 16, 'THE CROSSROADS': 14, 'THE FLUME': 10, 'BACKCOUNTRY': 10,
  'BLOCKTOWN': 40, 'THE FORK': 14, 'PROVING LINE': 55, 'SCRAP GARDEN': 40, 'THE LAST SEND': 12,
};
const VIEW_TO = 2080; // the main line is checked down to here (the stages built so far)

export function zoneCounts() {
  const c = {};
  for (const [, x, z] of usable()) { const n = zoneOf(x, z); c[n] = (c[n] || 0) + 1; }
  return c;
}

test('dense park: a floor of usable features in every zone', () => {
  const c = zoneCounts();
  const low = Object.entries(FLOOR).filter(([n, f]) => (c[n] || 0) < f).map(([n, f]) => `${n} ${c[n] || 0} < ${f}`);
  assert.deepEqual(low, [], JSON.stringify(c));
});

test('dense park: at least 6 usable features in view ahead from every point of the main line', () => {
  const U = usable();
  const P = L.LINES.main;
  const bad = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 10));
    for (let j = 0; j < n; j++) {
      const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n;
      if (z > 2080 || z > VIEW_TO) continue; // past the Last Send's lip only the out-run and the arch are ahead
      // ahead 12 to 170 m, inside a 74 degree wedge (the chase camera's view across) plus 8 m
      const seen = U.filter(([, fx, fz]) => fz > z + 12 && fz < z + 170 && Math.abs(fx - x) <= 0.75 * (fz - z) + 8).length;
      if (seen < 6) bad.push(`(${x.toFixed(0)}, ${z.toFixed(0)}): ${seen}`);
    }
  }
  assert.deepEqual(bad, []);
});

// ---- the fields keep off the lines ----
const ALTS = [
  ...L.KICKERS.filter((f) => f.alt), ...L.RAILS.filter((f) => f.alt), ...L.QUARTERS.filter((f) => f.alt),
  ...L.SPINES.filter((f) => f.alt), ...L.BOXES.filter((f) => f.alt), ...L.BONKS.filter((f) => f.alt), ...L.MOUNDS.filter((f) => f.alt),
];

test('dense park: no alternative within 4 m of a suggested line, every one tied to a beat', () => {
  const bad = [];
  const fps = FOOTPRINTS.filter((f) => ALTS.some((a) => a.id === f.id || a.id === f.group));
  for (const [name, P] of Object.entries(L.LINES)) {
    if (/^garden/.test(name)) continue; // the Scrap Garden's own lines: its fields keep to the Garden's own rules
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let j = 0; j <= n; j++) {
        const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n;
        for (const f of fps) if (distanceTo(f, x, z) < 4) bad.push(`${f.id} ${distanceTo(f, x, z).toFixed(1)} m from ${name} at (${x.toFixed(0)}, ${z.toFixed(0)})`);
      }
    }
  }
  for (const a of ALTS) if (!a.beat) bad.push(`${a.id}: no beat`);
  assert.deepEqual([...new Set(bad)].slice(0, 30), []);
});

// ---- the alt lines ----
// Where each line's autopilot is on the snow, and how fast: one ride of each line with no wobble.
function trace(line) {
  const r = createRider();
  const ap = createAutopilot({ line });
  const out = [];
  for (let t = 0; t < 240 && r.z < 2280; t += DT) {
    r.step(DT, ap.input(r));
    if (r.mode === MODE.RIDE && Math.floor(t * 10) !== Math.floor((t - DT) * 10)) out.push({ x: r.x, z: r.z, speed: r.speed, heading: r.heading, line });
  }
  return out;
}
let SAMPLES = null;
const samples = () => (SAMPLES ||= ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft'].flatMap(trace));

/** How an alternative is approached: [entry px, pz], the direction (heading) it is ridden, the points after it. */
export function approach(f) {
  const dirPt = (h, d, [x, z]) => [x + Math.sin(h) * d, z + Math.cos(h) * d];
  if (f.c && f.L) { // a kicker, turned by rot
    const s = kickerSpan(f), h = (f.rot || 0) * DEG;
    const fr = rotFrame(f);
    const entry = toWorldFrame(fr, f.c[0], s.z0), lip = toWorldFrame(fr, f.c[0], s.lip);
    return { entry, h, pts: [dirPt(h, -22, entry), dirPt(h, -8, entry), entry, lip, dirPt(h, 30, lip)], hit: (e) => e.type === 'takeoff' && e.from === f.id };
  }
  if (f.pts) { // a rail or a wall ride: the autopilot lines up on it and follows it to its end
    const a = f.pts[0], b = f.pts[f.pts.length - 1], h = Math.atan2(f.pts[1][0] - a[0], f.pts[1][1] - a[1]);
    const hb = Math.atan2(b[0] - f.pts[f.pts.length - 2][0], b[1] - f.pts[f.pts.length - 2][1]);
    return { entry: [a[0], a[1]], h, pts: [dirPt(h, -12, a), [a[0], a[1]], [b[0], b[1]], dirPt(hb, 25, b)], hit: (e) => e.type === 'grind' && e.rail === f.id };
  }
  if (f.lipPx !== undefined) { // a quarter: ride into its face at 40 degrees
    const side = f.side || 1, mid = (f.pz0 + f.pz1) / 2, foot = quarterExtent(f).x0;
    const entry = [foot - side * 10, mid - 12];
    return { entry, h: side * 40 * DEG, pts: [[entry[0] - side * 4, entry[1] - 8], entry, [f.lipPx + side * 3, mid + 2]], end: true, hit: (e) => e.type === 'takeoff' && e.from === f.id };
  }
  if (f.pzPeak !== undefined) { // a spine: ridden over its crest
    return { entry: [f.px, f.pz0], h: 0, pts: [[f.px, f.pz0 - 14], [f.px, f.pz0], [f.px, f.pz1 + 25]], hit: (e) => e.type === 'takeoff' && e.from === f.id, on: (r) => r.z > f.pzPeak - 1 && Math.abs(r.x - f.px) < f.W / 2 && shapeInfo(r.x, r.z).id === f.id };
  }
  if (f.kind === 'funbox' || f.roofRide) { // up its ramp and across its top
    const z0 = f.c[1] - f.sz / 2;
    return { entry: [f.c[0], z0 - 3], h: 0, pts: [[f.c[0], z0 - 16], [f.c[0], z0 - 3], [f.c[0], f.c[1] + f.sz / 2 + 25]], hit: (e) => (e.type === 'land' && e.surface === f.id) || (e.type === 'grind' && e.rail === `${f.id}b`), on: (r) => { const s = solidAt(r.x, r.z); return s && s.id === f.id && r.y > snowAt(r.x, r.z) + 0.3; } };
  }
  if (f.at) { // a bonk target: off the kicker it stands past (`via`), with a pop at the lip
    const k = L.KICKERS.find((q) => q.id === f.via);
    if (!k) return { entry: f.at, pts: [], hit: () => false, none: `${f.id}: no kicker ${f.via}` };
    return { ...approach(k), bonk: k, hit: (e) => e.type === 'bonk' && e.id === f.id };
  }
  return null;
}

const LINE_KICKS = L.KICKERS.filter((k) => !k.alt);
/** Ride one alternative from its line. Returns null when it was used and ridden away, else why not. A player
 *  chooses where to leave the line: the four line points that suit best (before the feature by about 2.2 times the
 *  distance across, never on the run-in of the line's own kicker) are tried in turn. */
export function rideAlt(f, opts = {}) {
  const a = approach(f);
  if (!a) return null; // a landing mound: ridden as part of its kicker
  const cands = [];
  for (const s of samples()) {
    const ahead = a.entry[1] - s.z, across = Math.abs(a.entry[0] - s.x);
    const want = Math.max(30, 2.2 * across + 15);
    if (ahead < 18 || ahead > want + 80 || Math.abs(s.heading) > 1.2) continue;
    // never on the run-in of a line's own kicker (the rider would be launched before it could steer away)
    if (LINE_KICKS.some((k) => k.c[1] - s.z > -2 && k.c[1] - s.z < 30 && Math.abs(k.c[0] - s.x) < k.W / 2 + 2)) continue;
    cands.push({ s, cost: Math.abs(ahead - want) + across * 0.5 });
  }
  cands.sort((p, q) => p.cost - q.cost);
  // spread the tries: no two starts within 15 m of each other
  const tries = [];
  for (const c of cands) if (tries.length < 4 && tries.every((t) => Math.hypot(t.x - c.s.x, t.z - c.s.z) > 15)) tries.push(c.s);
  if (!tries.length) return `${f.id}: no line sample before it`;
  let why = null;
  for (const start of tries) {
    const o = rideFrom(f, a, start);
    if (opts.trace) return o;
    if (!o.why) return null;
    why ||= o.why;
  }
  return why;
}

function rideFrom(f, a, best) {
  const r = createRider({ spawn: { x: best.x, z: best.z, heading: best.heading } });
  r.speed = best.speed;
  const pts = [[best.x, best.z], ...a.pts];
  const ap = createAutopilot({ line: pts, runOn: !a.end });
  let seen = 0, hitT = -1, landed = false, t = 0, why = null;
  for (; t < 25; t += DT) {
    r.step(DT, ap.input(r));
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (hitT < 0 && a.hit(e)) hitT = t;
      if (hitT >= 0 && e.type === 'takeoff') landed = false;
      if (e.type === 'respawn') why = `respawned (${e.reason}) at (${r.x.toFixed(1)}, ${r.z.toFixed(1)})`;
      if (hitT >= 0 && (e.type === 'land' || e.type === 'grind-end')) landed = true;
    }
    if (hitT < 0 && a.on && a.on(r)) { hitT = t; landed = true; }
    if (why) break;
    if (hitT >= 0 && r.mode === MODE.RIDE && t - hitT > 3) break;
  }
  const out = { r, hitT, landed, t, start: best };
  if (why) out.why = `${f.id}: ${why}`;
  else if (hitT < 0) out.why = `${f.id}: not used (from line ${best.line} at (${best.x.toFixed(0)}, ${best.z.toFixed(0)}), ${best.speed.toFixed(1)} m/s; rider at (${r.x.toFixed(1)}, ${r.z.toFixed(1)}))`;
  else if (r.mode !== MODE.RIDE) out.why = `${f.id}: still ${r.mode} after ${t.toFixed(1)} s`;
  return out;
}

test('the alt lines: every alternative is ridden from its line and ridden away', () => {
  const fails = [];
  for (const f of ALTS) {
    const why = rideAlt(f);
    if (why) fails.push(why);
  }
  assert.deepEqual(fails, []);
});

test('the alt lines: every beat has at least 3 alternatives of at least 2 kinds', () => {
  const beats = {};
  for (const f of ALTS) {
    if (f.pzPeak === undefined && f.peakPz !== undefined) continue; // landing mounds go with their kickers
    // (a ledge, a pipe or a tank is a box to ride, a different thing from a thin rail)
    const kind = f.L ? `kicker${f.rot ? '-hip' : ''}-${f.size}` : f.pts ? (['ledge', 'pipe'].includes(f.shape) ? `ledge-${f.shape}` : `rail-${f.shape}`) : f.lipPx !== undefined ? 'wall' : f.at ? 'bonk' : f.pzPeak !== undefined ? 'spine' : 'box';
    (beats[f.beat] ||= []).push(kind);
  }
  const bad = Object.entries(beats).filter(([, k]) => k.length < 3 || new Set(k.map((s) => s.split('-')[0])).size < 2).map(([b, k]) => `${b}: ${k.join(' ')}`);
  assert.deepEqual(bad, []);
});
