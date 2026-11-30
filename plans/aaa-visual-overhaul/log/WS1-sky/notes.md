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

## Round 2 (score 4.5): far ranges rebuilt in skypano.py as 3 real heightfield slabs (~10/21/44 km)
  rendered per azimuth column (voxel-space, NZ=240, SS=2), polygonal cones + ridged detail, mesas
  as superellipse tiers; 3-band cel light from the sun side, ink on silhouettes/overlaps/aretes.
  Heights authored in ELEVATION DEGREES; strip EL -8..20, 2560x320 (PANO_EL in pano.js must match).
  Clouds: front-to-back lobe ownership (own normal per lobe), ink only on the outer silhouette,
  tapered by facing; graded halftone. apexDots fades the tiniest dots (no density circle).

## Round 2 score 4.5. Round 3 changes
- CLOUDS (dome.js cloudBand/celCloud, r2-3): 15 lobes (LQ 9) in 3 size classes: 4 big skirt
  billows low, 5 shoulders on the upper arc, 6 small crown lobes; irregular spacing, per-cloud
  lean. Base = smooth cut by a gently wavy flattish line curling up at the ends. Per-lobe normals
  fade into the cloud-wide normal toward the underside (lowW): ONE shaded underside mass, no more
  row of lit lens shapes. Shade is warm-to-cool (peach-lilac bounce under the terminator ->
  lilac -> deep violet). Halftone two-scale: fine dots across the terminator, a coarser
  (0.62x freq) merged screen in the core/underside. Ink: width pulses along the silhouette
  (sin of angle) and fades to zero on lit tops (broken line), 1.5x under.
- CIRRUS (cirrusBand, r2-6/r2-14): pointed both ends (belly at u=-0.45, long tail), bowed, a
  thinner companion stroke under each, 3 cel tones (hard cloudRim leading edge, top, underside
  with dots), ink lick under the belly. No bristles (they made the ruled lines). Alpine on now.
- SKY BRUSH (uBrush, params skyBrush/X/Y): one tap of the sky noise texture, horizontal streaks
  +-8% luminance mid-sky. skyBrushX must stay an integer (az seam).
- SUN (r2-5): disc solid, hot core = disc colour normalised * sunDisc (was peach sunColor ->
  read as a hollow pinkish centre); default sunDiscDots 0; alpine/chasm ring dots off; gold glow.
- RAYS (r2-9): near the sun solid gold (mix), farther out col *= 1+rays (lightens the sky's own
  hue, no grey). Not drawn over the pano; over clouds only as a faint brighten (raysOverCloud 0.1).
- SUNSET (r2-13): sun moved -42/6 -> -24/9.5 and size 5.5 deg so it shows in H4 and G-sunset
  (it was behind WS3's left range), half set behind the deck. Rays hot yellow #ffd24a, 0.8, 16.
  skypano.py Sunset sun_az -24, low gap around -24. Flatter sunset cumulus (squash .5, tower .6).
- PANO (r2-7): gold crest rim band (2.0w..4.6w px under the silhouette top, lit faces only).
- FOG (r2-2/r2-8): canyon 0.00025 -> 0.0001, fogMax 0.5; alpine 0.0005 -> 0.0003 (fogMax .7);
  chasm/sunset -> 0.0003. Mist sheets alpine .25 -> .1, sunset .3 -> .1.
- CHASM SEA (r2-4/r2-12): cards now 120 m below the deck (were 22 -> threaded through the vista
  peaks at mid height); bigger (560 m), 7 varied puffs, lit gradient to cloudHi, half aerial.
  Band A = a horizon bank (cover 1, el 3) behind the peaks. cloudFront .6 so backlit clouds keep
  pink-gold tops. Canyon clouds: terminator -0.05, topBias 1.1 (were mostly shade).

## Round 3 score 4.6. Round 4 changes (merged ws2/ws3/ws4 best first)
- RAYS (r3-3/r3-13, dome.js uRays2/uRaysCol2): two modes. raysFan 0 (alpine/chasm): raysCount
  (5) broad uneven shafts, each its own angle jitter, width (0.035-0.11 rad), length, strength,
  brighter spine, soft-cel edges, summed; the bundle points from the sun toward the SCREEN CENTRE
  (sdir = -sunIp) with raysSpread 150 deg, so a low sun behind WS3's hump still throws some up-left
  shafts. Solid gold near the disc, light gold glaze farther out, behind the clouds (show through
  gaps). raysFan 1 (sunset): full radial fan of 22 wedges alternating raysColor/raysColor2,
  AA'd parity via sin(PI*th)/(PI*pxTh), widths warped by low sin terms, fades with length.
- SUN WARM WASH (r3-14, uSunWarm/uSunWarmCol, params sunWarm/Size/Color): in the dome only (not
  apexSkyBase, so WS3's vista haze is unchanged). Lightens through the sky's horizonSun colour
  first, cream only near the disc: a straight blue->cream mix greyed to lavender mid-way.
- CLOUDS (r3-6): domain warp (qw) on lobe + core distances, each lobe gets a ring of 4-7
  sub-billow bumps (angle sin, upper side only) -> cauliflower edges instead of perfect circles;
  wavier base (3 sin terms). Canyon cloudHalftone 0.6, canyon band B el 4->6, cover .6.
- CIRRUS (r3-10): per-stroke slant jitter +-8.6 deg, bend sign varies + S-curve, frayed outline
  toward the tail.
- CHASM (r3-5): band A raised to a bank at el 6 (cells 22, squash .8) so a pink cumulus deck shows
  above the vista ridges; band B cover .85, cells 11, size .48 -> cloud mass around the sun.
- SUNSET: band B cover .75.
- PANO alpine (r3-1/r3-9): far range 20 peaks, mid 16; height_scale x1.4 around az -8 (+-13):
  a broad snow massif now rises above the vista in the H1/G-alpine-b centre valley.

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
- R3: chasm cards off + only a dome bank: G-chasm-b lost all pink cloud mass (the vista covers
  the horizon), so cards came back lower. Bristle cirrus = ruled lines; additive gold rays on
  blue = grey-lavender wash.

## Next
- r3-1 hump (H1 right half / G-alpine-b right) and r3-4 Voronoi crackle / r3-7 rim on far terrain
  are WS3's vista.js meshes, not the pano: lead should route them to WS3. They hide the alpine
  sun shafts in H1 (shafts point away from the sun; everything down-left of it is hump).
- Clouds: core ellipse still shows a smooth flank on some; shading could use a noise tap.
- The hero crops are dominated by WS3's vista humps (H1 right half, G-alpine-b walls, chasm
  pyramid, sunset right cone) and the canyon mid-distance wash (vista soft shading + olive veg
  band): the critic keeps scoring them against WS1. Lead should route r2-1/r2-2 to WS3.
- Chasm cards are mostly hidden by near terrain in G-chasm-b; the sea shows best in H3. Card
  ink is barely visible (fwidth in card space); could draw a fixed px ink.
- Rays from cloud gaps: sample cloudBand coverage toward the sun (high only).
- Pano: staircase on steep chasm spire edges (depth sampling); NZ up for the near range.
