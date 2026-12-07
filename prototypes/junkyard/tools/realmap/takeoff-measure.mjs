// FROZEN WOOD F1: the take-off lip measured on the exact collider mesh (the definition PLAN D1 / G3 states), used by tools/realmap/takeoffs-frozenwood.mjs to write
// data/takeoffs.real.js and by tests/frozenTakeoffs.test.mjs to check it. Works in world axes (x east, z north, y up), on the record's own ground collider triangles.
//   launch point  the transition top: the approach-side end of the near-flat run (within 3 deg) that ends at the crest end, along the heading through the record's centre
//   angle         the mean slope over the 0.4 m before it
//   heading       the skew of the transition line at +-0.3 W (zero when the heading is perpendicular to the launch line)
//   lip ends      where the deck at the launch height ends laterally (the width at the launch line, not at the rear edge)
//   H             the launch point above the highest of the terrain and the other colliders' tops under it
// Pure functions; no engine state. The caller supplies the frame and the triangles.
const DEG = Math.PI / 180;

/** Per-triangle barycentric records of a world triangle list (Float64Array of 9 numbers per triangle). */
export function prepTris(tri) {
  const n = tri.length / 9, P = new Float64Array(n * 14); let m = 0;
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = tri[o], ay = tri[o + 1], az = tri[o + 2], bx = tri[o + 3], by = tri[o + 4], bz = tri[o + 5], cx = tri[o + 6], cy = tri[o + 7], cz = tri[o + 8];
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(den) < 1e-12) continue;
    const k = m * 14; m++;
    P[k] = Math.min(ax, bx, cx) - 1e-9; P[k + 1] = Math.max(ax, bx, cx) + 1e-9; P[k + 2] = Math.min(az, bz, cz) - 1e-9; P[k + 3] = Math.max(az, bz, cz) + 1e-9;
    P[k + 4] = ay; P[k + 5] = by; P[k + 6] = cy; P[k + 7] = cx; P[k + 8] = cz; P[k + 9] = (bz - cz) / den; P[k + 10] = (cx - bx) / den; P[k + 11] = (cz - az) / den; P[k + 12] = (ax - cx) / den;
  }
  return { P, m };
}
/** The highest plane height of the triangles that contain (x, z) in plan (barycentric weights >= -1e-9); NaN if none. */
export function triTop(T, x, z) {
  const { P, m } = T; let best = NaN;
  for (let t = 0; t < m; t++) {
    const k = t * 14;
    if (x < P[k] || x > P[k + 1] || z < P[k + 2] || z > P[k + 3]) continue;
    const dx = x - P[k + 7], dz = z - P[k + 8];
    const l1 = P[k + 9] * dx + P[k + 10] * dz, l2 = P[k + 11] * dx + P[k + 12] * dz, l3 = 1 - l1 - l2;
    if (l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9) { const y = l1 * P[k + 4] + l2 * P[k + 5] + l3 * P[k + 6]; if (!(y <= best)) best = y; }
  }
  return best;
}

/**
 * Measure one take-off. state = { c: [x, z] world plan, rot (deg, map frame), W }; frame = { ex: [x, z], ez: [x, z] } the world directions of the map axes px, pz;
 * V = prepTris of the record's ground collider (the triangles within 40 m of c); others(x, z, yMax) = the highest top of another collider under (x, z) that is below yMax (NaN if none);
 * terrain(x, z) = the terrain height in world y.
 */
export function measure(state, frame, V, others, terrain) {
  const r = state.rot * DEG, hx = Math.sin(r) * frame.ex[0] + Math.cos(r) * frame.ez[0], hz = Math.sin(r) * frame.ex[1] + Math.cos(r) * frame.ez[1];
  const hl = Math.hypot(hx, hz), hb = [hx / hl, hz / hl], lat = [hb[1], -hb[0]], c = state.c, st = 0.01;
  const prof = (o, s) => triTop(V, c[0] + hb[0] * s + lat[0] * o, c[1] + hb[1] * s + lat[1] * o);
  const N = Math.round(12 / st), ss0 = new Float64Array(N), yy0 = new Float64Array(N);
  const kink = (o) => {
    for (let i = 0; i < N; i++) { ss0[i] = -8 + i * st; yy0[i] = prof(o, ss0[i]); }
    let any = false; for (let i = 0; i < N; i++) if (!Number.isNaN(yy0[i])) { any = true; break; }
    if (!any) return null;
    let i0 = -1, bv = -Infinity;
    for (let i = 0; i < N; i++) { if (ss0[i] > -3 && ss0[i] < 3 && !Number.isNaN(yy0[i]) && yy0[i] > bv) { bv = yy0[i]; i0 = i; } }
    if (i0 < 0) return null;
    const sl = (i) => Math.atan((yy0[i + 1] - yy0[i]) / st) / DEG; // NaN when either end is NaN
    let i = i0; while (i < N - 1 && Number.isFinite(sl(i)) && sl(i) > -8) i++;
    let j = i0; while (j - 1 >= 0 && Number.isFinite(sl(j - 1)) && Math.abs(sl(j - 1)) < 3) j--;
    const a = ss0[Math.max(0, j - 1)], b = ss0[Math.min(N - 1, j + 1)], M = 401, sv = new Float64Array(M), yv = new Float64Array(M);
    for (let q = 0; q < M; q++) { sv[q] = a + (b - a) * q / (M - 1); yv[q] = prof(o, sv[q]); }
    const h = sv[1] - sv[0], d = (q) => Math.atan((yv[q + 1] - yv[q]) / h) / DEG;
    let kk = M - 2; while (kk > 0 && Number.isFinite(d(kk - 1)) && Math.abs(d(kk - 1)) < 3) kk--;
    return { s: sv[kk], sE: ss0[i] };
  };
  const r0 = kink(0); if (!r0) return null;
  const sT = r0.s, q = 0.3 * state.W, rp = kink(q), rm = kink(-q);
  const headErr = rp && rm ? Math.atan2(rp.s - rm.s, 2 * q) / DEG : NaN;
  const lcx = c[0] + hb[0] * sT, lcz = c[1] + hb[1] * sT, lcy = prof(0, sT);
  const ang = Math.atan((lcy - prof(0, sT - 0.4)) / 0.4) / DEG;
  const edge = (sign) => {
    let lo = 0, hi = Math.max(1, state.W);
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2, t = triTop(V, lcx + sign * lat[0] * m + hb[0] * 0.002, lcz + sign * lat[1] * m + hb[1] * 0.002);
      if (!Number.isNaN(t) && t > lcy - 0.1) lo = m; else hi = m;
    }
    return lo;
  };
  const ep = edge(1), em = edge(-1);
  let gnd = terrain(lcx, lcz);
  const o = others(lcx, lcz, lcy - 0.05); if (!Number.isNaN(o) && o > gnd) gnd = o;
  return { sT, sE: r0.sE, headErr, lc: [lcx, lcz], lcy, ang, ep, em, H: lcy - gnd, hb, lat };
}

/** The G3 numbers of a built record against the measure (what the reviewer's verifier computes), from the state the record is built with: c = lc, lip = angle, W = width, H. */
export function g3Of(built, m) {
  const dE = Math.max(Math.abs(built.W / 2 - m.ep), Math.abs(built.W / 2 - m.em));
  const dC = Math.hypot(built.c[0] - m.lc[0], built.c[1] - m.lc[1]), dCy = built.lcy - m.lcy;
  const f = [];
  if (!(Math.abs(m.headErr) <= 0.05)) f.push('heading');
  if (!(dE <= 0.005)) f.push('lip_ends');
  if (!(dC <= 0.005 && Math.abs(dCy) <= 0.005)) f.push('launch_point');
  if (!(Math.abs(built.lip - m.ang) <= 0.05)) f.push('angle');
  if (!(Math.abs(m.H - built.H) <= 0.01)) f.push('H');
  return { ok: f.length === 0, fails: f, dE, dC, dCy, headErr: m.headErr, dAng: built.lip - m.ang, dH: m.H - built.H };
}

/**
 * Fit a take-off: iterate state (c, rot, W) to the fixed point of the measure. The measure reads the transition top on a 0.01 m grid anchored at c (a crest is read at the grid step
 * after it), so a lip whose crest sits between two samples moves the read by up to 0.01 m: the last stage tries c nudged along the heading by up to 4 mm and keeps the first (and
 * `accept`-able) one with all five numbers inside their tolerance. Returns { built: { c, lcy, rot, W, lip, H }, g3, m, state } or { fail }.
 */
export function fit(seed, frame, V, others, terrain, { maxIter = 80, log = null, maxTurn = 4, maxShift = 0.5, accept = null } = {}) {
  let st = { c: seed.c.slice(), rot: seed.rot, W: seed.W }, slope = null, prevH = null, prevRot = null;
  const clampTo = (v, a) => Math.max(-a, Math.min(a, v));
  for (let it = 0; it < maxIter; it++) {
    const m = measure(st, frame, V, others, terrain); if (!m) return { fail: 'no profile' };
    const lc = m.lc, shift = (m.ep - m.em) / 2, W2 = m.ep + m.em;
    // heading: Newton with a secant slope (the skew falls about 1 deg per degree of heading)
    if (prevH !== null && Math.abs(st.rot - prevRot) > 1e-9) { const q = (m.headErr - prevH) / (st.rot - prevRot); if (Number.isFinite(q) && Math.abs(q) > 0.2) slope = q; }
    const useSlope = slope ?? seed.slope ?? -1;
    prevH = m.headErr; prevRot = st.rot;
    const nextRot = Number.isFinite(m.headErr) && Math.abs(m.headErr) > 0.004 ? st.rot - clampTo(m.headErr / useSlope, maxTurn) : st.rot;
    // along the heading the point follows the launch point only when it is off by more than 2 mm (the grid read quantises sT; following it every pass creeps)
    const sh = clampTo(shift, maxShift), along = Math.abs(m.sT) > 0.002 ? m.sT : 0;
    const nextC = [st.c[0] + m.hb[0] * along + m.lat[0] * sh, st.c[1] + m.hb[1] * along + m.lat[1] * sh];
    const moved = Math.hypot(nextC[0] - st.c[0], nextC[1] - st.c[1]), dRot = Math.abs(nextRot - st.rot), dW = Math.abs(W2 - st.W);
    if (log) log(it, m, st);
    st = { c: nextC, rot: nextRot, W: W2 };
    if (moved < 1e-5 && dRot < 1e-5 && dW < 1e-5) break;
  }
  let first = null;
  for (const dl of [0, 0.002, -0.002, 0.004, -0.004, 0.001, -0.001, 0.003, -0.003]) {
    const m0 = measure(st, frame, V, others, terrain); if (!m0) return { fail: 'no profile at the fixed point' };
    const s2 = { c: [st.c[0] + m0.hb[0] * dl, st.c[1] + m0.hb[1] * dl], rot: st.rot, W: st.W };
    const m = measure(s2, frame, V, others, terrain); if (!m) continue;
    const built = { c: s2.c, lcy: m.lcy, rot: s2.rot, W: s2.W, lip: m.ang, H: m.H, deck: m.sE - m.sT };
    const cand = { built, state: s2, m, g3: g3Of(built, m) };
    first = first || cand;
    if (cand.g3.ok && (!accept || accept(cand))) return cand;
  }
  return first;
}

/**
 * F11: fit a take-off to its lip line instead of the launch-height band (a lip that is tilted or oblique to the heading has no launch height: its band is a few metres of the lip).
 * `lipOf(c, hb)` = takeoff-lipline.mjs lipLine, `crestOf(c, hb, u)` = crestAt: the launch point is the centre of the lip line (laterally) and the transition top along the heading (as the
 * measure reads it), the width is the length of the lip line, the heading is the mesh's (the measure's skew of the transition line).
 * Returns { built: { c, lcy, rot, W, lip, H, deck }, m, state, lipLine } or { fail }.
 */
export function fitLip(seed, frame, V, others, terrain, lipOf, crestOf, opts = {}) {
  const { maxIter = 80, log = null } = opts;
  let st = { c: seed.c.slice(), rot: seed.rot, W: seed.W }, damp = 1;
  for (let it = 0; it < maxIter; it++) {
    const m = measure(st, frame, V, others, terrain); if (!m) return { fail: 'no profile' };
    const L = lipOf(st.c, m.hb); if (!L) return { fail: 'no lip line' };
    // the heading stays the mesh's (the skew of the transition line at +-0.3 W, as in the D1 fit; a crest line of a hip is not straight enough to give a heading)
    const dRot = opts.turn && Number.isFinite(m.headErr) && Math.abs(m.headErr) > 0.004 ? Math.max(-1, Math.min(1, m.headErr)) : 0;
    const along = Math.abs(m.sT) > 0.002 ? m.sT : 0;
    // a step that loses the lip line (the lip of a hip is a short run) is taken back and halved
    let next = null;
    for (let h = 0; h < 8; h++) {
      const f = damp * 0.5 ** h;
      const cand = { c: [st.c[0] + m.lat[0] * L.centre * f + m.hb[0] * along * f, st.c[1] + m.lat[1] * L.centre * f + m.hb[1] * along * f], rot: st.rot + dRot * f, W: L.len };
      const mc = measure(cand, frame, V, others, terrain); if (mc && lipOf(cand.c, mc.hb)) { next = cand; break; }
    }
    if (!next) return { fail: 'no step keeps the lip line' };
    if (log) log(it, m, st, L);
    const moved = Math.hypot(next.c[0] - st.c[0], next.c[1] - st.c[1]), dr = Math.abs(next.rot - st.rot);
    st = next;
    if (moved < 1e-4 && dr < 1e-4) break;
  }
  // the last stage: nudge along the heading by up to 4 mm until the launch point, angle, H and heading all read as built (the 0.01 m grid quantises the transition top)
  let first = null;
  for (const dl of [0, 0.002, -0.002, 0.004, -0.004, 0.001, -0.001, 0.003, -0.003]) {
    const m0 = measure(st, frame, V, others, terrain); if (!m0) return { fail: 'no profile at the fixed point' };
    const s2 = { c: [st.c[0] + m0.hb[0] * dl, st.c[1] + m0.hb[1] * dl], rot: st.rot, W: st.W };
    const m = measure(s2, frame, V, others, terrain); if (!m) continue;
    const built = { c: s2.c, lcy: m.lcy, rot: s2.rot, W: s2.W, lip: m.ang, H: m.H, deck: m.sE - m.sT };
    const g = g3Of(built, m), rest = g.fails.filter((f) => f !== 'lip_ends' && !(opts.bent && f === 'heading'));
    const cand = { built, state: s2, m, g3: g, rest, lipLine: lipOf(s2.c, m.hb) };
    first = first || cand;
    if (!rest.length) return cand;
  }
  return first;
}

/**
 * F13: a take-off that falls away (a slab whose top descends, launch angle < 0: PK-SOFTPEAK_TOP-01 and -02) has no transition top and no crest; its launch line is the DROP EDGE, where the top ends
 * (the reviewer's V1 rule). Along the heading through c: the run of the top that holds the point nearest c, its last point is the edge (sT); the angle is the mean slope over the 0.4 m before it;
 * the width is the lateral extent of the top 1 cm behind the edge; the heading is perpendicular to the edge (the edge's s at +-0.3 W); H as in measure. Same return shape as measure.
 */
export function measureDrop(state, frame, V, others, terrain) {
  const r = state.rot * DEG, hx = Math.sin(r) * frame.ex[0] + Math.cos(r) * frame.ez[0], hz = Math.sin(r) * frame.ex[1] + Math.cos(r) * frame.ez[1];
  const hl = Math.hypot(hx, hz), hb = [hx / hl, hz / hl], lat = [hb[1], -hb[0]], c = state.c, st = 0.01;
  const prof = (o, s) => triTop(V, c[0] + hb[0] * s + lat[0] * o, c[1] + hb[1] * s + lat[1] * o);
  const edgeAt = (o) => {
    const N = Math.round(14 / st); let i0 = -1, bd = Infinity;
    const y = new Float64Array(N); for (let i = 0; i < N; i++) { y[i] = prof(o, -8 + i * st); if (!Number.isNaN(y[i]) && Math.abs(-8 + i * st) < bd) { bd = Math.abs(-8 + i * st); i0 = i; } }
    if (i0 < 0) return null;
    let i = i0; while (i + 1 < N && !Number.isNaN(y[i + 1])) i++;
    return -8 + i * st;
  };
  const sT = edgeAt(0); if (sT === null) return null;
  const q = 0.3 * state.W, ep_ = edgeAt(q), em_ = edgeAt(-q);
  const headErr = ep_ !== null && em_ !== null ? Math.atan2(ep_ - em_, 2 * q) / DEG : NaN;
  const lcx = c[0] + hb[0] * sT, lcz = c[1] + hb[1] * sT, lcy = prof(0, sT), ang = Math.atan((lcy - prof(0, sT - 0.4)) / 0.4) / DEG;
  const edge = (sign) => {
    let lo = 0, hi = Math.max(1, state.W);
    for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2, t = triTop(V, lcx + sign * lat[0] * m - hb[0] * 0.01, lcz + sign * lat[1] * m - hb[1] * 0.01); if (!Number.isNaN(t)) lo = m; else hi = m; }
    return lo;
  };
  const ep = edge(1), em = edge(-1);
  let gnd = terrain(lcx, lcz); const o = others(lcx, lcz, lcy - 0.05); if (!Number.isNaN(o) && o > gnd) gnd = o;
  return { sT, sE: sT, headErr, lc: [lcx, lcz], lcy, ang, ep, em, H: lcy - gnd, hb, lat };
}
/** Fit a take-off to its drop edge (measureDrop): the point to the centre of the edge, along the heading to it, the heading perpendicular to it, W = the edge's length. */
export function fitDrop(seed, frame, V, others, terrain, { maxIter = 80 } = {}) {
  let st = { c: seed.c.slice(), rot: seed.rot, W: seed.W };
  for (let it = 0; it < maxIter; it++) {
    const m = measureDrop(st, frame, V, others, terrain); if (!m) return { fail: 'no top' };
    const shift = (m.ep - m.em) / 2, W2 = m.ep + m.em, along = Math.abs(m.sT) > 0.002 ? m.sT : 0;
    const dRot = Number.isFinite(m.headErr) && Math.abs(m.headErr) > 0.004 ? -Math.max(-3, Math.min(3, m.headErr)) : 0;
    const next = { c: [st.c[0] + m.hb[0] * along + m.lat[0] * Math.max(-0.5, Math.min(0.5, shift)), st.c[1] + m.hb[1] * along + m.lat[1] * Math.max(-0.5, Math.min(0.5, shift))], rot: st.rot + dRot, W: W2 };
    const moved = Math.hypot(next.c[0] - st.c[0], next.c[1] - st.c[1]); const dW = Math.abs(W2 - st.W);
    st = next;
    if (moved < 1e-5 && Math.abs(dRot) < 1e-5 && dW < 1e-5) break;
  }
  let first = null;
  for (const dl of [0, 0.002, -0.002, 0.004, -0.004, 0.001, -0.001, 0.003, -0.003]) {
    const m0 = measureDrop(st, frame, V, others, terrain); if (!m0) return { fail: 'no top at the fixed point' };
    const s2 = { c: [st.c[0] + m0.hb[0] * dl, st.c[1] + m0.hb[1] * dl], rot: st.rot, W: st.W };
    const m = measureDrop(s2, frame, V, others, terrain); if (!m) continue;
    const built = { c: s2.c, lcy: m.lcy, rot: s2.rot, W: s2.W, lip: m.ang, H: m.H, deck: 0 };
    const cand = { built, state: s2, m, g3: g3Of(built, m) };
    first = first || cand;
    if (cand.g3.ok) return cand;
  }
  return first;
}
