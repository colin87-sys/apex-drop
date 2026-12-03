// Dense park: the builders for the alternative features beside each beat of the lines (docs-plan/V2-CHANGES.md,
// "Dense park"). The owner: "it's literally just one line per path". In the video every narrated feature stands in a
// field of others: kickers of three sizes side by side, a hip, a table, rails and boxes of different kinds, a wall.
// Each zone file lists its field with these helpers; every feature they make carries `alt: true` and its `beat`
// (the line feature it stands beside), so the tests, the counts and the line magnet can tell it from the line's own.
//
// Pure data, no three.js. Conventions as in garden.js and the zone files: px across (positive right facing
// downhill), pz down the hill; a kicker's `c` is the centre of its lip, L along the hill, W across, H above the
// base snow; `rot` turns a shape about its centre (degrees, positive toward +px: a hip that throws the rider right).

/** Kicker sizes. On a face the face is the landing; on a bench a kicker stands at the bench's lower end. */
export const KICKER_SIZE = {
  S: { L: 5, W: 5, H: 1.0, lip: 18 }, // a pop jump: 0.6 to 0.9 s
  M: { L: 7, W: 6, H: 1.8, lip: 22 }, // 1 to 1.4 s
  L: { L: 10, W: 8, H: 2.8, lip: 26 }, // 1.5 to 2 s
  XL: { L: 14, W: 10, H: 4.0, lip: 28 }, // 2 s and more on a face
  TABLE: { L: 9, W: 8, H: 2.2, lip: 22, deck: 6 }, // a flat deck you can butter or clear
  WEDGE: { L: 4, W: 10, H: 0.6, lip: 12 }, // a wide roll-over lip: a step-down or a drop
};

/** An alternative kicker. `size` is a KICKER_SIZE key; `o` overrides (rot for a hip, a name, a landing zone, and
 *  `alt: false` for one the dense park put on a line: FABLE-REVIEW 3.2). */
export function kick(id, beat, name, x, z, size, o = {}) {
  return { id, name, c: [x, z], ...KICKER_SIZE[size], size, alt: true, beat, ...o };
}

// Rail colours already in the palette (render/props/mainline.js RAIL_COLOUR)
const RAIL_KIND = {
  round: { shape: 'round', d: 0.06 },
  thin: { shape: 'round', d: 0.045 },
  flat: { shape: 'flat' },
  ledge: { shape: 'ledge', d: 0.4 },
  pipe: { shape: 'pipe', d: 0.45, material: 'steel' },
  tank: { shape: 'pipe', d: 0.9, material: 'teal' },
};

/** A rail's length across the ground, from point to point (how the plan tables give a rail's length). */
const planLength = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/**
 * An alternative rail. `kind` a RAIL_KIND key; `pts` [[px, pz, h above the snow]...]: two points for a straight
 * (flat-down when h is the same at both ends, a down rail when it falls), three for a kink or a rainbow.
 * Every rail here is a street rail (GRIND.STREET_FRICTION) on the ground, so speed on it stays sensible.
 */
export function rail(id, beat, name, kind, colour, pts, o = {}) {
  return { id, name, ...RAIL_KIND[kind], colour, ref: 'ground', street: true, pts, len: planLength(pts), alt: true, beat, ...o };
}

/** A funbox: a flat-topped box with a ramp up and a ramp down, and a flat bar along its top. Returns its parts. */
export function funbox(id, beat, x, z, { len = 6, W = 3, H = 0.9, colour = 'orange' } = {}) {
  const z0 = z - len / 2, z1 = z + len / 2;
  return {
    BOXES: [{ id, name: 'Funbox', kind: 'funbox', c: [x, z], sx: W, sz: len, H, alt: true, beat }],
    RAMPS: [
      { id: `${id}u`, name: 'Funbox ramp up', px: x, pz0: z0 - 3, pz1: z0, W, h0: 0, h1: `box:${id}`, part: id, group: id },
      { id: `${id}d`, name: 'Funbox ramp down', px: x, pz0: z1, pz1: z1 + 3, W, h0: `box:${id}`, h1: 0, part: id, group: id },
    ],
    RAILS: [{ id: `${id}b`, name: 'Funbox bar', shape: 'flat', colour, ref: `roof:${id}`, group: id, pts: [[x, z0 + 0.5, 0.4], [x, z1 - 0.5, 0.4]], len: len - 1, alt: true, beat }],
  };
}

/** A bank or quarter: `side` 1 rises toward +px. A bank (`run`) redirects; a quarter (R) launches. */
export function wall(id, beat, name, lipPx, side, pz0, pz1, o = {}) {
  return { id, name, lipPx, side, pz0, pz1, H: 3.0, R: 3.4, alt: true, beat, ...o };
}

/** A bonk target in the air just past a kicker's lip (`via`, the kicker): a lamp, a panel or a hoop. */
export function bonk(id, beat, kind, x, z, via, o = {}) {
  return { via, group: via, id, name: { lamp: 'Hazard lamp', panel: 'Bonk panel', hoop: 'Hoop' }[kind], kind, at: [x, z], height: 3.6, r: kind === 'panel' ? 0.6 : 0.4, alt: true, beat, ...o };
}

/** A spine: a crest across the fall line, ridden over (pz0 to pz1 with its peak at pzPeak). */
export function spine(id, beat, x, z, { W = 8, H = 1.6, len = 8 } = {}) {
  return { id, name: 'Spine', px: x, W, pz0: z - len / 2, pzPeak: z, pz1: z + len / 2, H, alt: true, beat };
}

/** A landing mound or table top behind a kicker (step-up or tabletop landing). */
export function mound(id, beat, x, pz0, pz1, { W = 9, peak = 1.4, peakAt = 0.15 } = {}) {
  return { id, name: 'Landing mound', px: x, pz0, pz1, W, peak, peakPz: pz0 + (pz1 - pz0) * peakAt, alt: true, beat };
}

/** Merge the part lists of several helpers' results (funbox returns lists) into one { KEY: [...] } map. */
export function collect(...parts) {
  const out = {};
  for (const p of parts.flat()) {
    if (!p) continue;
    for (const [k, v] of Object.entries(p)) (out[k] ||= []).push(...v);
  }
  return out;
}
