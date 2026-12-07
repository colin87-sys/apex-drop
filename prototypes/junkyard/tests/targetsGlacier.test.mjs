// The target layer on Glacier park (JJ_MAP=glacier; fun-research/TARGET_LAYER_PLAN.md v2, sections 3.1 and 4.2): the
// ten token arcs, the seven named gaps, the hidden target and the thread-through line, against the real rider.
// Arcs are fitted to the SQUARE flight (the owner left Glacier's run lines as they are: an arc rewards lining up
// square); each is also proved by a steered ride that leaves its run line about 130 m above the jump.
process.env.JJ_MAP = 'glacier';
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const T = await import('./targets.mjs');
const { ARCS, TARGET_GAPS, HIDDEN, THREAD_LINES, DIAMOND_RUNS } = await import('../src/park/targets/index.js');
const { DIAMOND_RUNS: RUNS } = await import('../src/park/diamonds.js');
const { OBJECTS, OBJ, goldDots } = await import('../src/park/objects.js');
const { GAPS, LINES, KICKERS } = await import('../src/park/layout.js');
const { GAP_GUIDES, ARC_COUNT } = await import('../src/park/targets/guides.js');
const { createObjectSense } = await import('../src/sim/objects.js');
const { createTargetSense, lineSteps, FOUND } = await import('../src/sim/targets.js');
const { createScore } = await import('../src/sim/score.js');
const { createRider, reachHit } = await import('../src/sim/rider.js');
const { createAutopilot } = await import('../src/sim/autopilot.js');
const { snowAt, groundAt } = await import('../src/park/terrain.js');
const { OBJECTS: OCFG } = await import('../src/config.js');
const { targetsOf, writeSave, loadSave } = await import('../src/ui/shell.js');

const { TARGETS, KICKER, flySquare, collects, frameOf, spacingFor, steerTo, lineStart, toLine, seenFrom } = T;
const A = TARGETS.ARC;
const POPS = ['none', 'plain', 'gold'];
// the square flights every arc and gap is read from: [name, options]
const APPROACHES = [['centre', {}], ['1 m left', { off: -1 }], ['1 m right', { off: 1 }], ['run-in 20 m', { dist: 20 }], ['run-in 50 m', { dist: 50 }]];
const FLIGHTS = new Map();
const flight = (via, pop, opt = {}) => {
  const key = `${via}|${pop}|${JSON.stringify(opt)}`;
  if (!FLIGHTS.has(key)) FLIGHTS.set(key, flySquare(KICKER[via], { pop, ...opt }));
  return FLIGHTS.get(key);
};
const ok = (f, pop) => f.took && f.land && (pop !== 'gold' || f.took.perfect);
// approaches that are not square ones: another kicker stands in the run-in (the rider takes it first)
const NOT_SQUARE = {
  'MJ16|run-in 50 m': 'MJ15 stands in MJ16\'s run-in about 40 m back',
  'MK7|1 m left': 'MK6 stands beside MK7\'s run-in (plan 3.1: "MK7 from 1 m left of centre gave no flight")',
  'MK7|run-in 50 m': 'MK6 stands in MK7\'s run-in',
};

test('targets (Glacier) 14: the map filter: no Yard diamond frame on Glacier, and the token arcs are its world objects', () => {
  assert.deepEqual(DIAMOND_RUNS, []);
  assert.deepEqual(RUNS, []);
  assert.equal(OBJECTS, ARCS);
  assert.equal(ARCS.length, 10);
  assert.equal(ARC_COUNT, 10);
  assert.ok(ARCS.every((o) => o.verb === 'scrap' && KICKER[o.via] && o.pts.length === A.N), 'arcs of 5 on kickers of this map');
  assert.equal(GAPS, TARGET_GAPS);
});

test('targets (Glacier) 1: one trail per jump (no two arcs share a kicker; no guide dashes on a jump with an arc; one guide a kicker)', () => {
  const via = ARCS.map((o) => o.via);
  assert.equal(new Set(via).size, via.length);
  for (const g of GAP_GUIDES) if (g.dashes) assert.ok(!via.includes(g.from), `${g.id}: dashes on ${g.from}, which has an arc`);
  const dashed = GAP_GUIDES.filter((g) => g.dashes).map((g) => g.from);
  assert.equal(new Set(dashed).size, dashed.length);
  for (const g of TARGET_GAPS) assert.ok(!via.includes(g.from), `${g.id}: a gap on ${g.from}, which has an arc`);
  // every gap here has a guide and a mark
  assert.deepEqual(GAP_GUIDES.map((g) => g.id), TARGET_GAPS.map((g) => g.id));
});

test('targets (Glacier) 3: every arc\'s square flight collects 5 of 5 from five approaches; tokens 3.5 m or more up, spaced by the rule, inside 15 to 80% of the flight', () => {
  for (const o of ARCS) {
    const pop = o.tier === 'gold' ? 'gold' : 'none', k = KICKER[o.via];
    for (const [name, opt] of APPROACHES) {
      const f = flight(o.via, pop, opt);
      if (NOT_SQUARE[`${o.via}|${name}`]) { assert.ok(!f.took && f.other, `${o.id}: ${name} is square now: take it off NOT_SQUARE`); continue; }
      assert.ok(ok(f, pop), `${o.id}: no ${pop} flight from ${name}`);
      assert.equal(collects(f.s, o.pts), A.N, `${o.id}: ${name} collects ${collects(f.s, o.pts)} of ${A.N}`);
    }
    const f = flight(o.via, pop), fr = frameOf(k), len = fr.along(f.land.x, f.land.z);
    for (const [x, z, h] of o.pts) {
      assert.ok(h >= A.H_MIN && h <= A.H_MAX, `${o.id}: a token ${h} m over the snow`);
      const u = fr.along(x, z) / len;
      assert.ok(u >= A.FRAC[0] - 0.01 && u <= A.FRAC[1] + 0.01, `${o.id}: a token at ${(u * 100).toFixed(0)}% of the flight`);
    }
    const sp = spacingFor(len);
    for (let i = 1; i < o.pts.length; i++) {
      const [ax, az] = o.pts[i - 1], [bx, bz] = o.pts[i], d = Math.abs(fr.along(bx, bz) - fr.along(ax, az));
      assert.ok(Math.abs(d - sp) <= 0.15, `${o.id}: tokens ${d.toFixed(2)} m apart along the flight, want ${sp}`);
    }
  }
});

test('targets (Glacier) 3: a PERFECT POP arc is missed completely by the no-pop and plain-pop square flights; a ride arc is the no-pop flight', () => {
  const golds = ARCS.filter((o) => o.tier === 'gold');
  assert.deepEqual(golds.map((o) => o.via), ['MK1', 'MJ18', 'LJ4']);
  for (const o of golds) for (const pop of ['none', 'plain']) {
    const f = flight(o.via, pop);
    assert.ok(ok(f, pop), `${o.id}: ${pop} flight`);
    assert.equal(collects(f.s, o.pts), 0, `${o.id}: the ${pop} flight collects ${collects(f.s, o.pts)}`);
  }
});

test('targets (Glacier) 4: not spammed: two arcs on one line are 250 m apart along it (or a kicker between), and one PERFECT POP arc a line at most', () => {
  const byLine = {};
  for (const o of ARCS) for (const l of o.lines) (byLine[l] ||= []).push(o);
  for (const [l, list] of Object.entries(byLine)) {
    assert.ok(list.length >= 1 && list.length <= 4, `${l}: ${list.length} arcs`);
    assert.ok(list.filter((o) => o.tier === 'gold').length <= 1, `${l}: two PERFECT POP arcs`);
    const at = list.map((o) => ({ o, ...T.toLine(LINES[l], KICKER[o.via].c[0], KICKER[o.via].c[1]) })).sort((a, b) => a.s - b.s);
    for (let i = 1; i < at.length; i++) {
      const gap = at[i].s - at[i - 1].s;
      const between = KICKERS.some((k) => { if (k.id === at[i].o.via || k.id === at[i - 1].o.via) return false; const q = T.toLine(LINES[l], k.c[0], k.c[1]); return q.d < 10 && q.s > at[i - 1].s && q.s < at[i].s; });
      assert.ok(gap >= A.LINE_APART || between, `${l}: ${at[i - 1].o.id} and ${at[i].o.id} ${gap.toFixed(0)} m apart with no kicker between`);
    }
    // every arc's kicker is on its line (the run line passes within 15 m of the lip)
    for (const q of at) assert.ok(q.d <= 15, `${q.o.id}: line ${l} passes ${q.d.toFixed(1)} m from ${q.o.via}`);
  }
  assert.deepEqual(Object.keys(byLine).sort(), ['A', 'B', 'C', 'E', 'fall', 'sbx']);
});

// plan 3.1 check 3: a steered ride that leaves the run line about 130 m above the jump and lines up square. MJ19 is
// met across the hill (81 degrees off the fall line): from line fall the line-up starts 50 m back on its axis.
const STEERED = [['GL-A1', 'E'], ['GL-A2', 'E'], ['GL-A3', 'E'], ['GL-A4', 'A'], ['GL-A5', 'A'], ['GL-A6', 'B'], ['GL-A6', 'sbx'], ['GL-A7', 'B'], ['GL-A7', 'sbx'],
  ['GL-A8', 'C'], ['GL-A8', 'fall', 50], ['GL-A9', 'C'], ['GL-A10', 'fall']];
test('targets (Glacier) 5: a steered ride leaving each arc\'s run line 130 m above the jump collects 5 of 5 with no respawn', () => {
  for (const [id, line, back = 35] of STEERED) {
    const o = ARCS.find((q) => q.id === id), k = KICKER[o.via];
    const r = steerTo(k, { from: lineStart(k, line), back, pop: o.tier === 'gold' ? 'gold' : 'none', maxT: 40 });
    assert.equal(r.respawns, 0, `${id} from ${line}: respawn`);
    assert.ok(r.took && r.land, `${id} from ${line}: no flight`);
    if (o.tier === 'gold') assert.ok(r.took.perfect, `${id} from ${line}: not PERFECT`);
    assert.equal(collects(r.s, o.pts), A.N, `${id} from ${line}: ${collects(r.s, o.pts)} of 5`);
  }
});

test('targets (Glacier) 7: seen in time: from 2 s before the lip, eye 2 m up, the first token and each gap\'s flag clear the ground', () => {
  for (const o of ARCS) {
    const f = flight(o.via, o.tier === 'gold' ? 'gold' : 'none'), [x, z, h] = o.pts[0];
    const s = seenFrom(KICKER[o.via], f.took.v, [x, snowAt(x, z) + h + 0.9, z]);
    assert.ok(s.seen, `${o.id}: hidden behind the ground at ${s.at && s.at.map((v) => v.toFixed(0))}`);
  }
  for (const g of GAP_GUIDES) {
    const k = KICKER[g.from], f = flight(g.from, 'none');
    const s = seenFrom(k, f.took.v, [k.c[0], groundAt(k.c[0], k.c[1]) + TARGETS.GAP_GUIDE.FLAG_H, k.c[1]]);
    assert.ok(s.seen, `${g.id}: its flag hidden`);
  }
});

test('targets (Glacier) 8: each gap is cleared by the flight it names from five square approaches, and never by a lower one', () => {
  for (const g of TARGET_GAPS) {
    const need = POPS.indexOf(g.needs);
    assert.ok(need >= 0, `${g.id}: needs`);
    for (const [name, opt] of APPROACHES) {
      for (let p = 0; p < POPS.length; p++) {
        const f = flight(g.from, POPS[p], opt);
        if (NOT_SQUARE[`${g.from}|${name}`]) { assert.ok(!f.took && f.other, `${g.id}: ${name} is square now: take it off NOT_SQUARE`); continue; }
        assert.ok(ok(f, POPS[p]), `${g.id}: no ${POPS[p]} flight from ${name}`);
        const hit = f.land.surface === 'snow' && reachHit(g, f.land.x, f.land.z), along = frameOf(KICKER[g.from]).along(f.land.x, f.land.z);
        if (p >= need) assert.ok(hit, `${g.id}: the ${POPS[p]} flight from ${name} lands ${along.toFixed(1)} m, wants ${g.reach}`);
        else assert.ok(!hit, `${g.id}: the lower ${POPS[p]} flight from ${name} lands ${along.toFixed(1)} m, over ${g.reach}`);
        // and the rider itself scores it (rider.js's gap loop, the reach form), once, only then
        assert.deepEqual(f.gaps.filter((id) => id === g.id), hit ? [g.id] : [], `${g.id}: the ${POPS[p]} flight from ${name} scored ${f.gaps.join(' ') || 'nothing'}`);
      }
    }
    // the mark is the named flight's landing (within 3 m)
    const f = flight(g.from, g.needs);
    assert.ok(Math.hypot(f.land.x - g.mark[0], f.land.z - g.mark[1]) <= 3, `${g.id}: mark ${g.mark} against the landing ${f.land.x.toFixed(1)}, ${f.land.z.toFixed(1)}`);
  }
});

test('targets (Glacier) 9: the hidden target is off every run line, reached by a steered ride, and pays 2000 once then 200, saved', () => {
  assert.equal(HIDDEN.length, 1);
  const h = HIDDEN[0];
  for (const [l, pts] of Object.entries(LINES)) if (pts.length) assert.ok(toLine(pts, h.at[0], h.at[1]).d >= TARGETS.HIDDEN.OFF_ROUTE, `${h.id}: ${toLine(pts, h.at[0], h.at[1]).d.toFixed(1)} m from line ${l}`);
  // steered from LK10's landing on line A (plan 3.1: 5.6 s)
  const lk10 = KICKER.LK10, fr = frameOf(lk10), sx = lk10.c[0] + fr.sx * 22, sz = lk10.c[1] + fr.sz * 22;
  const r = createRider({ spawn: { x: sx, z: sz, y: groundAt(sx, sz), heading: fr.r } });
  r.speed = 15;
  const ev = [], sense = createTargetSense((e) => ev.push(e), { found: new Set() });
  let t = 0;
  for (; t < 60 && !ev.some((e) => e.type === 'hidden'); t += 1 / 120) {
    const want = Math.atan2(h.at[0] - r.x, h.at[1] - r.z);
    let d = want - r.heading; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const ox = r.x, oy = r.y, oz = r.z;
    r.step(1 / 120, { steer: Math.max(-1, Math.min(1, d * 2.5)) });
    sense.step(r, ox, oy, oz);
    assert.equal(r.stats.respawns, 0, 'respawn on the way');
  }
  const found = ev.find((e) => e.type === 'hidden');
  assert.ok(found && found.id === h.id && found.first, `not found in ${t.toFixed(1)} s`);
  assert.ok(t >= 4 && t <= 60, `${t.toFixed(1)} s`);
  // pays FIRST once, AGAIN after; the flag survives a save and a load
  const sc = createScore(), rr = createRider();
  sc.event({ type: 'hidden', id: h.id, name: h.name, first: true }, rr);
  sc.event({ type: 'hidden', id: h.id, name: h.name, first: false }, rr);
  assert.deepEqual(sc.out.filter((e) => e.type === 'entry').map((e) => e.pts), [TARGETS.HIDDEN.FIRST, TARGETS.HIDDEN.AGAIN]);
  const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const save = loadSave(storage);
  targetsOf(save, 'glacier').found[h.id] = true;
  writeSave(save, storage);
  assert.equal(targetsOf(loadSave(storage), 'glacier').found[h.id], true);
  assert.equal(targetsOf(loadSave(storage), 'junkyard').found[h.id], undefined, 'kept per map');
});

test('targets (Glacier) 9: a hidden target is found once a run, and FIRST only the first time ever (FOUND)', () => {
  const h = HIDDEN[0], ev = [], found = new Set();
  const sense = createTargetSense((e) => ev.push(e), { found });
  const r = { x: h.at[0] + 10, y: snowAt(h.at[0], h.at[1]), z: h.at[1], run: {}, stats: { respawns: 0 } };
  const visit = () => { r.x = h.at[0] + 10; sense.step(r, r.x, r.y, r.z); r.x = h.at[0] + 1; sense.step(r, r.x, r.y, r.z); };
  visit(); visit();
  assert.deepEqual(ev.map((e) => [e.type, e.first]), [['hidden', true]]);
  r.run = {}; // a new run
  visit();
  assert.deepEqual(ev.map((e) => [e.type, e.first]), [['hidden', true], ['hidden', false]]);
  // 3 m or more above it (an air over it) does not count
  r.run = {}; r.y += TARGETS.HIDDEN.DY + 0.5; visit();
  assert.equal(ev.length, 2);
  assert.ok(FOUND instanceof Set);
});

test('targets (Glacier) 10: CROSS CLEAN: the boardercross autopilot threads the 14 gates in order and is paid once; a skipped gate is not paid; a respawn starts it again', () => {
  const line = THREAD_LINES[0], steps = lineSteps(line);
  assert.equal(line.id, 'GL-L1');
  assert.equal(steps.length, 14);
  const r = createRider(), ap = createAutopilot({ line: 'sbx' }), ev = [];
  const sense = createTargetSense((e) => ev.push(e), { hidden: [], lines: [line], found: new Set() });
  // the sbx ride starts at the boardercross start (the game's second start)
  const s0 = LINES.sbx[0];
  r.respawn('restart', { x: s0[0], z: s0[1], heading: Math.atan2(LINES.sbx[3][0] - s0[0], LINES.sbx[3][1] - s0[1]) });
  sense.step(r, r.x, r.y, r.z);
  for (let t = 0; t < 200 && !ev.some((e) => e.type === 'line-run'); t += 1 / 120) {
    const ox = r.x, oy = r.y, oz = r.z;
    r.step(1 / 120, ap.input(r));
    sense.step(r, ox, oy, oz);
  }
  const steps2 = ev.filter((e) => e.type === 'line-step').map((e) => e.n);
  const run = ev.filter((e) => e.type === 'line-run');
  assert.equal(run.length, 1, `steps ${steps2.join(' ')}; resets ${ev.filter((e) => e.type === 'line-reset').length}`);
  assert.deepEqual(steps2.slice(-14), Array.from({ length: 14 }, (_, i) => i + 1));
  // scored: 150 + 50 a gate in a row, then the line
  const sc = createScore(), rr = createRider();
  for (const e of ev) sc.event(e, rr);
  const pts = sc.out.filter((e) => e.type === 'entry');
  assert.equal(pts.find((e) => e.name === 'CROSS CLEAN').pts, TARGETS.LINE.CLEAN + TARGETS.LINE.PER_STEP * 14);
  // a skipped step: gate 2 never crossed, so gate 3 starts the line again and nothing is paid
  const ev2 = [], s2 = createTargetSense((e) => ev2.push(e), { hidden: [], lines: [line], found: new Set() });
  const fake = { x: 0, y: 0, z: 0, run: {}, stats: { respawns: 0 } };
  const cross = (i) => { const [[ax, az], [bx, bz]] = steps[i].gate, mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = -(bz - az), nz = bx - ax, L = Math.hypot(nx, nz);
    fake.x = mx - (nx / L) * 0.5; fake.z = mz - (nz / L) * 0.5; fake.y = snowAt(fake.x, fake.z); const ox = fake.x, oz = fake.z;
    fake.x = mx + (nx / L) * 0.5; fake.z = mz + (nz / L) * 0.5; fake.y = snowAt(fake.x, fake.z); s2.step(fake, ox, fake.y, oz); };
  s2.step(fake, 0, 0, 0);
  for (const i of [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) cross(i);
  assert.equal(ev2.filter((e) => e.type === 'line-run').length, 0);
  // a respawn mid-line starts it again
  const ev3 = [], s3 = createTargetSense((e) => ev3.push(e), { hidden: [], lines: [line], found: new Set() });
  const f3 = { x: 0, y: 0, z: 0, run: {}, stats: { respawns: 0 } };
  s3.step(f3, 0, 0, 0);
  const crossOn = (s, f, i) => { const [[ax, az], [bx, bz]] = steps[i].gate, mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = -(bz - az), nz = bx - ax, L = Math.hypot(nx, nz);
    const ox = mx - (nx / L) * 0.5, oz = mz - (nz / L) * 0.5; f.x = mx + (nx / L) * 0.5; f.z = mz + (nz / L) * 0.5; f.y = snowAt(f.x, f.z); s.step(f, ox, f.y, oz); };
  for (let i = 0; i < 5; i++) crossOn(s3, f3, i);
  f3.stats.respawns = 1;
  for (let i = 5; i < 14; i++) crossOn(s3, f3, i);
  assert.ok(ev3.some((e) => e.type === 'line-reset'));
  assert.equal(ev3.filter((e) => e.type === 'line-run').length, 0);
});

test('targets (Glacier) 11: a PERFECT POP arc\'s tokens carry gold and its name, the whole arc fills the meter once, and an arc comes back next run', () => {
  const o = ARCS.find((q) => q.tier === 'gold');
  const meter = [], events = [];
  const r = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 12, speed: 12, speedNow: 12, mode: 'AIR', events, stats: { bonks: 0, gaps: 0, respawns: 0 }, hoop: null, run: {} };
  const sense = createObjectSense((e) => events.push(e), (v) => meter.push(v));
  const flyThrough = () => {
    const pts = o.pts.map(([x, z, h]) => [x, snowAt(x, z) + h - OBJ.SCRAP_CENTRE, z]);
    [r.x, r.y, r.z] = [pts[0][0], pts[0][1], pts[0][2] - 3];
    for (const [x, y, z] of pts) { const ox = r.x, oy = r.y, oz = r.z; r.x = x; r.y = y; r.z = z; sense.step(r, ox, oy, oz, events.length); }
  };
  flyThrough();
  const got = events.filter((e) => e.type === 'scrap' && e.id === o.id);
  assert.equal(got.length, 5);
  assert.ok(got.every((e) => e.gold === true && e.name === o.name));
  assert.deepEqual(meter, [OCFG.GOLD.METER]);
  // once a run: flown again, nothing; back up the hill (a respawn or a lift), it pays again
  flyThrough();
  assert.equal(events.filter((e) => e.type === 'scrap').length, 5);
  r.z = -1000; sense.step(r, r.x, r.y, r.z, events.length);
  flyThrough();
  assert.equal(events.filter((e) => e.type === 'scrap').length, 10);
  // scored as a GOLD LINE (x GOLD.MUL), and the score says the arc is done (the save keeps it for ARCS n/N)
  const sc = createScore(), rr = createRider();
  for (const e of got) sc.event(e, rr);
  assert.ok(sc.out.some((e) => e.type === 'gold'));
  assert.deepEqual(sc.out.filter((e) => e.type === 'arc'), [{ type: 'arc', id: o.id }]);
  assert.equal(sc.finishCard().arcs, 1);
});

test('targets (Glacier): the gold dots of each PERFECT POP arc lie on its PERFECT POP flight (1 m), read along the kicker\'s heading', () => {
  for (const o of ARCS.filter((q) => q.tier === 'gold')) {
    const f = flight(o.via, 'gold'), dots = goldDots(o);
    assert.equal(dots.length, 6);
    for (const [x, y, z] of dots) {
      let d = Infinity;
      for (const p of f.s) d = Math.min(d, Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z));
      assert.ok(d <= 1, `${o.id}: a dot ${d.toFixed(2)} m off the flight`);
    }
  }
});
