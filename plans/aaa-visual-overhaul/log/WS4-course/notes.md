# WS4-course notes (gameplay course features), toy build 1

## Direction
This is a stylised toy diorama to match the toy-robot riders. Each object is 3 to 5 big bevelled forms in 2 to 3 flat palette
colours. Graphics are geometry: chevrons, stars and icons. The lane colour code is the same in every biome: rail cyan,
kicker gold with a cream lip, rings emerald, smash coral with cream chevrons, star wall hot pink with gold stars.
Lights are flat bright bands, drawn with an unlit material and only a small amount of bloom.

## Approach
- The legacy adapter is gone. `NextCourse` no longer wraps `MountainWorld`, so nothing is tagged `legacyCourse`
  and every object the sim spawns is drawn by `next/course/`. Legacy files are untouched, and `?gfx=legacy`
  renders as before (checked on H1 and G-canyon-b).
- **Merged layers** (`layer.js`) draw all per-feature geometry in a fixed number of draws, however many features are alive.
  - Each layer is one fixed-capacity BufferGeometry used as a ring of entries, because the sim spawns ahead and
    prunes behind in roughly FIFO order:
    - `add` uploads only the new range;
    - a dead entry at the head moves the draw-range start;
    - an entry that dies out of order is collapsed to degenerate triangles (index rewrite only);
    - `compact()` repacks the layer when it is full, or when holes exceed 25% of the draw range. The record arch
      and zone gates pin the head; about 13 compactions in a 3.4 km lap, each one 15k verts.
  - Nothing is rewritten per frame. Gates, pads and needles "flash" by rewriting one entry's colour range.
  - There are 4 layers, all vertex colour:
    - `lit`: toon-lit, casts shadows;
    - `decal`: lane paint on the track, polygon offset, no cast;
    - `glow`: unlit MeshBasic x1.6;
    - `label`: one canvas atlas.
- **Instanced pools** (`dynamic.js`) are one InstancedMesh per item type, refilled each frame from the sim arrays with no
  allocation. Types: stars, gems, crate, repair crate, ring hoop and ring glow band, target core and gyro, thermal rings,
  pine, rock, hoodoo and ice pillar. An empty pool costs no draw. Crates and obstacles cast shadows into the near cascade
  only (`lighting.nearCascadeOnly`, with a huge bounding sphere so the main pass never culls them).
- **One material per family**, all made through `core/materials.js`, so the toon, rim, glow, CSM and aerial hooks apply:
  - lit and decal share one MeshStandard program;
  - glow and label are MeshBasic.
- **Shade hue keep** (`courseHue` hook, chained via `chainHook`, on course materials only). The global toon shade
  hue-shifts ambient light to lavender, which turned cyan, coral and gold objects facing away from the sun into
  lavender snow. The hook gives saturated albedos 80% of their own hue back in shade, at the same luminance.
  Cream and ice keep the lavender shade.
- **Builders** (`features.js`) take the sim's exact positions and dimensions (`toWorld` and `toDeckWorld` maths,
  allocation-free) and use the same lift functions as the sim:
  - **rail**: tube on the analytic kink path, with its top at `height`; 3 cyan posts, cream feet, cream end caps;
    cyan lead-in paint.
  - **mega and mini kickers, ring ramp, chasm deck**: one `ramp()`, a closed rounded wedge whose deck height is exactly
    `t^2 * lip` at every (s, u) (tested). It has a cream lip stripe, deep side panels and cream deck chevrons.
    Mini kickers keep the gold deck; their side panels take a biome tone (rust in canyon, lavender in chasm).
  - **star wall**: a quarter pipe with a 3.4 m transition to vertical on `wallSide`. Its riding surface passes the
    sim's wall-ride path (u offset 1.4, h 3.7, tested). Cream coping tube, deep pink top and back, end caps, and a
    gold star on the approach end. The floating stars are instanced.
  - **sky rings**: emerald hoop with 4 cream clamps, a flat bright inner band, and radius scaled per ring. They spin
    and are hidden once collected. Chasm rings use the same emerald, per the lane code.
  - **smash lane**: coral runway paint with cream chevrons. The crates are coral, with deep plank lines and cream
    chevrons on all faces. The repair crate is cream with emerald plus signs and spins.
  - **pads**: cyan (butter) or gold (turbo) paint with 3 cream chevrons and low rounded side rails. They turn emerald
    when triggered.
  - **slalom gates**: chunky gold poles with a cream band, flags and a glow lamp, on cream bases, with a gold threshold.
    They turn emerald when passed.
  - **lane arches**: lane-colour pillars on cream feet with flat bright inner strips, a cream beam and a coloured
    board with a bold icon (rail, wedge, ring, crate or star). There is no text.
  - **zone, chasm and record gantries**: big versions with a label card from one atlas:
    - cream card, ink type, zone colour end blocks;
    - the record row is redrawn only when the best distance changes;
    - the record arch adds gold gem finials and a cream/gold finish line.
  - **thermals**: 4 rising emerald glow rings. **Needles**: lavender spires with cream tips, glow beacon rings and a
    glow bridge, which flash emerald. **Targets**: a flat bright pink gem with a gold gyro, which bobs.
  - **obstacles**: toy pine (stacked cones, cream tip), slate rock, banded hoodoo, ice pillar. Crates share the crate
    pool.
  - **chasm spires**: 6 chunky ice cones in each gap, matching the legacy layout.
- The feature-detect for PR #7 is defensive only: every sim array is read with `|| []`, so a course without
  `chasmLaunchers` and similar arrays still runs. New PR #7 entities (`course.arches`, `course.jumps`) are not drawn yet.

## Budget (budgets.json gate, the 8 shots x 3 tiers): PASSED
| tier | gated calls | gated tris |
|---|---|---|
| high | 34-43 /200 | 293k-320k |
| medium | 31-40 /140 | 293k-320k |
| low | 27-36 /100 | 293k-320k /350k (worst: H2 and G-canyon-b at 320k) |

- **Legacy calls removed:** all `legacyCourse` draws, which were 49-231 main-pass draws per shot.
  - Total calls on H1 high went from 229 to 44, on G-alpine-b from 392 to 169, and on G-canyon-b from 378 to 166.
  - The remaining "legacy 8" are legacyRiders and legacyFx.
- **Shader programs** went down by 1-2 per shot.
- **Course category** (main pass): 8-11 draws and 6k-15k triangles. Of these, 4 are merged layers and the rest are
  pools that have instances.
- Whole-lap streaming test (node): the peak for every course triangle alive is about 21k.
- **Shadows (measured separately).** The harness frame calls `render()` without `updateLighting()`, so no shadow map
  is re-rendered in the measured frame and the gate does not see shadow passes. I measured H2 with a real
  lighting update:
  - **high:** the course adds about 14 calls (8 main, 3 for the lit layer's cascades, 3 near-only pools) and about 31k tris;
  - **low:** the course adds 8 calls and 12k tris. On low the lit layer and pools do not cast shadows (triangles are the tight budget there).
  - **WS0/WS2 issue:** with shadows on, the full low frame is about 397k tris (385k without the course). See open issues.

## H4 camera
The kicker is a closed solid with outward faces and FrontSide culling, so a camera inside it sees out. That is now
tested: no face of the kicker faces a point inside the body. In H4 the camera is 0.15 m above the real deck
(t = 0.6, lift about 1.5 to 1.7 m), so it no longer sits inside the deck. The frame is dominated by the near deck and a cream
chevron in shade. shots.json is unchanged.

## Readability (renders in /tmp/WS4-course-toy/{high,medium,low} and the scratch distance views)
- **130 m:** the three arches read by colour and icon, and the lead-in paint shows. The rail tube itself is thin at
  this range; the arch carries the read.
- **60 m:** kicker gold, star wall pink with gold stars, smash crates coral, rings and target read.
- **15 m:** bevels, lip stripe, chevrons, coping and icons are crisp; ink outlines are clean.

## Files
- `next/course/`: `index.js` (orchestrator, hue-keep hook), `layer.js`, `part.js`, `shapes.js`, `features.js`, `dynamic.js`, `labels.js`, `palette.js`.
- `tests/ws4-course.test.mjs` (7 tests).
- **Minimal core edit:** `core/budget.js`. The per-category triangle counter now respects `geometry.drawRange`.
  Merged layers were reported at full capacity, 158k tris instead of about 14k.

## Open issues
- **Gate misses shadow passes.** The harness measured frame skips shadow passes. A real low frame is about 397k tris
  with shadows, over the 350k budget even without the course. Fixing it is for WS0 or WS2.
- **Shade luminance.** Lane colours in deep shade at sunset read brown-gold. Hue keep fixed the hue but not the
  luminance. A small lift may be wanted after critic review.
- **Rings and needle spires.** They do not cast; the ring shadows would be nice but would break the 8 shadow draws budget.
- **Labels.** Text cards stay on zone, chasm and record gantries for their gameplay meaning (bonus sport), and are
  restyled toy cards. Lane arches use icons only.
- **Thermals.** Rings only. The legacy translucent column is dropped (no bloom haze).
- **PR #7.** New course entities (`course.arches`, `course.jumps`, Rift) are not drawn yet.
- **Compactions.** The lit layer re-uploads about 0.5 MB on each compaction, about every 6 s at speed.
