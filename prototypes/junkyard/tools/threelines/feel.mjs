// THREE LINES feel numbers against Shredders' recovered values (feel pass, 9 Dec).
//   node tools/threelines/feel.mjs [turn] [kickers] [pop] [--md out.md]
// turn     the carve at full steer by speed: our rate and radius against Shredders' turn law (PhysicsTurnData.UpdateFromLean: omega = 35 tan(lean) grip s / v,
//          s = min(1, (v + 2) / 25), grip 0.9, capped at 4 rad/s) at a 45 degree lean and at the code's cap (tan 1.22). Lengths are 1:1, so radii compare directly
// kickers  every line kicker from 30 m back at its design speed: no pop, a perfect pop, a charged pop: the air in the seconds the player lives through
//          (with the air's own clock, SIM.AIR_G), the same air in Shredders' seconds, distance and height
// pop      a tap 0.05 to 1.0 s before each line kicker's lip: PERF (the gold zone), pop (kept for the lip), wasted (an ollie on the flat, the lip unpopped)
// Speeds print in real m/s (simulation / 1.225).
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { groundAt } = await import('../../src/park/terrain.js');
const { SIM, AIR, RIDE } = await import('../../src/config.js');
import fs from 'node:fs';

const DT = 1 / 120, SF = Math.sqrt(AIR.GRAVITY / 10), AIR_RATE = Math.sqrt(SIM.AIR_G / 15);
const args = process.argv.slice(2), want = (k) => !args.some((a) => ['turn', 'kickers', 'pop'].includes(a)) || args.includes(k);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const out = [];

/** The heading rate at full steer with the speed held at v (simulation m/s), on the hub's flat. */
export function turnRate(v, steer = 1) {
  const r = createRider({ spawn: L.SPAWNS[0] });
  let acc = 0, n = 0, last = null;
  // (held at the spawn: a full carve at speed otherwise runs off the hub's pad into its edge. The turn's lag (PARAMS.turnLag, Shredders' 0.15 s lean and
  // 1/12 s smoothing) has settled by 0.8 s)
  const x0 = r.x, z0 = r.z;
  for (let t = 0; t < 1.3; t += DT) {
    r.speed = v; r.x = x0; r.z = z0; r.step(DT, { steer });
    if (t > 0.8 && r.mode === 'RIDE') { if (last !== null) { acc += wrap(r.heading - last); n++; } last = r.heading; } else last = null;
  }
  return n ? acc / (n * DT) : NaN;
}
/** Shredders' full-lean turn rate in our units at simulation speed v. */
export const shredRate = (v, tan = 1) => { const vr = v / SF; return Math.min(4, 35 * tan * 0.9 * Math.min(1, (vr + 2) / 25) / vr) * SF; };

if (want('turn')) {
  out.push('\n## Carve at full steer\n', '| speed (real m/s) | old rate (deg/s) | new rate | old radius (m) | new radius | Shredders radius, 45 deg lean | Shredders radius, lean cap |', '|---|---|---|---|---|---|---|');
  for (const v of [8, 12, 16, 20, 24, 28]) {
    const old = RIDE.TURN_RATE * clamp(RIDE.TURN_SPEED_REF / v, RIDE.TURN_SCALE_MIN, RIDE.TURN_SCALE_MAX), now = turnRate(v);
    out.push(`| ${(v / SF).toFixed(1)} | ${(old * 57.3 / SF).toFixed(0)} | ${(now * 57.3 / SF).toFixed(0)} | ${(v / old).toFixed(1)} | ${(v / now).toFixed(1)} | ${(v / shredRate(v)).toFixed(1)} | ${(v / shredRate(v, 1.22)).toFixed(1)} |`);
  }
}

export function flyKicker(k, mode, vMul = 1, back = 30) {
  const h = k.rot * Math.PI / 180, sx = Math.sin(h), sz = Math.cos(h), x0 = k.c[0] - sx * back, z0 = k.c[1] - sz * back;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  r.speed = k.v * vMul;
  let t = 0, tapped = false, take = null, land = null, seen = 0, apex = -1e9, vLip = null, duck = false;
  while (t < 14 && !land) {
    const d = (k.c[0] - r.x) * sx + (k.c[1] - r.z) * sz, wantH = d > 6 ? Math.atan2(k.c[0] - r.x, k.c[1] - r.z) : h;
    const inp = { steer: r.mode === 'RIDE' ? clamp(wrap(wantH - r.heading) * 2, -1, 1) : 0 };
    if (r.mode === 'RIDE' && !take) {
      vLip = r.speed;
      if (mode === 'pop' && !tapped && d < Math.max(0.6, r.speed * 0.08)) { inp.pop = true; tapped = true; }
      if (typeof mode === 'number' && !tapped && d < r.speed * mode) { inp.pop = true; tapped = true; }
      if (mode === 'charge') { if (d < r.speed * 0.9 && d > Math.max(0.6, r.speed * 0.08)) { inp.pressDir = 'down'; duck = true; } else if (duck && !tapped) { inp.release = 'down'; inp.releaseMs = 600; tapped = true; } }
    }
    r.step(DT, inp); t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && !take && e.from === k.id) take = { ...e, t, y: r.y, x: r.x, z: r.z, n: seen };
      else if (e.type === 'takeoff' && !take) take = null, (flyKicker.flat = (flyKicker.flat || 0) + 1);
      if (e.type === 'land' && take) land = { ...e, t, x: r.x, z: r.z, y: r.y };
      if (e.type === 'respawn' && take) land = { grade: 'RESPAWN', t, x: r.x, z: r.z, y: r.y };
    }
    if (take && r.mode === 'AIR') apex = Math.max(apex, r.y - take.y);
    if (!take && d < -6) break;
  }
  if (!take || !land) return null;
  return { vLip, kind: take.kind, air: land.t - take.t, dist: Math.hypot(land.x - take.x, land.z - take.z), apex, grade: land.grade };
}
const lineKickers = () => L.KICKERS.filter((k) => k.role === 'line').sort((a, b) => (a.line + String(a.order).padStart(3, '0')).localeCompare(b.line + String(b.order).padStart(3, '0')));

if (want('kickers')) {
  out.push('\n## Line kickers at their design speed\n', '| kicker | lip height (m) | pop | lip speed (real m/s) | air, player seconds | same air in Shredders seconds | distance (m) | height (m) | landing |', '|---|---|---|---|---|---|---|---|---|');
  for (const k of lineKickers()) for (const mode of ['none', 'pop', 'charge']) {
    const f = flyKicker(k, mode);
    out.push(`| ${k.id} | ${k.H.toFixed(1)} | ${mode} | ` + (f ? `${(f.vLip / SF).toFixed(1)} | ${(f.air / AIR_RATE).toFixed(2)} | ${(f.air * SF).toFixed(2)} | ${f.dist.toFixed(1)} | ${f.apex.toFixed(1)} | ${f.grade} |` : 'no flight off it | | | | | |'));
  }
}

if (want('pop')) {
  const leads = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0];
  out.push('\n## A tap this long before the lip\n', '| kicker | ' + leads.map((l) => l + ' s').join(' | ') + ' |', '|---|' + leads.map(() => '---').join('|') + '|');
  for (const k of lineKickers()) out.push(`| ${k.id} | ` + leads.map((l) => { const f = flyKicker(k, l); return !f ? 'no flight' : f.kind === 'perfect-pop' ? 'PERF' : f.kind === 'pop' ? 'pop' : 'wasted'; }).join(' | ') + ' |');
}
if (process.argv[1] && process.argv[1].endsWith('feel.mjs')) {
  console.log(out.join('\n'));
  if (args.includes('--md')) fs.writeFileSync(args[args.indexOf('--md') + 1], out.join('\n'));
}
