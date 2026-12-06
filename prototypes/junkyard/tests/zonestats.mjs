// Zone signatures (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, sections 1.1 and 6.2): what each zone holds,
// from the layout and the scatter. Used by tests/zoneIdentity.test.mjs and tools/zone-report.mjs. Pure: no three.js.
//
// A placed feature belongs to the zone of its centre (a kicker's c, a rail's middle point, a box's c, a quarter's
// middle). Shares are of placed features. Trees per hectare count every tree in the zone (flank trees too) over the
// zone's rideable area (inside the edges). "Empty" is the share of that area further than 15 m from any feature
// (4 m grid, featureDistance), as in the plan's audit.
import * as L from '../src/park/layout.js';
import { ZONE_IDENTITY, skinClassOf } from '../src/park/layout/identity.js';
import { skinOf } from '../src/park/zones.js';
import { buildFamilyIndex, sizeOf, FAMILIES } from '../src/park/families.js';
import { limitsAt, featureDistance } from '../src/park/terrain.js';
import { OBJECTS } from '../src/park/layout/objects.js';

export const SKIN_CLASSES = ['natural', 'builtSnow', 'steel'];
export const zoneOf = (x, z) => (L.ZONES.find((q) => x >= q.px[0] && x <= q.px[1] && z >= q.pz[0] && z < q.pz[1]) || { name: 'OUTSIDE' }).name;

const centreOf = (f, kind) => {
  if (f.c) return f.c;
  if (kind === 'RAILS') { const a = f.pts[0], b = f.pts[f.pts.length - 1]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  if (kind === 'BONKS') return f.at;
  if (kind === 'QUARTERS') return [f.lipPx, (f.pz0 + f.pz1) / 2];
  if (kind === 'STAIRS') return [(f.px0 + f.px1) / 2, (f.pz0 + f.pz1) / 2];
  return [f.px ?? 0, ((f.pz0 ?? 0) + (f.pz1 ?? 0)) / 2];
};

const LISTS = ['KICKERS', 'RAMPS', 'MOUNDS', 'SPINES', 'QUARTERS', 'RAILS', 'BOXES', 'STAIRS', 'BONKS'];
// the plan's verbs (6.2): pop (a kicker under 1.5 m), air (a kicker 1.5 m or more), drop (a kicker with a lip of 6
// degrees or less: a cornice, a shelf, a rock drop, a pillow), slide (rails and boxes), bank (quarters, banks, walls),
// pass and tap (world objects of those kinds), a tap on a bonk, and carve (the gates of a slalom set, round 2 N4)
function verbOf(f, kind) {
  if (kind === 'KICKERS') return f.lip <= 6 ? 'drop' : f.H < 1.5 ? 'pop' : 'air';
  if (kind === 'RAILS') return f.shape === 'wall' ? 'bank' : 'slide';
  if (kind === 'BOXES' || kind === 'STAIRS') return 'slide';
  if (kind === 'QUARTERS' || kind === 'SPINES') return 'bank';
  if (kind === 'BONKS') return 'tap';
  return null;
}

/** Area (ha) and empty share of a zone's rideable part, on a 4 m grid. */
function areaOf(zn) {
  let cells = 0, empty = 0;
  const lim = [0, 0];
  for (let z = Math.max(zn.pz[0], -30) + 2; z < Math.min(zn.pz[1], L.PARK.PZ_MAX); z += 4) {
    limitsAt(z, lim);
    const x0 = Math.max(zn.px[0], lim[0]), x1 = Math.min(zn.px[1], lim[1]);
    for (let x = x0 + 2; x < x1; x += 4) { cells++; if (featureDistance(x, z) > 15) empty++; }
  }
  return { ha: cells * 16 / 10000, empty: cells ? empty / cells : 0 };
}

/** One signature per zone name: counts, shares, trees, rocks and the vector compared between zones. */
export function zoneSignatures() {
  const idx = buildFamilyIndex(L);
  const sig = {};
  for (const zn of L.ZONES) {
    sig[zn.name] = {
      name: zn.name, zone: zn, card: ZONE_IDENTITY[zn.name], ...areaOf(zn),
      kickers: { S: 0, M: 0, L: 0, XL: 0 }, rails: 0, boxes: 0, quarters: 0, banks: 0, features: 0,
      skin: { natural: 0, builtSnow: 0, steel: 0 }, fam: { AIR: 0, JIB: 0, TRANS: 0 }, parkKickers: 0,
      verbs: new Set(), trees: 0, rocks: 0, bands: 0, buildings: 0, ids: [],
    };
  }
  for (const kind of LISTS) {
    for (const f of L[kind] || []) {
      const [x, z] = centreOf(f, kind), s = sig[zoneOf(x, z)];
      if (!s) continue;
      s.features++;
      s.ids.push(f.id);
      s.skin[skinClassOf(f, kind)]++;
      const e = idx.get(f.id);
      if (e && e.fam in s.fam) s.fam[e.fam]++;
      if (kind === 'KICKERS') { s.kickers[sizeOf(f.H)]++; if (skinOf(f) !== 'natural') s.parkKickers++; }
      if (kind === 'RAILS') { if (f.shape === 'wall') s.banks++; else s.rails++; }
      if (kind === 'BOXES') s.boxes++;
      if (kind === 'QUARTERS') { if (f.bank) s.banks++; else s.quarters++; }
      const v = verbOf(f, kind);
      if (v) s.verbs.add(v);
    }
  }
  for (const o of OBJECTS) {
    const s = o.at && sig[zoneOf(o.at[0], o.at[1])];
    if (s && (o.verb === 'pass' || o.verb === 'gate')) s.verbs.add('pass');
    if (s && o.verb === 'tap') s.verbs.add('tap');
    if (s && o.verb === 'gate' && o.set) s.verbs.add('carve'); // round 2 N4 (plan 5.3): a slalom set is a carve
  }
  for (const t of [...L.TREES, ...L.TALL_TREES, ...(L.FOREST || [])]) { const s = sig[zoneOf(t.px, t.pz)]; if (s) s.trees++; }
  for (const r of [...(L.ROCKS || []), ...(L.FEATURE_ROCKS || [])]) { const s = sig[zoneOf(r.px, r.pz)]; if (s) s.rocks++; }
  for (const b of [...(L.ROCK_BANDS || []), ...(L.FEATURE_BANDS || [])]) { const s = sig[zoneOf(b.px, b.pz)]; if (s) { s.rocks++; s.bands++; } }
  for (const b of L.SCENERY_BOXES) { const s = sig[zoneOf(b.c[0], b.c[1])]; if (s && b.H >= 2.5 && (b.sx || 0) >= 3) s.buildings++; }
  for (const s of Object.values(sig)) {
    const n = s.features || 1, nf = (s.fam.AIR + s.fam.JIB + s.fam.TRANS) || 1;
    s.share = Object.fromEntries(SKIN_CLASSES.map((c) => [c, s.skin[c] / n]));
    s.famShare = Object.fromEntries(FAMILIES.map((f) => [f, s.fam[f] / nf]));
    s.treesPerHa = s.ha ? s.trees / s.ha : 0;
    s.buildingsPerHa = s.ha ? s.buildings / s.ha : 0;
    s.vector = [...SKIN_CLASSES.map((c) => s.share[c]), ...FAMILIES.map((f) => s.famShare[f])];
  }
  return sig;
}

/** Pairs of zones that share a boundary (their rectangles touch along an edge). */
export function touchingZones() {
  const Z = L.ZONES, out = [];
  const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1;
  for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) {
    const a = Z[i], b = Z[j];
    const sideBySide = (a.px[1] === b.px[0] || b.px[1] === a.px[0]) && overlap(a.pz[0], a.pz[1], b.pz[0], b.pz[1]);
    const aboveBelow = (a.pz[1] === b.pz[0] || b.pz[1] === a.pz[0]) && overlap(Math.max(a.px[0], -500), Math.min(a.px[1], 500), Math.max(b.px[0], -500), Math.min(b.px[1], 500));
    if (sideBySide || aboveBelow) out.push([a.name, b.name]);
  }
  return out;
}

export function cosineOf(a, b) {
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? d / Math.sqrt(na * nb) : 0;
}
