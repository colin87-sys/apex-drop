// Junkyard Jam: every tuning constant from the build plan (docs-plan/PLAN.md). Units are metres, seconds and
// radians unless a name says otherwise. Park geometry lives in src/park/layout.js; nothing else defines numbers.
// No three.js here: the simulation and the Node tests import this file.

const DEG = Math.PI / 180;
export const KMH = 1 / 3.6; // multiply km/h by this to get m/s

export const SIM = {
  DT: 1 / 120, // fixed simulation step
  MAX_STEPS_PER_FRAME: 12, // never spiral: drop time beyond this (0.1 s)
  // Feel pass G1 (fun-research/FEEL_PASS_PLAN.md, route C, "the world clock"): the game runs the simulation at this
  // share of real time, so gravity 15 (sim) is 10 m/s^2 for the player and every jump lands where it did with 22%
  // more hang time: real s = sim s / WORLD_RATE, real m/s = sim m/s x WORLD_RATE, real m/s^2 = sim x WORLD_RATE^2.
  // Every number in this file, the layouts, the tests and the tools is in SIM units unless it is wrapped in simTime(),
  // simSpeed() or simAccel(). 1 switches the clock off (today's game).
  // Landing pass (owner: "way too floaty"): 12.5 real m/s^2, not 10. The air is 9.5% longer than before the feel pass
  // (was 22%); every jump still lands where it did (the clock only changes time). Shredders' 10 would be sqrt(10 / 15).
  // Speed pass (coin, 10 Dec, "I'm just going way too fast ... I don't have enough time to turn, to slow down"; picked "Make Shredders' pace
  // default"): the snow runs at Shredders' own pace, gravity 10 (sqrt(10 / 15)), 10.6% slower than the 12.5 above. The air keeps its own clock
  // (AIR_G), so air timing is unchanged; where every jump lands is unchanged. ?pace=game gives back 12.5 for a side by side
  WORLD_RATE: Math.sqrt(10 / 15),
  // Feel pass 9 Dec (owner: "still a bit floaty", "raise the gravity"): the air has its own clock. While the rider is off the snow the world runs at AIR_RATE,
  // so the air's gravity reads AIR_G real m/s^2 (15: the simulation's own, 1.5 x Shredders' 10) and every air is 8.7% shorter, while the speed on the snow,
  // where the jumps land and how high they go are untouched (only time changes). The rate eases in over AIR_IN real s after the take-off and back over
  // AIR_OUT after the landing, so a hop over a crease does not pulse. With it on, the old hang-time slow-down at the top of a big air (FEEL.HANG_SLOW)
  // is off. AIR_G 12.5 (the snow's own clock) switches the pass off; ?airg=N sets it for a side by side on the phone.
  // Movement port (coin, 11 Dec, shown the Shredders parity table: "fix them"): Shredders' own 10 (JumpGravity -10, parity row G10a). The air now runs
  // on the snow's clock (the air's own clock is off: airClockOn() false); ?airg=15 gives back the 9 Dec value for a side by side
  AIR_G: 10,
  AIR_IN: 0.2,
  AIR_OUT: 0.25,
};
/** The world clock's rate for a rider `k` of the way into the air's clock (0 on the snow, 1 in the air). */
export const worldRate = (k) => { const a = Math.sqrt(SIM.AIR_G / 15), e = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); return SIM.WORLD_RATE + (a - SIM.WORLD_RATE) * e; };
/** Is the air's own clock on (AIR_G differs from the snow's)? */
export const airClockOn = () => Math.abs(Math.sqrt(SIM.AIR_G / 15) - SIM.WORLD_RATE) > 1e-6;
/** Sim seconds to the seconds the player lives through. */
export const realTime = (t) => t / SIM.WORLD_RATE;
/** Sim m/s (or km/h) to what the player sees. */
export const realSpeed = (v) => v * SIM.WORLD_RATE;
/** A duration the player should feel (real seconds) as sim seconds. */
export const simTime = (t) => t * SIM.WORLD_RATE;
/** A real speed (m/s, or a rate such as degrees a second) as sim units. */
export const simSpeed = (v) => v / SIM.WORLD_RATE;
/** A real acceleration as sim units. */
export const simAccel = (a) => a / (SIM.WORLD_RATE * SIM.WORLD_RATE);
// Speed pass (11 Dec): the trick timings and rates below (TIERS, REGRAB_GAP, TRICK) play in the AIR, which runs on its own clock (AIR_G).
// They were tuned, and coin is happy with them, when the snow ran at 12.5, so they convert at that rate: slowing the snow to Shredders'
// pace leaves every spin, flip and grab exactly as fast as before. (simTime and friends above follow the snow's clock: rails, the HUD.)
// (movement port, 11 Dec: AIR_G is Shredders' 10, so the air runs on the snow clock; the trick values are Shredders' real seconds, so they follow it)
const AIR_TUNED = Math.sqrt(SIM.AIR_G / 15);
export const trickTime = (t) => t * AIR_TUNED, trickSpeed = (v) => v / AIR_TUNED, trickAccel = (a) => a / (AIR_TUNED * AIR_TUNED);

// ---- RIDE ----
// controls plan v3 (speed check, crouch zone): a flick down on the snow is a SLASH that scrubs speed, and keeping the
// thumb down keeps the skid going. `ds/dt -= K (s - floor)` while it lasts, so it needs no cooldown and never stops
// the rider. Near a jump any thumb-down is the pop crouch, never a manual, a butter or a slash.
export const CHECK = {
  ON: true, // false: the slash is only the look (today)
  T: 0.4, // s a flick's check lasts (it removes about 45% of the speed above the floor)
  K: 1.5, // 1/s, the skid's rate
  FLOOR: 12, // m/s (43 km/h): a check never takes the rider under it
  HOLD_MAX: 1.2, // s the longest a kept thumb extends one skid
  GOV_OFF: 3, // s after a check in which a run-in governor pushes only up to GOV_SHARE of its speed
  GOV_SHARE: 0.75, // a checked rider can arrive at a governed lip at 75% of its built-for speed
  // coin (10 Dec, "I can't speed check or slow down ... it's too fast"): a map may give the check its own floor and a cap on how hard it bites
  // (PARAMS.check { floor, aMax }, sim units). Shredders' brake (PhysicsBrake, stick held back) has no floor: it slows the rider to a crawl, held
  // as long as the stick is. Peak Park and Maple & Petrov use it; null here keeps the other maps as they were
  A_MAX: null, // m/s^2: the most the check takes off (null: no cap, K alone)
};
export const CROUCH = {
  ON: true, // false: the crouch exists on a kicker's own ramp only (today)
  AHEAD: 1.2, // s of travel: a kicker (or a locking wall) this close ahead makes any thumb-down the crouch
  // coin (7 Dec): a swipe down kept is the crouch anywhere on the snow (no tail manual there any more): it tucks
  // (less air drag, a small push) and charges the pop, and lifting the thumb pops with that charge. A box or a pad's
  // top keeps the tail press; rails keep theirs. false: the crouch only near a kicker, as before
  ANYWHERE: true,
  TUCK_DRAG: 0.7, // the tuck's air drag share (terminal speed x 1.2: 18 m/s on 12 degrees becomes 21.5)
  TUCK_ACCEL: 1.0, // m/s^2 the tuck adds (it gains a little even on the flat)
  GOV_CAP: 1.12, // in a kicker's run-in governor a tuck may run up to 1.12 x its design speed (coin: the crouch must build speed on the maps, whose run-ins are mostly governed)
  RELEASE_POP: true, // lifting the thumb off a crouch of SET.RELEASE_DUCK s or more pops (a shorter one does not)
  // Make duck and pop never miss (plan, 8 Dec): once the rider is drawn crouching, the crouch ends in a pop when the
  // thumb leaves it. Each rule has its switch (all on; ?pop=old turns them off for a side by side on the phone)
  TOUCH_TIME: true, // B: the shortest crouch whose lift pops is judged in touch time (the lift's own ms), not in simulation steps
  RELEASE_MS: 60, // ms of crouch (touch time) a lift needs to pop (a shorter graze still does nothing); the charge scales from zero, so a quick duck is a small pop
  LATCH: true, // C: a crouch ends quietly only by a slow slide back to within JIB.PRESS_RELEASE_PX of its start; a fast roll back up stays latched, so the lift after it pops
  SLOW_RETURN_MS: 150, // ms a thumb must have been without a fast stroke up before it re-enters that zone for the return to count as slow
  STROKE_UP: true, // D: a quick stroke up out of a crouch pops at once (no crossing the anchor, no 96 px), and the held thumb cannot brake for BRAKE_GRACE ms after
  STROKE_UP_PX: 24, // px of stroke up, inside GESTURE.FLICK_MS, that pops out of a crouch
  BRAKE_GRACE: 300, // ms after a crouch ends before a thumb held up may start the swipe-up brake
  ANY_THUMB: true, // E: the crouch comes from whichever finger strokes down (one crouch at a time: the first owns it), and a finger kept down from the air is reset at touchdown
  NO_RIDE_HOLD: true, // E: a finger on the snow never turns into a 'hold' (it blocked the next duck and made a stroke down the SLASH)
  CANCEL_LIFT: true, // F: the system taking the touch (pointercancel, lost capture) off a crouched finger is the lift: it pops
  SECTORS: true, // G (the earlier duck-and-hop thread's finding): on plain snow, out of no crouch, a stroke up counts to SNOW_UP_DEG off vertical, down to SNOW_DOWN_DEG (32 made a low steering thumb a duck), left or right to +-25 (a thumb aiming straight drifts 14 degrees)
  BUFFER: true, // A: a lift read in the air is kept: the late pop after an unpopped lip, else a pop on touchdown within BUFFER_S
  BUFFER_S: 0.15, // s a lift in the air is kept for the touchdown
  // review pass (8 Dec): the rest of the earlier duck-and-hop thread's measured fixes, each with its switch (?pop=old turns
  // them off too). tools/hop-check.mjs, n=400: hops that pop 78% -> 91%, ducks 73% -> 89%, held brakes 56% -> 83%,
  // steering with no false action 93.6% -> 99.1%. Left out: a 22 px slow-drag duck and a short dab as a tap (each gave
  // under 1 point and the 22 px one made a low steering thumb duck)
  RIDE_HOLD_OFF: true, // H: on the snow a kept thumb never becomes a 'hold' (only a SLASH or a butter kept down does). The hold blocked the swipe-up brake and the next duck
  GATE_RECHECK: true, // I: a gated stroke up or down is re-judged for speed while it carries on (not only at its first 34 px)
  KICK_UP_UNGATED: true, // I: on a kicker's run a stroke up is never gated (the swipe-up brake is off there)
  LIFT_POP_MS: 250, // I: a stroke up the gate dropped that lifts within this many ms (before the brake has held BRAKE_ON_MS) pops
  BRAKE_ON_MS: 120,
  SHORT_PX: 24, // J: on the snow a straight stroke up or down qualifies at this many px (0: GESTURE.FLICK_PX)
  GUARD_VERT: true, // K: a stroke that is mostly vertical (20 px and 1.5 x its sideways travel) is not held back by the steering guard
  SNOW_UP_DEG: 32, // G: degrees off vertical a stroke up on plain snow still counts as up (36 turned a diagonal pop on a kicker's approach into a straight one)
  SNOW_DOWN_DEG: 28, // G: and a stroke down as down (the PR had 26; 32 failed snow-steer-low-thumb)
  KICK_SIDE_WIDE: true, // M: on a kicker's run left and right widen to KICK_SIDE_DEG: a steering sway that rose a little was read as an up-diagonal, which pops there (12% of steering-only runs on a kicker's run-in popped)
  KICK_SIDE_DEG: 30, // M: degrees off horizontal that still count as left or right there
  KICK_DOWN_DEG: 26, // M: and down to this many degrees off vertical (the duck)
  REARM_TURN: 50, // L: degrees: on the snow a thumb that turns this far re-arms at once (0: off)
  UP_BRAKE: true, // coin (7 Dec): a swipe up kept up is the speed SLASH, held as long as the thumb stays (no nose manual on the snow); a quick flick up still pops
  // coin (10 Dec, "if I try to speed check, it doesn't register ... it just makes me fly over"): measured on Peak Park (tools/brake-land.mjs), a swipe up
  // kept up after a landing braked 0 times in 80 when the stroke took 150 ms (every one popped: a fast stroke up was a flick, and with a kicker within
  // 1.2 s ahead any stroke up was), and about half the time at 250 to 350 ms. UP_HOLD: on the snow, away from a kicker's own run and a wall, a stroke
  // up is never a pop until the thumb lifts: lifted at once it pops (the flick and the tap pop as before, at the lift), kept down it is the brake.
  // Only for UP_HOLD_MS after a touchdown, where a brake is what the thumb means: elsewhere a quick flick up kept down still pops (tools/hop-check.mjs:
  // with the rule everywhere, 72% of those hops became brakes). A stroke up of UP_CONFIRM_PX in GESTURE.FLICK_MS still pops without waiting.
  // ?brake=old turns it off
  UP_HOLD: true,
  UP_HOLD_MS: 1200,
  UP_CONFIRM_PX: 140,
};

export const RIDE = {
  // park v2 speed rule (PLAN-v2 section 6), outside the Scrap Garden:
  //   ds/dt = G sin(slope) - F - D s^2 - SCRUB |steer| s + KUP max(0, FLOOR - s) + GOV (v - s) in a run-in
  SPAWN_SPEED: 11, // m/s at a spawn or respawn outside the Garden (40 km/h, corrections section 2i)
  // m/s the rider is pushed back up to (plan 11; corrections C45 9; was CRUISE 12, which also pulled speed down).
  // Step 4: 12 with KUP 1.5, the most the speed table allows, toward the main line's 150 s (V2-CHANGES step 4)
  FLOOR: 12,
  KUP: 1.5, // per s, upward only (plan 0.9; was RELAX 0.9 both ways)
  FRICTION: 0.5, // m/s^2
  DRAG: 0.0042, // per m: settles at 18 m/s on 12 degrees, 26 on 24, 31 on 30
  SCRUB: 0.04, // per m: carving at full steer costs SCRUB * s m/s^2
  GOV: 1.5, // per s: the run-in governor eases toward a kicker's design speed v (both ways, ramps under GOV_TALL_H)
  GOV_TALL: 3.0, // per s on ramps GOV_TALL_H m and taller (corrections C46)
  GOV_TALL_H: 6, // and on ramps taller than this the governor only pushes (one-sided, never brakes)
  GOV_SIDE: 2, // m either side of the kicker's width
  GOV_BEFORE: 25, // m before the ramp foot (a kicker may carry its own `govBefore`: LSK1 0, from the foot)
  FLOW_FLOOR_ADD: 2, // in FLOW the floor rises by this (the rider's `boost`)
  FLOW_DRAG_MUL: 0.85, // and drag falls by 15%
  // F x FRICTION (powder 1.5 m/s^2), D x DRAG. Powder D 3 (plan 2): the plan's "85 km/h down to 40 in 50 m" needs it
  SURFACES: { groomed: { F: 1, D: 1 }, powder: { F: 3, D: 2 }, fast: { F: 1, D: 0.35 } },
  // inside the Scrap Garden (px -66 to 66, pz 1620 to 1829) today's rule, exactly:
  //   ds/dt = (CRUISE + boost - s) * RELAX + SLOPE_ACCEL * sin(slope)
  CRUISE: 12,
  RELAX: 0.9,
  SPEED_MIN: 6,
  SPEED_MAX: 38, // 137 km/h (corrections C47; plan 36, was 26)
  SPEED_FLOOR_KMH: 22, // no rule may drop speed below this
  SLOPE_ACCEL: 9,
  SLOW_PUSH_SPEED: 4, // a rider under this for SLOW_PUSH_TIME (not stuck) is pushed along the nearest line
  SLOW_PUSH_TIME: 2.5,
  SLOW_PUSH: 3, // m/s^2, until back at the floor
  FALL_TURN: 0.6, // the heading drifts to the fall line at FALL_TURN * SLOPE_ACCEL * sin(side slope) / s rad/s (not in the Garden)
  GUIDE_RATE: 0.35, // rad/s: with the finger still and no magnet, ease toward the nearest line
  GUIDE_STEER_MAX: 0.15,
  GUIDE_RANGE: 25, // m: lines further than this do not guide
  GUIDE_AHEAD: 1.2, // s: the point on the line this far ahead
  TURN_RATE: 2.4, // rad/s at steer 1
  TURN_SPEED_REF: 12, // turn rate * clamp(REF / s, MIN, MAX)
  TURN_SCALE_MIN: 0.35, // was 0.6: at 30 m/s the old floor gave a turn the camera could not follow
  TURN_SCALE_MAX: 1.3,
  STEER_FOLLOW: 10, // steer follows the finger at this rate per second
  LEAN_MAX: 32 * DEG, // r.lean: the tracks, the spray and the sound (the figure's roll is CARVE's, src/render/carveLean.js)
  MAGNET_RATE: 0.7, // rad/s
  MAGNET_STEER_MAX: 0.15,
  MAGNET_RANGE: 28, // m, or MAGNET_TIME seconds of travel when that is further
  MAGNET_TIME: 2.0,
  MAGNET_CONE: 22 * DEG, // plan 14; tuned so an idle rider finds K6 after K4 (see README)
  ALT_MAGNET_SIDE: 1.5, // m: dense park, an alternative feature pulls only a rider this far across from its edge or closer
  EDGE_ASSIST_RANGE: 6,
  GLUE_TIME: 0.22,
  GLUE_HEIGHT: 0.35,
  LEAVE_GROUND_GAP: 0.001, // was 0.02: the rider now flies off any roll-over that falls away faster than gravity
  // Ground hug (the "small bumps launch me" pass): on plain snow (no kicker, feature, quarter, terrain roller or natural
  // hit under the rider, on a map in MAPS) the board stays on the snow over a roll-over whose flight would
  // never rise more than GAP m above the snow, as Shredders' legs soak up about 1 m (PhysicsSettings MaxLegStretch 1,
  // the ground hold in RidePhysics.FixedUpdate / PhysicsCalculator.LimitTargetVelocityY). A real drop, a lip with
  // upward speed or a crest that falls away fast still flies, and so does a ledge (the snow more than STEP m below this
  // step's flight: a step down, not a roll). ON false: today's glue rule only.
  HUG: { ON: true, GAP: 1.0, STEP: 0.1, MAPS: ['glacier'] }, // the Glacier only: the Yard, 540 Indy and Frozen Wood keep today's glue
  POP_UP: 3.0,
  POP_ZONE_LEN: 3.0, // last metres of every kicker, or POP_ZONE_TIME seconds at the kicker's design speed v
  POP_ZONE_TIME: 0.30,
  PERFECT_POP_UP: 4.2,
  PERFECT_POP_SPEED: 1.05,
  // fun pass 1c: outside the Scrap Garden a PERFECT POP off a kicker pops higher and carries more speed (a plain
  // pop near the lip stays POP_UP and no gain)
  PERFECT_POP_UP_MOUNTAIN: 5.4,
  PERFECT_POP_SPEED_MOUNTAIN: 1.1,
  BOX_LOOKAHEAD: 0.35, // s
  BOX_HOP_MIN: 0.45,
  BOX_HOP_MAX: 1.8,
  WALL_TURN_TIME: 0.15,
  WALL_SPEED_MUL: 0.85,
  STUCK_SPEED: 2,
  STUCK_TIME: 1,
  RESPAWN_WIPE: 0.25,
  SNOW_SLOPE_MAX: 60 * DEG, // park v2 step 4: steeper snow than 40 degrees (the cornice, the Last Send's lip) is still a slope
  LIFT_WIPE: 0.6, // park v2 step 4: the lift is a white wipe back to the summit (the Skip Line is step 9)
};

// ---- Pump (fun pass 1b): rhythmic left-right drags over rollers, berms and landing transitions ----
// A stroke is the steer crossing to the other side past STEER. A stroke GAP[0] to GAP[1] s after the last one, on a
// transition (the slope along the travel changing by CURVE rad within LOOK m either side, or within LAND s of a
// landing), is "in time": ACCEL m/s^2 for PULSE s (about 0.7 m/s at 20 m/s, minus the carve's scrub). Never above
// MAX_SPEED. With no steering there are no strokes, so no-input speeds (the speed table) are unchanged.
export const PUMP = {
  STEER: 0.45,
  GAP: [0.22, 0.95],
  CURVE: 0.05,
  LOOK: 2.5,
  LAND: 0.7,
  ACCEL: 3.2,
  PULSE: 0.28,
  MAX_SPEED: 26,
};

// ---- Boost (fun pass 1d): tricks and grabs fill the meter; a double tap spends a full one on a burst ----
export const BOOST = {
  PER_TRICK: 0.2, // a spin, flip, cork or rodeo landed (any grade)
  PER_SHIFTY: 0.04,
  PER_GRAB: 0.08, // a grab, plus PER_GRAB_S a second held
  PER_GRAB_S: 0.2,
  PER_RAIL: 0.08, // a rail, ledge or pipe ridden to its end or popped off
  PER_PERFECT_POP: 0.1,
  PERFECT_LAND: 0.1, // a PERFECT landing with tricks
  COST: 1, // a burst needs (and spends) a full meter
  TIME: 2, // s
  FLOOR_ADD: 8, // m/s on top of the floor (12 + 8: 72 km/h)
  KUP: 4, // per s, toward that floor during the burst (RIDE.KUP is 1.5)
  KICK: 3, // m/s added at once on the snow
  REACH: 1.1, // a takeoff during the burst (or a burst in the air) leaves with 10% more ground speed
  DOUBLE_TAP_MS: 320, // two taps within this: the second is the burst, not a pop or a shifty
};

// ---- Trick chain (fun pass 1d): each flick trick raises the chain a step; every trick scores x the chain ----
// The chain is kept across airs: CLEAN and PERFECT landings keep it, a SKETCHY one drops it one step, and it clears
// when the line banks. At most PER_AIR flick tricks in one air (a further flick is a flourish).
export const CHAIN = { STEP: 0.5, MAX_STEPS: 4, PER_AIR: 3 };

// ---- Lines with stakes (fun pass 1e) ----
// LINK: every feature (a kicker or quarter takeoff, a rail, a named gap) within WINDOW s of the last one raises the
// LINE multiplier a STEP (to MAX); switching lane while linked adds SWITCH steps; WINDOW s with no feature drops a step.
// Controls fix: WINDOW is the line's LINE_OPEN + LINE_FADE (5 s, unchanged), and the LINE bar fades over its last FADE s
// FABLE-REVIEW 3.5: a box top ridden BOX_RIDE s, and a take-off off a terrain roller with TERRAIN_AIR s of air or
// more, are features too
export const LINK = { WINDOW: 5, FADE: 1, STEP: 0.25, MAX: 3, SWITCH: 2, BOX_RIDE: 0.5, TERRAIN_AIR: 0.5 };
// The lanes' stakes (lane themes plan, FABLE-LANE-THEMES-PLAN.md 3.3, stage L1): each lane pays double for its own
// verb, and a stake multiplies only its own family (src/sim/score.js stakeOf()). The yard's old x1.5 on every trick
// is gone (owner decision 2, src/park/layout/themes.js STAKE_DECISIONS).
//   yard   FLOW:   wall x2 (wall rides, WALL CARVE, LIP SLASH), wallAir x1.5 (tricks off a quarter, bank, spine or a
//                  quarter-shaped launch), speed: points a second above SPEED_FROM m/s (x speed / SPEED_FROM) while a
//                  line is open, and the boost meter fills x fill
//   main   AIR:    gap x2 (named gaps), air x1.25 (flips, spins and grabs landed from an air of AIR_MIN s or more)
//   courts STREET: rail x2 (grinds, and spins on and off a rail), ground x1.5 (presses, butters, manuals)
// Starting values: stage L5 balances them (each lane's showcase points in its own lane within 15% of the mean).
export const LANE_STAKES = {
  yard: { theme: 'FLOW', wall: 2, wallAir: 1.5, speed: 300, fill: 1.5 },
  main: { theme: 'AIR', gap: 2, air: 1.25 },
  courts: { theme: 'STREET', rail: 2, ground: 1.5 },
  SPEED_FROM: 18, // m/s (65 km/h)
  AIR_MIN: 1.2, // s: the main line's `air` stake pays on tricks landed from an air this long (ONE BIG ONE's bar)
};
// The finish card's medal: the run's points
// (controls fix, the 5 s combo window: the autopilot on main scores 120k with no gestures and 1.31M with its showcase
// tricks, was 112k and 541k with the 2 s window; the thresholds are unchanged, see V2-CHANGES "Controls fix")
// Lane themes L1/L2, re-measured with stage 3 merged (`node tools/lane-stakes.mjs`): no input main 217k, yard 100k,
// courts 115k (no medal); showcase main 2.73M (1.44 x GOLD), yard 2.41M (1.27), courts 2.87M (1.51), all inside the
// 1.2 to 1.6 rule, so the stage 3 thresholds stand
// (trick depth stage 3, the plan's re-measure rule: keep them while the main lane's showcase is 1.2 to 1.6 x GOLD,
// else scale all three. `node tools/medals.mjs`: the showcase had already drifted to 2.34M with the take-off tiers
// and stomps, and is 2.46M with rail stances and style; no input 253k. Scaled x1.9: showcase 1.29 x GOLD on main,
// 1.41 on the Yard, 1.28 on the Courts, and no input no medal again)
// Air plan S2, re-measured (`node tools/medals.mjs`) with the AIR entry, the plain STOMP, banking at zones and the
// softer repeats: showcase main 3.20M (1.68 x the old GOLD, outside the rule), so all three scale x1.074: showcase
// 1.57 x GOLD on main, 1.34 on the Yard, 1.61 on the Courts. The plan's checks hold: "pops and stomps" BRONZE on all
// three lanes (599k, 574k, 505k), "one trick an air" SILVER or better (main 2.10M GOLD, yard 1.04M, courts 1.20M);
// no input no medal (331k, 245k, 214k). A larger scale (x1.12 and up) drops the Yard's "one trick an air" below SILVER
// Target layer (TARGET_LAYER_PLAN.md v2: the Yard's 8 gold arcs removed, the hidden target and gap guides added),
// re-measured on the feel pass (`node tools/medals.mjs`): showcase main 2.93M (1.44 x GOLD), yard 2.53M (1.24), courts
// 2.98M (1.46), inside the 1.2 to 1.6 rule; "pops and stomps" BRONZE on all three; "one trick an air" GOLD, SILVER,
// SILVER; no input no medal (334k, 259k, 214k). The thresholds stand
export const MEDALS = [['GOLD', 2040000], ['SILVER', 1020000], ['BRONZE', 408000]];

// ---- Spray tags on the lines (fun pass 1f) ----
// A line tag sprays when the rider passes within BOX_X m across and BOX_Z m along of its trigger (and within BOX_Y m
// of its height) doing a trick: a flick trick or grab in the air, or on a rail. The panel stands PANEL_OFF m to the
// side, PANEL_SCALE times a Garden tag's size. Each tag scores POINTS; all five of a lane in one run score SET.
export const TAGS = { BOX_X: 4, BOX_Z: 5, BOX_Y: 5, PANEL_OFF: 4.5, PANEL_SCALE: 1.5, POINTS: 400, SET: 5000, GLOW_HZ: 1.6 };

// ---- Snow shapes (fidelity pass) ----
// Mountain kickers have crisp, nearly vertical sides as in the video: they fall away over KICKER_SIDE_FALL m
// (the Scrap Garden's keep the layout's GROUND.SHAPE_SIDE_FALL, 1.5 m, which its tests were tuned on)
export const SHAPES = { KICKER_SIDE_FALL: 0.6 };

// ---- Prop fidelity (render/props/mainline.js) ----
export const FIDELITY = {
  PANEL: 3, // m: cast concrete panels between the form-work seams
  PANEL_TONE: 0.07, // each panel's tone varies by up to this (plus or minus)
  FOOT_DARK: 0.18, // darker toward the foot of a wall, over its lowest 1.2 m
  PIECE_MIN_LEN: 7, // m: a concrete face this long carries a graffiti piece (a decal), shorter ones paint blocks
  PIECE_H: 2.4, // m: a piece's height
  SPIRAL_W: 3.4, // m: The Spiral's stair width (the rail on its outside edge)
  SPIRAL_TREAD: 0.9, // m along the rail per step
  SPLASH_FLOOR: 0.75, // the splash pad's tiled floor, as a share of the Sump's radius
  POOL_AT: [150, 640], // the Courts' pool centre (scenery beyond the courts)
  POOL_SIZE: [14, 10],
  SLIDE_H: 6, // m: the slide tower's deck
};

// ---- AIR ----
export const AIR = {
  // 15 in sim units = 10 real (m/s^2), see SIM.WORLD_RATE
  GRAVITY: 15,
  // The landing assist (src/sim/landAssist.js, the landing pass): an air off a kicker that would fly past the end of its
  // landing slope trims its horizontal speed toward the one that lands MARGIN m (at most MARGIN_SHARE of the slope)
  // short of that end, easing with time constant TAU (sim s), never by more than MAX_CUT of the take-off's horizontal
  // speed. The landing slope: from the end of the kicker's shape, snow falling FALL degrees or more and at least KEEP
  // of the steepest fall met (falls capped at CAP: a terrace's step is a wall), LEN m or longer, within SEARCH m, read
  // every STEP m; a dip under BRIDGE m does not end it. TOL m past the aim is left alone, and so is a touchdown past
  // the slope on snow still falling FLAT degrees or more (a run-out landing: only a flat, an uphill or a feature is an
  // overshoot). ON false: no assist (the feel pass).
  ASSIST: { ON: true, FLAT: 5, LEN: 3, FALL: 12, KEEP: 0.45, CAP: 35, SEARCH: 70, STEP: 0.5, BRIDGE: 2, MARGIN: 4, MARGIN_SHARE: 0.25, TOL: 0.5, TAU: 0.25, MAX_CUT: 0.4 },
  GAP_CARRY_PAST: 1.5, // step 12: a PERFECT POP off K1 or K4 clears the box by this far past its far side
  GAP_CARRY_ABOVE: 0.6, // and this high above its top there
  GAP_CARRY_MAX_GAIN: 4, // m/s: at most this much extra ground speed
  PREDICT_EVERY: 0.25,
  PREDICT_DT: 1 / 60,
  PREDICT_MAX: 6, // s (was 4): the Last Send is 3.8 s
  STEER_ACCEL: 4,
  RAIL_MAGNET: 5,
  RAIL_MAGNET_RANGE: 1.6,
  RAIL_LOCK_SIDE: 0.5,
  RAIL_LOCK_ABOVE: 0.4,
  RAIL_LOCK_BELOW: 0.25, // a lock also catches a rider up to this far under the riding line (one step's fall)
  RAIL_LOCK_ANGLE: 50 * DEG, // travel within this of the rail, either way
  RAIL_TARGET_SIDE: 0.8, // wider lock window for the rail a hop-on or gap pop aims at
  RAIL_TARGET_BELOW: 0.7,
  HOOP_MAGNET: 2,
  QP_TRIGGER: 0.4, // fraction of the quarter's height (or a face steeper than QP_STEEP) that launches the rider
  QP_STEEP: 0.8, // rise over run
  QP_LAND_TURN: 40 * DEG, // landing back in a quarter turns the travel this far toward the centre to ride out
  AUTO_LEVEL: 0.15,
  LAND_SNAP: 0.12,
  SLOPPY_COST: 0.25, // speed *= 1 - SLOPPY_COST * e, on a SKETCHY landing only (feel pass L1)
  PERFECT_E: 0.08,
  PERFECT_EARLY: 0.1,
  PERFECT_SPEED: 1.05,
  CLEAN_E: 0.5, // feel pass L1: CLEAN up to 45 degrees off straight (Shredders' straightAngleThreshold 45; was 0.35, 31.5 deg)
  // feel pass S1: a landing that is neither cased nor SKETCHY gives back the speed of the take-off (the launch law's
  // upward share is not lost); false: the landing keeps only the air's horizontal speed (before the pass)
  LAND_KEEP: true,
  QP_MIN_UP: 5,
  QP_RETURN: 1.2,
  STEP_UP: 0.6, // a box edge met in the air this far above the feet is stepped up onto (not in the plan)
};

// ---- PIPE: contour walls (FABLE-REVIEW 2a) ----
// A quarter or bank with `contour` (every mountain one; the Scrap Garden's Q1 and Q2 keep the launch) is ridden in
// cross-section with energy: the rider follows the wall up until its speed up the wall runs out (a carve) or it
// reaches the lip. At the lip under AIR_MIN m/s it rolls over and back (a lip slash); otherwise it leaves the lip and
// comes back down REENTRY m inside it. On the pipe floor with the finger still the heading eases toward ASSIST_ANGLE to
// the wall ahead. Speeds in m/s, rates in rad/s.
// Pipe plan P1 (v2-pipe2/FABLE-PIPE-CONTROLS-PLAN.md 2.2, 2.3): crossing a locking wall's foot at LOCK_MIN or more,
// the wall locks on: speed along it is turned into speed up it (energy kept, never under VA_KEEP along) and an auto
// pump adds up to AUTO_PUMP, so the rider reaches the lip at LIP_ARRIVE (a lip slash with no input). A pop made
// on the way up (or PRE_BUFFER s before the foot on the floor, or LATE_POP s after the lip) is kept for the lip;
// there the pop law sets the speed up: plain max(ws + POP_ADD, POP_MIN), perfect (made in the drawn band, the last
// PERFECT_ARC m or PERFECT_TIME s) max(ws + PERFECT_ADD, PERFECT_MIN), at most max(POP_CAP, ws). The minimums
// scale by sqrt(H / 6) on lower walls.
export const PIPE = {
  FRICTION: 0.45, // m/s^2 along the wall's profile (review: start at 0.8; 0.45 with the 11.3 degree floor)
  CARVE: 0.8, // rad/s per unit of steer: turns the speed between along the pipe and up the wall
  AIR_MIN: 3,
  BERM_TAU: 0.12, // s: a berm's lip (q.berm) takes the speed up its face over this, with no launch
  BERM_EXIT: 35 * DEG, // the most a berm sets the rider back down across its axis (no mirror throw across the gully)
  LOCK: true, // the lock-on (tests turn it off to ride a wall on its energy alone)
  LOCK_MIN: 20 * DEG, // entry angle (from the wall's axis) that locks a wall
  LOCK_MIN_H: 3, // m: quarters this high or more lock (banks never)
  LOCK_RATE: 1.6, // rad/s: how fast the lock turns speed along the wall into speed up it
  LOCK_RELEASE: 0.5, // steer away from the wall past this for LOCK_RELEASE_T s releases the lock (a carve)
  LOCK_RELEASE_T: 0.15,
  LIP_ARRIVE: 2.5, // m/s up the wall at the lip on a locked wall (under AIR_MIN: no input is a lip slash)
  VA_KEEP: 6, // m/s: the lock never takes the speed along the wall under this
  AUTO_PUMP: 2.0, // m/s at most, once a wall, to a locked rider still short of the lip
  AUTO_PUMP_ACC: 5, // m/s^2
  POP_ADD: 2.5,
  POP_MIN: 7.0,
  PERFECT_ADD: 3.5,
  PERFECT_MIN: 8.5,
  CHARGE_ADD: 2.0, // m/s at full charge (stage P2)
  POP_CAP: 10.5,
  POP_H: 6, // m: the wall height the minimums are for
  PERFECT_ARC: 1.6, // m of profile under the lip
  PERFECT_TIME: 0.30, // s before the lip
  PRE_BUFFER: 0.5, // s of travel before a locking wall's foot: a pop there is kept for the lip
  LATE_POP: 0.12, // s after leaving the lip unpopped: a tap still pops
  // pipe plan P5 (2.5): the exit. A pipe wall entered at EXIT_ANGLE or more with the finger steering (a steer of
  // ASSIST_STEER or more in the last EXIT_STEER_T s) and popped at EXIT_MIN_UP or more leaves over the lip: the launch
  // is tilted EXIT_TILT outward, started EXIT_CLEAR m over the deck. Landed outside: the gap OVER THE WALL
  EXIT_ANGLE: 68 * DEG,
  EXIT_TILT: 35 * DEG,
  EXIT_MIN_UP: 6,
  EXIT_OUT_MIN: 5.5, // m/s outward at least: a slow exit still clears the 4 m deck (the pop pays for it)
  EXIT_STEER_T: 0.5,
  EXIT_CLEAR: 0.05,
  // pipe plan P4 (2.6, 2.7): the push-off, the wall hop, the handplant and the lip stall. A flick away from the wall
  // (or straight down: a cutback) is kept PUSH_KEEP s and fires once the rider is PUSH_AT of the wall's height up,
  // or in the perfect band, or at the top of a carve; a plain pop kept on a wall not topped fires at the carve's top
  // as a WALL HOP when that is HOP_AT or more. Both leave the wall solved to come down on it PUSH_AIR s later, PUSH_DROP
  // of the height lower, between PUSH_LAND_LO and PUSH_LAND_HI of it.
  PUSH_AT: 0.6,
  PUSH_KEEP: 0.8,
  HOP_AT: 0.6,
  PUSH_AIR: 0.95,
  HOP_AIR: 0.85,
  PUSH_DROP: 0.3,
  PUSH_LAND_LO: 0.55,
  PUSH_LAND_HI: 0.75,
  PUSH_OFF: 150, // points: PUSH-OFF (family wall), LIP SLASH and SLASH (a cutback at the lip or lower), WALL HOP
  CUT_LIP: 100,
  CUT_LOW: 50,
  WALL_HOP: 75,
  // the duck kept through a lip under PLANT_WS m/s: a HANDPLANT at a lip PLANT_ANGLE or steeper, else a LIP STALL
  // (a press up kept: the nose), up to PLANT_T s while the thumb stays down; then back down at PLANT_OUT m/s or more
  PLANT_WS: 6,
  PLANT_ANGLE: 60 * Math.PI / 180,
  PLANT_T: 1.0,
  PLANT_OUT: 3,
  HANDPLANT: 500,
  HANDPLANT_PER_S: 400,
  LIP_STALL: 250,
  LIP_STALL_PER_S: 300,
  // pipe plan P6 (2.9): PIPE AIR, AIR_PER_M points a metre over the lip from AIR_FROM m, at most AIR_MAX; the wall
  // chain: every pipe entry +CHAIN_STEP a wall in a run of walls (an air, a push-off, a hop, a plant or a lip slash
  // within CHAIN_GAP s of the last), to +CHAIN_STEP x (CHAIN_WALLS - 1) at the CHAIN_WALLS-th
  AIR_PER_M: 80,
  AIR_FROM: 1,
  AIR_MAX: 400,
  CHAIN_STEP: 0.1,
  CHAIN_WALLS: 6,
  CHAIN_GAP: 5,
  OVER_THE_WALL: 600,
  REENTRY: 0.3, // m inside the lip
  ASSIST_ANGLE: 54 * DEG, // (review: 48; 54 feeds the walls enough on the 11.3 degree floor)
  ASSIST_STEER: 0.15, // the assist acts with the finger under this
  VA_MAX: 12, // (pipe plan P1: 13.5 before the pop law) m/s along a half pipe's wall (the lane's speed rule; above it the speed eases back): with
  // ASSIST_ANGLE it sets the floor speed (64 to 72 km/h) and keeps the airs 0.5 to 2 m over the lip, wall after wall
  VA_RELAX: 3, // per s: how fast the speed along the wall eases back to VA_MAX
  LINK_TOP: 0.6, // a carve that tops out above this share of the wall's height scores and links
  PUMP_UP: 1.0, // one pump a wall: a steer stroke on the lower half of the transition
  ROLL_IN_LOOK: 14, // m: the assist runs this far above a roll-in wall (toward it, so the pipe's first hit is that wall)
  TAPER_EXIT: 0.3, // where the wall's end taper leaves less than this share of its height, the rider leaves the wall
};

// ---- GRIND ----
export const GRIND = {
  SAMPLE: 0.5,
  SPEED_MIN: 8,
  SPEED_MAX: 26, // was 20: rails below the big jumps are entered faster
  SLOPE_ACCEL: 6,
  FRICTION: 0.3, // or the rail's own `friction`, or STREET_FRICTION
  // street rails (PLAN-v2: 1.5). Corrections C49: a 14 m rail at 12 m/s costs about 8 km/h and a 26 m rail about
  // 16 km/h on the flat (0.6 km/h a metre); 1.9 does that, and a rail down a 18 to 22 degree stair still holds speed
  STREET_FRICTION: 1.9,
  KEEP: true, // feel pass S2: a clean leave of a park rail (not a street rail) gives back the speed at the lock; false: off
  WALL_LOCK_SIDE: 0.9, // a wall ride catches an airborne rider this far to the side (PLAN-v2 section 6, GRIND)
  HOP_ON_RANGE: 5, // m, or HOP_ON_TIME seconds of travel when that is further
  HOP_ON_TIME: 0.4,
  HOP_ON_ANGLE: 25 * DEG,
  HOP_ON_SIDE: 1.5,
  HOP_ON_BETWEEN: 1.0, // step 12: rails on both sides whose distances differ by less than this: the rider is riding between them
  POP_ZONE_TIME: 0.35,
  PERFECT_POP_UP: 5.0,
  PERFECT_POP_SPEED: 1.08,
  EARLY_POP_UP: 3.6,
  END_HOP_UP: 2.5,
  TOW_SPEED: 26,
  TOW_GRAB_RANGE: 3,
  TOW_ACCEL: 20,
  TOW_RELEASE_SPEED: 16,
  TOW_SWING: 2.5,
  TOW_SWING_RATE: 3, // m/s sideways while swinging on the tow
  // park v2: the release aim is per park (layout TOW_RELEASE_AIM) and the berm guide is gone with the berm
  STYLE_LEAN: 0.35, // steer past this on a rail: boardslide (left) or lipslide (right)
  EXCLUDE_TIME: 0.3, // the rail just left cannot be locked again for this long
  GAP_AIM_MAX: 30 * DEG, // a pop toward a gap's next rail turns the launch at most this far toward it
  END_HOP_AWAY: 14 * DEG, // a no-input hop off a gap's first rail turns this far away from the next rail
  HOP_ON_TARGET_S: 0.6, // the auto hop-on aims at this far along the rail
  HOP_ON_MIN_UP: 1.5,
  RIDE_INTO_SIDE: 0.7, // riding along under a low rail this close to its line hops onto it (not in the plan)
};

// ---- Trick depth (FABLE-TRICK-DEPTH-PLAN section 2.10). Stage 0: read by the recogniser's opt-in paths
// (createRecognizer's `mode`), src/sim/jib.js and src/sim/style.js only; the rider does not use any of it yet.
export const JIB = {
  // -- the recogniser: presses (pressDir) and stance drags
  PRESS_UP_PX: 34, // drag up this far for a nose press (GESTURE.PRESS_PX 30 stays for down)
  PRESS_DWELL_MS: 120, // a press starts once the finger has been past its distance this long
  PRESS_DWELL_MS_KICKER: 60, // animation plan A1: on a kicker's run (the duck) it starts this soon
  PRESS_RELEASE_PX: 18, // and ends once it is back inside this (and moving slower than GESTURE.FLICK_REARM_SPEED,
  //                        so a flick up out of a tail press still carries the press it came from)
  // the diagonal assist (rails only): with the finger already a lean to the side (LEAN_IN), a press needs only this,
  // and with a press on, a lean needs only LEAN_IN_DIAG, so the diagonal stances are as wide as the straight ones
  PRESS_DIAG_PX: 18,
  PRESS_DIAG_RELEASE_PX: 12,
  // -- a flick on a rail (mode() === 'GRIND'): the speed gate, then the confirm gate that keeps a slow stance drag
  // from popping the rider off (the plan's main risk). Tune here: a higher FLICK_PX_RAIL or a lower
  // FLICK_FAST_MS_RAIL makes stance drags safer and flicks harder
  FLICK_PX_RAIL: 40, // px of travel ...
  FLICK_MS_RAIL: 110, // ... inside this many ms qualifies a stroke (0.36 px/ms; on the snow 34 in 150, 0.23)
  FLICK_GATE: true, // false: the plan's speed gate alone (any qualifying stroke fires)
  FLICK_FAST_MS_RAIL: 85, // a stroke that makes FLICK_PX_RAIL inside this fires at once (0.47 px/ms: a real flick,
  //                          kept down or not; a minimum-jerk 57 px stance drag over 220 ms peaks at 37 px in 85 ms)
  FLICK_CONFIRM_PX: 96, // a slower qualifying stroke fires only if the finger lifts or carries on this far from
  FLICK_CONFIRM_MS: 90, // where the stroke began within this many ms; a finger that stops short is a stance drag
  //                       (96 px: past the whole stance pad, so crossing it from corner to corner is not a flick)
  // on the snow (mode() === 'RIDE') the same confirm gate guards up and down flicks against nose and tail presses
  // (FLICK_FAST_MS_SNOW for the snow's own FLICK_PX); side flicks stay ungated (butters keep the finger down)
  FLICK_FAST_MS_SNOW: 80,
  // -- the 8-way grab pick: diagonals only past GRAB_DIAG_PX from the hold point
  GRAB_DIAG_PX: 28,
  GRAB_DIAG_SECTOR: 40, // degrees, each diagonal; the straight ones get 50
  GRAB_DRAG: false, // coin: corner taps only. true: a held finger's drag also picks the grab (control review C2) and its labels show
  GRAB_ROW_SPLIT: 0.55, // control review C2: a second finger above this fraction of the screen height is the front hand
  GRAB_HYST: 8, // degrees of hysteresis at a sector border, and px (half of it) at GRAB_DIAG_PX
  // -- rail stances
  LEAN_IN: 0.35, // = GRIND.STYLE_LEAN
  LEAN_OUT: 0.25,
  LEAN_IN_DIAG: 0.17, // (18 - 6) / 70: the lean with a press on (the diagonal assist)
  LEAN_OUT_DIAG: 0.1,
  SETTLE: 0.12, // s a wanted stance must stay wanted before it takes
  LOCK_GRACE: 0.12, // s after a lock in which the wanted stance takes at once
  COUNT_AFTER: 0.25, // s a stance must be held to count
  STANCE_W: { '5050': 1.0, boardslide: 1.2, lipslide: 1.2, nosepress: 1.3, tailpress: 1.3, noseslide: 1.5, tailslide: 1.5, noseblunt: 1.7, bluntslide: 1.7, sw5050: 1.0, swnosepress: 1.3, swtailpress: 1.3 },
  FULL_TIME: 1.5, // s a stance other than 50-50 scores in full, then
  HALF_TIME: 1.5, // s at half, then nothing
  SWITCH_UP_TIME: simTime(0.36), // (was 0.22: Shredders' pivot takes 0.36 s, coin's pick)
  SWITCH_UP_MIN_LEFT: 0.25, // s of rail: under this a switch-up is a pop off with a 180
  SWITCH_UP_COUNTED: 2,
  RAIL_MUL_STEP: 0.25,
  RAIL_MUL_STEPS: 3,
  // -- spin on and out
  PREWIND: 0.50, // s a side flick before a pop, hop-on or wall lip starts its trick at the take-off (A2: was 0.30)
  PREWIND_REFUSE: 0.5, // s past PREWIND in which a flick that was dropped gets the refusal tick at the take-off
  PREWIND_QUIET: 0.6, // s with no other flick before it, and no fast stroke of the same finger (steering, pumping)
  QUIET_SPEED: 0.3, // px/ms: a stroke this fast counts as busy for PREWIND_QUIET
  HOP_SPIN_AIR: 0.38,
  ON_OUT_MUL: 1.25,
  QUARTER: 75,
  PRETZEL: 150,
  // -- air plan A1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 1.4): a slide down on plain snow is a tail press
  DOWN_FLICK_PRESS: true, // a flick down on the snow starts a tail press at once (no dwell), not a SLASH
  SLASH_STEER: 0.5, // ... unless the finger is steering past this: then it is a slash turn
  PRESS_QUICK: true, // a down-flick press lifted before PRESS_MIN still scores as PRESS_MIN
  PRESS_STEER_GUARD: true, // a dwell press cannot start while the finger is steering:
  GUARD_VX: 0.2, //  px/ms of sideways finger speed, or
  GUARD_STEER: 0.3, //  this much change of steer ...
  GUARD_MS: 250, //  ... in the last this many ms
  GUARD_PUSH_PX: 12, // after the guard held a press back, a fresh push this far the press's way starts it
  // -- ground presses, manuals, butters
  PRESS_TURN: 0.7,
  PRESS_DRAG: 0, // m/s^2, only above PRESS_DRAG_ABOVE (plan 0.6; off in stage 2: a duck held into a kicker's run
  //              must keep the tuned launch. The phone pass can turn it on)
  PRESS_DRAG_ABOVE: 13, // m/s (RIDE.FLOOR + 1)
  PRESS_MIN: 0.25, // s: a press shorter than this with no spin scores nothing
  PRESS_SCORE_MAX: 3,
  BUTTER_RATE: 560 * (Math.PI / 180),
  BUTTER_MAX_HALVES: 3,
  BUTTER_MAX_HALVES_FLAT: 4,
  BUTTER_HALF: 120,
  PRESS_PER_S: 200,
  NOSE_MUL: 1.2,
  FLAT_SLOPE: 4 * (Math.PI / 180),
  FLAT_MUL: 1.25,
  // -- the line (decision 2 and the ground refresh limit)
  MANUAL_FREEZE: 2.5, // s, once between features
  GROUND_REFRESH_MAX: 2,
  // -- charged pop (decision 3)
  CHARGE_FROM: 0.15,
  CHARGE_FULL: 0.60,
  CHARGE_GAIN: 0.5,
  CHARGE_NAMED: 0.5, // k at or above this names the OLLIE or NOLLIE (and lets a release pop)
  RELEASE_POPS: false, // air plan A1, owner decision 2: lifting off a press ends it quietly (a flick up or a tap pops)
  OLLIE: 80,
  NOLLIE: 120,
  // -- walls
  WALL_BONK_BEFORE: 0.20,
  WALL_TAP_AFTER: 0.25,
  WALL_TAP_UP: 3.2,
  WALL_BONK_UP: 2.5,
  WALL_TAP: 200,
  WALL_BONK: 250,
  BONK_TAP: 0.15,
  BONK_TAPPED: 400,
  REDIRECT_TURN: 40 * (Math.PI / 180),
  REDIRECT_UP: 1.5,
  REDIRECT: 100,
  // -- lip tricks (stage 5)
  STALL_MAX_WS: 6,
  STALL_MAX: 1.0,
  STALL_STEEP: 60 * (Math.PI / 180),
  STALL: 250, STALL_PER_S: 300, PLANT: 500, PLANT_PER_S: 400,
};

// ---- Style bonus (FABLE-TRICK-DEPTH-PLAN section 3.4): marks during a line, paid at the bank
export const STYLE = {
  PER_MARK: 0.05,
  MAX_MARKS: 10,
  GRAB_OVERLAP: 0.25, // s a grab overlaps a rotation for GRABBED
  LOCKED_HOLD: 1.0, // s a stance other than 50-50 before a PERFECT POP off for LOCKED
  LINKED_WITHIN: 0.4, // s from a press's end to a take-off or rail lock for LINKED
  BIG_AIR: 1.2, // s for ONE BIG ONE
  BIG_GRAB_SHARE: 0.6,
  FRESH_ENTRIES: 6,
};

// ---- Take-off set and spin commitment (FABLE-CONTROL-SCHEME-REVIEW sections 4.2, 4.3; stages C0 and C1).
// Every threshold of the take-off and the air commitment lives here. The rotation is set at the lip: a set score
// of 0..3 (thrown from the lip, the approach, the pop) picks a tier, and the tier caps how much rotation the air
// can reach. Once a spin goes one way it cannot reverse: an opposite flick checks it (it ends on the next half turn).
// Rates: POPPED, SET and WOUND keep today's director rates (normal play is never slower than before C0); only a
// LATE take-off turns slower. Tiers differ by their ceiling. With COMMIT false and DEFAULT_TIER 3 the director is
// today's, which tests/set.test.mjs checks.
const SET_DEG = Math.PI / 180;
export const SET = {
  COMMIT: true, // false: no commitment, any flick any way (today)
  // (feel pass G2: the tiers' rates are trick pace, written in real deg/s like TRICK's: simSpeed)
  // name, flick rate cap, hold (tucked) rate, most a hold may push it to (and corks' cap), most half turns, flips
  TIERS: [
    { name: 'LATE', flick: trickSpeed(400 * SET_DEG), hold: trickSpeed(520 * SET_DEG), holdMax: trickSpeed(520 * SET_DEG), halves: 2, flips: 1, cork: false },
    { name: 'POPPED', flick: trickSpeed(640 * SET_DEG), hold: trickSpeed(760 * SET_DEG), holdMax: trickSpeed(880 * SET_DEG), halves: 4, flips: 1, cork: true },
    { name: 'SET', flick: trickSpeed(640 * SET_DEG), hold: trickSpeed(760 * SET_DEG), holdMax: trickSpeed(880 * SET_DEG), halves: 6, flips: 2, cork: true },
    { name: 'WOUND', flick: trickSpeed(640 * SET_DEG), hold: trickSpeed(760 * SET_DEG), holdMax: trickSpeed(880 * SET_DEG), halves: 8, flips: 3, cork: true },
  ],
  DEFAULT_TIER: 2, // a take-off that passes no set (the autopilot, a tow pop, a wall, the tests): SET
  TOUCH_MIN_TIER: 1, // after touching something in the air (a bonk, a rail): POPPED at least, both signs free
  GRACE: 0.35, // s of air in which a flick counts as thrown from the lip (+1) (the floor of the scaled grace below)
  // air plan G1: the grace scales with the air, GRACE = clamp(GRACE_K T, GRACE_MIN, GRACE_MAX), so the trick need not
  // be in the first third of a second
  GRACE_K: 0.3,
  GRACE_MIN: 0.5, // (two-thumb bot test, 9 Dec: was 0.35. A flick that starts just off the lip registers 0.2 to 0.35 s in; at 0.35 a third of them lost the cork, and on a small kicker the flick was then refused as the descent)
  GRACE_MAX: 0.8,
  CHECK_RATE_MIN: trickSpeed(360 * SET_DEG), // a checked spin never turns slower than this to its half turn
  HARDWAY_MUL: 1.25, // a spin against the carve: named HARDWAY, scores this much more
  ALLEY_MUL: 1.25, // pipe plan P2: a wall air's first spin that turns up the pipe first: named ALLEY-OOP, x this
  CAB_NAMES: true, // SW FS spins are named CAB
  // -- the approach (C1): the finger's lean over the last WINDOW s of riding before any take-off
  WINDOW: 0.5,
  WINDOW_MIN: 0.4, // s of riding the window needs before it reads a carve or a flat base
  CARVE_IN: 0.25, // mean lean this far to one side: carved that way
  CARVE_KEEP: 0.6, // and leaning that way (past FLAT_MAX) for this share of the window (a 0.2 s swipe is no carve)
  FLAT_MAX: 0.12, // mean under this ...
  FLAT_PEAK: 0.3, // ... and never past this for FLAT_STROKE s or more: a flat base (powers flips)
  FLAT_STROKE: 0.2, // s (active-reload A2): a shorter stroke past FLAT_PEAK (a buffered flick's swipe) keeps the flat base
  STEER_SCALE: 0.5, // in the set zone (a kicker's run, WINDOW s from the lip) the finger's lean steers at half
  // -- the duck and the swiped pop (C1)
  // (animation plan A1: the charge moves from the frame the duck starts, full at 0.45 s; was 0.15 and 0.6)
  CHARGE_FROM: 0, // s of duck before the charge starts
  CHARGE_FULL: 0.45, // s of duck for a full charge
  CHARGE_POINT: 0.5, // a charge this big is the set's +1 pop point
  RELEASE_DUCK: 0.15, // s of duck before lifting off it pops on a wall (the old charge's start)
  CHARGE_KEEP: 0.45, // s a charge survives after the finger leaves the duck (the flick up out of it lifts it; two-thumb playtest: 0.25 lost the charge of a lift-then-tap at the lip)
  CHARGE_GAIN: 0.9, // outside a kicker's run a full charge pops POP_UP * (1 + this) (animation plan A1: was 0.5)
  // animation plan A1 (owner decision 4): on a kicker's run, and in the gold zone, a full charge pops x (1 + this)
  CHARGE_GAIN_KICKER: 0.08,
  // animation plan A1 (owner decision 5): the top tier (WOUND) needs the duck's charge; without it a take-off from
  // the snow reaches SET at most (false: as before, a PERFECT POP alone can make WOUND)
  TIER_CHARGE_TOP: true,
  DIAG_POP: true, // a flick up-left or up-right on a kicker's run or out of a duck pops and starts that spin
  LAUNCH_AIM: false, // the swipe's angle turning the launch heading (owner decision 1: off)
  LAUNCH_AIM_DEG: 4, // at most, when LAUNCH_AIM is on
};

// ---- The landing ring and the STOMP tap (FABLE-CONTROL-SCHEME-REVIEW section 5; stage L1). The tap only adds: with
// no touch every landing grades exactly as before. A touch going down (or a grab let go) in the last W s before the
// real touchdown, or up to AFTER s after it, is STOMPED; earlier inside ARM = 2 W it is GOOD. Only the first touch
// inside ARM counts. Times in seconds.
export const LANDING = {
  ON: true,
  MIN_AIR: 0.5, // no ring and no stomp under this much air (hops, rail hop-ons)
  W_BASE: 0.12, // W = clamp(W_BASE + W_PER_S * (T - 1), W_MIN, W_MAX) for an air of T s ...
  W_PER_S: 0.025,
  W_MIN: 0.11,
  W_MAX: 0.18,
  FAST_FALL: 14, // ... plus FAST_ADD when the rider comes down faster than this (m/s)
  FAST_ADD: 0.02,
  ARM_K: 3, // ARM = ARM_K * W: the window's early edge (GOOD); a touch inside ARM starts no shifty and no grab
  // (active-reload plan R2, owner decision 10: 2 to 3, the timing bar's pale block)
  AFTER: 0.06, // a touch this soon after the touchdown still STOMPS
  GUARD: 0.15, // for this long after a touchdown a tap does not pop (it is a late landing tap)
  TAP_GUARD: 0.3, // and a tap whose finger went down as a landing touch never pops while it lifts
  STOMP_MUL: 1.25, // on the grade's own multiplier (PERFECT x1.5 becomes x1.875)
  GOOD_MUL: 1.1,
  SAVE: true, // a STOMP saves a SKETCHY landing (CLEAN, chain kept, no speed lost); never a cased one
  REPREDICT: 0.6, // s: in the last this much of an air the touchdown is predicted every step (the timing bar's end)
};

// ---- Air plan G1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 3.3): pop, trick, grab, land; one touch each.
// A tap in the air grabs: the screen quarter picks the grab (grabOf's place table) and it stays on by itself until
// the landing tap, AUTO_LEVEL or a rail lock. A tap near the top of the air is PEAKED.
// Air plan LF1: the landing beat (render side; nothing in the simulation changes). On a landed air of MIN_AIR s or
// more: the stomp sound and haptic at the touchdown, the crouch held by grade, and at STAMP_AT s one stamp with the
// air's points counting up over COUNT_TIME s. A rail lock gets it at RAIL_SCALE ("LOCKED").
export const LANDFX = {
  ON: true,
  MIN_AIR: 0.8,
  STAMP_AT: 0.25, // s after the touchdown
  COUNT_TIME: 0.35,
  STAMP_SHOW: 1.1, // s the stamp stays
  HOLD: { STOMPED: 0.35, PERFECT: 0.2, CLEAN: 0.2, SKETCHY: 0.05 }, // s the crouch holds at full depth (was 0.1 for all)
  RIDEOUT: 0.5, // s to stand up (for LF2's ride-out clips)
  REACH: 0.25, // s before the touchdown the legs reach (for LF2)
  PLUME_STOMP: 1.5, // the plume's puffs on a STOMP
  STOMP_RING: 16, // and a low ring of wide puffs, STOMP_RING_R m out
  STOMP_RING_R: 2,
  SINK_KICK: 1.2, // the camera's sink on a STOMP (in place of the shake)
  HAPTIC: { STOMPED: [25], PERFECT: [10], CLEAN: [10], SKETCHY: [12, 40, 12] }, // ms (navigator.vibrate)
  RAIL_SCALE: 0.6,
  IN_A_ROW: 3, // STOMPED x3: the third STOMP in a row in one line
  // feel pass L2: PERFECT and SKETCHY look different (render only). The speed readout flashes the landing's speed change
  // against the take-off's, "+N km/h" in the skin's accent on a PERFECT (or a STOMP), "-N km/h" in red on a SKETCHY, for
  // FLASH s; nothing on CLEAN. A SKETCHY landing sinks the camera SINK_SKETCHY x deeper
  FLASH: 0.6, FLASH_SKETCHY: '#FF3B30', FLASH_MIN_KMH: 1, SINK_SKETCHY: 1.5,
};

// ---- The timing bar (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 1.5, stage R1): one bar per air at the top centre of
// the HUD, one marker crossing it at a steady pace to reach the touchdown, a lime GRAB block around the top of the air
// and a gold LAND block at the end (the STOMP window W) with a pale GOOD block before it (ARM). Times in s from the
// take-off; lengths in CSS px. The layout is src/sim/timingBar.js (shared by the HUD and the simulation's rules).
export const BAR = {
  MODE: 'full', // 'full': from SHOW to the touchdown with both blocks; 'land': the last LAND_LEAD s, the LAND blocks only
  MIN_AIR: 0.8, // no bar under this much air (the STOMP window still works unseen)
  SHOW_K: 0.22, // the bar appears at clamp(SHOW_K T, SHOW_MIN, SHOW_MAX): the first quarter of an air is clean
  SHOW_MIN: 0.25,
  SHOW_MAX: 0.60,
  LAND_LEAD_K: 0.5, // MODE 'land': the bar shows for clamp(LAND_LEAD_K T, LAND_LEAD_MIN, LAND_LEAD_MAX) s
  LAND_LEAD_MIN: 0.6,
  LAND_LEAD_MAX: 1.2,
  AFTER: 0.06, // the gold block runs this far past the touchdown (= LANDING.AFTER)
  PX_PER_S: 150, // length = clamp(PX_PER_S x the sweep, L_MIN, L_MAX)
  L_MIN: 140,
  L_MAX: 300,
  L_MAX_PORTRAIT: 240,
  MIN_PX: 20.5, // a bright block is never narrower (a long air starts its bar later so the marker is slower)
  GRAB_MIN_T: 1.2, // the GRAB block only on airs of this much or more (as the grab ring's RING_MIN_T was)
  GRAB_LEAD: 0.25, // the GRAB block starts no sooner than this after the bar appears
  GRAB_LAST: 0.55, // the grab cut-off: T - GRAB_LAST (reach 0.20 + shown 0.15 + let go 0.20)
  // (two-thumb bot test, 9 Dec) on a shorter air the cut-off scales: T - clamp(GRAB_LAST_K T, GRAB_LAST_MIN, GRAB_LAST)
  // (grabLastOf). At 0.55 on a 0.73 s air a grab had to land between 0.15 and 0.18 s: one swipe in four got there. The grab
  // shows for less time on a short air, as a quick grab does
  GRAB_LAST_K: 0.35,
  GRAB_LAST_MIN: 0.32, // (= TRICK.AUTO_LEVEL 0.22 + TRICK.GRAB_MIN 0.1: a grab latched by the cut-off is always on long enough to count)
  GRAB_MIN: 0.30, // a GRAB block shorter than this after its clamps is dropped (a tap still grabs, plain)
  GAP: 0.15, // at least this between the GRAB block's end and the pale LAND block
  Y: 22, // % of the screen height, the bar's centre (landscape)
  Y_PORTRAIT: 24,
  LABELS: 10, // "GRAB" and "LAND" over the blocks for the first this many bars
  // R2, the bar's rules (plan 1.6): a tap after the grab cut-off (and before the pale LAND block) with no grab on is a
  // grab jam (no grab; the landing tap is still there); with a grab on, or on an air with no grab block, it is an
  // early landing jam (the landing grades as with no touch; no STOMP after it). A tap LATE_JAM s after the touchdown
  // (after AFTER) is a late jam. A jam is never a bail and costs nothing but the bonus.
  RULES: true,
  LATE_JAM: 0.15, // = LANDING.GUARD: a later tap is a pop, not a jam
  DIFF: [1, 0.9, 0.8], // the gold block is W x d: d 1 for a plain air, a grab or up to a 360; 0.9 for 540 to 720 or
  W_FLOOR: 0.10, // one flip; 0.8 for 900 and more, a cork or rodeo, two flips. Never under W_FLOOR before touchdown
  PERFECT_GRAB_METER: 0.05, // PERFECT GRAB (the lime block) fills the boost meter this much
};

// ---- The two timing circles (coin's feedback on the timing bar: staring at a bar at the top hides the rider). Same
// rules, windows and scores as BAR (the bar's layout, src/sim/timingBar.js, stays the truth); only the drawing moves
// next to the rider. PEAK: a border ring just above and ahead of the rider, an inner circle growing from R0 to the
// border at the middle of the lime GRAB block (a tap with it on the border is PERFECT GRAB). LAND: a ring on the
// snow at the predicted landing point, its inner circle reaching the border at the touchdown (the STOMP window).
// Never both at once. ?bar=1 (or ?bar=land) brings the bar back instead.
export const CIRCLES = {
  ON: true,
  R: 34, // CSS px: the PEAK border's radius at a REF_H px tall (short side) screen, scaled with it
  R0: 8, // CSS px at REF_H: where the inner circle starts
  REF_H: 390,
  R_MIN: 28,
  R_MAX: 52,
  ABOVE: 1.0, // the PEAK circle's centre this many R above the rider's head on screen,
  AHEAD: 2.2, // and this many R ahead of it (the side the rider travels to on screen; right when straight away)
  EASE: 0.08, // s: the PEAK circle follows the rider eased over this long
  TOP_BAND: 0.22, // never in the top centre: a centre above this share of the height ...
  TOP_HALF: 0.14, // ... and within this share of the width of the middle moves out sideways
  PEAK_FADE: 0.12, // s: the PEAK circle stays this long past its block (or past the grab, for its flash: HIT_HOLD)
  HIT_HOLD: 0.28,
  LAND_LEAD: 0.6, // s: the LAND circle shows for the last this much of an air (MIN_AIR 0.8, as the bar)
  GAP: 0.05, // s: at least this between the PEAK circle going and the LAND circle showing
  LAND_R: 1.6, // m: the LAND circle's border on the snow (landscape; the old landing ring's size)
  LAND_R_PORTRAIT: 1.1,
  LAND_RAIL_SCALE: 0.6, // at a rail's lock point
  LAND_MIN_PX: 28, // under this many px wide on screen (or out of sight) it is drawn on the HUD by the rider instead
  // the restyle (v2-circles2 plan, owner decisions 1 to 5 at their defaults): thin line rings, no fills, no glow
  PEAK_STYLE: 'sweep', // 'sweep': an arc sweeps round the ring to a short gold window arc; 'ring': a thin ring grows to the border (?peak=ring, for A/B)
  SWEEP_DEG_S: 120, // the sweep's pace round the ring, deg per s of run-up ...
  SWEEP_MAX: 270, // ... at most this many degrees from where it appears to the window's middle (it never laps)
  SWEEP_INSET: 4, // CSS px: the sweep runs this far inside the border
  GATE_DEG: 40, // the LAND ring's two gold gate arcs, each this many degrees long
  POP: 0.08, // the ring pops by this share as its window opens ...
  POP_T: 0.09, // ... and settles over this long (s)
  HOLD: 0.06, // s: a hit holds gold this long before its rings expand
  FLASH: { STOMPED: 0.36, GOOD: 0.18, jam: 0.3 }, // s: how long each result plays out on the snow ring
};

// The timing cues' sound and haptics (v2-circles2 plan 2.3; voices in src/audio/cues.js)
export const CUES = {
  ON: true, // the timing cues (the settings toggle and ?cues=0)
  LEVEL: 0.8, // the cue bus
  TICK: [0.05, 0.06, 0.09],
  PEAK_OPEN: 0.05,
  PERFECT_PEAK: [0.11, 0.12],
  PERFECT_LAND: [0.14, 0.10],
  GOOD: [0.09, 0.08],
  MISS: [0.16, 0.10],
  MIN_GAP: 0.04, // s: a cue never repeats sooner
  LIMITER: true, // a limiter on the master (owner decision 9)
  HAPTIC: { open: 5, peakPerfect: 10, landPerfect: [25], good: 6, miss: [8, 30, 8] }, // ms (navigator.vibrate)
  IOS_HAPTIC: false, // the switch trick (plan 2.6, stage A3): off, not built yet
};

export const AIRFLOW = {
  TAP_GRAB: true, // false: a tap in the air is a shifty, as before (the tests' direct tricks.tap() is untouched)
  GRAB_FROM: 0.15, // s after the take-off before a tap grabs
  MAX_GRABS: 2, // move variants slice 2 (owner decision, 9 Dec): two different grabs an air (a regrab); was 1 (active-reload plan R2, owner decision 8)
  REGRAB_GAP: trickTime(0.12), // s between a let-go and the next latch (= TRICK.GRAB_BLEND: the hand is off the board first)
  // the two-hand grabs: with a grab on, the other thumb puts the second hand on and the grab is named for both
  TWO_HAND_INTO: { tail: 'bloody', nose: 'rocket', indy: 'double', mute: 'double' },
  PEAK_BASE: 0.10, // PEAKED: within PEAK = clamp(PEAK_BASE + PEAK_PER_S T, PEAK_MIN, PEAK_MAX) s of the top of the air
  PEAK_PER_S: 0.07,
  PEAK_MIN: 0.15,
  PEAK_MAX: 0.35,
  TOP_MIN: 0.40, // the top of the air, as a share of it, clamped to TOP_MIN..TOP_MAX (a step-down's top is early;
  // active-reload plan R2: 0.30 to 0.40, so the timing bar's lime block is not lost before the bar appears)
  TOP_MAX: 0.55,
  PEAK_MUL: 1.25, // a PEAKED grab's base
  GRAB_STRICT: false, // owner decision 5's other option: a tap grabs only inside the PEAKED window
  // (two-thumb bot test, 9 Dec) a throw-thumb tap in the first THROW_TAP_POP s off a kicker's lip, with no grab on or waiting,
  // is the pop the player was late for, not an INDY (an INDY there blocked the lawn dart and the spin's tuck). 0: off
  THROW_TAP_POP: 0.3,
};

/** The grab cut-off before the landing on an air of T s (BAR.GRAB_LAST, scaled down on short airs). */
export const grabLastOf = (T) => Math.min(BAR.GRAB_LAST, Math.max(BAR.GRAB_LAST_MIN, BAR.GRAB_LAST_K * (T > 0 ? T : Infinity)));

// ---- Gestures (CSS pixels, milliseconds) ----
export const GESTURE = {
  STEER_PX: 70,
  DEAD_ZONE_PX: 6,
  ANCHOR_FOLLOW_PX: 90,
  // animation plan A1: the pull (render only): (travel below the anchor - PULL_FROM_PX) / PULL_SPAN_PX, 0..1, none
  // while steering past PULL_STEER_MAX
  PULL_FROM_PX: 6, PULL_SPAN_PX: 40, PULL_STEER_MAX: 0.5,
  TAP_MS: 200,
  TAP_MOVE_PX: 14,
  FLICK_PX: 34,
  FLICK_MS: 150,
  // controls fix: in the air a shorter, slower stroke is a flick (nothing to steer there), its direction is read
  // over FLICK_DIR_PX of the stroke (or FLICK_DIR_MS after it qualified), and the diagonals are wider sectors
  FLICK_PX_AIR: 26,
  FLICK_MS_AIR: 280, // (feel pass 9 Dec: was 180; a 34 px stroke taking 240 ms in the air was dropped every time, tools/threelines/feel notes)
  FLICK_DIR_PX: 56,
  FLICK_DIR_MS: 24,
  FLICK_DIR_PX_AIR: 70, // in the air the direction is read over more of the stroke (a trick starting 15 ms later is
  FLICK_DIR_MS_AIR: 34, // invisible, a cork read as a flip is not)
  DIAG_SECTOR: 55, // degrees: each diagonal's sector; each straight direction gets 90 - this (35)
  FLICK_REARM_SPEED: 0.2, // px/ms
  HOLD_MS: 200, // a flick then the finger kept down: a hold this long after the flick
  AIR_HOLD_MS: 140, // controls fix: a finger down in the air (or still down from the ride at the take-off) grabs after this
  HOLD_FLICK_MS: 90, // while holding, only FLICK_PX inside this is a flick; a slower drag picks the grab
  GRAB_DEAD_PX: 16,
  PRESS_PX: 30, // drag down this far below the anchor and keep it there for a press (not in the plan)
  EDGE_GUARD_PX: 20,
  // steering through a landing (coin, 10 Dec: "when I land there's a delay before I can steer ... I have to swipe
  // repeatedly"; tests/landSteer.test.mjs). Each was measured with simulated thumbs (tests/landSteer.mjs):
  // CARVE_KEEP: a quick sideways swipe on the snow fires a flick (the carve / pre-wind), and the flick used to reset the
  //   steering anchor to the thumb, so the steer fell back to 0 about 60 ms into the swipe and stayed there while the
  //   thumb was held out (the rider's steer peaked at 0.33). On the snow a carve flick now keeps the anchor, so the swipe
  //   steers as a drag does. A straight up or down flick, a flick on a kicker's run (the pre-wind), a pop into a spin and
  //   a flick in the air still reset it.
  // STEER_ANY: on the snow a second finger that swipes sideways takes the steering while the steering finger is still
  //   (a grab thumb kept down through the touchdown used to own the steer, and the other thumb's swipes did nothing).
  // LAND_STROKE: a sideways stroke still moving at the touchdown, or ended under LAND_STROKE_MS before it with the thumb
  //   kept out, steers from where it began (the touchdown re-anchors every finger kept from the air, which cancelled a
  //   swipe made as the board landed).
  CARVE_KEEP: true,
  LAND_CARVE_MS: 600, // on a kicker's run a carve flick keeps the anchor only this long after a touchdown
  STEER_ANY: true,
  STEER_ANY_FROM: 0.15, // the new finger's steer that takes over ...
  STEER_ANY_IDLE: 0.1, // ... while the steering finger's steer is under this
  LAND_STROKE: true,
  LAND_STROKE_MS: 150,
};

// ---- Tricks ----
// Feel pass G2 (FEEL_PASS_PLAN.md): the world clock (SIM.WORLD_RATE) slows the sim to 0.8165 of real time, so every
// trick rate, acceleration and duration here is written in REAL units and converted: a flicked spin still turns
// 420 degrees a real second and an air 22% longer fits 22% more rotation. (The landing windows, LINK, BOOST and the
// steering rates stay in sim units on purpose: they get 22% more forgiving for the thumb.)
export const TRICK = {
  // the lawn dart (move variants slice 2): a flip, cork or rodeo held open. The turn eases to STRETCH_PACE of its pace
  // over STRETCH_IN, and after the let-go eases over STRETCH_OUT to the pace that ends the turn where it was planned to end
  STRETCH_PACE: 0.45,
  STRETCH_IN: trickTime(0.12),
  STRETCH_OUT: trickTime(0.15),
  STRETCH_FROM: 0.05, // of the turn: no stretch before this much is turned (it waits)
  STRETCH_TO: 0.65, // of the turn: no stretch starts after this (two-thumb bot test, 9 Dec: was 0.55)
  // (move list check, 9 Dec: at 0.60 and 1.5 a still press later than 0.40 to 0.45 s into the air was refused on every kicker
  // under about 1.6 s of air, which is most of them, and a thumb that flicks, lifts and presses still is not down before
  // about 0.45 s. At 0.70 and 2.0 the press counts to about 0.6 s; the tuck whips round faster, Shredders' "hang and snap")
  STRETCH_FORCE: 0.70, // of the turn: the tuck is forced here
  SNAP_MAX: 2.0, // the tuck is forced when finishing would take more than this x the planned pace
  // (two-thumb bot test, 9 Dec: was 0.25. The stretch starts STILL_MS after the thumb goes down, so a 0.4 s press stretched
  // under 0.25 s and was not counted; at 0.15 a press of about 0.3 s counts)
  STRETCH_MIN: trickTime(0.15), // s stretched before it counts (and a stretch this long must still fit when it starts)
  STRETCH_FULL: trickTime(0.6), // s stretched for the whole of SCORE.LAWN_DART
  SAFETY: trickTime(0.12),
  HALF_TURN_TIME: trickTime(0.34),
  SPIN_END_EARLY: trickTime(0.05),
  SPIN_RATE_MIN: trickSpeed(360 * DEG),
  SPIN_RATE_MAX: trickSpeed(640 * DEG),
  SPIN_RATE_HOLD_MAX: trickSpeed(880 * DEG),
  SPIN_RATE_RESCUE: trickSpeed(1000 * DEG),
  SPIN_ADD_WITHIN: 60 * DEG,
  SPIN_MAX_HALVES: 8, // 1440
  SPIN_FLICK_MAX_HALVES: 4,
  SHIFTY_BELOW: trickTime(0.2),
  FLIP_MIN: trickTime(0.5),
  FLIP_MAX: trickTime(1.1),
  // (Shredders parity) the least turn time for a flip or a cork at the game pace: 360 deg = 1500 (BothFlick, the top flip momentum)
  // x the integral of 1/MOI over StartJump -> FlipInput tuck -> AutoLandStraight (trickPose's shredPace), which reaches 0.24 at 1.45 s
  SHRED_FLIP_AIR: trickTime(1.45), // (null: FLIP_MIN, CORK_MIN_AIR)
  CORK_MIN_AIR: trickTime(0.45), // controls fix (was 0.7): a diagonal is a cork or rodeo 360 on any air that gives it 0.45 s
  CORK_RATE_MAX: trickSpeed(880 * DEG), // a short cork may turn this fast
  CORK_TILT: 70 * DEG, // controls fix (was 40): off axis enough to read as a cork, not a spin
  // Shredders rebuild: a cork or rodeo carries its own flip count, apart from its spin (clip 5: DOUBLE FS CORK 720, SW TRIPLE FS CORK 540).
  // FLIPS: the count is the turn's air over FLIP_TIME, 1 to MAX (render/trickPose.js turns the figure over that many times, fully upside
  // down each time, while the spin turns). false: the old drawn cork (the axis tilt alone, DOUBLE from a 1080).
  CORK_FLIPS: true, CORK_FLIP_TIME: trickTime(1.22), CORK_FLIPS_MAX: 3, // (FLIP_TIME, Shredders data: a flick sets about 1500 of flip momentum over the tucked FlipInput pose MOI x 5.1, about 294 deg/s: a flip in 1.22 s; clip 1 doubles in about 2.5 s)
  // Shredders rebuild: a flip turns about one of two axes, as its two flip inputs do (the steam trick list: "back-to-front" and
  // "side-to-side"): nose over tail (BACKFLIP / FRONTFLIP) or the body's own somersault about the board's length (WILDCAT back,
  // TAMEDOG front). One flick, the random relevant move: each up or down flick picks one, never three of a kind running
  FLIP_ROLL: true,
  CORK_FLIPS_RANDOM: true, // the auto trick: a flick's cork picks one fewer than the air allows or all of it (tricks.js corkPick), a hold always all
  GRAB_BLEND: trickTime(0.12),
  GRAB_MIN: trickTime(0.1), // s held at full blend before a grab counts (a tap or flick that ends a fresh hold scores none)
  TWEAK_AFTER: trickTime(0.5),
  SECOND_TRICK_MIN: trickTime(0.3),
  SHIFTY_TIME: trickTime(0.42), // controls fix (was 0.3): out fast, held, back: a twist you can see
  SHIFTY_AMP: 1.15, // rad of board twist at the shifty's peak (was 0.75)
  // controls fix, the chain: each flick trick takes at most a share of the air measured at the take-off, so the next
  // flick has room: CHAIN_SHARE of it, never under CHAIN_MIN or over CHAIN_MAX seconds (the hold still goes bigger).
  // A flick while a trick turns is buffered and starts the moment it ends; past HURRY_AT of its turn the current
  // trick hurries to finish within HURRY_TIME.
  CHAIN_SHARE: 0.3,
  CHAIN_MIN: trickTime(0.55),
  CHAIN_MAX: trickTime(1.2),
  HURRY_AT: 0.7,
  HURRY_TIME: trickTime(0.1),
  // spin-speed fix: a turn's pace never jumps. It eases toward the rate it is asked for at SPIN_ACCEL (rad/s/s); a
  // trick that starts within CARRY_WITHIN s of one on the same axis begins at that one's pace; within CARRY_RESCUE s
  // of the landing the pace is the rate (the landing must finish the turn)
  SPIN_ACCEL: trickAccel(900 * DEG),
  CARRY_WITHIN: trickTime(0.3),
  CARRY_RESCUE: trickTime(0.3),
  RESIZE_PACE: 1.1, // a flick queued while a trick turns: the first ends sooner by dropping the half turns it could only fit faster than this x its pace
  HOLD_SPIN_RATE: trickSpeed(760 * DEG), // holding after a spin flick turns at this pace so more half turns fit (not in the plan)
  HOLD_FLIP_TIME: trickTime(0.55), // and a held flip takes this long, so a second fits off K6 and the quarters
  FLICK_HOLD_WINDOW: trickTime(0.3), // s: a hold that starts this soon after a flick is that flick's hold (GESTURE.HOLD_MS is 0.2)
  AUTO_LEVEL: trickTime(0.22), // release any grab this long before the landing (active-reload A3: was 0.15; the animator lets go then too)
  // active-reload plan A2 (3.3, owner decisions 6, 7, 9): the calm trick lifecycle. FILL: a flick trick is sized to
  // end where the descent starts (DESCENT before the landing; DESCENT_SHORT on airs under DESCENT_SHORT_BELOW) at
  // about FILL_RATE (the half turns that fit, rounded down; never under FILL_RATE_MIN or over the tier's cap); a
  // second flick the same way adds a half turn (a flip) to the same end; another flick re-sizes the first to end at
  // half of what is left. In the descent no new trick or shifty starts (a soft tick says no). false: today's
  // director (CHAIN_SHARE, the late shifty, the flourish twist, the latch going bigger)
  FILL: true,
  // spin and flip pace (coin's pick: match Shredders, about 350 deg/s; the calm lifecycle only: FILL off keeps the old tiers)
  PACE_FLICK: trickSpeed(420 * DEG), // a flicked spin or cork never turns faster than this (was the tier's 640)
  PACE_HOLD: trickSpeed(500 * DEG), // a held one goes bigger no faster than this (was 760 to 880)
  HOLD_FLIP_TIME_FILL: trickTime(0.9), // a held flip takes this long (was 0.55)
  FILL_RATE: trickSpeed(360 * DEG),
  FILL_RATE_MIN: trickSpeed(268 * DEG), // (Shredders parity: SpinSpeed 1100 / the tuck's spin MOI 4.10; was 240)
  FILL_FLIP_MIN: trickTime(0.95), FILL_FLIP_MAX: trickTime(1.6), // s, a flip sized to the air (was FLIP_MIN 0.5 to FLIP_MAX 1.1; at the game pace never under SHRED_FLIP_AIR)
  // flashier tricks (PLAN.md 2.4): a single flip ending with more than FILL_SPARE s of dead air before the descent goes on into a double
  // (tricks.js step; decided FILL_DECIDE s before its end, with nothing waiting and a tier that allows two flips)
  FILL_DOUBLE: true, FILL_SPARE: trickTime(0.4), FILL_DECIDE: trickTime(0.12),
  FILL_DOUBLE: true, FILL_SPARE: trickTime(0.4), // flashier tricks: a flip throw that would leave more than FILL_SPARE s of dead air is a double (tricks.js flip)
  INVERT_DESCENT: trickTime(0.3), // (Shredders rebuild) a flip, cork or rodeo turns until this long before the landing (tricks.js startFill)
  DESCENT: trickTime(0.55), DESCENT_SHORT: trickTime(0.45), DESCENT_SHORT_BELOW: trickTime(1.2),
  HOLD_RAMP: trickAccel(3000 * DEG), // deg/s^2: holding after a flick raises the pace this fast toward the tier's hold pace
  SHIFTY_MIN: trickTime(0.3), // s: a shifty is never squeezed under this; with less air than that, nothing
  // one rotation at a time (owner feedback): while a spin, cork, rodeo or flip turns, a flick on the other axis (up or
  // down against a spin; sideways or diagonal against a flip) never changes it: no re-size, no hurry. It waits
  // (AXIS_BUFFER) only when the rotation's own end leaves room for it before the descent, and then starts AXIS_GAP s
  // after that end, so the two never blend on screen; otherwise it is refused with the soft tick (why: 'axis').
  // false: the A2 director (the first re-sizes to half of what is left and hurries, the other starts the same step)
  ONE_AXIS: true,
  AXIS_BUFFER: true,
  AXIS_GAP: trickTime(0.1), // s between the end of one rotation and the start of one on the other axis
};

// ---- Throw and Hold (PLAN-popular-tricks): right thumb throws, left thumb holds, in the air ----
// ?controls=classic switches it off (today's scheme); ?lefty=1 puts the hold thumb on the right; ?pace=game|sandbox
// picks the spin and flip pace in throw mode (src/main.js reads the three and keeps them in localStorage).
const CTL_DEG = Math.PI / 180;
export const CONTROLS = {
  AUTO_GRAB: true, // flashier tricks (owner decision 2): the left thumb's tap is an auto grab, a different silhouette each air (sim/tricks.js AUTO_GRAB); ?autograb=0: INDY
  THROW: true, // Throw and Hold in the air; false: today's scheme (?controls=classic)
  LEFTY: false, // ?lefty=1: the hold thumb on the right
  SPLIT: 0.4, // hold side: x < SPLIT * width (lefty: x > (1 - SPLIT) * width)
  // (two-thumb bot test, 9 Dec: was 30. A thumb aiming at a diagonal drifts toward the nearer axis; at 30 a cork came out
  // as a flat spin or a flip about one time in three. At 50 the straight throws keep 40 degrees, still 2.5 sd of a thumb's
  // spread; tests/twoThumbs.mjs, /mnt/project-files/move-list/TWO-THUMB-BOT-TEST.md)
  DIAG_SECTOR_AIR: 50, // degrees, each diagonal of an air throw (straight: 40)
  DIAG_SECTOR_POP: 30, // degrees, each diagonal of a swipe up that pops on a kicker's run or out of a duck (coin, 8 Dec: narrow, so a plain pop does not start a spin)
  WIND_STEP_PX: 7, // stroke length that updates the winding heading
  WIND_EARLY_DEG: 70, // a half circle counts this early (first +180 at 110 degrees of turning)
  BASE_HALVES: 2, // a thrown spin is a 360 (a 180 when a 360 does not fit)
  CORK_MIN_TURN: 150 * CTL_DEG, // turn left for a cross flick to cork it; under it, a half turn is added first
  STICK_PX: 22, // left thumb: swipe this far from where it landed
  STICK_PRESS_MS: 220, // kept still this long: STALEFISH
  // (move list check, 9 Dec) the stick's diagonals, each this many degrees wide (the straight swipes get the rest, 60), the
  // same as the throw thumb's: up and toe JAPAN, up and heel METHOD, down and toe CRAIL, down and heel SEATBELT (stickGrab).
  // 0: four-way, as before (no input reached JAPAN, CRAIL or SEATBELT)
  STICK_DIR_PX: 36, // (two-thumb bot test) the swipe's direction is read here (or STICK_DIR_MS after STICK_PX, or when the thumb stops)
  STICK_DIR_MS: 70,
  STICK_DIAG_SECTOR: 50, // (two-thumb bot test, 9 Dec: was 30; JAPAN, METHOD, CRAIL and SEATBELT came out about 60% of the time)
  STILL_MS: 160, // throw thumb put down in the air and kept still this long: the second hand, or the lawn dart's stretch
  STICK_REST_MS: 150, // a thumb down through the take-off: its origin follows it this long
  STICK_REST_SWIPE_MS: 250, // and its swipe must cover STICK_PX inside this (a slow drift never grabs)
  TWEAK_INTO: { melon: 'method', mute: 'japan' }, // what a tweaked grab is named
  // ... and whose tweak pose the animator blends to. MUTE stays on its own tweak pose: the JAPAN pose pulls the feet off the
  // bindings (tests/poseAnim.test.mjs J14 and J16 fail at 2.9 cm), so only the name changes for that pair
  TWEAK_POSE_INTO: { melon: 'method' },
  // spin and flip pace in throw mode (owner's pick 7 Dec: 'game'; switchable): 'game' is TRICK's own pace; 'sandbox' turns
  // spins about 720 deg/s and flips about 560 deg/s like the sandbox (src/sandbox/main.js SPIN_RATE, FLIP_RATE).
  // PACE_MUL are multipliers on TRICK's pace, rate and fill constants, applied only while the rider throws
  PACE: 'game',
  // (spin: FILL_RATE 360 x 2 = 720 deg/s; flip: a flip's fastest time FILL_FLIP_MIN 0.95 s is 379 deg/s, x 1.478 = 560)
  PACE_MUL: { game: { spin: 1, flip: 1 }, sandbox: { spin: 720 / 360, flip: (560 * 0.95) / 360 } },
};
const PACE_ONE = { spin: 1, flip: 1 };
/** The pace multipliers in force: `throwOn` (the rider throws and holds) with CONTROLS.PACE; 1 and 1 otherwise. */
export const paceMul = (throwOn) => (throwOn ? CONTROLS.PACE_MUL[CONTROLS.PACE] || PACE_ONE : PACE_ONE);

// ---- Scoring ----
export const SCORE = {
  SPIN_HALF: 150,
  FLIP: 500,
  CORK_BONUS: 300,
  GRAB: 100,
  GRAB_PER_S: 200,
  TWEAK_MUL: 1.5,
  TWO_HAND_MUL: 1.25, // a two-hand grab's base (DOUBLE HANDER, ROCKET AIR, BLOODY DRACULA)
  LAWN_DART: 250, // a lawn dart held TRICK.STRETCH_FULL or longer; less by the time held
  RAIL_LAND: 100,
  RAIL_PER_S: 300,
  RAIL_NEW_LEAN: 150,
  PRESS_PER_S: 200,
  SHIFTY: 50,
  SLASH: 50,
  LIP_SLASH: 100, // FABLE-REVIEW 2a: rolling over a contour wall's lip and back
  WALL_CARVE: 50, // a carve that tops out at PIPE.LINK_TOP of the wall's height or more
  BONK: 200,
  // physics audit C.4: air contacts (src/sim/collide.js). A tap scores x2 upside down; a ceiling slide a second
  BEAM_TAP: 500,
  CEILING_PER_S: 400,
  CLOSE_CALL: 100, // x2 upside down or mid-trick
  WIRE_TAP: 300,
  ROOF_TAP: 150,
  BONK_RANGE: 0.9,
  PERFECT_POP_KICKER: 250,
  PERFECT_POP_RAIL: 300,
  ROOF_RIDE: 300,
  CONTAINER_HOP: 500,
  NAMED_GAP: 400,
  BUS_GAP: 1000,
  THREADED: 1500,
  GRADE_PERFECT: 1.5,
  GRADE_SKETCHY: 0.5,
  // controls fix (owner decision): the line, its multiplier, the trick chain and Flow survive LINE_OPEN s of plain
  // riding after the last hit, then fade over LINE_FADE s (a hit while fading restores it), then the line banks
  LINE_OPEN: 4.0, // was 2.0
  LINE_FADE: 1.0,
  MULT_STEP: 0.5,
  MULT_MAX: 8,
  REPEAT_2: 0.6, // air plan S2: was 0.5
  REPEAT_N: 0.35, // was 0.25
  // air plan S2 (4.6): a landed air of AIR_MIN s or more with no trick scores AIR_K x T^2 (at most AIR_MAX), graded
  // and stomped like a trick, paid at the main lane's spin stake; named AIR, BIG AIR from BIG_AIR s, HUGE AIR from
  // HUGE_AIR s. A STOMP on such an air adds STOMP_PLAIN as its own entry. PERFECT POP never repeats down
  // (POP_NO_REPEAT). The line banks by itself on entering a zone once it holds BANK_AT_ZONE entries (0: off).
  AIR_MIN: 0.8,
  AIR_K: 60,
  AIR_MAX: 600,
  BIG_AIR: 2,
  HUGE_AIR: 3,
  STOMP_PLAIN: 150,
  POP_NO_REPEAT: true,
  BANK_AT_ZONE: 4,
  FLOW_PER_POINTS: 80, // 1% per 80 points
  FLOW_DRAIN: 6, // % per second outside a line
  FLOW_TIME: 10,
  FLOW_CRUISE_BOOST: 2,
  FLOW_MUL: 1.25,
};

// ---- Camera ----
export const CAMERA = {
  BLEND: 0.35,
  RIDE: { dist: 5.2, height: 2.3, swing: 0 },
  AIR: { dist: 6.8, height: 3.1, swing: 0, toLanding: 0.25 }, // toLanding was 0.35 (smooth trick animation, stage 4)
  RAIL: { dist: 6.4, height: 3.0, swing: 25 * DEG, ahead: 8 },
  // feel pass R2 (fun-research/FEEL_PASS_PLAN.md R2): a rail ahead within TIME s of travel (the view's railAhead,
  // src/sim/railAhead.js) swings the view SWING toward the open side, raises it RISE m and moves the aim AIM of the way
  // toward the rail's first metres, so the rail is beside the rider and not behind them. Eased with HL, held HOLD s
  // after the rail is lost; the rail pose takes over at the lock. null: off
  RAIL_APPROACH: { TIME: 3.5, SWING: 18 * DEG, RISE: 0.8, AIM: 0.5, HL: 0.25, HOLD: 0.3, ALIGN_FULL: 12 * DEG, ALIGN_OFF: 30 * DEG }, // ALIGN_*: the approach fades out as the rail's point turns from ALIGN_FULL to ALIGN_OFF off the travel (a carve away from it)
  LOOK_UP: 1.1,
  LOOK_AHEAD: 3.5,
  FOV_LANDSCAPE: 58,
  FOV_PORTRAIT: 74, // was 84 (smooth trick animation, stage 4)
  FOV_SPEED_ADD: 8,
  FOV_SPEED_FROM: 12,
  FOV_SPEED_TO: 22,
  POS_HALF_LIFE: 0.18,
  DIR_HALF_LIFE: 0.25,
  MIN_CLEARANCE: 0.6,
  RISE_MAX: 3,
  LAND_DIP: 0.15,
  LAND_DIP_TIME: 0.12,
  NEAR: 0.3, // park v2: the summit sees the finish 2.4 km away (was 0.1)
  FAR: 5000, // was 2600
  TITLE_RADIUS: 40,
  TITLE_HEIGHT: 18,
  // fun pass 1a: dropping off a steep face (the travel pointing down more than DROP_FROM, on the snow or in the
  // air) widens the lens by up to DROP_FOV_KICK degrees and lowers the camera by up to DROP_DIP m
  DROP_FROM: 22 * DEG,
  DROP_FULL: 45 * DEG,
  DROP_FOV_KICK: 4, // calm (feel plan 3.4); arcade 9
  DROP_DIP: 0.7,
  DROP_HALF_LIFE: 0.18,
  // a shake on every landing: SHAKE_LAND m, growing with the drop to SHAKE_MAX at SHAKE_DROP_FULL m
  SHAKE_LAND: 0.035,
  SHAKE_MAX: 0.2,
  SHAKE_DROP_FULL: 7,
  SHAKE_TIME: 0.35,
  SHAKE_FREQ: 23, // Hz
  SHAKE_ROLL: 0.025, // rad of roll at SHAKE_MAX
  BURST_FOV: 7, // fun pass 1d: degrees wider during a boost burst
  // animation plan A1: the duck's charge lowers the camera COIL_DROP m and narrows the lens COIL_FOV degrees (at full
  // charge); a pop's take-off opens it POP_FOV degrees over POP_FOV_T s
  COIL_DROP: 0.12, COIL_FOV: 1.5, POP_FOV: 2, POP_FOV_T: 0.3,
  // smooth trick animation, stage 4 (FABLE-ANIM-ASSESSMENT.md 2.7): a closer portrait camera, a velocity lead,
  // trick framing and a capped elevation. The landscape distances and lens stay.
  // portrait view width: the lens is at least HFOV_MIN degrees across (on a 390 x 844 phone that is a vertical lens
  // of about 103 degrees, capped at VFOV_MAX on very tall screens), and the camera sits closer so the rider keeps
  // its size (J13). Snow visible across the screen 20 m past the rider: 27 m, was 18 m (tools/camera-view.mjs).
  // Was RIDE 4.8 m, AIR 6.2 m, lens 74 degrees tall (38 across).
  PORTRAIT: { RIDE: { dist: 2.85, height: 1.95 }, AIR: { dist: 3.3, height: 2.15 }, FOV_SPEED_ADD: 5, DROP_FOV_KICK: 2, HFOV_MIN: 56, VFOV_MAX: 110 },
  POS_LEAD: 0.9, // (plan 0.75: 0.9 holds the figure over 13% of a portrait screen at 20 m/s) share of the position follow's lag (v * POS_HALF_LIFE / ln 2) added ahead of the wanted spot
  LEAD_HALF_LIFE: 0.05, // s, the lead's velocity is smoothed so a take-off or landing does not step it
  TRICK_DIST: 1.35, TRICK_FOV: 0, TRICK_EASE: 0.35, // while a trick turns or a grab is held (air only). (Shredders rebuild: their StandardFollow camera sits 3 to 6 m back by speed and never closes in on a trick, so a turning figure stays whole in frame: about 4.5 m here, was 0.88 x, closer)
  AIR_ELEV_MAX: 22 * DEG, // in the air the line to the hips stays within this of level
  HIP_Y: 0.8, // m above the feet
  // Flow camera (feel plan F1 and F2, junkyard-proto/v2-feel/FABLE-FEEL-AND-CAMERA-PLAN.md 3.1 and 3.2). On in the
  // calm profile (the default); ?feel=arcade turns it off and the camera is the one above. Render side only.
  // PORTRAIT lists the values that differ on a tall screen.
  FLOW: {
    ON: true,
    // the view pitch follows the travel pitch (the slope on the snow, the velocity in the air):
    // target = clamp(BASE + K * travel pitch, MIN, MAX), eased with PITCH_HL. On a rail: PITCH_RAIL x BASE
    PITCH_BASE: -10 * DEG, PITCH_K_RIDE: 0.8, PITCH_MIN: -34 * DEG, PITCH_MAX: 14 * DEG,
    PITCH_BASE_AIR: -8 * DEG, PITCH_K_AIR: 0.5, PITCH_MIN_AIR: -28 * DEG, PITCH_MAX_AIR: 10 * DEG,
    PITCH_HL: 0.22, PITCH_RAIL: 1.6,
    LAND_BLEND: 0.5, // s: over the end of an air the pitch target turns to the landing slope's
    // aim: HIP + LOOK_RAISE above the feet, LOOK_AHEAD m on (was LOOK_UP 1.1, LOOK_AHEAD 3.5), AIM_AIR m in the
    // air (negative lifts the rider in the frame), smoothed as an offset from the rider with AIM_HL
    HIP: 0.9, LOOK_RAISE: -0.25, LOOK_AHEAD: 2.0, AIM_AIR: -0.9, AIM_HL: 0.08,
    CLEAR: 1.0, CLEAR_SOFT: 0.6, // m: lowest camera over the snow (was MIN_CLEARANCE 0.6), eased in over CLEAR_SOFT above it
    OFF_HL: 0.12, // s: the camera's offset from the rider eases with this (replaces the world follow and its lead)
    YAW_HL: 0.07, // s: the view's yaw on the snow (the air keeps DIR_HALF_LIFE); plan 0.14, tuned to its 0.15 to 0.25 s lag (0.22 s)
    // carve framing (camera keeps up): the smoothed yaw may trail the travel by at most YAW_LAG_MAX; past YAW_LAG_SOFT
    // of that it catches up faster (its half-life shrinks toward YAW_HL x YAW_CATCH), so the limit is met without a
    // jolt (a hard stop at twice the max). The view's whole yaw off the travel (the lag and the look-into-turn
    // together) is held softly (tanh) within YAW_OFF_MAX. The aim never puts the rider's hips more than FRAME_MAX of
    // the half screen width off centre (a rail approach included). 0 turns a limit off.
    YAW_LAG_MAX: 14 * DEG, YAW_LAG_SOFT: 0.5, YAW_CATCH: 0.4, YAW_OFF_MAX: 16 * DEG, FRAME_MAX: 0.45,
    // distance follows the speed: RIDE.dist x (DIST_SLOW .. DIST_FAST) from DIST_SPEED_FROM to DIST_SPEED_TO m/s
    DIST_SPEED_FROM: 8, DIST_SPEED_TO: 30, DIST_SLOW: 0.85, DIST_FAST: 1.4, DIST_HL: 0.5,
    // the air closes in: distance x (1 - (1 - AIR_CLOSE) x w x p^2), p the share of the air flown, w from 0 at
    // CLOSE_FROM_AIR s of total air to 1 at CLOSE_FROM_AIR + CLOSE_RAMP_AIR; after the landing it lets go with
    // CLOSE_RELEASE_HL
    AIR_CLOSE: 0.45, CLOSE_FROM_AIR: 0.6, CLOSE_RAMP_AIR: 0.8, CLOSE_HL: 0.12, CLOSE_RELEASE_HL: 0.3,
    // landing sink: a damped spring on the aim (m), kicked by SINK x 2 pi SINK_HZ x SINK_KICK x
    // (SINK_MIN .. 1 by the drop up to SINK_DROP_FULL m). No landing shake (LAND_SHAKE 0)
    SINK: 0.7, SINK_HZ: 0.9, SINK_ZETA: 0.5, SINK_KICK: 1.6, SINK_MIN: 0.35, SINK_DROP_FULL: 7, SINK_PUSH: 0.1, LAND_SHAKE: 0,
    // a hit (smack, beam tap, perfect pop) still shakes, at HIT_SHAKE_SCALE of the size and SHAKE_FREQ Hz
    HIT_SHAKE_SCALE: 0.5, SHAKE_FREQ: 8,
    FOV_HL: 0.5, // s: the lens eases slower (was 0.3)
    // the held air camera (trick and backdrop plan 3.2 step 1; off by default since the owner found its up-and-down swing disorienting; ?aircam=held turns it on): on airs of MIN_AIR s or more
    // the camera drops to ELEV under the level line from the rider's hips (never above the flow height), easing with
    // HL s, so it looks up at the rider against the sky and the far ranges; eased in over the first IN s and handed
    // back over OUT s ending OUT_AT s before the landing (before the landing tap window). AIM_KEEP of the air's aim
    // lift is dropped while held
    HELD: { ON: false, MIN_AIR: 1.0, ELEV: 9 * DEG, HL: 0.3, IN: 0.7, OUT_AT: 0.8, OUT: 0.8, AIM_KEEP: 0.8, AIM_UP: 0.35, CENTRE: 0.6 },
    PORTRAIT: { PITCH_K_RIDE: 0.7, PITCH_MIN: -32 * DEG, PITCH_MAX: 10 * DEG, PITCH_K_AIR: 0.45, PITCH_MIN_AIR: -26 * DEG, PITCH_MAX_AIR: 8 * DEG, LOOK_RAISE: 0, AIM_AIR: -0.7, AIR_CLOSE: 0.6, SINK: 1.3 },
  },
  // The high chase camera (a test option for the maps in MAPS, off by default: the pause panel's HIGH CAM button, ?chasecam=high|std, kept in
  // localStorage). Flow camera only, off on rails. The camera sits DIST_K x further back and RISE m higher, and the view
  // is pitched so the level line (the horizon) sits HORIZON of the half screen height above centre (0.33 = the top
  // third line), so the far mountains and the sky show; when that would put the rider's hips more than RIDER_LOW of
  // the half height below centre it looks down just enough. Pitch eased with PITCH_HL s; the switch eases over EASE s.
  // LANDSCAPE lists the values that differ on a wide screen (its lens is much shorter, so the camera stays lower).
  HIGH: { ON: false, MAPS: ['glacier'], DIST_K: 1.2, RISE: 1.3, HORIZON: 0.33, RIDER_LOW: 0.4, PITCH_HL: 0.2, EASE: 0.6, LANDSCAPE: { DIST_K: 1.25, RISE: 0.3, RIDER_LOW: 0.3 } },
};

// ---- Feel (fun pass): what you see and hear. Render side only: nothing here changes the simulation ----
export const FEEL = {
  // screen-edge speed streaks: none under STREAK_FROM m/s, then more, longer, wider and brighter to STREAK_FULL
  STREAK_FROM: 25, // calm (feel plan 3.4: the video has none even at 137 km/h); arcade 12
  STREAK_FULL: 38, // arcade 32
  STREAK_COUNT: [6, 44],
  STREAK_LEN: [0.05, 0.3], // share of the half diagonal
  STREAK_WIDTH: [1, 3.2], // CSS px
  STREAK_ALPHA: [0.15, 0.35], // arcade [0.25, 0.75]
  STREAK_RATE: [1.4, 3.6], // sweeps per second
  // wind roar: low-passed noise from WIND_FROM m/s, its level and its pitch (filter Hz) rising to WIND_FULL
  WIND_FROM: 8,
  WIND_FULL: 34,
  WIND_GAIN: 0.28,
  WIND_AIR: 1.35, // louder in the air
  WIND_HZ: [320, 2600],
  // carving: spray on every carve (from CARVE_SPRAY_STEER of steer; the board's roll onto its edge is CARVE's below)
  CARVE_SPRAY_STEER: 0.08,
  CARVE_SPRAY_RATE: 150, // puffs a second at full steer and 20 m/s
  // hang time: near the top of an air of HANG_AIR s or more (|vy| under HANG_VY) the world runs up to HANG_SLOW
  // slower (the fixed-step simulation just advances less per frame, so it stays deterministic)
  HANG_AIR: 1.1,
  HANG_VY: 4,
  HANG_SLOW: 0.15,
  // fun pass 1c: a PERFECT POP freezes the world for HIT_PAUSE s (real time; render side), with a gold ring
  HIT_PAUSE: 0.05, // calm; arcade 0.12
  HIT_PAUSE_ALL: false, // calm: only a PERFECT POP pauses; arcade: a beam tap and a smack too
  // fun pass 1g: score pop-ups that ride with the rider for POPUP_TIME s (at most POPUP_MAX at once)
  POPUP_TIME: 1.1,
  POPUP_MAX: 2, // (air plan H1: one landing is one merged pop-up; was 4)
  POPUP_RISE: 70, // CSS px over its life
  // fun pass 1g: the music, a layer for each LINE step or Flow: MUSIC_LAYERS are the LINE multipliers that add
  // drums, bass, then the arpeggio (Flow adds the arpeggio as well). Tempo in beats a minute; level 0..1
  MUSIC_BPM: 124,
  MUSIC_LAYERS: [1, 1.5, 2.25],
  MUSIC_LEVEL: 0.22,
  // fun pass 1g: landing squash, deeper with the drop
  SQUASH: 0.16,
  SQUASH_DROP_FULL: 6,
  SQUASH_TIME: 0.35, // s (feel plan 3.2: 0.22 before; the arcade profile keeps 0.22)
  // feel plan 4 (render only): an idle roost off the tail when riding straight above ROOST_FROM m/s, ROOST_RATE puffs
  // a second at 20 m/s (x ROOST_POWDER in powder), thrown back and up ROOST_BACK m/s; and a landing plume of
  // PLUME_COUNT puffs by the drop (full at PLUME_DROP_FULL m), half thrown on along the travel, plus PLUME_LOW low
  // wide puffs. The arcade profile has no roost and the old 40-puff ring
  ROOST_FROM: 8,
  ROOST_RATE: 25,
  ROOST_POWDER: 2.8,
  ROOST_BACK: 1.2,
  ROOST_LIFE: [0.35, 0.6],
  ROOST_SIZE: [0.14, 0.2],
  PLUME: true,
  PLUME_COUNT: [40, 70],
  PLUME_DROP_FULL: 7,
  PLUME_LIFE: [0.5, 0.8],
  PLUME_LOW: 10,
  PLUME_LOW_SIZE: 0.4,
  // feel plan 4, sound: the wind follows the speed over WIND_TC s and ducks to WIND_DIP for WIND_DIP_TIME s at a
  // touchdown; a LAND_HISS spray tail after the thump; an edge swish (peak SWISH) at each edge change
  WIND_TC: 0.3,
  WIND_DIP: 0.7,
  WIND_DIP_TIME: 0.25,
  LAND_HISS: 0.1,
  SWISH: 0.06,
  SWISH_FROM: 8,
  SWISH_GAP: 1.2,
};

// ---- The drawn carve (FABLE-RIDE-LEAN-AND-FLOW-PLAN.md 2.2; src/render/carveLean.js). Render only: the
// simulation's r.lean still feeds the tracks, the spray and the sound. The whole figure (board included) rolls by
// the edge, capped, scaled with speed and eased on a critically damped spring; the torso leans back by ANGULATE of
// it, so the legs show the edge and the upper body stays quiet.
export const CARVE = {
  ROLL_MAX: 27 * DEG, // board roll at full steer at speed (owner decision 1; was 38.4 deg with no cap)
  ROLL_HARD: 30 * DEG, // a clamp after the spring: the cap the jank gate J17 checks
  SLOW_SHARE: 0.55, V_SLOW: 4, V_FULL: 14, // K(speed): 55% of the roll at walking pace, smoothstep to all of it by 14 m/s
  T_ROLL: 0.12, // s, the spring's 80% time on the snow (edge to edge about 0.3 s)
  T_LEAD: 0.07, // s, the lead spring (head and hips, stage P2)
  T_BODY: 0.18, // s, the torso's counter-lean follows the roll on this
  T_OFF: 0.22, // s, off the snow (take-off, on to a rail, a lip trick)
  // s: a touchdown. The mode's share comes back from the air's over ON_FOR, eased in (the landing's fold owns the
  // first frames: a long landing's head moved 12 cm a frame with the share back in one step), on a T_ON spring
  T_ON: 0.16, ON_FOR: 0.4,
  T_SET: 0.15, // s, a pause or a lip stall
  SUB_DT: 1 / 240, // s, the springs' fixed sub-step (the same roll at 30 and 120 frames a second)
  // the target's share of the snow's law in each mode (modes change the target, never the value)
  M: { RIDE: 1, WALL: 1, AIR: 0.35, AIR_TRICK: 0, RAIL_5050: 0.3, RAIL_STYLE: 0, TOW: 0.4, PRESS: 0.3, LIP: 0, PAUSED: 0 },
  ANGULATE: 0.45, // the spine (hips to shoulders, turned at the torso joint) leans back by this share of the roll
  HEAD_LEVEL: 0.5, // the head rolls back by this share of what is left, so the eyes stay near level
  // P2, the ride layer (the riding posture the carve signal drives; weight 1 on the snow, eased out elsewhere)
  HEAD_LOOK: 0.45, // rad, the head's yaw into the turn, on the lead spring (looks down the line first; was 0.55 on steer)
  HIP_IN: 0.04, // m, the hips slide toward the inside edge on the lead spring, ahead of the roll
  CROUCH_LOAD: 0.07, // m, the knees sink with |edge| x K(speed) (was ANIM.CROUCH_CARVE 0.05 on the raw steer)
  UNWEIGHT: 0.025, RATE_REF: 6, // m, and 1/s: the rise through an edge change, UNWEIGHT x min(1, |rate| / RATE_REF) x (1 - load)
  CHEST_LEAD: 6, // deg, the chest turns into the new turn while the edge changes, back square as the roll settles
  ARM_LAG: 0.25, ARM_W: 12, ARM_DAMP: 0.5, // rad, 1/s, damping ratio: both arms trail the roll's rate, one small overshoot
  RIDE_W_T: 0.18, // s, the ride layer's weight in and out
  SLASH_LEAN: 6 * Math.PI / 180, // P3: a slash leans this much further toward its side for its 0.4 s (inside the cap)
  // P5: the pipe's walls (behind the WALL_BANK flag). On a wall the figure banks with the face under it (BANK_SHARE x
  // the wall's angle, up to
  // BANK_MAX, on T_BANK) and the steer's roll adds on top, scaled down by up to half as the bank grows. Off a wall
  // into the air the bank holds at BANK_AIR of itself for up to BANK_HOLD s and comes back on the landing on the wall
  WALL_BANK: true,
  BANK_SHARE: 0.85,
  BANK_MAX: 70 * Math.PI / 180,
  BANK_AIR: 0.5,
  BANK_HOLD: 1.2,
  T_BANK: 0.18,
};

// ---- Feel profiles (feel plan 3.4): 'calm' is the default (the values written above); ?feel=arcade puts back the
// values from before the plan. Each profile lists only what differs from the defaults, by block.
export const FEEL_PROFILES = {
  calm: {},
  // today's camera and effects before the feel plan: no flow camera, the 23 Hz landing shake, the full lens kick
  // off steep drops, streaks from 43 km/h and a 0.12 s hit pause
  arcade: {
    CAMERA: { FLOW: { ON: false }, DROP_FOV_KICK: 9, PORTRAIT: { DROP_FOV_KICK: 4 } },
    FEEL: { STREAK_FROM: 12, STREAK_FULL: 32, STREAK_ALPHA: [0.25, 0.75], HIT_PAUSE: 0.12, HIT_PAUSE_ALL: true, ROOST_RATE: 0, PLUME: false, WIND_TC: 0.12, WIND_DIP: 1, LAND_HISS: 0, SWISH: 0, SQUASH_TIME: 0.22 },
  },
};
FEEL.PROFILE = 'calm';

/** Switch the feel profile in place (the blocks are shared objects). Returns a function that undoes it. */
export function setFeelProfile(name) {
  const prof = FEEL_PROFILES[name];
  if (!prof) return () => {};
  const blocks = { CAMERA, FEEL };
  const undo = [[FEEL, 'PROFILE', FEEL.PROFILE]];
  const walk = (dst, src) => {
    for (const [k, v] of Object.entries(src)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') walk(dst[k], v);
      else { undo.push([dst, k, dst[k]]); dst[k] = v; }
    }
  };
  for (const [b, vals] of Object.entries(prof)) walk(blocks[b], vals);
  FEEL.PROFILE = name;
  return () => { for (const [d, k, v] of undo.reverse()) d[k] = v; };
}

// ---- Art direction: palette and light (plan, "Art direction") ----
export const PALETTE = {
  snowSun: '#FFFFFF',
  snowAway: '#B4C3EC', // park v2 fidelity (was #C9D8FA): faces turned from the sun read lavender-blue, as in the video
  snowShadow: '#93A9E6', // park v2 fidelity (was #9DB4F0)
  track: '#C3D2F7',
  skyTop: '#5E8FDD', // look plan L3, owner decision 4 (was #1E4FB8): a paler sky, so the rider is the saturated thing
  skyMid: '#6A9AE4', // look plan L3 (was #4F86E0): paler with the top
  skyHorizon: '#CFE3FF',
  sun: '#FFF4D6',
  haze: '#DCE9FF',
  ink: '#1B1F3B',
  concreteLight: '#8C9099',
  concreteDark: '#5B5F6B',
  rust: '#A4532A',
  primerRed: '#B5432F',
  fadedBlue: '#2F6DB5',
  teal: '#1FA6A0',
  craneYellow: '#F2B91E',
  busYellow: '#F5B400',
  pink: '#FF2E88',
  cyan: '#19D3F3',
  lime: '#B6F01E',
  orange: '#FF7A1A',
  hoodie: '#E9DFC8',
  pants: '#23252E',
  beanie: '#E0A12B',
  boots: '#F2F0EA',
  board: '#E5242E',
  cloudShade: '#B9C6F2',
  mountainRock: '#5A6480',
  birchTrunk: '#3A3F52',
  firGreen: '#2E4A46',
};

// ---- The paint trail (junkyard-proto/v2-look/FABLE-RIDER-AND-TRAIL-LOOK-PLAN.md, sections 2.2 and 3; stage L1) ----
// The board stamps grooves and paint into the ground map (render/tracks.js); the snow shader thresholds the paint
// field into flat colour with an ink edge. The rules (render/paintRules.js) read these numbers.
export const PAINT = {
  // the map: S x S texels at CELL m, two render targets (ping-pong); the low tier: 512 at 0.16 m
  SIZE: 1024, CELL: 0.11, SIZE_LOW: 512, CELL_LOW: 0.16,
  RECENTRE: 24, // m from the window's centre before the window moves (about once a second at top speed)
  FORCE_FLUSH: 40, // m: a fast-forward flushes and moves the window before a stamp could fall outside it
  JUMP_CLEAR: 30, // m in one step (respawn, teleport): clear and re-centre
  WEAR: 0.06, // G lost on each window copy: old paint shrinks from its edges and breaks up
  WEAR_IDLE_S: 6, // with no re-centre for this long (a sessioned spot), one copy in place for the wear only
  EDGE_FADE: 6, // m: the map fades to nothing over its last 6 m
  MAX_STAMPS: 1024, // records in the ring (and quads per pass)
  STEP: 0.12, // a groove and a paint segment every 12 cm of travel
  GROOVE_W: 0.26,
  // the band: carving (|steer| over CARVE_STEER) or fast (over FAST), width 0.30 + 0.9 carve + 0.25 heat, at most 1.4,
  // offset to the outside of the turn by 35% of the width; before the line's first trick, THIN of that
  CARVE_STEER: 0.25, FAST: 14, W0: 0.30, W_CARVE: 0.9, W_HEAT: 0.25, W_MAX: 1.4, OUTSIDE: 0.35, THIN: 0.5,
  PRESS_AT: 0.7, // m along the board: a press stamps at the pressed end, so a butter spin draws loops
  STRIPE_HEAT: 0.5, // heat from which the stripe band shows (always under FLOW)
  // landings: clean a round splat; STOMPED (and PERFECT) a star burst, core 1.2 + 0.25 drop (at most 2.2) with
  // 10 to 14 spokes and 6 drops; sketchy an ink-only broken skid
  SPLAT_R: 0.8, STAR_R0: 1.2, STAR_R_DROP: 0.25, STAR_R_MAX: 2.2, SPOKES: [10, 14], DROPS: 6,
  SKID_LEN: 3.0, INK_ONLY: 0.27, // field peak of an ink-only stamp: under the body threshold (0.30), over the ink band
  TICK_W: 2.5, // the perfect pop's tick across the lip
  SLASH_STROKES: 7,
  NEAR: [2, 4.5], // m from the camera: paint right under the camera thins to 55% (coin's feedback: it blocked the view)
  STEEP_NY: 0.342, // faces steeper than 70 degrees are not painted
  // the zone accent (slot 3) by the lane's theme when the zone gives none: never gold (gold is "pop here")
  LANE: { FLOW: '#8A5CFF', AIR: '#FF4FA3', STREET: '#1FC7D4' },
  DEFAULT: ['#FF5A1F', '#12C8B4', '#FFF41E', '#FF4FA3'], // the default skin (render/skins.js, Marmalade): primary, secondary, accent; the zone
};

export const LIGHT = {
  SUN_ELEVATION: 22 * DEG,
  SUN_AZIMUTH: 25 * DEG, // to the LEFT of straight downhill
  SUN_COLOUR: '#FFF1DC',
  SUN_INTENSITY: 3.0,
  HEMI_SKY: '#BFD4FF',
  HEMI_GROUND: '#EEF3FF',
  HEMI_INTENSITY: 0.9,
  FOG_DENSITY: 0.0014, // park v2 (was 0.0022)
  PROP_SHADOW: 0.55, // props in shadow: base colour at 55% with a violet shift
  TOON_STEPS: [1.0, 0.72, 0.5],
  OUTLINE_PX: 2.2,
  OUTLINE_RIDER_PX: 3.25, // look plan L3 (was 2.5): the rider's line is the heaviest on screen
  OUTLINE_FADE_END: 70,
  PROPS_FAR: 320, // m: a mountain zone's props further than this are not drawn (park v2 step 6, until the far view)
  SPARKLE_CELL: 0.03,
  SPARKLE_FADE: 30,
  GROOM_SPACING: 0.12,
  GROOM_CONTRAST: 0.06,
};

// ---- Quality tiers and budgets ----
export const QUALITY = {
  // cheapShadow: the snow samples the shadow map with 4 taps (one bilinear texel) instead of 16
  // shadowMap: the near shadow map (park v2); l0Range: the level-0 snow tile radius in m (plan 150, its first
  // fallback 110; step 3 bare snow fitted 110,000 triangles at 130, step 4's features need 110: V2-CHANGES)
  high: { shadowMap: 4096, sparkle: true, particles: 1, riderShadow: 'map', maxPixelRatio: 2, cheapShadow: false, l0Range: 110 },
  medium: { shadowMap: 2048, sparkle: true, particles: 1, riderShadow: 'map', maxPixelRatio: 1.5, cheapShadow: true, l0Range: 90 },
  low: { shadowMap: 1024, sparkle: false, particles: 0.5, riderShadow: 'ellipse', maxPixelRatio: 1.25, cheapShadow: true, l0Range: 90 },
  PIXEL_RATIO_STEP: 0.25,
  SLOW_FRAME_MS: 20,
  SLOW_FOR_S: 2,
};

// Snow level of detail (budget pass): a levelled pad's inside, this far in from its edges, may merge to 2 m and
// 4 m blocks like open snow (it was kept at 1 m as "near a feature": 2,000 triangles per 64 m tile on the Haul Road)
// L1_SPLIT: level-1 cells (110 to 400 m away) within this of a feature split to 2 m (was 6: 17% more level-1 triangles)
export const SNOW_LOD = { PAD_INSIDE: 2.5, L1_SPLIT: 2 };

export const BUDGET = { DRAW_CALLS: 120, TRIANGLES: 250000, DOWNLOAD_MB: 8 };

// ---- Launch model (physics audit, FABLE-PHYSICS-AUDIT.md B.2; src/sim/launch.js) ----
// Up to KNEE x a feature's design speed a launch is a ramp's (upward v sin(lip)); above it the upward speed grows
// only with (v / K)^P and the rest of the speed goes forward. Launch angles are capped at the feature's own lip
// (+ LIP_MARGIN degrees), FLAT_LIP degrees for anything that is not a kicker (rollers, spines, mounds, bare snow).
// The snow-wall rule: a step steeper than WALL_SLOPE degrees into ground standing WALL_HEIGHT m or more WALL_LOOK m
// ahead is a wall, slid along (WALL_SPEED_MUL once per WALL_COOLDOWN s), never climbed.
export const LAUNCH = {
  KNEE: 1.1,
  P: 0.25,
  LIP_MARGIN: 2, // degrees
  FLAT_LIP: 25, // degrees
  FLAT_V: 16, // m/s: the design speed of a take-off that is not a kicker
  DESIGN_V: { WEDGE: 14, S: 12, M: 14, TABLE: 15, L: 17, XL: 20 }, // m/s, for kickers with no `v` or `design`
  // a PERFECT POP off a mountain kicker adds this upward speed by the kicker's size (was 5.4 for every size)
  PERFECT_POP_UP: { WEDGE: 3.0, S: 3.6, M: 4.4, TABLE: 4.4, L: 5.4, XL: 5.4 },
  // phone test 3: a pop off a mountain kicker adds at most this much apex (m) over the kicker's own launch, by size
  // (GIANT: 10 m and higher, the Last Send), and a popped air's apex above the take-off is never over POP_APEX_MAX.
  // Adding a fixed upward speed on top of a big kicker's own launch added 8 m to the Last Send's apex.
  POP_GAIN: { WEDGE: 0.8, S: 1.2, M: 2.0, TABLE: 2.2, L: 3.0, XL: 3.5, GIANT: 2.5 },
  PLAIN_POP_GAIN: 0.4, // a pop out of the gold zone: this share of the PERFECT POP's gain
  POP_APEX_MAX: { WEDGE: 1.5, S: 2.5, M: 3.8, TABLE: 4.2, L: 5.8, XL: 8.5, GIANT: 18 },
  GIANT_H: 10, // m: a kicker this high pops in the GIANT class
  WALL_SLOPE: 60, // degrees (RIDE.SNOW_SLOPE_MAX: the Last Send's 50 degree lip and the cornice stay slopes)
  WALL_HEIGHT: 0.45, // m
  WALL_LOOK: 0.8, // m
  WALL_SPEED_MUL: 0.85,
  WALL_COOLDOWN: 0.6, // s
  POP_AT_LIP: 0.4, // m: a pop on a mountain kicker's run further than this short of its lip goes at the lip
  POP_KEEP: 0.8, // s: and is kept at most this long
  LATE_POP_RELEASE: 0.18, // s after a kicker's lip the lift of a crouch still pops (CROUCH.BUFFER; a tap keeps LATE_POP)
  LATE_POP: 0.12, // s after a kicker's lip a tap still pops (RIDE-TEST.md 2: the tap is read when the finger lifts)
  CASE_SLOPE: 25, // degrees: a landing on a face rising faster than this along the travel is a case (L3)
};

// ---- Air contacts with the park's colliders (physics audit C.4; src/sim/collide.js, src/park/colliders.js) ----
export const COLLIDE = {
  BODY_LEN: 1.7, // m: the body capsule's length (feet to head when upright)
  BODY_R: 0.3, // m: its radius
  BOARD_END: 0.5, // m from the board end: a contact this close to it is the board's
  INVERTED_UP: -0.3, // the body's up axis below this (y) is upside down
  CLOSE: 0.45, // m: no contact this close is a CLOSE CALL
  TAP_CLOSE: 8, // m/s: a board contact closing slower than this is a tap, faster a smack
  TAP_SPEED: 0.92, // across-the-ground speed kept by a tap
  SLIDE_SPEED: 0.6, // and by a ceiling slide's start (the video's 53 to 32 km/h)
  SLIDE_MAX: 1.0, // s: a ceiling slide lasts at most this
  WIRE_SPEED: 0.97,
  ROOF_COS: 0.87, // a contact normal within 30 degrees of up is from above
  ROOF_UP: 3.5, // m/s: a roof tap's bounce
  ROOF_SPEED: 0.95,
  RESTITUTION: 0.2, // a smack reverses the normal part of the velocity at this
  SMACK_KEEP: 0.75, // and keeps this much of the tangential part
  SMACK_AGAIN: 0.5, // s: the same object cannot smack again for this long
  STAGGER: 0.45, // s: the rider's stagger after a smack (r.stagger, for the animation)
  WALL_SMACK: 10, // m/s into an object's face on the snow: a smack (C3)
  TAP_BUFFER: 0.2, // s: a tap gesture this soon before a smack turns it into a tap
  SET_PIECE_REACH: 1.2, // m: an inverted board this far under a set piece's underside is pulled up onto it
  TAP_REACH: 0.5, // m: and this far under any other overhead box's underside (phone test 2: a flip reaches the tap)
  CEILING_SMACK: 6, // m/s: the head or body driven up into an overhead object faster than this is a smack; slower, and
  // any board contact, a tap (phone test 1: a board graze while inverted never knocks the rider back)
};

// The object collision law (junkyard-proto/v2-collide/FABLE-OBJECT-COLLISION-PLAN.md 2.1 and 2.2, stage C1):
// sim/deflect.js. Restitution e, friction f and the share S of the hit a thin object takes, by class.
export const DEFLECT = {
  POLE_MAX: 0.5, // m across: a POLE up to this, a TRUNK to TRUNK_MAX, a WALL above (and every box and fence)
  TRUNK_MAX: 1.5,
  CLASS: {
    wall: { e: 0.5, f: 0.25, S: 1, air: true },
    net: { e: 0.15, f: 0.35, S: 1, air: true }, // the net and chain-link fences: a low bounce
    trunk: { e: 0.35, f: 0.2, S: 1, air: true },
    pole: { e: 0.2, f: 0.15, S: 0.25 }, // never reflects: a nudge and a speed cost
  },
  AIR: { e: 0.3, f: 0.25, S: 1 }, // walls, nets and trunks in the air
  CLIP_MAX: 4, // m/s of impact speed: under this a CLIP (nothing lost but the law's speed)
  BUMP_MAX: 10, // under this a BUMP; at or over it a SMACK, or a KNOCKBACK on the snow when...
  KNOCK_TURN: 120, // ... the travel turns this many degrees or more
  AWAY_BONUS: 10, // degrees more glancing when the thumb steers away from the object at contact
  KNOCK_MIN: 3, // m/s: the knock's back speed, clamped
  KNOCK_MAX: 9,
  KNOCK_TAU: 0.18, // s: its decay
  KNOCK_T0: 0.25, // s: the knock lasts T0 at KNOCK_MIN up to T0 + T1 at KNOCK_MAX
  KNOCK_T1: 0.2,
  RIDER_R: 0.22, // m: the rider's radius on the snow (forgiving: drawn about 0.3)
  GRAZE_DEPTH: 0.08, // m: a contact shallower than this...
  GRAZE_ANGLE: 75, // ... at this many degrees or more is a free graze
  // stage C3: the law on the snow (rider.js objectHit), against the objects that stand on it (GROUND_WALLS)
  LAW: true, // off: today's look-ahead turn along the face and the slide (tests compare)
  SAMPLE: 0.05, // m: the swept test samples the step this finely (the thinnest wall, 0.2 m, is 0.64 m inflated)
  CLEAR: 0.02, // m: placed this far clear of the face after any response
  AGAIN: 0.5, // s: the same object cannot respond again for this long (push out and slide only; a pole is ignored)
  GRACE: 1.0, // s after a spawn or respawn: push out and slide only
  POLE_SHOVE: 0.35, // m: a pole's sideways shove, at most
  BUMP_STAGGER: 0.25, // s
  KNOCK_EXIT: 7, // m/s: the knock's exit speed...
  KNOCK_EXIT_OUT: 20, // ... along the face, this many degrees outward
  KNOCK_EXIT_RAY: 4, // m of exit checked clear (else the other side, else straight back)
  KNOCK_STEER: 0.2, // a steer held over this during the knock picks the exit side
  BOXED_N: 3, // this many knockbacks...
  BOXED_T: 4, // ... inside this many seconds: respawn('boxed')
  AIR_BACK: 4, // m/s: stage C4, a dead-on hit in the air comes back at most this fast across the ground
  // stage C6 (plan 2.2, 2.4): the LINE steps a KNOCKBACK costs (of LINK's 8; a SMACK costs 1, today's rule), and the
  // tap save: a tap inside JIB's WALL_BONK_BEFORE / WALL_TAP_AFTER of a BUMP or SMACK on a WALL or TRUNK is a WALL TAP
  // (or WALL BONK in the air) that keeps TAP_SAVE_KEEP of the speed and costs nothing (a KNOCKBACK is never saved)
  KNOCK_LINE: 4,
  TAP_SAVE_KEEP: 0.92,
  TAP_SAVE_THICK: ['wall', 'trunk'],
  // stage C9: the rideable boxes' sides out of the hop's reach answer with the law too (on the snow and in the air);
  // false: today's look-ahead turn along the wall x0.85 and the air's turn
  BOX_LAW: true,
};

// Collisions stage C7 (FABLE-OBJECT-COLLISION-PLAN.md 3): how a hit feels, by severity (CLIP, BUMP, SMACK, KNOCKBACK).
// SHAKE: chase.shake; SQUASH: the landing squash's weight (FEEL.SQUASH x) and its time (s); ROLL: a roll kick away from
// the object (degrees, over ROLL_T s; the knockback's is its pose, stage C8); SPRAY: snow particles (x quality);
// HAPTIC: ms. KICK: a knockback pushes the camera KICK m away from the object, decaying over KICK_T s. SOUND: the hit
// voice's gain k = clamp(I / SOUND_I, SOUND_K_MIN, 1), at most one every SOUND_GAP s.
export const HITFX = {
  SHAKE: { clip: 0.03, bump: 0.07, smack: 0.14, knockback: 0.2 },
  SQUASH: { clip: 0, bump: 0.25, smack: 0.5, knockback: 0.8 },
  SQUASH_T: { bump: 0.12 },
  ROLL: { clip: 3, bump: 6, smack: 12, knockback: 0 },
  ROLL_T: 0.25,
  SPRAY: { clip: 6, bump: 12, smack: 26, knockback: 40 },
  HAPTIC: { clip: 0, bump: 15, smack: 40, knockback: 80 },
  KICK: 0.25,
  KICK_T: 0.25,
  SOUND_I: 14,
  SOUND_K_MIN: 0.25,
  SOUND_GAP: 0.08,
  DUCK_T: 0.3, // s: a knockback ducks the wind and ride loops
  // stage C8: a tree hit (a BUMP or harder) or a pass through its canopy drops DUMP snow particles (x quality) from the
  // branches, DUMP_Y m above the rider within DUMP_R m; a hit on the snow (a BUMP or harder) leaves a SCUFF m smear of
  // the rider's paint along the face, SCUFF_W m wide
  DUMP: 20, DUMP_R: 1.1, DUMP_Y: [2.2, 3.4],
  SCUFF: 0.6, SCUFF_W: 0.14,
};

// World objects (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md 4.1, stage W1): the sensors of
// src/sim/objects.js and their points in src/sim/score.js. Owner defaults (D1 to D3): the scrap arcs stay, a ring after
// the first on its lane pulls more weakly, the knock groups stay on the track.
export const OBJECTS = {
  ON: true, // the sensors and the object rings run (tests turn them off to compare: rule O8 and the balance)
  RING_MAGNET_FIRST: 1.2, // m/s2: the first ring of each lane (H1 keeps AIR.HOOP_MAGNET, 2)
  RING_MAGNET_LATER: 0.6, // m/s2: the rings after it on the same lane (D2: pays aim)
  RING_DEAD: 0.5, // m: a predicted miss this small gets no pull (the no-input lines thread their rings untouched)
  RIM: 0.9, // m outside the hole: a RIM
  THREAD: 400, // gap
  DIAMOND: 100, // a diamond frame threaded (src/park/diamonds.js), each frame of the run its own entry
  DIAMOND_RUN: 800, // gap: every frame of a diamond run in one air (DIAMOND RUN)
  RIM_POINTS: 100,
  TAP: 200, // a tap in the air (as SCORE.BONK)
  GROUND_TAP: 150, // a ground target touched on the snow
  CLOSE_CALL: 100, // + CLOSE_CALL_NEAR x (1 - d / band): 100 to 200
  CLOSE_CALL_NEAR: 100,
  GATE: 150, // + GATE_SET for each gate of the same set before it in a row
  GATE_SET: 50,
  OVER: 300, // gap (the cable over Sister Two)
  LIMBO: 150, // + LIMBO_LOW when the gap over the head is under LIMBO_LOW_GAP
  LIMBO_LOW: 100,
  LIMBO_LOW_GAP: 1,
  SMASH: 40, // a knocked piece
  STRIKE: 200, // the whole group
  SPRAYED: 150, // a slash within reach of a target (once per target per descent)
  SCRAP: 25, // a token
  SCRAP_LINE: 250, // the whole arc
  GATE_BELOW: 4, // m: a gate counts under this height above the snow
  GATE_SPEED: 8, // m/s: and at this speed or more (round 2 N4, plan 5.3)
  SLALOM_CLEAN: 500, // + SLALOM_PER_GATE x the set's gates: every gate of a set in one pass (round 2 N4)
  SLALOM_PER_GATE: 100,
  // PERFECT POP tier (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.4, stage N1): a target with `tier: 'gold'` sits on the
  // PERFECT POP flight and pays MUL x its kind's points with a GOLD LINE banner; it needs SEP_MIN m (an arc
  // SEP_MIN_ARC) between the PERFECT POP and plain-pop flights at its plane (rule P2). A GOLD ring arms only on a
  // PERFECT POP take-off, with MAGNET m/s2 and a HOLE m hole. METER fills the boost meter as a perfect pop does.
  GOLD: { MUL: 2.5, SEP_MIN: 2.7, SEP_MIN_ARC: 2.4, MAGNET: 0.6, HOLE: 1.5, METER: 0.1 },
};

// The target layer (fun-research/TARGET_LAYER_PLAN.md v2, section 2.2): token arcs on the other maps, named gaps
// with a guide, hidden targets and thread-through lines. The data is in src/park/targets/; the sensors in
// src/sim/targets.js; the looks in src/render/targets.js.
// ARC: an arc's 5 tokens SPACING m apart (3.2 on a flight of 26 m or more, 2.8 from 20 m, 2.4 under), each H_MIN to
//   H_MAX m over the snow, between FRAC of the flight; two arcs on one line LINE_APART m apart (or a kicker between),
//   at most PER_MIN_MAX arcs a minute on a line ride (the Yard's densest lane has 1.53).
// GAP_GUIDE: the dashed guide of a named gap shows to a rider within SHOW_FROM m of the lip, LANE m of the kicker's
//   axis and CONE degrees of its heading: DASHES dashes on a parabola from the lip to the landing mark, its apex
//   APEX_K x the span over the chord (APEX_MIN to APEX_MAX m); a ring of chevrons MARK_R m round the mark and a flag
//   FLAG_H m tall by the lip. SIDE: a `reach` gap's landing within SIDE m of the kicker's axis.
// HIDDEN: found within R m in plan (and 3 m in height); FIRST points the first time ever, AGAIN on a later run (once
//   a run); at least OFF_ROUTE m from every run line.
// LINE: a gate step pays GATE + GATE_SET x (n - 1), the whole line CLEAN + PER_STEP x its steps; a gate counts
//   crossed at most MAX_ABOVE m over the snow.
export const TARGETS = {
  ARC: { N: 5, SPACING: [2.4, 3.2], H_MIN: 3.5, H_MAX: 25, FRAC: [0.15, 0.8], LINE_APART: 250, PER_MIN_MAX: 1.6 },
  GAP_GUIDE: { SHOW_FROM: 70, LANE: 6, CONE: 40, DASHES: 14, APEX_K: 0.25, APEX_MIN: 4, APEX_MAX: 20, MARK_R: 5, FLAG_H: 4, SIDE: 10, FADE: 1 },
  HIDDEN: { R: 2.5, DY: 3, FIRST: 2000, AGAIN: 200, OFF_ROUTE: 28 },
  LINE: { GATE: 150, GATE_SET: 50, CLEAN: 500, PER_STEP: 100, MAX_ABOVE: 15 },
};

// Transfers (junkyard-proto/v2-natural/FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 4.2 rule T7, stage N3): an air off a
// kicker, a lip, a roof or a quarter that lands straight on a rail (not a hop-on, not rail to rail). Scored in
// src/sim/score.js as POINTS x (1 + air / AIR_DIV), family `jib`; a PERFECT POP onto a rail whose `transfer.tier` is
// 'gold' pays GOLD x the same. A rail's `transfer.name` is the banner ("BUZZER TO KERB"), else NAME.
export const TRANSFER = {
  AIR_MIN: 0.5, // s: a shorter air onto a rail is a hop
  POINTS: 500,
  GOLD: 1250,
  AIR_DIV: 2,
  NAME: 'TRANSFER',
};

// ---- Tails: the scarf (rider and trail look plan, section 4; src/render/tails.js, tailsView.js) ----
// One strand from the back of the collar (bone acc0, 3 cm to the rider's right), 0.64 m: the owner found two tails
// of 1.0 and 0.72 m (owner decision 6's default) distracting, so it is shorter, thinner and calmer. The
// numbers of the simulation are documented in tails.js (TAILS_DEFAULTS); the view's below. Colours: the skin's
// accent, the last TIP its primary (skins.js tailColours; the view takes the skin from game.js).
export const TAILS = {
  STRANDS: [{ n: 9, seg: 0.08, splay: 16 }],
  HZ: 60, MAX_STEPS: 3, DAMP: 0.92, DRAG: 8, GRAVITY: 0.35,
  LIFT_DEG: 26, LIFT_FROM: 2, LIFT_FULL: 12, MAX_ELEV: 34,
  FLUTTER_DEG: 7, FLUTTER_FULL: 15, FLUTTER_HZ: 14, FLUTTER_K: 0.9,
  AMBIENT: 1.5, AMBIENT_BELOW: 3, AMBIENT_DIR: [0.8, 0, 0.6],
  STEP_MAX: 0.5, RESET: 3, GROUND_GAP: 0.03, SPHERES: 2,
  // the anchors and the collision spheres, in the bones' own frames (m)
  ANCHOR_BONE: 'acc0', ANCHOR_SIDE: 0.03,
  HEAD: { up: 0.13, r: 0.17 }, CHEST: { r: 0.23 },
  // the view
  WIDTH: 0.07, WIDTH_TIP: 0.08, // m
  ROLL: 0.3, // rad of twist along the strand (with the flutter's phase)
  FORK: 0.92, // the tip is forked from this share of the strand
  TIP: 0.18, // the last share drawn in the primary
  INK_PX: 1.5, INK_MIN: 0.2, // the ink edge: at least INK_PX pixels, at least INK_MIN of the half width
};

// ---- The flow layer (FABLE-FLOW-LAYER-PORT-PLAN.md, 2.2; src/render/flowLayer.js) ----
// One channel for the body's height through a jump: the rider's stretch (1 neutral, under 1 crouched), its forward
// pitch and its arms. While the layer is on it owns the hips' height and the spine's pitch (the old height layers
// yield); `?flowlayer=0` switches it off and gives back today's body. M: measured in the study, O: our tuning in
// the main game, P: changed for the prototype.
export const FLOWLAYER = {
  ON: true,
  // the stage the layer is built to (the port's PRs): 1 steps it and owns nothing, 2 the landing (the load, the absorb, the
  // hold, the recover), 3 the crouch and the pop, 4 the carve, 5 the air and the arms. Deleted with the flag in F6
  STAGE: 5,
  // GAIN: how much more the body reads on a phone than the study measured (1: as measured): scales the depth of the landing's
  // absorb and load, the crouch, the carve and the arms' lift. GAIN_FLOOR: the stretch it never goes under
  // (movement port, coin 11 Dec "fix them": 1, the pose data's own depth; the 1.5 of the visibility pass is ?flowgain=1.5)
  GAIN: 1, GAIN_MAX: 0.6, GAIN_FLOOR: 0.5, // (visibility pass: 1.25 was not seen on a phone; ?look=big is 2.4)
  LEG_TRAVEL: 0.38, LEG_REACH: 0.2, // m of hips per unit of stretch under 1 (P, main 0.40), over 1 (O)
  STRETCH_MIN: 0.5, STRETCH_MAX: 1.4, // O (main 0.50 / 1.40): the IK's soft floor is never what stops a landing
  TUCK_KEEP: 0.35, // P: the share of the speed tuck's and the gold zone preload's own height drop that is kept
  SUB_DT: 1 / 240, // s: the springs' fixed sub-step (30 and 120 frames a second alike, J23)
  // spring settle times (s) and damping ratios by what the target is
  SETTLE: { ground: 0.05, crouch: 0.09, pop: 0.045, air: 0.16, prepare: 0.10, absorb: 0.06, recover: 0.2, pitch: 0.4, arms: 0.25, off: 0.1 },
  ZETA: { ground: 0.62, crouch: 0.62, pop: 0.7, air: 1, prepare: 1, absorb: 0.8, recover: 0.75, off: 1 },
  // the crouch: decision 7 (deepen to 0.61 so the head still drops 20 cm); no decay (decision 3: the charge is a hold)
  // (movement port: Shredders' PrepareStraight 0.62 m over its neutral 0.94 m; was 0.61, the raw metres)
  CROUCH_STRETCH: 0.66, WINDUP_RISE: 0.25, WINDUP_DECAY: 0, WINDUP_DECAY_T: 0.4, // M, M, P, O
  PULL_SHARE: 0.5, // the finger's pull counts this much of a full crouch, at once (the coil's own: ANIM.COIL_PULL)
  // the pop: the weight each take-off kind plays at (the ollie clip's own, riderAnim.js), the stretch it runs to
  POP_KIND: { pop: 1, 'perfect-pop': 1, 'rail-end': 0.6, lip: 0.6, quarter: 0.6, push: 0, drop: 0, other: 0.4 },
  POP_START: 0.96, POP_STRETCH: 1.14, KICKER_STRETCH: 1.33, // (POP_STRETCH, movement port: the Ollie's 1.075 m over 0.94; was 1.22. KICKER_STRETCH is ours, no clip)
  POP_TIME: 0.15, POP_PEAK: 0.6, TURN_AT: 0.6, // M, M, M, O, O
  // the air; the tuck only matters if the trick gate is opened later (decision 10)
  AIR_STRETCH: 0.90, TUCK_STRETCH: 0.72,
  // before landing: the legs load (decision 4) from LAND_AT s out (the circle's clock, rider.landView().left)
  PREPARE_AT: 0.5, PREPARE_STRETCH: 0.80, PREPARE_RAMP: 0.22, PREPARE_MIN_AIR: 0.2,
  LAND_HOLD: 0.80, // M: the held pose after a landing (movement port: _LandIdle2's 0.755 m over the neutral 0.94; was the raw 0.755)
  // the landing by grade: extra depth under the held pose (stretch), the way down (s), the spring, the hold, the recover
  LAND_DEPTH: { STOMPED: 0.05, GOOD: 0.03, CLEAN: 0, PERFECT: 0, SKETCHY: 0.09, HARD: 0.13 },
  LAND_SETTLE: { STOMPED: 0.045, GOOD: 0.06, CLEAN: 0.06, PERFECT: 0.06, SKETCHY: 0.07, HARD: 0.06 },
  LAND_ZETA: { STOMPED: 0.9, GOOD: 0.8, CLEAN: 0.8, PERFECT: 0.8, SKETCHY: 0.5, HARD: 0.8 },
  ABSORB_TIME: { STOMPED: 0.10, GOOD: 0.15, CLEAN: 0.15, PERFECT: 0.15, SKETCHY: 0.18, HARD: 0.20 },
  HOLD_TIME: { STOMPED: 0.25, GOOD: 0.30, CLEAN: 0.30, PERFECT: 0.30, SKETCHY: 0.25, HARD: 0.35 },
  RECOVER_TIME: { STOMPED: 0.25, GOOD: 0.30, CLEAN: 0.30, PERFECT: 0.30, SKETCHY: 0.70, HARD: 0.45 },
  FIGURE_SQ: 0.14, // visibility pass: the figure's squash and stretch about the feet per unit of stretch away from 1 (?look=big)
  HOLD_CREEP: 0.2, // the graded hold rises by this share of its depth over the hold (T3)
  ABSORB_RAMP: 0.025, // s: the absorb's target eases in from where the body is (a touchdown inside a frame moves the same at 30 and 120 fps)
  IMPACT_FROM: 5, IMPACT_FULL: 20, IMPACT_DEPTH: 0.10, // m/s into the slope's normal, and the most it adds (P, provisional)
  HOP_FROM: 0.2, HOP_FULL: 0.8, HOP_MIN: 0.28, // s of air: a short hop gets 35% of the absorb, a 0.8 s air all of it
  // the carve (F4): low through light turns, taller at full lean, gated so straight stays tall
  // (CARVE_LOW, movement port: CarveLeft's 0.66 m over the neutral 0.94; was the raw 0.66)
  CARVE_LOW: 0.70, CARVE_HIGH: 0.85, CARVE_GATE: 0.2, CARVE_V_FROM: 3, CARVE_V_SPAN: 10, CARVE_GATE_T: 0.22, CARVE_T: 0.10,
  // the spine's forward pitch targets (rad), added to the stance's own
  PITCH: { crouch: 0.28, edge: 0.05, pop: -0.05, air: 0.08, tuck: 0.12, prepare: 0.20, absorb: 0.30, hold: 0.18 },
  // the arms' lift targets (rest 0.3; the output is relative to it)
  ARMS: { rest: 0.3, edge: 0.1, pop: 0.55, popKick: 0.3, air: 0.7, tuck: -0.3, prepare: 0.15, land: 0.15 },
  ANGULATE: 0.62, // CARVE.ANGULATE while the layer owns the height (was 0.45)
  // (rider jank J17b) on the snow, deep in a toe turn, the spine leans back by this much more of the roll at the cap,
  // eased in from TOE_FROM of the cap: the stance's own spine leans over the toes, so the head hung 65.2 cm out on a
  // toe turn (61.4 with it, 63.8 at the cap). The posture test (tests/riderAnim.test.mjs: the spine within 21 deg
  // of its own 13) allows 0.22
  ANGULATE_TOE: 0.2, TOE_FROM: 0.35,
  ARMS_GAIN: 0.6, ARM_LIFT: 0.9, // the share added onto the clips', rad of the upper arm per unit
  STAGE_OUT_T: 0.4, REF_EASE_T: 0.3, // s: a phase handed back to the old body, the frozen reference eased back to the live one
  OWN_T_FAST: 0.04, // s: the crouch and the pop take the body over this fast (the finger moves the rider inside 50 ms)
  OWN_T: 0.15, OWN_T_AIR: 0.40, // s: the ownership spring on the snow, in the air (0.30 was needed for J4)
  DEBUG: false, // ?flowdebug=1: the phase, stretch and ownership on the HUD
};

// ---- The trick layer (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN.md 4; src/render/trickFlow.js) ----
// The rotating air, the grab's timing, the take-off's throw, the head's aim and the reach and the graded landing, as one pure
// module the animator reads from; `?tricklayer=0` gives back today's body exactly. STAGE (1 to 6) lets each PR apply only its
// phases, as FLOWLAYER.STAGE did: 1 the module steps and owns nothing, 2 the head, 3 the landing, 4 the rotation, 5 the grabs, 6 the
// take-off. GAIN scales every offset from its neutral (?trickgain=, 0.6 to 1.6) before the safety clamps. Deleted with the flag in T8.
export const TRICKLAYER = {
  ON: true, STAGE: 4, GAIN: 1.4, GAIN_MIN: 0.6, GAIN_MAX: 3.0, // (visibility pass: was 1.0 and 1.6; ?look=big is 2.4)
  DEBUG: false, // ?trickdebug=1: the phase, tuck, pull and gain on the HUD
  // the tuck curve over the rotation (4.3)
  TUCK_IN: 0.16, TUCK_ZETA: 0.9, // s, the spring that brings the tuck in
  OPEN_MIN: 0.18, OPEN_MAX: 0.34, OPEN_SHARE: 0.3, // s: the open's length, a share of the trick's length
  FILL_RATE_MIN: 90, // deg/s: the rate floor `te` is read at
  TUCK: { spin: 0.76, cork: 0.70, rodeo: 0.70, flip: 0.64 }, // the stretch asked at the tuck's hold (the plain air's is FLOWLAYER.AIR_STRETCH)
  TUCK_HOLD_EXTRA: -0.04, HOLD_RATE: 600, // a held trick (over HOLD_RATE deg/s) tucks tighter
  TUCK_PITCH: { spin: 0.10, cork: 0.20, rodeo: 0.14, flip: 0.30 }, // rad, added to the air's pitch
  TUCK_W: { spin: 0.6, cork: 0.85, rodeo: 0.85, flip: 1.0 }, // the flip-tuck clip's weight at the full tuck
  SPIN_ARMS_W: { spin: 0.5, cork: 0.3, rodeo: 0, flip: 0 }, // the spin clips' weight
  OPEN_STRETCH: 1.00, OPEN_PITCH: 0.02, SPREAD: 0.85, SPREAD_T: 0.22, SPREAD_ZETA: 0.5,
  SHORT_FROM: 0.35, SHORT_SPAN: 0.4, // s: a trick under SHORT_FROM s long gets none of its depth, over FROM + SPAN all of it
  TRAIL: 0.314, TRAIL_W: 14, TRAIL_ZETA: 0.45, TRAIL_RATE: 400, // rad: the arms hang back about the body's up axis (18 deg); the spring
  CHECK: 0.28, CHECK_AT: 0.12, CHECK_T: 0.3, // rad (16 deg): the chest against the turn as it stops, keyed on `te`
  // the throw (4.4)
  WIND: 0.244, WIND_T: 0.07, THROW_T: 0.25, LEAD_THROW: 0.454, LEAD: 0.21, BOARD_TRAIL: 0.21, // rad (14, 26, 12 deg)
  TIER_K: [0.6, 0.8, 1.0, 1.2], // LATE, POPPED, SET, WOUND
  FLIP_WIND: 0.175, // rad: a flip's chest and head back before the chin comes in
  RAIL_OUT_T: 0.4, PIPE_K: 0.5,
  // the head (4.5)
  HEAD_YAW_MAX: 1.4, SPOT_CONE: 1.745, SPOT_OMEGA_MAX: trickSpeed(500), HEAD_LEAD: 0.61, SPOT_LAST: trickTime(0.6), HEAD_AFTER: trickTime(0.6), // rad, rad, deg/s, rad, s (on the trick clock)
  HEAD_PITCH: [-0.785, -0.175], HEAD_PITCH_NONE: -0.436, HEAD_FLIP_IN: 0.35, HEAD_FLIP_BACK: -0.436, FLIP_CHIN_SHARE: 0.55,
  SWITCH_OPEN: 0.9, HEAD_YAW_SWITCH: 1.57, // rad: riding or landing switch (the chest sits about 174 deg from the travel, not the plan's 130): the chest opens toward it by this much and the head turns up to this far
  // the grab (4.6)
  PULL_T: 0.16, HAND_DELAY: 0.05, PEAK_OVER: 1.10, PEAK_ZETA: 0.55, PEAK_T: 0.2, PULL_AIR_FROM: 0.45, PULL_AIR_SPAN: 0.45,
  UNWIND_AT: 0.57, UNWIND_T: 0.5, READY_KNEE: 0.02, READY_HAND: 0.05,
  // before landing (4.7)
  REACH_AT: 0.5, REACH_RAMP: 0.25, REACH_STRETCH: 0.97, SOFT_AT: 0.12, SOFT_STRETCH: 0.92, REACH_PITCH: 0.14, REACH_SPREAD: 0.75, ARMS_OPEN: 1.6, // arms value at spread 1 (flow ARMS air 0.7)
   REACH_MIN_AIR: 0.8, LEVEL_T: 0.2,
  // the absorb by grade (4.7): bottom stretch asked, the way down (s), the spring's damping, the spine added (rad), the squash share, the hold (s), the way up (s), the rebound
  LAND: {
    STOMPED: { bottom: 0.60, down: 0.08, settle: 0.03, zeta: 0.9, spine: 0.38, squash: 1.0, hold: 0.12, up: 0.25, rebound: 1.04, reboundAt: 0.38, reboundZeta: 0.55 },
    GOOD: { bottom: 0.66, down: 0.12, settle: 0.06, zeta: 0.8, spine: 0.30, squash: 0.75, hold: 0.22, up: 0.30, rebound: 1, reboundAt: 0, reboundZeta: 0.8 },
    PERFECT: { bottom: 0.70, down: 0.16, settle: 0.06, zeta: 0.8, spine: 0.22, squash: 0.5, hold: 0.30, up: 0.30, rebound: 1, reboundAt: 0, reboundZeta: 0.8 },
    CLEAN: { bottom: 0.70, down: 0.16, settle: 0.06, zeta: 0.8, spine: 0.22, squash: 0.5, hold: 0.30, up: 0.30, rebound: 1, reboundAt: 0, reboundZeta: 0.8 },
    SKETCHY: { bottom: 0.62, down: 0.18, settle: 0.07, zeta: 0.5, spine: 0.30, squash: 0.7, hold: 0.20, up: 0.70, rebound: 1, reboundAt: 0, reboundZeta: 0.5 },
    HARD: { bottom: 0.50, down: 0.20, settle: 0.06, zeta: 0.8, spine: 0.42, squash: 1.0, hold: 0.35, up: 0.45, rebound: 1, reboundAt: 0, reboundZeta: 0.8 },
  },
  BIG_K: 1.15, BIG_AIR: 2.0, // the hop factor continues to this at BIG_AIR s of air (ANIM.BIG_AIR)
  ROT_DEPTH: 0.03, ROT_SPINE: 0.06, ROT_FULL: 12.566, // rad of stretch and spine at 720 deg landed or more
  SETTLE_TWIST: 0.314, SETTLE_PER: 0.105, SETTLE_T: 0.35, SETTLE_ZETA: 0.5, // rad (18 deg at most, 6 per 180), the chest's carry-on after a landed rotation
  FLIP_SETTLE: 0.14, // rad (8 deg) on the pitch axis after a flip
};

/**
 * Visibility pass: ?look=big, the strongest settings in one go for A/B on a phone (arcade exaggeration, not realism). Every number is the
 * shipped default raised: the layers' gains, the figure's squash and stretch, the pop's stretch, the reach, a closer portrait camera.
 * `node tools/rider-beats.mjs` measures each beat in px on the phone render.
 */
export function applyLook(name) {
  if (name !== 'big') return false;
  FLOWLAYER.GAIN = 2.4; FLOWLAYER.GAIN_MAX = 0.62; FLOWLAYER.FIGURE_SQ = 0.3; FLOWLAYER.POP_STRETCH = 1.4;
  TRICKLAYER.GAIN = 2.4; TRICKLAYER.REACH_STRETCH = 1.04; TRICKLAYER.ARMS_OPEN = 2.0;
  FEEL.SQUASH = 0.3;
  CAMERA.PORTRAIT.RIDE = { dist: 2.5, height: 1.9 }; CAMERA.PORTRAIT.AIR = { dist: 3.0, height: 2.1 }; CAMERA.PORTRAIT.HFOV_MIN = 50;
  return true;
}

// Rider animation overhaul (/mnt/project-files/junkyard-proto/v3-pose-anim/PLAN.md): the pose animator
// (src/render/poseAnim/) shows the rider's body. ON false (?anim=old, or ANIM: OLD on the pause panel) shows the old clip
// animator and its layers exactly as before; the switch is live mid-run
export const POSEANIM = {
  ON: true,
  // deg: the carve's board roll while the pose animator draws (Shredders' carve clips: 45); null keeps CARVE.ROLL_MAX
  // (27). ?carveroll=45 in the URL for the clips' own angle. 45 at every full steer read as a comic slant (the owner,
  // 2026-12-06): 45 is their deepest carve, not their usual one (RideSettings.RadialLean 22; about 30 in their footage)
  // (movement port, coin 11 Dec "fix them": Shredders' ActionRotationAngles Carve 40, slow 20; 30 since 6 Dec)
  CARVE_ROLL: 40,
  // move variants (/mnt/project-files/move-variants/PLAN.md, slice 1: Indy, tail grab, spin shape, clean landing): each
  // move shows today's look or one of its sub-branches, picked by condition then a seeded hash (render only; the sim,
  // score and grades never see it). ON on this test branch (the plan's default is off); ?variants=0 turns it off,
  // ?variants=1 on, ?variant=<id> forces one sub-branch (main: every main branch), ?vseed=<int> another seed,
  // ?variantdebug=1 the on-screen readout. Read when the animator is made (a reload changes it)
  VARIANTS: true,
  VARIANT_SEED: 1,
  // the head look (poseAnim/index.js LOOK.AIM, headLook): the head aimed in the body's frame at the snow ahead (level,
  // looking down 16 to 40 deg), the neck taking the chest's fold, instead of a typed angle on the chest (which rode
  // the fold: in the crouch the head lay 53 deg onto the shoulder). ?head=0 for the typed head (A/B). Read every frame
  HEAD_LOOK: true,
};

// Backcountry flow S3: the snowmobile tow (Glacier only: `PARAMS.sled`). "confirmed" = the game's own code defaults (ActionSnowmobile, SnowmobileController); "guess" and "ours" are ours.
// The game's speeds are mapped into ours through gravity, as the Glacier's design speeds are (layout/real/adapt.js: GRAVITY 15 ours vs 10 real, SPEED_FACTOR sqrt(1.5))
const SLED_REAL_V = Math.sqrt(15 / 10);
export const SLED = {
  START_MAX_SPEED: 16.667 * SLED_REAL_V, // m/s (20.4); real MAX_RIDER_SPEED_TO_START 16.667 (confirmed), mapped
  FLAT_MAX_DOWN: 8,        // degrees: mean slope along the heading over the next 20 m no steeper downhill than this (ours)
  CLEAR_AHEAD: 15, CLEAR_CONE: 30, // m, degrees either side: no rail entry, kicker foot, solid, tree, pole or fence in it (ours)
  CLEAR_ROUND: 6,          // m all round (ours)
  SOLID_R: 1.6,            // m: S5, a solid (trunk, pole, post, box corner) this close to the sled lets the tow go (sled half-width 0.5 + trunk 0.5 + a margin; ours)
  INTRO_DIST: 10,          // m behind, on the grab side; real MAX_INTRO_DISTANCE (confirmed)
  INTRO_TIME: 0.75,        // s for the sled to pass the rider (video: 1.75 to about 2.5 s)
  GRAB_TIME: 0.5,          // s; real GrabAnimationTime (confirmed)
  ROPE: 7, ROPE_MIN: 5, ROPE_MAX: 9, // m (video estimate; real values not extracted)
  SPEED: 22, SPEED_MIN: 16, SPEED_MAX: 25 * SLED_REAL_V, // m/s: normal, thumb held down, cap (30.6); 25 = real RiderMaxSpeed (confirmed), mapped; 22 and 16 are our own (fitted in our units, not mapped)
  ACCEL: 6,                // m/s^2 (guess: at speed about 2 s after the grab, as in the video)
  RIDER_INERTIA: 0.33,     // s, rider speed follows the sled's (real RiderInertia, confirmed value, meaning assumed)
  LATERAL: 2.0, LATERAL_RATE: 2.0, // m swing either side (real LateralFreedom, confirmed), m/s
  TURN: 0.8,               // rad/s at full steer: the player steers the sled (the real sled is player-driven; rate is ours)
  MIN_TIME: 1.0,           // s before a release is accepted; real ACTION_MIN_DURATION (confirmed)
  MAX_TIME: 8,             // s (ours)
  RELEASE_KICK: 1.0,       // m/s forward on release; real ReleaseImpulse 1.0 (confirmed value, unit assumed)
  COOLDOWN: 2.0,           // s; real CooldownDuration (confirmed)
  AUTO_FEATURE_TIME: 1.0,  // s of travel: a rail entry or kicker foot this close ahead on the sled's line releases (ours)
  AUTO_STEEP: 14, AUTO_STEEP_TIME: 0.6, // degrees downhill for this long: you no longer need it (ours)
  AUTO_AIR: 0.25,          // s off the ground releases (real ReleaseOnJump)
  GROUND_GAP: 6,           // m; real MAX_GROUND_DISTANCE (confirmed): sled or rider this far above the snow ends it
  OUTRO_TIME: 3,           // s the sled is drawn peeling away (real 15 s; shorter for the triangle budget)
  EDGE: 20,                // m from the region edge: not offered, and releases
  EVERY: 6,                // steps between availability checks (20 Hz)
};
// reason codes of `r.sled.reason` (0 = ready)
export const SLED_WHY = { READY: 0, MODE: 1, FAST: 2, STEEP: 3, CLOSE: 4, COOLDOWN: 5, EDGE: 6, BUSY: 7 };
export const SLED_WHY_TEXT = ['', '', 'TOO FAST', 'TOO STEEP', 'TOO CLOSE', 'WAIT', 'TOO NEAR THE EDGE', ''];

/**
 * Rails 2 (?rails=2, plan "Rail spin-on and rail tricks"): every rail the air commits to is a promised lock, and the stance comes from the flight.
 * Off by default: nothing changes until the phone check passes. Maps override COMMIT with PARAMS.play.railCommit.
 */
export const RAILS2 = {
  ON: false,
  COMMIT: 1.5, // m: a rail the predicted path passes within this is the air's target, and the lock on it is promised (today 0.5 m, 0.8 m on a hop)
  LOCK_ABOVE: 0.55, LOCK_BELOW: 0.7, // m: the lock window's height for a committed rail
  SPEED_KEEP: 0.7, // the speed along the rail is never under this share of the arrival speed
  MIN_LEFT: 0.5, // m of rail needed ahead of the lock point
  TURN_TIME: 0.18, // s a quarter turn on the rail takes (the 180 switch-up is two of them in 0.36 s)
  TURN_ACCEL: 120, // rad/s2: how fast the turn speeds up and stops, so chained and reversed turns keep a continuous speed
  LATE_OUT: 0.1, // s after the rail ends in which a side swipe still counts as the spin out
  TURNS_COUNTED: 2, // turns that count toward the rail multiplier on one rail
};
export function setRails2(on) { RAILS2.ON = !!on; return RAILS2.ON; }
