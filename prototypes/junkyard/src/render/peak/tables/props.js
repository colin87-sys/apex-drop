// PEAK PARK AAA look: props and trees (owner: WP5b). Pure data. Read through LOOK.aaa.props (PLAN.md 2.7, 3.3; PLAN_REV2 R2.4).
// Colours are sRGB hex (props/threelines.js turns them linear through PropBuilder's lin()); numbers in RGB arrays are linear.
export const PROPS = {
  shading: 'peak', // 'old': junk.js as today; 'peak': the JJ_AAA branch (peakPropDefines)
  ink: false, // false: no ink hulls on streamed scenery (decision D1); the rider keeps its outline
  compact: true, // true: propStream.js compact merge buffers (Int8 normals, Uint8 colour and junk, no `move` when all zero)
  taps: { low: 0, medium: 1, high: 1 }, // the material tap (prop_detail or the shared rock texture) per tier (PLAN 3.5); 0: flat albedo, light only

  // ---- the census (tools/peakpark/prop-census.mjs, R2.4.1): Peak Park's VISUALS, 120 records, 310,248 triangles. By manifest name (regex, first
  // match wins); a `rule` splits a part per triangle or by part size (props/threelines.js classify). Top 12 groups = 90% of the triangles. ----
  classByName: [
    ['^Tibetan_House', 'house'], // 152k: the two pagoda houses, each one 39-79k-triangle part: roof / wood / stone plinth per triangle
    ['^WoodenEagle|^WoodenFeature|^BCM_.*Kicker|^Frame_', 'wood'], // 38k eagles, 6k fallen tree, frames
    ['^Rock\\d', 'rock'], // 35k: Rock07, Rock01 (boulders on the slopes)
    ['^FlagsPivot|^PillarsAndFlags', 'flagged'], // 24k: prayer-flag strings (200-triangle parts) on wooden poles (bigger parts)
    ['^Pillar_', 'pillar'], // 4k: red-painted wooden pillars
    ['^Floor_', 'stone'], // 3k: the stupa court: stone walls, white stupa
    ['^Helipad', 'metal'],
    ['^Rails|^Rail ', 'metal'], // 38k: rail bodies
    ['^Wall ', 'metal'],
    ['^billboard', 'painted'],
  ],
  classDefault: 'metal',
  // the census's top 16 record groups (74% of the triangles; tools/peakpark/prop-census.mjs, checked by eye on its sheet), pinned by record id
  // (classOfPart: by part id, then record id, then classByName)
  classes: {
    'PEAK-go4872': 'house', // 85104 tris, Tibetan_House_02_Prefab_01 (3)
    'PEAK-go9802': 'house', // 67094 tris, Tibetan_House_03_Prefab_01 (8)
    'PEAK-go7466': 'wood', // 19098 tris, WoodenEagle (5)
    'PEAK-go7677': 'wood', // 19098 tris, WoodenEagle
    'PEAK-go7948': 'wood', // 6342 tris, WoodenFeature_FallenTree (2)
    'PEAK-go739': 'flagged', // 4442 tris, FlagsPivot
    'PEAK-go730': 'flagged', // 4442 tris, FlagsPivot (1)
    'PEAK-go8255': 'flagged', // 4366 tris, PillarsAndFlags
    'PEAK-go7793': 'metal', // 3692 tris, Helipad (4)
    'PEAK-go9398': 'metal', // 3264 tris, Rails 02 - Pipe 18 - Step down - Small
    'PEAK-go9583': 'metal', // 2828 tris, Rails 02 - Pipe 14 - C - Small
    'PEAK-go7972': 'stone', // 2408 tris, Floor_04_Prefab_01 (2)
    'PEAK-go9826': 'flagged', // 2352 tris, PillarsAndFlags (2)
    'PEAK-go9747': 'metal', // 2232 tris, Rails 02 - Pipe 05 - Flat down
    'PEAK-go6612': 'metal', // 1796 tris, Rails 02 - Pipe 16 - Machete
    'PEAK-go9127': 'metal', // 1716 tris, Rails 01 - Thin bar 08 - DFD
  },
  // albedo per class (sRGB). Every non-warm class sits blue of neutral so the lit and shaded faces pass the lavender rule (B - R >= 28) under the rig
  albedo: {
    wood: '#5E4636', // weathered dark timber (warm: the lavender check masks wood)
    roof: '#46506C', // slate
    metal: '#56627C', // blued steel
    stone: '#6A7088', // dressed stone (the rock texture carries it)
    pillar: '#7A2E2A', // lacquered red
    plaster: '#D8D8E8', // whitewash, stupa
    painted: '#C9CBDD',
  },
  flags: ['#2F5FB3', '#E6E6F0', '#B8323A', '#3D8C5A', '#E0B43A'], // prayer flags: blue, white, red, green, yellow (by position along the string)
  flagPart: 270, // a 'flagged' part with fewer triangles than this is a flag string, else a wooden pole
  house: { roofFrom: 0.42, roofNy: 0.28, plinthTo: 0.1 }, // per triangle: above roofFrom of the height and facing up past roofNy: roof; below plinthTo: stone
  cap: { house: 0.45, wood: 0.3, rock: 0.5, metal: 0.25, flagged: 0, pillar: 0.2, stone: 0.4, painted: 0.2 }, // snow cap allowed (junk.z)

  // ---- the shader (junk.js JJ_AAA) ----
  detailTile: 2.4, // m per prop_detail repeat
  rockTile: 6.0, // m per rock texture repeat on rock props (one planar tap, the dominant axis)
  rockGain: [1.55, 1.62, 1.68], // rock texture x this (wins over WP2's SNOW.rockGain: the props' faces are small and mostly steep): shade ~ (50,55,85)
  gloss: { generic: 0.15, rock: 0.3, wood: 0.08, roof: 0.22, metal: 0.55, painted: 0.25, foliage: 0.05, bark: 0.05, snow: 0.2, groomed: 0.28 },
  capThreshold: 0.62, // snow caps: n.y + (height - 0.5) * capHeight past this (the old ragged-noise edge is the detail texture's height now)
  capHeight: 0.4,
  coolGrey: [0.93, 0.97, 1.12], // a low-chroma vertex colour (the dressing's greys) is pulled toward this (x albedo) so no grey survives

  // ---- trees ----
  firCap: 0.38, // R2.4.4 (Three Lines' look.js trees.firCap 0.2 caps almost every face)
  // 'v1': the old four cones; 'v2': WP5b's six stacked rings; 'v3' (peak/fir.js): separate drooping boughs round a dark core, authored soft normals,
  // ambient occlusion and a smooth snow-load mask per vertex (the review loop: v2 read as striped toy cones with speckled snow)
  fir: 'v3',
  firLod: [60, 240], // m: the full fir, the low fir, then the far fir (peak/fir.js lod 2: 14 triangles, a solid form; the shared trees.js distances are 45 and 220)
  // the far firs thin out with distance, the lone ones first, so stands remain and the far ground is not an even scatter of specks (trees.js firThin):
  // a fir with `few` or fewer others within `near` m is gone by `lone` m, one with `many` or more by `stand` m, between them in step; `jitter`: each
  // tree's own share either way (a stand thins tree by tree, never all at once); over the last `band` of its distance a tree shrinks to `min` of
  // its size, then is left out. Past about 1.2 km no fir is drawn: the painted panorama and the bare far slopes take over
  firFar: { near: 22, few: 2, many: 9, lone: 400, stand: 1000, jitter: 0.2, band: 0.22, min: 0.3 },
  firAir: { from: 260, to: 1000, amount: 0.5 }, // m, m, share: foliage is drawn this far toward the haze colour between the two distances, on top of the depth haze (junk.js)
  firTip: '#377A66', // sRGB: the needles at a bough's tip and edge
  firSnow: { cut: [0.41, 0.53], noise: 0.32, rim: 0.55, // the snow load's cut through the detail height; the back-lit rim's gain
    // the far fir's skirts (peak/fir.js lod 2), by the way up a skirt (0 the hem, 1 its top inside the tree): green to far[0], snow from far[1], and from
    // far[2] to far[3] the dark under the skirt above (its hem sits at 0.44 to 0.62), the needles there at farDark of their colour
    far: [0.09, 0.19, 0.44, 0.54], farDark: 0.32 },
  firModel: null, // 'gen_fir': WP7's generated model (render/peak/firModel.js loadGenFir) when present; null: procedural only
  firCard: '#3E5F70', // sRGB: fir cards (trees.js cardGeometry: backdrop/build.js's forest cards, which Peak Park no longer builds; its own far firs are peak/fir.js lod 2)
  firGreen: '#2A6A62', firDeep: '#0E2C38', // sRGB: the bough's top green, and toward the trunk / under the boughs
  // ---- the trail ribbon (props/trail.js): groomed snow, lit as snow, faint corduroy ----
  trail: { groomed: true, cord: 0.035, cordSpacing: 0.55, core: 0.965, navy: '#161E4C' }, // core: the lane's middle albedo x this (groomed a shade darker)
};
