// Turns gestures into simulation input and visible actions, per the plan's gesture map. Pure: no DOM, so tests
// drive it with recorded traces.
//
//   const c = createControl(source);   // source: { drain(), steer(), holding(), press(), grab() }
//   c.input(rider) -> { steer, pop, tap, flick, slash, press, flipPress, hold, grab }   // once per simulation step
//   c.actions                          // [{ type: 'carve', dir }] gestures that read as a carve, for the display
//
// Riding: a tap or flick up pops, flick down slashes, a sideways flick reads as a carve, a drag down presses.
// In the air: a tap is a shifty, a flick starts a trick sized to the air, a hold goes bigger and grabs.
// On a rail: a tap or flick up pops off, a sideways or diagonal flick pops off with a spin, flick down swaps nose
// and tail press, a drag down presses. On the tow: a tap or flick up lets go with a pop. Anywhere: a double tap
// spends a full boost meter (fun pass 1d).
//
// Trick depth stage 0 (FABLE-TRICK-DEPTH-PLAN section 2): more fields, read by nothing in the rider yet, so the
// game plays as before. Every field above keeps its meaning.
//   pressDir  'up' | 'down' | null: the press the steering finger holds (source.pressDir)
//   switchUp  one step: flick down on a rail (the same step as flipPress, which it replaces in stage 1)
//   butter    one step, 'left' | 'right': a side or diagonal flick on the snow from a press (the flick's `press`)
//   preFlick  one step, a direction: a side or diagonal flick on the snow with no press (the pre-wind buffer's input)
//   release   one step, 'up' | 'down': the pressing finger lifted (decision 3: a charged press then pops)
//   popPress  with pop from a flick up: the press that flick came from (a flick resets the anchor, so pressDir is
//             already null that step; a tap pop from a press still sees pressDir)
//   grabCell  the 8-way grab while holding (source.grabCell); `grab` the old 4-way one (tests, the debug sheet)
//   grabDir, grabPlace  control review C2 (when the source has grabDir): the drag direction and the second
//             finger's place; the rider names the grab from them by board geometry (tricks.js grabOf)
//
// Control review C1 (FABLE-CONTROL-SCHEME-REVIEW 3.6, 4.1): the take-off.
//   lean      the finger's lean, always whole (the rider reads the approach's carve from it)
//   steer     the lean, halved (SET.STEER_SCALE) in the set zone: the last SET.WINDOW s of a kicker's run, so
//             a carve into the lip sets an edge without bending the line. The autopilot does not come through here.
//   popDir    with pop: a flick up-left or up-right on a kicker's run or out of a duck pops and starts that spin
//             (elsewhere a diagonal on the snow stays a carve and a pre-wind). The swipe never aims the launch.
//
// Control review L1 (section 5): the landing touch.
//   land      one step: a finger went down (any mode; the rider judges it against the touchdown)
//   popTap    with pop: the pop came from a tap (a tap just after a touchdown is a late landing tap, not a pop)
//
// Air plan A1 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN 1.4): a flick down on plain snow that the recogniser turned into
// a press is no flick and no SLASH: the recogniser emits `press-kick`, which is `pressKick` here, one step, and the
// press is on from that step.
//   pressKick one step: a tail press started by a slide down (scores at least JIB.PRESS_MIN if lifted at once)
//
// Air plan G1: with AIRFLOW.TAP_GRAB and a source that knows the screen (source.screen() { w, h }), a tap in the air is
// not a shifty: it is `grabTap` { row, col }, one step, the quarter it touched (the rider latches that grab).
//
// Pipe plan P2 (FABLE-PIPE-CONTROLS-PLAN 2.3): on the way up a wall (r.wallRide, ws > 0) or just before a locking
// wall's foot (r.wallAhead), a flick up-left or up-right pops with `popDir`, and a slow swipe up that stays on the glass
// pops on the step its press turns 'up' (the pressDir edge).
//
// Pipe plan P4 (2.6): on the way up a wall, a flick away from it (on a wall on the rider's left: right or down-right;
// on the right: left or down-left) or straight down is `push` (that direction), one step: the push-off (down: a
// cutback). It is not a carve, a pre-wind or a slash there.
import { BOOST, SET, AIRFLOW, PIPE, CONTROLS, CROUCH, SHRED_AIR } from '../config.js';
import { placeOf } from './gestures.js';
import { ilog } from './inputlog.js';

export function createControl(source) {
  const actions = [];
  const c = {
    actions,
    lastTouch: -Infinity,
    lastTapAt: -Infinity,
    lastTapSide: null,
    pressWas: null,
    input(r) {
      // Throw and Hold (PLAN-popular-tricks D1): on when the config and the source (the game) both ask for it
      const throwMode = !!(CONTROLS.THROW && source.throwOn && source.throwOn());
      const wind = [];
      let stickUp = false, still = false, stillUp = false, stickTweak = false, flickLen = null;
      let pop = false, tap = false, flick = null, slash = false, flipPress = false, boost = false, sled = false;
      const toWall = r.mode === 'RIDE' && ((r.wallRide && r.wallRide.ws > 0) || !!r.wallAhead);
      let releaseMs, airRelease = false, switchUp = false, railSpin = null, butter = null, preFlick = null, release = null, popPress = null, popDir = null, land = false, popTap = false, pressKick = false, grabTap = null, push = null;
      // (or just back off its lip from a lip slash, or just past a carve's top, within LATE_POP: a flick read just after
      // still pushes)
      const wr = r.mode === 'RIDE' ? r.wallRide : null;
      const upWall = wr && (wr.ws > 0 || (wr.slash && r.time - wr.slash.t <= PIPE.LATE_POP) || (wr.topAt != null && r.time - wr.topAt <= PIPE.LATE_POP)) ? wr : null;
      for (const e of source.drain()) {
        if (throwMode && r.mode === 'AIR') {
          // in the air the right thumb throws (flick, wind) and the left thumb is the stick (tap, swipe, press)
          if (e.type === 'wind') { wind.push(e.axis); continue; }
          if (e.type === 'stick') { grabTap = { stick: e.dir, side: 'hold', ...(e.lb ? { lb: true } : {}) }; c.lastTouch = r.time; continue; }
          if (e.type === 'stick-tweak') { stickTweak = true; continue; }
          if (e.type === 'stick-up') { stickUp = true; continue; }
          // (slice 2) the throw thumb put down and kept still (CONTROLS.STILL_MS), and its lift
          if (e.type === 'still') { still = true; continue; }
          if (e.type === 'still-up') { stillUp = true; continue; }
        }
        if (e.type === 'down' || e.type === 'tap' || e.type === 'flick') c.lastTouch = r.time;
        if (e.type === 'press-kick') { if (r.mode === 'RIDE') pressKick = true; continue; }
        if (e.type === 'down') { land = true; continue; }
        if (e.type === 'boost') { boost = true; continue; }
        if (e.type === 'sled') { sled = true; continue; } // S3: the T key (the HUD button sets `sled` in game.js)
        if (e.type === 'release') {
          if (r.mode !== 'AIR') { release = e.dir; releaseMs = e.ms; }
          // (make duck and pop never miss, rule A: the lift of a real crouch read in the air is passed on, to be kept; the rider decides)
          else if (e.dir === 'down' && CROUCH.BUFFER && !(e.ms < CROUCH.RELEASE_MS)) airRelease = true;
          else if (e.dir === 'down') ilog.note('airborne', `${Math.round((r.airTime || 0) * 1000)} ms into the air`);
          continue;
        }
        // fun pass 1d: a second tap within BOOST.DOUBLE_TAP_MS is the burst, not a pop or a shifty
        if (e.type === 'tap') {
          const at = Number.isFinite(e.t) ? e.t : r.time * 1000;
          // (only with a full meter: otherwise two quick taps stay a pop and a shifty)
          // (slice 2) in the air the two thumbs' taps are the two hands: a tap from the other side than the last is never the burst
          const tapSide = throwMode && r.mode === 'AIR' ? (e.side || 'throw') : null;
          const twoThumbs = !!tapSide && !!c.lastTapSide && tapSide !== c.lastTapSide;
          if (!twoThumbs && at - c.lastTapAt <= BOOST.DOUBLE_TAP_MS && (r.meter ?? 0) >= BOOST.COST) { boost = true; c.lastTapAt = -Infinity; continue; }
          c.lastTapAt = at; c.lastTapSide = tapSide;
        }
        if (e.type === 'tap') {
          if (throwMode && r.mode === 'AIR') { grabTap = { stick: 'tap', side: e.side || 'throw' }; continue; } // (slice 2: which thumb tapped)
          const size = AIRFLOW.TAP_GRAB && r.mode === 'AIR' && source.screen ? source.screen() : null;
          const place = size && Number.isFinite(e.x) ? placeOf(e.x, e.y, size) : null;
          if (place) grabTap = place;
          else if (r.mode === 'AIR') tap = true;
          else { pop = true; popTap = true; }
        } else if (e.type === 'flick') {
          if (r.mode === 'AIR') { if (!(throwMode && e.side === 'hold')) { flick = e.dir; flickLen = Number.isFinite(e.dx) ? Math.hypot(e.dx, e.dy) : null; } }
          else if (r.mode === 'GRIND') {
            const rail = r.grind && r.grind.kind === 'rail';
            // Throw and Hold on a rail (coin, 7 Dec): the hold thumb's side swipe is a lean (the slides), never a hop off; the
            // throw thumb's side flick spins the rider ON the rail, half a turn a flick, until the rail's pop zone, where it
            // spins him off as before
            const side = e.dir === 'left' || e.dir === 'right' || e.dir === 'down-left' || e.dir === 'down-right';
            if (throwMode && rail && e.side === 'hold' && (side || e.dir === 'up-left' || e.dir === 'up-right')) continue;
            if (throwMode && rail && e.side !== 'hold' && side && !r.grind.zone) { railSpin = e.dir.includes('left') ? 'left' : 'right'; continue; }
            if (e.dir === 'down') { flipPress = rail; switchUp = rail; }
            else if (e.dir === 'up') { pop = true; popPress = e.press || null; }
            else if (rail) flick = e.dir;
          } else if (e.dir === 'up') { pop = true; popPress = e.press || null; }
          else if (upWall && !e.dir.startsWith('up') && (e.dir === 'down' || (e.dir.includes('left') ? -1 : 1) === -upWall.g.side)) push = e.dir;
          else if (e.dir === 'down') slash = true;
          else if (SET.DIAG_POP && (e.dir === 'up-left' || e.dir === 'up-right') && (r.kickerRun || e.press === 'down' || toWall)) {
            pop = true; popDir = e.dir; popPress = e.press || null;
          } else {
            actions.push({ type: 'carve', dir: e.dir });
            if (e.press) butter = e.dir.includes('left') ? 'left' : 'right';
            else if (e.quiet !== false && !(throwMode && e.side === 'hold')) preFlick = e.dir; // (Throw and Hold: a steering swipe is no pre-wind) // a swipe in a run of steering is not a pre-wind
          }
        }
      }
      const lean = source.steer();
      const pd = source.pressDir ? source.pressDir() : null;
      if (pd === 'up' && c.pressWas !== 'up' && toWall) pop = true; // pipe plan P2: the slow swipe up kept down
      c.pressWas = pd;
      return {
        steer: r.mode !== 'AIR' && r.setZone ? lean * SET.STEER_SCALE : lean, lean, popDir, land, popTap, pop, tap, flick, slash, flipPress, boost, sled,
        press: source.press ? source.press() : false,
        pressDir: pd,
        popPress, switchUp, railSpin, airRelease, releaseMs, butter, preFlick, release, pressKick, grabTap, push,
        grabCell: source.grabCell ? source.grabCell() : null,
        // (air moves rebuild) Throw and Hold in the air: the throw thumb kept down after its flick holds the stick (the
        // Shredders air's tuck); before this the hold was always off in the air, so no held flick ever tucked
        hold: throwMode && r.mode === 'AIR' ? !!(SHRED_AIR.ON && source.throwHeld && source.throwHeld()) : source.holding ? source.holding() : false,
        grab: source.grab ? source.grab() : null,
        // control review C2: with grabDir in the source, tricks.js names the grab by board geometry (grabOf)
        ...(throwMode ? { throwMode: true, wind, stickUp, still, stillUp, stickTweak } : {}),
        flickLen,
        ...(source.grabDir ? { grabDir: source.grabDir(), grabPlace: source.grabPlace ? source.grabPlace() : null } : {}),
      };
    },
  };
  return c;
}
