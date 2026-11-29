# WS1-sky notes (sky, clouds, far ranges) - street-graffiti cel direction

## Plumbing (unchanged)
- One-draw dome (`sky/dome.js`), shared `apexSkyBase` gradient (also the fog colour), aerial chunk
  (`sky/aerial.js`), per-biome blend + WS11 front in `sky/index.js`, PMREM env per biome change,
  display-referred colours inverted through WS2's display curve (`sky/tonemap.js`), baked far-range
  strip sampled in the dome (`sky/pano.js`), instanced cloud cards (chasm sea), mist sheets.
  Draws: dome 1 + mist or cards = 1-2 main, 0 shadow.
- params.js gotcha: per-biome entries are object literals; when scripting edits, insert keys
  BEFORE the closing `  },` (round 2 lost an hour to keys landing at SKY_PARAMS top level).

## Round 1 (score 4.2): puff-stack clouds with inner ink seams, cone far ranges, wedge rays.

## Round 2 changes
- FAR RANGES rebuilt (`tools/envgen/skypano.py`, ~25-40 s per biome, numpy only):
  each of 3 ranges (~10, ~21, ~44 km) is a real 2D heightfield slab rendered from the camera with
  a voxel-space column renderer (per azimuth column, depth samples near->far, first sample whose
  elevation reaches the row owns it; NZ=240, SS=2). Peaks = polygonal n-gon cones (flat facets,
  sharp aretes) + domain-warped ridged detail; mesas = noisy superellipse footprints with tiers
  and aprons. Normals from the heightfield (box-smoothed so faces stay clean) lit by a painted
  light from the sun side: 3-band cel (hot gold / white or orange lit, blue-violet or plum
  shade, deep indigo core). Ink: silhouette (2.2 px), overlap of a near ridge on a farther one
  (1.4 px), aretes (thin). Forest serration on the near alpine/sunset range.
  Heights are authored in ELEVATION DEGREES (alpine far range 6.5-12.5 deg) so the peaks rise
  above WS3's vista in H1 / G-alpine (they were ~3 deg and hidden). Lower near the sun azimuth.
  Strip EL range now -8..20 deg, 2560x320 (PANO_EL in pano.js must match).
- CLOUDS (dome.js cloudBand): towering cauliflower cumulus: core body + 7 lobes along the upper
  arc + 3 crown lobes + 3 rounded base lobes (LQ: 5+1+2). Front-to-back ownership (base, arc,
  crown, core) gives each lobe its own sphere normal, so the cel terminator follows the lobes;
  NO inner ink seams any more. Ink only on the outer silhouette, tapered by facing (1.4x on the
  shaded underside, 0.35x on lit tops). Painted lit gradient (gold -> cream + hard highlight),
  shade lilac -> blue-violet by height, GRADED halftone (dot size grows continuously from the lit
  side of the terminator to merged in the core). Rim wider/hotter near the sun (sunNear).
  Pancake tails (cloudTail) removed from the shader (param kept, unused).
- CIRRUS (new, dome.js cirrusBand, params cirrus*): swept tapered brush strokes, 7 dry-brush
  bristles each ending at its own length (feathered tails, gaps toward the tail), wobbling edge,
  lit top / lilac or hot-orange underside with a few dots, thin ink lick under the head. Canyon
  (cover 0.85) and sunset (0.75); off for alpine/chasm (thin ones read as lens scratches).
- SUN / RAYS: rays are additive gold shafts with exp falloff from the sun (brightest at source,
  extra boost near the disc for bloom), soft edges, still behind clouds (faint over them).
  Halo is exponential (no circular edge); halo dots finer (g*1.6) with exponential density.
  apexDots now fades the tiniest dots (smoothstep(0.01,0.08,dens)) so dot fields never stop at a
  hard density circle (shared by clouds, pano, cards).
- PALETTE: sunset sky raised (violet #5a1ab8 zenith, magenta #d8309c mid at sin 0.2, orange
  horizon reaching up with horizonSharp 4, sun-side warmth to sin 0.45). Canyon haze: below
  #b48ac0 (pink, the milky wash) -> #7c78e0 blue-violet, fogDensity 0.0005 -> 0.00025, inscatter
  0.05. panoHaze 0.07 alpine/canyon. Gold ray colours (#ffc94a).

## Not mine but visible (tell the lead / owners)
- The smooth lavender/blue cones and humps in H1 right, G-alpine-b, the chasm pyramid and the
  milky pink canyon mid-distance are WS3's terrain/vista.js (its own layer haze uVLayer + palette),
  not the pano. My pano now peeks above them; the wash in the canyon is mostly vista layer haze.
- Thin white diagonal slivers over the sky are fx speed streaks (WS10), not sky.

## Tried / did not work
- Soft-blended lobe normals (exp weights) in the clouds: blobby, egg-like volumes. Ownership is
  better. Core ellipse too big -> blob; keep it 0.62 x 0.36H.
- Squashed wide base lobes (1.7 squash) read as puddles/pancakes under the cloud.
- Cirrus with 3 strands + straight gaps: read as stacked blades / flat cards.
- Pano: tree spikes varying with depth -> vertical streak aliasing; trees must depend on x only.

## Next
- Look at the pano in G shots at 100%: staircase on steep chasm spire edges (depth sampling);
  maybe NZ up or slab narrower for the near range. Canyon pano walls: more plum shadow walls.
- Clouds: lobes in the sunset (under-lit) read a bit like eggs; try cloudSculpt 0.3 there.
- Chasm cloud sea (r1-8): cards are still pastel and cut through vista peaks (r1-13); consider
  pink-gold backlit rows in the dome sea instead, or fade cards by distance to terrain.
- Rays from cloud gaps (r1-5): would need a cloud-occlusion term along the ray; maybe sample
  cloudBand coverage at 1-2 points toward the sun on high only.
