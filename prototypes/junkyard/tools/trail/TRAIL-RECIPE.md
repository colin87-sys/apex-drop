# Trail recipe: putting the trail on another map

The trail is one continuous, drawn-only line of paint, flags and signs down each guide line of a map, so a rider who drifts off still sees where the next feature is.
It is **look-only**: nothing it makes is added to any physics list (KICKERS, RAILS, ROOFS, SOLIDS3D, SOFTS, MESH_SURFACES, OBSTACLES, COPING). The rider's path is identical with it on and off
(`JJ_TRAIL=0` or `?trail=0` turns it off; T-trail-1 in `tests/trail.test.mjs` hashes the rider every 1/120 s step and every physics list both ways).

Three Lines was first (plan "Trail markers plan: Three Lines"). Reuse for Junkyard, Glacier, Frozen Wood, 540 Indy and others is five steps. Nothing under `src/park/trail` may name a map (a test greps for it).

## 1. The adapter: `src/park/layout/<map>/trail.js`

Copy `layout/threelines/trail.js`. It exports `trailInput()` and a memoized `getTrail()` (= `makeTrail(trailInput())`), built on first use, never at load. It must fill the contract documented at the top of
`src/park/trail/index.js`:

- `lines`: `{ key: { pts: [[x, z]...] hub to finish, hex, name } }`, the guide paths (map frame: px east, pz north).
- `features`: every kicker and rail: `id, line, kind ('kicker'|'rail'), role ('line'|'option'), entry` (a ramp's foot / a rail's first point), `lip, exit, land, heading` (0 = +z, clockwise), `width, reach (0..1)`.
- `keepOut`: each feature's footprint (segment with radius, or bbox) so a marker never stands on or within 3 m of another feature.
- `solids`: decks, stairs and roofs (the lane and paint stop over them). `hAt(x, z)`: the snow height. `bounds`.
- `census`: the ridden census (step 2) and the reach rates (step 3).

Gotchas learnt on Three Lines: kicker keep-out must include the run-in (`L + 14`); roofs are bboxes; the map frame is x east, z north, and three.js world z is `-z`.

## 2. The ridden census: where does a rider end up when they let go?

`node tools/trail/census.mjs <map> --out src/park/layout/<map>/data/trail_census.js --write`

It re-simulates the autopilot ride per line with a 6 s let-go (steer 0, +/-0.3) after every feature, and keeps the zones where the rider ends more than 15 m from the line. These zones decide
where the leave signs, drift-side fences and return paths go, and where the sight pass puts extra markers. Add a row to `tools/trail/maps.mjs` (`TRAIL_MAPS`) so the tools can load the map.

## 3. Reach rates

`node tools/threelines/audit.mjs --json` style audit: how often a rider reaches each option feature from the line. Store as `data/trail_reach.js` (`featureId: 0..1`). Options below `fork.reachMin` (0.6) get no
branch or fork sign. A map without an audit can pass `reach: 1` for line features and `0.7` for options.

## 4. The render hook

In `src/render/props/<map>.js`, where the map builds its props:

```js
if (trailOn()) { const tp = (line) => (builders[`trail:${line}`] ||= new PropBuilder()), tr = getTrail(); drawTrail(tp, tr); drawMarkers(tp, tr); }
```

One builder per line (`trail:<line>`): merging trail pieces into the shared prop cells makes every cell's bounds huge and un-culls the whole map (+38k triangles per frame on Three Lines).
Skip the map's old route flags when the trail is on. `lookScene.js` gives `trail:*` meshes no shadow layer. In the map's guide (`guide.js`) end the hub paint at `trail.start` (22 m) when the trail is on, so
the old paint and the lane do not double up. In `game.js` add the map to `TRAIL_MOD` to get the off-trail pointer.

## 5. Look and budget

Look knobs are in `src/park/trail/params.js` (distances, widths, clearances; all in metres) and `trailLook` in `src/render/props/trail.js` (colours and lifts; `globalThis.__trailLook` tunes live).
Depth-buffer lifts (lane 0.05, paint 0.12, bars 0.125 m) sit above `snowAt` because the snow mesh does; change them only with a picture.

Budget: **at most 4 extra draw calls and 12,000 triangles** on a phone. Three Lines: 3 draw calls, 11,741 triangles. Measure with
`tools/trail/perf.mjs` (draw calls and triangles with the trail off and on, same path); the tools:

| Tool | What it does |
| --- | --- |
| `tools/trail/map.mjs <map> [--pieces] [--census]` | SVG/PNG map of the graph, pieces and census ends |
| `tools/trail/shots.mjs <map> <walk\|landing\|lost\|fork> <out>` | before/after pictures from fixed cameras, with draw calls and triangles of each |
| `tools/trail/sheet.mjs` | contact sheets from those pictures |
| `tools/trail/ride-hash.mjs` | the rider-state hash used by T-trail-1 |
| `tools/trail/perf.mjs` | autopilot ride per line, trail off and on, CPU 4x: frame time, extra draw calls and triangles |
| `node --test tests/trail.test.mjs` | graph, ground, markers, sight rules, leave zones, forks, T-trail-1, pointer, no map names |

Sight rule (checked in tests with named tolerances): a marker of the line is visible from every 10 m of the line and from every census end point (eye 1.6 m, 60 degree cone, 60 m, line of sight over `snowAt`).
Spots hidden behind a crest are tolerated and listed in the test; do not hide failures by widening the cone.

## What to check by hand on a new map

Walk the lines in the dev server (`?map=<map>`), look at `shots.mjs ... lost` pictures from every census end, check no marker stands inside a prop or a feature, and ride with `?trail=0` and without to feel that nothing changed.
