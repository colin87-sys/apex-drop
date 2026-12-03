# Junkyard Jam prototype

A gestures-only arcade snowboard prototype in a scrapyard snow park. It is separate from Apex Drop: everything
lives in this folder, with its own `package.json`, Vite config and `node_modules`. Nothing outside the folder is
imported; code taken from the game is copied into `src/vendor/apex/` and `tools/kit/` with a header naming the
source path and commit.

The approved build plan is in `docs-plan/PLAN.md` (with `docs-plan/park-map.png`). Build progress: steps 1 to 7
(scaffold, park data and terrain, look slice, ride, air and land, gestures and basic display, rails and the
rest of the park, tricks and scoring). The step 5 build is Test link 1.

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

- `?vendor=1` loads the copied clip pack and board rig and logs the result.
- `?view=map` top-down park map. In any view, `M` toggles the map overlay.
- `?view=grey` grey-box park. `?view=look` (the default) plays: the look scene with the live rider and chase camera.
- `&cam=start|d1|d1close|r1|sun|bank|leftLine|terraceB|pit|overview` shows a fixed shot camera instead of playing;
  `&tier=low|medium|high` forces a quality tier; `&nocast=birches,firs,props` drops shadow casters (debugging).
- Play mode: `&t=<s>` fast-forwards the simulation, `&freeze=1` holds it, `&line=centre|left|right` picks the
  autopilot's first line (the title ride takes each line in turn), `&pops=0` stops it popping the rail gaps.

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

`vite build` writes `dist/` with `base: './'`: every asset (fonts, the clip pack, the board rig) is loaded by a
relative URL, so the folder works from any sub-path, top-level or inside an iframe. No other origins, workers,
service worker, `eval`, fullscreen, orientation lock or `window.top`.

`tools/dist-check.mjs` serves `dist/` at `/some/sub/path/` from a plain static server and opens it in headless
Chromium as a touch phone (844 x 390, scale 2): it fails on any console error, failed request or request to
another origin, and drives the page with real touch events (tap to start, tap in a gold zone for a PERFECT POP,
drag to steer, flick up to pop), checks the page cannot scroll or zoom and that an edge touch is cancelled, and
loads it once more inside an iframe. Two concessions to software rendering (~300 ms a frame): each touch
carries its own timestamp, and the world runs at a fifth of real time for the gold-zone tap.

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
