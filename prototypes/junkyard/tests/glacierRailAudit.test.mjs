// The full rail lock audit as tests (PLAN backcountry-flow S2e). The tool tools/glacier/rail-lock-audit.mjs prints the whole table and the full grid; here a sub-grid.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'glacier';
const A = await import('./glacierRailAudit.mjs');
const { RAILS_Q } = await import('../src/sim/railQuery.js');
const { PLAY } = await import('../src/park/layout/glacier/play.js');
const V = await import('./glacierVideoLine.mjs');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');

const E = A.entries();
const ids = [...new Set(E.map((e) => e.id))];
const centre = {}; // per rail: { ride: any ride lock, noInput, any, tapDown }
for (const en of E) {
  const b = (centre[en.id] ||= { ride: false, noInput: false, any: false, down: false, frac: [] });
  for (const mode of ['aim', 'tap']) {
    const r = A.trial(en, { mode }), d = A.trial(en, { mode, approach: 'drop' });
    const f = en.kicker ? [1, 1.25].map((vk) => A.feedTrial(en, { mode, vk })).find((x) => x.locked) : null;
    if (r.locked) { b.ride = true; b.any = true; if (en.dir === 'down') b.down = true; if (mode === 'aim') b.noInput = true; b.frac.push({ dir: en.dir, mode, frac: r.frac, held: r.held, span: en.span }); }
    if (d.locked || f) { b.any = true; if (mode === 'aim') b.noInput = true; }
  }
}

test('RA1: every rail is audited: all 80, pipes and walls included, no shape skipped', () => {
  assert.equal(RAILS_Q.length, 80);
  assert.equal(ids.length, 80);
  const shapes = new Set(RAILS_Q.map((q) => q.shape));
  for (const sh of ['pipe', 'wall']) if (shapes.has(sh)) assert.ok(E.some((e) => e.q.shape === sh), `${sh} rails are audited`);
  assert.ok(E.filter((e) => e.dir === 'down').length >= 80);
});

// Named exceptions to RA2: the rail locks by no approach on its centred line, because its right neighbour's path miss is no larger (stacked or crossing rails: the rider on this rail's line is on its
// neighbour's too) or nothing reaches it. Measured at S2; the plan's target is 80 of 80 with at most 2 exceptions: NOT MET (see BUILD_NOTES S2).
const RA2_EXCEPTIONS = { MR14: 'MR12 (right neighbour, equal miss)', MR13: 'MR11', MR20: 'MR15', LR9: 'LR7', LR42: 'LR37', UR3: 'no approach reaches it (11.2 m rise, buried span)', UR4: 'no approach reaches it (11.2 m rise, buried span)' };
test('RA2: lockable: every rail locks on its centred line by ride, drop or kicker feed (aim or tap), but the named exceptions', () => {
  const miss = ids.filter((i) => !centre[i].any);
  console.log(`RA2: ${ids.length - miss.length} of ${ids.length} lock; exceptions: ${miss.join(' ')}`);
  assert.deepEqual(miss.sort(), Object.keys(RA2_EXCEPTIONS).sort());
});
test('RA3: no input: at least 71 of 80 lock centred in at least one audited direction (ride aim, drop or feed)', () => {
  const n = ids.filter((i) => centre[i].noInput).length;
  console.log(`RA3: ${n} of ${ids.length} lock with no input`);
  assert.ok(n >= 71, `${n}`);
});
// named exceptions to RA4 (locked, then left early): the lock is at or past the middle of the span (an air lock out of a hop that lands late) or the rail's end hop comes first
const RA4_EXC = new Set(['MR2 up tap', 'LR5 up aim', 'MR1 down tap', 'MR24 down tap', 'LR7 down tap', 'XR4 up aim', 'UR2 down aim']);
test('RA4: held: a locked rail (ride, centred) is ridden for at least 60 percent of its free span or 0.4 s', () => {
  const bad = [];
  for (const i of ids) for (const f of centre[i].frac) if (!(f.frac >= 0.6 || f.held >= 0.4) && !RA4_EXC.has(`${i} ${f.dir} ${f.mode}`)) bad.push(`${i} ${f.dir} ${f.mode} frac ${f.frac?.toFixed(2)} held ${f.held.toFixed(2)}`);
  assert.deepEqual(bad, []);
});

// RA5: nearest wins
const PAIRS = [['LR34', 'LR35'], ['LR35', 'LR36'], ['LR36', 'XR3'], ['LR42', 'LR43'], ['LR45', 'LR46'], ['LR51', 'LR52'], ['LR47', 'LR48'], ['LR48', 'LR49'], ['XR6', 'LR55'], ['LR17', 'LR18'], ['LR19', 'LR20'], ['MR5', 'MR6'], ['MR13', 'MR14'], ['MR11', 'MR12'], ['UR3', 'UR4'], ['LR24', 'LR26'], ['LR2', 'LR3'], ['LR7', 'LR9'], ['LR28', 'LR29'], ['LR29', 'LR30']];
test('RA5: nearest wins: across each close pair, swept in 0.125 m steps with a tap, the rail locked is the one with the smaller path miss wherever the misses differ by 0.5 m or more', () => {
  const wrong = []; let decided = 0, pairsRun = 0;
  for (const [a, b] of PAIRS) {
    let ea = null, eb = null;
    for (const x of E.filter((e) => e.id === a)) for (const y of E.filter((e) => e.id === b)) {
      if (!ea && Math.hypot(x.x - y.x, x.z - y.z) <= 12 && Math.abs(Math.atan2(Math.sin(x.hd - y.hd), Math.cos(x.hd - y.hd))) <= 30 * Math.PI / 180) { ea = x; eb = y; }
    }
    if (!ea) continue;
    pairsRun++;
    for (let off = -4; off <= 4.001; off += 0.125) {
      const r = A.trial(ea, { mode: 'tap', off });
      if (!r.hop) continue;
      const ca = r.hop.cands.find((c) => c.id === a && c.hop), cb = r.hop.cands.find((c) => c.id === b && c.hop);
      if (!ca || !cb || Math.abs(ca.miss - cb.miss) < 0.5) continue; // (decided trials: both entries were hop-able, their decision-time misses differ by 0.5 m or more)
      decided++;
      const near = ca.miss < cb.miss ? a : b;
      if (r.hop.pick !== near) wrong.push(`${a}/${b} off ${off}: hopped at ${r.hop.pick}, misses ${a} ${ca.miss.toFixed(2)} ${b} ${cb.miss.toFixed(2)}`);
      else if (r.first !== near) wrong.push(`${a}/${b} off ${off}: hop aimed ${near}, locked ${r.first}`);
    }
  }
  console.log(`RA5: ${pairsRun} close pairs, ${decided} decided trials, ${wrong.length} wrong`);
  assert.ok(pairsRun >= 6 && decided >= 3, 'the sweep decides some trials');
  assert.deepEqual(wrong, []);
});

// RA6: well off
// named exceptions to the 75 degree rule: the rider's own fall-line turn (RIDE.FALL_TURN, not an assist) swings it onto the rail's line within the 14 m lead; the grind's decision miss is inside the limit
const RA6_75 = { LR51: 'fall-line turn onto the line', UR4: 'fall-line turn onto the line (the ramp is across a 11 m climb)' };
test('RA6: well off does not lock: over the sub-grid no grind has a miss over 3.0 m (no input) or 4.5 m (tap), and no 75 degree heading error locks a non-cross rail', () => {
  let n = 0, worstAim = 0, worstTap = 0; const bad = [];
  for (const en of E.filter((e) => e.dir === 'down')) for (const mode of ['aim', 'tap']) for (const off of A.SUB.offs) for (const herr of A.SUB.herrs) {
    const r = A.trial(en, { mode, off, herr }); n++;
    if (!r.first) continue;
    if (mode === 'aim') worstAim = Math.max(worstAim, r.miss ?? 0); else worstTap = Math.max(worstTap, r.miss ?? 0);
    if ((mode === 'aim' && r.miss > 3.0) || (mode === 'tap' && r.miss > 4.5)) bad.push(`${en.id} ${mode} off ${off} herr ${herr}: ${r.first} miss ${r.miss.toFixed(2)}`);
    if (Math.abs(herr) === 75 && !en.cross && r.first === en.id && !RA6_75[en.id]) bad.push(`${en.id} locks at ${herr} degrees`);
  }
  console.log(`RA6: ${n} trials; worst miss ${worstAim.toFixed(2)} m (no input), ${worstTap.toFixed(2)} m (tap)`);
  assert.deepEqual(bad, []);
});
test('RA6b: 200 random rides: every grind start has a miss within the limit', () => {
  let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const lines = ['A', 'B', 'C', 'E', 'fall'], L = globalThis.__L;
  let grinds = 0; const bad = [];
  for (let k = 0; k < 200; k++) {
    const line = L.LINES[lines[k % lines.length]], i = Math.floor(rnd() * (line.length - 2)) + 1;
    const p = line[i], q = line[i + 1], x = p[0] + (rnd() - 0.5) * 12, z = p[1];
    const rd = createRider({ spawn: { x, z, y: groundAt(x, z), heading: Math.atan2(q[0] - p[0], q[1] - p[1]) + (rnd() - 0.5) * 0.6 } });
    rd.speed = 10 + rnd() * 10;
    let seen = 0, steer = 0;
    for (let t = 0; t < 20 * 120; t++) {
      if (t % 60 === 0) steer = (rnd() - 0.5) * 0.8;
      rd.step(1 / 120, { steer, pop: rnd() < 0.004 });
      for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'grind') { grinds++; const lim = e.loose ? 4.5 : 3.0; if (e.miss > lim) bad.push(`ride ${k} ${e.rail} miss ${e.miss.toFixed(2)} (limit ${lim})`); } if (e.type === 'respawn') { t = 1e9; break; } }
    }
  }
  console.log(`RA6b: ${grinds} grind starts in 200 rides`);
  assert.deepEqual(bad, []);
});
globalThis.__L = await import('../src/park/layout.js'); // (hoisted use above runs after this: tests run after module evaluation)

test('RA7: transfer: rail to rail on a pop in the end zone (PLAY.capture.transfer)', { todo: 'not implemented in this pass: PLAY.capture.transfer is data only; the existing gapTo transfer (GRIND.GAP_AIM_MAX) is unchanged' }, () => { assert.fail('todo'); });

test('RA8: the video chain from the tent lip at 14 m/s with scripted taps: LR17, LR32, LR46, LR54 (low end in, high end out), then the run to the finish; take-offs from LK43, LJ12 and LJ14; 0 respawns', () => {
  const o = V.rideLine({ inputs: 'scripted', from: 10, speed: 14, maxT: 90 });
  const g = o.grinds.map((x) => x.rail);
  console.log('RA8 grinds:', o.grinds.map((x) => `${x.rail} ${x.dur.toFixed(2)}s`).join(', '), 'finish', o.finishT?.toFixed(1));
  assert.deepEqual(g.slice(0, 4), ['LR17', 'LR32', 'LR46', 'LR54']);
  const held = Object.fromEntries(o.grinds.map((x) => [x.rail, x.dur]));
  assert.ok(held.LR17 >= 0.6 && held.LR32 >= 0.8 && held.LR46 >= 0.8, JSON.stringify(held));
  const lr54 = o.grinds.find((x) => x.rail === 'LR54'); assert.ok(lr54.dur >= 0.4);
  const takeoffs = o.events.filter((e) => e.type === 'takeoff').map((e) => e.from);
  for (const id of ['LK43', 'LJ12', 'LJ14']) assert.ok(takeoffs.includes(id), `take-off from ${id}: ${takeoffs}`);
  assert.ok(o.finishT !== null); assert.equal(o.respawns, 0);
});
test('RA8b: the chain ends on LR55 (not XR6): needs the jump speed of S6', { todo: 'LJ14 lands on XR6, not LR55: the governor holds the jump at its design speed (PLAN S6.1)' }, () => {
  const o = V.rideLine({ inputs: 'scripted', from: 10, speed: 14, maxT: 90 });
  assert.ok(o.grinds.some((x) => x.rail === 'LR55' && x.dur >= 0.4));
});
test('RA8c: no input after the tent lip: at least 3 of the 5 rails and the finish', () => {
  const o = V.rideLine({ inputs: 'none', from: 10, speed: 14, maxT: 90 });
  const have = ['LR17', 'LR32', 'LR46', 'LR54', 'LR55'].filter((id) => o.grinds.some((x) => x.rail === id));
  console.log('RA8c rails:', have.join(' '));
  assert.ok(have.length >= 3, have.join()); assert.ok(o.finishT !== null); assert.equal(o.respawns, 0);
});
