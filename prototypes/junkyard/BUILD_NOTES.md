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
