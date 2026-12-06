// APEX DROP next — canyon kit (WS6): deterministic scatter, one 40 m chunk of track at a time.
//
// buildChunk(env, ci) dresses track distance [ci * CHUNK, (ci + 1) * CHUNK) when it lies in a
// canyon biome and returns { main, shadow } MeshBuilders (shadow = the big opaque solids again,
// for the shadow-only caster layer). Same seed + chunk index -> same props on every run and
// client. Placement reads WS3's visual height model (terrain/heights.js HeightModel), so props
// sit on the flanks the terrain actually draws.
//
// Layout (u = lateral metres from the track centre; the sim's playable half width is 16.5, WS4's
// flank crates sit at 17.4 and gantry pillars at 19.2, so nothing taller than a flower comes
// inside |u| = 20.6):
//   left  (red-rock wall rising from u = -21):  trail-edge rocks + flowers, shrubs, cacti,
//         tagged boulders, banded cliff modules embedded in the wall, hoodoo spires higher up
//   right (ridge-crest shoulder, then the canyon drop WS3 built): ONLY low props on the shoulder
//         (rocks, shrubs, cacti, flowers, a ranch fence along the rim) so the view into the canyon
//         stays open; hoodoos rise out of the canyon floor below the rim; banded mesas on the far
//         side of the river.
//   set pieces: the rock arch over the trail (canyon local s ~382, the H2 fork) and two water
//   towers (local 190 left, 700 right).

import * as THREE from 'three';
import { BIOME_IDS, BIOME_LEN, LIP_U } from '../../terrain/heights.js';
import { CELL } from '../../course/atlas.js';
import { MeshBuilder } from './mesh.js';
import { boulder, block, spire, mesa, shrub, cactus, flowers, fence, tower, rockArch, heroStack, agave, ROCK, PAINT, faceDir } from './props.js';

export const CHUNK = 40;
const CANYON = BIOME_IDS.indexOf('canyon');
const CYCLE = BIOME_LEN * BIOME_IDS.length;
// Set pieces were placed for 840 m biomes; K keeps them at the same share of the biome
// (plans/course-pacing Phase B: 1120 m biomes)
const K = BIOME_LEN / 840;
export const ARCH_LOCAL = Math.round(410 * K); // canyon local s of the arch (410 of 840)
// hero rock stacks on the left shoulder (the key art's tagged monolith + agave): canyon local s,
// u of the centre, size; the first fills the top-left of H2 (s 1168 chase camera)
const HERO = [
  { local: Math.round(358 * K), u: -29, size: 4.6, tags: {} },
  { local: Math.round(300 * K), u: -28, size: 4.0, tags: { top: CELL.STAR, topCol: PAINT.yellow, low: CELL.BOLT, lowCol: PAINT.pink } },
  { local: Math.round(560 * K), u: -28.5, size: 4.3, tags: { top: CELL.CROWN, topCol: PAINT.cyan } },
];
const TOWERS = [
  { local: Math.round(192 * K), side: -1, d: 7.5 },
  { local: Math.round(702 * K), side: 1, d: 7.2 },
];
// hero stacks: normals bent toward the cel key + the chase camera so their camera faces are lit
const HERO_BEND = new THREE.Vector3(-0.32, 0.44, 1.07).normalize();
const MIN_U = 20.6; // inner edge of anything taller than a flower

/** Density per tier: [scale of small scatter, of big props, far props on?]. */
const TIER = {
  high: { small: 1.0, big: 1.0, far: true, canyon: true, flowers: true },
  medium: { small: 0.7, big: 0.9, far: true, canyon: true, flowers: true },
  low: { small: 0.4, big: 0.6, far: false, canyon: false, flowers: false },
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Canyon local s for absolute s, or -1 outside a canyon biome. */
export function canyonLocal(s) {
  if (s < 0) return -1;
  const pos = s % CYCLE;
  const idx = Math.floor(pos / BIOME_LEN);
  return idx === CANYON ? pos - idx * BIOME_LEN : -1;
}

/** Absolute s of the arch in the cycle containing s (or null). */
export function archS(s) {
  const k = Math.floor(Math.max(0, s) / CYCLE);
  return k * CYCLE + CANYON * BIOME_LEN + ARCH_LOCAL;
}

/** Lateral geometry of the arch (shared with tests): leg centres and lintel underside height. */
export const ARCH = { uL: -34, uR: 32.5, dsL: 2, dsR: -2, clear: 33, thick: 11, depth: 12 };

export function makeEnv(T, hm, tierId = 'high', seed = 1) {
  const env = { T, hm, tier: TIER[tierId] || TIER.high, tierId, seed };
  env.wp = (s, u, out = new THREE.Vector3()) => out.set(T.centerX(s) + u, hm.heightAt(s, u), -s);
  env.groundXZ = (x, z) => {
    const s = -z;
    return hm.heightAt(s, x - T.centerX(s));
  };
  /** Lowest ground under a disc of radius r around (s, u). */
  env.minGround = (s, u, r) => {
    let y = hm.heightAt(s, u);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      y = Math.min(y, hm.heightAt(s + Math.sin(a) * r, u + Math.cos(a) * r));
    }
    return y;
  };
  return env;
}

/** Lateral distance beyond the lip for side: u = side * (LIP_U + d). */
const uOf = (side, d) => side * (LIP_U + d);

/**
 * Build one chunk. Returns null when the chunk has no canyon. stats (optional) collects counts.
 */
export function* chunkJob(env, ci, stats = null) {
  const s0 = ci * CHUNK;
  const s1 = s0 + CHUNK;
  const l0 = canyonLocal(s0);
  const l1 = canyonLocal(s1 - 0.01);
  if (l0 < 0 && l1 < 0) return null;
  const { hm, tier } = env;
  const R = rng((Math.imul(ci + 7919, 0x9e3779b1) ^ Math.imul(env.seed | 0, 0x85ebca6b)) >>> 0);
  const main = new MeshBuilder();
  const shadow = new MeshBuilder();
  const P = new THREE.Vector3();
  const sAt = () => s0 + R() * CHUNK;
  // density ramps: the red rock grows out of the snow over the first ~150 m, and gives way to
  // the ice in the last ~60 m
  const dens = (s) => {
    const l = canyonLocal(s);
    if (l < 0) return 0;
    return smooth(8, 70, l) * (1 - smooth(BIOME_LEN - 70, BIOME_LEN - 15, l));
  };
  const arch = archS(s0);
  const nearArch = (s, pad) => Math.abs(s - arch) < pad;
  const cyc = Math.floor(s0 / CYCLE) * CYCLE + CANYON * BIOME_LEN;
  const nearHero = (s, pad) => HERO.some((h) => Math.abs(s - (cyc + h.local)) < pad);
  const count = (n, d) => {
    const x = n * d;
    return Math.floor(x) + (R() < x - Math.floor(x) ? 1 : 0);
  };
  const pal3 = () => {
    const r = R();
    return r < 0.45 ? ROCK.rust : r < 0.75 ? ROCK.ochre : ROCK.plum;
  };
  const TAGS = [
    { cell: CELL.CROWN, col: PAINT.cream },
    { cell: CELL.XMARK, col: PAINT.white },
    { cell: CELL.STAR, col: PAINT.cream },
    { cell: CELL.ARROW, col: PAINT.yellow },
    { cell: CELL.BOLT, col: PAINT.yellow },
    { cell: CELL.CROWN, col: PAINT.cyan },
    { cell: CELL.STARSTICKER, col: PAINT.white },
    { cell: CELL.WILD, col: PAINT.white },
  ];
  const tagFor = (side, pal) => {
    const t = TAGS[Math.floor(R() * TAGS.length)];
    let col = t.col;
    if (pal === ROCK.ochre && t.col === PAINT.yellow) col = PAINT.cyan;
    if (pal === ROCK.plum && t.cell === CELL.ARROW) col = PAINT.pink;
    return { cell: t.cell, col, face: faceDir(side), scale: t.cell === CELL.XMARK || t.cell === CELL.STARSTICKER ? 0.7 : 1 };
  };
  const BTAGS = [
    [CELL.CHEVRON2, PAINT.cream],
    [CELL.CROWN, PAINT.cream],
    [CELL.CROWN, PAINT.cyan],
    [CELL.XMARK, PAINT.white],
    [CELL.BOLT, PAINT.yellow],
    [CELL.STAR, PAINT.cream],
    [CELL.ARROW, PAINT.cream],
    [CELL.WILD, PAINT.white],
  ];
  const blockTag = () => {
    const t = BTAGS[Math.floor(R() * BTAGS.length)];
    return { cell: t[0], col: t[1], face: faceDir(-1) };
  };
  const n = { agaves: 0, rocks: 0, boulders: 0, blocks: 0, spires: 0, shrubs: 0, cacti: 0, flowers: 0, fences: 0, mesas: 0 };

  for (const side of [-1, 1]) {
    const right = side > 0;
    // ---- trail-edge rocks (low, at the lip) ----
    for (let k = count(right ? 3.5 : 5, tier.small); k > 0; k--) {
      const s = sAt();
      const d = dens(s);
      if (R() > d) continue;
      const size = 0.45 + R() * 0.75;
      const u = uOf(side, MIN_U - LIP_U + size * 1.1 + R() * 2.2);
      env.wp(s, u, P);
      P.y = env.minGround(s, u, size);
      boulder(main, null, R, P, size, pal3(), R() < 0.35 ? tagFor(side, null) : null, R() < 0.5 ? 1 : 0, 0.3); yield;
      n.rocks++;
      if (R() < 0.55) {
        // an agave tucked against the rock's outer side
        const au = u + side * (size * 1.2 + 0.4);
        env.wp(s + (R() - 0.5) * size, au, P);
        agave(main, R, P, 1.1 + R() * 0.7); yield;
        n.agaves++;
      }
    }
    // ---- flower clumps ----
    if (tier.flowers)
      for (let k = count(right ? 5 : 6, tier.small); k > 0; k--) {
        const s = sAt();
        if (R() > dens(s)) continue;
        const u = uOf(side, 1.2 + R() * (right ? Math.max(1, hm.canyonRimD(s) - 2.5) : 7));
        env.wp(s, u, P);
        flowers(main, R, P, 0.45 + R() * 0.4); yield;
        n.flowers++;
      }
    // ---- agave / yucca clumps on the shoulders ----
    for (let k = count(right ? 2.5 : 3.5, tier.small); k > 0; k--) {
      const s = sAt();
      if (R() > dens(s)) continue;
      const r = 1.3 + R() * 0.9;
      const dMax = right ? Math.max(2.5, hm.canyonRimD(s) - 1) : 9;
      const u = uOf(side, MIN_U - LIP_U + r * 1.1 + 0.3 + R() * Math.max(0.5, dMax - (MIN_U - LIP_U + r)));
      env.wp(s, u, P);
      P.y = env.minGround(s, u, 0.5);
      agave(main, R, P, r, !right && R() < 0.2 ? 1.2 + R() * 0.8 : 0); yield;
      n.agaves++;
    }
    // ---- shrubs ----
    for (let k = count(right ? 4.5 : 4, tier.small); k > 0; k--) {
      const s = sAt();
      if (R() > dens(s)) continue;
      const r = 0.95 + R() * 0.9;
      const dMax = right ? Math.max(2.5, hm.canyonRimD(s) - 1.5) : 16;
      const u = uOf(side, MIN_U - LIP_U + r + R() * Math.max(0.5, dMax - (MIN_U - LIP_U + r)));
      env.wp(s, u, P);
      P.y = env.minGround(s, u, r * 0.6);
      shrub(main, R, P, r, R() < 0.2 ? { face: faceDir(side), col: R() < 0.5 ? PAINT.pink : PAINT.cyan } : null); yield;
      n.shrubs++;
    }
    // ---- cacti ----
    for (let k = count(right ? 1.6 : 1.5, tier.small); k > 0; k--) {
      const s = sAt();
      if (R() > dens(s)) continue;
      const h = 1.8 + R() * 2.2;
      const dMax = right ? Math.max(3, hm.canyonRimD(s) - 1.5) : 12;
      const u = uOf(side, MIN_U - LIP_U + 0.8 + R() * Math.max(0.5, dMax - 2.5));
      env.wp(s, u, P);
      P.y = env.minGround(s, u, 0.4);
      cactus(main, R, P, h, faceDir(side), R() < 0.6); yield;
      n.cacti++;
    }
    // ---- boulders (tagged), right side kept low ----
    for (let k = count(right ? 1.6 : 2.6, tier.big); k > 0; k--) {
      const s = sAt();
      if (R() > dens(s) || nearArch(s, 10) || (side < 0 && nearHero(s, 8))) continue;
      const size = right ? 0.9 + R() * 0.8 : 1.6 + R() * 2.6;
      const dMax = right ? Math.max(2.5, hm.canyonRimD(s) - 1) : 14;
      const dMin = MIN_U - LIP_U + size * 1.45;
      const u = uOf(side, dMin + R() * Math.max(0.5, dMax - dMin));
      env.wp(s, u, P);
      P.y = env.minGround(s, u, size * 0.8);
      const pal = pal3();
      boulder(main, size > 1.5 ? shadow : null, R, P, size, pal, R() < 0.65 ? tagFor(side, pal) : null, 1 + Math.floor(R() * 2)); yield;
      n.boulders++;
    }
    if (!right) {
      // ---- cliff modules embedded in the red-rock wall ----
      for (let k = count(3.4, tier.big); k > 0; k--) {
        const s = sAt();
        if (R() > dens(s) || nearArch(s, 16) || nearHero(s, 10)) continue;
        const size = 4 + R() * 5;
        const u = uOf(side, 7 + size * 0.95 + R() * 18);
        env.wp(s, u, P);
        P.y = env.minGround(s, u, size * 0.7);
        block(main, null, R, P, size, side, { tag: blockTag(), tag2: R() < 0.4 ? blockTag() : null, drips: R() < 0.4 ? (R() < 0.5 ? PAINT.yellow : PAINT.pink) : null, plum: R() < 0.4 }); yield;
        n.blocks++;
      }
      // ---- hoodoo spires higher on the wall ----
      for (let k = count(0.55, tier.big); k > 0; k--) {
        const s = sAt();
        if (R() > dens(s) || nearArch(s, 20)) continue;
        const w = 2.6 + R() * 2.2;
        const u = uOf(side, 16 + R() * 26);
        env.wp(s, u, P);
        P.y = env.minGround(s, u, w);
        spire(main, null, R, P, 12 + R() * 14, w, side); yield;
        n.spires++;
      }
    } else {
      // ---- ranch fence along the rim of the canyon drop ----
      if (R() < 0.55 * tier.big) {
        const sa = s0 + R() * 8;
        const sb = Math.min(s1 - 2, sa + 12 + R() * 16);
        if (dens(sa) > 0.4 && dens(sb) > 0.4 && !nearArch(sa, 18) && !nearArch(sb, 18)) {
          const steps = Math.max(1, Math.round((sb - sa) / 3.4));
          for (let k = 0; k < steps; k++) {
            const a = sa + ((sb - sa) * k) / steps;
            const b = sa + ((sb - sa) * (k + 1)) / steps;
            const da = Math.max(MIN_U - LIP_U + 0.6, hm.canyonRimD(a) - 1.6);
            const db = Math.max(MIN_U - LIP_U + 0.6, hm.canyonRimD(b) - 1.6);
            const A = env.wp(a, uOf(1, da));
            const B = env.wp(b, uOf(1, db));
            fence(main, k === 0 ? shadow : null, R, A, B, env.groundXZ, faceDir(-1).set(-0.75, 0.15, 0.65).normalize(), true); yield;
          }
          n.fences++;
        }
      }
      // ---- hoodoos rising out of the canyon below the rim ----
      if (tier.canyon)
        for (let k = count(0.5, tier.big); k > 0; k--) {
          const s = sAt();
          if (R() > dens(s)) continue;
          const rim = hm.canyonRimD(s);
          const river = hm.riverD(s);
          const d = rim + 40 + R() * Math.max(10, river - rim - 75);
          const u = uOf(1, d);
          env.wp(s, u, P);
          const edge = hm.edgeY(s, 1);
          const top = edge - 10 - R() * 25;
          const h = top - P.y;
          if (h < 18) continue;
          const w = Math.min(14, 5 + h * 0.09);
          spire(main, null, R, P, h, w, 1, R() < 0.5, 0.12); yield;
          n.spires++;
        }
      // ---- banded mesas across the river ----
      if (tier.far)
        for (let k = count(0.4, 1); k > 0; k--) {
          const s = sAt();
          if (R() > dens(s)) continue;
          const river = hm.riverD(s);
          const far = R();
          const d = river + 70 + far * 230;
          const u = uOf(1, d);
          env.wp(s, u, P);
          P.y = env.minGround(s, u, 25);
          // buttes cool toward lilac with distance (layered silhouettes)
          mesa(main, null, R, P, 30 + R() * 40, 45 + R() * 40, 1, far < 0.5, 0.18 + far * 0.42); yield;
          n.mesas++;
        }
    }
  }

  // ---- set pieces ----
  if (arch >= s0 && arch < s1) {
    // the rock arch spans the trail ~95 m ahead of the H2 camera so its whole silhouette frames
    // the trail and the vanishing point (upper middle of the shot)
    const sL = arch + ARCH.dsL;
    const sR = arch + ARCH.dsR;
    const L = env.wp(sL, ARCH.uL);
    const Rt = env.wp(sR, ARCH.uR);
    L.y = env.minGround(sL, ARCH.uL, 4);
    Rt.y = env.minGround(sR, ARCH.uR, 3);
    const top = env.T.groundY(arch, 0) + ARCH.clear;
    yield* rockArch(main, R, L, Rt, top, ARCH.thick, ARCH.depth, faceDir(-1).set(0, 0.22, 1).normalize());
    // boulders and agave at the feet of both legs, up the trail (kept outside the trail edge)
    for (let k = 0; k < 8; k++) {
      const left = k < 5;
      const s = (left ? sL : sR) + ARCH.depth * 0.5 + 1 + R() * 10;
      const u = left ? -(MIN_U + 1.2 + R() * 4) : MIN_U + 0.8 + R() * 1.2;
      env.wp(s, u, P);
      P.y = env.minGround(s, u, 0.8);
      if (k % 2 === 0) boulder(main, null, R, P, 0.8 + R() * 0.9, pal3(), k === 0 ? { cell: CELL.XMARK, col: PAINT.white, face: faceDir(-1), scale: 0.8 } : null, 1, 0.3);
      else agave(main, R, P, 1.1 + R() * 0.5);
      yield;
    }
  }
  for (const h of HERO) {
    const hs = cyc + h.local;
    if (hs < s0 || hs >= s1 || (env.tierId === 'low' && h !== HERO[0])) continue;
    env.wp(hs, h.u, P);
    P.y = env.minGround(hs, h.u, h.size * 0.6);
    // tags face the chase camera coming up the trail
    const f = new THREE.Vector3(0.55, -0.05, 0.84).normalize();
    const hb = new MeshBuilder();
    heroStack(hb, null, R, P, h.size, f, h.tags);
    main.append(hb.bend(HERO_BEND, 1.2));
    yield;
    // agave + rocks at its foot, between the stack and the trail edge
    for (let k = 0; k < 4; k++) {
      const s = hs + (k - 1.5) * h.size * 0.9 + (R() - 0.5) * 2;
      const u = -(MIN_U + 0.9 + R() * 1.8);
      env.wp(s, u, P);
      P.y = env.minGround(s, u, 0.6);
      if (k % 2) boulder(main, null, R, P, 0.7 + R() * 0.6, pal3(), null, 1, 0.3);
      else agave(main, R, P, 1.7 + R() * 0.6);
      yield;
    }
  }
  for (const t of TOWERS) {
    const ts = Math.floor(s0 / CYCLE) * CYCLE + CANYON * BIOME_LEN + t.local;
    if (ts < s0 || ts >= s1) continue;
    const u = uOf(t.side, t.d);
    env.wp(ts, u, P);
    tower(main, shadow, R, P.clone(), env.groundXZ, faceDir(t.side)); yield;
  }
  if (stats) {
    stats.tris = (stats.tris || 0) + main.tris;
    stats.shadowTris = (stats.shadowTris || 0) + shadow.tris;
    for (const k in n) stats[k] = (stats[k] || 0) + n[k];
  }
  return { main, shadow, s0, s1 };
}

/** Build one chunk synchronously (tests, tools). */
export function buildChunk(env, ci, stats = null) {
  const g = chunkJob(env, ci, stats);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
