// Bump-air report (the "small bumps launch me" playtest): ride every map line with the autopilot (no pops) and
// count every take-off by where it came from: a kicker or authored feature, a natural hit (wind lip, cornice,
// roller marked on the map), or plain snow (a bump or roll-over the map does not mark). For each class: how many,
// the air (real s, median and p90) and the share of the ride spent in the air. Real units (SIM.WORLD_RATE).
//   JJ_MAP=glacier node tools/bump-air.mjs [--seeds 3] [--json out.json]
import fs from 'node:fs';
import { createRider } from '../src/sim/rider.js';
import { createAutopilot } from '../src/sim/autopilot.js';
import { LINES, mulberry32 } from '../src/park/layout.js';
import { NAT_IDS } from '../src/park/natural.js';
import * as C from '../src/config.js';
import { groundAt } from '../src/park/terrain.js';

const realTime = C.realTime || ((t) => t);
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SEEDS = +opt('--seeds', 3), JSON_OUT = opt('--json', null);
const DT = 1 / 120, MAXT = 300;

function classify(from) {
  if (!from) return 'plain';
  if (NAT_IDS.has(from)) return 'natural';
  return 'feature';
}

function rideLine(line, seed) {
  const r = createRider();
  const ap = createAutopilot({ line });
  const rnd = mulberry32(seed);
  let t = 0, seen = 0, wobble = 0, target = 0, airT = 0, done = false, open = null;
  const airs = [];
  let dist = 0;
  while (t < MAXT && !done) {
    if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * 0.04;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const px = r.x, pz = r.z;
    r.step(DT, { ...inp, tap: false, flick: null, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + wobble)) });
    t += DT; dist += Math.hypot(r.x - px, r.z - pz);
    if (r.mode === 'AIR') airT += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff') open = { cls: classify(e.from), kind: e.kind, from: e.from, x: e.x, z: e.z, y0: r.y, top: r.y, gap: 0, h: r.heading, speed: C.realSpeed ? C.realSpeed(e.speed) : e.speed };
      if (e.type === 'land' && open) { airs.push({ ...open, air: realTime(e.airTime), grade: e.grade, lx: e.x, lz: e.z }); open = null; }
      if (e.type === 'finish' || e.type === 'respawn') done = done || e.type === 'finish';
    }
    if (open && r.mode === 'AIR') { open.top = Math.max(open.top, r.y); open.gap = Math.max(open.gap, r.y - groundAt(r.x, r.z)); }
  }
  return { line, seed, airs, time: realTime(t), airShare: airT / t, km: dist / 1000 };
}

const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const rides = [];
for (const line of Object.keys(LINES)) for (let s = 1; s <= SEEDS; s++) rides.push(rideLine(line, s));

const all = rides.flatMap((r) => r.airs);
const km = rides.reduce((a, r) => a + r.km, 0), secs = rides.reduce((a, r) => a + r.time, 0);
const out = { map: process.env.JJ_MAP || 'junkyard', rides: rides.length, km: +km.toFixed(2), airShare: +(rides.reduce((a, r) => a + r.airShare * r.time, 0) / secs).toFixed(3), classes: {} };
for (const cls of ['plain', 'natural', 'feature']) {
  const a = all.filter((x) => x.cls === cls);
  const air = a.map((x) => x.air), h = a.map((x) => x.top - x.y0);
  out.classes[cls] = { n: a.length, perKm: +(a.length / km).toFixed(1), airMed: +q(air, 0.5).toFixed(2), airP90: +q(air, 0.9).toFixed(2), airSum: +air.reduce((s, v) => s + v, 0).toFixed(1), riseMed: +q(h, 0.5).toFixed(2), gapMed: +q(a.map((x) => x.gap), 0.5).toFixed(2), gapP90: +q(a.map((x) => x.gap), 0.9).toFixed(2), speedMed: +q(a.map((x) => x.speed), 0.5).toFixed(1), over03: a.filter((x) => x.air >= 0.3).length };
}
const feats = new Set(all.filter((x) => x.cls === 'feature').map((x) => x.from));
out.featuresFlown = feats.size;
out.grades = all.reduce((m, x) => ((m[x.grade] = (m[x.grade] || 0) + 1), m), {});
console.log(JSON.stringify(out, null, 1));
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ ...out, airs: all }, null, 1));
