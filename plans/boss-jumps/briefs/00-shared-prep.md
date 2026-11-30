# Build brief 0: shared prep (do this first, in one thread)

**Why this exists.** The audit (`../AUDIT.md`) found five shared files that three arena threads
would all edit, one sim fault that makes every jump vehicle-dependent, and a draw-call problem
that one helper fixes for all nine jumps. This step lands those once, so the arena threads can
run in parallel and stay inside their own files.

**Size.** Small. About 300 lines of code and tests. No new art.

**Branch.** Cut from `claude/project-thread-97ja4y`. Pull request into that branch. The arena
threads start from the commit that merges this.

**Do not change** how TORII RUN looks or plays, except where this brief says so (P1 changes a
bike's arc on TORII to the designed one). Run TORII's tests after every step.

## P1. Arc-first float solve (sim)

Problem and prototype: `AUDIT.md` section 3.3. Replace the body of `solveBossLaunch` in
`src/sim/boss.js` with the version in the audit, which returns `v` (the air speed) and never
changes the apex.

- `game.js` `_launchBoss`: `this.speed = sol.v` in place of `this.speed = v`. Keep the
  `!tier && b.gap` branch as it is.
- `boss.js` `bossPerchTop`: `const tt = px / sol.v`.
- `bossScenery.js` `_hero` and `_tierArc`: use `sol.v` in `arc(x)`, and in `_hero`'s
  `(v * sol.vy) / sol.g`.
- `src/preview/racingLine.js` builds boss flights with the same solve. Use `sol.v` there too.
- `tools/boss/boss-table.mjs` has its own copy of the old solve. Make it import
  `solveBossLaunch`, or delete it (P7).

Tests to add (`tests/boss.test.mjs`):

- For every built jump, every ground vehicle and every tier: the launched apex equals the
  tier's designed apex within 0.5 m.
- For every built jump and tier: the slowest vehicle's air time is at most
  `sqrt(FLOAT_MAX / FLOAT_MIN)` times the fastest vehicle's.

Do **not** change `FLOAT_MIN` here. It is decision D13 for the person. Make sure nothing else
assumes 0.4.

Check with `node tools/boss/fly.mjs`: every `a` value in a row group must match across the three
vehicles.

## P2. One perch, one record per jump (sim)

Problem: `AUDIT.md` section 3.4. Today `BOSS_PERCH` is a single global and the toast says
`TORII TOP!` in `main.js`.

- Move the perch into the jump's own record. TORII's line becomes:
  `4: { fwd: 0.6, apex: 3, perch: { dx: -14, deck: 22, pop: 5, points: 2500, boost: 0.1, label: 'TORII TOP!' } }`.
  Keep `BOSS_PERCH` as the defaults for fields a jump leaves out, so TORII's numbers do not
  move.
- Add an optional `endH` to the perch: the deck top's height above the landing at its far
  edge. Left out, the deck is flat at the near-edge height, as TORII's is. With `endH`, the top
  runs in a straight line from the LEGEND arc's height at the near edge to `endH` above the
  ground at the far edge. `bossPerchTop(b, t, x)` takes an `x` and returns the deck height
  there. `_bossPerch` uses it while riding the deck.
- Leaving the deck: with `endH` set, the rider leaves moving along the deck (vertical speed =
  the deck's slope times the air speed, plus `pop`), not level. A level exit off a deck over a
  25 to 32 degree landing carries 55 to 115 m even from 6 m up (`AUDIT.md` 3.4). TORII's flat
  deck keeps its level exit and its pop.
- `_bossPerch`: only catch the rider when they are within 3 m above the deck top (and falling),
  not at any height. After P1 every LEGEND flight crosses the near edge at the deck height, so
  this is a safety check, not a behaviour change.
- The `bossPerch` event carries `label`. `main.js` shows `ev.label`.
- **Landing length.** Add `bossPerchExtra(n)` to `boss.js`: deck length plus the hop length
  (closed form: from the deck's far edge at `GRAVITY`, with the exit velocity above, at the
  design air speed, onto the landing grade), rounded up, plus 12 m. `planner.js` `bossFootprint` and
  `pBoss` (`landEndX`) and `layout.js` `bossFootprintM` all add it, so they stay equal. A jump
  with no perch adds 0.
- New test: for every jump with a perch, on every vehicle, a perched LEGEND flight's final
  touchdown is before `landEndX`.

**TORII and the landing length.** That test fails on TORII today (touchdown at x 249 to 279,
landing ends at 219). Extending TORII's landing changes its footprint and moves everything
after it on the course. That is the TORII thread's call. Message the TORII thread
("Plan boss jumps between biomes") before merging P2, and either take its fix or mark the TORII
case of the test as a known failure with a `todo` and the reason. Do not skip it silently.

## P3. Scenery bake (render)

Problem: `AUDIT.md` section 5. Each jump is 300 to 2,500 separate meshes.

- Add `BossScenery._bake(g)` and call it at the end of `_build`, after the landmark module has
  run. It merges every static mesh in the group by material into one mesh per material
  (`BufferGeometryUtils.mergeGeometries`, world matrices applied). It skips:
  anything with `userData.dynamic = true` on it or on an ancestor, `InstancedMesh`, and
  transparent materials whose draw order matters.
- GLB heroes arrive after `_build` (they load async). Leave them as they are: one mesh per
  material already.
- Every landmark module that animates a piece (`g.userData.anim`) must mark that piece
  `userData.dynamic = true`. Do this now for the existing modules: the shark, ice slabs and fin
  in `breach.js`; cannon puffs in `galleon.js`; lasers and pyro in `festival-stage.js`; jets,
  smoke columns, fountain and bombs in `volcano.js`; the gauge ring in `torii.js` is created
  later, so it is already separate.
- Shadows: `_put` stops setting `castShadow = true` by default. After the bake, only the meshes
  that came from the kicker (`_scaffold`) and pieces a module marks `userData.shadow = true`
  cast shadows.
- Add a debug count: `BossScenery.stats(id)` returns `{ meshes, shadowCasters, materials,
  triangles }` for a built jump, and `?log=1` prints it once per jump. The arena threads report
  these numbers.

Target after the bake: at most 40 meshes per jump before the landmark's own instanced and
dynamic pieces. Confirm TORII RUN looks the same (preview shots at the template's four camera
points, before and after).

The torii tunnel, cherry trees and lanterns should become `InstancedMesh` in `japan.js`. That
file is the TORII thread's. Tell that thread the number (2,492 meshes, 2,323 shadow casters) and
let it decide. The bake alone already cuts the draw calls.

## P4. Dressing hooks and kit materials (render)

The template's open item: "restyle the yellow-chevron ramp, each arena should theme its kicker".
Today `_scaffold`, `_deck`, `_arch` and `_funnel` are fixed in `_build`, so three threads would
all edit them.

- A landmark module may export a named `dress` object:
  `export const dress = { scaffold(g, b), deck(g, b), arch(g, b), funnel(g, b) }`. Any key that
  is present replaces the default piece for that jump. A key set to `false` drops the piece.
  `_build` looks it up next to the default export. Default behaviour is unchanged for modules
  with no `dress`.
- `_zones` (the tier paint) is not overridable. The zones must look the same on every jump.
- Kit files own their materials, like `JP` in `japan.js`. Add empty `src/render/boss/frost.js`,
  `rim.js` and `summit.js`, each exporting a material table and nothing else yet. Arena threads
  add materials there, never to the `BossScenery` constructor.
- Move `_frost` (the placeholder snowman) into `frost.js`, and `_volcanoHorizon` and
  `_cloudBank` into `summit.js`, re-exported so `torii.js` still works. Check with the TORII
  thread first, since `torii.js` calls `_volcanoHorizon`. If it objects, leave them and note it.

## P5. Tests per arena

- Move `rideBoss` from `tests/boss.test.mjs` to `tests/lib/boss-ride.mjs` and export it.
- Add `tests/boss-frost.test.mjs`, `tests/boss-rim.test.mjs` and `tests/boss-summit.test.mjs`,
  each with one placeholder test that passes. Arena threads add tests only to their own file.
- `tests/boss.test.mjs` keeps the shared contracts. Its "each tier lands in its own zone" test
  already covers every jump, so a new `BOSS_KICK` line is checked without editing the file.

## P6. Clean-up

- Delete `grandstand.js`, `container-lift.js` and `apex-tower.js` from
  `src/render/boss/landmarks/` and their imports and `LANDMARKS` entries (cut jumps, unused).
  Keep `big-frost-beside.js` and `mouth-arch.js`: the Frost Park and Rim briefs use them.
- Each landmark module imports a blanket header it mostly does not use (`createBannerTexture`,
  the whole Japan kit, and so on). Trim each to what it uses, so a Frost Park module does not
  pull in the Japan kit.
- `_updateBossGauge`'s `total: 9`: leave it, add a comment that it becomes 12 with the Rift
  jumps.

## P7. Design data

`tools/boss/markers.mjs`, `plans/boss-jumps/boss-jumps.json`, `plans/boss-jumps/schematics.html`
and `tools/boss/boss-table.mjs` describe the first plan (old names, old sizes, 840 m borders).

- Rewrite `markers.mjs` to read the planner with boss on (`MountainTerrain(seed, { boss: true })`,
  laps 0 to 2) and write the same field names from the built records, plus `kick` and `perch`.
  Regenerate `boss-jumps.json`. `src/preview/levelPreview.js` bundles this file, so run
  `tests/preview.test.mjs` after.
- Put a one-line banner at the top of `schematics.html`: "First plan, superseded. See PLAN.md
  section 6." Redrawing it is not worth the time now.
- `boss-table.mjs`: make it print the table in plan section 6.2 from `solveBossLaunch` and the
  real cruise speeds, or delete it and point the plan at `fly.mjs`.

## Done when

- `npm test` passes, including the new tests in P1 and P2 (with TORII's landing-length case
  either fixed by the TORII thread or marked `todo` with the reason).
- `node tools/boss/fly.mjs` shows the same apex for all three vehicles on every jump and tier.
- TORII RUN's four preview shots (run-in top, mid-ramp, air, landing; ROOKIE and LEGEND) match
  before and after, apart from shadows.
- `BossScenery.stats` shows at most 40 static meshes on each of jumps 1, 2, 5, 6, 8, 9, 10 and
  12.
- The pull request into `claude/project-thread-97ja4y` is open, and the coordinator has been
  told the arena threads can start.
