# WS3-terrain notes (track surface, mid-ground shell, vista, water)

## Approach (round 1)
- `src/render/next/terrain/` replaced end to end; interface kept (setTerrain / update / frame /
  heightAt / buildAllNow). No shared core/ or backend.js changes were needed.
- `heights.js` HeightModel: visual height of (s,u). |u| <= 18.3 (sim lip end) is exactly
  `groundY` (re-implemented without getChasmInfo's allocation; bit-exact, guarded by
  `tests/ws3-terrain.test.mjs`). Outside: per-biome flank functions on top of the lip edge,
  blended by a smoothed 55 m weight. Columns beyond 650 m fall to a hazy floor (-460 m).
  - alpine: snow banks, rounded granite mounds, forested valley walls + ridges, stream gully left.
  - canyon: left red-rock wall (world-Y terraced, grows over first 200 m of canyon); right side
    the trail rides a ridge crest: convex shoulder -> cliff -> floor ~-115 m with river channel
    (riverD) -> plateau below trail level with sparse mesas.
  - chasm: ledges, 24-40 m ice cliffs both sides at d~13-19, drop to the cloud sea beyond ~80 m,
    ridged ice spires rising out of it; in the two gaps a -150 m trench between the walls.
  - sunset: left ridge (grandstand side), right valley then ridgeline; glacier mask on valley floor.
- `build.js` ChunkBuilder: allocation-free, row-by-row state machine (time-sliced 1.5 ms/frame in
  index.js). Grid normals, baked AO (grid concavity + 2 macro samples), baked sun visibility
  (march toward the biome's sun from sky/params.js, elevation clamped >= 10 deg), albedo +
  ground-cover coverage (aTCol), aTMat = (trackMask, AO, sunVis, abyss).
- `ring.js` ChunkRing: N chunk slots in ONE geometry, slot = c mod N, commit = copy + addUpdateRange.
  Rings: track (32 m chunks, ds 1, |u|<=20 + skirts, ~53k tris), shellNear (32 m, ds 2, hole over
  track), shellFar (96 m, ds 8, full width incl. track strip; rows under the built near run are
  sunk 45 m via uTSink so LODs never z-fight and holes never show). Far ring covers s-96..s+1150.
- `material.js` Terrain family = MeshStandardMaterial + one 'terrain' hook (aerial + CSM chain via
  core/materials.js). One program for track+shell (2 material instances: near/far, own uTSink).
  Baked-at-load 256px RGBA noise (value fbm / fine fbm / white / worley) + canyon strata strip.
  Snow: 2-octave corduroy (normal tilt across u, derivative-faded), groomer-pass seams, trough
  darkening, wear patches, glints (48/m grid, <22 m), wrap light, blue/violet shadow tint on
  indirect. Dirt: ruts + tyre prints with knobs, damp darkening, washboard, sparse tinted pebbles,
  grit. Ice: drifts vs polished ice, parallax inner layer, crack lines. Shell: biplanar detail,
  canyon bedding strata, ice-wall streaks/glow, forest crown speckle, derivative bump.
  Abyss: after opaque_fragment, violet + drifting cloud wisps by baked abyss amount; the sim's
  -42 m gap floor under the track is forced ~0.96 abyss so it reads as fog, not ground.
- `vista.js` + `tools/envgen/terrain-vista.mjs`: per-biome 12.8 km eroded heightfield (droplet
  erosion), sampled onto a camera-centred polar mesh 480x60 (dense forward, ~57k tris, 1 draw;
  2 during biome blend with 4x4 Bayer cross-fade). Conservative max-footprint sampling keeps
  silhouettes. Baked normals, horizon AO, snow/rock/veg masks, glacier (sunset) / river (canyon)
  mask. Vista base plane = VISTA_BASE[biome] below the camera (canyon 260, others 420).
  Alpenglow gain on high slopes facing the sun's horizontal direction (sunCol^2, sunset 2.8).
  Files: public/assets/env/<biome>/vista.bin (394 KB each). Regenerate:
  `node tools/envgen/terrain-vista.mjs [--biomes x,y] [--preview dir]` (~15 s total).
- `water.js`: canyon river + resort stream ribbons (1 draw each, built once per biome instance),
  Standard + 'water' hook: 2 scrolling normal layers, Fresnel sky tint, depth tint, bank foam.

## Budget (measured round 1)
track 1 draw / 53k tris; terrainShell <= 4 draws / ~123k (near, far, river, stream);
vista 1 draw / 57k (2 in transitions, 114k). Shadow draws 0 (terrain never casts).
Build cost in V8: track chunk ~16 ms, near-shell chunk ~17 ms, far chunk ~8 ms (sliced by row)
=> ~1 ms/frame at 60 m/s.

## Learned / did not work
- From the trail (2.3 m camera inside the sim's dished bowl + lip, track descending 26%) NOTHING
  below the local track plane beyond the lip is visible. A shell canyon/river is invisible from
  H2; the canyon_vista_river crop can only be served by the vista (constant depth below camera)
  and by features rising above the track plane. Hence the vista river + lower canyon VISTA_BASE.
- Squared ridged noise for near outcrops = faceted "crystal" spikes. Use smooth fbm mounds.
- Strong terrace sharpness on a 2-5 m grid looks like pixel stairs; keep sharp ~0.7, mix 0.55.
- AgX path-to-white eats a strong warm boost (alpenglow went white at gain 4.5): use sunCol^2.
- Current WS1 fog washes everything 0.5-1.5 km out (forest painting is there, verify with fog
  tuned). Forest/strata look depends heavily on WS1 density; re-check when ws1 best changes.
- H4 camera sits inside the legacy kicker deck (WS4) so the sunset foreground crop can't be judged.

## Next
- Re-check all crops after merging ws1/ws2 best (fog density, exposure, sun dirs).
- Snow: brighter, more contrast in grooves under the final sun; carved-edge snow on lip/banks.
- Vista: sharper ridges (more radial rings 2-4.5 km), ridge cast shadows baked at load, alpine
  forest band on the massif foot, canyon mesa silhouettes stronger, chasm peaks vs WS1 cloud sea.
- Alpine shell: break up flat banks (snow pillows/drifts), stream waterfall steps near rail.
- Sunset glacier visibility from H4 camera; violet shadows on shell snow.
- Medium tier: consider fewer vista rings / shell columns (tri budget fine, draws fine).
