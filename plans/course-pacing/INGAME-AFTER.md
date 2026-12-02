# In-game before / after (plans/course-pacing section 10)

Chromium + Playwright (swiftshader) against `vite` dev servers, phone-landscape viewport 844x390.
**Before** = base commit 8d35351 (a git worktree on port 4174); **after** = this branch at
0c57a10 (Phase A + B, port 4173). The probe is the coordinator's `scripts/ingame-probe.cjs`,
extended (`scripts/ingame-probe-v2.cjs` in the project files). It
steps the real page's `__apexDrop.game` at 1/60 s with the page's own `controls.sample()` plus a
line-following steer, home vehicle per biome, with no pops and no boost. Each flag set ran twice
(the page's own frame loop makes runs differ slightly), and the numbers below pool both runs.
Live = no flags, 90 s. Test = `?air=2&handling=2&balance=2&boss=1`, 120 s, so that the boss lap
completes.

Ramp = first `onKicker` tick to leaving it, and contacts under 0.1 s are not counted. Air = air
start to touchdown, with the peak taken from `g.h` (height over the ground under the rider).
Gap = touchdown or rail end of a big feature to the first contact with the next big feature
(table, fork, rail, pipe), counted when under 4 s. Grades come from the game's `landingGrade`
event.

| Measure | Before live | Before test | After live | After test | Pass after | Result |
|---|---|---|---|---|---|---|
| Ramp time, M table | n/a | 0.18 | n/a | 0.73 | 0.65-0.9 | PASS |
| Ramp time, L table | 0.18-0.25 | 0.22 | 1.07-1.17 | 0.87-1.07 | 0.8-1.05 | FAIL (3 of 6 over, by up to 0.12 s; live riders reach the ramp 6-10 m/s under band centre) |
| Ramp time, XL table | 0.25-0.40 | 0.23-0.32 | 1.22-1.33 | 1.00-1.22 | 0.9-1.2 | FAIL on live (6 of 6 at 1.22-1.33); test 3 of 4 |
| Boss lip | n/a | 0.72-0.82 | n/a | 0.72-0.80 | unchanged | PASS |
| Air M / L / XL | - / 1.18-1.43 / 1.58-1.77 | 1.68 / 1.95 / 2.18-2.28 | - / 1.72-1.92 / 2.17-2.42 | 1.23 / 1.23-1.77 / 1.88-2.23 | 1.1-1.55 / 1.4-1.9 / 1.7-2.4 | PASS with edges: 1 L at 1.92 and 1 XL at 2.42 on live; 1 L at 1.23 on test (the knuckle) |
| Ramp / air, tables | 0.13-0.25 | 0.10-0.14 | 0.55-0.62 | 0.53-0.70 | >= 0.5 | PASS |
| Peak over the ground, XL | 7.9-9.0 m | 22.8-26.1 m | **20.5-25.7 m** | 9.6-14.2 m | 9-14 m | **FAIL on live flags** (air v1); test PASS (14.2 at the edge) |
| Peak over the ground, L | 5.6-7.3 m | 13.7 m | 13.7-16.4 m | 6.9-8.9 m | (8.1 m design) | live is high, see note 1 |
| Landing grades, tables | 4 sweet, 3 flat (7) | 0 sweet, 4 flat, 2 none (6) | 8 sweet (8) | 5 sweet, 3 deep, 1 knuckle (9) | >= 80 % sweet or deep, 0 flat, 0 knuckle | 16 of 17 sweet or deep, 0 flat; FAIL on the zero-knuckle rule (1 knuckle) |
| Rail grind | 0.27-0.88, median 0.5 (20 rails) | 0.23-0.67, median 0.4 (27) | 1.45-3.02, median 1.9 (10) | 1.25-2.90, median 1.7 (13) | 0.8-3.2, median 1.6-2.0, >= 2 of 10 over 2.5 s | median PASS; long-rail share FAIL in-game (2 of 23 over 2.5 s, 9 %; the planner has 16-18 % at 2.6 s or more and the line-follower picks the nearest rail) |
| Gap from a big feature to the next (second run) | 0.02-0.35 | 0.00 | 1.43-1.67 | 0.82-1.17 | 1.1-1.8 | live PASS; test 2 of 3 (one 0.82 on the XL to rail) |
| Arrival calm (first contact with a big feature) | 2.1-9.6 | 1.1-19.9 | alpine 2.2-3.2, canyon 2.9-7.8, sunset 9.1-9.3 | alpine 2.2-5.2, canyon 3.2-6.8, sunset 1.3-8.3 | 2.5-3.8 | partly: the probe counts only what its line contacts and does not count bowl drop-ins or smash rows. The planner gives 3.2-3.6 s in every ground biome after lap 0 (30 seeds) |
| Big features per 30 s of ground biome (probe contacts) | 3.8-4.7 | 4.7-5.3 | 3.4-3.8 | 4.1-4.3 | 5-7 | not comparable: the probe counts its own contacts, not the course. Planner: 3-4 big features per 15-20 s visit, which is 4.5-7.5 per 30 s |
| APEX meter at the boss lip (#1 / #2 / #4, mean of 2 runs) | | 0.156 / 0.442 / 0.748 | | 0.139 / 0.427 / 0.768 | within 15 % | PASS (-11 / -3 / +3 %; single runs vary up to 28 %) |
| Boss tiers, air, landing | | PRO 3.76 s, ROOKIE 3.06 s, ROOKIE 3.54 s, all clean | | PRO 3.76 s, ROOKIE 3.06 s, ROOKIE 3.54 s, all clean | identical | PASS (also identical lip-relative in `tests/golden/boss-jumps.json`) |
| Lap time | 52.2-52.6 s | 91.5-93.2 s | 71.3-71.4 s | 110.0-110.8 s | A + B: +30 to +40 % | live +36 % PASS; boss lap +19 %, which matches the plan's own section 7 estimate (89 to 106 s) |
| Opening fork kicker: ramp, air | | | not hit by the line-follower | | 0.7-0.9, 1.0-1.6 | not verified in-game. Planner: 0.80 s ramp, 1.12 s air (v1), 1.6 s (float) |
| Kicker and rail meshes | | | screenshots | | ramp reads as a jump; long rail reads as one rail | PASS by eye (`after/kicker-lip-approach.png`, `after/long-rail-approach.png`, `after/long-rail.png`, `after/jump-set.png`) |
| Frame time, low tier | | | | | <= +5 % | not measured (swiftshader in a container does not give a meaningful frame time) |
| Rift: calm deck after the Out | | | | | 3.5-4.5 s | not measured in-game. Rollers and a side hit start 40 m after the gap end (`pRift` rest) |

## Notes

1. **Default flags (air v1) fly tables high.** Each table is designed for its air time with
   the air v2 float. A v1 rider is launched by the same speed solver to the same landing, and
   under GRAVITY 31 with no float, 2.2 s of air over a 10 m step-down needs an apex about 15 m
   above the lip. So XL peaks at 21-26 m over the ground on live flags, where it was 8-9 m
   before. That is the height air v2 riders flew before this change. The landing is sweet every
   time (8 of 8). The plan forbids changing gravity and the float. If the owner finds this too
   high, the lever is a shorter v1 air (for example XL `airT` 1.7 and L 1.4) or a lower v1
   launch target. Both need a decision.
2. Ramp times run long on live flags because the live rider reaches the ramp under the band
   centre that the ramp length is sized for (alpine L: 53 m at 56 m/s, ridden at about 48 m/s).
3. Screenshots were taken at deviceScaleFactor 2 from the rider camera and are in
   `/mnt/project-files/course-pacing/after/`.
