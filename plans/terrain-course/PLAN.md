# Apex Drop: Terrain Course prototype (course 2) - implementation plan

Repo: `/home/user/apex-drop` (main). Build on a new branch `claude/project-thread-tfi3h6` with a draft PR off main.
This plan is decisive: where it gives a number, build that number. Numbers marked (measured) came from the real sim on main; numbers marked (calc) came from a design script that copies the game's speed model and the arc formula of section 6; numbers marked (target) are enforced by the generator's fit loop and by tests.

Contents: 1 Diagnosis. 2 Design rules. 2A Derivation from the game's physics. 3 Opening sequence. 4 Biomes. 5 Stunts (hoops, jump-overs). 6 Generation algorithm. 7 Tuning table. 8 Build order. 9 Tests and verification. 10 Risks and out of scope.

---

## 1. Diagnosis: why the first jump is janky

### 1.1 What happens today (measured, default flags, zero input unless stated)

| Item | Value | Where |
|---|---|---|
| Intro act used for lap 0, first biome | `INTRO_ACT = [['Calm',1.2],['Fork',2.4],['Rhythm',2.6],['Calm',4.2],['Build',4.5],['Chain',1.3]]` | `src/sim/planner.js:26`, chosen at `:287` |
| Fork position | `pFork` holds then calls `tripleFork(s + 20, ...)`: fork at s = 108 for every seed, lip at s = 125 | `planner.js:1170`, `:1572` |
| Fork kicker | legacy, not a designed jump: `length 17, lipHeight 4.0 (4.6 hero), launchVy 19.5 (21.5 hero, 40% chance)` | `planner.js:1589`, defaults at `:1544` |
| Rings lane | `lipHeight 2.8, launchVy 18.8`, rings at 9.2 to 11 m | `planner.js:1546-1551` |
| Launch | `feat.launchVy * veh.kickerMul * (isPerfect ? 1.2 : 1.0)`; board `kickerMul` 1.12 | `src/sim/game.js:1128-1131` |
| Start state | `s = 0, speed = 32` | `game.js:146-149` |
| Ground under it | flex hold at 12.1 to 12.2 degrees (14.0 with boss); 9.4 to 13.3 degrees over the first 520 m | planner flex solve |

Result, board at 47.5 m/s on the lip, 2.1 to 3.0 s into the run:

| Case | Air time | Distance | Apex over ground |
|---|---|---|---|
| Board, no pop | 1.52 to 1.65 s | 72 to 78 m | 11.8 to 14.0 m |
| Board, perfect pop | 1.72 to 1.88 s | 82 to 89 m | 14.2 to 17.0 m |
| Ski (66.4 m/s) | 1.43 to 1.78 s | 92 to 115 m | similar |
| Bike (40.6 m/s) | 1.38 to 1.72 s | 56 to 70 m | similar |
| Rings lane ("THERMAL LAUNCH") | 1.62 to 2.02 s | 95 to 133 m | higher |

The rider comes down at s = 197 to 212, on the same 12 degree ground, exactly where the Rhythm phrase's first rail starts (s = 213); one run landed directly on the rail.

### 1.2 Why it feels wrong

1. **The first feature outflies the biggest designed jump.** The designed tables (`JUMP_SIZES`) top out at XL = 1.50 s with a built landing. The fork kicker is a fixed launch speed with no landing, so its air time is whatever falls out: 1.5 to 1.9 s.
2. **Fixed launch speed ignores forward speed.** Distance is air time times speed, so the ski flies 115 m and the bike 56 m off the same ramp. Nothing can be placed on the landing.
3. **It lands on flat.** The descent meets a 12 degree slope at about 30 degrees of mismatch, so it reads as a drop from a height, not a jump.
4. **A 17 m ramp is 0.25 to 0.35 s long.** The rider is on it and off it before the camera or the player can read it.
5. **The slope is uniform.** There is no bench to make the kicker a small one and no face to earn a big one. With handling 1 (default), terrain has no effect on speed at all.
6. **It repeats.** The same fork appears once per lap in one ground biome.

The owner's hypothesis is confirmed with one correction: the slope is about 12 degrees, and the cause is the legacy fixed-speed kicker on a slope with no landing, at full cruise, 2 to 3 s in.

---

## 2. Design rules (numbers)

The research supplies the shapes: staircase terrain, features sized to a speed budget, every take-off checked to land in its zone, lanes that split in the open and merge in a funnel. Every number below is derived from this game (section 2A).

### 2.1 Terrain

| Rule | Value |
|---|---|
| R1 Piece grades, alpine | bench 6.5 deg, face 22 deg, landing pitch 28 deg |
| R1 canyon | bench 8.5 deg, face 25 deg, pitch 31 deg |
| R1 sunset | bench 9 deg, face 23 deg, pitch 30 deg |
| R1 all | launch deck and carry 13 deg (grade -0.23); biome edges blend over 30 m to `BOUNDARY_GRADE -0.26` (unchanged) |
| R2 Roll-over (bench to face, convex) | length = grade change / 0.006 per m (alpine), / 0.005 per m (canyon, sunset): 48 to 74 m |
| R3 Compression (face to bench, concave) | length = grade change / 0.012 per m: 10 to 26 m |
| R4 Capacity | a biome holds three flat levels (two benches and one launch deck) and three steep pieces (two faces and one pitch, plus an optional short face). Four levels do not fit. |
| R5 Exactness | each biome is exactly its length (840 m) and its `BIOME_DESIGN.drop`; bench and face length scales must solve inside 0.7 to 1.4 |
| R6 No stray launch | no crest launches a rider below 82 m/s (alpine) or 89 m/s (canyon, sunset); above that a low "speed air" of at most 1.2 s and 2.5 m is accepted |

### 2.2 Speed

| Rule | Value |
|---|---|
| R7 Terrain pace multiplier | `1 + clamp(1.2 * (-0.23 - grade), -0.16, +0.15)`; applies to cruise and to acceleration; player and bots; both handling versions |
| R8 Reference rider | home vehicle of the biome, cruising, no boost: alpine 52.3 m/s, canyon 64.5, sunset 63.7; plus 4.5 m/s per lap (lap capped at 2) |
| R9 Speed budget | the reference rider is simulated over the solved profile; every lip uses the simulated speed at that lip as `vRef` |

### 2.3 Jumps

| Rule | Value |
|---|---|
| R10 One arc per kicker | every course-2 kicker stores a spatial arc; in the air, gravity is scaled so any rider between 0.8 and 1.3 times `vRef` flies exactly that arc; slower or faster riders are carried at the clamp speed while airborne |
| R11 Classes (air time at `vRef`) | S 0.85 s, M 1.15 s, L 1.45 s, XL 1.75 s |
| R12 Real air time | class time times 0.77 to 1.25 for any vehicle, any speed, air v1 or v2 |
| R13 Peak height over ground | S 2.0 to 3.8 m, M 5.0 to 6.6 m, L 6.8 to 8.5 m, XL 9.0 to 12.0 m |
| R14 Time on the ramp | S 0.45 s, M 0.60 s (0.55 canyon, sunset), L 0.75 s (0.70 canyon), XL 0.85 s; ramp length = that time times `vRef` (20 to 54 m) |
| R15 Lip | lip height = launch slope times ramp length / 2, so the ramp's end slope equals the launch slope; lip angles come out at 7 to 14 degrees |
| R16 Landing | the landing is terrain: a roll-over, a face or the pitch. Descent angle minus ground angle at touchdown at most 16 degrees. Landing within 4 m of the target |
| R17 Where classes may go | S and M at the end of a bench, flying the roll-over; L and XL only on the launch deck after a face, landing on the pitch. L: one per alpine or canyon biome. XL: one per sunset biome, none elsewhere. No M or larger before s = 130 on lap 0. No L or XL before the first face. |
| R18 Small pops | rollers, side hits and pops are ballistic: launch speed at most 9.0 m/s, air at most 0.8 s with a perfect pop |
| R19 Removed in course 2 | the legacy fork, the fixed-speed "MEGA KICKER", the rings launcher, speed checks and lulls |

### 2.4 Lanes

| Rule | Value |
|---|---|
| R20 Default | two lines: a jump line and a jib line, at least 7 m apart centre to centre |
| R21 Decision apron | nothing new enters a line's corridor for 1.2 s times `vRef` before a kicker ramp or a split |
| R22 Split (alpine only) | three lanes at u = -8.6, 0, +8.6, features at most 5.4 m wide, side by side for 2.0 to 2.6 s of riding, on the longest bench, at most once per biome visit |
| R23 Funnel | fence, rock or net panels taper from 13.8 m half-width to a 7 m half-width throat over 0.8 s times `vRef` (never under 0.6 s); throat 0.4 s long; soft push inward, never a wipeout |
| R24 Landing keep-out | from 8 m before the target to 0.6 s times `vRef` after it, full width: no hazards, no rails starting, no kicker ramps |
| R25 Air choice | a second landing option beside the main one only when it is within 0.6 of the measured air reach (section 2A.5) |
| R26 Jib safety | rails, pads and crates never on a roll-over or compression; a rail ends at least 0.9 s times `vRef` before a roll-over |

---

## 2A. Derivation from Apex Drop's own physics

Sources: `src/sim/constants.js`, `src/sim/pace.js`, `src/sim/balance.js`, `src/sim/air.js`, `src/sim/game.js`, `src/sim/boss.js`.

### 2A.1 What the game gives us

- Gravity 31 m/s2 rising, 35.65 falling, plus an extra pull after 1.15 s of air (v1). Air v2 halves gravity near the apex for some launches.
- Speed is a target-speed model: cruise = (base top speed + lap tier bonus) x synergy x `cruiseMul`; acceleration 17 m/s2 (board) or 24 (ski, bike); drag 8.5 m/s2 on the ground when above target. Terrain has no effect unless handling 2 is on (then plus or minus 10%).
- Cruise on lap 1 (measured): alpine board 47.5 (57.6 with balance v2), ski 63.7 (54.0), bike 40.6; canyon bike 64.5, board 32.6 (35.5), ski 40.0; sunset ski 63.7, board 47.5 (48.0), bike 40.6. Run start 32 m/s.
- Trick rotation: board spin 510 deg/s, flip 460; ski 630 / 570; bike 450 / 470.
- A crest launches a rider when speed squared times curvature exceeds 40.3.
- The boss jump already flies an "arc-first" launch: constant gravity chosen so the rider lands on the mark (`solveBossLaunch`, `this.bossAir`, `game.js:2063-2066`, `:763`, `:2329`).

### 2A.2 Angles: from each biome's fixed average slope

The biome drop and length are fixed (`BIOME_DESIGN`), so the average slope is fixed: alpine 205 / 840 = 13.7 deg, canyon 252 / 840 = 16.7 deg, sunset 268.8 / 840 = 17.7 deg. A staircase must average to that. With transitions taking 25 to 33% of the length, the only bench and face pairs that leave benches long enough to ride (at least 1.8 s) are the ones in R1. A 20 degree face in sunset was tried and left 11% bench; 23 degrees gives 22% bench plus 15% deck. The video's 4 to 10 degree benches and 22 to 30 degree faces happen to bracket these, but the values are set by the drop.

Roll-over curvature: 0.006 per m gives a launch threshold of sqrt(40.3 / 0.006) = 82 m/s; 0.005 gives 89.8 m/s. Alpine face speed with Nitro is under 82 for the home vehicle; canyon and sunset need the gentler roll because cruise there is 74 m/s on a face. Checked with the game's v1 gravity: alpine at 86 m/s gives 1.00 s and 1.7 m of crest air, at 90 m/s 1.11 s and 2.5 m; canyon and sunset launch only at 90 m/s (0.9 to 1.07 s, 0.9 to 1.3 m).

### 2A.3 Terrain pace: speed on bench, deck and face per vehicle

Multiplier (R7): bench 6.5 deg 0.861, 8.5 deg 0.903, 9 deg 0.914; deck 13 deg 1.000; any face of 20 deg or more 1.150. Times to change speed: bench to face takes about 0.8 s (done by the end of the roll-over); face to bench takes 1.6 s (board) to 2.2 s (ski, bike) at 8.5 m/s2 of drag.

| Biome | Vehicle | Bench | Deck | Face |
|---|---|---|---|---|
| Alpine | reference | 45.0 | 52.3 | 60.1 |
| Alpine | board (live) | 40.9 | 47.5 | 54.6 |
| Alpine | board (balance v2) | 49.6 | 57.6 | 66.2 |
| Alpine | ski (live) | 54.8 | 63.7 | 73.3 |
| Alpine | bike | 35.0 | 40.6 | 46.7 |
| Canyon | bike (reference) | 58.2 | 64.5 | 74.2 |
| Canyon | board (live) | 29.4 | 32.6 | 37.5 |
| Canyon | ski | 36.1 | 40.0 | 46.0 |
| Sunset | ski (reference) | 58.2 | 63.7 | 73.3 |
| Sunset | board (live) | 43.4 | 47.5 | 54.6 |
| Sunset | bike | 37.1 | 40.6 | 46.7 |

### 2A.4 Kicker classes: from trick rates, then distance from speed

Class times are set so the board can finish a trick with 0.15 s to spare: a 360 takes 0.71 s (S 0.85), a 540 takes 1.06 s (M 1.15), a 720 takes 1.41 s (L 1.45), a double flip takes 1.57 s (XL 1.75).

Distance is time times the reference speed at the lip; it is the same for every vehicle. Air time for a vehicle is class time times `vRef` / its own speed, with that ratio clamped to 0.8 to 1.3.

| Jump (calc) | `vRef` | Distance | Ramp | Lip height | Lip angle | Launch vy | Peak | Landing mismatch |
|---|---|---|---|---|---|---|---|---|
| Alpine S, bench into roll-over | 45.0 | 38 m | 20 m | 1.38 m | 7.8 deg | 6.1 | 2.2 m | 9 deg |
| Alpine M, bench into roll-over | 45.0 | 52 m | 27 m | 3.35 m | 13.9 deg | 11.2 | 5.6 m | 14 deg |
| Alpine L, deck onto pitch | 52.3 | 76 m | 39 m | 4.52 m | 13.0 deg | 12.0 | 7.1 m | 10 deg |
| Canyon M, bench into roll-over | 58.3 to 63.8 | 67 to 73 m | 32 to 35 m | 3.17 m | 10.2 to 11.2 deg | 11.5 | 5.5 m | 9 to 10 deg |
| Canyon L, deck onto roll-over and pitch | 66.5 | 96 m | 47 m | 4.33 m | 10.5 deg | 12.4 | 7.1 m | 7 deg |
| Sunset XL, deck onto pitch | 63.7 | 111 m | 54 m | 6.02 m | 12.5 deg | 14.2 | 9.6 m | 8 deg |
| Sunset S, flat on the last bench | 66.0 | 56 m | 30 m | 2.12 m | 8.1 deg | 9.4 | 3.7 m | 12 deg |

Air time per vehicle (lap 1, no boost):

| Jump | Home vehicle | Others |
|---|---|---|
| Alpine S | board 0.94 s (0.77 with balance v2) | ski 0.70, bike 1.06 |
| Alpine M | board 1.27 s (1.04) | ski 0.94 (1.11 with v2), bike 1.44 |
| Alpine L | board 1.60 s (1.32) | ski 1.19, bike 1.81 |
| Canyon M | bike 1.15 s | board 1.44, ski 1.44 |
| Canyon L | bike 1.45 s | board 1.81, ski 1.81 |
| Sunset XL | ski 1.75 s | board 2.19, bike 2.19 |
| Sunset S | ski 0.85 s | board 1.06, bike 1.06 |

With Nitro (ratio clamps at 1.3) every jump is class time / 1.3: M 0.88 s, L 1.12 s, XL 1.35 s.

Lip angles of 7 to 14 degrees are far below the video's 25 to 50 degrees because this game rides at 45 to 74 m/s; a steeper lip at these speeds reproduces today's 12 to 17 m apex.

### 2A.5 Lane and reach distances (measured in the sim)

- Ground lane change, full stick: 8.6 m in 0.33 to 0.53 s; 17.2 m in 0.62 to 0.87 s. At 45 m/s that is 15 to 24 m of travel per lane, hence the 1.2 s apron (54 m on an alpine bench, 70 m in canyon).
- Air drift, full stick (handling 1): 2.4 m at 0.3 s, 5.0 m at 0.5 s, 7.6 m at 0.7 s, 10.3 m at 0.9 s (handling 2 at 64 m/s: 1.2 to 1.35 times more). Hence offset hoops 3.0 m aside on an M (hoop reached about 0.5 s after the lip) and 4.5 m aside on an L or XL (about 0.7 s).
- Kicker catch: a rider within 0.72 times the kicker's width of its centre is pulled onto it (`game.js`, kicker block near `:1103`). Prop footprints must sit inside that shadow (section 5.3).

---

## 3. Opening sequence (lap 0, alpine, recipe `alpine-open`)

Positions from the calc run (bench scale 1.00, face scale 0.95). Times are the reference rider's.

| s (m) | t (s) | Ground | Speed | What the rider meets |
|---|---|---|---|---|
| 0 to 30 | 0 to 0.8 | blend from 14.6 deg to 6.5 deg | 32 to 45 | Start gate. Three shards on the centre line. Nothing else. |
| 30 to 70 | 0.8 to 1.7 | bench 6.5 deg | 45 | Empty snow. A shard line drifts from u = 0 to u = -4, pointing at the kicker. |
| 70 to 128 | 1.7 to 3.0 | bench | 45 | Jib line on the right: one flat box at u = +7.5, s = 78 to 118 (40 m, 0.9 s). Left and centre stay empty: from s = 85 the kicker's corridor is its apron. |
| 139 to 166 | 3.2 to 3.8 | bench | 45 | "First Air": M kicker at u = -4, width 9 m, ramp 27 m (0.6 s on it), lip height 3.35 m, lip angle 13.9 deg. Lip at s = 166, t = 3.82 s. |
| 166 to 218 | 3.8 to 5.0 | bench to s = 190, then roll-over | in the air | Arc 52 m long, peak 5.6 m. Tyre stack (5 m wide, 1.6 m high) at s = 176 under 5.2 m of arc: "TYRE HOP". Tractor-tyre hoop hanging from a crane at s = 188 (42% of the gap), centre 6.4 m above ground, straight on the line: "THREADED". |
| 218 | about 5.0 | roll-over, ground at 16 deg | 45 | Touchdown: descent 30 deg onto 16 deg. Air time: board 1.27 s (1.04 with balance v2), ski 0.94, bike 1.44. |
| 218 to 245 | | roll-over | 45 to 58 | Keep-out. Speed builds as the ground steepens. |
| 239 to 282 | 5.3 to 6.0 | face 22 deg | 60 | Short face (0.7 s). A three-shard carve line. No features. |
| 282 to 297 | 6.0 to 6.2 | compression | 59 | Nothing. |
| 297 to 314 | 6.2 to 6.5 | launch deck 13 deg | 58 to 55 | Empty. Jib option on the right: down rail at u = +9.5, s = 300 to 330. |
| 314 to 353 | 6.5 to 7.25 | deck | 52.3 at the lip | "Bus Gap": L kicker at u = -3, width 12 m, ramp 39 m (0.75 s), lip height 4.52 m, lip angle 13.0 deg. Lip at s = 353, t = 7.25 s. |
| 353 to 429 | 7.25 to 8.7 | deck to 379, roll-over 379 to 429 | in the air | Arc 76 m long, peak 7.1 m. Yellow bus side-on (9 m wide, 2.8 m long, 3.1 m high) at s = 376 under 7.1 m of arc: "BUS GAP". No hoop here; the first big air stays clean. |
| 429 | about 8.7 | top of the 28 deg pitch | 52 | Touchdown: descent 38 deg onto 28 deg. Air time: board 1.60 s (1.32), ski 1.19, bike 1.81. |
| 429 to 475 | to 9.4 | pitch 28 deg | 60 | Keep-out to s = 460, then two shards. |
| 475 to 533 | 9.4 to 10.3 | compression, 23 m of face, compression | 60 to 57 | Nothing but a boost pad at s = 495, u = 0. |
| 533 to 673 | 10.3 to 13.3 | second bench 6.5 deg | 45 | The 3-way Split (section 4.1), lanes s = 545 to 640; centre lane ends in an S pop, ramp 649 to 669, landing s = 707. |
| 673 to 840 | 13.3 to 16.3 | roll-over, face, compression, carry, edge | 45 to 60 to 54 | Fence funnel from s = 717, throat on the carry piece, exit into the next biome. |

Before and after for the first 8 seconds:

| | Today | Course 2 |
|---|---|---|
| First air starts | s = 125, 2.1 to 3.0 s | s = 166, 3.8 s |
| First air, board | 1.5 to 1.9 s, 72 to 89 m, 12 to 17 m high | 1.0 to 1.3 s, 52 m, 5.6 m high |
| Lands on | 12 deg, at a rail entry | steepening roll-over at 16 deg, clear |
| First big air | (same jump) | 7.25 s, after a face: 1.3 to 1.6 s, 76 m, 7.1 m high, onto 28 deg |

---

## 4. Biomes

Each ground biome has two recipes that use the same pieces in a different order, so both solve to the same scales. The lists below show nominal lengths in metres; B = bench, F = face, D = launch deck, P = landing pitch, K = carry.

### 4.1 Alpine, "The Yard" (home: board)

Why it suits the board: the slowest home vehicle with the slowest spin gets the longest flat time (36% bench) and the loftiest arcs relative to speed.

| | |
|---|---|
| Recipe `alpine-A` | B 146, F 42, B 158, F 42, D 82, P 46, F 24, K 40. Jumps: S at the end of bench 1 (lip s = 170), M at the end of bench 2 (lip 418, land 470), L on the deck (ramp 561, lip 600, land 676). 16.1 s. |
| Recipe `alpine-B` (same shape as the opening) | B 120, F 46, D 82, P 46, F 24, B 180, F 36, K 40. Jumps: S at the end of bench 1, L on the deck, M or S at the end of the long bench. |
| Shares (calc) | bench 36%, deck 10%, carry 5%, roll-over 17%, face 12%, pitch 5%, compression 8%, edges 7% |
| Feature mix on benches | jib session: flat boxes, down rails, a kinked rail, low wall-ride panel; one roller pair; one side hit. One beat per 1.1 s. |
| Lanes | two lines by default. The 3-way Split on the longest bench: left = rail line (two boxes), centre = pop line (roller, then the bench-end S or M, width 5.4), right = gate line (four slalom gates with a boost pad). Fence funnel after the last landing, throat on the carry piece. |
| Jump-overs | tyre stack (S, M), shipping container side-on (M), "SEND IT" bus (L), parked snowcat (L, alternate skin) |
| Hoops | tractor tyre on a crane hook: one on the M (line hoop on lap 0, offset 3.0 m from lap 1), optional one on the L (offset 4.5 m) from lap 1 |
| Bonks | oil drums beside rails (optional, first thing to cut) |

### 4.2 Canyon, "The Narrows" (home: bike)

Why it suits the bike: the fastest ground speed in the game (58 on benches, 74 on faces), heavy air control and smash ability. Benches are short pump sections, arcs are long and low, and the bike smashes what others must dodge.

| | |
|---|---|
| Recipe `canyon-A` | B 112, F 40, B 118, F 40, D 96, P 55, F 20, K 40. Jumps: M on bench 1 (ramp 65, lip 97, land 164), M on bench 2 (ramp 295, lip 330, land 403), L on the deck (ramp 501, lip 548, land 644). 12.3 s. |
| Recipe `canyon-B` | B 100, F 40, D 96, P 55, F 20, B 130, F 40, K 40. Jumps: M, L, M. |
| Shares (calc) | bench 26%, deck 11%, carry 5%, roll-over 24%, face 11%, pitch 7%, compression 9% |
| Feature mix on benches | pump track: three to four uneven rollers (ballistic, launch 4 m/s), a crate lane (bike, Nitro and APEX smash; others weave), one turbo pad, one log rail. No boxes. |
| Lanes | two lines (pump line, crate line). No 3-way split: benches are 1.8 to 2.1 s long. One funnel per visit: rock fins squeeze the second face into a 14 m throat at the start of the deck, and the L kicker (u = 0, width 12) fills the throat. |
| Jump-overs | mine cart train (M), wrecked ore truck (L, "TRUCK GAP"), a row of dynamite crates (M, smashable) |
| Fly-through | timber headframe arch standing on the ground at 45% of the L gap (rectangular frame 7 m wide, opening from 3.5 to 10 m; counts as a hoop with a box test); "HEADFRAME" |
| Feel of the arcs | 67 to 96 m long with lip angles of 10 to 11 deg: long and flat, a "drop" more than a "pop" |

### 4.3 Sunset, "The Stadium" (home: ski)

Why it suits the ski: the highest speed and the fastest rotation. Almost a third of the biome is open face for carving at 73 m/s, then one very large jump.

| | |
|---|---|
| Recipe `sunset-A` | B 80, F 140, D 122, P 60, F 100, B 125. Jumps: XL on the deck (ramp 338, lip 392, land 503), S "Podium Pop" on the last bench (ramp 712, lip 742, land 798). 12.3 s. |
| Recipe `sunset-B` | B 125, F 100, D 122, P 60, F 140, B 80. Jumps: M at the end of bench 1, XL on the deck; the last bench is a clean run-out. |
| Shares (calc) | bench 22%, deck 15%, roll-over 15%, face 29%, pitch 7%, compression 6% |
| Feature mix | fewest features of any biome. On the long face: two giant-slalom gate lines at u = -6 and u = +6, eight gates each, 0.45 s apart, mirrored. Benches: one boost pad, shard lines, nothing to hit. |
| Lanes | the two gate lines are the split. Sponsor fences on the compression funnel both into a 14 m throat at the start of the deck; the XL kicker (u = 0, width 12) fills it. |
| Jump-overs | camera truck (XL, "BROADCAST GAP"), podium (S on the last bench) |
| Fly-through | LED ring on a gantry at 40% of the XL gap (inner radius 2.8 m, arc there 9.3 m up); emissive, readable from the face above |
| Feel | long quiet carving, one stadium moment per lap: 111 m, 9.6 m high, 1.75 s for the ski |

### 4.4 Chasm, the Rift (home: wingsuit)

Terrain, flight and ring positions are unchanged (authored Rift, `pRift`). Course 2 adds two things only: the six rings are drawn as ice hoops by the stunt renderer, and a chain bonus (three in a row +1500, all six +4000) is added in the existing ring-pass code. No new geometry in the sim.

### 4.5 How the biomes differ at a glance

| | Alpine | Canyon | Sunset | Chasm |
|---|---|---|---|---|
| Time flat / steep | 51% / 17% | 42% / 18% | 37% / 36% | flight |
| Reference speed, bench / face | 45 / 60 | 58 / 74 | 58 / 73 | 75.6 |
| Biome time | 16 s | 12 s | 12 s | unchanged |
| Arcs per visit | 3 (S, M, L) | 3 (M, M, L) | 2 (XL, S or M) | 0 |
| Arc character | lofted, 14 deg lips | long and low, 10 deg lips | one giant | rings |
| Lanes | 3-way split, fence funnel | rock-fin funnel to the gap | dual gates, fence funnel to the booter | unchanged |
| Props | junkyard | mine | broadcast | ice |

---

## 5. Stunts: things to jump over and fly through

### 5.1 Data

New plan list `stunts` (course 2 only). One record per prop:

```
{ id, kind: 'hoop' | 'over' | 'bonk', skin, s, sEnd, u, h,
  r, tube,            // hoop: inner radius, tube radius (h = centre height above ground)
  w, len, top,        // over: width across, length along s, top height
  jumpId, frac,       // which arc it sits on, and where (0..1 of the gap)
  offset,             // hoop: metres aside from the kicker line (0 = line hoop)
  name, points, tier: 'line' | 'skill', done: false, clipped: false }
```

New plan list `funnels`: `{ id, skin, s, sEnd, taperEnd, hw0: 13.8, hw1: 7 }`.

### 5.2 Hoops (fly through)

| | M | L and XL |
|---|---|---|
| Inner radius | 2.2 m | 2.8 m |
| Tube radius | 0.6 m | 0.8 m |
| Position along the arc | 40 to 55% of the gap | 40 to 50% |
| Centre height | arc height there + 0.9 m (the rider's body centre) | same |
| Arc height required | at least 4.1 m | at least 5.1 m |
| Offset hoop | 3.0 m aside | 4.5 m aside |

The lower rim then sits at least 2.4 m above the ground, so a rider who missed the kicker passes under it. No hoops on S.

Detection, in a new `_checkStunts()` called from `_checkWorldInteractions` (`game.js`, block starting near `:2951`), same plane-crossing pattern as the existing rings:
- when `prevS < hoop.s <= this.s`, interpolate u and h at the plane; `d = hypot(u - hoop.u, (h + 0.9) - hoop.h)`;
- in the air and `d <= r - 0.3`: threaded;
- `d <= r + tube + 0.4`: rim touch: clang sound, the hoop swings, no penalty, no award;
- otherwise nothing.
Assist: while in arc air, within 0.4 s of the plane and within `r + 1.5` m sideways, move u toward the hoop by at most 3 m/s.

Rewards (through `_addComboPoints`, `_addBoost`, `_addApex`, `emit('stunt', {...})`):
- line hoop: "THREADED" 900 points, multiplier +1, boost +0.18, apex +0.10, +4 m/s on landing;
- offset hoop: "THREADED" 1500 points, multiplier +2, same boost and apex;
- hoop and jump-over in the same air: the pair's points times 1.5 ("COMBO LINE").

### 5.3 Jump-overs

| Skin | Biome | Class | Width across | Length | Top |
|---|---|---|---|---|---|
| Tyre stack | alpine | S, M | 5 | 2 | 1.0 (S) / 1.6 (M) |
| Container | alpine | M | 6.5 | 2.6 | 2.6 |
| Bus | alpine | L | 9 | 2.8 | 3.1 |
| Snowcat | alpine | L | 6 | 4 | 3.2 |
| Mine carts | canyon | M | 6 | 3 | 2.0 |
| Crate row (smashable) | canyon | M | 6 | 2 | 1.6 |
| Ore truck | canyon | L | 8 | 3.2 | 3.4 |
| Camera truck | sunset | XL | 8 | 3 | 3.6 |
| Podium | sunset | S | 5 | 2.5 | 1.2 |

Placement rules:
- at 20 to 42% of the gap, where the ground is still the bench or deck;
- arc height over the whole footprint at least top + 1.2 m (S) or top + 2.0 m (M, L, XL);
- the footprint lies inside the kicker's catch shadow: `|u - kicker.u| <= 0.72 * kicker.width - 1` for every point of the prop. Kicker width = prop width + 3 (so the bus needs the 12 m kicker). A rider on the ground therefore cannot reach the prop: anyone lined up with it is on the ramp.

Detection: when the rider's s passes the prop's centre while `|u - prop.u| <= w / 2 + 0.5`:
- in the air with `h > top + 0.3`: cleared. Award 600 (top under 2.2 m) or 1000 (taller), named ("TYRE HOP", "BUS GAP", "TRUCK GAP", "BROADCAST GAP").
- otherwise (a stomp that came down early, or a rider squeezed past the catch): glance. Speed times 0.82, u pushed to the nearer side of the prop plus 1 m, a thud and camera shake, `clipped = true`. Never a wipeout, never a shield. The bike, Nitro and APEX smash smashable skins for the existing crate reward instead.

### 5.4 Bonks (optional, cut first)

Oil drums or marker posts 0.9 m beside a rail or under a low pop: within 0.9 m while in the air or grinding gives 250 points and a wobble. No collision.

### 5.5 Placement on predicted trajectories

Because of R10, the trajectory is not predicted, it is designed: `arcHeightAt(arc, x)` returns the height over ground at x metres past the lip, and it is the same for every rider. Stunt placement reads that function; the stored samples `arc.hs` (every 2 m) are what the bots, the renderer and the tests use.

### 5.6 Rendering

New file `src/render/stunts.js`, created lazily by `src/render/world.js` beside `FlightScenery` and `BossScenery`, updated from `update()` (the block near `world.js:842-865`) with one `_syncStunts()` call.

- Five `InstancedMesh` draws shared by all skins: torus (tyres, hoops, LED ring), box (containers, bus, truck bodies, crane mast and jib, fence panels, timber), cylinder (drums, posts, wheels), rock fin (one low-poly wedge), and one emissive torus for lit rings. Target: at most 6 extra draw calls.
- Skins are instance lists (offset, scale, colour) in a table; a bus is 7 boxes and 4 cylinders.
- Torus 10 x 16 segments (320 triangles). Budget: at most 15,000 extra triangles in view, at most 120 instances per mesh.
- Wobble and swing are instance matrix updates on the one hoop or drum that was touched; no per-frame allocation.
- Vertex colours and the existing toon material; no new textures.
- Funnel panels come from the same box and rock-fin meshes.
- Course 2 forces the legacy renderer (stunts are not drawn in `?gfx=next`).

### 5.7 Events, HUD and audio

`src/main.js` event switch (beside `case 'ringPass'` and `'needleThread'` near `:973`): add `case 'stunt'` (toast with the name and points, existing ring-pass sound pitched down for tyres, particles at the hoop) and `case 'stuntClip'` (thud, small shake).

---

## 6. Course-generation algorithm

### 6.1 What is reused and what is replaced

| Piece | Course 2 |
|---|---|
| `CoursePlanner`, `buildLap`, `courseLayout`, `rngFor`, `Profile`, `PieceBuilder`, centreline, `CourseGenerator` streaming, `MountainTerrain` | reused |
| `BiomeCtx` emitters (`holdFixed`, `ramp`, `hold`, `railPiece`, `jibLine`, `miniKicker`, `slalom`, `carveLine`, `hazard`, `scenery`, `segment`, `anchor`, `feature` for pads) | reused through a subclass |
| Chasm biome (`pRift`) | reused unchanged |
| Act templates and phrases (`realiseAct`, `pFork`, `pChain`, `pBoss`, ...), `designJump`, `JUMP_SIZES`, `tripleFork`, lulls, speed checks | not used in ground biomes |
| `_solveKickerVy` | bypassed for arc kickers |

Hard rule: with course 1, `planner.plan(lap)` must be identical to main: no new keys from `emptyLists()`, no extra or reordered rng draws. `tests/flight-off.test.mjs` hashes every key of the plan.

### 6.2 Flag

- Name: URL parameter `course`. `?course=2` is the new course, `?course=1` the current one.
- Read in exactly one place: a new `readCourseFlag()` in `src/main.js`, directly after `readBalanceFlag()` (`main.js:127`), using `withQueryDefaults` from `src/render/backend.js` like the other readers. `const COURSE_DEFAULT = 2;` sits beside it; flipping that constant to 1 is the only change needed to ship the branch with the old course on.
- Passed to the sim in `getModeOpts` (`main.js:215`) as `course`, and so into `new ApexGame({...})` (`main.js:222`).
- When course is 2: boss is forced off; `selectedMode === 'live'` becomes `'mass32'` (same lines as the flight rule, `main.js:212` and `:327`); the legacy renderer is forced. When `flight=1`, course is forced to 1.
- A small tag on the title screen reads "COURSE 2 - PROTOTYPE" or "COURSE 1 - CLASSIC"; tapping it reloads with the other value. This is how the owner switches on a phone.
- In the sim the default is legacy: `ApexGame`, `MountainTerrain` (`terrain.js:17`) and `CoursePlanner` (`planner.js:185`) each read `opts.course === 2 ? 2 : 1`. `CourseGenerator`'s fallback planner (`course.js:43`) passes `course: terrain.course`.

### 6.3 Pipeline

```
buildLap(seed, lap, boss, layout, flight, course):
  for each biome b:
    if course === 2 and biome.id !== 'chasm':
       {ctx, solved} = realiseBiome2(seed, lap, b, biome, design, s0, bLen, bDrop)
    else:
       (existing code, untouched)
  centreline: blocked.push([j.rampS - 45, j.arc ? j.targetS + 10 : j.knuckleS])

realiseBiome2(...):
  for salt in 0..5:
    rng    = rngFor(seed, lap, b, 9000 + salt)
    recipe = lap === 0 && b === 0 ? RECIPES.alpineOpen
                                  : pick(RECIPES[biome.id], (rng.int(2) + lap) % 2)
    recipe = jitter(recipe, rng)                 // 6.4
    sk     = solveSkeleton(recipe, bLen, bDrop)  // 6.4 ; null if scales leave [0.7, 1.4]
    if !sk: continue
    ctx    = new BiomeCtx2(seed, lap, b, biome, design, s0, emptyLists(2))
    emitSkeleton(ctx, sk)                        // holdFixed / ramp; last slot is the flex hold
    solved = ctx.pb.solve(s0, bDrop)
    if !solved.reachable or |solved.gFlex - nominal| > 0.01: continue
    prof   = profile of the solved pieces
    vref   = refSpeed(prof, biome, lap, entrySpeed)   // 6.5
    arcs   = placeArcs(ctx, sk, recipe.jumps, prof, vref)   // 6.6 ; null if any class cannot fit
    if !arcs: continue
    dressBenches(ctx, sk, arcs, vref, rng)       // 6.8
    placeLanes(ctx, sk, arcs, vref, rng)         // split, funnels
    placeStunts(ctx, arcs, rng, lap)             // section 5
    if validateBiome(ctx.out, prof, vref).ok: return {ctx, solved}
  return realiseSafe(...)   // recipe A, S and M arcs only, no stunts, no split; must always validate
```

`BiomeCtx` gets `export` added in `planner.js:399`. To avoid an import cycle, `src/sim/course2/generate.js` exports `makeRealiseBiome2({ BiomeCtx, rngFor, emptyLists })` and `planner.js` calls it once, lazily, on the first course-2 lap.

Seeding: all randomness comes from `rngFor(seed, lap, b, 9000 + salt)`; the same seed, lap and biome always give the same biome. Legacy salts are not touched.

### 6.4 Skeleton solve (terrain first)

```
solveSkeleton(recipe, len, drop):
  pieces(lb, lf):
     start with the 30 m edge blend from BOUNDARY_GRADE to the first slot's grade
     for each slot [cls, L]:
        if grade changes: insert a transition of length |dg| / (convex ? KAPPA_ROLL[biome] : KAPPA_COMP)
        add the slot with length L * (cls === 'B' ? lb : cls === 'F' ? lf : 1)
     end with the 30 m edge blend back to BOUNDARY_GRADE
  total length and total drop are linear in (lb, lf):
     evaluate pieces at (0,0), (1,0), (0,1); solve the 2 x 2 system for len and drop
  reject if lb or lf is outside [0.7, 1.4]
```

- Transition drop is its length times the mean of its two grades (grade is linear along it, which is what `ramp(len, a, b)` builds).
- D, P and K slots have fixed lengths (the jump needs them).
- Jitter: move up to 12% of nominal length between the two benches and between the two faces (totals unchanged, so the scales do not move); mirror all u positions with probability 0.5.
- Emission: fixed slots with `holdFixed(len, grade)`, transitions with `ramp(len, a, b)`. The last slot (K, or the final bench in sunset) is emitted as the flex hold `hold(len, F(0))` with its neighbouring transition ramping to `F(0)`; the existing bisection in `pb.solve` then closes the drop exactly, and the solved flex grade must be within 0.01 of nominal.

Solved results (calc): alpine scales 1.00 / 0.95, canyon 0.94 / 0.95, sunset 0.88 / 1.01.

### 6.5 Speed budget

```
refSpeed(prof, biome, lap, v0):       // returns v[s] and t[s] every metre
  V   = V_HOME[biome] + 4.5 * min(lap, 2)
  acc = REF_ACCEL[biome]
  v   = v0  (32 on lap 0 biome 0; otherwise V * paceMul(BOUNDARY_GRADE))
  step ds = 0.25 m:
     top = V * paceMul(grade(s));  a = acc * paceMul(grade(s))
     v   = v < top ? min(top, v + a*dt) : max(top, v - 8.5*dt)     // dt = ds / v
```

Runtime side of the same rule:
- `MountainTerrain.paceMul(s)` returns `paceMulForGrade(baseYSlope(s))` when course is 2, else 1.
- `game.js` speed step (`:709-767`): when course is 2, skip the handling-2 grade term (`:712-717`) and multiply both `cruiseMul` and `accelMul` passed to `paceTarget` (`:724`) by `terrain.paceMul(this.s)`.
- `bots/brain.js`: add `cruiseMul` and `accelMul` from `terrain.paceMul(s)` to the three `paceTarget` calls (`:140`, `:534`, `:661`) when course is 2.

### 6.6 Arc design and landing validation

```
designArc(prof, vref, cls, slot):          // slot = the bench or deck the kicker stands on
  best = null
  for xR in 4..70 step 1:                  // metres from the lip to the end of the slot
     lipS = slot.s1 - xR;  v = vref[lipS];  T = T_CLASS[cls]
     X = v * T;  L = RAMP_T[cls][biome] * v
     if lipS - L < slot.s0 + 2: break
     if lipS + X > biomeEnd - 40: continue
     gA = grade(lipS)
     D(x) = -( y(lipS + x) - y(lipS) - gA * x )     // how far the ground falls below the take-off line
     b = -G_REF / (2 v^2)
     a = (G_REF * T^2 / 2 - D(X)) / (X + L / 2)     // launch slope
     lipH = a * L / 2
     h(x) = lipH + a x + b x^2 + D(x)               // height over ground
     peak = max h(x) on [0, X]
     delta = atan(-(a + 2 b X + gA)) - atan(-grade(lipS + X))     // descent minus ground, degrees
     if peak in PEAK[cls] and delta <= 16 and h(x) > 0.4 on (4, X - 4):
        keep the candidate with the smallest delta
  return best   // { lipS, rampS: lipS - L, X, a, b, lipH, vRef: v, T, targetS: lipS + X, peak, hs[] }
```

If a class cannot fit, step down one class (XL to L, L to M, M to S); if S cannot fit, the slot gets no arc. The first arc on lap 0 must be an M with its ramp starting at or after s = 130.

Each arc emits two records so the rest of the game keeps working:
- a `features` entry: `type 'kicker', s: rampS, sEnd: lipS, length: L, u, width, lipHeight: lipH, launchVy: a * vRef, arc`;
- a `jumps` entry with the legacy fields: `rampS, lipS, knuckleS: lipS + 0.5 X, landS: targetS, sweet0: lipS + 0.85 X, sweet1: lipS + 1.15 X, targetS, landEnd: targetS + 0.6 * vRef, exitS: landEnd, band: [0.8 vRef, 1.3 vRef], airTime: T, size: cls` plus `arc`.

Runtime (`game.js`):

```
// kicker launch, game.js:1128
if (feat.arc) this._launchArc(feat, isPerfect); else (existing line)

_launchArc(feat, isPerfect):
  arc  = feat.arc
  vAir = clamp(this.speed, 0.80 * arc.vRef, 1.30 * arc.vRef)
  g    = -2 * arc.b * vAir * vAir          // 17.9 to 47.3 m/s2
  vy   = arc.a * vAir
  this._pendingArcG = g                    // read by _predictAirTerrain
  this._launchAir(vy, isPerfect, 'ARC KICKER', false, feat.jump || null)
  this.arcAir = { g, vAir, lipSpeed: this.speed, arc, lipS: feat.sEnd }
  this.speed = vAir
```

- `_stepAir` gravity (`:2063`): add a branch before the existing ones, `if (this.arcAir && !this.stomping) this.vy -= this.arcAir.g * dt;` (no fall multiplier, no extra pull after 1.15 s, no air-v2 float).
- Speed step (`:763`): `else if ((this.bossAir || this.arcAir) && this.mode === 'air') {}`.
- Stomp: sets `this.arcAir = null` and gives back `lipSpeed`; normal gravity from there.
- Touchdown (`:2255-2272`): `if (this.arcAir) { this.speed = this.arcAir.lipSpeed; this.arcAir = null; }` before the normal landing code.
- `this.arcAir = null` wherever `bossAir` is reset (`:158`, `:1410`, `:1774`).
- A perfect pop keeps its existing score and boost but does not change the arc.
- 'ARC KICKER' is not in `FLOAT_SOURCES`.

Landing validation is therefore by construction, and `validateBiome` re-checks it by integrating the arc at 60 Hz for 0.5, 0.8, 1.0, 1.3 and 1.6 times `vRef`: touchdown within 4 m of `targetS`.

### 6.7 `validateBiome` (generator gate and test oracle)

1. Length and drop exact; boundary grades equal `BOUNDARY_GRADE`.
2. No crest with `v^2 * curvature > 40.3` at 1.0 times the reference face speed plus 18 m/s (Nitro margin).
3. Every arc: peak in its class window, mismatch at most 16 deg, lands within 4 m at the five speeds.
4. Class placement rules R17.
5. Landing keep-outs (R24) and aprons (R21) are empty.
6. Jib safety R26; pops at most 0.8 s over the real ground at 1.3 times `vRef` with a perfect pop.
7. Every hoop: the zero-input arc passes within 0.3 m of the centre of a line hoop; an offset hoop is within 0.6 of the air reach at its time; lower rim at least 2.4 m up.
8. Every jump-over: clearance and catch-shadow rules of 5.3.
9. Funnels end at least 30 m before the biome end; throat half-width 7 m.

### 6.8 Dressing benches, lanes and funnels

- A bench of duration `Tb` at `vRef` has `floor((Tb - 0.6 - tail) / 1.1)` beats, where `tail` is the kicker ramp time plus its apron when the bench ends in an arc, else 0.9 s.
- Each beat takes one entry from the biome's table (4.1 to 4.3), alternating lines, using the existing emitters. Entries that would cross an apron, a keep-out or the other line's feature are skipped, not moved.
- Faces get a carve line or gates (sunset: the dual gate lines); roll-overs and compressions get pickups only.
- Split (alpine): on the longest bench if it has at least 2.0 s of lane time after the apron; the apron may overlap the compression above it.
- Funnel: alpine after the last landing (taper start = last `targetS` + 10 m); canyon and sunset on the face or compression before the deck, throat ending 0.3 s before the L or XL ramp. If the taper cannot reach 0.6 s times `vRef`, there is no funnel and (alpine) no split.
- Funnel in the sim: inside a funnel with half-width `hw(s)`, if `|u| > hw - 0.5` then `u -= sign(u) * min(|u| - (hw - 0.5), 8 * dt)`. Bots clamp their target u to `hw - 1.5`.

### 6.9 Bots and rivals

In `bots/brain.js` (height over features, `:608-622`) and the legacy rival code (`game.js:3384-3401`): on a kicker with `arc`, height is the ramp curve up to the lip, then `arcHeightAt(arc, s - lipS)` until `targetS`. Speed is not changed.

---

## 7. Tuning table

All in a new `src/sim/course2/tuning.js` as one exported object `C2`.

| Constant | Value | Meaning |
|---|---|---|
| `COURSE_DEFAULT` (in `main.js`) | 2 | prototype build default |
| `PACE_PIVOT` | -0.23 | grade with multiplier 1.0 |
| `PACE_K` | 1.2 | multiplier change per unit of grade |
| `PACE_MIN`, `PACE_MAX` | -0.16, +0.15 | clamp |
| `GRADE_DEG.alpine` | bench 6.5, face 22, pitch 28 | |
| `GRADE_DEG.canyon` | bench 8.5, face 25, pitch 31 | |
| `GRADE_DEG.sunset` | bench 9, face 23, pitch 30 | |
| `DECK_GRADE`, `CARRY_GRADE` | -0.23 | 13 deg |
| `KAPPA_ROLL` | alpine 0.006, canyon 0.005, sunset 0.005 | per metre |
| `KAPPA_COMP` | 0.012 | per metre |
| `SCALE_RANGE` | [0.7, 1.4] | bench and face length scales |
| `JITTER` | 0.12 | share of nominal length moved between like slots |
| `V_HOME` | alpine 52.3, canyon 64.5, sunset 63.7 | reference cruise, m/s |
| `LAP_SPEED_STEP`, `LAP_CAP` | 4.5, 2 | |
| `REF_ACCEL` | alpine 17, canyon 24, sunset 24 | m/s2 |
| `REF_DRAG` | 8.5 | same as `DRAG_GROUND` |
| `G_REF` | 28 | arc gravity at `vRef`, m/s2 |
| `ARC_V_MIN`, `ARC_V_MAX` | 0.80, 1.30 | times `vRef` |
| `T_CLASS` | S 0.85, M 1.15, L 1.45, XL 1.75 | s |
| `RAMP_T` | S 0.45; M 0.60 (canyon, sunset 0.55); L 0.75 (canyon 0.70); XL 0.85 | s on the ramp |
| `PEAK` | S [2.0, 3.8], M [5.0, 6.6], L [6.8, 8.5], XL [9.0, 12.0] | m over ground |
| `DELTA_MAX` | 16 | deg |
| `XR_RANGE` | 4 to 70, step 1 | m, lip to end of slot |
| `KICKER_WIDTH` | S 6 (5.4 in a split lane), M 9, L 9 (12 with a prop wider than 6 m), XL 12 | m |
| `LAND_TOL` | 4 | m |
| `KEEPOUT_BEFORE`, `KEEPOUT_AFTER_T` | 8 m, 0.6 s | |
| `APRON_T` | 1.2 | s |
| `FIRST_M_MIN_S` | 130 | m, lap 0 |
| `ARC_END_MARGIN` | 40 | m before the biome end |
| `POP_VY_MAX`, `ROLLER_VY`, `SIDEHIT_VY` | 9.0, 4.0, 8.0 | m/s |
| `POP_AIR_MAX` | 0.8 | s |
| `RAIL_END_T` | 0.9 | s before a roll-over |
| `BEAT_T`, `BENCH_HEAD_T` | 1.1, 0.6 | s |
| `LINE_GAP_MIN` | 7 | m between line centres |
| `SPLIT_LANES`, `SPLIT_WIDTH_MAX`, `SPLIT_T` | [-8.6, 0, 8.6], 5.4, [2.0, 2.6] | |
| `FUNNEL` | taper 0.8 s (min 0.6), throat 0.4 s, half-width 13.8 to 7, push 8 m/s | |
| `HOOP` | M: r 2.2, tube 0.6, frac [0.40, 0.55], offset 3.0; L, XL: r 2.8, tube 0.8, frac [0.40, 0.50], offset 4.5 | m |
| `HOOP_BODY`, `HOOP_PASS`, `HOOP_RIM`, `HOOP_CLEAR` | 0.9, r - 0.3, r + tube + 0.4, 2.4 | m |
| `HOOP_ASSIST` | 0.4 s, 3 m/s, within r + 1.5 | |
| `OVER` | frac [0.20, 0.42], clearance 1.2 (S) / 2.0, pass margin 0.3, catch margin 1 | m |
| `GLANCE_SPEED` | 0.82 | speed multiplier |
| `POINTS` | line hoop 900, offset hoop 1500, over 600 / 1000, combo x1.5, bonk 250, rift chain 1500 / 4000 | |
| `HOOP_REWARD` | boost 0.18, apex 0.10, +4 m/s on landing, multiplier +1 / +2 | |
| `RETRIES` | 6 | salts before the safe recipe |
| Render budget | 6 draw calls, 15,000 triangles, 120 instances per mesh | |

---

## 8. Build order

Branch `claude/project-thread-tfi3h6` from main; open the draft PR after step 0. PR body starts with the two project attribution lines and ends with the generated-with lines; commits carry the co-author and session trailers; assign and request review from the repo owner. Run `npm test` after every step; it must stay green.

**Step 0. Flag plumbing, no behaviour.**
Files: `src/main.js` (`readCourseFlag`, `COURSE_DEFAULT`, `getModeOpts`, mode and renderer rules, title tag), `src/sim/game.js` (store `this.courseV`, pass to terrain), `src/sim/terrain.js` (`this.course`, pass to planner, `paceMul` returning 1), `src/sim/planner.js` (constructor option, `buildLap` parameter, `emptyLists(course)`), `src/sim/course.js` (`stunts`, `funnels` in `STREAMED`; `src[k] = plan[k] || []`; pass `course`).
Test: all existing tests pass; new `tests/course2-legacy.test.mjs` asserts course 1 and an absent option give deep-equal plans and that the plan has no `stunts` key.

**Step 1. Pure maths.**
Files: `src/sim/course2/tuning.js`, `speed.js` (`paceMulForGrade`, `refSpeed`), `arc.js` (`designArc`, `solveArcLaunch`, `arcHeightAt`).
Test: `tests/course2-math.test.mjs`: the multiplier table of 2A.3; `designArc` on a synthetic bench-and-roll profile reproduces the alpine M row of 2A.4 within 5%; `solveArcLaunch` gives 17.9 and 47.3 m/s2 at the clamps.

**Step 2. Terrain only.**
Files: `src/sim/course2/skeleton.js`, `biomes.js` (recipes), `generate.js` (skeleton emission, no features), `planner.js` (export `BiomeCtx`, route ground biomes, lazy factory), `terrain.js` (`paceMul`), `game.js` and `bots/brain.js` (pace multiplier).
Test: `tests/course2-terrain.test.mjs` (section 9.1 group B). Visual: side-view profile shot of each biome.
Playable: an empty staircase mountain where speed rises on faces.

**Step 3. Arc jumps.**
Files: `generate.js` (`placeArcs`), `validate.js`, `game.js` (`_launchArc`, `arcAir` branches, touchdown restore, `_predictAirTerrain` gravity), `planner.js` (centreline blocked range).
Test: `tests/course2-arcs.test.mjs` and `tests/course2-opening.test.mjs` (groups C and D).
Playable: the opening of section 3 without props.

**Step 4. Benches, lanes, funnels.**
Files: `generate.js` (`dressBenches`, `placeLanes`), `biomes.js` (feature tables), `game.js` (funnel push), `bots/brain.js` (funnel clamp).
Test: `tests/course2-lanes.test.mjs` (group E).

**Step 5. Stunts in the sim.**
Files: `src/sim/course2/stunts.js` (placement and the pure check functions), `game.js` (`_checkStunts`, rewards, events), chasm chain bonus in the ring-pass code.
Test: `tests/course2-stunts.test.mjs` (group F).

**Step 6. Stunts on screen.**
Files: `src/render/stunts.js`, `src/render/world.js` (`_syncStunts`), `src/main.js` (events, toasts, audio).
Test: Playwright shots (9.2); draw-call and triangle counts.

**Step 7. Bots and rivals on arcs.**
Files: `bots/brain.js`, `game.js` rival height block.
Test: in `course2-arcs.test.mjs`, a bot's height at mid-gap equals `arcHeightAt` within 0.3 m; a 120 s race with 12 bots finishes with no bot stuck (speed above 20 m/s throughout).

**Step 8. Tuning pass and evidence.**
Files: `tools/course2/report.mjs` (per-seed table of every arc: class, lip s and t, air time per vehicle, peak, mismatch), `tools/course2/shots.mjs`, optional `?course=2` pass-through in `tools/level-preview`.
Deliver: report output for seeds 1337, 229, 4242, 90210; screenshots; phone checklist filled in; PR description updated with before and after numbers for the first jump.

---

## 9. Tests and verification

### 9.1 Unit tests (node, `npm test`)

Seeds for all course-2 tests: 1337, 229, 4242, 90210 plus 40 sequential seeds; laps 0 to 2; vehicles board, ski, bike.

A. Legacy untouched
- Existing suite, including the golden hashes in `tests/flight-off.test.mjs`, passes unchanged.
- Course 1 plan equals a plan built with no course option; no `stunts` or `funnels` key.

B. Terrain (`course2-terrain`)
- Deterministic: two planners with the same seed give deep-equal course-2 plans.
- Each ground biome: length equals `layout.biomeLen`, drop equals the biome drop within 0.01 m, grade at both edges equals `BOUNDARY_GRADE`.
- Scales inside [0.7, 1.4]; the safe recipe was needed in 0 of the 44 seeds.
- Piece grades match `GRADE_DEG` within 0.6 deg; bench share at least 20%, face plus pitch share at least 15%.
- Zero-input rider at reference speed never leaves the ground outside a kicker; at 90 m/s crest air is at most 1.2 s and 2.5 m.
- Speed: board in alpine settles within 1.5 m/s of 40.9 on a bench and 54.6 on a face.

C. Arcs (`course2-arcs`)
- Every arc, for each vehicle forced to 0.5, 0.8, 1.0, 1.3 and 1.6 times `vRef` at the lip, with air 1 and air 2: touchdown within 4 m of `targetS`.
- Air time between 0.77 and 1.25 times the class time; peak inside the class window (plus 0.3 m of integration slack).
- Landing mismatch at most 16 deg; landing ground at least 14 deg.
- Speed after landing equals lip speed within 1 m/s.
- Class placement: no L or XL before the first face of its biome; counts per biome as R17; no feature has a legacy `launchVy` above 9.0 without an `arc`.
- Stomp at mid-gap lands early, with no wipeout and no shield lost.

D. Opening (`course2-opening`)
- Lap 0: no kicker ramp starts before s = 130; no air longer than 0.3 s before t = 3.0 s.
- First arc: board air between 1.0 and 1.5 s, all ground vehicles between 0.85 and 1.5 s, peak at most 6.5 m, distance at most 60 m.
- First L: lip after the first face, t between 6.5 and 8.5 s, board air at most 1.7 s, peak at most 8.5 m.
- Regression guard for the complaint: within the first 10 s, on all seeds and vehicles, with and without a perfect pop, no air above 1.85 s and no apex above 8.8 m.

E. Lanes (`course2-lanes`)
- Aprons and landing keep-outs are empty.
- Split lanes: three features starting within 6 m of each other in s, at u = -8.6, 0, +8.6, each at most 5.4 m wide.
- A rider holding full stick outward through a funnel exits with |u| at most 7 m and no wipeout.
- No rail, pad or crate on a roll-over or compression; rails end at least 0.9 s before a roll-over.
- Pops: at most 0.8 s of air at 1.3 times `vRef` with a perfect pop.

F. Stunts (`course2-stunts`)
- A zero-input rider caught by the kicker threads every line hoop on every seed (100%).
- Full stick toward an offset hoop from the lip threads it; zero input does not.
- Rim touch gives no points and no speed loss.
- Every jump-over is cleared by the zero-input arc with at least 1.2 m (S) or 2.0 m to spare, and its footprint is inside the catch shadow.
- A glance costs 18% speed, moves the rider outside the footprint and never ends the run.
- `_checkStunts` allocates nothing (run 10,000 steps, compare heap growth against the same run with stunts removed, within noise).
- Chasm: three consecutive ring passes give the chain bonus once.

### 9.2 Headless screenshots (Playwright, existing `tools/visual` harness and `window.__apexDrop`)

`tools/course2/shots.mjs`, viewport 844 x 390 (phone landscape) and 1280 x 720, seed 1337, `?course=2` and `?course=1`:
1. Side view of the first 500 m of each course (profile comparison).
2. Rider view on the opening bench at s = 100 (kicker, tyre stack and hoop readable).
3. Mid-air at the hoop (s = 188).
4. Rider view at the top of Face 1 (deck and bus visible).
5. Mid-air over the bus.
6. Alpine split from the compression above it.
7. Canyon Narrows funnel and truck gap.
8. Sunset gate lines and the stadium booter with the LED ring.
9. Chasm rings as ice hoops.
Each shot is looked at by the builder before it is called done: hoop not clipped by terrain or fog, props sitting on the ground, no z-fighting, toast text on screen.

### 9.3 Phone checklist (real device or 4x CPU throttle, 844 x 390)

- Frame rate no lower than course 1 on the same device and seed (use `tools/visual/perfrun.mjs`); target 60, floor 50 in the alpine opening and in the funnel sections.
- Extra draw calls at most 6; extra triangles in view at most 15,000 (`tools/visual/budget.mjs`).
- No hitch when a biome's stunts stream in (no frame over 33 ms at biome boundaries).
- Kicker, hoop and prop readable at least 1.2 s before the ramp at phone size.
- Toasts do not cover the rider or the touch controls.
- First jump feels gentle with thumbs off the screen and with a perfect pop.
- `?course=1` and the title tag both bring back the old course.

---

## 10. Risks and out of scope

### Risks

| Risk | Mitigation |
|---|---|
| Scaled gravity feels odd for slow off-biome riders (0.58 g, long float; carried at 0.8 times `vRef`) | Bounds are in `ARC_V_MIN` / `ARC_V_MAX`; narrowing to 0.85 / 1.2 costs landing accuracy only for extreme speeds. Report prints air time per vehicle. |
| Terrain pace changes race balance and lap times (benches 14% slower, faces 15% faster) | Course 2 only. Biome times stay 12 to 16 s. Bots get the same multiplier. |
| Golden hashes break | Step 0 test; no legacy code path draws rng or adds keys; new lists exist only in course-2 plans. |
| Design-script numbers differ from the real planner (integration step, flex piece) | Fit loop and `validateBiome` run on the real profile; windows have slack; safe recipe as fallback. |
| Roll-overs are long and empty (15 to 24% of a biome) | They carry the landings and the speed build; pickups and scenery only. Accept for the prototype. |
| Mandatory big jump inside canyon and sunset funnels | Safe by construction (everyone lands). If it feels forced, widen the throat to 9 m half-width so a side line passes the 12 m kicker. |
| `game.js` edits collide with open PRs (42, 44, boss, flight) | Edits are small and local (one launch branch, three `arcAir` lines, pace multiplier, one new method). Rebase whichever lands second. |
| Phone performance | Instanced meshes only, no new textures, budgets tested in step 6. |
| Hoop reads as an obstacle | Lime inner ring and a shard trail through it; rim touch has no penalty. |

### Out of scope for this prototype

- Boss jumps and flight paths with course 2; live multiplayer rooms with course 2 (`COURSE_VERSION` untouched).
- The `?gfx=next` renderer.
- Changing the legacy course, `JUMP_SIZES`, or anything PR 42 touches.
- Narrowing the track, hips, wall rides as redirects, quarter pipes, banked turns.
- New terrain or rings in the chasm.
- Bots reacting to props (they follow arcs and funnels only).
- New art assets or textures; new audio files (existing sounds are re-pitched).
- Bail or crash states on props.
- Tutorial text for hoops.

### Critical Files for Implementation

- `/home/user/apex-drop/src/sim/planner.js`
- `/home/user/apex-drop/src/sim/game.js`
- `/home/user/apex-drop/src/sim/course.js`
- `/home/user/apex-drop/src/main.js`
- `/home/user/apex-drop/src/render/world.js`

New files the plan creates: `/home/user/apex-drop/src/sim/course2/{tuning,speed,arc,skeleton,biomes,generate,stunts,validate}.js`, `/home/user/apex-drop/src/render/stunts.js`, `/home/user/apex-drop/tests/course2-{legacy,math,terrain,arcs,opening,lanes,stunts}.test.mjs`, `/home/user/apex-drop/tools/course2/{report,shots}.mjs`. Also edited: `/home/user/apex-drop/src/sim/terrain.js`, `/home/user/apex-drop/src/sim/bots/brain.js`.
---

## Appendix: open assumptions from planning


- **Which flags the owner plays with.** I sized the alpine reference speed (52.3 m/s) between the live board (47.5) and balance v2 (57.6). If they only ever play one of them, set `V_HOME.alpine` to that value; nothing else changes.
- **Numbers are from a design script, not from the built game.** The diagnosis numbers were measured in the real sim. The new-course numbers (skeleton positions, lip speeds, peaks, landing angles) come from a standalone calculation that copies the game's speed model and arc formula. The landing test in step 3 is the real check.
- **Slow off-biome vehicles are carried through the air.** A board in the canyon rides at about half the reference speed; the arc launch moves it at 0.8x reference speed while airborne and gives its own speed back on landing. This is what makes every jump land, but it replaces the older "off-biome vehicles overshoot" idea from the course-redesign plan. Their air times are also the longest (board on the sunset XL: 2.19 s).
- **Terrain changing speed for everyone** (-14% to +15%) is a feel change the owner has not been asked about directly; the research doc listed it as an open question.
- **Boss jumps, flight and live multiplayer rooms are off with course 2** in this prototype; I chose that rather than design three integrations.
- **Stunt props are only drawn in the legacy renderer**; I say course 2 forces the legacy renderer. I did not read how `?gfx=next` picks its backend closely enough to promise that is a one-line change.
- **Overlap with unmerged PR 42** ("Slow the course a tad"): it edits the same legacy jumps and pace code. Course 2 does not depend on it, but whichever merges second will need a rebase in `game.js` and `planner.js`.
- **Bots** follow arc heights and funnels but still pass through props when off the line; I left that as is.
- **Second recipes** (alpine-B, canyon-B, sunset-B) reuse the same pieces as the verified A recipes in a different order, so their totals match; their individual jump fits were not run separately. A four-level recipe was tried and does not fit (benches shrink to half length), so three levels per biome is a hard limit.
- **Line references** for `game.js` come from my earlier read of main; a few were re-checked (bossAir lines, pace call, flag readers), the rest should be confirmed by the builder with a grep before editing.


---

## Addendum (owner request, 2026-12-03): speed ramps up biome by biome

The owner wants the first biome to be the slow one and each biome after it to be faster within a lap. The plan as written only ramps per lap (+4.5 m/s, `tierSpeedBonus`), and its sunset reference speed (63.7) is below canyon's (64.5), so this is added:

- `C2.BIOME_RAMP` by position in the lap: alpine 1.00, canyon 1.07, chasm 1.12, sunset 1.17.
- Runtime: `MountainTerrain.paceMul(s)` returns `paceMulForGrade(grade) * BIOME_RAMP[biome at s]` with course 2, so player and bots speed up biome by biome (cruise and accel).
- Design: `refSpeed` uses `V_HOME[biome] * BIOME_RAMP[b] + 4.5 * min(lap, 2)`. Because arcs are designed from `vRef`, jump distances, ramp lengths, aprons, funnels and feature spacing all stretch with the faster speed, while peak heights and air times stay in their class windows (they depend on `G_REF` and `T_CLASS`, not speed).
- Resulting reference cruise: alpine 52.3, canyon 69.0, sunset 74.5 (bench and face scale by the grade multiplier as before).
- If a class no longer fits its slot at the higher speed, the existing step-down rule applies; the tuning report must show sunset still gets its XL.
- Test: within a lap, the reference cruise on the deck strictly increases alpine < canyon < sunset; the zero-input board's average speed per biome increases in lap order.

## Addendum 2 (owner question, 2026-12-03): laps 2 and 3, when alpine comes round fast

- Every lap's plan is generated for that lap's speed: the reference cruise adds 4.5 m/s per lap (capped at lap 2; past that the arc clamp at 1.3 x vRef still lands every rider).
- Alpine on lap 2+ is entered at sunset speed. The speed budget now starts each biome at the speed the previous biome hands over (`max(own cruise, previous biome's cruise)` on the boundary grade), so the first bench's jump is sized for the carried speed (lap 1: about 55 to 59 m/s, lap 3: up to 77 m/s, versus 45 on lap 0), and later jumps for the speed after the bench has bled it off.
- Deck, pitch and carry stretch with the speed scale and roll-overs soften with its square (no crest launches at the faster speeds); class steps down only if a slot cannot fit.
- Test: alpine on laps 2 and 3, entered at sunset cruise on ski and board, zero input: every air at most 1.85 s and 8.8 m apex, at least two designed arcs, no wipeouts.
