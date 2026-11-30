// APEX DROP flight plan (plans/flight-paths/PLAN.md): the reference numbers for the flight biome.
// Run: node tools/flight/design-table.mjs [--svg out.svg] [--knots]
//
// Flies ONE design path off the Edge (float, then a base-jump dive), solves the cliff so that path
// arrives 7 m off a 60 degree face with matching slope, prints the section table the plan quotes
// and checks its own limits (exit code 1 if any fails). FLIGHT_DESIGN and buildFlight() live in
// src/sim/flight.js (moved there unchanged in step F0.1), so the game and the plan cannot drift.

import { FLIGHT_DESIGN, buildFlight, flyDesign } from '../../src/sim/flight.js';

export { FLIGHT_DESIGN, buildFlight, flyDesign };

function table() {
  const D = FLIGHT_DESIGN;
  let ok = true;
  const check = (cond, msg) => { if (!cond) { ok = false; console.log(`  FAIL: ${msg}`); } };
  for (let lap = 0; lap < 3; lap++) {
    const { F, samples } = flyDesign(lap);
    console.log(`\nLAP ${lap + 1}: biome ${Math.round(F.len)} m long, drops ${Math.round(F.drop)} m, lip at local s ${F.lip}, join at lip+${Math.round(F.sJoin - F.lip)} m, wall ${F.wall.toFixed(1)} m`);
    console.log('section        s0    s1   len  time   drop  grade  pace  world m/s  line n (m)');
    for (const [name, [a, b]] of Object.entries(F.sec)) {
      const q = samples.filter((z) => z.s >= a && z.s < b);
      if (!q.length) continue;
      const tt = q[q.length - 1].t - q[0].t;
      const v = q.map((z) => z.v), n = q.map((z) => z.n);
      const air = a >= F.lip;
      console.log(`${name.padEnd(11)} ${String(Math.round(a)).padStart(5)} ${String(Math.round(b)).padStart(5)} ${String(Math.round(b - a)).padStart(5)} ${tt.toFixed(1).padStart(5)} ${String(Math.round(F.ground(a).y - F.ground(b).y)).padStart(6)} ${F.ground((a + b) / 2).g.toFixed(2).padStart(6)} ${`${Math.round(q[0].vs)}-${Math.round(q[q.length - 1].vs)}`.padStart(6)} ${`${Math.round(Math.min(...v))}-${Math.round(Math.max(...v))}`.padStart(9)}  ${air ? `${Math.min(...n).toFixed(0)}-${Math.max(...n).toFixed(0)}` : ''}`);
    }
    const air = samples.filter((z) => z.s >= F.lip && z.s < F.sTouch);
    const dep = samples.find((z) => z.s >= F.lip + F.autoD);
    const join = samples.find((z) => z.s >= F.sJoin);
    const edge = samples.filter((z) => z.s >= F.lip + 8 && z.s < F.sPull);
    const all = samples.filter((z) => z.s >= F.lip + 8 && z.s < F.sTouch);
    const peakV = Math.max(...all.map((z) => z.v)), peakA = Math.max(...edge.map((z) => z.acc)), pullA = Math.max(...samples.filter((z) => z.s >= F.sJoin && z.s < F.sOut).map((z) => z.turn));
    console.log(`total ${samples[samples.length - 1].t.toFixed(1)} s, airborne ${(air[air.length - 1].t - air[0].t).toFixed(1)} s`);
    console.log(`auto deploy at lip+${Math.round(F.autoD)} m, ${Math.round(dep.h)} m of air under the rider (${Math.round(dep.n)} m square to the rock); plunge ${(join.t - dep.t).toFixed(1)} s`);
    if (lap === 0) {
      const apexD = D.floatPace * D.floatRise;
      console.log(`deploy points as distance past the lip (the game uses these, not timers): apex ${apexD.toFixed(1)} m, CLEAN DEPLOY window ${(apexD + D.deployWindow[0] * D.floatPace).toFixed(1)} to ${(apexD + D.deployWindow[1] * D.floatPace).toFixed(1)} m, auto ${F.autoD.toFixed(1)} m`);
    }
    console.log(`peak world speed ${peakV.toFixed(0)} m/s; peak acceleration lip to skim ${peakA.toFixed(0)} m/s2; fastest the path turns after the join ${pullA.toFixed(0)} degrees/s`);
    check(peakV <= D.maxWorldSpeed, `world speed ${peakV.toFixed(0)} over ${D.maxWorldSpeed}`);
    check(peakA <= D.maxAccel, `acceleration over ${D.maxAccel}`);
    check(pullA <= D.maxTurn, `path turns faster than ${D.maxTurn} degrees/s after the join`);
    check(join.t - dep.t <= D.maxPlunge, `plunge over ${D.maxPlunge} s`);
    check(Math.abs(F.ground(0).g - D.boundaryGrade) < 1e-9 && Math.abs(F.ground(F.len).g - D.boundaryGrade) < 1e-9, 'biome must start and end at the boundary grade');
    for (let i = 1; i < samples.length; i++) {
      if (samples[i].s < F.lip + 1 || samples[i].s > F.sTouch) continue;
      if (Math.abs(samples[i].vy - samples[i - 1].vy) > 1.5) { check(false, `world vertical speed steps ${(samples[i].vy - samples[i - 1].vy).toFixed(1)} m/s in one tick at local s ${samples[i].s.toFixed(0)}`); break; }
    }
    check(Math.min(...all.filter((z) => z.s < F.sOut).map((z) => z.n)) >= 4.9, 'flight line closer than 5 m to the surface before the Out');
    check(F.wall > 1 && F.wall < 110, 'wall length out of range');
  }
  console.log(ok ? '\nAll design limits hold.' : '\nDESIGN LIMITS FAILED.');
  return ok;
}

function knotTable() {
  for (let lap = 0; lap < 3; lap++) {
    const F = buildFlight(lap);
    console.log(`\nLAP ${lap + 1} fall line knots [local s, grade] and ground y:`);
    for (const [x, g] of F.knots) console.log(`  ${x.toFixed(1).padStart(7)}  ${g.toFixed(3).padStart(7)}  ${F.ground(x).y.toFixed(1).padStart(8)}`);
  }
}

async function svg(file) {
  const { F, samples } = flyDesign(0);
  const W = 1320, pad = 46;
  const sx = (W - 2 * pad) / F.len;
  const yMax = 70, yMin = -F.drop - 40;
  const H = Math.round((yMax - yMin) * sx + 2 * pad + 20);
  const X = (s) => pad + s * sx, Y = (y) => pad + (yMax - y) * sx;
  let terr = `M ${X(0)} ${Y(0)}`;
  for (let s = 0; s <= F.len; s += 3) terr += ` L ${X(s).toFixed(1)} ${Y(F.ground(s).y).toFixed(1)}`;
  const ground = `${terr} L ${X(F.len)} ${H - 4} L ${X(0)} ${H - 4} Z`;
  let path = '';
  for (const q of samples) if (q.s >= F.lip - FLIGHT_DESIGN.ramp && q.s <= F.sTouch) path += `${path ? 'L' : 'M'} ${X(q.s).toFixed(1)} ${Y(q.y).toFixed(1)} `;
  const col = { ridge: '#5e8f62', runIn: '#8a9a3c', ramp: '#333', float: '#d99400', plunge: '#d63a6e', skim: '#1f8fe0', pullOut: '#7c53e6', slipstream: '#12a36c', thread: '#e55a00', out: '#5a6470' };
  const label = { ridge: 'Ridge', runIn: 'Run-in', float: 'THE EDGE', plunge: 'Dive', skim: 'Face skim', pullOut: 'Pull-out', slipstream: 'Slipstream: ring chains, speed builds', thread: 'Thread', out: 'The Out' };
  const at = (s) => samples.find((z) => z.s >= s) || samples[samples.length - 1];
  let marks = '';
  for (const [name, [a, b]] of Object.entries(F.sec)) {
    const q = at((a + b) / 2);
    const tt = at(b - 0.01).t - at(a).t;
    if (!label[name]) continue;
    const above = name === 'ridge' || name === 'runIn' || name === 'float' || name === 'slipstream' || name === 'thread' || name === 'out' || name === 'pullOut';
    const tx = X(q.s) + (above ? (name === 'slipstream' ? 40 : 0) : 18), ty = Y(q.y) + (above ? (name === 'slipstream' ? -52 : -34) : 4);
    marks += `<text x="${tx.toFixed(0)}" y="${ty.toFixed(0)}" font-size="13" text-anchor="${above ? 'middle' : 'start'}" fill="${col[name]}" font-family="sans-serif" font-weight="700">${label[name]}</text><text x="${tx.toFixed(0)}" y="${(ty + 14).toFixed(0)}" font-size="11" text-anchor="${above ? 'middle' : 'start'}" fill="#444" font-family="sans-serif">${tt.toFixed(1)} s</text>`;
    marks += `<circle cx="${X(a).toFixed(1)}" cy="${Y(at(a).y).toFixed(1)}" r="2.6" fill="${col[name]}"/>`;
  }
  // pickups (schematic): dive rings, skim trail, two slipstream chains, bullseye
  let rings = '';
  const ring = (s, c, r = 5) => { const q = at(s); const ang = (Math.atan2(-(q.vy), q.vs) * 180) / Math.PI; rings += `<ellipse cx="${X(q.s).toFixed(1)}" cy="${Y(q.y).toFixed(1)}" rx="1.6" ry="${r}" transform="rotate(${ang.toFixed(0)} ${X(q.s).toFixed(1)} ${Y(q.y).toFixed(1)})" fill="none" stroke="${c}" stroke-width="1.6"/>`; };
  const tAt = (t) => (samples.find((z) => z.t >= t) || samples[samples.length - 1]).s;
  const tDep = at(F.lip + F.autoD).t, tJoin = at(F.sJoin).t, tSlip = at(F.sSlip).t;
  for (const dtR of [1.6, 2.6, 3.6]) ring(tAt(tDep + dtR), col.plunge, 6);
  for (let t = tJoin + 0.9; t < at(F.sPull).t - 0.4; t += 1.5) ring(tAt(t), col.skim);
  ring(F.sPull + (F.sSlip - F.sPull) * 0.55, col.pullOut, 6);
  for (let i = 0; i < 5; i++) ring(tAt(tSlip + 0.7 + i * 0.65), col.slipstream);
  for (let i = 0; i < 5; i++) ring(tAt(tSlip + 0.7 + 4 * 0.65 + 1.2 + i * 0.6), col.slipstream);
  ring(F.sThread + 20, col.thread, 7);
  const dep = at(F.lip + F.autoD);
  marks += `<line x1="${X(dep.s)}" y1="${Y(dep.y)}" x2="${X(dep.s)}" y2="${Y(F.ground(dep.s).y)}" stroke="#d99400" stroke-width="1" stroke-dasharray="3 3"/><text x="${X(dep.s) - 6}" y="${(Y(dep.y) + Y(F.ground(dep.s).y)) / 2 + 8}" text-anchor="end" font-size="11" fill="#8a5f00" font-family="sans-serif">${Math.round(dep.h)} m of air</text>`;
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#f7f4ec"/><path d="${ground}" fill="#d9e3ea" stroke="#5b6b78" stroke-width="1.5"/><path d="${path}" fill="none" stroke="#111" stroke-width="1.8" stroke-dasharray="6 4"/>${rings}${marks}<text x="${pad}" y="24" font-size="15" font-family="sans-serif" font-weight="700" fill="#111">Flight biome, lap 1, side view to scale: ${Math.round(F.len)} m long, ${Math.round(F.drop)} m of drop.</text><text x="${pad}" y="42" font-size="12" font-family="sans-serif" fill="#444">Dashed: the line the suit flies hands-off. Hoops: rings (schematic). Times are hands-off.</text></svg>`;
  const fs = await import('node:fs');
  fs.writeFileSync(file, doc);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ok = table();
  if (process.argv.includes('--knots')) knotTable();
  const i = process.argv.indexOf('--svg');
  if (i > 0) await svg(process.argv[i + 1]);
  if (!ok) process.exit(1);
}
