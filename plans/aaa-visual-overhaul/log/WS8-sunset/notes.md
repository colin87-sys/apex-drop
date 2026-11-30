# WS8-sunset notes (sunset stadium scenery kit)

## Approach (round 1)
- Files: `src/render/next/biomes/sunset.js` (kit: materials, streaming, placement),
  `biomes/sunset/stadium.js` (merged-layer prototypes: stand bay, bay end panel, floodlight tower,
  big screen, inflatable arch, barrier), `biomes/sunset/protos.js` (instanced: pine LOD0/1, flag,
  crowd card), `biomes/sunset/crowd.js` (crowd atlas + material), `biomes/sunset/palette.js`.
  Test: `tests/ws8-sunset.test.mjs` (corridor clearance, per-tier draws/tris, streaming out).
- Reuses WS4's course modules (Part, MergedLayer, shapes, decals, the shared graffiti atlas,
  basisAt, rngFor) and WS3's HeightModel for prop ground heights. No new textures except the
  crowd silhouette atlas (canvas, once).
- Prototypes are built once (own sliceJob steps) as Parts with vertex colour + atlas uvs; placing
  a piece = vertex copy into the kit's merged layers. Pieces: per sunset fork `L`/`R` stands and
  `S` set (towers, screen, arch, gate flags); scatter per 60 m chunk (pines, barrier runs with
  flags + trackside spectators, odd tower). One piece per sliceJob step; pruned 110 m behind.
- Build horizon = 440 m (high) / 400 / 230 (low): forks are only known inside the course's 460 m
  spawn horizon, and scatter must avoid stadium zones. Pools LOD out further (pines 900 m).
- Draws: lit merged 1, glow merged 1 (lamps/screen, linear colours > 1), pine LOD0 + LOD1,
  flags 1, crowd 1 = 6 main on high/medium, 5 on low (no crowd). Shadows: a separate
  shadow-only merged proxy layer (plain boxes, SHADOW_ONLY_LAYER) for stands/towers/screen/arch
  + pine LOD0 on high only. Low casts nothing.
- Corridor: every prop at |u| >= ~19.3 in SIM coordinates (u along world x at fixed s). Frames
  rotated with the track heading can swing toward the course on curves, so `frame(..., clear)`
  pushes them out until their front corners clear a min |u|. The arch frame is a plane across
  world x (feet exactly at u = +-21.6), superellipse shape so the tube is > 9.5 m up inside the lip.
- `biomes/index.js` minimal edit (noted in the file): BiomeKits keeps lastGame and calls
  `kit.update(lastGame, 0)` when a kit finishes loading, so shot staging (settle) builds the kit
  even if it arrived after that frame's update. Harmless for the stub kits.

## Round 1 changes
- Whole kit built from zero (stub before). Stands: open stepped tiers on a 3.4 m tagged podium
  (hazard foot, drips, chevrons, crown/bolt/sticker tags), pink/yellow/cyan seat rows, tagged
  riser bands, tall tagged back wall with warm lamp boxes, yellow rail, tagged extruded end panels.
- Crowd: 8 robot silhouettes (visor eyes, raised fists, some wave flags / hold X signs),
  black -> dark plum fill, white -> instance accent colour; hop + sway in the vertex shader.
  ~650 per stadium on high, 55% on medium, none on low; plus small groups behind barrier runs.
- Floodlight towers: lattice legs/bracing, tagged footing, sticker plate, tilted head with 6
  blazing lamp panels (glow 6.0 linear -> bloom). Layout per fork tuned to the H4 camera:
  left hero tower at (fork.s+60, u-52) lands top-left, right one at (fork.s+72, u+39) top-right.
- Big screen (glowing magenta field, crown, bolts, splats, drips), inflatable arch (pink/white
  striped tube, checker crown, bulb feet, stickers), orange/cream jersey barriers with hazard band.
- Pines: faceted 5-tier spruce, near-fixed yaw so the baked sun-side rim stays on the sun side.
- Pines: hot orange facets baked toward the low sun (soft: 0.5 / 0.16 lerp; the first try at
  0.75 made whole right-hand trees read red). Not re-rendered after the last softening.
- Budget gate (final): high gated 69-75/200, 544-589k tris; medium 55-61/140, 447-483k tris.
  PASSED. Kit alone (node test): high 6 draws / ~93k main tris, medium 6 / 79k, low 5 / 22k.

## Tried / learned
- Roofs on every bay: on the slope the bays step ~2.3 m, so the roofs read as broken slats and in
  H4 they filled the top-left from below. Removed; open stands like the key art.
- The full lit layer casting into 3 cascades cost ~240k tris; replaced by the box proxy layer.
- H4 camera sits ~1.9 m above ground inside the WS4 kicker: most of the frame is the kicker's
  side walls and deck, so the stands are hidden in H4; only the towers (top corners) and the
  left stand's back wall show. Projection helper (camera from metrics.json, see below) is the
  quickest way to place things for H4.
- Earlier ellipse arch reached u=17 at 9 m; superellipse fixed it.

## Next
- Get critic feedback; likely: more stand visible in H4 left/right crops (maybe a tall stand
  section on the left slope at u -40..-55 near fork.s+60..100 whose crowd shows above the kicker
  band at y<330), richer G-sunset-a (non-fork sections still sparse: banner fences, more flags,
  pennant strings, a second stand type), pennant strings, glow cards / light cones on lamps.
- Crowd colour/fill tuning, crowd card ink (post ink only outlines the card silhouette).
- Pop-in: scatter is built at 440 m (forks known 460 m ahead); consider building pines earlier
  and culling ones that land in a stadium zone when the fork appears.
- H4 projection: camera = metrics.json camera; rp = cam - right*0.6 + up*3.6 + fwd*12;
  look = rp + right*2 - up*4.5 + fwd*60; fov 58, 1672x941 (see shots.js free camera).
