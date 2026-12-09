// Move variants, slice 5 (/mnt/project-files/move-variants/SLICE5-SPEC.md): the rail and ground moves, plan M29 to M37.
// Getting on a rail, the 50-50, the boardslide and lipslide, the rail presses, the nose / tail slides and blunts, getting
// off a rail, the tail and nose press on the snow (or a box top), the butter spin and the pop out of one.
//
// A separate library from variants.js's VARIANTS (the air moves), joined to it for the picker as LIB there: the picker,
// its seeded hash, the no-repeat rule and ?variant=<id> are the same. Pure data (no three.js, no chance, no clock).
//
// How these moves are drawn today (the main branches; index.js director()): a rail stance is Shredders' own pose for
// that stance (shredRailData.js RAIL_DATA: body, board and hands in the rail's frame), a press Shredders' jibbing loop
// (shredGroundData.js). Only the head is read back from the old animator. A sub-branch is laid over that pose.
//
// A jib sub-branch (all parts optional; metres and radians, regular stance, L the front hand, the holder's frame: X
// toward the toe side, Y up, Z back along the travel):
//   pose     channel deltas added to the main branch's pose. Two signs are applied for you:
//              END  (bPitch, hipZ, bZ): written for the TAIL end, flipped for the nose end (a press, a rail press)
//              SIDE (variants.js SIDEWAYS: twist, roll, side, yaw, bYaw, bRoll, headY): written for the boardslide
//                   column (the board's yaw +), flipped for the lipslide column; in a butter + is WITH the turn
//                   (written for a turn left, the sim's butter sign -1; flipped for a turn right)
//   scale    { channel: k }: the main branch's own value of that channel times k (before `pose` is added)
//   shift    m: the hips moved toward the board's tail, wherever the board points (a boardslide: across the rail)
//   arms     { L, R, w }: hand targets [x, y, z], blended in by w
//   armsAdd  { L, R }: hand offsets [dx, dy, dz], added
//   hi       [dx, dy, dz]: an offset for the HIGH arm only (the front hand L on a tail press, the back hand R on a nose press)
//   loop     { period, amp, keys: [[phase, [L offset], [R offset]], ...] }: hand offsets looping over `period` s, eased
//            between keys, times amp
//   sway     { period, pose, L, R }: a see-saw: sin(2 pi t / period) times these channel deltas and hand offsets
//   shake    { amp, hz }: both hands' height shaken, the two hands opposite
//   idle     { amp }: the arm balance layer's noise (index.js balance(): ArmNoise) times amp while this is on
//   zone     { channel: delta, shift: m }: added in the rail's pop zone (the last of the rail), by the zone's own ease
//   time     { from, in }: the whole sub-branch comes in `from` s after its move started, over `in` s (default 0, V_IN)
//   lock     { absorb, hold, arms }: (getting on) the lock's dip times absorb, its hold plus `hold` s, the RailLand
//            arms' weight times `arms`; turn: { twist, over }: the shoulders carried in with the spin, out over `over` s,
//            the arms' counter (ARM_BALANCE left / right) with it
//   pop      (getting off) the POP pose's weight times this
//   relax    per-channel settle times
//   when, weight, src   conditions, share, evidence
//
// The facts `when` reads here (index.js: the grind and takeoff events, railVariant, pressVariant): speed (m/s), air (s in the air before the lock), after ('spin' | 'flip'
// | ... the trick that air held), loose, miss (m; the grind event's), style (the stance), kind (the take-off's:
// 'rail-end' | 'pop' | 'perfect-pop'), butter (true: the press that ended held a butter spin).

/** s: the stance a rail move's key is picked for */
export const RAIL_MOVE = {
  '5050': 'rail.5050', boardslide: 'rail.bs', lipslide: 'rail.bs', nosepress: 'rail.press', tailpress: 'rail.press',
  noseslide: 'rail.slide', tailslide: 'rail.slide', noseblunt: 'rail.slide', bluntslide: 'rail.slide',
};
/** channels whose sign follows the pressed end (written for the tail) */
export const END_CH = new Set(['bPitch', 'hipZ', 'bZ']);
/** m/s: rails run GRIND.SPEED_MIN 8 to SPEED_MAX 26 (the main line's are 12 to 18): the slow and the fast rail */
export const RAIL_SLOW = 12, RAIL_FAST = 14;

// Shredders' TailPressIdleSpeed / TailPressIdleNoSpeed (8054, layer 8, additive): four keys, each hand's offset from
// the loop's first key, converted as shredAir.js conv() does (times 0.435 / 0.511, Z flipped). The two loops' keys are
// the same; one runs over 1.5 s, the other over 2.5 s
const PRESS_IDLE = [
  [0, [0, 0, 0], [0, 0, 0]],
  [0.25, [-0.085, -0.06, 0.034], [-0.009, 0.145, 0.034]],
  [0.5, [0, 0.026, -0.009], [0.009, -0.009, 0]],
  [0.75, [-0.196, 0.213, -0.068], [0.077, 0.196, -0.051]],
];
const pressSubs = (p) => [
  { id: `${p}.cruise`, weight: 1, when: { speed: [6, 999] },
    loop: { period: 1.5, amp: 1, keys: PRESS_IDLE },
    src: 'TailPressIdleSpeed 1.5 s, 4 keys [data]; the nose file mirrors it' },
  { id: `${p}.slow`, weight: 1, when: { speed: [0, 6] },
    loop: { period: 2.5, amp: 1.3, keys: PRESS_IDLE },
    src: 'TailPressIdleNoSpeed 2.5 s, 4 keys [data]; amp 1.3 [ours]' },
  { id: `${p}.deep`, weight: 1,
    pose: { bPitch: 0.078, bY: 0.045, hipZ: 0.03 }, hi: p === 'nosepress' ? [0, 0.1, 0.25] : [0, 0.2, 0],
    time: { from: 1.0, in: 0.4 },
    src: 'DeepTailPress [data]: their pitch 1.67x; ours 1.2x, the centre raised 0.64 (sin 0.470 - sin 0.392)' },
];

export const JIB_VARIANTS = {
  // M29 getting on a rail. Main: the lock's dip by the air before it (RAILSEQ), RailLand's arms
  'rail.on': {
    main: 'railon.land', mainWeight: 1,
    subs: [
      { id: 'railon.soft', weight: 1, when: { air: [0, 0.6] },
        lock: { absorb: 0.4, hold: 0, arms: 0 }, armsAdd: { L: [0, 0.08, -0.08], R: [0, 0.08, 0.08] },
        src: 'RailPrepare [data]; the hands out early [ours]' },
      { id: 'railon.heavy', weight: 2, when: { air: [0.9, 99] },
        lock: { absorb: 1.3, hold: 0.1, arms: 1 },
        src: 'RailLand [data]; depth [ours]' },
      { id: 'railon.turn', weight: 2, when: { after: 'spin' },
        lock: { absorb: 1, hold: 0, arms: 1, turn: { twist: 0.35, over: 0.3 } },
        src: 'RailLandBoardLeft/Right, P0i0..3 by rotation [data]; size [ours]' },
    ],
  },
  // M30 the 50-50. Main: RAIL_DATA['5050'] (their rail clip at 0.25 s)
  'rail.5050': {
    main: '5050.idle', mainWeight: 1,
    subs: [
      { id: '5050.tall', weight: 1, when: { speed: [0, RAIL_SLOW] },
        pose: { hipY: 0.08, bend: -0.12, lean: -0.15 },
        armsAdd: { L: [-0.128, -0.007, 0.017], R: [-0.015, 0.032, -0.077] },
        src: 'IdleRailStraightRaised against IdleRailStraight [data]: stretch +0.134 (hipY +0.12; 0.08 kept), hands by the keys\' means' },
      { id: '5050.low', weight: 1, when: { speed: [RAIL_FAST, 999] },
        pose: { hipY: -0.06, bend: 0.10 },
        armsAdd: { L: [-0.117, 0.061, 0.072], R: [-0.169, 0.027, -0.203] },
        src: 'RailPrepare key 0.5 against IdleRailStraight [data]: stretch -0.084 (hipY -0.076; -0.06 kept), the hands in' },
      { id: '5050.wobble', weight: 3, when: { any: [{ loose: true }, { miss: [0.3, 99] }] },
        sway: { period: 1.1, pose: { hipX: 0.03, side: 0.10, roll: 0.05 }, L: [-0.004, 0.081, -0.068], R: [0.123, -0.047, -0.094] },
        idle: { amp: 2 },
        src: 'IdleRailStraightLeanLeft/Right (half their difference), IdleAdditive 2.2 s [data]; period [ours]' },
    ],
  },
  // M31 the boardslide and lipslide. Main: RAIL_DATA.boardslide / lipslide (frontrail / backrail)
  'rail.bs': {
    main: 'bs.std', mainWeight: 1,
    subs: [
      { id: 'bs.low', weight: 1, when: { speed: [0, RAIL_SLOW] },
        pose: { hipY: -0.05, bend: 0.15 }, arms: { L: [0.10, 0.32, -0.60], w: 0.9 },
        src: '0:03.2 [video]: crouched, the front arm straight out along the travel at shoulder height' },
      { id: 'bs.tall', weight: 1, when: { speed: [RAIL_FAST, 999] },
        pose: { hipY: 0.04, bend: -0.08, lean: -0.08 }, armsAdd: { L: [0, 0, -0.15], R: [0, -0.05, 0.03] }, zone: { shift: 0.06, lean: -0.10 },
        src: '3:24.3 [video]: more upright, both arms low and out to the sides, back onto the tail to leave' },
      { id: 'bs.back', weight: 1,
        shift: 0.06, armsAdd: { L: [0, 0.15, 0] },
        src: 'FrontLeanLeft/Right, BackLeanLeft/Right [data]; size [ours]' },
    ],
  },
  // M32 the nose press and tail press on a rail. Main: RAIL_DATA.nosepress / tailpress (their loops)
  'rail.press': {
    main: 'railpress.std', mainWeight: 1,
    subs: [
      { id: 'railpress.deep', weight: 1,
        pose: { bPitch: 0.044, bY: 0.015 }, hi: [0, 0.2, 0],
        time: { from: 0.6, in: 0.3 },
        src: 'BoardControlNose/Tail [data]; 1.25x of the loop\'s 0.175 rad [ours]' },
      { id: 'railpress.quiet', weight: 1, when: { speed: [RAIL_FAST, 999] },
        pose: { bPitch: -0.035, bY: -0.012 }, armsAdd: { L: [0, -0.08, 0], R: [0, -0.08, 0] }, idle: { amp: 0.5 },
        src: '[ours]' },
    ],
  },
  // M33 the nose slide, tail slide and the blunts. Main: RAIL_DATA's four side presses
  'rail.slide': {
    main: 'slide.std', mainWeight: 1,
    subs: [
      { id: 'slide.tweak', weight: 1,
        pose: { bYaw: 0.15, twist: -0.15 },
        time: { from: 0.4, in: 0.3 },
        src: 'BoardControlLeft/Right [data]; size [ours]' },
      { id: 'slide.square', weight: 1,
        scale: { twist: 0.4 }, arms: { L: [0.05, 0.2, -0.55], R: [0.05, 0.2, 0.55], w: 0.8 },
        src: '[ours]' },
    ],
  },
  // M34 getting off a rail. Main: the POP pose and RailTakeoff's arms (a spin out and a press's own take-off stay as
  // they are: no pick there)
  'rail.off': {
    main: 'railoff.pop', mainWeight: 1,
    subs: [
      { id: 'railoff.drop', weight: 2, when: { kind: ['rail-end'] },
        pop: 0.3, arms: { L: [0.10, 0.05, -0.40], R: [0.10, 0.05, 0.40], w: 0.8 },
        src: '3:24.3 [video]; [ours]' },
      { id: 'railoff.kick', weight: 1, when: { kind: ['pop', 'perfect-pop'], speed: [0, RAIL_SLOW] },
        armsAdd: { R: [0, 0.2, 0] }, relax: { hRa: 0.14, hRe: 0.14, hRr: 0.14 },
        src: '[ours]' },
    ],
  },
  // M35, M36 the tail press and nose press on the snow. Main: GROUND_DATA.tail / nose (their jibbing loops)
  'press.tail': { main: 'tailpress.std', mainWeight: 1, subs: pressSubs('tailpress') },
  'press.nose': { main: 'nosepress.std', mainWeight: 1, subs: pressSubs('nosepress') },
  // M37 the butter spin. Main: the press's loop leaned into its turn (GROUND_DATA noseL / noseR / tailL / tailR)
  butter: {
    main: 'butter.std', mainWeight: 1,
    subs: [
      { id: 'butter.whip', weight: 1,
        pose: { twist: 0.25 }, shake: { amp: 0.04, hz: 5 }, time: { in: 0.08 },
        src: 'NoseSpinLeft/Right, TailSpinLeft: the fast oscillator at 0.2 [data]; the lead and the shake\'s size [ours]' },
      { id: 'butter.slow', weight: 1,
        pose: { twist: -0.20 }, armsAdd: { L: [0, -0.08, -0.08], R: [0, -0.08, 0.08] }, time: { in: 0.08 },
        src: 'TailPressIdleRot 2.5 s [data]; the trail [ours]' },
    ],
  },
  // M37 butter.pop: the pop out of a press that held a butter. Main: the POP pose (no rail arms)
  'press.off': {
    main: 'pressoff.std', mainWeight: 1,
    subs: [
      { id: 'butter.pop', weight: 2, when: { butter: true, kind: ['pop', 'perfect-pop'] },
        arms: { L: [0.084, 0.374, -0.62], R: [0.297, 0.494, 0.518], w: 0.9 },
        src: 'TailTakeoff 0.20 s, its last key [data]' },
    ],
  },
};

/** Every jib sub-branch id, the main branches' ids, and the move a jib id belongs to. */
export const JIB_IDS = Object.values(JIB_VARIANTS).flatMap((m) => m.subs.map((v) => v.id));
export const JIB_MAIN_IDS = Object.values(JIB_VARIANTS).map((m) => m.main);
export function jibMoveOf(id) { for (const [k, m] of Object.entries(JIB_VARIANTS)) if (m.main === id || m.subs.some((v) => v.id === id)) return k; return null; }
