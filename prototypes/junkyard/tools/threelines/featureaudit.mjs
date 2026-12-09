// THREE LINES feature audit: is every placed feature of a line a working feature (grounded or supported, not in the snow, not floating, with a collider)?
//   node tools/threelines/featureaudit.mjs [peak|maple|petrov] [--json out.json] [--md out.md] [--strict]
//
// The owner's playtest of Peak Park found "random pipes or rails in the air". This lists every record of the line (data/features.real.js) with what was
// built of it (ride mesh, roof, rail capsules, drawn-only mesh) and measures each part against the ground it stands on:
//   foot   the lowest point of the part's drawn body (its mesh, or for a generated rail tube its posts, which reach the ground) above the ground under it
//   rail   per rail chain: its axis above the ground along its length (min / max), the part of it inside the snow, the longest span with nothing under it
//          within 1.5 m (a rail tube needs posts or a body there; Shredders' Placer rails put a leg down to the terrain)
// The ground is everything a body can stand on: the snow (feeders included), the ride meshes, the roofs and the scene solids' tops, the record's own
// parts left out. A feature (kicker, rail, box, jib, shape) is flagged:
//   FLOAT     its drawn body's lowest point stands more than 0.35 m over the ground under it (nothing touches down)
//   HIGH      a rail whose axis stands more than 2.5 m over the ground along over half of it (no rider pops onto it; Shredders' rails stand 0.3 to 1.5 m)
//   SPAN      a rail with an unsupported span: over 4 m of its length more than 1.5 m over the ground and over no drawn body of its own
//   BURIED    a rail more than half inside the snow, a kicker with its lip under the snow
//   NOCOLL    drawn but nothing a rider meets (a visual-only part shaped like a rail or kicker: no capsule, no ride mesh)
//   HIGH/TALL a rail over 2.5 m over the ground along half of it / 1.5 m over it everywhere, that no kicker's plain flight reaches (fed rails pass)
//   KICKER    a kicker record that is no take-off (run under 2 m, lip over 50 degrees, wider than 30 m unless a quarter pipe's long lip)
//   MOLDER    a terrain-shaping tool (MeshTerrainMolder, not drawn in Shredders) built as a drawn or ridden body
//   GROUND    (--delta) our ground under the feature is over 0.5 m from Shredders' own terrain there
// With --strict the exit code is 1 when any feature is flagged (tests/threeLinesFeatureAudit.test.mjs).
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const TL = await import('../../src/park/layout/threelines/index.js');
const { RECORDS } = await import('../../src/park/layout/threelines/data/features.real.js');
const BL = await import('../../src/park/layout/threelines/build.js');
const T = await import('../../src/park/terrain.js');
const { meshTopAt } = await import('../../src/park/meshSurface.js');
import fs from 'node:fs';

const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LINE = args.find((a) => ['peak', 'maple', 'petrov'].includes(a)) || 'peak';
const B = TL.BUILT, hyp = Math.hypot;
const snow = (x, z) => L.HEIGHTFIELD.at(x, z);
const r2 = (v) => (Number.isFinite(v) ? +v.toFixed(2) : v);

// every surface a body can stand on, by owner record, binned 16 m
const SURF = [];
for (const s of B.MESH_SURFACES) SURF.push({ rec: String(s.id).split('.')[0], s });
for (const r of B.ROOFS) SURF.push({ rec: String(r.id).split('.')[0], s: r.surface });
const SB = new Map(), key = (x, z) => `${Math.floor(x / 16)}:${Math.floor(z / 16)}`;
for (const o of SURF) for (let x = Math.floor(o.s.x0 / 16); x <= Math.floor(o.s.x1 / 16); x++) for (let z = Math.floor(o.s.z0 / 16); z <= Math.floor(o.s.z1 / 16); z++) {
  const k = `${x}:${z}`; if (!SB.has(k)) SB.set(k, []); SB.get(k).push(o);
}
const BOXB = new Map();
for (const b of B.SOLIDS3D) {
  const V = b.body.verts; if (!V) continue;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
  for (const v of V) { if (v[0] < x0) x0 = v[0]; if (v[0] > x1) x1 = v[0]; if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; if (v[1] > y1) y1 = v[1]; }
  const o = { x0, x1, z0, z1, y1 };
  for (let x = Math.floor(x0 / 16); x <= Math.floor(x1 / 16); x++) for (let z = Math.floor(z0 / 16); z <= Math.floor(z1 / 16); z++) { const k = `${x}:${z}`; if (!BOXB.has(k)) BOXB.set(k, []); BOXB.get(k).push(o); }
}
/** The highest standing surface at (x, z) at or under `ref` (Infinity: any), not of record `own`. */
let OWN_GROUND = false; // the record being measured has ride meshes of its own: the built snow (T.snowAt) would include them
function groundUnder(x, z, own, ref = Infinity) {
  let g = snow(x, z);
  for (const o of SB.get(key(x, z)) || []) {
    if (o.rec === own || x < o.s.x0 || x > o.s.x1 || z < o.s.z0 || z > o.s.z1) continue;
    const t = meshTopAt(o.s, x, z); if (t > g && t <= ref) g = t;
  }
  // the scene solids' tops (walls, billboards, decks)
  for (const b of BOXB.get(key(x, z)) || []) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > g && b.y1 <= ref) g = b.y1;
  return g;
}

/** The lowest vertex of a triangle soup relative to the ground under it, and how much of it is under the snow. */
function footOf(tri, own) {
  let foot = Infinity, under = 0, n = 0, lo = Infinity, at = null;
  for (let i = 0; i < tri.length; i += 3) {
    const x = tri[i], y = tri[i + 1], z = tri[i + 2];
    const g = groundUnder(x, z, own, y + 0.6), d = y - g;
    if (d < foot) { foot = d; at = [x, z]; }
    if (y < snow(x, z) - 0.05) under++;
    if (y < lo) lo = y;
    n++;
  }
  return { foot, under: under / n, lo, at };
}

const tri64 = BL.tri64;
// --delta <dir> (tools/threelines/ground_delta.py): our ground against Shredders' own terrain under each feature; a feature whose ground differs by over
// 0.5 m (median under its footprint) stands that much higher or lower over our snow than over Shredders' (GROUND)
let DELTA = null;
if (opt('--delta')) { const M = JSON.parse(fs.readFileSync(`${opt('--delta')}/delta.json`, 'utf8')), D = new Float32Array(fs.readFileSync(`${opt('--delta')}/delta.f32`).buffer.slice(0)); DELTA = (x, z) => { const i = Math.round((x - M.x0) / M.sp), j = Math.round((z - M.z0) / M.sp); return i < 0 || j < 0 || i >= M.nx || j >= M.nz ? NaN : D[j * M.nx + i]; }; }
const median = (a) => { const q = a.filter(Number.isFinite).sort((x, y) => x - y); return q.length ? q[q.length >> 1] : NaN; };
// a kicker whose plain flight (no assist: the lip's angle, 8 to 20 m/s real, Shredders' g 10, taken off anywhere across its lip) passes within 2.5 m of a rail, from 1 m under it to 2 m
// over it: the rail is fed by that kicker (a kick-to-rail, the way Shredders' park sets a high rail)
const DEG = Math.PI / 180;
function feeders(P) {
  const out = [];
  const segD = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l2)); return [hyp(p[0] - a[0] - d[0] * u, p[1] - a[1] - d[1] * u), p[2] - (a[2] + d[2] * u)]; };
  const mx = P.reduce((m, p) => m + p[0], 0) / P.length, mz = P.reduce((m, p) => m + p[1], 0) / P.length;
  for (const k of B.KICKERS) {
    if (hyp(k.c[0] - mx, k.c[1] - mz) > 60) continue;
    const ux = Math.sin(k.rot * DEG), uz = Math.cos(k.rot * DEG), lat = Math.max(0, (k.W || 2) / 2 - 0.3); // a take-off anywhere across the lip
    let best = Infinity;
    for (let v = 8; v <= 20; v += 1) for (let t = 0.05; t < 3; t += 0.02) {
      const h = v * Math.cos(k.lip * DEG) * t, p = [k.c[0] + ux * h, k.c[1] + uz * h, k.lipY + v * Math.sin(k.lip * DEG) * t - 5 * t * t];
      for (let i = 1; i < P.length; i++) { const [a, dy] = segD(p, P[i - 1], P[i]); if (dy > -1 && dy < 2) best = Math.min(best, Math.max(0, a - lat)); }
    }
    if (best < 2.5) out.push(`${k.id.replace(/^[A-Z]+-/, '')} ${best.toFixed(1)} m`);
  }
  return out;
}
const recs = RECORDS.filter((r) => r.line === LINE);
const built = new Set(BL.builtRecords().map((r) => r.id));
const rows = [];
const classOf = (r) => {
  const n = r.name;
  if (BL.isMolder(r)) return 'molder';
  if (r.kind === 'scenery') return 'scenery';
  if (/Rail|Pipe|Tanker|Thin ?bar|Wall 0\d - Pipe|RailPlacer|FallenTree|Wooden ?Feature|Rail shapes/i.test(n) && r.parts.some((p) => p.role === 'rail')) return 'rail';
  if (r.kind === 'kicker' || /Takeoff|Kick|Hip|QP/i.test(n)) return 'kicker';
  return r.kind;
};

for (const r of recs) {
  const cls = classOf(r), flags = [], notes = [];
  const t = r.wm; const pos = BL.toMap(t[3], t[7], t[11]);
  const row = { id: r.id, name: r.name, kind: r.kind, cls, role: r.role, x: r2(pos[0]), z: r2(pos[2]), y: r2(pos[1]), parts: {}, flags, notes };
  for (const p of r.parts) row.parts[p.role] = (row.parts[p.role] || 0) + 1;
  if (!built.has(r.id)) { row.status = BL.isMolder(r) ? 'not built (terrain molder)' : 'not built'; rows.push(row); continue; }
  // a MeshTerrainMolder (a terrain-shaping tool, not drawn in Shredders) that is built
  if (/^(Rail Platform 0\d - |Roller mold|Gnarnia park molding|Landing 0\d - )/.test(r.name)) flags.push('MOLDER');
  row.status = 'built';
  OWN_GROUND = r.parts.some((p) => p.role === 'ground');
  row.yOverSnow = r2(pos[1] - snow(pos[0], pos[2]));
  // drawn body: visual parts, roofs and ride meshes
  const drawnTri = [];
  for (const p of r.parts) if (p.role !== 'rail' && p.mesh) drawnTri.push(tri64(p));
  if (drawnTri.length) {
    const all = new Float64Array(drawnTri.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of drawnTri) { all.set(a, o); o += a.length; }
    const f = footOf(all, r.id); row.foot = r2(f.foot); row.underSnow = r2(f.under);
    if (f.foot > 0.35 && cls !== 'scenery' && !r.parts.some((p) => p.role === 'rail')) flags.push('FLOAT');
    // the drawn body's lowest point, beside the rail: a rail body with legs reaches it
    // the body's feet: its vertices within 0.3 m of the ground under them (a leg, a box or a wall standing on the snow), binned 0.5 m
    const G = new Map(); for (let v = 0; v < all.length; v += 3) { const x = all[v], y = all[v + 1], z = all[v + 2]; if (y - groundUnder(x, z, r.id, y + 0.6) > 0.3) continue; const kk = `${Math.round(x / 0.5)}:${Math.round(z / 0.5)}`; G.set(kk, true); }
    row._all = G;
  }
  // kicker record
  const k = B.KICKERS.find((q) => q.id === r.id);
  if (k) {
    row.kicker = { H: k.H, L: k.L, after: k.after, lip: k.lip, W: k.W };
    if (k.H < 0.05) { flags.push('BURIED'); notes.push(`lip ${k.H} m over the snow`); }
    // a kicker record that is no take-off: under 2 m of run, a lip over 50 degrees or wider than 30 m (read across the ramp, not along it)
    if (k.L < 2 || k.lip > 50 || (k.W > 30 && !/QP/.test(r.name))) { flags.push('KICKER'); notes.push(`kicker record: run ${k.L} m, lip ${k.lip} deg, ${k.W} m wide`); }
    if (k.rederived) notes.push('axis re-derived from its mesh');
  } else if (cls === 'kicker' && r.parts.some((p) => p.role === 'ground')) notes.push(BL.NOT_KICKERS.has(r.id) ? 'ride mesh, no kicker record (NOT_KICKERS)' : 'ride mesh, no kicker record');
  // rails
  const rails = B.RAILS.filter((q) => q.id === r.id || q.id.startsWith(r.id + '.'));
  if (rails.length) row.rails = [];
  // a rail on its own body's ride mesh or roof (a wall's pipe, a box's coping): that body is drawn down to the snow by the snow tiles; the rail rests on it
  const ownBody = r.parts.some((p) => p.role === 'ground' || p.role === 'roof');
  for (const q of rails) {
    const P = q.ptsFull || q.pts, rad = q.r || 0.05;
    let n = 0, inSnow = 0, high = 0, minC = Infinity, maxC = -Infinity, span = 0, spanMax = 0, len = 0, supports = 0;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], l = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = Math.max(1, Math.ceil(l / 0.25));
      for (let j = 0; j < m; j++) {
        const u = (j + 0.5) / m, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = a[2] + (b[2] - a[2]) * u;
        const g = groundUnder(x, z, ownBody ? null : r.id, y + rad), c = y - rad - g, s = y - snow(x, z);
        n++; if (s < rad * 0.5) inSnow++; if (c > 2.5) high++;
        minC = Math.min(minC, c); maxC = Math.max(maxC, c);
        // something of its own drawn body under this point, within 1.5 m (its legs, its box, its wall)
        let body = false;
        // held up here: the rail itself is down on something (0.6 m), or a foot of its own body stands on the ground within 0.5 m across (its leg)
        if (c < 0.6) body = true;
        if (!body && row._all) { const ix = Math.round(x / 0.5), iz = Math.round(z / 0.5); for (let a1 = -1; a1 <= 1 && !body; a1++) for (let b1 = -1; b1 <= 1 && !body; b1++) if (row._all.has(`${ix + a1}:${iz + b1}`)) body = true; }
        if (!q.meshDrawn) body = true; // a generated tube: posts at its ends and every 8 m, down to the ground (render/props/mainline.js railProp)
        if (body) supports++;
        const seg = l / m; len += seg;
        if (!body) { span += seg; spanMax = Math.max(spanMax, span); } else span = 0;
      }
    }
    const R = { id: q.id, len: r2(len), r: rad, drawn: q.meshDrawn ? 'own mesh' : 'generated tube + posts', minClear: r2(minC), maxClear: r2(maxC), inSnow: r2(inSnow / n), high: r2(high / n), unsupported: r2(spanMax), supports, ends: [P[0], P[P.length - 1]].map((p) => p.map(r2)) };
    row.rails.push(R);
    if (inSnow / n > 0.5) flags.push('BURIED');
    if (minC > 1.5 || high / n > 0.5) { R.fedBy = feeders(P); if (!R.fedBy.length) flags.push(high / n > 0.5 ? 'HIGH' : 'TALL'); else notes.push(`stands ${r2(minC)} to ${r2(maxC)} m over the ground, fed by kicker ${R.fedBy.join(', ')}`); }
    if (!supports) flags.push('FLOAT');
  }
  if (DELTA && cls !== 'scenery') {
    const pts = [];
    for (const p of r.parts) { if (p.mesh) { const t = tri64(p); for (let i = 0; i < t.length; i += Math.max(3, 3 * Math.floor(t.length / 1200))) pts.push([t[i], t[i + 2]]); } if (p.capsule) for (const e of [p.capsule.a, p.capsule.b]) { const m = BL.toMap(...e); pts.push([m[0], m[2]]); } }
    let d0 = median(pts.map(([x, z]) => DELTA(x, z)));
    if (r.groundShift && r.takeoff?.launch_xyz) { const m = BL.toMap(...r.takeoff.launch_xyz), dl = DELTA(m[0], m[2]); if (Number.isFinite(dl)) d0 = dl; } // a moved take-off: at its lip (ground_shift.mjs)
    const d = d0 - (r.groundShift || 0);
    row.groundDelta = r2(d);
    if (Math.abs(d) > 0.5) { flags.push('GROUND'); notes.push(`our ground ${r2(d)} m from Shredders' under it`); }
  }
  // drawn but not ridden: a visual-only record shaped like a feature
  const hasColl = rails.length || r.parts.some((p) => p.role === 'ground' || p.role === 'roof');
  if (!hasColl && cls !== 'scenery') flags.push('NOCOLL');
  if (r.parts.some((p) => p.role === 'rail') && !rails.length) notes.push('its rail capsules were dropped (a double of another rail)');
  delete row._all;
  row.flags = [...new Set(flags)];
  rows.push(row);
}

// the scenes' rideable scenery rails of this line that were built (addScenery)
const sc = B.RAILS.filter((q) => q.scenery && q.line === LINE);
for (const q of sc) {
  const P = q.pts; let hi = 0, n = 0, minC = Infinity, maxC = -Infinity;
  for (const p of P) { const c = p[2] - q.r - groundUnder(p[0], p[1], null, p[2]); minC = Math.min(minC, c); maxC = Math.max(maxC, c); if (c > 2.5) hi++; n++; }
  const flags = []; if (hi / n > 0.5) flags.push('HIGH'); if (!q.meshDrawn && minC > 1.5) flags.push('SPAN');
  rows.push({ id: q.id, name: q.name, cls: 'scene rail', role: 'scenery', status: 'built', x: r2(P[0][0]), z: r2(P[0][1]), y: r2(P[0][2]), rails: [{ id: q.id, minClear: r2(minC), maxClear: r2(maxC), drawn: q.meshDrawn ? 'scene mesh' : 'generated tube + posts' }], flags, notes: [] });
}

const features = rows.filter((r) => r.status === 'built' && !['scenery', 'molder'].includes(r.cls));
const flagged = features.filter((r) => r.flags.length);
const byFlag = {}; for (const r of flagged) for (const f of r.flags) byFlag[f] = (byFlag[f] || 0) + 1;
const byCls = {}; for (const r of rows) { const k = `${r.cls} (${r.status})`; byCls[k] = (byCls[k] || 0) + 1; }
const summary = { line: LINE, records: recs.length, built: rows.filter((r) => r.status === 'built').length, features: features.length, flagged: flagged.length, byFlag, byCls };
console.log(JSON.stringify(summary, null, 1));
for (const r of features) if (!r.flags.length && r.notes.length) console.log(`ok             ${r.id.padEnd(12)} ${r.name.slice(0, 40).padEnd(40)} ${r.notes.join('; ')}`);
for (const r of flagged) console.log(`${r.flags.join(',').padEnd(14)} ${r.id.padEnd(12)} ${r.name.slice(0, 40).padEnd(40)} (${r.x}, ${r.z}) foot ${r.foot ?? '-'}${r.rails ? ' rails ' + r.rails.map((q) => `${q.id.replace(/^[A-Z]+-/, '')} clear ${q.minClear}..${q.maxClear} snow ${q.inSnow} span ${q.unsupported} ${q.drawn}`).join(' | ') : ''}${r.kicker ? ` H ${r.kicker.H} L ${r.kicker.L}` : ''}`);
if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify({ summary, rows }, null, 1));
if (opt('--md')) {
  const md = [`# Feature audit: ${LINE}`, '', '```', JSON.stringify(summary, null, 1), '```', '', '| flags | id | name | class | x, z | foot (m) | rails: clearance min..max, in snow, unsupported span, drawn | kicker H / L | notes |', '|---|---|---|---|---|---|---|---|---|'];
  for (const r of rows) md.push(`| ${r.flags?.join(' ') || ''} | ${r.id} | ${r.name} | ${r.cls}${r.status !== 'built' ? ' (' + r.status + ')' : ''} | ${r.x}, ${r.z} | ${r.foot ?? ''} | ${(r.rails || []).map((q) => `${q.minClear}..${q.maxClear}${q.inSnow != null ? `, ${q.inSnow}, ${q.unsupported}` : ''}, ${q.drawn}`).join('<br>')} | ${r.kicker ? `${r.kicker.H} / ${r.kicker.L}` : ''} | ${(r.notes || []).join('; ')} |`);
  fs.writeFileSync(opt('--md'), md.join('\n') + '\n');
}
if (args.includes('--strict') && flagged.length) process.exit(1);
