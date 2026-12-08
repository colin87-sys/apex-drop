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
  // zone themes Z3a (FABLE-ZONE-THEMES-PLAN 2.2): natural features, snow shaped as snow (skin 'natural': a soft
  // shoulder, no paint, no flags, a wand at the lip). Numbers ridden in the plan's prototype on the Backcountry face.
  WINDLIP: { L: 6, W: 8, H: 1.2, lip: 8, skin: 'natural' }, // a wind lip: 1.5 s at 71 km/h
  DROP: { L: 4, W: 8, H: 1.0, lip: 2, skin: 'natural' }, // a rock drop (a rock under its back face): 1.2 s
  PILLOW: { L: 5, W: 7, H: 1.4, lip: 4, skin: 'natural' }, // a pillow: 1.57 s on a 29 degree face; one per row
  CORNICE: { L: 10, W: 14, H: 2.6, lip: 6, skin: 'natural' }, // a cornice: 1.4 s, 23 m
  SHELF: { L: 24, W: 14, H: 3.0, lip: 3, skin: 'natural' }, // a cliff drop (The Shelf, with rock horns): 1.57 s at 63 km/h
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
  // zone themes Z3a: the wood slides (render/props/mainline.js draws them as wood)
  log: { shape: 'pipe', d: 0.45, material: 'log' }, // a fallen log (A-076)
  fence: { shape: 'ledge', d: 0.2, material: 'fence' }, // a snow fence's top rail (B-032)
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

/** A bonk target in the air just past a kicker's lip (`via`, the kicker): a lamp, a panel, a hoop (drawn as a bell) or a bell. */
export function bonk(id, beat, kind, x, z, via, o = {}) {
  return { via, group: via, id, name: { lamp: 'Hazard lamp', panel: 'Bonk panel', hoop: 'Hoop', bell: 'Bell' }[kind], kind, at: [x, z], height: 3.6, r: kind === 'panel' ? 0.6 : 0.4, alt: true, beat, ...o };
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

/** Cluster limits (FABLE-FEATURE-PLAN 3.1). */
export const CLUSTER_LIMITS = { MIN: 2, MAX: 5, MIN_W: 4, MAX_STEP: 4, MAX_ROT: 20 };
const SLOT_NAMES = { 2: ['left', 'right'], 3: ['left', 'centre', 'right'], 4: ['left', 'centre left', 'centre right', 'right'], 5: ['left', 'centre left', 'centre', 'centre right', 'right'] };

/**
 * A kicker cluster (FABLE-FEATURE-PLAN 3.1; catalogue A-061 to A-065 the quad row, A-045 the tri-hip, C-082 the plaza
 * wedges, D-019 the stepped wedges, F-004/F-005 the pair, F-038 to F-042 the array): 2 to 5 kickers side by side that
 * touch, each with its own height, length and lip angle. `x` is the px of the cluster's centre at the lip row `z`;
 * `members` run left to right (toward +px):
 *   { id, W, H, L, lip, dz, rot, deck, v, alt, land, name, size, ... }
 * `size` (a KICKER_SIZE key) fills any of W, H, L, lip, deck not given. `dz` moves a member's lip down the hill (an
 * echelon). `rot` is allowed on the two outer members only (a tri-hip or a fan): a turned member pivots about its
 * inner lip corner, so the seam stays closed at the lip and the feet overlap where both are near zero height.
 * The left edge is snapped to a whole metre, so with whole-metre widths every seam lies on the snow's 1 m grid.
 * Each member is a normal KICKERS entry plus `cluster` (the id), `group` (the id: one footprint group, which
 * overrides a line kicker's own), `slot`, `of`, `seamL`, `seamR` (the sides that join a neighbour) and `e0`, `e1`
 * (its edges across at the lip row). Members default to `alt: true`; a member on a line passes `alt: false`.
 * `o` is merged into every member.
 */
export function cluster(id, beat, name, x, z, members, o = {}) {
  const C = CLUSTER_LIMITS, n = members.length, DEG = Math.PI / 180;
  const fail = (why) => { throw new Error(`cluster ${id}: ${why}`); };
  if (n < C.MIN || n > C.MAX) fail(`${n} members (${C.MIN} to ${C.MAX})`);
  const ms = members.map((m) => {
    const base = m.size ? KICKER_SIZE[m.size] : {};
    const { size, ...rest } = m;
    return { ...base, ...(size ? { size } : {}), ...rest };
  });
  ms.forEach((m, i) => {
    if (!m.id) fail(`member ${i} has no id`);
    for (const k of ['W', 'H', 'L', 'lip']) if (!(m[k] > 0)) fail(`${m.id}: no ${k}`);
    if (m.W < C.MIN_W) fail(`${m.id}: W ${m.W} under ${C.MIN_W}`);
    if (m.rot && i !== 0 && i !== n - 1) fail(`${m.id}: only an outer member may be turned`);
    if (Math.abs(m.rot || 0) > C.MAX_ROT) fail(`${m.id}: rot ${m.rot} over ${C.MAX_ROT}`);
    if (i > 0) {
      const a = ms[i - 1], tall = a.H > m.H ? a : m;
      if (Math.abs(a.H - m.H) > C.MAX_STEP && !tall.deck && !tall.gov) fail(`${a.id} | ${m.id}: height step ${Math.abs(a.H - m.H)} m over ${C.MAX_STEP}`);
    }
  });
  const total = ms.reduce((s, m) => s + m.W, 0);
  let e = Math.round(x - total / 2);
  return ms.map((m, i) => {
    const e0 = e, e1 = e + m.W; e = e1;
    const zl = z + (m.dz || 0);
    let c = [(e0 + e1) / 2, zl];
    if (m.rot) {
      const r = m.rot * DEG, hw = m.W / 2;
      c = i === 0 ? [e1 - hw * Math.cos(r), zl + hw * Math.sin(r)] : [e0 + hw * Math.cos(r), zl - hw * Math.sin(r)];
    }
    const { dz, ...rest } = m;
    return {
      name: `${name}, ${SLOT_NAMES[n][i]}`, alt: true, beat, ...o, ...rest, c,
      cluster: id, group: id, slot: i, of: n, seamL: i > 0, seamR: i < n - 1, e0, e1,
    };
  });
}
