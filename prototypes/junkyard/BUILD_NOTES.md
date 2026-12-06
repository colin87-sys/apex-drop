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
