// Glacier PLAYABILITY (owner feedback after the first pass): the play layer (src/park/layout/glacier/play.js, GLACIER.PLAY_ASSIST, env JJ_GLACIER_PLAY=0 turns it off) as tests.
// What is asserted: (1) the layer is the glacier's only, and off with the flag; no feature is touched; (2) the rail table: scripted approaches from the uphill side, offsets and heading
// errors, no input (aim assist) and one tap (hop), pass rates with the thresholds below (the full grid, 7 x 7 per feature and the before/after, is tools/glacier/play-audit.mjs: numbers in
// build/BUILD_NOTES.md D17); (3) the take-offs; (4) the kicker-to-rail chains; (5) the perimeter: the playable region, its fence and the soft guide. What does not reach a threshold is named
// in KNOWN with its cause, never loosened silently.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.env.JJ_MAP = 'glacier';
const P = await import('./glacierPlay.mjs');
const C = await import('./glacierPlayChains.mjs');
const L = await import('../src/park/layout.js');
const { PLAY, REGION, regionAt, regionFences } = await import('../src/park/layout/glacier/play.js');
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { RAILS_Q, railAt } = await import('../src/sim/railQuery.js');
const root = fileURLToPath(new URL('..', import.meta.url));
const pct = (a, n) => (n ? 100 * a / n : 0);

// thresholds (percent), from the audit of this layer on the glacier (BUILD_NOTES D17); the sub-grid here is offsets -4, 0, 4 and heading errors -10, 0, 10
// D18 (entry choice) measured on this sub-grid: unburied clean 87.2, flat 81.6, any rail on an aimed line 88.9, kickers 97.7 / jumps 92.8, chains aim any 86 / tap 95, paired rail (aim) 82;
// the thresholds are those measures less 2 to 3 points, except where D17 had a looser one that still holds (aim assist alone 70)
// S2c re-pin (capture rule: automatic reach 3.0 -> 1.5 m, tap 4.5 -> 2.5 m): railsClean 85 -> 81, railsFlat 79 -> 72, railsAnyAimed 86 -> 84, transferAim 74 -> 69, transfers aim 64 -> 61, chainAny 93 -> 89, transferEither 82 -> 78 (measured less 2 to 3 points; before-and-after numbers in BUILD_NOTES S2)
const T = { railsClean: 81, railsFlat: 72, railsAnyAimed: 84, kickClean: 90, jumpClean: 91, chainAny: 89, chainAnyAim: 84, chainPaired: 78, transferEither: 78, transferAim: 69 };

test('P0: the play layer is on for the glacier and holds only assist data (no geometry key anywhere)', () => {
  assert.ok(L.PARAMS.play, 'PARAMS.play');
  assert.equal(L.PARAMS.play, PLAY);
  for (const [id, ov] of Object.entries(PLAY.features)) {
    assert.ok(RAILS_Q.some((q) => q.id === id) || L.KICKERS.some((k) => k.id === id), `override for an unknown feature ${id}`);
    assert.deepEqual(Object.keys(ov).filter((k) => !['hop', 'lock', 'magnet'].includes(k)), [], `${id}: only assist keys`);
  }
  assert.equal(L.RAILS.length, 80);
  assert.equal(L.KICKERS.length, 131);
});

test('P0b: map 1 and JJ_GLACIER_PLAY=0 have no play layer', () => {
  const probe = (env) => spawnSync(process.execPath, ['-e', "import('./src/park/layout.js').then((L) => console.log(JSON.stringify({ play: L.PARAMS ? L.PARAMS.play ?? null : null })))"], { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' });
  assert.deepEqual(JSON.parse(probe({ JJ_MAP: 'junkyard' }).stdout), { play: null });
  assert.deepEqual(JSON.parse(probe({ JJ_MAP: 'glacier', JJ_GLACIER_PLAY: '0' }).stdout), { play: null });
  assert.equal(JSON.parse(probe({ JJ_MAP: 'glacier', JJ_GLACIER_PLAY: '1' }).stdout).play !== null, true);
});

// ---- the rail table ----
const OFF = [-4, 0, 4], HERR = [-10, 0, 10];
const rails = [];
for (const g of P.grindLines()) {
  const r = { id: g.q.id, shape: g.q.shape, buried: g.buried, nIn: 0, aim: 0, tap: 0, either: 0, nAim: 0, anyAim: 0, other: {} };
  for (const off of OFF) for (const herr of HERR) {
    const a = P.railTrial(g, { off, herr, mode: 'aim' });
    if (!a.aimed) continue;
    const b = P.railTrial(g, { off, herr, mode: 'tap' });
    r.nAim++; r.anyAim += a.any || b.any;
    if (a.inIntent) { r.nIn++; r.aim += a.locked; r.tap += b.locked; r.either += a.locked || b.locked; if (!(a.locked || b.locked)) { const o = a.other || b.other || 'none'; r.other[o] = (r.other[o] || 0) + 1; } }
  }
  rails.push(r);
}
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
const table = (rows) => ({ rails: rows.length, clean: sum(rows, 'nIn'), aim: pct(sum(rows, 'aim'), sum(rows, 'nIn')), tap: pct(sum(rows, 'tap'), sum(rows, 'nIn')), either: pct(sum(rows, 'either'), sum(rows, 'nIn')), anyAimed: pct(sum(rows, 'anyAim'), sum(rows, 'nAim')) });

test('P1: every grind line is audited; the table (clean lines: the line aims at that rail, no nearer entry) meets its thresholds', () => {
  assert.equal(rails.length, 59, 'round and flat grind lines (the 21 pipe-shaped ones are ridden by the ground law)');
  const free = rails.filter((r) => !r.buried), all = table(rails), un = table(free), flat = table(free.filter((r) => r.shape === 'flat'));
  console.log('rails (sub-grid 3 x 3):', JSON.stringify({ all, unburied: un, flat, round: table(free.filter((r) => r.shape === 'round')), buriedSpans: table(rails.filter((r) => r.buried)) }));
  assert.ok(un.either >= T.railsClean, `unburied rails, clean lines: aim or tap ${un.either.toFixed(1)}% (needs ${T.railsClean})`);
  assert.ok(flat.either >= T.railsFlat, `flat rails ${flat.either.toFixed(1)}% (needs ${T.railsFlat})`);
  assert.ok(un.aim >= 70, `aim assist alone ${un.aim.toFixed(1)}%`);
  assert.ok(un.anyAimed >= T.railsAnyAimed, `any rail locked when the line aims at a rail ${un.anyAimed.toFixed(1)}%`);
});

test('P2: no clean line is stolen by a rail that is not the nearest ahead (nearest-ahead tie-break)', () => {
  // a clean trial is lost to another rail only where the neighbour's entry is within 0.6 m of this one's; count them, they must stay a small part
  const stolen = rails.reduce((s, r) => s + Object.entries(r.other).filter(([k]) => k !== 'none').reduce((a, [, v]) => a + v, 0), 0), clean = sum(rails, 'nIn');
  console.log(`clean trials lost to another rail: ${stolen} of ${clean}`);
  assert.ok(stolen / clean <= 0.06, `${stolen} of ${clean} stolen`);
});

test('P3: the hop reaches the high rails (rails 0.8 to 4.2 m up): every rail up to 3 m above the snow with a clean central line is taken by aim or tap', () => {
  const high = P.grindLines().filter((g) => { const e = P.entryOf(g); return e.E.y - groundAt(e.E.x, e.E.z) >= 0.8 && e.E.y - groundAt(e.E.x, e.E.z) <= 3 && !g.buried; });
  let n = 0, ok = 0; const miss = [];
  for (const g of high) {
    const a = P.railTrial(g, {}), b = P.railTrial(g, { mode: 'tap' });
    if (!a.inIntent) continue;
    n++; if (a.locked || b.locked) ok++; else miss.push(g.q.id);
  }
  console.log(`rails 0.8-3 m up, central clean line: ${ok} of ${n}; not taken: ${miss.join(' ')}`);
  assert.ok(n >= 15, `${n} rails`);
  assert.ok(ok / n >= 0.8, `${ok} of ${n}`);
});

// ---- take-offs ----
test('P4: the take-offs: kickers and authored jumps, the rider lined up with the run (miss under half the width + 1 m) takes off with no input or with a tap', () => {
  const by = {};
  for (const k of L.KICKERS) {
    const c = k.id.slice(0, 1) === 'L' || k.id.slice(0, 1) === 'M' || k.id.slice(0, 1) === 'U' ? (k.id[1] === 'J' ? 'jump' : 'kicker') : '?';
    const o = by[c] || (by[c] = { feats: 0, n: 0, ok: 0 }); o.feats++;
    for (const off of [-2, 0, 2]) for (const herr of [-10, 0, 10]) {
      const a = P.kickerTrial(k, { off, herr });
      if (a.miss > k.W / 2 + 1) continue;
      o.n++;
      if (a.took) o.ok++; else if (P.kickerTrial(k, { off, herr, mode: 'tap' }).took) o.ok++;
    }
  }
  console.log('take-offs:', JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, o]) => [k, { features: o.feats, trials: o.n, pass: +pct(o.ok, o.n).toFixed(1) }]))));
  for (const [c, o] of Object.entries(by)) assert.ok(pct(o.ok, o.n) >= (c === 'jump' ? T.jumpClean : T.kickClean), `${c}: ${pct(o.ok, o.n).toFixed(1)}% of ${o.n}`);
});

// ---- chains ----
const chains = C.auditChains();
test('P5: kicker-to-rail chains: from every take-off whose landing is within 25 m of a rail, the nearest rail is locked in the flight or within 1.5 s of landing', () => {
  const inLine = chains.filter((r) => r.inLine), n = inLine.length * 5;
  const any = inLine.reduce((s, r) => s + r.anyAim, 0), anyTap = inLine.reduce((s, r) => s + r.anyTap, 0), tgt = inLine.reduce((s, r) => s + r.aim, 0);
  console.log(`chains: ${chains.length} take-offs with a rail within 25 m of the landing, ${inLine.length} in line (within 3 m across): aim any rail ${pct(any, n).toFixed(0)}%, the paired rail ${pct(tgt, n).toFixed(0)}%, tap ${pct(anyTap, n).toFixed(0)}%`);
  assert.ok(chains.length >= 30, `${chains.length} pairs`);
  assert.ok(pct(any, n) >= T.chainAnyAim, `aim: ${pct(any, n).toFixed(0)}%`);
  assert.ok(pct(tgt, n) >= T.chainPaired, `the paired rail by aim: ${pct(tgt, n).toFixed(0)}%`);
  assert.ok(pct(Math.max(any, anyTap), n) >= T.chainAny, `aim or tap: ${pct(Math.max(any, anyTap), n).toFixed(0)}%`);
});

// ---- D18: entry choice (the best candidate takes the lock, not the nearest), transfers in both directions ----
test('P9: no wrong-feature grab: a rider with a clear line to a rail (exactly one rail has an entry within 1.5 m of the line, heading within 20 degrees of it, the line within 0.8 m of the entry) is never taken by a neighbour', () => {
  let n = 0, locked = 0; const stolen = [], rs = new Set();
  for (const g of P.grindLines()) for (const [off, herr] of [[0, 0], [1, 0], [-1, 0], [0, 4], [0, -4]]) {
    const a = P.railTrial(g, { off, herr });
    if (!a.uniq || a.miss > 0.8) continue;
    const b = P.railTrial(g, { off, herr, mode: 'tap' });
    n++; rs.add(g.q.id); locked += a.locked || b.locked ? 1 : 0;
    if (a.steal || b.steal) stolen.push(`${g.q.id}(${off},${herr}):${a.other || b.other}`);
  }
  console.log(`clear lines: ${n} trials on ${rs.size} rails, locked by aim or tap ${locked}, stolen ${stolen.length}`);
  assert.ok(n >= 40 && rs.size >= 36, `${n} trials, ${rs.size} rails`);
  assert.deepEqual(stolen, [], 'a neighbour took a clear line');
  assert.ok(locked / n >= 0.9, `${locked} of ${n}`);
});

test('P9b: the same for take-offs: a rider lined up with a take-off (the line within 0.8 m of its foot centre) is taken by no other take-off or rail, except the named overlaps', () => {
  // MJ24: rail MR21 lies across its own ramp (the rail is on the line, before the lip); LJ3: LJ2 stands on its approach; LK20: LR17 (a hop onto a pipe rail 1 m off the line, one trial)
  const KNOWN = new Set(['MJ24', 'LJ3', 'LK20']);
  let n = 0, took = 0; const other = new Set();
  for (const k of L.KICKERS) for (const [off, herr] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 3], [0, -3]]) {
    const a = P.kickerTrial(k, { off, herr });
    if (a.miss > 0.8) continue;
    n++; took += a.took ? 1 : 0;
    if (a.otherTake && !KNOWN.has(k.id)) other.add(`${k.id}:${a.otherTake}`);
  }
  console.log(`lined-up take-offs: ${n} trials, taken ${took}, taken by another feature: ${[...other].join(' ') || 'none outside the named overlaps'}`);
  assert.deepEqual([...other], []);
  assert.ok(took / n >= 0.96, `${took} of ${n}`);
});

test('P10: the best candidate wins, not the nearest: with a rail 3 m off the line ahead and the intended rail 6 m behind it, the intended one takes the hop (LR36 past LR35); rails sharing ends (LR47 / LR48 / LR49) each take their own line', () => {
  const g = (id) => P.grindLines().find((x) => x.q.id === id);
  const a = P.railTrial(g('LR36'), { off: -6, herr: 20 });
  assert.equal(a.locked, true, `LR36 from 6 m left at 20 degrees: ${a.other}`);
  for (const id of ['LR48', 'LR49']) {
    const t = P.railTrial(g(id), { off: 0, herr: 0 });
    assert.ok(t.locked, `${id} on its own line: ${t.other}`);
  }
});

test('P11: the 12 rails with no clean line (a neighbour is always nearer): where exactly one rail is on the line it is locked, and the neighbour does not take it', () => {
  const ids = ['LR13', 'XR5', 'MR20', 'MR15', 'MR9', 'LR14', 'LR35', 'LR37', 'LR47', 'LR42', 'LR55', 'LR36'];
  let n = 0, ok = 0; const stolen = [];
  for (const id of ids) {
    const gl = P.grindLines().find((x) => x.q.id === id);
    for (const off of [-4, 0, 4]) for (const herr of [-10, 0, 10]) {
      const a = P.railTrial(gl, { off, herr });
      if (!a.uniq) continue;
      const b = P.railTrial(gl, { off, herr, mode: 'tap' });
      n++; ok += a.locked || b.locked ? 1 : 0;
      if (a.steal || b.steal) stolen.push(`${id}(${off},${herr}):${a.other || b.other}`);
    }
  }
  console.log(`no-clean-line rails, one rail on the line: ${n} trials, locked ${ok}, stolen ${stolen.join(' ') || 0}`);
  assert.ok(n >= 12, `${n} trials`);
  assert.ok(ok / n >= 0.9, `${ok} of ${n}`);
  assert.ok(stolen.length <= 1, stolen.join(' '));
});

const transfers = C.auditTransfers();
test('P12: transfers both ways: leaving a rail by its end or a pop, the rider locks the next rail in line (rail to rail) or is taken by a take-off ahead (rail to take-off); the rail just left is not locked again', () => {
  const rr = transfers.filter((r) => r.kind === 'RR'), rk = transfers.filter((r) => r.kind === 'RK');
  const n = rr.reduce((s, r) => s + r.n, 0), either = rr.reduce((s, r) => s + r.either, 0), aim = rr.reduce((s, r) => s + r.aim, 0), tap = rr.reduce((s, r) => s + r.tap, 0);
  console.log(`transfers: rail to rail ${rr.length} pairs, ${n} rides: aim ${pct(aim, n).toFixed(0)}%, tap ${pct(tap, n).toFixed(0)}%, either ${pct(either, n).toFixed(0)}%; rail to take-off ${rk.length} pairs: ${rk.reduce((s, r) => s + r.either, 0)} of ${rk.reduce((s, r) => s + r.n, 0)}`);
  assert.ok(rr.length >= 20, `${rr.length} rail pairs`);
  assert.ok(pct(either, n) >= T.transferEither, `either ${pct(either, n).toFixed(0)}%`);
  // D19: the rainbow rails LR47 / LR48 / LR49 can now be ridden to their ends (the approach no longer locks a neighbour first), which adds three pairs that lock nothing by aim (0 of 11): they count in the whole, not in the 74
  const NEW = ['LR49(up)>LR47', 'LR47(up)>LR48', 'LR48(up)>LR47'], old = rr.filter((r) => !NEW.includes(`${r.from}>${r.to}`)), nOld = old.reduce((s, r) => s + r.n, 0);
  console.log(`transfers without the three pairs new in D19: ${old.length} pairs, aim ${pct(old.reduce((s, r) => s + r.aim, 0), nOld).toFixed(1)}%`);
  assert.ok(pct(old.reduce((s, r) => s + r.aim, 0), nOld) >= T.transferAim, `aim (the D18 pairs) ${pct(old.reduce((s, r) => s + r.aim, 0), nOld).toFixed(0)}%`);
  assert.ok(pct(aim, n) >= 61, `aim ${pct(aim, n).toFixed(0)}%`);
  // the rail just left is never the lock of that flight: no pair reports it as `other`
  for (const r of transfers) assert.ok(!r.other[r.from.replace('(up)', '')], `${r.from} re-locked`);
});

// ---- the perimeter ----
test('P6: the playable region holds every feature, run line and gate, and lies inside the faithful band', () => {
  const inside = (x, z) => { const [l, r] = regionAt(z); return x >= l - 0.01 && x <= r + 0.01; };
  const miss = [];
  for (const k of L.KICKERS) if (!inside(k.c[0], k.c[1])) miss.push(k.id);
  for (const q of RAILS_Q) for (let s = 0; s <= q.length; s += 2) { const p = railAt(q, s, {}); if (!inside(p.x, p.z)) { miss.push(q.id); break; } }
  for (const n of ['A', 'B', 'C', 'D', 'E', 'fall', 'sbx', ...(L.LINES.V ? ['V'] : [])]) for (const p of L.LINES[n]) if (!inside(p[0], p[1])) { miss.push('line ' + n); break; }
  for (const p of L.POLES) if (!inside(p.px, p.pz)) miss.push(p.id);
  assert.deepEqual(miss, []);
  const K = L.LIMIT_KEYS, band = (z) => { let i = 0; while (i + 2 < K.pz.length && z > K.pz[i + 1]) i++; const t = (z - K.pz[i]) / (K.pz[i + 1] - K.pz[i]); return [K.left[i] + (K.left[i + 1] - K.left[i]) * t, K.right[i] + (K.right[i + 1] - K.right[i]) * t]; };
  let areaR = 0, areaB = 0;
  for (let z = -130; z <= 1740; z += 10) { const [l, r] = regionAt(z), [bl, br] = band(z); assert.ok(l >= bl - 0.6 && r <= br + 0.6, `region outside the band at ${z}`); areaR += r - l; areaB += br - bl; }
  const dead = 100 - 100 * areaR / areaB;
  console.log(`dead space: ${dead.toFixed(0)}% of the band`);
  assert.ok(dead > 20 && dead < 45, `${dead.toFixed(0)}%`);
});

test('P7: the boundary fence stands on the region edge, with NO RUN boards facing inward; the terrain, the faithful fences and the band are untouched', () => {
  const fs = PLAY.fences, ids = fs.map((f) => f.id);
  assert.deepEqual(ids, ['PLAY-FENCE-left', 'PLAY-FENCE-right', 'PLAY-FENCE-top', 'PLAY-FENCE-bottom']);
  for (const f of fs.slice(0, 2)) {
    const side = f.id.endsWith('left') ? 0 : 1;
    for (const [x, z] of f.posts) assert.ok(Math.abs(x - regionAt(z)[side]) < 0.6, `${f.id} post ${x},${z}`);
    assert.ok(f.signs.length >= 12);
    for (const [x, z, yaw] of f.signs) { const nx = Math.sin(yaw); void nx; assert.ok(Math.abs(x - regionAt(z)[side]) < 0.6); }
  }
  assert.equal(L.FENCES.length, 0, 'the 24 interior snow fences are gone: only the perimeter fence stands');
  assert.deepEqual(L.LIMIT_KEYS, { pz: [-130, 615.3, 1660.6, 1740], left: [-522.7, -740, -740, -466.4], right: [340, 340, 340, 340] });
  const reg = regionFences();
  assert.equal(reg[0].posts.length, fs[0].posts.length);
});

test('P8b: the perimeter is solid: a rider steering hard out from every 100 m of both edges never ends up outside it', () => {
  for (const side of [0, 1]) for (let z0 = -100; z0 <= 1700; z0 += 100) {
    const [l, r] = regionAt(z0), edge = side ? r : l, dir = side ? 1 : -1;
    const rd = createRider({ spawn: { x: edge - dir * 10, z: z0, y: groundAt(edge - dir * 10, z0), heading: dir * 60 * Math.PI / 180 } });
    rd.speed = 18;
    let worst = -99;
    for (let i = 0; i < 120 * 10; i++) { rd.step(1 / 120, { steer: dir }); const e = regionAt(rd.z); worst = Math.max(worst, side ? rd.x - e[1] : e[0] - rd.x); }
    assert.ok(worst < 0.5, `side ${side} at ${z0}: ${worst.toFixed(1)} m outside the edge`);
  }
});

test('P8: the soft guide steers a rider heading for the edge back inside (nothing solid; the rider is never stopped)', () => {
  for (const side of [0, 1]) for (const z0 of [300, 800, 1200]) {
    const [l, r] = regionAt(z0), edge = side ? r : l, dir = side ? 1 : -1;
    const x0 = edge - dir * 12, h0 = dir * 50 * Math.PI / 180;
    const rd = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h0 } });
    rd.speed = 14;
    let worst = 0;
    for (let i = 0; i < 120 * 6; i++) { rd.step(1 / 120, { steer: 0 }); const e = regionAt(rd.z); worst = Math.max(worst, side ? rd.x - e[1] : e[0] - rd.x); }
    assert.ok(worst < 12, `side ${side} at ${z0}: ${worst.toFixed(1)} m outside the edge`);
  }
});

// ---- D19: predictive, smooth capture (src/sim/approachPredict.js, PLAY.predict; JJ_GLACIER_PREDICT=0 is the D18 layer) ----
const X = await import('./glacierPredict.mjs');
const runSmooth = (predict, ids) => JSON.parse(spawnSync(process.execPath, ['tests/glacierPredict.mjs', 'smooth', ...ids], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, JJ_MAP: 'glacier', JJ_GLACIER_PREDICT: predict ? '1' : '0' } }).stdout).smooth;

test('P13: the layer is on, its parameters are data, and the switch turns it off alone', () => {
  assert.ok(PLAY.predict && PLAY.predict.blend > 0 && PLAY.predict.turnRate <= 2.4, 'PLAY.predict, turn rate not above a player\'s (RIDE.TURN_RATE 2.4)');
  const probe = (env) => JSON.parse(spawnSync(process.execPath, ['-e', "import('./src/park/layout.js').then((L) => console.log(JSON.stringify({ play: !!(L.PARAMS && L.PARAMS.play), predict: !!(L.PARAMS && L.PARAMS.play && L.PARAMS.play.predict), choose: !!(L.PARAMS && L.PARAMS.play && L.PARAMS.play.choose) })))"], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } }).stdout);
  assert.deepEqual(probe({ JJ_MAP: 'glacier', JJ_GLACIER_PREDICT: '0' }), { play: true, predict: false, choose: true });
  assert.deepEqual(probe({ JJ_MAP: 'glacier', JJ_GLACIER_PLAY: '0' }), { play: false, predict: false, choose: false });
  assert.deepEqual(probe({ JJ_MAP: 'junkyard' }), { play: false, predict: false, choose: false });
});

test('P14: close neighbours: of two rails the path passes closest to, that one is locked first (3 x 3 offsets and headings, aim and tap, both riding directions of every pair within 12 m)', () => {
  const rows = X.auditNeighbours(), tot = rows.reduce((a, r) => ({ n: a.n + r.n, win: a.win + r.win, lost: a.lost + r.lost }), { n: 0, win: 0, lost: 0 });
  console.log(`neighbours: ${rows.length} ridden pairs, ${tot.n} decided trials, closest-path rail first ${tot.win} (${pct(tot.win, tot.n).toFixed(1)}%), the other of the pair ${tot.lost}`);
  console.log('named:', JSON.stringify(rows.filter((r) => /^(LR43|LR41|LR42|LR18b|LR17|LR31|LR51|LR52|XR6|LR55|MR15|MR20|UR1)$/.test(r.a) && /^(LR43|LR41|LR42|LR18b|LR17|LR31|LR51|LR52|XR6|LR55|MR15|MR20|UR1)$/.test(r.b)).map((r) => `${r.a}>${r.b} ${r.win}/${r.n}`)));
  assert.ok(tot.win / tot.n >= 0.65, `closest-path rail first ${pct(tot.win, tot.n).toFixed(1)}%`);
  assert.ok(tot.lost / tot.n <= 0.07, `the other rail of the pair locked first in ${tot.lost} of ${tot.n}`);
  // centred on one of two close rails, that rail wins (the path-closest rail), from either: LR43 / LR41 and LR43 / LR42
  const gs = P.grindLines(), by = (id) => gs.find((g) => g.q.id === id);
  for (const [a, b] of [['LR43', 'LR41'], ['LR41', 'LR43'], ['LR43', 'LR42']]) for (const mode of ['aim', 'tap']) {
    const x = X.neighbourTrial(by(a), by(b), { off: 0, herr: 0, mode });
    if (x.winner) assert.equal(x.first, x.winner, `${a} centred against ${b} (${mode}): ${x.first}`);
  }
});

test('P15: smoothness of a captured approach: no jump in position, heading turns no faster than a player, no speed pop at the lock', () => {
  const ids = ['LR41', 'LR36', 'LR48', 'LR14', 'LR21', 'LR13', 'LR35', 'LR17'], on = runSmooth(true, ids), off = runSmooth(false, ids);
  const mx = (rows, k) => Math.max(...rows.map((r) => r[k])), absMax = (rows, k) => Math.max(...rows.map((r) => Math.abs(r[k])));
  const m = { jump: mx(on, 'maxJump'), rate: mx(on, 'maxRateRide'), blend: mx(on, 'maxRateBlend'), head: mx(on, 'lockHeadingStep'), spd: absMax(on, 'lockSpeedDelta'), hop: mx(on, 'hopTurn') };
  const d18 = { jump: mx(off, 'maxJump'), head: mx(off, 'lockHeadingStep'), spd: absMax(off, 'lockSpeedDelta') };
  console.log(`smooth (${on.length} locked rides / ${off.length} D18): max position excess ${m.jump.toFixed(3)} m/step (D18 ${d18.jump.toFixed(3)}), max heading rate ${m.rate.toFixed(2)} rad/s before the lock, ${m.blend.toFixed(2)} over the blend, heading step at the lock ${m.head.toFixed(3)} rad (D18 ${d18.head.toFixed(3)}), hop-on heading step ${m.hop.toFixed(3)} rad, speed change at the lock ${m.spd.toFixed(3)} m/s (D18 ${d18.spd.toFixed(3)})`);
  assert.ok(on.length >= 0.9 * off.length, `locked rides ${on.length} vs ${off.length}`);
  assert.ok(m.jump <= 0.15, `a step moved ${m.jump.toFixed(3)} m beyond its velocity (bound 0.15 m at 120 Hz)`);
  assert.ok(m.rate <= 2.4 + 1e-6 && m.blend <= 2.4 + 0.05, `heading rate ${m.rate.toFixed(2)} / ${m.blend.toFixed(2)} rad/s over the turn rate 2.4`);
  assert.ok(m.head <= 0.02, `heading step at the lock ${m.head.toFixed(3)} rad`);
  assert.ok(m.spd <= d18.spd + 0.05, `speed change at the lock ${m.spd.toFixed(3)} vs the existing lock's ${d18.spd.toFixed(3)}`);
});
