# Port Shredders movement and physics 1-to-1: inventory, gaps, parity tests, plan

Thread: "Port Shredders movement and physics 1-to-1". Base: `claude/project-thread-cxri7k` (trick rebuild, PR 268) merged with
`claude/project-thread-n8i76e` (Shredders pace, PR 269). Branch `claude/project-thread-tis218`.
Split with the trick thread: it owns in-air rotation (flick momentum, pose MOI, upright pull, corks/flips) and the in-air body. This
thread owns everything else that moves the rider: ground, pop, landing, rails, camera, and the body on the ground.

Rule (project instructions): where Shredders data exists, use it; write our own only where it truly does not, and say so.
Method (coin, 11 Dec): every relevant move gets an automated parity test against Shredders. A move that does not match within
tolerance is wrong: extract the missing data or redo the system, then re-test.

## 1. Sources of truth (what Shredders data exists)

| Source | What it gives | Where |
|---|---|---|
| Decompiled ground physics | turn law (UpdateFromLean: a = 35 tan(lean) grip s, omega = a/v, clamp 4 rad/s, low-pass 12/s), velocity rotated (speed kept), friction (mu 0.012 dyn, x(1+4 clamp(tilt/30)) on edge, x(|cos|+|sin|) of slip), drag 0.004786 v^2 ground, 0.01914 v_h^2 air, g 10, materials (snow/deep/ice/rock/metal grip and friction), brake constants (BrakeAcceleration 100 etc., formula partly), side brake (structure only), no pump/boost/governor/assist | riding-feel/shredders-riding-decompiled.md, riding-feel/CHECK.md, physics/FRICTION_DRAG_RECOVERED.md, PHYSICS_RECOVERED.md |
| Decompiled crouch/pop | crouch = hold, adds no speed, zeroes brake, holds the carve; release starts a 0.15 s extension; pop = (0.4 + 0.6 charge) x MaxTakeoffVelocity, charge full after 0.3 s; velocity along the ground normal only; K (m/s scale) not decoded | crouch-pop/SHREDDERS_CROUCH_POP.md |
| Serialized settings (rider prefab) | RideSettings, TakeoffSettings, JumpSettings, LandWeights (clean 5 deg, aligned 20, slide-out 90, residual spin 300 deg/s), PoseWeights, IKRigSettings, ActionRotationAngles (carve roll 40, slow 20; skid yaw 25 roll 30; brake yaw 90 roll 50 pitch -40), StandardFollow camera (MinDistance 3, MaxDistance 6, FOV 60..110 over speed 2..40, RideAngleLR 15, smoothIntentionDampening 6.19 ...) | H:\ShreddersExtract\animation\REPORT.md, raw\so, raw\monob_all |
| Pose-sequence data (77 assets) | crouch/pop/land/carve stretch values, per-channel relax times, sequence lengths | animation REPORT sections 3-8, poseanim_summary.json |
| Legacy clips (215) | carve, prepare, ollie, land, rail, grab clips (already ported B0..B7) | animation-port/ |
| **Developer ghost ride (PeakParkRace)** | 4620 frames, 154 s, ~30 Hz: SbController position + rotation, board-local pose, **camera pose**, state (ride/jump/rail). Real Shredders motion on the Peak Park top line: speeds, turn rates, body roll, take-offs (pop size), landings, camera framing | three-lines/peakpark_top/line/ghost_recording.npz, ghost_events.json, timing.json |
| Reference clips | target fluidity (the ~1:03 and ~0:57 clips, the six trick clips, The Yard tour) | project files |

New this thread: the ghost had never been used for movement. First read (`ghost1.py`, riding frames over 3 m/s):
speed median 20.0 m/s (p5 11.9, p95 26.8); body roll median |11| deg, p95 35, max 50; lateral acceleration p95 11.7 m/s^2,
p99 15.7; turn rate p95 about 35 deg/s; camera 2.5 m behind (p5 1.6, p95 3.4), 1.8 m over the SbController (about 2.75 m over the snow),
pitched 29 deg down (p5 45, p95 6), yawed up to 18 deg off the travel (RideAngleLR 15). In the air: 2.7 m behind, 0.5 m above, 19 deg down.
Pop size from the ghost: the knuckle take-off (#9) leaves at +10.6 deg where the passive model leaves at -0.5 deg at 16.7 m/s: about 3.2 m/s
along the normal (one sample: fitted, not decoded).

## 2. Inventory: every movement system, data status, our status

Legend: data = E (exists, extracted), P (partial: structure or one sample; the rest fitted), M (missing). Ours = PORTED / PARTIAL / OURS (invented) / NONE.

| # | System | Shredders | data | Ours today | Gap |
|---|---|---|---|---|---|
| G1 | Speed on the snow (slope, friction, drag) | g sin - mu g cos - 0.004786 v^2, no floor, no governor | E | Peak Park / Maple: PORTED (PARAMS.ground) plus floor push 3 m/s and a push-only run-in governor; other maps OURS (floor 12 m/s push, governor both ways) | other Shredders maps; governor |
| G2 | Carve turn rate | lean -> a = 35 tan(lean) grip s(v), omega = a/v, cap 4, 83 ms low-pass | E (full-stick lean P: RadialLean 22 / clip roll 40 / ghost) | heading rate = steer x 2.4 x clamp(12/v) plus Shredders law at a 45 deg lean added with steer^2 (Peak Park only) | lean is not a state; full lean not settled; ghost says turns are far softer than ours |
| G3 | Lean dynamics | stick -> pose lean chased (RotationTime 0.15, 3000 deg/s^2), InputLeanVelocity 5 | E/P | steer follower 10/s, no lean state | redo |
| G4 | Slip, skid, side brake | board heading and travel differ; grip cos(slip), tilt term 0.5 sin(slip), side brake on lateral speed, friction x(|cos|+|sin|) | P (side-brake formula not decoded) | NONE (travel = heading, slip exactly 0) | redo; side-brake strength fitted |
| G5 | Edge friction | mu x (1 + 4 clamp(tilt/30)) | E | Peak Park: mu x (1 + 4 |steer|) | map to the lean, not the thumb |
| G6 | Brake / speed check | stick back: BrakeAcceleration 100 x interpolators (speed, slope, lean-to-brake), board yaw 90 roll 50 (brake pose); no floor | P | swipe-up hold: ds/dt = -1.5 (v - floor), cap 15 m/s^2 (Peak Park floor 6) | fitted shape; pose from ActionRotationAngles |
| G7 | Crouch | adds no speed, no tuck drag, holds clean carve, zero brake | E | crouch adds 1.0 m/s^2 and cuts drag 30% (coin's 7 Dec choice) | design decision (ask) |
| G8 | Pop / ollie | 0.15 s extension, charge 0.4..1.0 over 0.3 s, normal velocity only; size from ghost about 3.2 m/s | E/P | POP_UP 3.0 sim (about 2.45 real) instant; perfect pop 4.2/5.4 and speed x1.05..1.1 (ours) | timing and size; perfect pop is ours |
| G9 | Take-off from a lip | ramp shape + pop along the lip normal | E | launch laws per map; Peak Park pack flights within tolerance (threeLinesFlight) | other maps |
| G10 | Air drag / air gravity | 0.01914 v_h^2 horizontal; g 10 | E | Peak Park airDrag yes; air clock AIR_G 15 everywhere (coin: "too floaty") | design decision (ask) |
| G11 | Air steering of the path | none (rotation only) | E | AIR.STEER_ACCEL 4, rail magnet in the air, landing assist trims speed | remove on Shredders maps or keep as ours |
| G12 | Landing velocity | tangent kept, normal lost, friction mu x impulse | E (assumed form, fits ghost within 2 m/s) | Peak Park PORTED; others keep take-off speed (LAND_KEEP) | other maps |
| G13 | Landing grade | clean <= 5 deg board off travel, aligned <= 20, slide 20..90, bail > 90, residual spin > 300 deg/s not clean | E | PERFECT e 0.08, CLEAN up to 45 deg, SKETCHY beyond, BAIL rare | thresholds ours |
| G14 | Land settle | ActionLand minTime 0.2 s on the ground | E | Peak Park landSettle 0.2 | other maps |
| G15 | Small bumps | legs soak up about 1 m (MaxLegStretch 1, LimitTargetVelocityY) | E | HUG on Glacier, terrainGlue on Peak Park | unify |
| G16 | Rails | mu 0.04 law, MaxBrakeVelocity 40, grip 0.01, railTakeoffSpinVelocity 500 | E/P | Peak Park railLaw; lock/assist rules ours | entry/exit ours by design (gesture) |
| G17 | Butter / press | ActionButter (ButterThreshold 0.2, TakeoffDuration 0.1, ButterSpinTurn 1000 / Board 500), MaxOllieVelocity 0.7 (press ollie pops harder) | P | press (hold down on a box/pad) | press ollie size |
| G18 | Low-speed push (penguin hop) | ActionSpeedUp under 4.5 m/s: pose only, no velocity | E | SLOW_PUSH 3 m/s^2 after 2.5 s under 4 m/s, map floor push | ours (keep: no stick push in a phone game), say so |
| G19 | Switch riding | IntentionVZSign flips lean->turn; landing switch poses | E | switch exists (tricks) | check parity of turn sign and pivot 0.36 s |
| G20 | Assists | none on the ground | E | line guide (off on Peak Park), feature magnet, fall-line turn, edge assist | Shredders maps: off, or keep only where gestures need it (state which) |
| C1 | Ride camera distance / height / pitch | ghost: 2.5 m behind, 2.75 m over snow, 29 deg down, yaw up to 18 off travel; StandardFollow 3..6 m by speed | E | portrait 2.85 m / 1.95 m, pitch -10 + 0.8 slope | re-fit to ghost |
| C2 | Camera follow lag | smoothed velocity intention, damping 1..6.19 | E/P | YAW_HL 0.07 on the heading | re-fit to ghost (yaw lag vs travel) |
| C3 | FOV by speed | 60 -> 110 over 2..40 m/s (serialized) | E | portrait vfov about 103 + 5 over 12..22 | check against ghost-equivalent framing |
| C4 | Air camera | ghost: 2.7 m behind, 0.5 m above, 19 deg down | E | AIR dist 3.3, height 2.15; air close-in | re-fit |
| C5 | Slow-motion on big air | slomoMinJumpTime 1.0, chance 0.2, falloff 0.25 | E | HANG_SLOW off with the air clock | "nobody thought of it": offer |
| A1 | Carve body | CarveLeft roll 52 -> -40, stretch 0.91 -> 0.66 apex -> 0.83 (pump each turn); board roll 40 (slow 20) | E | CARVE_ROLL 30, CARVE_LOW 0.66 / HIGH 0.85 | roll vs the physical lean, the apex pump |
| A2 | Crouch / pop body | PrepareStraight 0.62, Ollie 0.96 -> 1.075 in 0.15 s, OllieLeft 1.25, board pitch -40, arms lead 0.1 s | E | FLOWLAYER: crouch 0.61, pop 0.96 -> 1.22 (1.33 kicker), 0.15 s, GAIN 1.5 | GAIN 1.5 exaggerates every value (coin's visibility pass) |
| A3 | Land body | LandStraight90 0.64, deep 0.53..0.61, _LandIdle2 hold 0.755, BoardPosExtraTime 0.3 | E | LAND_HOLD 0.755, grade depths ours | grade depths ours |
| A4 | Relax times (per channel) | ground 0.012..0.06, board 0.08 (+0.3 landing), pose 0.1, arms 0.25, spine 0.4 | E | FLOWLAYER.SETTLE: ground 0.05, crouch 0.09, pop 0.045, air 0.16, recover 0.2, pitch 0.4, arms 0.25 | mostly close; check each |
| A5 | Skid / brake body | ridingSkid, brake clips; ActionRotationAngles skid/brake | E | slash look (clips ported B6) | follow the new slip state |
| A6 | Deep snow | DeepSnowOffset 0.1 sink, deep carve pitch -5, DeepTilt 15, LinearLean -20/-60 | E | Peak Park sink 0.1 | deep pose |

## 3. The parity suite (coin's test)

`tests/shredParity/` (shared with the trick thread: `lib.mjs` loaders, `air.test.mjs` theirs). Mine:
- `ref.mjs`: Shredders' recovered equations as a reference simulator (no game code), real units.
- `ground.test.mjs`: G1 straight glide v(t) on 5/10/20 deg vs reference (5%); G2 turn rate vs speed at full thumb vs reference at the settled
  full lean (10%); G3 lean step response (time to 63%, 20%); G4 slip and skid exist (a hard carve at speed shows slip and loses speed vs
  reference, 20%); G5 edge cost (speed lost over a held carve, 15%); G6 brake 60 -> 20 km/h time vs reference; G7 crouch adds no speed
  (if coin keeps Shredders'); G8 pop size and timing (0.15 s, charge curve); G12/G13/G14 landing speed kept and grade thresholds.
- `ghost.test.mjs`: the bot rides the Peak Park top line and is compared with the developer ghost: TP0..TP6 time (3%), speed trace RMS
  (2 m/s), lateral acceleration and turn-rate distributions (p95 within 25%), take-off speeds (1 m/s) and air times (0.15 s).
- `camera.test.mjs`: the game camera along the same bot ride vs the ghost camera: distance behind, height, pitch, yaw offset (medians and p5/p95).
- `body.test.mjs`: the drawn body's stretch / roll / timing on carve, crouch, pop, land vs the pose data (A1..A4).
- `tools/shredParity/report.mjs` prints the per-move pass/fail table (published with each batch).

Every row states its source (data E) or "fitted" (data P) or "ours" (M).

## 4. Batches (in order)

B1. Parity harness + reference model + today's table (no game change).
B2. Ground core on the Shredders maps (Peak Park, Maple & Petrov, then Glacier, Frozen Wood, 540 Indy): velocity vector + board heading
    (slip), lean state chased from the thumb, Shredders turn law, grip by slip, side brake (fitted), edge friction on the lean, brake by
    Shredders' interpolators, no floor / governor / assists where the parity says so. Behind PARAMS.shredRide (+ `?ride=old` A/B).
B3. Pop and landing: 0.15 s extension with the charge curve, size from the ghost, landing tangent + grade thresholds from LandWeights,
    land settle on every Shredders map.
B4. Camera from the ghost + StandardFollow (distance/height/pitch/yaw lag; FOV curve), air camera.
B5. Body on the ground: carve roll and apex pump driven by the physical lean, crouch / pop / land stretch and relax times, skid and
    brake poses from the slip state.
B6. Extras nobody asked for: slow-motion on long airs (slomoChance 0.2), deep-snow pose and pitch, switch turn sign, rail brake.

## 5. Decisions for coin (where Shredders' data conflicts with an earlier choice of his)

D1 Air gravity: Shredders 10 (ours 15, picked "too floaty" on 9 Dec). D2 Crouch: Shredders adds no speed (ours +1 m/s^2, 7 Dec).
D3 Visibility gain: Shredders' body values x1.5 (FLOWLAYER.GAIN). D4 Assists and the governor on Shredders maps.

## 6. Revisions after the critic (CRITIQUE.md, 20 findings; all checked and accepted unless noted)

1. The ghost's SbController roll is a balance lean (a_lat ~ 0.85 g tan(roll vs ground normal)), not the lean the turn law reads. It is
   not used as a turn input. The turn is judged by radius vs speed at the ghost's tightest turns (top 1% a_lat per speed bin, line frames
   only): 13 m at 10-18 m/s, 22 m at 18-22, 32 m at 22-26 m/s; peak a_lat 14 to 20 m/s^2. With Shredders' law that needs a full-stick lean
   of at least ~42 deg at 16 m/s; the carve clips' roll is 40 to 45 deg. So full stick = 45 deg (tan 1) stays (fitted lower bound, labelled).
2. Ghost statistics use the line frames only (345..2110) and drop the 1 s after each landing. On the line: yaw rate p95 42 deg/s, a_lat p95 14.0.
3. Tests are labelled PORT (our code vs the recovered equation: passes by construction once ported; it guards against regressions)
   or TRUTH (our ride vs the ghost or a clip). Tolerances are at least the reference's own spread (line time: pack model 53.9 s, re-implementation
   54.2 s, ghost 54.6 s, so +-4%). Today's Peak Park line is 48.8 s (11% fast).
4. One clock helper for the tests: snow time (WORLD_RATE) vs air time (air clock AIR_G 15). Air times are compared in Shredders' own physics
   only where coin keeps g 10 (decision D1); otherwise reported, not failed.
5. Pop: not "3.2 m/s from one knuckle". Per take-off ballistic fits at the surface under the ghost's own take-off point give a range
   (about 0.5 to 4.5 m/s of vertical launch on flat or near-flat take-offs; the 0.15 s extension is visible: the SbController rises 0.28 m
   before the state change). Ours already has a charge (3.0 to 5.7 sim over 0.45 s). The pop row compares timing (0.15 s extension,
   0.3 s to full charge) and checks our range sits inside the ghost's.
6. Camera trust order: ghost, then serialized StandardFollow, then C# defaults (SetOptions args unknown). Compare slope-relative pitch
   (ghost about 8 deg down from the slope), height over the snow under the camera (about 1.5 m), distance vs speed (2.85 m at 8-12 m/s,
   3.66 m at 24-30 m/s, 3-D), yaw lag (ghost about 0.55 s; ours 0.07 s) and the on-screen framing, not world metres alone.
7. Body: every stretch normalised by 0.94 m (Shredders' neutral). In those terms: land hold 0.80 (ours 0.755), carve apex 0.70 (ours 0.66),
   pop 1.14 (ours 1.22, x GAIN 1.5). Clean landing: two Shredders sources disagree (LandAnalyzer.straightAngleThreshold 45 in code
   defaults, LandWeights.StraightAngleLimit 5 serialized): 5 is "straight" for the pose, 45 the analyser's clean grade; ours uses 45. Kept.
8. Inventory additions (ours, not Shredders): pump, boost burst, landing speed x1.05, sloppy-landing cost, the pop kept up to 1.0 s before
   a lip, lipCarry, halved steering on kicker runs, the air rail-capture path correction, the air-clock ease. Shredders additions: 3-D velocity
   (gravity's sideways pull on a traverse, loaded friction), its own landing and rail take-off alignment helpers (so "no assists" means no
   ground-steering assists only), JumpGroundVelocityCorrection (undecoded: "no air steering" is overstated).
9. Edge friction multiplies on Shredders' tiltAngle, which is probably the fore-aft pitch, not the lean: the "edge cost on the lean" port is
   unverified, so its row is labelled fitted, and the skid / brake strengths are fitted to the ghost's 36 skid frames (median -6.4 m/s^2).
10. Risk list (tests pinned to today's feel): threeLinesFeel FE1/FE2, threeLinesFlight, threeLinesPeakLine, crouchTuck, flowLayer, landAnim,
    poseAnim, camera, flowMotion; Glacier / Frozen Wood / 540 Indy goldens. Every change is behind a flag that is bit-identical when off.

Order stays B1..B6. B2 starts on Peak Park and Maple & Petrov only (the maps with a ghost and the pack's physics); other maps follow
only after their own parity rows pass.
