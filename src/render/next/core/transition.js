// APEX DROP next — biome hand-offs: the "weather front" (WS11).
//
// The sim blends two biomes over its last ~55 m (game.getBiomeInfo().blend, 0 -> 1, then the
// biome index flips and blend restarts at 0). A plain linear cross-fade of everything over that
// span shows two skies, two far ranges and two grades fighting for a second or two. Instead, the
// renderer runs a short weather front across the blend:
//
//   blend  0 ........ swapAt - rise ........ swapAt ........ swapAt + fall ........ 1
//   front  0          (thickens)             1 (densest)     (clears)                0
//   swap   outgoing biome ............ [ swapWidth cross-fade ] ............ incoming biome
//   far    outgoing far layers fade into the haze, hidden at swapAt, incoming ones fade back out
//
// - front (0..1): fog/haze thickening. sky/ multiplies fog density, pulls fog start in, lets the
//   fog reach its maximum and climb, adds valley mist and veils the dome toward its own horizon
//   haze. lighting/ dims the sun (an overcast moment).
// - swap (0..1): the weight every per-biome parameter set uses (sky colours, fog colours, light,
//   grade, environment map). It crosses inside a narrow window centred on the densest point, so the
//   change happens behind the haze, never as a long double exposure.
// - far (id + visibility): exactly ONE far layer set (vista mesh, panorama strip) is shown at any
//   time. The outgoing one fades into the haze until it is invisible at swapAt, the ids swap there,
//   and the incoming one fades in. No frame draws two vistas.
//
// Every number is a parameter (TRANSITION_DEFAULTS, overridable per border in TRANSITION_BORDERS
// as 'from>to'), so an art pass can retune the front without touching code. The function is
// continuous across the sim's index flip: (a, b, blend 1) and (b, c, blend 0) give the same state.
// No allocation per frame.

export const TRANSITION_DEFAULTS = {
  // where the densest point sits in the sim's blend (0..1)
  swapAt: 0.5,
  // blend span over which the front thickens before swapAt / clears after it
  rise: 0.5,
  fall: 0.5,
  // width (blend units) of the parameter cross-fade centred on swapAt
  swapWidth: 0.3,
  // far layers fade into the haze over this span before swapAt, and back out after it
  farHide: 0.32,
  // --- what "dense" means at the peak (front = 1) ---
  fogDensity: 2.2, // fog density x (1 + fogDensity)
  fogStart: 0.6, // fog start x (1 - fogStart)
  fogMax: 1.0, // max fog amount moves this far toward 1
  fogClimb: 0.6, // height falloff x (1 - fogClimb): the haze climbs
  skyVeil: 0.9, // dome veil toward its horizon haze, at the horizon
  skyVeilZenith: 0.45, // ... and overhead
  skyVeilReach: 0.5, // sin(elevation) where the veil reaches its overhead value
  mist: 0.35, // extra valley-mist slice amount
  sunDip: 0.35, // sun intensity x (1 - sunDip): overcast
  vistaSink: 0, // fraction of the vista's diorama sink used while hidden (0 = fade only)
};

/** Per-border overrides, keyed 'from>to' (e.g. 'chasm>sunset'): partial TRANSITION_DEFAULTS. */
export const TRANSITION_BORDERS = {};

const _resolved = new Map();
function paramsFor(a, b) {
  const key = a + '>' + b;
  let p = _resolved.get(key);
  if (!p) {
    p = { ...TRANSITION_DEFAULTS, ...(TRANSITION_BORDERS[key] || {}) };
    _resolved.set(key, p);
  }
  return p;
}

/** Forget cached per-border params (after editing TRANSITION_DEFAULTS / _BORDERS at runtime). */
export function retuneTransitions() {
  _resolved.clear();
}

const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => {
  const t = sat(x);
  return t * t * (3 - 2 * t);
};

export function makeTransition() {
  return { a: '', b: '', t: 0, front: 0, swap: 0, farId: '', farVis: 1, params: TRANSITION_DEFAULTS };
}

/**
 * Fill out from a sim biomeInfo ({ biome, nextBiome, blend }). Returns out.
 * out: { a, b, t, front, swap, farId, farVis, params }
 */
export function computeTransition(info, out = makeTransition()) {
  const a = info.biome.id;
  const b = info.nextBiome.id;
  const t = sat(info.blend || 0);
  const P = paramsFor(a, b);
  out.a = a;
  out.b = b;
  out.t = t;
  out.params = P;
  if (t <= 0 || a === b) {
    out.front = 0;
    out.swap = 0;
    out.farId = a;
    out.farVis = 1;
    return out;
  }
  const c = P.swapAt;
  out.front = t <= c ? smooth((t - (c - P.rise)) / Math.max(1e-4, P.rise)) : 1 - smooth((t - c) / Math.max(1e-4, P.fall));
  out.swap = smooth((t - (c - P.swapWidth * 0.5)) / Math.max(1e-4, P.swapWidth));
  if (t < c) {
    out.farId = a;
    out.farVis = 1 - smooth((t - (c - P.farHide)) / Math.max(1e-4, P.farHide));
  } else {
    out.farId = b;
    out.farVis = smooth((t - c) / Math.max(1e-4, P.farHide));
  }
  return out;
}
