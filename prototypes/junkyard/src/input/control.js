// Turns gestures into simulation input and visible actions, per the plan's gesture map. Pure: no DOM, so tests
// drive it with recorded traces. Step 5 covers riding and the air; rails, presses and the trick director
// arrive in steps 6 and 7 (until then a tap or flick in the air does a shifty, so nothing is ever ignored).
//
//   const c = createControl(source);   // source: { drain(), steer(), holding() }
//   c.input(rider) -> { steer, pop }   // once per simulation step
//   c.actions                          // [{ type: 'pop' | 'slash' | 'shifty' | 'carve', ... }] for the display
export function createControl(source) {
  const actions = [];
  const c = {
    actions,
    lastTouch: -Infinity,
    input(r) {
      let pop = false;
      for (const e of source.drain()) {
        if (e.type === 'down' || e.type === 'tap' || e.type === 'flick') c.lastTouch = r.time;
        if (e.type === 'tap') {
          if (r.mode === 'RIDE') pop = true;
          else actions.push({ type: 'shifty' });
        } else if (e.type === 'flick') {
          if (r.mode === 'RIDE') {
            if (e.dir === 'up') pop = true;
            else if (e.dir === 'down') actions.push({ type: 'slash' });
            else actions.push({ type: 'carve', dir: e.dir });
          } else actions.push({ type: 'shifty', dir: e.dir });
        }
      }
      return { steer: source.steer(), pop };
    },
  };
  return c;
}
