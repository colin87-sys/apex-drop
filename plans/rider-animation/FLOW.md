# Flow layer: crouch, pop, air, prepare-to-land, land, recover

A body-weight layer on top of the clip animator (`src/render/anim/flow.js`, called from `RiderAnimator._flow`).
It follows what a measured study of a AAA snowboard game found: the rider is driven by a few smooth channels, each
with its own settle time, and every phase of a jump is a target for them. No clip data or assets are copied.
Revised after the study's verification pass: **measured** = from the study's data, **ours** = our own tuning.

| Phase | Trigger | Stretch target | Source |
|---|---|---|---|
| ride | ground, no turn | 1.0 | ours |
| carve | steering | 0.66 near flat to 0.88 at full lean (0.85 to 0.91 measured); follows lean, not a timed pump. Gated so riding straight stays tall | measured values, gating ours |
| wind-up | jump held | charge builds 0 to full over 0.25 s, then decays toward 75%; down to 0.66 | 0.25 s and 0.66 measured, decay ours |
| pop | leaving the ground | ollie 0.96 to 1.14; a turning ollie (steering hard at take-off) goes to 1.33 | measured |
| air | airborne | 0.90, tucks to 0.72 while flipping | ours |
| prepare to land | predicted touchdown under 0.5 s (sim gravity) | 0.80 | **ours** (the data has no prepare-to-land stretch) |
| land | touchdown | brief 0.15 s dip, deeper for sketchy or hard landings, then one held pose at 0.755 | 0.755 measured; dip and its depths ours |
| recover | after 0.3 s hold | eases up to 1.0 over 0.3 s | ours |

Settle times (measured): arms 0.25 s, spine 0.40 s, so the arms settle before the spine. Legs are quicker (0.045 to 0.2 s).
Landing poses in the source are keyed to landing angle, not to a duration; only its legacy clip is 0.33 s. We have no
landing-angle input here, so the dip depth uses the sim's landing kind (soft, sketchy, hard) and fall speed.
There is no bail threshold in the data, and none is used here.

`stretch` moves the hips (root Y); the existing foot IK keeps the boots on the board, skis or pedals, so the knees do
the bending. The layer is scaled to 65% while an action clip is fully playing, and is off for the wingsuit, rails and
wipeouts. Tests: `tests/anim-flow.test.mjs`.
