// C. What the rider passes through. Builds the collider list the audit proposes (every standing or overhead object of
// the layout that is not already a SOLID box), then (1) rides every line in the idle and hot styles and (2) fires
// every kicker at the speed sweep, testing the rider's body (feet to 1.7 m, 0.3 m radius) against each collider on
// every step. Prints, per object: is it reachable, how often it was passed through, in which mode, the closest pass.
// JJ_ROOT=<prototypes/junkyard> node collide-audit.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { R, L, T, C, AP, SOL, DT, f1, f2, table } from './launch-lib.mjs';

const OUT = process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), 'out');
fs.mkdirSync(OUT, { recursive: true });
const BODY_H = 1.7, BODY_R = 0.3;
const g = (x, z) => T.groundAt(x, z);

/** The collider list: boxes { x0, x1, z0, z1, y0, y1 } and capsules { a, b, r } (points [x, y, z]). */
export function buildColliders() {
  const out = [];
  const box = (id, kind, name, x0, x1, z0, z1, y0, y1, extra = {}) => out.push({ id, kind, name, shape: 'box', x0, x1, z0, z1, y0, y1, ...extra });
  const cap = (id, kind, name, a, b, r, extra = {}) => out.push({ id, kind, name, shape: 'capsule', a, b, r, ...extra });
  for (const b of L.SCENERY_BOXES) {
    const [cx, cz] = b.c, y = g(cx, cz) + (b.on || 0);
    const k = b.kind || 'box';
    if (k === 'crane') {
      cap(b.id, 'post', `${b.name}: mast`, [cx, y, cz], [cx, y + b.H, cz], 1.0);
      cap(`${b.id}-jib`, 'overhead beam', `${b.name}: jib`, [cx - b.jib * 9, y + b.H + 0.8, cz], [cx + b.jib * 26, y + b.H + 0.8, cz], 0.7);
      if (b.id === 'YD-CRANE3') cap(`${b.id}-cable`, 'cable', `${b.name}: hook cable`, [-115, g(-115, 556) + 10, 556], [-115, y + b.H + 0.8, 556], 0.08);
    } else if (k === 'flags') cap(b.id, 'flag', b.name, [cx, y, cz], [cx, y + b.H, cz], 0.1);
    else if (k === 'tower') cap(b.id, 'post', b.name, [cx, y, cz], [cx, y + b.H, cz], 0.6);
    else if (/POLE/.test(b.id) || b.id === 'MAST') cap(b.id, 'post', b.name, [cx, y, cz], [cx, y + b.H, cz], b.sx / 2);
    else {
      const kind = b.on ? 'overhead beam' : k === 'sign' || k === 'splitsign' || k === 'billboard' || b.id === 'PL-SIGN' ? 'sign' : k === 'fence' || b.id === 'PL-PANEL' ? 'fence' : 'building';
      if (k === 'sign' || k === 'splitsign') {
        // render/props/mainline.js arrowSign: 2.6 m of panel per arrow, panels from 3.0 to 4.8 m, posts to 4.6 m
        const wd = (k === 'splitsign' ? 3 : 2) * 2.6;
        box(b.id, 'sign', b.name, cx - wd / 2, cx + wd / 2, cz - 0.1, cz + 0.1, y + 3.0, y + 4.8);
        for (const s of [-1, 1]) cap(`${b.id}-post${s}`, 'post', `${b.name}: post`, [cx + s * (wd / 2 - 0.3), y, cz], [cx + s * (wd / 2 - 0.3), y + 4.6, cz], 0.08);
      } else if (kind === 'sign') {
        // billboard and warning sign: the panel is the top min(0.6 H, 4) m, on two posts 0.6 m inside its ends
        box(b.id, 'sign', b.name, cx - b.sx / 2, cx + b.sx / 2, cz - b.sz / 2, cz + b.sz / 2, y + b.H - Math.min(b.H * 0.6, 4), y + b.H);
        for (const s of [-1, 1]) cap(`${b.id}-post${s}`, 'post', `${b.name}: post`, [cx + s * (b.sx / 2 - 0.6), y, cz], [cx + s * (b.sx / 2 - 0.6), y + b.H, cz], 0.1);
      } else box(b.id, kind, b.name, cx - b.sx / 2, cx + b.sx / 2, cz - b.sz / 2, cz + b.sz / 2, y, y + b.H);
    }
  }
  for (const c of L.SCENERY_CABLES) cap(c.id, 'cable', 'Power cable', [c.from[0], g(c.from[0], c.from[1]) + c.from[2], c.from[1]], [c.to[0], g(c.to[0], c.to[1]) + c.to[2], c.to[1]], 0.05);
  // the Garden's scenery (render/props/park.js)
  const S = L.SCENERY;
  for (const c of S.towerCranes || []) {
    const [x, z] = c.at, y = g(x, z), d = Math.hypot(c.armToward[0] - x, c.armToward[1] - z) || 1, ux = (c.armToward[0] - x) / d, uz = (c.armToward[1] - z) / d;
    cap(c.id, 'post', 'Garden crane: mast', [x, y, z], [x, y + c.height, z], 1.0);
    cap(`${c.id}-jib`, 'overhead beam', 'Garden crane: jib', [x, y + c.height, z], [x + ux * c.arm, y + c.height, z + uz * c.arm], 0.7);
    if (c.holds) cap(`${c.id}-cable`, 'cable', 'Garden crane: hoop cable', [L.HOOP.at[0], g(L.HOOP.refPx, L.HOOP.refPz) + L.HOOP.heightAbove + 2.2, L.HOOP.at[1]], [L.HOOP.at[0], y + c.height, L.HOOP.at[1]], 0.06);
  }
  for (const [x, z] of S.floodlights || []) cap(`FLOOD@${x},${z}`, 'post', 'Garden floodlight', [x, g(x, z), z], [x, g(x, z) + 12, z], 0.4);
  // two containers stood on end (park.js gateContainers): 2.44 x 2.59 m on the ground, 12.2 m tall
  for (const [x, z] of S.gateContainers || []) box(`GATE@${x},${z}`, 'building', 'Garden gate container (on end)', x - 1.22, x + 1.22, z - 1.295, z + 1.295, g(x, z), g(x, z) + 11.9);
  if (S.canopy) { const [x, z] = S.canopy.at; box('CANOPY', 'overhead beam', 'Garden tent canopy', x - 2.3, x + 2.3, z - 2.3, z + 2.3, g(x, z) + 2.0, g(x, z) + 3.1);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cap(`CANOPY-post${dx}${dz}`, 'post', 'Tent post', [x + dx * 1.6, g(x, z), z + dz * 1.6], [x + dx * 1.6, g(x, z) + 2.3, z + dz * 1.6], 0.04, { group: 'CANOPY-posts' }); }
  if (S.flags) cap('GARDEN-FLAGS', 'cable', 'Garden flag line', [S.flags.from[0], g(...S.flags.from) + S.flags.height, S.flags.from[1]], [S.flags.to[0], g(...S.flags.to) + S.flags.height, S.flags.to[1]], 0.1);
  // the tyre hoop: its ring (the hole is the gap), as a torus approximated by 12 capsules
  { const h = L.HOOP, y = g(h.refPx, h.refPz) + h.heightAbove, Rr = h.innerR + h.tubeR;
    for (let i = 0; i < 12; i++) { const a0 = i * Math.PI / 6, a1 = (i + 1) * Math.PI / 6; cap(`H1-ring${i}`, 'hoop ring', 'Tyre hoop ring', [h.at[0] + Math.cos(a0) * Rr, y + Math.sin(a0) * Rr, h.at[1]], [h.at[0] + Math.cos(a1) * Rr, y + Math.sin(a1) * Rr, h.at[1]], h.tubeR, { group: 'H1' }); } }
  // bonk targets (already a bonus: SCORE.BONK)
  for (const b of L.BONKS) { const y0 = b.on ? T.boxTop(b.on) : g(b.at[0], b.at[1]); cap(b.id, 'bonk target', `${b.name || b.kind} (${b.kind})`, [b.at[0], y0 + (b.kind === 'lamp' || b.kind === 'hoop' || b.kind === 'bell' || b.kind === 'panel' ? Math.max(0, b.height - 1.2) : 0), b.at[1]], [b.at[0], y0 + b.height, b.at[1]], b.r, { bonk: true }); }
  // the finish arch: two towers and the top truss with its banner
  { const f = L.FINISH, top = Math.max(g(f.px0, f.pz), g(f.px1, f.pz)) + f.height;
    for (const x of [f.px0 - 0.6, f.px1 + 0.6]) cap(`FIN-tower${x < 0 ? 'L' : 'R'}`, 'post', 'Finish arch tower', [x, g(x, f.pz), f.pz], [x, top, f.pz], 0.5);
    box('FIN-beam', 'overhead beam', 'Finish arch truss and banner', f.px0, f.px1, f.pz - 0.5, f.pz + 0.5, top - 2.2, top + 1.0); }
  for (const lg of L.LIFT_GATES) box(`${lg.id}-beam`, 'overhead beam', 'Lift gate bar', lg.at[0] - 2.4, lg.at[0] + 2.4, lg.at[1] - 0.2, lg.at[1] + 0.2, g(...lg.at) + 3.0, g(...lg.at) + 3.6);
  // event kit (render/props/mainline.js): flood towers at the Kings and the Last Send, catch fences, feather flags
  for (const k of L.KICKERS) {
    if (!k.zone || k.zone === 'garden') continue;
    if (k.H >= 2.5 && k.W >= 5) for (const s of [-1, 1]) { const x = k.c[0] + s * (k.W / 2 + 2.2), z = k.c[1] - 1.5; cap(`FLAG-${k.id}${s < 0 ? 'L' : 'R'}`, 'flag', 'Lip flag', [x, g(x, z), z], [x, g(x, z) + 4, z], 0.1); }
    if (/^PLX/.test(k.id)) { const x = k.c[0] - k.W / 2 - 6, z = k.c[1] + 6; cap(`TOWER-${k.id}`, 'post', 'Floodlight tower', [x, g(x, z), z], [x, g(x, z) + 14.6, z], 0.6); }
    if (k.id === 'LSK1') for (const s of [-1, 1]) { const x = s * (k.W / 2 + 5), z = k.c[1] + 12; cap(`TOWER-LSK1${s < 0 ? 'L' : 'R'}`, 'post', 'Floodlight tower', [x, g(x, z), z], [x, g(x, z) + 16.6, z], 0.6); }
  }
  const fence = (id, pts, h) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; cap(`${id}-${i}`, 'fence', 'Catch fence', [ax, g(ax, az) + h / 2, az], [bx, g(bx, bz) + h / 2, bz], h / 2, { group: id }); } };
  fence('CATCH-KINGS', [[-17, 1160], [-17, 1240], [-17, 1320], [-17, 1400], [-17, 1480]], 1.2);
  for (const s of [-1, 1]) fence(`CATCH-LS${s < 0 ? 'L' : 'R'}`, [[s * 17, 2085], [s * 19, 2180], [s * 22, 2240]], 1.2);
  // the tennis court (COURT-1): the net across it and the chain-link fence on its long sides
  for (const t of L.TERRAFORM) if (t.id === 'COURT-1') {
    const zc = (t.pz0 + t.pz1) / 2;
    cap('COURT-NET', 'fence', 'Tennis net', [t.px0 + 3, g(t.px0 + 3, zc) + 0.55, zc], [t.px1 - 3, g(t.px1 - 3, zc) + 0.55, zc], 0.5);
    for (const x of [t.px0, t.px1]) cap(`COURT-FENCE${x}`, 'fence', 'Court chain-link fence', [x, g(x, t.pz0) + 1.6, t.pz0], [x, g(x, t.pz1) + 1.6, t.pz1], 1.3, { group: 'COURT-FENCE' });
  }
  // stair props: steps drawn over ridden snow (the rider rides the snow under them)
  for (const s of L.STAIR_PROPS) box(s.id, 'stairs (drawn)', s.name, s.px0, s.px1, s.pz0, s.pz1, -1e9, -1e9 + 1, { visualOnly: true });
  for (const t of [...L.TREES, ...L.TALL_TREES]) cap(`TREE@${t.px.toFixed(0)},${t.pz.toFixed(0)}`, 'tree', 'Tree', [t.px, g(t.px, t.pz), t.pz], [t.px, g(t.px, t.pz) + 6 * (t.scale || 1), t.pz], 0.5, { group: 'TREES' });
  for (const t of L.FOREST || []) if (t.solid) cap(`TREE@${t.px.toFixed(0)},${t.pz.toFixed(0)}`, 'tree', 'Tree', [t.px, g(t.px, t.pz), t.pz], [t.px, g(t.px, t.pz) + 6 * (t.scale || 1), t.pz], 0.5, { group: 'TREES' });
  for (const c of out) {
    const xs = c.shape === 'box' ? [c.x0, c.x1] : [c.a[0], c.b[0]], zs = c.shape === 'box' ? [c.z0, c.z1] : [c.a[2], c.b[2]];
    c.cx = (xs[0] + xs[1]) / 2; c.cz = (zs[0] + zs[1]) / 2;
    c.zmin = Math.min(...zs) - (c.r || 0) - 1; c.zmax = Math.max(...zs) + (c.r || 0) + 1;
    c.reach = T.insideLimits(c.cx, c.cz) || T.insideLimits(xs[0], zs[0]) || T.insideLimits(xs[1], zs[1]);
    c.hAbove = (c.shape === 'box' ? c.y0 : Math.min(c.a[1], c.b[1])) - g(c.cx, c.cz);
  }
  return out;
}

function segSeg(p1, q1, p2, q2) { // closest distance between two segments (3D)
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]], r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = t = 0; } else if (a <= 1e-9) { s = 0; t = Math.min(1, Math.max(0, f / e)); } else {
    const c = dot(d1, r);
    if (e <= 1e-9) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  const dx = p1[0] + d1[0] * s - p2[0] - d2[0] * t, dy = p1[1] + d1[1] * s - p2[1] - d2[1] * t, dz = p1[2] + d1[2] * s - p2[2] - d2[2] * t;
  return Math.hypot(dx, dy, dz);
}
/** Clearance of the rider's body (a vertical capsule from the feet up BODY_H) to a collider: <= 0 inside. */
export function clearance(c, x, y, z) {
  if (c.visualOnly) return Infinity;
  if (c.shape === 'box') {
    const dx = Math.max(c.x0 - x, 0, x - c.x1), dz = Math.max(c.z0 - z, 0, z - c.z1), dy = Math.max(c.y0 - (y + BODY_H), 0, y - c.y1);
    return Math.hypot(dx, dy, dz) - BODY_R;
  }
  return segSeg([x, y + BODY_R, z], [x, y + BODY_H - BODY_R, z], c.a, c.b) - c.r - BODY_R;
}

const COL = buildColliders();
const stat = new Map(COL.map((c) => [c.group || c.id, { c, n: 0, hits: { AIR: 0, RIDE: 0, GRIND: 0 }, min: Infinity, ex: null, runs: new Set(), inverted: 0 }]));
function test(r, tag) {
  for (const c of COL) {
    if (r.z < c.zmin - 3 || r.z > c.zmax + 3) continue;
    const d = clearance(c, r.x, r.y, r.z);
    const s = stat.get(c.group || c.id);
    if (d < s.min) { s.min = d; s.near = { tag, x: r.x, y: r.y - g(r.x, r.z), z: r.z, mode: r.mode, sp: r.speedNow }; }
    if (d <= 0) { s.n++; s.hits[r.mode]++; s.runs.add(tag); if (!s.ex) s.ex = { tag, x: r.x, z: r.z, h: r.y - g(r.x, r.z), mode: r.mode, sp: r.speedNow }; }
  }
}
// ---- (1) the lines ----
const LINES = ['main', 'yard', 'courts', 'forkLeft', 'blockLeft', 'blockRight', 'provingLeft', 'provingRight'];
let nRuns = 0;
for (const line of LINES) for (const style of ['idle', 'hot']) for (const seed of [0, 1, 2]) {
  const hot = style === 'hot';
  const r = R.createRider();
  const ap = AP.createAutopilot({ line, tricks: hot, pops: hot ? (q) => q.mode === 'RIDE' && !!R.popZoneAt(q.x, q.z) : null, railPops: hot });
  const rnd = L.mulberry32(seed * 7919 + 13);
  let wobble = 0, target = 0, t = 0;
  while (t < 300 && r.z < 2330) {
    if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * 0.04;
    wobble += (target - wobble) * 0.05;
    const inp = ap.input(r);
    r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))), boost: hot && r.meter >= 1 });
    r.events.length = 0; t += DT;
    test(r, `${line}/${style}/${seed}`);
  }
  nRuns++;
}
// ---- (2) every kicker at the speed sweep ----
let nShots = 0;
for (const k of L.KICKERS) {
  const e = R.MAGNET_ENTRIES.find((q) => q.id === k.id);
  for (const v of [8, 11, 14, 17, 20, 24, 28, 32]) {
    const r = R.createRider({ spawn: { x: e.x - Math.sin(e.dir) * 6, z: e.z - Math.cos(e.dir) * 6, heading: e.dir } });
    r.speed = v; r.vy = 0;
    let air = false, t = 0;
    while (t < 9) {
      if (r.mode === 'RIDE' && !air) r.speed = v;
      r.step(DT, {}); t += DT;
      if (r.events.some((q) => q.type === 'takeoff' && q.from === k.id)) air = true;
      const landed = air && r.events.some((q) => q.type === 'land');
      r.events.length = 0;
      test(r, `shot ${k.id}@${v}`);
      if (landed) { for (let i = 0; i < 60; i++) { r.step(DT, {}); r.events.length = 0; test(r, `shot ${k.id}@${v}`); } break; }
    }
    nShots++;
  }
}
const rows = [...stat.values()];
fs.writeFileSync(path.join(OUT, 'colliders.json'), JSON.stringify(COL));
fs.writeFileSync(path.join(OUT, 'collide-stats.json'), JSON.stringify(rows.map((s) => ({ id: s.c.group || s.c.id, kind: s.c.kind, name: s.c.name, reach: s.c.reach, n: s.n, hits: s.hits, runs: [...s.runs].slice(0, 12), nRuns: s.runs.size, min: s.min, near: s.near, ex: s.ex, hAbove: s.c.hAbove, cx: s.c.cx, cz: s.c.cz }))));
console.log(`colliders ${COL.length} (${rows.length} objects), line rides ${nRuns}, kicker shots ${nShots}`);
const kinds = {};
for (const s of rows) { const k = (kinds[s.c.kind] ||= { n: 0, reach: 0, through: 0, near: 0 }); k.n++; if (s.c.reach) k.reach++; if (s.n) k.through++; else if (s.min < 1.0) k.near++; }
console.log('\n### By kind\n');
console.log(table(['kind', 'objects', 'inside the rideable limits', 'passed through in the tests', 'missed by under 1 m'], Object.entries(kinds).map(([k, v]) => [k, v.n, v.reach, v.through, v.near])));
console.log('\n### Passed through (the rider\'s body inside the object), most steps first\n');
console.log(table(['object', 'kind', 'what', 'at (px, pz)', 'bottom above ground m', 'steps inside', 'AIR / RIDE / GRIND', 'runs', 'first: run, mode, height, speed'],
  rows.filter((s) => s.n).sort((a, b) => b.runs.size - a.runs.size).map((s) => [s.c.group || s.c.id, s.c.kind, s.c.name, `${f1(s.c.cx)}, ${f1(s.c.cz)}`, f1(s.c.hAbove), s.n, `${s.hits.AIR} / ${s.hits.RIDE} / ${s.hits.GRIND}`, s.runs.size, `${s.ex.tag}, ${s.ex.mode}, ${f1(s.ex.h)} m, ${f1(s.ex.sp)} m/s`])));
console.log('\n### Near misses (never inside, closest pass under 1.5 m): graze candidates\n');
console.log(table(['object', 'kind', 'what', 'at', 'closest m', 'run, mode, rider height, speed'], rows.filter((s) => !s.n && s.min < 1.5).sort((a, b) => a.min - b.min).map((s) => [s.c.group || s.c.id, s.c.kind, s.c.name, `${f1(s.c.cx)}, ${f1(s.c.cz)}`, f2(s.min), `${s.near.tag}, ${s.near.mode}, ${f1(s.near.y)} m, ${f1(s.near.sp)} m/s`])));
console.log('\n### Reachable, never touched in these tests\n');
console.log(rows.filter((s) => !s.n && s.min >= 1.5 && s.c.reach && s.c.kind !== 'tree').map((s) => `${s.c.group || s.c.id} (${s.c.kind}, closest ${f1(s.min)} m)`).join('; '));
