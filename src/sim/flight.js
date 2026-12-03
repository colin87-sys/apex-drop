// APEX DROP — the flight biome (plans/flight-paths/PLAN.md, behind ?flight=1).
//
// One authored path off the Edge: ride a ridge, launch off a full-width kicker, float, dive at
// 77 degrees, skim a 60 degree face, pull out, fly the slipstream and land. The cliff is solved
// from the path so the path always arrives 7 m off the face with matching slope. FLIGHT_DESIGN and
// buildFlight() came from tools/flight/design-table.mjs unchanged (that script now imports them),
// so the game and the plan cannot drift apart. Pure and seedless (no random numbers), no allocation per call on
// the hot path (flightLine, flightPace, stepOffset).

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
  floorN: 1.1, // a full dive's floor: the deep skim under the low line, where the drifts can clip you
  skimT: [7, 7.5, 8], // seconds of face skim per lap

  // ---- pull-out, slipstream, thread, Out
  pullOut: [[100, -0.95], [150, -0.3]], runGrade: -0.3, runPace: 96, // two ramps: more length at the shallow end keeps the turn rate even
  peakPaceMul: [1.15, 1.2, 1.25], // authored pace ramp along the slipstream, per lap (real 115, 120, 125 at the thread)
  slip: [630, 690, 750], slipN: [7, 5], // line eases from 7 m to 5 m off the deck
  thread: 40,
  out: 240, outRamp: 80, touchdown: 220, landPace: 84, // (touchdown: the LEGEND zone; ROOKIE and PRO come down sooner, FEEL 6.2)

  // ---- limits this script enforces
  maxWorldSpeed: 130, maxAccel: 35, maxTurn: 25, maxPlunge: 5.0, // m/s, m/s2 (lip to skim), degrees/s (after the join), s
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

/** Derivative of tableAt with respect to f. */
function tableSlope(tab, f) {
  const n = tab.length - 1;
  const i = Math.min(n - 1, Math.max(0, Math.floor(f)));
  const k = Math.min(1, Math.max(0, f - i));
  const p0 = tab[Math.max(0, i - 1)], p1 = tab[i], p2 = tab[i + 1], p3 = tab[Math.min(n, i + 2)];
  return 0.5 * (p2 - p0 + 2 * k * (2 * p0 - 5 * p1 + 4 * p2 - p3) + 3 * k * k * (3 * (p1 - p2) + p3 - p0));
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
  const faceReal = D.facePace * Math.hypot(1, D.faceGrade);
  const pace = (x) => {
    if (x < lip) return D.groundPace;
    if (x < sJoin) return tableAt(edgePace, (x - lip) / STEP);
    if (x < sPull) return D.facePace;
    // (FEEL 4.2 C: real speed never sags out of the dive: the pull-out holds at least the face's
    // real speed while the slope flattens, and the run starts there)
    if (x < sSlip) return Math.max(D.facePace + (D.runPace - D.facePace) * smooth((x - sPull) / pullLen), faceReal / Math.hypot(1, ground(x).g));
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


// =====================================================================================
// Game-side helpers (PLAN 8.2)
// =====================================================================================

/**
 * Which design lap a course lap flies. Slice 1 flies lap 1 content on every lap (PLAN 3.3);
 * slice 3 returns min(lap, 2).
 */
export function flightLapIx(lap) {
  return 0 * lap;
}

const BUILT = [];
/** Cached buildFlight for a course lap (lap index clamped). */
export function flightFor(lap) {
  const L = flightLapIx(lap);
  if (!BUILT[L]) {
    const F = buildFlight(L);
    // The biome is a whole number of metres; the extra fraction is flat boundary grade after the Out
    F.biomeLen = Math.ceil(F.len - 1e-9);
    F.biomeDrop = F.drop + (F.biomeLen - F.len) * -FLIGHT_DESIGN.boundaryGrade;
    // The flight line in lookup form: vertical height above the ground every 0.5 m
    const STEP = 0.5;
    const n = Math.ceil((F.biomeLen + 2) / STEP) + 1;
    const h = new Float64Array(n);
    const p = new Float64Array(n);
    const gy = new Float64Array(n);
    const gg = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * STEP;
      h[i] = x >= F.sTouch ? 0 : F.line(x).h;
      p[i] = F.pace(x);
      const g = F.ground(Math.min(x, F.len));
      gy[i] = g.y + (x > F.len ? (x - F.len) * FLIGHT_DESIGN.boundaryGrade : 0);
      gg[i] = x > F.len ? FLIGHT_DESIGN.boundaryGrade : g.g;
    }
    // The line is stored as the world path (ground + height) and read through a Catmull-Rom, so
    // its vertical speed never steps (the height alone bends sharply over the cliff edge). Past
    // the join the path is smoothed (two box passes of +-4 m, eased in) so its slope never steps
    // where the ground's curvature does (the face into the pull-out). Offsets map to height with
    // a grade smoothed over +-16 m, so square-to-the-surface stays well defined over the edge.
    const box = (src, r) => {
      const k = Math.round(r / STEP);
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let j = i - k; j <= i + k; j++) sum += src[Math.max(0, Math.min(n - 1, j))];
        out[i] = sum / (2 * k + 1);
      }
      return out;
    };
    const py = new Float64Array(n);
    for (let i = 0; i < n; i++) py[i] = gy[i] + h[i];
    // over the Edge, straight from the design path's own samples (0.1 m apart), not ground + height
    {
      const S = F.edge.samples;
      let j = 0;
      for (let i = 0; i < n; i++) {
        const d = i * STEP - F.lip;
        if (d < 0 || d > S[S.length - 1].d) continue;
        while (j < S.length - 2 && S[j + 1].d < d) j++;
        const a = S[j], b = S[j + 1];
        const k = b.d > a.d ? Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d))) : 0;
        py[i] = F.lipY + a.y + (b.y - a.y) * k;
      }
    }
    const sm = box(box(py, 4), 4);
    for (let i = 0; i < n; i++) {
      const w = smooth((i * STEP - (F.sJoin - 30)) / 20);
      if (w > 0) py[i] += (sm[i] - py[i]) * w;
    }
    const gs = box(box(gg, 16), 16);
    // The canyon (corridor centre and half-width), smoothed so its walls never kink
    const cu = new Float64Array(n), cw = new Float64Array(n);
    for (let i = 0; i < n; i++) { const c = corridorRaw(F, i * STEP); cu[i] = c[0]; cw[i] = c[1]; }
    const cus = box(box(cu, 10), 10), cws = box(box(cw, 8), 8);
    F.tab = { STEP, n, h, py, p, gy, gg, gs, cu: cus, cw: cws };
    BUILT[L] = F;
  }
  return BUILT[L];
}

function lerpTab(arr, tab, local) {
  const f = Math.min(Math.max(local / tab.STEP, 0), tab.n - 1.000001);
  const i = Math.floor(f);
  const t = f - i;
  return arr[i] + (arr[i + 1] - arr[i]) * t;
}

/**
 * The flight line at local s (metres from the biome start): out.h is the vertical height above
 * the ground the suit flies hands off, out.slope is dh/ds. 0 before the lip and after touchdown.
 */
export function flightLine(local, lap, out) {
  const F = flightFor(lap);
  const T = F.tab;
  if (local <= F.lip && local >= F.lip - FLIGHT_DESIGN.ramp) {
    // the run-in kicker: the line rides its top, so it is continuous through the lip
    const r = (local - (F.lip - FLIGHT_DESIGN.ramp)) / FLIGHT_DESIGN.ramp;
    out.h = r * r * FLIGHT_DESIGN.lipH;
    out.slope = (2 * r * FLIGHT_DESIGN.lipH) / FLIGHT_DESIGN.ramp;
    return out;
  }
  if (local <= F.lip || local >= F.sTouch) {
    out.h = 0;
    out.slope = 0;
    return out;
  }
  const f = local / T.STEP;
  const g = F.ground(local);
  out.h = tableAt(T.py, f) - g.y;
  out.slope = tableSlope(T.py, f) / T.STEP - g.g;
  return out;
}

// =====================================================================================
// The canyon (proximity): walls either side of the line that bend and pinch, so you steer
// =====================================================================================

/**
 * The canyon's shape along the flight. Open (half-width 30) through the float and the dive; a
 * couloir on the face that snakes ±9 m and narrows to 14; open again for the pull-out; then a
 * slot canyon in the slipstream: S-bends ±12 m, 18 m half-width, pinching to 8.5 m twice (the
 * slots), and open for the thread. Pure; read through flightCorridor (smoothed table).
 */
export const CANYON = {
  open: 30,
  couloirW: 14, couloirA: 9, couloirL: 170, // half-width, sway amplitude, sway wavelength (m)
  canyonW: 18, canyonA: 10, canyonL: 420, // peak sideways demand ~16 m/s at the run's pace (the suit steers at 29)
  slotW: 8.5, slotAt: [0.5, 0.833], slotLen: 70, // pinches at the bend apexes, as fractions of the slipstream
  wallClear: 1.2, // the suit's half-span: centre this far inside the wall at most
  skim: 3.5, // within this of the wall (suit edge) is a wall skim
};

function corridorRaw(F, x) {
  const C = CANYON;
  const ease = (a, b) => smooth((x - a) / (b - a));
  if (x < F.sJoin - 40 || x > F.sOut + 40) return [0, C.open];
  if (x < F.sPull + 40) {
    // couloir on the face: narrows over the first 80 m, sways, opens into the pull-out
    const k = ease(F.sJoin - 40, F.sJoin + 60) * (1 - ease(F.sPull - 30, F.sPull + 40));
    const ph = (x - F.sJoin) / C.couloirL;
    return [C.couloirA * Math.sin(ph * 2 * Math.PI) * k, C.open + (C.couloirW - C.open) * k];
  }
  if (x < F.sSlip - 60) return [0, C.open];
  // slot canyon through the slipstream
  const L = F.sThread - F.sSlip;
  const k = ease(F.sSlip - 60, F.sSlip + 40) * (1 - ease(F.sThread - 150, F.sThread + 10));
  const ph = (x - F.sSlip) / C.canyonL;
  let w = C.canyonW;
  for (const f of C.slotAt) {
    const d = Math.abs(x - (F.sSlip + f * L));
    if (d < C.slotLen) w += (C.slotW - C.canyonW) * (1 - smooth((d - C.slotLen * 0.35) / (C.slotLen * 0.65)));
  }
  return [C.canyonA * Math.sin(ph * 2 * Math.PI) * k, C.open + (w - C.open) * k];
}

/** The canyon at local s: out.uc centre (track u), out.w half-width (wall to centre). */
export function flightCorridor(local, lap, out) {
  const F = flightFor(lap);
  out.uc = lerpTab(F.tab.cu, F.tab, local);
  out.w = lerpTab(F.tab.cw, F.tab, local);
  // (lap 3: inside the cave its walls close in)
  if ((lap | 0) >= 2 && local > F.sThread - 200) {
    const c = flightCave(lap);
    if (c && local >= c.x0 && local <= c.x1) out.w = Math.min(out.w, FLIGHT_CAVE.w);
  }
  return out;
}

/** Vertical metres per metre square to the surface, from the smoothed grade (offset mapping). */
export function flightSec(local, lap) {
  const F = flightFor(lap);
  const g = lerpTab(F.tab.gs, F.tab, local);
  return Math.sqrt(1 + g * g);
}

/** Authored pace (ds/dt, m/s of forward travel) at local s: the same for the player and every bot. */
export function flightPace(local, lap) {
  const F = flightFor(lap);
  return lerpTab(F.tab.p, F.tab, local);
}

/** Design ground height (relative to the biome start) and grade at local s. */
export function flightGround(local, lap, out) {
  const F = flightFor(lap);
  out.y = lerpTab(F.tab.gy, F.tab, local);
  out.g = lerpTab(F.tab.gg, F.tab, local);
  return out;
}

/**
 * Momentum: speed over the authored pace, 0..max (a multiplier on the pace). Per second: dive
 * gains per m/s of drop toward the surface, climb spends per m/s of rise (less than a dive
 * gives), skimming adds, and it always decays. Rings and arches add; a wall scrape takes.
 */
export const FLIGHT_MOM = { dive: 0.006, climb: 0.0045, skim: 0.03, decay: 0.012, max: 0.25, ring: 0.008, arch: 0.02, bridge: 0.04, scrape: 0.1, min: -0.1, recover: 0.025 };

/**
 * Hits (VARIETY.md section 4, round 3: "high risk, high reward"): flying into an obstacle (the
 * bridge's deck, an arch's stones) clears momentum, drops speed to `low` of the pace for `hold` s,
 * back over `back` s; the steering goes soft (x`soft`) for `tumble` s; a second hit within `grace` s
 * counts as a scrape. You are always carried through.
 */
/**
 * RUSH (FEEL 4.2 A): one number, 0 to 1, that every speed effect in a flight reads (view width,
 * camera distance, streaks, vignette, wind). stage is authored and the same for everyone, earned
 * is momentum, surge is the moment of dropping toward the surface, kick a pop's punch.
 */
export const FLIGHT_RUSH = {
  stage: { dive: 0.35, face: 0.4, pull: 0.45, thread: 0.65 },
  earned: 0.36, debt: -0.12, surge: 0.1, surgeIn: 0.15, surgeOut: 0.4, up: 0.25, down: 0.6,
};

/** The authored part of rush at world s for a flight state fl (0 in the float, never falls). */
export function rushStage(fl, s) {
  const S = FLIGHT_RUSH.stage;
  if (fl.threadS === undefined) {
    const bull = flightSchedule(fl.lap).find((p) => p.kind === 'bull');
    fl.threadS = fl.b0 + (bull ? bull.x : fl.F.sOut);
  }
  const lin = (a, b, v) => Math.min(1, Math.max(0, (v - a) / Math.max(1e-6, b - a)));
  if (s < fl.apexS) return 0;
  if (s < fl.joinS) return S.dive * smooth(lin(fl.apexS, fl.joinS - 0.3 * (fl.joinS - fl.apexS), s));
  if (s < fl.pullS) return S.dive + (S.face - S.dive) * smooth(lin(fl.joinS, fl.joinS + 40, s));
  if (s < fl.slipS) return S.face + (S.pull - S.face) * lin(fl.pullS, fl.slipS, s);
  return S.pull + (S.thread - S.pull) * lin(fl.slipS, fl.threadS, s);
}

/** One tick of rush for a flight state (reads fl.mom, fl.offV, fl.rushKick; writes fl.rush). */
export function stepRush(fl, s, dt) {
  const R = FLIGHT_RUSH;
  const stage = rushStage(fl, s);
  const m = fl.mom || 0;
  const earned = Math.max(R.debt, (R.earned * m) / FLIGHT_MOM.max);
  // the surge: dropping toward the surface (in fast, out slow)
  const st = fl.phase === 'wing' ? R.surge * Math.min(1, Math.max(0, -(fl.offV || 0) / (0.5 * FLIGHT_SIM.offsetVMax))) : 0;
  const sg = fl.surge || 0;
  fl.surge = sg + (st - sg) * Math.min(1, dt / (st > sg ? R.surgeIn : R.surgeOut));
  if (fl.rushKickT > 0) fl.rushKickT = Math.max(0, fl.rushKickT - dt);
  const kick = fl.rushKickT > 0 ? fl.rushKick || 0 : 0;
  // (stage, earned and kick are low-passed; the surge has its own in and out, so a dive is felt at once)
  const raw = stage + earned + kick;
  const r0 = fl.rushBase === undefined ? raw : fl.rushBase;
  fl.rushBase = r0 + (raw - r0) * Math.min(1, dt / (raw > r0 ? R.up : R.down));
  fl.rush = Math.min(1, Math.max(0, fl.rushBase + fl.surge));
  fl.rushStage = stage;
  return fl.rush;
}

/**
 * Ground bands (FEEL 4.2 B): lines across the lane (ice, drift shadows, ledges) 40 m apart at the
 * top of the face, closing to 16 m by the thread, so the ground streams past faster and faster.
 * groundBandPhase(lap, local) counts bands from the top of the face (0 before it, increasing).
 */
export const GROUND_BANDS = { far: 40, near: 16 };
export function groundBandSpacing(lap, local) {
  const F = flightFor(lap);
  const bull = flightSchedule(lap).find((p) => p.kind === 'bull');
  const x1 = bull ? bull.x : F.sOut;
  const k = Math.min(1, Math.max(0, (local - F.sJoin) / Math.max(1, x1 - F.sJoin)));
  return GROUND_BANDS.far + (GROUND_BANDS.near - GROUND_BANDS.far) * k;
}
const BAND_TAB = [];
export function groundBandPhase(lap, local) {
  const L = flightLapIx(lap) * 10 + Math.min(Math.max(lap | 0, 0), 2);
  let T = BAND_TAB[L];
  if (!T) {
    const F = flightFor(lap);
    const n = Math.ceil(F.biomeLen + 2);
    T = new Float64Array(n + 1);
    for (let i = 1; i <= n; i++) T[i] = T[i - 1] + (i - 1 >= F.sJoin ? 1 / groundBandSpacing(lap, i - 0.5) : 0);
    BAND_TAB[L] = T;
  }
  const f = Math.min(Math.max(local, 0), T.length - 1.000001);
  const i = Math.floor(f);
  return T[i] + (T[i + 1] - T[i]) * (f - i);
}

/**
 * The landing (FEEL 6.2): three zones over the runout, ROOKIE, PRO, LEGEND, like a boss jump.
 * The landing meter (fl.landM: momentum's pays, the dive and the climb, scrapes and hits, but
 * uncapped and with no decay) picks the zone as the rider crosses the bullseye's plane. The line
 * over the Out reaches the ground `touch` metres in (the same height and slope at the Out's start).
 */
export const FLIGHT_LANDING = {
  full: 0.84, // the landing meter at 100% of the gauge (tuned: tools/flight/feel/tiers.mjs)
  bands: { PRO: 0.4, LEGEND: 0.8 }, // fractions of full
  touch: { ROOKIE: 130, PRO: 175, LEGEND: 220 }, // m into the Out (ROOKIE: 1.2 s from the bullseye at the 125 m/s cap)
  zone: 40, // m long, each zone centred on its touchdown
  scrape: 0.05, hit: 0.1, shard: 0.012,
  pay: { ROOKIE: 0, PRO: 2500, LEGEND: 5000 },
  legendBoost: 0.25, legendBoostT: 3, // of cruise, fading over 3 s (the boss LEGEND boost)
  landPace: 84,
};
export const FLIGHT_TIERS = ['ROOKIE', 'PRO', 'LEGEND'];
/** The zone a landing meter value earns. */
export function landingTier(landM) {
  const f = (landM || 0) / FLIGHT_LANDING.full;
  return f >= FLIGHT_LANDING.bands.LEGEND ? 'LEGEND' : f >= FLIGHT_LANDING.bands.PRO ? 'PRO' : 'ROOKIE';
}

const _tl = { h: 0, slope: 0 };
function tierH(local, lap, T) {
  const F = flightFor(lap);
  flightLine(local, lap, _tl);
  const x = local - F.sOut;
  if (x <= 0) return _tl.h;
  if (x >= T) return 0;
  const D = FLIGHT_DESIGN.touchdown;
  // the authored (LEGEND) descent, steepened to reach the ground T metres in: same height and
  // slope at the Out's start, smooth all the way down
  const kT = 1 - smooth(x / T), kD = 1 - smooth(x / D);
  return kD > 1e-6 ? (_tl.h * kT) / kD : 0;
}
/**
 * The flight line for a landing tier (null before the tier is latched: the authored line). Over
 * the Out a ROOKIE or PRO line comes down sooner (FLIGHT_LANDING.touch); LEGEND is the authored line.
 */
export function tierLine(local, lap, tier, out) {
  const F = flightFor(lap);
  if (!tier || tier === 'LEGEND' || local <= F.sOut) return flightLine(local, lap, out);
  const T = FLIGHT_LANDING.touch[tier];
  const h = tierH(local, lap, T);
  const e = 0.25;
  out.slope = (tierH(local + e, lap, T) - tierH(local - e, lap, T)) / (2 * e);
  out.h = h;
  return out;
}
/** Local s where a tier's line meets the ground. */
export function tierTouch(lap, tier) {
  const F = flightFor(lap);
  return F.sOut + FLIGHT_LANDING.touch[tier || 'LEGEND'];
}

export const FLIGHT_HIT = { low: 0.55, bite: 0.5, hold: 1.0, back: 2.5, tumble: 0.4, soft: 0.3, grace: 1.5, boost: 0.08, shove: 13, wobble: 0.6 };
/** GRIND (impact plan 1): in contact with a wall you bleed momentum and boost every second you stay on it. */
export const FLIGHT_GRIND = { mom: 0.25, boost: 0.06, every: 0.06 };

/** THE LINE (flight feel plan step 5): each shard taken in a row adds `per` to your speed, up to
 * `max`; missing one drops the stack (the speed eases back as it eased in). `min` in a row is a
 * line worth calling out when you lose it. */
export const FLIGHT_LINE = { per: 0.01, max: 0.08, min: 5,
  // (and the pickups pay in speed first: a kick through the surge for each; the half ring's is
  // FLIGHT_STREAM.archKick, always on)
  kick: { ring: 0.03, gate: 0.04, bull: 0.05, spire: 0.05, bridge: 0.08 } };

/** Speed factor after a hit, `t` s ago (1 when none). */
export function hitFactor(t) {
  const H = FLIGHT_HIT;
  if (t == null || t >= H.hold + H.back) return 1;
  if (t < H.bite) return 1 - (1 - H.low) * (t / H.bite); // (the suit stalls over half a second: no jolt in the line)
  if (t < H.hold) return H.low;
  return H.low + (1 - H.low) * ((t - H.hold) / H.back);
}

/**
 * The landing: gates over the runout pick the vehicle you land on, then a flare (a tap in the
 * last second before touchdown) sets how the landing goes. PERFECT keeps all your speed and adds
 * a burst; GOOD keeps it; no flare is a HARD landing that loses some.
 */
export const FLIGHT_LAND = {
  gateAt: 25, gateR: 5, // metres past the Out, radius
  promptT: 1.1, // seconds before touchdown the TAP TO FLARE prompt shows
  perfect: [0.12, 0.55], // seconds before touchdown for a PERFECT flare
  perfectSpeed: 1.06, perfectBoost: 0.08, hardSpeed: 0.9,
  gate: { pts: 300, boost: 0.02, apex: 0.02 }, best: { pts: 700, boost: 0.06, apex: 0.05 },
};

/** Flight constants used by the sim (PLAN 4). */
export const FLIGHT_SIM = {
  springRate: 6, // critically damped offset spring, per second (PLAN says 5.5: that cannot pass T4, 12 m in 0.9 s leaves 0.55 m)
  offsetVMax: 22, // m/s, square to the surface
  pushStart: 26, // lane: soft push back from here
  hardStop: 28.8,
  skimN: 4, // within this far of the surface (square to it) counts as skimming
  diveFar: 12, // full dive target below the line where the surface is far away
  floatRate: 10, // speed eases to pace at this rate per second in the float
  wingRate: 3, // and at this rate after deploy
  maxReal: 150,
};

/**
 * The height spring (PLAN 4): the rider's offset from the flight line, square to the surface,
 * chases a target set by pitch (-1 full dive .. +1 full climb) as a critically damped spring.
 * lineN is the line's clearance square to the surface. state = { off, offV }.
 */
export function stepOffset(state, pitch, dt, lineN, upMax = FLIGHT_DESIGN.upBand, vMax = FLIGHT_SIM.offsetVMax, entryLo = Infinity, heavy = null) {
  const D = FLIGHT_DESIGN;
  const S = FLIGHT_SIM;
  const down = Math.min(S.diveFar, Math.max(0, lineN - D.floorN));
  let target = pitch < 0 ? pitch * down : pitch * upMax;
  let w = S.springRate;
  let vUp = vMax;
  if (heavy) {
    // (banked, FLIGHT_BANK: weight. A bank tilts the lift off you, so you sink in a turn; a climb
    // is slower than a dive, fighting gravity)
    target -= heavy.sink;
    if (target > state.off) { w *= heavy.climbW; vUp = vMax * heavy.climbV; }
  }
  // exact critically damped step (stable at any dt)
  const x0 = state.off - target;
  const v0 = state.offV;
  const e = Math.exp(-w * dt);
  let x = (x0 + (v0 + w * x0) * dt) * e;
  let v = (v0 - (v0 + w * x0) * w * dt) * e;
  if (v > vUp) v = vUp;
  else if (v < -vMax) v = -vMax;
  state.off = target + x;
  state.offV = v;
  // never below the low line, never above the band
  // (a rider who crossed the lip under the low line is let up by the spring, not snapped up)
  const lo = Math.min(-down, entryLo);
  if (state.off < lo) { state.off = lo; if (state.offV < 0) state.offV = 0; }
  if (state.off > upMax) { state.off = upMax; if (state.offV > 0) state.offV = 0; }
  return state;
}

/** Distance square to the surface -> vertical height, for a surface grade g. */
export function secOf(g) {
  return Math.sqrt(1 + g * g);
}

// =====================================================================================
// Pickups (PLAN 3.2, 8.4): where every ring, shard, gate and the bullseye go
// =====================================================================================

const SCHED = [];

/** The half-circle arch's inner radius (m): its height over the surface, and half its width.
 * Round 3: 5.5 was "too tight and low" (the person); 7 asks for a half dive from the flight line
 * (7 m up) instead of a full one. */
export const FLIGHT_ARCH_R = 7;

/** A wall arch (round 3, the person: "placed on the mountain slopes on the side"): a half ring of
 * radius r standing out of the canyon wall, its centre `wall` m from the wall (negative: just in
 * front of it) and `off` m off the flight line, so you take it by flying out to that wall. */
export const FLIGHT_WALL_ARCH = { wall: -0.5, off: 0, r: 9 };

/** The bridge (VARIETY.md section 4): where it stands (fraction of the slipstream) and its deck's
 * height band over the canyon floor: underside (with its pennants) to the top of the hand ropes. */
export const FLIGHT_BRIDGE = { at: 0.22, under: 5.8, hang: 0.9, top: 7.6 };

/** KISS (VARIETY.md section 4): a spire through the whole height band, `off` m to one side of the
 * canyon centre; pass with the suit within `kiss` m of it, not touching (`r` its radius at the
 * line, the suit's half span CANYON.wallClear): KISS. Each kiss in a row pays `step` more. */
export const FLIGHT_SPIRE = { off: 7, r: 1.3, kiss: 3, h: 24, step: 0.25, pts: 300, boost: 0.03, apex: 0.03, mom: 0.03 };

/** STREAM (VARIETY.md section 4): a ribbon of moving air `r` m round its line; momentum climbs by
 * `mom` every `every` s you stay in. It pushes forward only (no lift, no drift). */
export const FLIGHT_STREAM = { r: 4, every: 0.5, mom: 0.035, pts: 120, boost: 0.015,
  // (flight feel plan 2: it grabs you) a surge on top of your speed, in at `surgeIn`/s and out over
  // `surgeOut` s after you leave; it pulls you to its line at `pull`/s
  surge: 0.15, surgeIn: 8, surgeOut: 2, pull: 3.5,
  // (flight feel plan 3) a half ring kicks your speed the same way, `archKick` on top
  archKick: 0.08,
  // (flight feel plan 4) low under lap 3's shelf is a speed tunnel: a bigger surge, the short way
  shelf: 0.22 };

/** RACE (VARIETY.md section 4): at the marker a rival drops in `lead` m ahead on the low line,
 * flying at `pace` x the authored pace until passed. Sitting `draft` m behind it (within `du` m
 * sideways, `dh` m up or down) is a draft: momentum per second. Passing it: OVERTAKE. */
export const FLIGHT_RACE = { lead: 22, pace: 0.99, slot: -2, draft: [2, 14], du: 3, dh: 3.5, draftMom: 0.05, overtake: { pts: 400, boost: 0.04, mom: 0.02 }, first: { pts: 500, boost: 0.04 } };

/** POP (VARIETY.md section 4, lap 2 on; FEEL 5.2): a bunch of party balloons `r` m round,
 * swaying `sway` m each way on the race clock (a `period` s sway, its own phase per bunch), so a
 * bunch is in the same place for every rider and on every device; fly through it to pop it (it
 * pays as a ring, plus a rush kick). Rivals ahead burst one or two balloons off it on your screen
 * (cosmetic: rivalBalloonPasses). */
export const FLIGHT_BALLOON = { r: 4, sway: 4, period: 4, kick: 0.15, kickT: 0.4, rivalAhead: 120, rivalMax: 3 };

/** THREAD on lap 2: the bullseye hangs in a hole through a rock fin, 14 m wide and 8 m high (the
 * plan's 12 by 8, widened: a rider coming out of the last bend swings up to 5 m off the line).
 * The rock round the hole is a hit: the suit (1.2 m half span, 0.5 m half height) must clear the
 * ellipse. Everyone passes it, so the hole is centred on the line: no input goes through clean. */
export const FLIGHT_WINDOW = { hw: 7, hh: 4, bull: 3, funnel: 220 }; // (half width, half height, the bullseye's radius inside it; rivals funnel in over the last `funnel` m)

/** How far into the funnel to a lap's rock window local x is (0 outside, 1 at the window). */
const WIN = [];
export function windowFunnel(lap, x) {
  const K = Math.max(0, Math.min(2, lap | 0));
  if (WIN[K] === undefined) WIN[K] = flightSchedule(lap).find((p) => p.kind === 'bull' && p.hole) || null;
  const b = WIN[K];
  if (!b) return 0;
  if (x > b.x + 8) return 0;
  const f = (x - (b.x - FLIGHT_WINDOW.funnel)) / (FLIGHT_WINDOW.funnel * 0.6);
  return f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f);
}

/** OVERHANG (lap 3): a rock shelf out of one wall over half the lane, its lip `edge` m off the
 * canyon's centre. Its underside rides `over` m above the flight line (square to the surface),
 * high enough that the chase camera, about 4 m over the rider, always passes beneath it: you see
 * the canyon ahead under it, never the inside of the rock. Diving `low` m or more below the line
 * under it pays momentum each second; climbing into its lip is a hit, into its underside a scrape.
 * (It used to hang 5 m over the surface, right across the line and the camera: it blacked out the
 * view and pinned riders on the line against its edge.) */
export const FLIGHT_OVERHANG = { edge: 3, over: 7, thick: 9, low: -2.5, camClear: 1.2, every: 0.75, mom: 0.025, pts: 150, boost: 0.02, wall: 22 };

/**
 * The vertical height over the deck the camera must stay under at local x and `uRel` m off the
 * canyon's centre: the overhang's underside less `camClear`, or Infinity away from it. It eases in
 * (higher the further off the rock: 0.5 m per m before the lip's run, 4 m per m beside its edge),
 * so a camera that drifts under the shelf is drawn down smoothly, never snapped.
 */
const OHS = [];
export function overhangCeil(local, lap, uRel) {
  const K = Math.max(0, Math.min(2, lap | 0));
  if (OHS[K] === undefined) OHS[K] = flightSchedule(lap).find((p) => p.kind === 'overhang') || null;
  const p = OHS[K];
  if (!p || local < p.x - 40 || local > p.x + p.len + 4) return Infinity;
  const O = FLIGHT_OVERHANG;
  const side = p.side * uRel;
  if (side < O.edge - 4) return Infinity;
  const ease = Math.max(0, p.x - 16 - local) * 0.5 + Math.max(0, O.edge - 0.5 - side) * 4;
  return flightLine(local, lap, { h: 0, slope: 0 }).h + (O.over - O.camClear) * flightSec(local, lap) + ease;
}

/** THREAD on lap 3: the cave. The canyon closes over the last `len` m before the bullseye: walls
 * `w` m off its centre at most, a roof `roof` m over the line (off); the mouth's rock is a hit. */
export const FLIGHT_CAVE = { len: 115, w: 11, roof: 4.5, bull: 4 };

/** SWOOP fever (lap 3, VARIETY.md section 4): low within `window` s of a swoop's bottom marker and
 * then its ring is a PERFECT SWOOP; `run` in a row is FEVER for `t` s: a momentum burst, rings
 * count double for flow. */
export const FLIGHT_FEVER = { window: 0.25, lowN: 3.1, run: 3, t: 4, mom: 0.06, pts: 400, boost: 0.05 };

/** Where a lap's cave is (null: none). */
const CAVES = [];
export function flightCave(lap) {
  const K = Math.max(0, Math.min(2, lap | 0));
  if (CAVES[K] !== undefined) return CAVES[K];
  if (!FLIGHT_LAPS[K].beats || FLIGHT_LAPS[K].beats.thread !== 'cave') return (CAVES[K] = null);
  const F = flightFor(lap);
  const x1 = F.sThread + 20 + 2;
  return (CAVES[K] = { x0: x1 - 2 - FLIGHT_CAVE.len, x1 });
}

/** A stream's line at local x: `du` m off the canyon's centre, swinging `bend` m once along it. */
export function streamDu(p, x) {
  const f = Math.max(0, Math.min(1, (x - p.x) / p.len));
  return (p.du || 0) + (p.bend || 0) * Math.sin(Math.PI * f);
}

/** A balloon bunch's sideways place at race-clock time t (s): a sway round its place, the same
 * for everyone. */
export function balloonU(p, t) {
  return p.u + FLIGHT_BALLOON.sway * Math.sin((2 * Math.PI * t) / FLIGHT_BALLOON.period + (p.ph || 0));
}

/**
 * Rival passes through balloon bunches (FEEL 5.2 rule 2 and 3), worked out on each device from
 * rival positions it already has: a rival within `rivalAhead` m ahead of the player that crossed a
 * bunch's plane this frame inside its pop radius. Cosmetic only (one or two balloons burst on this
 * screen); nothing in the sim reads it. `prev` maps rival id to last frame's s. At most `rivalMax`.
 */
export function rivalBalloonPasses(sched, b0, lap, rivals, prev, time, playerS, out = []) {
  out.length = 0;
  const B = FLIGHT_BALLOON;
  const ln = { h: 0, slope: 0 };
  for (const r of rivals) {
    const s0 = prev.get(r.id);
    prev.set(r.id, r.s);
    if (s0 === undefined || out.length >= B.rivalMax) continue;
    if (r.s <= playerS || r.s - playerS > B.rivalAhead || r.s - s0 > 40 || r.s <= s0) continue;
    for (let i = 0; i < sched.length; i++) {
      const p = sched[i];
      if (p.kind !== 'balloon') continue;
      const x = b0 + p.x;
      if (!(s0 < x && r.s >= x)) continue;
      const lh = flightLine(p.x, lap, ln).h + p.off * flightSec(p.x, lap);
      if (Math.hypot((r.u || 0) - balloonU(p, time), (r.h || 0) - lh) <= B.r + 1) out.push({ i, id: r.id, r });
      break;
    }
  }
  return out;
}

/** The close-call chain (VARIETY.md section 4): kisses, fly-unders, arches and each second of skim
 * add to one running count; `bank` s with nothing new banks it (`pts` each, x the count); a scrape
 * loses what is not banked. */
/**
 * BANKED steering (prototype, game.wingFeel 1): roll builds in at rollResp/s, the sideways speed
 * follows the roll at latResp/s, and both the top sideways speed and how fast it answers scale by
 * sqrt(refSpeed / real speed) (clamped): wider, heavier turns as you go faster.
 */
export const FLIGHT_BANK = {
  rollResp: 7, latResp: 5, camRoll: 0, camLead: 0, refSpeed: 100, kMin: 0.75, kMax: 1.15,
  // weight: metres you sink at full bank, a climb's spring and top rate as fractions of a dive's,
  // and momentum a full bank bleeds per second
  turnSink: 1.6, climbW: 0.55, climbV: 0.6, turnBleed: 0.03,
}; // (camera 0: the view stays still, a leaning, turning frame was disorientating)

export const FLIGHT_CLOSE = { bank: 1.5, pts: 120 }; // (1.5 s clean: at the retuned pace the gaps between features are shorter)

/**
 * What each lap's flight holds (VARIETY.md section 3: laps 2 and 3 are not lap 1 with more of it).
 * diveU: the three dive rings' sideways offsets; faceArch(cycle): which face cycles end in an arch
 * instead of a ring ('F': standing on the floor, get low); walls: half rings leaning out of a
 * canyon wall (side -1 left, 1 right) at a fraction of the slipstream, on the side the canyon
 * swings toward (get over to that wall); bridges: where (fraction of the slipstream) and how low (underside over the
 * floor, m). Lap 1 learns them; lap 2 swings the dive, leads the face with arches and has two
 * bridges, the second lower; lap 3 arches every face cycle and drops a bridge into the last chain.
 */
export const FLIGHT_LAPS = [
  // lap 1, by its beat sheet: RINGS, SWOOP x2, ARCH then a swoop, STREAM, KISS x3, BRIDGE then 4
  // rings with RACE, THREAD, LAND (the low arch in the first pinch is punctuation; the rings run
  // through the second). Spires stand on the outside of the bends, so cutting a corner never runs
  // you into one, 1.0 s apart (the plan's 4 do not fit before the first pinch at that spacing).
  // The first ring after the bridge sits low, so the climb out from under it is gentle.
  {
    diveU: [0, 0, 0], faceArch: (c) => (c === 2 ? 'F' : null), walls: [], bridges: [{ at: 0.68, under: FLIGHT_BRIDGE.under }],
    beats: { stream: [0.3, 1.3, -4.6], spires: { ts: [2.01, 3.01, 3.92], sides: [1, -1, -1], offs: [2, 2, 2] }, race: 0.6, rings: [[0.5, 0, -2.5], [0.95, 0], [1.4, 1.5], [-0.4, 0]], slots: [0.5] },
  },
  // lap 2, by its beat sheet: POP x3, SKIM the left wall, WALL ARCH left then right, STREAM with
  // a bend, BRIDGE x2 (the second lower), KISS with RACE, THREAD the rock window, LAND. Three
  // spires, not five: one before the pinch arch and two after it is all the canyon holds 12 m
  // wide with the gaps the plan asks for, and each on the side no line through the bends cuts.
  {
    diveU: [0, 0, 0], faceArch: () => null, walls: [], bridges: [{ at: 0.216, under: FLIGHT_BRIDGE.under }, { at: 0.335, under: 5.0 }],
    beats: {
      balloons: [[-9, 5], [-10, 2], [-9, 0.5]], // (sideways place off the canyon's centre, sway phase: all clear of the centre line at any sway, so they stay optional, and on one side so each is in reach of the last)
      wallFace: { side: -1, skim: 3.6, arches: [-1, 1] },
      stream: [0.3, 1.5, 6.6, -2], spires: { ts: [3.84, 5.11, 6.03], sides: [-1, 1, 1], offs: [2, 2, 2] }, race: 0.56,
      rings: [], slots: [0.5], thread: 'window',
    },
  },
  // lap 3, by its beat sheet: RINGS off centre, SWOOP x3 for FEVER, KISS three spires close
  // together on the face, OVERHANG over the pull-out, STREAM through the S-bends, BRIDGE then 5
  // rings with RACE, THREAD the cave, LAND in the smallest lanes
  {
    diveU: [11, -6, 0], faceArch: () => null, walls: [], bridges: [{ at: 0.68, under: FLIGHT_BRIDGE.under }],
    beats: {
      faceCycles: 3, faceSpires: { ts: [0.5, 1.7, 2.9], sides: [1, -1, 1], offs: [2, 2, 2] },
      overhang: { side: -1, t0: 0.6, len: 2.9 }, noGate: true,
      stream: [1.6, 1.6, -5], spires: { ts: [], sides: [] }, race: 0.6,
      rings: [[0.5, 0, -2.5], [0.85, 0], [1.17, 1.5], [1.48, 1.5], [-0.4, 0]], slots: [0.5],
      thread: 'cave', landR: 3.8,
    },
  },
];


/**
 * DRIFTS (ground skim): wind-packed snow ridges across half the lane on the face and the
 * slipstream floor, `h` m tall (square to the surface) and `len` m long, on alternating sides.
 * The deep skim (a full dive, FLIGHT_DESIGN.floorN off the surface) runs under their crests:
 * flying into one is a ground SCRAPE (FLIGHT_MOM.scrape, about 0.3 s), so a low line reads the
 * snow ahead and lifts over them. Kept clear of every gate, arch, bridge, spire and balloon, so
 * the low line under those never meets one. Within `deep` m of the surface the skim fills the
 * boost `deepMul` times as fast.
 */
export const FLIGHT_DRIFT = { h: [1.2, 1.6], len: 16, gap: [55, 85], clear: 0.5, keep: 30, ramp: 2.5, deep: 2.0, deepMul: 1.6 };
const DRIFT_TAB = [];
export function flightDrifts(lap) {
  const K = flightLapIx(lap) * 10 + Math.min(Math.max(lap | 0, 0), 2);
  if (DRIFT_TAB[K]) return DRIFT_TAB[K];
  const F = flightFor(lap);
  const D = FLIGHT_DRIFT;
  const P = flightSchedule(lap).filter((p) => p.kind !== 'shard' && p.kind !== 'race' && p.kind !== 'land' && p.kind !== 'stream');
  const busy = (x0, x1) => P.some((p) => (p.len ? p.x - D.keep < x1 && p.x + p.len + D.keep > x0 : Math.abs(p.x - (x0 + x1) / 2) < D.keep + D.len / 2));
  const out = [];
  let a = ((lap | 0) * 7919 + 17) >>> 0;
  const rnd = () => ((a = (Math.imul(a, 1103515245) + 12345) >>> 0) / 4294967296);
  let side = (lap | 0) % 2 ? -1 : 1;
  const bull = flightSchedule(lap).find((p) => p.kind === 'bull');
  const end = (bull ? bull.x : F.sOut) - 80;
  for (let x = F.sJoin + 60; x + D.len < end; ) {
    if (busy(x, x + D.len)) { x += 10; continue; }
    out.push({ x, len: D.len, side, h: D.h[0] + (D.h[1] - D.h[0]) * rnd() });
    side = -side;
    x += D.len + D.gap[0] + (D.gap[1] - D.gap[0]) * rnd();
  }
  DRIFT_TAB[K] = out;
  return out;
}

/** The drifts' height (square to the surface) at local x, `uRel` m off the canyon's centre. */
export function flightDrift(local, lap, uRel) {
  const T = flightDrifts(lap);
  const D = FLIGHT_DRIFT;
  let h = 0;
  for (let i = 0; i < T.length; i++) {
    const d = T[i];
    if (local < d.x || local > d.x + d.len) continue;
    const t = (local - d.x) / d.len;
    const along = Math.sin(Math.PI * t) ** 1.5; // a rounded crest
    const k = Math.min(1, Math.max(0, (d.side * uRel + 1) / D.ramp)); // (from 1 m past the centre out to the wall)
    h = Math.max(h, d.h * along * k * k * (3 - 2 * k));
  }
  return h;
}

/**
 * The flight's pickups for a lap, from the hands-off design timing. Each entry:
 * { i, kind: 'ring' | 'shard' | 'gate' | 'bull', x (local s), u, off (m off the line, square to the
 * surface; negative is toward it), r (ring radius), beat }. Sorted by x.
 * Lap 1 (slice 1, every lap): 3 dive rings, a porpoise skim trail (5 shards on the low line, then a
 * ring on the line), the flare gate with a shard trail, chain A (S curve), a 1.2 s breath, chain B
 * (the last three straight at the gate), the bullseye in the ICE GATE.
 */
export function flightSchedule(lap) {
  const L = flightLapIx(lap);
  // the flight's shape is the same every lap; what is in it is not (round 3: K is the lap's own
  // schedule, VARIETY.md section 3)
  const K = Math.max(0, Math.min(2, lap | 0));
  if (SCHED[K]) return SCHED[K];
  const { F, samples } = flyDesign(L);
  const V = FLIGHT_LAPS[K];
  const at = (s) => samples.find((z) => z.s >= s) || samples[samples.length - 1];
  const sAtT = (t) => (samples.find((z) => z.t >= t) || samples[samples.length - 1]).s;
  const nAt = (s) => at(s).n; // the line's height off the surface, square to it
  const lowOff = (s) => -Math.min(FLIGHT_SIM.diveFar, Math.max(0, nAt(s) - FLIGHT_DESIGN.lowN));
  const out = [];
  const add = (kind, x, u, off, r, beat) => out.push({ kind, x, u, off, r, beat });
  const tDep = at(F.lip + F.autoD).t;
  const tPull = at(F.sPull).t;
  const tSlip = at(F.sSlip).t;
  // Dive: three big rings (centred on lap 1, then swinging side to side)
  const B = V.beats;
  const tLip = at(F.lip).t;
  if (B && B.balloons) {
    // POP: three balloon bunches swaying across the dive (sideways place and sway phase)
    [1.6, 2.6, 3.6].forEach((d, k) => {
      const x = sAtT(tDep + d);
      const [u, ph] = B.balloons[k];
      out.push({ kind: 'balloon', x, u, rel: u, off: 0, r: FLIGHT_BALLOON.r, beat: 'dive', ph, tA: at(x).t - tLip });
    });
  } else [1.6, 2.6, 3.6].forEach((d, k) => add('ring', sAtT(tDep + d), V.diveU[k], 0, 10, 'dive'));
  // Face skim: porpoise cycles of 1.5 s (5 shards on the low line, then a ring on the line)
  let t = tDep + 3.6 + 0.45;
  let cycles = 0;
  if (B && B.wallFace) {
    // SKIM along one wall: a shard trail easing out to 2 m off it (1.8 m a step: a step every
    // 0.3 s is all the reach rule allows), held along it, then a half ring out of that wall, a
    // trail across, and a half ring out of the other
    const W = B.wallFace;
    const tE = tPull - 0.1;
    const tA1 = t + W.skim + 0.5, tA2 = tE - 0.15;
    const steps = 6;
    for (let k = 1; t + k * 0.3 < tA1 - 0.2; k++) {
      const x = sAtT(t + k * 0.3);
      out.push({ kind: 'shard', x, u: 0, off: 0, r: 0, beat: 'wallskim', wallK: W.side * Math.min(1, k / steps) });
    }
    for (const [tt, side] of [[tA1, W.arches[0]], [tA2, W.arches[1]]]) {
      out.push({ kind: 'arch', x: sAtT(tt), u: 0, off: FLIGHT_WALL_ARCH.off, r: FLIGHT_WALL_ARCH.r, beat: 'wallarch', side });
    }
    // the trail across, from one arch's line to the other's
    const nX = Math.floor((tA2 - tA1) / 0.3) - 1;
    for (let k = 1; k <= nX; k++) {
      const tt = tA1 + ((tA2 - tA1) * k) / (nX + 1);
      out.push({ kind: 'shard', x: sAtT(tt), u: 0, off: 0, r: 0, beat: 'wallarch', across: [W.arches[0], W.arches[1], k / (nX + 1), sAtT(tA1), sAtT(tA2)] });
    }
    t = tE + 1.7; // (the pull-out trail starts a second after the last arch: time to come off the wall)
  }
  while (!(B && B.wallFace) && t + 1.25 < tPull - 0.1 && !(B && B.faceCycles && cycles >= B.faceCycles)) {
    const arch = V.faceArch(cycles);
    const side = 0; // (face arches stand on the floor: the couloir swings too fast for its walls)
    for (let k = 0; k < 5; k++) {
      const x = sAtT(t + 0.25 + k * 0.17);
      // (reach: at most 4.5 m from the ring line; no trail before a wall arch: the arch leaning
      // out of the wall is the whole cue, and a trail out to it asks too much sideways too soon)
      if (!side) add('shard', x, 0, Math.max(-4.5, lowOff(x)), 0, 'skim');
      if (k === 2 && B && B.faceCycles) out[out.length - 1].bottom = true; // (the swoop's bottom marker: FEVER grades on it)
    }
    // every other cycle ends in an ARCH standing on the face (stay low through it) instead of
    // the ring up on the line: a half ring 5.5 m high, so the dive line is the only way through
    const xe = sAtT(t + 1.25);
    if (arch) {
      add('arch', xe, 0, side ? FLIGHT_WALL_ARCH.off : -nAt(xe), FLIGHT_ARCH_R, 'skim');
      out[out.length - 1].side = side;
    }
    else add('ring', xe, 0, 0, 6.5, 'skim');
    for (let k = out.length - 1; k >= 0 && out[k].beat === 'skim' && out[k].cyc === undefined; k--) out[k].cyc = cycles;
    t += 1.5;
    cycles++;
  }
  if (B && B.faceSpires) {
    // KISS on the face: spires close together after the swoops (the couloir's outside bends)
    const tS = t - 1.5 + 1.25;
    B.faceSpires.ts.forEach((d, k) => {
      const x = sAtT(tS + d);
      out.push({ kind: 'spire', x, u: 0, off: -nAt(x), r: FLIGHT_SPIRE.r, beat: 'kiss', sd: B.faceSpires.sides[k], so: (B.faceSpires.offs || [])[k] || FLIGHT_SPIRE.off });
    });
    t = tS + B.faceSpires.ts[B.faceSpires.ts.length - 1] + 0.25 + 1.5; // (the pull-out trail starts after them)
  }
  // Pull-out: the flare gate at 55% of the curve, a shard trail on the line through it
  const xGate = F.sPull + (F.sSlip - F.sPull) * 0.55;
  const tGate = at(xGate).t;
  // (the trail runs the whole pull-out, so the only pause is the breath in the slipstream)
  if (B && B.overhang) {
    // OVERHANG: a shelf out of one wall over half the lane, for `len` s from `t0` s into the
    // pull-out; a shard trail on the low line under it (its first time), the centre left open
    const O = B.overhang;
    const xo = sAtT(tPull + O.t0), xo1 = sAtT(tPull + O.t0 + O.len);
    out.push({ kind: 'overhang', x: xo, len: xo1 - xo, u: 0, off: 0, r: 0, beat: 'overhang', side: O.side, over: FLIGHT_OVERHANG.over });
    for (let d = -0.6; d < O.len - 0.6; d += 0.3) { // (it leads in low, so you are under before the lip)
      const x = sAtT(tPull + O.t0 + d);
      out.push({ kind: 'shard', x, u: 0, off: Math.max(-4.5, lowOff(x)), r: 0, beat: 'overhang', ohSide: O.side });
    }
    // (out from under it, still low, back to the centre: one axis at a time)
    const xb = sAtT(tPull + O.t0 + O.len + 0.25);
    out.push({ kind: 'shard', x: xb, u: 0, off: Math.max(-4.5, lowOff(xb)), r: 0, beat: 'overhang' });
  } else {
    for (let d = -0.3; tGate + d > t - 1.5 + 0.9; d -= 0.3) add('shard', sAtT(tGate + d), 0, 0, 0, 'pullout');
  }
  if (!(B && B.noGate)) add('gate', xGate, 0, 0, 9, 'pullout');
  if (B) {
    // STREAM: straight down the canyon's centre on the line, from just after the flare gate
    // (off to one side, du m off the canyon's centre: you choose to steer into it; the shard
    // trail carries on down the middle for whoever does not)
    const x0 = sAtT(tGate + B.stream[0]);
    out.push({ kind: 'stream', x: x0, len: sAtT(tGate + B.stream[0] + B.stream[1]) - x0, u: 0, du: B.stream[2] || 0, bend: B.stream[3] || 0, off: 0, r: FLIGHT_STREAM.r, beat: 'stream' });
    for (let d = B.overhang ? B.stream[0] : 0.3; d < B.stream[0] + B.stream[1]; d += 0.3) add('shard', sAtT(tGate + d), 0, 0, 0, 'pullout');
    // KISS: spires on the outsides of the bends (optional: the centre passes clear of each), at
    // least 0.7 s apart on one side and 1.0 s where the side changes, never in a pinch
    for (let k = 0; k < B.spires.ts.length; k++) {
      const x = sAtT(tGate + B.spires.ts[k]);
      out.push({ kind: 'spire', x, u: 0, off: -nAt(x), r: FLIGHT_SPIRE.r, beat: 'kiss', sd: B.spires.sides[k], so: (B.spires.offs || [])[k] || FLIGHT_SPIRE.off });
    }
    // RACE: the rival drops in here
    out.push({ kind: 'race', x: F.sSlip + B.race * (F.sThread - F.sSlip), u: 0, off: 0, r: 0, beat: 'race' });
  } else {
    for (let d = 0.3; tGate + d < tSlip + 0.7 - 0.25; d += 0.3) add('shard', sAtT(tGate + d), 0, 0, 0, 'pullout');
    // Slipstream: chain A in a gentle S, a breath, chain B straight at the gate
    // (PLAN offsets 0, 5, 10, 5, 0 break the reach rule at 1.15 x pace, and a hands-off rider would
    // take every ring: 4 m steps, swinging out to 12 m so the chains ask you to steer)
    const tA = tSlip + 0.7;
    [0, 4, 8, 12, 8].forEach((u, i) => add('ring', sAtT(tA + i * 0.65), u, 0, 6.5, 'chainA'));
    const tB = tA + 4 * 0.65 + 1.2;
    [8, 4.5, 1, 1, 1].forEach((u, i) => add('ring', sAtT(tB + i * 0.6), u, 0, 6.5, 'chainB'));
  }
  // WALL ARCHES (round 3, the person: "placed on the mountain slopes on the side"): the rings,
  // shards and floor arches around them make way: clear before each (up to 1.6 s, by how far out
  // its line is) to get across to that wall, and 50 m after
  const wallClear = [];
  for (const W of V.walls) {
    const xw = F.sSlip + W.at * (F.sThread - F.sSlip);
    const cw = flightCorridor(xw, L, {}).w;
    const reachOut = cw + FLIGHT_WALL_ARCH.wall - (FLIGHT_WALL_ARCH.r - 1); // (its line off the centre)
    const x0 = sAtT(at(xw).t - Math.max(0.6, 1.6 * Math.min(1, reachOut / 12)));
    wallClear.push([x0, xw + 50]);
    for (let i = out.length - 1; i >= 0; i--) {
      const q = out[i];
      if ((q.kind === 'ring' || q.kind === 'shard' || (q.kind === 'arch' && !q.side)) && q.x > x0 && q.x < xw + 50) out.splice(i, 1);
    }
    const A = { kind: 'arch', x: xw, u: 0, off: FLIGHT_WALL_ARCH.off, r: FLIGHT_WALL_ARCH.r, beat: 'wall', side: W.side };
    out.push(A);
  }
  // BRIDGE (round 3): a rope bridge across the canyon, wall to wall. Dive under it (FLY UNDER),
  // climb over it (nothing), or fly into its deck. Rings within 60 m make way; a shard trail on the
  // low line leads under it (the first one of the flight).
  V.bridges.forEach((B, k) => {
    const xb = F.sSlip + B.at * (F.sThread - F.sSlip);
    for (let i = out.length - 1; i >= 0; i--) if (out[i].kind === 'ring' && Math.abs(out[i].x - xb) < 60) out.splice(i, 1);
    // (no trail under it straight after a wall arch: you come to it from that wall)
    if (k === 0 && !out.some((q) => q.beat === 'wall' && q.kind === 'arch' && q.x < xb && q.x > xb - 120)) {
      const tb = at(xb).t;
      for (const d of [-0.6, -0.45, -0.3, -0.15]) {
        const x = sAtT(tb + d);
        add('shard', x, 0, Math.max(-4.5, lowOff(x)), 0, 'bridge');
      }
    }
    const p = { kind: 'bridge', x: xb, u: 0, off: B.under - nAt(xb), r: 0, beat: 'bridge', under: B.under };
    out.push(p);
  });
  // The thread: a bullseye 13 m across in the ICE GATE
  add('bull', F.sThread + 20, 0, 0, 6.5, 'thread');
  if (B && B.thread === 'cave') Object.assign(out[out.length - 1], { cave: true, r: FLIGHT_CAVE.bull }); // (lap 3: the bullseye in the cave's far mouth)
  if (B && B.thread === 'window') {
    // (lap 2: the rock window, its bullseye inside the hole; its first time, so a shard trail
    // leads through it)
    const bw = out[out.length - 1];
    Object.assign(bw, { hole: true, r: FLIGHT_WINDOW.bull });
    const tb = at(bw.x).t;
    for (const d of [-1.05, -0.8, -0.55, -0.3]) add('shard', sAtT(tb + d), 0, 0, 0, 'thread'); // (from 1.05 s out: at the run's pace that clears the last spire)
  }
  // (no landing lanes: the landing is three speed-graded zones over the whole runout, FEEL 6.2)
  // The slots: an arch on the canyon floor in each pinch (the narrowest, lowest point of the run).
  // Rings within 45 m of a slot arch make way for it.
  for (const f of (B && B.slots) || CANYON.slotAt) {
    const xs = F.sSlip + f * (F.sThread - F.sSlip);
    if (wallClear.some(([a, b]) => xs > a && xs < b)) continue; // (a wall arch's run-up takes this pinch)
    for (let i = out.length - 1; i >= 0; i--) if (out[i].kind === 'ring' && Math.abs(out[i].x - xs) < 45 + (out[i].x > xs ? 25 : 0)) out.splice(i, 1);
    add('arch', xs, 0, -nAt(xs), FLIGHT_ARCH_R, 'slot');
  }
  // the beat sheet's rings round the bridge: [s after the bridge, u] or [s before the bullseye, u]
  if (B && B.rings.length) {
    const tBr = at(F.sSlip + V.bridges[0].at * (F.sThread - F.sSlip)).t;
    const tBull = at(F.sThread + 20).t;
    for (const [d, u, off = 0] of B.rings) add('ring', sAtT(d > 0 ? tBr + d : tBull + d), u, off, 6.5, 'race');
  }
  // a slot arch keeps the line of the pickup before it (one axis changes at a time: down, not across)
  out.sort((a, b) => a.x - b.x);
  // the ring after a bridge is on the canyon's centre, like the bridge (one axis at a time: up)
  out.forEach((b, ib) => {
    if (b.kind !== 'bridge') return;
    const r = out.slice(ib + 1).find((p) => p.kind !== 'shard');
    if (r && r.kind === 'ring') r.u = 0;
  });
  // the ring after a wall arch keeps its line along that wall (one axis at a time)
  out.forEach((b, ib) => {
    if (!b.side || b.beat !== 'wall') return;
    const r = out.slice(ib + 1).find((p) => p.kind !== 'shard');
    if (r && r.kind === 'ring') r.wallLine = b;
  });
  for (let i = 1; i < out.length; i++) {
    if (out[i].beat !== 'slot') continue;
    // take the neighbouring ring nearer the centre, and give the other neighbour the same line
    const a = out[i - 1], b = out[i + 1];
    const u = b && Math.abs(b.u) < Math.abs(a.u) ? b.u : a.u;
    out[i].u = a.u = u;
    if (b) b.u = u;
  }
  // Everything rides the canyon: placed on its centre (the authored offsets shrink to 40% and
  // stay 4 m clear of the walls), so following the rings is following the bends and the slots
  const cor = { uc: 0, w: 0 };
  let wallRel = null;
  for (const p of out) {
    if (p.kind === 'land' || p.kind === 'race') continue; // (the lanes keep their spacing: the canyon is open there)
    flightCorridor(p.x, L, cor);
    if (p.kind === 'spire') { p.u = cor.uc + p.sd * Math.min(p.so, cor.w - 4.5); continue; } // (closer in where the canyon is narrow)
    if (p.kind === 'balloon') { p.u = cor.uc + p.rel; continue; }
    if (p.kind === 'overhang') { p.u = cor.uc; continue; }
    // (the trail under the shelf: halfway between its lip and its wall)
    if (p.ohSide) { p.u = cor.uc + p.ohSide * (FLIGHT_OVERHANG.edge + 2.5); continue; }
    // the wall skim's trail: easing out to 2.3 m off the wall (the suit's edge; skim pays within 3.5)
    if (p.wallK !== undefined) {
      const want = Math.sign(p.wallK) * (cor.w - CANYON.wallClear - 2.3);
      wallRel = wallRel === null ? Math.sign(want) * 4 : wallRel + Math.max(-1.7, Math.min(1.7, want - wallRel)); // (from 4 m off centre, 1.7 m a step at most)
      p.u = cor.uc + wallRel;
      continue;
    }
    // the trail between two wall arches: from one's line to the other's
    if (p.across) {
      // (each arch's line 2 m inside its rim, where it stands)
      const [s0, s1, f, x0, x1] = p.across;
      const line = (sd, xa) => sd * (flightCorridor(xa, lap, {}).w + FLIGHT_WALL_ARCH.wall - (FLIGHT_WALL_ARCH.r - 2));
      p.u = cor.uc + line(s0, x0) + (line(s1, x1) - line(s0, x0)) * f;
      continue;
    }
    if (p.kind === 'stream') { p.u = cor.uc + streamDu(p, p.x); continue; } // (it follows the canyon, du off its centre: the sim asks the corridor)
    // (an arch's opening stays inside the canyon: its piers may sink into the walls)
    const lim = p.kind === 'bridge' ? 0 : Math.max(0, cor.w - (p.kind === 'arch' ? p.r + 0.5 : 4));
    if (p.kind === 'bridge') p.w = cor.w; // (its half span: the walls)
    if (p.wallLine) {
      // (as far off the canyon's centre as the arch's opening was, 1 m inside its rim)
      const A = p.wallLine, cA = flightCorridor(A.x, L, {});
      p.u = cor.uc + (A.u - cA.uc - A.side * (A.r - 1));
      delete p.wallLine;
      continue;
    }
    if (p.side) {
      p.u = cor.uc + p.side * (cor.w + FLIGHT_WALL_ARCH.wall); // (its centre in the wall's face)
      continue;
    }
    p.u = cor.uc + Math.max(-lim, Math.min(lim, p.u * 0.4));
  }
  out.sort((a, b) => a.x - b.x);
  out.forEach((p, i) => { p.i = i; });
  out.cycles = cycles;
  // the beats (VARIETY.md section 3): each pickup's main verb, in order (the low arch in a pinch is
  // punctuation, not a beat)
  if (B) {
    const VERB = { dive: B.balloons ? 'POP' : 'RINGS', wallskim: 'SKIM', wallarch: 'WALL ARCH', stream: 'STREAM', pullout: 'STREAM', overhang: 'OVERHANG', kiss: 'KISS', bridge: 'BRIDGE', race: B.rings.length ? 'BRIDGE' : 'KISS', thread: 'THREAD', land: 'LAND' };
    out.beats = [];
    for (const p of out) {
      // (the shard trail down the pull-out leads the flare gate: the stream beat starts at the gate)
      const v = p.beat === 'skim' ? (p.cyc >= 2 && !B.faceCycles ? 'ARCH' : 'SWOOP') : p.beat === 'pullout' && p.kind === 'shard' ? null : VERB[p.beat];
      if (!v) continue;
      p.verb = v;
      const b = out.beats[out.beats.length - 1];
      if (b && b.verb === v) b.x1 = Math.max(b.x1, p.x + (p.len || 0));
      else out.beats.push({ verb: v, x0: p.x, x1: p.x + (p.len || 0), t0: 0, t1: 0 });
    }
    // the landing: the three zones over the runout (no pickups there now, FEEL 6.2)
    out.beats.push({ verb: 'LAND', x0: F.sOut + FLIGHT_LANDING.touch.ROOKIE - FLIGHT_LANDING.zone / 2, x1: F.sOut + FLIGHT_LANDING.touch.ROOKIE, t0: 0, t1: 0 });
    for (const b of out.beats) { b.t0 = at(b.x0).t; b.t1 = at(b.x1).t; }
  }
  SCHED[K] = out;
  return out;
}

/** Flow (PLAN 5): one number 0..1 from deploy to touchdown. */
export const FLOW = {
  ring: 0.024, ringChain: 0.003, ringMax: 0.04, // (PLAN starting values 0.03 / 0.004 / 0.05: rings alone reached 1.0)
  shard: 0.003,
  skimPerSec: 0.04,
  missedRing: -0.03, scrape: -0.05,
  idleAfter: 1.5, idlePerSec: -0.03,
  touchdownBoost: 0.25, // x flow
};

/** Flight pickup rewards (their own constants: flag-off must not change). */
export const FLIGHT_PAY = {
  arch: { pts: 400, boost: 0.03, apex: 0.04 },
  bridge: { pts: 600, boost: 0.05, apex: 0.05 },
  ring: { pts: 250, boost: 0.015, apex: 0.03 },
  gate: { pts: 600, boost: 0.04, apex: 0.05 },
  bull: { pts: 1500, boost: 0.1, apex: 0.1 }, // PLAN: THREADED +0.2 (with the touchdown share it overfilled lazy flights)
  shard: { pts: 40, boost: 0.003, apex: 0.004 },
  skimBoostPerSec: 0.007, scrapeBoost: 0.04, // working the face pays (the ACE line arrives full)
};

/** Step flow by an event or by time. Returns the new flow. */
export function stepFlow(st, ev, dt = 0) {
  const f = st.flow;
  if (ev === 'ring') {
    st.chain++;
    st.flow = f + Math.min(FLOW.ringMax, FLOW.ring + FLOW.ringChain * (st.chain - 1));
    st.idle = 0;
  } else if (ev === 'shard') {
    st.flow = f + FLOW.shard;
    st.idle = 0;
  } else if (ev === 'miss') {
    st.chain = 0;
    st.flow = f + FLOW.missedRing;
  } else if (ev === 'skim') {
    st.flow = f + FLOW.skimPerSec * dt;
    st.idle = 0;
  } else if (ev === 'scrape') {
    st.chain = 0;
    st.flow = f + FLOW.scrape;
  } else if (ev === 'tick') {
    st.idle += dt;
    if (st.idle > FLOW.idleAfter) st.flow = f + FLOW.idlePerSec * dt;
  }
  st.flow = Math.max(0, Math.min(1, st.flow));
  return st.flow;
}
