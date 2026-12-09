// PEAK PARK AAA look: the spray planner (PLAN.md 2.9; owner: WP4). Pure: distance-based emitters weighted by the powder depth, plus the ring
// allocator the instanced pool uses (here so the Node test drives the same code as the game). Numbers: tables/spray.js SPRAY.
//
// Groomed snow: a few small crystals every 0.1 m (and a thin side sheet on a hard carve over 10 m/s). Powder: every 0.6 m a low trailing cloud,
// a nose wave and clumps, and when carving a plume thrown to the outside of the turn. Rock: sparks and a little grey dust. Each surface's layers
// run on their own travelled-distance accumulator and are scaled continuously by its weight (powder d, groomed 1 - d, rock), so a piste edge
// blends rather than switches. Landing: a splash scaled by the real vertical impact over 5 m/s (a quarter on groomed snow).

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A small deterministic generator kept in the planner's memory (stills and tests reproduce). */
function rng(mem) {
  let t = (mem.seed = (mem.seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const R = (mem, a, b) => a + rng(mem) * (b - a);
/** A [a, b] range, or a { slow, fast } pair of ranges lerped by speedLerp `sl`, sampled. */
function pick(mem, spec, sl) {
  if (Array.isArray(spec)) return R(mem, spec[0], spec[1]);
  const a = spec.slow[0] + (spec.fast[0] - spec.slow[0]) * sl, b = spec.slow[1] + (spec.fast[1] - spec.slow[1]) * sl;
  return R(mem, a, b);
}
/** n (fractional) scaled by weight w, rounded stochastically. */
const count = (mem, n, w) => { const f = n * w; const i = Math.floor(f); return i + (rng(mem) < f - i ? 1 : 0); };

/** The planner's memory: distance carried over per surface, the generator. */
export function createSprayMem(seed = 1) { return { seed: seed | 0, accP: 0, accG: 0, accR: 0, side: 1 }; }

/** state: { dt, x, y, z (world, board contact), vx, vy, vz (world m/s), speedReal (m/s), d (powder 0..1, through cfg.powderCurve), carve (0..1), side (+1 / -1: the
 *  outside of the turn along the board's right, world), speed (optional: the travel rate in the units of x and dt, when it differs from speedReal), hx, hz (optional world forward unit; else the velocity), rock (0..1), grounded: bool,
 *  landImpact (real vertical impact m/s on the landing frame, 0 otherwise) };
 *  mem: createSprayMem() (pass the same object each frame); cfg: tables/spray.js SPRAY.
 *  gx, gz (optional: the ground's world gradient dy/dx, dy/dz under the board; else the rise along the travel comes from vy).
 *  Appends spawns { kind, x, y, z, vx, vy, vz, size, life, age, gx, gz } to `out` (age: s already lived, so a step taken earlier this frame sits where it
 *  would be) and returns it. */
export function planSpray(state, mem, cfg, out = []) {
  if (!cfg || !mem) return out;
  if (mem.seed === undefined) Object.assign(mem, createSprayMem());
  const v = Math.max(0, state.speedReal || 0), d = cfg.powderCurve ? ss(cfg.powderCurve[0], cfg.powderCurve[1], state.d || 0) : clamp01(state.d || 0);
  const sl = clamp01((v - cfg.speedLerp[0]) / (cfg.speedLerp[1] - cfg.speedLerp[0]));
  let fx = state.hx, fz = state.hz;
  if (fx === undefined || fz === undefined) { const h = Math.hypot(state.vx || 0, state.vz || 0) || 1; fx = (state.vx || 0) / h; fz = (state.vz || 0) / h; if (!state.vx && !state.vz) { fx = 0; fz = -1; } }
  const rx = -fz, rz = fx; // world right of the board's travel
  const vx = state.vx || 0, vy = state.vy || 0, vz = state.vz || 0;
  const x0 = state.x, y0 = state.y, z0 = state.z;
  // rise: the snow's rise per metre along the travel (from the rider's own fall), so a spawn behind the board sits on the snow there, not in it
  // gx, gz: the snow's world gradient carried by each spawn (the pool keeps a sprite above that plane through its spawn point): the landing's ground
  // gradient for the splash when the caller gives it, else the rise along the travel
  let rise = 0, gx = state.gx || 0, gz = state.gz || 0;
  const push = (kind, x, y, z, pvx, pvy, pvz, size, life, age = 0) => { out.push({ kind, x, y: y + ((x - x0) * fx + (z - z0) * fz) * rise, z, vx: pvx, vy: pvy, vz: pvz, size, life, age, gx, gz }); };

  // ---- landing splash ----
  const imp = state.landImpact || 0;
  if (imp > 0) {
    const S = cfg.splash;
    if (imp > S.from) {
      const k = clamp01(imp / S.full), share = d + (1 - d) * S.groomedShare;
      const n = Math.round((S.count[0] + (S.count[1] - S.count[0]) * k) * share);
      const sp = Math.min(25, v);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + R(mem, -0.3, 0.3), clumpy = i % 3 === 2;
        const out_ = R(mem, 1.2, 2.6) * S.velMul * (0.5 + 0.5 * k), carry = sp * R(mem, 0.15, 0.4);
        const pvx = Math.cos(a) * out_ + fx * carry, pvz = Math.sin(a) * out_ + fz * carry;
        if (clumpy) push('clump', x0 + Math.cos(a) * 0.3, y0 + 0.05, z0 + Math.sin(a) * 0.3, pvx * 1.2, R(mem, 1.5, 3.5) * (0.7 + 0.6 * k), pvz * 1.2, R(mem, 0.03, 0.1), R(mem, 0.5, 1.0));
        else { const size = R(mem, 0.6, 1.0) * (0.8 + 0.4 * k); push('cloud', x0 + Math.cos(a) * 0.25, y0 + size * 0.45, z0 + Math.sin(a) * 0.25, pvx, R(mem, 0.6, 1.8) * (0.6 + 0.8 * k), pvz, size, R(mem, 0.6, 1.1)); }
      }
    } else if (d > 0.05) {
      const n = count(mem, S.soft, d);
      for (let i = 0; i < n; i++) { const a = R(mem, 0, Math.PI * 2); const size = R(mem, 0.45, 0.7); push('cloud', x0, y0 + size * 0.45, z0, Math.cos(a) * R(mem, 0.8, 2) + vx * 0.3, R(mem, 0.4, 1.0), Math.sin(a) * R(mem, 0.8, 2) + vz * 0.3, size, R(mem, 0.6, 1.0)); }
    }
  }

  if (!state.grounded || v < cfg.minSpeed) { mem.accP = Math.min(mem.accP, cfg.powder.step); mem.accG = 0; mem.accR = 0; return out; }
  const dist = (state.speed ?? v) * (state.dt || 0);
  if (state.gx !== undefined && state.gz !== undefined) rise = gx * fx + gz * fz; // the ground's own gradient (the game passes it)
  else { rise = Math.max(-1.5, Math.min(1.5, vy / Math.max(1, Math.hypot(vx, vz)))); gx = fx * rise; gz = fz * rise; } // else from the rider's fall
  const wr = ss(0.4, 0.7, state.rock || 0), wp = d * (1 - wr), wg = (1 - d) * (1 - wr);
  const carve = clamp01(state.carve || 0), side = state.side >= 0 ? 1 : -1;

  // ---- powder: every step m ----
  const P = cfg.powder;
  mem.accP += dist;
  while (mem.accP >= P.step) {
    mem.accP -= P.step;
    if (wp < 0.02) continue;
    const back = mem.accP, age = back / Math.max(state.speed ?? v, 0.1);
    const bx = x0 - fx * back, bz = z0 - fz * back; // where the board was at this step
    // (a soft sprite's centre sits half its size up: the depth test would cut a buried half with a hard line on the snow)
    // the low trailing cloud, both sides of the tail (a carve's plume takes half its share of the cloud cap)
    for (let i = 0, n = count(mem, P.cloud.n * (1 - 0.5 * carve), wp); i < n; i++) {
      const s = i % 2 ? 1 : -1, inh = pick(mem, P.cloud.inherit, sl), a = R(mem, 0, Math.PI * 2), sv = R(mem, P.cloud.vel[0], P.cloud.vel[1]);
      const size = pick(mem, P.cloud.size, sl);
      const off = P.cloud.side ?? 0.35, ov = P.cloud.out ? R(mem, P.cloud.out[0], P.cloud.out[1]) : 0.9;
      push('cloud', bx - fx * 0.45 + rx * s * off, y0 + size * 0.5, bz - fz * 0.45 + rz * s * off, vx * inh + Math.cos(a) * sv + rx * s * ov, R(mem, P.cloud.up[0], P.cloud.up[1]) + vy * inh, vz * inh + Math.sin(a) * sv + rz * s * ov,
        size, pick(mem, P.cloud.life, sl), age);
    }
    // the nose wave: pushed ahead and out of both sides of the nose
    for (let i = 0, n = count(mem, P.nose.n, wp); i < n; i++) {
      const s = rng(mem) < 0.5 ? 1 : -1, inh = pick(mem, P.nose.inherit, sl), sv = R(mem, P.nose.vel[0], P.nose.vel[1]);
      const size = pick(mem, P.nose.size, sl);
      push('nose', bx + fx * 0.6 + rx * s * 0.2, y0 + size * 0.45, bz + fz * 0.6 + rz * s * 0.2, vx * inh + rx * s * sv + fx * 0.6, R(mem, P.nose.up[0], P.nose.up[1]) + vy * inh, vz * inh + rz * s * sv + fz * 0.6, size, pick(mem, P.nose.life, sl), age);
    }
    // clumps: small solid chunks kicked up off the tail
    for (let i = 0, n = count(mem, P.clump.n, wp); i < n; i++) {
      const inh = pick(mem, P.clump.inherit, sl), a = R(mem, 0, Math.PI * 2), sv = R(mem, P.clump.vel[0], P.clump.vel[1]) * 0.5;
      push('clump', bx - fx * 0.4 + rx * R(mem, -0.2, 0.2), y0 + 0.05, bz - fz * 0.4 + rz * R(mem, -0.2, 0.2), vx * inh + Math.cos(a) * sv, R(mem, P.clump.up[0], P.clump.up[1]) + vy * inh, vz * inh + Math.sin(a) * sv,
        pick(mem, P.clump.size, sl), pick(mem, P.clump.life, sl), age);
    }
    // carving: the plume to the outside of the turn, dir (0.4 back, 0.5 up, 0.4 out), and more clumps the same way
    if (carve > 0.05) {
      for (let i = 0, n = count(mem, P.plume.n, wp * carve); i < n; i++) {
        const inh = pick(mem, P.plume.inherit, sl), sv = pick(mem, P.plume.vel, sl), j = R(mem, -0.25, 0.25);
        const dx = -fx * 0.4 + rx * side * (0.4 + j), dz = -fz * 0.4 + rz * side * (0.4 + j), dy = 0.5 + R(mem, -0.15, 0.2), n2 = Math.hypot(dx, dy, dz);
        const size = pick(mem, P.plume.size, sl);
        push('plume', bx - fx * 0.3 + rx * side * 0.3, y0 + size * 0.45, bz - fz * 0.3 + rz * side * 0.3, vx * inh + (dx / n2) * sv, (dy / n2) * sv + vy * inh, vz * inh + (dz / n2) * sv,
          size, pick(mem, P.plume.life, sl), age);
      }
      for (let i = 0, n = count(mem, P.carveClump.n, wp * carve); i < n; i++) {
        const inh = pick(mem, P.carveClump.inherit, sl), sv = R(mem, P.carveClump.vel[0], P.carveClump.vel[1]);
        push('clump', bx - fx * 0.2 + rx * side * 0.25, y0 + 0.06, bz - fz * 0.2 + rz * side * 0.25, vx * inh + rx * side * sv * 0.7 - fx * sv * 0.3, sv * R(mem, 0.5, 0.9) + vy * inh, vz * inh + rz * side * sv * 0.7 - fz * sv * 0.3,
          pick(mem, P.carveClump.size, sl), pick(mem, P.carveClump.life, sl), age);
      }
    }
  }

  // ---- groomed: every step m, crystals ramping in with speed; a hard carve adds a thin side sheet ----
  const G = cfg.groomed;
  mem.accG += dist;
  const ramp = clamp01(sl / 0.3), hard = v > G.carveFrom ? ss(0.3, 0.8, carve) : 0;
  while (mem.accG >= G.step) {
    mem.accG -= G.step;
    if (wg < 0.02) continue;
    const back = mem.accG, age = back / Math.max(state.speed ?? v, 0.1), bx = x0 - fx * back, bz = z0 - fz * back;
    for (let i = 0, n = count(mem, G.crystal.n + G.carveCrystal.n * hard, wg * ramp); i < n; i++) {
      const s = hard > 0 ? side : (rng(mem) < 0.5 ? 1 : -1), inh = pick(mem, G.crystal.inherit, sl), sv = R(mem, G.crystal.vel[0], G.crystal.vel[1]);
      push('crystal', bx - fx * 0.3 + rx * s * 0.2, y0 + 0.03, bz - fz * 0.3 + rz * s * 0.2, vx * inh + rx * s * sv, R(mem, G.crystal.up[0], G.crystal.up[1]) + vy * inh, vz * inh + rz * s * sv,
        pick(mem, G.crystal.size, sl), pick(mem, G.crystal.life, sl), age);
    }
    for (let i = 0, n = count(mem, G.sheet.n, wg * hard); i < n; i++) {
      const inh = pick(mem, G.sheet.inherit, sl), sv = R(mem, G.sheet.vel[0], G.sheet.vel[1]);
      push('sheet', bx - fx * 0.1 + rx * side * 0.22, y0 + 0.04, bz - fz * 0.1 + rz * side * 0.22, vx * inh + rx * side * sv, sv * 0.45 + vy * inh, vz * inh + rz * side * sv,
        pick(mem, G.sheet.size, sl), pick(mem, G.sheet.life, sl), age);
    }
  }

  // ---- rock: sparks and a little grey dust ----
  const K = cfg.rock;
  mem.accR += dist;
  while (mem.accR >= K.step) {
    mem.accR -= K.step;
    if (wr < 0.02) continue;
    const back = mem.accR, age = back / Math.max(state.speed ?? v, 0.1), bx = x0 - fx * back, bz = z0 - fz * back;
    for (let i = 0, n = count(mem, K.spark.n, wr); i < n; i++) {
      const sv = R(mem, K.spark.vel[0], K.spark.vel[1]);
      push('spark', bx + R(mem, -0.3, 0.3) * fx, y0 + 0.02, bz + R(mem, -0.3, 0.3) * fz, vx * 0.3 + R(mem, -0.7, 0.7), sv, vz * 0.3 + R(mem, -0.7, 0.7), pick(mem, K.spark.size, sl), pick(mem, K.spark.life, sl), age);
    }
    for (let i = 0, n = count(mem, K.dust.n, wr); i < n; i++) push('dust', bx - fx * 0.4, y0 + 0.1, bz - fz * 0.4, vx * 0.3, R(mem, 0.2, 0.6), vz * 0.3, pick(mem, K.dust.size, sl), pick(mem, K.dust.life, sl), age);
  }
  return out;
}

/** The kinds that count against the live cloud cap (the big soft sprites that make the overdraw). */
export const CLOUD_KINDS = new Set(['cloud', 'plume', 'nose', 'dust', 'puff']);

/** The pool's ring allocator: `cap` slots handed out in order (a full ring takes the oldest), at most `cloudCap` live cloud sprites (a cloud over
 *  the cap is refused), at most `spawnCap` spawns a frame. Tracks the slots written this frame as at most two contiguous ranges (the upload).
 *  alloc(kind, now, life) -> slot or -1. */
export function createSprayRing({ cap, cloudCap, spawnCap = Infinity }) {
  const death = new Float64Array(cap).fill(-Infinity), cloudDeath = new Float64Array(cloudCap).fill(-Infinity);
  const ring = { cap, head: 0, frameStart: 0, frameN: 0, stolen: 0, refused: 0, capped: 0 };
  ring.beginFrame = () => { ring.frameStart = ring.head; ring.frameN = 0; };
  ring.alloc = (kind, now, life) => {
    if (ring.frameN >= Math.min(cap, spawnCap)) { ring.capped++; return -1; }
    if (CLOUD_KINDS.has(kind)) {
      let j = -1;
      for (let i = 0; i < cloudCap; i++) if (cloudDeath[i] <= now) { j = i; break; }
      if (j < 0) { ring.refused++; return -1; }
      cloudDeath[j] = now + life;
    }
    const s = ring.head;
    if (death[s] > now) ring.stolen++;
    death[s] = now + life;
    ring.head = (s + 1) % cap;
    ring.frameN++;
    return s;
  };
  /** The slot ranges written since beginFrame: [[start, count], ...] (0, 1 or 2 ranges). */
  ring.ranges = () => {
    if (!ring.frameN) return [];
    const end = ring.frameStart + ring.frameN;
    return end <= cap ? [[ring.frameStart, ring.frameN]] : [[ring.frameStart, cap - ring.frameStart], [0, end - cap]];
  };
  ring.live = (now) => { let n = 0; for (let i = 0; i < cap; i++) if (death[i] > now) n++; return n; };
  ring.liveClouds = (now) => { let n = 0; for (let i = 0; i < cloudCap; i++) if (cloudDeath[i] > now) n++; return n; };
  return ring;
}
