// A. Launch heights of every take-off in the park at a sweep of arrival speeds. Writes out/launch-sweep.json and
// prints the outlier tables (markdown). JJ_ROOT=<prototypes/junkyard> node launch-audit.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { R, L, T, C, FP, DT, G, DEG, KICKER_BY_ID, sizeOf, designV, measure, f1, f2, table } from './launch-lib.mjs';

const OUT = process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), 'out');
fs.mkdirSync(OUT, { recursive: true });
const SPEEDS = [8, 11, 14, 17, 20, 24, 28, 32];
const rows = [];
const push = (feature, cls, kind, v, m, extra = {}) => rows.push({ feature, cls, kind, vIn: v, ...(m || { miss: true }), ...extra });

// ---- kickers (straight, hips in their turned frame) ----
for (const k of L.KICKERS) {
  const e = R.MAGNET_ENTRIES.find((q) => q.id === k.id);
  const cls = sizeOf(k), vd = designV(k);
  for (const v of [...SPEEDS, vd]) {
    let m = null;
    for (const back of [10, 3, 0.5]) {
      m = measure({ x: e.x - Math.sin(e.dir) * back, z: e.z - Math.cos(e.dir) * back, heading: e.dir }, v, { want: (ev) => ev.from === k.id && ev.kind === 'lip', T: 4 });
      if (m) break;
    }
    push(k.id, cls, k.zone === 'garden' ? 'kicker-garden' : k.rot ? 'hip' : 'kicker', v, m, { design: v === vd && !SPEEDS.includes(v) ? true : v === vd, vd, H: k.H, lip: k.lip, zone: k.zone, alt: !!k.alt });
  }
}
// ---- spines: over the ridge, down the hill ----
for (const s of L.SPINES) for (const v of SPEEDS) push(s.id, 'SPINE', 'spine', v, measure({ x: s.px, z: s.pz0 - 8, heading: 0 }, v, { want: (ev) => ev.kind === 'lip' && ev.air > 0.25, T: 4 }), { H: s.H });
// ---- quarters and banks: up the face on a diagonal (30 and 55 degrees across), from 6 m out ----
for (const q of L.QUARTERS) {
  const x = FP.quarterExtent(q), fr = q.rot ? FP.rotFrame(q) : null;
  for (const acrossDeg of [30, 55]) for (const v of SPEEDS) {
    const a = acrossDeg * DEG, zm = (q.pz0 + q.pz1) / 2;
    let u = x.x0 - x.side * 6 * Math.sin(a) / Math.sin(a), w = zm - 6 / Math.tan(a) - 2;
    let sx = u, sz = w, hd = Math.atan2(x.side * Math.sin(a), Math.cos(a));
    if (fr) { const p = FP.toWorldFrame(fr, u, w); sx = p[0]; sz = p[1]; hd += (q.rot || 0) * DEG; }
    const m = measure({ x: sx, z: sz, heading: hd }, v, { want: (ev) => (ev.kind === 'quarter' || ev.kind === 'lip') && ev.air > 0.25, T: 4 });
    push(q.id, q.bank ? 'BANK' : 'QUARTER', q.bank ? `bank@${acrossDeg}` : `quarter@${acrossDeg}`, v, m, { H: q.H });
  }
}
// ---- rollers (terrain): straight down the hill over the crest, and across the short axis for the long ones ----
for (const t of L.TERRAFORM.filter((q) => q.kind === 'roller')) for (const v of SPEEDS) {
  push(t.id, 'ROLLER', 'roller', v, measure({ x: t.c[0], z: t.c[1] - t.b - 6, heading: 0 }, v, { want: (ev) => ev.kind === 'lip' && ev.air > 0.25 && Math.abs(ev.z - t.c[1]) < t.b + 2, T: 3 }), { H: t.H });
}
// ---- snow ramps and mounds ridden straight over ----
for (const p of L.RAMPS) for (const v of SPEEDS) push(p.id, 'RAMP', 'ramp', v, measure({ x: p.px, z: p.pz0 - 8, heading: 0 }, v, { want: (ev) => ev.kind === 'lip' && ev.air > 0.25, T: 3 }), {});
for (const p of L.MOUNDS) for (const v of SPEEDS) push(p.id, 'MOUND', 'mound', v, measure({ x: p.px, z: p.pz0 - 8, heading: 0 }, v, { want: (ev) => ev.kind === 'lip' && ev.air > 0.25, T: 3 }), {});
// ---- box and roof drop-offs: ride off the downhill edge of every roof-ride box ----
for (const b of L.BOXES) for (const v of [8, 14, 20, 28]) {
  const m = measure({ x: b.c[0], z: b.c[1] - b.sz / 2 + 0.5, heading: 0 }, v, { want: (ev) => ev.kind === 'lip', T: 3 });
  push(b.id, 'BOX', 'drop', v, m, { H: b.H });
}
// ---- kicker sides: ride onto a kicker across its side at 20 and 35 degrees to its run (the oblique side climb) ----
for (const k of L.KICKERS.filter((q) => !q.rot && q.H >= 1)) for (const ang of [20, 35]) for (const v of [14, 20, 28]) {
  const s = L.kickerSpan(k), zmid = s.lip - k.L * 0.35, a = ang * DEG;
  const back = 6;
  const m = measure({ x: k.c[0] - k.W / 2 - 0.3 - Math.sin(a) * back, z: zmid - Math.cos(a) * back, heading: a }, v, { want: (ev) => ev.kind === 'lip' && ev.air > 0.25, T: 2 });
  push(k.id, sizeOf(k), `side@${ang}`, v, m, { H: k.H, zone: k.zone });
}
fs.writeFileSync(path.join(OUT, 'launch-sweep.json'), JSON.stringify(rows));

// ---- report ----
const ok = rows.filter((r) => !r.miss && r.done);
console.log(`runs ${rows.length}, measured ${ok.length}, missed ${rows.filter((r) => r.miss).length}`);
const LIMIT = { side: 4, WEDGE: 2.5, S: 3, M: 4, TABLE: 4, L: 6, XL: 9, SPINE: 3, BANK: 4, QUARTER: 6, ROLLER: 3, RAMP: 3, MOUND: 3, BOX: 2 };
const byFeat = new Map();
for (const r of ok) { const key = `${r.feature}|${r.kind}`; if (!byFeat.has(key)) byFeat.set(key, []); byFeat.get(key).push(r); }
const out = [];
for (const [key, list] of byFeat) {
  const cls = list[0].cls, lim = list[0].kind.startsWith('side') ? LIMIT.side : LIMIT[cls];
  const worst = list.reduce((a, b) => (b.apexGround > a.apexGround ? b : a));
  const des = list.find((r) => r.design) || list.find((r) => r.vIn === 14) || list[0];
  const over = list.filter((r) => r.apexGround > lim);
  out.push({ key, cls, kind: list[0].kind, zone: list[0].zone, n: list.length, worst, des, over: over.length, firstOver: over.length ? Math.min(...over.map((r) => r.vIn)) : null, ratio: worst.apexGround / Math.max(0.2, des.apexGround) });
}
fs.writeFileSync(path.join(OUT, 'launch-summary.json'), JSON.stringify(out));
const classes = [...new Set(out.map((o) => `${o.cls}/${o.kind.replace(/@.*/, '')}`))];
console.log('\n### Per class: apex above the ground beneath (m), median over the features, by arrival speed\n');
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const mx = (a) => Math.max(...a.filter(Number.isFinite), -Infinity);
const cl = [];
for (const c of classes) {
  const [cls, kind] = c.split('/');
  const sel = ok.filter((r) => r.cls === cls && r.kind.replace(/@.*/, '') === kind);
  const n = new Set(sel.map((r) => r.feature)).size;
  cl.push([c, n, ...SPEEDS.map((v) => { const s = sel.filter((r) => r.vIn === v); return s.length ? `${f1(med(s.map((r) => r.apexGround)))} / ${f1(mx(s.map((r) => r.apexGround)))}` : '-'; })]);
}
console.log(table(['class/kind', 'features', ...SPEEDS.map((v) => `${v} m/s med/max`)], cl));
console.log('\n### Same, apex above the take-off point (m)\n');
console.log(table(['class/kind', ...SPEEDS.map((v) => `${v}`)], classes.map((c) => { const [cls, kind] = c.split('/'); const sel = ok.filter((r) => r.cls === cls && r.kind.replace(/@.*/, '') === kind); return [c, ...SPEEDS.map((v) => { const s = sel.filter((r) => r.vIn === v); return s.length ? `${f1(med(s.map((r) => r.apexUp)))} / ${f1(mx(s.map((r) => r.apexUp)))}` : '-'; })]; })));
console.log('\n### Same, air time (s) and distance (m), medians\n');
console.log(table(['class/kind', ...SPEEDS.map((v) => `${v}`)], classes.map((c) => { const [cls, kind] = c.split('/'); const sel = ok.filter((r) => r.cls === cls && r.kind.replace(/@.*/, '') === kind); return [c, ...SPEEDS.map((v) => { const s = sel.filter((r) => r.vIn === v); return s.length ? `${f2(med(s.map((r) => r.air)))} s / ${f1(med(s.map((r) => r.dist)))} m` : '-'; })]; })));
const outl = out.filter((o) => o.over > 0).sort((a, b) => b.worst.apexGround - a.worst.apexGround);
console.log(`\n### Outliers: ${outl.length} of ${out.length} take-off cases exceed their class limit at some speed of the sweep (limits ${JSON.stringify(LIMIT)})\n`);
console.log('by class: ' + Object.entries(outl.reduce((a, o) => { const k = `${o.cls}/${o.kind.replace(/@.*/, '')}`; a[k] = (a[k] || 0) + 1; return a; }, {})).map(([k, n]) => `${k} ${n} of ${out.filter((o) => `${o.cls}/${o.kind.replace(/@.*/, '')}` === k).length}`).join(', '));
console.log(table(['feature', 'class', 'kind', 'zone', 'over from (m/s)', 'worst v', 'launch angle', 'vy', 'apex up', 'apex ground', 'air s', 'dist', 'design apex ground', 'x design'],
  outl.slice(0, 70).map((o) => [o.key.split('|')[0], o.cls, o.kind, o.zone || '', o.firstOver, o.worst.vIn, f1(o.worst.angle), f1(o.worst.vy), f1(o.worst.apexUp), f1(o.worst.apexGround), f2(o.worst.air), f1(o.worst.dist), f1(o.des.apexGround), f1(o.ratio)])));
// at or below 20 m/s (speeds the lines really have at small features)
const o20 = out.map((o) => ({ o, w: (byFeat.get(o.key).filter((r) => r.vIn <= 20 && r.apexGround > (o.kind.startsWith('side') ? LIMIT.side : LIMIT[o.cls])).sort((a, b) => b.apexGround - a.apexGround))[0] })).filter((q) => q.w);
console.log(`\n### Over the limit already at 20 m/s or less: ${o20.length}\n`);
console.log(table(['feature', 'class', 'kind', 'v', 'angle', 'vy', 'apex up', 'apex ground', 'air'], o20.sort((a, b) => b.w.apexGround - a.w.apexGround).slice(0, 60).map(({ o, w }) => [o.key.split('|')[0], o.cls, o.kind, w.vIn, f1(w.angle), f1(w.vy), f1(w.apexUp), f1(w.apexGround), f2(w.air)])));
