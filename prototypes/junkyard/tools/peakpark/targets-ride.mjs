// PEAK PARK target-layer bot test (src/park/targets/peakpark.js): rides the peak line from its start as a player would (tools/threelines/botride.mjs's
// player bots: a thumb's drift, lag and speed errors, a pop before every line kicker and rail), and reports what the target layer gives them.
//   JJ_MAP=peakpark node tools/peakpark/targets-ride.mjs [--runs N] [--md out.md] [--json out.json] [--fit flights.json]
//
// Per ring chain (DIAMOND_RUNS): how many bots took off from its jump, frames threaded per air, the whole chain; per limbo banner: how many passed
// under it (LIMBO) and the gap over the head; wire taps met on the ride; the points the score gave each kind (sim/score.js, fed every event);
// and the ride itself as botride.mjs counts it (reached the lift, respawns, smacks, dead zones, time). Then two probes of every prayer-flag string:
// a straight flight through it (does it WIRE TAP and score), and a ride from 25 m above it that pops under it (can a rider who leaves the line
// reach it). --fit writes every run's trace ([x, y, z, mode, takeoffFrom, height over snow] every 2 steps), which the ring chains were fitted to
// (their frames: the median flight 2, 5, 8 and 11 m past the lip).
//
process.env.JJ_MAP = process.env.JJ_MAP || 'peakpark';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const B = await import('../../src/park/layout/threelines/build.js');
const { snowAt, groundAt } = await import('../../src/park/terrain.js');
const { createScore } = await import('../../src/sim/score.js');
const TG = await import('../../src/park/targets/index.js');
const TARGET_ENTRIES = new Set(['DIAMOND', 'LIMBO', 'WIRE TAP', ...TG.DIAMOND_RUNS.map((d) => d.label || 'DIAMOND RUN')]);
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR;
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const RUNS = +opt('--runs', 24), JSON_OUT = opt('--json', null), MD_OUT = opt('--md', null);
const LINESEL = ['peak'];
const FIT_OUT = opt('--fit', null);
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
  // (the rails and the jump the guide was routed over, layout/threelines/index.js PROMOTED: line features now, so the bots pop for them as for the others)
  for (const q of [...L.RAILS, ...L.KICKERS]) if (q.promoted && q.line === line && !recs.some((r) => r.id === base(q.id))) recs.push({ id: base(q.id), name: q.name, role: 'line' });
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
  const ev = [], trace = [], FT = [], TEV = [], PTS = [];
  const sc = createScore();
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
    if (FIT_OUT && Math.round(t / DT) % 2 === 0) FT.push([+r.x.toFixed(2), +r.y.toFixed(2), +r.z.toFixed(2), r.mode[0], r.takeoffFrom || '', +(r.y - snowAt(r.x, r.z)).toFixed(2)]);
    const v = r.mode === 'RIDE' || r.mode === 'GRIND' ? (r.speedNow ?? r.speed) / SF : Math.hypot(r.vx, r.vz) / SF;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'lift') lift = true;
      // the target layer: its events, and the entries the score gives them
      if (e.type === 'diamond' || e.type === 'diamond-run' || e.type === 'under' || (e.type === 'graze' && e.how === 'wire')) TEV.push({ type: e.type, id: e.id, i: e.i, through: e.through, gap: e.gap, s: G.project(r.x, r.z).s });
      { const n0 = sc.out.length; try { sc.event(e); } catch (er) { /* an event the score has no state for in a bare ride */ } for (const o of sc.out.slice(n0)) if (o.type === 'entry' && TARGET_ENTRIES.has(o.name)) PTS.push({ name: o.name, pts: o.pts }); sc.out.length = 0; }
      if (process.env.BOT_DEBUG) { const [a, b] = process.env.BOT_DEBUG.split(',').map(Number), ss = G.project(r.x, r.z).s; if (ss > a && ss < b && !['pump', 'grind-style', 'boost-ready'].includes(e.type)) console.log(prof.seed, ss.toFixed(0), e.type, e.from || e.rail || e.id || '', e.kind || e.grade || '', r.x.toFixed(1), r.z.toFixed(1)); }
      if (['takeoff', 'land', 'grind', 'grind-end', 'respawn', 'smack', 'roof', 'wall', 'bonk', 'air-hit'].includes(e.type)) ev.push({ ...e, t: t * SF, s: G.project(r.x, r.z).s, v, y: r.y, x: r.x, z: r.z, vy: r.vy / SF });
    }
    // on a roof's top (feet 0.3 m above the snow, inside its footprint)
    if (r.mode === 'RIDE') for (const [id, b] of Object.entries(boxes)) if (r.x > b[0] && r.x < b[2] && r.z > b[1] && r.z < b[3] && r.y - snowAt(r.x, r.z) > 0.3) ev.push({ type: 'ontop', id, t: t * SF, v });
    if (Math.round(t / DT) % 6 === 0) trace.push([+(t * SF).toFixed(2), +s.toFixed(1), +v.toFixed(2), r.mode[0]]);
    if (v < 4 && r.mode !== 'AIR') { if (deadStart === null) deadStart = { t: t * SF, s }; } else if (deadStart) { if (t * SF - deadStart.t > 1.5) dead.push({ s: +deadStart.s.toFixed(0), dur: +(t * SF - deadStart.t).toFixed(1) }); deadStart = null; }
  }
  if (deadStart && t * SF - deadStart.t > 1.5) dead.push({ s: +deadStart.s.toFixed(0), dur: +(t * SF - deadStart.t).toFixed(1), end: true });
  return { FT, TEV, PTS, ev, trace, dead, lift, T: t * SF, endS: G.project(r.x, r.z).s, total: G.total };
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


// ---- the target layer's report ----
const TREP = [];
let G_PEAK = null;
function targetReport(G, runs) {
  G_PEAK = G;
  const N = runs.length, out = [];
  const sOf = (x, z) => G.project(x, z).s;
  out.push(`\n## Peak Park target layer: ${N} runs (the nominal ride and ${N - 1} player bots)\n`);
  out.push('| target | s (m) | met by | result | points (median a run that scored) |\n|---|---|---|---|---|');
  const med = (a) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);
  for (const d of TG.DIAMOND_RUNS) {
    const s = sOf(d.frames[0][1], d.frames[0][0]);
    const per = runs.map((R) => R.TEV.filter((e) => e.id === d.id));
    const met = per.filter((a) => a.some((e) => e.type === 'diamond')).length;
    const thr = per.map((a) => a.filter((e) => e.type === 'diamond' && e.through).length);
    const full = per.filter((a) => a.some((e) => e.type === 'diamond-run')).length;
    const pts = per.map((a) => a.filter((e) => e.type === 'diamond' && e.through).length * 0).filter(() => false);
    const hist = {}; thr.forEach((n, i) => { if (per[i].length) hist[n] = (hist[n] || 0) + 1; });
    out.push(`| ring chain ${d.id} ${d.name} (${d.via.replace(/^PEAK-/, '')}) | ${s.toFixed(0)} | ${met}/${N} took off from it | all ${d.frames.length} frames ${full}/${N}; frames threaded: ${Object.entries(hist).sort((a, b) => b[0] - a[0]).map(([k, v]) => `${k} x${v}`).join(', ')} | ${d.frames.length} x 100 + ${d.label} 800 |`);
  }
  for (const o of (TG.TARGET_OBJECTS || []).filter((q) => q.verb === 'under')) {
    const s = sOf(o.at[0], o.at[1]);
    const ev = runs.map((R) => R.TEV.filter((e) => e.type === 'under' && e.id === o.id));
    const n = ev.filter((a) => a.length).length, gaps = ev.flat().map((e) => e.gap);
    out.push(`| limbo banner ${o.id} ${o.name} | ${s.toFixed(0)} | ${n}/${N} passed under it | gap over the head ${gaps.length ? Math.min(...gaps).toFixed(2) + ' to ' + Math.max(...gaps).toFixed(2) : '-'} m | LIMBO 150 (250 under a 1 m gap) |`);
  }
  const WIRES = TG.WIRES || [], wires = runs.map((R) => R.TEV.filter((e) => e.type === 'graze')).flat();
  out.push(`| wire taps (${WIRES.length} prayer-flag strings) | 340 to 2100 | ${wires.length} touches on the ride | ${[...new Set(wires.map((e) => String(e.id)))].join(', ') || 'none on the line (they hang 11 to 210 m off it)'} | WIRE TAP 300 |`);
  // points by kind
  const by = {}; for (const R of runs) { const t = {}; for (const p of R.PTS) t[p.name] = (t[p.name] || 0) + p.pts; for (const [k, v] of Object.entries(t)) (by[k] = by[k] || []).push(v); }
  out.push('\nPoints the score gave the targets on a run (median over the runs that scored it; runs): ' + Object.entries(by).map(([k, v]) => `${k} ${med(v)} (${v.length}/${N})`).join(', '));
  const tot = runs.map((R) => R.PTS.reduce((a, p) => a + p.pts, 0));
  out.push(`Target points a run: median ${med(tot)}, ${Math.min(...tot)} to ${Math.max(...tot)}.`);
  // the spread: targets by 250 m of the line (rings and banners on it; strings within 30 m of it)
  const bins = Array.from({ length: Math.ceil(G.total / 250) }, () => ({ ring: 0, banner: 0, wire: 0, wireNear: 0 }));
  const put = (s, k) => { const b = bins[Math.min(bins.length - 1, Math.max(0, Math.floor(s / 250)))]; b[k]++; };
  for (const d of TG.DIAMOND_RUNS) put(sOf(d.frames[0][1], d.frames[0][0]), 'ring');
  for (const o of TG.TARGET_OBJECTS || []) put(sOf(o.at[0], o.at[1]), 'banner');
  for (const w of WIRES) { const m = w.pts[Math.floor(w.pts.length / 2)], p = G.project(m[0], m[2]); put(p.s, p.d <= 30 ? 'wireNear' : 'wire'); }
  out.push('\n| metres | ring chains | limbo banners | flag strings within 30 m | flag strings further off |\n|---|---|---|---|---|');
  bins.forEach((b, i) => out.push(`| ${i * 250}-${(i + 1) * 250} | ${b.ring} | ${b.banner} | ${b.wireNear} | ${b.wire} |`));
  // the strings: a straight flight through each (does it WIRE TAP and score), and a ride from 25 m above its lowest point that pops under it
  out.push('\n| prayer-flag string | s (m) | off the line (m) | lowest over the snow (m) | flight through it | ride + pop from 25 m above |\n|---|---|---|---|---|---|');
  for (const w of WIRES) {
    const m = w.pts[Math.floor(w.pts.length / 2)], p = G.project(m[0], m[2]);
    const low = w.pts.reduce((b, q) => (q[1] - snowAt(q[0], q[2]) < b[1] - snowAt(b[0], b[2]) ? q : b));
    out.push(`| ${w.id} ${w.name} | ${p.s.toFixed(0)} | ${p.d.toFixed(0)} | ${(low[1] - snowAt(low[0], low[2])).toFixed(1)} | ${wireFlight(w)} | ${wireRide(w, low)} |`);
  }
  return out.join('\n');
}
function wireFlight(w) {
  const m = w.pts[Math.floor(w.pts.length / 2)], a = w.pts[0], b = w.pts[w.pts.length - 1];
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
  const r = createRider({ spawn: { x: m[0] - nx * 5, z: m[2] - nz * 5, heading: Math.atan2(nx, nz) } });
  r.mode = 'AIR'; r.y = m[1] - 0.9; r.vx = nx * 12; r.vz = nz * 12; r.vy = 4; r.speed = 12;
  const sc = createScore(); let hit = false, pts = 0, seen = 0;
  for (let t = 0; t < 1; t += DT) { r.step(DT, {}); for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'graze' && e.how === 'wire' && e.id === w.id) hit = true; const n0 = sc.out.length; try { sc.event(e); } catch (er) { /* bare */ } for (const o of sc.out.slice(n0)) if (o.name === 'WIRE TAP') pts = o.pts; } }
  return hit ? `WIRE TAP, ${pts} points` : 'no touch';
}
function wireRide(w, low) {
  // our own strings: ridden along the line (square to the string), the others from straight above their lowest point; a pop 0.05 to 0.45 s before
  // the string, in 0.05 s steps: how many of the nine timings tap it, and whether riding through with no pop passes under it
  const tgt = w.own ? w.pts[Math.floor(w.pts.length / 2)] : low, [lx, ly, lz] = tgt;
  let h;
  if (w.own) { const a = w.pts[0], b = w.pts[w.pts.length - 1], dx = b[0] - a[0], dz = b[2] - a[2]; h = Math.atan2(-dz, dx); const p = G_PEAK.at(G_PEAK.project(lx, lz).s); if (Math.cos(h - p[2]) < 0) h += Math.PI; }
  else { const e = 2, gx = (snowAt(lx + e, lz) - snowAt(lx - e, lz)) / (2 * e), gz = (snowAt(lx, lz + e) - snowAt(lx, lz - e)) / (2 * e); h = Math.atan2(-gx, -gz); }
  const one = (lead) => {
    const x0 = lx - Math.sin(h) * 30, z0 = lz - Math.cos(h) * 30;
    const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
    r.speed = Math.max(r.speed, 14 * SF);
    let popped = false, seen = 0, hit = false;
    for (let t = 0; t < 4 && !hit; t += DT) {
      const d = Math.hypot(lx - r.x, lz - r.z);
      const inp = { steer: r.mode === 'RIDE' ? clamp(wrap(Math.atan2(lx - r.x, lz - r.z) - r.heading) * 2, -1, 1) : 0 };
      if (lead != null && !popped && r.mode === 'RIDE' && d < (r.speedNow ?? r.speed) * lead) { inp.pop = true; popped = true; }
      r.step(DT, inp);
      for (; seen < r.events.length; seen++) { const q = r.events[seen]; if (q.type === 'graze' && q.how === 'wire' && q.id === w.id) hit = true; }
    }
    return hit;
  };
  const leads = Array.from({ length: 17 }, (_, i) => 0.05 + i * 0.025), n = leads.filter(one).length, through = one(null);
  if (!n && ly - snowAt(lx, lz) > 4) return 'out of reach (too high)';
  return `${n * 25} ms of pop timing taps it (pops 0.05 to 0.45 s before)${w.own ? `; no pop: ${through ? 'TAPS it' : 'passes under'}` : ''}`;
}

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
  if (FIT_OUT) fs.writeFileSync(FIT_OUT, JSON.stringify([nom, ...res].map((R) => R.FT)));
  TREP.push(targetReport(G, [nom, ...res]));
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
md.push(...TREP);
console.log(md.join('\n'));
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1));
if (MD_OUT) fs.writeFileSync(MD_OUT, md.join('\n'));
