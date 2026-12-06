// The diamond run, drawn (src/park/diamonds.js): each frame is a flat band bent into a square turned 45 degrees,
// a pink outer stripe and a blue inner one, like the frames in the owner's Shredders recording, on two steel posts
// down to the snow. One ink hull for the whole run (drawn on its back faces, so it reads as an outline).
//
// A frame flashes white-hot when it is threaded, and the whole run bursts pink and blue when every frame was.
//
// Cost: two meshes per frame (so each frame can flash on its own: 8 draw calls for the run), one ink hull and one
// posts mesh. About 2.6k triangles in all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DIAMOND_RUNS } from '../park/diamonds.js';
import { snowAt } from '../park/terrain.js';

const COL = { pink: '#FF2E6E', blue: '#2F6DD5', ink: '#141826', steel: '#5d626c' };
const DEPTH = 0.42; // m: the band's depth along the run
const CORNER = 0.35; // m: the corners' rounding

/** A square turned 45 degrees with rounded corners, half-diagonal R, as a closed path (x across, y up). */
function diamondPath(path, R, rc, reverse = false) {
  // corners top, right, bottom, left; each rounded by cutting rc off both edges into it
  const C = [[0, R], [R, 0], [0, -R], [-R, 0]];
  const pts = reverse ? C.slice().reverse() : C;
  const k = rc / (R * Math.SQRT2); // the share of an edge (length R * sqrt 2) cut off at each corner
  for (let i = 0; i < 4; i++) {
    const [px, py] = pts[(i + 3) % 4], [cx, cy] = pts[i], [nx, ny] = pts[(i + 1) % 4];
    const a = [cx + (px - cx) * k, cy + (py - cy) * k], b = [cx + (nx - cx) * k, cy + (ny - cy) * k];
    if (i === 0) path.moveTo(a[0], a[1]); else path.lineTo(a[0], a[1]);
    path.quadraticCurveTo(cx, cy, b[0], b[1]);
  }
  path.closePath();
  return path;
}

/** A diamond band from half-diagonal r0 (the hole) to r1, depth d, centred on z = 0. */
function band(r0, r1, d, rc) {
  const s = diamondPath(new THREE.Shape(), r1, rc);
  s.holes.push(diamondPath(new THREE.Path(), r0, rc * (r0 / r1), true));
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -d / 2);
  return g;
}

/**
 * Build the runs into the scene. `fx` is { emit, quality } from createEffects (particles). Returns { event, update,
 * group }.
 */
export function createDiamondFx(scene, fx = {}, runs = DIAMOND_RUNS) {
  const group = new THREE.Group();
  group.name = 'diamonds';
  const q = fx.quality || 1;
  const pinkC = new THREE.Color(COL.pink), blueC = new THREE.Color(COL.blue), white = new THREE.Color('#ffffff');
  const live = new Map(); // run id -> { frames: [{ mats, flash }], run }
  const inks = [], posts = [];
  for (const run of runs) {
    const R = run.R, T = run.tube, split = R + T * 0.48;
    const pinkG = band(split, R + T, DEPTH, CORNER), blueG = band(R, split, DEPTH * 0.9, CORNER * 0.9);
    const inkG = band(R - 0.05, R + T + 0.06, DEPTH + 0.06, CORNER);
    const frames = [];
    for (const [z, y] of run.frames) {
      const mats = [
        new THREE.MeshLambertMaterial({ color: pinkC, emissive: pinkC.clone().multiplyScalar(0.25) }),
        new THREE.MeshLambertMaterial({ color: blueC, emissive: blueC.clone().multiplyScalar(0.2) }),
      ];
      const f = new THREE.Group();
      f.position.set(run.x, y, -z);
      f.add(new THREE.Mesh(pinkG, mats[0]), new THREE.Mesh(blueG, mats[1]));
      f.children.forEach((m) => { m.castShadow = true; m.name = `diamond:${run.id}`; });
      group.add(f);
      frames.push({ mats, flash: 0, base: [0.25, 0.2] });
      inks.push(inkG.clone().translate(run.x, y, -z));
      // two posts from the side corners (R + T out) down to the snow, angled a little out
      for (const s of [-1, 1]) {
        const top = new THREE.Vector3(run.x + s * (R + T * 0.5), y, -z);
        const footX = run.x + s * (R + T * 0.5 + 0.35), foot = new THREE.Vector3(footX, snowAt(footX, z) - 0.3, -z);
        const len = top.distanceTo(foot);
        const c = new THREE.CylinderGeometry(0.07, 0.09, len, 6);
        c.translate(0, len / 2, 0);
        c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize()));
        c.translate(foot.x, foot.y, foot.z);
        posts.push(c);
      }
    }
    live.set(run.id, { run, frames });
  }
  if (inks.length) {
    const ink = new THREE.Mesh(mergeGeometries(inks), new THREE.MeshBasicMaterial({ color: COL.ink, side: THREE.BackSide }));
    ink.name = 'diamonds:ink';
    group.add(ink);
  }
  if (posts.length) {
    const pm = new THREE.Mesh(mergeGeometries(posts), new THREE.MeshLambertMaterial({ color: COL.steel }));
    pm.name = 'diamonds:posts'; pm.castShadow = true;
    group.add(pm);
  }
  scene.add(group);

  const burst = (run, i, n, colourOf) => {
    if (!fx.emit) return;
    const [z, y] = run.frames[i], Rr = run.R + run.tube * 0.5;
    for (let k = 0; k < n; k++) {
      // a point on the diamond's outline: four edges, parameter along each
      const e = k % 4, t = ((k * 7) % n) / n, ax = [0, 1, 0, -1][e], ay = [1, 0, -1, 0][e], bx = [1, 0, -1, 0][e], by = [0, -1, 0, 1][e];
      const px = run.x + Rr * (ax + (bx - ax) * t), py = y + Rr * (ay + (by - ay) * t);
      fx.emit(1, px, py, -z, (px - run.x) * 1.6, (py - y) * 1.6 + 1, 0, 0.5, 0.15, colourOf(k));
    }
  };

  return {
    group,
    event(e) {
      if (e.type === 'respawn' || e.type === 'lift') { for (const L of live.values()) for (const f of L.frames) f.flash = 0; return; }
      if (e.type !== 'diamond' && e.type !== 'diamond-run') return;
      const L = live.get(e.id);
      if (!L) return;
      if (e.type === 'diamond' && e.through) { L.frames[e.i].flash = 1; burst(L.run, e.i, Math.round(12 * q), (k) => (k % 2 ? pinkC : blueC)); }
      if (e.type === 'diamond-run') {
        for (const f of L.frames) f.flash = 1.4;
        for (let i = 0; i < L.frames.length; i++) burst(L.run, i, Math.round(20 * q), (k) => (k % 3 === 0 ? white : k % 3 === 1 ? pinkC : blueC));
      }
    },
    update(dt) {
      for (const L of live.values()) for (const f of L.frames) {
        if (f.flash <= 0) continue;
        f.flash = Math.max(0, f.flash - dt * 2.2);
        const k = Math.min(1, f.flash);
        f.mats[0].emissive.copy(pinkC).multiplyScalar(f.base[0]).lerp(white, k * 0.85);
        f.mats[1].emissive.copy(blueC).multiplyScalar(f.base[1]).lerp(white, k * 0.85);
      }
    },
  };
}
