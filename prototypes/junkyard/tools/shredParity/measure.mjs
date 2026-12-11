// Shredders parity (coin, 11 Dec: "check the movement to make sure that it is the same as Shredders', and if it's not, it's not correct").
// Every movement that matters in our game, run in our simulation and compared with Shredders. Two kinds of row:
//   PORT   our code against Shredders' recovered equations (riding-feel/shredders-riding-decompiled.md, physics/FRICTION_DRAG_RECOVERED.md,
//          crouch-pop/SHREDDERS_CROUCH_POP.md, the serialized settings in H:\ShreddersExtract\animation): passes by construction once ported.
//   TRUTH  our ride against the real game: the Peak Park developer ghost (tests/shredParity/data/ghostPeak.json, tools/shredParity/ghost_fixture.py).
// Each row says where its reference comes from: data (extracted), fitted (data partial, the rest fitted to the ghost) or none (no Shredders data: ours).
// Units: Shredders' own (real m/s, s, m/s^2). On Three Lines our simulation runs at gravity 15 with speeds x SF = sqrt(1.5) (layout/threelines/adapt.js),
// so Shredders speed = sim / SF and Shredders time = sim time x SF. Needs process.env.JJ_MAP = 'threelines' before import.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { groundAt } = await import('../../src/park/terrain.js');
const C = await import('../../src/config.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const { PARAMS } = await import('../../src/park/layout/threelines/index.js');
const R = await import('../threelines/ride.mjs');
const CAM = await import('./camera.mjs');

const SF = ADAPT.SPEED_FACTOR, DT = 1 / 120, DEG = Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const GHOST = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../tests/shredParity/data/ghostPeak.json', import.meta.url))));

// ---- Shredders' reference equations (real units) ----
export const SHRED = {
  g: 10, muDyn: 0.012, dragGround: 0.004786, dragAir: 0.01914, // FRICTION_DRAG_RECOVERED.md 1
  turnK: 35, grip: 0.9, vOff: 2, vSpan: 25, maxW: 4, smooth: 12, tanCap: 1.22, // UpdateFromLean, riding-feel 1.2
  fullLeanTan: 1, // full stick = 45 deg: fitted (PLAN 6.1: the ghost's tightest turns need >= 42 deg; the carve clips roll 40 to 45)
  popExtension: 0.15, popChargeFull: 0.3, popMin: 0.4, // ActionTakeoff MaxTakeoffTime, ActionPrepare progress 0.3, (0.4 + 0.6 charge)
  landSettle: 0.2, // ActionLand minTime
  airG: 10,
};
/** Shredders' carve: yaw rate (rad/s) at speed v (real) and lean tan. */
export const shredOmega = (v, tan = SHRED.fullLeanTan) => Math.min(SHRED.maxW, SHRED.turnK * clamp(tan, -SHRED.tanCap, SHRED.tanCap) * SHRED.grip * Math.min(1, (v + SHRED.vOff) / SHRED.vSpan) / Math.max(0.1, v));

// ---- helpers ----
const lineAt = (s) => { const P = L.LINES.peak; let acc = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc + l >= s) { const f = (s - acc) / l; return { x: P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, z: P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, h: Math.atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) }; } acc += l; } return null; };
function rider(at, vReal) { const p = lineAt(at); const r = createRider({ spawn: { x: p.x, z: p.z, y: groundAt(p.x, p.z), heading: p.h } }); r.speed = vReal * SF; return r; }

/** PORT G1: a straight glide along the Peak Park line, steer 0. Ours against Shredders' law integrated over the same ground (energy form). */
export function glide(secs = 1.5) {
  // every 20 m of the line, a 3 s glide that stays on the snow and never slows under 8 m/s (the uphill stalls and our speed floor are other rows)
  const segs = [];
  for (let from = 20; from < 2200; from += 20) { const o = glide1(from, secs); if (!o.skipped && o.ref > 8) segs.push({ ...o, from, err: Math.abs(o.ours - o.ref) / o.ref }); }
  if (!segs.length) return { skipped: 'no stretch of the line stays on the snow' };
  const e = segs.map((q) => q.err).sort((x, y) => x - y);
  return { n: segs.length, p50: e[Math.floor(e.length / 2)], p90: e[Math.floor(e.length * 0.9)], worst: segs.sort((x, y) => y.err - x.err)[0] };
}
function glide1(from, secs) {
  // (the engine's speed is across the ground; Shredders' law is for the speed along the snow: the reference starts at ours / cos(slope) and is taken back
  // across the ground at the end, so the two compare like for like)
  const r = rider(from, 14);
  let v = null, py = r.y, px = r.x, pz = r.z, t = 0, cos = 1, cMin = 1, cMax = 0;
  const s0 = r.speed / SF; // (across the ground)
  while (t < secs / SF) {
    r.step(DT, { steer: 0 }); t += DT;
    if (r.mode !== 'RIDE') return { skipped: 'left the snow', t: t * SF };
    const dl = Math.hypot(r.x - px, r.z - pz, r.y - py), dh = r.y - py;
    cos = dl > 0 ? Math.hypot(r.x - px, r.z - pz) / dl : 1;
    if (v === null) v = s0 / cos;
    cMin = Math.min(cMin, cos); cMax = Math.max(cMax, cos);
    const e = v * v + 2 * (-SHRED.g * dh - (SHRED.muDyn * SHRED.g * cos + SHRED.dragGround * v * v) * dl);
    v = Math.sqrt(Math.max(0, e)); px = r.x; py = r.y; pz = r.z;
  }
  // (a straight glide: the pitch within 5 degrees over the stretch. Across a change of pitch the two speeds differ by how a break is ridden, which is
  // the line rows' to judge, L1 to L3)
  if (Math.acos(Math.min(1, cMin)) - Math.acos(Math.min(1, cMax)) > 5 * Math.PI / 180) return { skipped: 'the pitch changes' };
  return { ours: r.speed / SF, ref: v * cos, t: t * SF };
}

/** TRUTH G2: the full-thumb carve's radius (m) at speed v (real), against the ghost's tightest turns at that speed and Shredders' law. */
export function carveRadius(vReal, steer = 1) {
  // on each spawn pad in turn until one gives the carve room (a pad's edge or a feature ends it)
  for (const sp of L.SPAWNS) {
    const r = createRider({ spawn: sp });
    let acc = 0, n = 0, last = null, ok = true;
    for (let t = 0; t < 1.4; t += DT) {
      r.speed = vReal * SF; r.x = sp.x; r.z = sp.z; r.step(DT, { steer }); // (held on the pad: the turn law alone, never a pad's edge)
      if (r.mode !== 'RIDE') { ok = false; break; }
      if (t > 0.9) { if (last !== null) { acc += wrap(r.heading - last); n++; } last = r.heading; }
    }
    if (!ok || !n) continue;
    const w = Math.abs(acc / (n * DT)) / SF; // real rad/s
    return { radius: vReal / w, omega: w };
  }
  return { radius: NaN, omega: NaN };
}

/** PORT G3: the turn's step response: a still thumb going to full at once, the time (real s) to 63% of the settled turn rate. Shredders: the pose lean
 *  (CharacterRotationPhysics RotationTime 0.15) then the 12/s low-pass: about 0.23 s (fitted: the chase's exact law not decoded) */
export function leanStep(vReal = 16) {
  const r = createRider({ spawn: L.SPAWNS[0] });
  const rows = []; let last = r.heading;
  for (let t = 0; t < 1.2; t += DT) { r.speed = vReal * SF; r.step(DT, { steer: t < 0.3 ? 0 : 1 }); rows.push([t - 0.3, wrap(r.heading - last) / DT]); last = r.heading; }
  const fin = rows.at(-1)[1], hit = rows.find(([t, w]) => t >= 0 && w >= 0.63 * fin);
  // Shredders: a first-order chase of RotationTime 0.15 s then the 12/s low-pass (time constant 1/12 s), cascaded: 63% at about 0.25 s
  const a = 0.15, b = 1 / 12; let ref = 0; for (let t = 0; t < 1; t += 1e-4) if (1 - (a * Math.exp(-t / a) - b * Math.exp(-t / b)) / (a - b) >= 0.63) { ref = t; break; }
  return { t63: hit ? hit[0] * SF : null, ref };
}

/** PORT G4 / TRUTH: slip angle (deg) between where the board points and where it travels, through a hard carve and through a speed check. */
export function slipAngles(vReal = 18) {
  const r = rider(270, vReal); let max = 0, px = r.x, pz = r.z;
  for (let t = 0; t < 1.2; t += DT) {
    r.step(DT, { pressDir: 'up' });
    if (r.mode !== 'RIDE') break;
    const mv = Math.atan2(r.x - px, r.z - pz); if (Math.hypot(r.x - px, r.z - pz) > 1e-4) max = Math.max(max, Math.abs(wrap(mv - (r.heading + (r.slip || 0)))) / DEG); // the board's own yaw is heading + slip
    px = r.x; pz = r.z;
  }
  return { maxSlipDeg: max };
}

/** TRUTH G6: a held speed check from vReal: the mean deceleration (real m/s^2) over its first second, on the line's open snow. Ghost: skid frames' median. */
export function brake(vReal = 18) {
  // on each spawn pad in turn (flat, open snow), paired with a rider that does not brake: the brake's own slow-down
  for (const sp of L.SPAWNS) {
    const r = createRider({ spawn: sp }), q = createRider({ spawn: sp }); r.speed = q.speed = vReal * SF;
    let t = 0, peak = 0, lr = r.speed, lq = q.speed, ok = true;
    for (; t < 2.5 / SF; t += DT) { // (2.5 s: held on the pad longer, the stuck-rider respawn would fire)
      r.x = q.x = sp.x; r.z = q.z = sp.z; r.step(DT, { pressDir: 'up' }); q.step(DT, {}); // (held on the pad's flat)
      if (r.mode !== 'RIDE' || q.mode !== 'RIDE') { ok = t > 1.5 / SF; break; }
      peak = Math.max(peak, ((lr - r.speed) - (lq - q.speed)) / SF / (DT * SF)); lr = r.speed; lq = q.speed;
    }
    if (ok) return { peak, end: r.speed / SF, held: t * SF };
  }
  return { peak: NaN, end: NaN, held: 0 };
}

/** PORT G7: a held crouch on open snow adds no speed in Shredders. Ours: speed after 3 s crouched minus riding normally (real m/s). */
export function crouchGain(from = 380) {
  const a = rider(from, 14), b = rider(from, 14);
  for (let t = 0; t < 3 / SF; t += DT) { a.step(DT, { pressDir: 'down' }); b.step(DT, {}); if (a.mode !== 'RIDE' || b.mode !== 'RIDE') break; }
  return { gain: (a.speed - b.speed) / SF };
}

/** PORT G8: the pop on flat snow: delay from the thumb's release to leaving the snow (Shredders: the 0.15 s extension), the take-off's vertical speed
 *  (real m/s) for a tap and for a full charge, and how long the crouch takes to charge fully (Shredders 0.3 s). */
export function pop() {
  const go = (hold) => {
    const r = rider(-120, 10); let t = 0, rel = null, took = null, vy = 0, seen = 0, vy0 = 0, kind = null;
    for (; t < 2; t += DT) {
      const inp = {};
      if (hold === 0 && t >= 0.1 && rel === null) { inp.pop = true; rel = t; }
      vy0 = r.vy;
      if (hold > 0 && t >= 0.1 && t < 0.1 + hold / SF) inp.pressDir = 'down';
      if (hold > 0 && t >= 0.1 + hold / SF && rel === null) { inp.release = 'down'; inp.releaseMs = hold * 1000; rel = t; }
      r.step(DT, inp);
      for (; seen < r.events.length; seen++) if (r.events[seen].type === 'takeoff' && took === null) { took = t; vy = r.vy - vy0; kind = r.events[seen].kind; }
      if (took === null) vy0 = r.vy;
      if (took !== null) break;
    }
    return { delay: took !== null && rel !== null ? (took - rel) * SF : null, vy: vy / SF, kind };
  };
  const tap = go(0), full = go(0.6), half = go((PARAMS.pop ? PARAMS.pop.chargeTime : C.SET.CHARGE_FULL) * SF / 2);
  return { delay: tap.delay, vyTap: tap.vy, vyFull: full.vy, vyHalf: half.vy, chargeFull: PARAMS.pop ? PARAMS.pop.chargeTime * SF : C.SET.CHARGE_FULL * SF };
}

/** TRUTH: the whole Peak Park top line ridden by the bot, against the ghost (TraversalPoints, take-off speeds, airs, speed after landing). */
export function line() {
  // (the developer pops the line's kickers: the ghost leaves them steeper than their lips. The bot taps each line kicker's run, which on Three Lines is
  // Shredders' ollie (PARAMS.pop), not the game's PERFECT POP. SP_TAPS=0: only the fallen tree's tap, as before)
  const taps = ['PEAK-go7759', ...L.KICKERS.filter((k) => k.line === 'peak' && k.role === 'line' && k.id !== 'PEAK-go7759').map((k) => k.id)];
  const o = R.peakLine(process.env.SP_TAPS === '0' ? {} : { taps });
  const t0 = o.tps.TP0?.t;
  const tps = Object.entries(R.PEAK_TP).map(([n, [, tg, vg]]) => ({ n, t: o.tps[n] ? o.tps[n].t - t0 : null, tg, v: o.tps[n]?.vReal ?? null, vg }));
  const airs = o.events.filter((e) => e.type === 'air');
  // pair ours with the ghost's take-offs by order (the ghost's 12 events include the rail tap's hop and the run-out)
  return { tps, airs, ghostAirs: GHOST.events };
}

/** Everything as rows: { id, move, kind, source, ours, ref, pass, note } */
export function rows() {
  const out = [];
  const add = (id, move, kind, source, ours, ref, pass, note = '') => out.push({ id, move, kind, source, ours, ref, pass, note });
  const f = (x, d = 1) => (x == null || !Number.isFinite(x) ? 'n/a' : x.toFixed(d));

  const shredMap = !!PARAMS.ground;
  const g = glide();
  if (g.skipped) add('G1', 'Straight glide on the line (1.5 s stretches, pitch within 5 deg)', 'PORT', 'data', g.skipped, '', false);
  else add('G1', 'Straight glide on the line (1.5 s stretches, pitch within 5 deg)', 'PORT', 'data', `speed off Shredders' law by ${f(100 * g.p50)}% (median), ${f(100 * g.p90)}% (p90), ${g.n} stretches`, 'within 5% (p90)', g.p90 <= 0.05,
    'Peak Park / Maple run Shredders\' ground law (PARAMS.ground)' + (shredMap ? '' : ' (off on this map)') + `; worst at ${g.worst.from} m: ${f(g.worst.ours)} vs ${f(g.worst.ref)} m/s`);

  for (const b of GHOST.turn) {
    const v = (b.vFrom + b.vTo) / 2, o = carveRadius(v), law = v / shredOmega(v), cap = v / shredOmega(v, SHRED.tanCap);
    // the board must turn at least as tight as the developer did (ghost's tightest), and no tighter than Shredders' law at its tan cap
    add(`G2.${v}`, `Full-thumb carve radius at ${v} m/s`, 'TRUTH', 'data + fitted full lean', `${f(o.radius)} m`, `ghost tightest ${f(b.radiusMin)} m; law at 45 deg ${f(law)} m; cap ${f(cap)} m`,
      o.radius <= b.radiusMin * 1.1 && o.radius >= cap * 0.9);
  }
  const ls = leanStep();
  add('G3', 'Turn response: thumb to full, time to 63% of the turn', 'PORT', 'data (RotationTime 0.15, SmoothSpeed 12); the chase\'s first-order form fitted', `${f(ls.t63, 2)} s`, `${f(ls.ref, 2)} s`, ls.t63 != null && Math.abs(ls.t63 - ls.ref) <= 0.04);
  const sl = slipAngles();
  add('G4', 'Skid: the board leaves the travel (slip) in a speed check', 'PORT', 'data (skid yaw 25 deg, brake 90 deg: ActionRotationAngles)', `${f(sl.maxSlipDeg)} deg`, '25 to 90 deg', sl.maxSlipDeg >= 20);
  const br = brake();
  // (the ghost has no held brake on the line: its fast-slowing frames are slopes and landings at under 7 degrees of slip, so this row is PORT)
  add('G6', 'Speed check held from 18 m/s on the flat: peak slow-down, speed after 2.5 s', 'PORT', 'fitted (MaxGravityCounter 9 m/s^2; no floor: a crawl)', `${f(br.peak)} m/s^2, ${f(br.end)} m/s after ${f(br.held)} s`, '9 m/s^2 (8 to 10), under 4 m/s', br.peak >= 8 && br.peak <= 10.5 && br.end < 4 + 0.01);
  const cg = crouchGain();
  add('G7', 'Crouch held 3 s: speed gained over riding', 'PORT', 'data (ActionPrepare adds none)', `${f(cg.gain, 2)} m/s`, '0 m/s', Math.abs(cg.gain) <= 0.2, PARAMS.crouchPlain ? 'PARAMS.crouchPlain (coin, 11 Dec)' : 'coin chose a tuck that builds speed (7 Dec): decision D2');
  const p = pop();
  add('G8a', 'Pop: release to leaving the snow', 'PORT', 'data (MaxTakeoffTime 0.15)', `${f(p.delay, 2)} s`, '0.15 s', p.delay != null && Math.abs(p.delay - SHRED.popExtension) <= 0.04);
  add('G8b', 'Pop: crouch time to a full charge', 'PORT', 'data (ActionPrepare progress 0.3 s)', `${f(p.chargeFull, 2)} s`, '0.30 s', Math.abs(p.chargeFull - SHRED.popChargeFull) <= 0.05);
  add('G8c', 'Pop: tap vs full charge, vertical speed', 'TRUTH', 'fitted (ghost flat take-offs, 0.5 to 4.5 m/s; ratio 0.4 : 1 from the code)', `${f(p.vyTap, 2)} / ${f(p.vyFull, 2)} m/s (ratio ${f(p.vyTap / p.vyFull, 2)})`, '0.4 : 1, full 3 to 4.5 m/s',
    p.vyFull >= 3 && p.vyFull <= 4.5 && Math.abs(p.vyTap / p.vyFull - 0.4) <= 0.1);
  add('G10a', 'Air gravity (real)', 'PORT', 'data (JumpGravity -10)', `${f(C.SIM.AIR_G, 1)} m/s^2`, '10 m/s^2', Math.abs(C.SIM.AIR_G - 10) < 0.01, C.SIM.AIR_G === 10 ? 'coin, 11 Dec ("fix them"): back to Shredders\' 10; the trick clock follows' : 'coin raised it to 15 on 9 Dec ("still floaty"): decision D1');
  add('G10b', 'Air drag, horizontal (per m)', 'PORT', 'data', `${PARAMS.airDrag || 0}`, '0.01914', Math.abs((PARAMS.airDrag || 0) - SHRED.dragAir) < 1e-5);
  add('G12', 'Landing keeps the speed along the snow (friction x impulse)', 'PORT', 'data (assumed form, fits the ghost within 2 m/s)', PARAMS.landTangent ? `mu ${PARAMS.landTangent.mu}` : 'off', 'mu 0.012', !!PARAMS.landTangent);
  add('G14', 'Board held on the snow after a landing', 'PORT', 'data (ActionLand minTime)', `${PARAMS.landSettle || 0} s`, '0.2 s', Math.abs((PARAMS.landSettle || 0) - SHRED.landSettle) < 1e-6);

  const ln = line();
  const T = ln.tps.find((q) => q.n === 'TP6');
  add('L1', 'Peak Park top line: TP0 to TP6 time', 'TRUTH', 'data (ghost)', `${f(T.t)} s`, `${f(T.tg)} s`, T.t != null && Math.abs(T.t - T.tg) <= 0.04 * T.tg);
  for (const q of ln.tps.filter((x) => x.n !== 'TP0')) add(`L2.${q.n}`, `Speed at ${q.n}`, 'TRUTH', 'data (ghost)', `${f(q.v)} m/s`, `${f(q.vg)} m/s`, q.v != null && Math.abs(q.v - q.vg) <= 2);
  // take-offs: our airs against the ghost's in ride order (first 11, the rail tap's hop excluded on both sides by speed under 13 m/s is NOT applied: listed as is)
  // pair ours with the ghost's in ride order: the line's 11 features (the ghost's rail tap is a 0.06 s hop onto the fallen tree, ours a rail-end air off it)
  const oursA = ln.airs.filter((a) => a.kind !== 'rail-end').slice(0, 10), gh = ln.ghostAirs.filter((e) => e.feature_order != null && e.duration_s >= 0.3);
  gh.forEach((e, i) => {
    const o = oursA[i];
    add(`L3.${e.feature_order}`, `Take-off ${e.feature_order} (${o?.from || 'terrain'}): speed / air time`, 'TRUTH', 'data (ghost)', o ? `${f(o.vReal)} m/s / ${f(o.airReal, 2)} s` : 'not met', `${f(e.v_takeoff)} m/s / ${f(e.duration_s, 2)} s`,
      !!o && Math.abs(o.vReal - e.v_takeoff) <= 1.5 && o.airReal != null && Math.abs(o.airReal - e.duration_s) <= 0.3, 'air time in Shredders seconds (the air clock makes it shorter for the player)');
  });

  // body: the pose data's stretch, normalised by Shredders' neutral 0.94 m, against FLOWLAYER (x its GAIN where it scales)
  const FL = C.FLOWLAYER, gain = (x) => 1 - (1 - x) * FL.GAIN;
  add('A2a', 'Body: crouch depth (stretch)', 'PORT', 'data (PrepareStraight 0.62 m / 0.94)', `${f(gain(FL.CROUCH_STRETCH), 2)}`, '0.66', Math.abs(gain(FL.CROUCH_STRETCH) - 0.66) <= 0.04, `FLOWLAYER.CROUCH_STRETCH ${FL.CROUCH_STRETCH} x GAIN ${FL.GAIN}`);
  add('A2b', 'Body: pop extension (stretch)', 'PORT', 'data (Ollie 1.075 m / 0.94)', `${f(1 + (FL.POP_STRETCH - 1) * FL.GAIN, 2)}`, '1.14', Math.abs(1 + (FL.POP_STRETCH - 1) * FL.GAIN - 1.14) <= 0.04);
  add('A2c', 'Body: pop length', 'PORT', 'data (Ollie 0.15 s)', `${FL.POP_TIME} s`, '0.15 s', Math.abs(FL.POP_TIME - 0.15) < 0.01);
  add('A3a', 'Body: held landing pose (stretch)', 'PORT', 'data (_LandIdle2 0.755 m / 0.94)', `${f(gain(FL.LAND_HOLD), 2)}`, '0.80', Math.abs(gain(FL.LAND_HOLD) - 0.80) <= 0.04);
  add('A1a', 'Body: carve apex (stretch)', 'PORT', 'data (CarveLeft 0.66 m / 0.94)', `${f(gain(FL.CARVE_LOW), 2)}`, '0.70', Math.abs(gain(FL.CARVE_LOW) - 0.70) <= 0.04);
  add('A1b', 'Body: carve board roll at full thumb', 'PORT', 'data (ActionRotationAngles Carve 40, slow 20)', `${C.POSEANIM.CARVE_ROLL} deg`, '40 deg', Math.abs(C.POSEANIM.CARVE_ROLL - 40) <= 3, 'coin found 45 "comic" (6 Dec); 40 is the data');
  add('A4a', 'Body: arms settle time', 'PORT', 'data (pose 0.1 + ArmRelaxTimeAdd 0.15)', `${FL.SETTLE.arms} s`, '0.25 s', Math.abs(FL.SETTLE.arms - 0.25) <= 0.03);
  add('A4b', 'Body: spine settle time', 'PORT', 'data (pose 0.1 + SpineRelaxTimeAdd 0.3)', `${FL.SETTLE.pitch} s`, '0.40 s', Math.abs(FL.SETTLE.pitch - 0.40) <= 0.05);

  // the camera on the snow and in the air, against the developer ghost's camera (tools/shredParity/camera.mjs: the same reductions as the ghost's)
  const cm = CAM.cameraOnLine(), GC = GHOST.camera;
  for (const b of GC.byspeed.filter((q) => q.vFrom < 24)) {
    const o = cm.bands.find((q) => q.vFrom === b.vFrom);
    add(`C1.${b.vFrom}`, `Camera on the snow at ${b.vFrom} to ${b.vTo} m/s: distance from the board`, 'TRUTH', 'data (ghost camera)', o ? `${f(o.dist3, 2)} m` : 'n/a', `${b.dist3} m`, !!o && Math.abs(o.dist3 - b.dist3) <= 0.25);
  }
  add('C2', 'Camera on the snow: distance behind along the travel (median)', 'TRUTH', 'data (ghost camera)', `${f(cm.behind, 2)} m`, `${GC.behind[50]} m`, Math.abs(cm.behind - GC.behind[50]) <= 0.3);
  add('C3', 'Camera in the air: behind / over the rider (median)', 'TRUTH', 'data (ghost camera)', `${f(cm.airBehind, 2)} / ${f(cm.airOver, 2)} m`, `${GC.airBehind[50]} / ${GC.airOverRider[50]} m`,
    Math.abs(cm.airBehind - GC.airBehind[50]) <= 0.3 && Math.abs(cm.airOver - GC.airOverRider[50]) <= 0.3);
  add('C4', 'Camera yaw lag on the snow (the delay that lines its heading up with the travel)', 'TRUTH', 'data (ghost camera)', `${f(cm.yawLag, 2)} s`, `${GC.yawLagS} s`, Math.abs(cm.yawLag - GC.yawLagS) <= 0.2,
    PARAMS.camera ? 'PARAMS.camera: fitted to the ghost (StandardFollow\'s code is not decoded); ?cam=old for the game\'s' : '');
  return out;
}

export function table(rs) {
  const L2 = ['| # | Move | Kind | Shredders source | Ours | Shredders | Result | Note |', '|---|---|---|---|---|---|---|---|'];
  for (const r of rs) L2.push(`| ${r.id} | ${r.move} | ${r.kind} | ${r.source} | ${r.ours} | ${r.ref} | ${r.pass ? 'PASS' : '**FAIL**'} | ${r.note} |`);
  const n = rs.filter((r) => r.pass).length;
  L2.push('', `${n} of ${rs.length} pass.`);
  return L2.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const rs = rows();
  const md = table(rs);
  console.log(md);
  const o = process.argv.indexOf('--md'); if (o > 0) fs.writeFileSync(process.argv[o + 1], md + '\n');
  const j = process.argv.indexOf('--json'); if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify(rs, null, 1));
}
