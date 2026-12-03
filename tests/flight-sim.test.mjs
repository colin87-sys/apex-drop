// Flight sim (plans/flight-paths PLAN 12): T3 the line holds, T4 control, T9 no fail states.
// Flight is behind ?flight=1; flag-off is covered by T1 (flight-off.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../src/sim/constants.js';
import { CANYON, FLIGHT_DESIGN, FLIGHT_SIM, flightCorridor, flightFor, flightLine, flightSec, tierTouch } from '../src/sim/flight.js';
import { flyFlight, PILOTS, flagMatrix, DEFAULT_FLAGS } from './lib/flight-pilots.mjs';

const F0 = flightFor(0);
const SEEDS = [1337, 229, 4242];
const GROUND = ['board', 'ski', 'bike'];
const tag = (o) => JSON.stringify(o);
const isDefaultFlags = (f) => ['boss', 'bots', 'handling', 'air', 'balance'].every((k) => f[k] === DEFAULT_FLAGS[k]);
const FAIL_EVENTS = new Set(['wipeout', 'riftScrape', 'riftFreefall', 'wingStall', 'landSketchy', 'gameOver', 'railSpinOut']);

/** The design path's apex (highest world point of the line in the first 80 m). */
function scriptApex(r) {
  const o = { h: 0, slope: 0 };
  let best = -Infinity, bs = 0;
  for (let s = r.lip + 0.5; s < r.lip + 80; s += 0.25) {
    const y = r.g.terrain.baseY(s) + flightLine(s - r.rift.biomeS0, 0, o).h;
    if (y > best) { best = y; bs = s; }
  }
  return bs;
}

const DEPLOY = {
  early: (g) => g.airT >= 0.15,
  apex: (g) => g.s >= g.fl.apexS,
  window: (g) => g.s >= (g.fl.winA + g.fl.winB) / 2,
  auto: null,
};

function checkLine(r, t) {
  const T = r.ticks;
  assert.ok(T.length > 100, `${t}: flew the span`);
  // the apex (ground vehicles, unless the suit opened before it) is the script's
  const veh = T[0].vehicle;
  if (veh !== 'wing' && !t.includes('early')) {
    let ys = -Infinity, as = 0;
    for (const k of T) if (k.s < r.lip + 80 && k.y > ys) { ys = k.y; as = k.s; }
    assert.ok(Math.abs(as - scriptApex(r)) <= 5, `${t}: apex at ${(as - r.lip).toFixed(1)} m`);
  }
  for (let i = 2; i < T.length; i++) {
    const a = T[i - 2], b = T[i - 1], c = T[i];
    if (c.t === null || c.t < 0.3) continue;
    const dvy = Math.abs((c.y - b.y) / TICK - (b.y - a.y) / TICK);
    assert.ok(dvy <= 1.5, `${t}: vertical speed stepped ${dvy.toFixed(2)} m/s at ${(c.s - r.lip).toFixed(1)}`);
    const real = Math.hypot(c.ds, c.y - b.y) / TICK;
    assert.ok(real <= FLIGHT_SIM.maxReal + 0.5, `${t}: real speed ${real.toFixed(1)}`);
    const down = Math.min(FLIGHT_SIM.diveFar, Math.max(0, c.lineN - FLIGHT_DESIGN.lowN));
    assert.ok(c.off >= -down - 0.01 && c.off <= FLIGHT_DESIGN.upBand + 0.01, `${t}: off the band (${c.off.toFixed(2)}) at ${(c.s - r.lip).toFixed(1)}`);
    assert.notEqual(c.mode, 'ground', `${t}: ground mode in the flight at ${(c.s - r.lip).toFixed(1)}`);
  }
}

test('T3 the line holds: matrix, four vehicles, lip speeds 35-80, every deploy timing', () => {
  let runs = 0;
  const cases = [];
  for (const flags of flagMatrix()) cases.push({ flags, seed: 1337 });
  for (const seed of SEEDS.slice(1)) cases.push({ flags: DEFAULT_FLAGS, seed });
  for (const { flags, seed } of cases) {
    for (const vehicle of [...GROUND, 'wing']) {
      for (const speed of [35, 55, 80]) {
        for (const mode of Object.keys(DEPLOY)) {
          if (vehicle === 'wing' && mode !== 'auto') continue;
          const t = tag({ flags, seed, vehicle, speed, mode });
          const r = flyFlight({ seed, flags, vehicle, speed, deployAt: DEPLOY[mode] });
          runs++;
          checkLine(r, t);
          assert.ok(r.ev.some((e) => e.type === 'flightTouchdown'), `${t}: touched down`);
          if (vehicle === 'wing') continue;
          assert.ok(r.deployed, `${t}: deployed`);
          if (mode === 'auto') {
            assert.ok(r.deployed.auto, `${t}: auto`);
            assert.ok(Math.abs(r.deployed.s - (r.lip + F0.autoD)) <= 5, `${t}: auto deploy at ${(r.deployed.s - r.lip).toFixed(1)}`);
          } else {
            assert.equal(r.deployed.auto, false, `${t}: a tap deploy`);
          }
          if (mode === 'window') assert.ok(r.deployed.clean, `${t}: CLEAN DEPLOY in the window`);
          if (mode === 'apex') assert.ok(Math.abs(r.deployed.s - (r.lip + FLIGHT_DESIGN.floatPace * FLIGHT_DESIGN.floatRise)) <= 5, `${t}: deploy at the apex`);
          // hands off: on the line from 0.5 s after the deploy
          for (const k of r.ticks) {
            if (k.s > r.deployed.s + 0.5 * k.speed + 1) assert.ok(Math.abs(k.h - k.lineH) <= 0.5, `${t}: ${(k.h - k.lineH).toFixed(2)} m off the line at ${(k.s - r.lip).toFixed(0)}`);
          }
        }
      }
    }
  }
  assert.ok(runs >= 400, `ran ${runs}`);
});

// T4: control at 5 stations (local s): dive, skim, pull-out, two in the slipstream
const STATIONS = [
  { id: 'dive', s: F0.lip + F0.autoD + 55 },
  { id: 'skim', s: (F0.sJoin + F0.sPull) / 2 },
  { id: 'pullout', s: (F0.sPull + F0.sSlip) / 2 },
  { id: 'slip1', s: F0.sSlip + 200 }, // (past the bridge: a hit's tumble would soften the steering)
  { id: 'slip2', s: F0.sThread - 120 },
];

/** Fly hands off to the station, then hold `hold` for `secs` (after `pre` of `preHold`). */
function atStation(flags, seed, station, { pre = null, preSecs = 0, hold, secs }) {
  let phase = 0, t0 = 0;
  const log = [];
  const r = flyFlight({
    seed, flags, vehicle: 'board', speed: 50,
    pilot: (g) => {
      if (!g.fl) return {};
      const local = g.s - g.fl.b0;
      if (phase === 0 && local >= station.s) { phase = 1; t0 = g.time; }
      if (phase === 1 && pre && g.time - t0 < preSecs) return pre;
      if (phase === 1 && g.time - t0 >= preSecs + secs) { phase = 2; return {}; }
      return phase === 1 ? hold : {};
    },
  });
  for (const k of r.ticks) {
    const local = k.s - r.rift.biomeS0;
    if (local >= station.s && k.phase === 'wing') log.push({ ...k, dt: (k.f - r.ticks.find((q) => q.s - r.rift.biomeS0 >= station.s).f) * TICK });
  }
  return { r, log };
}

test('T4 control: dive to the deep skim floor, release, climb, 24 m sideways, no scrape holding dive on the face', () => {
  const cases = [...flagMatrix().map((flags) => ({ flags, seed: 1337 })), { flags: DEFAULT_FLAGS, seed: 229 }];
  for (const { flags, seed } of cases) {
    for (const st of STATIONS) {
      const t = tag({ flags, seed, st: st.id });
      // full dive: within 0.5 m of the floor (the deep skim) in 0.9 s, never under it
      const dive = atStation(flags, seed, st, { hold: { pitch: -1 }, secs: 1.2 });
      for (const k of dive.log) {
        if (k.dt > 1.2) break;
        const dn = k.lineN + k.off;
        assert.ok(dn >= FLIGHT_DESIGN.floorN - 0.2, `${t}: ${dn.toFixed(2)} m off the surface`);
        const low = Math.min(FLIGHT_SIM.diveFar, Math.max(0, k.lineN - FLIGHT_DESIGN.floorN));
        if (k.dt >= 0.9) assert.ok(Math.abs(k.off + low) <= 0.5, `${t}: ${(k.off + low).toFixed(2)} m off the floor at ${k.dt.toFixed(2)} s`);
      }
      // release: back within 1 m of the line in 0.8 s
      const rel = atStation(flags, seed, st, { pre: { pitch: -1 }, preSecs: 1.2, hold: {}, secs: 1 });
      const back = rel.log.find((k) => k.dt >= 1.2 + 0.8);
      assert.ok(back && Math.abs(back.off) <= 1, `${t}: ${back && back.off.toFixed(2)} m off the line 0.8 s after release`);
      // full climb: 10 m up in 0.9 s
      const climb = atStation(flags, seed, st, { hold: { pitch: 1 }, secs: 1 });
      const up = climb.log.find((k) => k.dt >= 0.9);
      assert.ok(up && up.off >= 10, `${t}: ${up && up.off.toFixed(2)} m up after 0.9 s`);
      // 24 m sideways in 1.0 s (from flying straight on the centre line)
      const side = atStation(flags, seed, st, { hold: { steer: 1 }, secs: 1.2 });
      const a = side.log[0];
      const b = side.log.find((k) => k.dt >= 1.0);
      // (or to the canyon wall, where the canyon is narrower than that)
      const room = (k) => { const c = flightCorridor(k.s - side.r.rift.biomeS0, 0, {}); return c.uc + c.w - CANYON.wallClear - k.u; };
      const reached = b && (b.u - a.u >= 24 || side.log.some((k) => k.dt <= 1.0 && room(k) <= 0.05));
      assert.ok(a && b && reached, `${t}: ${a && b && (b.u - a.u).toFixed(1)} m sideways in 1.0 s`);
    }
    // holding dive for 5 s on the face (no drifts there): zero scrapes, never under the floor
    const t = tag({ flags, seed, st: 'face5s' });
    const face = atStation(flags, seed, STATIONS[1], { hold: { pitch: -1 }, secs: 5 });
    assert.ok(!face.r.ev.some((e) => e.type === 'riftScrape' || e.type === 'wipeout' || (e.type === 'flightScrape' && e.s - face.r.rift.biomeS0 < flightFor(0).sPull)), `${t}: scraped`);
    for (const k of face.log) if (k.dt <= 5) assert.ok(k.lineN + k.off >= FLIGHT_DESIGN.floorN - 0.2, `${t}: under the floor`);
  }
});

function noFail(r, t, handsT) {
  const T = r.ticks;
  const inSpan = r.ev.filter((e) => e.s >= r.lip && e.s <= r.touchS + 1);
  for (const e of inSpan) {
    assert.ok(!FAIL_EVENTS.has(e.type), `${t}: ${e.type} at ${(e.s - r.lip).toFixed(1)}`);
    if (e.type === 'landingGrade' || e.type === 'landGrade') assert.ok(!/bail|crash/.test(String(e.grade)), `${t}: ${e.grade}`);
  }
  for (const k of T) assert.notEqual(k.mode, 'ground', `${t}: ground mode at ${(k.s - r.lip).toFixed(1)}`);
  const start = r.ev.find((e) => e.type === 'flightStart');
  assert.ok(start, `${t}: the flight started`);
  const down = r.ev.find((e) => e.type === 'flightTouchdown');
  assert.ok(down, `${t}: touched down`);
  const deploy = r.ev.find((e) => e.type === 'wingDeploy');
  if (start.vehicle !== 'wing') assert.ok(deploy && deploy.s <= r.lip + 80, `${t}: deployed by lip + 80 (${deploy && (deploy.s - r.lip).toFixed(1)})`);
  // touchdown on the rider's own vehicle
  const own = r.ownVehicle;
  // (in the landing zone, FEEL 6.2: at or before the end of the flight span)
  const back = r.ev.find((e) => e.type === 'vehicleSwap' && e.flight && e.from === 'wing' && e.s <= down.s + 1e-6 && e.s >= down.s - 260);
  assert.ok(back, `${t}: a swap back at touchdown`);
  assert.equal(back.to, own, `${t}: touched down on ${back.to}, rode in on ${own}`);
  const ft = (T[T.length - 1].f - T[0].f) * TICK;
  if (handsT) assert.ok(ft <= handsT * 1.1, `${t}: flight took ${ft.toFixed(2)} s (hands off ${handsT.toFixed(2)})`);
}

/** flyFlight, remembering the vehicle the rider crossed the lip on. */
function fly(opts) {
  let own = null;
  const r = flyFlight({
    ...opts,
    setup: (g, ctx) => {
      if (opts.setup) opts.setup(g, ctx);
      g.on?.('flightStart', () => {});
    },
    pilot: ((p) => (g, f) => {
      if (own === null && g.fl) own = g.fl.from;
      return p(g, f);
    })(opts.pilot || PILOTS.HANDS_OFF()),
  });
  r.ownVehicle = own || r.g.fl?.from;
  return r;
}

function handsOffTime(flags, seed) {
  const r = flyFlight({ flags, seed });
  return (r.ticks[r.ticks.length - 1].f - r.ticks[0].f) * TICK;
}

test('T9 no fail states: 200 SLOPPY runs on default flags, 40 on each other combination', () => {
  let runs = 0;
  for (const flags of flagMatrix()) {
    const isDefault = isDefaultFlags(flags);
    const n = isDefault ? 200 : 40;
    const handsT = handsOffTime(flags, 1337);
    for (let i = 0; i < n; i++) {
      const seed = i % 3 === 0 ? 1337 : i % 3 === 1 ? 229 : 4242;
      const vehicle = ['board', 'ski', 'bike'][i % 3];
      const speed = 35 + ((i * 17) % 46);
      const r = fly({ flags, seed, vehicle, speed, before: 120, pilot: PILOTS.SLOPPY(1000 + i) });
      runs++;
      noFail(r, tag({ flags, i, seed, vehicle, speed }), seed === 1337 ? handsT : null);
    }
  }
  assert.ok(runs >= 800, `ran ${runs}`);
});

test('T9 scripted cases', () => {
  const handsT = handsOffTime(DEFAULT_FLAGS, 1337);
  const cases = {
    'full left on the run-in': { before: 120, pilot: (g) => (g.fl ? {} : { steer: -1 }) },
    '0.6 x speed': { speed: 30 },
    'wingsuit on the ground': { vehicle: 'wing' },
    'wingsuit at 8 m': { vehicle: 'wing', wingH: 8, before: 25 },
    'airborne across the lip': { setup: (g) => { g.mode = 'air'; g.h = 3; g.vy = 6; }, before: 8 },
    'stomp at the apex': { pilot: (g) => (g.fl && g.s >= g.fl.apexS - 2 && g.s < g.fl.apexS + 4 ? { stompPressed: true, pitch: -1 } : {}) },
    'pitch held up': { pilot: () => ({ pitch: 1 }) },
    'pitch held down': { pilot: () => ({ pitch: -1 }) },
    'pinned to a lane edge': { pilot: () => ({ steer: 1 }) },
    'boost held': { pilot: () => ({ boost: true }) },
    'swap every 0.3 s': { pilot: (g, f) => (f % 18 === 0 ? { swapVehicle: ['ski', 'bike', 'board', 'wing'][(f / 18) % 4], smartSwap: true } : {}) },
  };
  for (const flags of [DEFAULT_FLAGS, { ...DEFAULT_FLAGS, air: 2, handling: 2 }]) {
    for (const [name, c] of Object.entries(cases)) {
      const r = fly({ flags, seed: 1337, speed: 50, ...c });
      noFail(r, `${name} ${tag(flags)}`, isDefaultFlags(flags) ? handsT : null);
      if (name === 'pinned to a lane edge') {
        for (const k of r.ticks) {
          const c = flightCorridor(k.s - r.rift.biomeS0, 0, {});
          const lim = k.phase === 'wing' ? c.w - CANYON.wallClear : FLIGHT_SIM.hardStop;
          assert.ok(Math.abs(k.u - (k.phase === 'wing' ? c.uc : 0)) <= lim + 1e-6, `${name}: u ${k.u} (canyon ${c.uc.toFixed(1)} ± ${c.w.toFixed(1)})`);
        }
      }
    }
  }
});

test('T9 bots fly the line: ground gear to the deploy point, the wingsuit after, never under the low line', () => {
  for (const bots of [1, 2]) {
    for (const massDrop of [true, false]) {
      const r = flyFlight({ flags: { ...DEFAULT_FLAGS, bots, massDrop }, packSize: 12, before: 200, after: 400,
        setup: (g) => { for (const b of g.rivals) { b.s = g.s + 20 + (b.id % 12) * 6; b.h = 0; } } });
      const g = r.g;
      const stuck = g.rivals.filter((b) => b.s <= r.touchS);
      assert.equal(stuck.length, 0, `bots ${bots} massDrop ${massDrop}: ${stuck.map((b) => (b.s - r.lip).toFixed(0)).join(',')} not through`);
    }
  }
  // per tick: a probe on the pack
  const g0 = flyFlight({ flags: DEFAULT_FLAGS, packSize: 12, before: 200, maxT: TICK }).g;
  const rift = g0.terrain.flightAt(g0.terrain.layout.biomeStart(0, 2) + 10);
  for (const bots of [1, 2]) {
    let early = 0, low = 0, late = 0;
    flyFlight({
      flags: { ...DEFAULT_FLAGS, bots }, packSize: 12, before: 200,
      setup: (g) => { for (const b of g.rivals) { b.s = g.s + 20 + (b.id % 12) * 6; b.h = 0; } },
      pilot: (g) => {
        for (const b of g.rivals) {
          if (b.isHuman) continue;
          if (b.s > rift.s0 - 30 && b.s < rift.s0 + F0.autoD - 1 && b.vehicle === 'wing') early++;
          // (until it lands in its zone, FEEL 6.2)
          if (b.s > rift.s0 + F0.autoD + 2 && b.s < rift.biomeS0 + tierTouch(0, b.fl?.tier) - 1 && b.vehicle !== 'wing') late++;
          // the slot: -2 to +4 m off the line, square to the surface
          const loc = b.s - rift.biomeS0;
          const line = flightLine(loc, 0, { h: 0, slope: 0 });
          const off = (b.h - line.h) / flightSec(loc, 0);
          if (b.s > rift.s0 + 3 && loc < F0.sOut && (off < -2.2 || off > 4.2)) low++;
        }
        return {};
      },
    });
    assert.equal(early, 0, `bots ${bots}: wingsuit before the deploy point`);
    assert.equal(late, 0, `bots ${bots}: not in the wingsuit after the deploy point`);
    assert.equal(low, 0, `bots ${bots}: outside the -2 to +4 m slot`);
  }
});
