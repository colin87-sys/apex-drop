// A (continued). What the lines really do: every take-off of the autopilot on every line, in four styles
// (idle: steer only; tricks: the showcase tricks; hot: PERFECT POP on every gold zone, tricks, the burst whenever the
// meter is full; wander: idle with a +-0.3 steering wobble, a careless thumb), several seeds each. Also the chain
// "big air, then a small feature fast", and a straight-line scan of the bare terrain for take-offs with no feature.
// JJ_ROOT=<prototypes/junkyard> node lines-audit.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { R, L, T, C, AP, DT, G, DEG, KICKER_BY_ID, sizeOf, designV, f1, f2, table } from './launch-lib.mjs';

const OUT = process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), 'out');
fs.mkdirSync(OUT, { recursive: true });
const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingMiddle'];
const STYLES = { idle: { seeds: [0, 1, 2], wob: 0.04 }, tricks: { seeds: [0, 1], wob: 0.04, tricks: true }, hot: { seeds: [0, 1, 2], wob: 0.04, tricks: true, hot: true }, wander: { seeds: [1, 2, 3, 4, 5, 6], wob: 0.3 } };
const Q_BY_ID = Object.fromEntries(L.QUARTERS.map((q) => [q.id, q]));
const clsOf = (id) => (KICKER_BY_ID[id] ? sizeOf(KICKER_BY_ID[id]) : Q_BY_ID[id] ? (Q_BY_ID[id].bank ? 'BANK' : 'QUARTER') : L.SPINES.some((s) => s.id === id) ? 'SPINE' : L.RAILS.some((s) => s.id === id) ? 'RAIL' : id ? 'OTHER' : 'TERRAIN');

function ride(line, style, seed) {
  const o = STYLES[style];
  const r = R.createRider();
  const ap = AP.createAutopilot({ line, tricks: !!o.tricks, pops: o.hot ? (q) => q.mode === 'RIDE' && !!R.popZoneAt(q.x, q.z) : null, railPops: !!o.hot });
  const rnd = L.mulberry32(seed * 7919 + 13);
  let wobble = 0, target = 0, t = 0, seen = 0, cur = null, lastLand = null, maxRatio = { v: 0 };
  const airs = [];
  while (t < 300 && r.z < 2290) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * o.wob;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    const pv = r.speed, pvy = r.vy, wasRide = r.mode === 'RIDE', px = r.x, pz = r.z;
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))), boost: !!o.hot && r.meter >= 1 });
    t += DT;
    if (wasRide && r.mode === 'RIDE' && Math.abs(r.vy) / Math.max(1, r.speed) > maxRatio.v) maxRatio = { v: Math.abs(r.vy) / r.speed, x: r.x, z: r.z, vy: r.vy, speed: r.speed };
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff') {
        cur = { line, style, seed, from: e.from, cls: clsOf(e.from), tkind: e.kind, x: e.x, z: e.z, y0: r.takeoffY, vGround: wasRide ? pv : null, vyGround: wasRide ? pvy : null, vh: e.speed, vy: e.vy,
          angle: Math.atan2(e.vy, e.speed) / DEG, apexY: r.y, apexG: 0, burst: r.burstT > 0,
          prev: lastLand ? { from: lastLand.from, air: lastLand.air, dt: t - lastLand.t, speed: lastLand.speed, apexUp: lastLand.apexUp } : null };
      } else if ((e.type === 'land' || e.type === 'grind') && cur) {
        cur.air = e.airTime ?? r.airTime; cur.dist = Math.hypot(r.x - cur.x, r.z - cur.z); cur.apexUp = cur.apexY - cur.y0; cur.apexGround = cur.apexG; cur.drop = cur.y0 - r.y;
        cur.surface = e.surface || e.rail; cur.landSpeed = r.speed; cur.grade = e.grade;
        delete cur.apexY; delete cur.apexG;
        airs.push(cur);
        lastLand = { from: cur.from, air: cur.air, t, speed: r.speed, apexUp: cur.apexUp };
        cur = null;
      } else if (e.type === 'respawn') { cur = null; lastLand = null; }
    }
    r.events.length = 0; seen = 0;
    if (cur && r.mode === 'AIR') { cur.apexY = Math.max(cur.apexY, r.y); cur.apexG = Math.max(cur.apexG, r.y - T.groundAt(r.x, r.z)); }
  }
  return { airs, time: t, z: r.z, respawns: r.stats.respawns, maxRatio, top: r.run.top };
}

const all = [], runs = [];
for (const line of LINES) for (const style of Object.keys(STYLES)) for (const seed of STYLES[style].seeds) {
  const o = ride(line, style, seed);
  runs.push({ line, style, seed, time: o.time, z: o.z, respawns: o.respawns, top: o.top, maxRatio: o.maxRatio, n: o.airs.length });
  all.push(...o.airs);
}
fs.writeFileSync(path.join(OUT, 'lines-airs.json'), JSON.stringify({ runs, airs: all }));
console.log(`rides ${runs.length}, airs ${all.length}`);
console.log('\n### Rides\n');
console.log(table(['line', 'style', 'seed', 'time s', 'reached pz', 'top m/s', 'respawns', 'airs', 'steepest ground vy/speed (at px, pz)'], runs.map((q) => [q.line, q.style, q.seed, f1(q.time), f1(q.z), f1(q.top), q.respawns, q.n, `${f2(q.maxRatio.v)} = ${f1(Math.atan(q.maxRatio.v) / DEG)} deg (${f1(q.maxRatio.x)}, ${f1(q.maxRatio.z)})`])));

const real = all.filter((a) => a.tkind !== 'hop-on' && a.tkind !== 'hop' && a.air > 0.3);
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
// ---- per feature: arrival speeds on the lines against the design speed ----
const by = new Map();
for (const a of real) { const k = a.from || `terrain@${Math.round(a.x / 10) * 10},${Math.round(a.z / 10) * 10}`; if (!by.has(k)) by.set(k, []); by.get(k).push(a); }
const feat = [...by].map(([id, list]) => {
  const k = KICKER_BY_ID[id];
  const sp = list.map((a) => a.vh), up = list.map((a) => a.apexUp), gr = list.map((a) => a.apexGround);
  const idle = list.filter((a) => a.style === 'idle'), hot = list.filter((a) => a.style === 'hot');
  return { id, cls: list[0].cls, n: list.length, lines: [...new Set(list.map((a) => a.line))].join(' '), vd: k ? designV(k) : null, hasV: !!(k && k.v), vMin: Math.min(...sp), vMed: med(sp), vMax: Math.max(...sp),
    vIdle: med(idle.map((a) => a.vh)), vHot: Math.max(...hot.map((a) => a.vh), -Infinity), upMed: med(up), upMax: Math.max(...up), grMax: Math.max(...gr), angMax: Math.max(...list.map((a) => a.angle)), airMax: Math.max(...list.map((a) => a.air)),
    worst: list.reduce((p, q) => (q.apexUp > p.apexUp ? q : p)) };
});
fs.writeFileSync(path.join(OUT, 'lines-features.json'), JSON.stringify(feat));
console.log(`\n### Take-offs the lines make: ${feat.length} distinct take-off places (${feat.filter((f) => !f.id.startsWith('terrain@')).length} features, ${feat.filter((f) => f.id.startsWith('terrain@')).length} bare-terrain spots)\n`);
const CAP = { WEDGE: 1.0, S: 1.5, M: 2.5, TABLE: 2.5, L: 4, XL: 6, SPINE: 2, BANK: 3, QUARTER: 6, RAIL: 2.5, TERRAIN: 1.5, OTHER: 2.5 };
const hi = feat.filter((f) => f.upMax > CAP[f.cls]).sort((a, b) => b.upMax / CAP[b.cls] - a.upMax / CAP[a.cls]);
console.log(`Over the class cap on apex above the take-off (${JSON.stringify(CAP)}): ${hi.length} of ${feat.length}\n`);
console.log(table(['take-off', 'class', 'lines', 'n', 'design v', 'v idle', 'v max', 'apex up med', 'apex up max', 'apex ground max', 'angle max', 'air max', 'worst: line/style', 'worst vGround', 'worst vyGround', 'worst kind'],
  hi.slice(0, 80).map((f) => [f.id, f.cls, f.lines, f.n, f.vd ? `${f.vd}${f.hasV ? '' : '*'}` : '-', f1(f.vIdle), f1(f.vMax), f1(f.upMed), f1(f.upMax), f1(f.grMax), f1(f.angMax), f2(f.airMax), `${f.worst.line}/${f.worst.style}${f.worst.burst ? '+burst' : ''}`, f1(f.worst.vGround), f1(f.worst.vyGround), f.worst.tkind])));
// ---- arrival speed against design speed (kickers) ----
const kf = feat.filter((f) => KICKER_BY_ID[f.id]);
console.log('\n### Kickers the lines take: arrival speed against the design speed (* = no `v` in the layout: the class default)\n');
console.log(table(['kicker', 'class', 'design v', 'v idle', 'v min', 'v max', 'max / design', 'apex up at design (sim law)', 'apex up max', 'x'], kf.sort((a, b) => b.vMax / b.vd - a.vMax / a.vd).slice(0, 60).map((f) => {
  const k = KICKER_BY_ID[f.id], upD = (f.vd * Math.sin(k.lip * DEG)) ** 2 / (2 * G);
  return [f.id, f.cls, `${f.vd}${f.hasV ? '' : '*'}`, f1(f.vIdle), f1(f.vMin), f1(f.vMax), f2(f.vMax / f.vd), f1(upD), f1(f.upMax), f1(f.upMax / upD)];
})));
// ---- the chain: a big air, then a small feature within 6 s ----
const small = new Set(['WEDGE', 'S', 'M', 'SPINE', 'TERRAIN', 'BANK']);
const chains = real.filter((a) => a.prev && a.prev.air >= 1.6 && a.prev.dt < 6 && small.has(a.cls));
const cb = new Map();
for (const a of chains) { const k = `${a.prev.from || 'terrain'} > ${a.from || 'terrain'}`; if (!cb.has(k)) cb.set(k, []); cb.get(k).push(a); }
console.log(`\n### Big air (1.6 s or more), then a small feature within 6 s: ${cb.size} pairs seen\n`);
console.log(table(['pair', 'class', 'lines', 'styles', 'n', 'gap s', 'landing speed of the big air', 'arrival v (min to max)', 'design v', 'apex up max', 'apex ground max', 'air max', 'dist max'],
  [...cb].sort((a, b) => Math.max(...b[1].map((q) => q.apexUp)) - Math.max(...a[1].map((q) => q.apexUp))).slice(0, 50).map(([k, l]) => {
    const kk = KICKER_BY_ID[l[0].from];
    return [k, l[0].cls, [...new Set(l.map((a) => a.line))].join(' '), [...new Set(l.map((a) => a.style))].join(' '), l.length, f1(med(l.map((a) => a.prev.dt))), f1(med(l.map((a) => a.prev.speed))), `${f1(Math.min(...l.map((a) => a.vh)))} to ${f1(Math.max(...l.map((a) => a.vh)))}`, kk ? `${designV(kk)}${kk.v ? '' : '*'}` : '-', f1(Math.max(...l.map((a) => a.apexUp))), f1(Math.max(...l.map((a) => a.apexGround))), f2(Math.max(...l.map((a) => a.air))), f1(Math.max(...l.map((a) => a.dist)))];
  })));
// ---- bare terrain ----
const terr = feat.filter((f) => f.id.startsWith('terrain@')).sort((a, b) => b.upMax - a.upMax);
console.log(`\n### Bare-terrain take-offs on the lines (no feature id), by apex above the take-off\n`);
console.log(table(['where (px, pz to 10 m)', 'lines', 'n', 'v med', 'v max', 'apex up max', 'apex ground max', 'angle max', 'air max', 'worst vyGround', 'kind'], terr.slice(0, 40).map((f) => [f.id.slice(8), f.lines, f.n, f1(f.vMed), f1(f.vMax), f1(f.upMax), f1(f.grMax), f1(f.angMax), f2(f.airMax), f1(f.worst.vyGround), f.worst.tkind])));
