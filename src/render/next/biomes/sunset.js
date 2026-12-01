// APEX DROP next — sunset stadium kit (WS8). Street-graffiti cel style.
//
// Scenery only (no collision): everything stands outside the sim's playable half width and lip
// (|u| >= 19.3 m; the inflatable arch only spans the course overhead, its tube >= 11 m up).
//
// What it builds (prototypes in biomes/sunset/stadium.js and protos.js):
//   stadium per sunset fork (the key-art set: stands on both sides of the fork's landing area)
//     - two grandstands of modular bays: stepped tiers, seat rows, tagged front walls, tagged
//       side panels at the ends, roofs with warm lamp boxes, flags on the roofs
//     - a cheering robot crowd on the tiers (one instanced batch, crowd.js)
//     - lattice floodlight towers with blazing lamp heads, a big screen with a glowing graffiti
//       graphic, an inflatable arch over the course after the fork, flag clusters
//   scatter along the whole biome, in 60 m chunks: faceted spruce clusters on both flanks,
//   hazard-striped barrier runs on the lip with flags at their ends, the odd floodlight tower
//
// Draw calls (per frame, whole kit): merged lit layer 1 (+1 per shadow cascade on high / medium),
// merged glow layer 1 (lamps, screen; unlit, linear colours > 1 bloom), pines 2 (LOD0 casts on
// high only), flags 1 (sway in the vertex shader), crowd 1 (none on low). high 6 + 6 shadow,
// medium 6 + 2, low 5 + 0. An empty pool or layer is invisible (0 draws) away from the biome.
//
// Streaming: pieces (a stadium side, a stadium's towers / screen / arch, a scatter chunk) are
// built ahead of the rider inside the course's spawn horizon (forks are only known ~460 m ahead,
// and scatter keeps clear of the stadiums), one piece per sliced-job step (core/assets.js
// sliceJob), and dropped once they are behind the camera. Prototypes are built once, in their
// own job steps. Nothing allocates per frame once a piece is placed.

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { sliceJob } from '../core/assets.js';
import { SBandPool, SHADOW_ONLY_LAYER } from '../core/instancing.js';
import { MergedLayer } from '../course/layer.js';
import { Part } from '../course/part.js';
import { courseAtlas } from '../course/atlas.js';
import { basisAt, rngFor } from '../course/features.js';
import { HeightModel } from '../terrain/heights.js';
import { BIOMES, TRACK } from '../../../sim/constants.js';
import { protos } from './sunset/protos.js';
import { crowdMaterial, CROWD_U } from './sunset/crowd.js';
import { FLAG_COLS, CROWD_COLS } from './sunset/palette.js';
import {
  BAY,
  tierY,
  bayProto,
  bayEndProto,
  towerProto,
  screenProto,
  archProto,
  barrierProto,
  BARRIER_LEN,
  ARCH_HALF,
} from './sunset/stadium.js';

const BIOME_LEN = TRACK.biomeLength;
const CYCLE = BIOME_LEN * BIOMES.length;
const SUN_IDX = Math.max(0, BIOMES.findIndex((b) => b.id === 'sunset'));
const CHUNK = 60;
const BEHIND = 110; // pieces are dropped this far behind the camera
const STAND_U = 23.0; // stand front edge |u|
const BARRIER_U = 19.4;

/** Per tier: stand tiers / bays, crowd and pine density, shadow casting, light prototypes. */
const CFG = {
  high: { horizon: 440, verts: 260000, tiers: 7, bays: 6, crowd: 1.0, pines: 1.0, castLit: true, castPine: true, lite: false, barriers: 1.0 },
  medium: { horizon: 400, verts: 200000, tiers: 6, bays: 6, crowd: 0.55, pines: 0.65, castLit: true, castPine: false, lite: false, barriers: 0.8 },
  low: { horizon: 230, verts: 90000, tiers: 5, bays: 4, crowd: 0, pines: 0.35, castLit: false, castPine: false, lite: true, barriers: 0.5 },
};

const FLAG_U = { uFlagTime: { value: 0 } };
const FLAG_VERT = /* glsl */ `
{
  #ifdef USE_INSTANCING
    vec3 fwP = vec3( instanceMatrix[ 3 ] );
  #else
    vec3 fwP = vec3( 0.0 );
  #endif
  float fwW = clamp( position.x / 2.5, 0.0, 1.0 ) * step( 0.1, position.x );
  float fwPh = uFlagTime * 4.6 + fwP.x * 0.37 + fwP.z * 0.21 - position.x * 2.1;
  transformed.z += sin( fwPh ) * 0.32 * fwW;
  transformed.y += cos( fwPh * 0.7 ) * 0.07 * fwW;
}
`;

/** Is s inside a sunset biome (any cycle)? */
function inSunset(s) {
  if (s < 0) return false;
  const pos = s % CYCLE;
  return Math.floor(pos / BIOME_LEN) === SUN_IDX;
}
function sunsetRange(s) {
  const c = Math.floor((s - SUN_IDX * BIOME_LEN) / CYCLE);
  const a = SUN_IDX * BIOME_LEN + c * CYCLE;
  return [a, a + BIOME_LEN];
}

const _o = new THREE.Vector3();
const _B = new THREE.Matrix4();
const _M = new THREE.Matrix4();
const _L = new THREE.Matrix4();
const _mirror = new THREE.Matrix4().makeScale(-1, 1, 1);
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _sc = new THREE.Vector3();
const _col = new THREE.Color();

export function createKit(ctx) {
  const root = new THREE.Group();
  root.name = 'kit:sunset';
  root.userData.budget = 'scenery';
  ctx.scene.add(root);

  // ------------------------------------------------------------------------------------------
  // Materials (5 programs: lit, lit instanced, flag, crowd, glow)
  const atlas = courseAtlas();
  const lit = makeMaterial('standard', { vertexColors: true, roughness: 0.85, metalness: 0, map: atlas, alphaTest: 0.5 });
  lit.name = 'sunset:lit';
  const glow = makeMaterial('basic', { vertexColors: true, map: atlas, alphaTest: 0.5 });
  glow.name = 'sunset:glow';
  glow.userData.noToon = true;
  const flagMat = makeMaterial('standard', { vertexColors: true, roughness: 0.9, metalness: 0, map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
  flagMat.name = 'sunset:flag';
  chainHook(flagMat, 'sunsetFlag', (shader) => {
    Object.assign(shader.uniforms, FLAG_U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlagTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FLAG_VERT);
  });
  const crowdMat = crowdMaterial();

  // build horizon ahead of the rider: inside the course's 460 m spawn horizon (forks must be known)
  const cfg0 = CFG[(ctx.tier && ctx.tier.id) || 'high'] || CFG.high;
  const layers = {
    lit: new MergedLayer({ name: 'sunset-lit', maxVerts: cfg0.verts, maxIdx: Math.round(cfg0.verts * 1.15), material: lit, castShadow: false }),
    glow: new MergedLayer({ name: 'sunset-glow', maxVerts: 24000, maxIdx: 40000, material: glow }),
    // shadow-only proxies (plain boxes): the stands, towers, screen and arch cast from these, so
    // the detailed lit layer is never drawn into the cascades
    shadow: new MergedLayer({ name: 'sunset-shadow', maxVerts: 30000, maxIdx: 45000, material: lit, uv: false, castShadow: true, receiveShadow: false }),
  };
  layers.shadow.mesh.layers.set(SHADOW_ONLY_LAYER);
  layers.shadow.mesh.userData.shadowOnly = true;
  for (const k of ['lit', 'glow', 'shadow']) {
    layers[k].mesh.name = `sunset:${k}`;
    layers[k].mesh.userData.budget = 'scenery';
    root.add(layers[k].mesh);
  }

  let pools = null;
  function makePools() {
    const P = protos();
    pools = {
      pine: new SBandPool({
        name: 'sunset-pine',
        category: 'scenery',
        capacity: 2400,
        lods: [
          { geometry: P.pine0, material: lit, until: 200, castShadow: false },
          { geometry: P.pine1, material: lit, until: 900 },
        ],
        behind: 70,
      }),
      flag: new SBandPool({ name: 'sunset-flag', category: 'scenery', capacity: 600, lods: [{ geometry: P.flag, material: flagMat, until: 700 }], behind: 70 }),
      crowd: new SBandPool({ name: 'sunset-crowd', category: 'scenery', capacity: 3200, lods: [{ geometry: P.crowd, material: crowdMat, until: 480 }], behind: 70 }),
    };
    pools.crowd.lods[0].mesh.receiveShadow = false;
    pools.pine.lods[0].mesh.castShadow = cfg.castPine;
    pools.flag.lods[0].mesh.receiveShadow = true;
    for (const p of Object.values(pools)) root.add(p.object);
  }

  // ------------------------------------------------------------------------------------------
  // State
  let T = null;
  let hm = null;
  let tierId = null;
  let cfg = CFG.high;
  let seedKey = 0;
  const pieces = new Map(); // key -> { s1, lit, glow }
  let job = null;
  let lastS = -Infinity;
  let camS = 0;
  const forkZones = []; // [{ s0, s1, kind: 'stadium' | 'flank' }]
  let gen = 0; // bumped by clearAll: a running job from before stops at its next step

  function clearAll() {
    gen++;
    for (const e of pieces.values()) {
      layers.lit.remove(e.lit);
      layers.glow.remove(e.glow);
      layers.shadow.remove(e.shadow);
    }
    pieces.clear();
    layers.lit.clear();
    layers.glow.clear();
    layers.shadow.clear();
    if (pools) for (const p of Object.values(pools)) p.clear();
  }

  function syncTier() {
    const t = ctx.tier || { id: 'high' };
    const id = CFG[t.id] ? t.id : 'high';
    if (id === tierId) return;
    const changed = tierId !== null;
    tierId = id;
    cfg = CFG[id];
    layers.shadow.mesh.castShadow = cfg.castLit;
    if (pools) pools.pine.lods[0].mesh.castShadow = cfg.castPine;
    if (changed) clearAll();
  }

  // ------------------------------------------------------------------------------------------
  // Placement helpers

  /** Ground height for props (visual height model incl. flanks). */
  const H = (s, u) => (hm ? hm.heightAt(s, u) : T.groundY(s, u));

  /**
   * Local frame at (s, u, y): X outward (mirrored on the left), Y up, Z uphill; extra yaw.
   * clear = [xFront, halfZ, minU]: the frame is rotated with the track heading, so on a curve
   * its front corners can swing toward the course; push it outward until the local points
   * (xFront, 0, -halfZ..halfZ) sit at |u| >= minU in the sim's (s, u) coordinates.
   */
  function frame(s, u, y, outward, yaw = 0, clear = null) {
    const out = _B;
    _o.set(T.centerX(s) + u, y, -s);
    basisAt(T, s, _o, out);
    if (outward < 0) out.multiply(_mirror);
    if (yaw) out.multiply(_L.makeRotationY(yaw));
    if (clear) {
      const [xf, hz, minU] = clear;
      const sg = u < 0 ? -1 : 1;
      for (let it = 0; it < 3; it++) {
        let need = 0;
        for (let q = -1; q <= 1; q++) {
          _v.set(xf, 0, q * hz).applyMatrix4(out);
          need = Math.max(need, minU - sg * (_v.x - T.centerX(-_v.z)));
        }
        if (need <= 0) break;
        out.elements[12] += sg * (need + 0.05);
      }
    }
    return out;
  }

  function addGeo(part, geo, M) {
    part.geo(geo, M, null);
  }

  function addFlag(s, M, x, y, z, yaw, scale, col) {
    _e.set(0, yaw, 0);
    _q.setFromEuler(_e);
    _L.compose(_v.set(x, y, z), _q, _sc.set(scale, scale, scale));
    _L.premultiply(M);
    pools.flag.add(s, _L, col);
  }

  function inZone(s, kind, pad = 0) {
    for (const z of forkZones) if ((!kind || z.kind === kind) && s > z.s0 - pad && s < z.s1 + pad) return true;
    return false;
  }

  // ------------------------------------------------------------------------------------------
  // Piece builders: each writes into fresh Parts and the instance pools

  function buildStand(fork, side, parts) {
    const n = cfg.tiers;
    const nb = cfg.bays;
    const L = BAY.L;
    const s0 = fork.s + (side < 0 ? 26 : 22);
    const u = side * STAND_U;
    const R = rngFor(fork.id * 13 + (side < 0 ? 1 : 2) + seedKey);
    const backX = n * BAY.D;
    const roofY = tierY(n - 1) + 3.2;
    for (let b = 0; b < nb; b++) {
      const sc = s0 + (b + 0.5) * L;
      const y = Math.min(H(sc - L / 2, u), H(sc, u), H(sc + L / 2, u), H(sc, u + side * 1.5)) - 0.2;
      const M = frame(sc, u, y, side, 0, [-0.45, L / 2 + 0.7, STAND_U - 0.5]).clone();
      const proto = bayProto(n, b + (side > 0 ? 1 : 0), cfg.lite);
      addGeo(parts.lit, proto.lit, M);
      addGeo(parts.glow, proto.glow, M);
      addGeo(parts.shadow, proto.shadow, M);
      // tagged side panels at the stand ends (the uphill one faces the oncoming camera)
      if (b === 0 || b === nb - 1) {
        const zEnd = b === 0 ? L / 2 + 0.25 : -L / 2 - 0.25;
        _M.makeTranslation(0, 0, zEnd).premultiply(M);
        addGeo(parts.lit, bayEndProto(n, b + (side > 0 ? 1 : 0)), _M);
      }
      // crowd on the tiers
      if (cfg.crowd > 0) {
        const keep = 0.78 * cfg.crowd;
        for (let k = 0; k < n; k++) {
          const ty = tierY(k);
          for (let z = -L / 2 + 0.55; z < L / 2 - 0.4; z += 0.66) {
            if (Math.abs(z - 0.2) < 0.5 && k % 3 !== 1) continue; // the aisle
            if (R() > keep) continue;
            const sc2 = 0.92 + R() * 0.2;
            _L.compose(_v.set(k * BAY.D + 0.42 + R() * 0.12, ty, z + (R() - 0.5) * 0.18), _q.setFromEuler(_e.set(0, -Math.PI / 2 + (R() - 0.5) * 0.5, 0)), _sc.set(sc2, sc2, sc2));
            _L.premultiply(M);
            pools.crowd.add(sc - z, _L, CROWD_COLS[Math.floor(R() * CROWD_COLS.length)]);
          }
        }
      }
      // tall flags on the roof (every second bay, back corner)
      if (b % 2 === 0 || b === nb - 1) {
        addFlag(sc, M, backX + 0.4, roofY + 0.2, L / 2 - 0.6, Math.PI / 2 + (R() - 0.5) * 0.4, 0.9 + R() * 0.15, FLAG_COLS[(b + (side > 0 ? 3 : 0)) % FLAG_COLS.length]);
      }
    }
    // flag cluster at the uphill end of the stand
    const sf = s0 - 3;
    const uf = side * (STAND_U - 2.2);
    const Mf = frame(sf, uf, H(sf, uf) - 0.1, side, 0, [-0.2, 3.6, STAND_U - 2.6]).clone();
    for (let k = 0; k < 3; k++) addFlag(sf, Mf, 0, 0, -k * 1.7, Math.PI / 2 + (R() - 0.5) * 0.5, 1.05 + k * 0.08, FLAG_COLS[(k * 2 + (side > 0 ? 1 : 0)) % FLAG_COLS.length]);
  }

  function placeTower(parts, s, u, variant) {
    const side = u < 0 ? -1 : 1;
    const y = Math.min(H(s, u), H(s - 1.7, u), H(s + 1.7, u), H(s, u - 1.7), H(s, u + 1.7)) + 0.1;
    // aim the lamp head back up the course a little (toward the oncoming riders)
    const M = frame(s, u, y, side, -0.35, [-2.0, 2.0, Math.abs(u) - 2.4]);
    const P = towerProto(variant, cfg.lite);
    addGeo(parts.lit, P.lit, M);
    addGeo(parts.glow, P.glow, M);
    addGeo(parts.shadow, P.shadow, M);
  }

  function buildSet(fork, parts) {
    const s0 = fork.s;
    const R = rngFor(fork.id * 7 + 5 + seedKey);
    const [, bEnd] = sunsetRange(s0);
    // hero towers frame the fork's landing: one high on the left slope, one behind the right
    // stand (the H4 key-art framing), more down the stadium and one at the approach
    const towers = [
      [s0 + 60, -52],
      [s0 + 72, 39],
      [s0 + 128, 38],
      [s0 + 120, -34],
      [s0 - 30, -30],
    ];
    towers.forEach(([s, u], i) => {
      if (s < bEnd - 20) placeTower(parts, s, u, i);
    });
    // big screen past the right stand, turned to face the oncoming riders
    const ss = s0 + 104;
    if (ss < bEnd - 25) {
      const su = 31;
      const M = frame(ss, su, Math.min(H(ss - 7, su), H(ss, su), H(ss + 7, su)) - 0.1, 1, 0.6, [-1.6, 8.2, 24]);
      const P = screenProto();
      addGeo(parts.lit, P.lit, M);
      addGeo(parts.glow, P.glow, M);
      addGeo(parts.shadow, P.shadow, M);
    }
    // inflatable arch over the course after the fork's landings
    const sa = Math.max(fork.sEnd + 28, s0 + 70);
    if (sa < bEnd - 30) {
      const y = Math.min(H(sa, -ARCH_HALF), H(sa, ARCH_HALF)) - 0.35;
      // a plane across world x, so the feet sit exactly at u = +-ARCH_HALF in sim coordinates
      _B.makeTranslation(T.centerX(sa), y, -sa);
      const P = archProto();
      addGeo(parts.lit, P.lit, _B);
      addGeo(parts.shadow, P.shadow, _B);
    }
    // gate flags along the lip between the stands (beside the landing)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const s = s0 + 66 + k * 9 + R() * 2;
        if (inZone(s, 'flank', 2)) continue;
        const u = side * 20.4;
        const M = frame(s, u, H(s, u) - 0.1, side, 0, [-0.2, 0, 20.1]);
        addFlag(s, M, 0, 0, 0, Math.PI / 2 + (R() - 0.5) * 0.6, 0.75, FLAG_COLS[(k + (side > 0 ? 2 : 0)) % FLAG_COLS.length]);
      }
    }
  }

  function buildChunk(k, parts) {
    const sA = k * CHUNK;
    const [bA, bB] = sunsetRange(sA + 1);
    for (const side of [-1, 1]) {
      const R = rngFor(k * 31 + (side < 0 ? 3 : 7) + seedKey);
      // spruce clusters
      const clusters = 3 + Math.floor(R() * 2);
      for (let c = 0; c < clusters; c++) {
        const cs = sA + R() * CHUNK;
        const near = c === 0;
        const cu = side * (near ? 27 + R() * 14 : 32 + R() * (side < 0 ? 60 : 85));
        const nTree = Math.round((3 + R() * 5) * cfg.pines);
        for (let t = 0; t < nTree; t++) {
          const s = cs + (R() - 0.5) * 16;
          const u = cu + (R() - 0.5) * 14;
          if (Math.abs(u) < 25 || s < bA + 10 || s > bB - 5) continue;
          if (Math.abs(u) < 70 && inZone(s, 'stadium')) continue;
          const sc = 0.75 + R() * 0.75;
          _o.set(T.centerX(s) + u, H(s, u) - 0.3, -s);
          _L.compose(_o, _q.setFromEuler(_e.set((R() - 0.5) * 0.08, (R() - 0.5) * 0.5, (R() - 0.5) * 0.08)), _sc.set(sc, sc * (0.9 + R() * 0.3), sc));
          pools.pine.add(s, _L);
        }
      }
      // barrier run on the lip with flags at its ends
      if (R() < 0.75 * cfg.barriers) {
        const nB = 4 + Math.floor(R() * 4);
        const s0 = sA + R() * (CHUNK - nB * BARRIER_LEN);
        const u = side * BARRIER_U;
        let first = -1;
        let last = -1;
        for (let b = 0; b < nB; b++) {
          const s = s0 + (b + 0.5) * BARRIER_LEN;
          if (s < bA + 40 || s > bB - 30 || inZone(s, null, 3)) continue;
          const M = frame(s, u, H(s, u) - 0.06, side, 0, [-0.5, BARRIER_LEN / 2, BARRIER_U - 0.5]);
          addGeo(parts.lit, barrierProto(k + b + (side > 0 ? 1 : 0)), M);
          if (first < 0) first = s;
          last = s;
          // trackside spectators behind the barriers (same crowd batch as the stands)
          if (cfg.crowd > 0) {
            const nC = Math.round((2 + R() * 3) * cfg.crowd);
            for (let q = 0; q < nC; q++) {
              const sq = s + (R() - 0.5) * BARRIER_LEN;
              const uq = side * (20.9 + R() * 2.4);
              const Mq = frame(sq, uq, H(sq, uq) - 0.05, side, 0, [-0.5, 0, 20.4]);
              const sc2 = 0.95 + R() * 0.2;
              _L.compose(_v.set(0, 0, 0), _q.setFromEuler(_e.set(0, -Math.PI / 2 + (R() - 0.5) * 0.6, 0)), _sc.set(sc2, sc2, sc2));
              _L.premultiply(Mq);
              pools.crowd.add(sq, _L, CROWD_COLS[Math.floor(R() * CROWD_COLS.length)]);
            }
          }
        }
        if (first >= 0) {
          for (const s of first === last ? [first] : [first - BARRIER_LEN * 0.5, last + BARRIER_LEN * 0.5]) {
            const uf = side * (BARRIER_U + 0.9);
            const M = frame(s, uf, H(s, uf) - 0.1, side, 0, [-0.2, 0, BARRIER_U + 0.6]);
            addFlag(s, M, 0, 0, 0, Math.PI / 2 + (R() - 0.5) * 0.6, 0.8 + R() * 0.25, FLAG_COLS[Math.floor(R() * FLAG_COLS.length)]);
          }
        }
      }
      // the odd floodlight tower on the flank
      if ((k + (side > 0 ? 1 : 0)) % 2 === 0) {
        const s = sA + 20 + R() * 20;
        const u = side * (28 + R() * 5);
        if (s > bA + 40 && s < bB - 30 && !inZone(s, 'stadium', 30)) placeTower(parts, s, u, k + side);
      }
    }
  }

  // ------------------------------------------------------------------------------------------
  // Streaming

  function commitPiece(key, s1, parts) {
    const e = { s1, lit: null, glow: null, shadow: null };
    if (!parts.lit.empty) e.lit = layers.lit.add(parts.lit.build());
    if (!parts.glow.empty) e.glow = layers.glow.add(parts.glow.build());
    if (cfg.castLit && !parts.shadow.empty) e.shadow = layers.shadow.add(parts.shadow.build());
    pieces.set(key, e);
  }

  const stadiumSets = new Map(); // planner stadium anchor id -> fork-shaped stadium site

  function wanted(game) {
    const out = [];
    const s = game.s || 0;
    const c = game.course;
    // fork zones (flank walls of every fork; stadium around each sunset fork)
    forkZones.length = 0;
    const forks = (c && c.forks) || [];
    for (const f of forks) {
      forkZones.push({ s0: f.s - 64, s1: f.s + 54, kind: 'flank' });
      if (inSunset(f.s)) forkZones.push({ s0: f.s - 40, s1: f.s + 140, kind: 'stadium' });
    }
    // Course redesign (PR #7): the sunset's Stadium set piece is a planner anchor, not a fork. It gets
    // the same stands and hero set as a sunset fork, framed on its own start
    const sets = forks.filter((f) => inSunset(f.s));
    for (const a of (c && c.anchors) || []) {
      if (a.kind !== 'setPiece' || !/stadium$/.test(String(a.id)) || !inSunset(a.s)) continue;
      let st = stadiumSets.get(a.id);
      if (!st) {
        let h = 0;
        for (const ch of String(a.id)) h = (h * 31 + ch.charCodeAt(0)) % 100003;
        st = { id: 200000 + h, s: a.s, sEnd: a.s + (a.length || 120) };
        stadiumSets.set(a.id, st);
        if (stadiumSets.size > 16) stadiumSets.delete(stadiumSets.keys().next().value);
      }
      forkZones.push({ s0: st.s - 40, s1: st.s + 140, kind: 'stadium' });
      sets.push(st);
    }
    for (const f of sets) {
      if (!inSunset(f.s)) continue;
      if (f.s + 150 < s - BEHIND || f.s - 30 > s + cfg.horizon) continue;
      for (const part of ['L', 'R', 'S']) {
        const key = `f${f.id}:${part}`;
        if (!pieces.has(key)) out.push({ key, s1: f.s + 150, fork: f, part });
      }
    }
    const k0 = Math.floor((s - BEHIND) / CHUNK);
    const k1 = Math.floor((s + cfg.horizon) / CHUNK);
    for (let k = Math.max(0, k0); k <= k1; k++) {
      if (!inSunset(k * CHUNK + 1)) continue;
      const key = `c${k}`;
      if (!pieces.has(key)) out.push({ key, s1: (k + 1) * CHUNK, chunk: k });
    }
    // nearest first
    out.sort((a, b) => Math.abs((a.fork ? a.fork.s : a.chunk * CHUNK) - s) - Math.abs((b.fork ? b.fork.s : b.chunk * CHUNK) - s));
    return out;
  }

  function* run(list) {
    const myGen = gen;
    if (!pools) {
      makePools();
      syncTier();
      yield;
    }
    // prototypes (each its own step: the first stand build pays for them)
    if (list.some((w) => w.fork)) {
      for (let b = 0; b < 2; b++) {
        bayProto(cfg.tiers, b, cfg.lite);
        yield;
        bayProto(cfg.tiers, b + 2, cfg.lite);
        bayEndProto(cfg.tiers, b);
        yield;
      }
      towerProto(0, cfg.lite);
      towerProto(1, cfg.lite);
      yield;
      screenProto();
      archProto();
      yield;
    }
    for (const w of list) {
      if (gen !== myGen) return;
      if (pieces.has(w.key)) continue;
      const parts = { lit: new Part(), glow: new Part(), shadow: new Part() };
      if (w.fork) {
        if (w.part === 'L') buildStand(w.fork, -1, parts);
        else if (w.part === 'R') buildStand(w.fork, 1, parts);
        else buildSet(w.fork, parts);
      } else buildChunk(w.chunk, parts);
      commitPiece(w.key, w.s1, parts);
      for (const p of Object.values(pools)) p.commit();
      yield;
    }
  }

  function prune(s) {
    const minS = s - BEHIND;
    for (const [key, e] of pieces) {
      if (e.s1 < minS) {
        layers.lit.remove(e.lit);
        layers.glow.remove(e.glow);
        layers.shadow.remove(e.shadow);
        pieces.delete(key);
      }
    }
    if (pools) for (const p of Object.values(pools)) p.pruneBefore(minS - 40);
  }

  return {
    id: 'sunset',
    root,
    setTerrain(terrain) {
      if (terrain === T && hm) return;
      T = terrain;
      hm = new HeightModel(terrain);
      seedKey = (terrain.seed | 0) * 101;
      clearAll();
      lastS = -Infinity;
    },
    update(game) {
      if (!game || !game.terrain) return;
      if (game.terrain !== T) this.setTerrain(game.terrain);
      syncTier();
      const s = game.s || 0;
      if (s < lastS - 40) clearAll(); // a new run / staged shot behind us
      lastS = s;
      prune(s);
      layers.lit.step(4000);
      layers.glow.step(4000);
      layers.shadow.step(4000);
      if (job) return;
      const list = wanted(game);
      if (!list.length) return;
      job = sliceJob('sunset-kit', run(list));
      job.then(
        () => (job = null),
        () => (job = null)
      );
    },
    frame(f) {
      if (!pools) return;
      camS = -f.cameraPos.z;
      CROWD_U.uCrowdTime.value = f.time || 0;
      FLAG_U.uFlagTime.value = f.time || 0;
      for (const p of Object.values(pools)) p.update(camS);
    },
    /** Shot staging / tests: queue everything wanted now (settle() then runs it). */
    buildAllNow(game) {
      this.update(game);
    },
    dispose() {
      clearAll();
      ctx.scene.remove(root);
      if (pools) for (const p of Object.values(pools)) p.dispose();
    },
    // test hooks
    _debug: () => ({ pieces, layers, pools, cfg }),
  };
}
