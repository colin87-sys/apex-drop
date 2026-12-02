// APEX DROP — shared kit for the three jumps with a different hit per tier (TWISTER, BASS DROP,
// WINGSPAN; plans/boss-jumps/overhaul/three-jumps). Builders here are called with plain arguments.
//
// Each of these jumps moves its pieces for the local rider only, timed from that rider's own tier
// at take-off (like the shark): in multiplayer every rider sees their own.
import * as THREE from 'three';
import { loadLandmark } from '../bossScenery.js';
import { yawAt } from './rim.js';

export const sm = (e0, e1, v) => {
  const q = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
  return q * q * (3 - 2 * q);
};

/** World point in the course frame of boss b: x past the lip, u across, world height y. */
export function framer(t, b) {
  return (x, u, y) => new THREE.Vector3(t.centerX(b.lipS + x) + u, y, -(b.lipS + x));
}

/**
 * The local rider on boss b: { x (lip-relative), tier (null on the run-in, a short flight or a
 * bail), air (in this jump's flight), perched, perchDone, ba }. Tier sticks from the launch to
 * the touchdown (and a moment after it), so the pieces never snap back under you.
 */
export function riderOn(game, b, u, dt = 1 / 60) {
  const x = game.s - b.lipS;
  const ba = game.mode === 'air' && game.bossAir && game.bossAir.boss && game.bossAir.boss.id === b.id ? game.bossAir : null;
  if (ba) {
    u.tier = ba.tier || null;
    u.tierHold = 1.5;
  } else if (u.tierHold > 0) {
    u.tierHold -= dt;
  } else u.tier = null;
  if (x < -20) u.tier = null;
  return { x, tier: u.tier, air: !!ba, perched: !!(ba && ba.perched && !ba.perchDone), perchDone: !!(ba && ba.perchDone), ba };
}

/** Pieces of a multi-node landmark GLB by root name: resolves { name: Object3D } (clones), or null. */
export function loadPieces(file, names) {
  return loadLandmark(file).then((src) => {
    if (!src) return null;
    const out = {};
    for (const n of names) {
      const o = src.getObjectByName(n);
      if (o) {
        const c = o.clone(true);
        c.position.set(0, 0, 0);
        out[n] = c;
      }
    }
    return out;
  });
}

/**
 * The pose that puts a piece's top (its origin, the top of the cow's back or the bus roof) on a
 * sim deck d ({ x0, x1, y0, y1 }, world y): position at the deck's middle, pitched down its slope.
 * Returns { p, q } (world position, quaternion).
 */
export function deckPose(t, b, d, along = 0.5) {
  const P = framer(t, b);
  const xm = d.x0 + (d.x1 - d.x0) * along;
  const ym = d.y0 + (d.y1 - d.y0) * along;
  const pitch = Math.atan2(d.y1 - d.y0, d.x1 - d.x0);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yawAt(t, b.lipS + xm), 0, 'YXZ'));
  return { p: P(xm, 0, ym), q };
}

/** A transparent material whose alpha thins in front of the rider (uRider, uAhead along the course). */
export function thinAheadMaterial(params) {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...params });
  const uniforms = { uRider: { value: new THREE.Vector3(0, -1e5, 0) }, uThin: { value: 0 } };
  m.userData.thin = uniforms;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRider = uniforms.uRider;
    sh.uniforms.uThin = uniforms.uThin;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform vec3 uRider;\nuniform float uThin;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        // the course runs down -z: thin the dust from just behind the rider to 70 m ahead of them,
        // inside 34 m of their line, so the landing zones always show through it
        float ahead = uRider.z - vWp.z;
        float side = abs(vWp.x - uRider.x);
        float k = smoothstep(-12.0, 6.0, ahead) * (1.0 - smoothstep(55.0, 90.0, ahead)) * (1.0 - smoothstep(26.0, 40.0, side));
        gl_FragColor.a *= 1.0 - uThin * k;`);
  };
  m.customProgramCacheKey = () => 'thinAhead';
  return m;
}

/** A streaky dust texture (wraps along u), for the twister's rings. */
export function streakTexture(seed = 1, tone = [196, 160, 120]) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.clearRect(0, 0, 256, 64);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 64;
    const w = 30 + rnd() * 140;
    const h = 2 + rnd() * 9;
    const x0 = rnd() * 256;
    const a = 0.15 + rnd() * 0.5;
    x.fillStyle = `rgba(${tone[0] + ((rnd() * 30) | 0)},${tone[1] + ((rnd() * 24) | 0)},${tone[2] + ((rnd() * 20) | 0)},${a})`;
    x.fillRect(x0, y, w, h);
    x.fillRect(x0 - 256, y, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Tall lit masts at each tier zone's start, both sides, topped in the tier colour. */
export function zoneMasts(sc, g, b, height = 34, mats = null) {
  const t = sc.terrain;
  for (const tier of b.tierNames) {
    const z = b.zones[tier];
    for (const u of [-15, 15]) {
      const p = t.toWorld(z.s0, u, 0);
      sc._put(g, sc.cyl, mats?.pole || sc.mats.steel, new THREE.Vector3(p.x, p.y + height / 2, p.z), 0.5, height, 0.5);
      sc._put(g, sc.sphere, sc.zoneMats[tier], new THREE.Vector3(p.x, p.y + height + 1.2, p.z), 2.6, 2.6, 2.6);
      sc._put(g, sc.box, sc.zoneMats[tier], new THREE.Vector3(p.x, p.y + height * 0.6, p.z), 1.2, height * 0.25, 1.2);
    }
  }
}
