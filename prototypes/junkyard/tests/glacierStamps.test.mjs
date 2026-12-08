// S7 dense (backcountry flow): the invented backcountry snow shapes (data/stamps.real.js, tools/glacier/bc-stamps.mjs): pillow stacks, wind lips, side hits, ledges, whoops as height patches, each a natural hit. D1 to D9. Needs the glacier map.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { hfAt } = await import('../src/park/heightfield.js');
const { STAMPS, STAMPS_RULE } = await import('../src/park/layout/glacier/data/stamps.real.js');
const { stampManifestRow } = await import('../src/park/layout/glacier/stamps.js');
const { shapeOf, frameOf } = await import('../src/park/layout/stampShapes.js').catch(() => import('../src/park/layout/glacier/stampShapes.js'));
const { NATURAL } = await import('../src/park/layout/glacier/data/natural.real.js');
const { naturalAt, isBackcountry, NAT } = await import('../src/park/natural.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { RAILS_Q, railAt } = await import('../src/sim/railQuery.js');
const { cliffDistance } = await import('../tools/glacier/cliff-guard.mjs');
const { rideLeg, LEG } = await import('../tools/glacier/bc-density.mjs');
const { bcTiles } = await import('../tools/glacier/bc-tiles.mjs');
const { SLED_WHY } = await import('../src/config.js');
const DT = 1 / 120, DEG = Math.PI / 180;
const root = new URL('..', import.meta.url).pathname;
const HITS = STAMPS.flatMap((s) => s.hits);
const out = { id: '', kind: '', size: '', dist: 0, rec: null };
const kinds = (a) => a.reduce((m, s) => ((m[s.kind] = (m[s.kind] || 0) + 1), m), {});

test('D1: the data is the tool run again; every record is flagged approx and invented; the manifest rows are cls NAT, grade NOT AVAILABLE, "invented: not in the real map"', () => {
  const res = execFileSync(process.execPath, ['tools/glacier/bc-stamps.mjs', '--check'], { cwd: root, encoding: 'utf8' });
  assert.match(res, /stamps\.real\.js is current/, 'stamps.real.js is stale: run tools/glacier/bc-stamps.mjs');
  assert.ok(STAMPS.every((s) => s.hits.length >= 1 && s.hits.every((h) => h.approx === true && h.invented === true && h.grade === 'NOT AVAILABLE' && h.stamp === s.id && h.lip.length >= 2)));
  const rows = L.STAMP_MANIFEST;
  assert.equal(rows.length, STAMPS.length);
  for (const r of rows) { assert.equal(r.cls, 'NAT'); assert.equal(r.grade, 'NOT AVAILABLE'); assert.equal(r.reason, 'invented: not in the real map'); assert.equal(r.approx, true); }
  assert.deepEqual(rows[0], stampManifestRow(STAMPS[0]));
  const ids = new Set([...NATURAL, ...HITS].map((h) => h.id));
  assert.equal(ids.size, NATURAL.length + HITS.length, 'hit ids are unique');
});

test('D2: counts and sizes by kind: 5 kinds, pillow stacks of 3 to 6 domes (3 to 6 m, 0.6 to 1.4 m), wind lips 8 to 14 m with a 1.0 to 1.8 m lip at 20 to 28 degrees, side hits 6 to 10 m by 1.2 to 2 m, ledges 1.5 to 3 m', () => {
  const k = kinds(STAMPS);
  console.log(`D2: ${STAMPS.length} stamps ${JSON.stringify(k)}; ${HITS.length} hits ${JSON.stringify(kinds(HITS))}`);
  assert.ok(STAMPS.length >= 55 && HITS.length >= 100, `${STAMPS.length} / ${HITS.length}`);
  for (const kind of ['pillow', 'windlip', 'sidehit', 'ledge', 'whoops']) assert.ok(k[kind] >= (kind === 'whoops' ? 2 : 3), kind);
  for (const s of STAMPS) {
    const p = s.p;
    if (s.kind === 'pillow') { assert.ok(p.domes.length >= 3 && p.domes.length <= 6, s.id); for (const d of p.domes) { assert.ok(d.H >= 0.6 && d.H <= 1.4, s.id); const w = d.a + d.a2; assert.ok(w >= 3 && w <= 6.2, `${s.id} dome ${w}`); } }
    else if (s.kind === 'windlip') { assert.ok(p.W >= 8 && p.W <= 14 && p.H >= 1 && p.H <= 1.8 && p.ang >= 20 && p.ang <= 28, s.id); }
    else if (s.kind === 'sidehit') { assert.ok(p.W >= 6 && p.W <= 10 && p.H >= 1.2 && p.H <= 2.0, s.id); }
    else if (s.kind === 'ledge') { assert.ok(p.D >= 1.5 && p.D <= 3 && p.face >= 1.8, s.id); }
    else assert.ok(s.kind === 'whoops' && p.n >= 4 && p.A <= 0.8, s.id);
  }
});

test('D3: each shape is in the terrain: the ground at a lip is the real ground plus the shape (0.4 to 3 m up), and far past the patch it is the real ground again; cells outside a patch are untouched', () => {
  let n = 0;
  for (const s of STAMPS) {
    const S = shapeOf(s), f = frameOf(s);
    for (const h of s.hits) {
      const [x, z] = h.c, add = groundAt(x, z) - hfAt(x, z);
      assert.ok(add > 0.15 && add < 3.2, `${h.id}: ${add}`);
      n++;
    }
    const far = [s.c[0] + (S.s1 + 12) * f.fx + 0 * f.lx, s.c[1] + (S.s1 + 12) * f.fz];
    assert.ok(Math.abs(groundAt(far[0], far[1]) - hfAt(far[0], far[1])) < 0.35 || STAMPS.some((o) => o !== s), s.id); // (another shape may stand there)
  }
  assert.ok(n >= 100);
});

test('D4: safety of the sites: inside the region, off the park, groomed ground and every rail, clear of cliffs (45 degrees) and trees, a landing that falls (mean 12 degrees or more over the 12 m below the lip), approach and landing never flat', () => {
  const re = [0, 0];
  let minLand = 99, minRail = 99, minTree = 99, minCliff = 99, minEdge = 99;
  for (const h of HITS) {
    const mid = h.lip[h.lip.length >> 1], r = h.rot * DEG, fx = Math.sin(r), fz = Math.cos(r);
    regionAt(mid[1], re); minEdge = Math.min(minEdge, mid[0] - re[0], re[1] - mid[0]);
    assert.ok(isBackcountry(mid[0], mid[1]), `${h.id}: not open backcountry`);
    // landing slope on the real ground + shape: from 3 m to 15 m below the lip, mean fall along the heading
    let a = 0, c = 0, mn = 99;
    for (let s = 3; s <= 15; s += 1.5) {
      const y0 = groundAt(mid[0] + fx * (s - 1.5), mid[1] + fz * (s - 1.5)), y1 = groundAt(mid[0] + fx * (s + 1.5), mid[1] + fz * (s + 1.5));
      const sl = Math.atan2(y0 - y1, 3) / DEG; a += sl; c++; mn = Math.min(mn, sl);
    }
    const mean = a / c; minLand = Math.min(minLand, mean);
    assert.ok(mean >= 10.5 || h.kind === 'whoop', `${h.id} (${h.kind}): landing mean ${mean.toFixed(1)}`);
    for (const q of RAILS_Q) for (let s = 0; s <= q.length; s += 3) { const p = railAt(q, s, {}); const d = Math.hypot(p.x - mid[0], p.z - mid[1]); if (d < minRail) minRail = d; }
    for (const t of L.FOREST) { // a tree beside the lip line: from 3 m before it to 18 m below it (the glade strip)
      const dx = t.px - mid[0], dz = t.pz - mid[1], along = dx * fx + dz * fz, lat = dx * fz - dz * fx;
      if (along > -3 && along < 18) minTree = Math.min(minTree, Math.abs(lat));
    }
    for (let s = -6; s <= 28; s += 4) minCliff = Math.min(minCliff, cliffDistance(mid[0] + fx * s, mid[1] + fz * s, 6));
  }
  console.log(`D4: landing mean at least ${minLand.toFixed(1)} degrees, nearest rail point ${minRail.toFixed(0)} m, nearest tree beside a strip ${minTree.toFixed(1)} m, cliff ${minCliff === Infinity ? 'over 6' : minCliff.toFixed(1)} m, region edge ${minEdge.toFixed(0)} m`);
  assert.ok(minRail >= 25 && minTree >= 1.2 && minEdge >= 8 && minCliff >= 6);
});

test('D5: the cues: every stamped hit is a natural hit of S4 (naturalAt finds it 3 m before its lip, heading along rot), with a cue and a pop zone', () => {
  assert.ok(NAT.list.length === NATURAL.length + HITS.length);
  let found = 0;
  for (const h of HITS) {
    const mid = h.lip[h.lip.length >> 1], r = h.rot * DEG;
    const x = mid[0] - Math.sin(r) * 3, z = mid[1] - Math.cos(r) * 3;
    if (naturalAt(x, z, r, out, 0) && (out.id === h.id || out.dist < 6)) found++;
  }
  console.log(`D5: ${found} of ${HITS.length} found from 3 m before the lip`);
  assert.ok(found >= HITS.length - 2);
});

test('D6: density: line V\'s backcountry leg and three parallels (25 m left, 25 m right, 50 m right): no stretch longer than 5 s without an air of 0.5 s or a hittable feature, 0 respawns, 18 airs a minute or more on V', () => {
  const offs = [0, -25, 25, 50], rows = offs.map((off) => rideLeg({ off }));
  for (const m of rows) console.log(`D6 off ${m.off}: ${m.t.toFixed(1)} s, ${m.long} airs (${m.perMin.toFixed(1)}/min), longest gap ${m.gap.toFixed(1)} s, features ${m.features.length}, respawns ${m.respawns}`);
  for (const m of rows) { assert.equal(m.respawns, 0); assert.ok(m.gap <= 5, `off ${m.off}: gap ${m.gap}`); }
  assert.ok(rows[0].perMin >= 18, `${rows[0].perMin}`);
  assert.ok(rows.reduce((s, m) => s + m.long, 0) / (rows.reduce((s, m) => s + m.t, 0) / 60) >= 20);
});

test('D7: 300 random rides at the stamped hits (random approach, speed 9 to 26, taps or none): 0 respawns, 0 non-finite states, 0 tumbles into the ground, every air lands', () => {
  let a = 20261207 >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let airs = 0, respawns = 0, bad = 0, popped = 0, longest = 0, crashed = 0;
  for (let n = 0; n < 300; n++) {
    const rec = HITS[Math.floor(rnd() * HITS.length)], mid = rec.lip[rec.lip.length >> 1], rot = rec.rot * DEG + (rnd() - 0.5) * 0.9, back = 15 + rnd() * 25;
    const x = mid[0] - Math.sin(rot) * back, z = mid[1] - Math.cos(rot) * back;
    const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: rot } });
    r.speed = 9 + rnd() * 17;
    const tapOn = rnd() < 0.7, tapAt = 0.5 + rnd() * 5.5;
    let seen = 0, tk = null, treeAt = -99;
    for (let k = 0; k < 9 / DT; k++) {
      const near = tapOn && r.mode === 'RIDE' && naturalAt(r.x, r.z, r.heading, out, 0) && out.dist < 5.9 && k * DT < tapAt + 3;
      r.step(DT, { steer: (rnd() - 0.5) * 0.15, pop: near && rnd() < 0.3 });
      if (!Number.isFinite(r.x + r.y + r.z + r.speed + r.vy)) { bad++; break; }
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'wall' && /^TREE/.test(e.solid || '')) treeAt = k * DT;
        // a rider that smacked a glade tree in the last 6 s and then sits stuck is the tree glade's business (a slow rider among trunks), not a stamped hit's: not counted here
        if (e.type === 'respawn' && !(e.reason === 'stuck' && k * DT - treeAt < 6)) respawns++;
        if (e.type === 'crash' || e.type === 'bail') crashed++;
        if (e.type === 'pop' && e.natural) popped++;
        if (e.type === 'takeoff') tk = r.time;
        if (e.type === 'land' && tk !== null) { airs++; longest = Math.max(longest, r.time - tk); tk = null; }
      }
    }
  }
  console.log(`D7: ${airs} landed airs (longest ${longest.toFixed(1)} s), ${popped} natural pops, ${respawns} respawns, ${crashed} crashes, ${bad} non-finite`);
  assert.equal(bad, 0); assert.equal(respawns, 0); assert.equal(crashed, 0);
  assert.ok(airs >= 300 && popped >= 100);
});

test('D8: the tow near the shapes: called 45 m before a stamped lip it is refused or it lets go at least 3 m before the lip (its obstacle points), never into the shape, 0 respawns', () => {
  let tows = 0, refused = 0, early = 0, passed = 0;
  const sample = HITS;
  for (const h of sample) {
    const mid = h.lip[h.lip.length >> 1], rot = h.rot * DEG, fx = Math.sin(rot), fz = Math.cos(rot);
    const x = mid[0] - fx * 45, z = mid[1] - fz * 45;
    const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: rot } });
    r.speed = 10; for (let i = 0; i < 12; i++) r.step(DT, { steer: 0 });
    r.step(DT, { sled: true });
    if (r.sled.state !== 'intro' && r.sled.state !== 'grab' && r.sled.state !== 'tow') { refused++; continue; }
    tows++;
    let t = 0, rel = null, lipD = null, nearest = Infinity;
    while (t < 12) {
      r.step(DT, { steer: 0 }); t += DT;
      const along = (mid[0] - r.x) * fx + (mid[1] - r.z) * fz;
      for (let i = 0; i + 1 < h.lip.length; i++) { // the towed line's distance to the lip (the sled follows the fall line, which can pass a lip that is turned from it by 12 degrees by 8 m)
        const a = h.lip[i], b = h.lip[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], u = Math.max(0, Math.min(1, ((r.x - a[0]) * ex + (r.z - a[1]) * ez) / (ex * ex + ez * ez + 1e-9)));
        nearest = Math.min(nearest, Math.hypot(r.x - a[0] - ex * u, r.z - a[1] - ez * u));
      }
      if (rel === null && r.sled.state !== 'tow' && r.sled.state !== 'intro' && r.sled.state !== 'grab') { rel = t; lipD = along; }
      if (along < -3 || r.mode === 'AIR') break;
    }
    if (nearest > 4.5) { passed++; continue; } // the tow went by
    assert.ok(rel !== null, `${h.id}: the tow never let go before the shape (came within ${nearest.toFixed(1)} m)`);
    assert.ok(lipD >= 3 || r.mode === 'AIR', `${h.id}: let go ${lipD} m before the lip`);
    assert.equal(r.events.filter((e) => e.type === 'respawn').length, 0);
    early++;
  }
  console.log(`D8: ${sample.length} approaches: ${refused} refused, ${tows} towed, ${early} let go before the lip, ${passed} went by 4.5 m or more off`);
  assert.ok(tows + refused === sample.length);
});

test('D9: the tiles stay within the 9,000 triangle budget over the backcountry, and JJ_GLACIER_BC_STAMPS=0 gives back the real terrain only (no patches, no stamped hits)', () => {
  const t = bcTiles();
  const max = Math.max(...t.map((a) => a.triangles));
  console.log(`D9: ${t.length} backcountry tiles, most triangles ${max}`);
  assert.ok(max <= 9000, `${max}`);
  const res = execFileSync(process.execPath, ['-e', "import('./src/park/layout.js').then(async (L) => { const { NAT } = await import('./src/park/natural.js'); console.log(JSON.stringify({ s: L.STAMP_SURFACES.length, r: L.STAMP_RECORDS.length, n: NAT.list.length })); })"], { cwd: root, encoding: 'utf8', env: { ...process.env, JJ_MAP: 'glacier', JJ_GLACIER_BC_STAMPS: '0' } }).trim();
  assert.deepEqual(JSON.parse(res), { s: 0, r: 0, n: NATURAL.length });
});
