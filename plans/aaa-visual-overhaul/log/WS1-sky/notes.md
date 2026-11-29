# WS1-sky notes (sky, clouds, far ranges) - street-graffiti cel direction

Previous rounds (toy-world direction) are superseded; plumbing kept. This file restarts at the
graffiti direction, round 1.

## Plumbing (unchanged)
- One-draw dome (`sky/dome.js`), shared `apexSkyBase` gradient (also the fog colour), aerial chunk
  (`sky/aerial.js`), per-biome blend + WS11 front in `sky/index.js`, PMREM env per biome change,
  display-referred colours inverted through WS2's registered display curve (`sky/tonemap.js`),
  baked far-range strip sampled in the dome (`sky/pano.js`), instanced cloud cards (chasm sea),
  mist sheets. Draws: dome 1 + mist or cards = 1-2 main, 0 shadow (gate unchanged).

## Approach (graffiti)
- Halftone is DOME-ANCHORED: dots live in (azimuth*cos(el), elevation) space with a cell size
  set per frame from camera FOV and drawing-buffer height (`_screenScale`, quantised to quarter
  octaves so FOV kicks do not make dots swim). `HALFTONE_GLSL` (apexDots, uHalf, uInk, uInkFx) is
  exported from dome.js and reused by pano.js and cards.js. Ink widths scale with viewport height
  (uInkFx.w = height / 941); low tier: coarser dots (x1.35), thinner ink (x0.8).
- Clouds (dome.js cloudBand): per cell a stack of 10 puffs (4 flat-bottomed base, 3 middle, 2
  upper, crown; 6 on SKY_LQ), cauliflower scallops on upper rims (high only), optional ellipse
  base sheet (cloudTail, iq ellipse distance so no fat ink at the tips). Front-to-back ownership:
  first puff containing the pixel owns it; inner ink runs along the edge of any puff in front.
  Cel: highlight / lit / shade bands (cloudHiThreshold, cloudTerminator, cloudToon), terminator
  halftone (shade dots on the lit side) + deep dots in the shade toward the underside; underside
  darkened by height (t -= low*0.3); hard rim on the sun-facing silhouette; outer ink heavier on
  the shaded side (x1.35) and lighter on lit tops (x0.7).
- Sun: hard disc, optional hot core (sunCore share; the post's sun tap needs luma 4..16 at the
  centre, so alpine/chasm keep a core; sunset has none = flat yellow disc), halftone lower-right
  half (sunDiscDots), ring of sky halftone dots (sunRingDots), flat halo. God-ray WEDGES in the
  dome: hard-edged, random width/length/skip per wedge, behind clouds + raysOverCloud on clouds
  and ranges. No extra pass.
- Far ranges (`tools/envgen/skypano.py`, ~45 s alpine/chasm/sunset, 4 s canyon): jagged peak
  groups (asymmetric main cone + 3-6 sub-peaks), zig-zag ridge split lit/shadow face, irregular
  shadow gullies across lit faces + a few lit nicks on shadow faces, gold crest on the sun-side
  silhouette, scalloped snow line, serrated forest foot. Canyon: banded mesas with strata lines,
  gold caps, plum shadow walls, tier lips. The distance PNG is now full-res RGB: r = log distance,
  g = shadow mask (dome lays halftone over it), b = ink (silhouette heavy, ridges/edges thinner).
- Palette per biome in params.js (sampled from targets): alpine #1c3cb4 -> #6a98f0, gold #f9c97e /
  lavender #9a82cc / deep #5c4aa8 clouds; canyon #0a3cb8 -> #5c9cf6, cream/lavender clouds with
  tails; chasm #2416bc -> #c26ee0, pink #ff8cb8 / gold-top / violet clouds; sunset #3a1896 ->
  magenta #b42aa8 -> orange #f2601e, pink-lit streaky clouds, huge yellow sun.
- Haze: panoHaze 0.3 -> ~0.1, fog density lowered, fogMax 0.85, inscatter lower (crisp layers).

## Sun directions changed this round (WS2 / terrain read them from SKY_PARAMS)
- alpine 52/33 -> 30/11 (sun in H1 at target pixel ~1510,60; long low-sun shadows),
- sunset -47/10.5 -> -42/6 (H4 target sun at 330,420; big 4.5 deg disc), chasm and canyon same.
- Camera directions measured: H1 az -8.4 el -13.7 fov 62 (sky shows el ~2..17 deg only),
  H2 -3.8/-19.2/60, H3 -5.6/-13.4/68, H4 -12.1/-0.7/58, G-* ~0/-5/64.

## Budget
Gate passed (high 76-87 gated, medium 61-70); sky draw count unchanged. Dome cost up in cloud
bands (2 cells x 10 puffs with atan for scallops on high; 6 puffs, no scallops on medium/low).

## Tried / did not work
- fwidth() of the light term inside cloudBand (non-uniform flow): replaced by fixed band widths.
- Thin ellipse tails (height 0.11) read as black blades: now 0.17 + proper ellipse distance; the
  sunset tails still read as thin streaks (acceptable: target has streak clouds).
- Sub-peak cones narrower than 0.2 w read as needles.

## Next
- Pano is mostly hidden behind WS3's vista in hero shots; check G shots and tune heights (the
  far ranges should peek above the vista with gold faces + ink, as in the resort target).
- Cloud tops still a bit smooth/round vs. target cauliflower; consider more scallop frequency,
  more top puffs, painted gradient inside the lit band, inner ink only on upper arcs.
- Cards (chasm cloud sea) are pastel after aerial haze; boost saturation / ink, reduce haze.
- Sea rows (dome) restyled with ink + halftone but untested visually (only chasm uses them).
- Rays: consider slight soft falloff inside wedges; sunset rays could be denser.
- Verify the weather-front transition shots and env-map (PMREM) look after the palette change.
