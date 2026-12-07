# Junkyard Jam prototype

Junkyard Jam (working title) is a gestures-only arcade snowboard game set in a scrapyard snow park. You ride it
with one thumb, and you cannot fall. It is a prototype that is separate from Apex Drop:

- Everything lives in this folder: its own `package.json`, Vite config, tests and `node_modules`.
- Nothing outside the folder is imported or changed.
- Code taken from the game sits in `src/vendor/apex/` and `tools/kit/` (and `src/render/riderBoard.js`). Each
  copy carries a header naming its source path and commit 17a7216.

The approved build plan is `docs-plan/PLAN.md`, with the park map in `docs-plan/park-map.png`. All twelve build
steps are done (see "Build order" below).

The art is made in code at load time: the snow, sky, props, rider, graffiti and sounds. There are no image or
model files. The built page is about 2.2 MB, most of it three fonts.

## Run

```sh
cd prototypes/junkyard
npm install
npm run dev          # http://localhost:5180
npm test             # node --test "tests/*.test.mjs": simulation, controls, acceptance, shell, quality
npm run build        # into prototypes/junkyard/dist/ (base './', works from any sub-path)
npm run dist-check   # build, then drive dist/ in headless Chromium as a touch phone (see "Checks")
npm run shots -- --set step12 --out /some/folder   # Playwright screenshots (headless Chromium)
```

From the repo root, `npm --prefix prototypes/junkyard run dev` works the same way.

The browser checks use the Playwright and Chromium already installed on the machine. This folder does not add
Playwright as a dependency.

## Controls

| On | Gesture | What happens |
| --- | --- | --- |
| The title | tap anywhere | You start riding where the autopilot rider is |
| Snow | drag left or right | Carve. The steer follows the finger from where it went down |
| Snow | tap, or flick up | Pop. A tap on a kicker's gold chevrons is a PERFECT POP |
| Snow | flick down | Slash: a speed check. It scrubs speed (about 94 to 74 km/h in 0.4 s, never under 43 km/h). Keep the thumb down after the flick to keep braking, up to 1.2 s. Not in the crouch zone, and not in the air |
| Snow, with a kicker (or a locking pipe wall) within about 1.2 s ahead | drag down, or a fast stroke down | The pop crouch (never a manual, a butter or a slash). Pops out of it are charged |
| Snow | drag down and keep it there | Tail butter |
| Air, right thumb (touch starts in the right 60%) | flick | Throw a trick: right is a backside 360, left a frontside one (a 180 when a 360 does not fit the air), up a backflip, down a frontflip. Another flick the same way, or keeping the thumb down and circling, adds 180 for each half circle (a flip: each circle), as far as the air fits; past that is refused with the soft tick |
| Air, right thumb | flick up or down while a spin turns | Cork (up) or rodeo (down). The sideways part of a diagonal is ignored |
| Air, right thumb | flick the other way while a spin turns | Check: the spin stops at its next half turn (a 180 from a 360) |
| Air, right thumb | flick after a trick ends | The next trick, a chain step up (x1.5, x2, x2.5; three an air) |
| Air, left thumb (touch starts in the left 40%) | tap | Indy, held until you land. A tap from either thumb counts |
| Air, left thumb | swipe up / down / toward the toes / toward the heels | Nose grab / tail grab / mute / melon, held while the thumb stays down; keep it down 0.5 s for the tweak (MELON becomes METHOD, MUTE becomes JAPAN) |
| Air, left thumb | press and keep still (0.22 s) | Stalefish. A thumb already down at the take-off does not grab until it swipes quickly |
| Air | one grab an air | A second grab is refused with the soft tick |

`?controls=classic` gives the older air scheme (corner taps and flick-then-hold):

| Air (classic) | flick | A trick, named on screen as it starts: left and right spin, up is a backflip, down a frontflip, the upward diagonals are corks and the downward ones rodeos. Each takes at most about a third of the air, so there is room for the next |
| --- | --- | --- |
| Air (classic) | another flick (up to three an air) | The next trick, a chain step up (x1.5, x2, x2.5). Flicked while a trick still turns, it starts the moment that one ends |
| Air (classic) | flick, then keep the finger down | Go bigger (more half turns or flips), with a grab |
| Air (classic) | tap a corner, or touch down and hold (about 0.15 s) | A grab: the corner picks it, or a drag up for a method, down for a tail grab, left for a mute, right for a stalefish; held 0.5 s it is tweaked (a tweaked MELON is a METHOD, a tweaked MUTE a JAPAN) |

Query parameters for the scheme (each is kept in `localStorage` once given): `?controls=throw|classic` (throw is the
default), `?lefty=1` (the hold thumb on the right, `0` to undo) and `?pace=sandbox|game` (spin and flip pace in the
throw scheme: `sandbox`, the default, turns spins about 720 degrees a second and flips about 560 like the sandbox;
`game` keeps the game's own pace, about 350 degrees a second, so a 1080 needs about 2.9 s of air).

| On | Gesture | What happens |
| --- | --- | --- |
| Rail | lean left / right | Boardslide / lipslide |
| Rail | drag up / drag down | Nose press / tail press. A pad at the thumb shows NOSE above, TAIL below, the slides beside it; the press is named live while it is held. A quick flick down is a switch-up |
| Rail | tap | Pop off. In the last part of the rail, which glows gold, a tap is a PERFECT POP that carries you to the next rail of a gap |
| Rail | sideways or diagonal flick | Pop off with a spin |
| Tow rope | ride into a gate at the bottom | The rope pulls you back to the start pad in about 9 s |
| Tow rope | tap, or flick up | Let go with a pop |
| Snowmobile (Glacier only) | the SLED button, bottom right, or the T key | Call a snowmobile to tow you at up to 22 m/s. Offered only on gentle, clear snow at under 60 km/h; greyed with the reason shown otherwise. Press it again, tap, or flick up to let go; it also lets go before a kicker, a rail, a drop or the edge |

Every touch shows a ring under the finger the moment it lands. The pause button is at the top left. The pause
menu has RESUME, RESTART (back to the start pad), HOW TO TRICK (the air gestures drawn with arrows; it also shows
for 6 s the first time you ride on a device), the spots list, and the frame counter. The counter shows real
frames per second, the render scale, the quality tier, draw calls and triangles.

Keyboard: A/D steer, Space taps (an indy in the air), the arrow keys flick (a repeat goes bigger), I/K/J/L are the left thumb's swipes up, down, left and right, H its press, S presses. With `?controls=classic`: Shift holds and Q/E/Z/C are the corner grabs.

## Maps

Two maps share one engine. **Junkyard** (map 1, the default) is the park described below. **Glacier** (map 2) is the faithful rebuild of the real Glacier map: its ground is the measured 1434 x 870 heightmap (2 m samples, Catmull-Rom between them, nothing smoothed), and every placed object (90 parametric kickers from their prefab rows, 44 authored jumps, 96 rails, hips, pads, pipes, 28 gate poles, 24 fences, the lift, 60 trees, 28 props, 110 painted stamp lines) is built from `src/park/layout/glacier/data/feature_spec.json` at its measured position. The run starts at the lift top station and finishes in the 45 m zone round the lift bottom station (the lift return then takes the rider back up). Plan, adaptation list and fidelity report: `glacier-faithful/PLAN.md`; build status and parity findings: `glacier-faithful/build/BUILD_NOTES.md`.

- **Choosing a map.** The title has a map chip (bottom left) and the pause menu a MAP button; either stores the other map in `localStorage['junkyard-jam-map']` and reloads, since every park module caches its map at load. `?map=glacier` (or `junkyard`) works in a link and is stored too. Precedence in `src/park/map.js`: `JJ_MAP` (Node), a worker named `jj-map:<id>` (the tile worker), the URL, storage, junkyard.
- **Layout.** `src/park/layout/index.js` re-exports the chosen map: `junkyard.js` (map 1, unchanged) or `glacier/` (`build.js` assembles the records, `index.js` exports the same names plus `HEIGHTFIELD`, `PROFILES`, `POLES`, `FENCES`, `LIFT`, `PARAMS`, `MANIFEST`, `adapt.js` holds the two switches). Collisions, the rider, timing circles, tricks and scoring are the shared code: the glacier supplies data and one object of per-map parameters (`PARAMS`: turned pop, governor and magnet frames, respawn rule, displacement stuck guard, lane guide off; map 1 has none, so every use is a null check). `tests/map1Golden.test.mjs` pins map 1's terrain bit for bit.
- **Honesty switches.** Every record that is not exact (derived or placeholder) carries `approx: true`, its grade and the spec's reason (`MANIFEST`, 436 rows). `JJ_GLACIER_APPROX=0` (or `GLACIER.SHOW_APPROX = false` in `glacier/adapt.js`) builds only the exact records; `JJ_GLACIER_SPEED_MAP=0` turns off the one adaptation (design speed x 1.2365, gravity 15 against 9.81). Approximate props are drawn in the same style but dashed amber (`render/props/glacier.js`).
- **Saves.** Map 1 keeps `best`, `spots`, `tags` on the save as before; the glacier keeps them in `save.maps.glacier`.
- **Parity and playability.** `node tools/glacier/parity-report.mjs` writes `parity_report.md/.json` (per-grade counts, every deviation with its cause); `node tools/glacier/overlay.mjs` writes `parity_overlay.png` (built against spec, top-down); `node tools/glacier/playability.mjs` rides every line, every jump and rail and 200 random runs. `tests/glacierParity.test.mjs` asserts the plan's tolerances; rows that fail for a diagnosed reason in the data run as `todo` with their numbers (`tests/fixtures/glacier-known-parity-failures.json`), and a new failure fails the suite.
- **Checks.** `JJ_MAP=glacier node --test tests/glacierLayout.test.mjs tests/glacierData.test.mjs tests/glacierParity.test.mjs tests/glacierRide.test.mjs`; `node tools/dist-check.mjs --map glacier`; `JJ_MAP=glacier node tools/map.mjs`.

## The park

There are three terraces down a 200 m hill: The Stacks (containers), The Car Lot (bus and cars) and The Pit
(the dock and the spine). Two tow ropes run up the sides. Every feature in the plan's feature table is in
`src/park/layout.js`:

- 7 kickers, 5 snow ramps, 4 landing mounds and the spine
- 2 quarter pipes and the start pad
- 5 boxes (two containers, the bus, the funbox and the loading dock) and the stairs
- 16 rails, ledges and pipes
- 6 bonk targets, the tyre hoop and the 2 tows

There are six named gaps:

| Gap | Points | How you get it |
| --- | --- | --- |
| CONTAINER HOP | 500 | K1 over D1 |
| BUS GAP | 1000 | K4 over the bus |
| PIPE TO PIPE | 400 | |
| CAR TO CAR | 400 | |
| BOOM TO BOOM | 400 | |
| THREADED | 1500 | Through the hoop off K6 |

The autopilot rides three suggested lines: centre, left and right (`LINES`). With no input, the title ride
takes each line in turn.

Also in the park:

- 8 spots to find, listed in the pause menu.
- 12 tag spots. Ride within 2.5 m of one and it sprays a graffiti piece onto its panel.

The save in `localStorage['junkyard-jam-save-v1']` keeps your best line, the spots you found, the tags you
sprayed and the hint counts. Every read and write is wrapped in try/catch, so blocked storage only loses the save.

## Code map

| Path | What it is |
| --- | --- |
| `src/sim/` | The game rules, with no three.js and no DOM, so the tests run them in Node |
| `src/sim/rider.js` | RIDE, AIR and GRIND (rails, ledges, pipes, tows), pops, landings, magnets and assists, the stuck guard, bonks, the hoop and the gaps |
| `src/sim/predict.js` | The air predictor |
| `src/sim/tricks.js` | The trick director |
| `src/sim/score.js` | Lines, multipliers, Flow, spots |
| `src/sim/autopilot.js` | The autopilot that follows a line |
| `src/park/` | Layout data, the height function, solids, rail paths and zones (no three.js) |
| `src/input/` | Gesture recognisers and their mapping to simulation input |
| `src/render/` | The look |
| `src/render/snow.js` | Snow mesh with LOD, toon snow shader, track map |
| `src/render/props/` | Every prop, merged per region, plus one graffiti atlas |
| `src/render/riderModel.js`, `riderView.js`, `riderAnim.js` | The rider: built in code, skinned, animated from the copied clip pack with code layers and IK |
| `src/render/tails.js`, `tailsView.js` | The scarf: one short strand from the collar (bone `acc0`), simulated in plain JS (fixed memory, Node-tested) and drawn as one strip mesh with its own ink edge (one draw call, 16 triangles). Numbers in `config.js` `TAILS` |
| `src/render/effects.js` | Particles, ribbon, streaks, wobble |
| `src/render/camera.js` | The chase camera |
| `src/render/tags.js` | The tag spots |
| `src/render/quality.js` | Tier picking and adaptive resolution |
| `src/ui/hud.js` | The display and the pause menu |
| `src/ui/shell.js` | The title, the hints and the save |
| `src/audio/sfx.js` | All sound, synthesised with WebAudio when you first touch the screen |
| `src/game.js` | Wires the simulation, input, display, camera, effects and sound together |
| `src/main.js` | Boot, the fixed 120 Hz step, the frame counter and adaptive resolution |

## Performance protection

**Quality tier.** `src/render/quality.js` picks the tier at load.

| Tier | Who gets it | Shadow map | Snow shadow filter | Pixel ratio cap | Other |
| --- | --- | --- | --- | --- | --- |
| Medium | Phones and iPads (from the user agent, or a small touch screen), and desktops with 4 cores or fewer | 2048 | 4 taps (cheap) | 1.5 | |
| Low | Devices reporting 2 GB of memory or less, or 2 cores or fewer (not counted on iOS, which under-reports) | 1024 | 4 taps (cheap) | 1.25 | No sparkle, half the particles, an ellipse rider shadow |
| High | Other desktops | 4096 | 16 taps | 2 | |

`?tier=low|medium|high` forces a tier. The choice is remembered in localStorage until `?tier=auto`.

**Adaptive resolution.** `src/main.js` measures real frame times and scales the tier's pixel ratio.

| Trigger | What happens |
| --- | --- |
| The average frame over 1.5 s is above 22 ms | Step the scale down by 0.1, to a floor of 0.6 |
| The average over 4 s is below 14 ms | Step back up by 0.1 |

- After every change, nothing moves for a quiet period.
- If a step up is undone within 6 s, the wait before the next step up doubles, so it cannot flicker.
- A frame longer than 250 ms (a tab switch or a stall) is ignored.
- It is off under automation unless `?adapt=1` is set, because screenshots measure a software renderer.
- `?adapt=0` turns it off anywhere.
- `tests/quality.test.mjs` drives it with a fake clock.

**Level of detail.** None of these change the look up close.

| What | Rule |
| --- | --- |
| Snow mesh | 1 m cells near features, 2 m blocks, and (step 12) 4 m blocks where the snow is smooth. Every smaller cell's vertex on a bigger block's edge sits on that edge, so there are no cracks |
| Trees | Over 45 m from the camera, birches and bare birches draw from simpler instanced meshes |
| Ink hulls | A prop region's ink hull is skipped when all of it is beyond 70 m, where the ink has already faded to nothing |
| Rider shadow | Drawn from a coarser copy of the rider: 7.6k triangles instead of 12.6k |

## Debug query parameters

| Parameter | What it does |
| --- | --- |
| `?view=look` | The default: play |
| `?view=map` | Top-down park map. `M` toggles the map overlay in any view |
| `?view=grey` | Grey-box park |
| `?view=rider` | Rider contact sheet: 12 poses. `&cam=chase` shows it from the chase camera, `&cam=face` close on the head |
| `&cam=<name>` | A fixed camera instead of playing: `start d1 d1close r1 sun bank leftLine terraceB bus hoop pit overview wall` |
| `&t=<s>` | Fast-forward the simulation and skip the title |
| `&freeze=1` | Hold the simulation (screenshots) |
| `&line=centre\|left\|right` | The autopilot's first line |
| `&pops=0` | The autopilot does not pop the rail gaps |
| `&tricks=0` | The autopilot throws no showcase tricks |
| `&play=1` | Start playing at once, with no title |
| `&hints=1` | Show the hints on the autopilot ride |
| `&pause=1` | Open the pause menu |
| `&tier=low\|medium\|high\|auto` | Force a tier, which stays, or go back to automatic |
| `&adapt=0\|1` | Adaptive resolution off, or on even under automation |
| `&stats=1` | Show the frame counter at the bottom of the screen. It is always shown in screenshots and fixed-camera views |
| `&nocast=birches,firs,props` | Drop shadow casters |
| `&tails=0` | No scarf (to compare frame cost) |
| `?vendor=1` | Decode the embedded clip pack through the copied modules and log it |
| `&feel=arcade` | Start with the camera and effects from before the feel plan (fixed pitch, landing shake, streaks from 43 km/h, 0.12 s hit pauses). The pause menu's CAMERA button, or the C key, switches between CALM and ARCADE while riding |

## Checks

| Command | What it checks |
| --- | --- |
| `npm test` | 79 tests in Node (listed below) |
| `npm run dist-check` | `dist/` served from a sub-path to a touch phone in headless Chromium, and once inside an iframe (details below) |
| `cd tools && node perf.mjs --out <folder>` | Draw calls and triangles from the 12 fixed cameras, and from the chase camera every 0.5 s of a lap on each line, against the 120 / 250,000 budget |
| `cd tools && node track-check.mjs --out <folder>` | Lap 1's board tracks are still there after lap 2 |
| `cd tools && node shell-check.mjs --out <folder>` | First visit, one tap to ride, pause and restart, a tag spray, the save surviving a reload |
| `cd tools && node tri-breakdown.mjs "<query>"` | Triangles per drawn object |
| `node tools/feel-report.mjs [--arcade] [--set '{"FLOW":{...}}']` | The feel plan's camera metrics (M1 to M12) on the main line, both orientations, beside the reference video's values; `--set` tries CAMERA overrides |
| `node tools/camera-clip.mjs --from 84 --secs 16 [--landscape] [--q '&feel=arcade'] --out a.mp4` | An even 30 fps clip of the chase camera, rendered frame by frame in headless Chromium |

The tests run by `npm test`:

| Test file | What it covers |
| --- | --- |
| `park` | Terrain heights, no overlaps, every feature in the plan tables, L4 clear |
| `ride` | 10 simulated minutes with no stuck respawn and never under 6 m/s; the park cannot be left |
| `rails` | Both side lines, every rail gap 20 of 20, doing nothing still gives a good ride, the quarter pipes |
| `tricks` | 30 simulated minutes of random gestures, with only RIDE, AIR and GRIND ever seen |
| `gestures` and `controls` | The recognisers, and 100 jittered traces each of tap, flick and hold |
| `riderAnim` | Feet on the bindings |
| `camera` | The camera stays above the snow and out of boxes on the three lines |
| `feel` | The flow camera inside the feel plan's target bands (pitch follows the slope, distance breathes with speed, landing sink, no shake, yaw lag, smoothness); the arcade profile is still the old camera |
| `props`, `shell`, `quality` | Props, the shell, and tier picking and adaptive resolution |
| `acceptance` | 500 random jumps, the three lines, one approach per feature, the six gaps, both tows |

What `npm run dist-check` does:

- Fails on any console error, failed request or request to another origin.
- Starts on the title, then taps to ride.
- Checks that the touch ring appears within 100 ms, and that nothing apart from pause (and, on the glacier, the SLED button) takes touches during play.
- Taps in a gold zone for a PERFECT POP, drags to steer and flicks up to pop.
- Checks there is no scroll or zoom, and that a touch at the edge is cancelled.
- Checks the tier, adaptive resolution and the pause frame counter.

## Final acceptance (plan, "Final acceptance checks and phone test plan")

Results from step 12. The evidence for each is in the named test or tool.

| Check | Result | Evidence |
| --- | --- | --- |
| Never falls; only RIDE, AIR, GRIND | Pass | `tricks.test`: 30 min of random gestures, the state asserted every step |
| Never stops or gets stuck for over 1 s | Pass | Same run: speed at or above 6 m/s outside the tow, 0 stuck respawns; `ride.test`: 10 min |
| Every landing ridden away | Pass | `acceptance.test`: 500 jumps, random flicks and holds released at random times, 0 respawns |
| The park cannot be left | Pass | `ride.test`: hard left, then hard right, 5 min each |
| Doing nothing is a good ride | Pass | `rails.test`: the berm, a tow and a second lap |
| All three lines, top to bottom | Pass, with 3 features not met as listed (see below) | `acceptance.test` |
| Every feature reachable and usable | Pass: 50 of 50 | `acceptance.test` |
| The six named gaps | Pass | `acceptance.test`, plus `rails.test` 20 of 20 for the rail gaps |
| Both tows return to the start pad in about 9 s | Pass: 9.2 s each | `acceptance.test` |
| A visible response within 100 ms | Pass | `controls.test` (tap 0 ms, flick at most 64 ms, drag at most 100 ms); dist-check (the ring drawn about 1 ms after the touch) |
| Tap, flick and hold told apart 98 times in 100 | Pass: 100, 100, 100 | `controls.test` |
| No joystick or buttons in play apart from pause | Pass | dist-check `playControls` = `pause` (`pause,sled` on the glacier) |
| No scroll, zoom, text selection or back swipe | Phone only | Script part passes in dist-check (no scroll or zoom, the edge touch is cancelled) |
| A first run is playable without reading | Phone only | |
| At most 120 draw calls and 250,000 triangles from any of the 12 cameras | Pass | `tools/perf.mjs`: at most 33 draw calls and 163k triangles; the busiest chase view 200k |
| Download at most 8 MB | Pass: about 2.2 MB | `du -sh dist` |
| 55 fps or more beside the bus on an iPhone | Phone only | The pause menu shows real fps |
| Nothing outside `prototypes/junkyard/` changed | Pass | `git diff --stat 17a7216 HEAD` lists only this folder |
| No Shredders content | Pass | Review: the graffiti words and the park data are original; the three fonts are open licence (OFL, Apache) |

**Features one descent cannot take.** In these three cases the plan's own line lists cannot be followed with the
park as it is laid out:

- **F1 on the left line.** The funbox (pz 120 to 132) lies under K5's air: the lip is at pz 118 and the rider
  lands at about pz 134. On the left line the rider flies over it.
- **Q1 on the right line.** The tank quarter pipe sits beside the crane boom R4a to R4b, over the same pz 86 to
  114.
- **Q2 on the right line.** The coping quarter pipe sits beside the pipes P3 and P4, over the same pz 152 to 182.

Each of the three is reached by its own approach in the feature test.

**How some features are counted:**

- Riding the funbox's bar R5 counts as the funbox.
- The rainbow rail R6 counts as the spine: it arcs over it.
- D2's ledge R2 counts as D2.
- The funbox's down ramp F1b is only reached from on top of the funbox: riding in, the bar or a hop always carries
  the rider past it.

## Build order

| Step | What was built | Commit |
| --- | --- | --- |
| 1 | Scaffold, fixed-step loop, the copied rig and clip code | 4e0cab5 |
| 2 | Park data, terrain, grey box, map view | 23b4d84 |
| 3, 3b | Look slice: snow, sky, trees, shadow, junk material and ink, D1 and R1 | 49a3233, 8b647ce |
| 4 | Ride, air, land, autopilot, chase camera | 5d1c730 |
| 5 | Gestures, gold pop zones, basic display (Test link 1) | bfabeca |
| 6 | Rails, tows and the rest of the park | f35576a |
| 7 | Trick director, scoring, the full display | 8ae0945 |
| 8 | The rider (Test link 2) | 66d5e6f |
| 9 | Props and graffiti | 610ae1b |
| 10 | Effects, tracks, sound, camera | 4f1d403 |
| 11 | Shell: title, pause, hints, tags, save | a35c559 |
| 12 | Performance and release: tiers, adaptive resolution, LOD, the acceptance checks, this README | |

## Changed and added constants (old → new)

These are changes from the plan's numbers, plus constants the plan does not give. The files are under `src/`.

### Ride, air and rails

| Constant | Old | New | Why |
| --- | --- | --- | --- |
| `RIDE.MAGNET_CONE` | 14° | 22° | An idle rider finds K6 after K4. Also, the magnet straightens the rider onto a feature once on its run-up |
| `AIR.STEP_UP` | — | 0.6 m | A box edge met in the air this far above the feet is stepped up onto |
| `AIR.RAIL_LOCK_BELOW` | — | 0.25 m | The rail lock catches riders slightly under the riding line |
| `AIR.RAIL_LOCK_ANGLE` | — | 50° | The rail lock catches riders within this angle of the rail |
| `AIR.RAIL_TARGET_SIDE` | — | 0.8 m | A wider window for the rail a hop-on or gap pop aims at |
| `AIR.RAIL_TARGET_BELOW` | — | 0.7 m | As above |
| `GRIND.GAP_AIM_MAX` | — | 30° | A pop from a gap's first rail turns toward the next rail, with the plan's 5 m/s² rail magnet for the whole flight. This is what makes the rail gaps 20 of 20 |
| `GRIND.END_HOP_AWAY` | — | 14° | With no input, the end hop of a gap's first rail lands on the snow beside the next rail |
| `GRIND.RIDE_INTO_SIDE` | — | 0.7 m | Riding under a low rail hops up onto it |
| `GRIND.TOW_RELEASE_AIM` | — | (0, 21) | The tow lets go aimed at K1's run-up |
| `GRIND.BERM_GUIDE_Z` | — | 190 | Past this, an idle rider is steered to the nearer tow gate |
| `AIR.QP_TRIGGER` | — | 0.4 of the height | Where a quarter pipe launches the rider |
| `AIR.QP_LAND_TURN` | — | 40° | Landing back in a quarter pipe turns the rider toward the centre to ride out |
| `AIR.GAP_CARRY_PAST` | — | 1.5 m | **Step 12.** A PERFECT POP in the later part of K1's or K4's gold zone clears the box by this far beyond its far side |
| `AIR.GAP_CARRY_ABOVE` | — | 0.6 m | **Step 12.** It clears the box top by this height |
| `AIR.GAP_CARRY_MAX_GAIN` | — | 4 m/s | **Step 12.** The carry adds at most this much speed; an earlier pop flies as before |
| `GRIND.HOP_ON_BETWEEN` | — | 1.0 m | **Step 12.** Riding between two rails whose distances differ by less than this takes neither |

Why the step 12 changes were needed:

- **The gap carry:** before it, a rider at the usual 13 m/s could not get CONTAINER HOP or BUS GAP at all; it
  needed about 19 m/s.
- **`HOP_ON_BETWEEN`:** the stairs could not be ridden, because the handrail or a side ledge always took the
  rider.
- **Snow ramps (no constant):** a snow ramp that leads onto a box (W1 onto D2, W5 onto the dock) is now ridden
  up instead of being hopped over.

### Tricks and the rider

| Constant | Old | New | Why |
| --- | --- | --- | --- |
| `TRICK.SHIFTY_TIME` | — | 0.3 s | Shortened to fit the air left |
| `TRICK.HOLD_SPIN_RATE` | — | 760°/s | Lets a held spin add half turns |
| `TRICK.HOLD_FLIP_TIME` | — | 0.55 s | As above, for flips |
| `RIDER_LOOK.SHADE` | props' (0.27, 0.25, 0.43) | (0.40, 0.38, 0.52) | The cream hoodie stays cream on its shadow side |
| `RIDER_LOOK.RIM_STRENGTH` | — | 0.42 | |
| `RIDER_LOOK.LEAN_ROLL` | — | 0.75 | |
| `ANIM.TUCK_FROM` / `ANIM.TUCK_FULL` | "above 18 m/s" | 16 / 20 m/s | A blend instead of a switch |
| Rider gaiter colour | `#2C3140` | `#3E8E9A` | |
| Goggle band radius | 0.046 m | 0.038 m | |
| Gaiter top | 1.475 m | 1.41 m | |
| Skin strip | — | `#E2A98A`, cheeks `#E58F80` | |
| Trick pivot | 0.9 m | 0.78 m | |
| Rider shadow detail (`SHADOW_DETAIL`) | 1 | 0.5 | **Step 12** |

Other trick behaviour that has no constant:

- A flick while a trick is still turning is buffered and starts the next trick the moment that one ends (controls
  fix); a fourth flick in one air shows a flourish. Going bigger is the hold's job.
- The trick director sizes to a rail landing.

### Gestures

| Constant | Old | New | Why |
| --- | --- | --- | --- |
| `GESTURE.PRESS_PX` | — | 30 px | |

### Quality and look

| Constant | Old | New | Why |
| --- | --- | --- | --- |
| `QUALITY.medium.shadowMap` | 3072 | 2048 | **Step 12.** The plan's 2048 again; step 3 had raised it |
| `QUALITY.*.cheapShadow` | — | medium and low true, high false | **Step 12.** 4-tap snow shadow, edge softened over 0.2 to 0.8 |
| `QUALITY.low.maxPixelRatio` | 1.5 | 1.25 | **Step 12** |
| Adaptive scale `ADAPT` | — | floor 0.6, step 0.1, down above 22 ms over 1.5 s, up below 14 ms over 4 s | **Step 12.** The plan said 0.25 steps above 20 ms for 2 s; the coordinator asked for this |
| Snow `LOD_ERROR` | 0.02 m | 0.04 m | **Step 12** |
| Snow `LOD_FEATURE` | 6 m | 3 m | **Step 12** |
| Snow `LOD_ERROR4` (new 4 m level) | — | 0.04 m | **Step 12** |
| Snow `SPLIT_ERROR` (half-metre cells) | 0.012 m | 0.02 m | **Step 12** |
| Snow skirt growth | ×1.25 to a 16 m cell | ×1.45 to a 24 m cell | **Step 12** |
| `TREE_LOD_NEAR` | — | 45 m | **Step 12** |
| Small birch puffs | 80 triangles | 20 triangles | Step 10 |
| `SHARED.uWobble` start value | angle 1 rad (a `Vector4` defaults w to 1) | angle 0 | **Step 12 fix.** In the fixed-camera views (no effects running) every bonk target and the hoop were drawn turned 1 rad about the world origin: a drum floated in the sky in the `sun` view |

### Effects and tracks

| Constant | Old | New | Why |
| --- | --- | --- | --- |
| Track stamp depth | — | 0.75 to 1.0 | |
| Spray | — | 90 puffs/s at full lean and 20 m/s; 10 on a pop | |
| Sparks / dust | — | 70 / 40 per second | |
| Wobble | — | 0.22 rad at 11 rad/s, decaying at 3.2/s | |
| Sway | — | 7 cm | |

### Park and layout

| Change | Old | New | Why |
| --- | --- | --- | --- |
| Tag spot 6 | pz 55 | pz 60 | |
| Tag spot 9 | | (47.8, 114.08), south, 1.7 m up | Now on the tank end plate |
| Left-wall tag triggers | | Fire from the nearest point inside the park | |
| Billboard | | 8.4 m up | |
| `LINES.left` | | Now takes R2 off W1 and lines up on R7 | **Step 12** |
| Title orbit | — | 0.11 rad/s; fov 50° (62° in portrait) | |
| `tools/dist-check.mjs` gold-zone tap | 1/5 real time | 1/12 real time | |

## Performance numbers (headless, phone viewport, medium tier)

Draw calls and triangles, which do not depend on the renderer. Headless fps means nothing, because rendering
there is in software.

| View | Before step 12 | After step 12 |
| --- | --- | --- |
| Start pad camera | 32 draw calls, 210.7k triangles | 30 draw calls, 161.2k triangles |
| Busiest fixed camera | start, 210.7k | bank, 162.9k |
| Busiest chase view on a lap | 245.3k (the tow gate looking up the park) | 200.3k |
| Mean over a lap (centre / left / right) | 198.6k / 203.2k / 207.4k | 163.7k / 164.7k / 170.1k |
| `?t=52` (lap 2, tracks) | 37 draw calls, 244.4k triangles | 35 draw calls, 189.0k triangles |

## Built output

`vite build` writes `dist/` with `base: './'`, so every asset (the fonts) loads by a relative URL. The clip pack
is inside a JavaScript chunk; there are no `.bin` or `.glb` files, which the artifact host does not serve. The
folder works from any sub-path, at the top level or inside an iframe.

The page uses none of these: other origins, workers, a service worker, `eval`, fullscreen, orientation lock, or
`window.top`.

## Known limits

- **Real phone performance has not been measured.** Every number here comes from headless software rendering.
  The tier defaults and adaptive resolution are the protection, and the pause menu's counter is how to measure
  on a phone. The plan's iPhone check needs 55 fps or more beside the bus.
- **The phone tier's shadows are slightly harder-edged.** On medium and low, cast shadows on the snow use a
  2048 or 1024 map and a 4-tap filter, so edges have small steps up close. High keeps 4096 and 16 taps.
- **Three plan line features are not on their lines.** F1, Q1 and Q2 cannot be taken in one descent of their
  plan line with the park as laid out (see "Final acceptance").
- **The funbox's down ramp is hard to ride.** F1b is only reachable from on top of the funbox.
- **Some gaps need a well-timed tap.** CONTAINER HOP and BUS GAP need the tap in the later part of the gold zone.
  An earlier tap lands on the roof, which scores ROOF RIDE.
- **The tow drops you beside the pad.** The tow release is 10 m to the side of the start pad (px ±22,
  pz -8), aimed at it; the rider rolls onto the pad within a second.
- **The bonk wobble tilts about a fixed axis,** not toward the hit.
- **The phone-only acceptance checks are untested here:** no back swipe or text selection, a first run without
  reading, and 55 fps.
