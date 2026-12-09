// Move variants, slice 4 (/mnt/project-files/move-variants/SLICE4-SPEC.md): the air body and the landings around the
// grabs. Take-off (M1 pop, M2 wind-up), the air with no trick (M4), the spin's counter (M5), flips (M6), corks and
// rodeos (M7), the shifty (M8: its main shape too, the pose animator had none), the grab's reach (M9) and release
// (M21), the reach for the landing (M25), the STOMP (M27) and the sloppy landings (M28).
//
// Pure data, as variants.js: no three.js, no chance, no clock. Renderer only. Numbers are in the animator's channels
// (radians, metres, seconds), regular stance, L the front hand; hand targets [x toe, y up, z tail] from the hips joint.
// "Shredders" hand targets are their L/RArmTarget through shredAir.js conv() (their shoulder, arm length 0.435 / 0.511,
// Z flipped); board angles bPitch = -x, bYaw = -y, bRoll = +z of their degrees.
//
// Parts a slice-4 sub-branch may carry, beside variants.js's pose / arms / head / relax / when / weight:
//   pop      { w, up, early, earlyFor, L, R, aw, dL, dR }: the pop pose's weight, s added to SEQ.POP_UP, channel deltas
//            for the first earlyFor s (then out over EARLY_OUT), hand targets by aw, hand offsets
//   wind     { scale, throw, L, R, aw, dy }: SEQ.WIND_TWIST and SEQ.THROW_TWIST times these; hands by aw x the lean;
//            both hands moved dy x the lean
//   set      { for, w, back: { L, R }, front: { L, R }, dL, dR, pose }: hands (a backflip's, a frontflip's) by w, hand
//            offsets and channel deltas for `for` s from the flip's first frame, then out over SET_OUT
//   loop     { period } the air's ArmIdleAir loop this many times slower; { seq, len, w }: another Shredders loop
//            (shredAir DATA[seq]) once per len s, by w
//   poke     { pose, over }: channel deltas out and back once, centred on the air's peak, over `over` s
//   early    { pose, to, L, R, w }: (spin) channel deltas and hands at the trick's start, out by `to` of its turn (the
//            hands are a + spin's; the other way swaps them and flips Z)
//   time.openAt  (flip) the share of the turn at which the ball starts to open (main: 0.62)
//   head.from    the share of the turn from which the head offset comes in (over HEAD_IN of the turn)
//   kindSign { rodeo: -1 }: the sideways channels' sign for that kind, on top of the trick's direction
//   pulse    { amp, hand: 'trail' }: (cork) the trailing hand swings out and in once per turn
//   shifty   { board, torso, hold }: the shifty's board and chest turn times these; hold: the turn stays at its peak
//            after the sim's twist comes back, until the wind-out before the landing, a trick or a grab
//   pose.reach   (reach) channel deltas while the hand is on its way to the board
//   release  { L, R, w, time, relax, prep }: as tail.quick's; relax: both arms' settle time; prep: PrepareLand's arms
//   prep     { from, L, R, w, keys, len, keep, noise }: the landing reach starts `from` s before touchdown (main 0.38);
//            hands held until then; a loop of hand keys [Lx, Ly, Lz, Rx, Ry, Rz] once per len s from the pick, over
//            PrepareLand's arms until `keep` s before touchdown; noise { hand, handT, side, sideT }
//   up       { L, R, w }: (stomp) hands during the STOMP's rebound;  noUp: no rebound pose
//   sloppy   { pose, L, R, w, time }: (sloppy) channel deltas and hands over the sketchy fold; time: hands only for
//            the first `time` s (then out over HANDS_OUT); mirror 'land' flips the sideways channels and swaps the hand
//
// All air sub-branches are out by the main branch's own wind-out before the landing (GRAB_OUT) and under a held grab.

/** s: a pop sub-branch's early deltas go out over this after earlyFor */
export const EARLY_OUT = 0.12;
/** s: a flip started within SET_AT of the take-off shows its set-up (M3); it comes in over SET_IN and goes out over SET_OUT */
export const SET_AT = 0.4, SET_IN = 0.06, SET_OUT = 0.15;
/** share of the turn over which a flip sub-branch's head offset comes in after head.from */
export const HEAD_IN = 0.1;
/** s before touchdown the landing reach's sub-branch is picked (later if a trick still turns: when it ends), and the
 * ramp of its hands */
export const PREP_PICK = 0.8, PREP_RAMP = 0.2;
/** s before touchdown the pick is made with a trick still turning (prep.flail's condition) */
export const PREP_FLAIL = 0.4;
/** s: a sloppy sub-branch's timed hands go out over this */
export const HANDS_OUT = 0.15;
/** the shifty's main shape (shifty.std): the board turns BOARD x the sim's shifty angle (TRICK.SHIFTY_AMP 1.15 rad at
 * the peak: 59 deg), the chest TORSO x the other way (the old animator's 0.9 and 0.35); OUT: all out OUT[0] s before
 * touchdown, over OUT[1] s */
export const SHIFTY4 = { BOARD: 0.9, TORSO: 0.35, AMP: 1.15, OUT: [0.3, 0.3] };

export const VARIANTS4 = {
  // M1. picked at the take-off event (not a push). ctx: kind, perfect, air (s), speed (m/s)
  'takeoff.pop': {
    main: 'pop.tall', mainWeight: 1,
    subs: [
      { id: 'pop.ollie', weight: 1,
        when: { kind: ['pop', 'perfect-pop'], air: [0, 1.2] },
        // plan: bPitch -0.15 (the wrong sign: nose up is +) for 0.08 s. +0.15 over the pop's own 15 deg moved the nose
        // 8.9 cm a frame (J16, limit 8): 0.12 for 0.10 s, the board's settle 0.18 s (the pop's is 0.13)
        pop: { early: { bPitch: 0.12 }, earlyFor: 0.10, dR: [0, -0.15, 0] },
        relax: { hipY: 0.19, bPitch: 0.18 },
        src: 'Ollie (8103: last key board x -40.4 deg = nose up), PrepareStraightOllie [data]' },
      { id: 'pop.float', weight: 1,
        when: { any: [{ air: [0, 1.0] }, { speed: [0, 8] }] },
        pop: { w: 0.6, L: [0.10, 0.10, -0.52], R: [0.10, 0.10, 0.52], aw: 0.8 },
        relax: { hipY: 0.18 },
        src: '4:15.0 [video]; TakeoffStraight 0.20 s [data]' },
      { id: 'pop.punch', weight: 2,
        when: { perfect: true },
        // plan: relax hipY 0.10. The hips that quick under a cork thrown off the pop turn a bone 18.3 deg a frame (J3;
        // the main branch 16.7): the pop's own 0.14 kept
        pop: { up: 0.04, dL: [0, 0.10, 0], dR: [0, 0.10, 0] },
        src: 'timing [ours]; TakeoffStraight-Front [data]' },
    ],
  },
  // M2. picked when the approach lean first winds the shoulders in a pop zone. ctx: lean (0..1), speed
  windup: {
    main: 'windup.std', mainWeight: 1,
    subs: [
      { id: 'windup.full', weight: 1,
        when: { lean: [0.7, 9] },
        wind: { scale: 1.25, throw: 1.2, L: [0.05, 0.32, -0.60], R: [0.05, 0.32, 0.60], aw: 0.7 },
        src: '1:33.9 to 1:34.2 [video]; WindupLeft/Right 0.5 s [data]' },
      { id: 'windup.lazy', weight: 1,
        when: { lean: [0, 0.4] },
        wind: { scale: 0.5, throw: 0.6, dy: -0.15 },
        src: '4:15.0 [video]; StraightWindupLeft/Right [data]' },
    ],
  },
  // M3. picked when a flip starts inside SET_AT s of the take-off (Throw and Hold throws the flip just off the lip; no
  // state says a flip is coming before that). ctx: as the flip's. Flips only (not corks and rodeos)
  set: {
    main: 'set.std', mainWeight: 1,
    subs: [
      { id: 'set.throw', weight: 1,
        when: {},
        set: { for: 0.15, w: 0.9,
          back: { L: [0.029, 0.364, -0.247], R: [0.01, 0.33, 0.32] },
          front: { L: [-0.096, 0.106, -0.249], R: [-0.047, 0.104, 0.26] } },
        src: 'BackflipSetup (8103, its last key), FrontflipSetup (8103) hands [data]' },
      { id: 'set.quiet', weight: 1,
        when: {},
        set: { for: 0.15, dL: [0, 0, 0.15], dR: [0, 0, -0.15], pose: { squash: 0.05 } },
        src: 'FrontRollFlick, BackRollFlick [data, names only]; look [inferred]' },
    ],
  },
  // M4. picked at the take-off event; shown while no trick turns and no grab is held. ctx: air, speed
  air: {
    main: 'air.idle', mainWeight: 1,
    subs: [
      { id: 'air.quiet', weight: 1,
        when: { air: [0, 1.2] },
        pose: { hold: { bY: 0.03 } },
        loop: { period: 1.4 },
        arms: { L: [0.028, 0.088, -0.514], R: [0.372, 0.104, 0.319], w: 0.5 },
        src: 'IdleJumpSlow [data]: its one key is the hands\' centre' },
      { id: 'air.windmill', weight: 1,
        when: { air: [1.5, 99] },
        loop: { seq: 'unbalance', len: 1.2, w: 0.8 },
        src: 'Unbalance 4 keys [data] (shredAirData unbalance), once per 0.8 x the idle loop\'s 1.5 s' },
      { id: 'air.poke', weight: 1,
        when: { air: [1.0, 99] },
        poke: { pose: { bYaw: 0.5, twist: -0.15 }, over: 0.5 },
        src: 'StartJump 3 keys, their board yaw +59.7 / 0 / -62.4 [data]; use [ours]' },
    ],
  },
  // M6. picked at a flip's first frame. ctx: rate, turn (deg), air, airLeft
  flip: {
    main: 'flip.ball', mainWeight: 1,
    subs: [
      { id: 'flip.tuck', weight: 1,
        when: { any: [{ rate: [500, 99999] }, { turn: [720, 99999] }] },
        pose: { hold: { bY: 0.05 } },
        arms: { L: [0.15, -0.05, -0.20], R: [0.15, -0.05, 0.20], w: 0.9 },
        time: { openAt: 0.70 },
        src: 'FlipInput MOI 5.1 [data]' },
      { id: 'flip.layout', weight: 1,
        when: { turn: [0, 400], air: [1.4, 99] },
        pose: { hold: { bY: -0.08, bend: -0.15 } },
        arms: { L: [0.05, 0.30, -0.60], R: [0.05, 0.30, 0.60], w: 0.8 },
        time: { openAt: 0.45 },
        src: 'BackFlip, FrontFlip [data, names]; StallTamdog MOI [data]; pairing [inferred]' },
      { id: 'flip.spot', weight: 1,
        when: {},
        head: { dP: -0.25, from: 0.4 },
        time: { openAt: 0.55 },
        src: 'PrepareLandBackflip/Frontflip 2.0 s [data]' },
    ],
  },
  // M7. picked at a cork's or a rodeo's first frame. ctx: kind, rate, turn, air
  cork: {
    main: 'cork.ball', mainWeight: 1,
    subs: [
      { id: 'cork.dip', weight: 1,
        when: {},
        // + side and + roll take the chest toward the nose (measured: 4.4 cm): the front dip, a cork's; a rodeo's is
        // the back dip (kindSign). Not mirrored by the spin's direction: the dip follows cork or rodeo
        pose: { hold: { side: 0.2, roll: 0.1 } },
        kindSign: { rodeo: -1 },
        src: 'SpinLeftDipFront, SpinLeftDipBack, TakeoffStraightSpinLeftCork/Rodeo [data]' },
      { id: 'cork.open', weight: 1,
        when: { rate: [0, 550] },
        pulse: { amp: 0.3, hand: 'trail' },
        src: '1:35.6 [video]' },
      { id: 'cork.tight', weight: 1,
        when: { any: [{ turn: [900, 99999] }, { rate: [550, 99999] }] },
        pose: { hold: { bY: 0.06, bend: 0.10 } },
        arms: { L: [0.20, 0.12, -0.20], R: [0.22, 0.10, 0.20], w: 0.9 },
        head: { dP: 0.2 },
        src: '1:34.6 [video]; as spin.tight' },
    ],
  },
  // M8. picked when the sim's shifty twist starts. The main shape (shifty.std) is SHIFTY4. ctx: air, airLeft
  shifty: {
    main: 'shifty.std', mainWeight: 1,
    subs: [
      // (plan's shifty.snap, relax bYaw 0.06, is not built: the main shape already moves the nose 7.7 cm a frame against
      // J16's 8; at 0.06 it moved 17.1 cm and turned a bone 17.7 deg a frame)
      { id: 'shifty.slow', weight: 1,
        when: { air: [1.2, 99] },
        shifty: { hold: true },
        relax: { bYaw: 0.6, twist: 0.6 },
        src: 'RightBoardTweak 1.0 s, IdleLeftBoard their yaw -70, IdleRightBoard +89 [data]' },
      { id: 'shifty.bone', weight: 1,
        when: {},
        // plan: bPitch -0.2. Under the 59 deg yaw the legs then turn a bone 16.1 deg a frame (J3, limit 15): -0.12 (14.7)
        pose: { hold: { bPitch: -0.12, bend: -0.1 } },
        relax: { bPitch: 0.45, bend: 0.45 },
        src: 'fsshiftytweak, bsshiftytweak [data, names and lengths only]' },
    ],
  },
  // M9. picked with the grab, at its latch. ctx: as the grab's
  reach: {
    main: 'reach.direct', mainWeight: 1,
    subs: [
      { id: 'reach.boardup', weight: 1,
        when: { air: [1.2, 99] },
        pose: { reach: { bY: 0.05 } },
        time: { reachT: 0.34 },
        src: 'startRocket, startBloody 0.7 s, first key at phase 0.45 [data]' },
      { id: 'reach.snap', weight: 1,
        when: { any: [{ air: [0, 0.9] }, { airLeft: [0, 0.6] }] },
        time: { reachT: 0.18 },
        relax: { free: 0.16 },
        src: 'startDouble 0.4 s [data]' },
    ],
  },
  // M21. picked when the sim lets the grab go and no other grab is asked. ctx: airLeft
  release: {
    main: 'release.ease', mainWeight: 1,
    subs: [
      { id: 'release.fling', weight: 1,
        when: { airLeft: [0.5, 99] },
        release: { L: [0.05, 0.38, -0.62], R: [0.05, 0.38, 0.62], w: 0.9, time: 0.25, relax: 0.16 },
        src: 'PostJump-Left/Right/Front/Back open arms [data]; 6:47.4 [video]' },
      { id: 'release.set', weight: 1,
        when: { airLeft: [0, 0.5] },
        release: { prep: true, w: 1, time: 0.5 },
        src: 'PrepareLandContracted 0.30 s [data]' },
    ],
  },
  // M25. picked PREP_PICK s before touchdown, or when the trick turning then ends, or PREP_FLAIL s before touchdown if
  // one still turns (once more if it was thrown after the first pick). ctx: air, airLeft, after ('spin' | 'flip' | ... | null), turning
  prep: {
    main: 'prep.reach', mainWeight: 1,
    subs: [
      { id: 'prep.contracted', weight: 1,
        when: { air: [0, 1.0], turning: false },
        pose: { hold: { bY: 0.04 } },
        prep: { from: 0.28, L: [0.281, 0.243, -0.337], R: [0.273, 0.22, 0.347], w: 0.8 },
        src: 'PrepareLandContracted 0.30 s (8061) [data]' },
      { id: 'prep.spot', weight: 1,
        when: { after: ['spin', 'flip', 'cork', 'rodeo'], turning: false, airLeft: [0.3, 99] },
        prep: { len: 1.5, w: 0.8, keep: 0.15, keys: [
          [0.008, 0.263, -0.584, 0.293, 0.266, 0.608], [-0.005, 0.111, -0.528, 0.281, 0.427, 0.546],
          [0.008, 0.263, -0.584, 0.293, 0.266, 0.608], [-0.001, 0.445, -0.54, 0.279, 0.102, 0.513]] },
        src: 'PrepareLandIdleRot 1.5 s 4 poses (8065) [data]' },
      { id: 'prep.flail', weight: 3,
        when: { turning: true, airLeft: [0, 0.4] },
        prep: { noise: { hand: 0.12, handT: 0.70, side: 0.05, sideT: 0.63 } },
        src: 'Unbalance(Land), _PrepareArmNoise 0.70 s, _PrepareSpineNoise 0.63 s [data]' },
    ],
  },
  // M27. picked at touchdown (or the late STOMP). ctx: drop (m), air, impact
  'land.stomp': {
    main: 'stomp.up', mainWeight: 1,
    subs: [
      { id: 'stomp.open', weight: 1,
        when: {},
        up: { L: [0.10, 0.05, -0.55], R: [0.10, 0.05, 0.55], w: 0.8 },
        src: '[ours]' },
      { id: 'stomp.low', weight: 1,
        when: { drop: [2, 999] },
        noUp: true,
        arms: { L: [0.265, -0.092, -0.449], R: [0.254, -0.115, 0.211], w: 0.8 },
        time: { hold: 0.15, rise: 0.8 },
        src: 'PerfectLandingLeft (8064, its key at phase 0.5) [data]' },
    ],
  },
  // M28. picked at touchdown. ctx: off (the judge's e), yawErr (deg, absolute), grade, impact
  'land.sloppy': {
    main: 'sloppy.drag', mainWeight: 1,
    subs: [
      { id: 'sloppy.back', weight: 1,
        when: { off: [0.3, 99], yawErr: [0, 30] },
        sloppy: { pose: { lean: -0.2, bPitch: 0.1 }, L: [0.1, -0.09, -0.32], R: [0.396, -0.113, 0.365], w: 0.85 },
        src: 'SloppyLandingBack (8064; shredLandSeqData sloppyBack) [data]' },
      { id: 'sloppy.hands', weight: 1,
        when: { any: [{ grade: ['HARD'] }, { impact: [8, 999] }] },
        sloppy: { pose: { side: 0.2 }, R: [0.25, -0.12, 0.38], w: 0.9, time: 0.2 },
        mirror: 'land',
        src: 'LandHands (8064) [data]; one hand [ours]' },
    ],
  },
};

/** M5. added to variants.js's `spin` move: the shoulders lag the hips for the first quarter of the turn */
export const SPIN4 = [
  { id: 'spin.counter', weight: 1,
    when: { turn: [360, 541] },
    // L, R: SpinLeftCounter's hands (a spin whose sign is +, the one SpinLeft's arms show); mirrored for the other way
    early: { pose: { twist: -0.3 }, to: 0.25, L: [0.226, 0.247, -0.32], R: [0.208, 0.288, 0.426], w: 0.8 },
    src: 'SpinLeftCounter (8058) [data]; timing [inferred]' },
];

/** Every slice-4 sub-branch id (variants.js's ALL_IDS stays slices 1 to 3). */
export const ALL_IDS4 = [...Object.values(VARIANTS4).flatMap((m) => m.subs.map((v) => v.id)), ...SPIN4.map((v) => v.id)];
