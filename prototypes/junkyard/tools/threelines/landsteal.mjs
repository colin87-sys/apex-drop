// THREE LINES landing check for the rail reach pass: does the wider rail capture take landings that were meant for the snow?
//   node tools/threelines/landsteal.mjs [peak|maple|petrov ...] [--tries N] [--json out.json]
// Every built kicker of a line is ridden on its own axis from 25 m back (speed 0.7 to 1.25 x the line's, aim 0 +- 0.5 m, a thumb lag of 0.1 to 0.25 s),
// with a pop at the lip (sd 0.07 s), holding the kicker's own heading in the air and never tapping or steering for a rail: a rider who means to land.
// Per kicker: how many flights ended on a rail (a grind before touching the snow), crashed (a bad landing grade or a respawn), or landed clean.
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
// --rails2: rails 2 on, as the combined build has it (window.JJ_RAILS2)
if (process.argv.includes('--rails2')) (await import('../../src/config.js')).setRails2(true);
const { groundAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const C = await import('./connect.mjs');
import fs from 'node:fs';

const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR;
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINESEL = args.filter((a) => ['peak', 'maple', 'petrov'].includes(a));
const TRIES = +opt('--tries', 16);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (R) => { const u = Math.max(1e-9, R()), v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function lineSpeed(line) {
  const sp = L.SPAWNS.find((q) => q.line === line && q.label !== 'Hub');
  const r = createRider({ spawn: sp }), ap = createAutopilot({ line }), tr = [];
  for (let t = 0, lift = false; t < 150 && !lift; t += DT) { r.step(DT, ap.input(r)); if (r.events.some((e) => e.type === 'lift')) lift = true; if (Math.round(t / DT) % 12 === 0) tr.push([r.x, r.z, r.speedNow ?? r.speed]); }
  return (x, z) => { let best = 12 * SF, bd = 1e9; for (const q of tr) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; best = q[2]; } } return bd < 60 ? best : 12 * SF; };
}

function tryKick(A, vRef, R) {
  const h = A.hIn, back = 25 + A.k.L, aim = gauss(R) * 0.5;
  const x0 = A.entry[0] - Math.sin(h) * back + Math.cos(h) * aim, z0 = A.entry[1] - Math.cos(h) * back - Math.sin(h) * aim;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  r.speed = Math.max(4 * SF, vRef * (0.7 + 0.55 * R()));
  const lag = Math.round((0.10 + 0.15 * R()) / DT), gain = 2.0 * (0.7 + 0.6 * R()), err = gauss(R) * 0.07, hist = [];
  let seen = 0, popped = false, off = false;
  for (let t = 0; t < 12; t += DT) {
    const ux = Math.sin(h), uz = Math.cos(h), al = (r.x - A.entry[0]) * ux + (r.z - A.entry[1]) * uz;
    const px = A.entry[0] + ux * (al + 8) + uz * aim, pz = A.entry[1] + uz * (al + 8) - ux * aim;
    hist.push(r.mode === 'AIR' ? 0 : clamp(wrap(Math.atan2(px - r.x, pz - r.z) - r.heading) * gain, -1, 1));
    const inp = { steer: r.mode === 'GRIND' ? 0 : clamp(hist.length > lag ? hist[hist.length - 1 - lag] : 0, -1, 1) };
    const v = Math.max(1, Math.hypot(r.vx, r.vz)), tl = ((A.lip[0] - r.x) * ux + (A.lip[1] - r.z) * uz) / v;
    if (!popped && r.mode === 'RIDE' && tl < 0.08 + err) { popped = true; inp.pop = true; }
    r.step(DT, inp);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && String(e.from).split('.')[0] === A.id) off = true;
      if (!off) { if (e.type === 'respawn') return 'noA'; continue; }
      if (e.type === 'grind') return 'rail';
      if (e.type === 'respawn') return 'crash';
      if (e.type === 'land') return r.mode === 'GRIND' ? 'rail' : /CRASH|BAIL|WIPE/i.test(String(e.grade)) ? 'crash' : 'clean';
    }
    if (!off && al > A.k.L + 3) return 'noA';
  }
  return off ? 'clean' : 'noA';
}

export function runLine(line, tries = TRIES) {
  const vAt = lineSpeed(line), rows = [];
  for (const A of C.nodes(line).filter((n) => n.kind === 'K')) {
    const R = rng(7919 + rows.length * 104729 + line.length), vRef = Math.max(6 * SF, vAt(A.entry[0], A.entry[1])), n = { rail: 0, crash: 0, clean: 0, noA: 0 };
    for (let i = 0; i < tries; i++) n[tryKick(A, vRef, R)]++;
    rows.push({ id: A.id, name: A.rec.name, ...n });
  }
  return rows;
}

if (process.argv[1]?.endsWith('landsteal.mjs')) {
  const out = {};
  for (const line of LINESEL.length ? LINESEL : ['peak', 'maple', 'petrov']) {
    const rows = (out[line] = runLine(line)), sum = (k) => rows.reduce((s, q) => s + q[k], 0);
    console.log(`${line}: ${rows.length} kickers, ${sum('clean') + sum('rail') + sum('crash')} flights: clean ${sum('clean')}, onto a rail ${sum('rail')}, crash ${sum('crash')} (not taken off ${sum('noA')})`);
    for (const q of rows) if (q.rail || q.crash > 2) console.log(`  ${q.id} ${q.name.slice(0, 30)}: rail ${q.rail}, crash ${q.crash}, clean ${q.clean}`);
  }
  if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(out, null, 1));
}
