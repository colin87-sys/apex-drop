// Play mode: the look scene with a live rider. The simulation steps at a fixed 1/120 s; rendering interpolates
// between the last two steps. On load the autopilot rides the centre line under a TAP TO RIDE prompt; the
// first touch (or key) hands the board to the player at once, wherever the rider is. With no input after
// that, the rider cruises and the line magnet and edge assist do the rest.
//
// Query parameters: &t=<seconds> fast-forwards the simulation before the first frame (screenshots),
// &line=centre|left|right picks the autopilot's first line (the title ride then takes each in turn), &pops=0 stops it
// popping the rail gaps, &freeze=1 holds the simulation (the camera still settles),
// &play=1 starts with the player in control.
import { SIM } from './config.js';
import { createFixedStep } from './sim/loop.js';
import { createRider, popZoneAt } from './sim/rider.js';
import { createAutopilot } from './sim/autopilot.js';
import { createChaseCamera } from './render/camera.js';
import { createRiderStandIn } from './render/riderStandIn.js';
import { buildPopZones, buildRailZones } from './render/fx.js';
import { createTowHandle } from './render/towHandle.js';
import { attachGestures } from './input/gestures.js';
import { createControl } from './input/control.js';
import { createHud } from './ui/hud.js';

const lerp = (a, b, t) => a + (b - a) * t;
const STYLE_NAMES = { '5050': '50-50', boardslide: 'BOARDSLIDE', lipslide: 'LIPSLIDE', nosepress: 'NOSE PRESS', tailpress: 'TAIL PRESS' };
const railName = (e) => (e.shape === 'pipe' ? 'PIPE 50-50' : e.shape === 'ledge' || e.shape === 'angle' ? 'LEDGE 50-50' : '50-50');
const lerpAngle = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

export function createGame({ scene, camera, canvas, params }) {
  const rider = createRider();
  const LINE_ORDER = ['centre', 'left', 'right'];
  const railPops = params.get('pops') !== '0'; // the autopilot pops the rail gaps (as a showcase)
  let autopilot = createAutopilot({ line: params.get('line') || 'centre', railPops });
  const chase = createChaseCamera(camera);
  const view = createRiderStandIn(scene);
  const zones = buildPopZones();
  scene.add(zones.mesh);
  const railZones = buildRailZones();
  scene.add(railZones.mesh);
  const towHandle = createTowHandle(scene);
  const hud = createHud();
  const wipe = document.createElement('div');
  wipe.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity 0.12s linear;';
  document.body.appendChild(wipe);

  const gestures = attachGestures(canvas, { inAir: () => rider.mode === 'AIR' });
  let startFinger = null;
  const source = {
    // the finger that started the ride does not also pop when it lifts
    drain: () => gestures.drain().filter((e) => {
      if (startFinger === null || e.id !== startFinger) return true;
      if (e.type === 'up') startFinger = null;
      return e.type !== 'tap';
    }),
    steer: () => gestures.steer(),
    holding: () => gestures.holding(),
    press: () => gestures.press(),
  };
  const control = createControl(source);

  const game = {
    rider, chase, autopilot, control, hud, gestures,
    playing: false,
    timeScale: 1,
    prev: null,
    seen: 0,
    twist: 0, twistT: 1, twistAmp: 0, twistDur: 0.3,
    log: [], // recent events for tests and tools
    lineName: params.get('line') || 'centre',
  };
  window.__events = game.log;
  const record = (e) => { game.log.push(e); if (game.log.length > 200) game.log.splice(0, 100); };

  function start(fingerId = null) {
    if (game.playing) return;
    game.playing = true;
    startFinger = fingerId;
    hud.hidePrompt();
    record({ type: 'start', t: rider.time });
  }
  if (params.get('play') === '1') start();

  const snap = () => ({ x: rider.x, y: rider.y, z: rider.z, yaw: rider.mode === 'AIR' ? Math.atan2(rider.vx, rider.vz) : rider.heading, lean: rider.lean });

  function step(dt) {
    game.prev = snap();
    if (!game.playing) {
      // the first touch, tap, flick or steering key takes over
      const k = gestures.keys;
      const ev = gestures.drain();
      const d = ev.find((e) => e.type === 'down' || e.type === 'tap' || e.type === 'flick');
      const held = d && d.type === 'down' && !ev.some((e) => e.type === 'up' && e.id === d.id);
      if (d || k.left || k.right) start(held ? d.id : null);
    }
    const input = game.playing ? control.input(rider) : autopilot.input(rider);
    rider.step(dt, input);
  }
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step });

  function doTwist(amp, dur) { game.twistAmp = amp; game.twistDur = dur; game.twistT = 0; }

  function handleEvents() {
    const ev = rider.events;
    for (; game.seen < ev.length; game.seen++) {
      const e = ev[game.seen];
      record(e);
      if (e.type === 'land') {
        chase.onLand();
        if (e.airTime > 0.35) hud.note(e.grade);
      }
      if (e.type === 'gap') hud.word(e.label, 1200);
      if (e.type === 'bonk') hud.note('BONK');
      if (e.type === 'grind') hud.note(railName(e), 900);
      if (e.type === 'grind-style') hud.note(STYLE_NAMES[e.style] || e.style, 700);
      if (e.type === 'pop') {
        if (e.perfect) hud.word('PERFECT POP');
        if (navigator.vibrate) { try { navigator.vibrate(e.perfect ? 18 : 8); } catch { /* not allowed */ } }
      }
      if (e.type === 'lap' && !game.playing) {
        // the title ride shows each line in turn
        const next = LINE_ORDER[(LINE_ORDER.indexOf(game.lineName) + 1) % LINE_ORDER.length];
        game.lineName = next;
        autopilot = game.autopilot = createAutopilot({ line: next, railPops });
      }
      if (e.type === 'respawn') {
        wipe.style.opacity = '1';
        setTimeout(() => { wipe.style.opacity = '0'; }, (e.wipe || 0.25) * 1000);
        game.prev = null;
        chase.reset(rider);
      }
    }
    if (ev.length > 2000) { ev.splice(0, ev.length - 200); game.seen = Math.min(game.seen, ev.length); }
    for (const a of control.actions.splice(0)) {
      record({ ...a, t: rider.time });
      if (a.type === 'shifty') { hud.note('SHIFTY'); doTwist(0.7, 0.32); }
      if (a.type === 'slash') { hud.note('SLASH'); doTwist(-0.55, 0.38); }
    }
  }

  // optional fast-forward (deterministic screenshots)
  const ff = parseFloat(params.get('t') || '0');
  const freeze = params.get('freeze') === '1';
  for (let t = 0; t < ff; t += SIM.DT) step(SIM.DT);
  game.seen = rider.events.length;
  chase.reset(rider);

  game.frame = (dt, portrait) => {
    // timeScale slows the world for headless checks, where a software-rendered frame takes ~300 ms
    const alpha = freeze ? 1 : loop.advance(dt * game.timeScale);
    handleEvents();
    const now = snap();
    const p = game.prev ? {
      x: lerp(game.prev.x, now.x, alpha), y: lerp(game.prev.y, now.y, alpha), z: lerp(game.prev.z, now.z, alpha),
      yaw: lerpAngle(game.prev.yaw, now.yaw, alpha), lean: lerp(game.prev.lean, now.lean, alpha),
    } : now;
    game.twistT += dt;
    const tw = game.twistT < game.twistDur ? game.twistAmp * Math.sin(Math.PI * game.twistT / game.twistDur) : 0;
    view.update({ ...p, yaw: p.yaw + tw });
    chase.update({ ...rider, ...p, heading: p.yaw, speedNow: rider.speedNow }, dt, { portrait });
    zones.update(p, dt);
    railZones.update(rider, dt);
    towHandle.update(rider, p);
    hud.setSpeed(rider.speedKmh());
  };
  game.loop = loop;
  game.popZoneAt = popZoneAt;
  return game;
}
