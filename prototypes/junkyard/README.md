# Junkyard Jam prototype

A gestures-only arcade snowboard prototype in a scrapyard snow park. It is separate from Apex Drop: everything
lives in this folder, with its own `package.json`, Vite config and `node_modules`. Nothing outside the folder is
imported; code taken from the game is copied into `src/vendor/apex/` and `tools/kit/` with a header naming the
source path and commit.

The approved build plan is in `docs-plan/PLAN.md` (with `docs-plan/park-map.png`). Build progress: steps 1 to 5
(scaffold, park data and terrain, look slice, ride, air and land, gestures and basic display). The step 5
build is Test link 1.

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
  autopilot's line.

## Simulation (pure, no three.js)

- `src/sim/rider.js`: RIDE and AIR (GRIND in step 6), pop and perfect pop, glue, box-side hop and wall slide,
  edge assist, line magnet, landings with grades, the stuck guard. Until the tows exist (step 6), reaching the
  berm (pz 200) respawns you at the start behind a white wipe.
- `src/sim/predict.js`: the air predictor. `src/sim/autopilot.js`: line-following steer input.

## Playing (Test link 1)

On load the autopilot rides the centre line under a TAP TO RIDE prompt; the first touch hands over the board
wherever the rider is. Drag left or right to carve (steer follows the finger from where it went down), tap to
pop (a PERFECT POP on a kicker's gold chevrons), flick up to pop, flick down to slash. In the air a tap or a
flick does a shifty until the trick director arrives (step 7). Keyboard: A/D steer, Space tap, arrow keys
flick, Shift hold. Reaching the berm restarts you at the top until the tow ropes exist (step 6).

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
