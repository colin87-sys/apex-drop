// Rider playability on the Glacier (PLAN section 11): scripted with the repo's rider and autopilot, seeded, in node.
//   node tools/glacier/playability.mjs [--out /path/dir] [--quick]
// R1 each run line top to finish (seeds 1 to 10), R2 one straight approach per jump from 25 m and 40 m, no input, R3 one approach per rail,
// R4 200 seeded random runs of 120 s. Writes playability.json and playability.md. Nothing is tuned to pass: the numbers are what the
// map does with the unchanged rider.
import fs from 'node:fs';
import path from 'node:path';
process.env.JJ_MAP = 'glacier';
const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('out', '/mnt/project-files/glacier-faithful/build'));
const quick = process.argv.includes('--quick');
const { ride } = await import('../../tests/glacierRide.mjs');
const L = await import('../../src/park/layout.js');
const T = await import('../../src/park/terrain.js');
const { createRider, MODE } = await import('../../src/sim/rider.js');
const { RIDE } = await import('../../src/config.js');
const { mulberry32 } = L;
const DEG = Math.PI / 180, DT = 1 / 120;
const res = { r1: {}, r2: [], r3: [], r4: {} };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };

// ---- R1
for (const line of ['fall', 'main', 'sbx', 'B', 'C', 'E', 'F', 'D']) {
  const runs = [];
  for (let seed = 1; seed <= (quick ? 3 : 10); seed++) {
    const o = ride(seed, line, { maxT: 300 });
    const air = []; let prev = null; for (const lnd of o.landings) air.push(lnd.air);
    runs.push({ seed, finished: o.time !== null, time: o.time, nan: o.nan, respawns: o.respawns.map((r) => r.reason), minSpeed: o.minSpeed, maxSpeed: o.maxSpeed, longestAir: Math.max(0, ...air), landings: o.grades, takeoffs: o.takeoffs.length, rails: [...o.rails], walls: o.walls, endAt: [o.x, o.z].map((v) => +v.toFixed(0)) });
    void prev;
  }
  res.r1[line] = { runs, finished: runs.filter((r) => r.finished).length, of: runs.length, nan: runs.filter((r) => r.nan).length, invalid: runs.reduce((a, r) => a + r.respawns.filter((x) => x === 'invalid').length, 0), stuck: runs.reduce((a, r) => a + r.respawns.filter((x) => x === 'stuck').length, 0), otherRespawns: runs.reduce((a, r) => a + r.respawns.filter((x) => x !== 'invalid' && x !== 'stuck').length, 0), maxSpeed: Math.max(...runs.map((r) => r.maxSpeed)), minSpeed: Math.min(...runs.map((r) => r.minSpeed)), longestAir: Math.max(...runs.map((r) => r.longestAir)), times: runs.filter((r) => r.time).map((r) => +r.time.toFixed(1)) };
}

// ---- R2: straight approach to each jump, from 25 m and from 40 m up its heading, no input
function approach(k, dist) {
  const r = k.rot * DEG, x = k.c[0] - Math.sin(r) * (k.L + dist), z = k.c[1] - Math.cos(r) * (k.L + dist);
  const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: r } });
  let t = 0, seen = 0, took = null, land = null, bad = false;
  while (t < 14 && !land) {
    rd.step(DT, { steer: 0 }); t += DT;
    if (!Number.isFinite(rd.x + rd.y + rd.z)) { bad = true; break; }
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'takeoff' && e.from === k.id && !took) took = { speed: e.speed, air: e.air };
      if (e.type === 'land' && took && !land) land = { grade: e.grade, air: e.airTime, x: e.x, z: e.z, speed: e.speed, from: e.from };
      if (e.type === 'respawn') { land = land || { respawn: e.reason }; }
    }
  }
  return { took, land, bad };
}
for (const k of L.KICKERS) {
  const a = approach(k, 25), b = approach(k, 40);
  res.r2.push({ id: k.id, exact: k.exact, approx: k.approx, grade: k.grade, v: k.v, r25: a, r40: b });
}
// ---- R3: one approach per rail along its axis from 15 m above the high end
for (const q of L.RAILS) {
  const a = q.pts[0], b = q.pts[q.pts.length - 1], hi = a[2] >= b[2] ? a : b, lo = hi === a ? b : a;
  const dx = lo[0] - hi[0], dz = lo[1] - hi[1], l = Math.hypot(dx, dz) || 1, hd = Math.atan2(dx, dz);
  const x = hi[0] - dx / l * 15, z = hi[1] - dz / l * 15;
  const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: hd } });
  let t = 0, seen = 0, grind = false, bad = false, reasons = [];
  while (t < 8) { rd.step(DT, { steer: 0 }); t += DT; if (!Number.isFinite(rd.x + rd.y + rd.z)) { bad = true; break; } for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'grind' && e.rail === q.id) grind = true; if (e.type === 'respawn') reasons.push(e.reason); } }
  res.r3.push({ id: q.id, grade: q.grade, kind: q.kind, locked: grind, nan: bad, respawns: reasons });
}
// ---- R4: random runs of 120 s
{
  const N = quick ? 20 : 200, lines = ['fall', 'main', 'sbx', 'B', 'C', 'E', 'F', 'D'];
  const { createAutopilot } = await import('../../src/sim/autopilot.js');
  let nan = 0, under = 0, outside = 0, stuckLate = 0, respawns = 0, lifts = 0;
  for (let i = 0; i < N; i++) {
    const rnd = mulberry32(1000 + i), rd = createRider(), ap = createAutopilot({ line: lines[i % lines.length] });
    let t = 0, steer = 0, tgt = 0, stuckFor = 0;
    while (t < 120) {
      if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) tgt = (rnd() * 2 - 1) * 0.8;
      steer += (tgt - steer) * 0.1;
      const inp = i % 2 ? { steer, pop: rnd() < 0.01 } : { ...ap.input(rd), steer: Math.max(-1, Math.min(1, steer * 0.3)), pop: rnd() < 0.01 };
      rd.step(DT, inp); t += DT;
      if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { nan++; break; }
      const g = T.groundAt(rd.x, rd.z); if (rd.mode === MODE.RIDE && rd.y < g - 0.3) under++;
      const [l, r] = T.limitsAt(rd.z); if (rd.x < l - 0.5 || rd.x > r + 0.5) outside++;
      stuckFor = rd.speedNow < RIDE.STUCK_SPEED ? stuckFor + DT : 0; if (stuckFor > 4) stuckLate++;
    }
    respawns += rd.stats.respawns; lifts += rd.stats.lifts;
  }
  res.r4 = { runs: N, nan, ridingUnderTerrain: under, outsideBounds: outside, slowOver4s: stuckLate, respawns, lifts };
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'playability.json'), JSON.stringify(res));
// markdown
let md = '# Glacier playability (PLAN 11)\n\nThe repo\'s rider and autopilot, unchanged, seeded, in node. Nothing is tuned to pass.\n\n## R1: each run line, top to finish\n\n| line | finished | NaN | invalid | stuck | other respawns | speed min / max (m/s) | longest air (s) | finish times (s) |\n|---|---|---|---|---|---|---|---|---|\n';
for (const [k, v] of Object.entries(res.r1)) md += `| ${k} | ${v.finished}/${v.of} | ${v.nan} | ${v.invalid} | ${v.stuck} | ${v.otherRespawns} | ${v.minSpeed.toFixed(1)} / ${v.maxSpeed.toFixed(1)} | ${v.longestAir.toFixed(1)} | ${v.times.length ? Math.min(...v.times) + ' to ' + Math.max(...v.times) : '-'} |\n`;
const exact = res.r2.filter((r) => r.exact);
const took = (a) => a.filter((r) => r.r25.took), landed = (a) => a.filter((r) => r.r25.took && r.r25.land?.grade);
const clean = (a) => a.filter((r) => ['CLEAN', 'PERFECT', 'STOMPED', 'GOOD'].includes(r.r25.land?.grade));
md += `\n## R2: one straight approach per jump, no input\n\n- From 25 m: exact kickers (${exact.length}): ${took(exact).length} take off, ${landed(exact).length} land with a grade, ${clean(exact).length} CLEAN or better. All 134 jumps: ${took(res.r2).length} take off, ${landed(res.r2).length} land.\n- From 40 m: exact kickers ${exact.filter((r) => r.r40.took).length} take off, ${exact.filter((r) => r.r40.land?.grade).length} land.\n- Grades from 25 m, exact kickers: ${JSON.stringify(exact.reduce((m, r) => { const g = r.r25.land?.grade || (r.r25.took ? 'no landing' : 'no take-off'); m[g] = (m[g] || 0) + 1; return m; }, {}))}\n- Did not take off from 25 m (exact): ${exact.filter((r) => !r.r25.took).map((r) => r.id).join(', ') || 'none'}\n`;
md += `\n## R3: one approach per rail along its axis from 15 m above the high end\n\n- Locked on: ${res.r3.filter((r) => r.locked).length} of ${res.r3.length} (exact: ${res.r3.filter((r) => r.grade === 'EXACT' && r.locked).length} of ${res.r3.filter((r) => r.grade === 'EXACT').length}); NaN ${res.r3.filter((r) => r.nan).length}; with a respawn ${res.r3.filter((r) => r.respawns.length).length}.\n- Did not lock (exact): ${res.r3.filter((r) => r.grade === 'EXACT' && !r.locked).map((r) => r.id).join(', ') || 'none'}\n`;
md += `\n## R4: ${res.r4.runs} seeded random runs of 120 s\n\n${JSON.stringify(res.r4)}\n`;
fs.writeFileSync(path.join(out, 'playability.md'), md);
console.log(md);
