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

## Round 2 (merged ws1-sky + ws2-light best; no shared core/ or backend.js changes)
- Vista detail map: `terrain-vista.mjs` now also writes public/assets/env/<biome>/vista-detail.png
  (1024^2 RGB, 12.5 m texels over the 12.8 km grid: R,G = world normal x,z; B = soft cast-shadow
  visibility for the biome's fixed sun, march limited per biome (SUN table, must match
  sky/params.js; sunset/chasm baked a few degrees higher so the range is not all in shadow)).
  ~1.8-2.3 MB each. Minimal PNG encoder in the generator (no deps). Runtime: vista.js samples it by
  camera-local xz; vista hidden until the texture is loaded.
- Vista shapes: `horn()` pyramidal peaks with nR aretes + cirque bowls, `crest()` ridged detail on
  high ground, 900k erosion droplets, unsharp mask on high ground -> jagged massifs. Alpine hero
  horn az 19 r 3800; sunset 5 horns az 12-66 behind the glacier; chasm 4 horns.
- Vista shading: snow/rock from the per-pixel normal (snowLine per biome) + couloir streak noise +
  flow; sky light x (0.55+0.55 N.y) so shadowed walls keep relief; alpenglow = hue shift of the
  sun term toward glowTint + small additive, and sky fill receding under it; glacier ogives,
  moraine stripes, crevasse fields; canyon benches sage/juniper, river blue-green.
- `uVHaze` (per biome): the aerial chunk sees the vista at haze x its distance (vApWorldPos rewritten
  after fog_vertex). Canyon 0.5 made the mesas/river red and readable; sunset barely changes.
- Snow: corduroy is relief only (6.5 cm ribs + 21 cm swell, footprint-faded, wobbling passes),
  4 rider carve lines sweeping across, 3-8 m groomed swell, no albedo stripes. Glints: 7% of
  2.8 cm cells, only when the jittered facet mirrors the sun, < 14 m (fixes salt-and-pepper).
- Dirt: tan-orange base, braided ruts (7), tyre prints, cracked clods, irregular small pebbles
  (no contact ring: rings read as coins), streaks that survive into the distance.
- Ice walls: columnar Voronoi facets (tVoronoi, 2 scales) with per-cell tilt/tint, crack seams
  faded by pixel footprint, parallax inner layer, drip streaks. Track ice: isotropic scoured
  windows instead of along-track streaks (critic r1-8 "stretched blobs").
- Abyss: `abyss.js` (1 draw, terrainShell): 4 stacked translucent cloud sheets per chasm gap
  (8/20/34/70 m below the deck; lit pink tops -> violet -> deep), worley billows, drift, faded at
  walls/ends; trench floor now -260; FRAG_ABYSS colours darker.
- Shell: removed the screen-derivative bump (2x2-quad blocks = critic's "camouflage pixels"),
  replaced by noise-gradient tilt; canyon strata on all walls; left canyon terrace mix 0.3;
  canyon right rim 8 m off the lip (cliff drops right after the sim bank); alpine/sunset granite
  outcrops in the shader (cover reduced there); snow albedo whiter; shell sun bake >= 15 deg;
  sunset right shell ridge lowered (150 m) so the vista range stands behind it.

## Budget (round 2)
Gate passed high+medium. track 1 / 53k; terrainShell 4-5 (near, far, stream/river, abyss) /
~128k; vista 1 / 57k. Detail textures: 4 x 1024^2 RGBA8 + mips ~ 21 MB GPU.

## Tried / did not work (round 2)
- Screen-derivative bump on the vista (dFdx of noise) -> blocky dithered rock. Removed.
- Sunset alpenglow: gain/tint/haze tweaks barely move H4: the lit faces sit at R=255 with G~B
  (~255,145,135); fog + lavender fill + grade make them salmon-pink, not orange. A debug render
  (green albedo) showed lit faces still get R~200 from specular/post. Needs: less bright lit snow
  (exposure-aware), maybe exclude vista from the in-scatter, or ask WS1/WS2 about sunset fog/grade.
- H2: the right "shoulder" is the sim's own bank (inside |u|<=18.3): the canyon to the right can
  only show beyond it; the rim now drops right after it.

## Next
- Sunset massif: get orange (see above); glacier tongue visibility from H4 (currently hidden).
- Alpine massif reads blue under WS1 fog; more lit faces toward camera (sun az 52 lights the back).
- Chasm: far wall tops look boxy (flat tables) -> irregular tops, icicle fringe at wall lips,
  snow caps; abyss sheets still a bit "carpet" -> more gaps/darker deep layer.
- Canyon: near left wall still smooth mound -> stronger ledges; trail far field still soft.
- Vista detail PNG size (~8 MB total): consider 768^2 or RG-only + separate 8-bit shadow.
