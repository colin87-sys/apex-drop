// Rail audit for 540 INDY with the game's real rider simulation (src/sim/rider.js), no code changed: every rail locks from a good line, the nearest rail wins, an off-line approach rides snow, neighbours transfer.
// Written by the independent reviewer of Phase C (REVIEW_C 4); kept here (with the steered-transfer trials added) so the numbers are reproducible and tested (tests/indyRailAudit.test.mjs).
// Reviewer's rail audit for 540 INDY with the game's real rider simulation (src/sim/rider.js), no code changed.
// Usage: JJ_MAP=indy540 node tools/realmap/rail-audit.mjs <repo prototypes/junkyard dir> <out.json>   (STEERS=0,1,-1: the steer held in the transfer trials)
//   lock   : per rail, good lines (offset -0.6/0/0.6 m x heading error -4/0/4 deg x speed 9/13/17 m/s x no input / one tap), 14 m before the entry;
//            rails whose contact is more than 3 m above the snow are approached as a drop-in from above on the right arc (the rider placed 1.5 m above the
//            rail's entry line 6 m back, falling onto it: the trajectory a jump would give). Pass = locks this rail; full = then slides to the end of the free span.
//   off    : off-line approaches (3 and 5 m to either side, parallel; and +-25 deg) whose straight line keeps 2.5 m from every rail: must not lock anything.
//   choose : rails whose entries are within 6 m: lines across both entries; the rail whose first 5 m pass nearest the line must be the one locked.
//   xfer   : rail A ridden out (no input: the end hop; or one tap in the pop zone) toward rail B within 12 m ahead and 3 m across of A's exit: B must lock.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [REPO, OUT] = process.argv.slice(2);
const STEERS = (process.env.STEERS || '0,1,-1').split(',').map(Number);
const U = (p) => pathToFileURL(`${REPO}/${p}`).href;
const { createRider } = await import(U('src/sim/rider.js'));
const { groundAt, groundTopAt, baseAt, snowAt } = await import(U('src/park/terrain.js'));
const { RAILS_Q, railAt } = await import(U('src/sim/railQuery.js'));
const { PARAMS, ROOFS, MANIFEST } = await import(U('src/park/layout.js'));
const { meshTopAt } = await import(U('src/park/meshSurface.js'));
// The ground a rail is "high" over: the snow and the roofs of snow, boxes and stairs, but not the tops of props (billboards, arches, the lift): a billboard top is a landing, and the billboard rails
// are reached from the air (a drop-in), as before those tops existed (REVIEW_C 4).
const PROP_IDS = new Set(MANIFEST.filter((m) => ['PROP', 'GATE', 'LIFT'].includes(m.cls)).map((m) => m.id));
const FLOORS = (ROOFS || []).filter((r) => !PROP_IDS.has(r.id.split('.')[0])).map((r) => r.surface);
const floorAt = (x, z) => { let g = snowAt(x, z); for (const s of FLOORS) { const t = meshTopAt(s, x, z); if (t > g) g = t; } return g; };
// A rail whose straight 14 m run-in starts on the wrong surface: RL10 lies on the SN-Z2P5 table (1.5 m above the SN-Z2P2 flat that the 14 m line starts on, a wall for a rider; the table is reached by its own
// ramp at x = -2..2 and ridden from its front edge, 8 m before the rail): its good lines start on the table.
const RUN_IN = { RL10: 7.5 };
const DEG = Math.PI / 180, DT = 1 / 120;
const hyp = Math.hypot;

// ---------- rails: free spans, entries ----------
const lines = RAILS_Q.filter((q) => q.shape !== 'pipe' && q.shape !== 'wall').map((q) => {
  const sp = q.spans || [[0, q.length]];
  const [s0, s1] = sp.reduce((b, s) => (s[1] - s[0] > b[1] - b[0] ? s : b), [0, 0]);
  const a = railAt(q, s0, {}), b = railAt(q, s1, {});
  const hA = a.y - floorAt(a.x, a.z), hB = b.y - floorAt(b.x, b.z);
  return { q, s0, s1, a, b, hA, hB };
});
/** The entry ends to test: the high end (rails falling > 1 m), both ends for level rails. Each: { E (point), sE (arc), dir (+1 along s), h (heading into the rail) } */
function entries(g) {
  const fall = g.a.y - g.b.y, out = [];
  const mk = (which) => {
    const E = which === 'a' ? g.a : g.b, X = which === 'a' ? g.b : g.a, dir = which === 'a' ? 1 : -1;
    const p = railAt(g.q, which === 'a' ? g.s0 + 0.5 : g.s1 - 0.5, {}); // the heading into the rail along its first stretch
    return { which, E, X, sE: which === 'a' ? g.s0 : g.s1, sX: which === 'a' ? g.s1 : g.s0, dir, h: Math.atan2(p.x - E.x, p.z - E.z), height: which === 'a' ? g.hA : g.hB };
  };
  if (fall > 1) out.push(mk('a')); else if (fall < -1) out.push(mk('b')); else { out.push(mk('a')); out.push(mk('b')); }
  return out;
}
/** Minimum plan distance from the straight line (start p, unit heading u, length len) to a rail's free span (sampled every 0.25 m), and to its first 5 m from an entry. */
function lineMiss(px, pz, ux, uz, len, g, fromS = null, dirS = 1, firstLen = Infinity) {
  let best = Infinity;
  const sA = fromS ?? g.s0, sB = fromS === null ? g.s1 : Math.max(g.s0, Math.min(g.s1, fromS + dirS * firstLen));
  const lo = Math.min(sA, sB), hi = Math.max(sA, sB);
  for (let s = lo; s <= hi + 1e-9; s += 0.25) {
    const p = railAt(g.q, s, {}), ox = p.x - px, oz = p.z - pz, t = Math.max(0, Math.min(len, ox * ux + oz * uz));
    best = Math.min(best, hyp(ox - ux * t, oz - uz * t));
  }
  return best;
}

// coincident twins (two capsule chains on one line, e.g. the billboard top rails 3 cm apart): locking either is the right lock
const TWIN = {};
for (const A of lines) for (const B of lines) {
  if (A === B) continue;
  let worst = 0;
  for (let s = A.s0; s <= A.s1; s += 0.5) { const p = railAt(A.q, s, {}); let m = Infinity; for (let t = B.s0; t <= B.s1; t += 0.25) { const q = railAt(B.q, t, {}); m = Math.min(m, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)); } worst = Math.max(worst, m); }
  if (worst < 0.3) (TWIN[A.q.id] ||= new Set()).add(B.q.id);
}
const same = (a, b) => a === b || !!TWIN[a]?.has(b);
// ---------- one approach ----------
function approach(g, en, { off = 0, herr = 0, v = 13, mode = 'aim', lead = 14, maxT = 30, drop = null } = {}) {
  const sx = Math.sin(en.h), sz = Math.cos(en.h);
  const L0 = drop ? 6 : lead;
  const px = en.E.x - sx * L0 + sz * off, pz = en.E.z - sz * L0 - sx * off, h0 = en.h + herr * DEG;
  const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: h0 } });
  rd.heading = h0; rd.speed = v;
  if (drop) rd.y = en.E.y + 1.5; // a drop-in: the rider starts 1.5 m above the rail's line; its first step is a take-off ('drop') and it falls onto the rail (as off a jump)
  let t = 0, seen = 0, lock = null, first = null, sLock = null, sLast = null, endHow = null, bad = false, tapped = false;
  while (t < maxT && !bad) {
    const dE = (en.E.x - rd.x) * Math.sin(rd.heading) + (en.E.z - rd.z) * Math.cos(rd.heading);
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5;
    if (pop) tapped = true;
    rd.step(DT, { steer: 0, pop });
    t += DT;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { bad = true; break; }
    if (rd.mode === 'GRIND' && rd.grind && rd.grind.q && rd.grind.q.id === g.q.id) sLast = rd.grind.s;
    for (; seen < rd.events.length; seen++) {
      const e = rd.events[seen];
      if (e.type === 'grind') { if (!first) first = { rail: e.rail, t, how: e.how }; if (same(g.q.id, e.rail) && lock === null) { lock = t; sLock = rd.grind && e.rail === g.q.id ? rd.grind.s : null; } }
      if (e.type === 'grind-end' && same(g.q.id, e.rail) && lock !== null && !endHow) endHow = e.how;
    }
    if (first && !same(g.q.id, first.rail)) break;
    if (endHow) break;
    if (lock === null && t > 4) break;
    if (lock !== null && t > lock + Math.abs(en.sX - (sLock ?? en.sE)) / 4 + 3) break;
  }
  const span = sLock !== null ? Math.abs(en.sX - sLock) : 0, slid = sLock !== null && sLast !== null ? Math.abs(sLast - sLock) : 0;
  const full = lock !== null && (endHow === 'end' || endHow === 'chain') && // (a chain: the grind went on along the next piece of the same line, RL05 into RL06)
    (sLock === null || slid >= span - 0.5); // (a lock on the coincident twin: its own end)
  return { locked: lock !== null, firstRail: first ? first.rail : null, full, slid: +slid.toFixed(2), span: +span.toFixed(2), endHow, bad, how: first ? first.how : null };
}

// ---------- 1. lock + full slide ----------
const res = { twins: Object.fromEntries(Object.entries(TWIN).map(([k, v]) => [k, [...v]])), params: { play: PARAMS?.play ? Object.keys(PARAMS.play) : null }, lock: [], off: [], choose: [], xfer: [] };
const OFFS = [-0.6, 0, 0.6], HERR = [-4, 0, 4], SPEEDS = [9, 13, 17];
for (const g of lines) for (const en of entries(g)) {
  const elevated = en.height > 3;
  const row = { id: g.q.id, end: en.which, height: +en.height.toFixed(2), span: +(g.s1 - g.s0).toFixed(1), mode: elevated ? 'drop-in' : 'ground', n: 0, lock: 0, full: 0, other: {}, fails: [] };
  for (const off of OFFS) for (const herr of HERR) for (const v of SPEEDS) for (const mode of (elevated ? ['aim'] : ['aim', 'tap'])) {
    const r = approach(g, en, { off, herr, v, mode, drop: elevated, lead: RUN_IN[g.q.id] ?? 14 });
    row.n++; row.lock += r.locked; row.full += r.full;
    if (!r.locked) { const o = r.firstRail || 'none'; row.other[o] = (row.other[o] || 0) + 1; }
    if (!r.locked || !r.full) row.fails.push({ off, herr, v, mode, locked: r.locked, first: r.firstRail, full: r.full, slid: r.slid, span: r.span, endHow: r.endHow });
  }
  row.fails = row.fails.slice(0, 8);
  res.lock.push(row);
}

// ---------- 2. off-line ----------
for (const g of lines) for (const en of entries(g)) {
  if (en.height > 3) continue;
  const row = { id: g.q.id, end: en.which, n: 0, locked: 0, rails: {} };
  for (const [off, herr] of [[-8, 0], [-5, 0], [-3, 0], [3, 0], [5, 0], [8, 0], [0, -25], [0, 25]]) for (const v of [9, 15]) {
    const sx = Math.sin(en.h), sz = Math.cos(en.h), px = en.E.x - sx * 14 + sz * off, pz = en.E.z - sz * 14 - sx * off, h0 = en.h + herr * DEG;
    const ux = Math.sin(h0), uz = Math.cos(h0);
    if (Math.min(...lines.map((o) => lineMiss(px, pz, ux, uz, 14 + v * 1.5, o))) < 2.5) continue; // the line passes near some rail: not an off-line trial
    const r = approach(g, en, { off, herr, v, mode: 'aim', maxT: 4 });
    row.n++; const ck = `${off}/${herr}`; row.cases = row.cases || {}; row.cases[ck] = row.cases[ck] || [0, 0]; row.cases[ck][0]++;
    if (r.firstRail) { row.locked++; row.cases[ck][1]++; row.rails[r.firstRail] = (row.rails[r.firstRail] || 0) + 1; }
  }
  res.off.push(row);
}

// ---------- 3. nearest-to-line choice ----------
const pairs = [];
for (const A of lines) for (const eA of entries(A)) for (const B of lines) for (const eB of entries(B)) {
  if (A === B || A.q.id > B.q.id) continue;
  const d = hyp(eA.E.x - eB.E.x, eA.E.z - eB.E.z), dh = Math.abs(Math.atan2(Math.sin(eA.h - eB.h), Math.cos(eA.h - eB.h)));
  if (d <= 6 && dh <= 30 * DEG && !TWIN[A.q.id]?.has(B.q.id) && (eA.height > 3) === (eB.height > 3)) pairs.push({ A, eA, B, eB, d, drop: eA.height > 3 });
}
for (const p of pairs) {
  const h = Math.atan2(Math.sin(p.eA.h) + Math.sin(p.eB.h), Math.cos(p.eA.h) + Math.cos(p.eB.h)), ux = Math.sin(h), uz = Math.cos(h);
  const row = { A: p.A.q.id + p.eA.which, B: p.B.q.id + p.eB.which, d: +p.d.toFixed(2), n: 0, right: 0, wrong: 0, none: 0, third: 0, trials: [] };
  for (let k = -1; k <= 9; k++) {
    const t = k / 8, cx = p.eA.E.x + (p.eB.E.x - p.eA.E.x) * t, cz = p.eA.E.z + (p.eB.E.z - p.eA.E.z) * t;
    // the line through (cx, cz) along h, starting 14 m back
    const LEAD = p.drop ? 6 : 14, px = cx - ux * LEAD, pz = cz - uz * LEAD;
    const mA = lineMiss(px, pz, ux, uz, 30, p.A, p.eA.sE, p.eA.dir, 5), mB = lineMiss(px, pz, ux, uz, 30, p.B, p.eB.sE, p.eB.dir, 5);
    const exp = mA + 0.5 < mB ? p.A : mB + 0.5 < mA ? p.B : null;
    if (!exp || Math.min(mA, mB) > 1.5) continue;
    for (const v of [10, 15]) for (const mode of (p.drop ? ['aim'] : ['aim', 'tap'])) {
      const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: h } }); rd.heading = h; rd.speed = v;
      if (p.drop) rd.y = Math.max(p.eA.E.y, p.eB.E.y) + 1.5;
      let tt = 0, seen = 0, first = null, tapped = false;
      while (tt < 5 && !first) {
        const dE = (cx - rd.x) * ux + (cz - rd.z) * uz;
        const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5; if (pop) tapped = true;
        rd.step(DT, { steer: 0, pop }); tt += DT;
        for (; seen < rd.events.length; seen++) if (rd.events[seen].type === 'grind' && !first) first = rd.events[seen].rail;
      }
      row.n++;
      if (same(exp.q.id, first)) row.right++; else if (!first) row.none++; else if (same((exp === p.A ? p.B : p.A).q.id, first)) row.wrong++; else row.third++;
      if (!same(exp.q.id, first)) row.trials.push({ at: +t.toFixed(2), mA: +mA.toFixed(2), mB: +mB.toFixed(2), expect: exp.q.id, got: first, v, mode });
    }
  }
  row.trials = row.trials.slice(0, 6);
  if (row.n) res.choose.push(row);
}

// ---------- 4. transfers ----------
for (const A of lines) for (const en of entries(A)) {
  const elev = en.height > 3;
  const X = en.X, p = railAt(A.q, en.sX - en.dir * 0.5, {}), hx = Math.atan2(X.x - p.x, X.z - p.z), ux = Math.sin(hx), uz = Math.cos(hx);
  for (const B of lines) {
    if (B === A || same(A.q.id, B.q.id)) continue;
    let best = null;
    for (let s = B.s0; s <= B.s1; s += 0.5) {
      const q = railAt(B.q, s, {}), ox = q.x - X.x, oz = q.z - X.z, ahead = ox * ux + oz * uz, lat = ox * uz - oz * ux;
      if (ahead >= -1 && ahead <= 12 && Math.abs(lat) <= 3) { const d = hyp(ox, oz); if (!best || d < best.d) best = { d, ahead, lat, dy: q.y - X.y }; }
    }
    if (!best) continue;
    const row = { from: A.q.id + en.which, elev, to: B.q.id, near: +best.d.toFixed(1), ahead: +best.ahead.toFixed(1), lat: +best.lat.toFixed(1), dy: +best.dy.toFixed(1), n: 0, endHop: 0, tap: 0, either: 0, steered: 0, other: {} };
    for (const v of SPEEDS) for (const off of [0, -0.4, 0.4]) {
      const ok = {};
      for (const mode of ['end', 'tap']) for (const ST of STEERS) {
        const LD = elev ? 6 : 14, sx = Math.sin(en.h), sz = Math.cos(en.h), px = en.E.x - sx * LD + sz * off, pz = en.E.z - sz * LD - sx * off;
        const rd = createRider({ spawn: { x: px, z: pz, y: groundAt(px, pz), heading: en.h } }); rd.heading = en.h; rd.speed = v;
        let tt = 0, seen = 0, onA = false, leftAt = null, got = null, other = null, tapped = false, voidT = false, hopped = false;
        if (elev) { rd.y = en.E.y + 1.5; hopped = true; }
        while (tt < 30) {
          const dE = (en.E.x - rd.x) * Math.sin(rd.heading) + (en.E.z - rd.z) * Math.cos(rd.heading);
          let pop = false;
          if (!onA && !hopped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5) { pop = true; hopped = true; } // a tap to get onto A (both modes)
          if (mode === 'tap' && onA && leftAt === null && rd.mode === 'GRIND' && rd.grind && rd.grind.zone && !tapped) { pop = true; tapped = true; }
          rd.step(DT, { steer: (onA || hopped) ? ST : 0, pop }); tt += DT;
          for (; seen < rd.events.length; seen++) {
            const e = rd.events[seen];
            if (e.type === 'grind' && !onA && leftAt === null) { if (same(A.q.id, e.rail)) onA = true; else voidT = true; }
            else if (e.type === 'grind-end' && same(A.q.id, e.rail) && leftAt === null) leftAt = tt;
            else if (leftAt !== null && e.type === 'grind' && !got) { if (same(B.q.id, e.rail)) got = B.q.id; else other = other || e.rail; }
          }
          if (voidT || got || (leftAt !== null && tt - leftAt > 4) || (!onA && tt > 5)) break;
        }
        ok[mode + ST] = onA && !voidT ? !!got : null;
        if (onA && !voidT && !got) { const o = other || 'none'; row.other[o] = (row.other[o] || 0) + 1; }
      }
      const vals = Object.values(ok); if (vals.every((v) => v === null)) continue;
      const plain = !!(ok.end0 || ok.tap0), steered = vals.some(Boolean);
      row.n++; row.endHop += !!ok.end0; row.tap += !!ok.tap0; row.either += plain; row.steered += steered;
    }
    res.xfer.push(row);
  }
}
const pctN = (a, b) => (b ? +(100 * a / b).toFixed(1) : null);
{
  const L = res.lock.reduce((a, r) => [a[0] + r.n, a[1] + r.lock, a[2] + r.full], [0, 0, 0]);
  const O = res.off.reduce((a, r) => [a[0] + r.n, a[1] + r.locked], [0, 0]);
  const C = res.choose.reduce((a, r) => [a[0] + r.n, a[1] + r.right, a[2] + r.wrong], [0, 0, 0]);
  const X = res.xfer.reduce((a, r) => [a[0] + r.n, a[1] + r.either, a[2] + r.steered], [0, 0, 0]);
  // off-line locks by offset
  const byCase = {};
  for (const r of res.off) for (const [k, [n, l]] of Object.entries(r.cases || {})) { const b = (byCase[k] ||= [0, 0]); b[0] += n; b[1] += l; }
  res.summary = { lockTrials: L[0], lock: L[1], lockPct: pctN(L[1], L[0]), full: L[2], fullPct: pctN(L[2], L[0]), offTrials: O[0], offLocks: O[1], offByCase: byCase,
    chooseTrials: C[0], chooseRight: C[1], chooseWrong: C[2], xferTrials: X[0], xferPlain: X[1], xferSteered: X[2],
    xferPairs: res.xfer.length, xferPairsPlain: res.xfer.filter((r) => r.either > 0).length, xferPairsSteered: res.xfer.filter((r) => r.steered > 0).length,
    railEndsBelow95: res.lock.filter((r) => r.lock < 0.95 * r.n).map((r) => `${r.id}${r.end}:${pctN(r.lock, r.n)}`) };
}
writeFileSync(OUT, JSON.stringify(res, null, 1));
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '-');
const L = res.lock.reduce((s, r) => [s[0] + r.n, s[1] + r.lock, s[2] + r.full], [0, 0, 0]);
console.log('lock', L[1], '/', L[0], pct(L[1], L[0]) + '%', 'full slide', L[2], pct(L[2], L[0]) + '%');
console.log('rails with lock < 95%:', res.lock.filter((r) => r.lock < 0.95 * r.n).map((r) => `${r.id}${r.end}:${pct(r.lock, r.n)}`).join(' '));
const O = res.off.reduce((s, r) => [s[0] + r.n, s[1] + r.locked], [0, 0]);
console.log('off-line locks', O[1], '/', O[0]);
const C = res.choose.reduce((s, r) => [s[0] + r.n, s[1] + r.right, s[2] + r.wrong, s[3] + r.none, s[4] + r.third], [0, 0, 0, 0, 0]);
console.log('choose: right', C[1], 'wrong', C[2], 'none', C[3], 'third', C[4], 'of', C[0], 'pairs', res.choose.length);
const Xf = res.xfer.reduce((s, r) => [s[0] + r.n, s[1] + r.endHop, s[2] + r.tap, s[3] + r.either], [0, 0, 0, 0]);
console.log('xfer pairs', res.xfer.length, 'trials', Xf[0], 'endHop', Xf[1], 'tap', Xf[2], 'either', Xf[3]);
console.log('xfer with steer', res.summary.xferSteered, '/', res.summary.xferTrials, 'pairs ok plain', res.summary.xferPairsPlain, 'with steer', res.summary.xferPairsSteered, 'of', res.summary.xferPairs);
console.log('off-line by case (n, locks):', JSON.stringify(res.summary.offByCase));
