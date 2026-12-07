// The glacier PLAY LAYER: assists on top of the faithful map, as data. Read by the shared systems as `PARAMS.play` (sim/rider.js, sim/predict.js); map 1 has none.
// Nothing here moves, resizes or alters a feature or the terrain, and no collision code is glacier-specific: these are the engine's own assist mechanisms
// (hop-on, line magnets, the air rail lock and magnet, the edge guide) given wider windows on this map. GLACIER.PLAY_ASSIST (env JJ_GLACIER_PLAY=0) turns it off.
import { GLACIER } from './adapt.js';
import { NATURAL } from './data/natural.real.js';
import { STAMPS } from './data/stamps.real.js';
const DEG = Math.PI / 180;

/** The playable region (tools/glacier/play-region.mjs, MARGIN 60 m): every feature, run line (A to E, fall, sbx, V), gate pole and the lift stations, plus 60 m. Outside it is
 *  dead space (no feature within 60 m, on no route; 30% of the band). Keys are (pz, left px, right px), linear between. The band of LIMIT_KEYS (the faithful bounds) is untouched. */
export const REGION = {
  pz: [-130, -70, -10, 50, 110, 170, 230, 290, 350, 410, 470, 530, 590, 615.3, 650, 710, 770, 830, 890, 950, 1010, 1070, 1130, 1190, 1250, 1310, 1370, 1430, 1490, 1550, 1610, 1660.6, 1670, 1730, 1740],
  // S1 (backcountry flow): the left edge opens for pz 710 to 1190 to the south shelf and bowl of line V (tools/glacier/play-region.mjs with line V as an input, then its cliff guard: no edge point within 15 m of
  // ground over 45 degrees facing away from the park, bearing 140..230). JJ_GLACIER_BC=0 keeps the first values (-443 from pz 590 to 830, then -428, -417, -361, -343).
  left: GLACIER.BACKCOUNTRY
    ? [-182, -182, -182, -182, -280, -293, -304, -309, -343, -348, -365, -365, -443, -443, -443, -437, -437, -452, -492, -512, -512, -503, -491, -654, -654, -654, -740, -740, -740, -740, -740, -740, -708, -501, -466]
    : [-182, -182, -182, -182, -280, -293, -304, -309, -343, -348, -365, -365, -443, -443, -443, -443, -443, -443, -443, -428, -417, -361, -343, -654, -654, -654, -740, -740, -740, -740, -740, -740, -708, -501, -466],
  right: [70, 70, 70, 70, 70, 241, 297, 328, 340, 340, 340, 340, 340, 340, 340, 340, 333, 307, 298, 298, 298, 298, 262, 262, 270, 270, 273, 273, 273, 273, 273, 273, 273, 63, 63],
};
/** The region's edge at pz (linear between keys): [left, right]. */
export function regionAt(z, out = [0, 0]) {
  const k = REGION.pz, n = k.length;
  if (z <= k[0]) { out[0] = REGION.left[0]; out[1] = REGION.right[0]; return out; }
  if (z >= k[n - 1]) { out[0] = REGION.left[n - 1]; out[1] = REGION.right[n - 1]; return out; }
  let i = 0;
  while (i + 2 < n && z > k[i + 1]) i++;
  const t = (z - k[i]) / (k[i + 1] - k[i]);
  out[0] = REGION.left[i] + (REGION.left[i + 1] - REGION.left[i]) * t; out[1] = REGION.right[i] + (REGION.right[i + 1] - REGION.right[i]) * t;
  return out;
}
/** The boundary as fence data: { id, posts: [[px, pz]...] (every `step` m along the edge), signs: [[px, pz, yaw]...] (a NO RUN board every `signEvery` m, facing the playable side) }. */
export function regionFences(step = 4.5, signEvery = 150) {
  const out = [];
  for (const side of ['left', 'right']) {
    const posts = [], signs = [], k = REGION.pz, v = REGION[side];
    let acc = 0, next = signEvery / 2;
    for (let i = 0; i + 1 < k.length; i++) {
      const dx = v[i + 1] - v[i], dz = k[i + 1] - k[i], len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / step));
      for (let j = (i ? 1 : 0); j <= n; j++) {
        const t = j / n, x = v[i] + dx * t, z = k[i] + dz * t;
        posts.push([+x.toFixed(2), +z.toFixed(2)]);
        const arc = acc + len * t;
        if (arc >= next) { next += signEvery; const inward = side === 'left' ? 1 : -1; signs.push([+x.toFixed(2), +z.toFixed(2), Math.atan2(inward * dz, -inward * dx)]); }
      }
      acc += len;
    }
    out.push({ id: `PLAY-FENCE-${side}`, posts, signs });
  }
  // the top and the bottom close the polygon
  for (const [id, i] of [['top', 0], ['bottom', REGION.pz.length - 1]]) {
    const z = REGION.pz[i], x0 = REGION.left[i], x1 = REGION.right[i], n = Math.max(1, Math.ceil((x1 - x0) / step)), posts = [];
    for (let j = 0; j <= n; j++) posts.push([+(x0 + (x1 - x0) * j / n).toFixed(2), z]);
    out.push({ id: `PLAY-FENCE-${id}`, posts, signs: [] });
  }
  return out;
}

/** D20: the START. The lift top station is at the map origin (0, 0; ground 0.1 m) on a shelf under the summit; the ridge above it rises to a crest 30 m higher at (-30, -115) (the
 *  ground's own height, nothing built or moved). The rider spawns on the crest, facing down the fall line, and the START ROW (a gate line across the ridge, drawn by render/props/glacier.js
 *  startGate) spans from the right shoulder (-100) to the left (+20): every line is reachable from any x on it by steering. `respawns`: the two shoulders and the lift-top shelf,
 *  facing the line starts; the nearest to a crashed rider is used (rider.respawn), so a rider who falls on the right comes back on the right. No feature or terrain is changed. */
export const START = {
  px: -30, pz: -112, heading: 0, // the spawn: centred on the row, on the crest
  row: { pz: -100, px0: -100, px1: 20 },
  respawns: [[-95, -101, -0.35], [-5, -96, 0.4]],
};

/** Rails that run across the slope (their axis 60 degrees or more from the fall line, or entered against it): the rider meets them from the side, so hop and lock accept travel up to 100 degrees from the rail. */
const CROSS = ['MR24', 'XR3', 'LR39', 'LR33', 'LR16', 'LR5', 'LR45', 'LR1', 'MR25', 'LR44', 'LR28'];

export const PLAY = {
  /** Ground hop-on (rider.autoHopOn). Engine: first point only, 5 m or 0.4 s, side 1.5 m, angle 25 degrees. */
  hop: {
    bothEnds: true, // the far end of a free span is an entry too (the rail is then ridden the other way)
    range: 8, time: 0.6, // m, or this many seconds of travel when that is further
    side: 3.0, angle: 40 * DEG,
    tapHops: true, // a tap with a rail ahead is the hop onto it (the engine's `pop` on the ground is a 0.3 m hop that reaches no rail)
    kickerClaim: 25 * DEG, // a rider lined up with a kicker's run is not taken by a rail off its line
    looseK: 1.5, // a tap widens range and side by this much again
  },
  /** Ground line magnet toward a rail's entry (rider.magnet). Engine: 22 degree cone, any heading. */
  magnet: { bothEnds: true, railCone: 34 * DEG, railAlign: 55 * DEG, kickCone: 40 * DEG }, // kickCone: a turned kicker's run pulls a rider whose entry lies within this of the heading (engine 22 degrees)
  /** Air rail lock (predict.railLock). Engine: side 0.5, 0.4 above, 0.25 below, 50 degrees; the rail a hop aims at: side 0.8, 0.7 below. */
  railLock: { side: 0.8, above: 0.55, below: 0.4, angle: 60 * DEG, targetSide: 1.4, targetBelow: 1.0 },
  /** Air magnet toward the rail the landing nearly meets (rider.airMagnet). Engine: 1.6 m, 5 m/s2. */
  airMagnet: { range: 3.0, accel: 9 },
  /** Aim in the air (rider.airAim): a rider whose heading line meets a rail entry within range m ahead and side m across, and who arrives within above / below of its line, aims at it. */
  airAim: { bothEnds: true, late: true, range: 10, side: 2.0, above: 0.6, below: 1.0, angle: 55 * DEG },
  /** Entry choice (sim/entryChoice.js): of every rail or take-off that could take the rider, the best fit wins, not the nearest (hop-on, ground magnet, air aim, air lock). Lower score wins. */
  choose: {
    wSide: 1, wAng: 1.5, wAhead: 0.03, wClimb: 0.15, climbFree: 0.5, steerShift: 1.5, // hop-on / aim / magnet: m of lateral, m per rad of heading error, m per m ahead, m per m climbed above climbFree; steer x steerShift m shifts the line meant
    look: 8, waitMargin: 0.4, // hop-on: entries up to 8 m beyond the reach are weighed; a better fit by 0.4 or more is waited for (not on a tap)
    commitSide: 1.2, commitAhead: 0.4, // air lock: a rider on its way to the rail it aimed at (within targetSide + 1.2 m of it, it is more than 0.4 m ahead) is not taken by another rail on the way
    mAng: 0.3, mAhead: 0.01, mKick: 0.3, // ground magnet: m per rad of heading error and per m ahead (the lateral offset leads, as the engine's tournament does)
    wAimDy: 0.4, // air aim: m per m of height error at the entry
    lockSide: 1, lockAng: 1.0, lockDy: 0.6, lockTarget: 0.8, // air lock: of the rails inside the window, the best fit
    endExclude: 2.0, // s the rail just left (by its end) stays excluded when transfer is on
    transfer: true, // the hop off a rail's end may lock a neighbouring rail (rail to rail); the engine hops off with no rails at all
  },
  /** S2c (backcountry flow): the capture rule. The rail whose line the predicted path passes closest to takes the rider; a rider who is well off keeps the snow. `miss` is the plan distance from the path
   *  (read `PLAY.predict.horizon` s ahead, at most `maxLen` m) to the rail's first `railLen` m from the entry (sim/approachPredict.js pathMiss), at decision time.
   *   auto   a rail is taken with no input only if the path passes within this (pipes and walls: plus `pipe`, their body half-width). Was the hop window's 3.0 m side reach.
   *   tap    the reach with a tap.
   *   never  beyond this nothing locks by any mechanism (hop, magnet-then-hop, air aim, air lock): 3.0 m with no input, 4.5 m with a tap.
   *   angle  travel to rail direction: no input, tap (cross rails keep their own 100 degrees in `features`).
   *   tie    two candidates whose misses differ by less than this: the steering side decides (choose.steerShift), then the smaller heading error, then the nearer ahead.
   *   magnetMiss  the ground magnet steers toward a rail entry only while the path already passes within this (it was any entry inside a 34 degree cone).
   *   transfer    rail to rail on a pop in the end zone: the next rail's entry within `dist` m of the exit and the arc miss within `miss` after the pop's aim.
   *  `auto` 1.5 m is the owner's rule; if the clean-line aim rate fell under 70 percent it would be raised in 0.25 m steps to 2.0 m (BUILD_NOTES S2 records what was measured). */
  capture: !GLACIER.CAPTURE ? null : { auto: 1.5, tap: 2.5, never: 3.0, neverTap: 4.5, angle: 40 * DEG, angleTap: 55 * DEG, tie: 0.3, magnetMiss: 3.0, pipe: 0.5, transfer: { dist: 14, miss: 1.5, none: 1.0 } },
  /** D19, predictive and smooth capture (sim/approachPredict.js; GLACIER.PLAY_PREDICT, env JJ_GLACIER_PREDICT=0 turns this layer off alone). While a rider closes on a rail or take-off its path
   *  (a line on the ground, the ballistic arc in the air) is read `horizon` s ahead (at most `maxLen` m on the ground); the candidate the path passes closest to wins, the D18 score is the tie-break
   *  (`wFit`), a switch needs a better score by `hyst` (no flicker). The capture is eased: the magnet's steering rate is `turnRate` (a player turns 2.4 rad/s at full steer), ramped in over `ramp` s;
   *  the lock blends onto the rail over `blend` s (smooth-step in position, heading and speed: no pop). */
  predict: {
    horizon: 0.9, maxLen: 15, railLen: 5, // s and m of path read; m of rail read from the entry
    wMiss: 0.5, free: 0.15, wTime: 0, wDy: 0.4, wFit: 1, // score: m per m of miss beyond `free`, per s to the closest approach, per m of height error there, the D18 fit score (m)
    hyst: 0.6, // a switch of the chosen entry needs a score better by this
    turnRate: 0.85, ramp: 0.25, // rad/s, s
    blend: 0.16, // s
  },
  /** The soft guide at the region's edge (rider.edgeAssist): the heading eases back inside from `range` m before the edge, to full steer at it, as at the hard edges. The fence
   *  (regionFences, drawn by render/props/glacier.js) stands on the same line. Nothing is solid and nothing is removed. */
  region: { range: 18, REGION },
  regionAt, // (the same edges, for the guide)
  fences: regionFences(4.5, 150).map((f) => ({ ...f, H: 1.5 })),
  /** S4 (backcountry flow): the natural hits of the real terrain (data/natural.real.js, tools/glacier/natural-hits.mjs) and the faster snow away from every placed feature. Null when JJ_GLACIER_BC=0.
   *   list    the hits ({ id, kind, size, rot, lip }). ahead / back: m along the heading a lip counts as ahead of a tap (6) and as just passed (10, for the glue and the take-off's name); ang: travel to `rot`; ext: a lip line counts this many m beyond each end (the thinned lips have gaps).
   *   up      the natural pop's upward speed by size (the kickers' perfect pop, config LAUNCH.PERFECT_POP_UP); no speed is added.
   *   launch  the launch law off a natural hit: lip angle cap and design speed instead of LAUNCH.FLAT_LIP 25 and FLAT_V 16 (the knee is at LAUNCH.KNEE x v).
   *   drag    the snow's drag factor where no placed feature is within `clear` m (RIDE.DRAG x this: a rider settles higher; SPEED_MAX is unchanged). */
  natural: GLACIER.BACKCOUNTRY && GLACIER.NATURAL ? { list: GLACIER.BC_STAMPS && GLACIER.PLAY_ASSIST ? [...NATURAL, ...STAMPS.flatMap((s) => s.hits)] : NATURAL, ahead: 6, near: 3, back: 10, ext: 3.5, ang: 65 * DEG, up: { S: 3.6, M: 4.4, L: 5.4 }, launch: { lip: 32, v: 22 }, drag: 0.6, clear: 30 } : null,
  /** S6: the run-in governor (rider.accel) on the Glacier: it pushes a slow rider up to a kicker's design speed (RIDE.GOV 1.5 per s from 25 m before the foot) but does not brake a rider who arrives faster, up to `cap` x the design speed;
   *  above that it eases down to the cap. `brake: true` is the engine's own (pull both ways). JJ_GLACIER_GOV=0 turns the change off (A/B). */
  gov: GLACIER.GOV ? { brake: false, cap: 1.35 } : null,
  /** Per-feature overrides, by feature id: { hop: { side, angle, range }, lock: { side, above, below }, magnet: { cone, align } }. */
  features: {
    UR6: { hop: { range: 16 } },
    ...Object.fromEntries(CROSS.map((id) => [id, { hop: { angle: 100 * DEG }, lock: { angle: 100 * DEG } }])),
  },
};
