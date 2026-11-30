// APEX DROP — boss jump kit for The Summit (TORII RUN, THE DROP, ERUPTION).
// This arena's materials live here, not in the BossScenery constructor
// (plans/boss-jumps/briefs/00-shared-prep.md P4). Builders here are called with `this` = the
// BossScenery, like its methods.

import * as THREE from 'three';
import { loadLandmark } from '../bossScenery.js';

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
};

/**
 * The mountain on the horizon: one peak that the race keeps heading toward. Lap 1 (TORII RUN)
 * shows it far off and asleep under full snow; lap 2 (THE DROP) shows it closer, its snow
 * thinner, with a thin column of smoke; lap 3 (ERUPTION) is the finale on its crater. It is
 * drawn per jump in front of the rider (the course runs downhill, so it can't be one rock).
 */
export function volcanoHorizon(g, b, act) {
  g.userData.valley = [b.windupS - 450, b.windupS + 60, b.lipS + 450, b.lipS + 1000];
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
  });
  if (act === 2) {
    // A thin column of smoke leaning off the summit: something is waking up
    for (let i = 0; i < 7; i++) {
      const r = 14 + i * 7;
      this._put(g, this.sphere, SUMMIT.farSmoke, new THREE.Vector3(base.x + i * i * 2.5, y0 + H + 20 + i * 42, base.z - i * 3), r * 1.6, r * 1.3, r * 1.6);
    }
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
    this._put(g, this.sphere, SUMMIT.cloud, new THREE.Vector3(p.x, p.y + y, p.z), R * 1.8, R * 0.9, R * 1.4);
  }
}
