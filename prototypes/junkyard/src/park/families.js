// Feature families (junkyard-proto/v2-lanes/FABLE-LANE-THEMES-PLAN.md, stage L0, section 5.1). Pure: no three.js,
// no sim. Three families, as the video groups its lines (the XL jump course / the rail park / the hip, wall, ball
// and pipe line), plus OTHER, which is never counted in a share:
//   AIR   leave a lip and fly: kickers, tables, wedges, step-ups, turned kickers (hips), cluster members
//   JIB   slide or press: rails, bars, ledges, pipes and tanks, funbox bars, box and pad tops
//   TRANS ride up a curved or banked wall: quarters, pipe walls, banks, contour walls, wall rides, spines
//   OTHER tows, and anything the rules below do not name
// A layout entry may override its family with `fam: 'AIR' | 'JIB' | 'TRANS'` (the plan's Y2: The Scoop, a
// quarter-shaped launch). Hips count as AIR on purpose (the plan's section 6, item 9).

export const FAMILIES = ['AIR', 'JIB', 'TRANS'];

/** Size class of a kicker by its lip height H (m): S under 1.5, M under 3, L under 5, XL from 5. */
export const sizeOf = (H) => (H < 1.5 ? 'S' : H < 3 ? 'M' : H < 5 ? 'L' : 'XL');

/** Rail kind for the STREET lane's "different rail kinds" count: the shape, with angle irons as ledges, and a
 * rail of more than two points as a kink. */
export const railKindOf = (r) => {
  if (r.shape === 'wall') return 'wall';
  const base = r.shape === 'angle' ? 'ledge' : r.shape || 'round';
  return r.pts && r.pts.length > 2 ? `${base}-kink` : base;
};

/** id -> { fam, size?, hip?, railKind?, override? } for every feature of a layout module (src/park/layout.js). */
export function buildFamilyIndex(L) {
  const idx = new Map();
  const put = (f, fam, extra = {}) => idx.set(f.id, { fam: f.fam || fam, override: !!f.fam, ...extra });
  for (const k of L.KICKERS || []) put(k, 'AIR', { size: sizeOf(k.H), H: k.H, hip: !!k.rot });
  for (const s of L.SPINES || []) put(s, 'TRANS');
  for (const q of L.QUARTERS || []) put(q, 'TRANS');
  for (const r of L.RAILS || []) put(r, r.shape === 'wall' ? 'TRANS' : 'JIB', { railKind: railKindOf(r) });
  for (const t of L.TOWS || []) put(t, 'OTHER');
  for (const b of L.BOXES || []) put(b, 'JIB');
  return idx;
}

/** Family of one rideFlow() hit (tests/flow.mjs): by its id, else by its kind (pipe walls and banks carry ids the
 * layout lists do not hold). */
export function familyOf(hit, idx) {
  const e = idx.get(hit.id);
  if (e) return e;
  if (hit.kind === 'wall') return { fam: 'TRANS' };
  // round 2 N4: a slalom gate is a flow hit (tests/flow.mjs) but OTHER here, so the speed and understudy gates on
  // main and courts leave the lanes' mixes as they were (the plan's TRANS took main's AIR share under its floor)
  if (hit.kind === 'rail' || hit.kind === 'box') return { fam: 'JIB' };
  if (hit.kind === 'air') return { fam: 'AIR' };
  return { fam: 'OTHER' };
}

/** "Big air": a kicker with a lip of 3 m or more (size L or XL). */
export const BIG_AIR_H = 3;

/**
 * The mix of the hits of a rideFlow() result whose start (take-off, hop-on, wall entry) lies in pz [z0, z1).
 * Returns counts, shares, hits per 100 m, signature-ready numbers, the big airs and the ids in order.
 */
export function mix(hits, idx, z0, z1) {
  const n = { AIR: 0, JIB: 0, TRANS: 0 };
  const ids = [], railKinds = new Set();
  let big = 0, other = 0;
  for (const h of hits) {
    if (h.z0 < z0 || h.z0 >= z1) continue;
    const e = familyOf(h, idx);
    if (!(e.fam in n)) { other++; continue; }
    n[e.fam]++;
    ids.push(h.id);
    if (e.fam === 'AIR' && e.H >= BIG_AIR_H) big++;
    if (e.fam === 'JIB' && e.railKind) railKinds.add(e.railKind);
  }
  const total = n.AIR + n.JIB + n.TRANS;
  const d = total || 1, len = (z1 - z0) / 100;
  return {
    n, total, other, ids, big, railKinds: [...railKinds].sort(),
    share: { AIR: n.AIR / d, JIB: n.JIB / d, TRANS: n.TRANS / d },
    per100: total / len,
    per100Of: (fam) => n[fam] / len,
  };
}

/** Cosine of two family-share vectors ({ AIR, JIB, TRANS }). 1 = the same mix. */
export function cosine(a, b) {
  const dot = FAMILIES.reduce((s, f) => s + a[f] * b[f], 0);
  const mag = (v) => Math.sqrt(FAMILIES.reduce((s, f) => s + v[f] * v[f], 0));
  return dot / (mag(a) * mag(b) || 1);
}

const pct = (x) => `${Math.round(100 * x)}%`;

/**
 * Check one lane's mix `m` (from mix()) against a theme's bands. `bands` is { FAM: [lo, hi] } (a ratchet row or a
 * final target's band); `target` (optional) adds the final target's sigPer100, big and railKinds checks.
 * Returns a list of failures, each a sentence with the numbers.
 */
export function checkLane(m, theme, bands, target = null) {
  const bad = [];
  for (const [f, [lo, hi]] of Object.entries(bands)) {
    if (m.share[f] < lo - 1e-9 || m.share[f] > hi + 1e-9) bad.push(`${f} ${pct(m.share[f])} outside ${pct(lo)} to ${pct(hi)}`);
  }
  if (target) {
    const sp = m.per100Of(theme.sig);
    if (sp < target.sigPer100) bad.push(`${theme.sig} ${sp.toFixed(2)} per 100 m under ${target.sigPer100}`);
    if (target.per100 && (m.per100 < target.per100[0] || m.per100 > target.per100[1])) bad.push(`${m.per100.toFixed(2)} hits per 100 m outside ${target.per100.join(' to ')}`);
    if (target.big && (m.big < target.big[0] || m.big > target.big[1])) bad.push(`big airs ${m.big} outside ${target.big.join(' to ')}`);
    if (target.railKinds && m.railKinds.length < target.railKinds) bad.push(`${m.railKinds.length} rail kinds under ${target.railKinds} (${m.railKinds.join(', ')})`);
  }
  return bad;
}

/** Check a sub-split's mix against its counts: at least `sig` of the theme's signature, at most `foil` of its foil. */
export function checkSplit(m, theme, split) {
  const bad = [];
  if (m.n[theme.sig] < split.sig) bad.push(`${theme.sig} ${m.n[theme.sig]} under ${split.sig}`);
  if (split.foil !== null && split.foil !== undefined && m.n[theme.foil] > split.foil) bad.push(`${theme.foil} ${m.n[theme.foil]} over ${split.foil}`);
  return bad;
}

/** One line of text for a mix: counts, shares, density, big airs and the hit ids. */
export const fmtMix = (m, ids = true) => `AIR ${m.n.AIR} JIB ${m.n.JIB} TRANS ${m.n.TRANS} = ${pct(m.share.AIR)} / ${pct(m.share.JIB)} / ${pct(m.share.TRANS)}, ${m.per100.toFixed(2)} per 100 m, big airs ${m.big}${ids ? ` [${m.ids.join(' ')}]` : ''}`;
