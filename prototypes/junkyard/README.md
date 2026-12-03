# Junkyard Jam prototype

A gestures-only arcade snowboard prototype in a scrapyard snow park. It is separate from Apex Drop: everything
lives in this folder, with its own `package.json`, Vite config and `node_modules`. Nothing outside the folder is
imported; code taken from the game is copied into `src/vendor/apex/` and `tools/kit/` with a header naming the
source path and commit.

The approved build plan is in `docs-plan/PLAN.md` (with `docs-plan/park-map.png`). Build progress: steps 1 to 3
(scaffold, park data and terrain, look slice).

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
- `?view=grey` grey-box park. `?view=look` (the default) the look slice: snow, sky, light, D1 and R1.
- `&cam=start|d1|d1close|r1|sun|bank|terraceB|pit|overview` picks a shot camera; `&tier=low|medium|high` forces a quality tier; `&nocast=birches,firs,props` drops shadow casters (debugging).
- `&cam=start|d1|d1close|r1|sun|terraceB|pit|overview` fixed cameras for screenshots.
