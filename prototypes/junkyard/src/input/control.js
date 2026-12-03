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
import { BOOST } from '../config.js';

export function createControl(source) {
  const actions = [];
  const c = {
    actions,
    lastTouch: -Infinity,
    lastTapAt: -Infinity,
    input(r) {
      let pop = false, tap = false, flick = null, slash = false, flipPress = false, boost = false;
      for (const e of source.drain()) {
        if (e.type === 'down' || e.type === 'tap' || e.type === 'flick') c.lastTouch = r.time;
        if (e.type === 'boost') { boost = true; continue; }
        // fun pass 1d: a second tap within BOOST.DOUBLE_TAP_MS is the burst, not a pop or a shifty
        if (e.type === 'tap') {
          const at = Number.isFinite(e.t) ? e.t : r.time * 1000;
          // (only with a full meter: otherwise two quick taps stay a pop and a shifty)
          if (at - c.lastTapAt <= BOOST.DOUBLE_TAP_MS && (r.meter ?? 0) >= BOOST.COST) { boost = true; c.lastTapAt = -Infinity; continue; }
          c.lastTapAt = at;
        }
        if (e.type === 'tap') {
          if (r.mode === 'AIR') tap = true;
          else pop = true;
        } else if (e.type === 'flick') {
          if (r.mode === 'AIR') flick = e.dir;
          else if (r.mode === 'GRIND') {
            const rail = r.grind && r.grind.kind === 'rail';
            if (e.dir === 'down') flipPress = rail;
            else if (e.dir === 'up') pop = true;
            else if (rail) flick = e.dir;
          } else if (e.dir === 'up') pop = true;
          else if (e.dir === 'down') slash = true;
          else actions.push({ type: 'carve', dir: e.dir });
        }
      }
      return {
        steer: source.steer(), pop, tap, flick, slash, flipPress, boost,
        press: source.press ? source.press() : false,
        hold: source.holding ? source.holding() : false,
        grab: source.grab ? source.grab() : null,
      };
    },
  };
  return c;
}
