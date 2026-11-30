// APEX DROP flight plan (plans/flight-paths/PLAN.md): the reference numbers for the flight biome.
// Standalone: reads no game code. Run: node tools/flight/design-table.mjs [--svg out.svg] [--knots]
//
// What it does: flies ONE design path off the Edge (float, then a base-jump dive), then solves the
// cliff so that path arrives 7 m off a 60 degree face with matching slope. Everything after the
// join is authored directly. It prints the section table the plan quotes and checks its own
// limits (exit code 1 if any fails).
//
// The build step F0 moves FLIGHT_DESIGN and buildFlight() into src/sim/flight.js unchanged and
// makes this script import them, so the game and the plan cannot drift apart.

export const FLIGHT_DESIGN = {
  // ---- lane (constant from the lip to touchdown; never a function of speed or flow)
  laneHalf: 30,
  upBand: 12, // full climb holds this far above the flight line (metres, square to the surface)

  // ---- ground approach (local s from the biome start)
  edgeBlend: 30, // realiseAct's blend from and to BOUNDARY_GRADE (-0.26)
  boundaryGrade: -0.26,
  ridge: 200, ridgeGrade: -0.14, // flex pieces: the solver lands close to this
  runIn: 150, runInGrade: -0.18, // same grade as the boss run-ins
  ramp: 30, lipH: 6, // full-width snow kicker
  groundPace: 50, // design ground speed on the approach (real riders do 42 to 68)

  // ---- the Edge: one arc for every rider and vehicle
  floatPace: 24, // forward speed (ds/dt) from the lip until the dive eases out
  floatG: 14, floatRise: 1.2, // 1.2 s up to the apex: vy0 = 16.8, apex 10.1 m over the lip top
  deployWindow: [0.8, 1.3], // seconds after the apex: a tap in here is a CLEAN DEPLOY
  autoDeploy: 1.5, // seconds after the apex

  // ---- the dive (plunge): a base-jump fall, then an ease onto the face
  diveAccel: 30, diveSpeed: 105, // m/s2 and m/s, world vertical
  diveHold: 0.8, diveEase: 1.2, // s at dive speed, then s to ease onto the face

  // ---- the cliff
  rollOver: 20, wallGrade: -2.6, wallEase: 40, // lip rolls over into a short 69 degree wall
  faceGrade: -1.73, // 60 degrees
  facePace: 50, // ds/dt on the face (world speed 100 m/s)
  lineN: 7, lowN: 2.5, // flight line and low line, metres off the surface, square to it
  skimT: [7, 7.5, 8], // seconds of face skim per lap

  // ---- pull-out, slipstream, thread, Out
  pullOut: [[100, -0.95], [140, -0.3]], runGrade: -0.3, runPace: 84, // two ramps: more length at the shallow end keeps the turn rate even
  peakPaceMul: [1.15, 1.2, 1.25], // authored pace ramp along the slipstream, per lap
  slip: [630, 690, 750], slipN: [7, 5], // line eases from 7 m to 5 m off the deck
  thread: 40,
  out: 240, outRamp: 80, touchdown: 120, landPace: 84,

  // ---- limits this script enforces
  maxWorldSpeed: 125, maxAccel: 35, maxTurn: 25, maxPlunge: 5.0, // m/s, m/s2 (lip to skim), degrees/s (after the join), s
};

const lapIx = (lap) => Math.min(Math.max(lap | 0, 0), 2);
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** Piecewise-linear grade knots -> { at(s) -> {y, g} } with y(0) = 0. */
function profileOf(knots) {
  const y = [0];
  for (let i = 1; i < knots.length; i++) y.push(y[i - 1] + ((knots[i][1] + knots[i - 1][1]) / 2) * (knots[i][0] - knots[i - 1][0]));
  return (x) => {
    let i = 0;
    while (i < knots.length - 2 && knots[i + 1][0] <= x) i++;
    const L = knots[i + 1][0] - knots[i][0];
    const d = Math.min(Math.max(x - knots[i][0], 0), L);
    const c = L > 0 ? (knots[i + 1][1] - knots[i][1]) / L : 0;
    return { y: y[i] + knots[i][1] * d + 0.5 * c * d * d, g: knots[i][1] + c * d };
  };
}

/** The design path off the Edge in time: samples {t, d, y, vs, vy} with d, y relative to the lip deck. */
function edgePath(D, dt = 1 / 240) {
  const vy0 = D.floatG * D.floatRise;
  const tA = D.floatRise + D.autoDeploy; // auto deploy
  const vyJ = D.faceGrade * D.facePace;
  const out = [];
  let t = 0, d = 0, y = D.lipH, vy = vy0, phase = 'float', tHold = -1, vs = D.floatPace;
  const paceT = D.diveHold + D.diveEase; // forward pace eases up over the hold and the ease
  for (;;) {
    let ay;
    if (t < tA) {
      ay = -D.floatG;
    } else if (tHold < 0) {
      phase = 'dive';
      // the suit opens: the fall eases from float gravity into the dive over 0.4 s
      ay = -(D.floatG + (D.diveAccel - D.floatG) * smooth((t - tA) / 0.4));
      if (vy + ay * dt <= -D.diveSpeed) { ay = (-D.diveSpeed - vy) / dt; tHold = 0; }
    } else {
      phase = tHold < D.diveHold ? 'hold' : 'ease';
      const e0 = smooth((tHold - D.diveHold) / D.diveEase), e1 = smooth((tHold + dt - D.diveHold) / D.diveEase);
      ay = ((vyJ + D.diveSpeed) * (e1 - e0)) / dt;
      const p0 = smooth(tHold / paceT), p1 = smooth((tHold + dt) / paceT);
      vs += (D.facePace - D.floatPace) * (p1 - p0);
      tHold += dt;
    }
    out.push({ t, d, y, vs, vy, ay, phase });
    if (tHold >= paceT) break;
    vy += ay * dt; y += vy * dt; d += vs * dt; t += dt;
  }
  return { samples: out, tA, vy0 };
}

/** Uniform Catmull-Rom through a table of values: C1, so the line's slope never steps. */
function tableAt(tab, f) {
  const n = tab.length - 1;
  const i = Math.min(n - 1, Math.max(0, Math.floor(f)));
  const k = Math.min(1, Math.max(0, f - i));
  const p0 = tab[Math.max(0, i - 1)], p1 = tab[i], p2 = tab[i + 1], p3 = tab[Math.min(n, i + 2)];
  return p1 + 0.5 * k * (p2 - p0 + k * (2 * p0 - 5 * p1 + 4 * p2 - p3 + k * (3 * (p1 - p2) + p3 - p0)));
}

/** Everything about one lap's flight biome. Pure. */
export function buildFlight(lap, D = FLIGHT_DESIGN) {
  const L = lapIx(lap);
  const lip = D.edgeBlend + D.ridge + D.runIn + D.ramp;
  const E = edgePath(D);
  const last = E.samples[E.samples.length - 1];
  const dJ = last.d; // join, metres past the lip
  const hJ = D.lineN * Math.hypot(1, D.faceGrade); // vertical clearance of the line on the face
  const targetY = last.y - hJ; // ground at the join, relative to the lip deck

  // Solve the wall length so the cliff passes under the join at exactly the line clearance.
  const cliff = (W) => {
    const k = [[0, D.runInGrade]];
    let s = 0;
    const add = (len, g) => { if (len > 0) { s += len; k.push([s, g]); } };
    add(D.rollOver, D.wallGrade);
    add(W, D.wallGrade);
    add(D.wallEase, D.faceGrade);
    add(Math.max(1, dJ - s), D.faceGrade);
    return { k, y: profileOf(k)(dJ).y };
  };
  let lo = 0, hi = 120;
  if (cliff(lo).y < targetY) throw new Error(`flight: the dive cannot reach a ${D.faceGrade} face (short by ${(targetY - cliff(lo).y).toFixed(1)} m): lengthen the dive or slow floatPace`);
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (cliff(m).y > targetY) lo = m; else hi = m; }
  const wall = (lo + hi) / 2;

  const skim = D.skimT[L] * D.facePace;
  const knots = [];
  let s = 0;
  const add = (len, g) => { s += len; knots.push([s, g]); };
  knots.push([0, D.boundaryGrade]);
  add(D.edgeBlend, D.ridgeGrade);
  add(D.ridge - 20, D.ridgeGrade);
  add(20, D.runInGrade);
  add(D.runIn + D.ramp, D.runInGrade); // s = lip
  for (const [x, g] of cliff(wall).k.slice(1)) knots.push([lip + x, g]);
  s = lip + dJ;
  knots[knots.length - 1][0] = s;
  const sJoin = s;
  add(skim, D.faceGrade);
  const sPull = s;
  for (const [pl, pg] of D.pullOut) add(pl, pg);
  const sSlip = s;
  const pullLen = sSlip - sPull;
  add(D.slip[L], D.runGrade);
  const sThread = s;
  add(D.thread, D.runGrade);
  const sOut = s;
  add(D.outRamp, D.boundaryGrade);
  add(D.out - D.outRamp, D.boundaryGrade);
  add(D.edgeBlend, D.boundaryGrade);
  const len = s;
  const ground = profileOf(knots);
  const lipY = ground(lip).y;

  // Flight line: vertical height above the deck. Edge: the design path. After: authored clearances.
  const STEP = 2; // metres between table entries
  const edgeH = [], edgePace = [];
  { let j = 0; for (let d = 0; d <= dJ + STEP; d += STEP) { const dd = Math.min(d, dJ); while (j < E.samples.length - 1 && E.samples[j + 1].d < dd) j++; const a = E.samples[j], b = E.samples[Math.min(j + 1, E.samples.length - 1)]; const k = b.d > a.d ? Math.min(1, (dd - a.d) / (b.d - a.d)) : 0; edgeH.push(a.y + (b.y - a.y) * k + lipY - ground(lip + dd).y + (d - dd) * 0); edgePace.push(a.vs + (b.vs - a.vs) * k); } }
  const sTouch = sOut + D.touchdown;
  const lineH = (x) => {
    if (x < lip) return 0;
    if (x < sJoin) return tableAt(edgeH, (x - lip) / STEP);
    const sec = Math.hypot(1, ground(x).g);
    if (x < sSlip) return D.lineN * sec;
    if (x < sThread) return (D.slipN[0] + (D.slipN[1] - D.slipN[0]) * smooth((x - sSlip - D.slip[L] * 0.45) / (D.slip[L] * 0.4))) * sec;
    if (x < sOut) return D.slipN[1] * sec;
    return D.slipN[1] * sec * (1 - smooth((x - sOut) / D.touchdown));
  };
  const line = (x) => { const e = 0.5; return { h: lineH(x), slope: (lineH(x + e) - lineH(x - e)) / (2 * e) }; };

  // Pace (ds/dt), the same for the player and every bot.
  const peak = D.runPace * D.peakPaceMul[L];
  const pace = (x) => {
    if (x < lip) return D.groundPace;
    if (x < sJoin) return tableAt(edgePace, (x - lip) / STEP);
    if (x < sPull) return D.facePace;
    if (x < sSlip) return D.facePace + (D.runPace - D.facePace) * smooth((x - sPull) / pullLen);
    if (x < sThread) return D.runPace + (peak - D.runPace) * ((x - sSlip) / D.slip[L]);
    if (x < sOut) return peak;
    return peak + (D.landPace - peak) * smooth((x - sOut) / D.touchdown);
  };

  const autoD = E.samples.find((q) => q.t >= E.tA).d;
  const sec = {
    ridge: [0, D.edgeBlend + D.ridge], runIn: [D.edgeBlend + D.ridge, lip - D.ramp], ramp: [lip - D.ramp, lip],
    float: [lip, lip + autoD], plunge: [lip + autoD, sJoin], skim: [sJoin, sPull], pullOut: [sPull, sSlip],
    slipstream: [sSlip, sThread], thread: [sThread, sOut], out: [sOut, len],
  };
  return { lap: L, knots, ground, lip, lipY, sJoin, sPull, sSlip, sThread, sOut, sTouch, len, wall, sec, line, pace, edge: E, autoD, drop: -ground(len).y };
}

/** Fly the design line hands-off: samples every dt with world velocity and acceleration. */
export function flyDesign(lap, D = FLIGHT_DESIGN, dt = 1 / 120) {
  const F = buildFlight(lap, D);
  const out = [];
  let t = 0, s = 0;
  while (s < F.len) {
    const g = F.ground(s);
    let h = F.line(s).h;
    if (s < F.lip && s >= F.lip - D.ramp) { const r = (s - (F.lip - D.ramp)) / D.ramp; h = r * r * D.lipH; }
    const vs = F.pace(s);
    out.push({ t, s, y: g.y + h, h, n: h / Math.hypot(1, g.g), vs, g: g.g });
    s += vs * dt; t += dt;
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    out[i].vy = (b.y - a.y) / (b.t - a.t || dt);
    out[i].v = Math.hypot(out[i].vs, out[i].vy);
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 9)], b = out[Math.min(out.length - 1, i + 9)];
    out[i].acc = Math.hypot((b.vy - a.vy) / (b.t - a.t), (b.vs - a.vs) / (b.t - a.t));
    out[i].turn = (Math.abs(Math.atan2(b.vy, b.vs) - Math.atan2(a.vy, a.vs)) / (b.t - a.t)) * (180 / Math.PI);
  }
  return { F, samples: out };
}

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
