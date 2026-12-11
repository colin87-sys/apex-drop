// THREE LINES (map 5): one hub, three real Shredders lines (Peak Park top line, Maple Acres Lower Area middle lane, Petrov Village top to Row B), each moved
// as one rigid block (tools/threelines). The assembler: exports every name layout/junkyard.js exports, with this map's data in the same shapes (as
// frozenwood/index.js does). Only the chosen map builds. Plan: /mnt/project-files/three-lines/PLAN.md.
import { MAP_FAMILY as CHOSEN, IN_TILE_WORKER } from '../../map.js'; // (PEAK PARK and MAPLE & PETROV are this map cut in two: map.js FAMILY, data/split.js)
import { hfAt, mapToWorld, worldToMap } from '../../heightfield.js';
import { addScenery, build, rotOf, BUILT_STEP } from './build.js';
import { ZONE_IDENTITY as ZI } from './identity.js';
import { makeRespawns } from '../real/respawns.js';
import { ADAPT, LIMIT_KEYS, ourSpeed, GRAVITY } from './adapt.js';
import { LINES as GUIDES, SPAWNS as SPEC_SPAWNS, LIFT_GATES as SPEC_GATES, PAD_R, BOUNDS, BLOCKS, ACTIVE as ON_LINES, GUIDANCE_BAKED } from './data/features.real.js';
import { PLAY } from './play.js';
import { makeGuidance, HUB_SPAWN } from './guide.js';
import { trailOn } from '../../trail/params.js';
import { mulberry32, SLOPE_KNOTS } from '../garden.js';
import { makeSurfaceMap } from './surfaceMap.js';

const ACTIVE = CHOSEN === 'threelines';
const DEG = Math.PI / 180;
export const MAP_ID = 'threelines';
export { ADAPT, rotOf, mulberry32, SLOPE_KNOTS, BUILT_STEP, ourSpeed, PAD_R, BLOCKS };

const EMPTY = { KICKERS: [], MESH_SURFACES: [], ROOFS: [], SOLIDS3D: [], SOFTS: [], RAILS: [], PROPS: [], MARKERS: [], FLAGS: [], STAMP_LINES: [], DECALS: [], COPING: [], MANIFEST: [], VISUALS: [] };
const B = ACTIVE ? build() : EMPTY;
export const BUILT = B;
export const VISUALS = B.VISUALS;
const CAMERA_FIT = {
  ride: { dist: 2.2, height: 1.6 }, air: { dist: 2.7, height: 1.2 },
  flow: { DIST_SPEED_FROM: 8 * ADAPT.SPEED_FACTOR, DIST_SPEED_TO: 26 * ADAPT.SPEED_FACTOR, DIST_SLOW: 1, DIST_FAST: 2.0,
    PITCH_BASE: -13.6 * DEG, PITCH_K_RIDE: 1, PITCH_MIN: -50 * DEG, PITCH_MAX: 20 * DEG,
    YAW_HL: 1.3, YAW_LAG_MAX: 40 * DEG, YAW_OFF_MAX: 30 * DEG },
};
export const PARAMS = {
  // a solid's sides are walls when its foot is on the snow under it (park/colliders.js): the scenes' buildings are ridden on top and bounced off at the side
  wallFootOnSnow: true,
  // a tap with a rail ahead hops onto it on a kicker's or spine's run too (sim/rider.js autoHopOn)
  tapRailOnRun: true,
  // a tap in the air picks a neighbour rail ahead (sim/rider.js): a rider launched by a hump short of a wall's pipe taps to grind it
  tapRailInAir: true,
  // a pipe or coping that sits on a wall or panel (Petrov's WallRAILs and R8 pipes, Peak's thin bar on Panel 03: the rail's top a few cm over the body's
  // top) is caught from just under its line before the body's face meets the rider, as on 540 INDY (sim/rider.js railCatch); a neighbour only when popped for
  liftAir: true, // a rider flying over a lift gate takes the lift (sim/rider.js finishAndLift)
  turnedFeatures: true, lineGuide: false, respawn: { reach: 150, below: 2 }, stuckDisplacement: { dist: 3, time: 3 }, steepQuarter: true,
  magnetTurnMax: 60 * DEG, play: { ...PLAY, railCatch: { below: 0.6, side: 0.8, ahead: 0.6, angle: 30 * DEG, chosen: true, under: true },
    // the connection pass (tools/threelines/connect.mjs): a flight that comes down beside a rail's middle (a kicker pointed into a rail, a rider 1 m off the
    // lip's axis) was let fly past it: the air aim reads rail entries only. The rail the flight comes down onto, anywhere along it, is the target (sim/rider.js flightAim)
    flightAim: { side: 1.5, above: 0.6, below: 0.9, angle: 35 * DEG, left: 1.0, horizon: 1.6, step: 0.05, every: 0.08 },
    // the rail reach pass (tools/threelines/railreach.mjs): a flight the rider chose (a pop off the lip, a tap in the air) is caught by the rail its path
    // is roughly heading for, anywhere along it, and trued onto it across and in height (sim/rider.js flightCapture). The reach across grows with the
    // time still to fly (0.8 m plus 3 m per second), so a rail is caught when the flight heads for it, not when it merely passes near. With intent (a tap
    // in this air, or steering toward the rail) at most 2.5 m, 3.5 m after a tap, 1.5 m more while steering toward it, the height trued up to 3 m/s up
    // or 5 m/s down; a pop alone only 1.5 m across and 1.5 / 2 m/s (passive; a pop flying straight along a rail, within 0.8 m and 20 degrees
    // of it, is trued in height as with intent: it is meeting it), so a pop meant for the snow beside a rail still lands there (tools/threelines/landsteal.mjs).
    // A flight with no pop and no tap keeps flightAim's narrow rule
    // a rail under an overhead object (Peak's billboard 0.45 m over RailPlacer go5887): a hop or flight onto it is not knocked down by the
    // object's underside on the way in (sim/collide.js; the rail is ridden under it, as in the pack)
    underRail: { side: 1.0, clear: 2.0 },
    // a hop onto a rail whose end is buried aims at the first point that stands `clear` m over the ground (in `step` m, at most `maxFrac` of it)
    hopAboveGround: { clear: 0.15, step: 0.25, maxFrac: 0.5 },
    // a tap riding into a low rail (one rising out of the snow or a ramp, under the board) takes it before an entry more than this many m ahead
    rideIntoFirst: 4,
    rideIntoSide: 1.1, // a tap rides into a low rail this far across its line (the engine's 0.7 with no tap)
    flightCapture: { side: 2.5, sideTap: 3.5, steerAdd: 1.5, steerMin: 0.25, passive: { side: 1.5, up: 1.5, down: 2.0, alongSide: 0.8, alongAngle: 20 * DEG }, side0: 0.8, sideRate: 3.0, angle: 45 * DEG, left: 1.5, over: 0.1, above: 0.35, below: 0.6, up: 3.0, down: 5.0, wDv: 0.3, wT: 0.5, horizon: 2.0, step: 0.04, every: 0.08 } },
  // PLAN 6.3: Shredders slows the rider in the air, horizontally only: dv/dt = -0.01914 v^2 (per metre, recovered in physics/FRICTION_DRAG_RECOVERED.md).
  // Without it Jump Takeoff 06 flies 48.5 m at the pack speed against 30.0 m (tests/threeLinesFlight.test.mjs). This map only
  airDrag: 0.01914,
  // a tap rides into a low rail either way along it, as up a thin bar that rises out of a kicker's ramp, and a tap kept for a kicker's lip still hops
  // onto such a rail for this many s (sim/rider.js autoHopOn; the rail reach pass)
  rideIntoEither: 0.5,
  lipCarry: 0.15, // a take-off at a kicker's knee is carried over the rest of its ramp, its pop kept (sim/rider.js; the connection pass)
  landAssist: false, // the flights are held to the packs' own flight model (G2); the engine's landing trim (landAssist.js) would cut them short
  // the playtest audit (tools/threelines/audit.mjs): Petrov's built terrain threw the rider into 24 short hops on one run (16 s of 58 in the air off
  // creases, step edges and knuckles), Maple 15, Peak 9. Off the kickers a hop under 0.5 s and 0.6 m is ridden over (glued), as Shredders' board holds the snow
  terrainGlue: { time: 0.5, height: 0.6 },
  // coin (10 Dec, "I land ... there's another bump up ahead and it just makes me fly over"): for 0.2 s after a touchdown on the snow (Shredders'
  // ActionLand.minTime) the board stays down unless the snow drops away as a ledge (sim/rider.js LAND_SETTLE); a landing where the slope steepens no
  // longer throws the rider straight back into the air
  landSettle: 0.2,
  // the speed check (coin, 10 Dec: "I can't speed check or slow down"): Shredders' brake has no floor, ours stopped at 12 m/s (40 km/h) whatever the
  // thumb did. Here a kept brake slows the rider to RIDE.SPEED_MIN (6, about 20 km/h), and bites at most 15 m/s^2 (1 g in Shredders' units), so it
  // is a steady slow-down, not a snap. A kicker's run-in still keeps 75 % of its speed (CHECK.GOV_SHARE)
  check: { floor: 6, aMax: 15 },
  // riding straight at a rail (coin, 10 Dec: "if I ride straight ... it just rides right past it"): with hopOnLineOnly a rail off the guided line was
  // never taken without a tap, even ridden straight into its end, and no rail was taken from its far end. A rider lined up with either end of a rail
  // (heading within `angle` of it, its line within `side` m of the board) whose end stands at most `up` m over the board rides onto it, line rail or
  // not, as onto a Shredders ride-on rail or box (sim/rider.js autoHopOn). A rail higher than that still wants the tap (Shredders' ollie)
  straightIn: { angle: 12 * DEG, side: 0.7, up: 0.5 },
  // the packs give take-off speeds at the lip (a 6.5 m ramp climb costs Jump Takeoff 06 about 2 m/s): the run-in governor aims at the speed that climbs to it
  govLipTarget: true,
  govPushOnly: true,
  // the passive rider passing a neighbour rail (Peak Park's garden rails beside Jump Takeoff 03 (5)) is not hopped onto it: only the line's rails are
  hopOnLineOnly: true,
  // Shredders' landing: the speed along the ground is kept (normal lost, friction mu x the normal impulse); the engine kept only the horizontal or the
  // take-off speed, so every steep Peak Park landing cost 4 to 8 m/s
  landTangent: { mu: 0.012 },
  // Shredders' ground law (PLAN 6.2; physics/FRICTION_DRAG_RECOVERED.md): a = g sin - mu g cos - k v^2, mu 0.012 (x up to 5 on a hard edge), k 0.004786 per
  // metre, in our gravity (speeds x 1.225, so terminal speeds are the pack's: 12.5 m/s real on 5 degrees, 18.4 on 10, 22.7 on 15). The engine's model
  // tops out near 13 m/s on 10 degrees, so the Peak Park line ran 5 to 10 m/s under the pack between jumps. floor: only a push from a near stop (a flat
  // hub start, Petrov's flat finish), 3 m/s real, not the engine's 9.8. This map only
  ground: { g: GRAVITY.OURS, mu: 0.012, k: 0.004786, edge: 4, floor: 3 * ADAPT.SPEED_FACTOR },
  // Shredders' ground materials (the shipped WorldMaterialSettings asset, sharedassets4.assets): friction Snow 0.015, DeepSnow 0.05, Rock 0.3, each x 0.8
  // when sliding; grip (control) 0.9, 0.9, 0.5. mu above is groomed Snow (0.012 = 0.015 x 0.8, which the ghost confirms), so F is the ratio to Snow; the v^2
  // drag is the air's and does not change. Which one is under the board: SURFACE_MAP (surfaceMap.js), features always Snow. This map only
  // (deep.sink: RidePosePhysics.DeepSnowOffset 0.1 m, the board drawn that far into deep snow: render/riderFrame.js)
  surfaces: { groomed: { F: 1, D: 1 }, deep: { F: 0.05 / 0.015, D: 1, sink: 0.1 }, rock: { F: 0.3 / 0.015, D: 1 } },
  railLaw: { g: GRAVITY.OURS, mu: 0.04, k: 0.004786 }, // Shredders' rail: mu 0.04 (the pack's method; wood rides like metal, PLAN 7.6), the ground's v^2 drag
  meshRoofs: true, roofStep: 1.0,
  rail: { lockSide: 0.9, magnetRange: 0.9 }, // the Frozen Wood capture radius (0.9 m), PLAN 7.1
  railNearest: true,
  railTransfer: { reach: 1.2, above: 0.8, below: 1.5, behind: 0.3, turnMax: 105 * DEG, turnW: 0.1, aimed: true, aimReach: 3.0, aimAbove: 1.6, arrive: 40 * DEG, vyMin: 0.8, vyMax: 7, steerMin: 0.3, sideMin: 0.1, autoTurn: 15 * DEG },
  kickRail: { reach: 30, past: 3, side: 1.0, angle: 25 * DEG, into: 1.0, up: 3.0, down: 7.0 },
  bin2d: 16,
  // ---- feel pass (coin's phone ride, 9 Dec): each against Shredders' recovered numbers (tools/threelines/feel.mjs prints the comparison) ----
  // The sharp carve. Shredders turns at omega = 35 tan(lean) grip s / v with s = min(1, (v + 2) / 25), grip 0.9 on snow (PhysicsTurnData.UpdateFromLean).
  // In our units (speeds x 1.225, so accelerations x 1.5) at a 45 degree lean (tan 1; the code's cap is tan 1.22, the lean a full stick reaches is in
  // pose assets that were not recovered, so this is the cautious reading) K = 35 x 0.9 x 1.5 = 47.25. The engine's own rate (2.4 x 12 / v) is as tight
  // up to 16 m/s and falls behind above: radius 13.9 m against 11.5 at 20 m/s, 19.9 against 14.1 at 24, 27.2 against 16.7 at 28. The difference comes in
  // with steer^2, so a small thumb movement steers as before. max: Shredders' 4 rad/s cap in our time
  turn: { K: 47.25, sf: ADAPT.SPEED_FACTOR, vOff: 2, vSpan: 25, max: 4 * ADAPT.SPEED_FACTOR, sharp: 2 },
  // ---- Shredders movement port B2 (movement-port/PLAN.md; checked by tests/shredParity/ground.test.mjs G3, G4, G6) ----
  // The carve answers the thumb as Shredders' does: the body's lean chases the stick (CharacterRotationPhysics RotationTime 0.15 s) and the turn
  // rate follows at PhysicsTurnData.SmoothSpeed 12/s, in Shredders' seconds (sim s x sf). Data; the chase's exact law (first order here) is fitted
  turnLag: { lean: 0.15, smooth: 12, sf: ADAPT.SPEED_FACTOR },
  // Shredders' ground law runs on the speed along the snow (speed / cos(slope)), its result taken back across the ground (sim/rider.js slopeCos)
  slopeTravel: true,
  // Shredders' crouch adds no speed (ActionPrepare: it loads the pop, zeroes the brake and holds the carve; parity row G7). coin chose a speed-building
  // tuck on 7 Dec and, shown the parity table on 11 Dec, asked for Shredders' (sim/rider.js CROUCH_PLAIN). This map only
  crouchPlain: true,
  // the chase camera fitted to Shredders' developer ghost on the Peak Park top line (tools/shredParity/camera.mjs against ghostPeak.json camera: distance
  // from the board by speed 2.5 m at 10 m/s to 3.6 m at 26, height, the air's, and the yaw's lag on the snow). FITTED to the ghost's recorded camera
  // (StandardFollow's own code is not decoded); one camera for both screen shapes (render/camera.js SHRED_CAM)
  camera: CAMERA_FIT,
  // Shredders' ollie on the snow (movement port B3; crouch-pop/SHREDDERS_CROUCH_POP.md): the charge fills over ActionPrepare's 0.3 s, a tap pops 0.4 of a
  // full charge (0.4 + 0.6 x charge), the board leaves the snow 0.15 s after the thumb (MaxTakeoffTime: the legs extend first). The full pop's size is
  // FITTED, not decoded (MaxTakeoffVelocity's scale is not in the data): 4 m/s real, inside the ghost's flat take-offs (0.5 to 4.5 m/s). Off a
  // kicker's run, a gold zone or a natural lip the game's own pop laws stay (sim/rider.js SHRED_POP)
  pop: { chargeTime: 0.3 / ADAPT.SPEED_FACTOR, tap: 0.4, full: 4.0 * ADAPT.SPEED_FACTOR, extension: 0.15 / ADAPT.SPEED_FACTOR },
  // The speed check: the board turns across its travel (ActionRotationAngles brake yaw 90, skid yaw 25; ActionRide SlideIntentionRotationSpeed
  // 150 deg/s: data) and the side brake takes speed in proportion to the sideways share, aMax at 90 degrees (PhysicsBrake MaxGravityCounter 9 m/s^2:
  // fitted, CalculateSideBrake's formula is not decoded) down to floor (Shredders: a crawl; ours 3 m/s so the stuck-rider respawn never fires)
  skid: { brakeYaw: 90 * DEG, checkYaw: 25 * DEG, yawRate: 150 * DEG * ADAPT.SPEED_FACTOR, aMax: 9 * GRAVITY.OURS / GRAVITY.REAL, floor: 3 * ADAPT.SPEED_FACTOR },
  // A pop up to 1 s short of a kicker's ramp is kept for its lip (sim/rider.js kickerAhead)
  popApproach: { time: 1.0 },
  // A tap beside or across a rail hops onto it (sim/rider.js autoHopOn): the rail within `side` m of the point `lead` s ahead (at least leadMin m), its line
  // from `down` under to `up` over the board, travelling within `angle` of it, with minLeft m of rail left; a rail's entry ahead is taken from entryTime s
  // out, entrySide m to the side, within entryAngle. wide: the promised lock on that rail (side, above, below its line)
  railSnap: { lead: 0.3, leadMin: 3, side: 2.0, up: 1.8, down: 0.3, angle: 65 * DEG, minLeft: 2, entryTime: 0.6, entrySide: 2.25, entryAngle: 40 * DEG, wide: { side: 0.6, above: 0.55, below: 0.5, also: true } },
};

// ---- terrain smoothing (owner's yes, 2026-12-08): Petrov's deck after kicker 2200 ends in a 25 degree roll-over 13 m past the lip. A rider landing
// 2200 rolls off it at 15 m/s and flies 11 m, past kicker 2090 (and 2203), and cannot turn in the air: the playtest audit hit 2090 from 2 of 5
// approaches. Left of WallSlider 625 (which keeps the real deck and its own flat-down-flat), the deck edge is eased into the slope below by a cubic
// from the deck at s0 to the real snow at s1 (s along 2200's axis, l to its right), so the rider lands, rolls down and turns into 2090's run-in. ----
const SMOOTH = [{ c: [214.56, 175.99], rot: 43.85 * DEG, s0: 5, s1: 31, l0: -6.5, l1: 0.3, feather: 1.0 }];
// ---- the TP4 garden's deck (owner: "make them work", 2026-12-08): Jump Takeoff 03 Small (9) go7766 and (10) go7763 stand side by side on one 2.4 m
// deck whose back is a wall; the only way up was the step-up gap off Jump Takeoff 03 Small go7749 (lip 1.2 m, 7 m short of the deck) at 12 m/s or more.
// An invented snow run-up fills the gap, in 7766's frame (s along its heading from its lip, l to its right): from the snow 26 m back (10.9 degrees)
// to the deck's back edge, and behind 7749 from 0.6 m under its lip to the deck (16 degrees), so 7749 still pops a rider onto it and a slow one rides up.
// The decks and kickers themselves are unchanged. Not in Shredders. ----
const RUNUPS = [{ c: [-296.666687, -277.635625], rot: -127.94 * DEG, s0: -26, s1: -13.4, l0: -4.2, l1: 9.4, feather: 1.5, y0: -220.18, y1: -217.77,
  from: { s: -19.6, l0: -1.2, l1: 7.2, y: -219.6 } }];
// ---- the rail reach pass (tools/threelines/railreach.mjs, 2026-12-09): snow feeders for Peak rails that no approach reached. Each is a run-up of
// snow along the rail's own axis into one end (end 0: its first point, 1: its last), from the snow at s0 (m before that end) to `drop` m under the
// rail at s1, curved like a kicker (power `k`), `w` m to each side plus a `feather`. It only ever raises the snow. Not in Shredders.
//   go1280 Wall 04 Pipe Large single (2): its pipe runs along a 2 m wall that starts at the pipe's end; a run-up to the wall end, 0.45 m under the pipe
//   go720  RailPlacer (2): 1.7 m over the terrace it stands on; a 1 m run-up into its uphill end
//   go5724 Tanker 04 Extra long (1): on a 3 m deck with no way up; a run-up to the deck's west edge (the tanker 0.85 m over the deck from there)
const FEEDERS = [
  { rail: 'PEAK-go1280', end: 0, s0: -13, s1: -0.4, drop: 0.45, w: 1.6, feather: 1.2, k: 1.6 },
  { rail: 'PEAK-go720', end: 1, s0: -12, s1: -0.4, drop: 0.7, w: 2.4, feather: 1.2, k: 1.6 },
  { rail: 'PEAK-go5724', end: 0, s0: -24, s1: -8.3, drop: 0.85, w: 2.0, feather: 1.5, k: 1.3 },
  { rail: 'PEAK-go9919', end: 0, s0: -17, s1: -4.6, drop: -0.55, w: 3.4, feather: 1.5, k: 1.3 },
].map((f) => {
  const q = B.RAILS.find((r) => r.id === f.rail);
  if (!q) return null;
  const P = f.end ? q.pts.slice().reverse() : q.pts, a = P[0], b = P[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, x0 = a[0] + ux * f.s0, z0 = a[1] + uz * f.s0;
  return { ...f, c: [a[0], a[1]], ux, uz, y0: hfAt(x0, z0), yTop: a[2] - f.drop };
}).filter(Boolean);
const smoothAt = (px, pz) => {
  const raw = hfAt(px, pz);
  let h = raw;
  for (const f of FEEDERS) {
    const dx = px - f.c[0], dz = pz - f.c[1], s = dx * f.ux + dz * f.uz, l = Math.abs(dx * f.uz - dz * f.ux);
    if (s < f.s0 || s > f.s1 || l > f.w + f.feather) continue;
    const want = f.y0 + (f.yTop - f.y0) * ((s - f.s0) / (f.s1 - f.s0)) ** f.k;
    const e = Math.min(1, Math.max(0, (f.w + f.feather - l) / f.feather)), wgt = e * e * (3 - 2 * e);
    h = Math.max(h, raw + (want - raw) * wgt);
  }
  for (const q of SMOOTH) {
    const sa = Math.sin(q.rot), ca = Math.cos(q.rot), dx = px - q.c[0], dz = pz - q.c[1], s = dx * sa + dz * ca, l = dx * ca - dz * sa;
    if (s < q.s0 || s > q.s1 + q.feather || l < q.l0 - q.feather || l > q.l1 + q.feather) continue;
    const at = (ss) => hfAt(q.c[0] + sa * ss + ca * l, q.c[1] + ca * ss - sa * l);
    const h0 = at(q.s0), h1 = at(q.s1), m1 = (at(q.s1 + 1) - at(q.s1 - 1)) / 2, D = q.s1 - q.s0, t = Math.min(1, (s - q.s0) / D);
    const want = s > q.s1 ? raw : (2 * t ** 3 - 3 * t * t + 1) * h0 + (-2 * t ** 3 + 3 * t * t) * h1 + (t ** 3 - t * t) * D * m1;
    const sm = (e) => (e <= 0 ? 0 : e >= 1 ? 1 : e * e * (3 - 2 * e));
    const w = Math.min(sm((l - (q.l0 - q.feather)) / q.feather), sm(((q.l1 + q.feather) - l) / q.feather), s > q.s1 ? 0 : 1);
    h = raw + (want - raw) * w;
  }
  for (const q of RUNUPS) {
    const sa = Math.sin(q.rot), ca = Math.cos(q.rot), dx = px - q.c[0], dz = pz - q.c[1], s = dx * sa + dz * ca, l = dx * ca - dz * sa;
    if (s < q.s0 || s > q.s1 || l < q.l0 - q.feather || l > q.l1 + q.feather) continue;
    let want = q.y0 + (q.y1 - q.y0) * (s - q.s0) / (q.s1 - q.s0);
    if (q.from && l >= q.from.l0 && l <= q.from.l1) { if (s < q.from.s) continue; want = q.from.y + (q.y1 - q.from.y) * (s - q.from.s) / (q.s1 - q.from.s); }
    const e = Math.min(1, Math.max(0, Math.min(l - (q.l0 - q.feather), (q.l1 + q.feather) - l) / q.feather)), w = e * e * (3 - 2 * e);
    h = Math.max(h, h + (want - h) * w);
  }
  return h;
};
export const HEIGHTFIELD = ACTIVE ? { at: smoothAt } : undefined;
// the rideable scenery (build.js addScenery: the scenes' own rails, solids and posts beside each line)
const SC = ACTIVE ? addScenery(B, ON_LINES) : null;
// the composite in the map frame (px = x, pz = z): BOUNDS = [x0, z0, x1, z1]
export const BIN_RANGE = ACTIVE ? [BOUNDS[1] - 20, BOUNDS[3] + 20] : undefined;
const T0X = Math.floor(BOUNDS[0] / 256) * 256, T0Z = Math.floor(BOUNDS[1] / 256) * 256;
export const TILE_RANGE = { X0: T0X, Z0: T0Z, COLS: Math.ceil((BOUNDS[2] - T0X) / 256), ROWS: Math.ceil((BOUNDS[3] - T0Z) / 256) };
export const FIELD_RANGE = [BOUNDS[0], BOUNDS[1], BOUNDS[2], BOUNDS[3]];
export const PROFILES = [];
export const MESH_SURFACES = B.MESH_SURFACES;
export const PATCH_SURFACES = [];
export const ROOFS = B.ROOFS, SOLIDS3D = B.SOLIDS3D, SOFTS = B.SOFTS;
export const RAIL_LEGS = [], RAIL_BODIES = [];
export const COPING = B.COPING;
export const kickerSpan = (k) => ({ z0: k.c[1] - k.L, lip: k.c[1], z1: k.c[1] + k.after });

export const GARDEN = { DZ: 0, DY: -200, px0: 1e6, px1: 1e6, pz0: 1e6, pz1: 1e6 };
// the hub start (guide.js): on the pad's west side facing east, the three exits fanned out ahead (Maple Acres left, Petrov ahead, Peak Park right).
// PEAK PARK on its own (no hub spawn in its cut): the Peak Park line's own start on the hub rim, facing down the line
const HUB = SPEC_SPAWNS.find((s) => s.label === 'Hub');
const LINE0 = HUB ? null : SPEC_SPAWNS[0];
const START = LINE0 ? { px: LINE0.x, pz: LINE0.z, heading: +rotOf(LINE0.heading_deg).toFixed(4) * DEG } : { px: HUB_SPAWN.x, pz: HUB_SPAWN.z, heading: HUB_SPAWN.heading };
export const PARK = { PZ_MIN: BOUNDS[1], PZ_MAX: BOUNDS[3], SPAWN: START, GARDEN_SPAWN: START, LENGTH: BOUNDS[3] - BOUNDS[1], DROP: 330 };
const FLAT = [[-1000, 0], [4000, 0]];
export const MAIN_KNOTS = FLAT, RIDGE_KNOTS = [], TROUGH_KNOTS = [];
export const LANES = { main: FLAT, ridge: FLAT, trough: FLAT };
export const LANE_WEIGHTS = { ridge: { inner: 12, outer: 46 }, trough: { full: -45, none: -25 } };
export const SHOULDER = 3;
export const REAR = { FROM: -60, SLOPE: 30, LENGTH: 150, ROUND: 10 };
export { LIMIT_KEYS };
export const GROUND = {
  VALLEY: [[0, 0]], EDGE_INSIDE: 6, EDGE_K: 0, BANK_TAU: 10, FLANK: [[0, 0]], FLANK_TAU: 90, FLANK_EASE: 8,
  NOISE: [{ amp: 0, wavelength: 14 }, { amp: 0, wavelength: 4 }], NOISE_CLEAR: 3, ROLL: { amp: 0, wavelength: 55, from: 10, to: 30 }, SHAPE_SIDE_FALL: 1.5,
};
export const TERRAFORM = [];
export const PAD_RIM = 2;
export const SURFACES = [];
// Shredders' own groomed / deep snow / rock map under every block (surfaceMap.js): the sim's ground friction (terrain.js surfaceAt) and the snow's look
export const SURFACE_MAP = ACTIVE ? makeSurfaceMap() : null;

/** The shortest path of an arc, a straight and an arc (radius R; Dubins' CSC words) from p0 on heading h0 to p1 on heading h1 (headings: 0 = +z,
 *  clockwise to +x), sampled every metre (p1 itself left out). A large turn into a kicker's run-in (Maple Acres' volcano is met 112 degrees off the lane):
 *  a rider at line speed needs 15 to 19 m of radius. */
function arcLineArc(p0, h0, p1, h1, R) {
  const dir = (h) => [Math.sin(h), Math.cos(h)];
  // a left turn decreases the heading; its centre is R to the left: (x, z) + R * dir(h - 90 deg)
  const ctr = (p, h, side) => { const d = dir(h + side * Math.PI / 2); return [p[0] + R * d[0], p[1] + R * d[1]]; }; // side -1 left, +1 right
  let best = null;
  for (const s0 of [-1, 1]) for (const s1 of [-1, 1]) {
    const c0 = ctr(p0, h0, s0), c1 = ctr(p1, h1, s1), dx = c1[0] - c0[0], dz = c1[1] - c0[1], D = Math.hypot(dx, dz);
    let th; // heading of the straight
    if (s0 === s1) th = Math.atan2(dx, dz);
    else { if (D < 2 * R) continue; th = Math.atan2(dx, dz) - s0 * Math.asin(2 * R / D) * -1; }
    // tangent points: on circle 0 where the travel heading is th; on circle 1 likewise
    const t0 = [c0[0] - R * dir(th + s0 * Math.PI / 2)[0], c0[1] - R * dir(th + s0 * Math.PI / 2)[1]];
    const t1 = [c1[0] - R * dir(th + s1 * Math.PI / 2)[0], c1[1] - R * dir(th + s1 * Math.PI / 2)[1]];
    const sweep = (a, b, side) => { let d = (b - a) * side; d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return d; }; // turned angle >= 0
    const a0 = sweep(h0, th, s0), a1 = sweep(th, h1, s1), L = R * a0 + Math.hypot(t1[0] - t0[0], t1[1] - t0[1]) + R * a1;
    // the straight must run along th from t0 to t1 (not backwards)
    if ((t1[0] - t0[0]) * Math.sin(th) + (t1[1] - t0[1]) * Math.cos(th) < -1e-6) continue;
    if (!best || L < best.L) best = { L, s0, s1, a0, a1, th, t0, t1 };
  }
  if (!best) return null;
  const pts = [], { s0, s1, a0, a1, th, t0, t1 } = best;
  const arc = (p, h, side, ang) => { for (let u = 1; u * 1 <= R * ang; u++) { const a = u / R, hh = h + side * a, c = ctr(p, h, side), d = dir(hh + side * Math.PI / 2); pts.push([c[0] - R * d[0], c[1] - R * d[1]]); } };
  arc(p0, h0, s0, a0);
  const ls = Math.hypot(t1[0] - t0[0], t1[1] - t0[1]); for (let u = 1; u < ls; u++) pts.push([t0[0] + Math.sin(th) * u, t0[1] + Math.cos(th) * u]);
  arc(t1, th, s1, a1);
  return pts;
}
/** A smooth lead-in (cubic Hermite, 1 m steps) from the guide `len` m before index i0 (never before `lock`) to p1, leaving along the guide and arriving
 *  along (ux, uz): { ib, lead } (the guide is kept up to ib). */
function leadIn(out, i0, p1, ux, uz, len, lock) {
  let ib = i0, acc = 0; while (ib > lock && acc < len) { acc += Math.hypot(out[ib][0] - out[ib - 1][0], out[ib][1] - out[ib - 1][1]); ib--; }
  const p0 = out[ib], q0 = out[Math.min(ib + 1, out.length - 1)], tl = Math.hypot(q0[0] - p0[0], q0[1] - p0[1]) || 1;
  const D = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), m0 = [(q0[0] - p0[0]) / tl * D, (q0[1] - p0[1]) / tl * D], m1 = [ux * D, uz * D];
  const lead = [], n = Math.max(2, Math.round(D));
  for (let j = 1; j < n; j++) {
    const t = j / n, h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t;
    lead.push([h00 * p0[0] + h10 * m0[0] + h01 * p1[0] + h11 * m1[0], h00 * p0[1] + h10 * m0[1] + h01 * p1[1] + h11 * m1[1]]);
  }
  return { ib, lead };
}
// ---- the three guide lines (map coordinates), each from the hub centre over its rim to its lift gate ----
// The guide lines are the packs' ridden paths. Through each built LINE kicker the guide runs on the kicker's own axis, from 8 m before its foot to 10 m past
// the launch point: the ghost rode the kicker, while a path that crosses a wide kicker at an angle (Peak Park's Jump Takeoff 02 Small (2), 14 degrees off
// its axis) sends a rider who follows it a metre or two off into the kicker's side wall
function onKickers(name, pts) {
  const ks = B.KICKERS.filter((k) => k.line === name && k.role === 'line');
  if (!ks.length) return pts;
  let out = pts;
  for (const k of ks) {
    const r = k.rot * Math.PI / 180, sx = Math.sin(r), sz = Math.cos(r), a = -(k.L + 8), b = 10;
    const ax = k.c[0] + sx * a, az = k.c[1] + sz * a, bx = k.c[0] + sx * b, bz = k.c[1] + sz * b; // (b: 10 m past the launch, the autopilot's look-ahead, so it does not turn on the ramp)
    // the guide points nearest the two ends; the stretch between them is replaced by the axis (1 m steps)
    const near = (x, z) => { let bi = 0, bd = Infinity; out.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
    const [i0, d0] = near(ax, az), [i1, d1] = near(bx, bz);
    if (i1 <= i0 || d0 > 12 || d1 > 8) continue; // (a kicker the guide does not run through is left alone; the run-in may start up to 12 m off it)
    const axis = []; for (let t = a; t <= b + 1e-9; t += 1) axis.push([k.c[0] + sx * t, k.c[1] + sz * t]);
    // a run-in met more than 30 degrees off its axis (Maple Acres' volcano, ridden on heading 290 from a lane that comes down north-east) gets the
    // smooth 35 m lead-in of the rails below; the others (every Peak Park kicker) are joined as before
    const q0 = out[Math.max(0, i0 - 1)], q1 = out[Math.min(out.length - 1, i0 + 1)], gh = Math.atan2(q1[0] - q0[0], q1[1] - q0[1]);
    const off = Math.abs(Math.atan2(Math.sin(gh - r), Math.cos(gh - r)));
    if (off > 30 * Math.PI / 180) {
      // from the guide 60 m before the run-in (on its own heading there) onto the axis start on the kicker's heading, by arcs of 18 m
      let ib = i0, acc = 0; while (ib > 1 && acc < 60) { acc += Math.hypot(out[ib][0] - out[ib - 1][0], out[ib][1] - out[ib - 1][1]); ib--; }
      const h0 = Math.atan2(out[ib + 1][0] - out[ib][0], out[ib + 1][1] - out[ib][1]);
      const lead = arcLineArc(out[ib], h0, axis[0], r, 18);
      if (lead) { out = [...out.slice(0, ib + 1), ...lead, ...axis, ...out.slice(i1 + 1)]; continue; }
    }
    out = [...out.slice(0, i0), ...axis, ...out.slice(i1 + 1)];
  }
  return out;
}
// the same for a line rail ridden in from the snow (not one hopped onto from another line rail's end within 10 m): the guide runs on the rail's own axis from
// 8 m before its entry to its exit. Maple Acres' top-deck rail (138) runs west along the top of the stair sets, 65 degrees off the fall line the guide comes
// down: a rider following the guide straight to the entry arrives across it and the air aim takes the donkey rail that starts at the same point instead
function onRails(name, pts) {
  // (Maple Acres' 136 runs into 134, one stair rail with a kink: the guide goes on as for 134 alone, along their shared axis)
  const rs = B.RAILS.filter((q) => q.line === name && !q.alt && q.id !== 'MAPLE-cat136');
  let out = pts, lock = 0; // (lock: the end of the last axis put in; a later lead-in never reaches back into it)
  const near = (px, pz) => { let bi = 0, bd = Infinity; out.forEach((p, i) => { const d = Math.hypot(p[0] - px, p[1] - pz); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
  for (const q of rs) {
    const P0 = q.pts[0], P1 = q.pts[q.pts.length - 1]; // (rail points are x, z, y)
    const [e, x] = near(P0[0], P0[1])[0] <= near(P1[0], P1[1])[0] ? [P0, P1] : [P1, P0]; // the entry: the end the guide reaches first
    if (rs.some((o) => o !== q && [o.pts[0], o.pts[o.pts.length - 1]].some((p) => Math.hypot(p[0] - e[0], p[1] - e[1]) < 10))) continue;
    const L = Math.hypot(x[0] - e[0], x[1] - e[1]), ux = (x[0] - e[0]) / L, uz = (x[1] - e[1]) / L;
    const [i0, d0] = near(e[0] - ux * 8, e[1] - uz * 8), [i1, d1] = near(x[0], x[1]);
    if (i1 <= i0 || i0 < lock || d0 > 12 || d1 > 16) continue; // (the exit may lie up to 16 m off the guide: Maple Acres' C rail 49 bends away from it)
    const axis = []; for (let t = -8; t <= L + 1e-9; t += 1) axis.push([e[0] + ux * t, e[1] + uz * t]);
    const q0 = out[Math.max(0, i0 - 1)], q1 = out[Math.min(out.length - 1, i0 + 1)], gh = Math.atan2(q1[0] - q0[0], q1[1] - q0[1]), rh = Math.atan2(ux, uz);
    let ib, lead;
    if (Math.abs(Math.atan2(Math.sin(gh - rh), Math.cos(gh - rh))) > 30 * Math.PI / 180) { // a large turn onto the rail (49: 85 degrees): arcs of 15 m from 45 m back
      ib = i0; let acc = 0; while (ib > Math.max(1, lock) && acc < 45) { acc += Math.hypot(out[ib][0] - out[ib - 1][0], out[ib][1] - out[ib - 1][1]); ib--; }
      lead = arcLineArc(out[ib], Math.atan2(out[ib + 1][0] - out[ib][0], out[ib + 1][1] - out[ib][1]), axis[0], rh, 15);
    }
    if (!lead) ({ ib, lead } = leadIn(out, i0, axis[0], ux, uz, 35, lock));
    out = [...out.slice(0, ib + 1), ...lead, ...axis, ...out.slice(i1 + 1)];
    lock = ib + 1 + lead.length + axis.length;
  }
  return out;
}
// (a cut map keeps all three guides in its data for the checks above and in build.js; only its own lines are ridden, zoned and guided)
export const LINES = ACTIVE ? Object.fromEntries(Object.entries(GUIDES).filter(([k]) => ON_LINES.includes(k)).map(([k, v]) => [k, onRails(k, onKickers(k, v.pts.map((p) => [p[0], p[1]])))])) : {};
// the smoothed deck (SMOOTH above): from the end of 2200's axis (10 m past its lip) the guide leaves WallSlider 625 to its right, down the eased slope,
// onto 2090's run-in (on 2090's own heading), by a cubic Hermite in place of the old straight run along the wall
function bend(pts, a, b, ha, hb) {
  const near = (p) => { let bi = 0, bd = Infinity; pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
  const [i0, d0] = near(a), [i1, d1] = near(b);
  if (i1 <= i0 || d0 > 1.5 || d1 > 1.5) return pts;
  const D = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(D), mid = [];
  for (let j = 1; j < n; j++) {
    const t = j / n, h00 = 2 * t ** 3 - 3 * t * t + 1, h10 = t ** 3 - 2 * t * t + t, h01 = -2 * t ** 3 + 3 * t * t, h11 = t ** 3 - t * t;
    mid.push([0, 1].map((k) => h00 * a[k] + h10 * 0.8 * D * (k ? Math.cos(ha) : Math.sin(ha)) + h01 * b[k] + h11 * 1.6 * D * (k ? Math.cos(hb) : Math.sin(hb))));
  }
  return [...pts.slice(0, i0 + 1), ...mid, ...pts.slice(i1)];
}
if (ACTIVE) {
  const k0 = B.KICKERS.find((k) => k.id === 'PETROV-go2200'), k1 = B.KICKERS.find((k) => k.id === 'PETROV-go2090');
  if (k0 && k1) {
    const r0 = k0.rot * DEG, r1 = k1.rot * DEG;
    LINES.petrov = bend(LINES.petrov, [k0.c[0] + Math.sin(r0) * 10, k0.c[1] + Math.cos(r0) * 10], [k1.c[0] - Math.sin(r1) * (k1.L + 8), k1.c[1] - Math.cos(r1) * (k1.L + 8)], r0, r1);
  }
}
// Maple Acres from Jump Takeoff 02 (147) to the volcano (186): the video rides it lip to lip in 9.2 s (VIDEO_CHECK.md, V4 to V5). The volcano's lip
// faces west-north-west (290 degrees), so the rider swings east of it and turns back left onto its axis. The guide leaves 147's axis 10 m past its
// lip and joins the volcano's axis 16 m before its lip, by arcs of 13 m (Dubins' shortest arc-line-arc): 133 m and about 10.5 s for the bots. It
// replaces the 156 m detour east to x 91 (12.5 s, a 110-degree corner at the foot of the run-in) and keeps west of the butter pads 141 and 142 (the
// owner's playtest: "no flow"), which the detour was for.
function volcanoLead(pts) {
  const k0 = B.KICKERS.find((k) => k.id === 'MAPLE-cat147'), k1 = B.KICKERS.find((k) => k.id === 'MAPLE-cat186');
  if (!k0 || !k1) return pts;
  const R = 13, back = 16, r0 = k0.rot * DEG, r1 = k1.rot * DEG;
  const a = [k0.c[0] + Math.sin(r0) * 10, k0.c[1] + Math.cos(r0) * 10], b = [k1.c[0] - Math.sin(r1) * back, k1.c[1] - Math.cos(r1) * back];
  const near = (p) => { let bi = 0, bd = Infinity; pts.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
  const [i0, d0] = near(a), [i1, d1] = near([k1.c[0] + Math.sin(r1) * 10, k1.c[1] + Math.cos(r1) * 10]);
  const lead = arcLineArc(a, r0, b, r1, R);
  if (!lead || i1 <= i0 || d0 > 3 || d1 > 3) return pts;
  const axis = []; for (let t = -back; t <= 10; t += 1) axis.push([k1.c[0] + Math.sin(r1) * t, k1.c[1] + Math.cos(r1) * t]);
  return [...pts.slice(0, i0 + 1), ...lead, ...axis, ...pts.slice(i1 + 1)];
}
if (ACTIVE && LINES.maple) LINES.maple = volcanoLead(LINES.maple);
if (ACTIVE) LINES.main = LINES.maple || LINES.peak; // PLAN 3.4: the no-input default is Maple Acres (the middle difficulty); PEAK PARK's own line

// ---- zones: the hub (inside 60 m), else the line whose path is nearest; OUT beyond 200 m of every path ----
const ZPTS = ACTIVE ? Object.entries(LINES).filter(([k]) => k !== 'main').map(([k, pts]) => [k.toUpperCase(), pts.filter((_, i) => i % 3 === 0)]) : [];
export function zoneNameOf(px, pz) {
  if (Math.hypot(px, pz) < 60) return 'HUB';
  let best = 'OUT', bd = 200 * 200;
  for (const [z, pts] of ZPTS) for (const p of pts) { const d = (p[0] - px) ** 2 + (p[1] - pz) ** 2; if (d < bd) { bd = d; best = z; } }
  return best;
}
export const ZONES = ['HUB', 'PEAK', 'MAPLE', 'PETROV', 'OUT'].map((name) => ({ name, px: [BOUNDS[0], BOUNDS[2]], pz: [BOUNDS[1], BOUNDS[3]], test: (px, pz) => zoneNameOf(px, pz) === name }));
export const ZONE_IDENTITY = ZI;

export const KICKERS = B.KICKERS;
export const RAMPS = [], MOUNDS = [], SPINES = [], QUARTERS = [], BOXES = [], STAIRS = [], BONKS = [], GAPS = [];
export const RAILS = B.RAILS;
// the route guidance (guide.js): the hub sign and arches, the painted lanes, the piste markers and the forest that frames each line
const slopeAt = (px, pz) => { const e = 1.5, gx = (hfAt(px + e, pz) - hfAt(px - e, pz)) / (2 * e), gz = (hfAt(px, pz + e) - hfAt(px, pz - e)) / (2 * e); return Math.atan(Math.hypot(gx, gz)) / DEG; };
// a cut map carries Three Lines' guidance for its lines (tools/threelines/split.mjs), so every tree, rock, flag and arch stands where it stands there
// (the snow worker reads none of it)
export const GUIDANCE = ACTIVE && IN_TILE_WORKER ? { HUB_SIGN: null, EXIT_ARCHES: [], PAINT: [], ROUTE_FLAGS: [], FOREST: [], ROCKS: [], MAPLES: [], KICK_FEEDS: [], FINISH_ARCHES: [] } : ACTIVE && GUIDANCE_BAKED ? GUIDANCE_BAKED : ACTIVE ? makeGuidance({ trail: trailOn(), LINES, KICKERS: B.KICKERS, RAILS: B.RAILS, ROOFS: B.ROOFS, LIFT_GATES: SPEC_GATES, BOUNDS, slopeAt, hAt: hfAt }) : { HUB_SIGN: null, EXIT_ARCHES: [], PAINT: [], ROUTE_FLAGS: [], FOREST: [], ROCKS: [], MAPLES: [], KICK_FEEDS: [], FINISH_ARCHES: [] };
// the hub sign's two posts and each exit arch's two posts: solid (a rider who rides into one stops, as at a lift pylon)
export const OBSTACLES = SC ? SC.posts.slice() : [];
if (ACTIVE) {
  const post = (id, name, x, z) => { const y = hfAt(x, z); OBSTACLES.push({ id, name, x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12, y0: y - 0.5, y1: y + 5.4 }); };
  const S0 = GUIDANCE.HUB_SIGN, n = S0 ? S0.slots || S0.panels.length : 0, half = S0 ? (n * S0.w) / 2 + 0.3 : 0, rx = S0 ? Math.cos(S0.heading) : 0, rz = S0 ? -Math.sin(S0.heading) : 0; // (rx, rz): to the rider's right; (slots: a cut map's sign keeps Three Lines' width)
  if (S0) for (const s of [-1, 1]) post(`TL-SIGN-${s}`, 'Hub sign post', S0.c[0] + rx * half * s, S0.c[1] + rz * half * s);
  for (const a of GUIDANCE.EXIT_ARCHES) { const ax = Math.cos(a.heading), az = -Math.sin(a.heading); for (const s of [-1, 1]) post(`TL-ARCH-${a.line}-${s}`, `${a.name} arch post`, a.c[0] + ax * a.span / 2 * s, a.c[1] + az * a.span / 2 * s); }
}
export const TAG_SPOTS = [], GRAFFITI = [], LINE_TAGS = [], SCENERY_BOXES = [], SCENERY_CABLES = [], PAINT_LINES = [], STAIR_PROPS = [];
export const PAINT_PATHS = GUIDANCE.PAINT;
export const GARDEN_DECK = null, GARDEN_LAP_GATE = {}, TOW_RELEASE_AIM = [0, 0], TOWS = [], HOOP = null;
export const PIPE = { id: 'GP', px0: 0, px1: 0, pz0: 0, pz1: 0 };
export const SCENERY = { containerWalls: [], carWalls: [], gateContainers: [], towerCranes: [], floodlights: [] };
export const OBJECTS = [], SPOT_IDS = [];
export const LANE_WINDOW = [-1e9, 1e9];
export const SPLIT_SIGNS = [];
export const FEATURE_ROCKS = [], FEATURE_BANDS = [], CRAGS = [], FEATURE_CARDS = [], ROCK_BANDS = [], TALL_TREES = [], TREES = [];
export const FOREST = GUIDANCE.FOREST, ROCKS = GUIDANCE.ROCKS;
export const POLES = [], GATES = [], FENCES = [], SCENERY_MESHES = [];
export const LIFT = null;
export const PROPS = B.PROPS, MARKERS = B.MARKERS, STAMP_LINES = B.STAMP_LINES, FLAGS = B.FLAGS, DECALS = B.DECALS;
export const MANIFEST = B.MANIFEST;

// ---- free ride: a run ends at its line's finish arch, and the lift gate past it brings the rider back to the hub (PLAN 4.2) ----
// the finish arch over each line 24 m before its gate (guide.js FINISH_ARCHES): riding through it ends the run and shows the run card
export const FINISH = { id: 'FIN', name: 'none', pz: 1e9, px0: 0, px1: 0, height: 0, zone: null, noArch: true, zones: GUIDANCE.FINISH_ARCHES.map((a) => ({ x: a.c[0], z: a.c[1], r: a.span / 2 + 1, line: a.line })) };
// Petrov starts from rest (PLAN 2.3: the pack's simulation from rest at the rim, 1.6 m above and 17 m before the first kicker's lip; the engine's spawn
// speed, 9.3 m/s real, sent the rider off 2077 at 10.4 against the pack's 5.6). Peak Park and Maple Acres keep the engine's spawn speed
const START_SPEED = { petrov: 0 };
const sp = (s) => ({ label: s.label, line: s.line, x: s.x, z: s.z, heading: +rotOf(s.heading_deg).toFixed(4) * DEG, y: hfAt(s.x, s.z), ...(s.line in START_SPEED && s.label !== 'Hub' ? { speed: START_SPEED[s.line] } : {}) });
export const SPAWNS = ACTIVE ? SPEC_SPAWNS.map(sp).map((s) => (s.label === 'Hub' ? { ...s, x: START.px, z: START.pz, heading: START.heading, y: hfAt(START.px, START.pz) } : s)) : [];
// Peak Park's gate sits on the guide's last left turn, just past a roll: a rider who runs a metre or two wide of the turn passed 8.4 to 9.6 m from it
// and rode on past the line's end into a bowl until the stuck guard respawned them (5 of 48 bot runs). Its catch is 12 m
const GATE_R = { peak: 12 };
// the rail reach pass: Peak's Tanker 04 Extra long (1) go5724 stands on the deck inside that 12 m catch, so every rider who got near it was lifted. The
// gate spares a rider within 2.5 m of the tanker's line or of its 10 m run-in (the deck, the feeder below); off to the side the gate catches as before
const GATE_SPARE = { peak: [{ rail: 'PEAK-go5724', side: 2.5, ext: 10 }] };
export const LIFT_GATES = ACTIVE ? SPEC_GATES.map((g) => ({ id: g.id, name: g.name, line: g.line, at: g.at, r: GATE_R[g.line] ?? g.r, to: { x: START.px, z: START.pz, heading: START.heading }, ...(GATE_SPARE[g.line] ? { spare: GATE_SPARE[g.line].map((sp) => ({ ...sp, pts: B.RAILS.find((q) => q.id === sp.rail)?.pts })) } : {}) })) : [];
export const LIFT_LINES = [];
export const TREE_ROWS = new Float64Array(0);

export const START_PAD = { id: 'S0', name: 'Hub', px0: -6, px1: 6, pz0: -6, pz1: 6 };
export const CHECKPOINTS = [];
export const RESPAWNS = ACTIVE ? makeRespawns(
  Object.fromEntries(Object.entries(LINES).filter(([k]) => k !== 'main')),
  [...B.KICKERS.map((k) => k.c), ...B.RAILS.map((r) => [(r.pts[0][0] + r.pts[r.pts.length - 1][0]) / 2, (r.pts[0][1] + r.pts[r.pts.length - 1][1]) / 2])],
  B.KICKERS,
  SPAWNS.map((s) => [s.x, s.z, s.heading]),
) : [];
export const GARDEN_RESPAWNS = RESPAWNS;
export { mapToWorld, worldToMap };
