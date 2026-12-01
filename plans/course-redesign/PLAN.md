# APEX DROP: biome and course redesign plan

This is the execution plan for rebuilding how APEX DROP's biomes, courses, features and
jumps are designed and generated, so that each biome feels like a different place built
for a different vehicle, runs breathe (calm, build-up, big moment, landing, chain), jumps
vary and land on real landings, and the wingsuit canyon becomes a signature flight.

It is written for the thread that will execute it. Read sections 1 to 4 once, then work
through section 11 in order. Companions in this folder:

| File | What it holds |
|---|---|
| `RESEARCH.md` | Every source read, what it says, and what this plan takes from it |
| `catalogue.json` | The feature and landform catalogue: geometry parameters, vehicles, intensity weights, implementation notes |
| `grammar.json` | Beats, phrases and act templates per biome, with timing in seconds and the pacing gates |
| `../../tools/course/pacing-baseline.mjs` | Working pacing analyzer; measures today's generator (section 2). Grow it into the gate in section 10 |
| `../../tools/course/jump-table.mjs` | Jump sizing with the sim's own gravity model (section 6) |

---

## 1. Goal, constraints, non-goals

**What the person asked for (2026-11-29), in their words where possible:**

1. Biomes that "accommodate or have advantages for certain vehicles" and actually feel
   distinct, with "more variety".
2. On a snowboard you should be able to "build up some speed, then do a jump, land on a
   ramp or something, and chain through different things". Today that is hard to do.
3. More "differences in jumps".
4. More rhythm: not a constant "boom, boom, boom", but "slight calms", "moments where
   there's build up for a big jump", then "land and then a feature".
5. Use the environment more. The wingsuit canyon is "grossly underutilized".
6. Learn from how other games use environment and features, and from highly rated
   player-made maps.

**Hard constraints.**

- **64-player multiplayer.** Every client builds the course locally from the room seed,
  so generation must stay deterministic and identical across clients, frame rates and
  join times (section 7.6).
- **Draw-call budget** from the AAA visual plan (`plans/aaa-visual-overhaul/budgets.json`,
  PR #3): course features get 18 main + 8 shadow calls on high, 14 + 4 on medium.
  Terrain shape is free (it is baked into terrain chunks), so the redesign moves variety
  into landforms, not into more props (section 7.7).
- **`npm test` passes at every commit.** Existing tests that encode the old rhythm
  (`tests/sim.test.mjs`, "Rhythm course avoids ramp-after-ramp...") are replaced by the
  new pacing and landability tests in the same commit that changes the behaviour.

**Agreed seams with the two parallel threads** (confirmed with both on 2026-11-29):

| Thread | Owns | This plan relies on |
|---|---|---|
| Vehicle handling (PR #6, `plans/vehicle-handling/PLAN.md`) | Input, ground steering/carve model, speed economy (ski tuck, bike pedal taps, board slash and bike drift scrub, timed bike pump), ollie preload, spin/flip/air control, camera, audio, haptics | Their speed model reads `terrain.grade(s)` (falls back to `baseYSlope`): cruise and accel scale by up to +/-10% with grade. Tuck and pedal are the player's build-up tools, slash and drift the scrub tools. Gravity 31, fall x1.15, the long-air term, the 44 deg clean and 84 deg crash checks, `kickerMul`, and wingsuit glide numbers stay as they are. Their final numbers (PR #6, section 11 of their plan): an 8.6 m lane change takes 0.57 s on the board, 0.38 s on skis (0.53 s in a tuck at about 70 m/s) and 0.55 s on the bike; ollie preload adds up to +3.4 / +2.4 / +3.0 vy; normal riding keeps 97 to 99% of straight-line pace. |
| AAA visual build (PR #4, `?gfx=next`, branch `claude/project-thread-tzabj9`) | Everything under `src/render/next/`, all meshes and materials | This plan owns `src/sim` course and terrain. The visual thread reads `terrain.groundY(s,u)` (must stay pure, allocation-free and cheap), `getBiomeInfo(s).blend`, `getChasmInfo`, the course entity lists, and the new `course.landforms` and `course.anchors`. **Phase 1 keeps the 840 m biome boundaries** so their hero shots (seed 229) and set pieces (lodge 700 to 760, rock arch 1225 to 1245) hold; once anchors exist they move onto anchor ids and phase 2 may change lengths. Track width must be read from `TRACK.halfWidth` or per-s from landform data, never assumed. |

This plan owns, and the handling thread agreed: world-space air (height above ground is
derived, not integrated), landing grading by touchdown position and slope match, and
speed-solved kicker launches. `_finishLanding`'s per-vehicle speed effects (board +3.5,
bike pump, stomp +10) stay callable because the handling thread is turning the bike pump
into a timed input there.

**Non-goals.** Meshes and materials (visual thread), handling feel (handling thread),
netcode beyond a course-version check, HUD redesign beyond the one speed-band gauge in
section 6.4, new scoring systems.

---

## 2. Why it feels samey today (measured)

All numbers below were measured on `main` at `052b5ff` with
`tools/course/pacing-baseline.mjs` and direct reading of `src/sim/`.

**Every biome is the same mountain.** `terrain.js` has one height function for the whole
world: `baseY = -0.26 s` plus two sine rollers of 5.2 m and 1.9 m, the same cross-track
bowl and the same S-curve spine. Biomes differ only in colour and in which props spawn.
The only real landform anywhere is the chasm drop (42 m deep, flat-floored, two 190 m
gaps per lap).

**Slope does nothing.** Ground speed chases a fixed cruise target per vehicle; the
terrain grade never enters it. The "tuck lull" is a flat x1.12 cruise multiplier painted
onto a stretch of identical slope. So "building speed" has no physical meaning and there
is nothing to build towards.

**Air ignores the ground.** `_stepAir` integrates `h` as height above whatever ground is
under the rider, and lands when `h <= 0`. The terrain shape under a jump never matters:
you cannot land on a downslope, overshoot a knuckle, drop off a ledge, or step up. Every
jump is a vertical impulse (mega kicker 19.5 or 21.5 m/s, mini kicker 14.8 or 17, rail
pop, wall boost 15.5) followed by the same parabola onto the same slope. That is why
jumps feel alike and why "land on a ramp" is impossible.

**It never breathes.** Measured over two laps, three seeds, converting distance to time
at each zone's home-vehicle speed:

| Metric | Seed 1337 | Seed 229 | Seed 77 | Target (section 5.4) |
|---|---|---|---|---|
| Median time between interactive elements | 0.64 s | 0.71 s | 0.67 s | 1.2 to 2.0 s |
| Share of the run that is calm (intensity < 0.25) | 6% | 5% | 4% | 20 to 35% |
| Longest calm stretch | 2.3 s | 2.1 s | 1.5 s | 4 to 9 s, at least once per biome |
| Longest unbroken intense stretch (> 0.6) | 17.2 s | 14.8 s | 10.3 s | 10 s or less |
| Intensity peaks per minute (>= 0.8) | 17.2 | 18.3 | 16.2 | 4 to 7 |

The generator streams "sets" of 95 to 145 m back to back. Each zone picks uniformly from
a five-move pool with only a no-immediate-repeat rule, and freeride uses a fixed
`groove, cruise, build` cycle. There is no structure above the set, so intensity is flat
and high everywhere: 17 peaks a minute is the "boom, boom, boom".

**The same decision over and over.** Three-lane forks (rail, kicker, wild card) arrive
every 132 to 155 m, always the same three choices at the same three lane positions.

**Vehicle advantage is mostly a score multiplier.** Every biome is the same 33 m wide
slope, so any vehicle can ride any feature; advantages come from `SYNERGY` speed
multipliers and per-vehicle bonuses (board rails x1.5, ski slalom x1.45, bike smashes
crates). Nothing about the terrain says "this place is for bikes".

**The wingsuit canyon is two short gaps.** The chasm biome is 840 m with two 190 m gaps,
42 m deep, about 3 s of flight each, holding three objects (ring, thermal or needle,
target). Between gaps the wingsuit flies over the same snowy track as everyone else
(see `plans/aaa-visual-overhaul/baseline/chasm_300.jpg`: pines and flat snow). There are
no walls, no terrain to skim except the track, and bots just hover at a fixed height.

**Determinism is fine today, but fragile.** The same seed produced identical entities
when the course was advanced in 0.8 m and 13.7 m steps (199 of 199 events matched). It
works because one RNG stream is consumed in a stable order and pruning only removes
things behind the player, but generation still depends on call order and on pruned
lists. The new generator removes that fragility (section 7.2).

---

## 3. Design pillars

1. **Terrain is the level.** Jumps, landings, berms, step-downs, gullies, canyon walls
   and benches are landforms inside `groundY`, not props sitting on a uniform slope.
   This is also what keeps the draw-call budget: shape costs no draw calls.
2. **Rhythm has rests.** Every biome visit is an act with an arc (calm, rhythm, build,
   hit, land into a chain, breather, set piece, climax). Calm is designed, not leftover.
3. **A jump is takeoff + flight + landing.** Air is simulated in world space; every
   jump has a landing shaped for it and a speed band; you land on a downslope, and the
   next feature is placed where your landing delivers you.
4. **Each biome is built for one vehicle and passable by all.** The home vehicle's
   speed band sizes the jumps, its strengths shape the features, and other vehicles get
   a readable B-line that is slower and scores less but never bricks the run.
5. **Lines, not lanes.** Choice comes from parallel lines through terrain (big line vs
   tech line, high line vs low line), as at Joyride, not only from three props side by
   side. The three-lane fork survives as one phrase type among many.

---

## 4. Biome identities

Biome ids, colours and order stay (`alpine`, `canyon`, `chasm`, `sunset`), and in
phase 1 so do the 840 m lengths. The terrain, features and pacing inside each change.

| | Bluebird Snowpark (`alpine`) | Red Rock Canyon (`canyon`) | Glacier Rift (`chasm`) | Sunset Summit Stadium (`sunset`) |
|---|---|---|---|---|
| Home vehicle | Snowboard | Downhill MTB | Wingsuit | Skis |
| Fantasy | A terraced resort park: jump lines and rail gardens between groomed benches | A singletrack ripping through a sandstone slot canyon and along a rim | Diving off an ice ridge into a canyon and threading it to the valley | A fast, open, golden-hour stadium course with huge kickers and long carves |
| Average grade | -0.20, stepped: flat decks with steeper drops between | -0.30, uneven: steep chutes, short climbs (grade reversals), ledges | Ridge -0.15, then the canyon floor falls 150 to 250 m | -0.32, long and smooth, the fastest biome |
| Track width | 33 m (park) | 14 to 22 m in the slot, 33 m on the rim | Flight corridor 18 to 60 m between walls; rim trail 10 m | 40 to 50 m (super-G) |
| Curvature | Gentle; straight jump lines | Tight: berms every 2 to 4 s in tech sections | Long straights and gentle S-bends (wingsuits drift, they do not carve) | Long sweeping turns, wide radius |
| Home speed band | 42 to 56 m/s (board cruise 47.5) | 56 to 70 m/s (bike cruise 64.5) | 55 to 85 m/s (dive-driven) | 60 to 74 m/s (ski cruise 63.7, tuck about 70) |
| Signature terrain | Benches (flat decks for rail gardens) separated by step-downs; table lines; quarterpipe/spine channel | Slot walls you can wallride, rock gardens, ledges and drops, rollers and doubles, a road gap, a rock arch | Ridge exit, wall-lined narrows, an ice arch, an open basin with thermals, a ridge rollover, a couloir, an ice cave | Long fall-line pitches with compressions and rollers, natural wind lips and cornices, the stadium jump line |
| Calm looks like | Riding along a groomed bench past the lodge and lift, carving, butter pads | Fast smooth rim trail with the canyon vista dropping away | The basin: wide sky, cloud sea, thermals, no obstacles | A long open traverse at sunset before the stadium, or the run-out to the next biome |
| Signature set piece | The Park Ladder: a four-jump progression (S, M, L, XL hero) with a rail garden on the deck between L and XL | The Slot: walls close in, berm-berm-wallride, then the Road Gap over the canyon road and out under the rock arch | The Rift itself (section 8) | The Stadium Line: three big booters in the grandstands, finale XL |

### 4.1 How each biome favours its vehicle (and keeps the others alive)

The advantage comes from geometry first, numbers second:

- **Speed bands size the jumps.** Park jumps are built for 42 to 56 m/s. A board at 47.5
  sits in the middle. Skis (63.7) and bikes (64.5) arrive too fast and must scrub (slash
  or drift) or they overshoot to the flat bottom. Stadium booters are built for 60 to 74:
  skis hit them naturally, a board must boost to clear them and otherwise takes the side
  rollers. That one rule makes "this place suits my vehicle" felt, not read on a label.
- **Feature affinity** (full matrix in `catalogue.json`, `vehicles` per feature):
  rails, boxes, butter decks and quarterpipes favour the board (magnet capture, rail
  bonus); gates, compressions, carve rollers and long fall-line pitches favour skis
  (carve slingshot, tuck); rock gardens, whoops, berms, wallrides and drops favour the
  bike (pump boost on landing, smash, `rough` surface penalty for others); corridors,
  walls, arches and thermals belong to the wingsuit.
- **Surface tags** on landforms: `groomed`, `powder`, `ice`, `dirt`, `rock`, `rough`.
  `rough` (rock gardens, roots) applies a speed drag to non-bike ground vehicles (about
  -15% target speed while on it, tunable by the handling thread). Existing `SYNERGY`
  stays as the biome-wide multiplier.
- **B-lines for everyone.** Every set piece and every L/XL jump has a visible bypass:
  a roller line beside the park XL, a fire road beside the canyon slot, the rim trail
  above the Rift, side rollers beside the stadium booters. The B-line is about 10% slower
  and scores about half, never a dead end (IMBA: "There should always be an easier,
  alternate route around a technical feature or jump").
- **Swap moments are telegraphed.** A swap gate sits at the start of each biome's
  signature section, in the calm before it, so swapping is a decision in a quiet moment,
  not a panic.

### 4.2 Using the environment

Each biome gets environmental features that are both scenery and gameplay, so the world
stops being a backdrop (catalogue ids in brackets):

- **Alpine:** the lodge roof gap (`roof-gap`), chairlift tower jib and cable skim for
  the wingsuit (`lift-skim`), a frozen stream with a log bridge rail (`log-rail`),
  natural wind lips off the groomer edges (`wind-lip`).
- **Canyon:** slot walls you can wallride (`wallride`), the rock arch line (`arch-line`),
  the road gap over the canyon road (`road-gap`), ledges you drop off (`ledge-drop`),
  a fallen-log skinny (`log-ride`), the rim with a sheer drop for the wingsuit to
  launch off (`rim-launch`).
- **Rift:** ice walls (proximity), seracs and ice arches (thread), a couloir (dive),
  an ice cave (optional low line), a frozen waterfall curtain, a rope bridge to fly under.
- **Sunset:** cornices (`cornice-drop`), the stadium grandstand step-down, floodlight
  tower gates for the slalom (`tower-gates`), spines between the stands (`spine`).

---

## 5. Pacing grammar

Adapted from rhythm-based level generation (Smith et al. 2009, see RESEARCH.md): a
rhythm tier decides **when** things happen, in seconds; a geometry tier decides
**what** realises each beat under the sim's physics. Seconds are converted to metres
with the segment's design speed (the centre of the home speed band), so a phrase feels
the same whatever its length in metres.

### 5.1 Beats

A beat is the smallest unit: one interaction, or one deliberate absence of one.

| Beat | Duration | Intensity | Realised by (examples) |
|---|---|---|---|
| `cruise` | 2 to 6 s | 0 to 0.15 | Open groomer, rim trail, basin; optional carve line or pickups only |
| `carve` | 1.5 to 4 s | 0.2 to 0.35 | Berm pair, gate pair, carve line, compression |
| `pop` | 0.5 to 1 s | 0.3 to 0.45 | Roller, S table, butter pad, wind lip, small drop |
| `jib` | 0.6 to 1.5 s | 0.45 to 0.65 | Rail, box, log ride, wallride, quarterpipe hit |
| `hit-M` | 0.9 to 1.3 s air | 0.55 to 0.7 | M table, M double, step-up, hip |
| `hit-L` | 1.2 to 1.6 s air | 0.75 to 0.85 | L gap, step-down, road gap |
| `hit-XL` | 1.6 to 2.3 s air | 0.9 to 1.0 | XL hero, canyon gap, stadium booter, cornice drop |
| `land` | 0.4 to 0.8 s | 0.3 | The landing transition itself (always follows a hit) |
| `windup` | 2 to 5 s | 0.1 to 0.35, rising | Steepening grade, speed gauge appears, flags, crowd noise, the big feature visible ahead |
| `rest` | 2 to 5 s | 0 to 0.2 | Berm or flat bench to regroup (Joyride 2018: berms "giving riders some time to regroup") |

### 5.2 Phrases

A phrase is a short sequence of beats with one shape. Spacing between beats inside a
phrase is given in seconds from the end of one interaction to the start of the next.

| Phrase | Beats | Spacing | Shape |
|---|---|---|---|
| `Calm` | cruise (+ optional carve) | n/a | Flat, 3 to 8 s total |
| `Rhythm` | 3 to 5 of pop or jib, same kind | 0.6 to 1.0 s, regular | Even beat (Trials' Canyon Run: "a lovely sense of rhythm") |
| `Swing` | 3 to 4 of carve and pop alternating | 0.8 / 1.2 s alternating | Lilting, for berms and whoops |
| `Build` | windup, then hit-L or hit-XL | windup leads straight into the lip | The person's "build up for a big jump" |
| `Chain` | hit, land, then 1 to 3 of jib or pop | 0.8 to 1.5 s after touchdown | The person's "land and then a feature". The first chained feature is lined up with the landing's exit, no steering needed |
| `Line` | 2 to 4 hits of rising size | 1.2 to 2.0 s between hits | A progression: S, M, L (Trek: tables before gaps) |
| `Choice` | split into two lines with different phrases, rejoin | lines run side by side 4 to 10 s | A-line (bigger) vs B-line (flowier), equal reward on average |
| `Fork` | the legacy three-lane fork | as today | Kept, once per biome visit at most |
| `SetPiece` | authored sequence (section 4 table, section 8) | authored | One per biome per lap |
| `Rest` | rest (+ swap gate if next is a set piece) | n/a | 2 to 5 s |

### 5.3 Acts

A biome visit is one act. Each act follows a four-part arc (introduce, develop, twist,
climax; the kishotenketsu structure in RESEARCH.md) and is assembled from a template:

```
Act (one biome visit)
  Intro    : Calm (entry vista, biome name banner) -> Rhythm (small, teaches the biome's verb)
  Develop  : Rest -> Line or Choice -> Chain
  Twist    : Calm -> SetPiece (the biome's signature, often with a swap gate before it)
  Climax   : Build -> hit-XL -> Chain -> Calm (run-out into the next biome)
```

Templates per biome, with durations, are in `grammar.json`. In phase 1 (840 m biomes,
about 13 to 18 s each) an act is compressed to Intro, one of Develop or Twist, and
Climax; the generator alternates which middle part is used from lap to lap. Phase 2
(section 7.8) gives each biome 25 to 30 s and the full arc.

The open-freeride zones that sit between exclusive zones today become the `Calm` and
run-out phrases of acts. `getZoneInfo` keeps working: zones are derived from the phrase
timeline (section 7.5).

### 5.4 Pacing gates

An intensity curve is computed by placing each interaction at the time the design rider
reaches it, with the weight from `catalogue.json`, and smoothing with a Gaussian of
sigma 0.6 s (the method in `tools/course/pacing-baseline.mjs`). A generated lap must
pass all of these for every one of 50 test seeds:

| Gate | Value |
|---|---|
| Calm share (intensity < 0.25) | 20% to 35% of lap time |
| Longest calm stretch | at least one of 4 to 9 s per biome; none longer than 9 s |
| Longest intense stretch (> 0.6) | 10 s or less |
| Peaks (>= 0.8) per minute | 4 to 7 |
| Build before every peak | the 2.5 s before each peak >= 0.8 stay below 0.5, and grade steepens by at least 0.04 over that windup |
| Release after every XL | within 0.8 to 2.0 s after touchdown there is a jib or pop (the chain), then intensity drops below 0.3 within 6 s |
| Median gap between interactions | 1.2 to 2.0 s |
| Variety | no phrase repeats back to back; no jump id repeats within 3 hits; each act uses at least 4 distinct beat kinds |

---

## 6. Jumps and landings

### 6.1 World-space air

- Airborne state stores world height `y` and vertical speed. Height above ground is
  derived each tick: `h = y - groundY(s, u)`. Ground state keeps `h = 0` but follows the
  surface (and the landform shape) so riding up a lip or down a landing is real.
- Touchdown happens when `y <= groundY`. The landing is then graded by **where** you
  touched and **how well your descent matched the surface**:

| Grade | Condition | Effect |
|---|---|---|
| `sweet` | Inside the landing's sweet span, angle mismatch < 12 deg | Clean bonus, speed kept (+ per-vehicle effects), feeds the chain |
| `deep` | Past the sweet span but still on the landing slope | Clean, small speed loss |
| `knuckle` | On the deck or knuckle (short) | Sketchy, -15% speed, chain kept |
| `flat` | Past the landing on the flat bottom | Sketchy, -20% speed; wipeout if the fall height over the flat exceeds 9 m and the rider is not a bike stomping |
| `case` | Hit the lip or deck face going up | Wipeout only above 0.35 s of air, otherwise sketchy |

  The existing rotation checks (clean <= 44 deg, crash > 84 deg flip) run unchanged on
  top of this, and `_finishLanding`'s per-vehicle effects stay.
- The long-air `extraDown` term stays (handling thread keeps gravity); it is part of
  `tools/course/jump-table.mjs`, so jump sizing already accounts for it.
- Wingsuit flight already moves in world terms relative to the deck; it moves to the
  same `y` model so walls, ridges and the canyon floor in section 8 are real.

### 6.2 Speed-solved launch

Measured with the sim's gravity: today's mega kicker (vy 21.8 for a board) launched in
world space over the -0.26 slope would fly 100 m at 47.5 m/s and 147 m at 63.7 m/s, and
come down at 47 to 50 deg onto a 15 deg slope. Purely physical takeoffs (vy proportional
to speed) spread landings even further (48 to 138 m for one small lip between 40 and
70 m/s). With a vehicle cruise spread of 47.5 to 70 m/s, fixed geometry cannot serve
everyone. So big jumps solve the launch:

- Each L/XL jump (and M where the biome wants precision) carries a **sweet-spot centre**
  `X` metres past the lip, `H` metres below it, and a **speed band** `[vMin, vMax]`.
- At the lip, if the entry speed is inside the band, `vy` is solved so the trajectory
  lands on the centre (bisection over the same integrator the sim uses; cache per jump
  and speed bucket of 0.5 m/s). `veh.kickerMul` is kept as the board's pop flavour: it
  raises the minimum apex (`vy` floor) for that vehicle, so a board gets visibly more
  height on the same jump and lands deeper in the sweet span.
- Outside the band, `vy` is clamped to the band-edge value: too slow lands short
  (`knuckle`), too fast flies long (`deep` then `flat`). Perfect pop adds height and
  style points, not distance.
- Small features (rollers, S tables, wind lips) keep a physical takeoff (`vy` from lip
  angle and speed) with a gentle assist toward the landing. They are forgiving by
  geometry: long landings.

### 6.3 Jump table

From `node tools/course/jump-table.mjs` (sweet-spot centre and drop are design inputs;
the rest is computed with the sim's gravity model):

| Jump | X (m) | H (m) | Band (m/s) | At band centre: vy / air / apex / descent |
|---|---|---|---|---|
| park-S-table | 30 | 3 | 42 to 54 | 5.8 / 0.63 s / 0.5 m / 18 deg |
| park-M-table | 46 | 6 | 42 to 54 | 9.7 / 0.96 s / 1.5 m / 26 deg |
| park-L-gap | 64 | 10 | 43 to 55 | 14.0 / 1.31 s / 3.1 m / 32 deg |
| park-XL-hero | 85 | 16 | 44 to 56 | 19.0 / 1.70 s / 5.8 m / 40 deg |
| canyon-M-double | 58 | 7 | 56 to 70 | 7.9 / 0.92 s / 1.0 m / 21 deg |
| canyon-L-stepdown | 80 | 24 | 56 to 70 | 3.4 / 1.27 s / 0.2 m / 33 deg |
| canyon-XL-gap | 130 | 40 | 58 to 72 | 14.7 / 2.00 s / 3.5 m / 43 deg |
| sunset-L-booter | 90 | 16 | 58 to 72 | 11.8 / 1.39 s / 2.2 m / 29 deg |
| sunset-XL-stadium | 120 | 24 | 60 to 74 | 16.9 / 1.79 s / 4.5 m / 35 deg |
| any-M-stepup | 50 | -3 | 46 to 72 | 17.0 / 0.85 s / 4.6 m / 10 deg |

Two design consequences the executor must respect:

1. **At APEX DROP speeds, hang time comes from drop, not pop.** At 60 m/s a rider covers
   60 m a second, so a 1.5 to 2 s air needs a landing that is 15 to 40 m lower than the
   lip. Big jumps are step-downs onto steep landings, and the course is a descending
   staircase. That is also how real downhill and slopestyle courses are built (RESEARCH:
   IMBA landings "wide and sloped downhill").
2. **Landing slope matches the descent angle.** Build each landing from the trajectories
   of its band: the knuckle sits just short of where a `vMin` rider lands, the sweet span
   runs from the `vMin` to the `vMax` touchdown, the landing slope equals the band-centre
   descent angle minus 3 to 5 deg, and a transition of at least 0.4 s of travel follows
   before the flat. This is the constant fall-height landing idea in RESEARCH.md,
   simplified. `tools/course/jump-table.mjs` exports `touchdown()` for this.

### 6.4 The speed band gauge (the only HUD addition)

From the start of a `windup` until the lip, a small arc gauge near the speedometer shows
the jump's band in green with a needle for current speed, and a short label
(`SPEED CHECK`). It disappears at the lip. This turns the windup into gameplay: tuck or
pedal to come up into the band, slash or drift to come down. The handling thread already
provides those tools. Bots read the same band (section 7.4).

### 6.5 Chaining

- The landing's exit line (its `u` and heading at the end of the transition) is stored on
  the landform; the next feature of a `Chain` phrase is placed on that line, 0.8 to 1.5 s
  of travel after the transition ends, so the person's "land, then a feature" happens
  without a correction.
- A rail or box that follows a landing is a **down-rail or flat-down** set on the next
  bench, so the rider drops onto it rather than ollieing up.
- Rail-to-jump and jump-to-rail transfers keep the existing magnetic capture; the
  capture window is computed against world `y`, not `h`.
- The combo clock already freezes in the air and on rails; with real landings the chain
  window after a `sweet` landing is extended by 0.6 s, so chaining is rewarded where the
  course is built for it.

### 6.6 Jump variety

The catalogue gives eleven jump types instead of two: table, gap (double), step-up,
step-down, drop (ledge and cliff), hip (landing turned 20 to 35 deg so the rider changes
line in the air), spine (two landings, either side), quarterpipe and transfer, wind lip
and cornice (natural, no built lip), road gap (big, with a set piece under it) and the
hero booter. Plus rollers and whoops as pump terrain. Each has its own takeoff shape
(steep kicker, mellow table lip, natural roll-over) so they read and feel different.

---

## 7. Generation

### 7.1 Overview

```
seed ──► LapPlanner (pure, per lap)          rhythm tier
           biome sequence and lengths
           act template per biome visit  ──► phrase timeline (seconds, intensity targets)
                    │
                    ▼
         PhraseRealiser (pure, per segment)  geometry tier
           modules from catalogue.json     ──► landforms (terrain shape) + props (entities)
                    │
                    ▼
         Validator (per segment, at plan time)
           drives the design rider with the real sim step
           landability, runout, sightline, pacing gates; deterministic retries
                    │
                    ▼
         Outputs: course.landforms, course.segments, course.anchors, ghost lines,
                  legacy entity lists (forks, features, pads, gates, skyEvents, ...)
```

### 7.2 Determinism: a pure function of (seed, lap, segment)

- Replace the single streaming `mulberry32` with a hash-seeded RNG per unit of work:
  `rngFor(seed, lapIndex, segmentIndex, salt)` (for example `mulberry32(hash32(seed,
  lap, seg, salt))`). No RNG state carries between segments, so nothing depends on the
  order or timing of `update()` calls, the player's position, pruning, frame rate or
  when a client joined.
- The LapPlanner is computed lazily for any lap index and memoised (one lap is a few
  hundred phrases at most). Anything can ask "what is at s?" for any s, which is what
  `groundY` needs.
- `course.update(playerS)` becomes a window over the plan: it instantiates entity
  objects for segments entering the horizon and drops those behind. Entity ids are
  derived from `(lap, segment, index)`, not a global counter, so ids match across
  clients (useful later for syncing smashed crates or collected rings).
- Add `COURSE_VERSION` (integer in `constants.js`). The multiplayer handshake sends it
  with the seed; the server puts players with different versions in different rooms.
  This is the only netcode change.
- Floating point: all generation math is plain JS doubles with deterministic operations;
  avoid `Math.random`, `Date`, and iteration over unordered maps. Bisection solves use a
  fixed iteration count.

### 7.3 Landforms in the terrain

- `groundY(s, u) = baseY(s) + crossOffset(s, u) + sum of landform heights at (s, u)`.
  The base mountain gets a per-biome grade profile (stepped for alpine, uneven for
  canyon, long for sunset) that the act template shapes: windups steepen, rests flatten.
- A landform is a small record with a kind and numeric parameters (catalogue.json lists
  each kind's parameters), its `[s0, s1]`, its lateral extent and its surface tag.
  Kinds: `table`, `kicker-lip`, `landing`, `step`, `ledge`, `berm`, `roller-train`,
  `gully`, `wall` (slot and canyon walls, with `uWallL(s)`, `uWallR(s)`), `bench`,
  `cornice`, `quarter`, `spine`, `basin`, `ridge`, `couloir`, `canyon` (floor and walls
  for the Rift).
- **Performance contract (from the visual thread):** `groundY` must stay pure,
  allocation-free and cheap; chunk builders call it tens of thousands of times. Store
  landforms per lap in typed arrays (kind, s0, s1, params), with a bucket index every
  32 m of s pointing at the landforms that touch it, at most 6 per bucket. Each kind's
  height function is closed-form (smoothstep and quadratic blends, no loops). Target:
  under 150 ns per `groundY` call on desktop in the unit test benchmark, zero
  allocations (checked with a heap snapshot delta in the test).
- New terrain queries: `grade(s)` (for the handling thread's speed model),
  `halfWidthAt(s)` and `wallsAt(s)` (slot and canyon walls), `surfaceAt(s, u)`.
  `TRACK.halfWidth` stays as the default and maximum for code that has not moved yet.
- `getChasmInfo` keeps its shape for the visual thread's abyss carving, and is derived
  from the `canyon` landform in the Rift.
- The legacy renderer's terrain ribbon samples every 4.5 m (`SLICE_STEP` in
  `src/render/world.js`), so knuckles and lips will look soft there. That is acceptable
  for the legacy path; the `next` terrain samples every 2 m and should drop to 1 m near
  landforms (visual thread's call).

### 7.4 Validator, ghost lines and bots

Path-first generation (RESEARCH: Gregory): every realised segment is driven by the real
sim before it is used.

- A headless `ApexGame` step runs the segment's design rider (home vehicle, scripted
  inputs: hold the line, pop at lips, tuck or scrub to stay in band, flare where needed)
  at the band's low, centre and high speeds.
- It checks: every hit lands `sweet` or `deep` at centre and does not `case` or go
  `flat` at the band edges; runouts are clear (no prop or landform inside a landing
  span); the next feature is visible for at least 3 s before its lip (sightline check
  against walls and crests); the pacing gates of section 5.4 for the act.
- On failure the realiser retries with a deterministic salt (`salt + 1`), at most 8
  times, then falls back to a known-good module. Retries are part of the pure function,
  so every client makes the same retries.
- The design rider's path is stored as the segment's **ghost line** (a few samples per
  second: s, u, y, vehicle). Bots follow ghost lines with per-bot offsets and a skill
  factor instead of scanning features every frame, which is cheaper for 63 bots
  (`_stepRivals` today loops over all course features for each nearby bot) and makes
  them ride the new terrain properly. The pacing analyzer and the flyover camera
  (section 10) use the same ghost lines.
- Cost: validation runs once per segment when the plan is first needed. Budget 2 ms per
  segment, time-sliced from `course.update` so no frame does more than one segment; the
  plan horizon of 460 m leaves 7 s or more of lead. Test it on the medium tier.

### 7.5 Outputs and compatibility

- Keep every list the game and both renderers read today: `forks`, `features`,
  `chasmLaunchers`, `zoneGates`, `pads`, `skyEvents`, `obstacles`, `pickups`,
  `slalomGates`, `miniKickers`, `lulls`; keep `getUpcomingFork`, `isInLull`. New
  modules emit into them where a type already exists (a park table is still a `kicker`
  entity for the renderer, with new fields), so the legacy renderer keeps working.
- Add `course.landforms` (read-only view for renderers), `course.segments` (phrase
  timeline with beat, intensity target, design speed and band), and `course.anchors`:
  `{ id, kind, s, u, side, length, biomeId }` for every set piece and hero feature
  (`alpine.lodge`, `alpine.parkLadder`, `canyon.slot`, `canyon.roadGap`,
  `canyon.rockArch`, `chasm.exit`, `chasm.arch`, `chasm.basin`, `sunset.stadium`, ...).
  The visual thread asked for this so their kits and hero shots can move from fixed s
  to anchor ids.
- `getBiomeInfo(s)` keeps `blend`, and gains `transitionSpan` so renderers stop
  hard-coding 55 m. `getZoneInfo(s)` is derived from the phrase timeline (exclusive
  zone = the act's middle and climax; freeride = calm intro and run-out).
- New entity types for the renderer (WS4 in the visual plan skins them; until then the
  legacy builders draw a reasonable stand-in): `box`, `downRail`, `wallride`, `logRide`,
  `quarter`, `gateTower`, `thermalColumn`, `iceArch`, `ropeBridge`, `swapGate`,
  `speedCheck` (the windup marker). Landforms need no entity.

### 7.6 Multiplayer

- 64 clients, one seed, one `COURSE_VERSION`: identical landforms, entities and ids
  (section 7.2). A determinism test (section 10.1) runs three generators with different
  update step patterns and compares a hash of every landform and entity for three laps.
- Remote humans are synced by `s, u, h` today. Switch the payload to world `y` (or send
  `h` computed against the same `groundY`, which is identical on every client); either
  works because terrain is identical. Prefer `y` so remote riders in the Rift are placed
  exactly.
- Mass Drop bots ride ghost lines (section 7.4). Density: with 63 riders, spread start
  offsets so the pack is not stacked on a single landing; landings in Mass Drop widen
  by 20% (more `u` room) and kicker lips get a second lane where the module allows.

### 7.7 Draw calls

- Terrain shape costs nothing extra: the `next` terrain bakes landforms into its chunks,
  and the legacy ribbon samples `groundY`.
- Props: at most 12 distinct course prop types inside the 250 m view at once (validator
  check), each drawn as one instanced batch by WS4. Rails and boxes on one bench are
  merged per segment. That keeps the course inside its 18 main + 8 shadow calls on high
  and 14 + 4 on medium.
- Canyon and Rift walls are terrain (WS3 shell and WS6/WS7 kits), not course props.
  This plan supplies their shape through `wallsAt(s)` and the `canyon` landform; it does
  not add meshes.
- Do not add lights; thermals and gates use emissive materials, as the visual plan
  requires.

### 7.8 Phase 2: longer biomes

Phase 1 keeps 840 m biomes (13 to 18 s each), so acts are compressed. Once the visual
thread has moved its kits and shots onto `course.anchors`, lengths become plan data:

| Biome | Phase 2 length | Time at home speed |
|---|---|---|
| alpine | 1,400 m | about 29 s |
| canyon | 1,600 m | about 25 s |
| chasm (the Rift) | 1,900 m | about 29 s, ridge and flight together |
| sunset | 1,700 m | about 25 s |

A lap grows from about 57 s to about 1 min 45 s. That is a change to the game's
moment-to-moment feel (fewer biome changes per minute, more room for calm and set
pieces), so it should be confirmed with the person before phase 2 starts.

---

## 8. The Rift: the wingsuit canyon

Phase 1 fits the Rift into the 840 m `chasm` biome (about 12 s of flight at 66 m/s
after a short ridge). Phase 2 extends it to about 1,900 m. The structure below is the
phase 2 route; phase 1 uses sections 1, 2, 4, 6 and 9.

### 8.1 Principles (from RESEARCH.md, section 4)

- Fly **down to** terrain, never up and over it. The route keeps dropping; every ridge
  is approached from above and rolled over.
- Long straight or gently curving proximity lines; no turn is needed to miss anything.
  Obstacles are visible 3 s or more ahead.
- The energy loop is dive to build speed, then flare to pull up (the existing
  Dive-to-Flare). Terrain is laid out so the dive and the flare have places to happen.
- Real proximity lines last 20 to 30 s (Moab); the Rift's phase 2 flight is about 25 to 30 s.

### 8.2 The route

| # | Section | Length | What happens | Intensity |
|---|---|---|---|---|
| 1 | **The Exit** | 120 m ridge + launch | A short climb along a corniced ridge with flags and a crowd, swap gate, then the ridge ends at a cliff edge. Ground riders hit the launch; perfect pop auto-swaps to wing (as today's chasm launcher). | windup 0.2 to 0.4 |
| 2 | **Wall Dive** | 200 m | The cliff face falls away under you at 60 to 70 deg. Dive along it: proximity scored against the wall. Diving builds `diveEnergy`. | 0.7 |
| 3 | **The Narrows** | 300 m | Floor levels out 150 m down. Ice walls 18 to 24 m apart, gentle S-bend, both walls score proximity, serac needles in the middle to thread. | 0.8 |
| 4 | **Ice Arch** | 60 m | The walls close over into a natural arch; fly under it. Big flare out the other side. | peak 0.95 |
| 5 | **The Basin** | 300 m | Canyon opens into a wide basin with a cloud sea below and three thermal columns. No obstacles. Regain height, look at the view. The calm. | 0.1 |
| 6 | **Ridge Rollover** | 200 m | A rock spine crosses the basin. Approach from above, skim the crest (proximity x4), and the ground drops away 80 m on the far side. | 0.85 |
| 7 | **The Couloir / Ice Cave choice** | 350 m | A split: the high line is a couloir (steep narrow gully, dive hard, flare at the exit over a cornice, rings along it); the low line enters an ice cave (tight, lower score multiplier ceiling, risk of a wall clip). Rejoin below. | 0.8 / 0.9 |
| 8 | **Bridge and Falls** | 200 m | Fly under a rope bridge, then along a frozen waterfall curtain. Rhythm of three target pops. | 0.6 |
| 9 | **The Out** | 170 m | The canyon spits you out over the sunset biome's high plateau. Flare to land on a long landing strip; swap gate to skis for the stadium. | 0.3, falling |

The Rift's corridor is its own `canyon` landform: `floorY(s)`, `wallL(s, y)` and
`wallR(s, y)` (walls may lean, so they are functions of height), `ceilingY(s)` for the
arch and cave, and a lateral centre `uc(s)`. All closed-form per section, keyed by s.

### 8.3 Flight mechanics this needs (sim, owned by this plan)

- **Proximity to the nearest surface**, not just height above the track: distance to
  floor, either wall or ceiling, whichever is closest. The existing heat multiplier
  (1x to 4x) runs on that distance.
- **Wall contact:** a glancing contact (approach angle under 15 deg) is a `SCRAPE`:
  sparks, -15% speed, proximity heat reset, no wipeout. A head-on contact is a wipeout
  using the existing auto-chute rescue, placing the rider at the next safe point on the
  ghost line.
- **Lateral drift:** air lateral control stays at the handling thread's 13.5 m/s target,
  with their bank-to-turn lag. The route never asks for more than about 6 m of lateral
  change per second.
- **Thermal columns** are vertical cylinders (the current `thermal` sky event, made
  taller and persistent) that add lift while inside.
- **Ground riders who do not swap** take the rim trail along the canyon edge (bike-
  friendly singletrack, 10 m wide, with two ledge drops) and rejoin at the Out. It is
  slower and scores less, and the Rift is visible below them the whole way, which is its
  own advertisement for the wingsuit.
- **Bots** fly the ghost line with offsets (no more fixed hover height), so the pack
  pours through the Narrows together.

### 8.4 Wingsuit elsewhere

Outside the Rift the wingsuit gets terrain to skim in every biome: the chairlift cable
skim and lodge-roof proximity in alpine, the canyon rim launch with a 40 s glide along
the canyon drop in canyon (`rim-launch`), and the cornice line above the stadium in
sunset. Overhead sky events in freeride stay, but at most one per calm phrase so calm
stays calm for everyone.

---

## 9. Feature catalogue (summary)

`catalogue.json` is authoritative: parameters, ranges, surface, vehicles, intensity
weight, entity or landform, and which beat it realises. Summary:

| Family | Members |
|---|---|
| Jumps | `roller`, `whoops`, `table` (S/M/L), `gap`/double (M/L), `step-up`, `step-down`, `ledge-drop`, `cliff-drop`, `hip`, `spine`, `quarter`/transfer, `wind-lip`, `cornice-drop`, `road-gap`, `hero-booter`, `roof-gap` |
| Jibs | `rail` (straight), `down-rail`, `flat-down`, `kinked-rail` (down-flat-down), `rainbow-rail`, `box`, `log-ride`, `wallride`, `butter-deck` (today's butter pad on a bench), `lift-tower-jib` |
| Carve and flow | `berm`, `berm-pair`, `gates` (slalom, including `tower-gates`), `compression`, `carve-line`, `rock-garden`, `pump-line`, `turbo-pad` (kept, rarer) |
| Smash | `crate-lane` (kept for bike), `breakable-fence` (canyon B-line shortcut) |
| Wingsuit | `thermal-column`, `needle` (seracs), `ice-arch`, `ring` (kept), `target` (kept), `wall-strip`, `ridge-rollover`, `couloir`, `ice-cave`, `rope-bridge`, `cable-skim`, `rim-launch` |
| Structure | `bench`, `slot`, `rim-trail`, `basin`, `swap-gate`, `speed-check`, `fork` (legacy three-lane) |

---

## 10. Verification

### 10.1 Unit tests (`node --test`, run on every commit)

- **Determinism:** three generators with update steps of 0.8 m, 13.7 m and random
  steps (seeded), plus one that jumps straight to lap 3, produce the same hash of all
  landforms, entities and ids for laps 0 to 2, for seeds 1337, 229 and 77.
- **groundY contract:** pure (same input, same output across calls and instances),
  zero allocations over 100k calls, under 150 ns per call (skip the timing assertion on
  CI if it is noisy, but log it).
- **Landability:** for 50 seeds x 3 laps, every L and XL jump lands `sweet` or `deep` for
  its home vehicle at band low, centre and high; no runout contains a prop.
- **Pacing gates** of section 5.4 for 50 seeds.
- **Variety:** across 50 seeds, every catalogue feature appears at least once, no act
  template is used for the same biome twice in a row, and no two consecutive laps of one
  seed are identical.
- **Compatibility:** existing tests for rails, kickers, smash, chasm rescue and zone
  gates still pass (adjusted where they assumed fixed positions; replace position
  assumptions with lookups via `course.anchors`).

### 10.2 Pacing analyzer (`tools/course/pacing.mjs`)

Grow `tools/course/pacing-baseline.mjs` into the real tool: read the ghost lines, place
interactions in time, compute the intensity curve and the gates, and write
`plans/course-redesign/log/pacing_<seed>.json` plus an SVG strip chart per lap (time on
x, intensity on y, biome bands coloured, beats labelled). Compare against the baseline
numbers in section 2 in every report.

### 10.3 Automated flyovers

Reuse the visual thread's harness (`tools/visual/lib/harness.mjs`, Playwright with the
pre-installed Chromium) and add a course mode:

- `?course=fly&seed=N&lap=L` drives the camera along the ghost line at design speed with
  the normal chase camera, with no player input.
- Capture, per biome per seed: a contact sheet at fixed beats (start of windup, lip,
  apex, touchdown, first chained feature, middle of the calm), and a 20 s WebM of the
  set piece and the Rift.
- Readability check: render a frame 3 s before every L/XL lip and every Rift obstacle
  and confirm the feature's screen-space bounding box is on screen and not occluded
  (count its pixels with an ID pass or a flat-colour override).
- Store under `plans/course-redesign/log/flyovers/` (contact sheets only in git; videos
  in project files).

### 10.4 Telemetry (debug only, `?telemetry=1`)

Per segment, logged locally and downloadable as JSON from the pause menu: entry speed
against band, landing grade, air time, wipeouts and their cause, line chosen at each
choice, swap usage, proximity time and wall scrapes in the Rift, and time spent in each
intensity bucket. A small script aggregates several runs into the same report format as
the pacing analyzer, so designed pacing and played pacing can be compared directly.

### 10.5 Playtest checklist (for the person)

Five runs, about five minutes each, one per vehicle plus one free run. After each:

1. Did you notice a calm before each big jump, and a build-up you could feel?
2. Could you land a big jump and go straight into the next feature without correcting?
3. Which biome felt made for the vehicle you were on? Which felt wrong, and why?
4. Name two jumps that felt different from each other.
5. In the Rift: did you want to fly it again? Where did you clip a wall, and did it
   feel fair?
6. Was anything boring (too long a calm) or exhausting (too long without a break)?

---

## 11. Work order

Each step is a mergeable PR with tests green. Steps 1 and 2 can run while the handling
thread lands its speed model.

| Step | Work | Done when |
|---|---|---|
| C0 | Harness first: `tools/course/pacing.mjs` from the baseline script, determinism and `groundY` benchmark tests against the **current** generator | Baseline report committed; matches section 2 |
| C1 | Landform system in `terrain.js` (typed arrays, bucket index, closed-form kinds), `grade`, `halfWidthAt`, `wallsAt`, `surfaceAt`, anchors, `transitionSpan`; base grade profiles per biome | `groundY` contract tests pass; legacy and `next` renderers show the new shapes |
| C2 | World-space air and landing grading; speed-solved launch with the jump table; speed-band gauge; `kickerMul` as pop flavour | Landability tests for the jump table; existing air tests adapted |
| C3 | LapPlanner, hash-seeded RNG, phrase realiser with a first set of modules per biome, validator and ghost lines, bots on ghost lines, `COURSE_VERSION` in the handshake | Determinism, pacing and variety tests pass for 50 seeds |
| C4 | Biome kits: alpine park (benches, Park Ladder, rail garden), canyon (slot, walls, road gap, rock arch, rock gardens), sunset (fall-line pitches, cornices, Stadium Line); B-lines; swap gates | Each biome's act template realised; flyover contact sheets reviewed |
| C5 | The Rift, phase 1 cut (sections 1, 2, 4, 6, 9 of 8.2), proximity to nearest surface, wall scrape, thermal columns, rim trail | Rift flyover video; Rift tests (no unavoidable wall contact on the ghost line) |
| C6 | Telemetry and the playtest build; tune bands, spacing and weights from data | Person's playtest done; gates re-tuned |
| C7 | Phase 2, after the person confirms longer biomes and the visual thread is on anchors: lengths from plan data, full acts, the full Rift | Pacing gates hold at phase 2 lengths |

---

## 12. Risks and open questions

| Risk | Mitigation |
|---|---|
| World-space air changes how every jump feels, including rails, pipes and wingsuit flare | C2 is its own PR with side-by-side clips (old vs new) for the person; the speed-solved launch keeps landings predictable |
| Speed bands feel like a restriction for off-vehicles | Bands only on L/XL; B-lines always; the gauge makes it a readable skill, not a hidden rule |
| Validator cost on low-end mobile | Time-sliced, one segment per frame, 2 ms budget; fallback modules are pre-validated at build time |
| Two threads editing `src/sim/game.js` (handling and this plan) | Agreed split: they own input, steering, speed economy and rotation; this plan owns air integration, landing grading, launch solving, course queries. Merge often; small PRs |
| Visual hero shots depend on fixed s | Phase 1 keeps 840 m boundaries; anchors ship in C1 so shots can move |
| Longer laps (phase 2) change the game's feel | Explicit go-ahead from the person before C7 |

**Decisions for the person** (recommended answers in brackets):

1. Phase 2 longer biomes, lap about 1 min 45 s instead of about 57 s [yes, after the
   phase 1 playtest].
2. Exclusive zones: keep forcing bots into the home vehicle, but let humans ride
   anything with B-lines [yes].
3. Ground riders in the Rift: rim trail (keeps everyone in the run) or a forced swap to
   wingsuit [rim trail].
