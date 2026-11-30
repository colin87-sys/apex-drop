# WS3-terrain notes (track surface, mid-ground shell, vista, water): graffiti cel restyle

## Direction (from round 1 of the graffiti loop)
Street-graffiti cel shading x chunky stylised hero shapes. Targets: plans/aaa-visual-overhaul/targets/
target_*.jpg. Snow = cool pure white lit, hard blue-violet shadow band with a halftone dot screen;
canyon dirt saturated orange with plum shadow; rock in rust/ochre/plum bands with ink; chasm ice
electric blue facets, cyan tops, violet undersides; jagged peaks with hard lit / shadow faces.
The old toy-diorama palette and soft ramp are gone. Plumbing kept: ring-buffer streaming (track /
shellNear / shellFar, one draw each), Rift wall column warp, shellNearDs low-tier knob, vista
weather-front swap, water, abyss, CSM receive.

## Approach (all in-shader, no extra draws or passes)
- `material.js` TOON_LIGHT (shared by terrain, vista, water) is now a **hard 2-tone cel ramp**:
  - tK = sun term (N.L x CSM shadow) / fully lit facing surface (as before), x baked tVis.
  - band = smoothstep(edge +- fwidth) => crisp, antialiased cel edge (edge 0.1 terrain, 0.14 vista).
  - lit = litAlb x light level x (key hue at 30%) x uTLook.x (1.4: lit snow reads ~245 white);
    shadow = shadow albedo x light level (deep saturated colour, never a darkened lit colour).
  - **halftone** `tDots(r)`: screen-space 45 deg dot grid, cell = uTDot.x px (5.5 px at 1080 rows,
    scaled with drawing-buffer height; low tier 7 px). In shadow: dots of a deeper, more
    saturated shadow colour (shd^2 x 1.25), radius grows with "turned away from sun" (raw N.L)
    and with AO. Lit side: shadow-coloured dots in a narrow ramp past the terminator (width
    tBandE.y = 0.17; wider ramps dotted all low-sun snow in sunset / chasm), fewer far off.
  - Shared uniforms `TOON_UNIFORMS` {uTDot, uTLook}, GLSL prelude `TOON_PARS`; each of the three
    hooks Object.assigns them. Surfaces must declare `float tHT` (halftone weight).
  - WS2 has no shared halftone/ink chunks yet (still toy notes on aaa/best/ws2-light). When they
    land, swap tDots / the band edge for theirs and keep our palettes.
- Palette `TERRAIN_PALETTE` now 7 slots x (lit, shadow) per biome: ground, groomed, bank (steep
  ground + dark sweeps; was the berm stripe), rock, veg, ice, streak. uTPal[56].
- **No berm stripe**: groomed -> off-piste is a wide gradient over |u| 13..20 m (old crisp band
  at 16.5-18.7 m read as a lilac stripe).
- **Carve streaks + sweep strokes** in track (s,u) space: broad 3.4 m sweep bands (dark -> bank
  colour, light -> streak colour, dirt x1.6), and thin tapered streaks (0.75 m cells, 3-12 m long
  segments, 40% on), fwidth-faded so they never alias at distance. uTDot.z scales both.
- **Paint splats** (decal layer inside the terrain shader): `NextTerrain._splats(game)` reads
  `game.course.forks[].lanes[]` (sim data, no WS4 dependency) and writes up to 16 vec4 uniforms
  (s mod 2048, u, radius, neonIndex + seed). One splat 13 m before each lane feature (R 5.2,
  lane colour), plus kicker landing (+26 m) and rail exit (+5 m). Shader: blob with sine lobes +
  sharp spikes, droplets per angular sector, stretched down the fall line; only |u| < 24.
  Neon: rail #22e6ff, kicker #ffd21f, rings #c6ff2e, smash #d74f19, star wall/pipe #ff2e88.
- **Rock / ice facets**: Voronoi in side projection (xz on flat-ish faces): per-cell normal tilt
  (hard facet bands), per-cell tone, and **in-shader ink** on cell borders (exact border distance,
  second Voronoi pass), broken and varied (each cell inks its own side at its own weight; ice
  most cells, rock ~40%). Rock cells 20x24 m, ice 15x22 m. Canyon rock bands get ink lines at
  band borders. Ink colour near-black plum. uTDot.w = ink strength; low tier 0 => skips the
  Voronoi border pass entirely (cost).
- Ice: electric blue lit, violet shadow, facets facing the sky go cyan (#33dfff-ish).
- Canyon bands: rust / ochre / orange / plum (the cream band read beige, replaced).
- **Jagged flanks** (`heights.js`): alpine and sunset (left) valley walls get squared ridged
  crests (+210 / +170 m over d 110..440 m). Alpine/sunset rock classification moved to steeper
  slopes (ny 0.36..0.5) so the crests stay mostly snow with blue rock on the cliffs.
- **Vista** (`tools/envgen/terrain-vista.mjs`, regenerated alpine + sunset): domes replaced by
  faceted 3-5 face peaks with tighter bevels (26-40 m), a shoulder ring in front of the heroes,
  snow line lowered (alpine 440, sunset 480), normal stencil r*0.02 (22-100 m) for crisper
  faces. Palette: gold-cream lit snow, blue rock, indigo forest (alpine); canyon haze cut to 0.12
  with thin layers (it washed the mesas pink); chasm and sunset retuned.

## Budget (gate PASSED, high + medium, H1-H4, G-chasm-a/b, G-canyon-b)
High gated 57-87/200, medium 53-70/140. Triangles unchanged (same grids, same vista mesh).
No draws, passes or textures added. Shader cost: splat loop (<=16, early-out by radius, track
pixels only), Voronoi 2 x 9 cells on rock/ice pixels (low tier 1 x 9), a few hashes for streaks.

## Known issues / not mine
- **Long straight lilac band behind the rider (critic r1-10)**: it is the WS10 carve trench
  (`src/render/next/fx/trench.js`, multiply-blended band, ~135 m in staged shots). Outside my
  lane (fx/ is not on my edit list). Needs the FX owner (or lead) to shorten / break it up, or to
  hand carve marks to the terrain streaks. Terrain itself no longer draws any stripe.
- H1: the near-left hill ahead shows canyon orange/green: the sim's 55 m biome blend at s 785-840
  on the shell (vBio from s). Looks odd in a frozen hero frame; maybe fade flank palette with WS11.
- Canyon vista still a bit pink-washed: WS1 aerial haze on top of ours.
- H4 camera sits inside the kicker deck (shot staging / course).

## Tried, did not work
- Lit-side dot ramp 0.4 wide: with a low sun (sunset 15 deg, chasm 18 deg) flat snow sits at
  tK ~0.26-0.3, so the whole slope was dotted (noisy). Now 0.17.
- Small Voronoi cells (7-9 m) with ink on every border: read as cracked tiles / honeycomb.
- Streak segments 6-24 m: read as long CG lines to the vanishing point.

## Next
- Canyon dirt still too flat: add tyre ruts / darker damp bands and stronger dry-brush strokes.
- Spray-paint tags / crown motif / stencil chevrons on the snow at forks (atlas or SDF in shader),
  coordinate with WS4 lane decals so they do not double up.
- Vista: in-shader silhouette ink on steep faces (post ink fades out by 280 m), halftone tuning
  on far faces, canyon mesas chunkier with ink bands.
- Use WS2 shared halftone / ink chunks once they exist; align dot size and ink colour.
- Painted gradient on big snow fields (cool at the edges, warm near the sun side).
