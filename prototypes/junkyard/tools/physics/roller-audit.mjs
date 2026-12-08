// A (continued). Terrain rollers ("dunes"): every roller at headings 0 and +-30 degrees, across offsets, speed sweep; free
// ride for 4 s after the crest so chained re-launches (landing on the next roller's up face) are seen.
import fs from 'node:fs';
import { R, L, T, DT, DEG, f1, f2, table } from './launch-lib.mjs';
const SPEEDS = [8, 11, 14, 17, 20, 24, 28, 32];
const rows = [];
for (const t of L.TERRAFORM.filter((q) => q.kind === 'roller')) for (const hd of [0, 30, -30]) for (const off of [0, 0.5, -0.5]) for (const v of SPEEDS) {
  const a = hd * DEG, back = t.b + 8;
  const r = R.createRider({ spawn: { x: t.c[0] + off * t.a - Math.sin(a) * back, z: t.c[1] - Math.cos(a) * back, heading: a } });
  r.speed = v; r.vy = 0;
  let tt = 0, cur = null, first = true; const airs = [];
  while (tt < 5) {
    if (r.mode === 'RIDE' && first) r.speed = v;
    const pv = r.speed, pvy = r.vy;
    r.step(DT, {}); tt += DT;
    for (const e of r.events) {
      if (e.type === 'takeoff') { first = false; cur = { from: e.from, x: e.x, z: e.z, v: pv, vyG: pvy, vh: e.speed, vy: e.vy, y0: r.takeoffY, top: r.y, kind: e.kind }; }
      else if (e.type === 'land' && cur) { cur.air = e.airTime; cur.up = cur.top - cur.y0; cur.dist = Math.hypot(r.x - cur.x, r.z - cur.z); airs.push(cur); cur = null; }
    }
    r.events.length = 0;
    if (cur && r.mode === 'AIR') cur.top = Math.max(cur.top, r.y);
  }
  const big = airs.filter((q) => q.air > 0.25);
  const w = big.reduce((p, q) => (!p || q.up > p.up ? q : p), null);
  rows.push({ id: t.id, H: t.H, a: t.a, b: t.b, hd, off, v, n: big.length, first: big[0] || null, worst: w, worstIdx: w ? big.indexOf(w) : -1 });
}
fs.writeFileSync(process.argv[2] ? process.argv[2] + '/rollers.json' : 'out/rollers.json', JSON.stringify(rows));
const ids = [...new Set(rows.map((q) => q.id))];
console.log('### Terrain rollers: worst apex above the take-off (m) over headings 0, +-30 deg and offsets 0, +-a/2, by arrival speed (worst air within 5 s; * = a later air than the first, a re-launch)\n');
console.log(table(['roller', 'at', 'a x b x H', 'steepest face deg', ...SPEEDS.map((v) => `${v}`)], ids.map((id) => {
  const t = L.TERRAFORM.find((q) => q.id === id);
  return [id, `${t.c[0]}, ${t.c[1]}`, `${t.a} x ${t.b} x ${t.H}`, f1(Math.atan(Math.PI * t.H / (2 * Math.min(t.a, t.b))) / DEG), ...SPEEDS.map((v) => { const s = rows.filter((q) => q.id === id && q.v === v && q.worst); if (!s.length) return '-'; const w = s.reduce((p, q) => (q.worst.up > p.worst.up ? q : p)); return `${f1(w.worst.up)}${w.worstIdx > 0 ? '*' : ''} (${f1(Math.atan2(w.worst.vy, w.worst.vh) / DEG)} deg, ${f2(w.worst.air)} s)`; })];
})));
console.log('\n### Straight over the centre only: first air, apex above take-off / air s / distance m\n');
console.log(table(['roller', ...SPEEDS.map((v) => `${v}`)], ids.map((id) => [id, ...SPEEDS.map((v) => { const q = rows.find((s) => s.id === id && s.v === v && s.hd === 0 && s.off === 0); return q && q.first ? `${f1(q.first.up)} / ${f2(q.first.air)} / ${f1(q.first.dist)}` : '-'; })])));
