// The flow layer (FABLE-FLOW-LAYER-PORT-PLAN.md 2.1): the body's height, forward pitch and arm lift through a jump, as
// three second-order springs the phases of a ride move the targets of. Pure: no three.js, no DOM, no import from the
// animator, no allocation in step() (tests/flowLayer.test.mjs), so it runs in Node.
//
//   const fl = createFlowLayer();           // constants from config.js FLOWLAYER
//   fl.takeoff(kind)                        // 'pop' | 'perfect-pop' | 'lip' | 'quarter' | 'rail-end' | 'push' | 'drop' | ...
//   fl.land({ kind, impact, air })          // 'STOMPED' | 'GOOD' | 'PERFECT' | 'CLEAN' | 'SKETCHY' | 'HARD'; impact m/s into the slope
//   fl.stomp()                              // a late STOMP tap inside the absorb or the hold
//   fl.reset()                              // a respawn
//   const o = fl.step(dt, { mode, speed, edge, crouch, pull, armed, turn, tuck, airLeft });
//     mode   'ride' | 'air' | 'off'   (off: rails, tow, lip, press, pause, knockback: the springs relax to neutral)
//     speed  m/s           edge  0..1 the carve's springed |edge| (0 during a landing sequence)
//     crouch 0..1 the charge   pull 0..1 the finger   armed: a pop kept for the lip
//     turn   0..1 |edge| at the take-off (a turning ollie goes higher)   tuck 0..1 from the shown turn rate
//     airLeft s to touchdown (rider.landView().left: the circle's clock), 0 or undefined when there is none
//   o.stretch  1 neutral, under 1 crouched        o.hip    m, offset from the stance's reference height
//   o.pitch    rad, forward, added to the stance's  o.arms   lift relative to rest (-0.3..0.7)
//   o.phase    'ground' | 'crouch' | 'pop' | 'air' | 'prepare' | 'absorb' | 'hold' | 'recover' | 'off' (tests, the debug text)
//   o.crouch   0..1 how much of a crouch the inputs ask for (the pull, the charge, an armed pop)
//   o.target   the stretch the spring is heading for
// The returned object is the same one every call.
import { FLOWLAYER as F } from '../config.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** A critically damped follower { x, v } toward `to`, 80% there in about T seconds; exact for any dt. */
const crit = (sp, to, T, dt) => { const w = 3 / T, e = sp.x - to, k = sp.v + w * e, ex = Math.exp(-w * dt); sp.x = to + (e + k * dt) * ex; sp.v = (sp.v - w * k * dt) * ex; return sp.x; };


const FLOWLAYER_ARMS_MAX = 1.5; // the trick layer's open reaches past 1 (the hands over the shoulders)
export function createFlowLayer() {
  const A = F.ARMS;
  const st = {
    phase: 'ride', t: 0, airT: 0, crouchT: 0, turning: false, kind: 'CLEAN', boost: 0, hop: 1, popW: 1, s0: 1,
    s: 1, sv: 0, entryS: 1, p: 0, pv: 0, a: A.rest, av: 0, mode: null,
    lastOk: false, lastT: 1, lastP: 0, lastA: A.rest,
    gate: { x: 0, v: 0 }, lean: { x: 0, v: 0 },
  };
  const out = { stretch: 1, hip: 0, pitch: 0, arms: 0, phase: 'ground', target: 1, crouch: 0 };
  const enter = (ph) => { st.phase = ph; st.t = 0; };
  const known = (k) => (F.LAND_DEPTH[k] !== undefined ? k : 'CLEAN');
  return {
    out, state: st,
    reset() {
      st.phase = 'ride'; st.t = 0; st.airT = 0; st.crouchT = 0; st.boost = 0; st.hop = 1; st.kind = 'CLEAN';
      st.s = 1; st.sv = 0; st.p = 0; st.pv = 0; st.a = A.rest; st.av = 0; st.mode = null; st.lastOk = false;
      st.gate.x = st.gate.v = st.lean.x = st.lean.v = 0;
      out.stretch = 1; out.hip = 0; out.pitch = 0; out.arms = 0; out.phase = 'ground'; out.target = 1;
    },
    land(e) {
      const kind = e && e.kind, impact = (e && e.impact) || 0, air = e && e.air != null ? e.air : 1;
      st.kind = known(kind);
      st.boost = F.IMPACT_DEPTH * smooth01((impact - F.IMPACT_FROM) / (F.IMPACT_FULL - F.IMPACT_FROM));
      st.hop = F.HOP_MIN + (1 - F.HOP_MIN) * smooth01((air - F.HOP_FROM) / (F.HOP_FULL - F.HOP_FROM));
      st.entryS = st.s;
      // trick layer 4.7: the graded profile (TRICKLAYER.LAND[kind], passed by the animator; null: the flow layer's own table), scaled by
      // the air (hop, then BIG_K at 2 s) and the rotation landed (ROT_DEPTH of stretch)
      st.prof = (e && e.prof) || null; st.big = (e && e.big) || 1; st.rot = (e && e.rot) || 0;
      enter('absorb');
    },
    takeoff(kind) { st.popW = F.POP_KIND[kind] ?? F.POP_KIND.other; },
    stomp(prof) { if (st.phase === 'absorb' || st.phase === 'hold') { st.kind = 'STOMPED'; if (prof && st.prof) { st.prof = prof; st.entryS = st.s; enter('absorb'); } } }, // (a graded profile re-lands from where the body is)
    step(dt, inp) {
      const mode = inp.mode;
      if (mode !== st.mode) {
        if (mode === 'air') {
          enter('pop'); st.turning = (inp.turn || 0) > F.TURN_AT; st.airT = 0; st.s0 = Math.min(st.s, F.POP_START);
          // the pop starts at the take-off, not at the frame before it: on the first air frame only the air shown so far
          // (airSince) moves the springs, so a 30 fps frame that straddles the lip does not draw the pop up to a frame
          // ahead of a 120 fps one (tests/riderFlow J33)
          if (inp.airSince != null) dt = Math.min(dt, Math.max(0, inp.airSince));
        }
        else if (mode === 'ride' && st.mode === 'air' && st.phase !== 'absorb') enter('ride');
        else if (mode === 'off') enter('ride');
        st.mode = mode;
      }
      st.t += dt;
      if (mode === 'air') st.airT += dt;
      let tgt = 1, pT = 0, aT = A.rest, key = 'ground', crouchNow = 0;
      const P = st.prof;
      if (mode === 'ride') {
        const K = st.kind;
        if (P && (st.phase === 'absorb' || st.phase === 'hold' || st.phase === 'recover')) {
          // the graded profile: down to the bottom, held, up (a STOMP over standing height, then back), the spine added by grade
          const d = (1 - P.bottom) * st.hop * st.big + st.rot, sp = P.spine * st.hop * st.big;
          const wasA = st.phase === 'absorb';
          if (wasA && st.t >= P.down) enter('hold');
          if (st.phase === 'absorb') { tgt = 1 - d; tgt = st.entryS + (tgt - st.entryS) * smooth01(st.t / F.ABSORB_RAMP); pT = sp; aT = A.land; key = 'absorb'; }
          else {
            const hs = P.hold, k = smooth01((st.t - hs) / P.up);
            // (the held bottom creeps up by HOLD_CREEP of its depth: the knees take the load, and the bottom is a time, not a plateau)
            const creep = F.HOLD_CREEP * smooth01(st.t / Math.max(0.5 * P.hold, 0.04));
            tgt = 1 - d * (1 - Math.max(k, creep)) + (P.rebound - 1) * Math.sin(Math.PI * k);
            pT = sp * (1 - k); aT = A.land + (A.rest - A.land) * k; key = 'recover';
            st.phase = st.t < hs ? 'hold' : 'recover';
            if (st.t >= hs + P.up) enter('ride');
          }
        } else if (st.phase === 'absorb') {
          if (st.t < F.ABSORB_TIME[K] * st.hop) { tgt = 1 - (1 - F.LAND_HOLD + F.LAND_DEPTH[K] + st.boost) * st.hop; tgt = st.entryS + (tgt - st.entryS) * smooth01(st.t / F.ABSORB_RAMP); pT = F.PITCH.absorb * st.hop; aT = A.land; key = 'absorb'; }
          else enter('hold');
        }
        if (!P && (st.phase === 'hold' || st.phase === 'recover')) {
          const hold = F.HOLD_TIME[K] * st.hop, rec = F.RECOVER_TIME[K];
          const k = smooth01((st.t - hold) / rec);
          tgt = 1 - (1 - F.LAND_HOLD) * st.hop * (1 - k); pT = F.PITCH.hold * st.hop * (1 - k); aT = A.land + (A.rest - A.land) * k; key = 'recover';
          st.phase = st.t < hold ? 'hold' : 'recover';
          if (st.t >= hold + rec) enter('ride');
        }
        // the carve's gate and lean on their own followers: an edge change must not stand the rider up and drop it again
        // inside 0.3 s (J21)
        const leanNow = clamp(inp.edge || 0, 0, 1);
        const gateTo = smooth01(leanNow / F.CARVE_GATE) * smooth01(((inp.speed || 0) - F.CARVE_V_FROM) / F.CARVE_V_SPAN);
        crit(st.gate, gateTo, F.CARVE_GATE_T, dt); crit(st.lean, leanNow, F.CARVE_T, dt);
        if (st.phase === 'pop') st.phase = 'ride';
        {
          // the crouch: the finger's pull goes straight to the spring, the charge follows the wind-up, a pop kept for the lip
          // holds the bottom
          const ch = clamp(inp.crouch || 0, 0, 1);
          if (ch > 0.05 || inp.armed) st.crouchT += dt; else st.crouchT = 0;
          const wind = inp.armed ? 1 : st.crouchT < F.WINDUP_RISE ? smooth01(st.crouchT / F.WINDUP_RISE) : 1 - F.WINDUP_DECAY * smooth01((st.crouchT - F.WINDUP_RISE) / F.WINDUP_DECAY_T);
          const crouch = inp.armed ? 1 : Math.max(F.PULL_SHARE * clamp(inp.pull || 0, 0, 1), smooth01(ch) * wind);
          crouchNow = crouch;
          const gate = clamp(st.gate.x, 0, 1), lean = clamp(st.lean.x, 0, 1);
          const carve = 1 - gate * (1 - (F.CARVE_LOW + (F.CARVE_HIGH - F.CARVE_LOW) * lean));
          const rt = Math.min(1 - (1 - F.CROUCH_STRETCH) * crouch, carve);
          if (st.phase === 'ride') { tgt = rt; pT = F.PITCH.crouch * crouch + F.PITCH.edge * gate * lean; aT = A.rest + A.edge * gate * lean; key = crouch > 0.05 ? 'crouch' : 'ground'; }
          else tgt = Math.min(tgt, rt); // the landing's hold: if the rider is already crouching or carving the body goes straight there
        }
      } else if (mode === 'air') {
        st.gate.x *= Math.exp(-dt / 0.1); st.gate.v = 0;
        const tuck = clamp(inp.tuck || 0, 0, 1);
        if (st.phase === 'pop') {
          const k = clamp(st.t / F.POP_TIME, 0, 1), top = 1 + ((st.turning ? F.KICKER_STRETCH : F.POP_STRETCH) - 1) * st.popW;
          tgt = k < F.POP_PEAK ? st.s0 + (top - st.s0) * smooth01(k / F.POP_PEAK) : top + (F.AIR_STRETCH - top) * smooth01((k - F.POP_PEAK) / (1 - F.POP_PEAK));
          pT = F.PITCH.pop; aT = A.pop + A.popKick * (1 - k); key = 'pop';
          if (st.t >= F.POP_TIME) enter('air');
        }
        if (st.phase === 'air' || st.phase === 'prepare') {
          const left = inp.airLeft || 0;
          if (left > 0 && left < F.PREPARE_AT && st.airT > F.PREPARE_MIN_AIR && !inp.noPrepare) { if (st.phase !== 'prepare') enter('prepare'); }
          else if (st.phase === 'prepare') enter('air');
          if (st.phase === 'prepare') { const k = smooth01(st.t / F.PREPARE_RAMP); tgt = F.AIR_STRETCH + (F.PREPARE_STRETCH - F.AIR_STRETCH) * k; pT = F.PITCH.prepare * k; aT = A.rest * (1 - 0.5 * k); key = 'prepare'; }
          else if (inp.air) { tgt = inp.air.stretch; pT = inp.air.pitch; aT = inp.air.arms; key = 'air'; } // the trick layer's air (4.2)
          else { tgt = F.AIR_STRETCH + (F.TUCK_STRETCH - F.AIR_STRETCH) * tuck; pT = F.PITCH.air + F.PITCH.tuck * tuck; aT = A.air + A.tuck * tuck; key = 'air'; }
        }
      } else key = 'off';
      // the gain: the depth of every crouch the layer draws (the landing, the load before it, the crouch, the carve), the
      // pop and the air stay as measured. Soft-saturated at GAIN_MAX of depth (the grades keep their order) and floored where the legs still reach (J8)
      if (tgt < 1 && key !== 'air' && key !== 'pop' && F.GAIN !== 1 && !(P && (key === 'absorb' || key === 'recover'))) tgt = Math.max(F.GAIN_FLOOR, 1 - F.GAIN_MAX * Math.tanh((1 - tgt) * F.GAIN / F.GAIN_MAX));
      // the targets move through the frame (last frame's to this one's) in fixed sub-steps: 30 and 120 fps alike
      if (!st.lastOk) { st.lastT = tgt; st.lastP = pT; st.lastA = aT; st.lastOk = true; }
      const absorb = key === 'absorb' || (!!P && st.phase === 'hold' && mode === 'ride'); // (the graded hold keeps the absorb's spring until it lets go)
      const zeta = absorb ? (P ? P.zeta : F.LAND_ZETA[st.kind]) : P && key === 'recover' && P.rebound > 1 ? P.reboundZeta : F.ZETA[key], w = 4 / ((absorb ? (P ? P.settle : F.LAND_SETTLE[st.kind]) : F.SETTLE[key]) * Math.max(0.3, zeta));
      const pw = 4 / F.SETTLE.pitch, aw = 4 / F.SETTLE.arms;
      const n = dt > 0 ? Math.max(1, Math.ceil(dt / F.SUB_DT - 1e-9)) : 0, h = n ? dt / n : 0;
      for (let i = 1; i <= n; i++) {
        const u = i / n, tg = st.lastT + (tgt - st.lastT) * u, pg = st.lastP + (pT - st.lastP) * u, ag = st.lastA + (aT - st.lastA) * u;
        st.sv += ((tg - st.s) * w * w - 2 * zeta * w * st.sv) * h; st.s += st.sv * h;
        st.pv += ((pg - st.p) * pw * pw - 2 * pw * st.pv) * h; st.p += st.pv * h;
        st.av += ((ag - st.a) * aw * aw - 2 * aw * st.av) * h; st.a += st.av * h;
      }
      st.lastT = tgt; st.lastP = pT; st.lastA = aT;
      st.s = clamp(st.s, F.STRETCH_MIN, F.STRETCH_MAX);
      out.stretch = st.s; out.target = tgt; out.phase = st.phase === 'ride' ? key : st.phase;
      out.hip = st.s < 1 ? (st.s - 1) * F.LEG_TRAVEL : (st.s - 1) * F.LEG_REACH;
      out.crouch = crouchNow;
      out.pitch = st.p; out.arms = clamp(st.a, 0, inp.air ? FLOWLAYER_ARMS_MAX : 1) - A.rest;
      return out;
    },
  };
}
