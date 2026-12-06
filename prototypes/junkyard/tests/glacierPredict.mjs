// Glacier PREDICTIVE capture (D19; src/sim/approachPredict.js, PARAMS.play.predict) as scripted trials: close-neighbour choice (the rail the path passes closest to wins) and
// the smoothness of a captured approach (position, heading and speed per step). Run as a script (`node tests/glacierPredict.mjs`) it prints the metrics as JSON (JJ_GLACIER_PREDICT=0 for the D18 layer).
process.env.JJ_MAP = process.env.JJ_MAP || 'glacier';
const P = await import('./glacierPlay.mjs');
const { groundAt } = await import('../src/park/terrain.js');
const { railAt } = await import('../src/sim/railQuery.js');
const DEG = Math.PI / 180, DT = 1 / 120;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Entry points of a grind line: both ends of its longest free span, { x, z, y, tx, tz } = point and unit direction of travel into the rail. */
function entriesOf(g) {
  return [[g.s0, 1], [g.s1, -1]].map(([s, sg]) => { const p = railAt(g.q, s, {}), h = Math.hypot(p.tx, p.tz) || 1; return { x: p.x, z: p.z, y: p.y, tx: sg * p.tx / h, tz: sg * p.tz / h }; });
}
/** Closest approach of a ray (start, heading) to a rail's first `len` m from an entry: the 2D miss (m) over `H` m of path. */
export function rayMiss(px, pz, h, H, e, len = 5) {
  const ux = Math.sin(h), uz = Math.cos(h);
  let best = Infinity;
  for (let i = 0; i <= 60; i++) for (let j = 0; j <= 10; j++) {
    const s = H * i / 60, w = len * j / 10;
    best = Math.min(best, Math.hypot(px + ux * s - e.x - e.tx * w, pz + uz * s - e.z - e.tz * w));
  }
  return best;
}
const missTo = (px, pz, h, g, H = 15) => Math.min(...entriesOf(g).map((e) => rayMiss(px, pz, h, H, e)));

/** Pairs of rails with entries within `r` m of each other. */
export function neighbourPairs(r = 12) {
  const gs = P.grindLines().filter((g) => !g.buried), out = [];
  for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
    const a = entriesOf(gs[i]), b = entriesOf(gs[j]);
    if (Math.min(...a.flatMap((p) => b.map((q) => Math.hypot(p.x - q.x, p.z - q.z)))) <= r) out.push([gs[i], gs[j]]);
  }
  return out;
}

/** One approach aimed at rail `g` (as railTrial), judged against the neighbour `o`: the rail whose first 5 m the straight path passes closest to (over 15 m) should be the rail locked first.
 *  `ambiguous` when the two misses differ by under `gap` m or neither is within `reach` m. mode 'aim' (no input) or 'tap' (one tap near the entry). */
export function neighbourTrial(g, o, { off = 0, herr = 0, mode = 'aim', gap = 0.6, reach = 2.0, maxT = 6 } = {}) {
  const { rd, en, h0 } = P.railStart(g, { off, herr });
  const mA = missTo(rd.x, rd.z, h0, g), mB = missTo(rd.x, rd.z, h0, o);
  const winner = Math.abs(mA - mB) < gap || Math.min(mA, mB) > reach ? null : mA < mB ? g.q.id : o.q.id;
  let t = 0, first = null, tapped = false, bad = false;
  while (t < maxT && !first && !bad) {
    const dE = (en.E.x - rd.x) * Math.sin(rd.heading) + (en.E.z - rd.z) * Math.cos(rd.heading);
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5;
    if (pop) tapped = true;
    rd.step(DT, { steer: 0, pop }); t += DT;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) { bad = true; break; }
    for (const e of rd.events) if (e.type === 'grind') { first = e.rail; break; }
  }
  return { a: g.q.id, b: o.q.id, mA, mB, winner, first, ok: winner ? first === winner : null, wrong: winner && first && first !== winner && (first === g.q.id || first === o.q.id) };
}

/** The neighbour audit over a 3 x 3 grid of offsets and heading errors, aim and tap, each rail of each pair ridden toward. */
export function auditNeighbours({ r = 12, offs = [-3, 0, 3], herrs = [-8, 0, 8] } = {}) {
  const pairs = neighbourPairs(r), rows = [];
  for (const [A, B] of pairs) for (const [g, o] of [[A, B], [B, A]]) {
    const row = { a: g.q.id, b: o.q.id, n: 0, win: 0, lost: 0, other: 0, nolock: 0 };
    for (const off of offs) for (const herr of herrs) for (const mode of ['aim', 'tap']) {
      const x = neighbourTrial(g, o, { off, herr, mode });
      if (x.winner === null) continue;
      row.n++;
      if (x.first === x.winner) row.win++; else if (x.first === g.q.id || x.first === o.q.id) row.lost++; else if (x.first) row.other++; else row.nolock++;
    }
    if (row.n) rows.push(row);
  }
  return rows;
}

/** One captured approach, step by step: the largest excess of the position change over the velocity's own (m per step), the largest heading rate (rad/s) before the lock, at the hop
 *  and over the blend, the speed change across the lock step, and when the lock came. */
export function smoothTrial(g, { off = 0, herr = 0, mode = 'aim', maxT = 6 } = {}) {
  const { rd, en } = P.railStart(g, { off, herr });
  let t = 0, tapped = false, prev = { x: rd.x, y: rd.y, z: rd.z, h: rd.heading, s: rd.speed, v: Math.hypot(rd.speed, rd.vy) }, seen = 0;
  const m = { id: g.q.id, locked: false, maxJump: 0, jumpAt: '', maxRate: 0, maxRateAt: '', hopTurn: 0, lockSpeedDelta: 0, lockHeadingStep: 0, lockT: null, phase: 'ride', maxRateRide: 0, maxRateBlend: 0 };
  let after = 0;
  while (t < maxT && after < 0.6) {
    const dE = (en.E.x - rd.x) * Math.sin(rd.heading) + (en.E.z - rd.z) * Math.cos(rd.heading);
    const pop = mode === 'tap' && !tapped && rd.mode === 'RIDE' && dE < 0.45 * rd.speed + 0.5;
    if (pop) tapped = true;
    const before = rd.mode;
    rd.step(DT, { steer: 0, pop }); t += DT;
    if (!Number.isFinite(rd.x + rd.y + rd.z + rd.speed)) break;
    let hop = false, lock = false;
    for (; seen < rd.events.length; seen++) { const e = rd.events[seen]; if (e.type === 'hop') hop = true; if (e.type === 'grind') { lock = true; if (e.rail === g.q.id) m.locked = true; else return { ...m, other: e.rail }; } if (e.type === 'respawn') return { ...m, respawn: true }; }
    const v3 = rd.mode === 'AIR' ? Math.hypot(rd.vx, rd.vy, rd.vz) : Math.hypot(rd.speed, rd.vy);
    const dist = Math.hypot(rd.x - prev.x, rd.y - prev.y, rd.z - prev.z), jump = Math.max(0, dist - Math.max(v3, prev.v) * DT);
    // (on the rail the rate is the heading's own, less the rail's: a bend in the rail is not the assist)
    let rh = null;
    if (rd.mode === 'GRIND' && rd.grind?.q) { const a = railAt(rd.grind.q, rd.grind.s, {}); rh = Math.atan2(a.tx * rd.grind.dir, a.tz * rd.grind.dir); }
    const rate = Math.abs(rh !== null && prev.rh !== null && prev.rh !== undefined ? wrap(wrap(rd.heading - rh) - wrap(prev.h - prev.rh)) : wrap(rd.heading - prev.h)) / DT;
    if (jump > m.maxJump) { m.maxJump = jump; m.jumpAt = `${before}>${rd.mode}${lock ? ' lock' : hop ? ' hop' : ''}`; }
    if (hop) m.hopTurn = rate * DT; // (radians turned at the hop-on step)
    else if (lock) { m.lockHeadingStep = rate * DT; m.lockSpeedDelta = rd.speed - (before === 'AIR' ? Math.hypot(prev.vx ?? 0, prev.vz ?? 0) || prev.s : prev.s); m.lockT = t; }
    else if (rate > m.maxRate) { m.maxRate = rate; m.maxRateAt = rd.mode; }
    if (!hop && !lock) { if (m.locked && rd.mode === 'GRIND') m.maxRateBlend = Math.max(m.maxRateBlend, rate); else if (!m.locked) m.maxRateRide = Math.max(m.maxRateRide, rate); }
    prev = { x: rd.x, y: rd.y, z: rd.z, h: rd.heading, s: rd.speed, v: v3, vx: rd.vx, vz: rd.vz, rh };
    if (m.locked) after += DT;
  }
  return m;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // node tests/glacierPredict.mjs [smooth [rail ids]]: the neighbour audit (no argument) or the smoothness trials (3 x 3 grid of offsets and heading errors, aim and tap)
  const [mode, ...want] = process.argv.slice(2), out = { predict: process.env.JJ_GLACIER_PREDICT !== '0' };
  if (mode !== 'smooth') out.neighbours = auditNeighbours();
  else {
    out.smooth = [];
    for (const g of P.grindLines()) {
      if (g.buried || (want.length && !want.includes(g.q.id))) continue;
      for (const off of [-2, 0, 2]) for (const herr of [-6, 0, 6]) for (const m of ['aim', 'tap']) { const s = smoothTrial(g, { off, herr, mode: m }); if (s.locked) out.smooth.push({ off, herr, mode: m, ...s }); }
    }
  }
  console.log(JSON.stringify(out));
}
