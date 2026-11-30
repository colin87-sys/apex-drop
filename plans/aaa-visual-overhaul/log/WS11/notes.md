# WS11 structural pass: biome hand-offs, streaming, title and lobby

This pass changes structure only. The art direction is still open, so colours, outlines,
materials and the look of the sky are unchanged. Every new number is a parameter that a later
art pass can retune.

## 1. Biome hand-offs: the weather front (`src/render/next/core/transition.js`)

**Before.** Every per-biome system lerped linearly across the sim's whole 55 m blend:
- the sky parameters, including the sun direction (the sun disc visibly slid across the sky);
- the light and the grade;
- the panorama strip, as an A/B cross-fade;
- the vista. Both vistas were drawn and cross-sank like diorama flats, so two ranges showed at once.
- The environment map was regenerated 5 times per border.

**Now.** `computeTransition(biomeInfo)` builds one state per frame (`frame.transition`,
`gfx.transition`). Sky, lighting and the vista all read it:
- `front` (0..1) is a bell curve over the blend that peaks at `swapAt` (0.5). It does the following:
  - multiplies fog density (x3.2 at the peak);
  - pulls the fog start in, lets the fog reach its maximum and climb (height falloff x0.4);
  - adds valley mist;
  - veils the dome toward its own horizon haze: 0.9 at the horizon, 0.45 overhead. This is the new
    `uFront` uniform in `sky/dome.js`, applied after the sun, and not in the env capture;
  - dims the sun by 35%.
- `swap` (0..1) is the weight for every per-biome parameter set: sky and fog colours, sun direction,
  light, grade, and the fallback env. It crosses inside a `swapWidth` = 0.3 window (about 16 m)
  centred on the densest point. While `swap` is between 0.02 and 0.98, the front is above 0.75
  (a unit test checks this).
- `farId` / `farVis` keep exactly one far layer set at a time:
  - the outgoing vista fades into its horizon haze (new `uVVeil` in `terrain/vista.js`, toward
    the same horizontal-direction sky colour as the dome veil, so a fully veiled range leaves no
    silhouette) and the panorama strip amount fades to 0, both by `swapAt`;
  - the ids swap there and the incoming set fades back out of the haze;
  - only one vista mesh is ever visible, so the draw count drops by one in the blend. The X shots
    went from 82 to 59 calls.
- The environment map is regenerated twice per border: once mid-swap and once with the incoming
  biome. Each capture uses the exact quantised state (no front, full strip), so the sim's index
  flip costs nothing and the final map is exact.
- The state is continuous across the sim's index flip, where (a, b, blend 1) equals (b, c, blend 0).
  This is tested in `tests/ws11-integration.test.mjs`.
- Tuning: edit `TRANSITION_DEFAULTS`. For per-border overrides, add `TRANSITION_BORDERS['chasm>sunset'] = {...}`.
  `vistaSink` (default 0) brings back the old diorama sink while a range is hidden.

**Checks.**
- `node tools/visual/border.mjs` (new) walks each border from -66 m to +14 m in 2.5 m steps, re-snapping
  the chase camera. It writes every frame, a filmstrip, and per-step image-change numbers.
- Before, in the filmstrips:
  - the sun slides;
  - two vistas show at once in the middle of the blend (most visible at alpine to canyon);
  - the sky is a long, muddy double exposure.
- After, in the filmstrips:
  - the outgoing ranges dissolve into a haze;
  - sky, light and grade cross in about 5 frames of the strip (about 16 m, or about 22 game
    frames at 45 m/s) while the haze is densest;
  - the incoming ranges emerge from the haze.
- The per-step change is now concentrated in the swap window rather than spread over 55 m.
  The peak per-2.5 m-step change on the upper half is 12-31 (8-bit levels). At 45 m/s that is
  about 4-9 levels per 60 Hz frame, so it reads as a quick change, not a pop.
- Images:
  - border filmstrips: `/mnt/project-files/aaa-visual/WS11/{before,after}/border-X-*.png`;
  - X shots: `/mnt/project-files/aaa-visual/WS11/{before,after}/X-*.png` and `x-compare.png`;
  - sunset to alpine frames 13 to 18 (swapWidth 0.22 run): `sa-mid.png`.

## 2. Streaming and load (`core/assets.js`, `tools/visual/load.mjs`)

**Mechanism.**
- `onBiomeAssets(fn)` registers a per-biome loader. `wantBiomes(current, next)` runs every frame
  from `backend.updateLighting`, so each biome is requested once, a whole biome (840 m) before it
  is needed.
- Converted to lazy loading:
  - the vista `.bin`;
  - the panorama strip textures (now decoded off-thread by `ImageBitmapLoader`, same pixels and
    orientation, and uploaded with `initTexture` in a sliced job);
  - the biome kit modules, which are now one chunk each through dynamic import.
- `sliceJob(name, generator)` plus `runJobs(2 ms)` runs heavy main-thread work in small steps each
  frame. The vista decode is now a generator of 24 polar rows per step.
- `settle()` (shot staging) runs every job to completion and waits for the network.
- `performance.mark('apex:first-playable')` fires on the first frame with the track and near shell
  built from -32 m to +160 m around the rider and nothing pending.
- Terrain catch-up: while that window has a hole (boot, title, new run, teleport), the chunk
  builder may use 5 ms per frame instead of 1.5 ms. Before this, the next title screen showed
  no terrain for a long time: in SwiftShader it built 1-2 rows per frame. Steady riding still
  uses 1.5 ms.

**Measurements.** `node tools/visual/load.mjs`:
- builds to a temp dir (never `docs/`);
- serves it with `vite preview`;
- runs headless Chromium on `?gfx=next`;
- counts each response gzipped (-9).

| | before | after |
|---|---|---|
| first playable | 31 requests, 1.45 MiB gz (3.67 MiB raw) | 28 requests, 1.17 MiB gz (3.02 MiB raw) |
| what it holds | all 4 vistas + 4 panos | alpine + canyon only |
| session total (4 biomes x pack63 + lobby) | 2.20 MiB gz | 2.20 MiB gz |
| whole build | 5.41 MiB gz | 5.42 MiB gz |

Targets are under 8 MB for first playable and under 30 MB total. Both pass with a wide margin.
The rest of the first-playable payload, besides the two biomes:
- 5 GLBs for the local rider and board (0.55 MiB);
- JS (0.33 MiB);
- 2 vistas (0.24 MiB);
- fonts.

Main thread, from the walk in `load.mjs`: s = 5 to 3380 at 0.75 m per frame, 4500 frames.
- Sliced streaming jobs: 76 steps. The worst step is 2.9 ms (the panorama texture upload) and the
  worst job frame is 2.7 ms. Before, each vista decode ran unsliced in its fetch callback at boot,
  all four at once. In this container a single 24-row slice took up to 3.1 ms.
- `updateLighting`, which includes the swap-frame env regeneration: max 3.1 ms (before 2.6 ms),
  p99 0.1 ms.
- `world.update`, which covers terrain, course and kits: p99 2.4 ms.
  - Three frames went over 8 ms (10.7 ms at s=2843, 8.4 ms at s=89). A rerun split by subsystem
    did not repeat them: terrain at most 3.2 ms, kits 0 ms, course up to 6.6 ms at s=93 and s=192.
  - So those spikes are GC or container noise plus WS4 course streaming, not biome assets.
- Render JS on SwiftShader is indicative only. The worst is about 16.8 ms both before and after.

## 3. Title and lobby (`src/render/shots.js`)

- `S-title` and `S-lobby` are now staged for real. A smoke shot releases the shot hold, goes
  through `window.__apexDrop.closeLobby()` (to the title) or `openLobby()`, then waits for
  `whenReady` and the network and lets the game's own loop run. So the HUD and layout are exactly
  what a player sees.
- `harness.mjs` gives screenshots 240 s, because a live loop is slow on SwiftShader.
- Before: under `?gfx=next` the title and lobby had no terrain (the slow build), and the course
  pieces floated in haze.
- After: terrain, rider and pedestal are all present, the sky is visible, and there are no console
  errors. The layout matches legacy.
- Images: `/mnt/project-files/aaa-visual/WS11/{before,after}/S-*.png`. Legacy references:
  `before/S-*-legacy.png`.

## Gates

- `npm test`: all pass, including the new `tests/ws11-integration.test.mjs` (5 tests).
- `node tools/visual/budget.mjs --tiers high,medium,low`: PASSED. Worst gated calls: high 86/200,
  medium 71/140, low 52/100.
- Legacy title draw calls in steady state are 1619, 1619, 1618, the same as before. No legacy file
  was changed.

## Left open (for the art pass and later work streams)

- Look tuning of the front: veil strength, fog multiplier, sun dip, swap width, and whether ranges
  should also sink (`vistaSink`). These are all in `TRANSITION_DEFAULTS`.
- The near terrain and course still blend spatially by s, as WS3 and WS4 built them. That is
  correct: they are world geometry, not swapped.
- The lobby pedestal reads darker under next's lighting than under legacy. This comes from the
  legacy `lobbyStage.js` materials under the new grade. It is a look question, and the file is
  outside this pass.
- WS4 course streaming can take about 6-7 ms in one frame (s about 93, 192). It is under 8 ms, but
  it is the largest single item. Time-slicing it through `sliceJob` would be the next step.
- Kits are still stubs. When WS5-WS8 fill them, their heavy setup should go through `sliceJob`.
