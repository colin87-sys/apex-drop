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
