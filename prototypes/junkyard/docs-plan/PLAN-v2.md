# Junkyard Jam park v2 plan

Markdown copy of the plan document (the shared document has the drawn map and profile).

Dec 3, 2026

## 1. Summary

Park v2 turns the 227 m yard into a 2.37 km mountain with a 624 m drop, and the main line takes about 2 minutes 15 seconds with no input. Nothing is built yet. This plan extends `docs-plan/PLAN.md`; anything it does not mention stays as it is today.

- **Why.** The current park is 227 m long and drops 23 m, so a run is over in about 20 seconds. The video's runs last 77 to 98 seconds, cover 1.1 to 1.5 km and string 25 to 40 features together.
- **What is copied.** Feature types, the order they come in, the speed rhythm and the terrain character of the video. The map, names, art, tags and characters are our own.
- **What stays.** Gestures, no bail, the trick director, the landing snap, the look, the rider and every existing feature. The whole current park becomes one zone, the Scrap Garden, three quarters of the way down.
- **Three lines from one summit.** They split on the ridge, cross at two meeting points and all end at the same giant jump.
- **Speed now comes from the hill.** Steep faces build speed to 80 to 120 km/h, flats and powder drain it to 40 km/h, and every big jump has a run-in that sets the right speed, so no jump can be overshot or come up short.
- **The mountain is streamed.** Snow is built in 64 m tiles around the rider at three levels of detail, shadows come from two moving shadow maps, and everything stays inside the existing 250,000 triangle and 120 draw-call budgets.
- **Two phone test links.** One after step 4 (the full length in grey boxes with the real snow) and one after step 10 (finished).

### What a run feels like

You start beside a radio mast on a powder ridge above the clouds, with the whole mountain below. The ridge tips you over a cornice onto a steep face, where three big snow kickers follow each other six seconds apart at 80 to 90 km/h. Powder slows you into Blocktown, a half-built concrete village: a stair rail, a wall ride on a leaning slab, a jump onto a roof and a second wall ride that turns you. A table throws you onto a hip, where you choose the half pipe or the slopestyle course. The slopestyle ends in three XL tables in one fall line. A step-up drops you into powder and the Scrap Garden, which is today's park. Then the ground falls away for 150 m, you reach 120 km/h, and the last kicker gives you almost four seconds of air over a row of crushed cars. A skip lift takes you back to the top.

### Lines, lengths and times

Times are for a rider with no input, from a centre-line simulation of the new speed model (`sim3.mjs`, in the scratch folder). Expect ±15 s after tuning.

| Line | Route | Length (m) | Drop (m) | Time, no input (s) | Peak speed (km/h) |
| --- | --- | --- | --- | --- | --- |
| Main | Windlip Ridge, Three Sisters, Blocktown, The Fork, Proving Line, Scrap Garden centre, The Last Send | 2,370 | 624 | 135 | 122 |
| Yard | Ridge left, The Scoop, The Flume, Crane Yard, The Trough, The Luge, Scrap Garden left, The Last Send | 2,450 | 624 | 150 | 122 |
| Courts | Ridge right, Backcountry Trio, The Courts, The Backstop, Proving Line right lane, Scrap Garden right, The Last Send | 2,480 | 624 | 150 | 122 |
| Fork left | Main to The Fork, then The Trough and The Luge | 2,400 | 624 | 142 | 122 |
| Garden lap | Scrap Garden only, with its two tow ropes | 210 | 23 | 20 down, 9 up | 55 |

### How the reviewers' numbers were settled

| Question | Decision | Confidence |
| --- | --- | --- |
| Run length: 2.5 to 3.5 km (segment A) or 1.0 to 1.5 km (B, C, E, F) | A added several separate clips together. One unbroken video run is 1.1 to 1.5 km in 77 to 98 s. Ours is longer (2.37 km) because it chains zones the video shows in separate runs | Medium |
| Frame times | Frame N is at about 2N - 1 s. Checked on four contact sheets cut from the video at 1 s spacing | High |
| Speeds | HUD values are exact: 30 to 55 km/h in street and rail sections, 60 to 95 on jump lines, 137 peak before the giant jump | High |
| Jump distances | HUD speed times air time overstates distance. Used the narrator's 37 m to the sweet spot and 2 to 4 s of air as the anchors | Low |
| Slopes | From speed gain only: 20 to 30° faces, 8 to 12° park, 3 to 5° street benches, 22 to 26° built landings | Medium |
| Left and right of zones | Not needed. Our map is our own | n/a |

## 2. Terrain

The mountain is 2,369 m long (pz -30 to 2,339), up to 340 m wide, and falls 624 m, an average of 15°. It is steep at the top, benched in the middle and ends in a 33° plunge, the same shape as the video's mountain: every steep face is followed by a flat or a counter-slope that takes the speed back out.

Top-down map:

```
Downhill is to the right. The rider's left is at the top. Not to scale across.

pz:   -30      150              480  530             790    900                          1620      1829        2065    2289  2339
       |        |                |    |               |      |                             |         |           |       |     |
              .-+----------------+----+---------------+.
            .'  |  THE FLUME     | C  |  CRANE YARD   | '.___________________________________
          .'  ~~+~~~~ yard ~~~~~~+~R~~+~~~~~~~~~~~~~~~+~~~~. THE TROUGH        THE LUGE     '.
 SUMMIT .'  .'  |                | O  |               | T  '~[== half pipe ==]~~~/\/\~~~~~~.  '.________
 mast  >=======+=o=====o=====o===+=S==+===============+ H .-'- - - - - - - - - - - - - - - -'~~. SCRAP   '.______________________
  pad   '.  '.  | THREE SISTERS  | S  |  BLOCKTOWN    | E=='.___ PROVING LINE  o===o===o=====+= GARDEN ==+== plunge ==O===========|=> lift
          '.  ..+.... courts ....+.R..+...............+.    '....rails.......THREE KINGS.....' (old park) .'      THE LAST SEND    FINISH
            '.  |  BACKCOUNTRY   | O  |  THE COURTS   | F  .'......................... step-up .---------'
              '-+----------------+-A--+---------------+ O.'  
                                   D                    R
                                   S                    K
 === main line    ~~~ yard line    ... courts line    o big jump    O giant jump
 Width: 28 m at the summit pad, 340 m from pz 150 to 760, 215 m from 900 to 1530, 132 m in the Scrap Garden, 44 to 60 m in the Last Send.
 Lift: from the gates below the finish (pz 2325) back to the summit pad, 7 s.
```

Side profile of the main line:

```
Height (m) against pz (m), main line. Heights stretched about 2 times.

    0 |==.__                      Windlip Ridge, cornice at pz 126
      |     \
 -100 |      \_
      |        \_                 Three Sisters: 26, 24, 29, 22 degree faces with two short benches
      |          \_
 -200 |            \____          Crossroads (5 degrees)
      |                 ~~-.__    Blocktown: 3 to 6 degree benches with two 22 degree steps
      |                       ~-._         The Fork
      |                           ~-.__    Proving Line rails
 -300 |                                \_
      |                                  \_.         Three Kings: 25 degree landings, flat decks
      |                                     \_.
 -400 |                                        \_._/~.__        Step-Up, then powder drop
      |                                                 ~~--.__ Scrap Garden (today's park)
      |                                                        \
 -500 |                                                         \      The Plunge, 33 degrees, 150 m
      |                                                          \__/|   The Last Send ramp and deck
      |                                                              \
 -600 |                                                               \____   Finish plaza at -623.8
      +----+---------+---------+---------+---------+---------+---------+---------+--
          0        300       600       900      1200      1500      1800      2100   2339

Exact values: the knot list under "Profile lanes" below.
```

### Coordinates and the height function

Park coordinates are unchanged: `px` across (positive to the rider's right), `pz` down the hill, metres, `world.x = px`, `world.z = -pz`. The origin (0, 0) is the downhill edge of the summit pad and y = 0 is the pad.

```
baseAt(px, pz)   = profile(px, pz) + lateral(px, pz) + terraform(px, pz)
snowAt(px, pz)   = baseAt + shapes(px, pz) + noise(px, pz)
groundAt(px, pz) = max(snowAt, solidTopAt)
```

- `profile` is the long profile. It blends three lanes (below).
- `lateral` is the cross-section: a shallow valley, the edge banks and the flanks outside the rideable area.
- `terraform` is the sum of large earth-moving shapes that may be negative: spurs, gullies, pads, bowls, rollers. Rail heights and box heights refer to `baseAt`, so they follow terraform.
- `shapes` is the maximum of the built snow shapes, as today: kickers, tables, ramps, mounds, spines, quarters, banks.

### Profile lanes

Each lane is a list of knots joined exactly as `slopeY` does today: straight at the stated slope between 3 m shoulders, rounded at the knots. Counter-slopes are allowed, so drop the monotone test and keep the "passes through every knot" test.

**Lane `main`** (used everywhere unless another lane takes over). Knots as `pz: y`:

```
-60:-10  0:-10  40:-24  110:-37  150:-49.63  215:-81.33  290:-114.72  302:-115.99  378:-158.11
398:-160.22  480:-193.35  530:-197.72  560:-199.29  572:-204.14  620:-209.19  640:-209.88
680:-213.38  692:-218.23  730:-225.62  760:-226.67  775:-230.41  790:-231.72  835:-242.94
870:-247.24  900:-250.39  930:-255.14  942:-259.99  980:-263.98  1030:-272.80  1070:-281.30
1082:-282.35  1160:-317.08  1196:-317.08  1256:-345.06  1266:-346.82  1302:-346.82  1362:-374.80
1372:-376.56  1408:-376.56  1468:-404.54  1520:-410.01  1542:-404.93  1550:-404.93  1595:-417.83
1620:-419.58  1634:-419.58  1646:-423.98  1704:-429.08  1716:-432.48  1769:-437.08  1781:-440.48
1829:-442.98  1845:-444.66  1995:-542.07  2035:-549.13  2065:-549.13  2099:-549.13  2229:-615.36
2289:-623.80  2339:-623.80  2369:-619.58
```

**Lane `ridge`** (the summit pad and the crest). Knots: `-60:0  -30:0  0:0  40:-14.56  110:-26.90  126:-28.02  150:-49.63`. Weight 1 for |px| ≤ 12, falling with a smoothstep to 0 at |px| = 46, for pz < 150. The crest therefore stands 10 to 14 m above the side slopes and ends in a 42° cornice.

**Lane `trough`** (the half pipe and the gully). Knots: `900:-250.39  960:-254.59  1110:-297.60  1160:-304.62  1210:-312.54  1250:-322.52  1300:-342.72  1440:-388.21  1500:-398.79  1530:-394.57  1620:-419.58`. Weight 1 for px ≤ -45, falling to 0 at px = -25, for pz 900 to 1,620. Both lanes share the same height at pz 900 and 1,620.

### The main lane, stretch by stretch

| pz from | pz to | Slope | Length (m) | Drop (m) | Stretch |
| --- | --- | --- | --- | --- | --- |
| -30 | 0 | flat | 30 | 0 | Summit pad (ridge lane) |
| 0 | 40 | 20° | 40 | 14.6 | Drop-in (ridge lane) |
| 40 | 110 | 10° | 70 | 12.3 | Powder crest with a knoll (ridge lane) |
| 110 | 126 | 4° | 16 | 1.1 | Run to the cornice lip (ridge lane) |
| 126 | 150 | 42° | 24 | 21.6 | The Windlip cornice (ridge lane) |
| 150 | 215 | 26° | 65 | 31.7 | Big Face, first pitch |
| 215 | 290 | 24° | 75 | 33.4 | Landing of Sister One |
| 290 | 302 | 6° | 12 | 1.3 | Bench under Sister Two |
| 302 | 378 | 29° | 76 | 42.1 | Landing of Sister Two, the steepest park slope |
| 378 | 398 | 6° | 20 | 2.1 | Haul road bench under Sister Three |
| 398 | 480 | 22° | 82 | 33.1 | Landing of Sister Three |
| 480 | 530 | 5° | 50 | 4.4 | The Crossroads, powder, a rest |
| 530 | 560 | 3° | 30 | 1.6 | Bench 1 |
| 560 | 572 | 22° | 12 | 4.8 | Step 1 (stairs) |
| 572 | 620 | 6° | 48 | 5.1 | Bench 2 |
| 620 | 640 | 2° | 20 | 0.7 | Level |
| 640 | 680 | 5° | 40 | 3.5 | Bench 3, a rest |
| 680 | 692 | 22° | 12 | 4.8 | Step 2 (stairs) |
| 692 | 730 | 11° | 38 | 7.4 | Speed build |
| 730 | 760 | 2° | 30 | 1.0 | Level (roofs, bowl) |
| 760 | 775 | 14° | 15 | 3.7 | Drop off the bench |
| 775 | 790 | 5° | 15 | 1.3 | Foot of the wall |
| 790 | 835 | 14° | 45 | 11.2 | Run-in to The Fork |
| 835 | 900 | 7°, 6° | 65 | 7.5 | The hip and the choice |
| 900 | 930 | 9° | 30 | 4.8 | Proving Line roll-in |
| 930 | 942 | 22° | 12 | 4.9 | Stairs |
| 942 | 1070 | 6°, 10°, 12° | 128 | 21.3 | Rails and the three-way section |
| 1070 | 1082 | 5° | 12 | 1.1 | Lip of the Big Fin |
| 1082 | 1160 | 24° | 78 | 34.7 | Steep run-in |
| 1160 | 1196 | flat | 36 | 0 | Under King One's ramp and deck |
| 1196 | 1256 | 25° | 60 | 28.0 | Built landing |
| 1256 | 1266 | 10° | 10 | 1.8 | Knuckle |
| 1266 | 1372 | flat, 25°, 10° | 106 | 29.7 | King Two, same cell |
| 1372 | 1468 | flat, 25° | 96 | 28.0 | King Three, same cell |
| 1468 | 1520 | 6° | 52 | 5.5 | Run-out |
| 1520 | 1542 | 13° uphill | 22 | -5.1 | The Step-Up |
| 1542 | 1550 | flat | 8 | 0 | Crest |
| 1550 | 1595 | 16° | 45 | 12.9 | Powder drop |
| 1595 | 1634 | 4°, flat | 39 | 1.8 | Garden deck |
| 1634 | 1829 | today's knots | 195 | 23.4 | Scrap Garden: `SLOPE_KNOTS` with pz + 1,634 and y - 419.58 |
| 1829 | 1845 | 6° | 16 | 1.7 | The Edge |
| 1845 | 1995 | 33° | 150 | 97.4 | The Plunge |
| 1995 | 2035 | 10° | 40 | 7.1 | Compression |
| 2035 | 2099 | flat | 64 | 0 | Under the giant ramp and its deck |
| 2099 | 2229 | 27° | 130 | 66.2 | The long landing |
| 2229 | 2289 | 8° | 60 | 8.4 | Out-run |
| 2289 | 2339 | flat | 50 | 0 | Finish plaza |
| 2339 | 2369 | 8° uphill | 30 | -4.2 | Stop berm |

The trough lane in the same terms: 900 to 960 at 4° (drop-in apron), 960 to 1,110 at 16° (the pipe), 1,110 to 1,160 at 8° (exit rollers), 1,160 to 1,210 at 9° (rail field), 1,210 to 1,250 at 14° (run-in), 1,250 to 1,300 at 22° (landing), 1,300 to 1,440 at 18° (The Luge gully), 1,440 to 1,500 at 10°, 1,500 to 1,530 at 8° uphill (the billboard roller), 1,530 to 1,620 at 15.5°.

### Cross-section, edges and flanks

`limitsAt(pz)` gives the left and right hard edges. It replaces `PARK.PX_LIMIT` everywhere (edge clamp, edge assist, the valid-position test, the tag reach). Linear between these keys:

| pz | -30 | 0 | 40 | 150 | 760 | 900 | 1530 | 1620 | 1829 | 1860 | 2099 | 2120 | 2229 | 2289 | 2362 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Left | -14 | -30 | -120 | -170 | -170 | -140 | -140 | -66 | -66 | -26 | -22 | -30 | -30 | -50 | -50 |
| Right | 14 | 30 | 120 | 170 | 170 | 75 | 75 | 66 | 66 | 26 | 22 | 30 | 30 | 50 | 50 |

- **Ends.** `PZ_MIN` is -30 and `PZ_MAX` is 2,362.
- **Valley.** `lateral = k(pz) × px²` with k = 0.0004 from the top to pz 1,600, 0.0016 from 1,634 to 1,829 (today's value, so the Garden is unchanged), 0.003 from 1,860 to 2,229 (the plunge is a gully), 0.0008 after. Blend k linearly between those ranges.
- **Edge banks.** From 6 m inside each edge add `0.08 × d²`, easing off past the edge with `BANK_TAU` 10, exactly as today.
- **Flanks (scenery only).** Outside the edges the ground keeps rising to a flank ridge: add `F(pz) × (1 - exp(-d / 90))` where d is the distance outside the edge and F is 25 m at pz 0, 70 m at pz 400, 55 m at pz 1,100, 40 m at pz 1,700, 90 m at pz 2,000 and 30 m at pz 2,339. These are the tree-covered walls that hide the horizon.
- **Behind the summit** (pz < -60) the ground falls at 30° for 150 m into the cloud sea. **Below the finish** (pz > 2,369) a flat valley floor at y -620 runs for 1,200 m.

### Terraform shapes

New shape kinds, all in the new `TERRAFORM` list. A `ridge` is a polyline of `[px, pz, h]` with a half-width; its height is `h(s) × cos²` of the distance from the line, and negative h cuts a gully. A `pad` is a rectangle that is levelled to the base height at its uphill edge (or raised or lowered by `h`), with a 2 m blended rim on the sides and a sharp downhill edge. A `bowl` is a circle with a depth. A `roller` is an elliptical cosine bump.

| ID | Kind | Geometry | Purpose |
| --- | --- | --- | --- |
| SPUR-L1 | ridge | (-52, 170, 0), (-58, 200, 5), (-58, 430, 5), (-58, 470, 0), half-width 14 | Tree-covered spur between the Yard and centre corridors |
| SPUR-L2 | ridge | (-58, 540, 0), (-58, 570, 4), (-55, 740, 4), (-50, 780, 0), half-width 14 | The same, beside Blocktown |
| SPUR-R1, SPUR-R2 | ridge | SPUR-L1 and SPUR-L2 mirrored to positive px | Between the centre and Courts corridors |
| DIVIDER | ridge | (-35, 930, 0), (-35, 960, 3), (-35, 1500, 3), (-35, 1540, 0), half-width 10 | Between The Trough and the Proving Line |
| FLUME | ridge | (-115, 306, 0), (-115, 320, -4), (-112, 350, -4), (-115, 372, -3), (-115, 380, 0), half-width 9 | A snow-walled gully on the Yard face |
| LUGE | ridge | (-85, 1296, 0), (-85, 1310, -5), (-100, 1335, -5), (-78, 1370, -5), (-98, 1405, -5), (-85, 1436, -4), (-85, 1446, 0), half-width 10 | The banked gully after the pipe |
| HAUL-ROAD | pad | px -50 to 50, pz 402 to 416, h -1.0 | A snowed-in road cut that Sister Three jumps |
| COURT-1 | pad, level | px 100 to 130, pz 590 to 616 | Tennis court. Leaves a 2.7 m step at its downhill edge |
| COURT-2 | pad, level | px 95 to 135, pz 630 to 676 | Basketball deck. Leaves a 3.5 m step |
| SUMP | bowl | centre (-128, 754), radius 9, depth 2.6 | The bowl at the foot of the curved stairs |

Small natural lips and rollers between features (the owner asked for these). Each is a `roller` with centre, half-size across and along, and height:

| ID | Centre | Across, along (m) | H (m) | Where |
| --- | --- | --- | --- | --- |
| RO1 | (0, 56) | 8, 6 | 0.7 | Ridge crest, before the knoll |
| RO2 | (-70, 110) | 10, 8 | 1.2 | Yard spill, a natural hit |
| RO3 | (70, 110) | 10, 8 | 1.2 | Courts spill |
| RO4 | (-115, 290) | 9, 8 | 1.6 | The Speed Bump on the Yard face |
| RO5 | (-25, 500) | 9, 7 | 1.0 | Crossroads |
| RO6 | (30, 508) | 9, 7 | 1.0 | Crossroads |
| RO7 | (-115, 548) | 8, 9 | 3.0 | The launch under the hanging block |
| RO8 | (-52, 868) | 6, 6 | 2.0 | Dome field, toward the pipe |
| RO9 | (-68, 890) | 7, 7 | 2.4 | Dome field |
| RO10 | (-30, 866) | 7, 18 | 3.5 | The Fork hip |
| RO11 | (-14, 1030) | 6, 7 | 1.5 | Roller after the left hip |
| RO12 | (-85, 1122) | 8, 7 | 1.5 | Pipe exit |
| RO13 | (-82, 1140) | 8, 7 | 1.8 | Pipe exit |
| RO14 | (20, 1490) | 8, 6 | 0.9 | Proving Line run-out |
| RO15 | (-10, 2255) | 10, 8 | 1.0 | Out-run, a last hop |
| RO16 | (12, 2270) | 10, 8 | 1.0 | Out-run |

### Snow shapes: three additions

- **`rot`.** Any kicker, ramp, mound, quarter or bank may carry `rot` in degrees (0 = ridden straight downhill, positive turns toward +px). The shape is evaluated in its own local axes about its `c` point.
- **`deck`.** A kicker with `deck: n` is a table: after the lip the height stays at `H - knuckle` (knuckle 1.0 unless stated) for n metres, then falls to zero over 6 m. Without `deck` the 45° back face stays.
- **`side` on quarters.** `side: 1` means the wall rises toward +px, `-1` toward -px. `Q1` and `Q2` get `side: 1`. A `bank` is a quarter with a straight face at a stated angle instead of a radius.

### Noise and surfaces

- **Noise.** Keep both layers (±0.2 m at 14 m, ±0.06 m at 4 m, zero within 3 m of a feature). Add a third, ±0.8 m at 55 m wavelength, weighted by a smoothstep of the feature distance from 10 to 30 m, so open snow between features rolls gently and built lanes stay smooth.
- **Surfaces.** `SURFACES` is a list of rectangles with a kind. Everything else is `groomed`. They change drag (section 6) and the look (powder has no corduroy and deeper tracks).

| Surface | Rectangles (px0, px1, pz0, pz1) |
| --- | --- |
| powder | (-120, 120, 0, 150) outside the crest; (-170, 170, 440, 530); (-45, 75, 1550, 1620); (-140, -45, 1530, 1620) |
| fast | (-26, 26, 1845, 2065) |

## 3. Zones and features

The mountain has 11 zones and about 150 features: the 40 that exist today, all kept, plus about 110 new ones. Everything below is data for `src/park/layout/` and follows the conventions of the current `layout.js`.

### Conventions

- **Same as today.** A kicker's position is the centre of its lip, with the run-up of length L uphill of it. L is along the hill, W across, H above the base snow. Box H is measured at the uphill edge and tops are level. Rail points are `(px, pz, h)` with h above the base snow unless the row says `ground` or `roof`.
- **`v`.** The target speed of the run-in governor in m/s; on the tall tables the climb takes 2 to 3 m/s off before the lip. Every kicker with a `v` gets a run-in governor (section 6), so the air times below hold whatever the rider did before.
- **Air.** Expected air time and distance with no pop, from the simulation or from `t = (vy + tan(landing) × v) / 7.5`. Treat them as ±15%.
- **Wall rides are rails.** A wall ride is a `RAILS` entry with `shape: 'wall'`: a curved path up a bank and across a wall face. The rider hops on automatically, slides it in GRIND and leaves heading where the path ends. No new state is needed.
- **Stairs are props.** New stair sets are a visual mesh laid on a 22° step of the profile (`STAIR_PROPS`). The snow under them is the ramp the rider rides, as with `S1` today.
- **New IDs** start with a zone code: WR ridge, BF big face, YD yard, CT courts, BT Blocktown, WA waist, PL Proving Line, TR trough, LS Last Send. Today's IDs are unchanged.

### Zone 1. The Mast and Windlip Ridge (pz -30 to 150)

A powder crest with no built features for the first 10 seconds, as in the video. Entry speed 40 km/h, 55 km/h at the cornice.

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| S0 | Summit pad | px -12 to 12, pz -30 to 0 | flat | Spawn at (0, -22) facing downhill. Radio mast, lift top station and the tagged billboard behind it |
| RO1 | Crest roller | (0, 56) | H 0.7 | A small lip to feel the board leave the snow |
| WRK1 | The Knoll | lip (0, 76) | L 8, W 10, H 1.2, lip 8° | Air 0.8 s, 13 m. A lone bare tree at (8, 70) |
| WRC | The Windlip | lip (0, 126) | L 5, W 20, H 0.3, lip 2° | The cornice. Air 1.4 s, 20 m forward, 16 m down, onto the 26° face. The first full view of the mountain |
| - | Left spill | leave the crest between pz 40 and 110 | - | Ride off the left side onto the Yard corridor (px -115). Yellow flags at (-16, 36) |
| - | Right spill | the same on the right | - | Onto the Courts corridor (px 115). Cyan flags at (16, 36) |

### Zone 2. The Big Face (pz 150 to 530)

Three corridors side by side, 26 to 29°, each with three jumps about 6 seconds apart. Spurs with trees stand between the corridors and open at The Crossroads (pz 480 to 530), a powder apron where all three corridors meet and the rider can change corridor. Speed 80 to 90 km/h on the face, 40 km/h leaving The Crossroads.

**Centre: The Three Sisters** (the chain of big snow kickers, px 0)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| BFS1 | Sister One | lip (0, 212) | L 12, W 10, H 2.4, lip 14°, v 22 | Air 2.1 s, 45 m, over a snowed-in excavator at (0, 228). Lands near pz 257 on 24° |
| BFS2 | Sister Two | lip (0, 298) | L 14, W 12, H 3.0, lip 18°, v 23 | Air 2.7 s, 62 m, over two stacked site cabins (pz 314 to 326) and a cable between poles at pz 336. Lands near pz 360 on 29°. Named gap CABIN FEVER |
| BFS3 | Sister Three | lip (0, 396) | L 14, W 12, H 2.8, lip 15°, v 23 | Air 2.3 s, 52 m, over the haul road and a row of three dump trucks (pz 403 to 415). Lands near pz 448 on 22°, which runs to pz 480. Named gap HAUL ROAD |
| - | The Crossroads | pz 480 to 530, full width | powder | Speed falls from 85 to 40 km/h. Rollers RO5 and RO6. Signs point to the three bench zones |

**Left: The Scoop and The Flume** (px -115)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| YDK1 | The Scoop | lip (-115, 196) | L 16, W 14, H 4.5, lip 34°, v 19 | A quarter-pipe-shaped launch that puts you on top of the face. Air 3.0 s, 57 m. Lands near pz 253 |
| RO4 | The Speed Bump | (-115, 290) | H 1.6 | A natural hump, small air |
| FLUME | The Flume | pz 306 to 380 | 4 m deep, 18 m wide | A snow gully. A crane with a hanging block stands on its right wall (scenery) |
| YDK2 | Yard Gate | lip (-115, 398) | L 12, W 9, H 3.2, lip 22°, v 21 | Air 2.4 s, 50 m, over two pitched-roof site huts (pz 404 to 414). Lands near pz 448 |

**Right: The Backcountry Trio** (px 115, medium jumps of rising size)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| CTK1 | The Wedge | lip (115, 205) | L 9, W 5, H 3.0, lip 20°, v 21 | A hard-edged block of snow. Air 2.4 s, 50 m |
| CTK2 | The Slab | lip (115, 298) | L 14, W 10, H 3.4, lip 20°, v 23 | A flat-fronted table kicker. Air 2.8 s, 64 m |
| CTK3 | The Cannon | lip (115, 396) | L 18, W 12, H 4.2, lip 22°, v 24 | Air 2.9 s, 68 m, over a pump shed with pipes (pz 404 to 412). Lands near pz 464 |

### Zone 3. The benches (pz 530 to 790)

Three zones side by side on the same benches, slow and technical: 35 to 55 km/h, a feature every 2 to 4 seconds, two 12 m steps at pz 560 and 680.

**Centre: Blocktown** (the concrete street and building zone, px -45 to 45)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| BTQ1, BTQ2 | Parapet Deck | quarters, lips along px -8 (`side -1`) and px 8 (`side 1`), pz 534 to 556 | H 1.8, radius 2.2 | Two curved concrete parapets facing each other across a snow terrace. Banked sides to pump or air off |
| BTS1 | Stairs | px -4 to 4, pz 560 to 572 | 16 steps | Prop on step 1 |
| BTR1 | First Flight | (0, 559, 0.8) to (0, 573, 0.8), `ground` | 14 m, round tube, pink | Centre handrail. Main line |
| BTR2, BTR3 | Side ledges | px -4.3 and 4.3, pz 559 to 573, h 0.45, `ground` | concrete, 0.4 wide |  |
| BTK1 | Drift kicker | lip (-16, 566) | L 5, W 5, H 1.0, lip 18° | Beside the stairs |
| BTB1 | Gate bank | bank, foot along px 4, pz 590 to 612, rising toward +px | run 6, H 3.0 (27°) | Snow piled against the right slab |
| BTD1, BTD2 | The Gate | boxes, centres (11.75, 601) and (-11.75, 601) | 2.5 across, 22 along, H 6.5 | Two leaning slabs with a lintel (scenery) at pz 601. Ride through the middle or wall-ride the right one |
| BTWR1 | Gate wall ride | (7.5, 590, 1.6), (9.8, 596, 3.6), (10.2, 601, 4.2), (9.6, 607, 3.2), (7, 613, 1.2) | 24 m, `shape: 'wall'` | Up the bank, across the slab face, back down. Main line. Scores WALL RIDE |
| BTR6 | Barrier bar | (-28, 600, 0.7) to (-28, 612, 0.7) | 12 m, flat bar, orange | Left lane, on two road barriers |
| BTD3 | The Depot | box, centre (-24, 650) | 14 across, 24 along, H 7 | Building on steel legs. Not rideable. The bench beside it is the rest |
| BTB-1 | Hazard lamp | (3, 652) | 2.2 tall | Bonk target |
| BTR7 | Scaffold rail | (28, 640, 1.2) to (28, 655, 0.5) | 15 m, round tube, yellow | Right lane, a down rail |
| BTS2 | Stairs | px -3 to 5, pz 680 to 692 | 16 steps | Prop on step 2 |
| BTR4 | Long Flight | (6, 678, 0.9) to (6, 694, 0.9), `ground` | 16 m, round tube, lime | Main line |
| BTD4 | Mural block | box, centre (-10, 681) | 8 across, 18 along, H 5 | A concrete block with the biggest graffiti piece. Two tag spots |
| BTK3 | Kicker | lip (-20, 706) | L 6, W 6, H 1.3, lip 22° | Left lane |
| BTK4, BTD7, BTM2 | Block Hop | kicker lip (30, 705): L 6, W 7, H 1.6, lip 24°. Container, centre (30, 715): 12.2 across, 2.44 along, H 2.59. Mound px 30, pz 717.5 to 732, W 11, peak 1.8 at pz 719.5 | - | Right lane. A copy of K1, D1 and L1, which already work. Named gap BLOCK HOP |
| BTK2 | Roof kicker | lip (0, 730) | L 8, W 4, H 2.4, lip 24°, v 15 | Narrow and tall. A snowcat with an orange beacon parked at (7, 727) |
| BTD5 | The Longhouse | box, centre (0, 747) | 9 across, 26 along, H 3.2, `roofRide` | Land on the roof near pz 741 and ride it. Named gap ROOF GAP |
| BTR5 | Roof-edge ledge | (4.3, 738) to (4.3, 759), `roof:BTD5` | 21 m, steel angle |  |
| BTM1 | Landing mound | px 0, pz 760.5 to 772, W 9, peak 1.6 at pz 761.5 | - | Catches the drop off the roof |
| BTB2 | Wall bank | bank, foot along pz 778 from px -27 to 5, rising downhill | run 6, H 3.2 | A counter-slope. Speed falls to 30 km/h, the slowest point of the run |
| BTD6 | The Big Lean | box, centre (-11, 786) | 32 across, 2.5 along, H 6.5 | A concrete wall across the slope |
| BTWR2 | Big Lean wall ride | (0, 777, 0.4), (-1, 781, 1.8), (-6, 783.6, 4.0), (-14, 784.2, 4.6), (-22, 783.4, 3.4), (-28.5, 780, 1.0) | 34 m, `shape: 'wall'` | The redirect: you enter heading downhill and leave heading left toward The Fork. Main line |

**Left: The Crane Yard** (px -170 to -60)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| RO7, YDH1 | The Plumb | roller at (-115, 548), H 3.0. Hanging block centred (-115, 556), underside 5.5 m above the snow | block 5 m across | A concrete counterweight hanging from crane C3 at (-140, 545). Launch off the roller and pass under it. Bonk target. A tap in the air under it scores PLUMB BONK |
| YDW1, YDD2, YDR2 | Yard container | ramp px -92, pz 577 to 583.9, W 3.4. Container, centre (-92, 590): 2.44 across, 12.2 along, H 2.59. Ledge (-90.85, 584.5) to (-90.85, 595.5), `roof:YDD2` | - | A copy of W1, D2 and R2 |
| YDD1 | Graffiti wall | box, centre (-135, 596) | 3 across, 12 along, H 4.5 | Tag spot |
| YDD3a to YDD3e | The Shell | boxes: left wall centre (-123.5, 632), 1 by 21, H 5. Right wall centre (-106.5, 632), 1 by 21, H 5. Uphill wall in two parts, centres (-121, 622) and (-109, 622), each 4 by 1, H 5. Downhill wall centre (-115, 642.5), 16 by 1, H 2.2 | - | A roofless half-built room. The door is 8 m wide (px -119 to -111) |
| YDQ2 | Shell quarter | quarter, lip along px -108.5, `side 1`, pz 625 to 634 | H 2.0, radius 2.4 | Snow drifted against the inside wall |
| YDWR1 | Shell wall ride | (-110, 625, 0.8), (-107.6, 629, 2.8), (-107.4, 633, 3.2), (-108.4, 637, 2.6), (-110.5, 641, 2.6) | 17 m, `shape: 'wall'` | Ends level with the top of the downhill wall and hops out over it |
| YDW2 | Exit ramp | px -115, pz 635 to 642, W 7, rises to `box:YDD3e` | - | The no-input way out: up the ramp and a 2.2 m drop |
| YDT1 | The Winch | tow, gate (-115, 652) to release (-115, 676) | 24 m at 16 m/s | A short tow rope from a hut with a red lamp at (-100, 700). It gives back the speed the Shell took. Uses today's tow code |
| YDS1, YDR3 | Showroom stairs | stairs prop px -119 to -111, pz 680 to 692. Rail (-110.5, 678, 0.9) to (-110.5, 694, 0.9), `ground` | 16 m, round tube, black | Beside a glass-fronted pavilion (scenery, px -135 to -121) |
| YDR4 | Low wall rail | (-118, 702, 0.6) to (-118, 714, 0.6) | 12 m, flat bar |  |
| YDS2, YDR5 | The Spiral | curved stairs prop following the rail. Rail (-112, 722, 0.9), (-113.5, 730, 0.9), (-117, 737, 0.9), (-122, 742, 0.9), `ground` | 22 m, round tube, blue | A curved stair rail that ends in the bowl |
| SUMP, YDK3 | The Sump | bowl (section 2). Kicker lip (-128, 763.5): L 5, W 6, H 1.4, lip 26° | - | Ride the bowl wall or take the kicker out over the rim onto the 14° slope. Named gap SUMP JUMP |

**Right: The Courts** (the sport-court area, px 60 to 170)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| CTK4 | Ramp row | three kickers, lips (89, 545), (95, 545), (101, 545) | each L 5, W 5, H 0.8, 1.0, 1.2, lip 20° | The skate-park corner |
| CTF1, CTR0 | White box | funbox centre (135, 548): 3 across, 6 along, H 0.9, ramps pz 542 to 545 and 551 to 554. Bar (135, 545.5, 1.3) to (135, 550.5, 1.3) | - | A copy of F1 and R5 |
| CTR1, CTR2 | Fence walls | ledges along px 111 and px 119, pz 574 to 588, h 0.9 | 14 m, concrete | Low walls carrying chain-link fence. A 6 m corridor between them |
| COURT-1 | Tennis court | pad (section 2) | 30 by 26 | Green floor showing through the snow. Speed falls to 40 km/h |
| CTR3 | Net rail | (115, 596, 0.9) to (115, 610, 0.9) | 14 m, round tube, white | A net cable strung lengthwise |
| CTK5 | Baseline drop | lip (115, 616) | L 3, W 8, H 0.5, lip 12° | Off the court's edge, a 2.7 m step-down stair gap |
| CTS1, CTR4, CTR5 | Court stairs | stairs prop px 108 to 122, pz 616 to 622. Rails along px 108.5 and 121.5 from pz 615 to 623, h 0.9, `ground` | 8 m each |  |
| COURT-2 | The Hardwood | pad (section 2) | 40 by 46 | The basketball deck: 45 m of flat to spin and press on. The main rest of this line |
| CTB1, CTB2 | Hoops | (98, 640) and (132, 640) | 3.0 tall | Tyre hoops on scaffold backboards. Bonk targets |
| CTK6 | Buzzer Beater | lip (115, 676) | L 4, W 10, H 0.7, lip 14° | A 3.5 m step-down onto step 2. Air 1.3 s. Named gap BUZZER BEATER |
| CTQ1 | The Backstop | quarter, lip along px 150, `side 1`, pz 705 to 745 | H 5.0, radius 5.5, `up 1.2` | The quarter-pipe redirect. Enter at 55 km/h heading right, go over the lip, come down turned toward the centre, and ride left to the Proving Line |

### Zone 4. The Fork (pz 790 to 900)

The hip transfer and the main branch. A 14° pitch gives 65 km/h into a table that throws the rider onto a hip. Steering in the air picks the side.

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| WAK1 | Fork Table | lip (-30, 836) | L 10, W 9, H 2.6, lip 22°, v 18 | Air 1.4 s, 24 m, onto the hip |
| RO10 | The Fork | roller at (-30, 866) | 14 wide, 36 long, H 3.5 | A whale-back hip. Land on its left flank for The Trough, on its right flank or its crest for the Proving Line. With no input the rider lands on the crest and takes the Proving Line |
| RO8, RO9 | Dome field | (-52, 868) and (-68, 890) | H 2.0 and 2.4 | Rounded mounds on the way to the pipe. They take the speed down to 40 km/h, the right speed to drop in |
| WAR1 | Kink rail | (-8, 872, 0.7) to (-6, 886, 0.5) | 14 m, round tube, cyan | On the right-hand exit |
| WAR2 | Flat rail | (55, 858, 0.7) to (57, 872, 0.5) | 14 m, square tube, pink | For riders arriving from The Backstop |
| WAK2 | Scrap hip | lip (45, 905) | L 6, W 6, H 1.4, lip 20° | The same |

### Zone 5a. The Trough and The Luge (pz 900 to 1620, px -140 to -45)

The half pipe, then rollers, a rail field, one large kicker and a banked gully. 50 to 60 km/h in the pipe, 85 km/h in the gully, 35 km/h over the last roller.

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| TRQL, TRQR | The Trough | quarters, lips along px -96.5 (`side -1`) and px -73.5 (`side 1`), pz 962 to 1108 | H 5.0, radius 5.5, flat bottom 12 m, `up 1.4`, `ret 'mirror'` | A 146 m half pipe on a 16° slope. Five or six hits. With no input the rider weaves by itself (section 6). Steel coping, flags every 24 m |
| RO12, RO13 | Exit rollers | (-85, 1122) and (-82, 1140) | H 1.5 and 1.8 | Two airs out of the pipe |
| TRR1 | The S-Bend | (-86, 1166, 0.6), (-84, 1172, 0.6), (-86.5, 1178, 0.55), (-84.5, 1184, 0.5) | 19 m, round tube, chrome | A curved rail |
| TRP1 | The Tanker | (-98, 1166, 1.0) to (-98, 1178, 1.0) | 12 m, pipe 1.0 m across, teal | A fat capsule rail, left option |
| TRR2 | Thin bar | (-72, 1168, 0.5) to (-72, 1180, 0.4) | 12 m, round tube 4 cm | Right option |
| TRK1 | Fence Hopper | lip (-85, 1250) | L 14, W 10, H 3.4, lip 20°, v 21 | Air 2.4 s, 50 m, over a net fence and a floodlight tower into the mouth of the gully. Named gap FENCE HOPPER |
| TRK2 | Side kicker | lip (-66, 1250) | L 8, W 6, H 2.0, lip 18° | A smaller option beside it |
| LUGE | The Luge | pz 1296 to 1446 | 5 m deep, 20 m wide, four bends | A banked gully between rock outcrops. The banks steer the rider (fall-line turn, section 6) |
| TRK3 | Billboard roller | lip (-58, 1530) | L 6, W 12, H 0.6, lip 6° | The counter-slope crest under a tagged billboard. Speed falls to 35 km/h. The Garden appears below |

### Zone 5b. The Proving Line (pz 900 to 1620, px -25 to 75)

The slopestyle course: a rail section, a three-way flow section, a fin, then three XL tables in one fall line with built landings, and a step-up into powder. 45 to 55 km/h on the rails, 80 to 90 km/h through the tables.

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| PLS1 | Stairs | px -4 to 4, pz 930 to 942 | 16 steps | Prop with orange side panels |
| PLR1 | Chrome One | (-4.5, 927, 0.9) to (-4.5, 944, 0.9), `ground` | 17 m, round tube, chrome | Main line |
| PLB1 | Bonk panel | (-6, 950) | 1.0 tall | A low orange wall panel. Bonk target |
| PLR2 | Chrome Two | (8, 955, 0.8), (8, 966, 0.8), (8, 978, 0.5) | 23 m, round tube, chrome | A flat-down rail. Main line |
| PLK1, RO11 | Left: hip to roller | kicker lip (-14, 1005): L 6, W 6, H 1.4, lip 20°. Roller (-14, 1030), H 1.5 | - |  |
| PLK5, PLM1 | Middle: The Sawblade | kicker lip (0, 1012): L 9, W 4, H 2.6, lip 28°. Mound px 0, pz 1015 to 1034, W 8, peak 1.6 at pz 1017 | - | A tall narrow fin of snow |
| PLW1, PLD1, PLP0 | Right: The Anvil and The Smokestack | ramp px 14, pz 998 to 1001, W 3, to `box:PLD1`. Box centre (14, 1004): 3 across, 6 along, H 0.6. Pipe (14, 1009, 0.9) to (14, 1028, 0.5), 0.45 m across | - | A butter pad, then a fat steel tube with a flared end, 19 m long. Main line |
| PLR3 | Gate rail | (34, 1040, 0.9) to (34, 1046, 0.9) | 6 m, flat bar on two posts, yellow | Right lane |
| PLP1 | Tanker | (40, 1062, 1.0) to (40, 1074, 1.0) | 12 m, pipe 1.0 m across, teal | Right lane |
| PLF1 | The Big Fin | lip (0, 1082) | L 14, W 12, H 3.2, lip 20°, v 18 | Launches over the roll-over onto the 24° run-in. Air 1.9 s, 35 m. The three tables come into view in the air |
| PLX1 | King One | lip (0, 1182) | L 22, W 14, H 5.0, lip 19°, deck 14, v 25 | Lip speed about 81 km/h after the climb. Air 2.3 s, 52 m. Lands 38 m into a 60 m landing at 25° |
| PLX2 | King Two | lip (0, 1288) | the same | 6.5 s after King One. Floodlight towers at the lip from here on |
| PLX3 | King Three | lip (0, 1394) | the same | Landing all three in one line scores TRIPLE CROWN |
| PLK2, PLK3, PLK4 | The Understudies | lips (24, 1182), (24, 1288), (24, 1394) | L 12, W 8, H 2.6, lip 18°, deck 8, v 22 | A medium table beside each King, on the same landing. Air 1.7 s. The Courts line takes these |
| RO14 | Run-out roller | (20, 1490) | H 0.9 |  |
| PLU1 | The Step-Up | lip (0, 1542) | L 6, W 12, H 0.8, lip 20° | The profile climbs 5 m here. Speed falls from 72 to 60 km/h, then powder takes it to 40. Air 1.0 s into untracked snow |

### Zone 6. The Scrap Garden (pz 1620 to 1829)

The rail garden is today's whole park, moved. Add 1,634 to every pz and subtract 419.58 from every base height; px is unchanged. Its speed rule is today's rule (section 6), so every tested behaviour stays.

| Today's feature | What happens |
| --- | --- |
| K0 to K6, L1 to L4, W1, W2, W5, F1, SP, Q1, Q2 | Kept, pz + 1,634 |
| D1, D2, D3, D5, S1, B1 to B6, H1 | Kept, pz + 1,634 |
| R1 to R9, P1 to P4 | Kept, pz + 1,634 |
| S0, the start pad | Becomes the Garden deck (pz 1,620 to 1,634), flat. The spawn moves to the summit |
| The container wall behind the start (`WALL_START`) | Removed, because riders now arrive through it. Two upright containers at (-32, 1616) and (32, 1616) make a gate |
| BM, the bottom berm | Removed. The ground rolls over The Edge into The Plunge instead |
| T1, T2, the tow ropes | Kept as Garden lap tows, shortened: gate (∓50, 1826), then (∓57, 1822), (∓57, 1646), (∓40, 1628), release at (∓22, 1626). 9 s. `TOW_RELEASE_AIM` becomes (0, 1655) |
| `BERM_GUIDE_Z` | Removed. An idle rider is no longer steered to a tow; it rides on to the finale |
| Billboard, canopy, flags | The billboard moves to the summit at (20, -40). The canopy and flags stay at the Garden gate |
| Cranes C1 and C2, the left container wall, the car wall, floodlights | Kept, pz + 1,634 |
| `TREES`, `TALL_TREES` | Kept, pz + 1,634, and joined by the forest (section 7) |
| The 12 tag spots, the 14 graffiti pieces | Kept. Two tag spots move from the removed wall to BTD4 |
| The nine respawn points | Kept, pz + 1,634 |
| Lines `centre`, `left`, `right` | Kept as `gardenCentre`, `gardenLeft`, `gardenRight`, without their last point (the berm) |
| Six named gaps, eight spots | Kept |

### Zone 7. The Last Send (pz 1829 to 2339)

The finale giant jump. Every line ends here. The edges close to a 52 m funnel between container stacks, the ground drops at 33° for 150 m, and the rider arrives at about 120 km/h.

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| LSK0 | The Edge | lip (0, 1845) | L 5, W 30, H 0.3, lip 2° | The roll-over. A small air, and the ramp is in view the whole way down |
| - | The Plunge | pz 1845 to 1995 | 33°, `fast` surface | 50 to 120 km/h in 6 s. Floodlight towers and net fences start at pz 1960 |
| LSK1 | The Last Send | lip (0, 2065) | L 30, W 16, H 8.0, lip 30°, deck 34 with knuckle 2.5, v 31 | The ramp takes the speed to about 104 km/h at the lip. Air 3.8 s, 110 m, apex 9 m above the lip. Lands near pz 2175 on a 130 m landing at 27°. Sweet-spot lines painted at pz 2165 and 2185. Named gap THE LAST SEND |
| - | The Scrap Row | on the deck, pz 2068 to 2096 | - | Eight stacks of crushed cars and a bus, 3 m high, under the flight path. Scenery, with solid tops so a rider who lands short rides over them |
| RO15, RO16 | Out-run rollers | (-10, 2255) and (12, 2270) | H 1.0 |  |
| FIN | Finish arch | pz 2289, px -12 to 12 | scaffold, 8 m high | The run ends here. The run card shows (section 5) |
| LG1, LG2 | Lift gates | (-30, 2325) and (30, 2325) | 5 m catch radius | Ride into either to take the lift. An idle rider is steered to the nearer one from pz 2289 |

How wide the giant jump's landing is: at 15% under the design speed the rider lands near pz 2158, and at 15% over near pz 2192. The 27° landing runs from pz 2099 to 2229, so both are inside it. A rider who somehow arrives at half speed lands on the deck and rides off its end.

### Scenery that is never ridden

| Zone | Scenery |
| --- | --- |
| The Mast | A 30 m lattice radio mast with a red lamp at (-18, -44), the lift top station (a container on legs) at (22, -24), the billboard, a cloud sea below the rear slope |
| Big Face | An excavator, site cabins, power poles with a cable, dump trucks on the haul road, site huts, a pump shed, crane C4 on the Flume wall at (-100, 340) |
| Blocktown | The lintel over The Gate, a snowcat, six unfinished concrete frames (columns and slabs, no walls) along both spurs between pz 560 and 760 |
| Crane Yard | Tower cranes C3 (-140, 545) and C5 (-150, 660) with hanging concrete shapes, containers, the winch hut, the glass pavilion |
| The Courts | Chain-link fences, floodlight masts at the four court corners, a drained pool shape and three painted slide tubes on the right flank at pz 600 to 700 (far scenery) |
| The Trough | Flags on both decks, net fences, a rock outcrop behind the right wall at pz 1040 |
| Proving Line | Net fences 44 m apart along the Kings, floodlight scaffold towers at each King's lip, feather flags, a warning sign at pz 1500 |
| The Last Send | Container stacks three high on both sides of the Plunge, four floodlight towers at the lip, feather flags, canopy tents and a crane at the plaza, a tyre wall on the stop berm |
| Everywhere | The skip-lift cable and its 14 pylons along the right flank from (30, 2325) to (22, -24) |

### Named gaps, added to `GAPS`

| ID | From, over or to | Points |
| --- | --- | --- |
| CABIN FEVER | BFS2, landing past pz 330 | 1,500 |
| HAUL ROAD | BFS3, landing past pz 416 | 1,500 |
| ROOF GAP | BTK2, landing on BTD5 | 800 |
| BLOCK HOP | BTK4 over BTD7 | 500 |
| SUMP JUMP | YDK3, landing past pz 768 | 600 |
| BUZZER BEATER | CTK6, landing past pz 684 | 600 |
| FENCE HOPPER | TRK1, landing past pz 1290 | 1,000 |
| TRIPLE CROWN | PLX1, PLX2 and PLX3 landed in one line | 3,000 |
| THE LAST SEND | LSK1, landing past pz 2099 | 5,000 |

### Respawn points and checkpoints

Respawn points (all face downhill, the stuck guard picks the nearest one behind the rider, as today): (0, -22), (0, 100), (-80, 130), (80, 130), (0, 170), (-115, 170), (115, 170), (0, 340), (-115, 340), (115, 340), (0, 500), (-115, 500), (115, 500), (0, 545), (-115, 575), (115, 575), (0, 650), (-115, 660), (115, 640), (0, 770), (-118, 790), (110, 770), (-30, 810), (-10, 905), (-85, 945), (40, 950), (0, 1050), (-85, 1150), (0, 1150), (-85, 1290), (0, 1262), (0, 1368), (0, 1480), (-60, 1505), (0, 1600), today's nine + 1,634, (0, 1835), (0, 2010), (0, 2240).

Checkpoints, the places the lift and the pause menu can put the rider: The Mast (0, -22), The Crossroads (0, 500), The Fork (-30, 810), Scrap Garden (0, 1626), The Edge (0, 1835).

## 4. Getting back to the top

A lift called the Skip Line carries the rider from the finish to the summit in 7 seconds, and a tap skips it. Its cabins are yellow rubbish skips hanging from a cable, which keeps it in the scrapyard theme and unlike any real resort lift.

| Part | Design |
| --- | --- |
| Getting on | Ride into either lift gate at (∓30, 2325). The rider hops into a waiting skip (`board_gate_hop`, then `board_idle`). An idle rider is steered to the nearer gate, as the berm guide does today |
| The ride | Two shots. Shot 1, 3 s: the skip leaves the base station and climbs at 12 m/s, camera 9 m behind and 4 m above, looking up the Plunge. A 0.4 s white wipe. Shot 2, 3.5 s: the skip arrives over the last 40 m of cable to the top station, with the whole mountain behind it, and tips the rider onto the summit pad at (0, -22) |
| During the ride | The run card is on screen (section 5). The summit's snow tiles and shadow maps are built behind the wipe, so the top is ready when shot 2 starts |
| Skipping | Any tap after the first 0.5 s cuts to the wipe and the summit. The whole return then takes about 1 s |
| Where it drops you | The summit by default. The run card has one chip per unlocked checkpoint (The Mast, The Crossroads, The Fork, Scrap Garden, The Edge); tapping a chip sends the skip there instead. A checkpoint unlocks the first time the rider passes it. The same list is in the pause menu as DROP IN |
| Simulation | A new GRIND kind, `lift`, beside `rail` and `tow`: position follows the scripted cable path, no input except tap, `r.speed` is held at 12. It emits `lift` events with phases `on`, `wipe` and `off`. Tests run it with the two shots shortened to zero |
| What you see from the park | The cable, 14 lattice pylons and about 20 skips moving at 5 m/s along the right flank all day. One instanced mesh, one draw call |
| Sound | The tow motor sound, pitched down, with a clank at each pylon |

Two smaller returns stay inside zones. The Garden's two tow ropes lap the Scrap Garden in 9 s, and The Winch in the Crane Yard pulls the rider 24 m. Both use today's tow code with a per-tow speed and release speed.

Why not a real-time ride: the cable is 2.4 km long, which would take two minutes at a believable speed. A flight up the whole mountain at 170 m/s would need every tile on the way to be streamed for a view nobody controls. If you want the flight anyway, it is open question 4 in section 9.

## 5. Run structure

A run is one descent from wherever the rider dropped in to the finish arch. There is still no timer and no fail; the run only adds a total, zone names and a card at the bottom.

### Zones shown on screen

`ZONES` in `layout/mountain.js` is a list of rectangles with a name. Entering one shows its name for 1.5 s in the HUD's spray lettering, top centre, and never twice within 20 s.

| Zone name | px | pz |
| --- | --- | --- |
| WINDLIP RIDGE | all | -30 to 150 |
| THREE SISTERS | -58 to 58 | 150 to 480 |
| THE FLUME | under -58 | 150 to 480 |
| BACKCOUNTRY | over 58 | 150 to 480 |
| THE CROSSROADS | all | 480 to 530 |
| BLOCKTOWN | -58 to 58 | 530 to 790 |
| CRANE YARD | under -58 | 530 to 790 |
| THE COURTS | over 58 | 530 to 790 |
| THE FORK | all | 790 to 900 |
| THE TROUGH | under -35 | 900 to 1296 |
| THE LUGE | under -35 | 1296 to 1620 |
| PROVING LINE | over -35 | 900 to 1620 |
| SCRAP GARDEN | all | 1620 to 1829 |
| THE LAST SEND | all | 1829 to 2339 |

### Scoring across zones

- **Lines.** Unchanged: a line stays open for 2.0 s of plain riding after the last trick, then banks. Zone borders do not close a line, so a line can run from Sister Three's landing into Blocktown if the rider keeps tricking.
- **Flow.** Unchanged, and it carries across zones and through the lift. In FLOW the speed floor rises by 2 m/s and drag falls by 15% (section 6).
- **Run total.** The sum of every line banked since the drop-in, shown small under the line score. It resets when the rider leaves the lift.
- **Big air.** New: 400 points per second of air beyond the first 1.0 s, added to that air's tricks before the landing grade. A no-trick flight off The Last Send is worth 1,100.
- **Wall ride.** Scores as a rail (100 on, 300 per second) under the name WALL RIDE.
- **Top to bottom.** 2,000 points on the run card for a run that started at The Mast and reached the finish with no respawn and no drop-in.
- **The run card.** Shown from the finish arch until the rider leaves the lift: run total, best line of the run, zones ridden (as a row of small marks), named gaps hit, new spots, and the checkpoint chips. It is the only new screen.
- **Save.** `junkyard-jam-save-v2` adds best run total, best time top to bottom (recorded, never shown as a countdown), unlocked checkpoints and the new spots. A v1 save is read once and carried over.

### Spots

The eight current spots stay (they are all in the Scrap Garden). Twelve are added:

- [ ] Ride top to bottom without the lift's help: The Mast to the finish in one run
- [ ] Land all Three Sisters in one line
- [ ] Wall-ride The Gate and The Big Lean in one run
- [ ] Land on the Longhouse roof and grind its edge
- [ ] Pass under The Plumb and bonk it
- [ ] Ride through The Shell and out over its wall
- [ ] Slide the Net rail and clear the Buzzer Beater
- [ ] Go over the lip of The Backstop
- [ ] Five hits in The Trough in one line
- [ ] Take the TRIPLE CROWN
- [ ] Spin 1080 or more off The Last Send
- [ ] Bank a run of 100,000

### Respawn and the stuck guard

- The stuck guard is unchanged (under 2 m/s for 1 s, an invalid position, or under the ground) and uses the respawn list in section 3. The valid-position test uses `limitsAt(pz)`.
- New: a rider who has been below 4 m/s for 2.5 s without being stuck gets a 3 m/s² push along the nearest line until it is back at the speed floor. This covers a rider who stops against a counter-slope such as The Step-Up or BTB2.
- RESTART in the pause menu goes to the last checkpoint passed. DROP IN lists the unlocked checkpoints.

### Autopilot lines

`LINES` gains the lines below. Each is a list of `[px, pz]`; the autopilot already adds the lead-in and the far end of any rail whose first point a line passes. `tail` is `[0, 1845], [0, 2065], [0, 2250], [26, 2310], [30, 2325]`. The three Garden lines are today's lines with pz + 1,634.

```
main:    [0,-22] [0,76] [0,126] [0,212] [0,298] [0,396] [0,505] [0,559] [0,573] [7.5,590] [7,613] [4,650]
         [6,678] [6,694] [0,722] [0,730] [0,759] [0,777] [-28.5,780] [-30,826] [-30,866] [-22,892]
         [-4.5,927] [-4.5,944] [8,955] [8,978] [14,998] [14,1028] [4,1056] [0,1082] [0,1182] [0,1288]
         [0,1394] [0,1500] [0,1542] [0,1620] + gardenCentre + tail
yard:    [0,-22] [-6,30] [-60,95] [-105,150] [-115,180] [-115,196] [-115,290] [-113,350] [-115,398]
         [-115,500] [-115,548] [-115,622] [-115,642] [-115,652] [-115,676] [-110.5,678] [-110.5,694]
         [-112,722] [-122,742] [-128,754] [-128,763.5] [-118,800] [-100,880] [-85,950] [-85,1110]
         [-86,1166] [-84.5,1184] [-85,1250] [-85,1310] [-100,1335] [-78,1370] [-98,1405] [-85,1440]
         [-62,1500] [-58,1530] [-36,1605] + gardenLeft + tail
courts:  [0,-22] [6,30] [60,95] [105,150] [115,205] [115,298] [115,396] [115,500] [115,560] [115,596]
         [115,610] [115,616] [115,676] [120,696] [140,712] [147,725] [122,762] [80,845] [55,858] [57,872]
         [45,905] [36,1000] [34,1040] [40,1062] [40,1074] [26,1140] [24,1182] [24,1288] [24,1394]
         [20,1490] [8,1542] [8,1615] + gardenRight + tail
forkLeft: main as far as [-30,826], then [-34,866] [-52,880] [-85,950], then yard from [-85,1110]
blockLeft:  main as far as [0,505], then [-16,566] [-28,600] [-28,612] [-20,706] [-10,770] [-30,826], then main
blockRight: main as far as [0,505], then [28,640] [28,655] [30,705] [30,740] [0,777], then main
provingLeft:   main as far as [8,978], then [-14,1005] [-14,1030] [0,1082], then main
provingMiddle: main as far as [8,978], then [0,1012] [0,1034] [0,1082], then main
```

- **Pipe.** Inside The Trough the autopilot returns steer 0 and lets the idle weave ride the pipe.
- **Title ride.** The title screen's orbit follows the autopilot down `main`, then `yard`, then `courts`.
- **An idle player** is the same as today plus the line guide (section 6): with the finger off the screen, the rider follows whichever line it is nearest to, so doing nothing still gives a full run.

## 6. Movement and physics

Speed changes from "always close to 43 km/h" to "the hill decides": gravity builds it, drag caps it, flats and powder drain it, and a floor of 40 km/h keeps the rider moving. The rider is still a point with a heading and a speed, with the same three states.

### Why the current rule cannot stay

Today `ds/dt = (12 - s) × 0.9 + 9 × sin(slope)`. The first term pulls so hard toward 12 m/s that a 30° face only reaches 17 m/s. A mountain needs 14 to 34 m/s. The rule is kept only inside the Scrap Garden, where every feature was tuned for it.

### The new speed rule (RIDE)

```
ds/dt = G × sin(slope) - F - D × s² - SCRUB × |steer| × s
        + KUP × max(0, FLOOR - s)
        + GOV × (v - s)            only inside a kicker's run-in
```

| Constant | Old | New | Reasoning |
| --- | --- | --- | --- |
| `RIDE.SLOPE_ACCEL` (G) | 9 | 9 | Unchanged |
| `RIDE.FRICTION` (F) | none | 0.5 m/s² | With D it sets the speed each slope settles at |
| `RIDE.DRAG` (D) | none | 0.0042 per m | Settles at 18 m/s on 12°, 26 m/s on 24°, 31 m/s on 30° |
| `RIDE.CRUISE` | 12 | renamed `RIDE.FLOOR`, 11 | The speed the rider is pushed back up to. Below it the push is `KUP × (FLOOR - s)` |
| `RIDE.RELAX` | 0.9, both ways | renamed `RIDE.KUP`, 0.9, upward only | Nothing pulls speed down toward the floor any more; friction and drag do it slowly, which is the drain on flats |
| `RIDE.SCRUB` | none | 0.04 per m | Carving costs a little speed: 1 m/s² at full steer and 25 m/s. Gives the player a brake |
| `RIDE.GOV` | none | 1.5 per s | Run-in governor, see below |
| `RIDE.SPEED_MAX` | 26 | 36 | 130 km/h. The Plunge peaks at 34 |
| `RIDE.SPEED_MIN`, `SPEED_FLOOR_KMH` | 6, 22 | 6, 22 | Unchanged |
| Surface `powder` | none | F 1.5, D × 2 | Takes 85 km/h down to 40 in 50 m. Used at The Crossroads and after The Step-Up |
| Surface `fast` | none | D × 0.35 | The Plunge only, so 150 m is enough to reach 120 km/h |
| FLOW | cruise + 2 | floor + 2, D × 0.85 | The same idea under the new rule |
| Garden rule | - | Inside px -66 to 66, pz 1620 to 1829: today's formula, exactly | Keeps all tuned gaps and lines |

**The run-in governor.** For every kicker with a `v`, a zone covers its width plus 2 m each side, from 25 m before the run-up starts to the lip (40 m for LSK1). Inside it the extra term `1.5 × (v - s)` eases the speed to the design speed. This is today's cruise rule, used only where it matters. It is why no jump can be overshot or come up short, whatever line, carve, FLOW or pop came before. It is invisible: the rider feels a fast run-in, never a brake.

**What it gives on the main line** (simulated, no input):

| Place | Speed (km/h) | Place | Speed (km/h) |
| --- | --- | --- | --- |
| Summit pad | 40 | Proving Line rails | 55 |
| Windlip lip | 53 | Run-in after the Big Fin | 85 |
| Sister One, Two, Three lips | 79, 82, 81 | King lips | 81 |
| Between the Sisters | 86 to 90 | After The Step-Up, in powder | 35 to 47 |
| Leaving The Crossroads | 37 | Scrap Garden | 46 to 48 |
| Blocktown benches | 40 to 46 | Foot of The Plunge | 121 |
| Roof kicker | 51 | Last Send lip | 104 |
| Fork Table lip | 62 | Finish arch | 60 |

### Steering and staying on the hill

| Constant | Old | New | Reasoning |
| --- | --- | --- | --- |
| `RIDE.TURN_SCALE_MIN` | 0.6 | 0.35 | Turn rate is `2.4 × clamp(12 / s, 0.35, 1.3)`. At 30 m/s the old floor gave a turn the camera could not follow |
| `RIDE.FALL_TURN` | none | 0.6 | New: the heading drifts toward the fall line at `0.6 × 9 × sin(side slope) / s` rad/s. Banks, gully walls and the hip now steer the rider a little, which is what makes The Luge and The Fork work. Zero inside the Garden |
| `RIDE.GUIDE_RATE` | none | 0.35 rad/s | New: when steer is under 0.15 and no feature magnet is acting, ease the heading toward a point 1.2 s ahead on the nearest `LINES` polyline within 25 m. This is what carries an idle rider round the mountain's bends |
| `RIDE.MAGNET_RANGE` | 28 m | max(28, 2.0 s × s) | At 25 m/s, 28 m is one second away, too late to line up |
| `RIDE.POP_ZONE_LEN` | 3 m | max(3, 0.30 s × v) | The gold zone must last long enough to tap: 7.5 m on a King |
| `RIDE.LEAVE_GROUND_GAP` | 0.02 m | 0.001 m | Today the rider only leaves the snow at a sharp edge, because 2 cm per step needs the ground to fall away at 576 m/s². With 1 mm the rider flies off any roll-over that falls away faster than gravity (the cornice, The Edge, the Kings' decks). The glue rule still swallows tiny hops, and the Garden's rollovers stay glued at Garden speeds (checked: 6.6 m/s² against gravity 15) |
| Edge clamp, edge assist | `PARK.PX_LIMIT` | `limitsAt(pz)` | The edges now move with pz |
| Slow push | none | 3 m/s² after 2.5 s under 4 m/s | Section 5 |

### AIR

| Constant | Old | New | Reasoning |
| --- | --- | --- | --- |
| `AIR.GRAVITY` | 15 | 15 | Unchanged. Long airs come from landings that fall away at 22 to 29°, as in the video, so small pops feel the same as today |
| `AIR.PREDICT_MAX` | 4 s | 6 s | The Last Send is 3.8 s; leave room for a perfect pop |
| `AIR.STEER_ACCEL` | 4 | 4 | Unchanged. 1.4 s of it moves the rider 4 m, enough to pick a side of The Fork |
| Quarter `up` | fixed 0.75 | `0.75 × q.up` (default 1) | The Trough uses 1.4 and a minimum of 8 m/s upward, for 1.1 to 1.3 s airs |
| Quarter `ret` | 1.2 m/s back | `'mirror'`: 0.85 × the speed across the pipe | So the rider crosses the flat bottom to the other wall |
| Pipe weave | none | In a `ret: 'mirror'` pipe with steer under 0.15, ease the heading at 0.9 rad/s toward 35° across the fall line, toward the wall the rider is moving to | The idle pipe ride |
| Landing speed | horizontal speed, with the sloppy cost | Unchanged |  |

### GRIND

| Constant | Old | New | Reasoning |
| --- | --- | --- | --- |
| `GRIND.SPEED_MAX` | 20 | 26 | Rails below the big jumps are entered faster |
| `GRIND.HOP_ON_RANGE` | 5 m | max(5, 0.4 s × s) | The same time to react at any speed |
| Rail `friction` | 0.3 | 0.3, or the rail's own value | New street rails (BT, YD, CT, PL codes) use 1.5, so a rail costs 10 to 15 km/h, as in the video |
| Tow speed | 26 for all | per tow: `speed`, `release` | Garden tows 26 and 16; The Winch 16 and 15 |
| `shape: 'wall'` | none | Lock window 0.9 m to the side | A wall ride is wide and forgiving. The rider model rolls 70° toward the wall |

### Tricks and scoring that grow with the air

| Constant | Old | New | Reasoning |
| --- | --- | --- | --- |
| `TRICK.SPIN_FLICK_MAX_HALVES` | 4 | 4, or 6 when the air left is over 2.4 s | A flick off a King gives a 1080 |
| `TRICK.SPIN_MAX_HALVES` | 8 | 8, or 12 when the air left is over 3.0 s | Holding off The Last Send reaches 2160 |
| Held flips | up to 2 | up to 4 | 0.55 s each fits in 3.8 s |
| `SCORE.BIG_AIR_PER_S` | none | 400 per s beyond 1.0 s | Section 5 |
| `SCORE.MULT_MAX` | 8 | 8 | Unchanged |

### Camera

| Constant | Old | New | Reasoning |
| --- | --- | --- | --- |
| Ride distance | 5.2 m | 5.2 + 0.12 × max(0, s - 12), at most 7.8 | Pull back with speed |
| Air distance and height | 6.8 m, 3.1 m | plus 2.0 m and 1.2 m per second of predicted air beyond 1.0 s, at most 11.2 and 5.7 | A big-air camera that shows the landing |
| `AIR.toLanding` | 0.35 | 0.35, rising to 0.5 for airs over 2 s |  |
| `FOV_SPEED_TO`, `FOV_SPEED_ADD` | 22 m/s, 8° | 32 m/s, 12° | Speed feel on the faces |
| `NEAR`, `FAR` | 0.1, 2600 | 0.3, 5000 | The summit sees the finish 2.4 km away. A nearer near plane would make far tiles flicker |
| Title orbit | 40 m, 18 m | Unchanged | It follows the autopilot down the mountain |

Everything else in the current plan's movement, gesture, trick and scoring tables is unchanged.

## 7. Rendering and performance

The budgets do not change: 250,000 triangles, 120 draw calls, 60 fps on an iPhone 13 class phone, pixel ratio at most 1.5, 8 MB download. The mountain is 17 times the area of today's park, so nothing may be built, drawn or shadowed for the whole mountain at once. Everything below is still made in code at run time; the download grows by about 0.2 MB of JavaScript.

### What limits today's build

| Today | Why it cannot scale | Replacement |
| --- | --- | --- |
| One snow mesh for the park, 57,000 triangles, built at load | The mountain at the same density is about 900,000 triangles and 10 million height samples | Tiles at three levels of detail, built around the rider a few milliseconds per frame |
| `groundAt` loops over every feature | 150 features, called thousands of times a second | Features sorted into 16 m bins along pz |
| One 3072 px shadow map over 188 by 260 m, rendered once | The same sharpness over the mountain would need a 40,000 px map | Two moving shadow maps, re-rendered only when the rider has moved on |
| One 2048 by 1024 track map over the park | Would be 1.2 m per pixel over the mountain | A 256 m window that scrolls with the rider |
| 105 trees, all drawn | The flanks need about 2,400 | Three tree levels, instanced per block |
| Props merged into 4 regions | 11 zones, most of them far away | Per-zone meshes with a far version and no outline beyond 120 m |

### Simulation cost

- **Bins.** `terrain.js` builds, once, an array of bins 16 m deep along pz. Each bin lists the shapes, terraform shapes, boxes and rails whose footprint (plus 2 m) touches it. `shapesAt`, `terraformAt`, `solidTopAt` and `railsNear` look only in the bin of the point. Target: `groundAt` under 1.5 µs in Node on the build machine, checked by a test.
- **Feature distance field.** Today's 1 m grid becomes a 2 m grid over px -180 to 180, pz -36 to 2,368 (217,000 cells), filled through the bins. Target under 150 ms at load.
- **Predictor.** 6 s at 1/60 s is 360 ground samples per prediction, four times a second while airborne. No change needed once bins exist.

### Snow: a three-level tile tree

The drawn terrain covers px -448 to 448 and pz -512 to 3,584, cut into 256 m blocks (4 across, 16 down). Each block is drawn at one of three levels, chosen every frame from the distance between the camera and the block's nearest point:

| Level | Piece | Grid | Used when | Built | Triangles per piece |
| --- | --- | --- | --- | --- | --- |
| 2 | 256 m block | 16 m | over 520 m away, and everything outside the rideable area | All at load, about 60 ms | 512 |
| 1 | 128 m block (4 per level-2 block) | 4 m, split to 2 m within 6 m of a feature | 150 to 520 m | All rideable ones at load (about 60), time-sliced behind the title | 1,500 to 3,000 |
| 0 | 64 m tile (4 per level-1 block) | today's builder: 1 m, split to 0.5 m on shapes, merged to 2 m and 4 m on smooth snow | under 150 m | Streamed, see below | 4,000 to 9,000 |

- **Switching.** A parent is replaced by its four children only when all four are built, with 20 m of hysteresis, so nothing pops in and out.
- **Seams.** Every piece has a skirt: its border vertices repeated 1.5 m lower. Skirts hide the cracks between levels without any stitching code. Inside a level-0 tile today's crack-free rules stay.
- **Streaming level 0.** A queue holds the tiles within 170 m of the rider, ordered by distance along the direction of travel. A generator builds the first one and yields after every 400 height samples; the frame loop gives it 3 ms a frame (5 ms while the frame time is under 12 ms). Built tiles stay in a cache of 40, least recently used out first.
- **Making a tile cheap.** Today each vertex costs about 16 height samples (position, normal, ambient occlusion). The tile builder instead samples one 67 by 67 height grid, takes normals from grid differences, samples 0.5 m points only in cells within 4.7 m of a feature, and computes ambient occlusion only within 6 m of a prop. Target: at most 12,000 samples and 25 ms of work per tile on the build machine, which is about 75 ms on the phone, spread over about 25 frames.
- **Never ahead of the mesh.** At 34 m/s the rider crosses a tile in 1.9 s and needs about three new tiles per row. If a level-0 tile is not ready the rider rides on the level-1 block, which is the same height function at 2 to 4 m spacing. The simulation never waits for the renderer.
- **Spawn, respawn and the lift.** The tiles within 100 m of the arrival point are built behind the white wipe before it clears.
- **Vertex data.** Position, normal, groom and ambient occlusion as today, plus `surface` (0 groomed, 1 powder) so one material draws both.

### Shadows: two moving maps instead of one fixed map

| Map | Size (phone) | Covers | Texel | Re-rendered | Casters |
| --- | --- | --- | --- | --- | --- |
| Near | 2048 | 220 by 220 m, centred 60 m ahead of the rider | 11 cm | When the rider is more than 50 m from the last centre: about every 2 to 4 s | Props, trees and level-0 snow inside the box |
| Far | 1024 | 900 by 900 m, centred 250 m ahead | 88 cm | When the rider is more than 150 m from the last centre | Far props, tree cards, level-1 snow |

- Both are the same one-shot depth render that `shadows.js` does today, called again with a new box. Nothing is rendered per frame.
- Centres snap to whole texels so a re-render gives the same shadow edges.
- The snow and prop shaders sample the near map inside its box, blend to the far map over the outer 15%, and to no shadow beyond the far box.
- A re-render costs one frame of about 4 ms. It is never done in the same frame as a tile upload.
- Tiers: high 4096 and 2048, medium 2048 and 1024, low 1024 near only.
- The live rider shadow is unchanged.

### Tracks

The track map becomes a 2048 by 2048 window of 256 by 256 m (12.5 cm per pixel) addressed with wrap-around: `uv = fract(world.xz / 256)`. When the rider crosses a 32 m line, the strip of the map that now refers to new ground is cleared with a scissored clear. Tracks therefore last while the rider is within about 110 m of them and are gone by the next run. Inside the Scrap Garden that is the whole zone, so lapping it on the tow ropes still shows old tracks.

### Trees, flanks and the far view

- **Forest.** About 2,400 trees from a seeded scatter: dense on both flanks from the edge to 120 m outside it, on the four spurs and the divider, thin on the powder of the ridge, and never within 6 m of a line or a feature. Tall bare birches and tall firs stand on the sun side of the benches and the Proving Line, where their shadows fall across the run.
- **Three levels.** Today's full tree under 45 m; today's low tree from 45 to 220 m; beyond that a 2-triangle card that always faces the camera. Instances are grouped per 256 m block and culled per block. Target in view: 40 full, 350 low, 1,600 cards, about 20,000 triangles in 6 draw calls.
- **Fog.** `FOG_DENSITY` goes from 0.0022 to 0.0014, so the finish is still faintly visible from the summit (8% at 1.8 km) and the next zone is clear.
- **Sky.** The dome, sun, clouds and both mountain rings follow the camera. The rings move out to 2,500 m and 4,000 m. A flat cloud sea of 12 billboards sits 120 m below the summit behind the mast.
- **The valley.** The level-2 blocks below the finish are flat, with six hazy silhouettes (chimneys, a crane row, a gantry) on billboards.

### Props

- **Per-zone meshes.** One merged mesh and one ink hull per zone, as the four regions are today, with a bounding box for culling. The hull is drawn only when the zone's box is within 120 m.
- **Far version.** Each zone also has a far mesh: plain boxes and cylinders for its large masses in the same vertex colours, at most 2,000 triangles. It is drawn instead of the full mesh beyond 400 m.
- **Rails and small props** are part of their zone's mesh. Things that move (flags, hanging blocks, skips, tow ropes) keep the `move` attribute and stay in the zone mesh.
- **Graffiti and tags** stay on the one 2048 px atlas. The new pieces replace unused space; no second atlas.

### Budgets

Per frame, worst case (the Fork, looking down the mountain):

| Part | Triangles | Draw calls |
| --- | --- | --- |
| Snow, levels 0, 1 and 2 | 110,000 | 30 |
| Props, hulls, decals, lift | 55,000 | 32 |
| Trees | 20,000 | 6 |
| Rider (toon, hull, shadow) | 38,000 | 3 |
| Sky, clouds, rings, effects | 8,000 | 18 |
| **Total** | **231,000** | **89** |

Per zone, for the builder:

| Zone | New features | Full prop mesh with hull (triangles) | Far mesh (triangles) |
| --- | --- | --- | --- |
| The Mast and ridge | 4 | 9,000 | 600 |
| Big Face, all three corridors | 10 | 14,000 | 1,000 |
| Blocktown | 26 | 26,000 | 2,000 |
| Crane Yard | 16 | 24,000 | 2,000 |
| The Courts | 15 | 18,000 | 1,500 |
| The Fork | 6 | 3,000 | 300 |
| The Trough and The Luge | 9 | 8,000 | 800 |
| Proving Line | 22 | 16,000 | 1,500 |
| Scrap Garden | 0 new, 40 kept | today's meshes, at most 45,000 | 2,000 |
| The Last Send | 6 | 20,000 | 2,000 |

Other limits:

| Budget | Limit |
| --- | --- |
| Geometry memory | 40 MB (40 level-0 tiles at about 0.25 MB, all level-1 and level-2 blocks, props, trees) |
| Texture memory | 70 MB (near shadow 16, far shadow 4, track map 16, graffiti atlas 16, the rest 18) |
| Load to title | 3 s on the phone: bins and field 0.3 s, level 2 0.2 s, props 1 s, level 1 behind the title |
| Main-thread work for streaming | 3 ms a frame, 5 ms when there is room |
| Simulation | under 2 ms per rendered frame at 120 steps a second |
| Download | 8 MB, expected 2 MB |

### How it is measured

- **`tools/perf.mjs`** is extended to ride `main`, `yard` and `courts` on the autopilot with 4x CPU slowdown and to report, per zone: p50 and p95 frame time, the longest frame, draw calls, triangles, tiles built, the longest tile build, and shadow re-renders. It fails if any zone breaks a budget.
- **`tools/tri-breakdown.mjs`** reports triangles per zone mesh against the table above.
- **`?perf=1`** shows a small overlay on the device: frame time p50 and p95 over the last 5 s, draw calls, triangles, tiles queued, render scale. **`?perf=1&auto=main`** rides the main line on the autopilot and ends on a results card (per-zone p95 and the worst frame) that can be screenshotted and sent back.
- **On the real phone**, three numbers decide whether it passes: p95 frame time under 20 ms in every zone, no frame over 50 ms after the title, and the render scale staying at 1.0 for a whole main-line run on the medium tier.
- **If the phone misses.** In order: lower the level-0 radius from 150 to 110 m, drop the far shadow map on medium, halve the low-tree range, cut the hull range to 80 m. Each is one constant in `QUALITY`.

## 8. Build order

Ten steps. Each ends with the whole test suite green and the game playable. All paths are under `prototypes/junkyard/`. Start from the branch as the current step-12 work leaves it; rebase onto it first and re-run today's tests before step 1.

Rules for every step:

- Nothing outside `prototypes/junkyard/` changes. The last check of every step is `git diff --stat main -- . ':!prototypes/junkyard'` printing nothing.
- Every number comes from sections 2 to 7 of this plan. If a number has to change to make a test pass, change it in `config.js` or the layout file and note the old and new value in `docs-plan/V2-CHANGES.md`.
- No name, logo, tag, character or texture from any other game. Names are the ones in this plan.

| Step | Files | Build | Done when |
| --- | --- | --- | --- |
| 1. Mountain data and height function | New `src/park/layout/mountain.js` (lanes, lateral blend, limits, surfaces), `layout/garden.js` (today's data moved by pz +1634, y -419.58), `layout/index.js`; `src/park/layout.js` re-exports. Edit `terrain.js`, `footprints.js`, `zones.js`. New `tools/map.mjs`. | The three profile lanes and the lateral blend of section 2. `limitsAt(pz)`. Terraform shapes (ridge, gully, pad, bowl, roller). Shape options `rot`, `deck`, `side`, `bank`. 16 m bins. The 2 m feature distance field. `tools/map.mjs` writes a top-down PNG and a side-profile PNG of the height function. | New `tests/mountain.test.mjs` passes: height at every knot of section 2 within 5 cm; slope continuous everywhere outside listed edges; every Scrap Garden feature sits at its old position plus the offset, with the same local ground shape within 2 cm; `groundAt` under 1.5 µs average. The two PNGs match the diagrams in section 2. |
| 2. Physics v2 | `src/config.js`, `src/sim/rider.js`, `predict.js`, `autopilot.js`. | Every constant of section 6. The new speed rule with surfaces, the run-in governor, take-off gap 0.001, fall-line turn, line guide, limits from `limitsAt`, predictor at 6 s, the legacy speed rule inside the Scrap Garden. | New `tests/speed.test.mjs`: a rider with no input on the bare main lane (no features yet) reaches each checkpoint of the speed table in section 6 within 1.5 m/s and arrives at pz 2,339 in 120 to 150 s. Today's `ride`, `rails` and `acceptance` tests pass with the offset applied, including every named gap in the Scrap Garden at 20 of 20. |
| 3. Streaming snow | New `src/render/tiles.js`, `tilebuild.js`. Edit `snow.js` (material only), `shadows.js` (near map only), `sky.js`, `quality.js`, `main.js`, `tools/perf.mjs`. | The three-level tile tree, the time-sliced builder, skirts, the cache, pre-building behind wipes. Fog 0.0014, camera near 0.3 and far 5,000, sky following the camera. The near shadow map with re-render on move. The `?perf=1` overlay. | The summit-to-finish ride on bare snow never shows a hole or a missing tile in `tools/shots.mjs` frames taken every 2 s. `perf.mjs` at 4x CPU slowdown: no frame over 50 ms after the title, longest tile build slice under 6 ms, snow under 110,000 triangles everywhere. |
| 4. The main line, grey-boxed | New `layout/mast.js`, `bigface.js`, `blocktown.js`, `proving.js`, `lastsend.js`. Edit `solids.js`, `rails.js`, `autopilot.js`, `zones.js`, `src/ui/*` (zone banner, finish card), `src/game.js`. | Every main-line feature of section 3 as plain toon-shaded shapes with correct collision: cornice, Sisters, Blocktown centre, Kings, the Proving Line centre, the Plunge and Big Rig. The finish gate. A lift that is only a white wipe back to the summit. Autopilot line `main`. Zone banners. | `tests/lines.test.mjs`: the autopilot rides `main` with zero input 20 times; it finishes every time in 120 to 150 s, takes every listed jump, lands every landing inside its landing zone, is never respawned. A scripted approach hits each main-line rail. **Test link A is built and sent.** |
| 5. The far view | `src/render/shadows.js` (far map), `tracks.js`, `trees.js`, `sky.js`, `tiles.js`. | The far shadow map and the blend. The scrolling track window. 2,400 trees in three levels. Flank and valley blocks. Cloud sea and valley silhouettes. | From the summit the whole mountain is visible to the finish with trees and shadows. Trees under 20,000 triangles and 6 draw calls in every `perf.mjs` sample. Tracks appear under the rider everywhere and old tracks never show up in the wrong place after 10 minutes of riding. |
| 6. Side lines | New `layout/craneyard.js`, `courts.js`, `fork.js`, `trough.js`. Edit `rider.js` (quarter generalised to any side, pipe walls, wall rides as rails with `shape:'wall'`), `autopilot.js`. | Crane Yard, The Courts with the quarter-pipe redirect, The Fork, The Trough half pipe with the idle weave, The Luge, and the left and right options in Blocktown and the Proving Line. Autopilot lines `yard`, `courts`, `forkLeft`, `blockLeft`, `blockRight`, `provingLeft`, `provingMiddle`. | `lines.test.mjs` extended: each of the seven lines 20 of 20 with zero input, with its own time window from section 1. The reachability test: for each of the new features, one scripted approach (start point, heading, one gesture at most) ends with that feature in the run's feature list. |
| 7. Dressing | `src/render/props/*` (one file per zone), `graffiti.js`, `src/render/junk.js`. | The real props of each zone, inside the triangle budgets of section 7. Far meshes. Original graffiti, stencils and signs. Hull range 120 m. `tools/tri-breakdown.mjs`. | Every zone inside its row of the budget table. Worst frame of `perf.mjs` under 250,000 triangles and 120 draw calls. Screenshots of every zone reviewed against section 3; a name and art check finds nothing copied. |
| 8. Run structure and camera | `src/game.js`, `src/sim/score.js`, `src/sim/spots.js (new)`, `src/ui/save.js (new)`, `src/render/camera.js`, `src/sim/tricks.js`, `src/ui/*`. | Scoring and Flow across zones, the run card, checkpoints and DROP IN respawn, the spots list, the HUD zone strip, save format 2 with migration. The speed-scaled camera and the bigger-air trick scale of section 6. | `tests/run.test.mjs`: a main-line autopilot run produces a run card with every zone, a time and a score; respawn from every checkpoint lands riding; an old save loads. `camera.test.mjs` passes with the rider inside the frame at 34 m/s and at the top of the Big Rig air. |
| 9. Lift, sound, title | New `src/sim/lift.js`, `src/render/lift.js`. Edit `src/audio/sfx.js`, `src/ui/shell.js`. | The Skip Line lift of section 4: two shots, 7 s, skippable. Wind and speed sound layers scaled to the new speeds. The title orbit at the summit. | From the finish, one tap or no tap reaches the summit riding within 8 s, 50 of 50 times. Skipping at any moment works. Audio never clips at 34 m/s. |
| 10. Performance pass and acceptance | `tools/perf.mjs`, `tools/soak.mjs`, `tests/acceptance.test.mjs`, `quality.js`, `README.md`. | Fix whatever the measurements show, using the fallbacks of section 7 in order. Update the README controls and map. | Everything in the acceptance list below. **Test link B is built and sent.** |

### The two phone tests

- **Test link A, after step 4.** Grey shapes on real terrain, with the main line complete from the summit to the finish and a wipe back to the top. Three questions for the owner: is the run long enough, are the speeds and airs right, does the phone hold 60 fps with `?perf=1` showing. Steps 5 to 10 do not start until these are answered, because every later step builds on the terrain and the speeds.
- **Test link B, after step 10.** The finished park. The owner rides all three lines, the lift and the Scrap Garden laps, and sends back the `?perf=1&auto=main` results card.

### Acceptance list

| Test | Passes when |
| --- | --- |
| Autopilot, zero input | `main`, `yard`, `courts`, `forkLeft`, `blockLeft`, `blockRight`, `provingLeft`, `provingMiddle` and today's Scrap Garden lines each finish 20 of 20, with no respawn and every listed feature taken |
| Run time | `main` with zero input takes 120 to 150 s; `yard` and `courts` inside their windows from section 1 |
| Run length | The `main` path length is 2,300 to 2,500 m |
| Named gaps | Every named gap in section 3 is cleared 20 of 20 by its scripted approach |
| Reachability | Every feature in the layout is recorded at least once by its scripted approach |
| Soak | `tools/soak.mjs`: 30 minutes of game time with random gestures from a fixed seed, 5 seeds. The rider is only ever in RIDE, AIR or GRIND, never below the ground, never outside the limits, never stopped for more than 2 s, and reaches the finish at least once every 4 minutes |
| Lift loop | 20 runs in a row with the lift between them; memory after run 20 within 10% of after run 2 |
| Budgets | `perf.mjs` on all three lines: under 250,000 triangles and 120 draw calls in every sample, p95 frame time under 16.7 ms at 4x slowdown on the build machine, no frame over 50 ms |
| Per-zone budgets | `tri-breakdown.mjs` inside the table of section 7 |
| Download | `tools/dist-check.mjs`: under 8 MB, no network request after load |
| Old behaviour | Every test that exists today still passes, with the Scrap Garden offset applied where positions are checked |
| Scope | `git diff --stat` against the base shows changes only under `prototypes/junkyard/` |
| Originality | A written check in the pull request: no name, logo, tag, character or texture taken from another game |
| On the phone | p95 frame time under 20 ms in every zone, no frame over 50 ms, render scale 1.0 for a whole main-line run |

## 9. Risks and open questions

### How sure this plan is

| Part | Confidence | Why |
| --- | --- | --- |
| The run is long enough | High | The length and drop are fixed by the height function. A one-dimensional simulation of the speed rule on the main lane gives 135 s; the real game will land within about 15 s of that. |
| Speeds zone by zone | Medium | The simulation follows the centre line only. Steering, landings and the governor will move the numbers by a few m/s. Step 2 has a test for it and test link A is where it is felt. |
| Jump distances and air times | Medium | Lip speeds come from the governor so they are predictable, but the landing slopes were sized by formula, not by the full game. Expect to move some landings by a few metres in step 4. |
| Sizes taken from the video | Low to medium | Distances and speeds in the video study are estimates from the on-screen speed read-out and frame counting. The types and order of features are certain; the metres are not. |
| 60 fps on the phone | Medium | The per-frame budget is the same as today and today's build holds it. The new risk is hitches from building tiles and re-rendering shadows, which cannot be measured without the phone. |
| The amount of work | Medium | About 110 new features, a new terrain renderer and a physics change. This is larger than everything built so far. |

### Risks

| Risk | What would show it | Recommendation |
| --- | --- | --- |
| Tile building stutters on the phone | `?perf=1` shows frames over 50 ms while riding fast | Keep run-time building, as planned. If test link A stutters, switch to height tiles baked at build time (16-bit, about 1.5 MB in the download) and keep everything else. The tile tree does not change. |
| The shadow re-render is visible | A flicker or one slow frame every few seconds | Snap to texels and fade over 0.3 s, as planned. If still visible, render the new near map over two frames into a second target and swap. |
| The governor feels like an invisible hand | The rider visibly slows or speeds up before a lip | It acts only inside marked run-ins and at 1.5 per second, which is gentle. If felt, lower it to 1.0 and lengthen the run-ins by 10 m. Do not remove it: without it the big jumps cannot be made safe for zero-input riding. |
| 120 km/h is too fast to read on a phone | The owner cannot react to forks, or the Proving Line feels like a blur | Keep the planned speeds for test link A. If too fast, lower `DRAG` reference speed so the top speed is 28 m/s (100 km/h); the run becomes about 150 s and every jump keeps working because lips are governed. |
| Two speed rules in one game | The Scrap Garden feels slower than the rest | Keep the old rule there for now: it is the only way to keep its 40 tuned features and gaps exactly as tested. Re-tune the Garden to the new rule only after test link B, as its own task. |
| Take-off gap change affects old features | Small hops on rollers in the Scrap Garden | The old gap value stays in force inside the Garden together with the old speed rule. |
| Wall rides built as rails feel wrong | The rider snaps to walls or slides off oddly | Ship them as planned (it reuses tested code). If they feel wrong, cut them to the two best ones rather than writing a new state. |
| The idle weave in the half pipe looks robotic | A zero-input rider swings wall to wall like a pendulum | Add 15% random variation to each swing and stop the weave on any touch. If it still looks wrong, the zero-input line rides the pipe floor and only a steer starts wall hits. |
| Tracks no longer last all session | The owner misses seeing old lines from earlier runs | Accept. The Scrap Garden laps still keep their tracks, which is where it matters. |
| The build is large | Step 4 takes far longer than the earlier steps did | Hold test link A as the gate. If steps 1 to 4 were slow, build the short cut below instead of steps 6 to 10 in full. |
| Step-12 work is still changing the same files | Merge conflicts in `rider.js`, `layout.js`, `snow.js` | Do not start step 1 until that work is merged or parked. Step 1 moves the layout data, so starting it earlier doubles the work. |
| Depth precision with a 5,000 m far plane | Flicker where props touch the snow in the distance | Near plane 0.3 m as planned. If flicker appears, draw the sky and far rings in a separate pass and bring the far plane back to 2,600 m. |
| Something resembles the reference too closely | A zone reads as a copy rather than the same kind of thing | Layout, names, art, graffiti and signs are all new and listed in this plan. The originality check in step 7 and in acceptance is a written review with screenshots. |

### Decisions for the owner

| Question | Options | Recommendation |
| --- | --- | --- |
| 1. How long? | (a) The full mountain: 2.37 km, about 2 min 15 s on the main line. (b) A short cut: 1.3 km, about 75 s, with Blocktown, Kings and the Last Send on the main line and the Proving Line left out. | (a). The complaint was length, and (a) is longer than the runs in the video (1.0 to 1.5 km, 77 to 98 s). Choose (b) only to get something sooner; the terrain and renderer work is the same either way, and (b) can grow into (a). |
| 2. Top speed | (a) About 120 km/h on the Plunge, 70 to 95 km/h elsewhere. (b) Capped near 100 km/h. | (a), then decide on test link A. |
| 3. The lift | (a) A 7 s two-shot ride that can be skipped. (b) A full ride up over the park, 25 to 30 s, skippable. (c) No lift, a wipe only. | (a). (b) shows off the mountain but needs the whole park drawn from new angles; it can be added later. |
| 4. The old park | (a) Kept whole as the Scrap Garden near the bottom, with its tow ropes; every line passes through it. (b) Broken up and spread through the new zones. | (a). Nothing already tuned is lost, and it becomes the place to session. |
| 5. Names | The zone, line and feature names in this plan are placeholders that are original. | Change any of them freely; they are data. |
| 6. When to look | Test link A arrives after step 4. | Please ride it before the rest is built: it is the cheapest moment to change the length, the speeds or the size of the jumps. |
