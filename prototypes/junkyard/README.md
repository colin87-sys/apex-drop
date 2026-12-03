# Junkyard Jam prototype

A gestures-only arcade snowboard prototype in a scrapyard snow park. It is separate from Apex Drop: everything
lives in this folder, with its own `package.json`, Vite config and `node_modules`. Nothing outside the folder is
imported; code taken from the game is copied into `src/vendor/apex/` and `tools/kit/` with a header naming the
source path and commit.

The approved build plan is in `docs-plan/PLAN.md` (with `docs-plan/park-map.png`). Build progress: steps 1 to 11
(scaffold, park data and terrain, look slice, ride, air and land, gestures and basic display, rails and the
rest of the park, tricks and scoring, the rider, props and graffiti, effects, tracks, sound and camera, the shell). The step 5 build is Test link 1; step 8 is Test link 2.

## Run

```sh
cd prototypes/junkyard
npm install
npm run dev        # http://localhost:5180
npm run build      # into prototypes/junkyard/dist/ (base './')
npm test           # node --test "tests/*.test.mjs"
npm run shots -- --set step03 --out /some/folder   # Playwright screenshots (headless Chromium)
npm run dist-check -- --out /some/folder           # build, then check dist/ from a sub-path (see below)
```

From the repo root the same works with `npm --prefix prototypes/junkyard run dev`, or with
`npx vite --config prototypes/junkyard/vite.config.js` when the root `node_modules` is installed.

## Debug views (query string)

- `?vendor=1` decodes the embedded clip pack through the copied modules and logs the result.
- `?view=map` top-down park map. In any view, `M` toggles the map overlay.
- `?view=rider` the rider contact sheet: twelve poses from the real animator (`&cam=chase` from behind at the
  chase camera's distance, `&cam=face` close on the head).
- `?view=grey` grey-box park. `?view=look` (the default) plays: the look scene with the live rider and chase camera.
- `&cam=start|d1|d1close|r1|sun|bank|leftLine|terraceB|pit|overview` shows a fixed shot camera instead of playing;
  `&tier=low|medium|high` forces a quality tier; `&nocast=birches,firs,props` drops shadow casters (debugging).
- Play mode: `&t=<s>` fast-forwards the simulation, `&freeze=1` holds it, `&line=centre|left|right` picks the
  autopilot's first line (the title ride takes each line in turn), `&pops=0` stops it popping the rail gaps.
  `&t` or `&play=1` skips the title (screenshots); `&play=1` starts playing at once; `&hints=1` shows the
  hints on the autopilot ride; `&pause=1` opens the pause menu.

## Simulation (pure, no three.js)

- `src/sim/rider.js`: RIDE, AIR and GRIND. Pop and perfect pop, glue, box-side hop and wall slide, edge assist,
  line magnet, landings with grades, the stuck guard. GRIND covers rails, ledges and pipes (auto hop-on, leans
  and presses, the rail gold zone, early pop, end hop, gap pops aimed at the next rail) and the two tow ropes
  (ride into a gate at the berm; a visible 9 s ride up, no wipe). Also quarter-pipe launches, bonks, the hoop
  magnet and the named gaps (CONTAINER HOP, BUS GAP, PIPE TO PIPE, CAR TO CAR, BOOM TO BOOM, THREADED).
- `src/sim/predict.js`: the air predictor (snow, box tops and rails) and the rail lock it shares with the
  rider. `src/sim/railQuery.js`: the riding line of every rail and the tow paths.
- `src/sim/autopilot.js`: line-following steer input; lines up on the rails its line takes, heads for the
  nearer tow gate at the bottom, and can pop the rail gaps in their gold zones and throw showcase tricks.
- `src/sim/tricks.js`: the trick director. A flick in the air starts a spin, flip, cork or rodeo sized to the
  predicted air left (a shifty when there is too little); a hold after it goes bigger and grabs; the landing
  snaps any leftover rotation to the nearest flat pose and grades it (PERFECT, CLEAN, SKETCHY), costing only
  speed. `src/sim/score.js`: lines, the multiplier, repeats, Flow and the eight spots.

## The rider (step 8)

Built at runtime, in code, when the page loads (about 0.3 s): `src/render/riderModel.js` uses the copied model
kit (`tools/kit/kit.mjs`) on the copied 19-bone rider skeleton (`src/vendor/apex/rig.js`) plus the board's three
bones, and bakes its ambient occlusion. Mustard beanie with a ribbed cuff, mirrored goggles, a dark neck gaiter
(no face), an oversized cream hoodie with the hood bunched at the neck, kangaroo pocket, drawstrings and a small
red patch, baggy charcoal pants stacked over off-white boots, black gloves, and the game's board
(`src/render/riderBoard.js`, copied from `tools/models/vehicles/board.mjs`) recoloured red with a white
underside and black bindings with mustard straps. About 1.67 m tall, 12,600 triangles, one geometry.

`src/render/riderView.js` draws it in three calls: a skinned toon material (the props' three steps, the park's
cast shadows, a warm rim on the sun side, cloth flutter up to 2.5 cm with speed on the hem, hood, drawstrings and
pant legs), the skinned ink hull (2.5 px) and the live shadow (the same skinned mesh flattened along the sun onto
the snow under the rider). Tricks turn the whole figure about the hips; switch turns it round.

`src/render/riderAnim.js` (pure, tested in Node) plays the 40-clip board pack by the plan's clip table (the
header lists every clip and when it plays) and adds the four code layers: crouch (a spring the landings kick,
plus a little through carves), lean into the turn, head look (into the turn; over the leading shoulder in a
spin), and IK: both feet locked to the bindings every frame, the grabbing hand on its grab point. Shifties
turn the board under the body. Extra clips beyond the plan's table: a mute held past 0.5 s shows
`board_grab_japan`, a stalefish `board_grab_melon`, a grab in a flip or rodeo `board_grab_nose`, a method held
past 1 s `board_uber_rocket`; `board_gate_hop` at a tow gate, `board_skate_push` after a respawn, `board_idle`
while paused. Never used: the two bails and `board_getup` (no bail state), `board_uber_superman` and
`board_uber_onefoot` (their feet leave the bindings).

The clip pack ships inside a JavaScript module (`src/vendor/apex/animBoardData.js`, base64, written by
`node tools/embed-anim.mjs` from `tools/assets-src/anim/`), so the built page loads no `.bin` or `.glb`.

## Props and graffiti (step 9)

Every prop is built in code by `src/render/props/park.js` (containers, the two container walls, the bus, crushed
cars, pipes, booms, rails and ledges, funbox, dock and stairs, both quarter-pipe props, bonk targets, the hoop on
crane C2's hook, two tower cranes, floodlights, fences, the canopy, flags, the billboard and tyre piles). Props
merge into one mesh and one ink hull per region (`back` behind the start, Terrace `A`, `B`, `C`) plus one for the
tow ropes, so a region out of view is culled whole. Graffiti, the chain-link mesh and (step 11) the tag outlines
sample one 2048 px canvas atlas (`getGraffitiAtlas` in `src/render/graffiti.js`): one decal mesh, one draw call.
`?view=look&cam=<name>` shows the 12 fixed cameras (`start d1 d1close r1 sun bank leftLine terraceB bus hoop pit
overview`) plus `wall` (the start wall and billboard, looking back uphill).

## Effects, tracks, sound and camera (step 10)

- `src/render/tracks.js`: the 2048 x 1024 track map (11 cm per pixel), stamped from the simulation each step the
  board rides on snow, blended with MAX and never cleared; the snow material darkens toward the track blue.
- `src/render/effects.js`: snow spray, sparks on steel, dust on concrete and paint mist in one Points draw call
  (300 spray + 160 other), the FLOW ribbon, speed streaks (a 2D overlay above 18 m/s) and the bonk wobble.
- Props sway (flags, the tow rope, the crane hook cable) and wobble (bonk targets, the hoop) in the junk and ink
  vertex shaders, from the `move` attribute the prop builder writes (`sway`, `wobble` options).
- `src/audio/sfx.js`: every sound synthesised with WebAudio, started on the first touch or key.
- Camera: the quarter-pipe hold (`overQuarter` in `src/render/camera.js`).
- Checks: `tests/camera.test.mjs` (the camera on the three autopilot lines and the quarter hold) and
  `cd tools && node track-check.mjs --out <folder>` (lap 1's tracks after lap 2, in headless Chromium).

## The shell (step 11)

- Title: on load the camera orbits the autopilot rider at 40 m and 18 m up; JUNKYARD JAM in the park's spray
  lettering, the best line if there is one, and TAP TO RIDE. One tap anywhere starts riding where the rider is.
- Pause (top left): RESUME, RESTART (back to the start pad) and the spots list (SPOTS n/8). A tap outside the
  panel also resumes.
- Hints (`src/ui/shell.js`): a pulsing TAP ring over the gold zone the rider rides into, FLICK on an air over
  0.6 s, LEAN on a rail. Each shows only in its moment and stops after two successes (a PERFECT POP off a
  kicker, a trick started on that air, a lean into a slide).
- Tag spots (`src/render/tags.js`): twelve grey outline panels; riding within 2.5 m sprays one in over 0.5 s
  (outline out, piece in) with a paint mist and a spray-can sound. One draw call.
- Save: `localStorage['junkyard-jam-save-v1']` holds the best line, spots found, tags sprayed and hint counts;
  every read and write is in try/catch, so a blocked storage only loses the save.
- Checks: `tests/shell.test.mjs` (hint logic, save, tag reach) and `cd tools && node shell-check.mjs --out
  <folder>` (first visit, one tap to ride, pause and restart, a tag spray, the save after a reload).

## Playing (Test link 1)

On load the autopilot rides the centre line under a TAP TO RIDE prompt; the first touch hands over the board
wherever the rider is. Drag left or right to carve (steer follows the finger from where it went down), tap to
pop (a PERFECT POP on a kicker's gold chevrons), flick up to pop, flick down to slash. In the air a tap or a
flick starts a trick sized to the air: left and right spin, up is a backflip, down a frontflip, the upward
diagonals are corks and the downward ones rodeos; hold after the flick to go bigger and grab (the finger's
position from where the hold began picks the grab), or touch down and hold for a grab alone. A tap in the air
is a shifty. On a rail: lean left for a boardslide, right for
a lipslide, drag down for a nose press (again for a tail press, flick down to swap), tap to pop off; the end
of the rail glows gold, and a tap there is a PERFECT POP that carries you to the next rail of a gap. Ride
into either tow gate at the bottom to be pulled back up. Keyboard: A/D steer, Space tap, arrow keys flick,
Shift hold, S press. The display: line score and Flow top right, the last four tricks and the line timer lower
right, speed lower left, pause top left (with the spots list), the grade and named gaps in the centre.

`src/input/gestures.js` recognises drag, tap, flick (8 directions) and hold from pointer events, timed by each
event's own timestamp; `src/input/control.js` maps them to the simulation; `src/ui/hud.js` is the speed readout,
the short words and the prompt; `src/render/fx.js` draws the gold pop zones.

## Built output

`vite build` writes `dist/` with `base: './'`: every asset (the fonts) is loaded by a relative URL, and the
clip pack is inside a JavaScript chunk (no `.bin` or `.glb` files, which the artifact host does not serve), so the folder works from any sub-path, top-level or inside an iframe. No other origins, workers,
service worker, `eval`, fullscreen, orientation lock or `window.top`.

`tools/dist-check.mjs` serves `dist/` at `/some/sub/path/` from a plain static server and opens it in headless
Chromium as a touch phone (844 x 390, scale 2): it fails on any console error, failed request or request to
another origin, and drives the page with real touch events (tap to start, tap in a gold zone for a PERFECT POP,
drag to steer, flick up to pop), checks the page cannot scroll or zoom and that an edge touch is cancelled, and
loads it once more inside an iframe. Two concessions to software rendering (~300 ms a frame): each touch
carries its own timestamp, and the world runs at a twelfth of real time for the gold-zone tap. It also checks
that a first-time visitor lands on the title and is riding after one tap.

## Tuned and added constants (beyond the plan)

- `RIDE.MAGNET_CONE` 14 to 22 degrees, and the magnet straightens the rider onto a feature once on its run-up:
  with no input the rider now finds K6 after K4 (it rode past it at 14 degrees, because the window fell while
  in the air off K4).
- `AIR.STEP_UP` 0.6 m (new): a box edge met in the air this far above the feet is stepped up onto.
- `GESTURE.PRESS_PX` 30 px (new): how far below the anchor a drag counts as a press.
- `QUALITY.medium.shadowMap` 2048 to 3072 (long side of a rectangular map fitted to the park).
- Kicker lip angles are measured from the horizontal (the shape adds the hill's fall under the lip).
- Step 6 additions, none of which replace a plan number:
  - `AIR.RAIL_LOCK_BELOW` 0.25 m and `AIR.RAIL_LOCK_ANGLE` 50 degrees: the lock also catches a rider up to one
    step's fall under the riding line, travelling within 50 degrees of the rail either way. Pipes and booms
    lock from their whole top (half their diameter plus 0.1 m, instead of 0.5 m).
  - `AIR.RAIL_TARGET_SIDE` 0.8 m and `AIR.RAIL_TARGET_BELOW` 0.7 m: a wider window for the rail a hop-on or a
    gap pop aims at, which is also caught while still rising.
  - `GRIND.GAP_AIM_MAX` 30 degrees: a pop (tap or flick) from the first rail of a named gap turns the launch
    toward the next rail by up to this, and the rail magnet then pulls toward that rail for the whole flight
    (5 m/s squared, the plan's rail magnet). This is what makes the gaps 20 of 20.
  - `GRIND.END_HOP_AWAY` 14 degrees: with no input the end hop off a gap's first rail turns this far away
    from the next rail, and that air has no rail magnet or lock, so it lands on the snow beside it.
  - `GRIND.RIDE_INTO_SIDE` 0.7 m: riding along under a low rail (within 0.7 m of its line, 0.1 to 1.8 m
    below its top, travelling with it) hops up onto it, so riders never pass under rails.
  - `GRIND.TOW_RELEASE_AIM` (0, 21): the tow lets go heading for K1's run-up, so an idle rider starts lap two
    on the centre line. `GRIND.BERM_GUIDE_Z` 190: past here an idle rider is steered to the nearer gate.
  - `AIR.QP_TRIGGER` 0.4 of the height (or a face steeper than 0.8): where a quarter pipe launches the rider;
    landing back in it turns the travel 40 degrees toward the centre (`AIR.QP_LAND_TURN`) to ride out.
  - The autopilot lines up 8 m before a rail its line takes and follows the rail to its end.
- Step 7 additions (none replace a plan number):
  - `TRICK.SHIFTY_TIME` 0.3 s, shortened to fit the air left (never under 0.08 s).
  - `TRICK.HOLD_SPIN_RATE` 760 degrees a second and `TRICK.HOLD_FLIP_TIME` 0.55 s: holding after a flick turns at
    this pace, so the plan's "add a half turn when within 60 degrees of done and it fits at up to 880 degrees a
    second" can happen at all (a flick-only spin is timed to end 0.05 s before the landing, which leaves no room
    to add one). Off K6 a held spin reaches 1080; a held flip becomes a double off K6 and the quarters.
  - A flick while a trick is still turning goes bigger if it fits, otherwise it is a visible flourish (a quick
    twist); nothing is ignored.
  - When the rail magnet is pulling the rider onto a rail, the trick director sizes to that rail landing.
  - The air magnets never slow the rider under 6 m/s.
- Step 8 additions (none replace a plan number):
  - Rider deepest toon step `RIDER_LOOK.SHADE` (0.40, 0.38, 0.52) linear, where the props use (0.27, 0.25, 0.43):
    with the sun ahead of the chase camera the rider is mostly on its shadow side, and at the props' value the
    cream hoodie read as lavender grey.
  - `RIDER_LOOK.RIM_STRENGTH` 0.42 (warm rim `#FFC98A`); `RIDER_LOOK.LEAN_ROLL` 0.75 (the whole figure rolls by
    this share of the simulation's lean, since the carve clips lean the body too); goggle lenses are unlit
    (`glow` 0.85) so the mirror reads in shade.
  - `ANIM.TUCK_FROM` 16 to `TUCK_FULL` 20 m/s: the plan's "above 18 m/s" as a blend, not a switch.
  - `ANIM.CROUCH_LAND` 0.11 m, `ANIM.CROUCH_CARVE` 0.05 m, `ANIM.LEAN_BODY` 0.22 rad, `ANIM.HEAD_LOOK` 0.55 rad.
  - Feet reach: if a binding is further than the leg (0.647 m) or nearer than 0.2 m to the hip (a grab pulling
    the board up while a landing clip crouches), the body moves by the difference, so the IK always lands the
    ankle exactly.
  - Trick pivot at 0.78 m (riding hip height) instead of the stand-in's 0.9 m.
- Step 9 additions:
  - Snow mesh LOD (`src/render/snow.js`): 2 m blocks replace the 0.5 m grid where the block is at least
    `LOD_FEATURE` 6 m from any feature and the coarse surface stays within `LOD_ERROR` 0.02 m of the fine one
    (corduroy is a shader effect and is ignored). Inner snow 80k to 57k triangles.
  - Rider face: gaiter `#2C3140` to `#3E8E9A` (muted teal), goggle band radius 0.046 to 0.038 m, gaiter top
    lowered from 1.475 to 1.41 m, a skin strip `#E2A98A` with cheeks `#E58F80` between them.
  - Tag spot 6 moved from pz 55 to 60 so it sits on a wall container, not in the gap between two.
  - The billboard stands 8.4 m up on two legs so it reads above the start wall behind it.
- Step 10 additions:
  - Track depth 0.75 to 1.0 across the stamp (the carving edge deeper), full track tint at depth 1.
  - Spray: 90 puffs a second at full lean and 20 m/s; 10 on a pop; sparks 70 a second, dust 40 a second.
  - Wobble: 0.22 rad, 11 rad/s, decaying at 3.2/s; sway 7 cm.
  - `tools/dist-check.mjs` runs its gold-zone tap at 1/12 of real time (was 1/5): software GL now draws about
    4 frames a second and the tap arrived after the lip.
  - Birch puffs under 0.9 m radius use an icosahedron with no subdivision (triangle budget; 80 to 20 triangles).
- Step 11 additions:
  - Tag spot 9 (the tank quarter) moved to (47.8, 114.08) facing south at 1.7 m, onto the tank's end plate.
  - A tag panel the rider cannot reach (left wall containers beyond the park edge) fires from the nearest point
    inside the park: the zone centre's px is clamped to 0.5 m inside the side limit.
  - Title orbit 0.11 rad/s; field of view 50 degrees (62 in portrait).
