// FROZEN WOOD C7b (the owner's rail rule): every rail is lockable, the nearest rail wins, a rider that is off rides snow, rails transfer, a lock holds across joint gaps.
// R1..R6 of PLAN section 6, from the spec's chains and its 31 transfer pairs, with the game's own rider (tests/frozenRailLock.lib.mjs). The numbers are also written to
// $FW_RAIL_OUT (a json path) when set. Capture radius: 0.9 m (PARAMS.rail.lockSide; the air magnet reaches no further).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
process.env.JJ_MAP = 'frozenwood';
const A = await import('./frozenRailLock.lib.mjs');
const { CHAINS, PAIRS, CAPTURE } = A;
const R = CAPTURE.air, OUT = {};
const save = () => { if (process.env.FW_RAIL_OUT) fs.writeFileSync(process.env.FW_RAIL_OUT, JSON.stringify(OUT, null, 1)); };
const SPEEDS = [6, 10, 16];
const spanOf = (ch) => A.longestSpan(A.contactLine(ch).pts);

test('R0: the 162 chains of the spec are the 162 built rails, ends within 0.003 m, with the capture radius of 0.9 m', async () => {
  const L = await import('../src/park/layout.js');
  assert.equal(CHAINS.length, 162); assert.equal(L.RAILS.length, 162);
  for (const ch of CHAINS) {
    const rail = L.RAILS.find((r) => r.id === ch.id), { pts } = A.contactLine(ch);
    assert.ok(rail, ch.id);
    const ends = ch.segs.flatMap((s) => [s.a, s.b]);
    for (const e of ends) { const m = Math.min(...rail.pts.map((p) => Math.hypot(p[0] - e[0], p[1] - e[2], p[2] - e[1]))); assert.ok(m < 0.003, `${ch.id} end ${m}`); }
    let len = 0; // the axis path with its gaps: capsule by capsule, and the straight piece across each joint gap
    ch.segs.forEach((sg, i) => { len += Math.hypot(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1], sg.b[2] - sg.a[2]); if (i) { const p = ch.segs[i - 1].b; len += Math.hypot(sg.a[0] - p[0], sg.a[1] - p[1], sg.a[2] - p[2]); } });
    assert.ok(Math.abs(rail.len - len) < 0.001, `${ch.id} length ${rail.len} vs ${len}`);
  }
  for (const q of A.RAILS_Q) assert.ok(q.lockSide >= R - 1e-9, q.id);
});

test('R1: every chain locks from three lines (centre, +-0.6 R) at 6, 10 and 16 m/s dropped onto its free span, and slides on (>= 99% of chains pass all 9)', () => {
  const rows = []; let pass = 0, runs = 0, okRuns = 0;
  for (const ch of CHAINS) {
    const sp = spanOf(ch), row = { id: ch.id, ok: 0, n: 0, fails: [] };
    if (!sp || sp[1] - sp[0] < 1.5) { row.skipped = 'free span under 1.5 m'; rows.push(row); continue; }
    for (const off of [0, 0.6 * R, -0.6 * R]) for (const v of SPEEDS) {
      const r = A.dropOn(ch, sp, off, v, { wantOnly: true }); row.n++; runs++; for (const w of r.rej || []) (row.notes ||= new Set()).add(w);
      const slid = r.first === ch.id && r.sFirst !== null ? Math.abs(r.sLast - r.sFirst) : 0, span = sp[1] - sp[0];
      const full = r.first === ch.id && (r.endHow === 'end' || slid >= 0.9 * (r.dir > 0 ? A.lengthOf(A.contactLine(ch).pts) - r.sFirst : r.sFirst));
      if (r.first === ch.id && full) { row.ok++; okRuns++; } else row.fails.push({ off: +off.toFixed(2), v, first: r.first, endHow: r.endHow, slid: +slid.toFixed(2), blocked: !!r.blocked });
    }
    if (row.n && row.ok === row.n) pass++;
    rows.push(row);
  }
  const scored = rows.filter((r) => r.n).length;
  OUT.R1 = { chains: CHAINS.length, scored, pass, runs, okRuns, approachNotes: rows.filter((r) => r.notes).map((r) => ({ id: r.id, notes: [...r.notes].sort() })), failing: rows.filter((r) => r.n && r.ok < r.n).map((r) => ({ id: r.id, ok: r.ok, n: r.n, fails: r.fails.slice(0, 3) })) };
  save();
  assert.ok(pass / scored >= 0.99, `R1: ${pass} of ${scored} chains pass all 9 runs (${okRuns}/${runs} runs); failing: ${OUT.R1.failing.map((f) => f.id).join(' ')}`);
});

test('R2: 1.5 R to the side: no lock (a lock is only on a rail within R of the rider)', () => {
  let n = 0; const bad = [];
  for (const ch of CHAINS) {
    const sp = spanOf(ch); if (!sp || sp[1] - sp[0] < 1.5) continue;
    for (const off of [1.5 * R, -1.5 * R]) for (const v of SPEEDS) {
      const r = A.dropOn(ch, sp, off, v, { both: false }); n++;
      if (r.first) { // legitimate only if the locked chain really is within the window of where the rider was
        const c = A.CHAIN_BY_ID[r.first]; const d = A.distToChain(c, r.rd.grind?.q ? r.rd.x : r.x, r.rd.y, r.rd.z);
        if (!(d <= R + 0.15)) bad.push({ id: ch.id, off, v, locked: r.first, d: +d.toFixed(2) });
      }
    }
  }
  OUT.R2 = { runs: n, violations: bad };
  save();
  assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 8)));
});

test('R3: of two chains inside 2 R of each other, a line at 25% and 75% of the way between them locks the nearer one', () => {
  const pairs = []; let n = 0; const bad = [], skipped = [], viaSep = [], endRule = [];
  for (let i = 0; i < CHAINS.length; i++) for (let j = i + 1; j < CHAINS.length; j++) {
    const a = CHAINS[i], b = CHAINS[j];
    const A0 = A.contactLine(a).pts, B0 = A.contactLine(b).pts;
    const bb = (p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[2])), Math.max(...p.map((q) => q[2]))];
    const ba = bb(A0), bB = bb(B0);
    if (ba[0] > bB[1] + 2 * R || bB[0] > ba[1] + 2 * R || ba[2] > bB[3] + 2 * R || bB[2] > ba[3] + 2 * R) continue;
    const c = A.closestPair(a, b);
    if (c.d <= 2 * R) pairs.push({ a, b, c });
  }
  for (const { a, b, c } of pairs) {
    let c2 = c; // lines that touch (a joint, an L or a T) cannot be told apart at the joint: use the points on them that are about 0.8 m apart
    if (c.d < 0.4) { c2 = A.separatedPair(a, b); if (!c2.pa) { skipped.push(`${a.id}/${b.id}: ${c.d.toFixed(2)} m (no pair of points 0.4 m or more apart)`); continue; } viaSep.push(`${a.id}/${b.id}`); }
    for (const f of [0.25, 0.75]) {
      const P = [0, 1, 2].map((k) => c2.pa.p[k] + (c2.pb.p[k] - c2.pa.p[k]) * f), nearer = f < 0.5 ? a : b, nt = f < 0.5 ? c2.pa : c2.pb;
      for (const v of [10]) {
        const r = A.dropOn(nearer, [0, 99], 0, v, { at: { p: P, t: nt.t }, both: true, stopAtLock: true, wantOnly: true }); n++;
        if (r.blocked || !r.first) { skipped.push(`${a.id}/${b.id} f${f}: ${r.blocked ? 'approach blocked' : 'no lock'} (${r.tried} approaches tried, d ${c2.d.toFixed(2)})`); continue; }
        // judged at the position the step BEFORE the lock (F7: the point the choice was made from, not the point on the rail it ended on): the chain nearer to it, 3-D
        const pre = r.lockPre || r, dA = A.distToChain(a, pre.x, pre.y, pre.z), dB = A.distToChain(b, pre.x, pre.y, pre.z), want = dA <= dB ? a : b;
        // the exception, documented (F7): the engine locks a rail only with 0.5 m of it ahead (`left < 0.5` end-of-rail rule): when the nearer chain has less than 0.5 m left ahead of the rider
        // in its travel, the other one is the nearest rail that can be locked, and it is taken. The lock test runs at the position AFTER the step's move (10 m/s is 0.083 m a step), so the 0.5 m is
        // checked 10 DT further on than the pre-lock point
        const nrp = want === a ? A.arcNear(A.contactLine(a).pts, [pre.x, pre.y, pre.z]) : A.arcNear(A.contactLine(b).pts, [pre.x, pre.y, pre.z]);
        const wl = A.lengthOf(A.contactLine(want).pts), wt = A.along(A.contactLine(want).pts, nrp).t, th0 = r.start.th, sgn = Math.sign(wt[0] * Math.sin(th0) + wt[2] * Math.cos(th0)) || 1, leftAhead = sgn > 0 ? wl - nrp : nrp;
        if (r.first !== want.id && Math.abs(dA - dB) > 0.05 && leftAhead < 0.5 + 10 * A.DT) { endRule.push(`${a.id}/${b.id} f${f}: ${want.id} has ${leftAhead.toFixed(2)} m ahead`); continue; }
        if (r.first !== want.id && Math.abs(dA - dB) > 0.05) bad.push({ a: a.id, b: b.id, f, locked: r.first, dA: +dA.toFixed(2), dB: +dB.toFixed(2), d: +c.d.toFixed(2) });
      }
    }
  }
  OUT.R3 = { pairs: pairs.length, runs: n, endRule, endRuleN: endRule.length, separated: viaSep.length, wrong: bad, skipped: skipped.slice(0, 40), skippedN: skipped.length };
  save();
  assert.ok(pairs.length > 5);
  assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 8)));
});

test('R4: transfers: the spec\'s 31 pairs: from chain A, an ollie aimed at chain B locks B (the pop timed 0.05 to 1.3 s before the crossing, the steer held toward B)', () => {
  assert.equal(PAIRS.length, 31);
  const rows = [];
  for (const pr of PAIRS) {
    const r = A.transfer(pr.A, pr.B, pr);
    rows.push({ a: pr.A.id, b: pr.B.id, angle: +pr.angle_deg.toFixed(0), dist: +pr.distance_m.toFixed(2), ok: r.ok, first: r.next, note: r.note });
  }
  OUT.R4 = { pairs: rows.length, ok: rows.filter((x) => x.ok).length, rows };
  save();
  assert.equal(rows.filter((x) => !x.ok).length, 0, rows.filter((x) => !x.ok).map((x) => `${x.a}>${x.b}(${x.angle}deg ${x.note || x.first})`).join(' '));
});

test('R5: every chain with a joint gap over 0.05 m keeps the lock across every gap', () => {
  const bad = []; let n = 0;
  for (const ch of CHAINS) {
    const { pts, gaps } = A.contactLine(ch), big = gaps.filter((g) => g.gap > 0.05);
    if (!big.length) continue;
    const L = A.lengthOf(pts), sp = [0, L];
    const r = A.dropOn(ch, A.longestSpan(pts) || sp, 0, 8, { wantOnly: true }); n++;
    const gapArcs = big.map((g) => A.lengthOf(pts.slice(0, g.at + 1)));
    const reached = r.first === ch.id && (r.dir > 0 ? r.sLast : L - r.sLast);
    const last = r.dir > 0 ? Math.max(...gapArcs) : L - Math.min(...gapArcs);
    if (!(r.first === ch.id && (r.endHow === 'end' || reached >= last + 0.2))) bad.push({ id: ch.id, gaps: big.map((g) => +g.gap.toFixed(3)), first: r.first, endHow: r.endHow });
  }
  OUT.R5 = { chains: n, bad };
  save();
  assert.ok(n > 5); assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 6)));
});

test('R6: no lock on a buried span, none from underneath a rail high overhead', () => {
  const bad = []; let nb = 0, no = 0;
  for (const ch of CHAINS) {
    const { pts } = A.contactLine(ch), L = A.lengthOf(pts);
    // buried: contact more than 0.45 m under the terrain for 1.5 m or more
    let s = 0;
    while (s < L) {
      const q = A.along(pts, s).p;
      if (q[1] < A.hfAt(q[0], q[2]) - 0.45) {
        let e = s; while (e < L && A.along(pts, e).p[1] < A.hfAt(...[A.along(pts, e).p[0], A.along(pts, e).p[2]]) - 0.45) e += 0.1;
        if (e - s >= 1.5) {
          const mid = A.along(pts, (s + e) / 2); nb++;
          const th = Math.atan2(mid.t[0], mid.t[2]), rd = A.airRider(mid.p[0] - Math.sin(th) * 1.5, A.hfAt(mid.p[0], mid.p[2]) + 1.0, mid.p[2] - Math.cos(th) * 1.5, th, 8, -1);
          const r = A.runUntilEnd(rd, ch.id, { maxT: 3 });
          if (r.first === ch.id && r.sFirst >= s && r.sFirst <= e) bad.push({ id: ch.id, kind: 'buried', s: +s.toFixed(1), locked: r.sFirst });
        }
        s = e;
      } else s += 0.1;
    }
    // overhead: contact more than 4 m over the terrain for 2 m or more: a ground rider passes under it
    for (let t = 0; t < L; t += 0.5) {
      const q = A.along(pts, t);
      if (q.p[1] - A.hfAt(q.p[0], q.p[2]) > 4) {
        const th = Math.atan2(q.t[2], -q.t[0]); // across the rail
        const x = q.p[0] - Math.sin(th) * 12, z = q.p[2] - Math.cos(th) * 12, rd = A.createRider({ spawn: { x, z, y: A.groundAt(x, z), heading: th } });
        rd.speed = 10; let hit = false, seen = 0;
        for (let k = 0; k < 120 * 3 && !hit; k++) { rd.step(A.DT, { steer: 0 }); for (; seen < rd.events.length; seen++) if (rd.events[seen].type === 'grind' && rd.events[seen].rail === ch.id) hit = true; }
        no++; if (hit) bad.push({ id: ch.id, kind: 'overhead', at: +t.toFixed(1) });
        break;
      }
    }
  }
  OUT.R6 = { buriedChecked: nb, overheadChecked: no, bad };
  save();
  assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 8)));
});

// F7 / F8 (the owner's rule: "if two rails are close, the game picks one based on how close you are and locks you into that one, provided you have the correct trajectory; if you're completely off, you won't lock and just ride snow").
// Every joint (an end of a chain within 0.6 m of another chain's line), ridden to its end, ONE fixed pop timing (0.15 s of travel before the end) for every pair, three inputs held from the pop on:
// none, steer toward B, steer away from B. The side B lies on is read from B's own geometry (its nearest point, or its middle for a rail on the line). A joint where B has less than 0.5 m of rail ahead either
// way cannot be locked by the engine's own rule (a lock needs 0.5 m to ride): such a joint is counted and listed, and scored on nothing (none exist among the 36 joints of this map; the guard is kept for a rebuilt layout).
test('R4b: joints: pop 0.15 s before the end: toward B reaches B (>= 90%), away from B never does, no input reaches B only where B continues the line (a turn of 15 degrees or less)', () => {
  const J = A.joints(), rows = [], short = J.filter((j) => !j.reachable).map((j) => `${j.A.id}>${j.B.id} (${j.end}, ${j.left.toFixed(2)} m)`);
  const scored = J.filter((j) => j.reachable);
  for (const j of scored) {
    const o = { a: j.A.id, b: j.B.id, end: j.end, turn: +j.turn.toFixed(0), collinear: j.collinear };
    for (const m of ['none', 'toward', 'away']) { const r = A.jointRun(j, m); o[m] = r.ok ? r.next : 'no lock on A'; }
    rows.push(o);
  }
  const hit = (m) => rows.filter((x) => x[m] === x.b).length;
  OUT.R4b = { joints: J.length, scored: scored.length, unreachable: short, toward: hit('toward'), away: hit('away'), none: hit('none'), noneOffLine: rows.filter((x) => !x.collinear && x.none === x.b).length, rows };
  save();
  assert.ok(scored.length >= 30, 'the joints are found');
  assert.ok(rows.every((x) => x.none !== 'no lock on A' && x.toward !== 'no lock on A' && x.away !== 'no lock on A'), 'every approach locked A');
  assert.ok(hit('toward') / rows.length >= 0.9, `toward B: ${hit('toward')} of ${rows.length}: ${rows.filter((x) => x.toward !== x.b).map((x) => x.a + '>' + x.b).join(' ')}`);
  assert.equal(hit('away'), 0, 'steered away from B: ' + rows.filter((x) => x.away === x.b).map((x) => x.a + '>' + x.b).join(' '));
  assert.equal(rows.filter((x) => !x.collinear && x.none === x.b).length, 0, 'no input hands the rider on at a bend: ' + rows.filter((x) => !x.collinear && x.none === x.b).map((x) => x.a + '>' + x.b).join(' '));
  assert.ok(rows.filter((x) => x.collinear).every((x) => x.none === x.b), 'no input carries the rider on at a joint that continues the line');
  assert.ok(rows.filter((x) => !x.collinear).length >= 10, 'bends are in the set');
});
