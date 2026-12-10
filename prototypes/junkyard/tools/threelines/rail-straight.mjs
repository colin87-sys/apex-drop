// Riding straight at a rail (coin, 10 Dec: "if I ride straight, shouldn't it ... go into the lip and then go onto the rail? Sometimes I'll just go
// close to it and it just doesn't do anything, it just rides right past it").
//
// For every built rail of a line whose end can be ridden into from the snow (railreach.mjs's hop: the end stands at most 2.5 m over the snow
// 1.5 m before it), the rider rides at it along the rail's own axis from 25 m back, lined up `aim` m to its side (uniform in +-AIM), at the line's
// speed x 0.8 to 1.3, with a thumb's lag and wander, and either
//   none   no tap at all: ride straight into it
//   tap    one tap 0.15 to 0.5 s before the entry (and a second one if still on the snow 0.25 s later), as railreach.mjs
// A try counts as a lock when the rider grinds this rail (or its twin).
//   JJ_MAP=peakpark node tools/threelines/rail-straight.mjs peak [--tries 16] [--aim 1.0] [--json out.json]
process.env.JJ_MAP = process.env.JJ_MAP || 'peakpark';
const { createRider } = await import('../../src/sim/rider.js');
if (process.argv.includes('--rails2')) (await import('../../src/config.js')).setRails2(true);
const { groundAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const C = await import('./connect.mjs');
const { geom } = await import('./railreach.mjs');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR, DEG = Math.PI / 180;
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINE = args.find((a) => ['peak', 'maple', 'petrov'].includes(a)) || 'peak';
const TRIES = +opt('--tries', 16), AIM = +opt('--aim', 1.0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const base = (id) => String(id).split('.')[0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const short = (id) => String(id).replace(/^[A-Z]+-/, '');
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

function tryStraight(q, dir, vRef, R, mode) {
  const g = geom(q), e = g.at(dir > 0 ? 0 : g.len), tx = dir * e.tx, tz = dir * e.tz, h = Math.atan2(tx, tz);
  if (e.y - groundAt(e.x - tx * 1.5, e.z - tz * 1.5) > 2.5) return null;
  const aim = (R() * 2 - 1) * AIM, back = 25;
  const x0 = e.x - tx * back + tz * aim, z0 = e.z - tz * back - tx * aim;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  const climb = clamp(groundAt(e.x, e.z) - groundAt(x0, z0), 0, 4);
  r.speed = Math.max(4 * SF, vRef * (0.8 + 0.5 * R()), Math.sqrt((6 * SF) ** 2 + 2 * 15 * climb));
  const lag = Math.round((0.10 + 0.15 * R()) / DT), gain = 2.0 * (0.7 + 0.6 * R()), hist = [];
  const lead = 0.15 + 0.35 * R();
  let wander = 0, tapped = false, retap = false, tapT = 0, seen = 0;
  for (let t = 0; t < 8; t += DT) {
    wander += (-wander / 1.5 + gauss(R) * 0.12 * Math.sqrt(2 / 1.5) / Math.sqrt(DT)) * DT;
    const al = (r.x - e.x) * tx + (r.z - e.z) * tz;
    const px = e.x + tx * (al + 8) + tz * aim, pz = e.z + tz * (al + 8) - tx * aim;
    hist.push(clamp(wrap(Math.atan2(px - r.x, pz - r.z) - r.heading) * gain, -1, 1) + wander);
    const inp = { steer: r.mode === 'GRIND' ? 0 : clamp(hist.length > lag ? hist[hist.length - 1 - lag] : 0, -1, 1) };
    const v = Math.max(1, r.mode === 'AIR' ? Math.hypot(r.vx, r.vz) : r.speed);
    if (mode === 'tap') {
      if (!tapped && -al / v < lead) { tapped = true; tapT = t; inp.pop = true; }
      else if (tapped && !retap && r.mode === 'RIDE' && t - tapT > 0.25 && al < 4) { retap = true; inp.pop = true; }
    }
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const ev = r.events[seen];
      if (ev.type === 'grind') return base(ev.rail) === base(q.id) || C.twinsOf(base(q.id))?.has(base(ev.rail)) ? 'OK' : 'other';
      if (ev.type === 'respawn') return 'respawn';
    }
    if (al > 4.5 && r.mode === 'RIDE') return 'past';
    if (r.mode === 'RIDE' && r.speed < 1.5 * SF && t > 2) return 'stop';
  }
  return 'past';
}

const L = await import('../../src/park/layout.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
function lineSpeed(line) {
  const sp = L.SPAWNS.find((q) => q.line === line && q.label !== 'Hub') || L.SPAWNS[0];
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line: 'main' }), tr = [];
  for (let t = 0, lift = false; t < 150 && !lift; t += DT) { r.step(DT, ap.input(r)); if (r.events.some((e) => e.type === 'lift')) lift = true; if (Math.round(t / DT) % 12 === 0) tr.push([r.x, r.z, r.speed]); }
  return (x, z) => { let best = 12 * SF, bd = 1e9; for (const p of tr) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = p[2]; } } return bd < 60 ? best : 12 * SF; };
}

const vAt = lineSpeed(LINE), N = C.nodes(LINE), rows = [];
let R = rng(11);
for (const Bn of N.filter((n) => n.kind === 'R' && (!process.env.RS_ONLY || process.env.RS_ONLY.split(',').includes(short(n.id))))) {
  for (const dir of [1, -1]) {
    const g = geom(Bn.q), e = g.at(dir > 0 ? 0 : g.len), vRef = Math.max(6 * SF, vAt(e.x, e.z));
    const row = { id: short(Bn.id), name: Bn.rec.name, role: Bn.rec.role, end: dir > 0 ? 0 : 1, entryH: +(e.y - groundAt(e.x, e.z)).toFixed(2) };
    let ok = true;
    for (const mode of ['none', 'tap']) {
      const res = {};
      for (let i = 0; i < TRIES; i++) { const o = tryStraight(Bn.q, dir, vRef, R, mode); if (o === null) { ok = false; break; } res[o] = (res[o] || 0) + 1; }
      if (!ok) break;
      row[mode] = res;
    }
    if (ok) rows.push(row);
  }
}
const rate = (m) => rows.reduce((s, r) => s + (r[m].OK || 0), 0) / (rows.length * TRIES);
const lineRows = rows.filter((r) => r.role === 'line');
const rateL = (m) => lineRows.reduce((s, r) => s + (r[m].OK || 0), 0) / Math.max(1, lineRows.length * TRIES);
console.log(`${LINE}: ${rows.length} rail ends ridable from the snow, ${TRIES} tries each, aim +-${AIM} m`);
console.log(`  no tap: ${(100 * rate('none')).toFixed(0)}% lock (line rails ${(100 * rateL('none')).toFixed(0)}%, others ${(100 * (rows.length ? rows.filter((r) => r.role !== 'line').reduce((s, r) => s + (r.none.OK || 0), 0) / Math.max(1, (rows.length - lineRows.length) * TRIES) : 0)).toFixed(0)}%)`);
console.log(`  tap:    ${(100 * rate('tap')).toFixed(0)}% lock (line rails ${(100 * rateL('tap')).toFixed(0)}%)`);
const why = (m) => { const w = {}; for (const r of rows) for (const [k, v] of Object.entries(r[m])) if (k !== 'OK') w[k] = (w[k] || 0) + v; return w; };
console.log('  misses no tap:', JSON.stringify(why('none')), ' tap:', JSON.stringify(why('tap')));
if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(rows, null, 1));
