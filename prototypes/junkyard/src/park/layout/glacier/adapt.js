// Glacier map: the adaptation layer and the one switch for approximate objects (PLAN section 8, trimmed by the owner's
// brief to what is faithful to the real map): the ONLY adaptation is the design speed, mapped through gravity (AD1).
// Terrain, lengths, heights and angles stay 1:1; there is no launch floor, no rail pad, no tuning of ours.
//
// Both switches can be set from the environment for tests and tools (JJ_GLACIER_APPROX=0, JJ_GLACIER_SPEED_MAP=0) or on
// globalThis before the first import; defaults are on.
const env = (k) => {
  try { if (typeof process !== 'undefined' && process.env && process.env[k] !== undefined) return process.env[k]; } catch (e) { /* no process */ }
  try { if (typeof globalThis !== 'undefined' && globalThis[k] !== undefined) return String(globalThis[k]); } catch (e) { /* none */ }
  return undefined;
};
const flag = (k, d) => { const v = env(k); return v === undefined ? d : !(v === '0' || v === 'false' || v === 'off'); };

/** Our air gravity (config AIR.GRAVITY) against the real one (Unity's 9.81: the real value is not in any file we hold). */
export const GRAVITY = { OURS: 15, REAL: 9.81 };

export const ADAPT = {
  /** AD1: design speed = SPEED_FACTOR x the real speed whose ballistic landing meets the real landing; off = the real speed. */
  SPEED_MAP: flag('JJ_GLACIER_SPEED_MAP', true),
  SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL),
};

export const GLACIER = {
  /** One switch for every object that is not exact: placeholders and derived shapes. Off: only the EXACT records are built
   *  (the heightmap, the 75 exact kickers, 18 exact rails, gate poles, lift, fences, coping lines). */
  SHOW_APPROX: flag('JJ_GLACIER_APPROX', true),
  /** The real speed used where a record has no ballistic table: the 12 m/s of the plan's reference set. */
  DEFAULT_REAL_V: 12,
};

/** The design speed of a jump: the real speed whose flight meets the real landing at the smallest angle, mapped (AD1). */
export function designSpeedOf(rec) {
  const b = rec.ballistic_real_g;
  let vReal = GLACIER.DEFAULT_REAL_V, fromTable = false;
  if (b) {
    let best = Infinity;
    for (const [k, t] of Object.entries(b)) {
      if (t && typeof t.impact === 'number' && t.impact < best) { best = t.impact; vReal = +k.slice(1); fromTable = true; }
    }
  }
  return { vReal, fromTable, v: ADAPT.SPEED_MAP ? +(vReal * ADAPT.SPEED_FACTOR).toFixed(2) : vReal };
}
