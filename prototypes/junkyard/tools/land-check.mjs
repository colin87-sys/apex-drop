// Landing check (the "floaty and overshooting" playtest): every kicker of the map flown three ways and every map line
// ridden by the autopilot, and for each flight: the speed into the take-off, the air (real s), the distance flown along
// the take-off heading, where it came down against that jump's landing slope, the slope there, the landing's impact
// angle (velocity against the snow) and its grade. Real units in the print (SIM.WORLD_RATE).
//
// The landing slope of a flight is read off the snow along its take-off heading: from the end of the kicker's shape
// (its back face or deck) the slope runs while the snow falls at SLOPE_MIN degrees or more and at least SLOPE_KEEP of
// the steepest fall met so far; the first metre after that is the end of the landing. A touchdown
//   - past the end (or on snow falling under SLOPE_MIN degrees, or on another kicker's ramp) is an OVERSHOOT,
//   - before the slope starts (on the deck or the knuckle) is SHORT,
//   - otherwise IN.
// Ways of flying a kicker (`--ways`): roll (no input from 30 m before its foot), crouch (the thumb down from the crouch
// zone and a PERFECT POP in the pop zone), fast (roll in at 1.15 x the straight run-in: a rider carrying speed from the
// feature before). Lines: every map line ridden by the autopilot, with no pops and with a PERFECT POP on every kicker.
//   JJ_MAP=junkyard node tools/land-check.mjs [--json out.json] [--ways roll,crouch,fast] [--no-lines] [--quiet]
import fs from 'node:fs';
import { createRider, popZoneAt, kickerAt } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import * as T from '../src/park/terrain.js';
import * as L from '../src/park/layout.js';
import { landingSlopes, placeOn } from '../src/sim/landAssist.js';
import * as C from '../src/config.js';

// (the world clock's converters; a build before the feel pass has none: real is sim there)
const realTime = C.realTime || ((t) => t), realSpeed = C.realSpeed || ((v) => v);

const DEG = Math.PI / 180, DT = 1 / 120, GRAV = C.AIR.GRAVITY;
export const HARD = 6;
const KBY = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));

// the landing slopes are read exactly as the landing assist reads them (src/sim/landAssist.js); a build without the
// assist (before the landing pass) is judged with the same numbers
const P = C.AIR.ASSIST || { FLAT: 5, LEN: 3, FALL: 12, KEEP: 0.45, CAP: 35, SEARCH: 70, STEP: 0.5, BRIDGE: 2, TOL: 0.5 };
const SL = [];
const fallAt = (x, z, d, sx, sz) => Math.atan2(T.groundAt(x + sx * (d - 0.5), z + sz * (d - 0.5)) - T.groundAt(x + sx * (d + 0.5), z + sz * (d + 0.5)), 1) / DEG;

/** Judge a touchdown off kicker k: take { x, z, h }, land { x, z, cased }, vel the velocity just before it. */
export function judge(k, take, land, vel) {
  const h = take.h, sx = Math.sin(h), sz = Math.cos(h);
  const dist = (land.x - take.x) * sx + (land.z - take.z) * sz;
  const n = landingSlopes(k, take.x, take.z, h, SL, P);
  const fall = fallAt(take.x, take.z, dist, sx, sz);
  const at = placeOn(SL, n, dist, P.TOL, fall, P);
  const hs = Math.hypot(vel.vx, vel.vz), along = (vel.vx * sx + vel.vz * sz) || hs;
  const dive = Math.atan2(-vel.vy, along) / DEG; // the velocity's angle below the horizontal
  const impact = dive - fall; // against the snow: 0 is a glide-in, 90 a flat drop
  const onKicker = kickerAt(land.x, land.z);
  const onOther = onKicker && onKicker !== (k && k.id) ? onKicker : null;
  // the hardness: the snow-normal part of the velocity as the height of a drop onto flat snow (sim m; g sim)
  const v = Math.hypot(along, vel.vy), vn = v * Math.sin(Math.max(0, impact) * DEG), hard = (vn * vn) / (2 * GRAV);
  let where = at.where === 'NONE' ? 'FLAT' : at.where;
  // past its slope onto snow that still falls (a run-out landing): IN for the assist, counted on its own here
  if (where === 'IN' && placeOn(SL, n, dist, P.TOL).where === 'OVER') where = 'RUNOUT';
  if (onOther || land.cased) where = land.cased && at.where === 'SHORT' ? 'SHORT' : 'OVER';
  const s = at.i >= 0 ? SL[at.i] : null;
  return { dist, start: s ? s.start : null, end: s ? s.end : null, fall, impact, hard, where, onOther, vDown: -vel.vy };
}

/** One straight flight off kicker `k`. way: roll | crouch | fast. */
export function flyOne(k, way, { dist = 30, maxT = 20 } = {}) {
  const r0 = (k.rot || 0) * DEG, sx = Math.sin(r0), sz = Math.cos(r0);
  const x = k.c[0] - sx * (k.L + dist), z = k.c[1] - sz * (k.L + dist);
  const rd = createRider({ spawn: { x, z, y: T.groundAt(x, z), heading: r0 } });
  let t = 0, take = null, land = null, vel = null, popped = false, sped = false;
  while (t < maxT && !land) {
    const inp = { steer: 0 };
    if (way === 'crouch' && rd.mode === 'RIDE' && !popped) {
      if (rd.crouchZone) inp.press = true, inp.pressDir = 'down';
      if (kickerAt(rd.x, rd.z) === k.id) { const zn = popZoneAt(rd.x, rd.z); if (zn && zn.id === k.id) { inp.pop = true; inp.press = false; inp.pressDir = null; popped = true; } }
    }
    if (way === 'fast' && !sped && rd.mode === 'RIDE' && kickerAt(rd.x, rd.z) === k.id) { rd.speed *= 1.15; sped = true; }
    if (rd.mode === 'AIR') vel = { vx: rd.vx, vy: rd.vy, vz: rd.vz };
    const before = rd.speed;
    rd.step(DT, inp); t += DT;
    for (const e of rd.events) {
      if (e.type === 'takeoff' && !take) take = { id: e.from, x: rd.x, z: rd.z, h: rd.heading, vIn: rd.takeIn ?? before, vy: e.vy, t, perfect: !!e.perfect };
      if (e.type === 'land' && take && !land) land = { x: e.x, z: e.z, air: e.airTime, grade: e.grade, speed: e.speed, cased: !!e.cased, surface: e.surface, rail: !!e.rail };
      if (e.type === 'respawn' && take && !land) land = { respawn: e.reason };
    }
    rd.events.length = 0;
  }
  if (!take || !land) return null;
  if (take.id !== k.id) return { other: take.id };
  if (land.respawn) return { take, land, verdict: { where: 'CRASH' } };
  return { take, land, verdict: land.rail || land.surface !== 'snow' ? { where: 'ONTO', dist: 0 } : judge(k, take, land, vel || { vx: 0, vy: 0, vz: 0 }) };
}

/** Ride a map line with the autopilot; every take-off off a kicker judged. pops: PERFECT POP on every kicker. */
export function rideLineCheck(line, { pops = false, maxT = 400 } = {}) {
  const r = createRider(), ap = createAutopilot({ line, tricks: false, pops: pops ? (q) => q.mode === 'RIDE' && !!popZoneAt(q.x, q.z) : null });
  let t = 0, cur = null, vel = null, fin = false;
  const airs = [];
  while (t < maxT && !fin) {
    if (r.mode === 'AIR') vel = { vx: r.vx, vy: r.vy, vz: r.vz };
    const before = r.speed;
    r.step(DT, ap.input(r)); t += DT;
    for (const e of r.events) {
      if (e.type === 'takeoff') { cur = { id: e.from, x: r.x, z: r.z, h: r.heading, vIn: r.takeIn ?? before, kind: e.kind }; vel = null; }
      if (e.type === 'land' && cur) {
        const k = KBY[cur.id];
        if (k && cur.kind !== 'hop' && cur.kind !== 'hop-on') {
          const land = { x: e.x, z: e.z, air: e.airTime, grade: e.grade, speed: e.speed, cased: !!e.cased, surface: e.surface, rail: !!e.rail };
          airs.push({ id: cur.id, take: cur, land, verdict: land.rail || land.surface !== 'snow' ? { where: 'ONTO', dist: 0 } : judge(k, cur, land, vel || { vx: 0, vy: 0, vz: 0 }) });
        }
        cur = null;
      }
      if (e.type === 'respawn' && cur) { if (KBY[cur.id]) airs.push({ id: cur.id, take: cur, land: { respawn: e.reason }, verdict: { where: 'CRASH' } }); cur = null; }
      if (e.type === 'finish') fin = true;
    }
    r.events.length = 0;
  }
  return { line, finished: fin, airs };
}

const kmh = (v) => realSpeed(v) * 3.6;
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)}%` : '-');
const med = (a) => { const s = [...a].filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const p90 = (a) => { const s = [...a].filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length * 0.9)] : NaN; };

export function summarise(flights) {
  const f = flights.filter((x) => x && x.verdict && x.verdict.where !== 'ONTO');
  const n = f.length, over = f.filter((x) => x.verdict.where === 'OVER').length, short = f.filter((x) => x.verdict.where === 'SHORT').length;
  const runout = f.filter((x) => x.verdict.where === 'RUNOUT').length;
  const flat = f.filter((x) => x.verdict.where === 'FLAT').length, hardN = f.filter((x) => x.verdict.hard > HARD).length;
  const crash = f.filter((x) => x.verdict.where === 'CRASH').length, sk = f.filter((x) => x.land.grade === 'SKETCHY').length;
  const ok = f.filter((x) => x.verdict.where !== 'CRASH');
  return {
    n, over, short, crash, flat, hardN, runout, sketchy: sk, hard: med(ok.map((x) => x.verdict.hard)), hardP90: p90(ok.map((x) => x.verdict.hard)),
    vIn: med(ok.map((x) => kmh(x.take.vIn))), air: med(ok.map((x) => realTime(x.land.air))), airP90: p90(ok.map((x) => realTime(x.land.air))),
    dist: med(ok.map((x) => x.verdict.dist)), impact: med(ok.map((x) => x.verdict.impact)), impactP90: p90(ok.map((x) => x.verdict.impact)),
    margin: med(ok.filter((x) => x.verdict.end != null).map((x) => x.verdict.end - x.verdict.dist)),
  };
}
export const fmtSum = (s) => `${s.n} airs: OVER ${s.over} (${pct(s.over, s.n)}), past the slope onto the run-out ${s.runout} (${pct(s.runout, s.n)}), SHORT ${s.short}, CRASH ${s.crash}, SKETCHY ${s.sketchy}, on the open hill ${s.flat}, HARD (over a ${HARD} m drop) ${s.hardN} (${pct(s.hardN, s.n)}); speed in ${s.vIn.toFixed(0)} km/h, air ${s.air.toFixed(2)} s (p90 ${s.airP90.toFixed(2)}), flown ${s.dist.toFixed(1)} m, room left ${s.margin.toFixed(1)} m, impact ${s.impact.toFixed(0)} deg (p90 ${s.impactP90.toFixed(0)}), drop ${s.hard.toFixed(1)} m (p90 ${s.hardP90.toFixed(1)})`;

export function runAll({ ways = ['roll', 'crouch', 'fast'], lines = true, quiet = false } = {}) {
  const out = { map: L.MAP_ID, kickers: {}, lines: {} };
  for (const way of ways) {
    const rows = [];
    for (const k of L.KICKERS) {
      if (k.zone === 'garden') continue;
      let f; try { f = flyOne(k, way); } catch (e) { f = null; }
      if (f && f.take) rows.push({ id: k.id, zone: k.zone, H: k.H, ...f });
    }
    out.kickers[way] = rows;
  }
  if (lines) for (const ln of Object.keys(L.LINES)) for (const pops of [false, true]) {
    let o; try { o = rideLineCheck(ln, { pops }); } catch (e) { o = { line: ln, airs: [], err: String(e) }; }
    out.lines[`${ln}${pops ? '+pop' : ''}`] = o;
  }
  return out;
}

export function report(out, { quiet = false } = {}) {
  const lines = [];
  lines.push(`# ${out.map}`);
  for (const [way, rows] of Object.entries(out.kickers)) {
    lines.push(`kickers ${way}: ${fmtSum(summarise(rows))}`);
    if (!quiet) for (const x of rows.filter((r) => r.verdict.where === 'OVER' || r.verdict.where === 'CRASH')) lines.push(`   ${way} ${x.id} (${x.zone}, H ${x.H}): ${x.verdict.where}${x.verdict.onOther ? ` on ${x.verdict.onOther}` : ''} in ${kmh(x.take.vIn).toFixed(0)} km/h, air ${realTime(x.land.air || 0).toFixed(2)} s, flown ${(x.verdict.dist ?? 0).toFixed(1)} m of slope ${(x.verdict.start ?? 0).toFixed(1)}-${(x.verdict.end ?? 0).toFixed(1)}, ${x.land.grade || ''}${x.land.cased ? ' cased' : ''}`);
  }
  const all = Object.values(out.lines).flatMap((o) => o.airs);
  if (all.length) {
    lines.push(`lines (all): ${fmtSum(summarise(all))}`);
    for (const [ln, o] of Object.entries(out.lines)) {
      const s = summarise(o.airs);
      if (!s.n) continue;
      lines.push(`  ${ln}${o.finished ? '' : ' (DNF)'}: ${fmtSum(s)}`);
      if (!quiet) for (const x of o.airs.filter((a) => a.verdict.where === 'OVER' || a.verdict.where === 'CRASH')) lines.push(`     ${x.id}: ${x.verdict.where}${x.verdict.onOther ? ` on ${x.verdict.onOther}` : ''} in ${kmh(x.take.vIn).toFixed(0)} km/h, air ${realTime(x.land.air || 0).toFixed(2)} s, flown ${(x.verdict.dist ?? 0).toFixed(1)} m of ${(x.verdict.start ?? 0).toFixed(1)}-${(x.verdict.end ?? 0).toFixed(1)}, ${x.land.grade || ''}${x.land.cased ? ' cased' : ''}`);
    }
  }
  return lines.join('\n');
}

/** --set AIR.DRAG=0.008 (repeatable): try a tuning without editing config.js. */
export function applySets(argv) {
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--set') {
    const [path, val] = argv[i + 1].split('='), keys = path.split('.');
    let o = C; for (const k of keys.slice(0, -1)) o = o[k];
    o[keys.at(-1)] = val === 'true' ? true : val === 'false' ? false : +val;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv, arg = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d);
  applySets(a);
  const out = runAll({ ways: arg('ways', 'roll,crouch,fast').split(','), lines: !a.includes('--no-lines') });
  if (a.includes('--json')) fs.writeFileSync(arg('json'), JSON.stringify(out));
  console.log(report(out, { quiet: a.includes('--quiet') }));
}
