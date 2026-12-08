// THREE LINES, PLAN 9.4: the ride checks (a helper for tests/threeLinesRide.test.mjs and the PR tables). Needs process.env.JJ_MAP = 'threelines'.
//   takeoffRide(id, vReal)  the passive autopilot rides the kicker's own line into it, the kicker's design speed set to vReal (real m/s): the run-in governor
//                           brings the rider to it as it does at the pack speed. Records the take-off, the flight and the landing, then 3 s of riding away.
//   reference(k, vReal)     the pack's flight model (Shredders: g = 10, horizontal drag 0.01914 v^2, no lift) from the pack's launch point and angle over
//                           the built ground: ballistic_landing_game recomputed at any speed (tests/threeLinesFlight.test.mjs holds it to the pack's table).
import * as L from '../../src/park/layout.js';
import { createRider, GOV_ZONES } from '../../src/sim/rider.js';
import { createAutopilot } from '../../src/sim/autopilot.js';
import { groundAt } from '../../src/park/terrain.js';
import { ADAPT } from '../../src/park/layout/threelines/adapt.js';
import { PARAMS } from '../../src/park/layout/threelines/index.js';

const DT = 1 / 120, DEG = Math.PI / 180;
const arc = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };

/** Shredders' flight: real speed v, g 10, drag k v^2 on the horizontal, from the kicker's launch point along its heading; horizontal distance to touchdown on the built ground. */
export function reference(k, vReal, g = 10) {
  const r = k.rot * DEG, sx = Math.sin(r), sz = Math.cos(r), th = k.lip * DEG;
  let vh = vReal * Math.cos(th), vy = vReal * Math.sin(th), d = 0, y = k.lipY, t = 0;
  const dt = 1 / 1000;
  while (t < 10) {
    vh /= 1 + PARAMS.airDrag * vh * dt;
    const nvy = vy - g * dt; y += (vy + nvy) * 0.5 * dt; vy = nvy; d += vh * dt; t += dt;
    if (d > 0.3 && y <= groundAt(k.c[0] + sx * d, k.c[1] + sz * d)) return { dist: d, air: t };
  }
  return null;
}

/** Starts `before` m up the line; if the rider leaves the ground before the kicker (a start on the previous feature's steep landing), it starts closer. */
export function takeoffRide(id, vReal, opts = {}) {
  let o = null;
  for (const before of opts.before ? [opts.before] : [28, 22, 17]) {
    o = takeoffRide1(id, vReal, { ...opts, before });
    if (!(o.took && o.took.from === id)) continue;
    // the start speed is corrected (up to 3 times) until the take-off is within 0.3 m/s of the set speed: the run-in governor only pushes on a tall
    // kicker, and a short run from a start on the slope may not bring the rider up to it
    let v0 = vReal;
    for (let i = 0; i < 3 && Math.abs(o.took.vReal - vReal) > 0.3; i++) {
      v0 += vReal - o.took.vReal;
      const o2 = takeoffRide1(id, vReal, { ...opts, before, v0 });
      if (!(o2.took && o2.took.from === id)) break;
      o = o2;
    }
    return o;
  }
  return o;
}
function takeoffRide1(id, vReal, { before = 28, side = 0, passive = false, pop = false, after: afterT = 3, v0 = vReal } = {}) {
  const k = L.KICKERS.find((q) => q.id === id);
  const gz = GOV_ZONES.find((g) => g.id === id);
  const keep = [k.v, gz.v];
  k.v = gz.v = vReal * ADAPT.SPEED_FACTOR;
  try {
    const pts = L.LINES[k.line], S = arc(pts);
    let bi = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - k.c[0], p[1] - k.c[1]); if (d < bd) { bd = d; bi = i; } });
    let si = bi; while (si > 0 && S[bi] - S[si] < before) si--;
    const p1 = pts[si + 1], h = Math.atan2(p1[0] - pts[si][0], p1[1] - pts[si][1]);
    // side: metres to the right of the line (PLAN 9.4 safety: a rider who misses by 1.5 m), ridden straight with no input when passive
    const p0 = [pts[si][0] + Math.cos(h) * side, pts[si][1] - Math.sin(h) * side];
    const r = createRider({ spawn: { x: p0[0], z: p0[1], y: groundAt(p0[0], p0[1]), heading: passive ? k.rot * DEG : h } });
    r.speed = v0 * ADAPT.SPEED_FACTOR;
    // pop: a tap within 2 m of the launch point (PLAN 2.1: the fallen tree is reached with a tap)
    let popped = false;
    const ap = createAutopilot({ line: k.line, pops: pop ? (q) => { if (!popped && q.mode === 'RIDE' && Math.hypot(q.x - k.c[0], q.z - k.c[1]) < 2) { popped = true; return true; } return false; } : undefined });
    let t = 0, seen = 0, took = null, land = null, after = null, prev = null; const grinds = [];
    while (t < 20) {
      prev = { x: r.x, y: r.y, z: r.z, speed: r.speedNow };
      r.step(DT, passive ? { steer: 0 } : ap.input(r)); t += DT;
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        // the first take-off from this kicker (a terrain hop on the way, from null, is not it; another kicker first is reported)
        if (e.type === 'takeoff' && !took && e.from && e.from !== id) { took = { wrong: e.from }; }
        if (e.type === 'takeoff' && !took && e.from === id) took = { from: e.from, x: prev.x, y: prev.y, z: prev.z, v: Math.hypot(r.vx, r.vy, r.vz), vReal: Math.hypot(r.vx, r.vy, r.vz) / ADAPT.SPEED_FACTOR, t };
        if (e.type === 'land' && took && !land) land = { x: e.x, z: e.z, grade: e.grade, air: e.airTime, airReal: e.airTime * ADAPT.SPEED_FACTOR, t, surface: e.surface ?? null, rail: e.rail ? e.surface : null };
        if (e.type === 'respawn') after = after || { respawn: e.reason };
        if (e.type === 'grind') grinds.push({ rail: e.rail, t, vReal: r.speedNow / ADAPT.SPEED_FACTOR });
        if (e.type === 'grind-end' && grinds.length) Object.assign(grinds[grinds.length - 1], { tEnd: t, vEndReal: r.speedNow / ADAPT.SPEED_FACTOR, endEvt: e.reason ?? e.why ?? null, x: r.x, z: r.z });
      }
      if (land && t > land.t + (passive ? 6 : afterT)) break;
    }
    const out = { id, vReal, before, grinds, popped, end: { mode: r.mode, speedReal: r.speedNow / ADAPT.SPEED_FACTOR, y: r.y, ground: groundAt(r.x, r.z), respawned: r.events.some((e) => e.type === 'respawn') }, took: took && took.from === id ? took : took ? { wrong: took.wrong } : null, land };
    if (took && took.from === id && land) {
      const sx = Math.sin(k.rot * DEG), sz = Math.cos(k.rot * DEG);
      out.dist = (land.x - k.c[0]) * sx + (land.z - k.c[1]) * sz; // from the launch point, along the heading, as the pack measures
      out.ref = reference(k, took.vReal);
      out.refDesign = reference(k, vReal);
      out.rideAway = { mode: r.mode, speedReal: r.speedNow / ADAPT.SPEED_FACTOR, respawn: after?.respawn || null };
    }
    return out;
  } finally { k.v = keep[0]; gz.v = keep[1]; }
}
