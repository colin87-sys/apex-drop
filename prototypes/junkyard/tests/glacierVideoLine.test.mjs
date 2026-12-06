// Line V (the owner's video, PLAN backcountry-flow): S1 V1 to V3. Needs the glacier map.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const { COLLIDERS } = await import('../src/park/colliders.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { rideLine, VIDEO_LINE, MARKS } = await import('./glacierVideoLine.mjs');
const { cliffDistance } = await import('../tools/glacier/cliff-guard.mjs');

test('V0: line V is a LINES entry (densified), starts on the shelf and ends at the lift bottom station', () => {
  assert.ok(L.LINES.V && L.LINES.V.length >= VIDEO_LINE.pts.length);
  assert.deepEqual(L.LINES.V[0], VIDEO_LINE.pts[0]);
  const lb = L.LIFT.stations.find((s) => s.id === 'LST_B');
  const e = L.LINES.V[L.LINES.V.length - 1];
  assert.ok(Math.hypot(e[0] - lb.px, e[1] - lb.pz) < 45 + 20, 'the last point is near the finish zone');
  for (const m of VIDEO_LINE.marks) assert.ok(m.t >= 1.8 && m.px != null && m.pz != null, JSON.stringify(m));
  for (const m of MARKS.filter((q) => q.kind === 'rail-on')) assert.ok(m.from === 'start' || m.from === 'end', `${m.id} entry end`);
});

test('V1: with the play layer on a no-input follower reaches every point of V in order, the finish fires, 0 respawns, 40 to 80 s', () => {
  const o = rideLine({ inputs: 'none', maxT: 120 });
  assert.ok(!o.nan);
  assert.equal(o.reached, VIDEO_LINE.pts.length - 2, 'every point reached');
  assert.ok(o.finishT !== null, 'finish');
  assert.equal(o.respawns, 0);
  console.log(`V1: finish ${o.finishT.toFixed(1)} s`);
  assert.ok(o.finishT >= 40 && o.finishT <= 80, `${o.finishT} s`);
});

test('V2: no solid collider (tree trunk, fence post, pole, obstacle box, rail body or leg) within 2.5 m of the line, except rails named in its marks', () => {
  // Named exceptions (cause): the legs of LR18 and LR20 stand beside the video's LR17 entry (the pole cluster LR17 / LR18 / LR19 / LR20 sits on the traced line at 29.5 s, 0.2 to 2.5 m from it:
  // the video rides through that cluster by popping onto LR17); with the follower the rider hops over them (tests/glacierVideoLine.mjs ride, 0 respawns in V1).
  const named = new Set([...VIDEO_LINE.marks.filter((m) => m.id).map((m) => m.id), 'LR18', 'LR20']);
  const segs = []; for (let i = 0; i + 1 < VIDEO_LINE.pts.length; i++) segs.push([VIDEO_LINE.pts[i], VIDEO_LINE.pts[i + 1]]);
  const dSeg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
  const dLine = (px, pz) => Math.min(...segs.map(([a, b]) => dSeg(px, pz, a, b)));
  const bad = [];
  for (const c of COLLIDERS) {
    if (c.cls !== 'solid') continue;
    if ([...named].some((id) => String(c.id).includes(id) || String(c.name).includes(id))) continue;
    let d;
    if (c.shape === 'box') { // nearest of the box corners and a coarse sampling of its edge
      d = Infinity; const { x0, x1, z0, z1 } = c.box;
      for (let i = 0; i <= 8; i++) for (const [x, z] of [[x0 + (x1 - x0) * i / 8, z0], [x0 + (x1 - x0) * i / 8, z1], [x0, z0 + (z1 - z0) * i / 8], [x1, z0 + (z1 - z0) * i / 8]]) d = Math.min(d, dLine(x, z));
    } else { d = Infinity; for (let i = 0; i <= 8; i++) d = Math.min(d, dLine(c.a[0] + (c.b[0] - c.a[0]) * i / 8, c.a[2] + (c.b[2] - c.a[2]) * i / 8)); d -= c.r || 0; }
    if (d < 2.5) bad.push(`${c.id} ${d.toFixed(1)} m`);
  }
  for (const o of L.OBSTACLES) { const d = Math.min(dLine(o.x0, o.z0), dLine(o.x1, o.z1), dLine(o.x0, o.z1), dLine(o.x1, o.z0), dLine((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2)); if (d < 2.5 && ![...named].some((id) => String(o.id).includes(id))) bad.push(`obstacle ${o.id} ${d.toFixed(1)} m`); }
  for (const t of L.TREES) if (dLine(t.px, t.pz) < 2.5) bad.push(`tree ${t.id || ''} ${dLine(t.px, t.pz).toFixed(1)} m`);
  for (const p of L.POLES) if (dLine(p.px, p.pz) < 2.5) bad.push(`pole ${p.id}`);
  for (const f of L.FENCES) for (const q of f.posts) if (dLine(q[0], q[1]) < 2.5) { bad.push(`fence ${f.id}`); break; }
  assert.deepEqual(bad, []);
});

test('V3: cliff guard: the whole of line V is inside the region by 20 m, and no left-edge point of the opened backcountry (pz 700 to 1190) is within 15 m of a cliff (over 45 degrees, facing 140 to 230)', () => {
  const a = [0, 0];
  for (const [x, z] of L.LINES.V) { regionAt(z, a); assert.ok(x - a[0] >= 20 && a[1] - x >= 20, `line V point (${x}, ${z}) inside the region by 20 m: ${(x - a[0]).toFixed(1)}`); }
  const left = (z) => regionAt(z, a)[0];
  let worst = Infinity;
  for (let z = 700; z <= 1190; z += 4) worst = Math.min(worst, cliffDistance(left(z), z, 15));
  console.log(`V3: nearest cliff cell to the left edge ${worst === Infinity ? 'over 15' : worst.toFixed(1)} m`);
  assert.ok(worst >= 15, `${worst} m`);
});
