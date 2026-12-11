// THREE LINES connection check: does each feature lead onto the next one, for a phone rider?
//   node tools/threelines/connect.mjs [peak|maple|petrov ...] [--tries N] [--only A:B,...] [--json out.json] [--md out.md] [--seed S]
//
// Earlier checks asked "can a bot get onto this feature on its own" (botfeature.mjs) and "does a full run reach the bottom" (botride.mjs). This asks the
// question a rider feels: after I use feature A, does it carry me onto feature B?
//
// Pairs. Every built kicker and rail (first chain) of a line is an A. Its B is the next feature it points into: a kicker or rail whose entry lies
// 2 to 45 m on along A's exit heading (a kicker's launch heading, a rail's last segment), within 2 m + 20 % of that distance across, and whose own heading
// is within 55 degrees of A's. The nearest such B is the pair (a second one within 6 m of the nearest is a pair too: a fork). The line's own features in
// their guide order are pairs as well (marked LINE), wherever they lie.
//
// Tries. Each try is one phone rider: spawned 25 m back on A's approach at a speed drawn from 0.7 to 1.25 x the line's own speed there (the autopilot's),
// with a thumb that lags 0.10 to 0.25 s, a steering gain off by up to 30 %, a slow wandering steer error (sd 0.12 of full lock, ~1.5 s), and an aim
// 0 +- 0.5 m off A's axis. Taps are timed with sd 0.07 s of error: a kicker's pop aimed 0.08 s before its lip, a rail's hop aimed 0.25 s before its entry.
// Off A the rider looks for B and steers for a point 4 m before B's entry on B's own axis (0 +- 0.4 m off it), then along B. For a rail B off a kicker
// the rider plays one of three ways, drawn per try: pop at the lip only (40 %), pop at the lip and tap again near the rail (40 %), or roll off the lip
// and tap near the rail (20 %): a phone rider does all three. A kicker into a kicker is popped (60 %) or rolled (40 %). A pop late by up to 0.4 s is a
// tap in the air just after the lip (the engine's late-pop window decides).
//
// Outcome per try: OK (B used cleanly: a grind on it, or air off it and a landing that is not a crash), or why not: noA (A was not used), crashA,
// short (came down before B's entry), wide (passed B more than 1.5 m to the side), over (flew over B's line within 1.5 m: no catch), crashB, stop
// (ran out of speed or time before B), respawn. The table gives, per pair, OK / tries with A used (the connection) and OK / all tries.
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
// --rails2: rails 2 on, as the combined build has it (window.JJ_RAILS2)
if (process.argv.includes('--rails2')) (await import('../../src/config.js')).setRails2(true);
const { groundAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const B = await import('../../src/park/layout/threelines/build.js');
// speed pass: a thumb lags in real time. The lags and tap errors below were set at the 12.5 snow clock; PACE scales them to the clock in use
// (at Shredders' pace a 0.2 s real lag is 0.163 s of sim, not 0.183). --pace game runs the old clock
const { SIM: SIM_ } = await import('../../src/config.js');
if (process.argv.includes('--pace') && process.argv[process.argv.indexOf('--pace') + 1] === 'game') SIM_.WORLD_RATE = Math.sqrt(12.5 / 15);
const PACE = SIM_.WORLD_RATE / Math.sqrt(12.5 / 15);
const { createAutopilot } = await import('../../src/sim/autopilot.js');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR, DEG = Math.PI / 180;
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const TRIES = +opt('--tries', 40), SEED = +opt('--seed', 1);
const ONLY = opt('--only', null)?.split(',');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const base = (id) => String(id).split('.')[0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const short = (id) => String(id).replace(/^[A-Z]+-/, '');

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

/** The line's features as connection nodes: entry (where it is met), heading in, exit point and heading out. */
// twin rails (the rail reach pass): two rails side by side, the same feature to a rider (Peak's Pipe 11 Rainbow pair go8394 / go8399, 1.6 m apart): every
// sampled point of each lies within 2.5 m across and 1 m in height of the other. Coming down on either is getting onto it
function planNear(q, x, z) {
  let best = { d: Infinity, y: 0 };
  for (let i = 0; i + 1 < q.pts.length; i++) {
    const a = q.pts[i], b = q.pts[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez || 1;
    const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2, 0, 1), d = Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z);
    if (d < best.d) best = { d, y: a[2] + (b[2] - a[2]) * t };
  }
  return best;
}
function covers(qa, qb) {
  for (let i = 0; i + 1 < qa.pts.length; i++) for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const a = qa.pts[i], b = qa.pts[i + 1], x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, y = a[2] + (b[2] - a[2]) * f, n = planNear(qb, x, z);
    if (n.d > 2.5 || Math.abs(n.y - y) > 1) return false;
  }
  return true;
}
let TWINS = null;
export function twinsOf(id) {
  if (!TWINS) {
    TWINS = new Map();
    const R = L.RAILS.filter((q) => String(q.id) === base(q.id) && !q.scenery);
    for (const a of R) for (const b of R) if (a !== b && covers(a, b) && covers(b, a)) { if (!TWINS.has(a.id)) TWINS.set(a.id, new Set()); TWINS.get(a.id).add(b.id); }
  }
  return TWINS.get(id) || null;
}

export function nodes(line) {
  const recs = new Map(B.builtRecords().filter((r) => r.line === line && r.role !== 'scenery').map((r) => [r.id, r]));
  const out = [];
  for (const k of L.KICKERS) {
    const rec = recs.get(k.id); if (!rec) continue;
    const h = k.rot * DEG, u = [Math.sin(h), Math.cos(h)];
    out.push({ id: k.id, rec, kind: 'K', k, entry: [k.c[0] - u[0] * k.L, k.c[1] - u[1] * k.L], lip: k.c, hIn: h, exit: k.c, hOut: h });
  }
  for (const q of L.RAILS) {
    const id = base(q.id), rec = recs.get(id); if (!rec || String(q.id) !== id || q.scenery) continue;
    const p = q.pts, n = p.length, a = p[0], b = p[1], y = p[n - 2], z = p[n - 1];
    out.push({ id, rec, kind: 'R', q, entry: [a[0], a[1]], hIn: Math.atan2(b[0] - a[0], b[1] - a[1]), exit: [z[0], z[1]], hOut: Math.atan2(z[0] - y[0], z[1] - y[1]), railY: a[2] });
  }
  return out;
}

/** The pairs of a line: each node and the feature it points into, plus the line's own order. */
export function pairs(line) {
  const N = nodes(line), byId = new Map(N.map((n) => [n.id, n])), P = new Map();
  for (const A of N) {
    const u = [Math.sin(A.hOut), Math.cos(A.hOut)];
    const c = [];
    for (const Bn of N) {
      if (Bn === A) continue;
      const dx = Bn.entry[0] - A.exit[0], dz = Bn.entry[1] - A.exit[1], al = dx * u[0] + dz * u[1], lat = Math.abs(dx * u[1] - dz * u[0]);
      if (al < 2 || al > 45 || lat > 2 + 0.2 * al) continue;
      if (Math.abs(wrap(Bn.hIn - A.hOut)) > 55 * DEG) continue;
      c.push({ Bn, al, lat });
    }
    c.sort((p, q) => p.al + p.lat - (q.al + q.lat));
    for (const x of c) if (x === c[0] || x.al + x.lat < c[0].al + c[0].lat + 6) P.set(`${A.id}>${x.Bn.id}`, { A, B: x.Bn, gap: +x.al.toFixed(1), lat: +x.lat.toFixed(1), line: false });
  }
  const order = [...byId.values()].filter((n) => n.rec.role === 'line').sort((a, b) => a.rec.order - b.rec.order);
  for (let i = 0; i + 1 < order.length; i++) {
    const key = `${order[i].id}>${order[i + 1].id}`, A = order[i], Bn = order[i + 1];
    const u = [Math.sin(A.hOut), Math.cos(A.hOut)], dx = Bn.entry[0] - A.exit[0], dz = Bn.entry[1] - A.exit[1];
    if (P.has(key)) P.get(key).line = true;
    else P.set(key, { A, B: Bn, gap: +(dx * u[0] + dz * u[1]).toFixed(1), lat: +Math.abs(dx * u[1] - dz * u[0]).toFixed(1), line: true });
    P.get(key).guide = L.LINES[line];
  }
  return [...P.values()];
}

/** The line's own speed along it (the autopilot), to draw a rider's speed from: speed at the nearest sampled point. */
function lineSpeed(line) {
  const sp = L.SPAWNS.find((q) => q.line === line && q.label !== 'Hub');
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line }), tr = [];
  for (let t = 0, lift = false; t < 150 && !lift; t += DT) { r.step(DT, ap.input(r)); if (r.events.some((e) => e.type === 'lift')) lift = true; if (Math.round(t / DT) % 12 === 0) tr.push([r.x, r.z, r.speedNow ?? r.speed]); }
  return (x, z) => { let best = 12 * SF, bd = 1e9; for (const q of tr) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; best = q[2]; } } return bd < 60 ? best : 12 * SF; };
}

/** A guide polyline: the point `ahead` m on from (x, z)'s projection. */
function guideAhead(pts, x, z, ahead) {
  let bi = 0, bt = 0, bd = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) { const ax = pts[k][0], az = pts[k][1], vx = pts[k + 1][0] - ax, vz = pts[k + 1][1] - az, L2 = vx * vx + vz * vz || 1e-9, t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1), d = Math.hypot(ax + vx * t - x, az + vz * t - z); if (d < bd) { bd = d; bi = k; bt = t; } }
  let left = ahead + bt * Math.hypot(pts[bi + 1][0] - pts[bi][0], pts[bi + 1][1] - pts[bi][1]);
  for (let k = bi; k + 1 < pts.length; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); if (left <= l) { const f = left / (l || 1); return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]; } left -= l; }
  return pts[pts.length - 1];
}

/** One phone rider through A into B (from P first when A cannot be reached on its own: a rail that only a kicker reaches). */
export function tryPair(pr, vRef, R, trace = null, P = null) {
  const G = pr.line && pr.guide ? pr.guide : null;
  const seq = P ? [P, pr.A, pr.B] : [pr.A, pr.B], last = seq.length - 1, N0 = seq[0];
  const back = 25 + (N0.kind === 'K' ? N0.k.L : 0);
  const aim = seq.map((_, i) => gauss(R) * (i ? 0.4 : 0.5));
  // a rider who means to go from a kicker to the rail beside its landing lines up on that side of the kicker (up to 0.6 m inside its edge)
  if (pr.A.kind === 'K' && seq[seq.length - 2] === pr.A) {
    const k = seq.length - 2, hA = pr.A.hOut, dx = pr.B.entry[0] - pr.A.exit[0], dz = pr.B.entry[1] - pr.A.exit[1];
    const side = dx * Math.cos(hA) - dz * Math.sin(hA); // (right of the axis, as follow() reads `off`)
    aim[k] += clamp(side, -(pr.A.k.W / 2 - 0.6), pr.A.k.W / 2 - 0.6);
  }
  const h = N0.hIn, sx = Math.sin(h), sz = Math.cos(h);
  const x0 = N0.entry[0] - sx * back + Math.cos(h) * aim[0], z0 = N0.entry[1] - sz * back - Math.sin(h) * aim[0];
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  const vMul = 0.7 + 0.55 * R();
  r.speed = Math.max(4 * SF, vRef * vMul);
  const lag = Math.round(PACE * (0.10 + 0.15 * R()) / DT), gain = 2.0 * (0.7 + 0.6 * R());
  // how a rider plays a kicker into a rail: pop at the lip only, pop and tap again near the rail, or roll off and tap near the rail
  // and a kicker into a kicker: pop it (60 %) or roll it (40 %): rollers set close together are often meant to be rolled
  // (rail reach pass: a rail that stands above the kicker's lip is never rolled into: anyone pops for it)
  const high = pr.B.kind === 'R' && pr.A.kind === 'K' && pr.B.railY > (pr.A.k.lipY ?? -Infinity);
  const style = pr.B.kind === 'R' && pr.A.kind === 'K' ? (R() < 0.4 ? 'pop' : R() < 0.667 ? 'pop+tap' : high ? 'pop+tap' : 'roll+tap') : pr.A.kind === 'K' ? (R() < 0.6 ? 'pop' : 'roll') : 'pop';
  const err = seq.map(() => gauss(R) * 0.07 * PACE);
  let wander = 0, t = 0, seen = 0, i = 0, outcome = null, tOff = null, tapped = seq.map(() => false), landed = false, flewOff = false, landShort = false, minLat = Infinity;
  const used = seq.map(() => false), hist = [];
  const isN = (k, id) => id && (base(id) === seq[k].id || (k === last && seq[k].kind === 'R' && !!twinsOf(seq[k].id)?.has(base(id))));
  const rel = (n) => { const u0 = Math.sin(n.hIn), u1 = Math.cos(n.hIn), dx = r.x - n.entry[0], dz = r.z - n.entry[1]; return { al: dx * u0 + dz * u1, lat: dx * u1 - dz * u0 }; };
  const spd = () => Math.max(1, r.mode === 'AIR' ? Math.hypot(r.vx, r.vz) : r.speed); // (railreach pass: on the snow and on a rail vx, vz are 0, so a tap timed off them came 0.25 m, not 0.25 s, before a rail)
  const timeTo = (px, pz, hh) => { const v = spd(); return ((px - r.x) * Math.sin(hh) + (pz - r.z) * Math.cos(hh)) / v; };
  // a thumb follows a line: a point 8 m on along the axis it wants, 0 +- aim off it; far from the next feature it heads for 4 m before its entry
  const follow = (ox, oz, hh, off) => { const ux = Math.sin(hh), uz = Math.cos(hh), al = (r.x - ox) * ux + (r.z - oz) * uz; const px = ox + ux * (al + 8) + uz * off, pz = oz + uz * (al + 8) - ux * off; return Math.atan2(px - r.x, pz - r.z); };
  const limit = 16 + seq.slice(1).reduce((s0, n, k) => s0 + Math.hypot(n.entry[0] - seq[k].exit[0], n.entry[1] - seq[k].exit[1]) / 6, 0);
  while (t < limit && !outcome) {
    wander += (-wander / 1.5 + gauss(R) * 0.12 * Math.sqrt(2 / 1.5) / Math.sqrt(DT)) * DT;
    const n = seq[i], rb = rel(n);
    let want;
    if (r.mode === 'GRIND') want = r.heading;
    else if (i === 0) want = follow(n.entry[0], n.entry[1], n.hIn, aim[0]);
    else if (G && !(rb.al > -14 && rb.al < 0 && Math.abs(rb.lat) < 5)) { const p = guideAhead(G, r.x, r.z, 10); want = Math.atan2(p[0] - r.x, p[1] - r.z); } // a line pair far apart: the painted guide, as a player follows it
    else { const lead = 4, u0 = Math.sin(n.hIn), u1 = Math.cos(n.hIn); want = rb.al < -lead - 8 ? Math.atan2(n.entry[0] - u0 * lead + u1 * aim[i] - r.x, n.entry[1] - u1 * lead - u0 * aim[i] - r.z) : follow(n.entry[0], n.entry[1], n.hIn, aim[i]); }
    hist.push(clamp(wrap(want - r.heading) * gain, -1, 1) + wander);
    const inp = { steer: clamp(hist.length > lag ? hist[hist.length - 1 - lag] : 0, -1, 1) };
    // a pop that comes late, just after the kicker's lip (a tap in the air: the engine's late-pop window decides)
    if (i > 0 && seq[i - 1].kind === 'K' && !tapped[i - 1] && r.mode === 'AIR') {
      const k0 = seq[i - 1], tl = timeTo(k0.lip[0], k0.lip[1], k0.hIn);
      if (tl < -0.4) tapped[i - 1] = true;
      else if (tl < 0.08 + err[i - 1]) { tapped[i - 1] = true; if (!(i - 1 === last - 1 && (style === 'roll+tap' || style === 'roll'))) inp.pop = true; }
    }
    // taps for the feature ahead
    if (!tapped[i]) {
      const prev = i ? seq[i - 1] : null, settled = !prev || landed || prev.kind === 'R';
      if (n.kind === 'K') {
        const tl = timeTo(n.lip[0], n.lip[1], n.hIn);
        const roll = i === last - 1 && (style === 'roll+tap' || style === 'roll');
        if (r.mode === 'RIDE' && settled && tl < 0.08 + err[i]) { tapped[i] = true; if (!roll) inp.pop = true; }
      } else {
        const tt = -rb.al / spd();
        const viaKick = prev && prev.kind === 'K' && i === last;
        // (railreach pass: a rider who came down beside the rail, on the snow or on the deck it stands on, taps to get on it too)
        const beside = landed && r.mode === 'RIDE' && rb.al > -0.5 && rb.al < n.q.len - 3 && Math.abs(rb.lat) < 3;
        if (viaKick && style === 'pop') { if (r.mode === 'RIDE' && landed && (tt < 0.25 + err[i] || beside)) { inp.pop = true; tapped[i] = true; } } // came down short of it: a hop, as anyone would
        else if (viaKick) { if ((tt < 0.25 + err[i] && (r.mode === 'AIR' || landed)) || beside) { inp.pop = true; tapped[i] = true; } }
        else if (prev && prev.kind === 'K') { if (r.mode === 'AIR' && tt < 0.25 + err[i]) { inp.pop = true; tapped[i] = true; } } // a lead-in kicker into A: pop at its lip and tap for the rail
        else if (prev && prev.kind === 'R' && r.mode === 'GRIND') { if (timeTo(prev.exit[0], prev.exit[1], prev.hOut) < 0.15 + err[i]) { inp.pop = true; tapped[i] = true; } } // rail to rail: the hop off A's end, toward B
        else if (tt < 0.25 + err[i]) { inp.pop = true; tapped[i] = true; }
      }
    }
    r.step(DT, inp); t += DT;
    if (trace && Math.round(t / DT) % 6 === 0) { const q = rel(seq[i]); trace.push(`t${t.toFixed(2)} ${i} ${r.mode} xz ${r.x.toFixed(1)},${r.z.toFixed(1)} al ${q.al.toFixed(1)} lat ${q.lat.toFixed(2)} y ${r.y.toFixed(2)} v ${((r.mode === "AIR" ? Math.hypot(r.vx, r.vz) : r.speed) / SF).toFixed(1)} steer ${inp.steer.toFixed(2)}${inp.pop ? ' POP' : ''} tgt ${r.air?.target || ''}`); }
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (trace && e.type !== 'pump') trace.push(`  ${t.toFixed(2)} ${e.type} ${e.from || e.rail || e.grade || e.id || ''}`);
      if (e.type === 'respawn') { outcome = outcome || (used[last - 1] ? 'respawn' : 'noA'); continue; }
      // a feature used: a grind on it, or an air off it (a crash on the way down counts against it)
      for (let k = i; k <= last; k++) {
        if ((e.type === 'grind' && isN(k, e.rail)) || (e.type === 'takeoff' && isN(k, e.from) && e.kind !== 'rail-end')) {
          if (k === last && !used[last - 1]) break; // B met before A: not this connection
          if (k > i && k < last) break;
          used[k] = true; if (k > i) i = k;
          if (e.type === 'grind' && k === last) outcome = 'OK';
          if (e.type === 'takeoff') { flewOff = k === last; }
          landed = false; tOff = null;
        }
      }
      if ((e.type === 'takeoff' && isN(i, e.from)) || (e.type === 'grind-end' && isN(i, e.rail))) tOff = t;
      if (e.type === 'land') {
        const bad = /CRASH|BAIL|WIPE/i.test(String(e.grade));
        if (flewOff) outcome = bad ? 'crashB' : 'OK';
        else if (used[i]) { landed = true; if (bad) outcome = i === last - 1 ? 'crashA' : 'noA'; if (seq[i + 1]?.kind === 'R' && rel(seq[i + 1]).al < -0.5) landShort = true; }
      }
    }
    if (!outcome && used[i] && i < last) { i++; minLat = Infinity; landed = r.mode === 'RIDE'; }
    if (!outcome && i > 0 && used[i - 1] && !used[i]) {
      const n2 = seq[i], q = rel(n2);
      if (q.al > -1 && q.al < (n2.kind === 'R' ? n2.q.len : 3)) minLat = Math.min(minLat, Math.abs(q.lat));
      // the feature is missed once the rider is past it: on the snow past a rail's entry (or past its end in the air), or past a kicker's lip without a take-off
      const near = Math.abs(q.lat) < (n2.kind === 'K' ? n2.k.W / 2 + 8 : 8); // (a rider well off to the side of its axis has not passed it yet: still on the way)
      const past = near && (n2.kind === 'R' ? (r.mode === 'RIDE' && landed && q.al > 0.5) || q.al > n2.q.len + 2 : q.al > n2.k.L + 2);
      if (past) outcome = i < last ? 'noA' : minLat > 1.5 ? 'wide' : n2.kind === 'R' ? (landShort ? 'short' : 'over') : 'short';
      if (!outcome && r.mode === 'RIDE' && landed && r.speed < 1.5 * SF) outcome = i < last ? 'noA' : 'stop';
    }
    if (!outcome && !used[last - 1] && i === 0 && t > 9 + (P ? 0 : 0)) outcome = 'noA';
  }
  if (!outcome) outcome = used[last - 1] ? 'stop' : 'noA';
  if (outcome === 'OK' && !used[last - 1]) outcome = 'noA';
  return { outcome, usedA: used[last - 1], vMul: +vMul.toFixed(2), style };
}

export function runLine(line, { tries = TRIES, seed = SEED, only = ONLY } = {}) {
  const vAt = lineSpeed(line), rows = [], all = pairs(line);
  for (const pr of all) {
    if (only && !only.some((o) => `${short(pr.A.id)}:${short(pr.B.id)}` === o || `${pr.A.id}:${pr.B.id}` === o)) continue;
    const vRef = Math.max(6 * SF, vAt(pr.A.entry[0], pr.A.entry[1]));
    const R = rng(seed * 7919 + rows.length * 104729 + line.length);
    let res = []; for (let i = 0; i < tries; i++) res.push(tryPair(pr, vRef, R));
    // A met on its own in under half the tries (a rail whose start is buried or high, met only off the kicker before it): ride in from that kicker
    let via = null;
    if (res.filter((q) => q.usedA).length < tries / 2) {
      const pre = all.filter((q) => q.B.id === pr.A.id && q.A.id !== pr.B.id).sort((a, b) => (b.line - a.line) || (a.gap - b.gap))[0];
      if (pre) {
        const R2 = rng(seed * 7919 + rows.length * 104729 + line.length + 17), v2 = Math.max(6 * SF, vAt(pre.A.entry[0], pre.A.entry[1]));
        const res2 = []; for (let i = 0; i < tries; i++) res2.push(tryPair(pr, v2, R2, null, pre.A));
        if (res2.filter((q) => q.usedA).length > res.filter((q) => q.usedA).length) { res = res2; via = pre.A.id; }
      }
    }
    const usedA = res.filter((q) => q.usedA), ok = res.filter((q) => q.outcome === 'OK' && q.usedA);
    const why = {}; for (const q of res) if (q.outcome !== 'OK') why[q.outcome] = (why[q.outcome] || 0) + 1;
    const byStyle = {}; for (const q of usedA) { const s = (byStyle[q.style] ||= [0, 0]); s[1]++; if (q.outcome === 'OK') s[0]++; }
    const bySpeed = { slow: [0, 0], mid: [0, 0], fast: [0, 0] }; for (const q of usedA) { const b = bySpeed[q.vMul < 0.88 ? 'slow' : q.vMul < 1.07 ? 'mid' : 'fast']; b[1]++; if (q.outcome === 'OK') b[0]++; }
    rows.push({ a: pr.A.id, b: pr.B.id, kinds: `${pr.A.kind}>${pr.B.kind}`, nameA: pr.A.rec.name, nameB: pr.B.rec.name, roleA: pr.A.rec.role, roleB: pr.B.rec.role, line: pr.line, via, gap: pr.gap, lat: pr.lat, vRef: +(vRef / SF).toFixed(1), tries, usedA: usedA.length, ok: ok.length, conn: usedA.length ? +(ok.length / usedA.length).toFixed(2) : null, why, byStyle, bySpeed });
  }
  return rows;
}

const fmtPct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : '-');
export function table(line, rows) {
  const md = [`\n## ${line}: ${rows.length} pairs, ${rows[0]?.tries ?? 0} tries each\n`, '| A > B | kind | gap (m) | off axis (m) | line speed (real m/s) | A used | connects (B after A) | why not | slow / mid / fast | pop / pop+tap / roll+tap / roll |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const q of rows) {
    const st = ['pop', 'pop+tap', 'roll+tap', 'roll'].map((s) => (q.byStyle[s] ? fmtPct(...q.byStyle[s]) : '-')).join(' / ');
    const sp = ['slow', 'mid', 'fast'].map((s) => fmtPct(...q.bySpeed[s])).join(' / ');
    md.push(`| ${q.line ? '**LINE** ' : ''}${q.via ? `(from ${short(q.via)}) ` : ''}${short(q.a)} ${q.nameA.slice(0, 26)} > ${short(q.b)} ${q.nameB.slice(0, 26)} | ${q.kinds} | ${q.gap} | ${q.lat} | ${q.vRef} | ${q.usedA}/${q.tries} | **${fmtPct(q.ok, q.usedA)}** (${q.ok}/${q.usedA}) | ${Object.entries(q.why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')} | ${sp} | ${st} |`);
  }
  return md.join('\n');
}

if (process.argv[1]?.endsWith('connect.mjs')) {
  const report = {}, md = [];
  for (const line of LINESEL.length ? LINESEL : ['peak', 'maple', 'petrov']) {
    const t0 = Date.now();
    report[line] = runLine(line);
    md.push(table(line, report[line]));
    console.error(`${line}: ${report[line].length} pairs in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  console.log(md.join('\n'));
  if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(report, null, 1));
  if (opt('--md', null)) fs.writeFileSync(opt('--md'), md.join('\n'));
}
