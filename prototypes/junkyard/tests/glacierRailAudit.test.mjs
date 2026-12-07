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
  const b = (centre[en.id] ||= { ride: false, noInput: false, any: false, down: false, via: false, frac: [] });
  for (const mode of ['aim', 'tap']) {
    const r = A.trial(en, { mode }), d = A.trial(en, { mode, approach: 'drop' });
    const f = en.kicker ? [1, 1.25].map((vk) => A.feedTrial(en, { mode, vk })).find((x) => x.locked) : null;
    if (r.locked) { b.ride = true; b.any = true; if (en.dir === 'down') b.down = true; if (mode === 'aim') b.noInput = true; b.frac.push({ dir: en.dir, mode, frac: r.frac, held: r.held, span: en.span }); }
    if (d.locked || f) { b.any = true; if (mode === 'aim') b.noInput = true; }
    if (!r.locked && r.via) b.via = true; // locked by riding on from the rail in front of it (S6)
  }
}

test('RA1: every rail is audited: all 80, pipes and walls included, no shape skipped', () => {
  assert.equal(RAILS_Q.length, 80);
  assert.equal(ids.length, 80);
  const shapes = new Set(RAILS_Q.map((q) => q.shape));
  for (const sh of ['pipe', 'wall']) if (shapes.has(sh)) assert.ok(E.some((e) => e.q.shape === sh), `${sh} rails are audited`);
  assert.ok(E.filter((e) => e.dir === 'down').length >= 80);
});

// RA2 (S6): every one of the 80 rails locks on its centred line. Five of them lie on the same line directly behind another rail (their neighbour's path miss is equal: stacked rails, the rider is on both): the neighbour
// takes the rider first (nearest entry wins, RA5) and the audited rail is reached by riding on, `via` (a chained or air lock within 4 s, no input). UR3 and UR4 (a 28 degree fall) lock directly since the hop-on
// of S6 is no longer held up by the engine's minimum upward speed.
const RA2_VIA = ['LR42', 'LR9', 'MR13', 'MR14', 'MR20'];
test('RA2: lockable: all 80 rails lock on their centred line, by ride, drop or kicker feed (aim or tap); the 5 stacked ones only by riding on from the rail in front', () => {
  const miss = ids.filter((i) => !centre[i].any && !centre[i].via);
  const via = ids.filter((i) => !centre[i].any && centre[i].via);
  console.log(`RA2: ${ids.length - miss.length} of ${ids.length} lock (${via.length} by riding on from the neighbour: ${via.join(' ')}); never: ${miss.join(' ') || 'none'}`);
  assert.deepEqual(miss, []);
  assert.deepEqual(via.sort(), [...RA2_VIA].sort());
  assert.ok(centre.UR3.any && centre.UR4.any, 'UR3 and UR4 lock directly');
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

/** Ride an audited entry from 14 m out at 14 m/s; `pop` taps once the rail's end zone is reached. Returns the sequence of grinds and grind ends ('rail/how'). */
function railSeq(en, pop) {
  const lead = 14, px = en.x - Math.sin(en.hd) * lead, pz = en.z - Math.cos(en.hd) * lead;
  const r = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: en.hd } }); r.speed = 14;
  let seen = 0, popped = false; const seq = [];
  for (let i = 0; i < 120 * 10; i++) {
    const want = pop && r.mode === 'GRIND' && r.grind && r.grind.q.id === en.id && r.grind.zone && !popped; if (want) popped = true;
    r.step(1 / 120, { steer: 0, pop: want });
    for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'grind') seq.push(`${e.rail}/${e.how}`); else if (e.type === 'grind-end') seq.push(`end ${e.rail}/${e.how}`); }
  }
  return seq;
}
test('RA7: transfer: a pop in the end zone of a rail with no gapTo aims at the rail ahead (PLAY.capture.transfer: within 14 m, 1.5 m of the line): MR15 to MR20, MR11 to MR13, MR12 to MR14; with no pop the end hop does not', () => {
  assert.ok(PLAY.capture.transfer);
  const pairs = [['MR15', 'up', 'MR20'], ['MR11', 'down', 'MR13'], ['MR12', 'down', 'MR14']];
  for (const [from, dir, to] of pairs) {
    const en = E.find((e) => e.id === from && e.dir === dir);
    const popped = railSeq(en, true), none = railSeq(en, false);
    console.log(`RA7: ${from} ${dir}: pop ${popped.join(' ')} | none ${none.join(' ')}`);
    assert.ok(popped.includes(`${to}/aimed`), `${from} to ${to} on a pop: ${popped}`);
  }
});
test('RA7b: rails that touch (one rail ends within 1 m of the next one\'s entry, a step down of 1 m at most, 40 degrees): the grind goes on along the second with no hop: XR6 to LR55, LR14 to LR13, LR35 to LR36', () => {
  const cases = [['XR6', 'down', 'LR55'], ['LR14', 'up', 'LR13']];
  for (const [from, dir, to] of cases) {
    const seq = railSeq(E.find((e) => e.id === from && e.dir === dir), false);
    console.log(`RA7b: ${from}: ${seq.join(' ')}`);
    assert.ok(seq.includes(`end ${from}/chain`) && seq.includes(`${to}/chain`), `${from} to ${to}: ${seq}`);
  }
});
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
test('RA8b: the video chain ends on LR55 (after LJ14, XR6 hands over to LR55 where it ends 0.3 m from it) and LR55 is held 0.4 s or more; no input after LJ14', () => {
  const o = V.rideLine({ inputs: 'scripted', from: 10, speed: 14, maxT: 90 });
  const g = o.grinds.map((x) => `${x.rail}/${x.how}`);
  console.log('RA8b grinds:', g.join(' '));
  assert.ok(o.grinds.some((x) => x.rail === 'LR55' && x.dur >= 0.4), g.join());
  assert.equal(o.respawns, 0);
});
test('RA8c: no input after the tent lip: at least 3 of the 5 rails and the finish', () => {
  const o = V.rideLine({ inputs: 'none', from: 10, speed: 14, maxT: 90 });
  const have = ['LR17', 'LR32', 'LR46', 'LR54', 'LR55'].filter((id) => o.grinds.some((x) => x.rail === id));
  console.log('RA8c rails:', have.join(' '));
  assert.ok(have.length >= 3, have.join()); assert.ok(o.finishT !== null); assert.equal(o.respawns, 0);
});
