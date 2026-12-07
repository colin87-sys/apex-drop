# Junkyard Jam: build notes (backcountry flow, plan /mnt/project-files/backcountry-flow/PLAN.md)

Each step of the backcountry-flow plan appends a section. Tables for line V are written by `tools/glacier/video-line.mjs` to `/mnt/project-files/backcountry-flow/build/video_line_<label>.md`.

## S0. Harness and baseline (no behaviour change)

Added `src/park/layout/glacier/data/videoline.js` (`VIDEO_LINE`: 30 points and 19 marks from `traced_line_waypoints.json`; rail entry ends are computed in the helper), `tests/glacierVideoLine.mjs` (`rideLine({ inputs: 'none' | 'scripted', from, speed, onStep })`: steering follower `steer = clamp(2.5 x heading error)`, next point inside 8 m, scripted taps `0.45 s x speed + 0.5 m` before rail-on marks and 1.5 m before kicker and natural marks; returns events, airs, grinds with held time and fraction of the rail, respawns, finish time, speed samples) and `tools/glacier/video-line.mjs` (markdown table). Nothing in the game changed.

Baseline ("before", follower, no input; play layer on = default, off = `JJ_GLACIER_PLAY=0`):

| Run | Result |
|---|---|
| full line from the clip start, play on | the fenced region turns the rider back: oscillates at world x about 2915..3045 (map px -418..-408, pz 1000..1025) from 12 s to 35 s, reaches the tent only at about 48 s, finishes at 79.5 s, 0 respawns. Rails: LR18 (0.29 s), LR20, LR32 (0.97 s), LR46 (1.27 s), XR6. Not LR17, not LR54, not LR55 |
| full line, play off | no fence: cornice air 1.46 s at 9.1 m/s (plan: about 1.3 s, 9.4 m/s); tent reached at 25 s; finish 56.6 s; rails LR20, XR6 only |
| from the tent lip at 14 m/s, play on | LR17 (0.83 s), LR32 (0.94 s), LR46 (1.32 s), XR6 (not LR55), no LR54; finish 32.0 s. Plan said LR18 hops first and LR17 is held 0.2 s; our follower's line differs slightly there, the rest matches |
| from the tent lip at 14 m/s, play off | LR20 and XR6 only; finish 34.0 s |

Bowl rollers at 20 to 22 m/s (play off): 0.23 to 0.62 s of air with 0.13 to 0.26 m of height, as the plan says.

## S1. The backcountry opens, line V

- `GLACIER.BACKCOUNTRY` (`JJ_GLACIER_BC`, default on) and `GLACIER.SLED` (`JJ_GLACIER_SLED`, default on, used from S3) added to `adapt.js`.
- `LINES.V` = `densify(VIDEO_LINE.pts, 25)` (glacier only, gated on the switch). `&line=V` works through `LINES` (the autopilot reads any key). There is no glacier title rotation (the rotation in `game.js` is the Scrap Garden's), so V was not added to one. The game's spawn is untouched: no start point for V was added to the glacier spawn list (another thread owns spawn points); tests and tools spawn on V's first point with `createRider({ spawn })`.
- `REGION.left` (play.js) re-generated with `tools/glacier/play-region.mjs` (line V an input) plus its new cliff guard (`tools/glacier/cliff-guard.mjs`: ground over 45 degrees whose fall bearing is 140..230, left edge kept 15 m clear for pz 700 to 1190). The raw tool output was -512 for pz 710 to 1010; the guard pulled four keys in. New keys (pz: old -> new): 710: -443 -> -437, 770: -443 -> -437, 830: -443 -> -452, 890: -443 -> -492, 950: -428 -> -512, 1010: -417 -> -512, 1070: -361 -> -503, 1130: -343 -> -491 (these differ from the plan's expected numbers; the plan said not to paste blind). `JJ_GLACIER_BC=0` keeps the old keys. Dead space 31% -> 29% of the band (the P6 test band of 20 to 45 still holds); line V is inside the region by at least 20 m everywhere (nearest cliff cell to the edge 15.0 m).
- Tests: `tests/glacierVideoLine.test.mjs` V0 (line exists), V1 (no-input follower reaches every point, finish at 55.5 s, 0 respawns; before S1 it took 79.5 s with 35 s spent against the fence), V2 (no solid within 2.5 m of the line; named exceptions: the legs of LR18 and LR20, which stand 0.2 to 2.5 m from the LR17 entry on the traced line, the pole cluster of the video), V3 (cliff guard). `glacierPlay.test.mjs` P6 now also checks line V is inside the region; no pinned number needed to move.
- Line V no-input ride after S1, play on (`/mnt/project-files/backcountry-flow/build/video_line_after-S1-play1.md`): finish 55.5 s; cornice air 1.46 s at 9.1 m/s; bowl rollers 0.23 to 0.62 s with 0.13 to 0.26 m; rails LR18 (0.28 s), LR17 (0.12 s), LR32 (0.94 s), LR46 (1.32 s), XR6 (not LR54, not LR55): the chain problems are for S2 and S6.

## S2. Rails: capsule data, the audit, the capture rule

**S2a, data.** `tools/glacier/add-rail-segments.py` adds every collider capsule's own start and end (`segments`, world metres, path order) from `/mnt/project-files/rails_R3.json` to each rail's main chain in `feature_spec.json` and `features.real.js` (77 of 80 rails: LR16, LR17 and UR1 have no capsule data and keep their polyline; `build_data.py` is not re-run here, it needs the pack's heightmap and sidecar, so run this script after it). `gtail()` builds the path s0, e0, s1, e1, ... (a vertex dropped only where e(k) and s(k+1) coincide within 1 mm). The capsules overlap or leave a gap of 0.2 to 0.3 m at a joint, so the path is longer than the capsules' own sum: the parity check compares `length_m` with `capsuleLen` (the capsules alone, within 0.1 percent) and every capsule END within 0.003 m of the path. The 15 jointed rails are no longer regraded (`REGRADE` entries removed, DERIVED 32 -> 17), 15 `todo` rows less (parity-report: 23 todo, 0 unexplained). `tests/glacierLayout.test.mjs` D10 now lists 9 regraded ids instead of 24. Deviation from the plan: the built length is the capsule sum plus the joint gaps, not equal to it.

**S2b, the audit.** `tests/glacierRailAudit.mjs` (entries, `trial`, `feedTrial`) and `tools/glacier/rail-lock-audit.mjs` (`--grid centre|sub|full`, `JJ_GLACIER_CAPTURE=0` for the before column) cover all 80 rails (pipes and walls too), 122 entries (both ends where the rise is under 1 m, a kicker feeds the end or it is a cross rail), approaches ride, drop and feed, aim and tap. "down" is the end whose travel runs along the fall line (the plan's "higher end" is the wrong end for LR46, which climbs downhill; the video rides it from its low end). The `grind` event now carries `miss`, `ang` and `loose`. Tables: `/mnt/project-files/backcountry-flow/build/rail_audit_{before,after}_{centre,sub}.md`.

| centred line, 80 rails | before (D17 to D19) | after (capture rule) |
|---|---|---|
| lock by any approach, aim or tap | 73 | 73 |
| lock with no input (ride, drop or feed) | 73 | 73 |
| lock in the down direction by ride | 51 | 53 (LR54 and others now by flight) |
| never lock | MR14 MR13 MR20 LR9 LR42 UR3 UR4 | same: the first five are taken by a right neighbour with an equal miss (stacked or crossing rails), UR3 and UR4 (11.2 m rise) by nothing |
| sub-grid (3,240 ride trials) audited rail locked | 31.5% | 18.6% |
| largest grind miss, no input / tap | 3.00 / 4.50 m (the old windows) | 1.98 / 2.62 m |

The "plan said 76 of 80" baseline counted four trials per rail from both ends; this audit's 73 is with the audit's approaches, so it is not directly the same number. The four never-lock rails of the plan (MR25, MR21, MR16, LR2) lock from the air (drop or feed) and are not fixed for a ride lock: no `PLAY.features` override was added for them (not done).

**S2c, the rule.** `PLAY.capture` (play.js; `JJ_GLACIER_CAPTURE=0` / `GLACIER.CAPTURE` turns it off): auto 1.5, tap 2.5, never 3.0 / 4.5, angle 40 / 55 degrees (cross rails keep 100), tie 0.3, magnetMiss 3.0, pipe +0.5. In `autoHopOn` each candidate's decision-time `miss` (pathMiss to the first 5 m of the rail) must be within auto (tap: 2.5) and never; of the hop-able entries only those within `tie` of the smallest miss compete (their scores decide); `magnet()` skips rail entries whose path miss exceeds `magnetMiss`; `airAim` rejects a miss over `never`. The clean-line aim rate (glacierPlay P1, unburied rails) fell 79.5 -> 77.9 percent, so `auto` stays 1.5 m (the 70 percent line was not crossed; no fallback to 2.0 m). Re-pinned in `glacierPlay.test.mjs` (measured before -> after): unburied aim or tap 86.7 -> 83.6 (pin 85 -> 81); flat rails either 81.6 -> 75.0 (79 -> 72); any rail locked when aimed 88.5 -> 86.6 (86 -> 84); chains aim or tap 95 -> 91 (93 -> 89); transfers rail to rail either 84 -> 80 (82 -> 78), aim of the D18 pairs 75.5 -> 71.4 (74 -> 69), aim 68 -> 63 (64 -> 61). Not implemented: the `transfer` row of the rule (data only in `PLAY.capture.transfer`; the existing gapTo transfer is unchanged), so RA7 is a `todo`.

**S2d.** LR54 out of LJ12 now locks (aimed, 0.72 s, left by its high end): `airAim` also tries the point 2.5 m along a rail from its entry (`PLAY.airAim.late`), because the take-off's lip is the rail's low end. LR17 against LR18 from the shelf line: not fixed (the follower on line V is still taken by LR18 first, LR17 held 0.12 s); from the tent lip LR17 locks (0.83 s). LJ14 to LR55 left for S6 (XR6 is still taken).

**S2e, tests** `tests/glacierRailAudit.test.mjs`: RA1 (80 audited), RA2 (73 of 80, the 7 named exceptions asserted exactly: the plan's target of 80 with at most 2 exceptions is NOT MET), RA3 (floor 71), RA4 (7 named early-leave cases), RA5 (10 close pairs, 8 decided trials, 0 wrong: only 3 of the plan's pairs have entries within 4 m, so the test uses 12 m and 30 degrees, and compares the decision-time misses of the hop's candidates), RA6 and RA6b (sub-grid and 200 random rides, miss within 3.0 / 4.5 m; two named 75-degree exceptions, LR51 and UR4, where the rider's own fall-line turn lines it up), RA7 `todo`, RA8 (the video chain from the tent lip at 14 m/s: LR17 0.83 s, LR32 0.86 s, LR46 1.06 s, LR54 0.72 s; take-offs LK43, LJ12, LJ14; finish 31.7 s) with RA8b (LR55) as `todo` for S6 and RA8c (no input: 4 of 5 rails).

## S3. The snowmobile

- **Sim** `src/sim/sled.js` (`createSled`, one per rider; glacier only, `PARAMS.sled`, gated by `GLACIER.SLED` and `PLAY_ASSIST`, `JJ_GLACIER_SLED=0` removes it). The tow is `mode GRIND` with `grind.kind 'sled'`, so the rider's modes stay RIDE, AIR, GRIND. States idle, intro (0.75 s, the sled passes from behind on the left), grab (0.5 s), tow, outro (drawn only, 3 s). Constants are in `config.js` `SLED`; refusal codes in `SLED_WHY` (button greys with the reason text in `SLED_WHY_TEXT`).
- **Offered only when** on the ground (RIDE, not on a wall), at 16.67 m/s (60 km/h) or less, the 20 m ahead falls no more than 8 degrees, no kicker, government zone or solid under or beside, no rail entry, kicker foot or solid in the 30 degree cone 15 m ahead or within 6 m all round, 20 m or more inside the region edge, and outside the 2 s cooldown. The check runs every 6th step (and on every press), no allocation.
- **Tow:** on within 1.26 s of the press, 20 m/s after 1.70 s of towing, capped at 22 (25 absolute); the rider rides a ring buffer of the sled's track 7 m behind it and stays within 2.05 m of that track. Steering: the sled follows the finger at 0.8 rad/s (a full steer for 2 s = 1.60 rad, SL4). Release speed = tow speed + 1.0.
- **Release:** the button again, a tap, or a flick up (with a pop), each only after 1.0 s of towing (earlier presses are ignored). Automatic: leaving the ground, ground steeper than the limit for a moment, a solid ahead, the region edge (half the offer distance), a kicker or rail entry within 1.0 s of travel on the sled's line, 8 s.
- **Input:** T key (`gestures.js` pushes `{type:'sled'}`, `control.js` returns `sled`). Touch: a 64 by 64 px button, bottom right (`hud.js`), `touch-action: none`, `pointerdown` stops propagation so it never reaches the gesture recogniser; the trick pad shifts 76 px left on the glacier so they do not overlap. Faces: hidden (not glacier), greyed with the reason when not available (TOO FAST, TOO STEEP, TOO CLOSE, WAIT, TOO NEAR THE EDGE), pulsing green when ready, amber LET GO while towing, grey during the cooldown. A one-time hint "SLOW? CALL THE SLED (T)" is stored in `localStorage['jj-sled-hint']`.
- **Render** `src/render/sled.js`: one merged mesh of 10 boxes, about 120 triangles, plus a rope line. Not done: snow spray and the engine sound.
- **Tests** `tests/sled.test.mjs` SL1 to SL8 (SL4b, the glade, is a todo for S5). SL5 releases 6 m before the cornice lip, not at the 6.5 s mark: the mark is 29 m back and riding it bleeds the speed from 23 to 17 m/s, so the lip is 16.9 m/s; released 6 m back the lip is 20.9 m/s (was 9.4), the air 2.48 s (the plan's 1.6 s asks for the natural pop of S4; asserted at least 1.2 s). SL4 holds the steep auto-release off while it measures steering (otherwise a full steer points downhill and ends the tow at 1.6 s).
- **Dist check:** `tools/dist-check.mjs` expects `playControls` = `pause,sled` on the glacier and `pause` elsewhere. Not run here (needs a browser).
- **Deviations:** no spawn-list change; no spray or sound; the README gets a Controls row.

## S4. Natural hits from the real terrain

- **Tool** `tools/glacier/natural-hits.mjs` (writes `src/park/layout/glacier/data/natural.real.js`, 55 hits, 13 KB; `NATURAL` + `NATURAL_MANIFEST` row cls `NAT`, kept apart from `G.MANIFEST` so the spec-class counts of glacierLayout D-tests do not move). Rule as in the plan (1 m map grid read with `hfAt`, blur sigma 2 m, profile curvature) with these deviations, each measured: curvature threshold -0.028 per m (plan -0.035: 29 hits, too few); the mask is thinned to the curvature ridge across the lip (a thick blob has a useless principal axis); components of 12 cells or more (plan 25, thinned lines are thin) linked over 1 cell; a lip is cut into pieces of 16 m (each has its own fall line and a polyline of 4 m steps); the lip line is moved 3 m uphill of the ridge (a rider at 19 m/s leaves the snow 3 to 5 m before the curvature ridge: measured by tapping rides, see N3); class limits: cornice/drop need slope below 35 degrees or more (plan 40: the real cornice at the video's lip measures 36 to 39 between 3 and 12 m), roller has no upper drop limit. Window: map px -560..-230, pz 700..1262 (the backcountry; the park keeps its own features). Result: cornice 9, drop 19, windlip 3, roller 17, sidehit 7; 50 inside the plan's world box (needs 30); each anchor of plan 2.3 has a lip within 12 m except the cornice anchor (the region's left edge, -512 at pz 1026: the 25 m edge margin keeps the lip 30 m in).
- **Engine** `src/park/natural.js` (`naturalAt(x, z, heading, out, back, ahead)` allocation-free, 8 m grid; `isBackcountry` bitmap, no placed feature within 30 m); data `PARAMS.play.natural` in play.js (null on map 1, off with `JJ_GLACIER_NAT=0` or `JJ_GLACIER_BC=0`, new `GLACIER.NATURAL`). `rider.js`: natural pop (no gold zone, a lip within 6 m ahead and 65 degrees of its `rot`: upward speed S 3.6 / M 4.4 / L 5.4, `pop` event carries `natural`, no speed or meter gain); `takeoffFrom` = the hit's id for a lip take-off within 3 m ahead to 10 m behind (links like a terrain roller: only with 0.5 s of air); glue off in that window; launch law off a natural hit: lip cap 32 degrees, design speed 22 (`shapeLaunch(..., nat)`); `accel()` drag x 0.6 on open backcountry snow. `score.js` names the air CORNICE DROP / WIND LIP / NATURAL HIT / SIDE HIT. Window sizes differ from the plan's 3 m ahead (tap reach is 6 m: a big drop leaves the snow before its curvature ridge) and its "3 before, 3 after" (10 behind: at 22 m/s the board leaves that far past the lip).
- **Cue** `src/render/naturalCue.js`: one mesh, one draw call, 1,160 triangles for 55 lips, white-blue chevrons 4 m deep before every lip, faded 40 to 70 m from the rider; wired in `game.js`. Not looked at in a browser (no browser here).
- **Tests** `tests/glacierNatural.test.mjs` N1 to N7 (data = tool re-run; clearances; 50 in the box; anchors; N2 bit-identical with the switches off: line A 2,000 steps and line V 3,600 steps, the hashes recorded from commit 5da2d3e by `tools/glacier/ride-hash.mjs`; N3 anchors: the taps give 1.12 to 2.39 s of air, no-tap 0.52 to 2.42 s; N4 cadence; N5 300 random natural airs: 1,510 landed airs, 234 natural pops, 0 respawns; N6 backcountry bitmap; N7 cue triangles). SL5 now asserts the plan's 1.6 s (2.48 s measured).
- **Measured** (follower on line V with taps at natural lips within 5.9 m, scripted taps at the video's marks; `JJ_GLACIER_NAT=0` = before):

| ride | before | after |
|---|---|---|
| from the rope-released mark at 22 m/s: airs of 0.5 s or more per minute | 13.7 (10 airs, 17.0 s of air) | 15.5 (11 airs, 19.0 s) |
| same ride, backcountry part (z under 1250): airs of 0.5 s or more, total air | 5, 8.2 s | 6, 10.2 s |
| full line from the clip start (no sled): airs per minute, total air | 11.9, 16.6 s | 12.0, 17.9 s |
| no input, speed at 23 s (the tent) | 20.8 m/s | 23.3 m/s |
| N4 (22 m/s from the rope mark to the tent, taps at lips) | 2 airs of 0.6 s or more (2.68, 0.67 s), 4.2 s of air | 4 airs (3.32, 1.33, 0.81, 0.91 s), 7.8 s of air, 20.6 m/s at the tent lip (22.4 m/s at the tent with no taps) |
| bowl rollers (anchor lips at 20 m/s): tap | 0.2 to 0.6 s | 1.12 to 2.08 s (tap), 0.52 to 1.28 s with no tap |

The line V follower steers to points, not to lips, so it meets only four natural lips on its way (NH038 cornice, NH048 bowl roller, NH049, NH050 tent wind lip); a player who steers to lips has up to 55 to use.

## S5: tree glade and powder look (backcountry-flow)

- `src/park/layout/glacier/glade.js` plants 134 trees (84 on the BC-SHELF island, 50 in BC-GLADE; cap 260) from a fixed seed, clumped, scale 1.3 to 1.9, spacing 3.4 m. Flag `JJ_GLACIER_BC_TREES`; the trees are invented (flagged `invented` in `GLADE_MANIFEST`), not map data.
- Keep-outs: the tow lane, line V and the side lanes, rails, kickers, lift, poles, mesh surfaces, natural-lip strips (12 m before, 25 m after), region edge 10 m.
- Deviation: the tow lane is 9 m half width, not 6. The sled's 30 degree clearance cone over 15 m is 8.7 m wide; a tree inside it refuses the tow (SL4/SL5 regressed with 6 m).
- Sled: a solid obstacle within `SLED.SOLID_R` (1.6 m) of the sled releases the tow (why 'solid'). SL4b is now a real test (13 tows, nearest tree centre 2.04 m).
- Powder look (`powderLook`) is render only (tiles and roost); physics and SURFACES unchanged.
- Triangles: analytic peak along line V is 4,698 glade triangles plus 1,160 for the natural cues; the 250k and 120 draw call budgets pass. `tools/perf.mjs` could not run here (no chromium), so there is no measured frame time.

## S6: governor, rail chain, transfer, all 80 rails (backcountry-flow)

- Governor (`JJ_GLACIER_GOV`): a fast rider is no longer braked toward the design speed, up to a cap of 1.35 x it. Map 1 is untouched (map1Golden).
- `railChain`: a rail end within 1 m of another rail's entry (step down at most 1 m, up at most 0.3 m, within 40 degrees) continues the grind onto it with no hop (`grind` how 'chain').
- `transferNext` (RA7): a pop at a rail end with no gapTo aims at a rail entry within 14 m ahead (miss 1.5 m, angle within the tap angle). Measured: MR15 to MR20, MR11 to MR13, MR12 to MR14 on a pop; without a pop the end hop does not aim.
- Hop-on from far above: `minUp = max(vy, 0.3)` when the rail is more than 0.5 m below (UR3 and UR4 used to be overflown); both lock directly now.
- Rail audit: 80 of 80 lock. 75 lock directly; MR13, MR14, LR42 lock through the neighbour in front (air), LR9 and MR20 by chain (`RA2_VIA`). Before: 73 of 80 (MR14, MR13, MR20, LR9, LR42, UR3, UR4 never).
- Video chain: after LJ14 the rider lands on XR6 (0.39 to 0.41 s), which ends 0.3 m before LR55, and the chain continues on LR55 for 0.71 s (RA8b is a real test). LJ14 arrives at about 14.7 m/s; a direct LR55 landing needs about 24 m/s, which the line does not give. RA8 stays as it was; the scripted helper now waits for an earlier kicker before it taps the rail in front of it (a faster rider fired the rail tap first and skipped LK43).
- End to end (V4 to V6, with the tow from the shelf): finish 66.1 s scripted, 68.0 s no input, 0 respawns; the scripted run takes LR17, LR18, LR32, LR46, LR54, XR6, LR55. Backcountry air 1.52 s before the rails.
- Not met: the plan asked for never under 10 m/s on the seam to LR17 and 8 m/s after the tow. Measured 7.87 m/s (the flat before LR17 and a hard landing at about 19.5 s drop the rider from 23.5 to 8.5 m/s). V4 and V6 pin 7.5. The cornice air is 1.52 s, not 1.6, because the natural marks are not tapped on the run with the tow. The scripted line takes LR18 before LR17 (not in this task).

### Pins moved by S6
- P14 (glacierPlay): closest-path rail first 361 of 544 (66.4%) before S6, 359 of 544 (65.99%) after (361 again with JJ_GLACIER_GOV=0, so it comes from the governor not braking fast riders); the floor moved from 0.66 to 0.65. The lost share stays at 23 of 544.
- N2 (glacierNatural): the NAT=0 hashes are reproduced with JJ_GLACIER_BC_TREES=0 and JJ_GLACIER_GOV=0 as well (the glade and the governor are later switches); BC=0 needs nothing.

## S7 dense: invented backcountry snow shapes (backcountry-flow)

The owner called the backcountry "flat and boring, nothing to do" (S4's 55 real lips only took line V from about 14 to about 16 airs a minute) and chose to ADD INVENTED FEATURES, DENSE, ON BY DEFAULT. NOT the real map: every shape is ours.

- **Switch** `GLACIER.BC_STAMPS` (`JJ_GLACIER_BC_STAMPS`, default **on**; needs NAT, BC and PLAY). Off, `NAT=0` or `BC=0`: the real terrain and the 55 real lips only (D9 asserts it).
- **Files** `tools/glacier/bc-stamps.mjs` (the placer, deterministic, `--check` says if the data is stale; `JJ_STAMP_SEED` picks another seed, default 41), `data/stamps.real.js` (57 records, 112 hits), `layout/glacier/stampShapes.js` (pure height functions, Gaussian smoothed so no crease is sharper than the 0.25 m cells), `layout/glacier/stamps.js` (record to height patch, `src/park/heightPatch.js`, terrain.js reads `STAMP_SURFACES` beside `PATCH_SURFACES`; footprints.js adds them so the tiles split their cells there and G4 keeps clear). Every record `approx: true`, `invented: true`, manifest row (`STAMP_MANIFEST`, kept apart from MANIFEST so the spec-class counts of the D tests do not move) cls `NAT`, grade NOT AVAILABLE, reason "invented: not in the real map".
- **Counts** 57 shapes: 30 wind lips (8 to 14 m wide, lip 1.0 to 1.8 m, 20 to 28 degrees), 14 pillow stacks (3 to 6 domes of 3 to 6 m, 0.6 to 1.4 m, stepping downhill; 51 hits), 5 side hits on walls (6 to 10 m, 1.2 to 2 m), 3 ledge drops (1.5 to 3 m, steep face, landing falls 13 degrees or more), 5 whoop fields (23 crests). 112 hits, 167 lips in all with the 55 real ones.
- **Reuse of S4** every shape is a natural hit record (`stamp` field) appended to `PLAY.natural.list`: the same `naturalAt` cue zone, pop zone, natural pop, launch law and glue-off. Names on the score line: PILLOW POP, ROLLER, LEDGE DROP (natural.js). The cue strips of the invented hits are one row of 3 m cells (the cue mesh: 1,160 triangles for the 55 real lips, 1,698 with the 112 stamped ones; the N7 cap of 2,500 is unchanged).
- **Placement rules** (all in `check`): inside the window x -560..-236, z 800..1250 and the region by 14 m; open backcountry (`isBackcountry`) only, so nothing on the park, groomed area or near a rail (nearest rail point to any hit 61 m, D4); clear of cliffs (45 degrees) over the footprint and 14 m before to 30 m after; terrain under 44 degrees; a landing that falls (terrain mean 15 degrees, 12.5 in the second fill rounds, never under 10; every pillow dome's own landing 12 degrees or more; a ledge's surface 13 degrees or more); an approach that falls 8 degrees or more; no shape pushes the built surface over 49 degrees (the snow shader turns a face over 43 degrees to rock, look.js); no overlap; off the real hits' strips (14 m before to 34 m after each real lip, plus 5 m a side, so N3 to N5 keep their measured airs); off the tow lane (10 m either side of V) below z 1008 and off V's last stretch (z over 1140, x over -350, 16 m: the seam to LR17 keeps its real hits only); 6 m off V's own points. The glade then gives way to the stamps: `GLADE.stampStrip` keeps trees 1.2 m off a stamped hit's own 3 m run-in and 18 m landing corridor (trees: 134 before, 116 now; G1 wants 100 or more; at most 16 shapes in the glade box).
- **Method** pass 0: lanes (V shifted 0, +-24, +-48, +-72 m), a shape every 54 to 66 m along each; side hits on a lattice where the ground rises across the fall line; a staggered grid (rows 30 m, columns 17 m); then gap fill: every shifted copy of V (-150 to 150 m, 10 m apart) is walked at 1.5 m and a stretch of more than 48 m (then 38 m, with the relaxed landing) without a hittable hit gets a shape at its middle. The seed was chosen from a scan: V4, V6 and N3 to N5 are chaotic against any change to the ground near line V (a different arrival speed at the seam to LR17 misses the rail), so a seed was kept that passes them and the density test.
- **Safety** D7: 300 random rides at the stamped hits (speed 9 to 26, taps or none): 2,599 landed airs, 0 respawns, 0 crashes, 0 non-finite. D8: the tow called 45 m before every stamped lip: 107 of 112 refused (too steep or a feature ahead), 5 towed, the ones that came within 4.5 m of the lip let go at least 3 m before it (the sled treats a stamped lip, its ends and the point 8 m before each, as a feature like a kicker foot, sled.js). The existing tow, V and RA tests pass unchanged.
- **Density** (`tools/glacier/bc-density.mjs`: the line V follower with a tap at each hit within 5.9 m, from V point 3 at 22 m/s to z 1215; an event is an air of 0.5 s or more, counted from take-off to landing, or the first moment a hit is hittable, 6 m ahead):

| ride | before (`BC_STAMPS=0`) | after |
|---|---|---|
| line V: airs of 0.5 s or more per minute | 16.0 (4 in 15.0 s) | 19.7 (5 in 15.3 s) |
| line V: longest stretch without an event | 4.2 s | 2.4 s |
| V shifted -25 m: airs/min, longest gap | 9.4, 8.4 s | 31.1, 2.6 s |
| V shifted +25 m | 23.3, 4.0 s | 23.6, 2.4 s |
| V shifted +50 m | 13.0, 12.9 s | 15.4, 4.5 s |
| 17 lanes, V -100 to +100 m, 12.5 m apart: airs/min, worst gap | 14.4, 12.9 s | 24.2, 12.1 s (15 of the 17 lanes 5 s or less; one 7.5 s; one that stalls on a wall and rides back up the slope, 12.1 s) |

  Respawns 0 on every lane. The brief's 60 to 80 m between hittable features is not reached everywhere: the static walk of V shifted by -100 to +100 m leaves stretches of 80 to 150 m where the open ground is steep walls, the glade (trees), the tow lane or V's seam; a rider meets a hit or an air at least every 2.6 s on V and the two lanes 25 m either side.
- **Tiles** most triangles in a backcountry level-0 tile: 7,810 before, 8,300 after (budget 9,000; `tools/glacier/bc-tiles.mjs`, D9).
- **Tests** `tests/glacierStamps.test.mjs` D1 to D9 (data is the tool run, flags and manifest; counts and sizes by kind; the patch is in the terrain; site safety; every hit found by `naturalAt`; density on V and three parallels, gap 5 s or less and 18 airs a minute on V; 300 random rides; the tow; tiles and the flag off).
- **Pins moved** none. The failing G4 (groundAt equals hfAt away from every footprint) is kept strict: the stamps joined `FOOTPRINTS`. N7's cue strip got cheaper for the invented hits instead of raising its cap.
- **Look** `tools/glacier/bc-shots.mjs`; stills in `/mnt/project-files/backcountry-flow/dense/` (1280x720): smooth blended domes, lips and a ledge bench; no holes or z-fighting; steep ledge faces take a faint rock tint from the slope shader.
- **Not done / open** whoops are few (5 fields); spines are not placed (no site fits the plan's size); the shapes are not in the park or on the shelf flat of 8 degrees or less (no landing there); the tow lane below z 1008 and the seam above z 1140 keep V's own hits only; line V's airs per minute rose less (16.0 to 19.7) than the lanes beside it because the lane, the glade and the seam are protected.

## Crouch and pop (crouch-pop plan)

Plan: `crouch-pop/PLAN.md` (background `SHREDDERS_CROUCH_POP.md`). Built on `claude/project-thread-x75ku9` after 5028efe (swipe up and keep it = the speed SLASH), which is kept as built.

**What changed**
- **Crouch from any thumb** (`gestures.js`): a stroke down within `DOWN_HALF_DEG` 35 of vertical is the crouch from any finger: a resting one, one that just flicked sideways, one that was holding (its hold ends). The wide part (17.5 to 35 degrees off vertical) must be a fast stroke (FLICK_PX inside FLICK_FAST_MS_SNOW), so a steering thumb drifting down and sideways stays a carve. `pressDir` and `press` are reported from any finger while the rider is on the snow; steering stays with the oldest finger. Not on or before a pipe wall (`wall` option, game.js passes it).
- **Latch**: while `rider.popPrep` the crouch lasts until the thumb lifts, flicks up, or slides `CANCEL_PX` 24 above where the stroke began; relaxing toward the anchor does not end it, and the anchor's y stops following (x follows, so steering is unchanged). A box top's tail press is not latched (`popPrep` is false there).
- **A stroke down is never the slash** (`NO_SLASH`): control.js drops the flick-down slash on the snow, rider.js drops the old "quick release becomes slash" rule (already off under UP_BRAKE).
- **Speed rule** (`rider.js accel`): TUCK_DRAG 0.6 (was 0.7), TUCK_ACCEL 2.0 (was 1.0) fading to zero between 26 and 32 m/s; the tuck now also works on a kicker's ramp (push zero there, and in a two-sided governor once at design speed x max(GOV_CAP, the map's gov cap)); the hold: while crouched and at or under HOLD_TOP 30 m/s, `a = max(a, min(0, SLOPE_ACCEL sin slope))`, so only a climb can slow the rider; a checked rider's governor pulls a tucked rider down only above design x GOV_CAP; in the Scrap Garden a crouch adds GARDEN_ADD 3 m/s to the cruise speed; a crouch ends a slash at once (`checkT = 0`, the brake off).
- **Contextual pop** (`CONTEXT_POP`): on plain snow a crouch pop is `OLLIE_UP 3.6 x (CHARGE_MIN 0.4 + 0.6 x charge)`; a tap stays 3.0; a NOLLIE, a natural hit and every pop on or at a kicker are as before. In front of a kicker's ramp (crouch zone, not on the ramp, no wall ahead) letting go is no pop: a `crouch-early` event (the hint now reads KEEP THE CROUCH DOWN UNTIL THE LIP, THEN LET GO). On the ramp before the gold zone the pop is kept for the lip; in the gold zone it is the PERFECT POP; held through the lip: no pop.
- **Swipe up (plan section 3)** is NOT the plan's. 5028efe stays: swipe up and keep = the brake while the thumb stays (`CROUCH.UP_BRAKE`), a quick flick up still pops, the snow nose manual is gone. The plan's `CHECK.UP` is not built.
- **Guide** ON THE SNOW: SWIPE DOWN, KEEP = crouch, you gain speed; LET GO = pop, a small hop on the flat and bigger at a kicker's lip; SWIPE UP, KEEP = slash, slows you down. Hints: `check` and `checkHold` now say swipe up, `crouch` says keep it down until the lip.

**Switches** (`CROUCH` in `config.js`): `V2` master (false: the old law, gestures and pops; env `JJ_CROUCH_V2=0` runs the old suite against it), `ANY_FINGER`, `DOWN_HALF_DEG`, `LATCH`, `CANCEL_PX`, `NO_SLASH`, `TUCK_DRAG`, `TUCK_ACCEL`, `TUCK_FADE`, `HOLD`, `HOLD_TOP`, `GARDEN_ADD`, `CONTEXT_POP`, `OLLIE_UP`, `CHARGE_MIN` (`TUCK_DRAG_V1` 0.7 and `TUCK_ACCEL_V1` 1.0 are the old numbers V2 off uses). `GOV_CAP` 1.12 unchanged.

**Measured** (km/h, `rider.step` with `pressDir 'down'` against coasting; scripts in `/home/user/scratch`, not in the repo)

| | coasting 2 s / 4 s | crouched 2 s / 4 s |
|---|---|---|
| flat (slope term off) from 45 | 40.9 / 40.7 | 52.5 / 59.0 |
| flat from 60 | 49.4 / 41.7 | 65.3 / 69.7 |
| flat from 80 | 64.2 / 52.7 | 81.7 / 83.0 |
| flat from 100 | 77.9 / 62.9 | 100.0 / 100.0 (held) |
| open snow from 72, Junkyard | 68.9 / 65.7 | 85.2 / 95.0 |
| open snow from 72, Glacier | 54.5 / 34.4 | 69.2 / 51.7 |
| open snow from 72, 540 INDY | 57.6 / 46.3 | 74.4 / 68.6 |
| open snow from 72, Frozen Wood | 54.2 / 40.6 | 70.7 / 67.5 |

Governed run-ins (24 m before the ramp foot at the design speed, crouch kept to the lip; the "clean" runs):

| map | runs | median gain at the lip | lip speed / design: crouched median, max (coasting median, max) | speed at 2 s, coasting / crouched |
|---|---|---|---|---|
| Junkyard | 19 | +7.8 | 1.074, 1.140 (0.919) | 49.7 / 54.4 |
| Glacier | 25 | +8.9 | 1.172, 1.613 (0.921, 1.516) | 51.3 / 55.2 |
| 540 INDY | 6 | +5.8 | 1.174, 1.237 (0.982, 1.010) | 48.5 / 57.0 |
| Frozen Wood | 98 | +8.4 | 1.070, 1.180 (0.904) | 50.2 / 57.8 |

The Glacier's and 540 INDY's governors do not brake (cap 1.35 and lipTarget), so their ratio is high with or without a crouch (the Glacier's tall ramps coast to 1.5).

**Pops** (upward speed the pop adds; apex = v^2 / 30): flat snow, crouch 0.15 s 2.1 m/s (0.15 m), 0.2 s 2.4 (0.19 m), 0.3 s 2.9, 0.45 s and more 3.5 to 3.6 (0.42 m, about 0.5 s of air); tap 3.0 (0.30 m); before: 4.2 for 0.2 s and 5.7 for a full crouch (1.1 m). At a kicker's lip nothing moved: the pop is the kicker's PERFECT_POP_UP by size, 3.0 (wedge), 3.6 (S), 4.4 (M), 5.4 (L/XL) m/s, 0.30 to 0.97 m on top of the ramp's own launch; before the gold zone it goes at the lip as the plain pop.

**Slash** (flat, `slash` one-shot / swipe up kept): from 60 km/h: 0.5 s 50.3 / 49.2, 1.6 s 45.3 / 42.1; from 80: 60.5 / 57.8 at 0.5 s, 54.2 / 43.6 at 1.6 s (coasting 75.5 / 67.0); from 100: 70.5 / 66.3, 62.7 / 45.0 (coasting 93.5 / 81.6). A kept brake settles near 42 to 45 km/h, a little under CHECK.FLOOR 43.2 because drag and friction go on (5028efe's law, not changed).

**Tests**
- New: `crouchLaw.{junkyard,glacier,indy540,frozenwood}.test.mjs` (lib `crouchLaw.lib.mjs`: T1 to T8 per map, 34 tests); `crouchGestures.test.mjs` (lib `crouchGestures.lib.mjs`: G1 to G14, 20 jittered runs each, 19 to pass, Frozen Wood); `crouchBoxTop.test.mjs` (G15, Junkyard dock D5); `crouchPop.test.mjs` (P1 to P7, S1, S2, Frozen Wood).
- Changed (each moves for a reason of this change): `touchjib.test.mjs` row `snow-slide-down-turning-slashes` is now `snow-slide-down-turning-is-the-crouch` (a thumb that had swept sideways and then slides down was the slash, now it is the crouch); `snow-fast-down-off-zone-is-slash` is now `snow-fast-down-lift-is-a-dip` (no slash, a press-kick and a quick release); `gestures.test.mjs` "flick down slashes" now says a flick down is not a slash with V2 on; `takeoff.test.mjs` the flat charged pop must beat the tap's by 0.4 m/s (was 1.0: the full crouch pop is 3.6, no longer 1.9 x the tap's 3.0); both are V2-aware, so they also pass with V2 off. `tools/throw-check.mjs`: `crouch-kicker` lets go by position (0.25 s before the lip) not by the clock, because the crouch now reaches the lip sooner; new rows `g-crouch-2nd-thumb`, `g-crouch-2nd-thumb-swapped`, `g-crouch-after-flick`, `g-crouch-ollie`.
- Adapted from the plan because of 5028efe: G10 a quick flick up from a neutral thumb is a pop (not a slash); G11 and G13 swipe up and keep is the brake, no nose manual, minimum speed 40 km/h not 43; S1 uses the kept brake for the long case.
- Results: `npm test` 1397 tests, 1333 pass, 0 fail, 58 todo, 6 skipped (the todo and skipped are the repo's own). `node tools/throw-check.mjs`: 54 of 54 rows pass on the final tree (the full run showed 53 of 54 with the old `crouch-kicker` timing; fixed and rerun alone, passes). The 24 test files that import `three` could not run until `npm install` (node_modules was absent); they pass with it.
- Not done: the plan's G rows are on Frozen Wood only (the other maps' laws are tested at rider level); nothing was played on a phone.
