// Zone identity cards (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, section 5). Pure data: no three.js, no
// imports. A zone says what the place is (its prop kit, lip skin, terrain, snow grade, fog, sound bed and name card);
// a lane (themes.js) says which verb pays. Read by src/park/zones.js (zoneAt, zoneBlend, skinOf), src/park/scatter.js
// (the tree and rock islands), tests/zoneIdentity.test.mjs (the ratchet) and tools/zone-report.mjs.
//
// One entry per name in mountain.js ZONES, keyed by that name. Fields:
//   key, name      a short id and the ZONES name
//   theme, sub     the place in two words, and the name card's sub-line
//   icon           the name card's icon (render/zoneLook.js, stage Z2)
//   mix            target share of placed features by skin class, [lo, hi] each: natural (snow shaped as snow, wood),
//                  builtSnow (park-skin kickers, tables, quarters, banks), steel (rails, boxes, stairs, bonks)
//   skin           the zone's lip skin (SKINS). Data only until a layout stage marks its features: a kicker is drawn
//                  and shaped by its own `skin` field (skinOf), so the park is unchanged until Z3b and Z4 set them
//   grade          snow shadow and away colours, FogExp2 density, flurry rate (0 to 1): every field always present
//   kit            trees (kinds), rocks, minTreesPerHa and minRocks (the ratchet's floors once its row says so),
//                  buildings
//   audio          the sound bed preset and its gain (the lane plan's L4 slot; the lane moves it by 3 dB)
//   islands        tree and rock islands for the seeded scatter (scatter.js): { id, box: [px0, px1, pz0, pz1],
//                  trees, kind ('fir' | 'birch' | 'mixed'), rocks, clear: [[px0, px1, pz0, pz1], ...],
//                  bands: [{ pz, w }] (rock bands, render only), flank: true (outside the edges: no colliders) }
//
// The mix targets, colours and fog values are the plan's first proposal; stage Z4 tunes the bands against
// tools/zone-report.mjs. Colours and fog stay close to today's so a far zone drawn in the rider's grade does not show.

/** Today's grade (config.js PALETTE.snowShadow, snowAway, LIGHT.FOG_DENSITY), for zones the plan leaves as they are. */
export const DEFAULT_GRADE = Object.freeze({ snowShadow: '#93A9E6', snowAway: '#B4C3EC', fog: 0.0014, flurry: 0 });
const grade = (g = {}) => ({ ...DEFAULT_GRADE, ...g });

/** Lip skins. paint: the lane-colour lip and edge lines (render/props/mainline.js kickerMarks); flags: lip flags on
 * a lip of 2.5 m or more; sideFall: how far (m) a kicker's outer edges fall away (terrain.js makeKicker; null keeps
 * today's); marker: what marks a lip that has no paint. */
export const SKINS = {
  natural: { paint: false, flags: false, sideFall: 2.0, marker: 'wand' },
  park: { paint: true, flags: true, sideFall: null, marker: null },
  street: { paint: true, flags: true, sideFall: null, marker: null },
  event: { paint: true, flags: true, sideFall: null, marker: null },
  junk: { paint: true, flags: true, sideFall: null, marker: null },
};

const mixOf = (n, b, s, slack = 0.15) => {
  const band = (v) => [Math.max(0, +(v - slack).toFixed(2)), Math.min(1, +(v + slack).toFixed(2))];
  return { natural: band(n), builtSnow: band(b), steel: band(s) };
};

export const ZONE_IDENTITY = {
  'WINDLIP RIDGE': {
    key: 'windlip', theme: 'the summit', sub: 'the top of everything', icon: 'peak',
    mix: mixOf(0.7, 0.2, 0.1), skin: 'natural',
    grade: grade({ snowShadow: '#9DB4F0', fog: 0.0010 }),
    kit: { trees: ['birch'], rocks: true, minTreesPerHa: 0, minRocks: 0, buildings: [] },
    audio: { bed: 'summitWind', gain: 0.5 },
    islands: [],
  },
  'THREE SISTERS': {
    key: 'sisters', theme: 'big air over the works road', sub: 'three gaps, one fall line', icon: 'gap',
    mix: mixOf(0.1, 0.8, 0.1), skin: 'park',
    grade: grade(),
    kit: { trees: ['fir'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: ['cabin', 'chalet'] },
    audio: { bed: 'diesel', gain: 0.4 },
    islands: [],
  },
  'THE FLUME': {
    key: 'flume', theme: 'the cut', sub: 'down the gully', icon: 'gully',
    mix: mixOf(0.2, 0.6, 0.2), skin: 'park',
    grade: grade({ snowShadow: '#98A9DC' }),
    kit: { trees: ['fir'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: ['hut'] },
    audio: { bed: 'machineHum', gain: 0.4 },
    islands: [],
  },
  BACKCOUNTRY: {
    key: 'backcountry', theme: 'out of bounds', sub: 'drops, trees, pow', icon: 'fir',
    mix: { natural: [0.6, 1], builtSnow: [0, 0.25], steel: [0, 0.2] }, skin: 'natural',
    grade: grade({ snowShadow: '#8AA2E6', snowAway: '#AEBFEA', fog: 0.0018, flurry: 0.5 }),
    kit: { trees: ['fir', 'birch'], rocks: true, minTreesPerHa: 30, minRocks: 12, buildings: ['cabin'] },
    audio: { bed: 'pines', gain: 0.5 },
    // plan 3.2, "Trees and rocks". The tree-safe places of the zone: the spur column (a forest wall between the
    // Sisters and the Backcountry, with the crest kept clear for the Spine and a saddle for lane switches), the top
    // right, the two bottom corners and the flank beyond the right edge.
    islands: [
      { id: 'BC-SPUR', box: [60, 76, 200, 470], trees: 46, kind: 'fir', rocks: 2, clear: [[54, 63, 200, 470], [58, 76, 284, 302]] },
      // round 2 N4 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.2): the Glade's forest stands on its own line (`line`
      // lifts that line's 8 m keep-out, `corridor` holds a 4.5 m lane instead; `clear` keeps the Fallen log's
      // apron, and the strip px 70 to 82 above pz 222 where WRB8 and WRM4 land and the Spur drifts are approached;
      // 60 trees, the plan's 70, for the same approaches: ridden, 31 within 10 m of the line), and the Gut's on the
      // gully's rims (the gully's own keep-out; `clear` keeps the Snow fence BCC3's run-in)
      { id: 'BC-GLADE', box: [70, 108, 164, 300], trees: 60, kind: 'fir', rocks: 2, line: 'glade', clear: [[70, 82, 164, 222], [82, 96, 280, 300]], corridor: { half: 4.5, pts: [[92, 146], [94, 170], [90, 192], [99, 214], [89, 234], [86, 244], [91, 253], [96, 262], [90, 276], [90, 284], [86, 297], [84, 316]] } },
      { id: 'BC-GUT', box: [120, 156, 228, 384], trees: 30, kind: 'fir', rocks: 6, clear: [[144, 156, 340, 384]] },
      { id: 'BC-TOP', box: [126, 160, 158, 176], trees: 8, kind: 'birch', rocks: 0 },
      { id: 'BC-LOW-L', box: [78, 94, 414, 478], trees: 10, kind: 'fir', rocks: 3 },
      { id: 'BC-LOW-R', box: [154, 166, 410, 478], trees: 8, kind: 'fir', rocks: 3 },
      { id: 'BC-FLANK', box: [172, 230, 156, 480], trees: 58, kind: 'fir', rocks: 0, flank: true,
        bands: [{ pz: 230, w: 12 }, { pz: 300, w: 20 }, { pz: 360, w: 14 }, { pz: 430, w: 10 }] },
    ],
  },
  'THE CROSSROADS': {
    key: 'crossroads', theme: 'the junction', sub: 'pick a side', icon: 'sign',
    mix: mixOf(0, 0.7, 0.3), skin: 'park',
    grade: grade(),
    kit: { trees: [], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] },
    audio: { bed: null, gain: 0 },
    islands: [],
  },
  BLOCKTOWN: {
    key: 'blocktown', theme: 'the unfinished town', sub: 'rails and rooftops', icon: 'block',
    mix: mixOf(0, 0.2, 0.8), skin: 'street',
    grade: grade({ snowShadow: '#9AA6CF', fog: 0.0016 }),
    kit: { trees: [], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: ['shell'] },
    audio: { bed: 'streetHum', gain: 0.4 },
    islands: [],
  },
  'CRANE YARD': {
    key: 'craneyard', theme: 'the working yard', sub: 'under the cranes', icon: 'crane',
    mix: mixOf(0, 0.15, 0.85), skin: 'street',
    grade: grade({ snowShadow: '#98A9DC' }),
    kit: { trees: [], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: ['hut'] },
    audio: { bed: 'craneMotor', gain: 0.4 },
    islands: [],
  },
  'THE COURTS': {
    key: 'courts', theme: 'the sports club', sub: 'fences, nets, hoops', icon: 'court',
    mix: mixOf(0, 0.35, 0.65), skin: 'street',
    grade: grade(),
    kit: { trees: ['birch'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: ['clubhouse', 'chalet'] },
    audio: { bed: 'courtHum', gain: 0.4 },
    islands: [],
  },
  'THE FORK': {
    key: 'fork', theme: 'the tree line', sub: 'last chance to switch', icon: 'fork',
    mix: mixOf(0.3, 0.4, 0.3), skin: 'park',
    grade: grade(),
    kit: { trees: ['fir', 'birch'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] },
    audio: { bed: 'treeWind', gain: 0.5 },
    islands: [],
  },
  'THE TROUGH': {
    key: 'trough', theme: 'the pipe', sub: 'wall to wall', icon: 'pipe',
    mix: mixOf(0.1, 0.8, 0.1), skin: 'park',
    grade: grade(),
    kit: { trees: [], rocks: true, minTreesPerHa: 0, minRocks: 0, buildings: [] },
    audio: { bed: 'hollowWind', gain: 0.4 },
    islands: [],
  },
  'THE LUGE': {
    key: 'luge', theme: 'the gully in the woods', sub: 'banks in the trees', icon: 'fir',
    mix: mixOf(0.4, 0.4, 0.2), skin: 'natural',
    grade: grade({ snowShadow: '#8AA2E6', fog: 0.0016 }),
    kit: { trees: ['fir'], rocks: true, minTreesPerHa: 15, minRocks: 0, buildings: [] },
    audio: { bed: 'pines', gain: 0.5 },
    // round 2 N6 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.4): firs on both rims of the gully. The gully's own keep-out
    // (hw + 2 = 12 m from its centre line) and the banks' footprints hold them on the rims, above the rider
    islands: [
      { id: 'LU-RIM-L', box: [-128, -92, 1300, 1445], trees: 30, kind: 'fir', rocks: 2, clear: [[-112, -96, 1342, 1362]] },
      { id: 'LU-RIM-R', box: [-92, -56, 1300, 1445], trees: 30, kind: 'fir', rocks: 2 },
    ],
  },
  'PROVING LINE': {
    key: 'proving', theme: 'the contest course', sub: 'three Kings', icon: 'flag',
    mix: mixOf(0, 0.7, 0.3), skin: 'event',
    grade: grade({ snowShadow: '#9DB4F0', fog: 0.0012 }),
    kit: { trees: [], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: ['tower'] },
    audio: { bed: 'crowd', gain: 0.4 },
    islands: [],
  },
  'SCRAP GARDEN': {
    key: 'garden', theme: 'the junkyard', sub: "today's park", icon: 'junk',
    mix: mixOf(0, 0.3, 0.7), skin: 'junk',
    grade: grade(),
    kit: { trees: ['birch', 'fir'], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] },
    audio: { bed: 'metalCreak', gain: 0.4 },
    islands: [],
  },
  'THE LAST SEND': {
    key: 'lastsend', theme: 'the drop to the valley', sub: 'one way down', icon: 'arch',
    mix: mixOf(0.05, 0.8, 0.15), skin: 'event',
    grade: grade({ snowShadow: '#A0A8DC', fog: 0.0016 }),
    kit: { trees: [], rocks: false, minTreesPerHa: 0, minRocks: 0, buildings: [] },
    audio: { bed: 'risingWind', gain: 0.5 },
    islands: [],
  },
};
for (const [name, z] of Object.entries(ZONE_IDENTITY)) z.name = name;

/** Every island of every zone, with its zone's name: what scatter.js plants. */
export const ISLANDS = Object.values(ZONE_IDENTITY).flatMap((z) => z.islands.map((i) => ({ ...i, zone: z.name })));

/** Skin class of a placed feature for the mix: 'natural', 'builtSnow' or 'steel'. `kind` is the list it comes from
 * (KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, RAILS, BOXES, STAIRS, BONKS). Wood slides (rail `material` log or fence) and
 * natural-skin snow shapes are natural. */
export function skinClassOf(f, kind) {
  if (kind === 'RAILS' || kind === 'BOXES' || kind === 'STAIRS' || kind === 'BONKS') {
    if (f.material === 'log' || f.material === 'fence' || f.skin === 'natural') return 'natural';
    if (kind === 'RAILS' && f.shape === 'wall') return 'builtSnow';
    return 'steel';
  }
  return f.skin === 'natural' ? 'natural' : 'builtSnow';
}

// ---- The ratchet (tests/zoneIdentity.test.mjs, plan 6.2). Each row is at least as strict as the one before. ----
// zones: per zone name, the floors and caps asserted at that stage. Unlisted fields are not asserted.
//   natural        lowest share of natural-skin features
//   parkKickers    most kickers with a paint skin (park, street, event, junk)
//   treesPerHa     lowest trees per hectare of the zone's rideable area (inside the edges); flank trees count
//   rocks          fewest rocks (rock bands count one each)
//   verbs          fewest verbs (tests/zonestats.mjs verbOf)
//   kickers        most kickers of any skin (round 2 N4: the Backcountry is not a field of jumps)
// minTreesFromKit: every zone whose kit has trees meets its kit.minTreesPerHa.
// maxCosine: the most alike two touching zones may be (signature of skin-class and family shares); null: no limit.
export const ZONE_RATCHET = {
  Z0: { zones: { BACKCOUNTRY: { natural: 0, parkKickers: 17, treesPerHa: 0, rocks: 0 } }, minTreesFromKit: false, maxCosine: null },
  Z1: { zones: { BACKCOUNTRY: { natural: 0, parkKickers: 17, treesPerHa: 30, rocks: 12 } }, minTreesFromKit: true, maxCosine: null },
  Z3: { zones: { BACKCOUNTRY: { natural: 0.6, parkKickers: 3, treesPerHa: 30, rocks: 12, verbs: 6 } }, minTreesFromKit: true, maxCosine: null },
  // round 2 N4 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 7, "Z5"): six kickers out for the Glade and the Gut, the
  // slalom's carve and the Gut's banks in. Ordered before Z4, which is not asserted yet, so Z4 carries it too.
  Z5: { zones: { BACKCOUNTRY: { natural: 0.6, parkKickers: 3, treesPerHa: 30, rocks: 12, verbs: 8, kickers: 16 } }, minTreesFromKit: true, maxCosine: null },
  Z4: { zones: { BACKCOUNTRY: { natural: 0.6, parkKickers: 3, treesPerHa: 30, rocks: 12, verbs: 8, kickers: 16 } }, minTreesFromKit: true, maxCosine: 0.85, mixBands: true },
};
export const ZONE_RATCHET_STAGES = Object.keys(ZONE_RATCHET);
/** The row asserted today. Each layout stage of the plan moves it one row on. */
export const ZONE_RATCHET_STAGE = 'Z5';
