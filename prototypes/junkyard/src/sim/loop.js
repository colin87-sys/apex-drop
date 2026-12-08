// Fixed-step accumulator. Pure: no three.js, no DOM, so Node tests drive it.
//
//   const loop = createFixedStep({ dt: 1 / 120, maxSteps: 12, step: (dt) => sim.step(dt) });
//   const alpha = loop.advance(frameSeconds); // render interpolation factor 0..1

export function createFixedStep({ dt, maxSteps = 12, step }) {
  let acc = 0;
  let steps = 0;
  return {
    dt,
    get steps() { return steps; },
    advance(frameSeconds) {
      acc += Math.max(0, Math.min(frameSeconds, dt * maxSteps));
      let n = 0;
      while (acc >= dt - 1e-9 && n < maxSteps) {
        step(dt);
        acc -= dt;
        n++;
        steps++;
      }
      if (n >= maxSteps) acc = Math.min(acc, dt);
      return acc / dt;
    },
    reset() { acc = 0; },
  };
}
