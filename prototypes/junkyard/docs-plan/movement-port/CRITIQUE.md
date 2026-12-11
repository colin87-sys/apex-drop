# CRITIQUE of movement-port/PLAN.md (independent audit, 11 Dec)

Scope: PLAN.md checked against the Shredders sources (riding-feel, physics, crouch-pop, animation REPORT, the Peak Park pack and ghost) and against the code on `claude/project-thread-tis218` (HEAD 5e7159f4). I wrote my own ghost scripts in `/tmp/crit/` (a.py through g.py, run with `python3 -I`). I did not change any game code or the plan.

Ghost facts used below: 4620 frames. Frames 345 to 2110 are TP0 to the end of the line. **55% of the "riding" frames the plan quotes come after the line end** (frames 2111 to 4620, terrain outside the pack's crop). The terrain crop is `terrain/play_height16_native.png`; row 0 is the south edge, and it reproduces SbController minus snow as 0.93 m median.

Verdicts: **confirmed**, **wrong**, **unverifiable**, **partly** (partly right).

---

### 1. The ghost's SbController roll is used as the lean that drives the turn law, but that is not what the turn law reads. "The ghost says turns are far softer" does not follow from it. **Wrong.**
- Claim (PLAN §1 last para, G2): "ghost says turns are far softer than ours". The body roll from the ghost is used as the lean.
- Evidence:
  - The law reads `leanAngle = -SignedAngle(localBodyDirection, groundUp, board fwd)` and subtracts a slope term `tanSlope*upAlign` (riding-feel §1.1, §1.2). ghost1.py measures the roll against **vertical**, so it includes the cross-slope. Recomputed against the terrain normal (b.py, line frames, v > 8): |lean| p50 11.6, p95 40.8 deg.
  - Lateral acceleration divided by `31.5·s·tan(lean)` gives a median of **0.34**. Divided by `10·tan(lean)` it gives **0.85**: the SbController leans about as much as a real body balancing the turn (atan(a/g)), not as the 35-gain law predicts.
  - So either the SbController rotation is not `localBodyDirection` (the simulated body that drives the law), or turnStrength, groundStrength or slip cut the law. Neither reading supports "softer than ours".
  - The ghost is one race run. Its turn-rate distribution (line only: |yaw| p95 42 deg/s, |a_lat| p95 14.0, p99 16.2) shows what the developer chose to ride, not what the board can do. Our full-lock rate is a capability.
- Fix:
  - Do not use the ghost's roll as an input to the turn law.
  - Compare like with like: ghost turn **radius vs speed at its tightest turns** (top 1 to 2% of a_lat per speed bin) against our full-lock radius.
  - Treat the lean that full stick reaches as still unknown (riding-feel §9; CHECK §4).
  - Before B2, decide what SbController rotation is by reading the recorder (`PlayerBoneRecordingAsset` fields: which transform is "SbController").

### 2. Clocks: the parity tests mix three time bases. Air-time tolerances can fail by design. **Wrong, missing.**
- Claim (§3 ghost.test): "air times (0.15 s)"; "TP0..TP6 time (3%)"; also G3, G8 and A4 times.
- Evidence:
  - `config.js:21` WORLD_RATE = sqrt(10/15): the snow runs at Shredders' pace in real time.
  - `config.js:27` AIR_G 15: the air runs on a clock 1.22x faster, eased in over AIR_IN 0.2 s and out over AIR_OUT 0.25 s (`config.js:28-29`). In real time a ghost air of 2.0 to 3.4 s plays as 1.63 to 2.78 s, which is 0.37 to 0.62 s short. That is 3 to 4 times the proposed 0.15 s.
  - `tests/threeLinesFlight.test.mjs:22` already converts with `t * SPEED_FACTOR` and ignores the air clock.
  - The 0.25 s AIR_OUT ease overlaps the 0.2 s land settle (G14) and the landing body (A3).
- Fix:
  - Put one helper in `tests/shredParity/lib.mjs` that converts sim time to Shredders time per phase: snow `/WORLD_RATE`; air either "physics time" (`/SPEED_FACTOR`) or "player time" (`/worldRate(k)`).
  - Test physics parity in physics time and state it.
  - Make D1 an explicit gate for any "player time" air test.

### 3. The knuckle pop estimate (#9) compares angles at two different places. The value is about right only by luck. **Wrong method, partly right number.**
- Claim (§1): "the knuckle take-off (#9) leaves at +10.6 deg where the passive model leaves at -0.5 deg ... about 3.2 m/s along the normal".
- Evidence:
  - The pack's sim leaves 10 m later (s 663.8 vs 653.9, `line_features.json` order 9 `sim.s_takeoff_m`; UNCERTAIN #5).
  - At the ghost's take-off point the heightmap is a **flat table top**: 712.19 m from -4 to +10 m along the heading (g.py), slope 0.0 deg. The -0.5 deg is the slope at another point.
  - The real normal component is the launch vy over flat snow:
    - finite difference, `ghost_events` vy: 3.09 m/s;
    - ballistic fit of the first 20 air frames with g 10: 3.9 m/s at 14.7 deg.
  - The extension is visible in the data:
    - SbController above the snow rises 0.80 to 1.08 m in about 0.2 s before the state change;
    - `board_local.y` goes -0.77 to -1.00 at take-off, then folds to -0.66 (the tuck).
  - Other samples exist and disagree. Normal component against the surface behind:
    - drop-in #1: about 1.0 m/s;
    - mound #7: about 4.5 m/s;
    - kickers, from ghost minus sim angle: about 0.5 to 2.2 m/s.
    The ghost cannot separate K from the charge (0.4 to 1.0, crouch-pop doc line 84).
- Fix:
  - Re-derive per take-off from a ballistic fit, against the local surface at the ghost's own take-off point.
  - Report pop as a range (about 3 to 4 m/s on #9, an ollie on the flat) with charge unknown.
  - Fit `K·0.45` so that a full charge sits at the top of the observed range.
  - Never call it one sample. Also use the 0.2 s pre-rise to test the 0.15 s extension (G8).

### 4. Camera serialized values vs ctor defaults: serialized wins over ctor, but neither is shown to be live. The ghost contradicts the 3 to 6 m mapping. **Plan conflates them.**
- Claim (§1 table; C1 to C3): "StandardFollow ... MinDistance 3, MaxDistance 6, FOV 60..110 over speed 2..40, smoothIntentionDampening 6.19"; C2 "damping 1..6.19"; C3 "60 -> 110 (serialized)".
- Evidence:
  - In Unity, serialized prefab values overwrite C# field initializers. So REPORT §9 beats riding-feel §5 for every serialized field: FOVMax 110 not 80, smoothIntentionDampening 6.19 not 1, SmoothAngleDamping 1.0 not 3.8, RideAngleMax -11.3 not -30, TargetOffsetYMax **-2 vs +2 (sign flip)**, SteepCameraAngleAdd -20 vs +30, MinGroundDistance 0.5 vs 0.3, RotationSpeed 0.5 vs 10.
  - But `SetOptions(minDistance, maxDistance, rideAngle, ..., minFov, maxFov, stiffness)` overrides distance, ride angle, FOV and RotationSpeed at run time from scene or settings data (riding-feel §5). Those arguments were never read.
  - The ghost camera's 3-D distance to the SbController rises from 2.85 m (8 to 12 m/s) to 3.66 m (24 to 30 m/s) (c.py). A linear 3..6 m over 2..40 m/s would give 3.5 to 4.9 m, so the serialized mapping is not what was live (or it measures to another target point).
  - FOV is not in the ghost. CHECK §1 saw no clear FOV change at 40 to 85 km/h. Also, `speedInterpolator` runs on a normalised speed in the ctor read, so "2..40 m/s" is an assumption.
- Fix:
  - Precedence rule: ghost > serialized > ctor, and SetOptions makes serialized distance and FOV provisional.
  - Fit distance vs speed from the ghost, not from Min/MaxDistance.
  - Mark FOV 60..110 unverifiable (and vertical, landscape).
  - Drop "damping 1..6.19" until the consumer is decoded.

### 5. The camera numbers in the plan are partly frame artefacts, and "ours" is misread. **Partly wrong.**
- Claim (§1, C1): "1.8 m over the SbController (about 2.75 m over the snow), pitched 29 deg down"; ours "portrait 2.85 m / 1.95 m, pitch -10 + 0.8 slope".
- Evidence:
  - The 1.8 m and 29 deg are world-frame values on about 15 deg of slope (e.py, line frames: slope median 15.2):
    - the camera stands 2.72 m over the snow **under the rider** but only 1.51 m over the snow **under itself**;
    - its pitch relative to the slope is about -8 deg (p5 -34, p95 +12);
    - a fit gives world pitch = -20.4 - 0.31·slope.
    Ours: `config.js:1175` gives world pitch -10 + 0.8·travel pitch, which is -22 deg at 15 deg (portrait K 0.7: -20.5). That is not far off, so "re-fit" may be a no-op.
  - In the flow camera (default) the height is **not** `PORTRAIT.RIDE.height`. It is `fy + HIP - dist·sin(pitch)` (`render/camera.js:247`).
  - Distance already scales x0.85..1.4 over 8..30 sim m/s (`config.js:1192`, `camera.js:171-180`).
  - Yaw lag is capped (YAW_LAG_MAX 14 deg) and the look-into-turn is capped (YAW_OFF_MAX 16 deg, `config.js:1190`). These are our versions of StandardFollow's speed distance and RideAngleLR, and the plan does not list them.
  - Ghost camera yaw lags the travel heading by about 0.55 s (yaw-rate cross-correlation, r 0.67). Ours is YAW_HL 0.07 s. This is real data for C2, and the plan does not use it.
  - Line-only values differ from the plan's all-frames values: behind 2.35 (not 2.54), height 1.91, pitch -31.6.
- Fix:
  - camera.test should compare slope-relative pitch, height over the snow under the rider, 3-D distance vs speed, and yaw lag. Use line frames only, excluding the intro (the first frames sit about 20 m back).
  - Compare framing (rider screen height and horizon line), not metres, because the ghost camera is a landscape PC lens with unknown FOV and ours is portrait at about 103 deg vertical.

### 6. "Switch or convention error": it is switch riding. The convention is right, but signed analyses are not. **Confirmed (switch), with caveats.**
- Evidence:
  - a.py puts the velocity in SbController-local axes. The angle is bimodal at 0 and 180 deg (|vy_local| about 4% of speed). +z is the board's long axis, and the sign flips mark stance.
  - Long switch runs (31 s, 18 s, 14 s, 8.5 s) start at landings (a 180 landed switch). Mid-ride stance flips: 5.
  - The switch share is 31% on the line and 58% after it (46% overall).
  - xyzw with the standard quaternion-to-matrix form is correct for Unity. But ghost1's `cross(fwd, Y)` is minus Unity's right, so the roll sign is flipped, and it flips again in switch.
  - Folded slip: p95 56 deg over all riding frames, but **10 deg once more than 1.0 s after a landing**. The big slips are landing slide-outs, plus 36 frames of real skid (speed checks) at a median of -6.4 m/s².
- Fix:
  - Fold the stance before any slip or roll statistic, and exclude about 0.5 to 1 s after a landing.
  - Use the 36 skid frames to fit the side brake and forward brake (G4, G6), rather than "fitted" from nothing.
  - Add ground switch riding to the inventory (finding 10).

### 7. Edge friction is mapped to the wrong angle. **Unverifiable, probably wrong.**
- Claim (G5): Shredders `mu x (1 + 4 clamp(tilt/30))`, gap "map to the lean, not the thumb".
- Evidence:
  - The code uses `tiltAngle` (+0x128) x boardFlatForward.z. riding-feel §1.1 defines tilt as the body's angle **about the board side axis** (fore-aft pitch), while lean is +0x124.
  - CHECK §1: "Calling tilt the 'edge' is an inference."
  - If tilt is pitch, the x5 hits the brake pose (pitch -40, ActionRotationAngles) and deep-snow pitch, not carving. Peak Park today applies x(1 + 4|steer|) (`threelines/index.js:93`, `rider.js` accel), costing up to x5 friction on every full carve.
- Fix:
  - Before B2, decode what fills +0x128 (or measure ghost speed loss in clean held carves against the reference with and without the edge term).
  - Until then mark G5 P, not E.

### 8. Units mixed between metres and normalised stretch, in the plan and in our code. **Wrong.**
- Claim (A2, A3, A1): "Ollie 0.96 -> 1.075 ... OllieLeft 1.25", "PrepareStraight 0.62", "_LandIdle2 hold 0.755", "stretch 0.91 -> 0.66 -> 0.83".
- Evidence:
  - REPORT §5: the 0.62, 1.075, 1.25, 0.64, 0.755, 0.66 and 0.83 are **metres**; neutral is 0.94. The 0.96 is already normalised (0.90/0.94). Normalised: Ollie 0.96 to **1.14**, OllieLeft 1.33, Prepare 0.66, LandStraight90 0.68, _LandIdle2 **0.80**, carve apex 0.70.
  - Our FLOWLAYER stretch is normalised (LEG_TRAVEL "per unit of stretch under 1", `config.js:1713`). Yet `LAND_HOLD: 0.755 // M` (`config.js:1730`) and `CARVE_LOW 0.66` (`:1744`) use the metre values as normalised (5% too deep). CROUCH_STRETCH 0.61 vs 0.66.
  - The A2 gap "GAIN 1.5 exaggerates" is only half of the story.
- Fix:
  - State in body.test that every pose target is `metres / 0.94`.
  - Fix the A-rows, and list LAND_HOLD, CARVE_LOW and POP_STRETCH (1.22 vs 1.14) as unit or port errors separate from GAIN (D3).

### 9. Systems missing from the inventory that change speed or the path on the Shredders maps. **Missing.**
- Evidence (all active on Three Lines, none in Shredders: crouch-pop doc line 72, riding-feel §3):
  - pump, +3.2 m/s² pulses (`rider.js:2612`, `:2936`, `config.js:209-218`);
  - boost burst: KICK +3 m/s, floor +8, REACH x1.1 (`config.js:221-235`);
  - landing speed gain PERFECT/STOMPED x1.05 and SLOPPY_COST (`config.js:347-354`, `rider.js:1498`, `:1523`);
  - LAND_KEEP;
  - popApproach, a pop kept up to 1.0 s before the lip (`threelines/index.js:114`). Shredders needs the extension inside the last about 0.15 s (crouch-pop doc lines 119-122);
  - lipCarry 0.15;
  - SET.STEER_SCALE 0.5, which halves steering on kicker runs (`config.js:658`);
  - flightAim and flightCapture: rail capture with path trueing in the air, up to 3.5 m across;
  - railSnap and straightIn;
  - the hit pause on PERFECT POP;
  - the AIR_IN/AIR_OUT clock ease.

  On Shredders' side:
  - `JumpGroundVelocityCorrection.LimitVelocity` (an air correction, not decoded) means G11's "none" is overstated.
  - CHECK §1 found ActionLand.PerfectBoardAlign/ManualTiltAlign and TakeoffRailAlignThreshold, so G20's "Assists: none" is wrong for landing and rail take-off.
- Fix:
  - Add rows. Each gets "Shredders: none / undecoded" and a keep-or-remove decision for coin, with its parity test (for example, an idle bot's speed trace with pump and boost forced off vs on).

### 10. Ground physics are 1-D in ours and 3-D in Shredders. Fall-line tests will miss it. **Missing.**
- Evidence:
  - Ours integrates a scalar `r.speed` with the slope along the heading (`rider.js:2578-2614`).
  - Shredders integrates a 3-D velocity with full gravity, rotates it about the ground normal, and applies friction with `a_n` (normal load, smoothed, MaxAN 30) (riding-feel §0 steps 1, 4-6).
  - On a traverse, Shredders' gravity has a lateral component that bends the path downhill and makes slip. The law's `tanSlope·upAlign` and `SlopeLeanToTurnStrength` terms change turn authority across the slope. Ours replaces all of that with a "fall-line turn" assist (G20).
  - G1 and G2 test only straight fall-line glides and turn rate on flat ground.
  - The ghost spends 34 to 43% of line frames with |a_lat| > 3 m/s² on slopes of 15 deg median.
- Fix:
  - Add a traverse test: hold a heading 45/80 deg off the fall line on 15 deg and compare path curvature and speed vs the reference.
  - Add carve-loaded friction (`a_n` with the centripetal term).
  - G4 (velocity vector plus board heading) is the prerequisite; say so.

### 11. The parity reference tests our port against itself (tautology) for every E row, and against a guess for every P row. **Risk.**
- Claim (§3): `ref.mjs` "Shredders' recovered equations as a reference simulator"; G1 5%, G2 10%, G3 20%, G4 20%, G5 15%.
- Evidence:
  - A port of the same equation will pass G1 by construction. The 5% cannot even tell mu 0.015 from 0.012 (CHECK §1: terminals differ under 2%).
  - G2 "at the settled full lean": full lean is not recovered. tan 22 deg (RadialLean) = 0.40, tan 45 = 1.0, the cap 1.22: a 3x spread, so a 10% tolerance is meaningless until it is chosen.
  - G3 "RotationTime 0.15, 3000 deg/s²": the lean comes from pose blending through CharacterRotationPhysics, and the live path (OldWay) is unresolved (riding-feel §1.1).
  - G4 and G6: the side-brake and forward-brake formulas were not recovered.
- Fix:
  - Label each test **port check** (E data, tight tolerance, catches bugs only) or **truth check** (ghost or video).
  - For P rows, record the fitted value and its source (for example, skid decel from finding 6) instead of a % tolerance against a guess.
  - Make the full-lean choice an explicit decision (D5).

### 12. The whole-line ghost test cannot pass at 3%, and today's state is 11% off. **Wrong tolerance.**
- Claim (§3): TP0..TP6 time 3%, speed RMS 2 m/s, take-off speed 1 m/s, air 0.15 s.
- Evidence:
  - `tests/threeLinesPeakLine.test.mjs:5-7,28-33`: today TP0..TP6 is 48.8 s against 54.63 (-10.7%), held at a 6.5 s tolerance, with TP speeds up to +3.6 m/s.
  - The pack's own sims spread 53.9, 54.2 and 56.1 s by contact model (README Verification, Timing; UNCERTAIN "Timing is model-dependent": "+-2 s ... take-off speeds as +-1 m/s").
  - The ghost includes speed checks, a 60 deg turn before #7 (ghost 13.6 vs sim 18.0 m/s), a rail tap and switch riding. Ghost take-off points are good to about ±0.7 m and durations to ±0.04 s (27 Hz).
- Fix:
  - Drive the bot along the ghost's own XZ path (path-following on the recorded positions), not the passive autopilot.
  - Test per segment between features where the ghost does not skid.
  - Tolerances at least the reference's own spread: time 5%, take-off speed 1.5 m/s, air time 0.1 s in physics time (finding 2).
  - Report the starting gap (11%) in B1's table.

### 13. The ghost statistics mix the top line with the rest of the run. **Partly wrong.**
- Claim (§1): "riding frames over 3 m/s: speed median 20.0 ... lateral acceleration p95 11.7 ... turn rate p95 about 35 ... camera 2.5 m behind".
- Evidence:
  - Confirmed as arithmetic over all 2870 riding frames (I re-ran ghost1.py).
  - Only 946 of them (speed > 3) are on the top line (frames 345 to 2110). On the line: speed p50 20.3 (p5 15.4, p95 24.4), |yaw rate| p95 **42.3** deg/s (not 35), |a_lat| p95 **14.0** (not 11.7), cam behind 2.35, pitch -31.6.
  - The first seconds are the spawn intro, with the camera 20 m back at 3 to 8 m/s.
  - The SbController stands 0.76 to 1.29 m (p10 to p90) over the snow (UNCERTAIN #4), so ground-relative heights carry ±0.3 m.
- Fix: restrict every ghost number and test to frames 345 to 2110 (where the terrain and the line exist), skip frames under about 8 m/s, and re-quote.

### 14. Is the ghost `cam` the gameplay camera? Likely, but unproven. **Unverifiable.**
- Evidence:
  - Roll is exactly 0 on every frame.
  - It looks at the rider (the angle between camera forward and camera-to-SbController has a median of 12 deg, p95 26, consistent with a target offset).
  - It follows at 2.3 to 4 m, and its yaw lags the travel by about 0.55 s.
  - That fits StandardFollow, but the recorder (`PlayerBoneRecordingAsset`) and the developer's camera options (SetOptions, PC, landscape) are unknown, and FOV is not recorded.
- Fix: keep camera parity as "matches the ghost framing within X". Do not treat it as decoded; if possible, confirm by finding the recorder's camera field writer in the IL2CPP dump.

### 15. Several "ours" entries are wrong or out of date. **Partly wrong.**
- Evidence:
  - G2 says "Peak Park only", but `PARAMS.turn` is the whole Three Lines family, so Maple & Petrov too (`threelines/index.js:1-4, 112`; `rider.js:2912-2917`).
  - G8 says "POP_UP 3.0 instant", but ours already has a charge: 0 to 1 over 0.45 s, POP_UP x (1 + 0.9 charge) = 3.0 to 5.7 sim (2.45 to 4.65 real) (`config.js:661-666`). The gap is the shape (0.4 floor, 0.3 s) plus the 0.15 s delay, not "instant vs charge".
  - A1, A3 and A5 already use ported Shredders data: `render/poseAnim/shredRide.js` and `shredRideData.js` (carve table from carveleft/right, board rolled 45/46 deg), `shredLandSeqData.js` (PerfectLanding, LandDrag, SloppyLandingBack), `shredGroundData.js` (slashHeel/Toe, presses, landL/R). "CARVE_ROLL 30" alone is not "ours".
  - G13 conflicts with another real Shredders source. Ours cites `CLEAN_E 0.5 ... Shredders' straightAngleThreshold 45` (`config.js:351`), and `LandAnalyzer.straightAngleThreshold` = 45.0 really is in `/mnt/project-files/ctor_defaults.json` (with straightAngleImpactMod 5, straightPredictionPercent 0.25). That is a different class from the serialized `LandWeights.StraightAngleLimit 5`. The plan picks 5 without saying the other exists.
- Fix: correct the rows. For G13, decode which class grades the landing (LandAnalyzer vs LandWeights consumers) before replacing CLEAN_E. 5 deg "clean" would make most of today's CLEAN landings non-clean.

### 16. Friction mu 0.012 vs 0.015. **Confirmed (minor), with a caveat.**
- Evidence: FRICTION_DRAG_RECOVERED §1 gives dynamic 0.012. CHECK §1 says it holds "if that config pass runs ... I could not prove it". riding-feel §2 uses 0.015.
- Fix: keep 0.012, and note that G1 cannot tell the difference (finding 11).

### 17. "Shredders lean dynamics E/P: RotationTime 0.15, 3000 deg/s², InputLeanVelocity 5". **Unverifiable.**
- Evidence:
  - These are CharacterRotationPhysics and RideSettings constants. The stick-to-lean path is pose blending (`GetCarveTargetAngles`, 45 deg scale) and the live branch is undecided (riding-feel §1.1).
  - `TurningInputSmooth` 5/s is "used by poses/visuals" (inferred, §1.4).
- Fix: mark G3 as P and build it as a chain: stick, then 5/s smoothing, then a pose chase with a time constant (fit), then the 12/s yaw low-pass. Check the total stick-to-yaw lag against the video's 0.3 to 0.5 s (CHECK §1), not a 20% band on a guessed constant.

### 18. Risk to existing tests and other maps is not inventoried. **Missing.**
- Evidence:
  - Tests that pin today's behaviour:
    - `threeLinesFeel.test.mjs` FE1/FE2 (turn law at 45 deg plus steer²);
    - `threeLinesFlight.test.mjs` (passive flights within 2 m; adding pops at kickers lengthens them);
    - `threeLinesPeakLine.test.mjs` L1/L2;
    - `crouchTuck.test.mjs` (the tuck adds speed; D2);
    - `flowLayer`/`landAnim`/`poseAnim` tests;
    - `camera.test`, `flowMotion.test`.
  - B2 also targets Glacier, Frozen Wood and 540 Indy, whose `*Golden`, `*Medals`, `glacierPlay*` and `indyRide` tests and kicker design speeds (governors, gov.v) were tuned on the engine's speed model. There is no ghost for those maps.
  - Engine code is shared (`rider.js` accel and turn paths), so `?ride=old` must be bit-identical when off. CHECK §3 found the same need ("guarded so a value of 0 skips the branch").
- Fix:
  - B1 runs the full suite and records a baseline.
  - Every B-batch lists which tests it moves and why.
  - Glacier, Frozen Wood and 540 Indy get the change only after Peak Park passes, behind a per-map flag, with medal and golden re-baselines as a separate commit.

### 19. "Lateral acceleration and turn-rate distributions (p95 within 25%)" for a bot is a policy test, not a physics test. **Wrong metric.**
- Evidence: the bot's steering policy decides its a_lat distribution. The 946 line frames make p95 rest on about 47 frames (noisy). The ghost's k = 3 central difference over a variable 18 to 55 ms frame interval smooths peaks.
- Fix: replace it with the path-following comparison (finding 12), plus capability checks (radius vs speed at full lock against the ghost's tightest turns).

### 20. The source files the plan cites for serialized data are not all reachable. **Unverifiable.**
- Evidence: `/mnt/user-data/uploads/ShreddersExtract/animation/` holds only REPORT.md, pose_metrics.txt and poseanim_summary.json. `raw\so` and `raw\monob_all` (H:) are not here, so the StandardFollow numbers rest on REPORT §9 alone, which is one camera component among several (FollowCam, CameraSettings).
- Fix: cite REPORT §9 directly, and fetch raw `StandardFollow` JSON before B4.

---

## Top 5 changes the plan needs
1. **Stop using the ghost's SbController roll as the turn law's lean.** Drop "turns are far softer" (finding 1). Make the full-stick lean an explicit decision, and judge the turn by radius vs speed at the ghost's tightest turns.
2. **Fix the time bases and tolerances** (findings 2, 11, 12, 19). Use one sim-to-Shredders clock helper (physics time vs player time). Split tests into "port checks" and "truth checks". Use a ghost-path-following bot, line frames only. Tolerances at least the reference's own spread (time 5%, take-off speed 1.5 m/s, air 0.1 s physics time). State that today's line time is 11% fast.
3. **Re-derive the pop from ballistic fits at each take-off's own surface** (finding 3). Note that #9 is an ollie off a flat table top (vy about 3.1 to 3.9 m/s), the 0.15 s extension is visible, and K cannot be split from the charge. Note that ours already has a charge (finding 15).
4. **Complete the inventory** (findings 9, 10, 6): pump, boost, landing speed gains, popApproach, set-zone steer halving, air rail capture, the 3-D velocity with gravity's lateral pull and loaded friction, ground switch riding, and Shredders' own landing and rail alignment helpers. Re-map edge friction (tilt, not lean; finding 7) and fit skid and brake from the ghost's skid frames.
5. **Camera and body on a sound footing** (findings 4, 5, 8, 14). Precedence: ghost > serialized > ctor, with SetOptions overriding distance and FOV. Compare slope-relative pitch, 3-D distance vs speed, yaw lag (ghost about 0.55 s vs our 0.07 s) and screen framing, not world metres. Normalise every pose stretch by 0.94 m, which exposes LAND_HOLD 0.755 vs 0.80, CARVE_LOW 0.66 vs 0.70 and POP 1.22 vs 1.14 as port errors separate from GAIN.
