# Boss jumps: audit of the plan against TORII RUN and the code (2026-11-30)

This is the audit the person asked for before the build threads start. It checks `PLAN.md`
against `TORII-TEMPLATE.md` and against the code on `claude/project-thread-97ja4y` at `6f26d3b`.
`PLAN.md` has been revised to match. The build briefs are in `briefs/`.

No game code was changed. One read-only tool was added, `tools/boss/fly.mjs`, so every number
below can be reproduced.

## 1. The short version

1. **The steep kick cannot be copied to the other jumps as it is.** TORII's `fwd 0.6, apex 3` on
   the later jumps gives apexes of 57 to 114 m and 6 to 10 s of air. Each jump needs its own
   kick, and the briefs give starting values that were flown in the sim (section 3.2).
2. **The arc depends on which vehicle you ride, and it should not.** The float gravity clamp
   changes the apex when it bites. Today the fastest vehicle in each arena (which on the Rim and
   the Summit is the home vehicle) gets a 2 to 10 m apex on every flat jump, and the slowest gets
   up to 9 s of air. A 12-line change to the solve fixes both. It was prototyped in a scratch
   copy and passes all 11 boss tests (section 3.3). **This should land before any arena build.**
3. **TORII's perch flight lands 30 to 60 m past the end of the built landing.** On skis it comes
   down in the next lap. This is for the TORII thread, and it shapes the rule for every other
   landmark landing (section 3.4).
4. **The scenery is far over the draw budget.** A boss jump builds 300 to 500 separate meshes.
   TORII RUN builds 2,492, of which 2,323 cast shadows. The plan's budget was one draw call per
   landmark. One shared "bake" step fixes all nine jumps (section 5).
5. **Promise, pass, conquer is only built for the Summit.** BIG FROST does not appear on laps 1
   and 2 of Frost Park, and THE MOUTH does not appear at all on the Rim (section 4.2).
6. **Large parts of the plan described things that are not built or were cut**: the hero camera
   cut, the chicken line, the border in the air, STADIUM BOOTER, SKYHOOK, THE APEX DROP, 4 to 5 s
   windups. The plan now says what is built and what is later.
7. **Three threads will collide on five shared files** unless a short shared-prep step lands
   first (section 6). The work order in the plan is now: shared prep, then the three arenas in
   parallel.

## 2. How the audit was done

- Read `PLAN.md`, `TORII-TEMPLATE.md`, `src/sim/boss.js`, the boss parts of `planner.js`,
  `layout.js`, `game.js`, `camera.js`, `bossScenery.js`, every module in
  `src/render/boss/landmarks/`, `tests/boss.test.mjs` and `tools/boss/`.
- Flew all nine built jumps on board, skis and bike at 0.97, 1.04 and 1.12 times cruise in the
  real sim (`node tools/boss/fly.mjs`), with today's kicks and with candidate kicks
  (`--kick`).
- Prototyped the arc-first solve in a scratch copy of the repo and ran `tests/boss.test.mjs`
  against it (11 of 11 pass).
- Built every jump's scenery group headless (three.js with a stubbed canvas) and counted meshes,
  shadow casters, materials and triangles.
- `npm test` on the branch: the 132 tests that can run here pass. The other 12 files need
  `three`, which is not installed in this container, so they were not run.

## 3. Sim, sizes and tiers

### 3.1 What is built, per jump

Seed 1337. `x` is metres past the lip. Apex is above the approach line (the line the run-in
would follow past the lip), not above the lip's level.

| # | Jump | Arena, lap | Design speed | Lip | Run-in | ROOKIE / PRO / LEGEND zone centre | Landing ends | Gap | Footprint |
|---|---|---|---|---|---|---|---|---|---|
| 1 | LIFT GAP | Frost Park, 1 | 49 m/s | 18.1 m | 147 m | 109 / 134 / 160 | 187 | none | 402 m |
| 2 | CANYON GAP | The Rim, 1 | 63 | 18.3 | 189 | 116 / 143 / 170 | 198 | 8 to 102, 110 m deep | 455 |
| 4 | TORII RUN | The Summit, 1 | 67 | 18.7 | 201 | 129 / 160 / 190 | 219 | none | 488 |
| 5 | BREACH | Frost Park, 2 | 49 | 19.2 | 159 | 139 / 172 / 205 | 235 | 8 to 123, 14 m | 463 |
| 6 | FREIGHT GAP | The Rim, 2 | 63 | 19.4 | 205 | 146 / 181 / 215 | 246 | 8 to 129, 140 m | 519 |
| 8 | THE DROP | The Summit, 2 | 67 | 20.3 | 218 | 163 / 202 / 240 | 273 | none | 559 |
| 9 | THE GIANT'S BOARD | Frost Park, 3 | 49 | 20.7 | 172 | 177 / 218 / 260 | 294 | none | 534 |
| 10 | BROADSIDE | The Rim, 3 | 63 | 21.2 | 221 | 187 / 231 / 275 | 310 | 8 to 166, 120 m | 599 |
| 12 | ERUPTION | The Summit, 3 | 67 | 23.4 | 218 | 231 / 286 / 340 (APEX 381) | 421 | 8 to 205, 150 m | 706 |

Cruise speed by vehicle, which is what the tier bands are measured against:

| Arena | Lap 1 board / ski / bike | Lap 2 | Lap 3 |
|---|---|---|---|
| Frost Park (alpine) | 48 / 64 / 41 m/s | 52 / 69 / 44 | 57 / 74 / 48 |
| The Rim (canyon) | 33 / 40 / 64 | 36 / 43 / 70 | 39 / 47 / 76 |
| The Summit (sunset) | 48 / 64 / 41 | 52 / 69 / 44 | 57 / 74 / 48 |

The fastest vehicle is almost twice as fast as the slowest on the same jump. Everything in 3.2
to 3.3 follows from that.

Where the plan and the code disagreed, and which one the plan now follows:

| Subject | Plan said | Code does | Plan now says |
|---|---|---|---|
| Windup | 4 s, 4.5 s, 5 s (finale 4 s) | 3.0, 3.25, 3.5 s (finale 3.25) | The code. The person asked for shorter run-ins |
| Where the border is | At the apex: you land in the next biome | The whole jump, landing included, is inside the outgoing biome. The biome grows by the footprint | The code. TORII lands among its own cherry trees, and that is what was approved |
| Biome share | The two jumps take 45 to 70% of an 840 m biome | Each boss biome is 840 m plus the footprint | The code |
| Jumps you can fail | CANYON GAP and FREIGHT GAP | Five: 2, 5, 6, 10 and 12 (`BOSS_GAPS`) | The code, with a decision for the person on the finale (D15) |
| Zone colours | White, yellow, pink | Blue, green, gold, and pink for APEX (`TIER_COLORS`) | The code. It is what the person has seen |
| Landing matched to the arc within 12 degrees | Yes | No. Boss landings are not graded by angle at all (`airJump` is null in boss air). A clean boss landing is any landing that is not a wipeout | The code. See 3.5 |
| Chicken line, hero camera cut, pose, Crown, Boss Book, bots on boss jumps, finish in the air | Described as the design | Not built | Marked "later", with the chase camera as the design |

### 3.2 The steep kick, jump by jump

TORII's kick is `fwd 0.6, apex 3`. Copying it to other jumps, flown in the sim on today's code:

| # | Designed LEGEND apex at `0.6 / 3` | LEGEND air time, fastest to slowest vehicle |
|---|---|---|
| 1 LIFT GAP | 42 m | 3.7 to 5.9 s |
| 5 BREACH | 57 m | 4.4 to 6.9 s |
| 9 THE GIANT'S BOARD | 78 m | 5.2 to 8.1 s |
| 10 BROADSIDE | 84 m (a board gets 130 m) | 5.4 to 10.5 s |
| 12 ERUPTION | 114 m (a bike gets 130 m) | 6.8 to 10.7 s |

From jump 9 on that is too high and too long. The base apex grows from 14 m to 38 m across the race, so a fixed
multiplier of 3 grows with it. The kick has to shrink as the jumps grow. The starting values in
the briefs keep the LEGEND launch at 36 to 40 degrees (TORII is 42) and let the apex climb
gently from 36 m to 68 m:

| # | Kick `fwd / apex` | LEGEND apex | Peak above the lip's level (R / P / L) | Launch angle (R / P / L) |
|---|---|---|---|---|
| 1 LIFT GAP | 0.65 / 2.6 | 36 m | 12 / 17 / 25 m | 33 / 35 / 38 |
| 2 CANYON GAP | 0.65 / 2.8 | 42 | 15 / 20 / 30 | 35 / 37 / 40 |
| 4 TORII RUN (built) | 0.6 / 3 | 51 | 19 / 26 / 37 | 37 / 39 / 42 |
| 5 BREACH | 0.65 / 2.6 | 49 | 17 / 24 / 34 | 34 / 36 / 40 |
| 6 FREIGHT GAP | 0.65 / 2.6 | 52 | 18 / 25 / 36 | 34 / 36 / 40 |
| 8 THE DROP | 0.7 / 2.3 | 55 | 19 / 26 / 38 | 33 / 35 / 39 |
| 9 THE GIANT'S BOARD | 0.7 / 2.2 | 57 | 19 / 26 / 39 | 32 / 34 / 38 |
| 10 BROADSIDE | 0.7 / 2.1 | 59 | 19 / 27 / 39 | 31 / 34 / 37 |
| 12 ERUPTION | 0.75 / 1.8 | 68 (APEX 79) | 21 / 30 / 45 (APEX 52) | 30 / 32 / 36 |

With these kicks every tier lands in its own zone on every vehicle, on today's code and on the
arc-first prototype. They are starting values. The feel still has to be checked by flying them.

### 3.3 The float clamp makes the arc depend on the vehicle

`solveBossLaunch` picks a float gravity so the arc peaks at the tier's apex and lands on the
zone. That gravity is clamped to 0.4 to 1.0 times `GRAVITY`. When the clamp bites, the code
keeps the air speed and changes the apex instead.

**Fast vehicle, clamp at 1.0: the apex collapses.** Today's code, flat arcs, LEGEND:

| # | Designed apex | Board | Skis | Bike |
|---|---|---|---|---|
| 1 LIFT GAP | 14 m | 14 m, 3.0 s | **4 m, 2.2 s** | 14 m, 3.5 s |
| 2 CANYON GAP | 15 | 15 m, 4.7 s | 15 m, 3.8 s | **4 m, 2.3 s** |
| 6 FREIGHT GAP | 20 | 20 m, 5.3 s | 20 m, 4.4 s | **6 m, 2.7 s** |
| 9 THE GIANT'S BOARD | 26 | 26 m, 4.0 s | **9 m, 3.1 s** | 26 m, 4.9 s |
| 10 BROADSIDE | 28 | 28 m, 6.3 s | 28 m, 5.3 s | **10 m, 3.2 s** |

On the Rim the bike is the home vehicle and it gets the worst jump. This is the same effect
that made TORII's first flat launch skim the pagoda. It also means the hero landmark, which
`_hero` sizes to sit 3.5 m under a design-speed ROOKIE arc, is taller than a fast rider's real
arc: on LIFT GAP a ROOKIE on skis peaks 2 m above the approach line and flies through the
chairlift.

**Slow vehicle, clamp at 0.4: the apex inflates.** With a steep kick on today's code, a board at
BROADSIDE flies an 86 m apex for 9.0 s where the design is 59 m. On TORII RUN a bike at PRO gets
43 m and 6.3 s where the design is 37 m.

**The fix: keep the arc, change the air speed ("arc-first").** The air speed is already
separate from the lip speed (the steep kick scales it and `_landBoss` gives the lip speed back),
so when the clamp bites the solve can keep the designed apex and return a different air speed:

```js
export function solveBossLaunch(v, X, apex, drop) {
  const A = Math.max(0.5, apex);
  const q = Math.sqrt(2 * A) + Math.sqrt(2 * Math.max(0, A + drop));
  let T = X / Math.max(1, v);
  let g = (q / T) ** 2;
  const gMin = FLOAT_MIN * GRAVITY;
  const gMax = FLOAT_MAX * GRAVITY;
  if (g < gMin || g > gMax) {
    g = Math.min(gMax, Math.max(gMin, g));
    T = q / Math.sqrt(g); // keep the arc, change the air time
  }
  return { vy: Math.sqrt(2 * g * A), g, apex: A, T, v: X / T };
}
```

`_launchBoss` then sets `this.speed = sol.v`, and `bossPerchTop`, `_hero` and `_tierArc` use
`sol.v` for their `x / v`. Result in the scratch copy:

- All 11 boss tests pass. TORII's tiers and perch are unchanged on all three vehicles.
- Every vehicle flies exactly the designed arc, so the hero landmark, the height gauge, the
  perch and the show moments line up for everyone. TORII's bike arcs become the designed 28 and
  37 m instead of 31 and 43 m.
- Air time now varies by at most 1.58 times between the fastest and slowest vehicle (the square
  root of 1.0 / 0.4), instead of by the full speed ratio.

With `FLOAT_MIN` raised from 0.4 to 0.55 as well, the spread drops to 1.35 times. LEGEND air
time with the kicks from 3.2, arc-first, floor 0.55:

| # | Fastest vehicle | Middle | Slowest |
|---|---|---|---|
| 1 LIFT GAP | 3.8 s (skis) | 4.6 (board) | 5.1 (bike) |
| 2 CANYON GAP | 4.0 (bike) | 5.4 | 5.4 |
| 5 BREACH | 4.4 (skis) | 5.4 | 5.9 |
| 6 FREIGHT GAP | 4.5 (bike) | 6.1 | 6.1 |
| 8 THE DROP | 4.7 (skis) | 5.8 | 6.4 |
| 9 THE GIANT'S BOARD | 4.8 (skis) | 5.8 | 6.5 |
| 10 BROADSIDE | 5.0 (bike) | 6.7 | 6.7 |
| 12 ERUPTION | 5.4 (skis) | 7.1 | 7.2 |

Raising the floor also shortens TORII's board and bike flights a little (ROOKIE on a board goes
from 4.6 to 4.5 s, on a bike from 5.4 to 4.5 s). The person approved TORII's feel, so the floor
is a decision for them (D13), and the briefs do not depend on it.

### 3.4 The perch (LEGEND lands on the landmark)

Findings on TORII RUN's perch, measured on seeds 1337, 7 and 42. **These are for the TORII
thread. Nothing was changed.**

| Vehicle | Final touchdown | Landing deck ends | Jump's exit | Lands in | Vertical speed |
|---|---|---|---|---|---|
| Board | x 257 | x 225 | x 245 | Sunset, past the jump | 52 m/s down |
| Skis | x 279 | x 225 | x 245 | **Lap 2, alpine** (the lap ends at x 275) | 53 m/s down |
| Bike | x 249 | x 225 | x 245 | Sunset, past the jump | 52 m/s down |

- The deck's near edge sits on the LEGEND arc 14 m before the zone centre. The arc comes down at
  about 70 degrees there, so the deck is about 28 m above the snow. The ground also falls away
  under the flat deck. A hop off the far edge at full gravity then drops about 43 m and travels
  50 to 80 m. That puts the touchdown past the tier paint, past the timber deck and past the end
  of the jump, where the next act's features can stand. The project file `torii-top-deck.jpg`
  shows it: the last frames look down on a banner gate under the rider.
- Total LEGEND flight is 6.5 s on skis, 8.1 s on a board and 9.1 s on a bike.
- `_bossPerch` snaps the rider onto the deck once `x` is inside the deck and they are falling.
  It does not check height. With the clamp (3.3) a rider's real arc can differ from the arc the
  deck was placed on, so the snap can be a visible jump. Arc-first removes the cause.
- `BOSS_PERCH` is one global record (points, label `TORII TOP!`, deck 22 m, pop, boost), and
  the toast text in `main.js` is hard-coded. A second perch needs a record per jump.

What this means for the other jumps. The landings slope at 25 to 32 degrees, so the ground
falls away at 17 to 27 m/s under a rider moving at air speed. Anything that leaves a deck
travelling level takes a long time to catch the slope: a level exit from only 6 m up still
carries 55 to 115 m. So:

1. **A landmark landing always carries LEGEND past the LEGEND zone**, and the landing has to be
   built to catch it. `landEndX` (planner and layout) must add the deck and the drop off its end
   for a jump with a perch, and a test must assert the final touchdown is on the built landing.
2. **Leave the deck along the slope, low.** Give the deck a far-edge height (`endH`, 4 to 6 m
   above the landing) and let the rider leave it moving along the deck, not level. From 6 m the
   drop to the snow is then 0.6 s or less, about 10 to 35 m of travel. Riders on the ground pass
   under the low end.
3. **Two shapes cover every landmark in the briefs.** A low deck parallel to the landing (a
   roof, boxcar tops, a wreck's deck, a platform): near edge on the LEGEND arc 3 to 4 m before
   the zone centre, about 5 m up. Or a slide: near edge high on the arc, far edge low (THE
   GIANT'S BOARD).
4. **A high, flat deck with a level exit, like TORII's**, costs 60 to 80 m of extra landing.

### 3.5 Landing angle

With a steep kick the LEGEND arc comes down at about 70 degrees onto a landing that slopes 25
to 32 degrees. The plan's rule (landing slope within 3 to 5 degrees of the descent angle) is not
what is built, and it cannot be with these arcs. It costs nothing in the sim today, because boss
landings are not graded by angle. It is a look-and-feel matter only: the squash, shake and
hitstop on touchdown carry it. The plan's score formula (tier base times landing grade) is
marked as later.

### 3.6 Smaller things

- `_updateBossGauge` hard-codes `total: 9`. Fine until the Rift jumps exist.
- On ERUPTION the LEGEND zone (x 316 to 364) and the APEX zone (x 357 to 405) overlap by 7 m,
  because APEX sits at 1.12 times the LEGEND distance and each zone is 0.07 wide either side.
  `tierAtX` gives the overlap to APEX. Move APEX to 1.15 or narrow the zones (Summit brief).
- The boss flag is per device (`?boss=1`), and it changes the course length. `COURSE_VERSION` is
  still 2 with the flag on or off, so two players in one room with different flags would ride
  different courses. Before boss jumps are on by default, the room has to agree on the flag (the
  plan's `COURSE_VERSION` bump).
- Bots have no boss code (`src/sim/bots/` never mentions it). They neither score nor fail a boss
  jump. This is the plan's BJ5 and is still later.
- A wingsuit rider skips the boss launch (`feat.boss && this.vehicle !== 'wing'`). The plan's
  fly-through for wingsuits at ground arenas is later.
- With no chicken line, a rider who arrives below 0.93 times cruise at a gap jump always falls
  in (about 3 s). The run-ins are now 3 to 3.5 s, so there is little time to recover speed after
  a mistake. See D14.

## 4. Scenery and landmarks

### 4.1 The hero rule after the steep kick

- Plan 4.4 rule 1 said the thing you clear sits at about lip height. `_hero` puts its top 3.5 m
  under the ROOKIE arc at 35% of the way to the ROOKIE zone. With a steep kick that point is 13
  to 23 m **above** the lip's level and 37 to 60 m above the ground (150 to 210 m above the
  floor of a canyon gap). So every centre hero becomes a tall structure: a chairlift whose
  rope hangs 34 m up, a 46 m festival stage, a trestle about 180 m tall. That reads well from the run-in (it now
  stands above the lip), but each module was proportioned for the flat arc and must be
  re-proportioned when its kick lands.
- `_pylons` frames add 26 to 32 m above the hero top. After the kick those would be 60 to 90 m
  tall. They need cutting back per jump.
- A height gauge hero ends up 50 to 80 m tall, because it has to span the three arcs where they
  are well separated. BIG FROST at the plan's 45 m is too small for that job.
- Rule 4 from the template stays: nothing overhead on the run-in, and nothing within about 10 m
  of any tier's arc, because the camera flies 9 m behind the rider.

### 4.2 Promise, pass, conquer

| Arena | Lap 1: promise | Lap 2: pass | Lap 3: conquer |
|---|---|---|---|
| Frost Park | **Missing.** `chairlift.js` has no BIG FROST | **Missing.** `breach.js` has no BIG FROST | Placeholder: a snowman on the centreline and a gold slab 1.2 m over the LEGEND zone. Not on the LEGEND arc, not a perch |
| The Rim | **Missing.** THE MOUTH is not drawn | **Missing** | **Missing.** `mouth-arch.js` exists but no jump uses it |
| The Summit | Built (Fuji backdrop, valley opening) | Built as a placeholder (`_volcanoHorizon(g, b, 2)`, smoke) | `fuji-eruption.glb` exists and is not wired in |

The briefs add the missing beats.

### 4.3 Modules nobody uses

`grandstand.js`, `container-lift.js` and `apex-tower.js` belong to jumps that were cut
(STADIUM BOOTER, SKYHOOK, THE APEX DROP). `big-frost-beside.js` and `mouth-arch.js` are not in
`BOSS_LANDMARKS` either, but the Frost Park and Rim briefs reuse the ideas. Shared prep deletes
the first three.

## 5. Performance

Measured by building each jump's scenery group headless (GLB heroes not loaded, so the pagoda's
19,000 triangles are on top of TORII's number):

| # | Jump | Meshes (one draw call each) | Shadow casters | Materials | Triangles |
|---|---|---|---|---|---|
| 1 | LIFT GAP | 360 | 207 | 20 | 13,112 |
| 2 | CANYON GAP | 322 | 121 | 19 | 16,628 |
| 4 | TORII RUN | **2,492** | **2,323** | 34 | 60,136 |
| 5 | BREACH | 296 | 115 | 24 | 14,736 |
| 6 | FREIGHT GAP | 343 | 119 | 19 | 10,724 |
| 8 | THE DROP | 348 | 140 | 26 | 100,428 (7,200 crowd instances) |
| 9 | THE GIANT'S BOARD | 295 | 120 | 19 | 11,808 |
| 10 | BROADSIDE | 373 | 137 | 22 | 17,380 |
| 12 | ERUPTION | 484 | 141 | 22 | 41,080 |

For scale: the visual plan's whole-frame budget is 200 draw calls on high, 140 on medium and 100
on low, across all passes (`plans/aaa-visual-overhaul/budgets.json`). The boss plan's own budget
was one draw call per landmark and 8,000 triangles.

- The shared base alone (deck, zone paint, name arch, taped funnel, tower scaffold) is about 290
  meshes. Every `_put` is its own `Mesh` with `castShadow = true`.
- Frustum culling hides part of it, but the run-in, kicker and hero are all in view together
  from the top of the windup, which is the frame that matters.
- Only the jump you are near is alive (boss jumps are streamed), so the cost is per jump, not
  times nine.

The fix is one shared helper, not nine rewrites: after a landmark module returns, merge every
static mesh in the group by material into one mesh per material (about 20 to 35 draw calls per
jump), leave pieces marked dynamic alone, and let only the hero and the kicker cast shadows.
Repeated kit pieces (torii, cherry trees, lanterns, crowd, chairs, cannons) become
`InstancedMesh`. THE DROP's crowd drops from 7,200 instances to at most 1,500. The new budget
is in plan section 12.

## 6. Order of work and concurrency

Three arena threads plus the TORII thread would all edit these files:

| Shared file | Why each thread touches it | How shared prep removes the collision |
|---|---|---|
| `src/sim/boss.js` | A `BOSS_KICK` line and a perch per jump | Per-jump perch record lands first. After that each thread adds its own lines only |
| `src/sim/game.js` | A second perch type would fork `_bossPerch` | One generic perch (flat or sloped deck) lands first |
| `src/render/bossScenery.js` | New materials in the constructor, kicker and deck restyling in `_scaffold` and `_deck` | Materials move to kit files. `_build` takes per-landmark dressing overrides |
| `src/render/camera.js` | Per-jump camera tweaks | Camera stays generic. A jump that needs a tweak asks the integrating thread |
| `tests/boss.test.mjs` | Every thread appends tests at the end | One test file per arena, with `rideBoss` in a shared helper |

Other process points:

- **Branches.** Each thread works on its own branch cut from `claude/project-thread-97ja4y`
  after shared prep is in, and opens its pull request **into that branch**, not into `main`.
- **The test build.** The person approved pushing the boss test build to `docs/boss` on `main`
  for the boss jump thread. Four threads rebuilding the same folder would overwrite each other,
  and that approval was given to one thread. Arena threads attach screenshots and contact
  sheets to project files instead. Only the integrating thread publishes the build.
- **Stale design data.** `tools/boss/markers.mjs`, `boss-jumps.json`, `schematics.html` and
  `tools/boss/boss-table.mjs` still describe the first plan: 840 m borders, the old sizes, 2 to
  3 s windups, and STADIUM BOOTER, SHOULDER HIGH, SKYHOOK, THE MOUTH and THE APEX DROP. The
  level preview already reads the built jumps from the planner when `?boss=1` is on. Shared
  prep regenerates the JSON from the planner or retires it.
- **The fly-through tool.** The template mentions `ramp.cjs`-style runs. That script was never
  committed. `tools/boss/fly.mjs` (added with this audit) does the same job headless.

## 7. What changed in PLAN.md

- **Top.** A new status section (0): what is built, what is next, what is later, and which file
  wins. The companion table marks the first plan's design data as out of date.
- **Section 3** rewritten: the jump closes the biome, and the border comes after the landing.
- **Section 4.1 and 4.2.** Run-ins, apexes and footprints from the code. The line-up table gains
  a column for hero placement and one for what LEGEND lands on. A new table says how each
  arena's landmark shows on each lap. Arena names fixed (The Summit, not Summit Stadium).
- **Section 4.3** (the finale), **9.2 and 9.3.** THE APEX DROP, the helicopters and the roll-in
  tower are replaced by ERUPTION as built. The finish in the air is marked later.
- **Section 4.4 to 4.6.** The visibility rules and the hero rule are rewritten for the steep
  kick, with the two hero placements (centre, height gauge). The walkthrough matches the briefs.
- **Section 5.** The timeline has a state column. The chase camera is the design.
- **Section 6.** As-built sizes, the per-jump kick table, the arc-first solve, air times, the
  real footprints, and a new 6.5 with the perch rules. Landings are not matched to the descent
  angle, and the plan no longer says they are.
- **Section 7.** A state line. 7.2: a late pose release costs a tier, since boss landings have
  no angle grade. 7.3: the Crown is switched on for the home vehicle, since every vehicle now
  flies the same arc. 7.4 rewritten: the Rim's jumps are ground jumps, THE MOUTH is a landmark,
  THE CRACK is THE EDGE.
- **Section 8.** 8.1: the gauge as built. 8.4: five gap jumps, what a fall costs, and the chicken
  line marked not built.
- **Section 9.** 9.1 marked not built. 9.4: what is built and what is not, and the per-device
  flag problem.
- **Section 10.** Tier colours as built, the perch bonus, the boost applied on landing (no
  painted pads). 10.2: the landing-grade multiplier is dropped. 10.3 marked not built.
- **Section 11.** The camera, HUD and audio as built. 11.4 rewritten: one module per jump, GLB
  landmarks, themed kickers, kit files.
- **Section 12.** Budgets rewritten from the measurements in section 5 above.
- **Section 13.** New work order: shared prep, three arenas in parallel, integration, then a
  list of later steps (L1 to L8) in place of BJ0 to BJ7.
- **Section 14.** The tests that exist, the ones shared prep and the arenas add, the harnesses
  that exist (`fly.mjs`, preview shots), and a playtest for the whole race.
- **Sections 15 and 16.** New risks. D2, D6, D7 and D12 brought up to date. New decisions D13 to
  D17.

Sections 1 and 2 (the brief and the research) are unchanged.

## 8. For the TORII thread (not changed here)

1. The perch hop lands past the built landing and, on skis, in the next lap (3.4).
2. `_bossPerch` has no height check (3.4).
3. TORII RUN's scenery is 2,492 meshes with 2,323 shadow casters (section 5). The torii tunnel,
   cherry trees and lanterns are the bulk of it.
4. A bike gets 5.4 s (ROOKIE) to 9.1 s (LEGEND) of air on TORII RUN. Arc-first plus a 0.55 floor
   brings ROOKIE and PRO to 4.5 and 5.1 s.

## 9. Decisions for the person

These are also in plan section 16.

| # | Decision | Recommended |
|---|---|---|
| D13 | Raise the float floor from 0.4 to 0.55, so slow vehicles get at most 1.35 times the fast vehicle's air time. It shortens TORII's board and bike flights slightly | Yes, after flying TORII once with it |
| D14 | Gap jumps with no chicken line: a rider below ROOKIE speed always falls in | Keep the fall on laps 2 and 3. On lap 1 (CANYON GAP) let a slow rider scrape onto the far rim with no tier, until the chicken line exists |
| D15 | Can the finale be failed (INTO THE CRATER)? | Yes, but the respawn puts you across the finish with the 3 s penalty, so the race always ends |
| D16 | A landmark landing on the finale | No. APEX is the finale's top reward. Revisit after the other eight |
| D17 | BIG FROST's size. The plan said 45 m. The steep kick needs about 60 to 90 m for the height gauge and for him to show above the lip while holding the board | Let the geometry size it |
