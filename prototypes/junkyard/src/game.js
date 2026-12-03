// Play mode: the look scene with a live rider. The simulation steps at a fixed 1/120 s; rendering interpolates
// between the last two steps. Until a person touches the screen the autopilot rides the centre line.
//
// Query parameters: &t=<seconds> fast-forwards the simulation before the first frame (screenshots),
// &line=centre|left|right picks the autopilot's line, &freeze=1 holds the simulation (the camera still settles).
import { SIM } from './config.js';
import { createFixedStep } from './sim/loop.js';
import { createRider } from './sim/rider.js';
import { createAutopilot } from './sim/autopilot.js';
import { createChaseCamera } from './render/camera.js';
import { createRiderStandIn } from './render/riderStandIn.js';

const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

export function createGame({ scene, camera, params, hooks = {} }) {
  const rider = createRider({ lapReset: true }); // laps restart at the top until the tows exist (step 6)
  const line = params.get('line') || 'centre';
  const autopilot = createAutopilot({ line });
  const chase = createChaseCamera(camera);
  const view = createRiderStandIn(scene);
  const wipe = document.createElement('div');
  wipe.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity 0.12s linear;';
  document.body.appendChild(wipe);

  const game = {
    rider, chase, autopilot,
    control: null, // step 5: gestures supply input here; null = autopilot
    prev: null,
    seen: 0,
    listeners: [],
    on(fn) { this.listeners.push(fn); },
  };

  const snap = () => ({ x: rider.x, y: rider.y, z: rider.z, yaw: rider.mode === 'AIR' ? Math.atan2(rider.vx, rider.vz) : rider.heading, lean: rider.lean });

  function step(dt) {
    game.prev = snap();
    const input = game.control ? game.control.input(rider, dt) : autopilot.input(rider);
    rider.step(dt, input);
  }
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step });

  function handleEvents() {
    const ev = rider.events;
    for (; game.seen < ev.length; game.seen++) {
      const e = ev[game.seen];
      if (e.type === 'land') chase.onLand();
      if (e.type === 'respawn' || e.type === 'lap') {
        wipe.style.opacity = '1';
        setTimeout(() => { wipe.style.opacity = '0'; }, (e.wipe || 0.25) * 1000);
        game.prev = null;
        chase.reset(rider);
      }
      for (const fn of game.listeners) fn(e);
    }
    // keep the event list short in long sessions
    if (ev.length > 2000) { ev.splice(0, ev.length - 200); game.seen = Math.min(game.seen, ev.length); }
  }

  // optional fast-forward (deterministic screenshots)
  const ff = parseFloat(params.get('t') || '0');
  const freeze = params.get('freeze') === '1';
  for (let t = 0; t < ff; t += SIM.DT) { step(SIM.DT); }
  game.seen = rider.events.length;
  chase.reset(rider);

  game.frame = (dt, portrait) => {
    const alpha = freeze ? 1 : loop.advance(dt);
    handleEvents();
    const now = snap();
    const p = game.prev ? {
      x: lerp(game.prev.x, now.x, alpha), y: lerp(game.prev.y, now.y, alpha), z: lerp(game.prev.z, now.z, alpha),
      yaw: lerpAngle(game.prev.yaw, now.yaw, alpha), lean: lerp(game.prev.lean, now.lean, alpha),
    } : now;
    view.update(p);
    chase.update({ ...rider, ...p, heading: p.yaw, speedNow: rider.speedNow }, dt, { portrait });
    hooks.frame?.(game, dt);
  };
  game.loop = loop;
  return game;
}
