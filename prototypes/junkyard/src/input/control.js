// Turns gestures into simulation input and visible actions, per the plan's gesture map. Pure: no DOM, so tests
// drive it with recorded traces. Riding, rails and the tow are here; the trick director arrives in step 7 (until
// then a tap or flick in the air does a shifty, so nothing is ever ignored).
//
//   const c = createControl(source);   // source: { drain(), steer(), holding(), press() }
//   c.input(rider) -> { steer, pop, press, flipPress }   // once per simulation step
//   c.actions                          // [{ type: 'pop' | 'slash' | 'shifty' | 'carve', ... }] for the display
export function createControl(source) {
  const actions = [];
  const c = {
    actions,
    lastTouch: -Infinity,
    input(r) {
      let pop = false, flipPress = false;
      for (const e of source.drain()) {
        if (e.type === 'down' || e.type === 'tap' || e.type === 'flick') c.lastTouch = r.time;
        if (e.type === 'tap') {
          if (r.mode === 'RIDE' || r.mode === 'GRIND') pop = true;
          else actions.push({ type: 'shifty' });
        } else if (e.type === 'flick') {
          if (r.mode === 'GRIND') {
            // on a rail: up pops, down swaps nose and tail press, sideways pops off (with a spin in step 7)
            if (e.dir === 'down') flipPress = r.grind && r.grind.kind === 'rail';
            else if (e.dir === 'up' || r.grind.kind === 'rail') pop = true;
          } else if (r.mode === 'RIDE') {
            if (e.dir === 'up') pop = true;
            else if (e.dir === 'down') actions.push({ type: 'slash' });
            else actions.push({ type: 'carve', dir: e.dir });
          } else actions.push({ type: 'shifty', dir: e.dir });
        }
      }
      return { steer: source.steer(), pop, press: source.press ? source.press() : false, flipPress };
    },
  };
  return c;
}
