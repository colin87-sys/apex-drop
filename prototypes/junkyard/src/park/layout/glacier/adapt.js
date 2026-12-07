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

/** Our air gravity (config AIR.GRAVITY) against the real one (PhysicsManager gravity -10: feature_spec.json physics). */
export const GRAVITY = { OURS: 15, REAL: 10 };

export const ADAPT = {
  /** AD1: design speed = SPEED_FACTOR x the real speed whose ballistic landing meets the real landing; off = the real speed. */
  SPEED_MAP: flag('JJ_GLACIER_SPEED_MAP', true),
  SPEED_FACTOR: Math.sqrt(GRAVITY.OURS / GRAVITY.REAL),
};

// the band of PLAN 3.4 (D3: starts at pz -130, the left bound on the same straight line): left px -522.7 at pz -130 (-531.4 at pz -100), straight to -740 at pz 615.3, -740 to pz 1660.6, straight to -466.4 at pz 1740; right +340
export const LIMIT_KEYS = { pz: [-130, 615.3, 1660.6, 1740], left: [-522.7, -740, -740, -466.4], right: [340, 340, 340, 340] };
/** Is a map point inside the band (linear between the keys)? */
export function insideBand(px, pz) {
  const k = LIMIT_KEYS;
  if (pz < k.pz[0] || pz > k.pz[k.pz.length - 1]) return false;
  let i = 0;
  while (i + 2 < k.pz.length && pz > k.pz[i + 1]) i++;
  const t = (pz - k.pz[i]) / (k.pz[i + 1] - k.pz[i]);
  return px >= k.left[i] + (k.left[i + 1] - k.left[i]) * t && px <= k.right[i] + (k.right[i + 1] - k.right[i]) * t;
}

export const GLACIER = {
  /** One switch for every object that is not exact: placeholders and derived shapes. Off: only the EXACT records are built
   *  (the heightmap, the 75 exact kickers, 18 exact rails, gate poles, lift, fences, coping lines). */
  SHOW_APPROX: flag('JJ_GLACIER_APPROX', true),
  /** The real speed used where a record has no ballistic table: the 12 m/s of the plan's reference set. */
  DEFAULT_REAL_V: 12,
  /** The PLAY LAYER (layout/glacier/play.js): assists on top of the faithful geometry (hop-on reach, rail lock windows, magnets, the perimeter guide). One switch;
   *  off (JJ_GLACIER_PLAY=0) is the first pass exactly. Never touches a feature, the terrain or a collider. */
  PLAY_ASSIST: flag('JJ_GLACIER_PLAY', true),
  /** D19: the predictive, smooth capture inside the play layer (sim/approachPredict.js; PLAY.predict). Off (JJ_GLACIER_PREDICT=0, or the play layer off) is the D18 layer exactly. */
  PLAY_PREDICT: flag('JJ_GLACIER_PREDICT', true),
  /** Backcountry flow (PLAN backcountry-flow S1): the playable region opens to the south shelf and bowl of the video, and line V exists. Off (JJ_GLACIER_BC=0) is the old region and no line V. */
  BACKCOUNTRY: flag('JJ_GLACIER_BC', true),
  /** S4: the natural hits, the natural pop and the faster backcountry snow (play.js PLAY.natural). Off (JJ_GLACIER_NAT=0, or JJ_GLACIER_BC=0): the S1 backcountry exactly (the region and line V stay). */
  NATURAL: flag('JJ_GLACIER_NAT', true),
  /** S5: the invented tree glade of the backcountry (layout/glacier/glade.js, at most 260 trees). Off (JJ_GLACIER_BC_TREES=0, or JJ_GLACIER_BC=0): no trees there. */
  BC_TREES: flag('JJ_GLACIER_BC_TREES', true),
  /** S7 dense: the invented backcountry snow shapes (data/stamps.real.js, layout/glacier/stamps.js: wind lips, pillow stacks, ledges, whoops, side hits as height patches, each a natural hit). Needs the natural layer. Off (JJ_GLACIER_BC_STAMPS=0, or JJ_GLACIER_NAT=0 / JJ_GLACIER_BC=0): the real terrain only. */
  BC_STAMPS: flag('JJ_GLACIER_BC_STAMPS', true),
  /** S6: the run-in governor no longer brakes a fast rider at a jump (play.js PLAY.gov). Off (JJ_GLACIER_GOV=0): the engine's governor. */
  GOV: flag('JJ_GLACIER_GOV', true),
  /** S2c: the capture rule (play.js PLAY.capture: automatic reach 1.5 m, tap 2.5 m, never beyond 3.0 / 4.5 m). Off (JJ_GLACIER_CAPTURE=0): the D17 to D19 windows as before (A/B for the audit). */
  CAPTURE: flag('JJ_GLACIER_CAPTURE', true),
  /** The snowmobile (S3): the tow button, the sim and the sled. Off (JJ_GLACIER_SLED=0): no `PARAMS.sled`, no button. */
  SLED: flag('JJ_GLACIER_SLED', true),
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
