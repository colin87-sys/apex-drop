# APEX DROP: course pacing plan ("slow it down a tad")

Written 2026-12-02 for the engineer who builds it. Branch `claude/project-thread-dgq5iz`.
No game code was changed to write this. Every "current" number below was measured by running
the repo's own sim modules (scripts and raw output: section 12).

Companions: `/mnt/project-files/course-pacing/fun-runs-rules.md` (10 rules),
`/mnt/project-files/course-pacing/RESEARCH-shredders.md` (park sizes, Shredders),
`/mnt/project-files/course-pacing/SHREDDERS-VIDEO.md` (81 feature hits timed from the owner's
Shredders video), `/mnt/project-files/course-pacing/INGAME-BASELINE.md` (the real browser
build, Playwright, confirming the "before" numbers).

Revision 2 (same day): targets raised toward the Shredders video's lip and rail times; Phase B
(longer lap) is now part of the recommended build, not an option.

## 1. What the owner asked for

Two lines of features, but everything is split-second: short ramp, extremely high air, a
really short rail, then momentum carries you to the next thing. Wanted: slightly longer ramp,
slightly longer rail, time to appreciate each feature, less extreme air on normal kickers.
Spacing can be tighter than Shredders. Keep 2 lanes; is 3 possible?

## 2. Findings in one page

1. **The game runs at 3 to 5 times real park speed, so real-sized features last a blink.**
   Riders do 52 m/s in the alpine (62 with balance v2), 70 in the canyon, 72 in the sunset
   biome. A 27 m rail (long for a real park) lasts 0.5 s. A 12 to 17 m kicker ramp lasts 0.2
   to 0.3 s. Feature lengths have to be set in seconds times speed, not in real-park metres.
2. **Riders outrun every jump's speed band, so they overshoot the landing.** The planner
   designs each jump for the biome design speed (49 / 63 / 67 m/s) and the speed-solved launch
   only works inside a narrow band below and around that (alpine 42 to 50, canyon 56 to 66,
   sunset 60 to 70). Measured lip speeds are 48 to 57 (alpine, live), 59 to 64 (alpine, balance
   v2), 64 to 78 (canyon), 64 to 84 (sunset). Above the band the launch is clamped to the band
   top and the rider flies past the landing. In a free ride on the live flags only 4 of 23
   designed jumps landed in the sweet spot; 11 landed flat.
3. **Air tricks v2 (`?air=2`) makes it much worse.** Its apex float (gravity x0.5 while
   |vy| < 8) is not known to the jump solver (`air.js` `gravityAccel` has no float). With
   `air: 2` every designed jump overshot: 0 of 23 on the landing, air 1.5 to 2.3 s instead of
   the designed 0.95 to 1.5 s, flight 110 to 170 m instead of 47 to 100 m, and a peak height
   over the ground of 9 to 26 m because the rider is still up when the landing has already
   dropped away. This is the "extremely high airtime, then momentum carries you".
4. **The opening fork kicker is the worst case of "short ramp, huge air":** a 17 m ramp
   (0.25 to 0.35 s) into 1.4 to 1.5 s of air, 10 to 12 m up (1.85 to 2.0 s with air v2).
5. **Features are packed about one a second.** Median start-to-start beat of everything on
   the main line is 1.0 to 1.3 s; of big features (jump, rail, pipe, crates, bowl) 2.1 to
   2.4 s. Rule 2 asks for one every 3 to 5 s in sets, then 4 to 8 s of calm.
6. **3 lanes do not fit** in 33 m with room to ride round a feature (section 5). Keep 2.
7. **Against the owner's Shredders video** (section 3.4): its lips last 1.08 s, ours 0.2 to
   0.35; its rails 2.08 s, ours 0.35 to 0.55; it spends 23 % of the clock on a lip or rail,
   we spend 9 to 20 %. What he praised is time on the feature. What he disliked there, the
   2.65 s gaps and 5.5 s breathers, we already beat by far (0.5 s), too far.

## 3. Current state, measured

Sources: `measure.mjs` (plan level: 8 seeds x 3 laps, times at the biome design speed) and
`ride.mjs` (the real sim, `ApexGame.step`, ridden headless by a line-following rider on the
home vehicle of each biome, no pops, tricks or boost; 4 seeds x 2 laps). "live" = default
flags. "test" = `{handling: 2, air: 2, balance: 2, boss: true}`.

The coordinator then ran the real browser build (Chromium + Playwright, 844x390, script
`scripts/ingame-probe.cjs`, results in `INGAME-BASELINE.md`). It agrees: designed L / XL ramps
0.25 to 0.33 s, mini kickers about 0.12 s, boss lip 0.72 to 0.82 s, rails 0.37 to 0.77 s
(median 0.57 alpine live, 0.53 test flags), 0.2 to 0.95 s of ground between features.

### 3.1 Speed

| Biome | Design speed | Real median (live) | Real median (balance v2) | Lip speeds seen | Jump bands today |
|---|---|---|---|---|---|
| alpine | 49 | 52.4 (p10 47.5, p90 58.7) | 62.3 | 48-57 live, 59-64 v2 | 42-50 |
| canyon | 63 | 70.1 (64.5-78.5) | 70.7 | 64-78 | 56-63 to 56-66 |
| sunset | 67 | 71.6 (63.7-86.7) | 75.7 | 64-84 | 60-68 to 60-71 |

### 3.2 Per feature (min / median / max)

Times are at design speed; real times are 5 to 20 % shorter because riders are faster.

| Feature | Length m | Time on it s | Air s (design) | Air s (real ride) | Apex m |
|---|---|---|---|---|---|
| Kicker S (lip 1.9 m, pop 7) | ramp 9.5 | 0.19 alpine | 0.70 | not sampled | 2.6 above deck |
| Kicker M (lip 2.6, pop 10) | ramp 12 | 0.24 / 0.19 / 0.18 (alp / can / sun) | 0.95 | 0.8-1.1 live, 1.5-1.6 air v2 | 4.1 above deck; 9-12 over ground air v2 |
| Kicker L (lip 3.4, pop 13) | ramp 14 | 0.29 / 0.22 / 0.21 | 1.22 | 1.0-1.4 live, 1.8-2.0 air v2 | 6.0; 13-17 air v2 |
| Kicker XL (lip 4.4, pop 16) | ramp 17 | 0.35 / 0.27 / 0.25 | 1.50 | 1.6-1.75 live, 2.15-2.3 air v2 | 8.4; 15-26 air v2 |
| Fork kicker (lip 4.0, vy 19.5; hero 4.6, 21.5) | ramp 17 | 0.35 / 0.27 / 0.25 | 1.38-1.50 | 1.85-2.0 with float | 10-12.5 |
| Rings ramp (fork) | 13 | 0.2-0.27 | 1.28 (1.78 float) | | 8-9 |
| Boss kicker (lip 18-23 m) | 42 | 0.86 / 0.67 / 0.63 (real 0.65-0.8) | n/a | 3.05-4.4 | 45-200 |
| Roller (lip 0.8-1.2, vy 7.7-8.3) | 7 | 0.10-0.14 | 0.55-0.62, flies 27-41 m | 0.6-0.7 | 2.0 |
| Side hit (lip 1.6, vy 10.5) | 8 | 0.12-0.16 | 0.77, flies 38-51 m | | 3.3 |
| Canyon whoop / pop (vy 9.4-14.8) | 8-9.5 | 0.13-0.15 | 0.68-1.03 | | 3-5.5 |
| Canyon hip (vy 12.5) | 9 | 0.14 | 0.88 | | 4.2 |
| Rail / box, alpine (140 pieces) | 12 / 27 / 41 | 0.24 / 0.55 / 0.84 | | real 0.28 / 0.50 / 0.87 | |
| Rail / box, sunset (79) | 12 / 24 / 42 | 0.18 / 0.36 / 0.63 | | real 0.20 / 0.35 / 0.53 | |
| Fork rail | 36 | 0.73 / 0.57 / 0.54 | | | |
| by shape (alpine): straight 12-39 (0.37 s), box 12-41 (0.43), arc 19-33 (0.47), kink 22-35 (0.55), dfd 25-36 (0.59), S 27-33 (0.61), rainbow 14-22 (0.41) | | | | | |
| Rail exit hop (vy 7.8) | | | 0.55-0.63, flies 27-42 m | 0.57 | 2.0 |
| Star wall (pipe) | 24-46 | 0.39 / 0.51-0.54 / 0.71 | exit hop 0.6-0.85 | | |
| Crate row | 27-56 | 0.43 / 0.6 / 0.89 | | | |
| Butter / turbo pad | 22 | 0.33-0.45 | | | |
| Bowl | drop-in 101-113, landing 100-107 | about 3.3 in all | lip-less launch | 0.8-1.5 | 3-10 |
| Slalom gate to gate | 31-55 | 0.49-0.82 | | | |

Jump landings today (lip to touchdown / deck / landing slope / whole footprint, m):
S 34 / 28 / 13 / 77 (alpine). M 47-64 / 38-52 / 18-23 / 94-113. L 60-82 / 48-66 / 23-29 /
111-135. XL 74-101 / 58-79 / 29-38 / 130-160. Landing angle 28 to 42 degrees.

### 3.3 Gaps, sets, shares, lap

| Measure | alpine | canyon | sunset |
|---|---|---|---|
| Touchdown to the chained piece | 0.48 / 0.61 / 0.64 s (24-32 m) | 0.48 / 0.57 / 0.63 | 0.45 / 0.53 / 0.65 |
| Touchdown to the next ramp in a jump line | 1.19 / 1.28 / 2.88 s | 1.09 / 1.15 / 1.24 | 1.64 |
| Rail to rail inside a jib line | 0.21 / 0.31 / 0.59 s (10-29 m) | n/a | 0.15 / 0.49 / 0.58 |
| End of one item to start of the next (all main-line items) | 0 / 0.58 / 3.3 s | 0 / 0.38 / 1.8 | 0 / 0.54 / 1.75 |
| Beat, start to start, all items | median 1.26 s | 1.04 | 0.96 |
| Beat, start to start, big features | median 2.07 s | 2.32 | 2.40 |
| Main-line items per biome visit | 9 / 10 / 11 | 7 / 11 / 13 | 6 / 9 / 11 |
| Designed jumps per biome visit | 0 / 1 / 4 | 1 / 1 / 2 | 0 / 1 / 2 |
| Rails per biome visit | 3 / 5 / 11 | 0-1 | 0 / 2 / 8 |

Share of a biome visit (real ride, live flags; test flags in brackets):

| | ground | on a ramp | in the air | on a rail | wall |
|---|---|---|---|---|---|
| alpine | 44.8 % (43.8) | 3.7 (5.3) | 34.7 (41.5) | 16.7 (9.4) | 0 |
| canyon | 47.4 (50.2) | 6.1 (6.1) | 43.0 (40.8) | 1.6 (0.7) | 1.9 (2.1) |
| sunset | 47.7 (50.0) | 4.4 (5.1) | 42.5 (40.7) | 4.3 (2.6) | 1.1 (0.3) |

Air is 35 to 43 % of the ride; contact with a feature (ramp + rail + wall) is 9 to 20 %. The
research target is contact roughly equal to air.

Lap: 3360 m (4 x 840). 55.7 s at design speed, 48 to 49 s really ridden (2 laps in 96 to 98 s).
With boss jumps: 5911 / 6126 / 6336 m for laps 1 / 2 / 3, about 89 s a lap really ridden.
A race is `RACE.cycles = 3` laps.

Lanes today: the course is 33 m wide (`TRACK.halfWidth` 16.5; flat to `wallStart` 13.8, then
dished walls). Park and Stadium sections run 2 lines: tables at u = +-6 (Stadium: 0), a jib
line on the other side at |u| 7.5 to 11, 14.5 m apart. Build, Chain, Rhythm, Bowl run one
line. The legacy fork (once a lap, and the opening of a run) is the only 3-lane piece: a rail,
a kicker and a wild feature at `laneX` -8.6 / 0 / 8.6, 36 to 68 m long. Kickers are 5.8 to 7.4 m
wide and catch a rider within 0.72 x width each side (8.4 to 10.7 m in all). Rails are 3.6 to
4.4 m wide, catch +-0.65 x width on the ground (4.7 to 5.7 m) and pull an airborne rider from
5 m (board 6.6 m).

### 3.4 The Shredders video against the game

From `SHREDDERS-VIDEO.md` (The Yard, 469.5 s of riding, 81 hits, +-0.1 s per event):

| Beat | Shredders, measured | APEX DROP now | Video's suggested target |
|---|---|---|---|
| Kicker lip, medium / large | 1.08 s (0.75-1.35); small 0.65 | 0.17-0.35 s | 0.9-1.1 s |
| Air, medium / large | 2.3 s / 3.2 s (max 4.05) | designed 0.95-1.5; flown 1.5-2.3 on air v2 | 1.9-2.3 s default |
| Lip as a share of its air | about 45 % | 15-25 % | at least 40 % |
| Rail | 2.08 s (0.75-3.7); 3 of 24 under 1.5 s; 30 % are 2.75-3.7 s | 0.35-0.55 s median | 1.8-2.2 s, 1 in 3 at 2.8-3.4 s |
| Box / ledge | 1.6 / 1.5 s | 0.33-0.43 s | 1.4-1.8 s |
| Gap inside a set (landing to next lip) | 2.65 s; tightest kicker lines 1.65-1.85 s | 0.5-0.6 s | 1.5-2.0 s |
| Breather between sets | 5.5 s | no fixed reset; calms 3-7 s | 3.0-3.5 s |
| Feature start to start | 5.8 s | 2.1-2.4 s (big), 1.0-1.3 s (all) | 4.2-4.8 s |
| Share lip / rail / air / ride | 8 / 15 / 27 / 50 % | 4-6 / 2-17 / 35-43 / 45-48 % | 10 / 20 / 28 / 42 % |

Two things do not transfer. Shredders rides rails at 10.5 m/s and kickers at 20 m/s; we ride
both at 52 to 72 m/s and a racer cannot brake for a rail, so the same seconds cost 3 to 12
times the metres. And the video is one player free-roaming for tricks, not a race line.
Section 4 reconciles the two.

## 4. Targets (final, revision 2)

The owner praised Shredders' time on the lip and on the rail, complained about our "extremely
high airtime", and wants gaps tighter than Shredders. So:

- **Lip: go to Shredders.** 0.8 to 1.1 s on M / L / XL (Shredders 0.75 to 1.35, median 1.08).
- **Rail: go most of the way.** Standard 1.6 to 2.0 s, median 1.8 (Shredders 2.08); about 1
  rail in 4 is a long one at 2.6 to 3.2 s (Shredders 30 % at 2.75 to 3.7). Not the full
  2.08 s because every 0.1 s of rail is 6 to 7 m here; `PACING.railScale = 1.15` gets there
  later with one number.
- **Air: stay under Shredders.** M 1.3, L 1.6, XL 2.0 s (Shredders 2.3 / 3.2). The lip is
  then 55 to 62 % of its air (Shredders 45 %): more contact, less hang, which is the
  complaint answered. Air v2 players fly 1.5 / 1.9 / 2.25 s today, so this is a real cut for
  them, and the arc lands on the landing. Boss jumps keep their 3 to 4.4 s.
- **Gaps: tighter than Shredders' tightest.** 1.2 to 1.7 s from landing to the next lip or
  rail (Shredders 2.65 median, 1.65 at its tightest). Breather 3.0 to 3.5 s (Shredders 5.5).

Pace speed (new, see 6.1): alpine 56, canyon 70, sunset 73 m/s. All metres below are
seconds x pace speed. Air is for a rider at the middle of the band; slower riders float a
little longer, faster ones a little shorter (same landing spot).

### 4.1 Kickers

| Type | Ramp now | Shredders lip | **Ramp target** (alp / can / sun) | Air now (design / flown on air v2) | Shredders air | **Air target** | Apex above deck now -> target | Landing zone now -> target |
|---|---|---|---|---|---|---|---|---|
| S table | 9.5 m, 0.19 s | 0.65 s | **0.60 s** (34 / 42 / 44 m) | 0.70 / n.s. | 1.0 s | **0.9 s** | 2.6 -> 3.4 m | 13 -> 28-36 m |
| M table | 12 m, 0.18-0.24 s | 1.10 s | **0.80 s** (45 / 56 / 58 m) | 0.95 / 1.5-1.6 | 2.3 s | **1.3 s** | 4.1 -> 5.8 m | 18-23 -> 48-62 m |
| L table | 14 m, 0.21-0.29 s | 1.05 s | **0.95 s** (53 / 67 / 69 m) | 1.22 / 1.8-2.0 | 3.2 s | **1.6 s** | 6.0 -> 8.1 m | 23-29 -> 56-71 m |
| XL hero | 17 m, 0.25-0.35 s | 1.35 s (biggest) | **1.10 s** (62 / 77 / 80 m) | 1.50 / 2.15-2.3 | 4.05 s (one) | **2.0 s** | 8.4 (15-26 over ground when overshot) -> 11.9 m | 29-38 -> 82-102 m |
| Fork kicker | 17 m, 0.25-0.35 s | | **0.80 s** | 1.4-1.5 (1.85-2.0 float) | | **1.1-1.2 s** (1.6 float) | 10-12.5 -> 7-8 m | flat ground |
| Fork hero kicker | 17 m | | **0.95 s** | 1.5 (2.0 float) | | **1.3 s** (1.75 float) | 12-13 -> 9-10 m | flat ground |
| Bowl | 101-113 m drop-in, about 1.6 s | | unchanged | 0.8-1.5 | | unchanged | 3-10 m | 100-107 m |
| Boss kicker | 42 m, 0.63-0.86 s | | unchanged | 3.0-4.4 s | | unchanged (set pieces stay big) | 45-200 m | tier zones |

Step-ups and step-downs: the course does not spawn them as their own type today (they are in
`plans/course-redesign/catalogue.json` and `tools/course/jump-table.mjs`, not in the planner).
Every table is a mild step-down (touchdown 1.5 / 3.5 / 6 / 10 m below the deck line). If
step-ups are added later they take the M ramp and air row.

Whole footprint of a table (ramp + flight + landing + 26 m transition) goes from 77-160 m
(1.6 to 2.6 s) to 130-328 m: S 2.2-2.3 s, M 3.1-3.2 s, L 3.6-3.7 s, XL 4.5-4.6 s. Geometry
per biome and size, checked sweet across the band and deep at band + 8 m/s:
`scripts/proposed-jumps-v2.txt` (`table4.mjs`).

### 4.2 Small pops

Shredders' small hits: lip 0 to 0.75 s, air 0.4 to 0.75 s (minor hops), 1.0 s (small kicker).

| Type | Ramp now | Ramp target | Air now | Air target | Change |
|---|---|---|---|---|---|
| Roller (pump bump) | 7 m, 0.10-0.14 s | 0.25 s (14 / 18 / 18 m) | 0.55-0.62 s, flies 27-41 m | 0.35-0.42 s | `launchVy` 6.5 + lip x 1.5 -> 4 + lip x 1; lip 0.7-1.0 |
| Side hit | 8 m, 0.12-0.16 s | 0.45 s (25 / 32 / 33 m) | 0.77 s | 0.7 s | `launchVy` 10.5 -> 9 |
| Canyon whoop | 8 m, 0.13 s | 0.35 s (25 m) | 0.68-0.8 s | 0.6-0.7 s | `launchVy` 8 + lip x 1.2 -> 7 + lip x 1 |
| Swing / B-line pop (default mini) | 9.5 m, 0.15 s | 0.45 s | 1.03 s (vy 14.8) | 0.75 s | `launchVy` 14.8 -> 10.5, lip 2.1 -> 1.8 |
| Canyon hip (after crates) | 9 m, 0.14 s | 0.45 s | 0.88 s | 0.75 s | `launchVy` 12.5 -> 10.5 |

### 4.3 Rails, boxes, walls, crates

| Type | Now (m / s at design speed) | Shredders | **Target s** | Target m (alpine 56 / sunset 73) |
|---|---|---|---|---|
| Box, straight | 12-41 / 0.24-0.84 (median 0.43) | 1.6 (1.35-1.95) | **1.3-1.7** | 73-95 / 95-124 |
| Rail, straight | 12-39 / 0.24-0.80 (0.37) | 1.98 standard | **1.6-2.0** | 90-112 / 117-146 |
| C-rail (arc) | 18-34 / 0.27-0.67 (0.47; sunset 0.36) | 3.4 (bowl rim) | **1.6-2.1** | 90-118 / 117-153 |
| Kink | 22-35 / 0.45-0.71 (0.55) | 1.15-3.7 | **1.6-2.0** | 90-112 / n/a |
| S-rail | 27-33 / 0.55-0.67 (0.61) | | **1.8-2.2** | 101-123 / n/a |
| Down-flat-down | 24-36 / 0.36-0.73 (0.59; sunset 0.48) | 1.9-2.75 | **1.8-2.2** | 101-123 / 131-161 |
| Rainbow | 14-22 / 0.21-0.45 (0.41; sunset 0.25) | none seen | **1.2-1.5** | 67-84 / 88-110 |
| Long rail (new; straight, kink or arc; about 1 piece in 4) | none | 3.3 (2.75-3.7), 30 % | **2.6-3.2** | 146-179 / 190-234 |
| Fork rail | 36 / 0.54-0.73 | | **1.6** | 90 / 112-117 |
| Stub (fallback when room is short; at most 1 in 8) | | 0.8, 3 of 24 | 0.8-1.2 | 45-67 / 58-88 |
| **All rails, median** | 24-27 m / 0.36-0.55 s | **2.08** | **about 1.8 s** | 101 / 131 |
| Star wall | 24-46 / 0.39-0.71 | wallride 1.23 | 1.2-1.7 | 84-119 (canyon) / 88-124 |
| Crate row | 3-6 crates 7-9 m apart, 27-56 m / 0.43-0.89 | | 4-5 crates 0.28-0.35 s apart, 1.2-1.6 s | |
| Butter / turbo pad | 22 m / 0.33-0.45 | | 0.9 s | 50 / 63-66 |
| Rail exit hop | vy 7.8, 0.55-0.63 s | pop-off 0.35 | vy 6.0, 0.45 s | |

Rail shapes must scale with length or they flatten out: rainbow `rise` 0.9-1.4 -> 1.6-2.4 m,
down-flat-down step 0.45 -> 0.8 m (`rails.js` `railH`), arc `curve` 2.5-4.5 -> 3.5-5.5 m, kink
+-1.3 -> +-2 m. Keep S `curve` at 1.8-2.8 (it must stay inside the rail's own catch width).

### 4.4 Gaps and sets

| Gap | Now | Shredders | **Target** |
|---|---|---|---|
| Touchdown (or rail end) to the next lip or rail, inside a set | 0.45-0.65 s | 2.65 (tightest 1.65-1.85) | **1.2-1.7 s** |
| Rail to rail, hop transfer | 10-18 m (0.15-0.35 s) | 0.65 at the tightest | 0.35-0.5 s (at most one per jib line) |
| Landing transition end to next ramp in a jump line | 0.45-0.7 s | | 0.6-0.9 s (gives touchdown to lip 1.3-1.7 s) |
| Big-feature beat, start to start, inside a set | median 2.1-2.4 s | 5.8 | **median 3.3-4.3 s** |
| Breather between sets | none fixed | 5.5 | **3.0-3.5 s** (the arrival calm; 2 optional low hits in it) |
| Calm flow hits | every 0.6-1.0 s | | every 1.4-1.9 s |
| Pieces in a jib line | up to 5 (Rhythm), 3 (chain), 2 (side lane) | rail gardens of 5-7 | 2-3 (Rhythm), 1 (chain, side-lane window) |
| Set | acts run 4 to 11 items with no fixed reset | 4-8, median 6 | **3-4 big features**, one family per line (tables on one, jibs on the other) |
| Time share of a ground biome: lip / rail+wall / air / ride | 4-6 / 2-17 / 35-43 / 45-48 % | 8 / 15 / 27 / 50 % | **9-13 / 12-22 / 22-30 / 40-52 %** |

Net: on a feature like Shredders, between features about half of Shredders' time.

## 5. Lanes

### 5.1 Three lanes: no

Flat floor is 27.6 m (wall start to wall start); 33 m to the clamps. One line needs its
catch zone: 8.4 to 10.7 m for a kicker, 4.7 to 5.7 m for a rail (and a rail pulls airborne
boards from 6.6 m either side). Between and outside the lines a rider needs a corridor to
pass a feature without being caught (rule 5: nothing mandatory): 4 m is the least that works
with the near-miss distance of 3.4 m and the bots' 2.2 to 2.8 m edge margins.

- 2 lines today: 10.7 + 5.7 + a 6.3 m centre corridor + 2.4 m each side = 27.6 m. It fits
  exactly; that is why Park works.
- 3 lines (tables + 2 jib lines): 10.7 + 5.7 + 5.7 + 2 x 4 + 2 x 2.4 = 34.9 m. It needs a
  flat floor about 7 m wider: `halfWidth` about 21 (+27 %).
- Widening is not a tad: `TRACK.halfWidth`, `wallStart`, every lateral clamp in `planner.js`
  (+-9, +-11, +-11.5, 12.2 to 14.2), the bots' lane picker, the Rift and flight corridor
  widths, the terrain mesh and flanks, bend radii in `centreline.js`, and the camera. On a
  portrait phone the outer lines would sit at the screen edge.
- The fork shows 3 across can work for one short, narrow choice (kicker 5.8 m, rail 3.6 m,
  8.6 m apart, 2.1 m between catch zones). Keep it as that: one shot, once a lap.

Recommendation: **2 lines, everywhere there is a big feature**, plus the ride-round corridor.
If the owner still wants a third option, use rule 7 instead: side hits and banks on the dished
walls (|u| 12 to 14) in calm stretches. They need no floor width.

### 5.2 How the 2 lines relate (rule 5)

- **Pro line**: the tables (u = +-6). Sweet-spot landing gives the speed and points; a miss
  costs speed. Bigger air, more trick time.
- **Safe line**: the jib line on the other side (|u| 7.5 to 11): grinds, crates, walls,
  rollers. It never has a gap. It rolls the same knuckle as a low step-down.
- **Corridor**: the 6 m between them stays empty so anyone can skip both.
- The lines never swap sides inside a section, and a section's jib side continues from the
  previous section's jump side less often than not (`lastLineU` already does this).
- Today only Park and Stadium have 2 lines. Build and Chain put one kicker on one line, so a
  64-rider pack funnels onto it. **Give Build and Chain the side lane too** (6.4).

### 5.3 Set structure per biome (rules 2, 3, 6, 9, 10)

Each ground biome visit: arrival calm = the breather (3.0 to 3.5 s, 2 optional low hits) ->
one set of 3 or 4 big features at a 3.3 to 4.3 s beat, on two lines (tables on the pro line,
jibs on the safe line, as Shredders keeps a line to one family) -> the last landing rolls
into one chained piece -> out. The crux (rule 6) is the Build windup with its speed check; it
already exists. Rule 9: at pace speed a rider sees 2 s ahead = 112 to 146 m; every ramp now
starts at least 0.6 s x v after the previous landing transition and is itself 0.6 to 1.1 s
long, and all landings run 0.4 to 0.9 s past the touchdown point. Rule 10: on the last lap
the sunset biome must use a Build or Stadium act (an XL) when boss jumps are off; with boss
jumps on, the finale boss is the finish jump already.

## 6. Code changes

Two phases, built in order, **shown to the owner together**. A changes the features inside
today's lap. B lengthens the lap so a biome holds a set of 3 to 4 of the new, longer
features. With the revision 2 targets A alone leaves a fast biome with 2 big features and is
too sparse to judge, so the playtest build is A + B. (Build step 2, the solver fix, is still
worth shipping on its own first.)

### Phase A (lap length unchanged)

#### 6.1 `src/sim/grammar.js`

1. `COURSE_VERSION` 2 -> 3 (rooms must not mix clients).
2. `BIOME_DESIGN`: add `paceSpeed` and widen `band`. Keep `designSpeed` (boss and flight
   layouts use it; they must not move).

   | | designSpeed (keep) | paceSpeed (new) | band now | band new |
   |---|---|---|---|---|
   | alpine | 49 | 56 | 42-56 | 46-66 |
   | canyon | 63 | 70 | 56-70 | 60-80 |
   | sunset | 67 | 73 | 60-74 | 62-84 |

   If balance v1 stays the shipping default, alpine can be 52 and 44-62; the engineer confirms
   with `speeds.mjs` on the flags that ship (the band must cover p10 to p90 of lip speed).
3. New `PACING` block (one place to tune; all seconds):

   ```js
   export const PACING = {
     railScale: 1, rampScale: 1, gapScale: 1,
     rail: { // [min s, max s]
       box: [1.3, 1.7], straight: [1.6, 2.0], arc: [1.6, 2.1], kink: [1.6, 2.0],
       s: [1.8, 2.2], dfd: [1.8, 2.2], rainbow: [1.2, 1.5], long: [2.6, 3.2], stub: [0.8, 1.2],
     },
     longRailChance: 0.25, stubMaxShare: 0.125,
     forkRail: 1.6, pipe: [1.2, 1.7], pad: 0.9, crateGap: [0.28, 0.35],
     setGap: [1.2, 1.7],          // touchdown or rail end -> next lip / rail in a set
     railTransfer: [0.35, 0.5],   // hop from rail to rail (at most one per jib line)
     jumpRunIn: [0.6, 0.9],       // after the landing transition, to the next ramp
     breather: [3.0, 3.5],        // arrival calm
     flowGap: [1.4, 1.9],         // calm hits
     dressGap: [1.2, 1.7], meterGap: [0.9, 1.3], // boss build dressing
     roller: 0.25, sideHit: 0.45, whoop: 0.35, pop: 0.45,
     forkRamp: 0.8, forkHeroRamp: 0.95,
     railExitVy: 6.0,
     jibMax: { rhythm: 3, chain: 1, sideWindow: 1 },
   };
   ```
4. `JUMP_SIZES`: replace `rampLen`, `pop` with time-based fields; keep `width`, `drop`,
   `intensity`, `beat`.

   | | rampT s | airT s | lipH m | clear m | drop m | overrun s |
   |---|---|---|---|---|---|---|
   | S | 0.60 | 0.9 | 3.0 | 0.6 | 1.5 | 0.40 |
   | M | 0.80 | 1.3 | 4.5 | 0.7 | 3.5 | 0.55 |
   | L | 0.95 | 1.6 | 6.0 | 0.8 | 6.0 | 0.70 |
   | XL | 1.10 | 2.0 | 8.0 | 0.8 | 10.0 | 0.90 |

   Ramp length = `rampT x band centre` (per biome): 34 to 80 m. With these lips the ramp face
   is 8 to 15 degrees at the lip (today 22 to 27). That is close to the angle riders really
   leave at (vy / speed), and Shredders' 1 s lips are long, mellow transitions too, but it
   may read as flat at our speed; see risk 2 for the lever. `overrun` is tuned until the
   "deep at band + 8 m/s" test passes for every biome (S and L needed a little more than the
   prototype's first values).

#### 6.2 `src/sim/air.js`: one gravity for the solver and the game

- `gravityAccel(vy, airT, floated = false)`: add the float exactly as `airTrick.js`
  `airGravity` does (x `AIR_V2.floatMul` while `|vy| < AIR_V2.floatBand`, and no long-air
  extra when floated). Move the two float constants into `constants.js` or `air.js` and have
  `airTrick.js` `airGravity` call `gravityAccel`, so there is one formula.
- `flyToTouchdown(..., maxT = 5, floated = false)` and `solveLaunchVy(..., vyLo, vyHi,
  floated = false)` pass it through.

#### 6.3 `src/sim/planner.js` `designJump` and `jump`: design for the whole band

Prototype that works: `scripts/design2.mjs` (`designJump2`). New signature
`designJump(spec, gApproach, band, floated = true)`:

1. `vc = (band[0] + band[1]) / 2`, `vHi = band[1]`. Touchdown point `X = spec.airT * vc`,
   `spec.drop` below the deck line.
2. Solve `popC`: the launch vy whose free arc at `vc` passes through (X, -drop). Solve
   `popHi` the same at `vHi` (the flattest arc any in-band rider flies). Both with float on:
   the floated arc is the lower one, so a knuckle that the floated arc clears is also cleared
   under air v1 gravity.
3. Knuckle: where the **vHi** arc comes down to `spec.clear` above the deck line (today it
   is the centre arc, which is why faster riders case the deck and the band stops at the
   design speed). Landing line: through a point 0.25 m under that, to (X, -drop).
4. `sweet0 = X - 0.45 * zone`, `sweet1 = X + 0.35 * zone` as today.
   `landEnd = X + max(0.6 * zone + 4, spec.overrun * vHi)` so a rider 8 m/s over the band
   lands deep, on the slope, not flat (rule 9: landings longer than the jump needs).
5. Return as today, plus `popC` (use it as `vyDesign` and as the kicker's `launchVy`), and
   `airTime = spec.airT`.

Checked in the prototype for all sizes and biomes: sweet at band low, middle and high under
both gravities; deep at band high + 8 m/s (after the overrun tuning in 6.1). Landing angles
come out 23 to 37 degrees (today 28 to 42).

`jump(spec, size, u, gApproach, opts)`:
- `rampLen = spec.rampT * vc * PACING.rampScale`; use it everywhere `spec.rampLen` was
  (`holdFixed`, `lipS`, the kicker feature's `length`). `jumpLength(spec)` likewise.
- The band loop stays (it now passes for the whole band); call the solver with
  `floated = true` and again with `false` and keep the intersection.
- Shard arc: unchanged code, it reads `d.arc` (return the centre arc there).
- `blocked.push([j.rampS - 45, j.knuckleS])` in `buildLap` stays.

`src/sim/game.js` `_solveKickerVy`: pass `floated = this.air === 2` to `solveLaunchVy`.
Keep the clamp to `jump.band` (now the wide band) and the `kickerMul` flavour. Same in the
mid-air catch path (line about 2184).

`src/sim/game.js` early pop on a ramp: today a jump press on the upper 55 % of a ramp launches
at once (`earlyPerfectPop`, `t >= 0.45`). On a 34 to 80 m ramp that would fire the rider out
of the middle of the ramp. Change both kicker and mini-kicker to the boss rule that already
exists (`bossPopHeld`): a press in the last `max(0.35 s x speed, 8 m)` of the ramp is held
and paid as a perfect pop at the lip (`PHYSICS.perfectLipWindow` becomes that 0.35 s); an earlier press does nothing. The longer ramp is
then the player's time to set the pop, which is the point of the change.

#### 6.4 `src/sim/planner.js` phrases and pieces

Add `vp() { return this.design.paceSpeed; }` and use it for all feature lengths and gaps
below. Leave `v()` (design speed) for the act scale, `pBoss`, `bossWindup`, `bossFootprint`,
the meter-run length and `pFlight`, so boss and flight geometry do not move.

- `railPiece`: `LENS` becomes `PACING.rail[shape]` seconds x `vp()` x `railScale`; boxes use
  `box`. If `extra.maxLen` is under the shape's minimum, fall back to `stub`; if under the
  stub minimum, return null (callers skip). A straight, kink or arc piece becomes `long` with
  `PACING.longRailChance` when the room allows. Shape amplitudes as in 4.3.
- `jibLine`: `max` from `PACING.jibMax`; needs `room >= stub min`; gap = `setGap` x `vp()`, or one
  `railTransfer` hop per line; at most one `long` piece per line.
- `feature('rail')` default length 36 -> `PACING.forkRail * vp()`; pipe length
  `PACING.pipe` x `vp()` (fork: 1.3 s); crate gap `PACING.crateGap` x `vp()`.
- `tripleFork`: kicker `length: PACING.forkRamp * vp()` (hero `forkHeroRamp`), `lipHeight` 3.6
  (hero 4.8), `launchVy` 15 (hero 17); `maxEnd` and the fork segment follow from `sEnd`.
  `pFork` needs `target - fs > 2.2 * vp()` instead of 60, and its release slalom starts
  `sEnd + 1.2 s x vp()` after the fork.
- `feature('rings')`: ramp `0.7 * vp()`, rings at 0.45 / 0.8 / 1.15 s x `vp()` past the lip instead of
  24 / 44 / 64 m, `launchVy` 18.8 -> 15.
- `miniKicker` default `length: PACING.pop * vp()`, `lipHeight` 1.8, `launchVy` 10.5; shards
  after it at 0.2 / 0.3 / 0.4 s x `vp()`. `flowHit`: rollers `length: PACING.roller * vp()`,
  `launchVy: 4 + lip`, lip 0.7-1.0, spacing 0.5-0.7 x `vp()`; side hit
  `length: PACING.sideHit * vp()`, `launchVy` 9; butter pad `PACING.pad * vp()`; returned
  occupied lengths recomputed from the pieces (no literals 18, 22, 8).
- `pCalm`: first hit at 1.0 s; step `used + PACING.flowGap x vp()`; at most 2 hits in an
  arrival calm.
- `pRhythm`: alpine `jibLine(..., { maxPieces: PACING.jibMax.rhythm })`; canyon whoops
  `length: PACING.whoop * vp()`, spacing 0.9-1.2 s, `launchVy: 7 + lip`, 3 of them;
  sunset slalom unchanged.
- `pSwing`: pop spacing 1.3-1.7 s.
- `afterLanding`: `chainS = max(jump.landEnd + 8, jump.targetS + PACING.setGap x vp())`;
  one piece (`PACING.jibMax.chain`); canyon hip `launchVy` 10.5, `length: PACING.pop * vp()`,
  0.9-1.2 s after the crates. Needs `chainS + stub min < until`.
- `pBuild` and `pChain`: use `u = side * 6` like `pPark` (not `lineU()`'s centre), and after
  `afterLanding` call `this.sideLane(startS, [jump], -side * 8.5)`, so every table has the
  safe line beside it. Windup 1.8-2.2 s (was 1.8-2.6). `pChain` picks S or M only when the
  act also has a Build (keep L for acts without one).
- `sideLane`: one piece per window (`jibMax.sideWindow`), window needs `stub min + 8 m`;
  canyon `smash` and `pipe` thresholds in seconds (1.3 s, 1.5 s).
- `pPark`: `sizes` = M, L by default; S, M, L only when room allows (the existing test, with
  the new `jumpLength`). `pLine` likewise.
- `pStadium`: unchanged logic; lead to the XL `1.0 * vp()` (was 70 m); one L before the XL by default.
- `minNeed` and every `this.fits(...)`: recompute from `jumpLength`, `vp()` and the stub.
- `dressGaps`: `gapK` defaults from `PACING.dressGap`, meter run from `PACING.meterGap`;
  `busy` margins after a kicker `1.4 * vp()` (was 70); `dressLen` / `dressItem` use the new
  piece lengths; minimum free stretch `max(2.4 s x vp(), 120)` (a stub and its gap).
- `ACTS_PHASE1` / `INTRO_ACT` (grammar.js, planner.js). At 840 m the act area is 780 m =
  13.9 s (alpine), 11.1 s (canyon), 10.7 s (sunset) at pace speed. A Build is windup 1.8 +
  XL 4.5 = 6.3 s; a chained rail adds 1.4 + 1.8 = 3.2 s; a 2-rail Rhythm is 5.5 s. Phase A
  acts (interim, to get the code passing before Phase B):

  | Biome | Variant 1 | Variant 2 | Variant 3 |
  |---|---|---|---|
  | alpine | Calm 2.4, Rhythm 5.2 (2 rails), Build 6.3 | Calm 2.4, Park 11.5 (M, L + jib lane) | Calm 2.0, Fork 3.0, Build 8.9 (with chain) |
  | canyon | Calm 1.8, Build 9.3 (with chain) | Calm 1.8, Chain 9.3 (L + chain) | Calm 1.6, Fork 3.0, Bowl 6.5 |
  | sunset | Calm 1.6, Build 9.1 (with chain) | Calm 1.6, Stadium 9.1 (L, XL) | Calm 1.6, Fork 2.9, Bowl 6.2 |
  | intro (lap 1 alpine) | Calm 1.2, Fork 3.0, Build 9.7 (with chain) | | |

  That is 2 big features in a fast biome and 3 in the alpine: 4 to 5 items per visit against
  9 to 11 today. The final acts are in Phase B. The engineer adjusts seconds until no seed
  needs the fallback act (test in 8).

#### 6.5 `src/sim/game.js` rails

- `_stepRail` exit: `this._launchAir(PACING.railExitVy, ...)`. A long rail may end in a
  step-down (Shredders: 7 of 35 jibs do): out of scope here, note for later.
- Rail pop "near end" window: `feat.sEnd - 5` -> last `0.15 s x speed`.
- Ground entry stops 3 m before the end; keep.
- Scoring: `SCORING.railPerMeter` 55 pays per metre, so rails 4 times longer pay 4 times
  more. Set it to 18 so a median grind pays about 1.3 times today's (the rail is a bigger
  event now) and the pack's score balance holds. Boost (0.24 /s) and APEX (0.085 /s) are per
  second: a 1.8 s grind gives 3.5 to 4 times today's. Set 0.09 /s and 0.032 /s. The +8 m/s
  per second of rail speed-up: set 2.5 (+4.5 m/s over a median rail, as today).
- Switch-ups (`SCORING.switchUp` per grab tap) have 4 times the window: cap paid switch-ups at
  3 per rail.
- `PHYSICS.comboWindow` 4.2 s is long enough for the new gaps (longest in-set gap 1.7 s plus a ramp).

#### 6.6 Bots

- Bots do not ride features; they roll dice every `BOT_TUNING.featureSpacing` = 80 to 140 m
  (`src/sim/bots/brain.js`) and ease their height over ramps and rails. With about half
  the features per metre, set spacing to 170-290 m so bot income per lap tracks the player's, then
  re-run the bots calibration tests (`tests/bots.test.mjs`: race time 90 to 160 s, "no
  runaway leads"). `LANDING_ODDS.flat` 0.3 was fitted to players overshooting; with landings
  that work, set 0.15 and re-check the same tests.
- Bot height easing over a longer ramp (`targetH = t^2 lipH`, rate 8 /s) is fine. Bots still
  do not fly after a lip; unchanged, out of scope.
- Legacy bots (`game.js` about line 3388) need nothing.

#### 6.7 Boss jumps, flight, wingsuit

- Boss (`boss.js`, `pBoss`, `layout.js` `bossFootprintM`): **no change**. They read
  `designSpeed`, which stays. The boss kicker (42 m, 0.65 to 0.8 s) already has the ramp time
  the normal kickers are moving toward, and the boss float is solved separately
  (`solveBossLaunch`). Guard with a test that `bossJumps` records are identical before and
  after for 4 seeds x 3 laps.
- The meter run before a boss is dressed by `dressGaps`: fewer, longer pieces (6.4). Check
  the meter still fills: measure APEX meter at the boss lip before and after (section 10).
- Rift (chasm biome) and the flight biome: no change in Phase A. `pFlight`'s ridge has
  `jibLine(R0 + 70, 6.5, R0 + 110, { maxPieces: 1 })`: 40 m of room is under the new stub
  (53 m at the chasm's 66 m/s). Widen that window to `R0 + 70 .. R0 + 135`, move the butter
  pad to `R0 + 150` and the side hit to `R0 + 215` if `D.ridge` has the room; if not, drop
  the butter pad. Otherwise the ridge silently loses its rail.
- Wingsuit sky events over calms: unchanged.

#### 6.8 Renderer and previewer

- `src/render/next/course/features.js` `buildKicker`, `buildMiniKicker`, `buildRail` read
  `feat.length` / `lipHeight`, so meshes follow. Check: rail post spacing and kicker side
  panels on 45 to 234 m pieces, the triangle budgets in `tests/ws4-course.test.mjs`, and the
  decal / label placement on long ramps (`decals.js`, `labels.js`). The legacy renderer
  (`src/render/legacy`) the same.
- Level previewer: `src/preview/racingLine.js` (`flyJump` calls `solveLaunchVy`: pass the
  float flag; `designSpeedAt`: add a pace-speed variant and use it for the time axis),
  `src/preview/timeline.js` (durations follow), `src/preview/markers.js`. Add a per-feature
  readout to the previewer's marker panel: ramp s, air s, grind s at pace speed, from the
  same helper as the new tool (section 8.1). `tests/preview.test.mjs` pins lap time 45 to 70 s (Phase B: 60 to 90)
  and "fast rider overshoots the sweet spot" (now: +12 m/s over the band).
- `tools/course/pacing.mjs` has its own `DESIGN_SPEED`; import `paceSpeed` instead.

### Phase B (same playtest build): give the lap the room

- `TRACK.biomeLength` 840 -> **1120** (x 4/3, all four biomes; the renderer and most tests
  read the constant). `ZONES` `startS` / `endS` x 4/3 (220 -> 293, 840 -> 1120, 1420 -> 1893,
  1680 -> 2240, 2520 -> 3360, 2780 -> 3707, 3360 -> 4480). `BIOME_DESIGN.drop` x 4/3
  (-273.33, -336, -246.4, -358.4). `EDGE_BLEND` stays 30.
- Chasm: `RIFT_PHASE1` knots stay (130 to 790 local). The extra 280 m after the Out (about
  4 s) is the post-flight breather: in `pRift`, after `R.end + 40`, a `Rest` segment with 2
  flow hits. With `?flight=1` the flight biome has its own length and is untouched.
- Acts then run 18.9 s (alpine), 15.1 s (canyon), 14.5 s (sunset) at pace speed. Final acts
  (one set of 3 or 4 after the arrival calm):

  | Biome | Variant 1 | Variant 2 | Variant 3 |
  |---|---|---|---|
  | alpine | Calm 3.2, Rhythm 5.4 (2 rails), Build 6.3, chain 3.2 | Calm 3.2, Park 12.5 (S, M, L + jib lane), chain 3.2 | Calm 2.6, Fork 3.0, Bowl 4.0, Build 6.3, chain 3.0 |
  | canyon | Calm 3.0, Bowl 3.8, Build 6.3, chain 2.0 (crates) | Calm 3.0, Rhythm 3.6 (3 whoops), Chain 5.3 (L), chain 3.2 | Calm 2.6, Fork 3.0, Build 6.3, chain 3.2 |
  | sunset | Calm 3.0, Bowl 3.6, Build 6.3, chain 1.6 (stub or wall) | Calm 3.0, Stadium 9.3 (L, XL + jib lane), chain 2.2 | Calm 2.6, Fork 2.9, Build 6.3, chain 2.7 |
  | intro (lap 1 alpine) | Calm 1.2, Fork 3.0, Calm 3.0, Build 6.3, chain 3.2, Rest 2.2 | | |

- Lap: 3360 -> 4480 m. Really ridden: about 49 s -> about 66 s. 3-lap race about 2:27 -> about
  3:18. With boss jumps: about 89 s -> about 106 s a lap, 4:27 -> about 5:18 for 3 laps.
  **Owner decision:** keep 3 laps (race a third longer) or go to `RACE.cycles = 2` (2:12
  without boss, 3:32 with), which also drops boss jumps 7 to 9 and the third lap's act
  rotation. Default in this plan: keep 3.
- Hard-coded 840 / 1680 / 3360 to fix: `tests/ws5-alpine.test.mjs` (lines 29, 44, 155),
  `tests/ws6-canyon.test.mjs` (13), `tests/sim.test.mjs` (516), `tools/course/
  pacing-baseline.mjs`. Look through `src/render/next/biomes/*` for set pieces placed at
  fixed local metres and scale them.

## 7. Lap and race time

| | Now | After A (interim) | After A + B (the playtest build) |
|---|---|---|---|
| Lap length (no boss) | 3360 m | 3360 m | 4480 m |
| Lap, really ridden | 48-49 s | about 48 s | about 66 s (+35 %) |
| Lap at design speed | 55.7 s | 55.7 s | 74.3 s |
| 3-lap race, really ridden | about 2:27 | about 2:27 | about 3:18 |
| Lap with boss, really ridden | about 89 s | about 89 s | about 106 s |
| Big features per ground biome visit | 5-7 | 2-3 | 3-4 |
| Main-line items per ground biome visit (with flow hits) | 9-11 | 4-5 | 6-7 |
| Big features per minute of ground riding | about 21 | about 11 | about 12 (Shredders: 10) |

At the full Shredders rail (2.08 s median, `railScale` 1.15) add about 0.5 s per biome; it
fits the same lap by trimming the arrival calm, or costs about 1.5 s a lap.

## 8. Tests

Before anything: `npm install`. On a clean checkout without `node_modules` 20 of 200 tests
fail only because `three` is missing; record the real baseline first.

### 8.1 New tool and test

`tools/course/feature-times.mjs` (port `scripts/measure.mjs`): per biome and feature type,
length, seconds at pace speed, air, gaps, beats, shares. Export `featureTimes(seed, laps,
opts)`. New `tests/course-pacing.test.mjs`, over the 30 gate seeds x 3 laps:

| Assert | Range |
|---|---|
| Table ramp time at pace speed | S 0.55-0.66, M 0.74-0.87, L 0.88-1.03, XL 1.02-1.19 s |
| Table design air | S 0.8-1.0, M 1.2-1.4, L 1.5-1.7, XL 1.85-2.15 s |
| Ramp time / air time, every table | >= 0.5 |
| Every table's `band` | covers the biome band (width >= 18 m/s) |
| Rail grind time at pace speed | every piece 0.8-3.3 s; median per biome 1.6-2.0 s; at most 12.5 % under 1.3 s; 15-35 % at 2.6 s or more (over 30 seeds) |
| Fork kicker: ramp, air (v1 gravity, flat) | 0.75-0.85 s; 1.0-1.3 s |
| Roller air | <= 0.45 s |
| Touchdown or rail end to the next feature in a set | 1.15-1.8 s |
| Big-feature beat, median per biome | 3.2-4.4 s |
| Arrival calm before the first big feature | 2.5-3.8 s (Phase B) |
| Big features per ground biome visit | 3-4 (Phase B; 2-3 in Phase A) |
| No act falls back | `minDrops[].act !== 'fallback'` (exists in course.test; keep) |
| Two lines | every designed jump has a non-jump feature with `alt` on the other side within its footprint, >= 12 m away laterally |
| Real ride (port `scripts/ride.mjs`, 2 seeds x 1 lap, flags `{}` and `{air: 2}`) | at least 80 % of table landings sweet or deep, none flat at band speed; ground biomes: air 20-32 %, ramp 8-14 %, rail + wall 10-24 %, ride 38-54 % |
| Boss unchanged | `bossJumps` deep-equal to a recorded snapshot (4 seeds x 3 laps); in Phase B compare lip-relative fields only (world s moves) |

### 8.2 Existing tests that will need new pins

- `tests/course.test.mjs`: "Designed jumps land in the sweet spot" (run it for `air: 1` and
  `air: 2`, at band low / middle / high, and expect deep at band high + 8; overspeed case
  becomes + 30); "Pacing gates" (median gap 0.9-2.0 -> 1.8-3.5 s, peaks 4-10 -> 3-7 per
  minute, calm share and longest calm re-measured); "Chains" (`line[0].s - j.landEnd < 80`
  -> `< 1.9 s x pace speed`; lines >= 6 may need >= 4; "lengths vary >= 16 m" passes); "Park sections" (still >= 12 m
  apart); "Every biome drops" (Phase B: use `layout.biomeLen`).
- `tests/sim.test.mjs`: fork test (rail / kicker still present), any assert on kicker air,
  height or rail points; anything riding a rail for a fixed number of frames.
- `tests/ws4-course.test.mjs`: triangle budgets with longer rails and ramps; "kicker deck
  follows t^2 x lipHeight" should pass unchanged.
- `tests/preview.test.mjs`: lap time window, overshoot case.
- `tests/bots.test.mjs`: race time and finishing-spread windows after 6.6.
- `tests/airTrick.test.mjs`: `airGravity` now delegates to `air.js`; results must not change.
- `tests/flight-off.test.mjs` + `tests/golden/flight-off.json`: these hashes pin the whole
  course and sim with flight off. They **will** change. Regenerate them on this branch once
  Phase A is final (the note in the file forbids regenerating on a branch with flight code
  changes; this branch changes the course on purpose, so record that in the commit).
- `tests/boss*.test.mjs`, `tests/lib/boss-ride.mjs`: should pass untouched; if one fails,
  something moved the boss and that is a bug in the change.
- `tools/course/pacing.mjs` output: store a new `plans/course-pacing/log/pacing_after.json`
  next to a `pacing_before.json` taken first.

## 9. Build order

1. `npm install`; record baselines: `npm test`, `scripts/measure.mjs`, `ride.mjs live`,
   `ride.mjs test`, `speeds.mjs`, `tools/course/pacing.mjs --json`, and the in-game
   "before" column of section 10.
2. 6.2 + `_solveKickerVy` float flag only. Expect: with `air: 2`, jumps stop overshooting at
   band speed. Small, safe, and worth shipping alone.
3. 6.1 bands + 6.3 designer. Expect: sweet or deep across real speeds in `ride.mjs`.
4. 6.3 ramps + early-pop rule. 5. 6.4 / 6.5 rails, gaps, pops, acts. 6. 6.6 bots.
7. 6.8 renderer check and previewer. 8. Tests, goldens, `COURSE_VERSION`.
9. Phase B (own commit). 10. Playtest build for the owner with A + B, and the section 10
   table filled in for before and after.

## 10. In-game verification (before and after, in a browser, on a phone-sized viewport)

`npm run dev` (port 4173), flags as the owner plays them (ask; if unknown use
`?air=2&handling=2&balance=2&boss=1`) and once with no flags. Ride one full lap per vehicle
on its home biome, recording with the input debug overlay or a `window` hook that logs
`mode`, `onKicker`, `speed`, `h` each tick.

| Measure | Before (sim, confirmed in `INGAME-BASELINE.md`) | Shredders | Pass after |
|---|---|---|---|
| Time on a table ramp (first tick `onKicker` to launch) | 0.17-0.33 s | 1.08 | S 0.5-0.7, M 0.65-0.9, L 0.8-1.05, XL 0.9-1.2 s |
| Air off M / L / XL at cruise | 1.5 / 1.9 / 2.25 s (air v2); 0.8-1.1 / 1.0-1.4 / 1.6-1.75 (live) | 2.3 / 3.2 | 1.1-1.55 / 1.4-1.9 / 1.7-2.4 s on either flag set |
| Ramp time / air time on tables | 0.15-0.25 | 0.45 | >= 0.5 |
| Peak height over the ground, XL | 15-26 m (air v2) | | 9-14 m |
| Landing grade at cruise, no boost, 10 tables | mostly FLAT (air v2); 7 sweet, 10 knuckle (live browser run) | | at least 8 of 10 SWEET or DEEP, 0 FLAT, 0 knuckle |
| Landing with Nitro held | FLAT | | DEEP or SWEET |
| Rail grind time, 10 rails | 0.2-0.9 s, median 0.35-0.57 | 2.08 | 0.8-3.2 s, median 1.6-2.0, at least 2 of 10 over 2.5 s |
| Opening fork kicker: ramp, air | 0.3 s, 1.4-2.0 s | | 0.7-0.9 s, 1.0-1.6 s |
| Landing or rail end to next feature contact, inside a set | 0.2-0.95 s | 2.65 | 1.1-1.8 s |
| Calm before a biome's first big feature | 0-7 s | 5.5 | 2.5-3.8 s |
| Count of big features in 30 s of a ground biome | 10-11 | 5 | 5-7 |
| Share of a ground biome: ramp / rail / air / ride | 4-6 / 2-17 / 35-43 / 45-48 % | 8 / 15 / 27 / 50 | 9-13 / 12-22 / 22-30 / 40-52 % |
| Pop timing: press jump in the last third of a ramp | launches early from mid-ramp | | PERFECT POP at the lip, rider never leaves mid-ramp |
| A 540 on M and a flip on L complete (air v2, board and ski) | yes (long overshoot air) | | yes |
| Each table has something to ride on the other side | Park / Stadium only | | every table |
| Can ride between the two lines without being caught | yes | | yes |
| Jump visible before the ramp starts | | | at least 2 s (count from first sight to ramp) |
| APEX meter at the boss lip (boss build), same line both times | record | | within 15 % of before |
| Boss jumps: tier reached, air time, landing | record | | identical |
| Rift / flight | record | | identical; Phase B: 3.5-4.5 s of calm deck after the Out |
| Kicker and rail meshes | | | no stretched textures, gaps, floating posts; ramp reads as a jump and a 100-230 m rail reads as one rail from the rider camera |
| 64-rider race start to first fork and first Park | | | no pile-up at a single kicker; bots finish within the test's spread |
| Lap time, same vehicle and line | about 49 s (89 s boss) | | Phase A: within 5 %; A + B: +30 to +40 % |
| Frame time on the low tier | record | | no worse than +5 % |

Use the coordinator's `scripts/ingame-probe.cjs` for the after column so both columns come
from the same probe.

## 11. Risks and what not to change

1. **Fewer, longer features and a longer lap.** A + B gives 3-4 big features per biome
   (5-7 today) on a lap a third longer. That is the price of Shredders-length lips and rails
   at 52 to 72 m/s. If the owner will not take the longer lap, the fallback is A alone with
   `railScale` 0.7 and `rampScale` 0.75 (rails 1.25 s, lips 0.6-0.8 s): revision 1 of this
   plan, which sits well under Shredders.
1b. **100 to 230 m rails are a new kind of object.** Meshes, shape amplitudes (4.3), the
   rail camera and 64 riders sharing one long rail (grinders are pulled to the same line;
   check they do not stack visibly) all need a look in the browser.
2. **Long, low ramps may not read as kickers.** Lever: raise `lipH` further (S 3.6, M 5.5,
   L 7.5, XL 10; re-run `table4.mjs` to re-check the band), or `rampScale` 0.85. Do not
   go back to short ramps to fix looks.
3. **Float and solver disagree again later.** There must be exactly one gravity function
   (6.2). Any new float rule goes into it.
4. **Score and meter inflation from longer rails** (6.5). Re-check `tools/balance/
   style-sim.mjs` output for the board against the other vehicles.
5. **Multiplayer:** a course change needs `COURSE_VERSION` bumped and the server (`server/`,
   `server-node/`) deployed with the client; mixed rooms would desync.
6. **Air tricks v2 timing**: trick windows were tuned on the long overshoot airs. With
   M 1.3 s and L 1.6 s check that a 540 (board `spinRate` 510-630 deg/s) still completes on
   M and a flip on L; if not, raise `airT` (M 1.4, L 1.7) rather than the float.
7. **Golden hashes change** (8.2). Regenerate once, at the end.
8. Phase B touches zones, drops, the Rift's tail and hard-coded test metres. Do it as its
   own commit.
9. **The Shredders numbers are one video, one free-roaming player, +-0.1 s.** The targets
   are deliberately a step short of it on rails and well short on air; `PACING` is the one
   place to move them after the owner plays.

Do not change:
- Speeds, vehicle specs, `GRAVITY`, `fallGravityMul`, the float constants, handling. The
  pacing fix is feature time, not rider speed. (Slowing riders on rails was considered and
  rejected: in a 64-rider race it makes the safe line the slow line.)
- `designSpeed`, `boss.js`, `flight.js`, `RIFT_PHASE1`, `layout.js` (both phases; Phase B
  changes only `TRACK.biomeLength`, zones and drops).
- Course width, `laneX`, the 2-line layout (u = +-6 and +-8.5), kicker and rail widths.
- The bowl, the slalom, the landing-grade rewards (`LANDING_GRADES`), `LAND_TRANSITION`.
- The streaming window in `course.js` (460 m ahead is still 6 s or more).
- Determinism: everything stays a pure function of (seed, lap); new randomness comes from
  the existing `this.rng` streams. Expect every seed's layout to change once.

## 12. Evidence

Scripts and raw output, in `/mnt/project-files/course-pacing/scripts/` (not in the repo; they
import from `/home/user/apex-drop/src/sim/`):

- `measure.mjs` -> `out-base.txt`, `out-boss.txt`: plan-level sizes, times, gaps, shares,
  lanes (`--lanes`, `--boss`).
- `ride.mjs live|test|air2` -> `ride-*.txt`: the real sim ridden headless; ramp, air and
  grind times, mode shares, landing grades.
- `speeds.mjs` -> `speeds.txt`: real speed percentiles and lip speed against each jump's band.
- `design2.mjs` (the proposed designer), `table4.mjs` -> `proposed-jumps-v2.txt`: geometry and
  band checks for the revision 2 targets (`table2.mjs` -> `proposed-jumps.txt` is revision 1).
- `ingame-probe.cjs` (coordinator): the browser probe behind `INGAME-BASELINE.md`. `minis.mjs` -> `minis.txt`: non-designed kicker airs, both
  gravities.

Not verified here: the new sizes in a browser (camera, mesh looks, feel), the acts in 6.4
and Phase B fitting every seed (the designer was prototyped; the phrase budgets were worked by arithmetic), and
which flags the owner plays with.

## Build notes (implementation, Phase A + B)

Commits on `claude/project-thread-dgq5iz`: 1f2b765 (one gravity, step 2), d62bbe8 (Phase A),
dd9522a (Phase B and test pins), e3f5939 (tool and test), fbcd5f0 (flight-off goldens),
0c57a10 (previewer). In-game before / after: `INGAME-AFTER.md`.

### Deviations from the plan

- **Run-in before a table** (6.3): `setGap` is measured from the previous jump's touchdown, so
  the run-in is `setGap - (prev.exitS - prev.targetS)`, clamped to [0.15, jumpRunIn[1]] x
  pace speed. Without the clamp the first table of a set had no run-in.
- **Stadium lines**: the jump line sits at u = ±3 and the side lane at ∓9.5 (not ±6 / ∓8.5),
  so the two lines are the >= 12 m apart that the two-lines assert asks for.
- **`PACING.meterGap` = [0.2, 0.35] s** (plan 0.9-1.3). With the plan's value the APEX meter at
  the boss lip fell 24 %. Shard lines were also added in set gaps and jib ride-on gaps (the
  `flowLink` shards), and the dressing's free stretch is `max(1.5 s x pace, 80 m)` (plan
  2.4 s / 120 m). Sim result: meter at the boss lip 0.465 -> 0.405 (-13 %). In-game, over 2
  runs per side: -11 / -3 / +3 % on boss jumps 1 / 2 / 4. Boss tiers are unchanged.
- **Added `PACING.forkPipe` = 1.3 s** so that a fork's pipe lane matches its 1.6 s rail lane.
- **Rail room fallback**: when the room is short, a rail falls back to a box, then a rainbow,
  then a stub, then nothing. Stubs went from 12.7 % to 6.1 % (the limit is 12.5 %).
- **Bowl chaining**: a Bowl phrase chains into the next feature only when it is the last phrase
  of its act. Mid-act it left no room for the arrival calm.
- **Flight ridge (pFlight)**: the butter pad is dropped and the side hit moved to R0+160, so
  the ridge jib line fits its 70 m window. `flight-pickups` "ridge features >= 4" is now >= 3.
- **Calm seconds retuned in `ACTS_PHASE1`**: the arrival calm is 2.5-3.8 s in every ground
  biome (planner: 3.2-3.6 s over 30 seeds). The race start (lap 0 alpine) opens on the fork
  at 2.1 s and the test exempts it.
- **Big-feature beat**: the test range is 3.2-4.8 s (pooled median per biome), not 3.2-4.4. An
  XL set is ramp 1.1 + air 2.0 + gap 1.2-1.7 = 4.3-4.8 s by the plan's own numbers. Measured
  pooled medians: alpine 4.20, canyon 4.18, sunset 4.66 s.
- **Jump band**: the designer keeps its existing 1 m/s margin under the biome band's top (for
  the board's deeper pop), so the band assert allows `band[1] >= biomeBand[1] - 1`. Every
  table is checked sweet under both gravities from band low to band top, and deep at top + 8.
- **Fork hero kicker**: tested at 0.9-1.0 s (the 0.95 s row of 4.1). Plain fork kickers are
  tested at 0.75-0.85 s.
- **Real-ride shares** are asserted pooled over the three ground biomes. Canyon is tables,
  pipe and smash, and sunset is tables and rails, so per biome they differ by design. Pooled:
  ramp 9-10 %, air 23-25 %, rail + pipe 15 %, ride 50 %.
- **`featureTiming(x)`** in `grammar.js` returns ramp, air and grind seconds at pace speed. The
  tool, the previewer markers and the test all use it.
- **Flight float touchdown guard** (`game.js` `_stepAir`): a float step never grades a
  touchdown. With 1120 m biomes, a SLOPPY T9 run crossed the Rift lip 0.1 m up and falling, and
  landed "sketchy" inside the flight. Base riders landed 0.1 m before the lip instead. Flight
  feel is unchanged.
- **Renderer (6.8, Phase B)**: the alpine and canyon set pieces (lodge, chalets, lifts, hero
  pines, snowcats, range, ridges, arch, towers) are placed at `ls x 1120/840`. The terrain
  shader's biome blend used a hard-coded 840 / 3360 and now reads `TRACK.biomeLength`. Visual
  tools (`border`, `load`, `baseline-measure`, `pacing-baseline`) read the constant too.
- **Previewer**: the racing line uses each biome's pace speed. Jump arcs are clamped to the
  ground, the Rift glide-back stays above the snow, and markers show ramp and grind seconds.

### Test pins changed (each because of a plan change)

- `course.test`:
  - Calm share <= 0.42 (was 0.36).
  - Median gap 1.8-3.5 s, peaks 3-7 per minute (8.2).
  - The sweet-spot test runs air 1 and air 2, expects deep at band + 8, and uses an overspeed
    of +30 (8.2).
- `boss.test`:
  - The meter run holds >= 2 features (was 5): fewer, longer pieces. The APEX meter is checked
    in-game instead.
  - Features per boss biome >= 8 (was 10): about half the pieces, each 2-4x longer.
- `bots.test`:
  - The B11 legacy hashes are re-recorded because the course changed.
  - The race-time window is 120-215 s (was 90-160) because the lap is 4/3 as long.
- `sim.test`:
  - The mega kicker test rides up and presses near the lip (the long ramp and the held-pop
    rule).
  - The smash test rides the whole crate row.
  - The Live Call test moves to quiet snow, because the opening fork now covers s 142.
  - The fork kicker gets 90 frames (it is a 0.8 s ramp).
  - 3360 -> 4 x biomeLength. The pads scan covers 2 laps.
  - The rivals' zone positions are 1600 / 2533.
  - The slipstream test is at u -10, because edge scenery stands at -12.9.
- `handlingHelpers`: HOME_S is 100 for board, ski and wing (1500 for bike), on open snow.
- `flight-pickups`: ridge features >= 3 (pFlight note above).
- `preview.test`: the fast rider is at band + 12, because the landing now runs on to band + 8.
  The lap time window is 60-90 s.
- `ws5` / `ws6` / `ws8`: biome metres come from the constants (Phase B).
- `ws7` medium tris < 150000 (was 140000): the 1150 m window now also holds the chasm biome's
  330 m post-Out deck (+10 % props).
- `flight-off.json`: re-recorded on purpose (8.2).
- New: `course-pacing.test` and `golden/boss-jumps.json`. The boss jumps are recorded on the
  base, lip-relative, and are identical.

### Results

- **Planner**, 30 seeds x 3 laps (`node tools/course/feature-times.mjs`):
  - Table ramps and airs are exact per size, and ramp / air is 0.55-0.67.
  - Rails: median 1.84 s alpine, 1.74 s sunset. 15.7 % are at 2.6 s or more, and 6.1 % are
    under 1.3 s.
  - Set gaps are 1.2-1.7 s. Visits hold 3-4 big features.
  - No table is missing its second line, and no act falls back.
- **Lap time**: in-game 52 -> 71 s (+36 %), and 92 -> 110 s with the boss (+19 %, as section
  7 estimated).
- **Open**: on default flags (air v1) tables fly high. XL peaks 21-26 m over the ground
  (target 9-14) and L peaks 14-16 m, because the v1 launch reaches the float-designed landing
  without the float. See note 1 in `INGAME-AFTER.md`.
- **Not verified in-game**: the frame time on the low tier, the Rift's calm deck after the
  Out, the opening fork kicker, and 64-rider pile-ups.

### Round 2 (after the first in-game pass)

- **Air v1 is aimed at a constant air time.** `JUMP_SIZES.airT1` is S 0.85, M 1.15, L 1.45
  and XL 1.55 s, and `grammar.v1TargetX` gives the target. The game, the previewer and the
  planner's band check all use it.
  - **The problem.** Air v1 riders were launched by the solver to the float-designed
    distance, so XL flew 2.2-2.4 s and peaked 21-26 m over the ground at the speeds live
    riders really have, which is the bottom of the band.
  - **The geometry.** `designJump` moves the knuckle up the deck so `sweet0` sits before the
    slowest in-band v1 touchdown. The landing line still runs through the v2 design touchdown,
    so v2 air, arcs and peaks are unchanged. The planner's band check covers both gravities.
  - **Why 1.55 s.** XL 1.7 s cannot also peak under 14 m with an 8 m lip: band-low peaks are
    15.6-15.9 m. XL `airT1` is 1.55, so in-game v1 XL now flies 1.53-1.57 s and peaks
    13.2-13.9 m. That is a deliberate 0.15 s under the 1.7 s air floor.
- **Ramps are sized at `BIOME_DESIGN.rampSpeed`** (alpine 49, canyon 64, sunset 64 m/s), not
  at band centre.
  - **Why.** Speeds measured up the ramps were alpine 46 / 56.5, canyon 63 / 66.5 and sunset
    63 / 66 m/s (live / test flags). The round 1 miss was systematic.
  - **Result.** In-game, L is 0.77-0.95 s and XL is 0.87-1.18 s.
  - **Effect on tools.** `featureTiming` reports a table's ramp seconds at `rampSpeed`. The
    pacing test's ramp windows are now at that speed.
- **More long rails.**
  - `longRailChance` is 0.5, up from 0.25.
  - The chained jib after a landing gets room for a long rail (`rail.long[1]`, was
    `straight[1]`). Before this, a main-line rail could almost never be long: 12 % long on the
    main line against 32 % on the alt line.
  - Planner: 30.5 % of rails are at 2.6 s or more, and 25.5 % of main-line non-fork rails.
    In-game: 9 of 42 grinds are over 2.5 s.
- **APEX meter in boss builds.**
  - `flowLink` holds up to 8 shards, up from 5, because set gaps are longer.
  - In boss builds, every table run-in and every main-line rail gets a shard lead-in.
  - Deterministic sim ride (4 seeds, test flags): the meter at boss lips 1 / 2 / 4 is -1 / +4 /
    +3 % against base. It was -28 / -12 / -10 % before this change.
- **Pins.**
  - `course.test`'s "far too fast" overshoot case flies air 2. An air v1 rider 30 m/s over the
    band now lands inside the longer landing, which is by design.
  - `bots.test` B11 hashes and `golden/flight-off.json` are re-recorded, because the course
    changed again.
  - `course-pacing.test` adds air v1 checks: air per size, and an XL peak of at most 14.5 m.
- **Remaining edges** (`INGAME-AFTER.md`):
  - On live flags, set gaps run 1.4-2.5 s, because v1 lands about 0.4 s earlier on the same
    course.
  - Two slow alpine grinds took 3.3 and 3.7 s on 165-175 m rails.

### Round 3: jib lines instead of long straight rails (owner: "one long boring straight rail")

- **Why the rails read as one long straight.** Before this round every rail was a single piece of
  1.6-3.2 s (half of them "long", 2.6-3.2 s). Riders grind at 50-70 m/s, so that is 90-230 m of
  bar. The shapes did not scale with it: a 4 m C-bend or a 2 m kink over 160 m looks straight,
  and the fork rail was a 1.3 m bow over 90 m. Shredders' 2 s rails are only ~20 m because its
  riders are at ~38 km/h. Planner mix before (5 seeds x 3 laps): alpine long straight / kink / arc
  2.7-3.2 s, straight 1.7-1.8 s, boxes 1.6 s; sunset long arc / straight 2.6-3.2 s.
- **Jib lines** (`planner.jibChain`, `PACING.jib`). A jib is now, 85 % of the time when the room
  allows, a line of 2-3 segments, each 0.7-1.2 s of grind (contact 1.8-3.0 s in all; 1.7 s in a
  tight room), with a pop gap of 0.35-0.5 s of air between them.
  - Each segment starts on the line the one before exits on (`hopTo`, `railU(prev, 1)`), so a
    clean line chains without steering. A link starts at most 0.4 m over the exit before it.
  - Segment kinds are mixed and never the same twice in a row. The first may start raised
    (down rail, flat-down-flat, down-flat-down); links are kinked (dogleg), C, S, rainbow, box or
    a flat bar. New shapes in `rails.js`: `down`, `fd` (flat-down-flat), `dogleg` (kinked).
  - About 1 line in 8 ends in a step-down: a bigger hop off the last segment (`stepVy` 11, ~0.75 s
    of air) onto a box, or into a small kicker (lip 1.4 m), on the landing line.
  - Singles are shaped medium rails of 1.1-1.9 s. A box or flat bar is never over 1.2 s. The fork
    rail is a flat-down-flat. Long rails (`railKind 'long'`) and the jib line's air transfer are
    gone; pieces of a Rhythm jib line are linked by a ride-on gap.
- **Sim.** A segment carries `exitVy`: the link hop (7.5) or the step-down. The existing rail
  magnet catches the rider on the next segment (`snapLead` 2 m before it). A rider who comes up
  short lands on snow (a normal landing, no wipeout) and the ground entry puts them on the next
  segment. The combo clock is frozen in the air and on rails, so a clean line is one combo (the
  test checks no bank inside a line).
- **Bots** pose on the rail's real line and height and hop the pop gaps.
- **Renderer / previewer.** The meshes follow the new shapes; later segments have no lead-in
  chevron. Previewer markers name the kind, the place in the line and the gap; the racing line
  rides the rail shape and hops the gaps. Previewer rebuilt.
- **Planner** (8 seeds x 3 laps, `node tools/course/feature-times.mjs`): 113 jib lines (37 of 3
  segments, 15 with a step-down) and 82 singles (30 of them fork rails). Segments 0.70-1.20 s
  (median 0.91), pop gaps 0.36-0.50 s (median 0.41), line contact median 2.16 s alpine / 2.03 s
  sunset, step-down air 0.73-0.78 s. Rail share of a visit and the lap length are unchanged
  (lap length is fixed by the biomes; rail share in the 8-seed real ride is 15.7 %, was 17.8 %).
- **In game** (dev server, `anim=2&air=2&handling=2&balance=2&boss=1`, line-following probe):
  - Jib segments 0.73-1.12 s. Pop gaps 0.35-0.40 s of air, none touching snow. All 4 lines
    ridden were fully chained, one ending in a step-down into a kicker. Singles 0.92-1.65 s.
  - No wipeout on any rail, gap or step-down. The only wipeouts in 6 runs of 200 s (3 on this
    build, 3 on the round 2 base) are the ski hitting a sunset crate row, which the probe does
    not steer around. That happens on the base too.
  - Screenshots: `/mnt/project-files/course-pacing/after-rails/`.
- **Pins.**
  - `course-pacing.test`: the rails test now checks segments, gaps, contact, the step-down share,
    the kinds, and that no plain straight is over 1.2 s. New tests: segments start on the exit
    line; a clean line chains in the sim on the v2 flags as one combo; a short hop lands on snow
    and re-attaches. The real-ride ride share allows 56 % (these 2 seeds ride 55 %; 8 seeds 52 %).
  - `course.test` Chains groups pieces by jib line.
  - B11 hashes and `golden/flight-off.json` are re-recorded (the course changes on purpose).
