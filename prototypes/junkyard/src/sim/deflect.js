// The object collision law (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 2.1 and 2.2, stage C1). Pure:
// no three.js, no park, no allocation per call. Nothing calls it yet; the ground (C3) and the air (C4) will.
//
// At a contact, with the rider's velocity V (speed v, unit direction d) and the unit contact normal n (from the
// object toward the rider; horizontal on the snow, 3D in the air):
//
//   c   = -dot(d, n)              cos of the impact angle; c <= 0 means leaving: push out only
//   th  = acos(c)                 0 = dead-on, 90 = parallel
//   vn  = v * c                   speed into the surface
//   vt  = v * sin(th)             speed along it
//   J   = (1 + e) * S * vn        the normal impulse
//   vn' = vn - J                  negative = bouncing out
//   vt' = max(0, vt - f * J)      friction takes tangential speed in proportion to the impulse
//   I   = S * vn                  impact speed: picks the severity
//
// An ordinary impact with restitution e and Coulomb friction f. S is how much of the hit a thin object can take:
// a POLE (S 0.25) never reflects the rider, it only nudges and slows. The friction term makes a graze cheap and a
// square hit expensive without a rule per angle.
//
//   deflect(vx, vy, vz, nx, ny, nz, cls, opts?, out?)  -> out: { vx, vy, vz, speed, kept, turned, th, I, sev, leaving }
//   severity(I, turned, ground)                         -> 'none' | 'clip' | 'bump' | 'smack' | 'knockback'
//   knockOf(vOut, out?)                                 -> out: { vb, T, dist } (the knock state on the snow)
//   thickOf(width)                                      -> 'pole' | 'trunk' | 'wall' (by the footprint across)
import { DEFLECT } from '../config.js';

const DEG = 180 / Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** The law's class for a footprint `width` m across the travel: POLE up to 0.5 m, TRUNK to 1.5 m, WALL above. */
export function thickOf(width) {
  return width <= DEFLECT.POLE_MAX ? 'pole' : width <= DEFLECT.TRUNK_MAX ? 'trunk' : 'wall';
}

/** The law's numbers for a class (`wall`, `net`, `trunk`, `pole`), on the snow or in the air. */
export function lawOf(cls, air = false) {
  const k = DEFLECT.CLASS[cls] || DEFLECT.CLASS.wall;
  return air && k.air ? DEFLECT.AIR : k;
}

/**
 * The severity of a hit (plan 2.2): impact speed `I` m/s and travel turned `turned` degrees. Under CLIP_MAX a CLIP,
 * under BUMP_MAX a BUMP; harder, a KNOCKBACK when the travel turns KNOCK_TURN degrees or more on the snow, else a
 * SMACK (in the air a dead-on hit is a SMACK too). Slow is safe: under BUMP_MAX nothing is worse than a BUMP.
 */
export function severity(I, turned, ground = true) {
  if (!(I > 0)) return 'none';
  if (I < DEFLECT.CLIP_MAX) return 'clip';
  if (I < DEFLECT.BUMP_MAX) return 'bump';
  return ground && turned >= DEFLECT.KNOCK_TURN ? 'knockback' : 'smack';
}

const SCRATCH = { vx: 0, vy: 0, vz: 0, speed: 0, kept: 1, turned: 0, th: 90, I: 0, sev: 'none', leaving: true };

/**
 * The response to one contact. `cls` is the law's class ('wall', 'net', 'trunk', 'pole'); `opts`:
 *   air      in the air (the AIR numbers for walls and trunks; never a KNOCKBACK)
 *   away     the thumb steers away from the object at contact: the angle is read AWAY_BONUS degrees more glancing
 * The result is written into `out` (a module scratch object by default: copy what you keep) and returned.
 * The outgoing speed never exceeds the incoming one, and against a WALL or TRUNK it never points into the surface.
 */
export function deflect(vx, vy, vz, nx, ny, nz, cls, opts = null, out = SCRATCH) {
  const air = !!(opts && opts.air), away = !!(opts && opts.away);
  const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
  const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
  out.vx = vx; out.vy = vy; out.vz = vz; out.speed = v; out.kept = 1; out.turned = 0; out.I = 0; out.sev = 'none';
  out.th = 90; out.leaving = true;
  if (!(v > 1e-6) || !(nl > 1e-9)) return out;
  nx /= nl; ny /= nl; nz /= nl;
  // into the surface: the part of V against n
  const vin = -(vx * nx + vy * ny + vz * nz);
  if (!(vin > 1e-9)) { out.th = Math.acos(clamp(vin / v, -1, 1)) * DEG; return out; } // leaving or parallel: push out only
  // the tangential part of V and its length
  let tx = vx + vin * nx, ty = vy + vin * ny, tz = vz + vin * nz;
  const vtRaw = Math.sqrt(tx * tx + ty * ty + tz * tz);
  // the thumb steering away reads the angle AWAY_BONUS degrees more glancing (never past parallel)
  let th = Math.acos(clamp(vin / v, -1, 1));
  if (away) th = Math.min(Math.PI / 2, th + DEFLECT.AWAY_BONUS / DEG);
  const vn = v * Math.cos(th), vt = v * Math.sin(th);
  const k = lawOf(cls, air);
  const J = (1 + k.e) * k.S * vn;
  const vn2 = vn - J; // negative: bouncing out
  const vt2 = Math.max(0, vt - k.f * J);
  // the tangent direction: V's own, or (dead-on) none
  if (vtRaw > 1e-9) { tx /= vtRaw; ty /= vtRaw; tz /= vtRaw; } else { tx = ty = tz = 0; }
  out.vx = tx * vt2 - nx * vn2;
  out.vy = ty * vt2 - ny * vn2;
  out.vz = tz * vt2 - nz * vn2;
  const v2 = Math.sqrt(vn2 * vn2 + vt2 * vt2);
  out.speed = v2;
  out.kept = v2 / v;
  // the travel turned: between V and the outgoing velocity (180 when it comes straight back, 0 when stopped dead)
  out.turned = v2 > 1e-9 ? Math.acos(clamp((vx * out.vx + vy * out.vy + vz * out.vz) / (v * v2), -1, 1)) * DEG : 0;
  out.th = th * DEG;
  out.I = k.S * vn;
  out.leaving = false;
  out.sev = severity(out.I, out.turned, !air);
  return out;
}

const KNOCK = { vb: 0, T: 0, dist: 0 };
/**
 * The knock state on the snow (plan 2.2): back speed vb = clamp(vOut, KNOCK_MIN, KNOCK_MAX) decaying with time
 * constant KNOCK_TAU, for T = KNOCK_T0 + KNOCK_T1 * (vb - KNOCK_MIN) / (KNOCK_MAX - KNOCK_MIN) s, sliding `dist` m.
 */
export function knockOf(vOut, out = KNOCK) {
  const K = DEFLECT;
  const vb = clamp(vOut, K.KNOCK_MIN, K.KNOCK_MAX);
  const T = K.KNOCK_T0 + K.KNOCK_T1 * (vb - K.KNOCK_MIN) / (K.KNOCK_MAX - K.KNOCK_MIN);
  out.vb = vb;
  out.T = T;
  out.dist = vb * K.KNOCK_TAU * (1 - Math.exp(-T / K.KNOCK_TAU));
  return out;
}

/** The off-centre angle at a round object: hitting it `b` m off its axis gives sin(th) = b / (radius + rider). */
export function roundAngle(b, radius, rider = DEFLECT.RIDER_R) {
  return Math.asin(clamp(Math.abs(b) / (radius + rider), 0, 1)) * DEG;
}

/** A free graze (plan 4): a contact shallower than GRAZE_DEPTH m at GRAZE_ANGLE degrees or more is ignored. */
export const freeGraze = (depth, thDeg) => depth < DEFLECT.GRAZE_DEPTH && thDeg >= DEFLECT.GRAZE_ANGLE;
