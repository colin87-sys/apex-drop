# Build brief: The Summit (sunset)

Jumps 8 THE DROP and 12 ERUPTION (the finale). Hero landmark: **THE VOLCANO**. Home vehicle:
skis.

Jump 4, TORII RUN, is also in this arena. It is built and it belongs to the boss jump thread.
**Do not edit `torii.js` or `japan.js`.**

Read `README.md` in this folder first. It has the file rules, the recipe, the budgets and the
checks. This brief only says what is specific to the Summit.

**Starts after** shared prep (`00-shared-prep.md`) is merged.

## 1. What is there now

| | 8 THE DROP | 12 ERUPTION |
|---|---|---|
| Lap | 2 | 3 (the last jump of the race) |
| Cruise, board / skis / bike | 52 / 69 / 44 m/s | 57 / 74 / 48 |
| Lip height | 20.3 m | 23.4 m |
| Run-in | 218 m (3.25 s) | 218 m (3.25 s) |
| Zone centres R / P / L (m past the lip) | 163 / 202 / 240 | 231 / 286 / 340, APEX 381 |
| Landing ends | 273 | 421 |
| Gap | None | The crater, x 8 to 205, 150 m deep (`INTO THE CRATER`) |
| Module | `festival-stage.js` | `volcano.js` |
| State | Box stage, lasers, pyro, 7,200 crowd instances, sized for the flat arc | Cloud bank, fire jets, lava rivers, crater cones, lava plug, fountain, sized for the flat arc |

The volcano's three acts: asleep on the horizon behind TORII RUN (built), awake and smoking
behind THE DROP (placeholder built), erupting under you on ERUPTION
(`public/assets/landmarks/fuji-eruption.glb` exists and is not wired in).

`_volcanoHorizon` and `_cloudBank` are shared with TORII RUN. After shared prep they live in
`src/render/boss/summit.js`. You may extend them for acts 2 and 3. Do not change what act 1
draws.

Other files: tests `tests/boss-summit.test.mjs`, build script `art/landmarks/fuji-build.py`
(modes `backdrop` and `eruption`).

## 2. Jump 8: THE DROP (lap 2, pass)

**Picture.** You come in from behind a festival main stage, launch off the rear rigging, clear
the roof, and the whole crowd opens up below: phone lights, lasers, pyro. You land on a runway
that splits the crowd. The volcano smokes on the horizon.

- **Kick.** Start at `8: { fwd: 0.7, apex: 2.3 }`. Flown: every tier lands in its zone on all
  three vehicles. LEGEND apex 55 m, launch 39 degrees, air 4.7 s on skis, 5.8 s on a board.
  Peak above the lip's level: 19 / 26 / 38 m (ROOKIE / PRO / LEGEND).
- **Hero: centre.** The stage roof, about 51 m past the lip, 3.5 m under the ROOKIE arc. That
  puts the roof about 16 m above the lip's level and 46 m above the ground. A 46 m main stage
  is the size of the biggest real ones, so build it like one: a wide arched roof, hanging
  speaker arrays, LED walls.
  - From behind it is scaffold, cables and trucks. That is the side the run-in sees, and it
    must stand above the lip for the whole run-in.
  - `festival-stage.js` adds lighting towers 26 m above the roof with `_pylons`. Cut them to
    about 10 m.
- **Tier rings.** On each lighting tower, put an LED ring at the height each tier's arc passes
  it (`this._tierArc(b, tier)` at the towers' x). The ring you pass flashes your tier's colour.
  This is a light version of TORII's height gauge. It needs no fit.
- **Run-in: backstage.** Flight cases, generators, fencing, parked trucks, LED totems down the
  sides that pulse faster as you near the ramp. Nothing overhead.
- **Kicker (`dress.scaffold`).** Truss and scaffold with LED strips, the lip on the stage's rear
  rigging.
- **Landing (`dress.deck`).** A runway with LED edges through the crowd, in place of the timber
  boardwalk. The tier paint stays as it is.
- **The crowd.** 7,200 instances and 100,000 triangles today. Budget: 1,500 on high, 600 on
  medium, 200 on low.
  - Put them where the camera looks: the first 120 m in front of the stage, 14 to 34 m either
    side of the runway, densest at the barrier.
  - Use a cheaper shape than a 12-triangle box for the far rows.
  - Phone lights stay as a second `InstancedMesh`.
- **Lasers and pyro.** Ten additive beams and six flames are inside the transparent budget. Keep
  the beams' pivots on the roof front so they sweep the sky, not the flight line.
- **LEGEND landing: the B-stage.** A raised platform at the end of the runway, in the middle of
  the crowd. Start at `perch: { dx: -4, deck: 22, endH: 5, pop: 0, label: 'CENTRE STAGE!' }`.
  Pyro fires along its edges on touchdown (the `bossPerch` event).
- **Pass: the volcano awake.** `_volcanoHorizon(g, b, 2)` already draws it closer with thinner
  snow and a smoke column. Add a glowing vent. If you add a `waking` mode to `fuji-build.py`,
  keep the backdrop file's budget (65 KB).
- **Show moment.** The drop: at the player's apex the pyro fires, the lasers snap to white and
  the crowd's phone lights flash. Already wired through `g.userData.anim`. Retime it for the
  longer flight.

## 3. Jump 12: ERUPTION (lap 3, the finale)

**Picture.** A cloud bank, then black rock and lava rivers. The biggest ramp of the race on a
crater rim. You fly the crater as the summit erupts beside you, and land on the far slope.

- **Kick.** Start at `12: { fwd: 0.75, apex: 1.8 }`. Flown: all four tiers land. LEGEND apex
  68 m, APEX 79 m. Launch 30 / 32 / 36 degrees. Air at LEGEND 5.4 s on skis, 7.1 s on a board.
  Peak above the lip's level: 21 / 30 / 45 m, APEX 52 m.
  - This is the lowest launch angle of the nine, because the jump is so long (340 m to
    LEGEND). Try `0.7 / 2.0` as well and keep whichever feels bigger without passing 6 s on
    skis.
- **Zone overlap (fix this).** The LEGEND zone is x 316 to 364 and the APEX zone is x 357 to
  405. They overlap by 7 m. `BOSS_TIER_FRAC.APEX` is `[1.12, 1.15, 1.15]` in `src/sim/boss.js`.
  Change its first number to 1.15. This is the one edit outside your own lines that this brief
  allows, because only the finale uses APEX. It lengthens the finale's landing by about 10 m.
  Add a test that no two zones of any jump overlap.
- **The crater.** It is 150 m deep (`BOSS_GAPS[12].depth`). With the steep kick you are 210 to
  240 m above its floor, so the lava lake is small and far away.
  - Try `depth: 40`. The lake is then 100 to 130 m under you: still a long way down, but it
    fills the view and lights you from below.
  - The crater wall cones in `volcano.js` are sized from the lip's level plus 30 m. Re-check
    them after changing the depth.
- **Hero: centre.** `volcano.js` builds a lava plug whose tip is `hero.top`. After the kick that
  tip is about 20 m above the lip's level. Make it a broad rock spire with lava running down it,
  not a needle. Cut the fire columns (`_pylons`) from 32 m above the tip to about 10 m and keep
  them 30 m off the line.
- **Conquer: the summit erupts beside you.** Wire in `fuji-eruption.glb`.
  - Stand it past the far rim and off to one side (start 600 m past the lip, 300 m to the
    side), scaled so its vent is above your apex. Self-lit like the backdrop.
  - The plume leans away from the flight line.
  - Set `g.userData.valley` so the horizon ranges sink.
  - On laps 1 and 2 the mountain was dead ahead. Here it is beside you and close, and the crater
    you jump is on its flank. That is the change of relationship.
- **Smoke columns.** Fourteen transparent spheres either side of the line. Keep them at least
  34 m off the line, and inside the transparent budget (20 on high). They must not sit between
  the camera and the rider.
- **Run-in.** The cloud bank, ash chute, lava rivers and fire jets are built. Keep them. The
  jets fire as you pass.
- **Kicker (`dress.scaffold`).** Black basalt with glowing cracks and an obsidian lip. Keep the
  gold finale flags.
- **Show moment.** The fountain and lava bombs, already wired. Retime for the longer flight
  (the fountain holds for 3 s today).
- **No landmark landing on the finale** (decision D16 in the plan). APEX is the top reward.
  Do not add a perch.

**Not in this brief:** the finish line in the air, bullet time after the finish, and the wide
shot of the whole mountain. They depend on the race finish and are "later" in plan section 13.
Build ERUPTION as a jump you land and ride away from.

## 4. Models to build

| File | What | Size | Used by |
|---|---|---|---|
| `fuji-eruption.glb` | Exists (84 KB). Rebuild with `fuji-build.py` only if the plume needs to lean the other way | 84 KB | 12 |
| `stage.glb` | Main stage: arched roof, towers, speaker arrays, LED wall, scaffold back | 18,000 triangles, 0.5 MB | 8 |
| `fuji-waking.glb` (optional) | Backdrop with thin snow and a glowing vent | 65 KB | 8 |
| Lava spire | Procedural in `summit.js` is fine | 4,000 triangles | 12 |

The prompt for the person's competing stage model is in `GLB-PROMPTS.md`.

## 5. Order

1. Jump 8 complete (kick, stage, crowd budget, runway, B-stage perch, tier rings). Hand over
   shots.
2. Jump 12: the zone fix and kick first, then the crater depth, then the eruption model, then
   dressing.

## 6. Done when

- The checks in README section 5 pass for jumps 8 and 12.
- TORII RUN's tests still pass and its four preview shots are unchanged.
- THE DROP's crowd is inside the budget and the jump is inside `BossScenery.stats` limits.
- No two tier zones overlap on any jump (new test).
- The pull request lists the kicks you ended on, anything you changed from this brief, and
  anything you decided for the person.
