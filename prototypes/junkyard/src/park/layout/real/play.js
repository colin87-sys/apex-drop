// The shared play-layer assists (hop-on, line magnet, air lock / magnet / aim, entry choice, predictive capture) as data, read as `PARAMS.play` by sim/rider.js, sim/predict.js and
// sim/approachPredict.js. Glacier uses them as they stand (glacier/play.js); indy540 tunes the windows (indy540/play.js). No feature is moved or resized by any of it.
const DEG = Math.PI / 180;

export const ASSIST = {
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
  airAim: { bothEnds: true, range: 10, side: 2.0, above: 0.6, below: 1.0, angle: 55 * DEG },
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
};
