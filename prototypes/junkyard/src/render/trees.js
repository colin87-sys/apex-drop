// Stylised frosted trees, all instanced: birches (thin dark trunk with 5 to 7 squashed white-lilac puffs),
// snowy firs (four stacked cones with white caps), and tall bare birches whose branch structure throws lacy
// shadows across the left of the park. Positions come from layout.TREES, layout.TALL_TREES and layout.FOREST (the
// zone islands' scatter, zone themes Z1), and the rocks of layout.ROCKS and ROCK_BANDS (render/rocks.js) join the
// same list so one call draws the whole forest.
//
// Zone themes Z1 (FABLE-ZONE-THEMES-PLAN 5.3): birches and firs have three levels of detail: the full tree under
// TREE_LOD_NEAR m, a low tree to TREE_LOD_FAR m (the fir: two five-sided cones), and a card of two crossed triangles
// beyond (PEAK PARK: a 14-triangle far fir instead of the card, thinned out with distance: firThin). Trees are grouped in TREE_BLOCK m blocks; a block outside the camera's view (and further than
// BLOCK_KEEP m, so a tree behind the camera still casts into the near shadow) is skipped whole.
//
// Each bare birch exists twice: a light visible mesh (trunk, limbs and branches) and a denser caster mesh
// only on the shadow layer (the same skeleton plus twigs and frost clumps, thickened so every branch is at
// least a shadow-map texel wide). The caster is drawn once, into the one-time shadow map, and never on screen.
import * as THREE from 'three';
import { PropBuilder, lin } from './props/builder.js';
import { createJunkMaterial } from './junk.js';
import { TREES, TALL_TREES, FOREST, LINESIDE_TREES } from '../park/layout.js';
import { buildRocks } from './rocks.js';
import { snowAt } from '../park/terrain.js';
import { PALETTE } from '../config.js';
import { CAST_LAYER } from './shadows.js';
import { OBJECT_TREES } from './props/objects.js';
import { LOOK } from './look.js';
import { plantYardEdgeTrees } from './yardScenery.js';
import { classValue } from './peak/propsShading.js';
import { firV3Geometry } from './peak/fir.js';

// PEAK PARK AAA (LOOK.aaa.props, PLAN_REV2 R2.4.4): fir v2, the fir cap, the rocks' class; WP7's generated fir (render/peak/firModel.js) when the file
// exists and PROPS.firModel asks for it (the glob is empty without the file, and in Node)
let FIR_MODEL = {};
try { FIR_MODEL = import.meta.glob('./peak/firModel.js'); } catch { FIR_MODEL = {}; }
const AAA_PROPS = () => LOOK?.aaa?.props || null;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const _up = new THREE.Vector3(0, 1, 0);
/** An open tapered tube from a to b (radius ra at a, rb at b) with `seg` sides. */
function tube(pb, a, b, ra, rb, seg, opts) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(rb, ra, d.length(), seg, 1, true);
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(_up, d.clone().normalize()),
    new THREE.Vector3(1, 1, 1)));
  pb.add(g, opts);
}

/** A direction `elev` radians above the horizon at azimuth `az`. */
const dirAt = (az, elev) => new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));

/**
 * The skeleton of one tall bare birch (about 18 m): a leaning trunk in three bends, 13 limbs spiralling up it,
 * three branches on each limb and three twigs on each branch. Returns lists of segments [a, b, ra, rb].
 */
function bareSkeleton(seed) {
  const r = rng(seed);
  const Ht = 18;
  const trunk = [], limbs = [], branches = [], twigs = [], tips = [];
  let p = new THREE.Vector3(0, -0.6, 0);
  const lean = new THREE.Vector3((r() - 0.5) * 0.08, 1, (r() - 0.5) * 0.08).normalize();
  const trunkPts = [p.clone()];
  for (let i = 1; i <= 3; i++) {
    const q = new THREE.Vector3(lean.x * Ht * i / 3 + (r() - 0.5) * 0.5, Ht * i / 3, lean.z * Ht * i / 3 + (r() - 0.5) * 0.5);
    trunkPts.push(q);
  }
  const trunkR = (y) => 0.34 - 0.27 * Math.min(1, Math.max(0, y / Ht));
  for (let i = 0; i < 3; i++) trunk.push([trunkPts[i], trunkPts[i + 1], trunkR(trunkPts[i].y), trunkR(trunkPts[i + 1].y)]);
  const onTrunk = (y) => {
    const t = Math.min(0.999, Math.max(0, (y + 0.6) / (Ht + 0.6))) * 3;
    const i = Math.floor(t);
    return trunkPts[i].clone().lerp(trunkPts[i + 1], t - i);
  };
  const nLimbs = 13;
  for (let i = 0; i < nLimbs; i++) {
    const y = 4.5 + (i / (nLimbs - 1)) * (Ht - 5.5) + (r() - 0.5) * 0.6;
    const az = i * 2.399 + r() * 0.6;
    const elev = 0.5 + r() * 0.45 + (y / Ht) * 0.25;
    const len = (6.2 - 3.6 * (y - 4.5) / (Ht - 5.5)) * (0.8 + r() * 0.35);
    const a = onTrunk(y);
    // two segments, the outer one drooping a little
    const d1 = dirAt(az, elev), d2 = dirAt(az + (r() - 0.5) * 0.4, elev - 0.25 - r() * 0.2);
    const m = a.clone().addScaledVector(d1, len * 0.55), b = m.clone().addScaledVector(d2, len * 0.45);
    const r0 = 0.11 * (1 - 0.4 * y / Ht);
    limbs.push([a, m, r0, r0 * 0.6], [m, b, r0 * 0.6, r0 * 0.25]);
    for (let k = 0; k < 3; k++) {
      const t = 0.35 + k * 0.25 + r() * 0.1;
      const s = t < 0.55 ? a.clone().lerp(m, t / 0.55) : m.clone().lerp(b, (t - 0.55) / 0.45);
      const baz = az + (k % 2 ? 1 : -1) * (0.5 + r() * 0.6);
      const bl = len * (0.42 - 0.12 * t) * (0.8 + r() * 0.4);
      const bd = dirAt(baz, elev - 0.1 + (r() - 0.4) * 0.7);
      const e = s.clone().addScaledVector(bd, bl);
      branches.push([s, e, r0 * 0.4, r0 * 0.15]);
      tips.push(e);
      for (let w = 0; w < 3; w++) {
        const tt = 0.3 + w * 0.3;
        const ws = s.clone().lerp(e, tt);
        const wd = dirAt(baz + (w - 1) * 0.9 + (r() - 0.5) * 0.4, elev + (r() - 0.3) * 0.9);
        twigs.push([ws, ws.clone().addScaledVector(wd, bl * (0.35 + r() * 0.25)), 0.02, 0.01]);
      }
    }
  }
  return { trunk, limbs, branches, twigs, tips };
}

function bareBirchGeometry(seed, caster, lo = false) {
  const sk = bareSkeleton(seed);
  const pb = new PropBuilder();
  const bark = { colour: lin(PALETTE.birchTrunk), cap: 1, ink: false };
  // in the caster every part is at least ~a shadow texel thick: frost on the branches makes them read heavier
  const thick = (rr, min) => (caster ? Math.max(min, rr * 1.4) : rr);
  // the far version (lo) has fewer sides on every tube
  for (const [a, b, ra, rb] of sk.trunk) tube(pb, a, b, thick(ra, 0.14), thick(rb, 0.12), caster ? 5 : lo ? 4 : 6, bark);
  for (const [a, b, ra, rb] of sk.limbs) tube(pb, a, b, thick(ra, 0.1), thick(rb, 0.085), caster ? 4 : lo ? 3 : 5, bark);
  for (const [a, b, ra, rb] of sk.branches) tube(pb, a, b, thick(ra, 0.075), thick(rb, 0.065), caster || lo ? 3 : 4, bark);
  if (caster) {
    for (const [a, b] of sk.twigs) tube(pb, a, b, 0.05, 0.045, 3, bark);
    // frost clumps at the branch tips and part way along the limbs
    const r = rng(seed + 99);
    for (const tp of sk.tips) {
      const g = new THREE.IcosahedronGeometry(0.16 + r() * 0.16, 0);
      g.scale(1.3, 0.6, 1.3);
      g.translate(tp.x, tp.y, tp.z);
      pb.add(g, bark);
    }
  }
  return pb.build().geo;
}

function birchGeometry(lo = false) {
  const pb = new PropBuilder();
  const trunk = lin(PALETTE.birchTrunk);
  pb.rod(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0.1, 7.2, 0.05), 0.13, { colour: trunk, cap: 0 }, lo ? 4 : 6, 0.04);
  pb.rod(new THREE.Vector3(0.05, 3.4, 0), new THREE.Vector3(1.3, 5.2, 0.3), 0.05, { colour: trunk, cap: 0 }, lo ? 3 : 5, 0.02);
  pb.rod(new THREE.Vector3(0.05, 4.2, 0), new THREE.Vector3(-1.1, 5.8, -0.4), 0.05, { colour: trunk, cap: 0 }, lo ? 3 : 5, 0.02);
  const puffs = [[0.1, 7.3, 0, 1.25], [1.2, 5.6, 0.3, 1.0], [-1.0, 6.1, -0.4, 1.05], [0.5, 4.6, -0.8, 0.85], [-0.4, 4.9, 0.8, 0.85], [0.2, 6.2, 0.9, 0.9], [-0.2, 8.2, -0.1, 0.8]];
  puffs.forEach(([x, y, z, r], i) => {
    // the three small inner puffs are mostly hidden by the big ones: one subdivision less (triangle budget)
    // far away (lo) every puff has no subdivision
    const g = new THREE.IcosahedronGeometry(r, r < 0.9 || lo ? 0 : 1);
    g.scale(1.25, 0.78, 1.25);
    g.translate(x, y, z);
    pb.add(g, { colour: lin(i % 2 ? '#EFEEF8' : '#F8F8FD'), cap: 1, flat: true });
  });
  return pb.build().geo;
}

function firGeometry() {
  const pb = new PropBuilder();
  pb.rod(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, 2.0, 0), 0.22, { colour: lin(PALETTE.birchTrunk), cap: 0 }, 6, 0.18);
  const tiers = [[1.4, 2.1, 3.0], [3.2, 1.7, 2.7], [4.8, 1.3, 2.4], [6.3, 0.85, 2.1]];
  tiers.forEach(([y, r, h], i) => {
    const g = new THREE.ConeGeometry(r, h, 9, 1);
    g.translate(0, y + h / 2, 0);
    g.rotateY(i * 0.7);
    pb.add(g, { colour: lin(PALETTE.firGreen), cap: 1, flat: true });
  });
  return pb.build().geo;
}

/** Fir v2 (PEAK PARK AAA, PLAN_REV2 R2.4.4): `tiers` overlapping boughs, each a ring of `sides` round the trunk: a crown (the tier's tip to its shoulder,
 *  about 36 degrees: holds snow), a skirt (to 0.86 R, still snowy), a drooping hem (about 60 degrees, to a spiky edge: alternate sides reach out
 *  further; green with a little snow where the detail height lets it) and (`under`) the bough's underside back in to the trunk (dark green). Vertex
 *  colour: the green, darker toward the trunk, under the boughs and low on the tree; class 'foliage', the trunk 'bark'. The tiers overlap (a tier's
 *  hem hangs past the next one's shoulder), so the silhouette is a ragged cone, not stacked drums. 12 sides, 6 tiers: ~520 triangles; lo
 *  (4 tiers, 8 sides, the skirt one band, no underside, no trunk): 96. */
export function firV2Geometry({ tiers = 6, sides = 12, under = true, trunk = true, skirt = true, green = '#285F66', deep = '#143238', seed = 7 } = {}) {
  const pb = new PropBuilder(), r = rng(seed), G = lin(green), D = lin(deep), out = new THREE.Color();
  if (trunk) pb.rod(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, 2.4, 0), 0.24, { colour: lin('#3B2C26'), cap: 0, rust: classValue('bark') }, 6, 0.16);
  const H = 8.8, y0 = 1.0, step = (H - y0) / (tiers + 0.35);
  for (let t = 0; t < tiers; t++) {
    const k = t / Math.max(1, tiers - 1), R = 2.5 * (1 - 0.8 * k) + 0.3, h = (1.75 + 0.55 * (1 - k)) * (6 / tiers) ** 0.5;
    const top = y0 + step * (t + 1.35) + (t === tiers - 1 ? 0.5 : 0), rot = t * 2.4 + r() * 0.6, pos = [];
    const ring = (rad, y, jit, spike = 0) => {
      const a = [];
      for (let i = 0; i < sides; i++) {
        const ang = rot + ((i + (r() - 0.5) * 0.25) / sides) * Math.PI * 2, rr = rad * (1 + (r() - 0.5) * jit + (i % 2 ? -spike : spike)), yy = y + (r() - 0.5) * jit * h;
        a.push([Math.cos(ang) * rr, yy, Math.sin(ang) * rr]);
      }
      return a;
    };
    const apex = [0, top, 0], shoulder = ring(R * 0.58, top - h * 0.42, 0.1), mid = ring(R * 0.84, top - h * 0.6, 0.1, 0.04);
    const hem = ring(R, top - h * 1.06, 0.12, 0.1), inner = ring(R * 0.16, top - h * 0.62, 0.05);
    const tri = (a, b, c) => pos.push(...a, ...b, ...c), quad = (A, B, i, j) => { tri(A[i], A[j], B[j]); tri(A[i], B[j], B[i]); };
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      tri(apex, shoulder[j], shoulder[i]);
      if (skirt) { quad(shoulder, mid, i, j); quad(mid, hem, i, j); } else quad(shoulder, hem, i, j);
      if (under) quad(hem, inner, i, j);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // colour: the green; darker toward the trunk, under the boughs, low on the tree
    pb.add(g, { flat: true, cap: 1, ink: false, rust: classValue('foliage'), colour: (p, n) => {
      const toTrunk = 1 - Math.min(1, Math.hypot(p.x, p.z) / Math.max(0.3, R)), below = n.y < -0.05 ? 1 : 0;
      return out.copy(G).lerp(D, Math.min(1, 0.5 * toTrunk + 0.7 * below + 0.3 * (1 - k))).clone();
    } });
  }
  return pb.build().geo;
}

/** The far fir: two stacked five-sided cones, no trunk (about 20 triangles). */
function firLowGeometry() {
  const pb = new PropBuilder();
  [[1.0, 2.0, 3.8], [3.8, 1.35, 3.6]].forEach(([y, r, h], i) => {
    const g = new THREE.ConeGeometry(r, h, 5, 1, true);
    g.translate(0, y + h / 2, 0);
    g.rotateY(i * 0.6);
    pb.add(g, { colour: lin(PALETTE.firGreen), cap: 1, flat: true });
  });
  return pb.build().geo;
}

/** A card: two crossed upright triangles (2 triangles), the silhouette of a tree `h` m tall and `w` m wide. */
export function cardGeometry(w, h, y0, colour, fir = true) {
  const pb = new PropBuilder();
  // PEAK PARK AAA: the far fir cards (here and backdrop/build.js's forest cards) in PROPS.firCard, class 'foliage': a blue-teal that stays lavender
  // under the haze (the old green-grey came out ~(172,172,197), B - R 25)
  const AP = fir ? AAA_PROPS() : null, cls = AP ? { rust: classValue('foliage') } : {};
  if (AP?.firCard) colour = AP.firCard;
  for (const a of [0, Math.PI / 2]) {
    const g = new THREE.BufferGeometry();
    const c = Math.cos(a), sn = Math.sin(a);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2 * c, y0, -w / 2 * sn, w / 2 * c, y0, w / 2 * sn, 0, y0 + h, 0], 3));
    g.computeVertexNormals();
    pb.add(g, { colour: lin(colour), cap: 0, ink: false, ...cls });
  }
  return pb.build().geo;
}

export function buildTrees() {
  // the world objects' trees (the Lone Birch, the firs to pass and the fir gates) join the instancing
  // the Yard look pass: render-only stands outside the hard edges (yardScenery.js); never read by the sim
  const EDGE = LOOK?.edgeTrees && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('scenery') === '0') ? plantYardEdgeTrees([...TREES, ...FOREST]) : [];
  const birches = [...EDGE.filter((t) => t.kind === 'birch'), ...TREES.filter((t) => t.kind === 'birch'), ...FOREST.filter((t) => t.kind === 'birch'), ...OBJECT_TREES.filter((t) => t.kind === 'birch'), ...LINESIDE_TREES.filter((t) => t.kind === 'birch')];
  const firs = [...EDGE.filter((t) => t.kind === 'fir'), ...TREES.filter((t) => t.kind === 'fir'), ...TALL_TREES.filter((t) => t.kind === 'tallFir'), ...FOREST.filter((t) => t.kind === 'fir'), ...OBJECT_TREES.filter((t) => t.kind === 'fir'), ...LINESIDE_TREES.filter((t) => t.kind === 'fir')];
  const out = [];
  // `vary` (PEAK PARK AAA firs): each tree its own height (0.86-1.22 of its scale) and a lean of up to 4 degrees, from a hash of its place, so
  // one geometry does not read as a row of copies (drawn only: the sim's trees keep their place and radius)
  const make = (geo, list, mat, name, vary = false) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), ax = new THREE.Vector3();
    list.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot);
      s.setScalar(t.scale);
      if (vary) {
        const h1 = Math.abs(Math.sin(t.px * 12.9898 + t.pz * 78.233) * 43758.5453) % 1, h2 = Math.abs(Math.sin(t.px * 39.3468 + t.pz * 11.135) * 24634.6345) % 1;
        s.y *= 0.86 + 0.36 * h1; s.x *= 0.94 + 0.14 * h2; s.z = s.x;
        ax.set(Math.cos(h2 * 6.2832), 0, Math.sin(h2 * 6.2832));
        q.premultiply(q2.setFromAxisAngle(ax, (h1 - 0.5) * 0.14));
      }
      p.set(t.px, snowAt(t.px, t.pz) - 0.2, -t.pz);
      m.setMatrixAt(i, new THREE.Matrix4().compose(p, q, s));
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.name = name;
    out.push(m);
    return m;
  };
  // Level of detail: a tree further than TREE_LOD_NEAR from the camera draws from a second instanced mesh with a
  // simpler geometry, and one further than TREE_LOD_FAR from a third, a card (updateTreeLod, every frame). All start
  // with every tree in the full mesh, which is what the one-time shadow render sees.
  const withLod = (hi, loGeo, list, cardGeo = null) => {
    const extra = (geo, tag) => {
      const m = new THREE.InstancedMesh(geo, hi.material, list.length);
      m.name = `${hi.name}:${tag}`;
      m.count = 0;
      m.frustumCulled = false;
      out.push(m);
      return m;
    };
    const lo = extra(loGeo, 'far');
    const card = cardGeo ? extra(cardGeo, 'card') : null;
    hi.frustumCulled = false; // the counts change every frame; blocks out of view are skipped by updateTreeLod
    const mats = list.map((_, i) => { const m = new THREE.Matrix4(); hi.getMatrixAt(i, m); return m; });
    const pos = mats.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
    hi.userData.lod = { lo, card, mats, pos, blocks: treeBlocks(pos, list) };
  };
  // birch puffs are all frost: every face takes the snow palette (the trunk has no cap and stays dark)
  const birchMesh = make(birchGeometry(), birches, createJunkMaterial({ capThreshold: -2, name: 'Birch' }), 'birches');
  withLod(birchMesh, birchGeometry(true), birches, cardGeometry(3.6, 8.4, -0.3, '#E9E8F3', false));
  const AP = AAA_PROPS(), v2 = AP?.fir === 'v2', v3 = AP?.fir === 'v3', fg = AP?.firGreen, fd = AP?.firDeep, ft = AP?.firTip;
  const firGeo = (lod) => firV3Geometry({ lod, green: fg, deep: fd, tip: ft });
  const firMesh = make(v3 ? firGeo(0) : v2 ? firV2Geometry({ green: fg, deep: fd }) : firGeometry(), firs, createJunkMaterial({ capThreshold: AP?.firCap ?? LOOK?.trees?.firCap ?? 0.42, name: 'Fir' }), 'firs', v3);
  firMesh.layers.enable(CAST_LAYER);
  withLod(firMesh, v3 ? firGeo(1) : v2 ? firV2Geometry({ tiers: 4, sides: 8, under: false, trunk: false, skirt: false, green: fg, deep: fd }) : firLowGeometry(), firs, v3 ? firGeo(2) : cardGeometry(4.0, 8.2, 0.6, LOOK?.trees?.firCard ?? PALETTE.firGreen));
  if (v3 && AP.firLod) { firMesh.userData.lod.near = AP.firLod[0]; firMesh.userData.lod.far = AP.firLod[1]; } // (the full fir a little further out than the shared 45 m)
  if (v3 && AP.firFar) firMesh.userData.lod.thin = firThin(firs, AP.firFar); // the far firs thin out with distance, the lone ones first (PEAK PARK only)
  // (?fir=gen / ?fir=v2: the P07 / P09 side by side, R2.5's gate)
  const firQ = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('fir') : null;
  if ((firQ ? firQ === 'gen' : AP?.firModel === 'gen_fir') && AP && FIR_MODEL['./peak/firModel.js']) useGenFir(firMesh, AP);
  // tall bare birches: three skeletons; the branches carry frost on their upper faces
  const bareMat = createJunkMaterial({ capThreshold: 0.35, name: 'Bare birch' });
  for (let v = 0; v < 3; v++) {
    const list = TALL_TREES.filter((t) => t.kind === 'bare' && t.variant === v);
    if (!list.length) continue;
    const bare = make(bareBirchGeometry(101 + v * 37, false), list, bareMat, `bare:${v}`);
    withLod(bare, bareBirchGeometry(101 + v * 37, false, true), list);
    const caster = make(bareBirchGeometry(101 + v * 37, true), list, bareMat, `bare:${v}:caster`);
    caster.layers.set(CAST_LAYER);
  }
  const rocks = buildRocks();
  // PEAK PARK AAA: the rocks are the rock class (junk.x; junk.js shades them with the shared rock texture)
  if (AP) for (const m of rocks) { const j = m.geometry.getAttribute('junk'); if (j) { for (let i = 0; i < j.count; i++) j.setX(i, classValue('rock')); j.needsUpdate = true; } }
  out.push(...rocks);
  return out;
}

/** WP7's generated fir (render/peak/firModel.js loadGenFir() -> { lod0, lod1, map }: 1 m tall, base at 0, uv into one atlas): swapped into the fir
 *  meshes when it loads (same material, same instances); until then, or if it fails, fir v2 stays. The junk material has no map, so the atlas
 *  (gen_fir_md.png) is baked to vertex colour (per vertex, nearest texel) and the model scaled to PROPS.genFirHeight; class 'foliage'. */
function useGenFir(firMesh, P) {
  const H = P.genFirHeight ?? 9.0;
  const bake = (geo, img) => {
    const g = geo.clone(); g.scale(H, H, H);
    const n = g.getAttribute('position').count, uv = g.getAttribute('uv'), col = new Float32Array(n * 3), junk = new Float32Array(n * 3);
    let px = null, W = 0, Hh = 0;
    if (img) { const c = document.createElement('canvas'); W = c.width = img.width; Hh = c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); px = x.getImageData(0, 0, W, Hh).data; }
    const tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      if (px && uv) { const u = Math.min(W - 1, Math.max(0, Math.floor(uv.getX(i) * W))), v = Math.min(Hh - 1, Math.max(0, Math.floor((1 - uv.getY(i)) * Hh))), o = (v * W + u) * 4; tmp.setRGB(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255, THREE.SRGBColorSpace); }
      else tmp.set(lin(P.firGreen || '#285F66'));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      junk[i * 3] = classValue('foliage'); junk[i * 3 + 2] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('junk', new THREE.BufferAttribute(junk, 3));
    g.setAttribute('move', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  };
  const image = () => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'assets/peak/gen_fir_md.png'; });
  const p = FIR_MODEL['./peak/firModel.js']().then((mod) => Promise.all([mod.loadGenFir(), image()])).then(([fir, img]) => {
    if (!fir?.lod0) return;
    firMesh.geometry = bake(fir.lod0, img);
    if (fir.lod1 && firMesh.userData.lod?.lo) firMesh.userData.lod.lo.geometry = bake(fir.lod1, img);
  }).catch((e) => console.warn('gen_fir: kept fir v2', e));
  firMesh.userData.genFir = p;
}

/** PEAK PARK's far firs (PROPS.firFar): the distance past which each tree is left out, by how many others stand within F.near m of it: a lone tree
 *  goes first (F.lone m), a tree inside a stand stays longest (F.stand m), each with its own share of F.jitter either way. Returns
 *  { gone2, from, min }: the squared distance per tree, the share of it from which the tree starts to shrink, and the size it has shrunk to at the end. */
export function firThin(list, F) {
  const cell = F.near, grid = new Map(), key = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  list.forEach((t, i) => { const k = key(t.px, t.pz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const gone2 = new Float32Array(list.length);
  list.forEach((t, i) => {
    let n = 0;
    const cx = Math.floor(t.px / cell), cz = Math.floor(t.pz / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grid.get(`${cx + a},${cz + b}`) || []) if (j !== i && Math.hypot(list[j].px - t.px, list[j].pz - t.pz) < cell) n++;
    const g = Math.min(1, Math.max(0, (n - F.few) / Math.max(1, F.many - F.few))), h = Math.abs(Math.sin(t.px * 91.3458 + t.pz * 47.9898) * 43758.5453) % 1;
    const d = (F.lone + (F.stand - F.lone) * g) * (1 + (h * 2 - 1) * F.jitter);
    gone2[i] = d * d;
  });
  return { gone2, from: 1 - F.band, min: F.min };
}

export const TREE_LOD_NEAR = 45; // m from the camera: the full tree
export const TREE_LOD_FAR = 220; // m: the low tree; a card beyond
export const TREE_BLOCK = 256; // m: trees are culled in square blocks of this size
const BLOCK_KEEP = 80; // m: a block this close to the camera is kept even out of view (its trees cast into the near shadow)

/** Blocks of TREE_BLOCK m: { idx: [instance indices], c: centre, r: radius } (the radius covers the tree heights). */
function treeBlocks(pos, list) {
  const map = new Map();
  pos.forEach((p, i) => {
    const key = `${Math.floor(p.x / TREE_BLOCK)},${Math.floor(p.z / TREE_BLOCK)}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  });
  return [...map.values()].map((idx) => {
    const box = new THREE.Box3();
    for (const i of idx) { box.expandByPoint(pos[i]); box.expandByPoint(pos[i].clone().setY(pos[i].y + 20 * (list[i].scale || 1))); }
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    return { idx, sphere };
  });
}

const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _dir = new THREE.Vector3(), _thin = new THREE.Matrix4(), _one = new THREE.Sphere();
// (perf plan stage 2) the last pass's camera: the lists are rebuilt (and the instance matrices uploaded) only when the
// camera has moved 2 m or more, turned 5 degrees or more, or zoomed 2% or more (the chase camera's speed zoom)
const LOD_MOVE = 2, LOD_TURN_COS = Math.cos((5 * Math.PI) / 180);
const lodCam = new WeakMap(); // meshes array -> { pos, dir, p0, p5 }
/** Trees near the camera go to the full meshes, the middle distance to the low ones, the rest to the cards; blocks
 * out of view are left out. Called every frame; it does the work only when the view changed (above). */
export function updateTreeLod(meshes, camera) {
  const c = camera.position;
  camera.getWorldDirection(_dir);
  const pe = camera.projectionMatrix.elements;
  let last = lodCam.get(meshes);
  if (last && last.pos.distanceToSquared(c) < LOD_MOVE * LOD_MOVE && last.dir.dot(_dir) > LOD_TURN_COS && Math.abs(last.p0 / pe[0] - 1) < 0.02 && Math.abs(last.p5 / pe[5] - 1) < 0.02) return;
  if (!last) { last = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), p0: 0, p5: 0 }; lodCam.set(meshes, last); }
  last.pos.copy(c); last.dir.copy(_dir); last.p0 = pe[0]; last.p5 = pe[5];
  _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_pv);
  const near20 = TREE_LOD_NEAR * TREE_LOD_NEAR, far20 = TREE_LOD_FAR * TREE_LOD_FAR;
  for (const hi of meshes) {
    const L = hi.userData.lod;
    if (!L) continue;
    const near2 = L.near ? L.near * L.near : near20, far2 = L.far ? L.far * L.far : far20;
    let n = 0, f = 0, k = 0;
    const T = L.thin || null;
    for (const b of L.blocks) {
      if (!_frustum.intersectsSphere(b.sphere) && b.sphere.distanceToPoint(c) > BLOCK_KEEP) continue;
      for (const i of b.idx) {
        const d2 = L.pos[i].distanceToSquared(c);
        if (d2 < near2) hi.setMatrixAt(n++, L.mats[i]);
        else if (d2 < far2 || !L.card) L.lo.setMatrixAt(f++, L.mats[i]);
        else if (!T) L.card.setMatrixAt(k++, L.mats[i]);
        else if (d2 < T.gone2[i]) {
          // (PEAK PARK's far firs, firThin) a far fir out of view is left out tree by tree (a block is 256 m: most of a block in view is not); the
          // margin covers the 5 degrees the camera may turn before the next pass. Over the last part of its distance the tree shrinks where it
          // stands, then is left out
          _one.center.copy(L.pos[i]); _one.radius = 16 + Math.sqrt(d2) * 0.11;
          if (!_frustum.intersectsSphere(_one)) continue;
          const u = (Math.sqrt(d2 / T.gone2[i]) - T.from) / (1 - T.from);
          if (u <= 0) L.card.setMatrixAt(k++, L.mats[i]);
          else { const s = 1 - (1 - T.min) * u, e = _thin.copy(L.mats[i]).elements; for (let q = 0; q < 11; q++) if ((q & 3) !== 3) e[q] *= s; L.card.setMatrixAt(k++, _thin); }
        }
      }
    }
    hi.count = n; L.lo.count = f;
    hi.instanceMatrix.needsUpdate = true; L.lo.instanceMatrix.needsUpdate = true;
    if (L.card) { L.card.count = k; L.card.instanceMatrix.needsUpdate = true; }
  }
}
