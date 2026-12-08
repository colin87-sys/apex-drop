// Glacier look plan PR 4: the distant scenery's height function, authored by a seeded generator (not traced from any game data).
// Pure: no three.js, no DOM, so Node tests and tools/glacier/backdrop-preview.mjs run it. Park axes (px across, pz down the hill); heights are world y.
//
//   const B = createBackdrop({ groundAt, rect, comp })
//   B.heightAt(px, pz)   the backdrop surface: the play terrain's own border height at the seam, then the composition table's valley, shoulder
//                        ridges, mid range and far range
//   B.edgeAt(px, pz)     the play terrain's height at the nearest point of the rect's border (smoothed along it)
//
// The composition is a table (COMP below, overridable by LOOK.backdrop): where the valley runs, how high the shoulders stand, the named peaks.
// Moving a peak is a one-line change. The seam: inside `rect` the play tiles draw; outside it the height blends from the border height to the
// composition over `seam` metres, so there is no step where the tiles end (the tiles themselves are not changed).

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The default composition (park axes, metres). Peaks are { x, z, h, r, sharp }: a summit `h` m above the local base, radius `r`, `sharp` > 1 for a spire. */
export const COMP = {
  seed: 20261207,
  // the valley continues the fall line beyond the finish and curves left (toward -px); its floor is ~250 m below the finish 2.5 km out
  valley: { startZ: 1776, floorDrop: 250, dropOver: 2500, bendZ: 2200, bend: 0.00012 },
  // two shoulder ridges either side of the play area, rising above its edge
  shoulder: { from: 560, to: 1500, rise: 250, riseNoise: 110 },
  // the mid range: 6 to 8 named peaks 3 to 5 km out, 600 to 900 m above the summit
  peaks: [
    { name: 'Aiguille', x: -3600, z: -1400, h: 1000, r: 1900, sharp: 1.5 },
    { name: 'Weisshorn', x: 3300, z: -900, h: 940, r: 1800, sharp: 1.4 },
    { name: 'Gendarme', x: -4300, z: 1600, h: 930, r: 1900, sharp: 1.8 },
    { name: 'Dent Blanche', x: 3900, z: 1700, h: 880, r: 1700, sharp: 1.5 },
    { name: 'Grand Cornier', x: -3300, z: 3800, h: 780, r: 1800, sharp: 1.3 },
    { name: 'Pointe Nord', x: 3700, z: 3900, h: 820, r: 1700, sharp: 1.6 },
    { name: 'Dome', x: -800, z: -3600, h: 760, r: 2100, sharp: 1.2 }, // behind the summit
    { name: 'Matterhorn', x: 600, z: 7400, h: 1150, r: 2300, sharp: 2.0 }, // closes the valley, ahead of the rider
  ],
  // PR 5: forest (below a tree line that follows the valley floor, on slopes under 35 degrees, broken into stands by noise and cut by the lift piste),
  // the town on a levelled patch of the valley floor beyond the finish, with a frozen lake beside it, and two lift lines on the right shoulder
  forest: { above: 480, slopeMax: 0.19, slopeMaxFar: 0.34, minOut: 900 },
  town: { z: 4300, r: 430, dx: 0, lake: { dx: 330, dz: 120, r: 190 } },
  lifts: [{ a: [820, 1750], b: [1320, 900], n: 9 }, { a: [900, 2450], b: [1500, 1700], n: 8 }],
  // the far range: 8 to 14 km out, reaching 2 to 5 degrees above the horizon from the start
  far: { from: 7000, to: 14000, y: 520, yNoise: 200 },
};

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 2D value noise from a seeded lattice hash: smooth, deterministic, no tables. */
function makeNoise(seed) {
  const h = (ix, iz) => { let n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return (((n ^ (n >>> 16)) >>> 0) / 4294967296); };
  return (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

export function createBackdrop({ groundAt, rect, comp = COMP }) {
  // comp.flipZ: the play area falls toward -pz (Three Lines' Peak Park), so the composition is built in a mirrored frame (pz -> -pz) and read back
  if (comp.flipZ) {
    const I = createBackdrop({ groundAt: (x, z) => groundAt(x, -z), rect: { x0: rect.x0, x1: rect.x1, z0: -rect.z1, z1: -rect.z0 }, comp: { ...comp, flipZ: false } });
    const c = I.comp, mz = ([x, z]) => [x, -z];
    const comp2 = { ...c, peaks: c.peaks.map((p) => ({ ...p, z: -p.z })), lifts: (c.lifts || []).map((l) => ({ ...l, a: mz(l.a), b: mz(l.b) })), town: { ...c.town, z: -c.town.z, lake: { ...c.town.lake, dz: -c.town.lake.dz } } };
    return { heightAt: (x, z) => I.heightAt(x, -z), edgeAt: (x, z) => I.edgeAt(x, -z), macro: (x, z) => I.macro(x, -z), outside: (x, z) => I.outside(x, -z), comp: comp2, rect,
      forestAt: (x, y, z, s, j, f) => I.forestAt(x, y, -z, s, j, f), region: (x, z) => I.region(x, -z), floorY: (z) => I.floorY(-z), axisX: (z) => I.axisX(-z),
      townCentre: () => { const t = I.townCentre(); return [t[0], -t[1], t[2]]; }, nearLift: (x, z, w) => I.nearLift(x, -z, w), noise: I.noise };
  }
  const noise = makeNoise(comp.seed);
  const cx = (rect.x0 + rect.x1) / 2, halfW = (rect.x1 - rect.x0) / 2;
  const ridged = (x, z, oct = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(2 * noise(x * f, z * f) - 1); s += n * n * a; f *= 2.05; a *= 0.5; } return s; }; // 0..~1

  // the play terrain's height along its border, sampled every 32 m, smoothed (so a kicker at the edge never becomes a spike)
  const PER = [];
  { const step = 32, add = (x, z) => PER.push({ x, z, y: groundAt(clamp(x, rect.x0 + 4, rect.x1 - 4), clamp(z, rect.z0 + 4, rect.z1 - 4)) });
    for (let x = rect.x0; x < rect.x1; x += step) add(x, rect.z0);
    for (let z = rect.z0; z < rect.z1; z += step) add(rect.x1, z);
    for (let x = rect.x1; x > rect.x0; x -= step) add(x, rect.z1);
    for (let z = rect.z1; z > rect.z0; z -= step) add(rect.x0, z);
    const n = PER.length, src = PER.map((p) => p.y);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = -6; k <= 6; k++) s += src[(i + k + n) % n]; PER[i].y = s / 13; } }
  const edgeAt = (px, pz) => {
    // nearest border point (the rect's clamp), then the nearest sampled border vertex
    const qx = clamp(px, rect.x0, rect.x1), qz = clamp(pz, rect.z0, rect.z1);
    const dl = qx - rect.x0, dr = rect.x1 - qx, dt = qz - rect.z0, db = rect.z1 - qz, m = Math.min(dl, dr, dt, db);
    let x = qx, z = qz;
    if (m === dt) z = rect.z0; else if (m === dr) x = rect.x1; else if (m === db) z = rect.z1; else x = rect.x0;
    let y = 0;
    // perimeter index directly
    const step = 32, w = rect.x1 - rect.x0, h = rect.z1 - rect.z0, nx = Math.ceil(w / step), nz = Math.ceil(h / step);
    let t; // the perimeter coordinate in sample units, interpolated (a staircase here would show as rock facets)
    if (z === rect.z0) t = (x - rect.x0) / step;
    else if (x === rect.x1) t = nx + (z - rect.z0) / step;
    else if (z === rect.z1) t = nx + nz + (rect.x1 - x) / step;
    else t = 2 * nx + nz + (rect.z1 - z) / step;
    const n = PER.length; t = ((t % n) + n) % n;
    const i0 = Math.floor(t), f = t - i0;
    y = PER[i0 % n].y + (PER[(i0 + 1) % n].y - PER[i0 % n].y) * f;
    return y;
  };

  // the valley axis and floor
  const V = comp.valley, play = (pz) => groundAt(cx, clamp(pz, rect.z0 + 4, rect.z1 - 4));
  // a smoothed play-slope centreline, so the macro follows the fall line
  const CL = []; for (let z = rect.z0; z <= rect.z1; z += 64) { let s = 0; for (let k = -3; k <= 3; k++) s += play(z + k * 32); CL.push(s / 7); }
  const slope = (pz) => { const t = clamp((pz - rect.z0) / 64, 0, CL.length - 1.001), i = Math.floor(t); return lerp(CL[i], CL[i + 1], t - i); };
  const axisX = (pz) => cx - (pz > V.bendZ ? V.bend * (pz - V.bendZ) * (pz - V.bendZ) : 0);
  const floorY = (pz) => {
    if (pz < rect.z0) return Math.max(slope(rect.z0) - 0.35 * (rect.z0 - pz), -900); // behind the summit the mountain falls away
    const s = slope(Math.min(pz, rect.z1));
    return pz <= V.startZ ? s : Math.min(s, slope(V.startZ)) - V.floorDrop * smooth(V.startZ, V.startZ + V.dropOver, pz);
  };

  function macro(px, pz) {
    const ax = axisX(pz), u = px - ax, au = Math.abs(u);
    let y = floorY(pz);
    // the valley trough: the walls start where the play area's walls end, so the shoulders rise out of the border
    const rise = comp.shoulder.rise + (noise(pz * 0.0011, 3.1) - 0.5) * comp.shoulder.riseNoise;
    const wall = smooth(comp.shoulder.from + halfW - 160, comp.shoulder.to + halfW + 700, au);
    y += rise * wall + 0.12 * Math.max(0, au - halfW) * 0.4 * wall;
    // ridged detail, strongest on the walls and peaks
    y += (ridged(px * 0.0016, pz * 0.0016) - 0.35) * (60 + 260 * wall);
    y += (ridged(px * 0.006 + 9.7, pz * 0.006 - 4.2, 4) - 0.35) * (14 + 50 * wall);
    // the named peaks
    let pk = 0;
    for (const p of comp.peaks) {
      const r = Math.hypot(px - p.x, pz - p.z) / p.r;
      if (r >= 1) continue;
      const cone = Math.pow(1 - r, p.sharp);
      const crag = 0.75 + 0.5 * ridged((px - p.x) * 0.0021, (pz - p.z) * 0.0021, 4); // rock ribs on the flanks
      pk = Math.max(pk, p.h * cone * crag);
    }
    y += pk;
    // the far range
    const f = comp.far, dx = px - cx, dz = pz - (rect.z0 + rect.z1) / 2, dc = Math.hypot(dx, dz), fw = smooth(f.from, f.from + 1800, dc);
    if (fw > 0) {
      // ridgelines with gaps: the height varies with the bearing (so some directions are open sky) and with ridged detail
      const cA = dx / (dc || 1), sA = dz / (dc || 1);
      const far = f.y + (noise(cA * 3.1 + 7, sA * 3.1 + 2) - 0.5) * f.yNoise * 2.4 + (ridged(px * 0.0009 + 40, pz * 0.0009, 4) - 0.4) * f.yNoise;
      y = lerp(y, Math.max(y, far), fw);
    }
    return y;
  }

  /** Distance outside the rect (0 inside). */
  const outside = (px, pz) => Math.hypot(Math.max(rect.x0 - px, 0, px - rect.x1), Math.max(rect.z0 - pz, 0, pz - rect.z1));
  const SEAM = 420;
  const TW = comp.town, townX = () => axisX(TW.z) + (TW.dx || 0), townY = floorY(TW.z) + 2;
  function heightAt(px, pz) {
    const d = outside(px, pz);
    let m = macro(px, pz);
    { const dt = Math.hypot(px - townX(), pz - TW.z); if (dt < TW.r * 2.2) m = lerp(townY, m, smooth(TW.r * 0.9, TW.r * 2.2, dt)); } // the town's levelled patch
    if (d >= SEAM) return m;
    const e = edgeAt(px, pz) + (noise(px * 0.01, pz * 0.01) - 0.5) * 6 * smooth(0, 60, d);
    return lerp(e, m, smooth(0, SEAM, d));
  }
  // forest: 1 where a face at (px, y, pz) with `slope` (1 - normal.y) and a per-face random `jit` in 0..1 stands in trees
  const dSeg = (px, pz, a, b) => { const abx = b[0] - a[0], abz = b[1] - a[1], t = clamp(((px - a[0]) * abx + (pz - a[1]) * abz) / (abx * abx + abz * abz), -0.1, 1.1); return Math.hypot(px - a[0] - abx * t, pz - a[1] - abz * t); };
  const F = comp.forest;
  const nearLift = (px, pz, w) => (comp.lifts || []).some((l) => dSeg(px, pz, l.a, l.b) < w);
  function forestAt(px, y, pz, slope, jit, far = false) {
    if (slope > (far ? F.slopeMaxFar : F.slopeMax)) return 0; // the coarse far faces carry more noise slope than the real ground
    const line = floorY(pz) + F.above + (noise(px * 0.0016, pz * 0.0016) - 0.5) * 140 + (jit - 0.5) * 55; // the saw-tooth top edge
    if (y > line) return 0;
    if (noise(px * 0.0045 + 11, pz * 0.0045) < 0.3) return 0; // clearings
    if (noise(px * 0.022 + 5, pz * 0.0016 - 8) < 0.26) return 0; // avalanche lanes: long across, short down the hill
    if (nearLift(px, pz, 48)) return 0; // the piste cut
    const dl = Math.hypot(px - townX(), pz - TW.z); if (dl < TW.r * 1.15) return 0;
    return 1;
  }
  const region = (px, pz) => { const L = TW.lake, dl = Math.hypot(px - townX() - L.dx, pz - TW.z - L.dz); return dl < L.r ? 'lake' : null; };
  return { heightAt, edgeAt, macro, outside, comp, rect, forestAt, region, floorY, axisX, townCentre: () => [townX(), TW.z, townY], nearLift, noise };
}
