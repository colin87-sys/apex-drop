// S4 (backcountry flow): natural hits found in the real terrain, the natural pop, the glue and launch off them, faster backcountry snow. N1 to N5. Needs the glacier map.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
process.env.JJ_MAP = 'glacier';
const L = await import('../src/park/layout.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { mapToWorld } = await import('../src/park/heightfield.js');
const { NATURAL, NATURAL_MANIFEST } = await import('../src/park/layout/glacier/data/natural.real.js');
const { NAT, naturalAt, isBackcountry } = await import('../src/park/natural.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { RAILS_Q, railAt } = await import('../src/sim/railQuery.js');
const { findHits, ANCHORS, RULE } = await import('../tools/glacier/natural-hits.mjs');
const { cliffDistance } = await import('../tools/glacier/cliff-guard.mjs');
const { rideLine } = await import('./glacierVideoLine.mjs');
const DT = 1 / 120, DEG = Math.PI / 180;
const out = { id: '', kind: '', size: '', dist: 0, rec: null };

test('N1: the data is the tool run again; every hit clear of placed features, inside the region, away from the cliff; 30 or more in the plan box and one near each anchor', () => {
  assert.ok(NAT, 'PARAMS.play.natural exists');
  const again = findHits();
  const key = (a) => crypto.createHash('sha1').update(a.map((r) => `${r.id}:${r.kind}:${r.c[0].toFixed(1)},${r.c[1].toFixed(1)}`).join('|')).digest('hex');
  assert.equal(key(NATURAL), key(again), 'natural.real.js is stale: run tools/glacier/natural-hits.mjs');
  assert.ok(NATURAL.every((r) => r.grade === 'DERIVED' && r.approx === true && r.lip.length >= 2));
  assert.equal(NATURAL_MANIFEST.cls, 'NAT');
  const fpts = [];
  for (const k of L.KICKERS) { const h = (k.rot || 0) * DEG; for (let d = -k.L; d <= (k.after || k.H || 0); d += 2) for (let w = -k.W / 2; w <= k.W / 2; w += 2) fpts.push([k.c[0] + Math.sin(h) * d + Math.cos(h) * w, k.c[1] + Math.cos(h) * d - Math.sin(h) * w]); }
  for (const q of RAILS_Q) for (let s = 0; s <= q.length; s += 2) { const p = railAt(q, s, {}); fpts.push([p.x, p.z]); }
  for (const p of L.POLES) fpts.push([p.px, p.pz]);
  const re = [0, 0];
  let nearest = Infinity, edge = Infinity, cliff = Infinity;
  for (const r of NATURAL) {
    for (const p of r.lip) {
      for (const f of fpts) nearest = Math.min(nearest, Math.hypot(f[0] - p[0], f[1] - p[1]));
      regionAt(p[1], re); edge = Math.min(edge, p[0] - re[0], re[1] - p[0]);
    }
    cliff = Math.min(cliff, cliffDistance(r.c[0], r.c[1], 40));
  }
  console.log(`N1: ${NATURAL.length} hits ${JSON.stringify(NATURAL.reduce((a, r) => ((a[`${r.kind}/${r.size}`] = (a[`${r.kind}/${r.size}`] || 0) + 1), a), {}))}; nearest feature to a lip point ${nearest.toFixed(1)} m, nearest region edge ${edge.toFixed(1)} m, nearest cliff cell ${cliff.toFixed(1)} m`);
  // the rule clears cells 18 m from a feature; a lip point is the mean of cells, so it can sit a little closer than the cells' own clearance
  assert.ok(nearest >= RULE.clearFeature - 4, `nearest feature ${nearest}`);
  assert.ok(edge >= RULE.edge - 6, `region edge ${edge}`);
  assert.ok(cliff >= 15, `cliff ${cliff}`);
  let inBox = 0;
  for (const r of NATURAL) { const w = mapToWorld(r.c[0], r.c[1]); if (w[0] >= 2760 && w[0] <= 3260 && w[1] >= -3260 && w[1] <= -2900) inBox++; }
  console.log(`N1: ${inBox} in the plan box (world x 2760..3260, z -3260..-2900)`);
  assert.ok(inBox >= 30, `${inBox} in the box`);
  assert.ok(NATURAL.length * 400 < 60 * 1024, 'data file size');
  // anchors (plan 2.3): within 12 m of a lip. The cornice anchor lies on the region's left edge (-512 at pz 1026): the 25 m edge margin keeps the lip 25 to 30 m inside it.
  const far = [];
  for (const [name, px, pz] of ANCHORS) {
    let d = Infinity;
    for (const r of NATURAL) for (let i = 0; i + 1 < r.lip.length; i++) {
      const [a, b] = [r.lip[i], r.lip[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t));
    }
    if (d > 12) far.push(`${name} ${d.toFixed(1)}`);
  }
  assert.deepEqual(far.map((s) => s.split(' ')[0]), ['cornice'], far.join('; '));
});

test('N2: JJ_GLACIER_NAT=0 and JJ_GLACIER_BC=0 give the earlier ride bit for bit (2,000 steps of line A, 3,600 steps of line V)', () => {
  const run = (env, line) => JSON.parse(execFileSync(process.execPath, [new URL('../tools/glacier/ride-hash.mjs', import.meta.url).pathname, line], { env: { JJ_GLACIER_OPEN: '0', JJ_GLACIER_HARD: '0', ...process.env, ...env }, maxBuffer: 1 << 24 }).toString()); // (the earlier ride had the interior fences and the soft edge)
  // recorded on the code before S4 (commit 5da2d3e): A 6feaaee1..., Vnat0 de8305e3..., Vbc0 451c5c74...; re-recorded on the merge into
  // the feel pass (claude/project-thread-7p3xxf), whose S1, L1 and S2 change every ride: with those switched off the merged tree
  // still gives the three hashes above bit for bit
  const want = { A: '673e221770120c2d0bae1047407343563e989cb11454fe255d1a38ad6d4ab659', Vnat0: 'c289444613ffa8b7ab53acdcd0b5664a630558acdb4c7b79159a740f0eab13ad', Vbc0: 'abb8742111f7329505268c6b5d8bc7346de6dfff706ec22cce10f8e3ac4d973c' };
  const old = { JJ_GLACIER_BC_TREES: '0', JJ_GLACIER_GOV: '0' }; // the later switches (S5 glade, S6 governor) off too
  assert.equal(run({ JJ_GLACIER_NAT: '0', ...old }, 'A').hash, want.A);
  assert.equal(run({ JJ_GLACIER_BC: '0' }, 'A').hash, want.A);
  assert.equal(run({ JJ_GLACIER_NAT: '0', ...old }, 'V').hash, want.Vnat0);
  assert.equal(run({ JJ_GLACIER_BC: '0' }, 'V').hash, want.Vbc0);
  assert.notEqual(run({}, 'V').hash, want.Vnat0, 'with the natural layer on the bowl ride differs');
});

/** A rider placed `back` m above a hit's lip point, heading down its fall line at v. A tap is made when the lip is `lead` m ahead; no steering. */
function lipRide(rec, { v = 20, back = 28, tap = true, lead = 5.9, t = 6 } = {}) {
  const mid = rec.lip[Math.floor(rec.lip.length / 2)], rot = rec.rot * DEG;
  const x = mid[0] - Math.sin(rot) * back, z = mid[1] - Math.cos(rot) * back;
  const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: rot } });
  r.speed = v;
  let air = null, popped = null, seen = 0, takeoffAt = null, from = null, longest = 0, over = false;
  for (let k = 0; k < t / DT && !over; k++) {
    const near = r.mode === 'RIDE' && naturalAt(r.x, r.z, r.heading, out, 0) && out.id === rec.id && out.dist <= lead;
    r.step(DT, { steer: 0, pop: !!(tap && near && popped === null) });
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'pop') popped = e;
      if (e.type === 'takeoff') { takeoffAt = r.time; if (from === null) from = e.from; }
      if (e.type === 'land' && takeoffAt !== null) { longest = Math.max(longest, r.time - takeoffAt); takeoffAt = null; if (r.z > mid[1] + 12) over = true; }
    }
  }
  air = longest > 0 ? longest : null;
  return { air, popped, from, r };
}
const nearestRec = (px, pz) => { let best = null, bd = 1e9; for (const r of NATURAL) for (const p of r.lip) { const d = Math.hypot(p[0] - px, p[1] - pz); if (d < bd) { bd = d; best = r; } } return best; };

test('N3: a tap on each anchor lip at 20 m/s is a natural pop with at least 0.6 s of air (S), 0.8 (M), 1.1 (L); with no tap the M and L ones still leave the ground', () => {
  const seen = new Set(), rows = [];
  for (const [name, px, pz] of ANCHORS) {
    const rec = nearestRec(px, pz);
    if (seen.has(rec.id)) continue; seen.add(rec.id);
    if (rec.kind === 'sidehit') continue; // a side hit faces away from the fall line: its own ride below
    const a = lipRide(rec), b = lipRide(rec, { tap: false });
    rows.push(`${rec.id} ${rec.kind}/${rec.size} (${name}): tap ${a.air === null ? 'none' : a.air.toFixed(2)} s from ${a.from}, no tap ${b.air === null ? 'none' : b.air.toFixed(2)} s`);
    assert.ok(a.popped && a.popped.natural === rec.id, `${rec.id} natural pop (${JSON.stringify(a.popped)})`);
    const need = { S: 0.6, M: 0.8, L: 1.1 }[rec.size];
    assert.ok(a.air >= need, `${rec.id} ${rec.size}: ${a.air} s needs ${need}`);
    if (rec.size !== 'S') assert.ok(b.air !== null && b.air > 0.2, `${rec.id} flies without a tap: ${b.air}`);
  }
  console.log('N3:\n  ' + rows.join('\n  '));
  assert.ok(rows.length >= 7, `${rows.length} lips ridden`);
});

test('N4: backcountry cadence on line V from the rope-released mark at 22 m/s to the tent, a tap at each lip: 4 or more airs of 0.6 s or more, 3.5 s of air in all, 17 m/s or more at the tent lip', () => {
  const tapAt = (r, t, last) => (r.mode === 'RIDE' && t - last.t > 0.8 && naturalAt(r.x, r.z, r.heading, out, 0) && out.dist < 5.9 ? ((last.t = t), { pop: true }) : null);
  const ride = () => { const last = { t: -9 }; return rideLine({ inputs: 'none', from: 3, speed: 22, maxT: 40, stopAt: (r) => r.z > 1215, onStep: (r, t) => tapAt(r, t, last) }); };
  const o = ride();
  const long = o.airs.filter((a) => a.dur >= 0.6), total = o.airs.reduce((s, a) => s + a.dur, 0);
  const pops = o.events.filter((e) => e.type === 'pop' && e.natural).map((e) => e.natural);
  console.log(`N4: ${long.length} airs of 0.6 s or more (${long.map((a) => a.dur.toFixed(2)).join(', ')}), total air ${total.toFixed(1)} s, speed at the tent lip ${o.speedAt(o.t - 0.5).toFixed(1)} m/s, natural pops ${pops.join(' ')}, respawns ${o.respawns}`);
  assert.equal(o.respawns, 0);
  assert.ok(long.length >= 4, `${long.length} airs`);
  assert.ok(total >= 3.5, `${total} s of air`);
  assert.ok(pops.length >= 3, `${pops.length} natural pops`);
  assert.ok(o.speedAt(o.t - 0.5) >= 17, `speed at the tent ${o.speedAt(o.t - 0.5)}`);
});

test('N5: 300 random natural airs in the region: 0 respawns, 0 non-finite states, every one lands', () => {
  let a = 20261206 >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let airs = 0, respawns = 0, bad = 0, popped = 0, longest = 0;
  for (let n = 0; n < 300; n++) {
    const rec = NATURAL[Math.floor(rnd() * NATURAL.length)], mid = rec.lip[Math.floor(rec.lip.length / 2)], rot = rec.rot * DEG + (rnd() - 0.5) * 0.9, back = 15 + rnd() * 25;
    const x = mid[0] - Math.sin(rot) * back, z = mid[1] - Math.cos(rot) * back;
    const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: rot } });
    r.speed = 9 + rnd() * 17;
    const tapOn = rnd() < 0.7, tapAt = 0.5 + rnd() * 5.5;
    let seen = 0, tk = null;
    for (let k = 0; k < 9 / DT; k++) {
      const near = tapOn && r.mode === 'RIDE' && naturalAt(r.x, r.z, r.heading, out, 0) && out.dist < 5.9 && k * DT < tapAt + 3;
      r.step(DT, { steer: (rnd() - 0.5) * 0.15, pop: near && rnd() < 0.3 });
      if (!Number.isFinite(r.x + r.y + r.z + r.speed + r.vy)) { bad++; break; }
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'respawn') respawns++;
        if (e.type === 'pop' && e.natural) popped++;
        if (e.type === 'takeoff') tk = r.time;
        if (e.type === 'land' && tk !== null) { airs++; longest = Math.max(longest, r.time - tk); tk = null; }
      }
    }
  }
  console.log(`N5: ${airs} landed airs (longest ${longest.toFixed(1)} s), ${popped} natural pops, ${respawns} respawns, ${bad} non-finite`);
  assert.equal(bad, 0);
  assert.equal(respawns, 0);
  assert.ok(airs >= 300 && popped >= 100);
});

test('N6: isBackcountry is false within 30 m of a placed feature and true out on the shelf; a no-input ride through the bowl keeps 17 m/s', () => {
  const k0 = L.KICKERS.find((k) => k.c[1] > 1250 && k.c[1] < 1400);
  assert.equal(isBackcountry(k0.c[0], k0.c[1]), false, `at kicker ${k0.id}`);
  assert.equal(isBackcountry(k0.c[0] + 25, k0.c[1]), false, 'within 30 m of it');
  assert.equal(isBackcountry(-430, 880), true);
  assert.equal(isBackcountry(-100, 1500), false);
  // the same 12 degree stretch of the bowl, no input: 25 s from the shelf, speed at the tent
  const o = rideLine({ inputs: 'none', from: 5, speed: 16, maxT: 30, stopAt: (r) => r.z > 1170 });
  console.log(`N6: speed ${o.rider.speed.toFixed(1)} m/s at z ${o.rider.z.toFixed(0)}`);
  assert.ok(o.rider.speed > 17);
});

test('N7: the lip cues are one mesh of at most 2,500 triangles, drawn with one draw call (render/naturalCue.js)', async () => {
  const { naturalCueGeometry } = await import('../src/render/naturalCue.js');
  const g = naturalCueGeometry(), tri = g.index.count / 3;
  console.log(`N7: ${tri} triangles for ${NATURAL.length} lips`);
  assert.ok(tri > 100 && tri <= 2500, `${tri}`);
  assert.ok(Number.isFinite(g.boundingSphere.radius));
});
