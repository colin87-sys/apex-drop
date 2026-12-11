// Speed check right after a landing, measured with simulated thumbs on the real touch path (coin, 10 Dec: "sometimes I'll
// land and if I try to speed check, it doesn't register ... there's another bump up ahead and it just makes me fly over").
//
// The rider rides the map's main line on the autopilot. Around the touchdown of each of its feature airs (0.5 s or more)
// a thumb swipes up and stays up (the speed check, CROUCH.UP_BRAKE) at a chosen moment, from 200 ms before the
// touchdown to 600 ms after it. From then on the rider gets only the thumbs (no steering: it rides straight on).
// Per trial, in the first 900 ms on the snow from max(swipe start, touchdown):
//   brake   the speed check started (a 'slash' event with brake) before anything else
//   pop     the rider left the snow from a pop or a kicker lip instead (the swipe was read as a pop, or nothing slowed it
//           and it was launched over the next feature)
//   none    neither
// and the speed 1.0 s after that moment, against the same ride with no thumb (real m/s).
//   JJ_MAP=peakpark node tools/brake-land.mjs [--airs 12] [--json out.json] [--thumb right|left] [--hold 1000]
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { SPAWN } from '../src/park/zones.js';
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';
import { SIM, worldRate, airClockOn } from '../src/config.js';
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const SW_MS = +opt('--ms', 200), AIRS = +opt('--airs', 12), JSON_OUT = opt('--json', null), HOLD = +opt('--hold', 1000);
const SCREEN = { w: 844, h: 390 };
const HOME = opt('--thumb', 'right') === 'left' ? [170, 255] : [640, 255];
const OFFS = [-200, -100, 0, 80, 160, 250, 400, 600];
const DT = SIM.DT, RS = SIM.WORLD_RATE;

function ride({ airN, swipeAt = null, landRef = null }) {
  const r = createRider({ spawn: SPAWN });
  const ap = createAutopilot({ line: 'main', railPops: true, tricks: false });
  const rec = createRecognizer({ inAir: () => r.mode === 'AIR', mode: () => r.mode, kickerRun: () => !!r.kickerRun, crouchZone: () => !!r.crouchZone, wallNear: () => !!r.wallRide || !!r.wallAhead, screen: () => SCREEN });
  const source = { drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir, grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, screen: () => SCREEN, throwOn: () => true };
  const control = createControl(source);
  const q = [];
  if (swipeAt != null) {
    const t0 = landRef + swipeAt, [x, y] = HOME, ms = SW_MS, px = 60;
    q.push([t0, (t) => rec.down(1, x, y, t)]);
    for (let k = 8; k <= ms; k += 8) { const s = k / ms, e = s * s * (3 - 2 * s); q.push([t0 + k, (t) => rec.move(1, x, y - px * e, t)]); }
    for (let k = ms + 8; k <= ms + HOLD; k += 8) q.push([t0 + k, (t) => rec.move(1, x + (k % 16 ? 0.4 : -0.4), y - px, t)]);
    q.push([t0 + ms + HOLD + 8, (t) => rec.up(1, x, y - px, t)]);
  }
  let now = 0, airK = 0, seen = 0, airs = 0, air0 = null, landReal = null, land = null;
  const ev = [], sp = [];
  for (let i = 0; i < 120 * 400; i++) {
    const rate = airClockOn() ? worldRate(airK) : RS;
    const realDt = (DT / rate) * 1000;
    now += realDt;
    airK = Math.max(0, Math.min(1, airK + (r.mode === 'AIR' ? realDt / 1000 / SIM.AIR_IN : -realDt / 1000 / SIM.AIR_OUT)));
    while (q.length && q[0][0] <= now) q.shift()[1](now);
    rec.tick(now);
    const ai = ap.input(r), ci = control.input(r);
    const player = landRef != null && swipeAt != null && now >= landRef + Math.min(swipeAt, 0) - 1;
    const inp = player ? { ...ci, steer: 0, lean: 0 } : landRef != null && now >= landRef ? { steer: 0 } : ai;
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (landRef != null) ev.push({ t: now - landRef, type: e.type, kind: e.kind, brake: e.brake, check: e.check, from: e.from });
      if (e.type === 'takeoff' && air0 === null && landReal === null) air0 = r.time;
      if ((e.type === 'land' || e.type === 'bail') && air0 !== null && landReal === null) {
        if (r.time - air0 >= 0.5 && ++airs === airN) { landReal = now; land = { x: r.x, z: r.z, speed: r.speed * RS }; }
        air0 = null;
      }
    }
    if (landRef != null) sp.push([now - landRef, r.speed * RS, r.mode]);
    if (process.env.BL_DBG && landRef != null && swipeAt != null && now - landRef > swipeAt && now - landRef < swipeAt + 700 && i % 6 === 0) console.log(airN, swipeAt, (now - landRef).toFixed(0), r.mode, 'run', !!r.kickerRun, 'zone', !!r.crouchZone, 'wall', !!r.wallAhead, 'pd', rec.pressDir, 'brk', r.braking, 'v', (r.speed * RS).toFixed(1), 'on', r.grind?.rail || '');
    if (landRef == null && landReal != null) return { landReal, land };
    if (landRef != null && now - landRef > 2200) return { ev, sp };
  }
  return null;
}

const speedAt = (sp, t) => { for (const s of sp) if (s[0] >= t) return s[1]; return sp[sp.length - 1][1]; };
const rows = [];
for (let n = 1; n <= AIRS; n++) {
  const ref = ride({ airN: n });
  if (!ref) break;
  const base = ride({ airN: n, landRef: ref.landReal });
  for (const off of OFFS) {
    const tr = ride({ airN: n, landRef: ref.landReal, swipeAt: off });
    const from = Math.max(off, 0);
    // the first thing that happened on the snow from `from` (an air still running at `from` is the landing's own: skipped)
    let out = 'none', at = null;
    for (const e of tr.ev) {
      if (e.t < from - 1 || e.t > from + 900) continue;
      if (e.type === 'slash' && e.check) { out = 'brake'; at = e.t - from; break; }
      if (e.type === 'takeoff') { out = e.kind === 'pop' || e.kind === 'perfect-pop' ? 'pop' : 'launch'; at = e.t - from; break; }
    }
    const v0 = speedAt(base.sp, from + 1000), v1 = speedAt(tr.sp, from + 1000);
    rows.push({ air: n, off, out, at, landSpeed: +ref.land.speed.toFixed(1), vBase: +v0.toFixed(1), vBrake: +v1.toFixed(1), lost: +(v0 - v1).toFixed(1) });
  }
}
const sum = {};
for (const r of rows) { const k = r.off; sum[k] = sum[k] || { n: 0, brake: 0, pop: 0, launch: 0, none: 0, lost: 0 }; sum[k].n++; sum[k][r.out]++; sum[k].lost += r.lost; }
const tot = { n: rows.length, brake: rows.filter((r) => r.out === 'brake').length, pop: rows.filter((r) => r.out === 'pop').length, launch: rows.filter((r) => r.out === 'launch').length };
console.log('offset ms | trials | brake | pop | launch | none | mean speed lost after 1 s (real m/s)');
for (const k of OFFS) { const s = sum[k]; if (s) console.log(`${String(k).padStart(5)} | ${s.n} | ${s.brake} | ${s.pop} | ${s.launch} | ${s.none} | ${(s.lost / s.n).toFixed(1)}`); }
console.log(`all: ${tot.brake}/${tot.n} brake (${((100 * tot.brake) / tot.n).toFixed(0)}%), ${tot.pop} pop, ${tot.launch} launched`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ rows, sum, tot }, null, 1));
