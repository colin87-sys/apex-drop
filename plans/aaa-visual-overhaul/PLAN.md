# APEX DROP: AAA visual overhaul plan

This is the execution plan for making the game's environments, lighting, sky, props and
overall image match the four target screenshots in `targets/`, while holding 60 fps with
plenty of headroom and 64 riders on screen.

It is written for the thread that will execute it. Read sections 1 to 6 once, then work
through section 7 in the order given in section 9. The machine-readable companions are:

| File | What it holds |
|---|---|
| `budgets.json` | Every hard performance number, per quality tier and per category |
| `shots.json` | The deterministic camera shots used for every comparison |
| `targets/*.jpg`, `targets/crops.json` | The four targets and the regions each piece must beat |
| `CRITIC.md` | The complete brief, rubric and output format for the visual critic |
| `baseline/` | Where the game is today: four screenshots and measured numbers |
| `../../tools/visual/baseline-measure.mjs` | Working capture and draw-call counter to build the harness from |

Lossless copies of the targets are in the project files at
`/mnt/project-files/aaa-visual/targets/*.png`. Use those for critic rounds; the JPEGs in
the repo are there so the plan is self-contained.

---

## 1. Goal, constraints, non-goals

**Goal.** Each of the four biomes reads as the same game, at the same quality, as its
target screenshot, both from the staged hero camera and from the normal chase camera
during play.

| Target | Biome (`BIOMES[i].id`) | Track range (m) | Vehicle in shot |
|---|---|---|---|
| `target_snowboard_resort` | `alpine` | 0 to 840 | snowboard |
| `target_mtb_canyon` | `canyon` | 840 to 1680 | bike |
| `target_wingsuit_ice` | `chasm` | 1680 to 2520 | wingsuit |
| `target_slopestyle_sunset` | `sunset` | 2520 to 3360 | skis |

The targets are concept renders of features the game already has: the resort shot shows
a cyan Flow Rail, a yellow Mega Kicker and a magenta Star Wall with three gold stars,
which is exactly one three-lane fork. The ring, the crates with coral chevrons and the
painted kickers are the game's Sky Rings, Smash Lane and kickers. So this is a re-skin
and a world build around existing gameplay, not a redesign.

**Hard constraints (from the person).**

1. 60 fps with plenty of headroom. We define that as: the frame's real cost stays at or
   under about 60% of the 16.7 ms budget on the reference devices (section 5).
2. A strict draw-call budget: at most 200 GL draw calls per frame on desktop and 140 on
   mobile, all passes included. Today the game issues 744 to 1,793.
3. 64-player multiplayer: 63 remote riders must fit inside that same budget (section 6).

**Rules that follow from those.**

- Gameplay does not change. Nothing under `src/sim`, `src/net`, `src/input`, `src/audio`,
  `src/meta` or `src/ui` is edited by a visual work stream. Visuals conform to the sim:
  the track surface inside the playable width must match `terrain.groundY`, and every
  feature keeps the dimensions the sim gives it (rail path, kicker length and lip height,
  ring radius, crate positions). `npm test` passes at every commit.
- The lane colour code stays: rail cyan, kicker gold, rings emerald, smash coral, star
  wall pink. A prettier feature that a player cannot read at 100 m is a regression.
- Stay on `THREE.WebGLRenderer` (WebGL2), three 0.187. No WebGPU or TSL migration: it
  would put mobile support and the models work at risk for no gain we need.

**Non-goals.** Rider and vehicle models (owned by the models thread, PR #2), HUD and menu
design, netcode (the server currently caps a room at 32 humans; raising it to 64 is a
server change, not a rendering one; the renderer is built and tested for 63 remote riders
whether they are humans or bots), audio, new gameplay.

---

## 2. Where we are (measured)

Measured with `tools/visual/baseline-measure.mjs` at 1672 x 941, 63 remote riders in view.
Full numbers in `baseline/metrics.json`, screenshots in `baseline/`.

| Shot | GL draw calls / frame | Triangles / frame | Scene meshes | Shadow casters | Materials |
|---|---|---|---|---|---|
| alpine, s=300 | 1,793 | 108k | 1,801 | 1,356 | 120 |
| canyon, s=1140 | 744 | 84k | 849 | 470 | 120 |
| chasm, s=1988 | 1,002 | 88k | 1,009 | 673 | 107 |
| sunset, s=2824 | 1,563 | 93k | 1,639 | 1,069 | 108 |

What that says:

- **Draw calls are the problem, triangles are not.** The game spends up to 1,800 calls to
  draw about 100k triangles. Every pine is 11 separate meshes, every cliff 9 boxes, every
  gate 10 boxes, and none of it is instanced. The whole AAA budget is sitting unused: we
  can afford roughly fifteen times the triangles at a ninth of the draw calls.
- **Why it looks cheap** (see `baseline/*.jpg` next to the targets): flat-shaded facets and
  visible primitives everywhere; nothing beyond 44 m either side of the track except two
  low-poly mountain rings; milky uniform fog; one 1024 px shadow map covering 22 m, so
  nothing past the rider is grounded; untextured snow; canyon walls are stacked boxes with
  a stretched texture; the ice biome contains no ice at all (it reuses pines and snow);
  the sunset biome is a single orange wash.
- **Per-frame CPU waste:** the terrain ribbon rewrites all 2,208 vertices and recomputes
  normals every frame; `terrain.toWorld` allocates an object per call and is called
  several times per rider per frame; scenery is built and destroyed as hundreds of
  individual meshes while streaming.
- **Remote riders** already have a two-tier scheme (8 detailed units of about 15 meshes
  each, the rest as 3 instanced boxes). The idea is right, the look and the cost of the
  detailed tier are not.

---

## 3. Where we are going: the four looks

What each target is made of. Every work stream in section 7 points back here.

**Qualities all four share.** Smooth organic forms with dense mid- and high-frequency
detail. Saturated, graded colour with distinctly coloured shadows. Strong depth layering:
foreground, a full mid-ground world, haze-separated ridges, sky. Soft-edged sun shadows
that ground every object. Bloom only on emissives and the sun. Gameplay features painted
in bold, readable colour.

**Resort (`alpine`).** Sun high, front-right. Deep azure sky, a few small cumulus low on
the horizon, a mist bank in the valley. One dominant jagged massif right of centre: snow
with dark rock on steep faces, blue haze, forested lower slopes. Left: timber and stone
chalets with snow roofs, yellow umbrellas, a deck with people, a pink banner; chairlift
towers, cable and chairs crossing the upper left. Foreground: tall spruce with snow on
the boughs, granite boulders with snow caps, a turquoise stream with a small waterfall
under the rail. Piste: groomed corduroy whose grooves converge in perspective, long
blue-violet tree shadows across it, a carved spray arc. Features: glossy cyan tube rail
on posts, white kicker with yellow painted edges, magenta quarter wall with a white
starburst and three floating gold stars, yellow course flags.

**Canyon (`canyon`).** High sun, front-left, cloudless saturated blue sky. Red-orange
sandstone with strong horizontal bedding and bands of turquoise mineral staining. A
natural rock arch spans the trail with a banked timber wall-ride running through it. A
blue steel curved bridge on the right. Packed orange dirt trail with tyre texture,
rollers and tabletops; coral chevrons painted on the smash lane; timber crates striped
coral. Gnarled juniper, grey-green sage, yellow flowers, loose rocks and pebbles. On the
right the ground falls away into a deep canyon: a blue-white river, green trees along it,
mesas and buttes receding into blue-violet haze. Dust roost behind the rear wheel.

**Ice chasm (`chasm`).** Low sun, upper right, with a starburst and warm rim light. Pastel
sky, peach and pink at the horizon to blue above, and a thick cumulus cloud sea lit pink
from the side. Towering translucent turquoise ice cliffs and two leaning ice shards:
vertical fracture lines, inner glow, white snow caps, icicles. The abyss below fades into
violet fog with cloud in it. Dark rock ledges with moss and magenta alpine flowers. The
ring is a large segmented neon-green light ring in a grey mechanical frame with coral
clamps, blooming and spilling green light. Orange and teal feather flags. Twin lavender
jet trails from the wingsuit.

**Sunset stadium (`sunset`).** Sun on the horizon, left. Sky from orange through pink and
magenta to violet, with streaked, under-lit cloud. Alpenglow: sun-facing peaks hot
orange-red, shadow sides violet; a glacier winding down the valley; lavender mist bands
between ridges. Snow tinted pink-lavender with violet shadows and warm rims. Timber
grandstands on both sides with roofs, warm interior light and a colourful crowd; lattice
floodlight towers with blooming lamp arrays; tall purple and lime flags. Kickers and
landings painted purple, lime and yellow; a pink star wall; a teal rail; small purple and
lime gate flags. Dark spruce with warm rim light.

---

## 4. Technical direction

These decisions are made. A work stream may deviate only by showing the lead a cheaper
way to the same picture.

### 4.1 A new render backend beside the old one

Build the new renderer under `src/render/next/` and select it at boot with `?gfx=next`
(dynamic import, so legacy players download none of it). `src/main.js` talks to one
`RenderBackend` interface; the `legacy` backend wraps today's classes untouched.

Why: the cloud container has no GPU, so real frame times can only be measured on real
devices, and the simplest way to get a build onto real devices is the live site behind a
flag. It also gives an instant A/B in the harness, a one-line rollback, and it keeps this
work out of the files the models thread is editing. When the final gate passes, flip the
default and delete the legacy modules (that flip needs the person's go-ahead).

The local rider (`RiderRig`, `wearables.js`) is shared by both backends and stays owned
by the models thread. The new backend adopts its materials (section 4.4) instead of
changing them.

```
src/render/backend.js            createRenderBackend(kind, ctx) -> RenderBackend
src/render/next/
  core/quality.js                tiers (high / medium / low), auto-scaler
  core/budget.js                 per-category draw counters, ?debug=budget overlay
  core/instancing.js             SBandPool (4.3)
  core/atmosphere.js             shared uniforms: sun, fog, wind, time
  core/materials.js              material registry and shader-chunk composition (4.4)
  core/assets.js                 per-biome manifests, loading, streaming
  sky/                           WS1
  lighting/                      WS2 (lights, shadows, post, grade)
  terrain/                       WS3 (track surface, mid-ground shell, vista)
  course/                        WS4 (gameplay features)
  biomes/alpine.js canyon.js chasm.js sunset.js     WS5 to WS8
  riders/                        WS9 (remote riders)
  fx/                            WS10
tools/visual/                    capture, compare, budget gate, bench (WS0)
tools/envgen/                    build-time generators for environment assets
public/assets/env/<biome>/       generated meshes and textures
```

### 4.2 One sun, no extra passes

- Lights: one directional sun, one hemisphere light, one prefiltered environment map per
  biome. No point or spot lights anywhere. Floodlights, the ring, pads and lamps are
  emissive surfaces plus bloom plus additive glow cards.
- Shadows: cascaded shadow maps from `three/addons/csm/CSM.js`, 3 cascades on high, 2 on
  medium, 1 plus blob decals on low. The near cascade updates every frame, the middle
  every 2nd, the far every 4th (`shadow.autoUpdate = false` and set `needsUpdate` on the
  chosen frames). Only instanced shadow proxies cast (opaque low-LOD shapes, never
  alpha-tested foliage cards). Terrain receives but never casts; its self-shadowing is
  baked into vertex colour.
- No additional scene renders: no reflection, refraction, transmission or depth pre-pass.
  Ice and water fake it in the surface shader (Fresnel, thickness tint, scrolling normals).
- Post: one half-float scene target, a small bloom chain, then a single final pass that
  does tone mapping, the per-biome grade, vignette, sharpening and anti-aliasing. The
  grade is parametric (lift, gamma, gain, saturation, split-tone, contrast pivot) so it
  blends continuously between biomes and is quick to tune in a critic loop.
- Fog and aerial perspective are computed inside the surface shaders (distance plus
  height falloff plus sun in-scatter), not as a pass.

### 4.3 Everything repeated is instanced, ordered along the track

The world is a ribbon along the track distance `s`. `SBandPool` exploits that: for each
kit item it holds three `InstancedMesh` objects (LOD0, LOD1, impostor), with instances
kept sorted by `s` in a ring buffer. Streaming in and out is moving the head and tail.
LOD is decided by distance along `s` with hysteresis, so only instances crossing a band
edge are touched each frame. No per-instance frustum tests, no scene-graph churn, no
allocation while streaming.

- Any prop that appears more than three times is instanced. Unique set pieces are capped
  at three visible at once.
- `BatchedMesh` is used only where it replaces six or more `InstancedMesh` objects, and
  only when `WEBGL_multi_draw` is present. Without that extension three.js falls back to
  one draw call per instance, so every `BatchedMesh` user must ship an `InstancedMesh`
  fallback and pick at boot.
- Nothing may pop inside 500 m. Instances scale or dither in beyond that, and LOD swaps
  cross-fade by dither.
- Terrain is built in chunks once, when a chunk enters range, on a worker or time-sliced
  to 1.5 ms per frame. No per-frame vertex rewrites.

### 4.4 A small, shared set of materials

Every lit material is created through `core/materials.js`, which composes the shared
shader chunks (fog and aerial perspective, CSM, wind, snow cover) into one
`onBeforeCompile` chain. CSM also patches `onBeforeCompile`, so hooks must be chained
through the registry, never assigned directly. `adoptMaterial(mat)` applies the same
chain to materials made elsewhere (the rider's).

Families, each one shader program plus a few defines, 40 programs at most in total:
`Terrain` (snow, dirt and ice in one shader), `Rock` (triplanar strata), `Ice`, `Foliage`
(alpha test with alpha-to-coverage, wind sway, snow-on-top), `Kit` (wood, paint, metal on
one atlas with vertex-colour tint), `Neon`, `Decal`, `Water`, `Crowd`, `Cloud`, `Vista`,
`RiderPalette`, `Particle`. Distant LODs and the medium tier use Lambert variants.
Compile every program for a biome up front with `renderer.compileAsync` so nothing
hitches on first use.

### 4.5 Assets are generated in the repo

No external asset sites are reachable from the cloud container (Poly Haven, ambientCG and
blender.org are blocked) and there is no Blender binary. So environment meshes and
textures are generated by code at build time and the outputs are committed.

- Reuse the models thread's Node modelling kit from PR #2 (`tools/models/lib/kit.mjs`,
  `glb.mjs`: lofts, lathes, tubes, warps, vertex colour, quantized GLB writer). Put
  environment generators in `tools/envgen/` and write to `public/assets/env/<biome>/`.
- Generators are seeded and deterministic. Author high, then derive LOD1, LOD2 and shadow
  proxies with the meshopt simplifier (bundled in three's `libs/`, also on npm).
- Prefer geometry, vertex colour and small tiling detail textures (512 to 1024 px albedo,
  normal, packed roughness/AO) over large unique textures. Bake textures either in Node
  or in a headless Chromium page (Playwright is preinstalled) and save as WebP.
- KTX2 compression is optional: `ktx2-encoder` exists on npm but is unproven here. WS0
  spends at most an hour on it. The texture budgets in `budgets.json` assume no
  compression, so nothing depends on it.
- `pip install bpy` appears to be available if a builder truly needs Blender Python, but
  it is unverified here; do not plan around it.

### 4.6 Quality tiers and the auto-scaler

Three tiers: `high` (desktop default), `medium` (mobile default), `low` (floor). The
auto-scaler watches frame time over one-second windows and, with hysteresis, first moves
resolution scale between 0.6 and 1.0, then sheds features in a fixed order (light shafts,
far cascade, ground-cover density, crowd density), then drops a tier. `?tier=` forces one.

---

## 5. Budgets and how they are enforced

All numbers live in `budgets.json`. The headline numbers:

| Per frame, worst case | Today | high | medium | low |
|---|---|---|---|---|
| GL draw calls, all passes | 744 to 1,793 | **200** | **140** | **100** |
| Triangles, all passes | 78k to 108k | 1.5M | 700k | 350k |
| Shadow cascades | 1 (22 m) | 3 | 2 | 1 + blobs |
| Shader programs | not tracked | 40 | 32 | 24 |
| Texture memory | not tracked | 200 MB | 96 MB | 64 MB |
| JS frame work, p95 | not tracked | 4 ms | 6 ms | 6 ms |
| GPU frame time, p95 (real device) | not tracked | 9 ms | scaler holds res scale >= 0.85 | same |
| Frames over 16.7 ms in the bench | not tracked | 1% | 2% | 2% |

Planned split of the 200 on high (leaves 36 spare):

| Category | Main pass | Shadow passes | Triangles |
|---|---|---|---|
| Sky, sun, clouds, cloud sea | 4 | 0 | 15k |
| Far vista | 4 | 0 | 120k |
| Mid-ground terrain shell | 6 | 0 | 150k |
| Track surface, lane decals, carved tracks | 4 | 0 | 60k |
| Biome scenery kit and set pieces | 30 | 16 | 500k |
| Course features | 18 | 8 | 120k |
| Local rider and vehicle | 10 | 3 | 80k |
| 63 remote riders, everything included | 22 | 5 | 200k |
| Effects | 10 | 0 | 40k |
| Post | 13 | 0 | 0 |
| Reserve | 8 | 3 | 65k |
| **Total** | **129** | **35** | **1.35M** |

**Enforcement.** Three layers, none of them an opinion:

1. *Automatic proxy gate, every round, in the container.* `npm run budget` renders the
   gameplay and hero shots on each tier with 63 riders and fails if any shot exceeds any
   number in `budgets.json`: draw calls and triangles counted at the GL layer, programs,
   textures and geometry bytes from `renderer.info`, plus zero console errors and zero
   shader compile warnings. Every renderable carries `userData.budget = <category>` so the
   overlay and the gate can report per category. A failed gate ends the round before the
   critic runs.
2. *Allocation check.* A 20-second scripted run with the heap sampled: steady-state growth
   in the render update path must be zero (sawtooth under 1 MB per 10 s).
3. *Real-device bench, at the two checkpoints in section 9.* `/?gfx=next&bench=1` flies a
   fixed 60-second path through all four biomes with 63 riders and reports p50, p95 and
   p99 of JS frame work, GPU time from `EXT_disjoint_timer_query_webgl2` where the browser
   has it, dropped frames, and where the auto-scaler settled. It shows the result as JSON
   with a copy button. The container cannot run this meaningfully (Chromium there renders
   on SwiftShader), so it runs on the person's devices via the live site behind the flag.

Reference devices: an integrated-GPU laptop (Apple M1 or Intel Iris Xe class) at 1080p for
high, and an iPhone 15-class phone for medium (confirmed by the person on 2026-11-29; they
play on a 17 Pro Max but the game should target the more common iPhone 15 class).

The banned list in `budgets.json` is part of the gate. WS0 adds lint-style checks for the
ones that can be detected (transmission, extra lights, non-instanced repeats, texture size).

---

## 6. Sixty-four players

PR #2 makes a full outfit 35 to 45k triangles and a vehicle 13 to 33k, in up to 8
material slots plus head and vehicle. One full-detail rider is 50 to 78k triangles and
around 10 draw calls. Sixty-three of those would be 3 to 5 million triangles and 600
draw calls, so full detail is for the local player only.

| Tier | Who | Draw calls | Triangles each | Shadow |
|---|---|---|---|---|
| T0 local | The player | 10 | up to 80k | Real, via a 3-draw shadow proxy |
| T1 hero | Nearest 6 within 45 m, humans first | 2 each (body, vehicle) | 15k (LOD1) | Real in the near cascade inside 25 m, blob beyond |
| T2 pack | Everyone else within 220 m | 2 in total (4 on the fallback path) | 1.5k (LOD2) | Instanced blob |
| T3 impostor | 220 to 600 m | 1 in total | 2 | None |
| Shared | Nameplates, markers, blob shadows | 1 + 1 + 1 | | |

That is 22 main-pass calls and about 200k triangles for all 63, against roughly 130
meshes today.

How each tier gets cheap:

- **One draw per rider body.** At merge time, write each vertex's material slot into a
  vertex attribute and render the merged outfit with a single `RiderPalette` material that
  looks up colour, roughness, metalness and emissive from a small data texture indexed by
  slot and colourway. The SIGNATURE colourway reads the baked vertex colour instead. This
  needs nothing from the models thread except that slot names stay stable.
- **T2 as one batch.** A `BatchedMesh` holding the LOD2 of every head, top, bottom, feet
  and vehicle, drawn in two multi-draw calls for all pack riders. Per-part matrices are
  computed on the CPU: 57 riders times 5 parts is trivial. Fallback without
  `WEBGL_multi_draw`: four `InstancedMesh` archetypes, one generic rider-on-vehicle per
  vehicle type, tinted per instance.
- **T3 impostors.** One instanced billboard draw from a 1024 px atlas (4 vehicles x 8 yaw
  angles x 2 poses), baked at load from the T2 archetypes, tinted per instance.
- **Nameplates in one draw.** One instanced quad batch sampling a 2048 x 1024 canvas
  atlas with 64 slots; a slot is redrawn only when its text changes. Show the nearest 24
  humans within 120 m, faded by distance.
- **LODs.** Generated at build time from the PR #2 meshes with the meshopt simplifier (or
  a `--lod` option in `tools/models/build.mjs`, to be agreed with the models thread).
- **CPU.** One pass over the riders per frame, 0.6 ms for 63, zero allocation: add
  non-allocating `toWorldInto(out, s, u, h)` style helpers beside the existing terrain
  functions (additive, sim behaviour unchanged). Tier assignment has 10% hysteresis and
  T2/T3 cross-fade by dither. T3 matrices update every second frame.
- **Effects.** Only the nearest 12 riders emit spray, dust or jet trails, into the shared
  particle buffers. No per-rider draw calls.

Worst case to test: `pack63` in `shots.json`, all 63 flagged human with names, packed
into 90 m.

---

## 7. Work breakdown

Twelve work streams. Each one is owned by one builder agent, has files only it may edit,
and (except WS0 and WS11) runs its own critic loop as defined in section 8. "Focus"
lists the rubric dimensions whose weight is doubled for that piece.

### WS0. Foundation and harness (lead; serial; must land first)

No critic loop. Its gates are functional.

1. Rebase on `main` after PR #2 merges (or branch from it), so the new models and
   `tools/models/` are present.
2. `RenderBackend` interface, `legacy` wrapper, `?gfx=next` switch, empty `next` backend
   that draws the local rider on a grey plane. `src/main.js` references neither backend
   directly afterwards.
3. `core/`: quality tiers and auto-scaler, budget counters and overlay, `SBandPool`,
   atmosphere uniforms, material registry with CSM-safe hook chaining and `adoptMaterial`,
   asset manifests.
4. Shot staging: `?shot=<id>&hud=0&seed=229&tier=high` and
   `window.__apexDrop.shot(id)` returning a promise that resolves only when every asset
   is loaded and two frames have rendered. Shot mode freezes game time and replaces
   `Math.random` in render code with a seeded generator, so captures are repeatable.
   Support the rider layouts and camera modes in `shots.json`.
5. Tools: `npm run shots`, `npm run budget`, `npm run compare` (cuts the crop from ours
   and the target, writes the side-by-side sheet, and logs three supporting numbers: mean
   Lab colour difference of the 8 x 8 downsample, luminance histogram distance, and edge
   energy ratio as a richness proxy), `npm run contact` (3 x 3 temporal sheet), and the
   bench page. Start from `tools/visual/baseline-measure.mjs`.
6. Align the four hero cameras to the targets, then freeze `shots.json` and `crops.json`.
7. Calibrate the critic as described at the end of `CRITIC.md`.
8. A "grey kit" debug override (every material neutral grey) for judging light alone.

Done when: `?gfx=legacy` is pixel-identical to `main`; `npm test` passes; all four tools
run in the container; the critic calibration lands in range; an empty `next` scene
reports under 30 draw calls.

### WS1. Sky and atmosphere

Owns `next/sky/`. Depends on WS0. Focus: colour, atmosphere.
Target crops: `sky_vista`, `sky_sun`, `cloud_sea_sun`. Budget: 4 draws, 15k triangles.

- One sky-dome shader per frame: gradient by sun elevation with per-biome colours, a sun
  disc with a soft corona, and two layers of procedural cloud painted in the shader (high
  cirrus streaks, low cumulus near the horizon), lit by the sun direction so the sunset
  clouds glow from underneath.
- Cloud sea for chasm and valley mist for the others: two or three parallax layers of
  soft noise below the camera, depth-faded where they meet terrain. Instanced cloud cards
  for the few big cumulus shapes.
- Fog and aerial perspective chunk: distance and height falloff, sun in-scatter, a
  separate tint for the abyss in chasm. This chunk goes into every lit material through
  the registry, so WS1 owns how depth reads in every other piece.
- One small prefiltered environment map per biome, generated once at load from the sky.
- Per-biome parameters live in the biome files; WS1 provides the schema and defaults.

### WS2. Lighting, shadows, post and grade

Owns `next/lighting/`. Depends on WS0, shares uniforms with WS1. Focus: lighting, colour,
polish. Target crops: the `full` crop of all four. Budget: post 13 draws, shadows per
section 4.2, at most 3.0 full-resolution-equivalent screen passes.

- Sun direction, colour and intensity per biome, matched to the targets' shadow
  directions; hemisphere colours that give the coloured shadows (blue-violet on resort
  snow, violet at sunset, warm bounce in the canyon).
- CSM integration with staggered cascade updates and texel snapping (keep the existing
  `snapShadowTargetToTexels` idea); shadow proxies; blob and contact decals for riders
  and for the medium and low tiers.
- Bloom rebuilt as a short downsample and upsample chain at half resolution, thresholded
  so only emissives and the sun bloom. The beam blow-out visible in the baseline must go.
- The single final pass: saturation-preserving tone map (test Neutral and AgX against a
  custom curve; ACES washes out the saturated targets), parametric grade per biome,
  vignette, sharpen, FXAA on medium and low; MSAA 4x on the scene target on high if the
  bench allows, else 2x.
- Optional on high only: screen-space light shafts from the sun at quarter resolution for
  chasm and sunset.

### WS3. Terrain, mid-ground and vista

Owns `next/terrain/` and `tools/envgen/terrain*`. Depends on WS0. Focus: materials,
richness, shape. Target crops: `snow_surface_shadows`, `trail_dirt_jumps`,
`kicker_deck_foreground`, `canyon_vista_river`, `alpenglow_massif_glacier`, `abyss_fog`.
Budget: track 4 draws, shell 6, vista 4; 330k triangles in total.

- **Track surface.** Chunked static mesh that matches `groundY` exactly inside the
  playable width, with a finer grid than today. One `Terrain` shader: snow with corduroy
  grooves as a derivative-faded normal pattern, view-dependent sparkle, wrapped lighting
  and blue shadow tint; dirt with tyre texture, pebbles and darker damp ruts; ice with
  hard specular and inner tint. Biomes blend over the existing 55 m transition.
- **Mid-ground shell.** A real landscape out to about 600 m either side, generated per
  biome from a deterministic height function of `(s, u)` and streamed in chunks with
  geomorphed or skirted LOD rings: forested valley slopes for alpine, mesas and a deep
  river canyon for canyon, ice walls and an open abyss for chasm, a ridgeline with a
  glacier valley for sunset. Baked vertex-colour ambient occlusion and sun shadowing.
  Distant forest is painted into the shell or drawn as impostor cards, not as trees.
- **Far vista.** Replace the two rings with per-biome mountain meshes built at build time
  from an eroded heightfield (120k triangles and 4 draws at most, with baked albedo,
  normal and AO), camera-relative, lit by the same sun and fog so alpenglow and haze are
  real. The resort massif and the sunset range with its glacier are the hero shapes.
- Water: the canyon river and the resort stream, one draw each, scrolling normals and
  Fresnel sky tint only.

### WS4. Course features

Owns `next/course/` and `tools/envgen/course*`. Depends on WS0; final look needs WS2.
Focus: gameplay read, materials, richness. Target crops: `rail_stream`, `kicker`,
`star_wall`, `ring`, `crates_chevrons`, `course_midground`, `rail`. Budget: 18 main, 8
shadow, 120k triangles, for the densest fork plus everything else in view.

Re-skin every object the sim spawns, at the sim's exact dimensions, all instanced by
type: rails (glossy tube, posts, feet, lead-in paint), mega and mini kickers (sculpted
snow or dirt body with painted side graphics, per biome), star wall (smooth curved
quarter wall, coping, starburst graphic, gold stars), sky rings (segmented emissive ring
in a mechanical frame with clamps), smash lane (painted chevrons, striped timber crates,
repair crate), butter and turbo pads, slalom gates, zone and record arches, banners and
flags, pickups, thermals, needles and sky targets. Lane paint is a decal layer on the
terrain. Curved items that follow the terrain (rails, kicker decks) are generated per
feature but share one material and are merged per fork so a fork costs a fixed number of
draws. Readability check at 130 m, 60 m and 15 m is part of every round.

### WS5. Resort kit (`alpine`)

Owns `next/biomes/alpine.js`, `tools/envgen/alpine*`, `public/assets/env/alpine/`.
Depends on WS0 to WS3. Focus: richness, materials, shape. Target: every crop of
`target_snowboard_resort`. Budget: its share of scenery (30 main, 16 shadow, 500k).

Kit: two spruce species with snow-laden boughs at three LODs plus impostor; granite
boulders with snow caps; snow drifts and berms; chalet modules (stone base, timber walls,
snow roof, deck, umbrellas, banners); chairlift towers, cable and chairs (chairs move
along the cable in the vertex shader); course flags and fencing; distant town cards. Set
piece: lodge cluster and lift line on the left flank near s=700 to 760, and the stream
with its waterfall under the rail approach, placed so they frame hero shot H1. Scatter
rules place groves, rocks and drifts deterministically by seed along the whole biome.

### WS6. Canyon kit (`canyon`)

Owns `next/biomes/canyon.js`, `tools/envgen/canyon*`, `public/assets/env/canyon/`.
Depends on WS0 to WS3. Focus: materials, richness, atmosphere. Target: every crop of
`target_mtb_canyon`.

Kit: six to eight sandstone cliff modules (2 to 6k triangles each) with the `Rock` shader
doing strata by world height, warp noise and turquoise mineral bands; boulders, slabs and
pebble scatter; juniper, sage, rabbitbrush and flower ground cover; timber berms and
wall-rides; hazard fencing. Set pieces: the natural rock arch with the wall-ride through
it near s=1225 to 1245, and the blue steel curved bridge. The right flank must open onto
the canyon drop that WS3 builds, with haze layers between receding mesas.

### WS7. Ice chasm kit (`chasm`)

Owns `next/biomes/chasm.js`, `tools/envgen/chasm*`, `public/assets/env/chasm/`. Depends
on WS0 to WS3. Focus: materials, atmosphere, lighting. Target: every crop of
`target_wingsuit_ice`.

This biome has no identity today, so it is the largest build. Kit: ice cliff modules,
leaning shards and spires, icicle fringes, snow caps and cornices, dark rock ledges with
moss, magenta alpine flower clumps, feather flags, a distant plateau trail with markers.
The `Ice` shader carries the look: Fresnel rim, thickness tint from a baked vertex
attribute (pale at edges, deep turquoise in the mass), vertical fracture lines, internal
glow, sharp sun glints. Fake green light spill from the ring onto nearby ice with a
vertex-colour tint or a few analytic glow terms, not a light. The abyss, cloud sea and
violet depth fog come from WS1 and WS3; WS7 tunes their parameters.

### WS8. Sunset stadium kit (`sunset`)

Owns `next/biomes/sunset.js`, `tools/envgen/sunset*`, `public/assets/env/sunset/`.
Depends on WS0 to WS3; reuses the WS5 spruce and rocks. Focus: lighting, colour,
richness. Target: every crop of `target_slopestyle_sunset`.

Kit: timber grandstand modules with roofs and warm emissive interiors; a crowd as one
instanced batch of small cards from a 16-figure atlas with per-instance colour and a
bobbing vertex animation (about 1,500 near the stands on high); lattice floodlight towers
with emissive lamp arrays, additive glow cards and soft fake light cones; tall purple and
lime flags with cloth sway; painted landing and kicker graphics; gate flags. The warm rim
light and violet shadows are biome parameters for WS2's sun and grade.

### WS9. Remote riders at scale

Owns `next/riders/`. Depends on WS0, WS2 and PR #2 being merged. Focus: gameplay read,
polish, richness. No target crop of its own: the critic judges riders inside the gameplay
shots and against the local rider at matched screen size (a T1 rider at 15 m must not
look like a different game from the player; T2 at 60 m and T3 at 300 m must be
indistinguishable from T1 at that size). Budget: section 6. Extra gates: the hand-off
between tiers shows no pop in the temporal sheet; `pack63` and `spread63` both pass the
budget gate; 0.6 ms CPU for 63.

### WS10. Effects

Owns `next/fx/`. Depends on WS0, WS2. Focus: richness, polish, atmosphere. Target crops:
`spray_fx`, `dust_fx`, `jet_trails`. Budget: 10 draws, 40k triangles.

Carve spray and powder plumes with soft, lit, depth-faded particles; landing bursts; dust
roost and kicked pebbles; wingsuit jet trails; ambient snow sparkle, dust motes and ice
glitter; carved trenches and tyre ruts pressed into the track shader rather than laid on
top; speed streaks. All pooled, all in shared buffers, with the remote-rider cap from
section 6.

### WS11. Integration, transitions and the final gauntlet (lead)

- Biome hand-offs: at each border, thicken fog into a short weather front across the
  existing 55 m blend and swap sky, vista, environment map and grade at its densest point.
  Shots `X-*`.
- Streaming and load: preload the current and next biome, hold first-playable download
  under 8 MB gzipped and the total under 30 MB, no hitch over 8 ms when a biome streams in.
- Title screen and lobby look correct under the new backend (`S-title`, `S-lobby`).
- Tier tuning from the real-device bench.
- The final gauntlet in section 8.5.
- Then, with the person's go-ahead: make `next` the default and remove the legacy modules.

---

## 8. The critic loop

### 8.1 Roles

- **Builder:** one agent per work stream. Edits only its own files. Never judges its own
  images and never talks to the critic.
- **Critic:** a fresh agent every round, given `CRITIC.md` and images only. It has no
  memory of earlier rounds except the previous defect list, and no access to code or to
  anything the builder wrote.
- **Lead:** the executing thread. Runs the gates, builds the sheets, passes defects to the
  builder, keeps the log, decides stop or continue by the rules below. The lead does not
  overrule a `LOSE`.

### 8.2 One round

1. Builder implements, commits on its branch, returns a short change list.
2. Lead runs `npm test`, `npm run shots` for the piece's shots, `npm run budget`. Any
   failure sends the round straight back to the builder. That still counts as a round.
3. Lead runs `npm run compare` for the piece's crops and `npm run contact` for its
   temporal shot (every second round, and always on the last).
4. Lead starts a fresh critic with `CRITIC.md`, the lossless target crop, our crop, the
   sheet, two or three gameplay frames of that biome, the temporal sheet when there is
   one, the piece name and focus dimensions, and last round's defect list.
5. Lead saves the critic's JSON to `plans/aaa-visual-overhaul/log/<WS>/round-NN.json` with the commit hash, the
   budget numbers and the three supporting numbers from `compare`. Images go to
   `/mnt/project-files/aaa-visual/<WS>/round-NN/`, not into the repo.
6. Lead gives the builder the full defect list, with `fixFirst` on top.

### 8.3 When a loop ends

- **Win.** The critic returns `WIN` under the rules in `CRITIC.md` (weighted score of 8.5
  or more, no dimension under 7.5, no blockers, target not clearly better in the forced
  choice), and a second, independent fresh critic given the same images scores it 8.3 or
  more with no blockers. One lucky pass does not end a loop.
- **Diminishing returns.** From round 4 onward: if the best weighted score so far has
  risen by less than 0.3 in total over the last two rounds, stop.
- **Cap.** Round 10.

On a stop without a win, keep the best-scoring commit (revert later rounds if they scored
lower), and write the remaining defects into `log/<WS>/open-gaps.md` for WS11. A round
that scores below the best so far is reverted before the next one starts, unless the
critic's defects show the change was right and merely unfinished.

### 8.4 Keeping the loop honest

- The critic is calibrated before any loop starts (end of `CRITIC.md`).
- Every round includes gameplay frames, so a piece cannot win by dressing one camera angle.
- The budget gate runs before the critic, so a piece cannot win by spending frame time.
- Score trends and the three supporting numbers are for the lead's log. They are never
  shown to the critic.
- If two consecutive critics disagree by more than 1.5 on the weighted score for the same
  images, run a third and take the median.

### 8.5 Final gauntlet (WS11)

After every piece has ended its loop and is merged: capture all hero, gameplay,
transition and temporal shots on high and medium. Run the critic on each full hero frame
against its full target, with all dimensions weighted equally. Defects are routed back to
the owning work stream for a targeted fix, then re-judged. Same end rules, up to 10
rounds for the image as a whole. The overhaul is done when section 12 holds.

---

## 9. Order of work

```
Wave 0   WS0 foundation                                   serial, lead
Wave 1   WS1 sky | WS2 lighting and post | WS3 terrain    parallel
         --- checkpoint A: look foundation locked; first real-device bench ---
Wave 2   WS4 course | WS5 resort | WS6 canyon             parallel
         WS7 ice | WS8 sunset | WS9 riders | WS10 effects parallel, as slots free up
Wave 3   WS11 integration and final gauntlet              serial, lead
         --- checkpoint B: final real-device bench, then flip the default ---
```

- Wave 1 must end its loops before Wave 2 loops start. Sky, light, grade and fog change
  how every other piece looks, and a kit judged under placeholder lighting would have to
  be judged again. Wave 2 builders may start modelling during Wave 1, but their critic
  rounds wait for checkpoint A. After A, Wave 1 parameters change only through the lead.
- Run at most three builders at once, each in its own git worktree on its own branch
  (`aaa/ws<N>-<name>`). The lead merges a branch into the integration branch only when
  its loop has ended and the budget gate passes on the merged result.
- Do not run `npm run build` into `docs/` on work-stream branches. `docs/` is the live
  GitHub Pages site and a rebuilt bundle conflicts with every other branch. The lead
  rebuilds it once per checkpoint.
- WS9 starts only once PR #2 is on `main`.
- Suggested pairing after checkpoint A: WS4, WS5 and WS6 first (WS8 reuses WS5's trees and
  rocks), then WS7, WS8 and WS9, with WS10 filling the first free slot.

**What needs the person's go-ahead.** Merging anything to `main` (it publishes to the
live site): the flagged build at checkpoint A, and the default flip at checkpoint B.
Everything else proceeds without asking.

---

## 10. Working with the models thread

The models thread's PR #2 (`claude/project-thread-hevnfp`) rebuilds all rider sets and
vehicles and adds `tools/models/`, `tools/preview/`, a SIGNATURE colourway and a
`mat_detail` slot. It edits `rider.js`, `wearables.js`, `customization.js`, `lobby.js`
and rebuilds `docs/`.

- This plan never edits those files. The new backend consumes the rider through
  `RiderRig` and `adoptMaterial`.
- Its two open issues are lighting issues that WS2 will change the answer to: emissive
  parts reading pale (bloom threshold and tone map) and the snowboard reading edge-on
  from the chase camera (camera, not rendering). Check both again at checkpoint A and
  tell the models thread what changed, rather than either side tuning against the old
  lighting.
- Asks for the models thread, to settle before WS9 starts: keep the eight slot names and
  the file names stable; agree whether LOD1 and LOD2 come from a `--lod` option in
  `tools/models/build.mjs` or from a simplifier step in `tools/envgen/`; confirm the
  per-piece triangle ceilings its test enforces (26k per wearable piece, 36k per vehicle)
  will not rise.
- `tools/models/lib/kit.mjs` and `glb.mjs` are the base for `tools/envgen/`. Extend them
  by importing, not by copying; propose changes to the kit through the models thread.

---

## 11. Risks and fallbacks

| Risk | What we do |
|---|---|
| Real-time WebGL cannot fully reach painted concept art | The loop ends on diminishing returns, not on a fixed score. Remaining gaps are logged per piece and attacked again in the final gauntlet. Shape, colour, light and depth are fully reachable; micro-detail is where we expect to stop short. |
| No GPU in the container, so no frame times | Hard proxy budgets every round; real-device bench at two checkpoints through the flagged live build. |
| `WEBGL_multi_draw` missing on a device | Every `BatchedMesh` user has an `InstancedMesh` fallback chosen at boot; the budget gate runs both paths. |
| CSM cost on mobile | Two cascades on medium, one plus blobs on low, far cascade staggered; shadow proxies only. |
| Foliage overdraw | Alpha test with alpha-to-coverage, opaque cores, impostors beyond 180 m, ground cover density tied to tier. |
| Procedural assets look procedural | Critic loop per kit; author high and simplify; set pieces get unique, hand-directed generators rather than scatter. |
| Merge conflicts with PR #2 and `docs/` | New code lives in `src/render/next/`; `docs/` is rebuilt only by the lead at checkpoints. |
| Biome borders look wrong when two unrelated worlds meet | The fog front in WS11 hides the swap; transition shots are in the final gauntlet. |
| Download size grows | Geometry and vertex colour over textures; per-biome lazy loading; 30 MB total cap. |
| A critic drifts lenient or harsh | Calibration pairs up front, second-critic confirmation of every win, median of three on disagreement. |

---

## 12. Definition of done

1. All four hero shots and all twelve gameplay shots pass the budget gate on high, medium
   and low with 63 remote riders.
2. Real-device bench on the reference desktop and phone meets `budgets.json`, with the
   auto-scaler holding a resolution scale of 0.85 or more.
3. Every work stream's loop has ended by win, diminishing returns or the cap, and its log
   and any open gaps are in `log/`.
4. The final gauntlet has ended for each of the four full-frame comparisons.
5. `npm test` passes; `?gfx=legacy` still matches the old game until the flip.
6. The person has seen the four side-by-side sheets and the bench results and has agreed
   to the default flip.
