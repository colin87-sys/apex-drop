# In-game before / after (plans/course-pacing section 10)

**Setup.** Chromium and Playwright (swiftshader) ran against `vite` dev servers on a
phone-landscape viewport, 844x390.
- **Before** is base commit 8d35351, from a git worktree.
- **After** is this branch, round 2. That round added constant-time air for air v1, ramps sized
  at ride speed, longer landings, more long rails and boss-build shard lines.

**The probe.** It is the coordinator's `scripts/ingame-probe.cjs`, extended as
`scripts/ingame-probe-v2.cjs` in the project files. It steps the page's own
`__apexDrop.game` at 1/60 s, using `controls.sample()` plus a line-following steer. Each biome
is ridden on its home vehicle, with no pops and no boost.

**Runs.**
- Live means no flags: 90 s, 2 runs before and 3 after.
- Test means `?air=2&handling=2&balance=2&boss=1`: 120 s so the boss lap completes, 2 runs
  before and 4 after.
- Live flags run air v1, the default.

**How each row is measured.**
- **Ramp:** from the first `onKicker` tick to leaving the kicker. Touches under 0.1 s and
  side entries under 0.5 s are left out.
- **Air:** from launch to touchdown. Peak is `g.h`, the height over the ground under the rider.
- **Gap:** from the touchdown or rail end of a big feature to the first contact with the next
  big feature, counted only under 4 s.
- **Grades:** taken from the game's `landingGrade` event.

| Measure | Before live | Before test | After live | After test | Pass after | Result |
|---|---|---|---|---|---|---|
| Ramp, S / M table | | - / 0.18 | 0.60 / 0.78 | 0.50 / 0.67 | 0.5-0.7 / 0.65-0.9 | PASS |
| Ramp, L table | 0.18-0.25 | 0.22 | 0.88-0.95 | 0.77-0.93 | 0.8-1.05 | PASS (one 0.77 on test) |
| Ramp, XL table | 0.25-0.40 | 0.23-0.32 | 1.07-1.18 | 0.87-1.08 | 0.9-1.2 | PASS (two 0.87 on test) |
| Boss lip | | 0.72-0.82 | | 0.72-0.82 | unchanged | PASS |
| Air M / L / XL | - / 1.18-1.43 / 1.58-1.77 | 1.68 / 1.95 / 2.18-2.28 | 1.17 / 1.42-1.47 / **1.53-1.57** | 1.18 / 1.35-1.80 / 1.78-2.18 | 1.1-1.55 / 1.4-1.9 / 1.7-2.4 | test PASS; live M and L PASS, **XL 0.15 s under on purpose** (see note 1) |
| Peak over the ground, XL | 7.9-9.0 m | 22.8-26.1 m | **13.2-13.9 m** | 9.6-13.5 m | 9-14 m | PASS on both (was 20.5-25.7 m live in round 1) |
| Peak over the ground, L | 5.6-7.3 m | 13.7 m | 10.7-10.9 m | 6.8-9.4 m | | (was 13.7-16.4 m live) |
| Ramp / air, tables | 0.13-0.25 | 0.10-0.14 | 0.62-0.76 | 0.48-0.58 | >= 0.5 | PASS (two at 0.48 on test) |
| Landing grades, tables | 4 sweet, 3 flat | 4 flat, 2 none | 11 sweet | 13 sweet, 3 deep | >= 80 % sweet or deep, 0 flat, 0 knuckle | PASS: 27 of 27 sweet or deep, 0 knuckle, 0 flat |
| Rail grind | 0.27-0.88, median 0.5 | 0.23-0.67, median 0.4 | 1.53-3.68, median about 2.1 (16 rails) | 0.97-3.25, median about 1.6 (26) | 0.8-3.2, median 1.6-2.0, >= 2 of 10 over 2.5 s | long share PASS (9 of 42 over 2.5 s, 21 %; round 1 had 2 of 23). Edges: 2 slow alpine live grinds of 3.28 / 3.68 s on 165-175 m rails, and live median 2.1 |
| Gap from a big feature to the next | 0.02-0.35 | 0.00 | 1.42-2.48 | 0.92-2.17, median about 1.3 | 1.1-1.8 | test PASS. Live runs 0.3-0.5 s long because air v1 now lands that much earlier on the same course |
| Arrival calm (first contact with a big feature) | 2.1-9.6 | 1.1-19.9 | alpine 2.3-3.2, others 3.2-13.7 | alpine 2.1-2.8, canyon 3.0-8.7, sunset 3.3-8.5 | 2.5-3.8 | partly. The probe counts only what its line contacts. The planner gives 3.2-3.6 s in every ground biome after lap 0 (30 seeds) |
| Big features per 30 s of ground biome (probe contacts) | 3.8-4.7 | 4.7-5.3 | 3.5-4.9 | 3.8-4.6 | 5-7 | not comparable (probe contacts, not the course). Planner: 3-4 per 15-20 s visit, about 4.5-7.5 per 30 s |
| APEX meter at the boss lip, #1 / #2 / #4 | | sim 0.152 / 0.441 / 0.830 | | sim 0.150 / 0.460 / 0.857 | within 15 % | PASS: -1 / +4 / +3 % in a deterministic sim ride (4 seeds, same line on both builds). In-game, 2 runs per side: +24 / +26 / +26 %, but one build's runs spread up to 40 % |
| Boss tiers, air, landing | | PRO 3.76, ROOKIE 3.06, ROOKIE 3.54, clean | | PRO 3.75, ROOKIE 3.07, ROOKIE 3.53, clean | identical | PASS (also identical lip-relative in `tests/golden/boss-jumps.json`) |
| Lap time | 52.2-52.6 s | 91.5-93.2 s | 71.2-72.6 s | 109.8-111.0 s | A + B: +30 to +40 % | live +37 % PASS; boss lap +19 %, as section 7 estimated (89 to 106 s) |
| Opening fork kicker | | | not hit by the line-follower | | 0.7-0.9 s, 1.0-1.6 s | not verified in-game. Planner: 0.80 s ramp, 1.12 s v1 air, 1.6 s float |
| Kicker and rail meshes | | | screenshots | | reads as a jump / one rail | PASS by eye (`after/*.png`; kicker and rail shots retaken for round 2, `jump-set.png` is from round 1) |
| Frame time, low tier | | | | | <= +5 % | not measured (swiftshader) |
| Rift: calm deck after the Out | | | | | 3.5-4.5 s | not measured in-game |

## Notes

1. **Air v1 (the default flags) is aimed at a constant air time.** Each table's landing is
   designed for its float (air v2) arc. Before this round, a v1 rider was launched to that same
   distance without the float, so 2.2 s of air at GRAVITY 31 peaked 21-26 m over the ground.
   - **The fix.** v1 now gets its own air time `airT1`, and the knuckle moves up the deck so
     even the slowest in-band v1 rider lands sweet. The air times are S 0.85, M 1.15, L 1.45 and
     XL 1.55 s. The v2 landing line still runs through the v2 design touchdown, so v2 air and
     peaks are unchanged.
   - **Why XL sits at 1.55 s.** A 1.7 s XL air cannot also peak under 14 m with an 8 m lip:
     live riders cruise at the bottom of the band, where 1.7 s peaks at 15.6-15.9 m. XL
     `airT1` 1.55 keeps every in-band speed at or under 14.0 m.
   - **Trade-off.** v1 XL air is 1.55 s, under the 1.7 s floor. The height was the owner's
     complaint.
2. **Ramps** are sized at each biome's `rampSpeed`, the speed riders really carry up a ramp:
   alpine 49, canyon 64, sunset 64 m/s. Before, they were sized at band centre (56 / 70 / 73).
   Round 1's misses were systematic, not a few hundredths: alpine live riders climb at 46 m/s
   and test riders at 56.5. The two flag sets differ by up to 23 %, so one ramp length cannot
   center both, and the test-flag edges (0.77 / 0.87) are what remains.
3. **The round 1 knuckle** (an L table on test flags) did not come back in 7 runs (27 tables),
   and every launch was logged at the lip on the centre line. The longer landing gives slow
   riders room. It was not a steering artifact the probe could show.
4. Screenshots were taken at deviceScaleFactor 2 from the rider camera and are in
   `/mnt/project-files/course-pacing/after/`.
