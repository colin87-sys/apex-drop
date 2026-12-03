# Junkyard Jam prototype

A gestures-only arcade snowboard prototype in a scrapyard snow park. It is separate from Apex Drop: everything
lives in this folder, with its own `package.json`, Vite config and `node_modules`. Nothing outside the folder is
imported; code taken from the game is copied into `src/vendor/apex/` and `tools/kit/` with a header naming the
source path and commit.

The approved build plan is in `docs-plan/PLAN.md` (with `docs-plan/park-map.png`). Build progress: steps 1 to 4
(scaffold, park data and terrain, look slice, ride, air and land).

## Run

```sh
cd prototypes/junkyard
npm install
npm run dev        # http://localhost:5180
npm run build      # into prototypes/junkyard/dist/ (base './')
npm test           # node --test "tests/*.test.mjs"
npm run shots -- --set step03 --out /some/folder   # Playwright screenshots (headless Chromium)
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
