// Real maps (Glacier, 540 INDY): the shared pieces of the adaptation layer. The ONLY adaptation is the design speed, mapped through gravity (AD1);
// terrain, lengths, heights and angles stay 1:1. Switches can be set from the environment for tests and tools (e.g. JJ_GLACIER_SPEED_MAP=0) or on
// globalThis before the first import.
export const env = (k) => {
  try { if (typeof process !== 'undefined' && process.env && process.env[k] !== undefined) return process.env[k]; } catch (e) { /* no process */ }
  try { if (typeof globalThis !== 'undefined' && globalThis[k] !== undefined) return String(globalThis[k]); } catch (e) { /* none */ }
  return undefined;
};
export const flag = (k, d) => { const v = env(k); return v === undefined ? d : !(v === '0' || v === 'false' || v === 'off'); };

/** Our air gravity (config AIR.GRAVITY) against the real one (PhysicsManager gravity -10: the spec's physics block). */
export const GRAVITY = { OURS: 15, REAL: 10 };

/** The design speed of a jump: the real speed whose flight meets the real landing at the smallest angle, mapped (AD1).
 *  adapt = { SPEED_MAP, SPEED_FACTOR }, defaultRealV = the real speed used where a record has no ballistic table. */
export function designSpeedOf(rec, adapt, defaultRealV = 12) {
  const b = rec.ballistic_real_g;
  let vReal = defaultRealV, fromTable = false;
  if (b) {
    let best = Infinity;
    if (Array.isArray(b)) { // 540 INDY: a list of { v, impact, ... } rows
      for (const t of b) if (t && typeof t.impact_angle_deg === 'number' && t.impact_angle_deg < best) { best = t.impact_angle_deg; vReal = t.v; fromTable = true; }
    } else {
      for (const [k, t] of Object.entries(b)) {
        if (t && typeof t.impact === 'number' && t.impact < best) { best = t.impact; vReal = +k.slice(1); fromTable = true; }
      }
    }
  }
  return { vReal, fromTable, v: adapt.SPEED_MAP ? +(vReal * adapt.SPEED_FACTOR).toFixed(2) : vReal };
}

/** Is a map point inside the band of `keys` ({ pz, left, right }, linear between the keys)? */
export function insideBand(keys, px, pz) {
  const k = keys;
  if (pz < k.pz[0] || pz > k.pz[k.pz.length - 1]) return false;
  let i = 0;
  while (i + 2 < k.pz.length && pz > k.pz[i + 1]) i++;
  const t = (pz - k.pz[i]) / (k.pz[i + 1] - k.pz[i]);
  return px >= k.left[i] + (k.left[i + 1] - k.left[i]) * t && px <= k.right[i] + (k.right[i + 1] - k.right[i]) * t;
}
