# Park v2: changes against the plan

`docs-plan/PLAN-v2.md` is the plan. This file lists every place where the build differs from it: changed
numbers (old value, new value, why), readings of an ambiguous sentence, and interim measures that a later
step removes. Newest step last.

## Step 1. Mountain data and height function

### Numbers and shapes

| What | Plan | Built | Why |
| --- | --- | --- | --- |
| Valley k between its ranges | "Blend k linearly" | Smoothstep between the same keys (`GROUND.VALLEY`) | A linear blend of k puts a crease in the slope at both ends of every blend (dk/dpz jumps), which the "slope continuous" test catches. The values at the keys are unchanged. |
| Valley k after the plunge | "0.003 from 1,860 to 2,229, 0.0008 after" | 0.003 at 2,229, blended to 0.0008 at 2,289 | The plan gives no blend length here. 2,289 is the next limit key and the start of the finish plaza. |
| Flank height F(pz) | Linear between keys | Smoothstep between the same keys | Same reason as the valley. |
| Flank start | `F (1 - exp(-d/90))` from the edge | The same times `smooth01(d / 8)` (`GROUND.FLANK_EASE` 8) | The plain formula starts with slope F/90 right at the edge (up to 1.0), a crease where the rider's clamp edge is. Easing it in over 8 m keeps the slope continuous; beyond 8 m it is the plan's formula. |
| Limits | "Linear between these keys" | The same keys joined like the lanes (straight between 3 m shoulders, rounded at the keys) | A corner in the edge outline is a corner in the edge-bank slope. Between shoulders the edge is exactly the linear one. `index.js` filters trees with the plain linear edge (3 m margin). |
| Ridge distance | `h(s) x cos^2` of the distance from the line | The distance is a Gaussian-smoothed distance to the curve (sigma 3 m): exact along straight runs, rounded where the nearest point jumps across a bend | Plain nearest distance has a crease on the inside of every bend (the Luge, the spur ends): slope breaks of up to 0.93 per 1 cm in the continuity test. With the smoothed distance there are none. Ridge centre lines are centripetal Catmull-Rom curves through the plan's points. |
| Pad downhill edge | "sharp" | Sharp (a step), listed as the only allowed slope break | As planned. |
| HAUL-ROAD | pad, h -1.0 | Levelled to profile + lateral at the centre of its uphill edge (px 0, pz 402), lowered 1 m, 2 m rims on the sides and the uphill edge | "Levelled to the base height at its uphill edge" read as the centre of that edge. |
| Rolling noise (+-0.8 m at 55 m) | Everywhere, weighted by feature distance 10 to 30 m | The same, plus faded out of the Scrap Garden rectangle over 20 m | Today's park must stay today's snow; the open snow beside the Garden's features is more than 10 m from them in places. |
| The two old noise layers | As today | Sampled at pz - 1,634 | So the Garden gets today's noise exactly. |
| Feature distance field | 2 m grid | 2 m grid over the mountain plus a 1 m grid over the Garden (px -74 to 74, pz 1,600 to 1,860) | The 3 m noise clearance in the Garden needs today's 1 m grid to reproduce today's snow within 2 cm. |
| Start pad distance | (not stated) | The summit pad S0 and the Garden deck GD measure distance as the larger of the two axis gaps (`cheb`) | Today's start pad did; with a round distance the deck's corners differ by 2.6 cm. |
| Garden deck valley | "0.0016 from 1,634 ... so the Garden is unchanged" | k blends from 0.0004 at 1,600 to 0.0016 at 1,634, so the deck (pz 1,620 to 1,634) sits in the blend | Planned, but it means the deck's sides (px 12) are up to 6 cm lower than today's and the Garden's outer banks at pz 1,620 differ by up to 1.9 m. The Garden test takes this planned difference out explicitly; it is zero from pz 1,634 on. |
| Garden bottom corners | Unchanged | Up to 3.5 cm different at px +-58, pz 1,824 to 1,829 | The rounded limits turn in toward The Edge 3 m before pz 1,829. No feature is there. |
| Today's start pad | S0 | `GD`, the Garden deck (px -12 to 12, pz 1,620 to 1,634) | S0 is the summit pad now. |
| Tow ropes | (not stated) | T1/T2 run from the bottom turn (+-50, 1,826) to the deck (+-22, 1,626), 227 m | The bottom turn sits above The Edge instead of in the old berm; the path is today's otherwise. |

### Scrap Garden carry-over

- **Start wall.** The plan removes `WALL_START` and puts two upright containers at (-32, 1,616) and (32, 1,616).
  The wall's four graffiti pieces (YARD DOGS, POW, FROST, ICE) now go on the containers' broad faces:
  `WALL_WORDS.GATE` in `src/render/props/decals.js`. This keeps "the 14 graffiti pieces kept".
- **Trees.** Today's scatter moved with the Garden, less any tree within 3 m inside the new limits.
- **Berm.** There is no berm. The tests that used the berm now check The Edge knot. "Idle through the Garden"
  ends by riding out over The Edge instead of being turned by the berm. Laps (`gardenCentreLap`,
  `gardenLeftLap`, `gardenRightLap`) are a Garden line plus the nearer tow gate at pz 1,826.
- **Autopilot.** A named line now runs on past its last point (it used to circle the last point). Point
  arrays and the `...Lap` lines still steer for their last point. The tow-gate and berm hand-off is gone.

### Physics fixes needed by the slanted edges (before step 2)

| What | Before | Now | Trace |
| --- | --- | --- | --- |
| Quarter-pipe launch speed | `hypot(along, QP_RETURN)` | `max(RIDE.SPEED_MIN, ...)` | Ten-minute soak: riding uphill into Q2 launched at 2.9 m/s. |
| Air hit on a slanted edge | Across speed set to 0 | Velocity projected onto the edge tangent, floor `RIDE.SPEED_MIN` | Tricks soak: an air hit on the funnel edge above the Garden left 1.54 m/s. |
| Edge clamp on the ground | Heading set to straight downhill | Heading set along the edge (or along it uphill when moving uphill) | The funnel edges are not parallel to pz. |

### Interim measures (removed by later steps)

- **Rendering stays over the Garden** until the streaming tiles of step 3. The fine snow grid, the one-time
  shadow box, the track map (`TRACK.PZ0`), the sky centre and the props' regions are today's, moved by
  pz +1,634 and y -419.58. The skirt reaches 380 m, so the summit is not drawn yet (`summit.png` in the
  step 1 shots shows that).
- **The game starts on the Garden deck** (`GARDEN_SPAWN`) and the title ride laps the three Garden lines
  until the main line exists (step 4). `?line=centre|left|right` still works.
- **The debug map** (`?view=map`) shows the Garden only. `tools/map.mjs` draws the whole mountain.
- `PLAN-v2.md` line 3 (a link to the shared plan document) is replaced with a plain sentence in the repo copy.

## Step 2. Physics v2

Built: the speed rule of section 6 with surfaces and FLOW, the run-in governor (zones from every kicker with a
`v`), take-off gap 0.001 m, the fall-line turn, the line guide, `MAGNET_RANGE` max(28 m, 2 s), the kicker gold
zone max(3 m, 0.30 s x v), `HOP_ON_RANGE` max(5 m, 0.4 s), rail `friction`, `GRIND.SPEED_MAX` 26,
`TURN_SCALE_MIN` 0.35, `SPEED_MAX` 36, the predictor at 6 s, the slow push, and today's rule inside the Garden.
`LINES.main` is in `layout/index.js` (section 5), so the line guide has the main line to follow.

### Changed numbers

| Constant | Plan | Built | Trace |
| --- | --- | --- | --- |
| Powder drag | D x 2 | D x 3 (F 1.5 m/s^2 as planned) | The plan says powder "takes 85 km/h down to 40 in 50 m". On 5 degrees D x 2 gives 50 km/h after 50 m; D x 3 gives 39. With D x 2 the bare-lane rider left The Crossroads at 43 km/h (table 37); with D x 3, 33. |
| `SURFACES` | Powder and fast only as listed | Added powder over px -50 to 50, pz 2,250 to 2,289 (the last 39 m of the out-run) | The table's 60 km/h at the finish arch. On the bare out-run the rider reached the arch at 85 km/h: from 100 km/h at pz 2,229, an 8 degree slope with the plan's drag cannot shed 40 km/h in 60 m. With this strip the arch is 60 km/h and the plaza beyond it stays groomed. |

### Readings and additions

- **The speed table on the bare lane.** The step 2 test checks every row the bare lane decides: the summit,
  the Windlip lip, between the Sisters, leaving The Crossroads, the Blocktown benches, the Proving Line rails,
  after The Step-Up, the Garden, the foot of The Plunge, the finish arch. The rows at a kicker's lip (the
  Sisters, the roof kicker, the Fork Table, the Kings, the Last Send) and the run-in after the Big Fin are set
  by those kickers' governors, which arrive with the kickers in step 4; `tests/lines.test.mjs` checks them
  there. On the bare lane those rows read: Sisters 78, 86, 89 km/h (table 79, 82, 81), roof kicker 50 (51),
  Fork Table 52 (62), after the Big Fin 77 (85), Kings 68, 66, 65 (81), Last Send lip 111 (104).
- **Settling speeds.** By the plan's own constants a 24 degree slope settles at 27.4 m/s, not 26; 12 and 30
  degrees match. The test allows 1.5 m/s, as the speed table does.
- **The Garden keeps today's steering and look-ahead.** No fall-line turn and no line guide inside the Garden
  rectangle (the plan only says "zero inside the Garden" for the fall-line turn; the guide would steer the
  Garden's tuned idle lines off their features). The autopilot looks 0.6 s ahead at mountain speeds and keeps
  today's 10 m inside the Garden.
- **Starting on a slope.** A rider spawned or respawned outside the Garden starts with the ground's vertical
  speed, so a respawn on a steep face rides on instead of taking off at once (with the 1 mm take-off gap any
  slope steeper than a few degrees did). Inside the Garden it starts with none, as today.
- **The slow push** pushes along the rider's heading (which the line guide is already turning toward the
  nearest line). Note that the RIDE speed is still clamped at `SPEED_MIN` 6 m/s, so on the snow the push only
  matters for a rider slowed in the air or on a wall.
- **Garden gaps, 20 of 20.** The rail gaps already run 20 of 20 in `rails.test.mjs`; `speed.test.mjs` adds the
  container hop, the bus gap and the threaded hoop, 20 runs each with a spread of line, speed and tap timing.
- **Deferred to their steps** (section 6 rows that belong to later steps in section 8): quarter `up` and
  `ret: 'mirror'`, the pipe weave and `shape: 'wall'` (step 6); the camera rows, the trick scale with air time
  and `BIG_AIR_PER_S` (step 8).
