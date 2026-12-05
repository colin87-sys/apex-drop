# Flow layer: crouch, pop, air, prepare-to-land, absorb, recover

A body-weight layer on top of the clip animator (`src/render/anim/flow.js`, called from `RiderAnimator._flow`).
It follows what a measured study of a AAA snowboard game found: the rider is driven by a few smooth channels,
each with its own settle time, and every phase of a jump is a target for them. The numbers are our own tuning of
those ideas; no clip data or assets are copied.

| Phase | Trigger | Stretch target | Notes |
|---|---|---|---|
| ride | ground | 1.0 | carving loads the legs to 0.78 at the apex and the release overshoots past 1.0 (under-damped spring) |
| crouch | jump held | down to 0.66 | torso leans forward 0.28 rad, settles in 0.09 s |
| pop | leaving the ground | kicker 1.33 for the first third, then 1.14, relaxing to 0.90 | 0.15 s (0.30 s long pop), settle 0.045 s |
| air | airborne | 0.90, 0.72 while flipping | settle 0.16 s, arms lifted |
| prepare-to-land | predicted touchdown < 0.5 s (sim gravity) | 0.80 | torso forward, arms relax |
| absorb | touchdown | soft 0.70, sketchy 0.62, hard 0.58 (deeper with fall speed) | 0.33 s, settle 0.06 s |
| recover | after absorb | 0.80 to 1.0 | 0.4 s, settle 0.2 s |

`stretch` moves the hips (root Y); the existing foot IK keeps the boots on the board, skis or pedals, so the knees do
the bending. Pitch settles in 0.4 s and arm lift in 0.25 s (slower than the legs, which is what makes it flow).
The layer is scaled down to 65% while an action clip (landing, grab, trick) is fully playing, so it adds to the
clips rather than doubling them. It is off for the wingsuit, rails and wipeouts.
Tests: `tests/anim-flow.test.mjs`.
