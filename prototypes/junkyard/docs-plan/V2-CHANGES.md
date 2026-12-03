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
