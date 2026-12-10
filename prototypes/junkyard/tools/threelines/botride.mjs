// THREE LINES bot test: rides every lane from its line start as a player would, not as the autopilot does.
//   node tools/threelines/botride.mjs [peak|maple|petrov ...] [--runs N] [--json out.json] [--md out.md]
//
// A player bot: follows the line's guide with a thumb's errors (a sideways drift of sd 0, 0.8, 1.6 or 2.5 m that wanders over ~2 s, a reaction lag of
// 0.1 to 0.25 s, a little steer noise), rides at the line's own speed, or brakes to 80 % of it, or arrives fast (spawned at 1.2 x), and taps a pop
// shortly before every kicker lip and every rail entry ahead of it (timing jitter +-0.08 s). Every run is from the line's own start spawn.
//
// Per line feature (role line / optional) and per neighbour met by chance it records: how often it was used (air off it, a grind on it, a ride on its
// top), take-off / landing speed (real m/s), air time and landing grade; per gap between consecutive line features: time and speed lost; and dead zones
// (under 4 m/s real for more than 1.5 s, or a stop), respawns and smacks (where and on what).
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const B = await import('../../src/park/layout/threelines/build.js');
const { snowAt, groundAt } = await import('../../src/park/terrain.js');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR;
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const RUNS = +opt('--runs', 24), JSON_OUT = opt('--json', null), MD_OUT = opt('--md', null);
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const base = (id) => String(id).split('.')[0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

function polyline(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const project = (x, z) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) {
      const ax = pts[i][0], az = pts[i][1], vx = pts[i + 1][0] - ax, vz = pts[i + 1][1] - az, L2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, i + 2 === pts.length ? 50 : 1);
      const d = Math.hypot(ax + vx * t - x, az + vz * t - z);
      if (d < bd) { bd = d; best = cum[i] + t * Math.sqrt(L2); }
    }
    return { s: best, d: bd };
  };
  const at = (s) => {
    if (s >= total) { const n = pts.length, a = pts[n - 2], b = pts[n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + (b[0] - a[0]) / l * (s - total), b[1] + (b[1] - a[1]) / l * (s - total), Math.atan2(b[0] - a[0], b[1] - a[1])]; }
    s = Math.max(0, s); let i = 0; while (i + 2 < cum.length && cum[i + 1] < s) i++;
    const t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1), a = pts[i], b = pts[i + 1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
  };
  return { project, at, total };
}

// the line's features in the order the guide meets them, with an entry point (kicker lip, rail ridden-entry, roof centre)
function lineFeatures(line, G) {
  const recs = B.builtRecords().filter((r) => r.line === line && r.role !== 'scenery');
  const out = [];
  for (const rec of recs) {
    const k = L.KICKERS.find((q) => q.id === rec.id);
    const rails = L.RAILS.filter((q) => base(q.id) === rec.id);
    const roofs = (L.ROOFS || []).filter((q) => base(q.id) === rec.id);
    let kind, entry;
    if (k) { kind = 'kicker'; entry = k.c; }
    else if (rails.length) { kind = 'rail'; entry = [rails[0].pts[0][0], rails[0].pts[0][1]]; }
    else if (roofs.length) {
      kind = 'roof'; let sx = 0, sz = 0, n = 0;
      for (const q of roofs) for (let i = 0; i < q.tri.length; i += 3) { sx += q.tri[i]; sz += q.tri[i + 2]; n++; }
      entry = [sx / n, sz / n];
    } else continue;
    const p = G.project(entry[0], entry[1]);
    out.push({ id: rec.id, name: rec.name, role: rec.role, kind, entry, s: p.s, off: p.d, k, rails });
  }
  return out.sort((a, b) => a.s - b.s);
}

function roofBoxes(line) {
  const P = line.toUpperCase() + '-', m = {};
  for (const q of L.ROOFS || []) {
    if (!String(q.id).startsWith(P)) continue;
    const id = base(q.id), b = m[id] || (m[id] = [1e9, 1e9, -1e9, -1e9]);
    for (let i = 0; i < q.tri.length; i += 3) { b[0] = Math.min(b[0], q.tri[i]); b[1] = Math.min(b[1], q.tri[i + 2]); b[2] = Math.max(b[2], q.tri[i]); b[3] = Math.max(b[3], q.tri[i + 2]); }
  }
  return m;
}

/** one run: profile { sd, lag, speedMul, brake, seed } */
function run(line, prof, feats, G, boxes, maxT = Math.max(150, G.total / 8)) { // (Peak Park to the bottom: 2.2 km)
  const R = rng(prof.seed);
  const sp = L.SPAWNS.find((q) => q.line === line && q.label !== 'Hub') || L.SPAWNS.find((q) => q.line === line);
  const r = createRider({ spawn: sp });
  if (prof.speedMul !== 1) r.speed = Math.max(r.speed, 6 * SF) * prof.speedMul;
  // reference speed per s on the guide: filled from the autopilot-like nominal run (prof.ref) when there is one
  const ref = prof.ref || null;
  let t = 0, drift = 0, lift = false, seen = 0, slow = 0;
  const lagN = Math.round(prof.lag / DT), hist = [];
  const tapped = new Set();
  const ev = [], trace = [];
  let deadStart = null; const dead = [];
  while (t < maxT && !lift) {
    // drift: an OU process, sd prof.sd, time constant 2 s
    drift += (-drift / 2) * DT + prof.sd * Math.sqrt(2 * DT / 2) * gauss(R);
    const { s } = G.project(r.x, r.z);
    const look = Math.max(8, 0.6 * (r.speedNow ?? r.speed));
    const [tx, tz, th] = G.at(s + look);
    const ox = tx + Math.cos(th) * drift, oz = tz - Math.sin(th) * drift; // (to the right of the guide: +drift)
    const err = wrap(Math.atan2(ox - r.x, oz - r.z) - r.heading);
    let steer = clamp(err * 2.0 + gauss(R) * 0.08, -1, 1);
    if (r.mode === 'AIR') steer *= 0.5;
    if (r.mode === 'GRIND') steer = 0;
    hist.push(steer);
    const lagged = hist.length > lagN ? hist[hist.length - 1 - lagN] : 0;
    const inp = { steer: lagged };
    // brake profile: hold the brake when faster than brake x the reference speed here (not on a kicker run)
    if (prof.brake && ref && r.mode === 'RIDE' && !r.kickerRun) { const v = ref(s); if (v && r.speed > v * prof.brake) inp.pressDir = 'up'; }
    // taps: before each line feature ahead (kicker lip or rail entry), once, with jitter
    if (r.mode === 'RIDE') {
      for (const f of feats) {
        if (tapped.has(f.id) || f.kind === 'roof') continue;
        const d = Math.hypot(f.entry[0] - r.x, f.entry[1] - r.z);
        const lead = (f.kind === 'kicker' ? 0.08 : 0.25) + (R() - 0.5) * 0.16;
        if (d < Math.max(0.5, r.speed * lead) && f.s > s - 3 && f.s < s + 12) { inp.pop = true; tapped.add(f.id); break; }
      }
      // a roof ahead (a step up the bot sees): pop 0.2 s before its edge if the guide runs over it
      for (const [id, b] of Object.entries(boxes)) {
        if (tapped.has(id)) continue;
        const ax = r.x + Math.sin(r.heading) * r.speed * 0.2, az = r.z + Math.cos(r.heading) * r.speed * 0.2;
        if (ax > b[0] && ax < b[2] && az > b[1] && az < b[3] && !(r.x > b[0] && r.x < b[2] && r.z > b[1] && r.z < b[3])) { if (feats.some((f) => f.id === id)) { inp.pop = true; tapped.add(id); } }
      }
    }
    // a player pops off a rail's end (the gold end zone), as they would to reach the next rail
    if (r.mode === 'GRIND' && r.railZone && (prof.endPop || r.grind?.q?.gapTo) && !r._endPopped) { inp.pop = true; r._endPopped = true; }
    if (r.mode !== 'GRIND') r._endPopped = false;
    r.step(DT, inp); t += DT;
    const v = r.mode === 'RIDE' || r.mode === 'GRIND' ? (r.speedNow ?? r.speed) / SF : Math.hypot(r.vx, r.vz) / SF;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'lift') lift = true;
      if (process.env.BOT_DEBUG) { const [a, b] = process.env.BOT_DEBUG.split(',').map(Number), ss = G.project(r.x, r.z).s; if (ss > a && ss < b && !['pump', 'grind-style', 'boost-ready'].includes(e.type)) console.log(prof.seed, ss.toFixed(0), e.type, e.from || e.rail || e.id || '', e.kind || e.grade || '', r.x.toFixed(1), r.z.toFixed(1)); }
      if (['takeoff', 'land', 'grind', 'grind-end', 'respawn', 'smack', 'roof', 'wall', 'bonk', 'air-hit'].includes(e.type)) ev.push({ ...e, t: t * SF, s: G.project(r.x, r.z).s, v, y: r.y, x: r.x, z: r.z, vy: r.vy / SF });
    }
    // on a roof's top (feet 0.3 m above the snow, inside its footprint)
    if (r.mode === 'RIDE') for (const [id, b] of Object.entries(boxes)) if (r.x > b[0] && r.x < b[2] && r.z > b[1] && r.z < b[3] && r.y - snowAt(r.x, r.z) > 0.3) ev.push({ type: 'ontop', id, t: t * SF, v });
    if (Math.round(t / DT) % 6 === 0) trace.push([+(t * SF).toFixed(2), +s.toFixed(1), +v.toFixed(2), r.mode[0]]);
    if (v < 4 && r.mode !== 'AIR') { if (deadStart === null) deadStart = { t: t * SF, s }; } else if (deadStart) { if (t * SF - deadStart.t > 1.5) dead.push({ s: +deadStart.s.toFixed(0), dur: +(t * SF - deadStart.t).toFixed(1) }); deadStart = null; }
  }
  if (deadStart && t * SF - deadStart.t > 1.5) dead.push({ s: +deadStart.s.toFixed(0), dur: +(t * SF - deadStart.t).toFixed(1), end: true });
  return { ev, trace, dead, lift, T: t * SF, endS: G.project(r.x, r.z).s, total: G.total };
}

function analyse(feats, res) {
  // per feature: used? speeds
  const per = Object.fromEntries(feats.map((f) => [f.id, { used: 0, how: {}, vTake: [], vLand: [], air: [], grades: {}, vIn: [], tAt: [] }]));
  for (const R of res) {
    const ev = R.ev, usedHere = new Set();
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.type === 'takeoff' && e.from && per[base(e.from)] && e.kind !== 'rail-end') {
        const land = ev.slice(i + 1).find((q) => q.type === 'land' || q.type === 'respawn' || q.type === 'grind');
        const P = per[base(e.from)];
        if (!usedHere.has(base(e.from))) { usedHere.add(base(e.from)); P.used++; P.how.air = (P.how.air || 0) + 1; P.tAt.push(e.t); }
        P.vTake.push(e.v);
        if (land) { P.vLand.push(land.v); P.air.push(land.t - e.t); const g = land.type === 'respawn' ? 'RESPAWN' : land.type === 'grind' ? 'onto rail' : land.grade; P.grades[g] = (P.grades[g] || 0) + 1; }
      }
      if (e.type === 'grind' && per[base(e.rail)] && !usedHere.has(base(e.rail))) { usedHere.add(base(e.rail)); const P = per[base(e.rail)]; P.used++; P.how.rail = (P.how.rail || 0) + 1; P.vIn.push(e.v); P.tAt.push(e.t); }
      if (e.type === 'ontop' && per[e.id] && !usedHere.has(e.id)) { usedHere.add(e.id); const P = per[e.id]; P.used++; P.how.top = (P.how.top || 0) + 1; P.vIn.push(e.v); P.tAt.push(e.t); }
    }
  }
  return per;
}

const med = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const rng2 = (a) => (a.length ? `${Math.min(...a).toFixed(1)}-${Math.max(...a).toFixed(1)}` : '-');

const report = {};
const md = [];
for (const line of LINESEL.length ? LINESEL : ['peak', 'maple', 'petrov']) {
  const G = polyline(L.LINES[line]);
  const feats = lineFeatures(line, G);
  const boxes = roofBoxes(line);
  const lineF = feats.filter((f) => f.role === 'line' || f.role === 'optional');
  // nominal: perfect thumb, no lag, to get the reference speed by s
  const nom = run(line, { sd: 0, lag: 0, speedMul: 1, brake: 0, seed: 1 }, lineF, G, boxes);
  const refTr = nom.trace;
  if (process.env.BOT_TRACE) fs.writeFileSync(process.env.BOT_TRACE + "." + line + ".json", JSON.stringify(nom));
  const ref = (s) => { let best = null, bd = 1e9; for (const q of refTr) { const d = Math.abs(q[1] - s); if (d < bd) { bd = d; best = q[2] * SF; } } return best; };
  const profs = [];
  const SDS = [0.8, 1.6, 2.5], SPEEDS = [[1, 0], [1, 0.8], [1.2, 0]];
  for (let i = 0; i < RUNS; i++) { const sd = SDS[i % 3], [speedMul, brake] = SPEEDS[Math.floor(i / 3) % 3]; profs.push({ sd, lag: 0.1 + (i % 4) * 0.05, speedMul, brake, seed: 1000 + i, ref }); }
  const res = profs.map((p) => run(line, p, lineF, G, boxes));
  const per = analyse(feats, [nom]);
  const perB = analyse(feats, res);
  // gaps between consecutive line features (nominal run and medians over the bot runs)
  const gapRows = [];
  for (let i = 0; i + 1 < lineF.length; i++) {
    const a = lineF[i], b = lineF[i + 1];
    const tt = [], dv = [];
    for (const R of res) {
      const ta = R.trace.find((q) => q[1] >= a.s), tb = R.trace.find((q) => q[1] >= b.s);
      if (ta && tb) { tt.push(tb[0] - ta[0]); dv.push(tb[2] - ta[2]); }
    }
    gapRows.push({ from: a.id, to: b.id, dist: +(b.s - a.s).toFixed(0), t: med(tt), dv: med(dv) });
  }
  const finish = res.filter((R) => R.lift).length;
  const resp = res.map((R) => R.ev.filter((e) => e.type === 'respawn')).flat();
  const smacks = res.map((R) => R.ev.filter((e) => e.type === 'smack' || e.type === 'air-hit')).flat();
  const deads = res.map((R) => R.dead).flat();
  report[line] = { nominal: { T: nom.T, lift: nom.lift, dead: nom.dead }, finish: `${finish}/${res.length}`, times: res.map((R) => +R.T.toFixed(1)), feats: feats.map((f) => ({ id: f.id, name: f.name, role: f.role, kind: f.kind, s: +f.s.toFixed(0), off: +f.off.toFixed(1), nominal: per[f.id], bots: perB[f.id] })), gaps: gapRows, respawns: resp.map((e) => ({ s: +e.s.toFixed(0), reason: e.reason })), smacks: smacks.map((e) => ({ s: +e.s.toFixed(0), id: e.id, lost: e.lost && +(e.lost / SF).toFixed(1) })), dead: deads };
  // the console / markdown table
  md.push(`\n## ${line}: nominal ${nom.lift ? nom.T.toFixed(1) + ' s to the lift' : 'did NOT reach the lift'}; bots reached the lift ${finish}/${res.length}; ${resp.length} respawns, ${smacks.length} smacks, ${deads.length} dead zones over ${res.length} runs\n`);
  md.push('| s (m) | feature | role | kind | off guide (m) | nominal | bots used | take-off v (m/s) | landing v | air (s) | landings |');
  md.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const f of feats) {
    const n = per[f.id], b = perB[f.id];
    if (f.role !== 'line' && f.role !== 'optional' && !b.used) continue;
    const nomS = n.used ? Object.keys(n.how).join('/') + (n.vTake.length ? ` ${n.vTake[0].toFixed(1)}` : n.vIn.length ? ` ${n.vIn[0].toFixed(1)}` : '') : 'missed';
    md.push(`| ${f.s.toFixed(0)} | ${f.id.replace(/^[A-Z]+-/, '')} ${f.name.slice(0, 34)} | ${f.role} | ${f.kind} | ${f.off.toFixed(1)} | ${nomS} | ${b.used}/${res.length} ${Object.entries(b.how).map(([k, v]) => k + ' ' + v).join(', ')} | ${b.vTake.length ? med(b.vTake).toFixed(1) + ' (' + rng2(b.vTake) + ')' : b.vIn.length ? 'in ' + med(b.vIn).toFixed(1) : '-'} | ${b.vLand.length ? med(b.vLand).toFixed(1) : '-'} | ${b.air.length ? med(b.air).toFixed(2) : '-'} | ${Object.entries(b.grades).map(([k, v]) => k + ' ' + v).join(', ') || '-'} |`);
  }
  md.push('\n| gap | metres | time (s, median) | speed change (m/s, median) |\n|---|---|---|---|');
  for (const g of gapRows) md.push(`| ${g.from.replace(/^[A-Z]+-/, '')} to ${g.to.replace(/^[A-Z]+-/, '')} | ${g.dist} | ${g.t?.toFixed(1) ?? '-'} | ${g.dv?.toFixed(1) ?? '-'} |`);
  if (resp.length) md.push('\nRespawns at s: ' + resp.map((e) => `${e.s.toFixed(0)} (${e.reason})`).join(', '));
  if (smacks.length) { const c = {}; for (const e of smacks) { const k = `${e.id} @${Math.round(e.s / 10) * 10}`; c[k] = (c[k] || 0) + 1; } md.push('\nSmacks: ' + Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} x${v}`).join(', ')); }
  if (deads.length) { const c = {}; for (const e of deads) { const k = Math.round(e.s / 10) * 10; c[k] = (c[k] || 0) + 1; } md.push('\nDead zones (under 4 m/s for 1.5 s+) at s: ' + Object.entries(c).map(([k, v]) => `${k} x${v}`).join(', ')); }
}
console.log(md.join('\n'));
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
if (MD_OUT) fs.writeFileSync(MD_OUT, md.join('\n'));
