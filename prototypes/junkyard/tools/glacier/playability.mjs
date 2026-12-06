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
const { ride, approach, freeSpans, railApproach } = await import('../../tests/glacierRide.mjs');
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
    const sv = o.samples.map((q) => q[4]).sort((a, b) => a - b);
    runs.push({ seed, p10: sv[Math.floor(0.1 * (sv.length - 1))], finished: o.time !== null, time: o.time, nan: o.nan, respawns: o.respawns.map((r) => r.reason), minSpeed: o.minSpeed, maxSpeed: o.maxSpeed, longestAir: Math.max(0, ...air), landings: o.grades, takeoffs: o.takeoffs.length, rails: [...o.rails], walls: o.walls, endAt: [o.x, o.z].map((v) => +v.toFixed(0)) });
    void prev;
  }
  res.r1[line] = { runs, finished: runs.filter((r) => r.finished).length, of: runs.length, nan: runs.filter((r) => r.nan).length, invalid: runs.reduce((a, r) => a + r.respawns.filter((x) => x === 'invalid').length, 0), stuck: runs.reduce((a, r) => a + r.respawns.filter((x) => x === 'stuck').length, 0), otherRespawns: runs.reduce((a, r) => a + r.respawns.filter((x) => x !== 'invalid' && x !== 'stuck').length, 0), maxSpeed: Math.max(...runs.map((r) => r.maxSpeed)), minSpeed: Math.min(...runs.map((r) => r.minSpeed)), p10: Math.min(...runs.map((r) => r.p10)), longestAir: Math.max(...runs.map((r) => r.longestAir)), times: runs.filter((r) => r.time).map((r) => +r.time.toFixed(1)) };
}

// ---- R2 (D13): all 131 kicker records, one straight approach from 25 m and from 40 m up the heading, no input, design speeds = vReal x 1.2247
for (const k of L.KICKERS) res.r2.push({ id: k.id, grade: k.grade, exact: k.exact, v: k.v, vReal: k.vReal, r25: approach(k, 25), r40: approach(k, 40) });
// ---- R3 (D13): every grind line with a free span over 4 m, one approach along its axis from 15 m above the high end of that span (and from its first point)
{
  const fs = freeSpans(4);
  res.r3 = fs.map((f) => ({ ...railApproach(f), first: (({ locked, slid, exitDist }) => ({ locked, slid, exitDist }))(railApproach(f, 15, { from: 'first' })) }));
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
let md = '# Glacier playability (PLAN 11, revision 3: D12, D13)\n\nThe repo\'s rider and autopilot, unchanged, seeded, in node. Nothing is tuned to pass.\n\n## R1: each run line, top to finish\n\n| line | finished | NaN | invalid | stuck | other respawns | speed p10 (worst seed) / max (m/s) | longest air (s) | finish times (s) |\n|---|---|---|---|---|---|---|---|---|\n';
for (const [k, v] of Object.entries(res.r1)) md += `| ${k} | ${v.finished}/${v.of} | ${v.nan} | ${v.invalid} | ${v.stuck} | ${v.otherRespawns} | ${v.p10.toFixed(1)} / ${v.maxSpeed.toFixed(1)} | ${v.longestAir.toFixed(1)} | ${v.times.length ? Math.min(...v.times) + ' to ' + Math.max(...v.times) : '-'} |\n`;
const R = res.r2, q = (arr, p) => arr[Math.floor(p * (arr.length - 1))];
const sect = (key) => {
  const landed = R.filter((r) => r[key].landed), took = R.filter((r) => r[key].took), cl = landed.filter((r) => ['CLEAN', 'PERFECT', 'STOMPED', 'GOOD'].includes(r[key].grade));
  const rat = landed.map((r) => r[key].ratio).filter((x) => x != null).sort((a, b) => a - b);
  const out = landed.filter((r) => r[key].ratio != null && (r[key].ratio < 0.85 || r[key].ratio > 1.15));
  return `- From ${key.slice(1)} m: ${took.length} of ${R.length} take off, ${landed.length} land (${(100 * landed.length / R.length).toFixed(1)}%), ${cl.length} of those CLEAN or better; flight / real ballistic distance p10 / p50 / p90 = ${q(rat, 0.1).toFixed(3)} / ${q(rat, 0.5).toFixed(3)} / ${q(rat, 0.9).toFixed(3)}; within 0.85 to 1.15: ${rat.length - out.length} of ${rat.length}.\n  - Outside 0.85 to 1.15 (${out.length}): ${out.map((r) => `${r.id} ${r[key].ratio.toFixed(2)}`).join(', ') || 'none'}\n  - Not landed: ${R.filter((r) => !r[key].landed).map((r) => r.id + (r[key].respawn ? '/' + r[key].respawn : '')).join(', ') || 'none'}\n  - Grades: ${JSON.stringify(landed.reduce((m, r) => { m[r[key].grade] = (m[r[key].grade] || 0) + 1; return m; }, {}))}; lip speed p10 / p50 / p90 ${[0.1, 0.5, 0.9].map((p) => q(landed.map((r) => r[key].lipSpeed).sort((a, b) => a - b), p).toFixed(1)).join(' / ')} m/s; air time p50 ${q(landed.map((r) => r[key].air).sort((a, b) => a - b), 0.5).toFixed(2)} s`;
};
md += `\n## R2: the 131 kicker records, one straight approach, no input, design speeds vReal x 1.2247\n\n${sect('r25')}\n${sect('r40')}\n\nThe real ballistic distance is recomputed (drag-free, g = 10, over the built ground) at the real speed equivalent to the rider's own lip speed (3-D speed / 1.2247); at 8, 12, 16, 20 m/s it reproduces the spec's \`ballistic_real_g\` (507 of 524 within max(1 m, 10%), median difference 0.25 m). The rider keeps the Junkyard Jam launch law and physics; only gravity is mapped.\n`;
const r3 = res.r3, lk = (r) => r.locked || r.first.locked;
md += `\n## R3: ${r3.length} grind lines with a free span over 4 m, one approach along the axis from 15 m above the high end\n\n- Lock on from the high end: ${r3.filter((r) => r.locked).length}; from the first point: ${r3.filter((r) => r.first.locked).length}; either: ${r3.filter(lk).length} of ${r3.length}. Slid to the span end after locking: ${r3.filter((r) => r.locked && r.slid).length} of ${r3.filter((r) => r.locked).length}; NaN ${r3.filter((r) => r.nan).length}; respawns ${r3.filter((r) => r.respawns.length).length}.\n- Do not lock from either end: ${r3.filter((r) => !lk(r)).map((r) => r.id + (r.buried ? '(buried span)' : '')).join(', ') || 'none'}\n`;
md += `\n## R4: ${res.r4.runs} seeded random runs of 120 s\n\n${JSON.stringify(res.r4)}\n`;
fs.writeFileSync(path.join(out, 'playability.md'), md);
console.log(md);
