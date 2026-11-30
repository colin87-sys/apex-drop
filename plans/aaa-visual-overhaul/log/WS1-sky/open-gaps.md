# WS1-sky open gaps (for the integration pass)

The critic loop ended at round 4 on diminishing returns. Round 4 is both the best round and
the last round: commit 5844f90, weighted 4.68, verdict LOSE ("target clearly better").
The list below holds every defect the round-4 critic left open, grouped by owner. The ids
are the critic's (`round-04.json`). Where an owner is a guess from PLAN.md section 7 rather
than something confirmed in code, it says "likely".

Score trend: 4.2 -> 4.5 -> 4.6 -> 4.68. The biggest items on screen are in other work
streams' layers. The sky dome alone is not likely to move the score much further.

## WS1-sky (this piece: `src/render/next/sky/`, `tools/envgen/skypano.py`, fog/aerial chunk)

- **r4-3 (major) Ice/chasm palette and missing cloud sea.** In `cloud_sea_sun` and on the
  G-chasm-b horizon, the sky is a washed-out lavender-pink pastel with no deep blue, and
  there is still no cloud sea below the peaks. Round 4's pink bank at 6 degrees sits above
  the ridges, not below them. Fix: drive the chasm zenith to deep ultramarine and keep pink
  and gold for the lit cloud faces only. Add a rolling, inked cloud-sea layer below the peak
  line, with blue halftone troughs. That could be the dome's low band pushed below the
  horizon, or the instanced cards in `sky/cards.js` as a continuous deck. WS7 tunes these
  parameters afterwards.
- **r4-5 (major) Cumulus bases.** Every cloud still ends in a flat, cut-off shelf under one
  uniform band of purple dots, and the outline is the same weight all the way round. Fix:
  lobed undersides, a different shadow-band height and dot scale for each lobe, and ink
  heavier on the side away from the sun and thinner on the lit side. The code is
  `cloudBand`/`celCloud` in `dome.js`.
- **r4-6 (major) Cloud under the rider in `sky_sun`.** A small cumulus sits right at the
  rider's feet in front of the sun, so he reads as standing on it. Fix: keep cumulus puffs
  out of the sunset sun-disc region and below the horizon near the jump path. This could be
  a mask in the sunset band-B layout. The flat orange crosshatched foreground with black
  rectangle shadows in the same shot belongs to WS3/WS8 (see below).
- **r4-10 (minor) Sun and shafts in alpine/chasm.** The sun is still an airbrushed white
  disc with 2 to 4 rigid straight wedges, no halftone edge, and the shafts are not occluded
  by the clouds. Fix: mask the shafts with the cloud coverage so they show only in the gaps,
  and add a halftone falloff ring at the disc edge (the `sunDiscDots` ring is off in
  alpine/chasm since round 3).
- **r4-11 (minor) Cirrus.** The cirrus in G-canyon-b and G-alpine-b, and the upper-left
  streak in G-sunset-b, still read as identical parallel blades. The +-8.6 degree jitter
  from round 4 is not enough. Fix: vary length, taper, curl and angle per stroke by about
  +-15 degrees, and tint the undersides pink-purple.
- **Shared with WS3: r4-9 (major) Depth layering.** The bottom third of `sky_vista` and the
  G-alpine-b centre valley still collapse into one blue-lavender haze with no value steps.
  WS1 part: give each layer of the baked pano its own tint and value, and keep the
  fog/aerial chunk from flattening the layers. WS3 part: the vista meshes and their
  `uVLayer` haze.
- **Shared with WS3: r4-1 / r4-7 (pano side).** The far pano ranges already carry cel light,
  a gold crest rim and ink, and the round-4 snow massif rises above the vista. Once WS3
  lowers or replaces its hump, check that the pano ranges and alpine shafts read behind it.
- **Shared with WS3: r4-14 (minor) Canyon mid-distance.** Fog density was cut in round 3
  (canyon 0.0001, fogMax 0.5). The remaining salmon smear is mostly WS3's vista layer haze,
  but check the aerial chunk once WS3 inks its mid layer.

## WS3 terrain, mid-ground and vista (`next/terrain/`)

- **r4-1 (blocker) Alpine cobalt hump.** The right half of `sky_vista` and the right third
  of the G-alpine-b background are one smooth cobalt hump with a halftone screen. It has no
  ridges, rock, snow cornices or interior ink. It hides the sun-side clouds and most of the
  alpine god rays. Fix: two or three stepped, serrated ridge silhouettes, each with a gold
  cel band on the sun side, blue halftone on the shadow side and an inked ridgeline, sitting
  below the cloud deck.
- **r4-2 (blocker) Canyon hero `canyon_vista_river`.** No sky shows. The mesas are a blurred
  salmon smear, and the cyan river has no ink edge. Mesa layers and river belong to WS3. The
  pink-and-yellow octahedron in the foreground and the framing are listed under other owners.
- **r4-7 (major) Even front lighting on the far vista meshes.** The G-sunset-b centre
  pyramid (a smooth cone with one red blot), the `sky_vista` hump and the G-chasm-b far
  ranges are lit evenly from the front, with no sun-facing rim and no cast shadow. Fix: a
  hard rim band from the sun direction, plus a lit/shadow cel split on every vista mesh.
- **r4-9 (major) Depth layering.** See the shared entry above. Give the vista layers
  explicit value and hue steps, with ink between them.
- **r4-14 (minor) Canyon mid layer.** The mid band between the crisp far mesas and the floor
  is a blurry, low-resolution smear. Give it the same inked mesa treatment as the far mesas.
- **r4-4 (major) Chasm walls, likely WS3 or WS7.** The near and mid canyon walls in G-chasm-b
  are covered in a Voronoi crackle of ink cells that reads as crazy paving. Fix: replace it
  with the blotch-shadow treatment that works on the sunset ranges, plus a few long fracture
  lines that follow the strata.

## WS7 ice chasm kit / WS3 chasm shell

- **r4-12 (minor)** A lime-green crosshatched slope with no form runs down the left edge of
  `cloud_sea_sun`. Fix: recolour it to the cool ice palette and keep lime as a thin rim
  accent only.
- **r4-4**: see above (owner to be confirmed between WS3 and WS7).

## WS10 effects (`next/fx/`)

- **r4-8 (major) Floating specks.** Black specks, small diamonds and four-point sparkles
  float over the river in `canyon_vista_river` and G-canyon-b, and in the sky around the
  rider in G-chasm-b. They read as dead pixels. Likely the ambient dust motes and ice
  glitter. Fix: remove them from distant views, or tint and scale them so they read as dust
  or snow.
- **r4-15 (minor) White diagonal lines.** Thin white lines cross the `sky_vista` hump, the
  mesas in `canyon_vista_river` and the right sky of G-canyon-b. These are speed streaks and
  have been flagged since round 1. Fix: confine them to screen space near the rider.

## Other owners (to be assigned in integration)

- **r4-13 (minor) Nameplate over the chasm sun.** The chasm sun sits behind the ECHO-16
  label, which hides its middle letters. Nameplates are a WS9 riders item (PLAN.md budget
  table). Fix: draw the nameplates above the sun's bloom, or offset tags that overlap the
  sun's screen position. Moving the chasm sun in `sky/params.js` (WS1) is a fallback, but it
  changes WS2's light direction.
- **r4-2 (blocker), the parts outside WS3.** The octahedron in the canyon hero foreground is
  likely a WS4 course pickup or marker. The hero framing (top third should be sky) is the
  `shots.json` staging (WS0/WS11 lead).
- **r4-6, ground part.** The flat orange crosshatched foreground with black rectangle shadows
  in `sky_sun` is likely WS3's sunset track surface or WS8's kit, plus WS2's blob shadows.

## Status of earlier ids at round 4 (for tracking)

The critic marked these "not fixed" in round 4:

- r3-1 (hump): WS3.
- r3-5 (cloud sea): WS1.
- r3-8 (specks): WS10.
- r3-9 (depth layering): WS3 and WS1.
- r3-10 (cirrus): WS1.
- r3-11 (lime slope): WS7 or WS3.
- r3-12 (nameplate): WS9.

Fixed: r3-13 (sunset wedge fan). Fixed earlier: r1-7 (sunset grade), r2-5 (solid sun disc).
