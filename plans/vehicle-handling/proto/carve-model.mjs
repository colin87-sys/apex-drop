// Reference prototype for the v2 ground carve model in plans/vehicle-handling/PLAN.md.
// Pure, deterministic, 60 Hz. Run: node plans/vehicle-handling/proto/carve-model.mjs
// It reproduces the "signature metrics" table in PLAN.md section 5.3. It is a planning
// tool, not game code: the real implementation lives in src/sim/game.js (_stepCarve).

const DT = 1 / 60;
const LANE = 8.6; // TRACK.laneX spacing in src/sim/constants.js

// Starting values (PLAN.md section 5.2). v = home-surface cruise speed in m/s.
export const HANDLING_V2 = {
  board: { engage: 4, release: 30, k: 10, grip: 200, psiMax: 0.62 },
  ski: { engage: 7, release: 20, k: 40, grip: 260, psiMax: 0.48 },
  bike: { engage: 7, release: 30, k: 18, grip: 260, psiMax: 0.55 },
};

/** One tick of the edge -> heading model. st = { e, psi }, x = steer input in [-1, 1]. */
export function stepCarve(p, st, x, v) {
  // Easing toward neutral (not crossing to the other edge) uses the fast release rate.
  const releasing = Math.abs(x) < Math.abs(st.e) && Math.sign(x) !== -Math.sign(st.e);
  const rate = releasing ? p.release : p.engage;
  st.e += Math.max(-rate * DT, Math.min(rate * DT, x - st.e));
  const psiTarget = st.e * p.psiMax;
  const yawMax = p.grip / Math.max(v, 20); // rad/s cap = lateral grip / speed
  const want = (psiTarget - st.psi) * (1 - Math.exp(-p.k * DT));
  st.psi += Math.max(-yawMax * DT, Math.min(yawMax * DT, want));
}

function sim(p, v, inputFn, seconds) {
  const st = { e: 0, psi: 0 };
  let u = 0;
  let s = 0;
  const out = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    const t = i * DT;
    stepCarve(p, st, inputFn(t, u), v);
    u += v * Math.sin(st.psi) * DT;
    s += v * Math.cos(st.psi) * DT;
    out.push({ t, u, s, psi: st.psi });
  }
  return out;
}

/** Signature metrics used by the acceptance tests (PLAN.md section 9.1). */
export function signature(p, v) {
  // 1. Lane change: full steer, release at the latest point that still stops within 0.3 m past 8.6 m.
  let lane = null;
  for (let lead = 0; lead <= LANE; lead += 0.05) {
    let released = false;
    const r = sim(p, v, (t, u) => {
      if (!released && u >= LANE - lead) released = true;
      return released ? 0 : 1;
    }, 3);
    if (r[r.length - 1].u <= LANE + 0.3) {
      lane = r.find((o) => o.u >= LANE - 0.3).t;
      break;
    }
  }
  // 2. Coast: lateral metres travelled after releasing a 0.6 s full turn.
  const r1 = sim(p, v, (t) => (t < 0.6 ? 1 : 0), 3);
  const coast = r1[r1.length - 1].u - r1[35].u;
  // 3. Edge swap: full left held, then full right; time until heading crosses zero.
  const r2 = sim(p, v, (t) => (t < 1 ? -1 : 1), 2.5);
  const edgeSwap = r2.find((o) => o.t > 1 && o.psi >= 0).t - 1;
  // 4. Forward pace while holding a full turn (cos of heading).
  const r3 = sim(p, v, () => 1, 2);
  const fwd = r3[r3.length - 1].s / (v * 2);
  return { lane, coast, edgeSwap, vuFull: v * Math.sin(p.psiMax), fwd };
}

// Today's model (src/sim/game.js _stepGround): vu servoes to steer * carveSpeed at rate carveResponse.
export function signatureV1(carveSpeed, carveResponse) {
  const run = (f, T) => {
    let vu = 0;
    let u = 0;
    const o = [];
    for (let i = 0; i < T * 60; i++) {
      const x = f(i * DT, u);
      vu += (x * carveSpeed - vu) * Math.min(1, DT * carveResponse);
      u += vu * DT;
      o.push({ t: i * DT, u, vu });
    }
    return o;
  };
  let lane = null;
  for (let lead = 0; lead <= LANE; lead += 0.05) {
    let rel = false;
    const r = run((t, u) => {
      if (!rel && u >= LANE - lead) rel = true;
      return rel ? 0 : 1;
    }, 3);
    if (r[r.length - 1].u <= LANE + 0.3) {
      lane = r.find((o) => o.u >= LANE - 0.3).t;
      break;
    }
  }
  const r1 = run((t) => (t < 0.6 ? 1 : 0), 3);
  const coast = r1[r1.length - 1].u - r1[35].u;
  const r2 = run((t) => (t < 1 ? -1 : 1), 2.5);
  const edgeSwap = r2.find((o) => o.t > 1 && o.vu >= 0).t - 1;
  return { lane, coast, edgeSwap, vuFull: carveSpeed, fwd: 1 };
}

const fmt = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? null : +v.toFixed(2)]));

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('v1 (today)');
  console.log(' board', fmt(signatureV1(23, 12)));
  console.log(' ski  ', fmt(signatureV1(30, 18)));
  console.log(' bike ', fmt(signatureV1(23, 14)));
  console.log('v2 (proposed), home surface');
  console.log(' board snow 47.5', fmt(signature(HANDLING_V2.board, 47.5)));
  console.log(' ski   snow 63.7', fmt(signature(HANDLING_V2.ski, 63.7)));
  console.log(' bike  dirt 64.5', fmt(signature(HANDLING_V2.bike, 64.5)));
  console.log('v2 modifiers');
  const tuck = { ...HANDLING_V2.ski, k: 20, psiMax: 0.288, grip: 143 };
  console.log(' ski tuck 70.0  ', fmt(signature(tuck, 70)));
  console.log(' bike low speed 35 (psiMax 0.80)', fmt(signature({ ...HANDLING_V2.bike, psiMax: 0.8 }, 35)));
  console.log(' bike snow 41.0 (k, engage x0.5)', fmt(signature({ ...HANDLING_V2.bike, k: 9, engage: 3.5 }, 41)));
  console.log(' board dirt 32.6 (k, engage x0.7)', fmt(signature({ ...HANDLING_V2.board, k: 7, engage: 2.8 }, 32.6)));
  console.log(' ski dirt 40.0 (k, engage x0.6)', fmt(signature({ ...HANDLING_V2.ski, k: 24, engage: 4.2 }, 40)));
}
