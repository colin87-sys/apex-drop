// APEX DROP — boss jump kit for The Summit (TORII RUN, THE DROP, ERUPTION).
// This arena's materials live here, not in the BossScenery constructor
// (plans/boss-jumps/briefs/00-shared-prep.md P4). Builders here are called with `this` = the
// BossScenery, like its methods.

import * as THREE from 'three';
import { loadLandmark } from '../bossScenery.js';
import { isMobileDevice } from '../perfConfig.js';
import { pickInitialTier } from '../next/core/quality.js';

function shared(m) {
  m.userData = m.userData || {};
  m.userData.shared = true;
  return m;
}

/** The Summit materials. */
export const SUMMIT = {
  farCone: shared(new THREE.MeshBasicMaterial({ color: 0x4a3a48, fog: false })),
  farCap: shared(new THREE.MeshBasicMaterial({ color: 0xffe6d8, fog: false })),
  farSmoke: shared(new THREE.MeshBasicMaterial({ color: 0x5a5058, transparent: true, opacity: 0.8, fog: false, depthWrite: false })),
  cloud: shared(new THREE.MeshStandardMaterial({ color: 0xfff1ea, transparent: true, opacity: 0.72, roughness: 1, depthWrite: false })),
  // act 2: the vent glowing on the waking summit
  vent: shared(new THREE.MeshBasicMaterial({ color: 0xff6a1a, fog: false })),
  // THE DROP: festival kit
  truss: shared(new THREE.MeshStandardMaterial({ color: 0xa8a8b6, metalness: 0.6, roughness: 0.4 })),
  cloth: shared(new THREE.MeshStandardMaterial({ color: 0x17151d, roughness: 1, side: THREE.DoubleSide })),
  ledC: shared(new THREE.MeshStandardMaterial({ color: 0x3dd6ff, emissive: 0x3dd6ff, emissiveIntensity: 1.6, side: THREE.DoubleSide })),
  ledM: shared(new THREE.MeshStandardMaterial({ color: 0xff3b8d, emissive: 0xff3b8d, emissiveIntensity: 1.6, side: THREE.DoubleSide })),
  // the run-in totems pulse faster as you near the ramp (animated by festival-stage.js)
  totem: shared(new THREE.MeshStandardMaterial({ color: 0xff3bd0, emissive: 0xff3bd0, emissiveIntensity: 1.2 })),
  runway: shared(new THREE.MeshStandardMaterial({ color: 0x24212c, roughness: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })),
  stageTop: shared(new THREE.MeshStandardMaterial({ color: 0x1a1820, roughness: 1, metalness: 0 })),
  runwaySide: shared(new THREE.MeshStandardMaterial({ color: 0x121117, roughness: 0.8, side: THREE.DoubleSide })),
  barrier: shared(new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.5, roughness: 0.5 })),
  case: shared(new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.6 })),
  caseEdge: shared(new THREE.MeshStandardMaterial({ color: 0xc8c8d0, metalness: 0.7, roughness: 0.3 })),
  genset: shared(new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.6 })),
  trailer: shared(new THREE.MeshStandardMaterial({ color: 0xe9e6ee, roughness: 0.7 })),
  cab: shared(new THREE.MeshStandardMaterial({ color: 0x2f5fd0, roughness: 0.5, metalness: 0.3 })),
  fan: shared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })),
  // ERUPTION: basalt kicker and spire
  basalt: shared(new THREE.MeshStandardMaterial({ color: 0x1d1a1c, roughness: 0.9, side: THREE.DoubleSide })),
  obsidian: shared(new THREE.MeshStandardMaterial({ color: 0x0b0a10, roughness: 0.15, metalness: 0.4, side: THREE.DoubleSide })),
  crack: shared(new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff4a00, emissiveIntensity: 1.8, side: THREE.DoubleSide })),
};

/** A low-poly puff (80 triangles) for clouds and smoke: the 352-triangle sphere cost 16,000 on the cloud bank. */
export const PUFF = new THREE.IcosahedronGeometry(0.5, 1);
PUFF.userData.shared = true;

/**
 * The game's quality tier ('high', 'medium' or 'low'), read the way the renderer picks its first
 * tier (src/render/next/core/quality.js: ?tier= forces one, phones start on medium). Boss scenery
 * is built once per jump, so it follows the starting tier, not the auto-scaler's later drops.
 */
export function summitTier() {
  try {
    return pickInitialTier(typeof location !== 'undefined' ? location.search : '', isMobileDevice()).tier;
  } catch {
    return 'high';
  }
}

/**
 * The mountain on the horizon: one peak that the race keeps heading toward. Lap 1 (TORII RUN)
 * shows it far off and asleep under full snow; lap 2 (THE DROP) shows it closer, its snow
 * thinner, with a thin column of smoke; lap 3 (ERUPTION) is the finale on its crater. It is
 * drawn per jump in front of the rider (the course runs downhill, so it can't be one rock).
 */
export function volcanoHorizon(outer, b, act) {
  outer.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 450, b.lipS + 1000];
  const g = this._horizonGroup(outer, 760 * (act === 1 ? 0.8 : 1.0) + 120);
  const t = this.terrain;
  const dist = act === 1 ? 1000 : 1050;
  const k = act === 1 ? 0.8 : 1.0;
  const s = b.lipS + dist;
  const base = t.toWorld(s, 0, 0);
  const H = 760 * k;
  const R = 520 * k;
  // The course runs downhill toward it: lift lap 1's peak so it clears the run-in's horizon
  const y0 = base.y + (act === 1 ? 40 : -80);
  const cone = this._put(g, this.coneR, SUMMIT.farCone, new THREE.Vector3(base.x, y0 + H / 2, base.z), R * 2, H, R * 2);
  cone.castShadow = false;
  cone.userData.dynamic = true; // the Fuji GLB replaces it: the bake must leave it a mesh of its own
  // Snow cap: full and low on lap 1, melted back to the summit on lap 2
  const capF = act === 1 ? 0.42 : 0.26;
  const cap = this._put(g, this.coneR, SUMMIT.farCap, new THREE.Vector3(base.x, y0 + H * (1 - capF / 2), base.z), R * 2 * capF, H * capF + 1, R * 2 * capF);
  cap.castShadow = false;
  cap.userData.dynamic = true;
  // The Fuji model (art/landmarks/fuji-build.py) replaces the placeholder cone once loaded, at
  // its true proportions (a wide, low spread, like the real mountain), lower than the cone so
  // its skirt stays inside the far plane.
  loadLandmark('fuji-backdrop').then((src) => {
    if (!src || !cone.parent) return;
    const m = src.clone();
    const bb = new THREE.Box3().setFromObject(m);
    // A little further back than the cone, so it sits on the horizon instead of filling the
    // sky; its foot stays at the cone's height (the terrain in front hides it, like the town in
    // the photo)
    const fb = t.toWorld(b.lipS + dist * 1.3, 0, 0);
    const ky = (H * 0.8) / (bb.max.y - bb.min.y);
    m.scale.setScalar(ky);
    m.position.set(fb.x, y0 - 60 - bb.min.y * ky, fb.z);
    // Notch side (+x in the model) faces away; nothing casts or receives shadow out here
    // It is backlit by the sunset; like a painted backdrop it carries its own light (the build
    // script bakes lit and shaded sides into its colours), so it reads like the photo
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = false;
      if (!o.material.userData.backdrop) {
        o.material.userData.backdrop = true;
        if (o.material.emissiveIntensity === 0 || o.material.emissive.getHex() === 0) {
          o.material.emissive.copy(o.material.color).multiplyScalar(0.75);
          o.material.emissiveIntensity = 1;
        }
      }
    });
    g.add(m);
    g.remove(cone);
    g.remove(cap);
    // act 2: the vent and smoke move up onto the model's summit
    if (wake) wake.position.set(fb.x - base.x, m.position.y + bb.max.y * ky - (y0 + H) - 10, fb.z - base.z);
  });
  let wake = null;
  if (act === 2) {
    // Something is waking up: a glowing vent in the summit and a thin column of smoke leaning
    // off it. One group, so it can move onto the Fuji model's summit when that loads.
    wake = new THREE.Group();
    wake.position.set(0, 0, 0);
    wake.userData.dynamic = true;
    const top = new THREE.Vector3(base.x, y0 + H, base.z);
    const vent = this._put(wake, this.sphere, SUMMIT.vent, new THREE.Vector3(top.x, top.y + 4, top.z), 90, 26, 90);
    vent.castShadow = false;
    for (let i = 0; i < 7; i++) {
      const r = 14 + i * 7;
      this._put(wake, this.sphere, SUMMIT.farSmoke, new THREE.Vector3(top.x + i * i * 2.5, top.y + 20 + i * 42, top.z - i * 3), r * 1.6, r * 1.3, r * 1.6);
    }
    this._bake(wake);
    g.add(wake);
  }
}

/**
 * A cloud bank across the course before the finale run-in: you ride into white and come out on
 * the volcano's flank, so the distant peak of laps 1 and 2 turns into the ground under you.
 */
export function cloudBank(g, b, s) {
  const t = this.terrain;
  for (let i = 0; i < 46; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453;
    const r1 = a - Math.floor(a);
    const r2 = (i * 0.618034) % 1;
    const ss = s + (r1 - 0.5) * 70;
    const u = (r2 - 0.5) * 140;
    const p = t.toWorld(ss, u, 0);
    const R = 16 + r1 * 22;
    // Low puffs at the sides, high ones over the lane so the pack rides under and through them
    const y = Math.abs(u) < 20 ? 9 + r2 * 10 : 2 + r1 * 14;
    this._put(g, PUFF, SUMMIT.cloud, new THREE.Vector3(p.x, p.y + y, p.z), R * 1.8, R * 0.9, R * 1.4);
  }
}

/**
 * ERUPTION's hero: a broad spire of black rock standing in the crater, lava running down three
 * gullies from a glowing tip. H tall from its foot (local y = 0), R the foot radius. Returns a
 * group of three meshes (rock, lava, tip), about 1,000 triangles.
 */
export function lavaSpire(H, R) {
  const NS = 18;
  const NR = 14;
  const rock = [];
  const lava = [];
  const noise = (i, j) => {
    const a = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
    return a - Math.floor(a);
  };
  // a broad, stepped butte: wide skirt, a slimmer neck, a flared crown with a lava-filled vent
  const prof = (k) => {
    const r = k < 0.55 ? 1 - 0.75 * k : k < 0.88 ? 0.59 - 0.5 * (k - 0.55) : 0.43 + 0.25 * (k - 0.88);
    return r * R;
  };
  const pt = (i, j) => {
    const k = i / NR;
    const th = (2 * Math.PI * j) / NS;
    const r = prof(k) * (0.86 + 0.28 * noise(i, j % NS));
    return [Math.cos(th) * r, k * H + (i > 0 && i < NR ? (noise(j, i) - 0.5) * H * 0.03 : 0), Math.sin(th) * r];
  };
  const GULLIES = [1, 7, 12];
  for (let i = 0; i < NR; i++) {
    for (let j = 0; j < NS; j++) {
      const a = pt(i, j);
      const b = pt(i, j + 1);
      const c = pt(i + 1, j + 1);
      const d = pt(i + 1, j);
      // lava runs from the top down each gully, thinning out toward the foot
      const run = GULLIES.some((g) => g === j) && i >= Math.floor(NR * (0.15 + noise(j, 3) * 0.3));
      (run ? lava : rock).push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  // the crown's vent: a lava disc just under the rim
  const top = [];
  for (let j = 0; j < NS; j++) {
    const th0 = (2 * Math.PI * j) / NS;
    const th1 = (2 * Math.PI * (j + 1)) / NS;
    const r = prof(1) * 0.8;
    top.push(0, H - 1.2, 0, Math.cos(th1) * r, H - 1.2, Math.sin(th1) * r, Math.cos(th0) * r, H - 1.2, Math.sin(th0) * r);
  }
  const mk = (arr, mat) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };
  const grp = new THREE.Group();
  grp.add(mk(rock, SUMMIT.basalt), mk(lava, SUMMIT.crack), mk(top, SUMMIT.crack));
  return grp;
}
