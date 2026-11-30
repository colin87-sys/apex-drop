# Build brief: The Rim (canyon)

Jumps 2 CANYON GAP, 6 FREIGHT GAP and 10 BROADSIDE. Hero landmark: **THE MOUTH**, a roaring
graffiti rock arch. Home vehicle: bike.

Read `README.md` in this folder first. It has the file rules, the recipe, the budgets and the
checks. This brief only says what is specific to the Rim.

**Starts after** shared prep (`00-shared-prep.md`) is merged. The Rim depends on it more than
the other arenas do: the speed spread between vehicles is the widest here.

## 1. What is there now

| | 2 CANYON GAP | 6 FREIGHT GAP | 10 BROADSIDE |
|---|---|---|---|
| Lap | 1 | 2 | 3 |
| Cruise, board / skis / bike | 33 / 40 / 64 m/s | 36 / 43 / 70 | 39 / 47 / 76 |
| Lip height | 18.3 m | 19.4 m | 21.2 m |
| Run-in | 189 m (3.0 s) | 205 m (3.25 s) | 221 m (3.5 s) |
| Zone centres R / P / L (m past the lip) | 116 / 143 / 170 | 146 / 181 / 215 | 187 / 231 / 275 |
| Landing ends | 198 | 246 | 310 |
| Gap (m past the lip, depth) | 8 to 102, 110 m | 8 to 129, 140 m | 8 to 166, 120 m |
| Fail text | `INTO THE CANYON` | `INTO THE CANYON` | `INTO THE CANYON` |
| Module | `canyon-gap.js` | `freight-bridge.js` | `galleon.js` |
| State | Rock fins, a torus arch and two pylons, sized for the flat arc | A box viaduct and four box cars, sized for the flat arc | Box hull, three masts, cannon puffs, sized for the flat arc |

All three are gap jumps: come in below ROOKIE speed and you fall in. The gap runs across the
course, so the canyon's own axis is left to right. Anything "wedged in the canyon" lies across
your line.

- **Check every jump on the bike first.** It is the home vehicle and by far the fastest (64 to
  76 m/s). Before shared prep it got a 4 to 10 m apex on every one of these jumps.
- **Then check the board.** It cruises at 33 to 39 m/s here, half the bike's speed. Its LEGEND
  air time is 5.4 to 6.7 s after shared prep with the float floor at 0.55, and 6.4 to 7.9 s with
  the floor at 0.4. Report what it feels like. Do not shrink the jumps for it.

THE MOUTH is not drawn anywhere today. `mouth-arch.js` is a bare torus and no jump uses it.

Other files: kit `src/render/boss/rim.js`, tests `tests/boss-rim.test.mjs`.

## 2. THE MOUTH (build this first, all three jumps use it)

- **What it is.** A natural rock arch shaped and painted as a roaring mouth: stone fangs along
  the top and bottom, a throat that glows, wildstyle graffiti across the lips with its name.
- **Model.** `art/landmarks/mouth-build.py` to `public/assets/landmarks/mouth.glb`. Canyon reds
  and a dark throat, the graffiti as flat colour blocks (no textures), the throat glow as an
  emissive material. At most 15,000 triangles and 0.4 MB. Build it so the opening is a clean
  rectangle-with-arch that code can measure (name the opening's corner empties, or document the
  opening's size as fractions of the bounding box at the top of the script).
- **Placeholder.** A rock torus, as `mouth-arch.js` has, until the GLB loads.
- **Awe rule.** Bigger on screen each lap, and a different relationship each lap: far away, then
  you ride out through it, then you fly through it.

## 3. Jump 2: CANYON GAP (lap 1, promise)

**Picture.** The first jump you can fail. A dark slot across the course, 110 m deep, a rock
bridge down inside it that you clear, and THE MOUTH glowing on the far skyline.

The research is blunt about this one: a plain gap is the least memorable kind of boss jump
(plan section 2.5). The fail, the rock bridge, the slab landing and the promise of THE MOUTH
are what lift it. Do not ship it as only a gap.

- **Kick.** Start at `2: { fwd: 0.65, apex: 2.8 }`. Flown: every tier lands in its zone on all
  three vehicles. LEGEND apex 42 m, launch 40 degrees, air 4.0 s on the bike. Peak above the
  lip's level: 15 / 20 / 30 m (ROOKIE / PRO / LEGEND).
- **Hero: centre.** A natural rock bridge crossing the gap about 36 m past the lip, its crown
  3.5 m under the ROOKIE arc (`hero.top`). That puts the crown about 12 m **above** the lip's
  level, with the floor 150 m below.
  - The torus in `canyon-gap.js` scales to a 146 m ring now. Replace it: two rock towers rising
    out of the gap, 30 m either side of the line, joined by a bridge. Only the top 40 m needs
    detail. The rest goes down into the dark.
  - Cut the `_pylons` call. The towers are the frame.
  - The fins standing in the gap stay well below the lip, as now.
- **The dark.** The gap should read as bottomless: darken the lower walls and let the fog take
  the floor.
- **Run-in.** Cairns, flags and timber signs down the sides. Nothing overhead.
- **Kicker (`dress.scaffold`).** A freeride kicker: raw timber and packed dirt, sandbags on the
  lip.
- **LEGEND landing: the slab.** A table of rock on the far side, tilted down the landing. Start
  at `perch: { dx: -4, deck: 20, endH: 5, pop: 0, label: 'TABLE ROCK!' }`. This is the second
  smallest jump of the race. If it does not read after two tries, ship without a perch and say
  so.
- **Promise: THE MOUTH on the horizon.** Add `mouthHorizon(g, b)` to `rim.js`, modelled on
  `_volcanoHorizon`: the arch drawn about 900 m past the lip, scaled up so it stands above the
  far mesas (start at 200 m tall), throat glowing, self-lit. Set `g.userData.valley` so the
  horizon sinks over the run-in.
- **MAKE IT line.** Keep the red line on the far rim.
- **Show moment.** Dust blows off the near rim at launch, and rocks fall from the bridge as you
  pass over it.

## 4. Jump 6: FREIGHT GAP (lap 2, pass)

**Picture.** A viaduct crosses the canyon just past the lip. A graffiti freight train is on it,
and you go over its roof with the horn blaring. Past the landing, THE MOUTH stands across the
course and you ride out through it.

- **Kick.** Start at `6: { fwd: 0.65, apex: 2.6 }`. Flown: all tiers land. LEGEND apex 52 m,
  launch 40 degrees, air 4.5 s on the bike. Peak above the lip's level: 18 / 25 / 36 m.
- **Hero: centre.** The train's roof, about 46 m past the lip, 3.5 m under the ROOKIE arc. That
  is about 15 m above the lip's level, with the canyon floor about 185 m below. So the viaduct
  is about 180 m tall. Good: a very tall trestle is the picture.
  - Build the viaduct as a steel trestle with detail in the top 40 m and plain legs below.
  - Cut the signal gantries from 26 m above the roof to about 8 m.
- **The train moves.** It crosses under you from one side to the other, timed so the locomotive
  is under the line as the player's own rider passes over (`fireX`). One `InstancedMesh` for the
  cars, in a group marked `userData.dynamic`. Idle state: the train waits on the viaduct, off to
  one side, so it is visible from the run-in.
- **Run-in.** Railway crossing signs and signal lights down the sides. They start flashing when
  the windup starts.
- **Kicker (`dress.scaffold`).** A rail-yard ramp: steel truss sides, sleepers on the face, a
  buffer stop painted on the lip.
- **LEGEND landing: the roof run.** A mine tramway runs down the landing: three ore cars or
  boxcars parked on the incline, tops level with each other along the slope. LEGEND lands on the
  first roof, runs the three cars and drops off the last. Start at
  `perch: { dx: -4, deck: 24, endH: 5, pop: 0, label: 'ROOF RUN!' }`. Reuse the boxcar model.
- **Pass: THE MOUTH across the run-out.** Stand the arch across the course past the end of the
  landing, 60 to 70 m tall, opening at least 34 m wide and 25 m high. From the apex you look
  down into it. After landing you ride through its throat.
  - It must stand past the LEGEND rider's final touchdown (after the roof run), with 20 m to
    spare.
  - Follow a rider through it with `cam=rider` and check that the camera does not clip.
  - It stands in the last metres of the canyon biome. Check the s position against
    `b.exitS` and the biome's end: it must not stand in the Rift.
- **Show moment.** The train crossing, the horn (visual: steam or exhaust burst from the
  locomotive, since audio is not yours to edit).

## 5. Jump 10: BROADSIDE (lap 3, conquer)

**Picture.** You launch into THE MOUTH itself. A pirate galleon is wedged in its throat. You fly
in through the fangs and between the masts as the cannons fire, and LEGEND lands on the broken
stern on the far side.

- **Kick.** Start at `10: { fwd: 0.7, apex: 2.1 }`. Flown: all tiers land. LEGEND apex 59 m,
  launch 37 degrees, air 5.0 s on the bike. Peak above the lip's level: 19 / 27 / 39 m.
- **Conquer: fly through THE MOUTH.** Stand the arch over the gap between the lip and the
  galleon, about 25 to 30 m past the lip. All three arcs pass through its opening.
  - Size the opening from the arcs, not by eye: at that distance the arcs are roughly 10 to 20 m
    above the lip's level. The opening's top must be at least 15 m above the LEGEND arc there,
    and its sides at least 30 m from the line. The camera flies 9 m behind and above the rider.
  - From the run-in the arch stands over the lip for the whole approach, with the masts visible
    through it. That is the picture: the track points straight down its throat.
  - **Fallback.** The template's lesson 4 says arches near the run-in hid the hero and caught
    the camera. If the arch clips the camera or hides the ship after two tries, move THE MOUTH
    behind the landing as on lap 2, larger, and keep the fangs as rock teeth along both rims of
    the gap. Say which you shipped.
- **Hero: the masts as a height gauge.** The galleon lies across your line about 59 m past the
  lip, where the arcs are 21 / 27 / 36 m above the lip's level. Two masts stand 20 to 24 m
  either side of the line. Copy the fit from `torii.js` with the masts' own levels: lower yard
  (ROOKIE), upper yard (PRO), masthead (LEGEND).
  - The fit gives the mast height and so the deck level. Wedge the hull at that level, propped
    on rock fins. The floor is about 170 m below, so it hangs high in the throat.
  - The yard you pass flashes in your tier's colour.
  - The crow's nest on the centre mast stays 3.5 m under the ROOKIE arc (`hero.top`), as now.
  - Keep sails and rigging 12 m clear of the line.
- **The galleon model.** `galleon-build.py` to `galleon.glb`: hull, three masts, yards, torn
  black sails, cannon ports. At most 20,000 triangles and 0.5 MB. The build script also writes
  `galleon-stern.glb`: the broken-off stern castle for the landing.
- **LEGEND landing: the quarterdeck.** The stern castle lies on the far side, its deck tilted
  down the landing. Start at
  `perch: { dx: -4, deck: 24, endH: 5, pop: 0, boost: 0.15, label: 'QUARTERDECK!' }`.
- **Kicker (`dress.scaffold`).** A gangplank: ship's timber, rope rails, lanterns on the lip
  posts.
- **Show moment.** The broadside, already wired in `galleon.js`. Mark the puffs
  `userData.dynamic`. Retime it for the longer flight (5 s on the bike).

## 6. Models to build

| File | What | Triangles | Used by |
|---|---|---|---|
| `mouth.glb` | The arch | 15,000 | 2 (horizon), 6, 10 |
| `galleon.glb` | The ship | 20,000 | 10 |
| `galleon-stern.glb` | Broken stern castle | 4,000 | 10 (perch) |
| `loco.glb`, `boxcar.glb` | Locomotive, one graffiti boxcar | 3,000 and 1,500 | 6, instanced |
| Rock bridge | Procedural in `rim.js` is fine | 5,000 | 2 |

Prompts for the person's competing models are in `GLB-PROMPTS.md` (THE MOUTH and the galleon).

## 7. Order

1. THE MOUTH model and its viewer shot.
2. Jump 2 complete. Hand over shots.
3. Jump 6 complete.
4. Galleon model. Jump 10 complete.

## 8. Things to raise, not solve

- **Lap 1 and slow riders (decision D14).** With no chicken line, a rider below ROOKIE speed at
  CANYON GAP always falls in. The audit recommends that on lap 1 a slow rider scrapes onto the
  far rim with no tier. That is a `game.js` change and a decision for the person. Do not build
  it. If the fall feels wrong when you fly it, say so in your notes.
- **The Rift comes next.** The Rim's jumps end the canyon biome, and the Rift's own entry
  follows. Do not dress anything past `b.exitS` except THE MOUTH on lap 2.

## 9. Done when

- The checks in README section 5 pass for jumps 2, 6 and 10.
- THE MOUTH is on screen on all three laps: far, then ridden through, then flown through (or
  the fallback, stated).
- Each jump has a themed kicker and no red and white tape.
- `BossScenery.stats` is inside the budget on each jump.
- The pull request lists the kicks you ended on, anything you changed from this brief, and
  anything you decided for the person.
