// THREE LINES rail reach audit: does every rail have at least one way on for a phone rider?
//   node tools/threelines/railreach.mjs [peak|maple|petrov ...] [--tries N] [--only go1234,...] [--json out.json] [--md out.md] [--seed S]
//
// connect.mjs measures the pairs a feature points into. A rail that no kicker or rail points at (set 2 to 7 m off a landing, or beside a kicker that a
// big air flies past) never shows up there, so this asks the question per rail: of all the ways a rider could get on it, does at least one work?
//
// For every built rail of a line (first chain, not street scenery), every approach that could plausibly carry a rider onto it:
//   hop     ridden on the snow at either end along the rail's own axis from 25 m back, aim 0 +- 0.6 m off it, a tap 0.15 to 0.5 s before the entry
//           and, if still on the snow 0.3 s later short of 4 m past the entry, a second tap. A run-in that climbs (up to 4 m) starts with the speed
//           that still arrives at 6 m/s real; a steeper climb is no approach
//   K / R   every kicker or rail A whose exit heading points at some point of the rail's first 70 %: 2 to 50 m along A's exit heading, within
//           3 m + 25 % of that across, the rail's own heading within 60 degrees of A's. A long air off a kicker that skips the kicker next to the rail
//           is one of these too (the gap is up to 50 m). Each is ridden with connect.mjs's phone rider (speed, lag, gain, wander, aim and tap errors,
//           and its pop / pop+tap / roll+tap styles), steering for the rail once off A.
// Per approach: OK / tries in which A was used (a hop: OK / tries on the snow at the tap). A rail is reachable when its best approach connects in
// 50 % of tries or more with A used in at least a third of them; strong at 60 %.
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
// --rails2: rails 2 on, as the combined build has it (window.JJ_RAILS2)
if (process.argv.includes('--rails2')) (await import('../../src/config.js')).setRails2(true);
const { groundAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const { railsNear, nearestOnRail } = await import('../../src/sim/railQuery.js');
const C = await import('./connect.mjs');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR, DEG = Math.PI / 180;
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const TRIES = +opt('--tries', 24), SEED = +opt('--seed', 3);
const ONLY = opt('--only', null)?.split(',');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const base = (id) => String(id).split('.')[0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TRACE = !!process.env.RR_TRACE; const TR = [];
export { TR, tryHop, geom };
const short = (id) => String(id).replace(/^[A-Z]+-/, '');

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

function lineSpeed(line) {
  const sp = L.SPAWNS.find((q) => q.line === line && q.label !== 'Hub');
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line }), tr = [];
  for (let t = 0, lift = false; t < 150 && !lift; t += DT) { r.step(DT, ap.input(r)); if (r.events.some((e) => e.type === 'lift')) lift = true; if (Math.round(t / DT) % 12 === 0) tr.push([r.x, r.z, r.speedNow ?? r.speed]); }
  return (x, z) => { let best = 12 * SF, bd = 1e9; for (const q of tr) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; best = q[2]; } } return bd < 60 ? best : 12 * SF; };
}

/** Rail geometry along its plan length. */
function geom(q) {
  const p = q.pts, cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (s) => { s = clamp(s, 0, len); let i = 0; while (i + 2 < cum.length && cum[i + 1] < s) i++; const t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1), a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; };
  return { len, at };
}

/** The hop: on the snow along the rail's axis into one end (dir +1 from its start, -1 from its end), a tap 0.25 s before it. */
function tryHop(q, dir, vRef, R) {
  const g = geom(q), e = g.at(dir > 0 ? 0 : g.len), tx = dir * e.tx, tz = dir * e.tz, h = Math.atan2(tx, tz);
  // the run-in is 25 m of snow, or the clear snow after another rail that lies across it (a rider meaning this rail steers past that one, not onto
  // it: Petrov's Rail 01 go467 crosses Big Red Ledge (2)'s axis 20 m back), at least 10 m
  let back = 25;
  for (let al = -25; al <= -10; al += 0.5) {
    const px = e.x + tx * al, pz = e.z + tz * al;
    for (const o of railsNear(px, pz, [])) {
      if (base(o.id) === base(q.id) || C.twinsOf(base(q.id))?.has(base(o.id))) continue;
      const n = nearestOnRail(o, px, pz, {});
      if (n.d < 1.5 && n.y - groundAt(px, pz) < 2) back = Math.min(back, -al - 2);
    }
  }
  back = Math.max(10, back);
  const aim = gauss(R) * 0.6;
  const x0 = e.x - tx * back + tz * aim, z0 = e.z - tz * back - tx * aim;
  // (no hop up a wall: an end standing more than 2.5 m over the snow 1.5 m before it is no hop approach; the engine would allow a 13 m hop)
  if (e.y - groundAt(e.x - tx * 1.5, e.z - tz * 1.5) > 2.5) return { outcome: 'stop', usedA: false, vMul: 1 };
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  // the rider arrives with the line's speed: on a run-in that climbs to the rail (up to 4 m over the 25 m) the start carries the speed that still
  // arrives at 6 m/s (real), as a rider coming off the slope above would
  const climb = clamp(groundAt(e.x, e.z) - groundAt(x0, z0), 0, 4), vMul = 0.7 + 0.55 * R();
  r.speed = Math.max(4 * SF, vRef * vMul, Math.sqrt((6 * SF) ** 2 + 2 * 15 * climb));
  const lag = Math.round((0.10 + 0.15 * R()) / DT), gain = 2.0 * (0.7 + 0.6 * R()), err = gauss(R) * 0.07, hist = [];
  let wander = 0, tapped = false, seen = 0, retap = false, tapT = 0;
  const lead = 0.15 + 0.35 * R() + err; // when the thumb taps: 0.15 to 0.5 s before the entry
  for (let t = 0; t < 8; t += DT) {
    wander += (-wander / 1.5 + gauss(R) * 0.12 * Math.sqrt(2 / 1.5) / Math.sqrt(DT)) * DT;
    const al = (r.x - e.x) * tx + (r.z - e.z) * tz;
    const px = e.x + tx * (al + 8) + tz * aim, pz = e.z + tz * (al + 8) - tx * aim;
    hist.push(clamp(wrap(Math.atan2(px - r.x, pz - r.z) - r.heading) * gain, -1, 1) + wander);
    const inp = { steer: r.mode === 'GRIND' ? 0 : clamp(hist.length > lag ? hist[hist.length - 1 - lag] : 0, -1, 1) };
    const v = Math.max(1, r.mode === 'AIR' ? Math.hypot(r.vx, r.vz) : r.speed); // (on the snow and on a rail vx, vz are not kept: the speed is r.speed)
    if (!tapped && -al / v < lead) { tapped = true; tapT = t; inp.pop = true; if (TRACE) TR.push(`tap al${al.toFixed(1)} lat${((r.x - e.x) * tz - (r.z - e.z) * tx).toFixed(2)} hd${(wrap(r.heading - h) / DEG).toFixed(0)} v${(v / SF).toFixed(1)} y${(r.y - e.y).toFixed(2)}`); }
    else if (tapped && !retap && r.mode === 'RIDE' && t - tapT > 0.25 && al < 4) { retap = true; inp.pop = true; if (TRACE) TR.push(`retap al${al.toFixed(1)} lat${((r.x - e.x) * tz - (r.z - e.z) * tx).toFixed(2)}`); } // still on the snow: a second tap, as anyone would
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const ev = r.events[seen];
      if (TRACE && (tapped || ev.type === "grind")) TR.push(`${ev.type}${ev.rail ? " " + short(ev.rail) : ""}${ev.id ? " id=" + ev.id + "/" + (ev.part||"") + "/" + (ev.kind||"") + "/up" + (+ev.speed||0).toFixed(1) : ""} ry${(r.y - geom(q).at(Math.max(0,al)).y).toFixed(2)} al${al.toFixed(1)} lat${((r.x - e.x) * tz - (r.z - e.z) * tx).toFixed(2)} ${r.mode}`);
      if (ev.type === 'grind' && (base(ev.rail) === base(q.id) || C.twinsOf(base(q.id))?.has(base(ev.rail)))) {
        if (process.env.RR_AFTER) { const n0 = r.events.length; for (let k = 0; k < 360; k++) r.step(DT, { steer: 0 }); TR.push('AFTER: ' + r.events.slice(n0).map((x) => x.type + (x.id ? ':' + short(x.id) + '/' + (x.part || '') : '')).join(',')); }
        return { outcome: 'OK', usedA: true, vMul };
      }
      if (ev.type === 'grind') return { outcome: 'other', usedA: true, vMul };
      if (ev.type === 'respawn') return { outcome: 'respawn', usedA: tapped, vMul };
    }
    if (tapped && al > 4.5 && r.mode === 'RIDE') return { outcome: Math.abs((r.x - e.x) * tz - (r.z - e.z) * tx) > 1.5 ? 'wide' : 'miss', usedA: true, vMul };
    if (!tapped && r.mode === 'RIDE' && r.speed < 1.5 * SF && t > 2) return { outcome: 'stop', usedA: false, vMul };
  }
  return { outcome: tapped ? 'miss' : 'stop', usedA: tapped, vMul };
}

/** The approaches into rail node Bn: the features whose exit heading points at it. */
function reversed(Bn) {
  const p = Bn.q.pts, n = p.length, a = p[n - 1], b = p[n - 2], y = p[1], z = p[0];
  return { ...Bn, entry: [a[0], a[1]], hIn: Math.atan2(b[0] - a[0], b[1] - a[1]), exit: [z[0], z[1]], hOut: Math.atan2(z[0] - y[0], z[1] - y[1]), railY: a[2], rev: true };
}
export function feeders(Bn0, N) {
  const out = [];
  for (const Bn of [Bn0, reversed(Bn0)]) {
  const g = geom(Bn.q), rv = !!Bn.rev;
  // (rails ridden either way feed too: Peak's thin bar go8384 rises up the ramp of ParkKickFeature08 (154) into the Moustache bar go9445)
  for (const A of [...N, ...N.filter((n) => n.kind === 'R').map(reversed)]) {
    if (A === Bn || A.id === Bn.id) continue;
    const u = [Math.sin(A.hOut), Math.cos(A.hOut)];
    let best = null;
    for (let f = 0; f <= 0.7 + 1e-9; f += 0.1) {
      const p0 = g.at((rv ? 1 - f : f) * g.len), p = rv ? { ...p0, tx: -p0.tx, tz: -p0.tz } : p0, dx = p.x - A.exit[0], dz = p.z - A.exit[1], al = dx * u[0] + dz * u[1], lat = Math.abs(dx * u[1] - dz * u[0]);
      if (al < 2 || al > 50) continue;
      // straight on (3 m + 25 % across, the rail within 60 degrees of A's heading), or a land-and-turn: the rail within a 45 degree cone of A's
      // heading, no more than 40 m off, and ridden within 60 degrees of the way from A to it (land, steer, tap)
      const brg = Math.atan2(dx, dz), straight = lat <= 3 + 0.25 * al && Math.abs(wrap(Math.atan2(p.tx, p.tz) - A.hOut)) <= 60 * DEG;
      const turn = Math.abs(wrap(brg - A.hOut)) <= 45 * DEG && Math.hypot(dx, dz) <= 40 && Math.abs(wrap(Math.atan2(p.tx, p.tz) - brg)) <= 60 * DEG;
      if (!straight && !turn) continue;
      const sc = al + 2 * lat;
      if (!best || sc < best.sc) best = { sc, al, lat };
    }
    if (best) out.push({ A, B: Bn, gap: +best.al.toFixed(1), lat: +best.lat.toFixed(1), line: false, sc: best.sc, rev: rv, arev: !!A.rev });
  }
  }
  out.sort((a, b) => a.sc - b.sc);
  return out.slice(0, 6);
}

export function runLine(line, { tries = TRIES, seed = SEED, only = ONLY } = {}) {
  const vAt = lineSpeed(line), N = C.nodes(line), rows = [];
  for (const Bn of N.filter((n) => n.kind === 'R')) {
    if (only && !only.includes(short(Bn.id)) && !only.includes(Bn.id)) continue;
    const R = rng(seed * 7919 + rows.length * 104729 + line.length), ap = [];
    for (const dir of [1, -1]) {
      const g = geom(Bn.q), e = g.at(dir > 0 ? 0 : g.len), vRef = Math.max(6 * SF, vAt(e.x, e.z));
      const res = []; for (let i = 0; i < tries; i++) { TR.length = 0; const o = tryHop(Bn.q, dir, vRef, R); res.push(o); if (TRACE) console.error(dir, o.outcome, TR.join(' | ')); }
      ap.push({ how: dir > 0 ? 'hop' : 'hop (other end)', from: null, gap: 0, lat: 0, res });
    }
    for (const pr of feeders(Bn, N)) {
      const vRef = Math.max(6 * SF, vAt(pr.A.entry[0], pr.A.entry[1]));
      const res = []; for (let i = 0; i < tries; i++) res.push(C.tryPair(pr, vRef, R));
      ap.push({ how: `${pr.A.kind}${pr.arev ? ' (rev)' : ''}>R${pr.rev ? ' (rev)' : ''}`, from: pr.A.id, fromName: pr.A.rec.name, gap: pr.gap, lat: pr.lat, res });
    }
    for (const a of ap) {
      a.used = a.res.filter((q) => q.usedA).length; a.ok = a.res.filter((q) => q.usedA && q.outcome === 'OK').length;
      a.rate = a.used >= Math.max(3, tries / 3) ? a.ok / a.used : 0;
      a.why = {}; for (const q of a.res) if (q.outcome !== 'OK') a.why[q.outcome] = (a.why[q.outcome] || 0) + 1;
      delete a.res;
    }
    ap.sort((a, b) => b.rate - a.rate);
    const best = ap[0];
    rows.push({ id: Bn.id, name: Bn.rec.name, role: Bn.rec.role, railY: +(Bn.railY - groundAt(Bn.entry[0], Bn.entry[1])).toFixed(2), len: +geom(Bn.q).len.toFixed(1), best: best.rate, bestHow: best.how, bestFrom: best.from, approaches: ap });
    process.stderr.write(`${short(Bn.id)} ${Math.round(100 * best.rate)}% `);
  }
  process.stderr.write('\n');
  return rows;
}

const pct = (x) => `${Math.round(100 * x)}%`;
export function table(line, rows) {
  const reach = rows.filter((q) => q.best >= 0.5).length, strong = rows.filter((q) => q.best >= 0.6).length;
  const md = [`\n## ${line}: ${rows.length} rails, ${reach} reachable (best way on 50 % or more), ${strong} at 60 % or more\n`,
    '| rail | best way on | best | every approach (OK / A used, why not) |', '|---|---|---|---|'];
  for (const q of [...rows].sort((a, b) => a.best - b.best)) {
    const all = q.approaches.map((a) => `${a.how}${a.from ? ` ${short(a.from)}` : ''}${a.gap ? ` ${a.gap}/${a.lat}m` : ''}: ${a.ok}/${a.used}${Object.keys(a.why).length ? ` (${Object.entries(a.why).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}`).join('; ');
    md.push(`| ${q.best < 0.5 ? '**' : ''}${short(q.id)} ${q.name.slice(0, 34)}${q.best < 0.5 ? '**' : ''} | ${q.bestHow}${q.bestFrom ? ` ${short(q.bestFrom)}` : ''} | ${pct(q.best)} | ${all} |`);
  }
  return md.join('\n');
}

if (process.argv[1]?.endsWith('railreach.mjs')) {
  const report = {}, md = [];
  for (const line of LINESEL.length ? LINESEL : ['peak', 'maple', 'petrov']) {
    const t0 = Date.now();
    report[line] = runLine(line);
    md.push(table(line, report[line]));
    console.error(`${line}: ${report[line].length} rails in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  console.log(md.join('\n'));
  if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(report, null, 1));
  if (opt('--md', null)) fs.writeFileSync(opt('--md'), md.join('\n'));
}
